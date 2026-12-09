import type { OwnedItem } from "@overbid/game-core";
import { Download, Monitor, RotateCcw, Smartphone } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { LiveScene25D } from "../components/LiveScene25D.js";
import { resolveAssetUrl } from "../lib/assetUrl.js";
import { webPlatformAdapter } from "../platform/webAdapter.js";
import { BREAKFAST_TABLE_CONFIG } from "../scene25d/breakfastConfig.js";
import { LAKESIDE_CAMP_CONFIG } from "../scene25d/lakesideCampConfig.js";
import { getLiveScene25DConfig } from "../scene25d/registry.js";
import type { LiveScene25DStyleConfig } from "../scene25d/types.js";
import { useGameStore } from "../store/useGameStore.js";

interface SandboxThemeProfile {
  slug: string;
  label: { tr: string; en: string };
  title: { tr: string; en: string };
  defaultSlugs: string[];
  presets: ReadonlyArray<{ id: string; label: string; slugs: string[] }>;
}

const DEFAULT_PROFILE: SandboxThemeProfile = {
  slug: "breakfast-table",
  label: { tr: "Serpme Kahvaltı", en: "Breakfast Table" },
  title: {
    tr: "Serpme Kahvaltı Sofrası Sandbox",
    en: "Turkish Breakfast 2.5D Sandbox",
  },
  defaultSlugs: ["cold-village-milk-carafe", "sesame-simit-plate"],
  presets: [
    { id: "hero", label: "1: Hero", slugs: ["sesame-simit-plate"] },
    {
      id: "reflow",
      label: "2: Süt + Simit Reflow",
      slugs: ["cold-village-milk-carafe", "sesame-simit-plate"],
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
    {
      id: "feast6-expanded",
      label: "6+: Kavurma + Kuymak + Katmer + Bayat",
      slugs: [
        "copper-pan-kavurma-eggs",
        "copper-pan-kuymak",
        "pistachio-warm-katmer-plate",
        "tulip-tea-glasses-tray",
        "tulum-cheese-walnut-board",
        "stale-rock-hard-bread-heel",
      ],
    },
    { id: "clear", label: "Temizle", slugs: [] },
  ],
};

const THEME_PROFILES: ReadonlyArray<SandboxThemeProfile> = [
  DEFAULT_PROFILE,
  {
    slug: "lakeside-camp",
    label: { tr: "Gölde Kamp", en: "Lakeside Camp" },
    title: {
      tr: "Gölde Kamp 2.5D Çok Bölgeli Sandbox",
      en: "Lakeside Camp Multi-Zone 2.5D Sandbox",
    },
    defaultSlugs: ["canvas-aframe-tent", "cedar-wood-canoe"],
    presets: [
      {
        id: "camp-hero",
        label: "1: Hero Çadır",
        slugs: ["canvas-aframe-tent"],
      },
      {
        id: "camp-two-zone",
        label: "2: Çadır + Kano (Kara+Su)",
        slugs: ["canvas-aframe-tent", "cedar-wood-canoe"],
      },
      {
        id: "camp-4",
        label: "4: Kamp Ateşi + Kıyı + Göl",
        slugs: [
          "canvas-aframe-tent",
          "stone-ring-campfire",
          "folding-director-chair",
          "cedar-wood-canoe",
        ],
      },
      {
        id: "camp-6",
        label: "6: Tam Göl Kampı",
        slugs: [
          "canvas-aframe-tent",
          "wood-burning-camp-stove",
          "stone-ring-campfire",
          "enamel-coffee-kettle",
          "cedar-wood-canoe",
          "pink-flamingo-pool-float",
        ],
      },
      {
        id: "camp-6-expanded",
        label: "6+: Kubbe + Mangal + Köpek + Sandal + Yelkenli + Ördek",
        slugs: [
          "geodesic-stargazer-dome-tent",
          "cast-iron-wilderness-grill",
          "loyal-golden-camp-dog",
          "varnished-pine-rowboat",
          "classic-wooden-sail-dinghy",
          "giant-rubber-bath-ducky",
        ],
      },
      { id: "clear", label: "Temizle", slugs: [] },
    ],
  },
  {
    slug: "cigkofte-durum",
    label: { tr: "Çiğköfte Dürüm", en: "Cigkofte Wrap" },
    title: {
      tr: "Efsane Çiğköfte Dürüm Katmanlı Sandbox",
      en: "Legendary Cigkofte Wrap Layered 2.5D Sandbox",
    },
    defaultSlugs: [
      "gobek-marul-leaves",
      "hand-kneaded-cigkofte",
      "sliced-vine-tomatoes",
      "crimson-radish-slices",
      "pomegranate-molasses-drizzle",
    ],
    presets: [
      {
        id: "cigkofte-only",
        label: "1: Sadece Çiğköfte",
        slugs: ["hand-kneaded-cigkofte"],
      },
      {
        id: "tomato-radish-weave",
        label: "2: Domates + Turp Harman",
        slugs: ["sliced-vine-tomatoes", "crimson-radish-slices"],
      },
      {
        id: "classic-wrap-5",
        label: "4: Marul + Çiğköfte + Domates + Turp + Nar Ekşisi",
        slugs: [
          "gobek-marul-leaves",
          "hand-kneaded-cigkofte",
          "sliced-vine-tomatoes",
          "crimson-radish-slices",
          "pomegranate-molasses-drizzle",
        ],
      },
      {
        id: "legendary-6",
        label: "6: Tam Efsane Dürüm + Ayran",
        slugs: [
          "gobek-marul-leaves",
          "hand-kneaded-cigkofte",
          "sliced-vine-tomatoes",
          "crunchy-gherkin-pickles",
          "pomegranate-molasses-drizzle",
          "copper-cup-frothy-ayran",
        ],
      },
      {
        id: "cigkofte-expanded",
        label: "6+: Cevizli + Reyhan + Sumak Soğan + Tahin + Jalapeno + Şalgam",
        slugs: [
          "walnut-adiyaman-cigkofte",
          "purple-basil-dill-sprigs",
          "sumac-red-onion-ribbons",
          "tahini-lemon-glaze-drizzle",
          "jalapeno-pickle-rings",
          "spicy-adana-salgam-glass",
        ],
      },
      {
        id: "trap-combo",
        label: "Tuzak: Çikolata & Bütün Soğan",
        slugs: [
          "hand-kneaded-cigkofte",
          "whole-unpeeled-raw-onion",
          "chocolate-spread-spoon",
          "ketchup-mayo-squeeze",
          "warm-flat-soda-bottle",
        ],
      },
      {
        id: "trap-expanded",
        label: "Tuzak+: İsli Lavaş + Ananas + Diş Macunu + Ezme + Patates",
        slugs: [
          "double-lavash-smoky-cigkofte",
          "curly-lollo-rosso-lettuce",
          "canned-pineapple-chunks-wrap",
          "mint-toothpaste-squeeze",
          "spicy-antep-ezme-spoonful",
          "crispy-french-fries-wrap",
        ],
      },
      { id: "clear", label: "Temizle", slugs: [] },
    ],
  },
];

export function ExpSceneSandboxPage() {
  const locale = useGameStore((s) => s.locale);
  const [activeThemeSlug, setActiveThemeSlug] = useState("breakfast-table");
  const activeProfile =
    THEME_PROFILES.find((p) => p.slug === activeThemeSlug) ?? DEFAULT_PROFILE;
  const activeConfig =
    getLiveScene25DConfig(activeProfile.slug) ??
    (activeProfile.slug === "lakeside-camp"
      ? LAKESIDE_CAMP_CONFIG
      : BREAKFAST_TABLE_CONFIG);

  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(
    activeProfile.defaultSlugs,
  );
  const [style, setStyle] = useState<LiveScene25DStyleConfig>(
    activeConfig.defaultStyle,
  );
  const [mobilePreview, setMobilePreview] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const allMetas = useMemo(
    () => Object.values(activeConfig.items),
    [activeConfig],
  );
  const hasMultipleZones =
    Boolean(activeConfig.zones) &&
    Object.keys(activeConfig.zones ?? {}).length > 1;

  function switchTheme(slug: string) {
    const nextProfile = THEME_PROFILES.find((p) => p.slug === slug);
    const nextConfig = getLiveScene25DConfig(slug);
    if (!nextProfile || !nextConfig) return;
    setActiveThemeSlug(slug);
    setSelectedSlugs(nextProfile.defaultSlugs);
    setStyle(nextConfig.defaultStyle);
    setExportStatus(null);
  }

  const ownedItems: OwnedItem[] = useMemo(
    () =>
      selectedSlugs.flatMap((slug, idx) => {
        const meta = activeConfig.items[slug];
        if (!meta) return [];
        const owned: OwnedItem = {
          item: {
            id: `${activeProfile.slug}-${slug}`,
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
    [selectedSlugs, activeConfig, activeProfile.slug],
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
          `${activeProfile.slug}-sandbox-${selectedSlugs.length}.png`,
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
            {activeProfile.title[locale]}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[10px] border border-hairline bg-surface p-1 gap-1">
            {THEME_PROFILES.map((profile) => (
              <button
                key={profile.slug}
                type="button"
                aria-pressed={activeProfile.slug === profile.slug}
                onClick={() => switchTheme(profile.slug)}
                className={`rounded-[7px] px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  activeProfile.slug === profile.slug
                    ? "bg-accent text-accent-fg"
                    : "text-ink hover:bg-subtle"
                }`}
              >
                {profile.label[locale]}
              </button>
            ))}
          </div>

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
        {activeProfile.presets.map((preset) => (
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
              themeSlug={activeProfile.slug}
              bgR2Key={activeConfig.bgKey}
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
              onClick={() => setStyle(activeConfig.defaultStyle)}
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
              ? `${allMetas.length} Eşya (${selectedSlugs.length}/6 seçili)`
              : `${allMetas.length} Items (${selectedSlugs.length}/6 selected)`}
          </h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2.5">
          {allMetas.map((meta) => {
            const active = selectedSlugs.includes(meta.slug);
            const zoneLabel = hasMultipleZones
              ? meta.zone === "lake_water"
                ? locale === "tr"
                  ? "Göl"
                  : "Lake"
                : meta.zone === "wrap_interior"
                  ? locale === "tr"
                    ? "Lavaş"
                    : "Wrap"
                  : meta.zone === "counter_side"
                    ? locale === "tr"
                      ? "Tezgah"
                      : "Counter"
                    : locale === "tr"
                      ? "Kıyı"
                      : "Shore"
              : null;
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
                  {zoneLabel ? `${zoneLabel} · ` : ""}
                  {meta.layerBand ?? meta.heightClass}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
