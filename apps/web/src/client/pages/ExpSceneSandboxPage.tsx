import type { OwnedItem } from "@overbid/game-core";
import { Download, Monitor, RotateCcw, Smartphone } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { LiveScene25D } from "../components/LiveScene25D.js";
import { resolveAssetUrl } from "../lib/assetUrl.js";
import { webPlatformAdapter } from "../platform/webAdapter.js";
import { BREAKFAST_TABLE_CONFIG } from "../scene25d/breakfastConfig.js";
import type { LiveScene25DStyleConfig } from "../scene25d/types.js";
import { useGameStore } from "../store/useGameStore.js";

const PRESETS: ReadonlyArray<{ id: string; label: string; slugs: string[] }> = [
  { id: "hero", label: "1: Hero", slugs: ["sesame-simit-plate"] },
  {
    id: "reflow",
    label: "2: Kola + Simit Reflow",
    slugs: ["glass-cola-bottle", "sesame-simit-plate"],
  },
  {
    id: "synergy4",
    label: "4: Uzun + Alçak + Sinerji",
    slugs: [
      "copper-tea-kettle",
      "sesame-simit-plate",
      "copper-pan-menemen",
      "honey-kaymak-plate",
    ],
  },
  {
    id: "feast6",
    label: "6: Tam Serpme Sofrası",
    slugs: [
      "copper-tea-kettle",
      "fresh-orange-juice-carafe",
      "sesame-simit-plate",
      "copper-pan-menemen",
      "artisan-cheese-platter",
      "honey-kaymak-plate",
    ],
  },
  { id: "clear", label: "Temizle", slugs: [] },
];

