import type {
  JudgeVerdict,
  LayoutMode,
  Locale,
  PlayerState,
  RenderedSceneRecord,
} from "@overbid/game-core";
import { ArrowLeft, Download, Loader2, Sparkles, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "wouter";
import {
  renderResultCardPng,
  resolvePlaceholders,
} from "../canvas/resultCard.js";
import { SceneDisplay } from "../components/SceneDisplay.js";
import { translate } from "../i18n/index.js";
import { resolveAssetUrl } from "../lib/assetUrl.js";
import { webPlatformAdapter } from "../platform/webAdapter.js";
import { useGameStore } from "../store/useGameStore.js";

interface MatchApiPayload {
  id: string;
  roomCode: string;
  lang: Locale;
  snapshot: {
    theme: {
      slug: string;
      title: { tr: string; en: string };
      layoutMode: LayoutMode;
      aspectRatio: string;
      bgR2Key: string;
    };
    players: PlayerState[];
    slotMapping: Record<string, string>;
    renderedScenes?: Record<string, RenderedSceneRecord>;
  };
  verdict: JudgeVerdict;
}

export function ResultPermalinkPage({ matchId }: { matchId: string }) {
  const locale = useGameStore((s) => s.locale);
  const uiTheme = useGameStore((s) => s.uiTheme);
  const [data, setData] = useState<MatchApiPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [viewModeByPlayer, setViewModeByPlayer] = useState<
    Record<string, "ai" | "showcase">
  >({});

  useEffect(() => {
    let active = true;
    fetch(`/api/matches/${encodeURIComponent(matchId)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Match not found");
        return (await res.json()) as MatchApiPayload;
      })
      .then((json) => {
        if (active) setData(json);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load match");
        }
      });
    return () => {
      active = false;
    };
  }, [matchId]);

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center space-y-4">
        <div
          role="alert"
          className="rounded-[12px] border border-danger/35 bg-danger/10 p-5 text-sm font-semibold text-danger"
        >
          {error}
        </div>
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] border border-hairline bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-subtle transition"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{locale === "tr" ? "Ana sayfaya dön" : "Back to home"}</span>
        </Link>
      </div>
    );
  }

  if (!data) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mx-auto max-w-2xl px-4 py-20 text-center space-y-3"
      >
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-brass" />
        <p className="text-sm text-muted">
          {locale === "tr" ? "Sonuç yükleniyor..." : "Loading result..."}
        </p>
      </div>
    );
  }

  const { snapshot, verdict, roomCode } = data;
  const winnerPid = snapshot.slotMapping[verdict.winner_id];
  const winner = snapshot.players.find((p) => p.id === winnerPid);

  async function handleExport() {
    setExporting(true);
    try {
      const blob = await renderResultCardPng({
        roomCode,
        themeTitle: snapshot.theme.title[locale],
        bgR2Key: snapshot.theme.bgR2Key,
        layoutMode: snapshot.theme.layoutMode,
        locale,
        players: snapshot.players,
        verdict,
        slotMapping: snapshot.slotMapping,
        renderedScenes: snapshot.renderedScenes,
        uiTheme,
      });
      webPlatformAdapter.downloadBlob(blob, `overbid-${roomCode}.png`);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[8px] border border-hairline bg-surface px-3 text-xs font-semibold text-ink hover:bg-subtle transition"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-muted" />
          <span>{locale === "tr" ? "Yeni oda" : "New match"}</span>
        </Link>
        <span className="font-mono text-xs text-muted tabular-nums">
          #{roomCode}
        </span>
      </div>

      <section className="rounded-[16px] border border-brass/50 bg-surface p-6 sm:p-8 text-center space-y-3 shadow-sm">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-brass/35 bg-brass/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-brass">
          <Trophy className="h-3.5 w-3.5" />
          <span>
            {snapshot.theme.title[locale]} · #{roomCode}
          </span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink">
          {winner?.nickname ?? verdict.winner_id}
        </h1>
        <p className="mx-auto max-w-2xl text-sm sm:text-base leading-relaxed text-muted">
          {resolvePlaceholders(
            verdict.overall_commentary,
            snapshot.slotMapping,
            snapshot.players,
          )}
        </p>

        <div className="pt-2">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-[10px] bg-accent px-5 py-2.5 text-sm font-bold text-accent-fg shadow-xs hover:opacity-90 transition cursor-pointer disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>{translate(locale, "judge.download_card")}</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {verdict.rankings
          .slice()
          .sort((a, b) => a.rank - b.rank)
          .map((rank) => {
            const pid = snapshot.slotMapping[rank.slot_id];
            const player = snapshot.players.find((p) => p.id === pid);
            const roast = verdict.contestant_roasts.find(
              (r) => r.slot_id === rank.slot_id,
            );
            if (!player) return null;

            const sceneRec = snapshot.renderedScenes?.[player.id];
            const isAiReady =
              sceneRec?.status === "ready" && Boolean(sceneRec.r2Key);
            const activeView = viewModeByPlayer[player.id] ?? "ai";

            return (
              <article
                key={player.id}
                className={`rounded-[14px] border p-5 space-y-3.5 ${
                  rank.rank === 1
                    ? "border-brass/55 bg-surface shadow-sm"
                    : "border-hairline bg-surface"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-[6px] px-1.5 font-mono text-xs font-bold tabular-nums ${
                        rank.rank === 1
                          ? "bg-brass text-brass-fg"
                          : "border border-hairline bg-subtle text-muted"
                      }`}
                    >
                      #{rank.rank}
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-display text-xl font-bold text-ink truncate">
                        {player.nickname}
                      </h2>
                      <p className="font-mono text-xs text-muted tabular-nums">
                        ${player.totalSpent}{" "}
                        {locale === "tr" ? "harcandı" : "spent"} ·{" "}
                        {player.ownedItems.length}/{player.maxSlots}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xl font-bold text-positive tabular-nums shrink-0">
                    {Math.round(rank.score_0_to_100)}
                    <span className="text-xs font-medium text-muted">/100</span>
                  </span>
                </div>

                {isAiReady && (
                  <fieldset className="inline-flex rounded-[8px] border border-hairline bg-subtle p-1 gap-1">
                    <legend className="sr-only">
                      {locale === "tr" ? "Görünüm seçimi" : "View mode"}
                    </legend>
                    <button
                      type="button"
                      aria-pressed={activeView === "ai"}
                      onClick={() =>
                        setViewModeByPlayer((prev) => ({
                          ...prev,
                          [player.id]: "ai",
                        }))
                      }
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-[6px] px-3 text-xs font-semibold transition cursor-pointer ${
                        activeView === "ai"
                          ? "bg-accent text-accent-fg shadow-xs"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{locale === "tr" ? "AI Sahne" : "AI Scene"}</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={activeView === "showcase"}
                      onClick={() =>
                        setViewModeByPlayer((prev) => ({
                          ...prev,
                          [player.id]: "showcase",
                        }))
                      }
                      className={`inline-flex min-h-[36px] items-center rounded-[6px] px-3 text-xs font-semibold transition cursor-pointer ${
                        activeView === "showcase"
                          ? "bg-accent text-accent-fg shadow-xs"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      {locale === "tr" ? "Koleksiyon Vitrini" : "Showcase"}
                    </button>
                  </fieldset>
                )}

                {isAiReady && activeView === "ai" ? (
                  <div className="overflow-hidden rounded-[10px] border border-brass/40 bg-niche">
                    <img
                      src={resolveAssetUrl(sceneRec?.r2Key ?? "")}
                      alt={`${player.nickname} AI scene`}
                      crossOrigin="anonymous"
                      className="aspect-video w-full object-cover"
                    />
                  </div>
                ) : (
                  <SceneDisplay
                    themeSlug={snapshot.theme.slug}
                    bgR2Key={snapshot.theme.bgR2Key}
                    ownedItems={player.ownedItems}
                    maxSlots={player.maxSlots}
                    seed={`${roomCode}-${player.id}`}
                  />
                )}

                {roast && (
                  <p className="text-sm leading-relaxed text-ink">
                    {resolvePlaceholders(
                      roast.roast,
                      snapshot.slotMapping,
                      snapshot.players,
                    )}
                  </p>
                )}
              </article>
            );
          })}
      </div>
    </div>
  );
}
