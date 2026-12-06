import {
  computeItemBoxNorm,
  computeMultiZoneSceneLayout,
  type PlacedSceneItem,
  type SpatialItemInput,
} from "@overbid/game-core";
import { drawGlossySauceDrizzle } from "./drizzle.js";
import type {
  LiveScene25DStyleConfig,
  LiveSceneItemMeta,
  LiveSceneThemeConfig,
} from "./types.js";
import {
  drawWaterlineMeniscusOverlay,
  drawWaterSurfaceUnderlay,
} from "./waterSurface.js";

export interface ItemAnimState {
  x: number;
  y: number;
  scale: number;
  liftPx: number;
  alpha: number;
}

interface CachedShadowSprite {
  canvas: HTMLCanvasElement;
  padRatioX: number;
  padRatioY: number;
}

const shadowSpriteCache = new Map<string, CachedShadowSprite>();
const gradedSpriteCache = new Map<string, HTMLCanvasElement>();

function getOrBuildShadowSprite(
  cacheKey: string,
  img: HTMLImageElement,
  shadowRgb: readonly [number, number, number],
  blurPx: number,
): CachedShadowSprite | null {
  const roundedBlur = Math.max(0, Math.round(blurPx));
  const key = `${cacheKey}:${shadowRgb.join(",")}:${roundedBlur}`;
  const cached = shadowSpriteCache.get(key);
  if (cached) return cached;

  const maxDim = 280;
  const ratio = Math.min(
    1,
    maxDim / Math.max(1, img.naturalWidth || img.width),
    maxDim / Math.max(1, img.naturalHeight || img.height),
  );
  const w = Math.max(1, Math.round((img.naturalWidth || img.width) * ratio));
  const h = Math.max(1, Math.round((img.naturalHeight || img.height) * ratio));
  const pad = Math.min(28, roundedBlur * 2);

  const off = document.createElement("canvas");
  off.width = w + pad * 2;
  off.height = h + pad * 2;
  const octx = off.getContext("2d");
  if (!octx) return null;

  const shadowColor = `rgb(${shadowRgb[0]}, ${shadowRgb[1]}, ${shadowRgb[2]})`;
  if (roundedBlur > 0) {
    // Hardware Gaussian blur via standard Canvas 1.0 shadowBlur (supported on Safari iOS/macOS)
    const shiftX = w + pad * 2 + 256;
    octx.shadowColor = shadowColor;
    octx.shadowBlur = roundedBlur * 1.4;
    octx.shadowOffsetX = shiftX;
    octx.shadowOffsetY = 0;
    octx.drawImage(img, pad - shiftX, pad, w, h);
    octx.shadowColor = "transparent";
    octx.shadowBlur = 0;
    octx.shadowOffsetX = 0;
  } else {
    octx.drawImage(img, pad, pad, w, h);
    octx.globalCompositeOperation = "source-in";
    octx.fillStyle = shadowColor;
    octx.fillRect(0, 0, off.width, off.height);
    octx.globalCompositeOperation = "source-over";
  }

  const entry: CachedShadowSprite = {
    canvas: off,
    padRatioX: pad / w,
    padRatioY: pad / h,
  };
  if (shadowSpriteCache.size > 48) {
    const firstKey = shadowSpriteCache.keys().next().value;
    if (firstKey) shadowSpriteCache.delete(firstKey);
  }
  shadowSpriteCache.set(key, entry);
  return entry;
}

