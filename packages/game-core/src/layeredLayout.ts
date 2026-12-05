import {
  applyTopHeadroomGuard,
  clamp,
  computeItemBoxNorm,
  computePolygonArea16x9,
  computePolygonCentroid,
  computeRelativeItemScale,
  computeVisualBoxCorners,
  findClosestPolygonPoint,
  fnv1a32,
  getSurfaceBoundaryPolygon,
  isPointInPolygon,
  lerp,
  mapQuadUV,
  mulberry32,
  type QuadPoint,
} from "./polygonGeometry.js";
import type {
  PerspectiveSurface,
  PlacedSceneItem,
  SpatialItemInput,
} from "./sceneLayout.js";

export type LayerBand = "base_bed" | "core" | "topping" | "sauce";

export const LAYER_BAND_PRIORITY: Record<LayerBand, number> = {
  base_bed: 0,
  core: 1,
  topping: 2,
  sauce: 3,
};

const LAYERED_BAND_UV_BOUNDS: Record<
  Exclude<LayerBand, "sauce">,
  { uMin: number; uMax: number; vMin: number; vMax: number }
> = {
  base_bed: { uMin: 0.12, uMax: 0.88, vMin: 0.22, vMax: 0.78 },
  core: { uMin: 0.14, uMax: 0.86, vMin: 0.26, vMax: 0.74 },
  topping: { uMin: 0.1, uMax: 0.9, vMin: 0.18, vMax: 0.82 },
};

