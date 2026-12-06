import { computeLayeredStackLayout, type LayerBand } from "./layeredLayout.js";
import {
  applyTopHeadroomGuard,
  clamp,
  computeFootprintHalfWidth,
  computeItemBoxNorm,
  computeRelativeItemScale,
  computeViewportSafetyFactor,
  fnv1a32,
  getSurfaceBoundaryPolygon,
  lerp,
  mapQuadUV,
  mulberry32,
  projectUVInsidePolygonFootprint,
  type QuadPoint,
  type TableQuad,
} from "./polygonGeometry.js";

export * from "./layeredLayout.js";
export * from "./polygonGeometry.js";

export type HeightClass = "tall" | "medium" | "low";

export type SurfaceLayoutMode = "scatter" | "layered_stack";

export type SurfaceMaterial = "solid" | "water";

export interface SurfaceWaterStyle {
  shadowRgb?: readonly [number, number, number];
  rippleRgb?: readonly [number, number, number];
  reflectionAlpha?: number;
  rippleAlpha?: number;
  warmTintScale?: number;
}

export interface PerspectiveSurface {
  tableQuad: TableQuad;
  farScale: number;
  nearScale: number;
  baseItemWidthRatio: number;
  referenceSizeCm?: number;
  layoutMode?: SurfaceLayoutMode;
  boundaryPolygon?: readonly QuadPoint[];
  surfaceMaterial?: SurfaceMaterial;
  waterStyle?: SurfaceWaterStyle;
  containFootprint?: boolean;
}

export function shouldContainFootprint(surface: PerspectiveSurface): boolean {
  if (surface.containFootprint !== undefined) return surface.containFootprint;
  return (
    surface.layoutMode !== "layered_stack" &&
    Boolean(surface.boundaryPolygon && surface.boundaryPolygon.length >= 3)
  );
}

export interface SpatialItemInput {
  id: string;
  slug: string;
  zone?: string;
  heightClass: HeightClass;
  physicalScale: number;
  realSizeCm?: number;
  footprintW: number;
  aspectRatio?: number;
  synergyTags: string[];
  layerBand?: LayerBand;
  scatterCount?: number;
  maxRotationDeg?: number;
  allowFlipX?: boolean;
  baselineY?: number;
}

export interface PlacedSceneItem {
  id: string;
  slug: string;
  zone?: string;
  x: number;
  y: number;
  scale: number;
  zIndex: number;
  depthV: number;
  u: number;
  v: number;
  rotationDeg?: number;
  flipX?: boolean;
  pieceIndex?: number;
  layerBand?: LayerBand;
}

function countSharedSynergies(
  a: readonly string[],
  b: readonly string[],
): number {
  if (a.length === 0 || b.length === 0) return 0;
  let count = 0;
  for (const tag of a) {
    if (tag === "trap" || tag === "classic") continue;
    if (b.includes(tag)) count += 1;
  }
  return count;
}

export function getCompositionEnvelopeU(
  count: number,
): readonly [number, number] {
  if (count <= 1) return [0.5, 0.5];
  if (count === 2) return [0.34, 0.66];
  if (count === 3) return [0.24, 0.76];
  if (count === 4) return [0.18, 0.82];
  return [0.1, 0.9];
}

export function computeRenderedRadii(
  item: SpatialItemInput,
  surface: PerspectiveSurface,
  v: number,
  zoom: number,
): { rx: number; ry: number } {
  const relScale = computeRelativeItemScale(item, surface.referenceSizeCm);
  const scale = relScale * lerp(surface.farScale, surface.nearScale, v) * zoom;
  const box = computeItemBoxNorm(
    scale,
    item.aspectRatio ?? 1.0,
    surface.baseItemWidthRatio,
  );
  const yFactor =
    item.heightClass === "tall"
      ? 0.42
      : item.heightClass === "medium"
        ? 0.56
        : 0.62;
  return {
    rx: 0.5 * box.widthNorm * 0.88,
    ry: 0.5 * box.heightNorm * yFactor,
  };
}

