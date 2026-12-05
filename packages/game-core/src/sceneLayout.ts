export type HeightClass = "tall" | "medium" | "low";

export interface QuadPoint {
  x: number;
  y: number;
}

export interface TableQuad {
  topLeft: QuadPoint;
  topRight: QuadPoint;
  bottomRight: QuadPoint;
  bottomLeft: QuadPoint;
}

export interface PerspectiveSurface {
  tableQuad: TableQuad;
  farScale: number;
  nearScale: number;
  baseItemWidthRatio: number;
  referenceSizeCm?: number;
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
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function fnv1a32(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mapQuadUV(
  surface: PerspectiveSurface,
  u: number,
  v: number,
): QuadPoint {
  const { topLeft, topRight, bottomRight, bottomLeft } = surface.tableQuad;
  const topX = lerp(topLeft.x, topRight.x, u);
  const topY = lerp(topLeft.y, topRight.y, u);
  const botX = lerp(bottomLeft.x, bottomRight.x, u);
  const botY = lerp(bottomLeft.y, bottomRight.y, u);
  return {
    x: lerp(topX, botX, v),
    y: lerp(topY, botY, v),
  };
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

export function computeRelativeItemScale(
  item: Pick<SpatialItemInput, "physicalScale" | "realSizeCm">,
  referenceSizeCm = 22,
): number {
  if (item.realSizeCm !== undefined && item.realSizeCm > 0) {
    const ratio = item.realSizeCm / Math.max(1, referenceSizeCm);
    return clamp(ratio ** 0.72, 0.42, 1.48);
  }
  return item.physicalScale;
}

export function computeItemBoxNorm(
  scale: number,
  aspectRatio: number,
  baseItemWidthRatio: number,
): { widthNorm: number; heightNorm: number } {
  const aspect = Math.max(0.28, aspectRatio);
  const maxDimW = baseItemWidthRatio * scale;
  if (aspect >= 1) {
    return {
      widthNorm: maxDimW,
      heightNorm: (maxDimW / aspect) * (16 / 9),
    };
  }
  return {
    widthNorm: maxDimW * aspect,
    heightNorm: maxDimW * (16 / 9),
  };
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

function computeHeadroomFactorForBox(
  y: number,
  scale: number,
  aspectRatio: number,
  baseItemWidthRatio: number,
): number {
  const box = computeItemBoxNorm(scale, aspectRatio, baseItemWidthRatio);
  const topY = y - box.heightNorm * 0.94;
  if (topY < 0.04 && box.heightNorm > 0) {
    const maxAllowedH = Math.max(0.05, y - 0.04);
    return clamp(maxAllowedH / (box.heightNorm * 0.94), 0.58, 1);
  }
  return 1;
}

function applyTopHeadroomGuard(
  placed: PlacedSceneItem[],
  items: readonly SpatialItemInput[],
  surface: PerspectiveSurface,
): void {
  const aspectById = new Map<string, number>();
  for (const it of items) {
    aspectById.set(it.id, Math.max(0.28, it.aspectRatio ?? 1.0));
  }
  let minFactor = 1;
  for (const entry of placed) {
    const aspect = aspectById.get(entry.id) ?? 1.0;
    const factor = computeHeadroomFactorForBox(
      entry.y,
      entry.scale,
      aspect,
      surface.baseItemWidthRatio,
    );
    if (factor < minFactor) {
      minFactor = factor;
    }
  }
  if (minFactor < 1) {
    for (const entry of placed) {
      entry.scale *= minFactor;
    }
  }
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

function runPbdPass(
  items: readonly SpatialItemInput[],
  surface: PerspectiveSurface,
  bands: Record<HeightClass, readonly [number, number]>,
  seed: string,
  zoom: number,
  quadSpanX: number,
  quadSpanY: number,
): { particles: Particle[]; minNormDist: number; headroomFactor: number } {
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
      }
    }

    // 3. Whole-group centroid balancing (keeps group centered without squeezing)
    let sumU = 0;
    for (const p of particles) sumU += p.u;
    const meanU = sumU / count;
    const shiftU = (0.5 - meanU) * 0.04;
    for (const p of particles) {
      p.u = clamp(p.u + shiftU, 0.07, 0.93);
      p.v = clamp(p.v, p.vMin, p.vMax);
    }
  }

  let minNormDist = Number.POSITIVE_INFINITY;
  let headroomFactor = 1;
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
    const factorI = computeHeadroomFactorForBox(
      ptI.y,
      scaleI,
      pi.item.aspectRatio ?? 1.0,
      surface.baseItemWidthRatio,
    );
    if (factorI < headroomFactor) {
      headroomFactor = factorI;
    }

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
      if (normDist < minNormDist) {
        minNormDist = normDist;
      }
    }
  }

  return { particles, minNormDist, headroomFactor };
}

export function computeDynamicSceneLayout(
  items: readonly SpatialItemInput[],
  surface: PerspectiveSurface,
  seed: string,
): PlacedSceneItem[] {
  const first = items[0];
  if (!first) return [];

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
    const u = 0.5;
    const v =
      first.heightClass === "tall"
        ? lerp(vMin, vMax, 0.72)
        : first.heightClass === "medium"
          ? lerp(vMin, vMax, 0.5)
          : lerp(vMin, vMax, 0.35);
    const pt = mapQuadUV(surface, u, v);
    const relScale = computeRelativeItemScale(first, surface.referenceSizeCm);
    const scale =
      relScale * lerp(surface.farScale, surface.nearScale, v) * zoom;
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
    attempt < 2 && (pass.minNormDist < 0.98 || pass.headroomFactor < 0.98);
    attempt += 1
  ) {
    const distScale =
      pass.minNormDist < 0.98 ? clamp(pass.minNormDist * 0.97, 0.82, 0.94) : 1;
    const headroomScale = pass.headroomFactor < 0.98 ? pass.headroomFactor : 1;
    zoom = Math.max(0.68, zoom * Math.min(distScale, headroomScale));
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

  const merged: PlacedSceneItem[] = [];
  for (const [zoneId, zoneItems] of buckets.entries()) {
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

  merged.sort((a, b) => a.y - b.y || a.id.localeCompare(b.id));
  return merged.map((entry, idx) => ({
    ...entry,
    zIndex: 10 + idx,
  }));
}
