import {
  evaluateSceneQuality,
  type OwnedItem,
  type PlacedSceneItem,
  type SceneQualityReport,
} from "@overbid/game-core";
import { useEffect, useMemo, useRef, useState } from "react";
import { resolveAssetUrl } from "../lib/assetUrl.js";
import { getLiveScene25DConfig } from "../scene25d/registry.js";
import {
  buildSpatialInputsForSlugs,
  computeConfigPlacements,
  drawLiveScene25DFrame,
  type ItemAnimState,
} from "../scene25d/renderer.js";

declare global {
  interface Window {
    __overbidSceneDebug?: Record<
      string,
      {
        themeSlug: string;
        placements: PlacedSceneItem[];
        qualityReport: SceneQualityReport;
      }
    >;
  }
}

import type { LiveScene25DStyleConfig } from "../scene25d/types.js";
import { useGameStore } from "../store/useGameStore.js";
import { CollectionShowcase } from "./CollectionShowcase.js";

interface LiveScene25DProps {
  themeSlug: string;
  bgR2Key: string;
  ownedItems: OwnedItem[];
  maxSlots: number;
  seed?: string;
  styleOverride?: LiveScene25DStyleConfig;
  onCanvasRef?: (canvas: HTMLCanvasElement | null) => void;
}

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export function LiveScene25D({
  themeSlug,
  bgR2Key,
  ownedItems,
  maxSlots,
  seed = "live-scene",
  styleOverride,
  onCanvasRef,
}: LiveScene25DProps) {
  const locale = useGameStore((s) => s.locale);
  const config = getLiveScene25DConfig(themeSlug);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animStatesRef = useRef<Map<string, ItemAnimState>>(new Map());
  const loadedItemUrlsRef = useRef<Map<string, string>>(new Map());

  const [bgImg, setBgImg] = useState<HTMLImageElement | null>(null);
  const [itemImages, setItemImages] = useState<Map<string, HTMLImageElement>>(
    () => new Map(),
  );
  const [bgFailed, setBgFailed] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ width: 720, height: 405 });

  const entries = useMemo(
    () =>
      ownedItems.map((owned, idx) => ({
        id: `${owned.item.slug}-${owned.roundIndex}-${idx}`,
        slug: owned.item.slug,
        owned,
      })),
    [ownedItems],
  );

  const placements = useMemo(() => {
    if (!config) return [];
    return computeConfigPlacements(entries, config, seed);
  }, [entries, config, seed]);

  useEffect(() => {
    const isDev = Boolean(
      (import.meta as { env?: { DEV?: boolean } }).env?.DEV,
    );
    if (!isDev || !config) return;
    const zones = config.zones ?? { default: config.surface };
    const defaultZone = config.defaultZone ?? "default";
    const qualityInputs = buildSpatialInputsForSlugs(entries, config).map(
      (input) => ({
        ...input,
        baselineY: config.items[input.slug]?.baselineY,
      }),
    );
    const qualityReport = evaluateSceneQuality(
      placements,
      qualityInputs,
      zones,
      defaultZone,
    );
    window.__overbidSceneDebug = {
      ...(window.__overbidSceneDebug ?? {}),
      [config.themeSlug]: {
        themeSlug: config.themeSlug,
        placements,
        qualityReport,
      },
    };
  }, [config, entries, placements]);

  useEffect(() => {
    onCanvasRef?.(canvasRef.current);
    return () => onCanvasRef?.(null);
  }, [onCanvasRef]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((list) => {
      const rect = list[0]?.contentRect;
      if (!rect || rect.width < 20) return;
      const w = Math.round(rect.width);
      const h = Math.round((rect.width * 9) / 16);
      setCanvasSize((prev) =>
        prev.width === w && prev.height === h ? prev : { width: w, height: h },
      );
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!config) return;
    setItemImages(new Map());
    animStatesRef.current.clear();
    loadedItemUrlsRef.current.clear();
    let active = true;
    const bgUrl = resolveAssetUrl(config.bgKey || bgR2Key);
    void loadCorsImage(bgUrl).then((img) => {
      if (!active) return;
      if (!img) {
        setBgFailed(true);
        return;
      }
      setBgImg(img);
      setBgFailed(false);
    });
    return () => {
      active = false;
    };
  }, [config, bgR2Key]);

  useEffect(() => {
    if (!config) return;
    let active = true;
    const resolveVersionedItemUrl = (slug: string): string | null => {
      const meta = config.items[slug];
      if (!meta) return null;
      const rawUrl = resolveAssetUrl(meta.sceneR2Key ?? meta.r2Key);
      const sep = rawUrl.includes("?") ? "&" : "?";
      return `${rawUrl}${sep}v=${meta.naturalWidth}x${meta.naturalHeight}`;
    };

    const missing = entries.filter((e) => {
      const url = resolveVersionedItemUrl(e.slug);
      if (!url) return false;
      return (
        !itemImages.has(e.slug) || loadedItemUrlsRef.current.get(e.slug) !== url
      );
    });
    if (missing.length === 0) return;

    void Promise.all(
      missing.map(async (entry) => {
        const versionedUrl = resolveVersionedItemUrl(entry.slug);
        if (!versionedUrl) return null;
        const img = await loadCorsImage(versionedUrl);
        return img ? ([entry.slug, img, versionedUrl] as const) : null;
      }),
    ).then((loaded) => {
      if (!active) return;
      const valid = loaded.filter(
        (pair): pair is readonly [string, HTMLImageElement, string] =>
          pair !== null,
      );
      if (valid.length === 0) return;
      setItemImages((prev) => {
        const next = new Map(prev);
        for (const [slug, img, versionedUrl] of valid) {
          next.set(slug, img);
          loadedItemUrlsRef.current.set(slug, versionedUrl);
        }
        return next;
      });
    });
    return () => {
      active = false;
    };
  }, [config, entries, itemImages]);

  useEffect(() => {
    if (!config) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const activeIds = new Set(placements.map((p) => p.id));
    for (const existingId of Array.from(animStatesRef.current.keys())) {
      if (!activeIds.has(existingId)) {
        animStatesRef.current.delete(existingId);
      }
    }

    for (const target of placements) {
      if (!animStatesRef.current.has(target.id)) {
        animStatesRef.current.set(target.id, {
          x: target.x,
          y: target.y,
          scale: target.scale,
          liftPx: reducedMotion ? 0 : 46,
          alpha: reducedMotion ? 1 : 0.15,
        });
      }
    }

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pxW = Math.max(1, Math.round(canvasSize.width * dpr));
    const pxH = Math.max(1, Math.round(canvasSize.height * dpr));
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const paint = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      let moving = false;
      const moveAlpha = reducedMotion ? 1 : 1 - Math.exp(-10 * dt);
      const dropDecay = reducedMotion ? 0 : Math.exp(-9 * dt);

      for (const target of placements) {
        const st = animStatesRef.current.get(target.id);
        if (!st) continue;
        st.x += (target.x - st.x) * moveAlpha;
        st.y += (target.y - st.y) * moveAlpha;
        st.scale += (target.scale - st.scale) * moveAlpha;
        st.liftPx *= dropDecay;
        st.alpha += (1 - st.alpha) * Math.min(1, moveAlpha * 1.4);

        if (
          Math.abs(target.x - st.x) > 0.0008 ||
          Math.abs(target.y - st.y) > 0.0008 ||
          Math.abs(target.scale - st.scale) > 0.001 ||
          st.liftPx > 0.4 ||
          st.alpha < 0.99
        ) {
          moving = true;
        } else {
          st.x = target.x;
          st.y = target.y;
          st.scale = target.scale;
          st.liftPx = 0;
          st.alpha = 1;
        }
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawLiveScene25DFrame({
        ctx,
        width: canvasSize.width,
        height: canvasSize.height,
        bgImg,
        itemImages,
        placements,
        config,
        style: styleOverride,
        animStates: animStatesRef.current,
      });
      ctx.restore();

      if (moving) {
        rafId = requestAnimationFrame(paint);
      }
    };

    rafId = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(rafId);
  }, [config, placements, canvasSize, styleOverride, bgImg, itemImages]);

  if (!config || bgFailed) {
    return (
      <CollectionShowcase
        bgR2Key={bgR2Key}
        ownedItems={ownedItems}
        maxSlots={maxSlots}
      />
    );
  }

  return (
    <div className="space-y-2.5">
      <div
        ref={containerRef}
        className="relative w-full aspect-video overflow-hidden rounded-[12px] border border-strong bg-niche shadow-xs"
      >
        <canvas
          ref={canvasRef}
          aria-label={
            locale === "tr" ? "Canlı 2.5D sahne" : "Live 2.5D composited scene"
          }
          className="block h-full w-full"
        />

        <div className="pointer-events-none absolute top-2.5 right-2.5 rounded-full bg-black/55 px-2.5 py-1 font-mono text-[11px] font-semibold text-white backdrop-blur-xs tabular-nums">
          {ownedItems.length}/{maxSlots}
        </div>

        {ownedItems.length === 0 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
            <span className="rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-white/95 backdrop-blur-xs">
              {locale === "tr"
                ? "İlk ürünü kazandığında sahne canlı kurulacak"
                : "Win your first item to build your live scene"}
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
        {ownedItems.map((owned) => (
          <div
            key={`${owned.item.id}-${owned.roundIndex}`}
            className="flex min-h-[68px] flex-col items-center justify-between gap-1 rounded-[8px] border border-hairline bg-canvas p-1.5 text-center"
          >
            <div className="flex h-9 w-full items-center justify-center rounded-[6px] bg-niche/80 p-0.5">
              <img
                src={resolveAssetUrl(owned.item.r2Key)}
                alt={owned.item.name[locale]}
                crossOrigin="anonymous"
                className="max-h-8 w-auto object-contain niche-cutout"
              />
            </div>
            <div className="w-full truncate text-[10px] font-semibold leading-tight text-ink">
              {owned.item.name[locale]}
            </div>
            <div className="font-mono text-[10px] font-bold leading-none text-positive tabular-nums">
              ${owned.paidPrice}
            </div>
          </div>
        ))}
        {Array.from(
          { length: Math.max(0, maxSlots - ownedItems.length) },
          (_, n) => ownedItems.length + n + 1,
        ).map((slotNum) => (
          <div
            key={`empty-slot-${slotNum}`}
            className="flex min-h-[68px] items-center justify-center rounded-[8px] border border-dashed border-hairline bg-niche/55 font-mono text-[11px] font-medium text-muted"
          >
            #{slotNum}
          </div>
        ))}
      </div>
    </div>
  );
}
