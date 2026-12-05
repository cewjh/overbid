import type {
  JudgeVerdict,
  JudgeVerdictPartial,
  RenderedSceneRecord,
  RoomStateView,
} from "@overbid/game-core";
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Loader2,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
} from "lucide-react";
import { useState } from "react";
import {
  renderResultCardPng,
  resolvePlaceholders,
} from "../canvas/resultCard.js";
import { translate } from "../i18n/index.js";
import { resolveAssetUrl } from "../lib/assetUrl.js";
import { webPlatformAdapter } from "../platform/webAdapter.js";
import { hasLiveScene25D } from "../scene25d/registry.js";
import { useGameStore } from "../store/useGameStore.js";
import { CollectionShowcase } from "./CollectionShowcase.js";
import { SceneDisplay } from "./SceneDisplay.js";

interface RoastPodiumProps {
  roomState: RoomStateView;
  streamingVerdict: JudgeVerdictPartial | null;
  finalVerdict: JudgeVerdict | null;
  slotMapping: Record<string, string>;
  judgeResetNotice: string | null;
  matchPermalinkId: string | null;
  isHost: boolean;
}

export function RoastPodium({
  roomState,
  streamingVerdict,
  finalVerdict,
  slotMapping,
  judgeResetNotice,
  matchPermalinkId,
  isHost,
}: RoastPodiumProps) {
  const locale = useGameStore((s) => s.locale);
  const uiTheme = useGameStore((s) => s.uiTheme);
  const sendMessage = useGameStore((s) => s.sendMessage);
  const themes = useGameStore((s) => s.themes);

  const [exporting, setExporting] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [viewModeByPlayer, setViewModeByPlayer] = useState<
    Record<string, "ai" | "live" | "showcase">
  >({});

  const renderedScenes: Record<string, RenderedSceneRecord> =
    roomState.renderedScenes ?? {};

  const activeVerdict = finalVerdict ?? streamingVerdict;
  const themeObj = themes.find((t) => t.slug === roomState.settings.themeSlug);
  const themeTitle =
    themeObj?.title[locale] ?? roomState.settings.themeSlug.toUpperCase();

  const winnerSlotId = finalVerdict?.winner_id;
  const winnerPlayerId = winnerSlotId ? slotMapping[winnerSlotId] : undefined;
  const winnerPlayer = roomState.players.find((p) => p.id === winnerPlayerId);

  async function handleDownloadPng() {
    if (!finalVerdict) return;
    setExporting(true);
    try {
      const blob = await renderResultCardPng({
        roomCode: roomState.roomCode,
        themeTitle,
        bgR2Key: roomState.bgR2Key,
        layoutMode: roomState.layoutMode,
        locale,
        players: roomState.players,
        verdict: finalVerdict,
        slotMapping,
        renderedScenes,
        uiTheme,
      });
      webPlatformAdapter.downloadBlob(
        blob,
        `overbid-${roomState.roomCode}.png`,
      );
    } finally {
      setExporting(false);
    }
  }

  async function handleShare() {
    if (!finalVerdict) return;
    setExporting(true);
    try {
      const blob = await renderResultCardPng({
        roomCode: roomState.roomCode,
        themeTitle,
        bgR2Key: roomState.bgR2Key,
        layoutMode: roomState.layoutMode,
        locale,
        players: roomState.players,
        verdict: finalVerdict,
        slotMapping,
        renderedScenes,
        uiTheme,
      });
      const file = new File([blob], `overbid-${roomState.roomCode}.png`, {
        type: "image/png",
      });
      const url = matchPermalinkId
        ? `${webPlatformAdapter.getOrigin()}/match/${matchPermalinkId}`
        : window.location.href;
      const shared = await webPlatformAdapter.share({
        title: "overbid Results",
        text: resolvePlaceholders(
          finalVerdict.overall_commentary,
          slotMapping,
          roomState.players,
        ),
        url,
        file,
      });
      if (!shared) {
        webPlatformAdapter.downloadBlob(
          blob,
          `overbid-${roomState.roomCode}.png`,
        );
      }
    } finally {
      setExporting(false);
    }
  }

  async function handleCopyPermalink() {
    const url = matchPermalinkId
      ? `${webPlatformAdapter.getOrigin()}/match/${matchPermalinkId}`
      : window.location.href;
    const ok = await webPlatformAdapter.copyText(url);
    if (ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 py-4 sm:py-8">
      {!finalVerdict && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-center gap-3 rounded-[12px] border border-brass/35 bg-brass/10 px-5 py-4 text-sm font-semibold text-brass"
        >
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>{translate(locale, "judge.loading")}</span>
        </div>
      )}

      {judgeResetNotice && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-[10px] border border-brass/40 bg-brass/10 px-4 py-2.5 text-xs font-medium text-ink"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-brass" />
          <span>{translate(locale, "judge.fallback_notice")}</span>
        </div>
      )}

      {winnerPlayer && (
        <section className="rounded-[16px] border border-brass/50 bg-surface p-6 sm:p-8 text-center shadow-sm">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-brass/35 bg-brass/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-brass">
            <Trophy className="h-3.5 w-3.5" />
            <span>{translate(locale, "judge.winner")}</span>
          </div>
          <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink">
            {winnerPlayer.nickname}
          </h2>
          {activeVerdict?.overall_commentary && (
            <p className="mx-auto mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-muted">
              {resolvePlaceholders(
                activeVerdict.overall_commentary,
                slotMapping,
                roomState.players,
              )}
            </p>
          )}
        </section>
      )}

      {!winnerPlayer && activeVerdict?.overall_commentary && (
        <div className="rounded-[12px] border border-hairline bg-surface p-5 text-sm leading-relaxed text-muted">
          {resolvePlaceholders(
            activeVerdict.overall_commentary,
            slotMapping,
            roomState.players,
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(activeVerdict?.contestant_roasts ?? []).map((entry) => {
          if (!entry?.slot_id) return null;
          const pid = slotMapping[entry.slot_id];
          const player = roomState.players.find((p) => p.id === pid);
          const rankInfo = activeVerdict?.rankings?.find(
            (r) => r?.slot_id === entry.slot_id,
          );
          const isWinner = entry.slot_id === winnerSlotId;
          const sceneRec = player ? renderedScenes[player.id] : undefined;
          const isAiReady =
            sceneRec?.status === "ready" && Boolean(sceneRec.r2Key);
          const isLive25D = hasLiveScene25D(roomState.settings.themeSlug);
          const defaultView = isAiReady
            ? "ai"
            : isLive25D
              ? "live"
              : "showcase";
          const activeView = player
            ? (viewModeByPlayer[player.id] ?? defaultView)
            : "showcase";

          return (
            <article
              key={entry.slot_id}
              className={`rounded-[14px] border p-5 space-y-4 transition-colors ${
                isWinner
                  ? "border-brass/60 bg-surface shadow-sm"
                  : "border-hairline bg-surface"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {rankInfo?.rank && (
                    <span
                      className={`inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-[6px] px-1.5 font-mono text-xs font-bold tabular-nums ${
                        rankInfo.rank === 1
                          ? "bg-brass text-brass-fg"
                          : "border border-hairline bg-subtle text-muted"
                      }`}
                    >
                      #{rankInfo.rank}
                    </span>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-display text-xl font-bold text-ink truncate">
                      {player?.nickname ?? entry.slot_id}
                    </h3>
                    {player && (
                      <p className="font-mono text-xs text-muted tabular-nums">
                        ${player.totalSpent}{" "}
                        {locale === "tr" ? "harcandı" : "spent"} ·{" "}
                        {player.ownedItems.length}/{player.maxSlots}
                      </p>
                    )}
                  </div>
                </div>

                {typeof rankInfo?.score_0_to_100 === "number" && (
                  <span className="font-mono text-xl font-bold text-positive tabular-nums shrink-0">
                    {Math.round(rankInfo.score_0_to_100)}
                    <span className="text-xs font-medium text-muted">/100</span>
                  </span>
                )}
              </div>

              {player && (
                <div className="space-y-2.5">
                  {sceneRec?.status === "pending" && (
                    <div
                      role="status"
                      className="flex items-center gap-2 rounded-[8px] border border-brass/30 bg-brass/10 px-3 py-1.5 text-xs font-medium text-brass"
                    >
                      <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                      <span>
                        {locale === "tr"
                          ? "AI final sahnesi oluşturuluyor..."
                          : "Rendering AI composite scene..."}
                      </span>
                    </div>
                  )}

                  {(isAiReady || isLive25D) && (
                    <fieldset className="inline-flex rounded-[8px] border border-hairline bg-subtle p-1 gap-1">
                      <legend className="sr-only">
                        {locale === "tr" ? "Görünüm seçimi" : "View mode"}
                      </legend>
                      {isAiReady && (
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
                          <span>
                            {locale === "tr" ? "AI Sahne" : "AI Scene"}
                          </span>
                        </button>
                      )}
                      {isLive25D && (
                        <button
                          type="button"
                          aria-pressed={activeView === "live"}
                          onClick={() =>
                            setViewModeByPlayer((prev) => ({
                              ...prev,
                              [player.id]: "live",
                            }))
                          }
                          className={`inline-flex min-h-[36px] items-center rounded-[6px] px-3 text-xs font-semibold transition cursor-pointer ${
                            activeView === "live"
                              ? "bg-accent text-accent-fg shadow-xs"
                              : "text-muted hover:text-ink"
                          }`}
                        >
                          {locale === "tr" ? "Canlı Sahne" : "Live Scene"}
                        </button>
                      )}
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
                        {locale === "tr"
                          ? isLive25D
                            ? "Ürün Vitrini"
                            : "Koleksiyon Vitrini"
                          : "Showcase"}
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
                  ) : activeView === "showcase" ? (
                    <CollectionShowcase
                      bgR2Key={roomState.bgR2Key}
                      ownedItems={player.ownedItems}
                      maxSlots={player.maxSlots}
                    />
                  ) : (
                    <SceneDisplay
                      themeSlug={roomState.settings.themeSlug}
                      bgR2Key={roomState.bgR2Key}
                      ownedItems={player.ownedItems}
                      maxSlots={player.maxSlots}
                      seed={`${roomState.roomCode}-${player.id}`}
                    />
                  )}
                </div>
              )}

              {entry.roast && (
                <p className="text-sm leading-relaxed text-ink">
                  {resolvePlaceholders(
                    entry.roast,
                    slotMapping,
                    roomState.players,
                  )}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs">
                <div className="rounded-[10px] border border-positive/25 bg-positive/10 p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-positive">
                    {translate(locale, "judge.best_buy")}
                  </div>
                  <div className="mt-0.5 font-semibold text-ink truncate">
                    {entry.best_buy ?? "..."}
                  </div>
                </div>
                <div className="rounded-[10px] border border-danger/25 bg-danger/10 p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-danger">
                    {translate(locale, "judge.worst_overpay")}
                  </div>
                  <div className="mt-0.5 font-semibold text-ink truncate">
                    {entry.worst_overpay ?? "..."}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {finalVerdict && (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={exporting}
            onClick={handleDownloadPng}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-[10px] bg-accent px-5 py-2.5 text-sm font-bold text-accent-fg shadow-xs hover:opacity-90 transition cursor-pointer disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>{translate(locale, "judge.download_card")}</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={handleShare}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-[10px] border border-strong bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:bg-subtle transition cursor-pointer disabled:opacity-60"
          >
            <Share2 className="h-4 w-4" />
            <span>{translate(locale, "judge.share_card")}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyPermalink}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-[10px] border border-hairline bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:bg-subtle transition cursor-pointer"
          >
            {copiedLink ? (
              <Check className="h-4 w-4 text-positive" />
            ) : (
              <Copy className="h-4 w-4 text-muted" />
            )}
            <span>{translate(locale, "judge.copy_permalink")}</span>
          </button>

          {isHost && (
            <button
              type="button"
              onClick={() => sendMessage({ type: "rematch" })}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-[10px] border border-brass/45 bg-brass/12 px-5 py-2.5 text-sm font-bold text-brass hover:bg-brass/20 transition cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{translate(locale, "judge.rematch")}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