function getOrBuildGradedSprite(
  cacheKey: string,
  img: HTMLImageElement,
  ambientRgb: readonly [number, number, number],
  style: LiveScene25DStyleConfig,
): HTMLCanvasElement | null {
  const key = `${cacheKey}:${ambientRgb.join(",")}:${style.warmTintAlpha.toFixed(2)}:${style.brightness.toFixed(2)}:${style.contrast.toFixed(2)}:${style.saturate.toFixed(2)}`;
  const cached = gradedSpriteCache.get(key);
  if (cached) return cached;

  const w = Math.max(1, img.naturalWidth || img.width);
  const h = Math.max(1, img.naturalHeight || img.height);
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const octx = off.getContext("2d");
  if (!octx) return null;

  octx.filter = `brightness(${style.brightness}) contrast(${style.contrast}) saturate(${style.saturate})`;
  octx.drawImage(img, 0, 0, w, h);
  octx.filter = "none";

  if (style.warmTintAlpha > 0.001) {
    octx.globalCompositeOperation = "source-atop";
    octx.globalAlpha = style.warmTintAlpha;
    const grad = octx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "rgb(255, 226, 182)");
    grad.addColorStop(
      1,
      `rgb(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]})`,
    );
    octx.fillStyle = grad;
    octx.fillRect(0, 0, w, h);
    octx.globalAlpha = 1;
    octx.globalCompositeOperation = "source-over";
  }

  if (gradedSpriteCache.size > 48) {
    const firstKey = gradedSpriteCache.keys().next().value;
    if (firstKey) gradedSpriteCache.delete(firstKey);
  }
  gradedSpriteCache.set(key, off);
  return off;
}

export function buildSpatialInputsForSlugs(
  entries: ReadonlyArray<{ id: string; slug: string }>,
  config: LiveSceneThemeConfig,
): SpatialItemInput[] {
  const out: SpatialItemInput[] = [];
  for (const entry of entries) {
    const meta = config.items[entry.slug];
    if (!meta) continue;
    out.push({
      id: entry.id,
      slug: meta.slug,
      zone: meta.zone,
      heightClass: meta.heightClass,
      physicalScale: meta.physicalScale,
      realSizeCm: meta.realSizeCm,
      footprintW: meta.footprintWidthRatio,
      aspectRatio: meta.aspectRatio,
      synergyTags: meta.synergyTags,
      layerBand: meta.layerBand,
      scatterCount: meta.scatterCount,
      maxRotationDeg: meta.maxRotationDeg,
      allowFlipX: meta.allowFlipX,
      baselineY: meta.baselineY,
    });
  }
  return out;
}

export function computeConfigPlacements(
  entries: ReadonlyArray<{ id: string; slug: string }>,
  config: LiveSceneThemeConfig,
  seed: string,
): PlacedSceneItem[] {
  const inputs = buildSpatialInputsForSlugs(entries, config);
  const zones = config.zones ?? { default: config.surface };
  const defaultZone = config.defaultZone ?? "default";
  return computeMultiZoneSceneLayout(inputs, zones, defaultZone, seed);
}

export interface DrawLiveSceneParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  bgImg: HTMLImageElement | null;
  itemImages: ReadonlyMap<string, HTMLImageElement>;
  placements: readonly PlacedSceneItem[];
  config: LiveSceneThemeConfig;
  style?: LiveScene25DStyleConfig;
  animStates?: ReadonlyMap<string, ItemAnimState>;
}

