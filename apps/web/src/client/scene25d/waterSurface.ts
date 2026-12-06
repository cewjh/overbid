import type { SurfaceWaterStyle } from "@overbid/game-core";

export interface WaterSurfaceDrawParams {
  ctx: CanvasRenderingContext2D;
  sprite: CanvasImageSource;
  spriteWidth: number;
  spriteHeight: number;
  px: number;
  py: number;
  itemW: number;
  itemH: number;
  baselineY: number;
  footprintWidthRatio: number;
  contactAoOpacity: number;
  liftPx: number;
  alpha: number;
  waterStyle?: SurfaceWaterStyle;
}

const DEFAULT_WATER_SHADOW_RGB: readonly [number, number, number] = [
  16, 44, 52,
];
const DEFAULT_WATER_RIPPLE_RGB: readonly [number, number, number] = [
  206, 228, 224,
];

function drawRippleArcSegments(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  rx: number,
  ry: number,
  strokeStyle: string,
  lineWidth: number,
  arcs: ReadonlyArray<readonly [number, number]>,
): void {
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(1, ry / rx);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth * (rx / Math.max(1, ry)) ** 0.35;
  ctx.lineCap = "round";
  for (const [startAngle, endAngle] of arcs) {
    ctx.beginPath();
    ctx.arc(0, 0, rx, startAngle, endAngle);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws Safari/iOS-safe water-surface effects behind a floating item:
 * cool deep-water contact occlusion, multi-strip wave-distorted reflection,
 * and broken concentric perspective ripple arcs.
 */
export function drawWaterSurfaceUnderlay(params: WaterSurfaceDrawParams): void {
  const {
    ctx,
    sprite,
    spriteWidth,
    spriteHeight,
    px,
    py,
    itemW,
    itemH,
    baselineY,
    footprintWidthRatio,
    contactAoOpacity,
    liftPx,
    alpha,
    waterStyle,
  } = params;

  const liftFactor = Math.max(0.25, 1 - liftPx / 90);
  const shadowRgb = waterStyle?.shadowRgb ?? DEFAULT_WATER_SHADOW_RGB;
  const rippleRgb = waterStyle?.rippleRgb ?? DEFAULT_WATER_RIPPLE_RGB;
  const reflectionAlpha = waterStyle?.reflectionAlpha ?? 0.34;
  const rippleAlpha = waterStyle?.rippleAlpha ?? 0.4;

  // 1. Cool deep-water contact shadow (replaces warm land AO)
  const aoOpacity = contactAoOpacity * 0.62;
  if (aoOpacity > 0.005) {
    const rx = Math.max(10, itemW * footprintWidthRatio * 0.54);
    const ry = Math.max(4, rx * 0.28);
    const [sr, sg, sb] = shadowRgb;

    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = alpha;
    ctx.translate(px, py + Math.max(1, ry * 0.12));
    ctx.scale(1, ry / rx);
    const grad = ctx.createRadialGradient(0, 0, rx * 0.14, 0, 0, rx);
    grad.addColorStop(
      0,
      `rgba(${sr}, ${sg}, ${sb}, ${aoOpacity * liftFactor})`,
    );
    grad.addColorStop(
      0.58,
      `rgba(${sr}, ${sg}, ${sb}, ${aoOpacity * 0.38 * liftFactor})`,
    );
    grad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Wave-distorted multi-strip reflection + water-depth glaze
  if (liftPx < 16 && spriteWidth > 0 && spriteHeight > 0) {
    const strips = 10;
    const waterlineSrcY = Math.round(baselineY * spriteHeight);
    const srcBandH = Math.max(1, (waterlineSrcY * 0.7) / strips);
    const destTotalH = Math.max(
      itemH * 0.46,
      Math.min(itemW * 0.16, itemH * 0.92),
    );
    const destBandH = destTotalH / strips;

    ctx.save();
    ctx.translate(px, py - itemH * 0.015);
    ctx.scale(1, -1);
    for (let s = 0; s < strips; s += 1) {
      const sy = Math.max(0, waterlineSrcY - (s + 1) * srcBandH);
      const waveAmp = itemW * 0.016 * (0.4 + s / strips);
      const waveX = Math.sin(s * 1.15 + px * 0.03) * waveAmp;
      const falloff = (1 - s / (strips + 1.5)) ** 1.2;
      ctx.globalAlpha = reflectionAlpha * falloff * alpha * liftFactor;
      ctx.drawImage(
        sprite,
        0,
        sy,
        spriteWidth,
        srcBandH,
        -itemW * 0.5 + waveX,
        -(s + 1) * destBandH,
        itemW,
        destBandH,
      );
    }
    ctx.restore();

    const glazeRx = Math.max(10, itemW * footprintWidthRatio * 0.48);
    const glazeRy = Math.max(4, destTotalH * 0.48);
    const [sr, sg, sb] = shadowRgb;
    ctx.save();
    ctx.globalAlpha = 0.22 * alpha * liftFactor;
    ctx.translate(px, py + glazeRy * 0.85);
    ctx.scale(1, glazeRy / glazeRx);
    const glaze = ctx.createRadialGradient(0, 0, glazeRx * 0.1, 0, 0, glazeRx);
    glaze.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0.55)`);
    glaze.addColorStop(0.7, `rgba(${sr}, ${sg}, ${sb}, 0.22)`);
    glaze.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
    ctx.fillStyle = glaze;
    ctx.beginPath();
    ctx.arc(0, 0, glazeRx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3. Outer concentric broken perspective ripple arcs
  if (liftPx < 10) {
    const baseRx = Math.max(10, itemW * footprintWidthRatio * 0.5);
    const [rr, rg, rb] = rippleRgb;
    const innerAlpha = rippleAlpha * alpha * liftFactor;
    const outerAlpha = rippleAlpha * 0.65 * alpha * liftFactor;

    const rx1 = baseRx * 1.04;
    const ry1 = Math.max(3, rx1 * 0.24);
    drawRippleArcSegments(
      ctx,
      px,
      py,
      rx1,
      ry1,
      `rgba(${rr}, ${rg}, ${rb}, ${innerAlpha})`,
      1.1,
      [
        [0.14 * Math.PI, 0.84 * Math.PI],
        [1.06 * Math.PI, 1.46 * Math.PI],
        [1.62 * Math.PI, 1.94 * Math.PI],
      ],
    );

    const rx2 = baseRx * 1.24;
    const ry2 = Math.max(3.5, rx2 * 0.24);
    drawRippleArcSegments(
      ctx,
      px,
      py,
      rx2,
      ry2,
      `rgba(${rr}, ${rg}, ${rb}, ${outerAlpha})`,
      0.9,
      [
        [0.06 * Math.PI, 0.44 * Math.PI],
        [0.58 * Math.PI, 0.94 * Math.PI],
        [1.18 * Math.PI, 1.78 * Math.PI],
      ],
    );
  }
}

/**
 * Draws subtle waterline immersion & front specular meniscus highlight
 * directly across the bottom hull seam after the sprite is painted.
 */
export function drawWaterlineMeniscusOverlay(
  params: Pick<
    WaterSurfaceDrawParams,
    | "ctx"
    | "px"
    | "py"
    | "itemW"
    | "itemH"
    | "footprintWidthRatio"
    | "liftPx"
    | "alpha"
    | "waterStyle"
  >,
): void {
  const {
    ctx,
    px,
    py,
    itemW,
    itemH,
    footprintWidthRatio,
    liftPx,
    alpha,
    waterStyle,
  } = params;
  if (liftPx >= 8) return;

  const liftFactor = Math.max(0.25, 1 - liftPx / 90);
  const shadowRgb = waterStyle?.shadowRgb ?? DEFAULT_WATER_SHADOW_RGB;
  const rippleRgb = waterStyle?.rippleRgb ?? DEFAULT_WATER_RIPPLE_RGB;
  const rippleAlpha = waterStyle?.rippleAlpha ?? 0.4;

  // 1. Subtle waterline immersion ribbon blending sharp cutout edge into water
  const bandW = Math.max(12, itemW * footprintWidthRatio * 0.94);
  const bandH = Math.max(3, itemH * 0.045);
  const [sr, sg, sb] = shadowRgb;
  ctx.save();
  ctx.globalAlpha = 0.2 * alpha * liftFactor;
  ctx.translate(px, py);
  const grad = ctx.createLinearGradient(0, -bandH * 0.6, 0, bandH * 0.65);
  grad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0)`);
  grad.addColorStop(0.55, `rgba(${sr}, ${sg}, ${sb}, 0.85)`);
  grad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, bandW * 0.5, bandH * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Crisp front specular meniscus highlight arc
  const rx = Math.max(8, itemW * footprintWidthRatio * 0.45);
  const ry = Math.max(2.5, rx * 0.17);
  const [rr, rg, rb] = rippleRgb;
  drawRippleArcSegments(
    ctx,
    px,
    py,
    rx,
    ry,
    `rgba(${rr}, ${rg}, ${rb}, ${rippleAlpha * 0.68 * alpha * liftFactor})`,
    1.25,
    [[0.08 * Math.PI, 0.92 * Math.PI]],
  );
}
