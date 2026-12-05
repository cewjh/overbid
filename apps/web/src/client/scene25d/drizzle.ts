import {
  computeHorizontalChord,
  computePolygonCentroid,
  computeVerticalChord,
  getSurfaceBoundaryPolygon,
  isPointInPolygon,
  type PerspectiveSurface,
  type PlacedSceneItem,
  type QuadPoint,
} from "@overbid/game-core";
import type { DrizzleStyleConfig } from "./types.js";

function hashDrizzleSeed(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) / 4294967296;
}

function drawDrizzleRibbon(params: {
  ctx: CanvasRenderingContext2D;
  pts: ReadonlyArray<{ x: number; y: number }>;
  bodyColors: readonly [string, string, string];
  shadowRgba: string;
  highlightRgba: string;
  lineW: number;
  alpha: number;
  bodyAlpha: number;
  seedOffset: number;
  boundaryPoly: readonly QuadPoint[];
  offsetX: number;
  offsetY: number;
  drawW: number;
  drawH: number;
}): void {
  const {
    ctx,
    pts,
    bodyColors,
    shadowRgba,
    highlightRgba,
    lineW,
    alpha,
    bodyAlpha,
    seedOffset,
    boundaryPoly,
    offsetX,
    offsetY,
    drawW,
    drawH,
  } = params;
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (!first || !last || pts.length < 4) return;

  // Build thin variable-width organic stream polygon (slightly thicker at turnaround bends)
  const leftEdge: Array<{ x: number; y: number }> = [];
  const rightEdge: Array<{ x: number; y: number }> = [];
  const innerLeft: Array<{ x: number; y: number }> = [];
  const innerRight: Array<{ x: number; y: number }> = [];
  const normals: Array<{ nx: number; ny: number; width: number }> = [];

  for (let i = 0; i < pts.length; i += 1) {
    const prev = pts[Math.max(0, i - 1)] ?? first;
    const curr = pts[i] ?? first;
    const next = pts[Math.min(pts.length - 1, i + 1)] ?? last;
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.max(1e-4, Math.hypot(tx, ty));
    const nx = -ty / len;
    const ny = tx / len;

    const t = i / (pts.length - 1);
    const endTaper =
      Math.sin(Math.min(1, t * 4.5) * Math.PI * 0.5) *
      Math.sin(Math.min(1, (1 - t) * 4.5) * Math.PI * 0.5);
    const horizRatio = Math.abs(tx) / len;
    const turnPool = 0.62 + (1 - horizRatio) * 0.65;
    const microRipple = 0.88 + 0.2 * Math.sin(i * 1.4 + seedOffset * 2.7);
    const halfW = Math.max(
      0.9,
      lineW * 0.5 * endTaper * turnPool * microRipple,
    );

    normals.push({ nx, ny, width: halfW });
    leftEdge.push({ x: curr.x + nx * halfW, y: curr.y + ny * halfW });
    rightEdge.push({ x: curr.x - nx * halfW, y: curr.y - ny * halfW });
    innerLeft.push({
      x: curr.x + nx * halfW * 0.38,
      y: curr.y + ny * halfW * 0.38,
    });
    innerRight.push({
      x: curr.x - nx * halfW * 0.38,
      y: curr.y - ny * halfW * 0.38,
    });
  }

  const traceClosedPolygon = (
    lPts: ReadonlyArray<{ x: number; y: number }>,
    rPts: ReadonlyArray<{ x: number; y: number }>,
  ) => {
    const start = lPts[0];
    if (!start) return;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    for (let i = 1; i < lPts.length; i += 1) {
      const p = lPts[i];
      if (p) ctx.lineTo(p.x, p.y);
    }
    for (let i = rPts.length - 1; i >= 0; i -= 1) {
      const p = rPts[i];
      if (p) ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
  };

  ctx.save();

  // 1. Tight contact edge shadow directly beneath the liquid ribbon
  ctx.save();
  ctx.globalAlpha = alpha * 0.3;
  ctx.translate(lineW * 0.05, lineW * 0.1);
  traceClosedPolygon(leftEdge, rightEdge);
  ctx.fillStyle = shadowRgba;
  ctx.fill();
  ctx.restore();

  // 2. Single clean translucent glaze body (alpha baked so underlying toppings show through)
  ctx.save();
  ctx.globalAlpha = alpha * bodyAlpha;
  traceClosedPolygon(leftEdge, rightEdge);
  const grad = ctx.createLinearGradient(
    first.x,
    first.y - lineW,
    last.x,
    last.y + lineW,
  );
  grad.addColorStop(0, bodyColors[0]);
  grad.addColorStop(0.5, bodyColors[1]);
  grad.addColorStop(1, bodyColors[2]);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  // 3. Subtle narrow central meniscus shading (0.38 width, low alpha — no muddy solid slab)
  ctx.save();
  ctx.globalAlpha = alpha * Math.min(0.42, bodyAlpha * 0.44);
  traceClosedPolygon(innerLeft, innerRight);
  ctx.fillStyle = bodyColors[2];
  ctx.fill();
  ctx.restore();

  // 4. Fine broken directional specular wet glints along lit curves
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 2; i < pts.length - 2; i += 1) {
    const nrm = normals[i];
    const p0 = pts[i];
    const p1 = pts[i + 1];
    if (!nrm || !p0 || !p1) continue;
    const lightAlign = -nrm.nx * 0.65 - nrm.ny * 0.75;
    if (lightAlign < 0.36 || i % 3 !== 1) continue;
    ctx.globalAlpha = alpha * 0.46 * Math.min(1, lightAlign);
    ctx.strokeStyle = highlightRgba;
    ctx.lineWidth = Math.max(0.7, nrm.width * 0.24);
    ctx.beginPath();
    ctx.moveTo(
      p0.x - nrm.nx * nrm.width * 0.2,
      p0.y - nrm.ny * nrm.width * 0.2,
    );
    ctx.lineTo(
      p1.x - nrm.nx * nrm.width * 0.2,
      p1.y - nrm.ny * nrm.width * 0.2,
    );
    ctx.stroke();
  }
  ctx.restore();

  // 5. Hard polygon-clamped micro-droplets strictly inside boundaryPolygon
  const isDropletInsidePolygon = (px: number, py: number, radPx: number) => {
    const nx = (px - offsetX) / Math.max(1, drawW);
    const ny = (py - offsetY) / Math.max(1, drawH);
    const padX = (radPx * 1.4) / Math.max(1, drawW);
    const padY = (radPx * 1.4) / Math.max(1, drawH);
    return (
      isPointInPolygon(nx, ny, boundaryPoly) &&
      isPointInPolygon(nx - padX, ny, boundaryPoly) &&
      isPointInPolygon(nx + padX, ny, boundaryPoly) &&
      isPointInPolygon(nx, ny - padY, boundaryPoly) &&
      isPointInPolygon(nx, ny + padY, boundaryPoly)
    );
  };

  const beadFracs = [0.12, 0.27, 0.44, 0.61, 0.78, 0.89];
  for (let i = 0; i < beadFracs.length; i += 1) {
    const frac = beadFracs[i];
    if (frac === undefined) continue;
    const pIdx = Math.min(
      pts.length - 1,
      Math.max(0, Math.floor(pts.length * frac)),
    );
    const pt = pts[pIdx];
    if (!pt) continue;
    const jitter = Math.sin(seedOffset * 7.3 + i * 2.4);
    const jitter2 = Math.cos(seedOffset * 4.1 + i * 1.9);
    const bx = pt.x + jitter * lineW * 0.95;
    const by = pt.y + jitter2 * lineW * 0.8;
    const r = lineW * (0.2 + 0.16 * Math.abs(jitter));
    if (!isDropletInsidePolygon(bx, by, r)) continue;

    ctx.globalAlpha = alpha * 0.26;
    ctx.fillStyle = shadowRgba;
    ctx.beginPath();
    ctx.ellipse(
      bx + r * 0.15,
      by + r * 0.2,
      r * 1.18,
      r * 0.88,
      jitter * 0.8,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    ctx.globalAlpha = alpha * bodyAlpha;
    ctx.fillStyle = bodyColors[1];
    ctx.beginPath();
    ctx.ellipse(bx, by, r * 1.14, r * 0.85, jitter * 0.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = alpha * 0.6;
    ctx.fillStyle = highlightRgba;
    ctx.beginPath();
    ctx.arc(
      bx - r * 0.26,
      by - r * 0.24,
      Math.max(0.8, r * 0.26),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  ctx.restore();
}

export function drawGlossySauceDrizzle(params: {
  ctx: CanvasRenderingContext2D;
  surface: PerspectiveSurface;
  placed: PlacedSceneItem;
  drizzle: DrizzleStyleConfig;
  offsetX: number;
  offsetY: number;
  drawW: number;
  drawH: number;
  alpha: number;
}): void {
  const {
    ctx,
    surface,
    placed,
    drizzle,
    offsetX,
    offsetY,
    drawW,
    drawH,
    alpha,
  } = params;
  const seedPhase = hashDrizzleSeed(placed.id || placed.slug) * Math.PI * 2;
  const lineW = Math.max(2.4, (drizzle.strokeWidthRatio ?? 0.0085) * drawW);
  const steps = 64;
  // Asymmetric organic hand-squeeze oscillation count (~2.6–3.6 gentle S-sweeps)
  const rawPasses = drizzle.passes ?? 3.1;
  const passes = Math.max(2.2, Math.min(3.8, rawPasses));
  const bodyAlpha = drizzle.bodyAlpha ?? 0.7;

  const poly = getSurfaceBoundaryPolygon(surface);
  const centroid = computePolygonCentroid(poly);
  let polyMinX = 1;
  let polyMaxX = 0;
  let polyMinY = 1;
  let polyMaxY = 0;
  for (const pt of poly) {
    if (pt.x < polyMinX) polyMinX = pt.x;
    if (pt.x > polyMaxX) polyMaxX = pt.x;
    if (pt.y < polyMinY) polyMinY = pt.y;
    if (pt.y > polyMaxY) polyMaxY = pt.y;
  }
  const midChord = computeHorizontalChord(poly, centroid.y);
  const chordSpanX = midChord
    ? midChord.maxX - midChord.minX
    : Math.max(0.15, polyMaxX - polyMinX);
  const chordCenterX = midChord
    ? (midChord.minX + midChord.maxX) * 0.5
    : centroid.x;

  const buildWavePoints = (
    phase: number,
    yCenterShift: number,
  ): Array<{ x: number; y: number }> => {
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      // Confined over filling core (0.56 * chordSpanX) with asymmetric organic flow drift
      const xDrift =
        Math.sin(t * Math.PI * 2.3 + phase) * chordSpanX * 0.022 +
        Math.cos(t * Math.PI * 1.4 + phase * 0.6) * chordSpanX * 0.012;
      let rawX = chordCenterX + (t - 0.5) * chordSpanX * 0.56 + xDrift;
      const vChord = computeVerticalChord(poly, rawX);
      const chordSpanY = vChord
        ? vChord.maxY - vChord.minY
        : Math.max(0.12, polyMaxY - polyMinY) * 0.6;
      const chordCenterY = vChord
        ? (vChord.minY + vChord.maxY) * 0.5
        : centroid.y;
      // Variable-amplitude asymmetric S-curves instead of uniform sawtooth peaks
      const envelope = 0.65 + 0.35 * Math.sin(t * Math.PI);
      const waveA = Math.sin(
        t * Math.PI * passes + phase + Math.sin(t * 3.7 + phase) * 0.55,
      );
      const waveB = Math.sin(t * Math.PI * (passes * 1.65) + phase * 1.4);
      const ampMod = 0.72 + 0.34 * Math.sin(t * Math.PI * 1.9 + phase * 0.8);
      const wave = (waveA * 0.23 + waveB * 0.07) * ampMod * envelope;

      let rawY = chordCenterY + yCenterShift * chordSpanY + wave * chordSpanY;
      if (vChord) {
        const marginY = chordSpanY * 0.2;
        rawY = Math.max(
          vChord.minY + marginY,
          Math.min(vChord.maxY - marginY, rawY),
        );
      }
      const hChord = computeHorizontalChord(poly, rawY);
      if (hChord) {
        const marginX = (hChord.maxX - hChord.minX) * 0.14;
        rawX = Math.max(
          hChord.minX + marginX,
          Math.min(hChord.maxX - marginX, rawX),
        );
      }
      pts.push({
        x: offsetX + rawX * drawW,
        y: offsetY + rawY * drawH,
      });
    }
    return pts;
  };

  const primaryPts = buildWavePoints(seedPhase, 0);
  drawDrizzleRibbon({
    ctx,
    pts: primaryPts,
    bodyColors: drizzle.bodyColors,
    shadowRgba: drizzle.shadowRgba,
    highlightRgba: drizzle.highlightRgba,
    lineW,
    alpha,
    bodyAlpha,
    seedOffset: seedPhase,
    boundaryPoly: poly,
    offsetX,
    offsetY,
    drawW,
    drawH,
  });

  if (drizzle.secondaryBodyColors) {
    const secondaryPts = buildWavePoints(seedPhase + Math.PI * 0.92, 0.06);
    drawDrizzleRibbon({
      ctx,
      pts: secondaryPts,
      bodyColors: drizzle.secondaryBodyColors,
      shadowRgba: drizzle.shadowRgba,
      highlightRgba: drizzle.secondaryHighlightRgba ?? drizzle.highlightRgba,
      lineW: lineW * 0.9,
      alpha,
      bodyAlpha: Math.min(0.9, bodyAlpha + 0.06),
      seedOffset: seedPhase + 1.35,
      boundaryPoly: poly,
      offsetX,
      offsetY,
      drawW,
      drawH,
    });
  }
}
