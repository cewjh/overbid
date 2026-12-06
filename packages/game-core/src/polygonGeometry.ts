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

export interface SurfaceQuadInput {
  tableQuad: TableQuad;
  boundaryPolygon?: readonly QuadPoint[];
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function fnv1a32(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mapQuadUV(
  surface: { tableQuad: TableQuad },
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

export function getSurfaceBoundaryPolygon(
  surface: SurfaceQuadInput,
): QuadPoint[] {
  if (surface.boundaryPolygon && surface.boundaryPolygon.length >= 3) {
    return surface.boundaryPolygon.map((p) => ({ x: p.x, y: p.y }));
  }
  return [
    { ...surface.tableQuad.topLeft },
    { ...surface.tableQuad.topRight },
    { ...surface.tableQuad.bottomRight },
    { ...surface.tableQuad.bottomLeft },
  ];
}

function closestPointOnSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): { x: number; y: number; distSq: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  const t =
    lenSq > 1e-12
      ? clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1)
      : 0;
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const dx = px - cx;
  const dy = py - cy;
  return { x: cx, y: cy, distSq: dx * dx + dy * dy };
}

export function findClosestPolygonPoint(
  x: number,
  y: number,
  polygon: readonly QuadPoint[],
): QuadPoint {
  let best: QuadPoint = polygon[0] ?? { x, y };
  let bestDistSq = Number.POSITIVE_INFINITY;
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    if (!a || !b) continue;
    const hit = closestPointOnSegment(x, y, a.x, a.y, b.x, b.y);
    if (hit.distSq < bestDistSq) {
      bestDistSq = hit.distSq;
      best = { x: hit.x, y: hit.y };
    }
  }
  return best;
}

export function isPointInPolygon(
  x: number,
  y: number,
  polygon: readonly QuadPoint[],
): boolean {
  if (polygon.length < 3) return false;
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    if (!a || !b) continue;
    const hit = closestPointOnSegment(x, y, a.x, a.y, b.x, b.y);
    if (hit.distSq <= 1e-9) return true;
  }
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const pi = polygon[i];
    const pj = polygon[j];
    if (!pi || !pj) continue;
    const intersect =
      pi.y > y !== pj.y > y &&
      x < ((pj.x - pi.x) * (y - pi.y)) / (pj.y - pi.y + 1e-12) + pi.x;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function computePolygonArea16x9(polygon: readonly QuadPoint[]): number {
  if (polygon.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    if (!a || !b) continue;
    sum += a.x * 16 * (b.y * 9) - b.x * 16 * (a.y * 9);
  }
  return Math.abs(sum) * 0.5;
}

export function computePolygonCentroid(
  polygon: readonly QuadPoint[],
): QuadPoint {
  if (polygon.length === 0) return { x: 0.5, y: 0.5 };
  let twiceArea = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    if (!a || !b) continue;
    const cross = a.x * b.y - b.x * a.y;
    twiceArea += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  if (Math.abs(twiceArea) > 1e-8) {
    return { x: cx / (3 * twiceArea), y: cy / (3 * twiceArea) };
  }
  let avgX = 0;
  let avgY = 0;
  for (const p of polygon) {
    avgX += p.x;
    avgY += p.y;
  }
  return { x: avgX / polygon.length, y: avgY / polygon.length };
}

export function computeHorizontalChord(
  polygon: readonly QuadPoint[],
  y: number,
): { minX: number; maxX: number } | null {
  if (polygon.length < 3) return null;
  const xs: number[] = [];
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    if (!a || !b) continue;
    if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
      const t = (y - a.y) / (b.y - a.y);
      xs.push(a.x + t * (b.x - a.x));
    }
  }
  if (xs.length < 2) return null;
  xs.sort((a, b) => a - b);
  let bestSpan = -1;
  let best: { minX: number; maxX: number } | null = null;
  for (let i = 0; i + 1 < xs.length; i += 2) {
    const minX = xs[i];
    const maxX = xs[i + 1];
    if (minX === undefined || maxX === undefined) continue;
    const span = maxX - minX;
    if (span > bestSpan) {
      bestSpan = span;
      best = { minX, maxX };
    }
  }
  return best;
}