export function drawLiveScene25DFrame(params: DrawLiveSceneParams): void {
  const {
    ctx,
    width,
    height,
    bgImg,
    itemImages,
    placements,
    config,
    style = config.defaultStyle,
    animStates,
  } = params;

  ctx.clearRect(0, 0, width, height);

  let drawW = width;
  let drawH = height;
  let offsetX = 0;
  let offsetY = 0;

  if (bgImg && bgImg.width > 0 && bgImg.height > 0) {
    const bgScale = Math.max(width / bgImg.width, height / bgImg.height);
    drawW = bgImg.width * bgScale;
    drawH = bgImg.height * bgScale;
    offsetX = (width - drawW) * 0.5;
    offsetY = (height - drawH) * 0.5;
    ctx.drawImage(bgImg, offsetX, offsetY, drawW, drawH);
  } else {
    ctx.fillStyle = "#2b2118";
    ctx.fillRect(0, 0, width, height);
  }

  const ordered = placements
    .slice()
    .sort((a, b) => a.zIndex - b.zIndex || a.y - b.y);

  for (const placed of ordered) {
    const meta: LiveSceneItemMeta | undefined = config.items[placed.slug];
    if (!meta) continue;

    const anim = animStates?.get(placed.id);
    const nx = anim?.x ?? placed.x;
    const ny = anim?.y ?? placed.y;
    const nScale = anim?.scale ?? placed.scale;
    const liftPx = anim?.liftPx ?? 0;
    const alpha = anim?.alpha ?? 1;

    const zoneId = placed.zone ?? meta.zone ?? config.defaultZone;
    const activeSurface = (zoneId && config.zones?.[zoneId]) || config.surface;
    const isLayeredZone = activeSurface.layoutMode === "layered_stack";
    const band = placed.layerBand ?? meta.layerBand;

    if (isLayeredZone && band === "sauce") {
      if (meta.drizzleStyle) {
        drawGlossySauceDrizzle({
          ctx,
          surface: activeSurface,
          placed,
          drizzle: meta.drizzleStyle,
          offsetX,
          offsetY,
          drawW,
          drawH,
          alpha,
        });
      }
      continue;
    }

    const img = itemImages.get(placed.slug);
    if (!img || img.width === 0 || img.height === 0) continue;

    const imgW = img.naturalWidth || img.width;
    const imgH = img.naturalHeight || img.height;
    const drawAspect = imgH > 0 ? imgW / imgH : meta.aspectRatio;
    const cacheKey = `${config.themeSlug}:${meta.slug}:${imgW}x${imgH}`;
    const px = offsetX + nx * drawW;
    const py = offsetY + ny * drawH;
    const box = computeItemBoxNorm(
      nScale,
      drawAspect,
      activeSurface.baseItemWidthRatio,
    );
    const itemW = box.widthNorm * drawW;
    const itemH = box.heightNorm * drawH;
    const baselineOffset = meta.baselineY * itemH;
    const liftFactor = Math.max(0.25, 1 - liftPx / 90);
    const isWaterZone =
      activeSurface.surfaceMaterial === "water" ||
      (activeSurface.surfaceMaterial === undefined &&
        (zoneId?.includes("water") ?? false));

    const itemStyle = isWaterZone
      ? {
          ...style,
          warmTintAlpha:
            style.warmTintAlpha *
            (activeSurface.waterStyle?.warmTintScale ?? 0.35),
        }
      : style;

    const graded =
      getOrBuildGradedSprite(
        cacheKey,
        img,
        config.ambient.ambientRgb,
        itemStyle,
      ) ?? img;

    if (isLayeredZone) {
      const rotationRad = ((placed.rotationDeg ?? 0) * Math.PI) / 180;
      const flipSign = placed.flipX ? -1 : 1;
      const pivotY = py - baselineOffset + itemH * 0.5 - liftPx;

      // Pass 1: Safari-safe pre-blurred micro cast shadow for stacked depth
      const shadowSprite = getOrBuildShadowSprite(
        cacheKey,
        img,
        config.ambient.shadowRgb,
        Math.max(2, Math.round(style.shadowBlurPx * 0.65)),
      );
      if (shadowSprite && style.shadowOpacity > 0.005) {
        const padW = itemW * shadowSprite.padRatioX;
        const padH = itemH * shadowSprite.padRatioY;
        const shiftX = Math.max(2, itemW * 0.035) + liftPx * 0.28;
        const shiftY = Math.max(2, itemH * 0.045) + liftPx * 0.14;
        ctx.save();
        ctx.globalCompositeOperation = "multiply";
        ctx.globalAlpha = style.shadowOpacity * 0.72 * liftFactor * alpha;
        ctx.translate(px + shiftX, py - baselineOffset + itemH * 0.5 + shiftY);
        ctx.rotate(rotationRad);
        ctx.scale(flipSign, 1);
        ctx.drawImage(
          shadowSprite.canvas,
          -itemW * 0.5 - padW,
          -itemH * 0.5 - padH,
          itemW + padW * 2,
          itemH + padH * 2,
        );
        ctx.restore();
      }

      // Pass 2: Tight contact AO ellipse beneath piece
      if (style.contactAoOpacity > 0.005) {
        const rx = Math.max(6, itemW * 0.44);
        const ry = Math.max(4, itemH * 0.38);
        const [sr, sg, sb] = config.ambient.shadowRgb;
        ctx.save();
        ctx.globalCompositeOperation = "multiply";
        ctx.globalAlpha = alpha;
        ctx.translate(px, py - baselineOffset + itemH * 0.53);
        ctx.rotate(rotationRad);
        ctx.scale(1, ry / rx);
        const grad = ctx.createRadialGradient(0, 0, rx * 0.14, 0, 0, rx);
        grad.addColorStop(
          0,
          `rgba(${sr}, ${sg}, ${sb}, ${style.contactAoOpacity * 0.55 * liftFactor})`,
        );
        grad.addColorStop(
          0.6,
          `rgba(${sr}, ${sg}, ${sb}, ${style.contactAoOpacity * 0.22 * liftFactor})`,
        );
        grad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(px, pivotY);
      ctx.rotate(rotationRad);
      ctx.scale(flipSign, 1);
      ctx.drawImage(graded, -itemW * 0.5, -itemH * 0.5, itemW, itemH);
      ctx.restore();
      continue;
    }

    if (isWaterZone) {
      drawWaterSurfaceUnderlay({
        ctx,
        sprite: graded,
        spriteWidth: graded.width,
        spriteHeight: graded.height,
        px,
        py,
        itemW,
        itemH,
        baselineY: meta.baselineY,
        footprintWidthRatio: meta.footprintWidthRatio,
        contactAoOpacity: style.contactAoOpacity,
        liftPx,
        alpha,
        waterStyle: activeSurface.waterStyle,
      });
    } else {
      // Layer 1: Directional perspective cast shadow (Safari-safe pre-blurred silhouette)
      const shadowSprite = getOrBuildShadowSprite(
        cacheKey,
        img,
        config.ambient.shadowRgb,
        style.shadowBlurPx,
      );
      if (shadowSprite && style.shadowOpacity > 0.005) {
        const padW = itemW * shadowSprite.padRatioX;
        const padH = itemH * shadowSprite.padRatioY;
        ctx.save();
        ctx.globalCompositeOperation = "multiply";
        ctx.globalAlpha = style.shadowOpacity * liftFactor * alpha;
        ctx.translate(px + liftPx * 0.35, py);
        ctx.transform(1, 0, -style.shadowSkewX, -style.shadowScaleY, 0, 0);
        ctx.drawImage(
          shadowSprite.canvas,
          -itemW * 0.5 - padW,
          -baselineOffset - padH,
          itemW + padW * 2,
          itemH + padH * 2,
        );
        ctx.restore();
      }

      // Layer 2: Contact Ambient Occlusion shadow directly under item base
      if (style.contactAoOpacity > 0.005) {
        const rx = Math.max(8, itemW * meta.footprintWidthRatio * 0.52);
        const ry = Math.max(4, rx * 0.33);
        const [sr, sg, sb] = config.ambient.shadowRgb;

        ctx.save();
        ctx.globalCompositeOperation = "multiply";
        ctx.globalAlpha = alpha;
        ctx.translate(px, py);
        ctx.scale(1, ry / rx);
        const grad = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
        grad.addColorStop(
          0,
          `rgba(${sr}, ${sg}, ${sb}, ${style.contactAoOpacity * liftFactor})`,
        );
        grad.addColorStop(
          0.55,
          `rgba(${sr}, ${sg}, ${sb}, ${style.contactAoOpacity * 0.42 * liftFactor})`,
        );
        grad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Layer 3: Color & light harmonized item sprite + front waterline meniscus (for water zones)
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(
      graded,
      px - itemW * 0.5,
      py - baselineOffset - liftPx,
      itemW,
      itemH,
    );
    ctx.restore();

    if (isWaterZone) {
      drawWaterlineMeniscusOverlay({
        ctx,
        px,
        py,
        itemW,
        itemH,
        footprintWidthRatio: meta.footprintWidthRatio,
        liftPx,
        alpha,
        waterStyle: activeSurface.waterStyle,
      });
    }
  }
}