export function computeAutoFitZoom(
  items: readonly SpatialItemInput[],
  surface: PerspectiveSurface,
  quadSpanX: number,
  quadSpanY: number,
): number {
  if (items.length === 0) return 1.0;
  let totalFootprintArea = 0;
  for (const item of items) {
    const vMid =
      item.heightClass === "tall"
        ? 0.27
        : item.heightClass === "medium"
          ? 0.52
          : 0.68;
    const r = computeRenderedRadii(item, surface, vMid, 1.0);
    totalFootprintArea += Math.PI * r.rx * r.ry;
  }
  const surfaceArea = Math.max(0.12, quadSpanX * quadSpanY);
  const targetCoverage = 0.4;
  const rawZoom = Math.sqrt(
    (surfaceArea * targetCoverage) / Math.max(0.012, totalFootprintArea),
  );
  const maxZoom =
    items.length === 1
      ? 1.48
      : items.length === 2
        ? 1.38
        : items.length === 3
          ? 1.32
          : 1.3;
  return clamp(rawZoom, 0.78, maxZoom);
}

interface CoreBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  w: number;
  h: number;
  area: number;
  y: number;
}

function computeCoreBoxAt(
  x: number,
  y: number,
  scale: number,
  item: SpatialItemInput,
  surface: PerspectiveSurface,
): { boxW: number; boxH: number; core: CoreBox } {
  const aspect = Math.max(0.28, item.aspectRatio ?? 1.0);
  const box = computeItemBoxNorm(scale, aspect, surface.baseItemWidthRatio);
  const x1 = x - box.widthNorm * 0.5;
  const y1 = y - 0.93 * box.heightNorm;
  const dx = box.widthNorm * 0.08;
  const dy = box.heightNorm * 0.08;
  const cx1 = x1 + dx;
  const cx2 = Math.max(cx1, x1 + box.widthNorm - dx);
  const cy1 = y1 + dy;
  const cy2 = Math.max(cy1, y1 + box.heightNorm - dy);
  const w = cx2 - cx1;
  const h = cy2 - cy1;
  return {
    boxW: box.widthNorm,
    boxH: box.heightNorm,
    core: { x1: cx1, y1: cy1, x2: cx2, y2: cy2, w, h, area: w * h, y },
  };
}

function sweepRectUnionArea(rects: readonly CoreBox[]): number {
  if (rects.length === 0) return 0;
  const xs: number[] = [];
  for (const r of rects) {
    if (r.x2 > r.x1 && r.y2 > r.y1) xs.push(r.x1, r.x2);
  }
  if (xs.length < 2) return 0;
  xs.sort((a, b) => a - b);

  let total = 0;
  for (let i = 0; i < xs.length - 1; i += 1) {
    const xStart = xs[i];
    const xEnd = xs[i + 1];
    if (xStart === undefined || xEnd === undefined) continue;
    const dx = xEnd - xStart;
    if (dx <= 1e-9) continue;

    const ys: Array<[number, number]> = [];
    for (const r of rects) {
      if (r.x1 <= xStart && r.x2 >= xEnd && r.y2 > r.y1) {
        ys.push([r.y1, r.y2]);
      }
    }
    if (ys.length === 0) continue;
    ys.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let covered = 0;
    let curS = ys[0]?.[0] ?? 0;
    let curE = ys[0]?.[1] ?? 0;
    for (let k = 1; k < ys.length; k += 1) {
      const iv = ys[k];
      if (!iv) continue;
      if (iv[0] <= curE) {
        if (iv[1] > curE) curE = iv[1];
      } else {
        covered += curE - curS;
        curS = iv[0];
        curE = iv[1];
      }
    }
    covered += curE - curS;
    total += dx * covered;
  }
  return total;
}

interface Particle {
  item: SpatialItemInput;
  u: number;
  v: number;
  vMin: number;
  vMax: number;
}

function getEffectiveBands(
  items: readonly SpatialItemInput[],
): Record<HeightClass, readonly [number, number]> {
  const hasTall = items.some((it) => it.heightClass === "tall");
  if (hasTall) {
    return {
      tall: [0.22, 0.38],
      medium: [0.38, 0.7],
      low: [0.44, 0.94],
    };
  }
  return {
    tall: [0.22, 0.38],
    medium: [0.22, 0.72],
    low: [0.24, 0.94],
  };
}