interface SampledUvPoint {
  u: number;
  v: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

function runBridsonPoissonUV(
  surface: PerspectiveSurface,
  bounds: { uMin: number; uMax: number; vMin: number; vMax: number },
  targetCount: number,
  initialMinDist: number,
  rng: () => number,
  boundaryPolygon?: readonly QuadPoint[],
  centroid?: QuadPoint,
): SampledUvPoint[] {
  const toVisual = (u: number, v: number): SampledUvPoint => {
    const pt = mapQuadUV(surface, u, v);
    return { u, v, x: pt.x, y: pt.y, vx: pt.x * 16, vy: pt.y * 9 };
  };
  const isInside = (pt: SampledUvPoint): boolean =>
    !boundaryPolygon || isPointInPolygon(pt.x, pt.y, boundaryPolygon);

  if (targetCount <= 0) return [];
  if (targetCount === 1) {
    const u = clamp(0.5 + (rng() - 0.5) * 0.08, bounds.uMin, bounds.uMax);
    const v = clamp(0.5 + (rng() - 0.5) * 0.08, bounds.vMin, bounds.vMax);
    const cand = toVisual(u, v);
    if (isInside(cand)) return [cand];
    const center = centroid ?? { x: cand.x, y: cand.y };
    return [
      {
        u: 0.5,
        v: 0.5,
        x: center.x,
        y: center.y,
        vx: center.x * 16,
        vy: center.y * 9,
      },
    ];
  }

  let bestSamples: SampledUvPoint[] = [];
  let minDist = Math.max(0.18, initialMinDist);

  // Bridson Fast Poisson-Disk sampling with up to 3 minDist relaxation retries
  for (let retry = 0; retry <= 3; retry += 1) {
    const cellSize = minDist / Math.SQRT2;
    const grid = new Map<string, SampledUvPoint[]>();
    const samples: SampledUvPoint[] = [];
    const active: SampledUvPoint[] = [];

    const insertPoint = (p: SampledUvPoint) => {
      samples.push(p);
      active.push(p);
      const gx = Math.floor(p.vx / cellSize);
      const gy = Math.floor(p.vy / cellSize);
      const key = `${gx},${gy}`;
      const bucket = grid.get(key);
      if (bucket) bucket.push(p);
      else grid.set(key, [p]);
    };

    const isFarEnough = (p: SampledUvPoint): boolean => {
      const gx = Math.floor(p.vx / cellSize);
      const gy = Math.floor(p.vy / cellSize);
      const minSq = minDist * minDist;
      for (let dx = -2; dx <= 2; dx += 1) {
        for (let dy = -2; dy <= 2; dy += 1) {
          const bucket = grid.get(`${gx + dx},${gy + dy}`);
          if (!bucket) continue;
          for (const other of bucket) {
            const ddx = p.vx - other.vx;
            const ddy = p.vy - other.vy;
            if (ddx * ddx + ddy * ddy < minSq) return false;
          }
        }
      }
      return true;
    };

    let seedPt = toVisual(
      lerp(bounds.uMin, bounds.uMax, 0.35 + rng() * 0.3),
      lerp(bounds.vMin, bounds.vMax, 0.35 + rng() * 0.3),
    );
    if (!isInside(seedPt)) {
      const center = centroid ?? { x: seedPt.x, y: seedPt.y };
      seedPt = {
        u: 0.5,
        v: 0.5,
        x: center.x,
        y: center.y,
        vx: center.x * 16,
        vy: center.y * 9,
      };
    }
    insertPoint(seedPt);

    const kCandidates = 24;
    const uSpan = bounds.uMax - bounds.uMin;
    const vSpan = bounds.vMax - bounds.vMin;
    const tl = mapQuadUV(surface, bounds.uMin, bounds.vMin);
    const br = mapQuadUV(surface, bounds.uMax, bounds.vMax);
    const visW = Math.max(0.5, Math.abs(br.x - tl.x) * 16);
    const visH = Math.max(0.5, Math.abs(br.y - tl.y) * 9);

    while (active.length > 0 && samples.length < targetCount * 2) {
      const activeIdx = Math.floor(rng() * active.length);
      const base = active[activeIdx];
      if (!base) break;
      let accepted = false;
      for (let c = 0; c < kCandidates; c += 1) {
        const angle = rng() * Math.PI * 2;
        const radius = minDist * (1 + rng());
        const du = ((Math.cos(angle) * radius) / visW) * uSpan;
        const dv = ((Math.sin(angle) * radius) / visH) * vSpan;
        const nu = base.u + du;
        const nv = base.v + dv;
        if (
          nu < bounds.uMin ||
          nu > bounds.uMax ||
          nv < bounds.vMin ||
          nv > bounds.vMax
        ) {
          continue;
        }
        const cand = toVisual(nu, nv);
        if (isInside(cand) && isFarEnough(cand)) {
          insertPoint(cand);
          accepted = true;
          break;
        }
      }
      if (!accepted) {
        active.splice(activeIdx, 1);
      }
    }

    if (samples.length > bestSamples.length) {
      bestSamples = samples;
    }
    if (bestSamples.length >= targetCount) {
      return bestSamples.slice(0, targetCount);
    }
    minDist *= 0.85;
  }

  // Deterministic stratified UV grid fallback constrained to surface polygon
  const chosen = bestSamples.slice();
  const cols = Math.max(3, Math.ceil(Math.sqrt(targetCount * 2.5)));
  const rows = Math.max(2, Math.ceil((targetCount * 2.5) / cols));
  const candidates: SampledUvPoint[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const fu = (c + 0.25 + rng() * 0.5) / cols;
      const fv = (r + 0.25 + rng() * 0.5) / rows;
      const cand = toVisual(
        lerp(bounds.uMin, bounds.uMax, fu),
        lerp(bounds.vMin, bounds.vMax, fv),
      );
      if (isInside(cand)) {
        candidates.push(cand);
      }
    }
  }

  while (chosen.length < targetCount && candidates.length > 0) {
    let bestIdx = 0;
    let bestNearestSq = -1;
    for (let i = 0; i < candidates.length; i += 1) {
      const cand = candidates[i];
      if (!cand) continue;
      let nearestSq = Number.POSITIVE_INFINITY;
      for (const existing of chosen) {
        const dx = cand.vx - existing.vx;
        const dy = cand.vy - existing.vy;
        const dSq = dx * dx + dy * dy;
        if (dSq < nearestSq) nearestSq = dSq;
      }
      if (nearestSq > bestNearestSq) {
        bestNearestSq = nearestSq;
        bestIdx = i;
      }
    }
    const picked = candidates.splice(bestIdx, 1)[0];
    if (picked) chosen.push(picked);
  }

  while (chosen.length < targetCount) {
    const center = centroid ?? mapQuadUV(surface, 0.5, 0.5);
    chosen.push({
      u: 0.5,
      v: 0.5,
      x: center.x,
      y: center.y,
      vx: center.x * 16,
      vy: center.y * 9,
    });
  }

  return chosen.slice(0, targetCount);
}

