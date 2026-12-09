import type { Locale } from "@overbid/game-core";
import { FlaskConical, Layers } from "lucide-react";
import { resolveAssetUrl } from "../lib/assetUrl.js";
import type { FallbackThemeItem } from "../lib/fallbackThemes.js";
import { hasLiveScene25D } from "../scene25d/registry.js";

export interface ThemeSelectorGridProps {
  themes: ReadonlyArray<FallbackThemeItem>;
  selectedSlug: string;
  locale: Locale;
  onSelect: (slug: string) => void;
  disabled?: boolean;
  variant: "home" | "lobby";
}

const VARIANT_CLASSES = {
  home: {
    grid: "grid grid-cols-2 sm:grid-cols-3 gap-3",
    card: "rounded-[12px]",
    imageClip: "rounded-t-[11px]",
    body: "px-3 py-2.5",
    title: "text-xs font-semibold text-ink truncate",
  },
  lobby: {
    grid: "grid grid-cols-2 sm:grid-cols-3 gap-2",
    card: "rounded-[10px]",
    imageClip: "rounded-t-[9px]",
    body: "px-2 py-1.5",
    title: "text-[11px] font-semibold text-ink truncate",
  },
} as const;

export function ThemeSelectorGrid({
  themes,
  selectedSlug,
  locale,
  onSelect,
  disabled = false,
  variant,
}: ThemeSelectorGridProps) {
  const styles = VARIANT_CLASSES[variant];
  const isSelected25D = hasLiveScene25D(selectedSlug);
  const badgeTooltip =
    locale === "tr"
      ? "Canlı 2.5D Sahne · Deneysel"
      : "Live 2.5D Scene · Experimental";
  const selectedHint =
    locale === "tr"
      ? "Canlı 2.5D Sahne (Deneysel): Kazandığın eşyalar sahneye canlı yerleşir; maç sonunda vitrine de geçebilirsin."
      : "Live 2.5D Scene (Experimental): Won items arrange live in the scene; switch to Showcase anytime post-match.";

  return (
    <div>
      <div className={styles.grid}>
        {themes.map((theme) => {
          const active = selectedSlug === theme.slug;
          const isLive25D = hasLiveScene25D(theme.slug);

          return (
            <div
              key={theme.slug}
              className="relative hover:z-20 focus-within:z-20"
            >
              <button
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() => onSelect(theme.slug)}
                className={`group w-full border text-left transition-colors cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed ${styles.card} ${
                  active
                    ? "border-accent ring-1 ring-accent bg-subtle"
                    : "border-hairline bg-canvas hover:border-strong"
                }`}
              >
                <div
                  className={`aspect-video w-full bg-niche overflow-hidden ${styles.imageClip}`}
                >
                  <img
                    src={resolveAssetUrl(theme.bgR2Key)}
                    alt={theme.title[locale]}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className={styles.body}>
                  <div className={styles.title}>{theme.title[locale]}</div>
                </div>
              </button>

              {isLive25D && (
                <div className="absolute top-1.5 left-1.5 z-10">
                  <button
                    type="button"
                    aria-label={badgeTooltip}
                    aria-disabled={disabled || undefined}
                    title={badgeTooltip}
                    onClick={() => {
                      if (!disabled) {
                        onSelect(theme.slug);
                      }
                    }}
                    className={`group/badge relative inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/72 px-1.5 py-0.5 text-[10px] font-mono font-semibold leading-none tracking-tight text-white backdrop-blur-sm ${
                      disabled ? "cursor-help" : "cursor-pointer"
                    }`}
                  >
                    <Layers
                      className="h-3 w-3 text-white/90"
                      aria-hidden="true"
                    />
                    <span>2.5D</span>
                    <FlaskConical
                      className="h-3 w-3 text-[#f5c469]"
                      aria-hidden="true"
                    />
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute top-full left-0 mt-1.5 z-30 w-max max-w-[164px] rounded-[8px] border border-white/15 bg-black/88 px-2 py-1 text-left font-sans text-[11px] font-medium leading-snug text-white shadow-md backdrop-blur-sm opacity-0 transition-opacity duration-150 group-hover/badge:opacity-100 group-focus-visible/badge:opacity-100"
                    >
                      {badgeTooltip}
                    </span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {isSelected25D && (
        <p className="mt-2.5 flex items-start gap-1.5 text-xs leading-snug text-muted">
          <FlaskConical
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brass"
            aria-hidden="true"
          />
          <span>{selectedHint}</span>
        </p>
      )}
    </div>
  );
}