export function ExpSceneSandboxPage() {
  const locale = useGameStore((s) => s.locale);
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([
    "glass-cola-bottle",
    "sesame-simit-plate",
  ]);
  const [style, setStyle] = useState<LiveScene25DStyleConfig>(
    BREAKFAST_TABLE_CONFIG.defaultStyle,
  );
  const [mobilePreview, setMobilePreview] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const allMetas = useMemo(
    () => Object.values(BREAKFAST_TABLE_CONFIG.items),
    [],
  );

  const ownedItems: OwnedItem[] = useMemo(
    () =>
      selectedSlugs.flatMap((slug, idx) => {
        const meta = BREAKFAST_TABLE_CONFIG.items[slug];
        if (!meta) return [];
        const owned: OwnedItem = {
          item: {
            id: `breakfast-table-${slug}`,
            slug: meta.slug,
            name: meta.name,
            desc: meta.name,
            baseValue: 70,
            slotKey: null,
            sceneX: 50,
            sceneY: 50,
            sceneW: 20,
            zIndex: 10 + idx,
            synergyTags: meta.synergyTags,
            antiSynergyTags: [],
            trapScore: 0,
            botLines: {
              onWin: { tr: [], en: [] },
              onOverpay: { tr: [], en: [] },
              onPass: { tr: [], en: [] },
            },
            r2Key: meta.r2Key,
          },
          paidPrice: 4 + idx * 2,
          roundIndex: idx,
        };
        return [owned];
      }),
    [selectedSlugs],
  );

  function toggleSlug(slug: string) {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) {
        return prev.filter((s) => s !== slug);
      }
      if (prev.length >= 6) return prev;
      return [...prev, slug];
    });
  }

  function handleExportPng() {
    const canvas = canvasRef.current;
    if (!canvas) {
      setExportStatus("Canvas not ready");
      return;
    }
    try {
      canvas.toBlob((blob) => {
        if (!blob) {
          setExportStatus("Export returned null blob");
          return;
        }
        setExportStatus(`PNG export OK (${blob.size} bytes)`);
        webPlatformAdapter.downloadBlob(
          blob,
          `breakfast-sandbox-${selectedSlugs.length}.png`,
        );
      }, "image/png");
    } catch (err) {
      setExportStatus(
        `Export error: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-brass">
            POC · 2.5D Live Scene + Dynamic Reflow
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink">
            {locale === "tr"
              ? "Serpme Kahvaltı Sofrası Sandbox"
              : "Turkish Breakfast 2.5D Sandbox"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMobilePreview((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-hairline bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:border-strong cursor-pointer"
          >
            {mobilePreview ? (
              <Monitor className="h-4 w-4" />
            ) : (
              <Smartphone className="h-4 w-4" />
            )}
            <span>{mobilePreview ? "Desktop View" : "390px Mobile"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] bg-accent px-4 py-2 text-xs font-bold text-accent-fg hover:opacity-90 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>PNG Export Test</span>
          </button>
        </div>
      </div>

      {exportStatus && (
        <div
          role="status"
          className="rounded-[10px] border border-positive/35 bg-positive/10 px-4 py-2 font-mono text-xs font-semibold text-positive"
        >
          {exportStatus}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => setSelectedSlugs(preset.slugs)}
            className="rounded-[10px] border border-hairline bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:border-accent cursor-pointer"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 flex justify-center">
          <div
            className={
              mobilePreview
                ? "w-[390px] max-w-full rounded-[18px] border-2 border-strong bg-surface p-3 shadow-lg"
                : "w-full rounded-[16px] border border-hairline bg-surface p-4"
            }
          >
            <LiveScene25D
              themeSlug="breakfast-table"
              bgR2Key={BREAKFAST_TABLE_CONFIG.bgKey}
              ownedItems={ownedItems}
              maxSlots={6}
              seed="sandbox"
              styleOverride={style}
              onCanvasRef={(el) => {
                canvasRef.current = el;
              }}
            />
          </div>
        </div>

        <aside className="lg:col-span-4 rounded-[16px] border border-hairline bg-surface p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-ink">
              2.5D Realism Controls
            </h2>
            <button
              type="button"
              onClick={() => setStyle(BREAKFAST_TABLE_CONFIG.defaultStyle)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-ink cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          {(
            [
              ["shadowOpacity", "Cast Shadow Opacity", 0, 0.9, 0.02],
              ["shadowSkewX", "Shadow Skew X", -0.8, 0.9, 0.02],
              ["shadowScaleY", "Shadow Squash Y", 0.1, 0.6, 0.02],
              ["shadowBlurPx", "Shadow Blur (px)", 0, 18, 1],
              ["contactAoOpacity", "Contact AO Opacity", 0, 0.95, 0.02],
              ["warmTintAlpha", "Morning Light Tint", 0, 0.4, 0.01],
            ] as const
          ).map(([key, label, min, max, step]) => (
            <label key={key} className="block space-y-1 text-xs">
              <div className="flex justify-between font-medium text-ink">
                <span>{label}</span>
                <span className="font-mono text-muted tabular-nums">
                  {style[key].toFixed(key === "shadowBlurPx" ? 0 : 2)}
                </span>
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={style[key]}
                onChange={(e) =>
                  setStyle((prev) => ({
                    ...prev,
                    [key]: Number(e.target.value),
                  }))
                }
                className="w-full accent-accent cursor-pointer"
              />
            </label>
          ))}
        </aside>
      </div>

      <section className="rounded-[16px] border border-hairline bg-surface p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-ink">
            {locale === "tr"
              ? `16 Kahvaltılık Eşya (${selectedSlugs.length}/6 seçili)`
              : `16 Breakfast Items (${selectedSlugs.length}/6 selected)`}
          </h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2.5">
          {allMetas.map((meta) => {
            const active = selectedSlugs.includes(meta.slug);
            return (
              <button
                key={meta.slug}
                type="button"
                aria-pressed={active}
                onClick={() => toggleSlug(meta.slug)}
                className={`rounded-[10px] border p-2 text-center transition cursor-pointer ${
                  active
                    ? "border-accent ring-1 ring-accent bg-subtle"
                    : "border-hairline bg-canvas hover:border-strong"
                }`}
              >
                <div className="h-14 flex items-center justify-center">
                  <img
                    src={resolveAssetUrl(meta.r2Key)}
                    alt={meta.name[locale]}
                    className="max-h-12 w-auto object-contain"
                  />
                </div>
                <div className="mt-1 text-[11px] font-semibold text-ink line-clamp-2 leading-tight">
                  {meta.name[locale]}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-muted">
                  {meta.heightClass}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