interface ExpandedPieceSpec {
  item: SpatialItemInput;
  pieceId: string;
  pieceIndex: number;
  band: LayerBand;
}

function fitLayeredPieceInsidePolygon(
  entry: PlacedSceneItem,
  item: SpatialItemInput,
  surface: PerspectiveSurface,
  polygon: readonly QuadPoint[],
  centroid: QuadPoint,
  polyBounds: { minX: number; maxX: number; minY: number; maxY: number },
): void {
  const baselineY = item.baselineY ?? 0.93;
  const aspect = Math.max(0.28, item.aspectRatio ?? 1.0);
  const rotationDeg = entry.rotationDeg ?? 0;

  const ensureAnchorInside = () => {
    if (isPointInPolygon(entry.x, entry.y, polygon)) return;
    const hit = findClosestPolygonPoint(entry.x, entry.y, polygon);
    const toCenterX = centroid.x - hit.x;
    const toCenterY = centroid.y - hit.y;
    const dist = Math.hypot(toCenterX, toCenterY);
    if (dist > 1e-5) {
      const nudge = Math.min(0.006, dist * 0.25);
      entry.x = hit.x + (toCenterX / dist) * nudge;
      entry.y = hit.y + (toCenterY / dist) * nudge;
    } else {
      entry.x = centroid.x;
      entry.y = centroid.y;
    }
    if (!isPointInPolygon(entry.x, entry.y, polygon)) {
      entry.x = lerp(entry.x, centroid.x, 0.5);
      entry.y = lerp(entry.y, centroid.y, 0.5);
    }
  };

  for (let pass = 0; pass < 8; pass += 1) {
    ensureAnchorInside();
    const box = computeItemBoxNorm(
      entry.scale,
      aspect,
      surface.baseItemWidthRatio,
    );
    const corners = computeVisualBoxCorners(
      entry.x,
      entry.y,
      box.widthNorm,
      box.heightNorm,
      baselineY,
      rotationDeg,
      0.08,
    );

    let posDx = 0;
    let negDx = 0;
    let posDy = 0;
    let negDy = 0;
    let outsideCount = 0;

    for (const c of corners) {
      if (isPointInPolygon(c.x, c.y, polygon)) continue;
      outsideCount += 1;
      const closest = findClosestPolygonPoint(c.x, c.y, polygon);
      const dx = closest.x - c.x;
      const dy = closest.y - c.y;
      if (dx > posDx) posDx = dx;
      if (dx < negDx) negDx = dx;
      if (dy > posDy) posDy = dy;
      if (dy < negDy) negDy = dy;
    }

    if (outsideCount === 0) break;

    const opposingX = posDx > 1e-4 && negDx < -1e-4;
    const opposingY = posDy > 1e-4 && negDy < -1e-4;

    if (!opposingX && (posDx > 0 || negDx < 0)) {
      const rawDx = posDx > -negDx ? posDx : negDx;
      entry.x += rawDx + (rawDx >= 0 ? 0.0015 : -0.0015);
    } else if (opposingX) {
      entry.x += (posDx + negDx) * 0.5;
    }

    if (!opposingY && (posDy > 0 || negDy < 0)) {
      const rawDy = posDy > -negDy ? posDy : negDy;
      entry.y += rawDy + (rawDy >= 0 ? 0.0015 : -0.0015);
    } else if (opposingY) {
      entry.y += (posDy + negDy) * 0.5;
    }

    ensureAnchorInside();

    const postBox = computeItemBoxNorm(
      entry.scale,
      aspect,
      surface.baseItemWidthRatio,
    );
    const postCorners = computeVisualBoxCorners(
      entry.x,
      entry.y,
      postBox.widthNorm,
      postBox.heightNorm,
      baselineY,
      rotationDeg,
      0.08,
    );
    const stillOutside = postCorners.some(
      (c) => !isPointInPolygon(c.x, c.y, polygon),
    );
    if (!stillOutside) break;

    if (opposingX || opposingY || pass >= 1) {
      entry.scale = Math.max(0.15, entry.scale * 0.93);
    }
  }

  ensureAnchorInside();
  const spanX = Math.max(0.05, polyBounds.maxX - polyBounds.minX);
  const spanY = Math.max(0.05, polyBounds.maxY - polyBounds.minY);
  entry.u = clamp((entry.x - polyBounds.minX) / spanX, 0.02, 0.98);
  entry.v = clamp((entry.y - polyBounds.minY) / spanY, 0.02, 0.98);
  entry.depthV = entry.v;
}

