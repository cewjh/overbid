import type {
  JudgeVerdict,
  JudgeVerdictPartial,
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
  Trophy,
} from "lucide-react";
import { useState } from "react";
import {
  renderResultCardPng,
  resolvePlaceholders,
} from "../canvas/resultCard.js";
import { translate } from "../i18n/index.js";
import { webPlatformAdapter } from "../platform/webAdapter.js";
import { useGameStore } from "../store/useGameStore.js";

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
  const sendMessage = useGameStore((s) => s.sendMessage);
  const themes = useGameStore((s) => s.themes);

  const [exporting, setExporting] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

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
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-10 space-y-6">
      {!finalVerdict && (
        <div className="flex items-center justify-center gap-3 rounded-2xl border border-gold/30 bg-gold/10 px-5 py-4 text-sm font-semibold text-gold">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>{translate(locale, "judge.loading")}</span>
        </div>
      )}

      {judgeResetNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-xs font-semibold text-amber-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{translate(locale, "judge.fallback_notice")}</span>
        </div>
      )}

      {winnerPlayer && (
        <div className="rounded-2xl border border-gold/50 bg-gradient-to-br from-gold/20 via-surface to-surface p-6 text-center shadow-2xl">
          <Trophy className="mx-auto h-10 w-10 text-gold mb-2" />
          <div className="text-xs font-bold uppercase tracking-widest text-gold">
            {translate(locale, "judge.winner")}
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white mt-1">
            {winnerPlayer.nickname}
          </h2>
          {activeVerdict?.overall_commentary && (
            <p className="mt-3 max-w-2xl mx-auto text-sm sm:text-base text-slate-200 leading-relaxed">
              {resolvePlaceholders(
                activeVerdict.overall_commentary,
                slotMapping,
                roomState.players,
              )}
            </p>
          )}
        </div>
      )}

      {!winnerPlayer && activeVerdict?.overall_commentary && (
        <div className="rounded-2xl border border-white/10 bg-surface p-5 text-sm text-slate-200">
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

          return (
            <div
              key={entry.slot_id}
              className={`rounded-2xl border p-5 space-y-3 ${
                isWinner
                  ? "border-gold/50 bg-surface-elevated"
                  : "border-white/10 bg-surface"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {rankInfo?.rank && (
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-extrabold ${
                        rankInfo.rank === 1
                          ? "bg-gold text-canvas"
                          : "bg-white/10 text-slate-200"
                      }`}
                    >
                      #{rankInfo.rank}
                    </span>
                  )}
                  <span className="font-display text-lg font-bold text-white">
                    {player?.nickname ?? entry.slot_id}
                  </span>
                </div>

                {typeof rankInfo?.score_0_to_100 === "number" && (
                  <span className="font-mono text-lg font-extrabold text-emerald tabular-nums">
                    {Math.round(rankInfo.score_0_to_100)}/100
                  </span>
                )}
              </div>

              {entry.roast && (
                <p className="text-sm text-slate-200 leading-relaxed">
                  {resolvePlaceholders(
                    entry.roast,
                    slotMapping,
                    roomState.players,
                  )}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                <div className="rounded-xl bg-emerald/10 border border-emerald/20 p-2.5">
                  <div className="text-[10px] font-bold uppercase text-emerald">
                    {translate(locale, "judge.best_buy")}
                  </div>
                  <div className="mt-0.5 font-semibold text-white truncate">
                    {entry.best_buy ?? "..."}
                  </div>
                </div>
                <div className="rounded-xl bg-coral/10 border border-coral/20 p-2.5">
                  <div className="text-[10px] font-bold uppercase text-coral">
                    {translate(locale, "judge.worst_overpay")}
                  </div>
                  <div className="mt-0.5 font-semibold text-white truncate">
                    {entry.worst_overpay ?? "..."}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {finalVerdict && (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={exporting}
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-2 rounded-xl bg-gold px-5 py-3 text-sm font-extrabold text-canvas shadow-lg shadow-gold/20 hover:bg-gold-glow transition cursor-pointer disabled:opacity-60"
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
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-surface-elevated px-4 py-3 text-sm font-bold text-white hover:border-gold/50 transition cursor-pointer disabled:opacity-60"
          >
            <Share2 className="h-4 w-4 text-gold" />
            <span>{translate(locale, "judge.share_card")}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyPermalink}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-surface-elevated px-4 py-3 text-sm font-bold text-white hover:border-gold/50 transition cursor-pointer"
          >
            {copiedLink ? (
              <Check className="h-4 w-4 text-emerald" />
            ) : (
              <Copy className="h-4 w-4 text-gold" />
            )}
            <span>{translate(locale, "judge.copy_permalink")}</span>
          </button>

          {isHost && (
            <button
              type="button"
              onClick={() => sendMessage({ type: "rematch" })}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald px-5 py-3 text-sm font-extrabold text-slate-950 hover:brightness-110 transition cursor-pointer"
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
