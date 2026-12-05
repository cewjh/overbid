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
}

export interface SpatialItemInput {
  id: string;
  slug: string;
  heightClass: HeightClass;
  physicalScale: number;
  footprintW: number;
  synergyTags: string[];
}

export interface PlacedSceneItem {
  id: string;
  slug: string;
  x: number;
  y: number;
  scale: number;
  zIndex: number;
  depthV: number;
  u: number;
  v: number;
}

const HEIGHT_BANDS: Record<HeightClass, readonly [number, number]> = {
  tall: [0.22, 0.38],
  medium: [0.42, 0.64],
  low: [0.56, 0.88],
};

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

function countSharedSynergies(
  a: readonly string[],
  b: readonly string[],
): number {
  if (a.length === 0 || b.length === 0) return 0;
  let count = 0;
  for (const tag of a) {
    if (tag === "trap") continue;
    if (b.includes(tag)) count += 1;
  }
  return count;
}

function getCrowdScale(count: number): number {
  if (count <= 3) return 1.0;
  if (count === 4) return 0.94;
  if (count === 5) return 0.89;
  return 0.84;
}

export function computeDynamicSceneLayout(
  items: readonly SpatialItemInput[],
  surface: PerspectiveSurface,
  seed: string,
): PlacedSceneItem[] {
  const first = items[0];
  if (!first) return [];

  const crowdScale = getCrowdScale(items.length);

  if (items.length === 1) {
    const [vMin, vMax] = HEIGHT_BANDS[first.heightClass];
    const u = 0.5;
    const v =
      first.heightClass === "tall"
        ? lerp(vMin, vMax, 0.72)
        : first.heightClass === "medium"
          ? lerp(vMin, vMax, 0.5)
          : lerp(vMin, vMax, 0.25);
    const pt = mapQuadUV(surface, u, v);
    const scale =
      first.physicalScale *
      lerp(surface.farScale, surface.nearScale, v) *
      crowdScale;
    return [
      {
        id: first.id,
        slug: first.slug,
        x: pt.x,
        y: pt.y,
        scale,
        zIndex: 10,
        depthV: v,
        u,
        v,
      },
    ];
  }

  const rng = mulberry32(fnv1a32(`${seed}:${items.length}`));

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

  const count = items.length;
  const bandOrder = new Map<HeightClass, number[]>([
    ["tall", []],
    ["medium", []],
    ["low", []],
  ]);

  items.forEach((it, idx) => {
    bandOrder.get(it.heightClass)?.push(idx);
  });

  interface Particle {
    item: SpatialItemInput;
    u: number;
    v: number;
    vMin: number;
    vMax: number;
  }

  const particles: Particle[] = items.map((item) => {
    const [vMin, vMax] = HEIGHT_BANDS[item.heightClass];
    return {
      item,
      u: 0.5,
      v: (vMin + vMax) * 0.5,
      vMin,
      vMax,
    };
  });

  const uMin = count === 2 ? 0.28 : 0.12;
  const uMax = count === 2 ? 0.72 : 0.88;

  for (const [hClass, indices] of bandOrder.entries()) {
    const [vMin, vMax] = HEIGHT_BANDS[hClass];
    const m = indices.length;
    if (m === 0) continue;
    indices.forEach((itemIdx, pos) => {
      const target = particles[itemIdx];
      if (!target) return;
      const t = m === 1 ? 0.5 : pos / (m - 1);
      const baseU = lerp(uMin, uMax, t);
      const jitterU = (rng() - 0.5) * 0.04;
      const baseV =
        m === 1
          ? lerp(vMin, vMax, hClass === "tall" ? 0.55 : 0.48)
          : lerp(vMin, vMax, 0.25 + ((pos % 2) * 0.45 + rng() * 0.15));
      target.u = clamp(baseU + jitterU, 0.1, 0.9);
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
        pTall.u = 0.36;
        pLow.u = 0.64;
      }
    }
  }

  const iterations = 56;
  for (let iter = 0; iter < iterations; iter += 1) {
    for (let i = 0; i < count; i += 1) {
      const pi = particles[i];
      if (!pi) continue;
      // Very gentle centering only when there are <= 2 items
      if (count <= 2) {
        pi.u += (0.5 - pi.u) * 0.003;
      }

      for (let j = i + 1; j < count; j += 1) {
        const pj = particles[j];
        if (!pj) continue;
        const syn = countSharedSynergies(
          pi.item.synergyTags,
          pj.item.synergyTags,
        );
        if (syn > 0) {
          const du = pj.u - pi.u;
          const dv = pj.v - pi.v;
          const uvDist = Math.hypot(du, dv);
          if (uvDist > 0.28) {
            const pull = Math.min(0.035, 0.012 * syn);
            pi.u += du * pull;
            pj.u -= du * pull;
            pi.v += dv * (pull * 0.25);
            pj.v -= dv * (pull * 0.25);
          }
        }

        if (pi.item.heightClass !== pj.item.heightClass) {
          const du = pi.u - pj.u;
          if (Math.abs(du) < 0.13) {
            const dir = du >= 0 ? 1 : -1;
            const nudge = (0.13 - Math.abs(du)) * 0.28 * dir;
            pi.u += nudge;
            pj.u -= nudge;
          }
        }
      }
    }

    for (let i = 0; i < count; i += 1) {
      for (let j = i + 1; j < count; j += 1) {
        const pi = particles[i];
        const pj = particles[j];
        if (!pi || !pj) continue;

        const ptI = mapQuadUV(surface, pi.u, pi.v);
        const ptJ = mapQuadUV(surface, pj.u, pj.v);

        const wI =
          surface.baseItemWidthRatio *
          pi.item.physicalScale *
          lerp(surface.farScale, surface.nearScale, pi.v) *
          crowdScale;
        const wJ =
          surface.baseItemWidthRatio *
          pj.item.physicalScale *
          lerp(surface.farScale, surface.nearScale, pj.v) *
          crowdScale;

        const rxI = 0.5 * wI * Math.max(0.75, pi.item.footprintW);
        const rxJ = 0.5 * wJ * Math.max(0.75, pj.item.footprintW);
        const ryI = rxI * 0.55;
        const ryJ = rxJ * 0.55;

        const minRx = rxI + rxJ + 0.036;
        const minRy = ryI + ryJ + 0.028;

        let dx = ptJ.x - ptI.x;
        let dy = ptJ.y - ptI.y;
        if (Math.abs(dx) < 1e-5 && Math.abs(dy) < 1e-5) {
          dx = i < j ? -0.015 : 0.015;
          dy = 0.008;
        }

        const normDist = Math.hypot(dx / minRx, dy / minRy);
        if (normDist < 1.0) {
          const overlap = 1.0 - normDist;
          const pushX = (dx / Math.max(1e-4, normDist)) * overlap * 0.6;
          const pushY = (dy / Math.max(1e-4, normDist)) * overlap * 0.6;

          const du = pushX / quadSpanX;
          const dv = pushY / quadSpanY;
          pi.u -= du;
          pj.u += du;
          pi.v -= dv;
          pj.v += dv;
        }
      }
    }

    for (const p of particles) {
      p.u = clamp(p.u, 0.1, 0.9);
      p.v = clamp(p.v, p.vMin, p.vMax);
    }
  }

  const placed: PlacedSceneItem[] = particles.map((p) => {
    const pt = mapQuadUV(surface, p.u, p.v);
    const scale =
      p.item.physicalScale *
      lerp(surface.farScale, surface.nearScale, p.v) *
      crowdScale;
    return {
      id: p.item.id,
      slug: p.item.slug,
      x: pt.x,
      y: pt.y,
      scale,
      zIndex: 10,
      depthV: p.v,
      u: p.u,
      v: p.v,
    };
  });

  placed.sort((a, b) => a.y - b.y || a.id.localeCompare(b.id));
  return placed.map((entry, idx) => ({
    ...entry,
    zIndex: 10 + idx,
  }));
}