interface PbdPassResult {
  particles: Particle[];
  minNormDist: number;
  headroomFactor: number;
  maxPairOverlap: number;
  minVisibleRatio: number;
  viewportClipFactor: number;
  footprintFitFactor: number;
}

function runPbdPass(
  items: readonly SpatialItemInput[],
  surface: PerspectiveSurface,
  bands: Record<HeightClass, readonly [number, number]>,
  seed: string,
  zoom: number,
  quadSpanX: number,
  quadSpanY: number,
): PbdPassResult {
  const rng = mulberry32(fnv1a32(`${seed}:${items.length}`));
  const count = items.length;
  const bandOrder = new Map<HeightClass, number[]>([
    ["tall", []],
    ["medium", []],
    ["low", []],
  ]);

  items.forEach((it, idx) => {
    bandOrder.get(it.heightClass)?.push(idx);
  });

  const particles: Particle[] = items.map((item) => {
    const [vMin, vMax] = bands[item.heightClass];
    return {
      item,
      u: 0.5,
      v: (vMin + vMax) * 0.5,
      vMin,
      vMax,
    };
  });

  const [envMin, envMax] = getCompositionEnvelopeU(count);
  const envSpan = envMax - envMin;

  for (const [hClass, indices] of bandOrder.entries()) {
    const [vMin, vMax] = bands[hClass];
    const m = indices.length;
    if (m === 0) continue;
    const bandTargetSpan = m <= 1 ? 0 : m === 2 ? 0.34 : m === 3 ? 0.58 : 0.78;
    const bandSpan = Math.min(envSpan, bandTargetSpan);
    const uMin = 0.5 - bandSpan * 0.5;
    const uMax = 0.5 + bandSpan * 0.5;

    indices.forEach((itemIdx, pos) => {
      const target = particles[itemIdx];
      if (!target) return;
      const t = m === 1 ? 0.5 : pos / (m - 1);
      const baseU = lerp(uMin, uMax, t);
      const jitterU = (rng() - 0.5) * 0.03;
      const baseV =
        m === 1
          ? lerp(vMin, vMax, hClass === "tall" ? 0.55 : 0.48)
          : lerp(
              vMin,
              vMax,
              pos % 2 === 0 ? 0.24 + rng() * 0.12 : 0.72 + rng() * 0.12,
            );
      target.u = clamp(baseU + jitterU, 0.07, 0.93);
      target.v = clamp(baseV, vMin, vMax);
    });
  }

  const tallIndices = bandOrder.get("tall") ?? [];
  const lowIndices = bandOrder.get("low") ?? [];
  if (count === 2 && tallIndices.length === 1 && lowIndices.length === 1) {
    const tallIdx = tallIndices[0];
    const lowIdx = lowIndices[0];
    if (tallIdx !== undefined && lowIdx !== undefined) {
      const pTall = particles[tallIdx];
      const pLow = particles[lowIdx];
      if (pTall && pLow) {
        pTall.u = 0.38;
        pLow.u = 0.62;
      }
    }
  }

  const iterations = 72;
  for (let iter = 0; iter < iterations; iter += 1) {
    // 1. Goldilocks Soft Cohesion (normDist > 1.40) + anti-occlusion nudge
    for (let i = 0; i < count; i += 1) {
      const pi = particles[i];
      if (!pi) continue;

      let nearestIdx = -1;
      let nearestDist = Number.POSITIVE_INFINITY;
      let nearestHasSyn = false;

      const ptI = mapQuadUV(surface, pi.u, pi.v);
      const rI = computeRenderedRadii(pi.item, surface, pi.v, zoom);

      for (let j = 0; j < count; j += 1) {
        if (i === j) continue;
        const pj = particles[j];
        if (!pj) continue;

        const ptJ = mapQuadUV(surface, pj.u, pj.v);
        const rJ = computeRenderedRadii(pj.item, surface, pj.v, zoom);
        const minRx = rI.rx + rJ.rx + 0.018;
        const minRy = rI.ry + rJ.ry + 0.016;
        const normDist = Math.hypot(
          (ptJ.x - ptI.x) / minRx,
          (ptJ.y - ptI.y) / minRy,
        );

        if (normDist < nearestDist) {
          nearestDist = normDist;
          nearestIdx = j;
          nearestHasSyn =
            countSharedSynergies(pi.item.synergyTags, pj.item.synergyTags) > 0;
        }

        if (i < j && pi.item.heightClass !== pj.item.heightClass) {
          const du = pi.u - pj.u;
          if (Math.abs(du) < 0.12) {
            const dir = du >= 0 ? 1 : -1;
            const nudge = (0.12 - Math.abs(du)) * 0.2 * dir;
            pi.u += nudge;
            pj.u -= nudge;
          }
        }
      }

      if (nearestIdx >= 0 && nearestDist > 1.4) {
        const pn = particles[nearestIdx];
        if (pn) {
          const pull = nearestHasSyn ? 0.022 : 0.014;
          pi.u += (pn.u - pi.u) * pull;
          pi.v += (pn.v - pi.v) * (pull * 0.25);
        }
      }
    }

    // 2. Hard Repulsion (normDist < 1.08) — dead zone [1.08, 1.40] applies 0 force
    for (let i = 0; i < count; i += 1) {
      for (let j = i + 1; j < count; j += 1) {
        const pi = particles[i];
        const pj = particles[j];
        if (!pi || !pj) continue;

        const ptI = mapQuadUV(surface, pi.u, pi.v);
        const ptJ = mapQuadUV(surface, pj.u, pj.v);

        const rI = computeRenderedRadii(pi.item, surface, pi.v, zoom);
        const rJ = computeRenderedRadii(pj.item, surface, pj.v, zoom);

        const minRx = rI.rx + rJ.rx + 0.018;
        const minRy = rI.ry + rJ.ry + 0.016;

        let dx = ptJ.x - ptI.x;
        let dy = ptJ.y - ptI.y;
        if (Math.abs(dx) < 1e-5 && Math.abs(dy) < 1e-5) {
          dx = i < j ? -0.015 : 0.015;
          dy = 0.008;
        }

        const normDist = Math.hypot(dx / minRx, dy / minRy);
        if (normDist < 1.08) {
          const nx = dx / minRx / Math.max(1e-4, normDist);
          const ny = dy / minRy / Math.max(1e-4, normDist);
          const sepX = nx * minRx * (1.08 - normDist);
          const sepY = ny * minRy * (1.08 - normDist);

          const du = (sepX * 0.5 * 0.65) / quadSpanX;
          const dv = (sepY * 0.5 * 0.65) / quadSpanY;
          pi.u -= du;
          pj.u += du;
          pi.v -= dv;
          pj.v += dv;
        }

        // 2b. Visual Core AABB Separation — prevents front low items hiding rear tall/medium items
        const scaleI =
          computeRelativeItemScale(pi.item, surface.referenceSizeCm) *
          lerp(surface.farScale, surface.nearScale, pi.v) *
          zoom;
        const scaleJ =
          computeRelativeItemScale(pj.item, surface.referenceSizeCm) *
          lerp(surface.farScale, surface.nearScale, pj.v) *
          zoom;
        const boxI = computeCoreBoxAt(
          ptI.x,
          ptI.y,
          scaleI,
          pi.item,
          surface,
        ).core;
        const boxJ = computeCoreBoxAt(
          ptJ.x,
          ptJ.y,
          scaleJ,
          pj.item,
          surface,
        ).core;
        const ix1 = Math.max(boxI.x1, boxJ.x1);
        const iy1 = Math.max(boxI.y1, boxJ.y1);
        const ix2 = Math.min(boxI.x2, boxJ.x2);
        const iy2 = Math.min(boxI.y2, boxJ.y2);
        if (ix2 > ix1 && iy2 > iy1) {
          const interArea = (ix2 - ix1) * (iy2 - iy1);
          const minCoreArea = Math.max(1e-6, Math.min(boxI.area, boxJ.area));
          const overlapRatio = interArea / minCoreArea;
          if (overlapRatio > 0.03) {
            const penX = ix2 - ix1;
            const penY = iy2 - iy1;
            const centerI = (boxI.x1 + boxI.x2) * 0.5;
            const centerJ = (boxJ.x1 + boxJ.x2) * 0.5;
            const xDir =
              Math.abs(centerJ - centerI) > 1e-4
                ? centerJ >= centerI
                  ? 1
                  : -1
                : i < j
                  ? 1
                  : -1;
            const sameBand = pi.item.heightClass === pj.item.heightClass;
            if (!sameBand || penX <= penY * 1.65) {
              const pushU = clamp((penX * 0.48) / quadSpanX, 0.01, 0.052);
              pi.u -= pushU * xDir;
              pj.u += pushU * xDir;
            }
            if (sameBand && penY < penX * 0.85) {
              const yDir = boxJ.y >= boxI.y ? 1 : -1;
              const pushV = clamp((penY * 0.28) / quadSpanY, 0.004, 0.025);
              pi.v -= pushV * yDir;
              pj.v += pushV * yDir;
            } else if (!sameBand && overlapRatio > 0.12) {
              const yDir = boxJ.y >= boxI.y ? 1 : -1;
              const pushV = clamp((penY * 0.18) / quadSpanY, 0.003, 0.016);
              pi.v -= pushV * yDir;
              pj.v += pushV * yDir;
            }
          }
        }
      }
    }

    // 3. Whole-group centroid balancing + polygon footprint / viewport-edge containment
    const containFootprint = shouldContainFootprint(surface);
    const boundaryPoly = containFootprint
      ? getSurfaceBoundaryPolygon(surface)
      : null;

    let sumU = 0;
    for (const p of particles) sumU += p.u;
    const meanU = sumU / count;
    const shiftU = (0.5 - meanU) * 0.04;
    for (const p of particles) {
      if (containFootprint && boundaryPoly) {
        p.u = clamp(p.u + shiftU, 0.02, 0.98);
        p.v = clamp(p.v, p.vMin, p.vMax);
        const scale =
          computeRelativeItemScale(p.item, surface.referenceSizeCm) *
          lerp(surface.farScale, surface.nearScale, p.v) *
          zoom;
        const box = computeItemBoxNorm(
          scale,
          p.item.aspectRatio ?? 1.0,
          surface.baseItemWidthRatio,
        );
        const halfBaseW = computeFootprintHalfWidth(
          box.widthNorm,
          p.item.footprintW,
        );
        const proj = projectUVInsidePolygonFootprint(
          surface,
          boundaryPoly,
          p.u,
          p.v,
          p.vMin,
          p.vMax,
          halfBaseW,
        );
        p.u = proj.u;
        p.v = proj.v;

        let pt = mapQuadUV(surface, p.u, p.v);
        let nudged = false;
        if (pt.x - box.widthNorm * 0.5 < 0.015) {
          p.u = clamp(p.u + 0.025, 0.02, 0.98);
          nudged = true;
        } else if (pt.x + box.widthNorm * 0.5 > 0.985) {
          p.u = clamp(p.u - 0.025, 0.02, 0.98);
          nudged = true;
        }
        if (pt.y + box.heightNorm * 0.07 > 0.98) {
          p.v = clamp(p.v - 0.02, p.vMin, p.vMax);
          nudged = true;
        }
        if (nudged) {
          pt = mapQuadUV(surface, p.u, p.v);
          const reProj = projectUVInsidePolygonFootprint(
            surface,
            boundaryPoly,
            p.u,
            p.v,
            p.vMin,
            p.vMax,
            halfBaseW,
          );
          p.u = reProj.u;
          p.v = reProj.v;
        }
      } else {
        p.u = clamp(p.u + shiftU, 0.07, 0.93);
        p.v = clamp(p.v, p.vMin, p.vMax);
        const pt = mapQuadUV(surface, p.u, p.v);
        const scale =
          computeRelativeItemScale(p.item, surface.referenceSizeCm) *
          lerp(surface.farScale, surface.nearScale, p.v) *
          zoom;
        const box = computeItemBoxNorm(
          scale,
          p.item.aspectRatio ?? 1.0,
          surface.baseItemWidthRatio,
        );
        if (pt.x - box.widthNorm * 0.5 < 0.015) {
          p.u = clamp(p.u + 0.025, 0.07, 0.93);
        } else if (pt.x + box.widthNorm * 0.5 > 0.985) {
          p.u = clamp(p.u - 0.025, 0.07, 0.93);
        }
        if (pt.y + box.heightNorm * 0.07 > 0.98) {
          p.v = clamp(p.v - 0.02, p.vMin, p.vMax);
        }
      }
    }
  }

  let minNormDist = Number.POSITIVE_INFINITY;
  let headroomFactor = 1;
  let viewportClipFactor = 1;
  let footprintFitFactor = 1;
  let maxPairOverlap = 0;
  let minVisibleRatio = 1;

  const containFootprint = shouldContainFootprint(surface);
  const boundaryPoly = containFootprint
    ? getSurfaceBoundaryPolygon(surface)
    : null;

  const coreEntries: CoreBox[] = [];
  for (let i = 0; i < count; i += 1) {
    const pi = particles[i];
    if (!pi) continue;
    const ptI = mapQuadUV(surface, pi.u, pi.v);
    const relScaleI = computeRelativeItemScale(
      pi.item,
      surface.referenceSizeCm,
    );
    const scaleI =
      relScaleI * lerp(surface.farScale, surface.nearScale, pi.v) * zoom;
    const factorI = computeViewportSafetyFactor(
      ptI.x,
      ptI.y,
      scaleI,
      pi.item.aspectRatio ?? 1.0,
      surface.baseItemWidthRatio,
    );
    if (factorI < headroomFactor) headroomFactor = factorI;
    if (factorI < viewportClipFactor) viewportClipFactor = factorI;
    if (containFootprint && boundaryPoly) {
      const boxI = computeItemBoxNorm(
        scaleI,
        pi.item.aspectRatio ?? 1.0,
        surface.baseItemWidthRatio,
      );
      const halfBaseW = computeFootprintHalfWidth(
        boxI.widthNorm,
        pi.item.footprintW,
      );
      const fit = projectUVInsidePolygonFootprint(
        surface,
        boundaryPoly,
        pi.u,
        pi.v,
        pi.vMin,
        pi.vMax,
        halfBaseW,
      ).fitFactor;
      if (fit < footprintFitFactor) footprintFitFactor = fit;
    }
    coreEntries.push(
      computeCoreBoxAt(ptI.x, ptI.y, scaleI, pi.item, surface).core,
    );

    for (let j = i + 1; j < count; j += 1) {
      const pj = particles[j];
      if (!pj) continue;
      const ptJ = mapQuadUV(surface, pj.u, pj.v);
      const rI = computeRenderedRadii(pi.item, surface, pi.v, zoom);
      const rJ = computeRenderedRadii(pj.item, surface, pj.v, zoom);
      const minRx = rI.rx + rJ.rx + 0.018;
      const minRy = rI.ry + rJ.ry + 0.016;
      const normDist = Math.hypot(
        (ptJ.x - ptI.x) / minRx,
        (ptJ.y - ptI.y) / minRy,
      );
      if (normDist < minNormDist) minNormDist = normDist;
    }
  }

  for (let i = 0; i < coreEntries.length; i += 1) {
    const cA = coreEntries[i];
    if (!cA || cA.area <= 1e-8) continue;
    const occluders: CoreBox[] = [];
    for (let j = 0; j < coreEntries.length; j += 1) {
      if (i === j) continue;
      const cB = coreEntries[j];
      if (!cB) continue;
      const ix1 = Math.max(cA.x1, cB.x1);
      const iy1 = Math.max(cA.y1, cB.y1);
      const ix2 = Math.min(cA.x2, cB.x2);
      const iy2 = Math.min(cA.y2, cB.y2);
      if (ix2 > ix1 && iy2 > iy1) {
        const interW = ix2 - ix1;
        const interH = iy2 - iy1;
        const interArea = interW * interH;
        const minArea = Math.max(1e-8, Math.min(cA.area, cB.area));
        const pairOverlap = interArea / minArea;
        if (pairOverlap > maxPairOverlap) maxPairOverlap = pairOverlap;
        if (cB.y > cA.y) {
          occluders.push({
            x1: ix1,
            y1: iy1,
            x2: ix2,
            y2: iy2,
            w: interW,
            h: interH,
            area: interArea,
            y: cB.y,
          });
        }
      }
    }
    const vis = Math.max(0, 1 - sweepRectUnionArea(occluders) / cA.area);
    if (vis < minVisibleRatio) minVisibleRatio = vis;
  }

  return {
    particles,
    minNormDist,
    headroomFactor,
    maxPairOverlap,
    minVisibleRatio,
    viewportClipFactor,
    footprintFitFactor,
  };
}