export function computeLayeredStackLayout(
  items: readonly SpatialItemInput[],
  surface: PerspectiveSurface,
  seed: string,
): PlacedSceneItem[] {
  if (items.length === 0) return [];

  const buckets: Record<LayerBand, SpatialItemInput[]> = {
    base_bed: [],
    core: [],
    topping: [],
    sauce: [],
  };
  for (const item of items) {
    const band: LayerBand = item.layerBand ?? "topping";
    buckets[band].push(item);
  }

  const boundaryPoly = getSurfaceBoundaryPolygon(surface);
  const polyArea16x9 = Math.max(0.25, computePolygonArea16x9(boundaryPoly));
  const polyCentroid = computePolygonCentroid(boundaryPoly);
  let polyMinX = 1;
  let polyMaxX = 0;
  let polyMinY = 1;
  let polyMaxY = 0;
  for (const pt of boundaryPoly) {
    if (pt.x < polyMinX) polyMinX = pt.x;
    if (pt.x > polyMaxX) polyMaxX = pt.x;
    if (pt.y < polyMinY) polyMinY = pt.y;
    if (pt.y > polyMaxY) polyMaxY = pt.y;
  }
  const polyBounds = {
    minX: polyMinX,
    maxX: polyMaxX,
    minY: polyMinY,
    maxY: polyMaxY,
  };
  const polySpanX = Math.max(0.15, polyMaxX - polyMinX);
  const polySpanY = Math.max(0.12, polyMaxY - polyMinY);

  const placed: PlacedSceneItem[] = [];
  const itemLookup = new Map<string, SpatialItemInput>();
  for (const it of items) itemLookup.set(it.id, it);

  const solidBands: Array<Exclude<LayerBand, "sauce">> = [
    "base_bed",
    "core",
    "topping",
  ];

  for (const band of solidBands) {
    const bandItems = buckets[band];
    if (bandItems.length === 0) continue;

    // Build per-item piece lists and interleave round-robin by pieceIndex
    const perItemLists: ExpandedPieceSpec[][] = bandItems.map((item) => {
      const count = Math.max(
        1,
        Math.min(6, Math.round(item.scatterCount ?? 1)),
      );
      const list: ExpandedPieceSpec[] = [];
      for (let p = 0; p < count; p += 1) {
        list.push({
          item,
          pieceId: count > 1 ? `${item.id}#p${p}` : item.id,
          pieceIndex: p,
          band,
        });
      }
      return list;
    });

    const interleaved: ExpandedPieceSpec[] = [];
    const maxCount = Math.max(...perItemLists.map((l) => l.length));
    for (let pIdx = 0; pIdx < maxCount; pIdx += 1) {
      for (const list of perItemLists) {
        const spec = list[pIdx];
        if (spec) interleaved.push(spec);
      }
    }

    const rng = mulberry32(
      fnv1a32(`${seed}:layered:${band}:${interleaved.length}`),
    );
    const bounds = LAYERED_BAND_UV_BOUNDS[band];

    let sumDia = 0;
    let minDia = Number.POSITIVE_INFINITY;
    let sumBandArea16x9 = 0;
    for (const spec of interleaved) {
      const rel = computeRelativeItemScale(spec.item, surface.referenceSizeCm);
      const nomScale = rel * lerp(surface.farScale, surface.nearScale, 0.5);
      const box = computeItemBoxNorm(
        nomScale,
        spec.item.aspectRatio ?? 1.0,
        surface.baseItemWidthRatio,
      );
      const dia = Math.max(box.widthNorm * 16, box.heightNorm * 9);
      sumDia += dia;
      if (dia < minDia) minDia = dia;
      sumBandArea16x9 += box.widthNorm * 16 * (box.heightNorm * 9) * 0.72;
    }
    const maxBandFill =
      band === "base_bed" ? 0.68 : band === "core" ? 0.58 : 0.72;
    const bandAutoFit =
      sumBandArea16x9 > polyArea16x9 * maxBandFill
        ? clamp(
            Math.sqrt((polyArea16x9 * maxBandFill) / sumBandArea16x9),
            0.45,
            1.0,
          )
        : 1.0;

    const avgDia = sumDia / interleaved.length;
    const areaBudgetDist = Math.sqrt(
      (polyArea16x9 * maxBandFill) / interleaved.length,
    );
    const initialMinDist = Math.max(
      minDia * 0.38,
      Math.min(avgDia * 0.74, areaBudgetDist),
    );

    const points = runBridsonPoissonUV(
      surface,
      bounds,
      interleaved.length,
      initialMinDist,
      rng,
      boundaryPoly,
      polyCentroid,
    );
    points.sort((a, b) => a.x - b.x || a.y - b.y);

    for (let idx = 0; idx < interleaved.length; idx += 1) {
      const spec = interleaved[idx];
      const pt = points[idx];
      if (!spec || !pt) continue;
      const relScale = computeRelativeItemScale(
        spec.item,
        surface.referenceSizeCm,
      );
      const scaleJitter = interleaved.length === 1 ? 1.0 : 0.9 + rng() * 0.2;
      const scale =
        relScale *
        bandAutoFit *
        lerp(surface.farScale, surface.nearScale, pt.v) *
        scaleJitter;
      const maxRot = spec.item.maxRotationDeg ?? 0;
      const rotationDeg =
        maxRot > 0 ? Number(((rng() * 2 - 1) * maxRot).toFixed(2)) : 0;
      const flipX = spec.item.allowFlipX ? rng() >= 0.5 : false;

      const entry: PlacedSceneItem = {
        id: spec.pieceId,
        slug: spec.item.slug,
        zone: spec.item.zone,
        x: pt.x,
        y: pt.y,
        scale,
        zIndex: 10,
        depthV: pt.v,
        u: pt.u,
        v: pt.v,
        rotationDeg,
        flipX,
        pieceIndex: spec.pieceIndex,
        layerBand: band,
      };
      fitLayeredPieceInsidePolygon(
        entry,
        spec.item,
        surface,
        boundaryPoly,
        polyCentroid,
        polyBounds,
      );
      placed.push(entry);
    }
  }

  // Deterministic same-band visual-center separation pass with polygon boundary fitting
  for (let iter = 0; iter < 10; iter += 1) {
    let moved = false;
    for (let i = 0; i < placed.length; i += 1) {
      const a = placed[i];
      if (!a || a.layerBand === "sauce") continue;
      const itemA = itemLookup.get(
        a.id.includes("#p") ? a.id.slice(0, a.id.lastIndexOf("#p")) : a.id,
      );
      if (!itemA) continue;
      const boxA = computeItemBoxNorm(
        a.scale,
        itemA.aspectRatio ?? 1.0,
        surface.baseItemWidthRatio,
      );
      const cyA = a.y - ((itemA.baselineY ?? 0.93) - 0.5) * boxA.heightNorm;
      const diaA = Math.max(boxA.widthNorm * 16, boxA.heightNorm * 9);

      for (let j = i + 1; j < placed.length; j += 1) {
        const b = placed[j];
        if (!b || b.layerBand === "sauce" || b.layerBand !== a.layerBand) {
          continue;
        }
        const itemB = itemLookup.get(
          b.id.includes("#p") ? b.id.slice(0, b.id.lastIndexOf("#p")) : b.id,
        );
        if (!itemB) continue;
        const boxB = computeItemBoxNorm(
          b.scale,
          itemB.aspectRatio ?? 1.0,
          surface.baseItemWidthRatio,
        );
        const cyB = b.y - ((itemB.baselineY ?? 0.93) - 0.5) * boxB.heightNorm;
        const diaB = Math.max(boxB.widthNorm * 16, boxB.heightNorm * 9);
        const minTarget = Math.min(diaA, diaB) * 0.36;
        const dx = (b.x - a.x) * 16;
        const dy = (cyB - cyA) * 9;
        const dist = Math.hypot(dx, dy);
        if (dist < minTarget) {
          moved = true;
          const push = (minTarget - dist) * 0.55;
          const isWidePair =
            boxA.widthNorm > polySpanX * 0.52 ||
            boxB.widthNorm > polySpanX * 0.52;
          const nx = dist > 1e-4 ? dx / dist : i % 2 === 0 ? 1 : -1;
          const ny =
            dist > 1e-4
              ? dy / dist
              : isWidePair
                ? i % 2 === 0
                  ? 0.85
                  : -0.85
                : 0.4;
          const shiftX = ((nx * push) / 16) * (isWidePair ? 0.38 : 1);
          const shiftY = ((ny * push) / 9) * (isWidePair ? 1.55 : 1);
          a.x -= shiftX;
          a.y -= shiftY;
          b.x += shiftX;
          b.y += shiftY;
          fitLayeredPieceInsidePolygon(
            a,
            itemA,
            surface,
            boundaryPoly,
            polyCentroid,
            polyBounds,
          );
          fitLayeredPieceInsidePolygon(
            b,
            itemB,
            surface,
            boundaryPoly,
            polyCentroid,
            polyBounds,
          );

          const postBoxA = computeItemBoxNorm(
            a.scale,
            itemA.aspectRatio ?? 1.0,
            surface.baseItemWidthRatio,
          );
          const postBoxB = computeItemBoxNorm(
            b.scale,
            itemB.aspectRatio ?? 1.0,
            surface.baseItemWidthRatio,
          );
          const postCyA =
            a.y - ((itemA.baselineY ?? 0.93) - 0.5) * postBoxA.heightNorm;
          const postCyB =
            b.y - ((itemB.baselineY ?? 0.93) - 0.5) * postBoxB.heightNorm;
          const postDiaA = Math.max(
            postBoxA.widthNorm * 16,
            postBoxA.heightNorm * 9,
          );
          const postDiaB = Math.max(
            postBoxB.widthNorm * 16,
            postBoxB.heightNorm * 9,
          );
          const postRef = Math.min(postDiaA, postDiaB);
          const postDist = Math.hypot(
            (b.x - a.x) * 16,
            (postCyB - postCyA) * 9,
          );
          if (iter >= 2 && postDist < postRef * 0.28) {
            a.scale = Math.max(0.2, a.scale * 0.94);
            b.scale = Math.max(0.2, b.scale * 0.94);
            fitLayeredPieceInsidePolygon(
              a,
              itemA,
              surface,
              boundaryPoly,
              polyCentroid,
              polyBounds,
            );
            fitLayeredPieceInsidePolygon(
              b,
              itemB,
              surface,
              boundaryPoly,
              polyCentroid,
              polyBounds,
            );
          }
        }
      }
    }
    if (!moved) break;
  }

  const sauces = buckets.sauce;
  for (let idx = 0; idx < sauces.length; idx += 1) {
    const sauce = sauces[idx];
    if (!sauce) continue;
    let sx = polyCentroid.x;
    let sy = clamp(
      polyCentroid.y + (idx - (sauces.length - 1) * 0.5) * (polySpanY * 0.14),
      polyMinY + polySpanY * 0.25,
      polyMaxY - polySpanY * 0.25,
    );
    if (!isPointInPolygon(sx, sy, boundaryPoly)) {
      sx = polyCentroid.x;
      sy = polyCentroid.y;
    }
    const u = clamp((sx - polyMinX) / polySpanX, 0.1, 0.9);
    const v = clamp((sy - polyMinY) / polySpanY, 0.1, 0.9);
    const relScale = computeRelativeItemScale(sauce, surface.referenceSizeCm);
    const scale =
      relScale * lerp(surface.farScale, surface.nearScale, v) * 0.85;
    placed.push({
      id: sauce.id,
      slug: sauce.slug,
      zone: sauce.zone,
      x: sx,
      y: sy,
      scale,
      zIndex: 10,
      depthV: v,
      u,
      v,
      rotationDeg: 0,
      flipX: false,
      pieceIndex: 0,
      layerBand: "sauce",
    });
  }

  applyTopHeadroomGuard(placed, items, surface);

  placed.sort(
    (a, b) =>
      LAYER_BAND_PRIORITY[a.layerBand ?? "topping"] -
        LAYER_BAND_PRIORITY[b.layerBand ?? "topping"] ||
      (a.pieceIndex ?? 0) - (b.pieceIndex ?? 0) ||
      a.y - b.y ||
      a.id.localeCompare(b.id),
  );

  return placed.map((entry, idx) => ({
    ...entry,
    zIndex: 10 + idx,
  }));
}
