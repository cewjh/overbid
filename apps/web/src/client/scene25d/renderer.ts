import {
  computeItemBoxNorm,
  computeMultiZoneSceneLayout,
  type PlacedSceneItem,
  type SpatialItemInput,
} from "@overbid/game-core";
import type {
  LiveScene25DStyleConfig,
  LiveSceneItemMeta,
  LiveSceneThemeConfig,
} from "./types.js";

export interface ItemAnimState {
  x: number;
  y: number;
  scale: number;
  liftPx: number;
  alpha: number;
}

const shadowSpriteCache = new Map<string, HTMLCanvasElement>();
const gradedSpriteCache = new Map<string, HTMLCanvasElement>();

function getOrBuildShadowSprite(
  slug: string,
  img: HTMLImageElement,
  shadowRgb: readonly [number, number, number],
): HTMLCanvasElement | null {
  const key = `${slug}:${shadowRgb.join(",")}`;
  const cached = shadowSpriteCache.get(key);
  if (cached) return cached;

  const maxDim = 320;
  const ratio = Math.min(
    1,
    maxDim / Math.max(1, img.naturalWidth || img.width),
    maxDim / Math.max(1, img.naturalHeight || img.height),
  );
  const w = Math.max(1, Math.round((img.naturalWidth || img.width) * ratio));
  const h = Math.max(1, Math.round((img.naturalHeight || img.height) * ratio));

  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const octx = off.getContext("2d");
  if (!octx) return null;

  octx.drawImage(img, 0, 0, w, h);
  octx.globalCompositeOperation = "source-in";
  octx.fillStyle = `rgb(${shadowRgb[0]}, ${shadowRgb[1]}, ${shadowRgb[2]})`;
  octx.fillRect(0, 0, w, h);

  shadowSpriteCache.set(key, off);
  return off;
}

function getOrBuildGradedSprite(
  slug: string,
  img: HTMLImageElement,
  ambientRgb: readonly [number, number, number],
  style: LiveScene25DStyleConfig,
): HTMLCanvasElement | null {
  const key = `${slug}:${ambientRgb.join(",")}:${style.warmTintAlpha.toFixed(2)}:${style.brightness.toFixed(2)}:${style.contrast.toFixed(2)}:${style.saturate.toFixed(2)}`;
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
    const img = itemImages.get(placed.slug);
    if (!meta || !img || img.width === 0 || img.height === 0) continue;

    const anim = animStates?.get(placed.id);
    const nx = anim?.x ?? placed.x;
    const ny = anim?.y ?? placed.y;
    const nScale = anim?.scale ?? placed.scale;
    const liftPx = anim?.liftPx ?? 0;
    const alpha = anim?.alpha ?? 1;

    const px = offsetX + nx * drawW;
    const py = offsetY + ny * drawH;
    const zoneId = placed.zone ?? meta.zone ?? config.defaultZone;
    const activeSurface = (zoneId && config.zones?.[zoneId]) || config.surface;
    const box = computeItemBoxNorm(
      nScale,
      meta.aspectRatio,
      activeSurface.baseItemWidthRatio,
    );
    const itemW = box.widthNorm * drawW;
    const itemH = box.heightNorm * drawH;
    const baselineOffset = meta.baselineY * itemH;
    const liftFactor = Math.max(0.25, 1 - liftPx / 90);
    const isWaterZone = zoneId?.includes("water") ?? false;

    // Layer 1: Directional perspective cast shadow (upper-left sun/window light -> forward-right shadow)
    const shadowSprite = isWaterZone
      ? null
      : getOrBuildShadowSprite(meta.slug, img, config.ambient.shadowRgb);
    if (shadowSprite && style.shadowOpacity > 0.005) {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = style.shadowOpacity * liftFactor * alpha;
      if (style.shadowBlurPx > 0) {
        ctx.filter = `blur(${style.shadowBlurPx}px)`;
      }
      ctx.translate(px + liftPx * 0.35, py);
      ctx.transform(1, 0, -style.shadowSkewX, -style.shadowScaleY, 0, 0);
      ctx.drawImage(shadowSprite, -itemW * 0.5, -baselineOffset, itemW, itemH);
      ctx.restore();
    }

    // Layer 2: Contact Ambient Occlusion shadow directly under item base
    const aoOpacity = isWaterZone
      ? style.contactAoOpacity * 0.55
      : style.contactAoOpacity;
    if (aoOpacity > 0.005) {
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
        `rgba(${sr}, ${sg}, ${sb}, ${aoOpacity * liftFactor})`,
      );
      grad.addColorStop(
        0.55,
        `rgba(${sr}, ${sg}, ${sb}, ${aoOpacity * 0.42 * liftFactor})`,
      );
      grad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Layer 3: Color & light harmonized item sprite
    const graded =
      getOrBuildGradedSprite(
        meta.slug,
        img,
        config.ambient.ambientRgb,
        style,
      ) ?? img;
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
  }
}