export function computeDynamicSceneLayout(
  items: readonly SpatialItemInput[],
  surface: PerspectiveSurface,
  seed: string,
): PlacedSceneItem[] {
  const first = items[0];
  if (!first) return [];
  if (surface.layoutMode === "layered_stack") {
    return computeLayeredStackLayout(items, surface, seed);
  }

  const quadSpanX = Math.max(
    0.25,
    (Math.abs(surface.tableQuad.topRight.x - surface.tableQuad.topLeft.x) +
      Math.abs(
        surface.tableQuad.bottomRight.x - surface.tableQuad.bottomLeft.x,
      )) *
      0.5,
  );
  const quadSpanY = Math.max(
    0.2,
    (Math.abs(surface.tableQuad.bottomLeft.y - surface.tableQuad.topLeft.y) +
      Math.abs(
        surface.tableQuad.bottomRight.y - surface.tableQuad.topRight.y,
      )) *
      0.5,
  );

  const effectiveBands = getEffectiveBands(items);
  let zoom = computeAutoFitZoom(items, surface, quadSpanX, quadSpanY);

  if (items.length === 1) {
    const [vMin, vMax] = effectiveBands[first.heightClass];
    let u = 0.5;
    let v =
      first.heightClass === "tall"
        ? lerp(vMin, vMax, 0.72)
        : first.heightClass === "medium"
          ? lerp(vMin, vMax, 0.5)
          : lerp(vMin, vMax, 0.35);
    const relScale = computeRelativeItemScale(first, surface.referenceSizeCm);
    let scale = relScale * lerp(surface.farScale, surface.nearScale, v) * zoom;

    if (shouldContainFootprint(surface)) {
      const boundaryPoly = getSurfaceBoundaryPolygon(surface);
      const box = computeItemBoxNorm(
        scale,
        first.aspectRatio ?? 1.0,
        surface.baseItemWidthRatio,
      );
      const halfBaseW = computeFootprintHalfWidth(
        box.widthNorm,
        first.footprintW,
      );
      const proj = projectUVInsidePolygonFootprint(
        surface,
        boundaryPoly,
        u,
        v,
        vMin,
        vMax,
        halfBaseW,
      );
      u = proj.u;
      v = proj.v;
      scale = relScale * lerp(surface.farScale, surface.nearScale, v) * zoom;
      if (proj.fitFactor < 0.995) {
        scale *= proj.fitFactor * 0.97;
        const shrunkBox = computeItemBoxNorm(
          scale,
          first.aspectRatio ?? 1.0,
          surface.baseItemWidthRatio,
        );
        const shrunkHalf = computeFootprintHalfWidth(
          shrunkBox.widthNorm,
          first.footprintW,
        );
        const reProj = projectUVInsidePolygonFootprint(
          surface,
          boundaryPoly,
          u,
          v,
          vMin,
          vMax,
          shrunkHalf,
        );
        u = reProj.u;
        v = reProj.v;
      }
    }

    const pt = mapQuadUV(surface, u, v);
    const single: PlacedSceneItem[] = [
      {
        id: first.id,
        slug: first.slug,
        zone: first.zone,
        x: pt.x,
        y: pt.y,
        scale,
        zIndex: 10,
        depthV: v,
        u,
        v,
      },
    ];
    applyTopHeadroomGuard(single, items, surface);
    return single;
  }

  let pass = runPbdPass(
    items,
    surface,
    effectiveBands,
    seed,
    zoom,
    quadSpanX,
    quadSpanY,
  );
  for (
    let attempt = 0;
    attempt < 5 &&
    (pass.minNormDist < 0.96 ||
      pass.headroomFactor < 0.99 ||
      pass.viewportClipFactor < 0.99 ||
      pass.footprintFitFactor < 0.995 ||
      pass.maxPairOverlap > 0.2 ||
      pass.minVisibleRatio < 0.76);
    attempt += 1
  ) {
    const distScale =
      pass.minNormDist < 0.96 ? clamp(pass.minNormDist * 0.96, 0.8, 0.93) : 1;
    const visScale =
      pass.maxPairOverlap > 0.2 || pass.minVisibleRatio < 0.76 ? 0.88 : 1;
    const footprintScale =
      pass.footprintFitFactor < 0.995
        ? clamp(pass.footprintFitFactor * 0.96, 0.72, 0.95)
        : 1;
    const frameScale = Math.min(pass.headroomFactor, pass.viewportClipFactor);
    zoom = Math.max(
      0.45,
      zoom * Math.min(distScale, visScale, frameScale, footprintScale),
    );
    pass = runPbdPass(
      items,
      surface,
      effectiveBands,
      seed,
      zoom,
      quadSpanX,
      quadSpanY,
    );
  }

  const placed: PlacedSceneItem[] = pass.particles.map((p) => {
    const pt = mapQuadUV(surface, p.u, p.v);
    const relScale = computeRelativeItemScale(p.item, surface.referenceSizeCm);
    const scale =
      relScale * lerp(surface.farScale, surface.nearScale, p.v) * zoom;
    return {
      id: p.item.id,
      slug: p.item.slug,
      zone: p.item.zone,
      x: pt.x,
      y: pt.y,
      scale,
      zIndex: 10,
      depthV: p.v,
      u: p.u,
      v: p.v,
    };
  });

  applyTopHeadroomGuard(placed, items, surface);
  placed.sort((a, b) => a.y - b.y || a.id.localeCompare(b.id));
  return placed.map((entry, idx) => ({
    ...entry,
    zIndex: 10 + idx,
  }));
}