export function computeVerticalChord(
  polygon: readonly QuadPoint[],
  x: number,
): { minY: number; maxY: number } | null {
  if (polygon.length < 3) return null;
  const ys: number[] = [];
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    if (!a || !b) continue;
    if ((a.x <= x && b.x > x) || (b.x <= x && a.x > x)) {
      const t = (x - a.x) / (b.x - a.x);
      ys.push(a.y + t * (b.y - a.y));
    }
  }
  if (ys.length < 2) return null;
  ys.sort((a, b) => a - b);
  let bestSpan = -1;
  let best: { minY: number; maxY: number } | null = null;
  for (let i = 0; i + 1 < ys.length; i += 2) {
    const minY = ys[i];
    const maxY = ys[i + 1];
    if (minY === undefined || maxY === undefined) continue;
    const span = maxY - minY;
    if (span > bestSpan) {
      bestSpan = span;
      best = { minY, maxY };
    }
  }
  return best;
}

export function computeVisualBoxCorners(
  x: number,
  y: number,
  widthNorm: number,
  heightNorm: number,
  baselineY: number,
  rotationDeg = 0,
  insetRatio = 0.08,
): [QuadPoint, QuadPoint, QuadPoint, QuadPoint] {
  const halfFrac = Math.max(0.1, 0.5 - insetRatio);
  const hw16 = widthNorm * halfFrac * 16;
  const hh9 = heightNorm * halfFrac * 9;
  const pivotX16 = x * 16;
  const pivotY9 = (y - baselineY * heightNorm + 0.5 * heightNorm) * 9;
  const rad = (rotationDeg * Math.PI) / 180;
  const cosR = Math.cos(rad);
  const sinR = Math.sin(rad);
  const rotateCorner = (lx: number, ly: number): QuadPoint => ({
    x: (pivotX16 + lx * cosR - ly * sinR) / 16,
    y: (pivotY9 + lx * sinR + ly * cosR) / 9,
  });
  return [
    rotateCorner(-hw16, -hh9),
    rotateCorner(hw16, -hh9),
    rotateCorner(hw16, hh9),
    rotateCorner(-hw16, hh9),
  ];
}