export function computeMultiZoneSceneLayout(
  items: readonly SpatialItemInput[],
  zones: Readonly<Record<string, PerspectiveSurface>>,
  defaultZone: string,
  seed: string,
): PlacedSceneItem[] {
  if (items.length === 0) return [];
  const fallbackSurface = zones[defaultZone] ?? Object.values(zones)[0];
  if (!fallbackSurface) return [];

  const buckets = new Map<string, SpatialItemInput[]>();
  for (const item of items) {
    const candidate = item.zone ?? defaultZone;
    const zoneId = zones[candidate] ? candidate : defaultZone;
    const bucket = buckets.get(zoneId);
    if (bucket) {
      bucket.push(item);
    } else {
      buckets.set(zoneId, [item]);
    }
  }

  const hasLayeredZone = Array.from(buckets.keys()).some(
    (zId) => (zones[zId] ?? fallbackSurface).layoutMode === "layered_stack",
  );

  // Deterministic zone ordering: layered_stack zones first (by zoneId), then scatter zones (by zoneId)
  const orderedZoneIds = Array.from(buckets.keys()).sort((a, b) => {
    const modeA =
      (zones[a] ?? fallbackSurface).layoutMode === "layered_stack" ? 0 : 1;
    const modeB =
      (zones[b] ?? fallbackSurface).layoutMode === "layered_stack" ? 0 : 1;
    return modeA - modeB || a.localeCompare(b);
  });

  const merged: PlacedSceneItem[] = [];
  for (const zoneId of orderedZoneIds) {
    const zoneItems = buckets.get(zoneId);
    if (!zoneItems) continue;
    const surface = zones[zoneId] ?? fallbackSurface;
    const placed = computeDynamicSceneLayout(
      zoneItems,
      surface,
      `${seed}:${zoneId}`,
    );
    for (const entry of placed) {
      merged.push({ ...entry, zone: zoneId });
    }
  }

  if (!hasLayeredZone) {
    merged.sort((a, b) => a.y - b.y || a.id.localeCompare(b.id));
  }
  return merged.map((entry, idx) => ({
    ...entry,
    zIndex: 10 + idx,
  }));
}