export function computeRelativeItemScale(
  item: { physicalScale: number; realSizeCm?: number },
  referenceSizeCm = 22,
): number {
  if (item.realSizeCm !== undefined && item.realSizeCm > 0) {
    const ratio = item.realSizeCm / Math.max(1, referenceSizeCm);
    return clamp(ratio ** 0.85, 0.4, 1.75);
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

export function computeViewportSafetyFactor(
  x: number,
  y: number,
  scale: number,
  aspectRatio: number,
  baseItemWidthRatio: number,
): number {
  const box = computeItemBoxNorm(scale, aspectRatio, baseItemWidthRatio);
  let factor = 1;
  const topH = box.heightNorm * 0.94;
  if (topH > 0 && y - topH < 0.04) {
    factor = Math.min(factor, Math.max(0.48, (y - 0.04) / topH));
  }
  const botH = box.heightNorm * 0.07;
  if (botH > 0 && y + botH > 0.98) {
    factor = Math.min(factor, Math.max(0.55, (0.98 - y) / botH));
  }
  const halfW = box.widthNorm * 0.5;
  if (halfW > 0 && x - halfW < 0.015) {
    factor = Math.min(factor, Math.max(0.55, (x - 0.015) / halfW));
  }
  if (halfW > 0 && x + halfW > 0.985) {
    factor = Math.min(factor, Math.max(0.55, (0.985 - x) / halfW));
  }
  return factor;
}

export function applyTopHeadroomGuard(
  placed: Array<{
    id: string;
    slug: string;
    x: number;
    y: number;
    scale: number;
  }>,
  items: ReadonlyArray<{ id: string; slug: string; aspectRatio?: number }>,
  surface: { baseItemWidthRatio: number },
): void {
  const aspectById = new Map<string, number>();
  const aspectBySlug = new Map<string, number>();
  for (const it of items) {
    const aspect = Math.max(0.28, it.aspectRatio ?? 1.0);
    aspectById.set(it.id, aspect);
    aspectBySlug.set(it.slug, aspect);
  }
  let minFactor = 1;
  for (const entry of placed) {
    const baseId = entry.id.includes("#p")
      ? entry.id.slice(0, entry.id.lastIndexOf("#p"))
      : entry.id;
    const aspect =
      aspectById.get(entry.id) ??
      aspectById.get(baseId) ??
      aspectBySlug.get(entry.slug) ??
      1.0;
    const factor = computeViewportSafetyFactor(
      entry.x,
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

export function computeFootprintHalfWidth(
  widthNorm: number,
  footprintW = 0.78,
): number {
  return widthNorm * clamp(footprintW, 0.35, 1.0) * 0.44;
}

export function projectUVInsidePolygonFootprint(
  surface: { tableQuad: TableQuad },
  polygon: readonly QuadPoint[],
  u: number,
  v: number,
  vMin: number,
  vMax: number,
  halfBaseW: number,
): { u: number; v: number; fitFactor: number } {
  const solveUAtV = (vCur: number, targetX: number): number => {
    const leftX = lerp(
      surface.tableQuad.topLeft.x,
      surface.tableQuad.bottomLeft.x,
      vCur,
    );
    const rightX = lerp(
      surface.tableQuad.topRight.x,
      surface.tableQuad.bottomRight.x,
      vCur,
    );
    return clamp(
      (targetX - leftX) / Math.max(1e-5, rightX - leftX),
      0.02,
      0.98,
    );
  };

  let curV = clamp(v, vMin, vMax);
  let pt = mapQuadUV(surface, u, curV);
  let chord = computeHorizontalChord(polygon, pt.y);

  if (!chord || chord.maxX - chord.minX < halfBaseW * 2) {
    const samples: number[] = [curV];
    const steps = 10;
    for (let i = 0; i <= steps; i += 1) {
      samples.push(lerp(vMin, vMax, i / steps));
    }

    let bestValidV: number | null = null;
    let bestValidDist = Number.POSITIVE_INFINITY;
    let bestWideV: number | null = null;
    let bestSpan = -1;

    for (const vCand of samples) {
      const yCand = mapQuadUV(surface, 0.5, vCand).y;
      const cCand = computeHorizontalChord(polygon, yCand);
      if (!cCand) continue;
      const spanCand = cCand.maxX - cCand.minX;
      if (spanCand >= halfBaseW * 2) {
        const dist = Math.abs(vCand - curV);
        if (dist < bestValidDist) {
          bestValidDist = dist;
          bestValidV = vCand;
        }
      }
      if (spanCand > bestSpan) {
        bestSpan = spanCand;
        bestWideV = vCand;
      }
    }

    const pickedV = bestValidV ?? bestWideV;
    if (pickedV !== null) {
      curV = clamp(pickedV, vMin, vMax);
      pt = mapQuadUV(surface, u, curV);
      chord = computeHorizontalChord(polygon, pt.y);
    }
  }

  if (!chord) {
    const snapped = findClosestPolygonPoint(pt.x, pt.y, polygon);
    return {
      u: solveUAtV(curV, snapped.x),
      v: clamp(curV, vMin, vMax),
      fitFactor: 0.75,
    };
  }

  const span = chord.maxX - chord.minX;
  const margin = 0.002;
  const reqHalf = halfBaseW + margin;
  const safeMinX = chord.minX + reqHalf;
  const safeMaxX = chord.maxX - reqHalf;
  const fitFactor =
    safeMinX <= safeMaxX
      ? 1
      : clamp(span / Math.max(1e-5, reqHalf * 2), 0.5, 1);
  const targetX =
    safeMinX <= safeMaxX
      ? clamp(pt.x, safeMinX, safeMaxX)
      : (chord.minX + chord.maxX) * 0.5;
  let uNext = solveUAtV(curV, targetX);

  for (let refine = 0; refine < 4; refine += 1) {
    const ptRef = mapQuadUV(surface, uNext, curV);
    const chordRef = computeHorizontalChord(polygon, ptRef.y);
    if (!chordRef) break;
    const minRef = chordRef.minX + reqHalf;
    const maxRef = chordRef.maxX - reqHalf;
    const targetRef =
      minRef <= maxRef
        ? clamp(ptRef.x, minRef, maxRef)
        : (chordRef.minX + chordRef.maxX) * 0.5;
    uNext = solveUAtV(curV, targetRef);
  }

  return {
    u: uNext,
    v: clamp(curV, vMin, vMax),
    fitFactor,
  };
}
