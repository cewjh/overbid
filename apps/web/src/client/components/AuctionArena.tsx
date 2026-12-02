import {
  getMinStepForBudget,
  getQuickIncrements,
  isPlayerEligible,
  type LayoutMode,
  type PlayerState,
  type RoomStateView,
  willItemReplaceSlot,
} from "@overbid/game-core";
import { AlertTriangle, CheckCircle2, Clock, Gavel, Hand } from "lucide-react";
import { useEffect, useState } from "react";
import { translate } from "../i18n/index.js";
import { useGameStore } from "../store/useGameStore.js";

const ASSETS_BASE = "https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev";

interface AuctionArenaProps {
  roomState: RoomStateView;
  me: PlayerState | undefined;
  layoutMode: LayoutMode;
}

export function AuctionArena({ roomState, me, layoutMode }: AuctionArenaProps) {
  const locale = useGameStore((s) => s.locale);
  const sendMessage = useGameStore((s) => s.sendMessage);
  const round = roomState.currentRound;

  const [clockOffsetMs] = useState(() => roomState.serverNowMs - Date.now());
  const [remainingMs, setRemainingMs] = useState(0);

  useEffect(() => {
    if (!round) {
      setRemainingMs(0);
      return;
    }
    let rafId = 0;
    const tick = () => {
      const serverNow = Date.now() + clockOffsetMs;
      setRemainingMs(Math.max(0, round.turnEndsAtMs - serverNow));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [round, clockOffsetMs]);

  if (!round) {
    return (
      <div className="rounded-2xl border border-white/10 bg-surface p-6 text-center text-sm text-slate-300">
        {locale === "tr" ? "Tur hazırlanıyor..." : "Preparing next lot..."}
      </div>
    );
  }

  const totalDurationMs = roomState.settings.turnDurationSec * 1000;
  const pct = Math.min(100, Math.max(0, (remainingMs / totalDurationMs) * 100));
  const minStep = getMinStepForBudget(roomState.settings.budget);
  const quickIncrements = getQuickIncrements(roomState.settings.budget);
  const activePlayer = roomState.players.find(
    (p) => p.id === round.activePlayerId,
  );
  const highestBidder = roomState.players.find(
    (p) => p.id === round.highestBidderId,
  );

  const isMyTurn = me?.id === round.activePlayerId;
  const isHighestBidder = me?.id === round.highestBidderId;
  const hasPassed = me ? round.passedPlayerIds.includes(me.id) : false;
  const isPrePassed = me ? round.prePassedPlayerIds.includes(me.id) : false;
  const eligible = me ? isPlayerEligible(me, minStep) : false;
  const canPrePass =
    Boolean(me) && eligible && !isMyTurn && !isHighestBidder && !hasPassed;
  const replaceWarning = me
    ? willItemReplaceSlot(me, round.item, layoutMode)
    : false;

  return (
    <div className="rounded-2xl border border-white/10 bg-surface p-4 sm:p-5 shadow-2xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-white/5 px-2.5 py-1 font-mono text-xs font-bold text-slate-300">
            #{round.roundIndex + 1}
          </span>
          {isMyTurn ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-gold px-3 py-1 text-xs font-extrabold text-canvas animate-pulse">
              <Gavel className="h-3.5 w-3.5" />
              {translate(locale, "match.your_turn")}
            </span>
          ) : (
            <span className="text-xs font-semibold text-slate-300">
              {translate(locale, "match.waiting_for")}{" "}
              <strong className="text-white">
                {activePlayer?.nickname ?? "..."}
              </strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums">
          <Clock
            className={`h-4 w-4 ${pct < 30 ? "text-coral" : "text-gold"}`}
          />
          <span className={pct < 30 ? "text-coral" : "text-white"}>
            {(remainingMs / 1000).toFixed(1)}s
          </span>
        </div>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full transition-[background-color] ${
            pct < 30 ? "bg-coral" : "bg-gold"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
        <div className="sm:col-span-5 flex items-center justify-center rounded-xl border border-white/10 bg-gradient-to-b from-surface-elevated to-canvas p-4 min-h-[180px]">
          <img
            src={`${ASSETS_BASE}/${round.item.r2Key}`}
            alt={round.item.name[locale]}
            className="max-h-40 w-auto object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.6)]"
          />
        </div>

        <div className="sm:col-span-7 space-y-3">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-white leading-tight">
              {round.item.name[locale]}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-300">
              {round.item.desc[locale]}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {round.item.slotKey && (
              <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                {round.item.slotKey}
              </span>
            )}
            {round.item.synergyTags.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-sky/10 border border-sky/25 px-2 py-0.5 text-[11px] font-medium text-sky"
              >
                #{tag}
              </span>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-emerald/25 bg-emerald/10 px-4 py-2.5">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald/80">
                {translate(locale, "match.current_bid")}
              </div>
              <div className="text-xs text-slate-200">
                {highestBidder?.nickname ?? "-"}
              </div>
            </div>
            <div className="font-mono text-3xl font-extrabold text-emerald tabular-nums">
              ${round.currentBid}
            </div>
          </div>
        </div>
      </div>

      {replaceWarning && (
        <div className="flex items-center gap-2 rounded-xl border border-coral/40 bg-coral/15 px-3.5 py-2 text-xs font-semibold text-coral">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{translate(locale, "match.will_replace_slot")}</span>
        </div>
      )}

      {me && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {quickIncrements.map((inc) => {
            const targetAmount = round.currentBid + inc;
            const disabled = !isMyTurn || !eligible || targetAmount > me.cash;
            return (
              <button
                key={inc}
                type="button"
                disabled={disabled}
                onClick={() =>
                  sendMessage({
                    type: "bid",
                    roundIndex: round.roundIndex,
                    amount: targetAmount,
                  })
                }
                className="flex-1 min-w-[78px] rounded-xl bg-gold px-3 py-3 font-mono text-sm font-extrabold text-canvas shadow-lg shadow-gold/15 hover:bg-gold-glow transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed tabular-nums"
              >
                +${inc} (${targetAmount})
              </button>
            );
          })}

          {isMyTurn && !isHighestBidder && (
            <button
              type="button"
              onClick={() =>
                sendMessage({
                  type: "pass",
                  roundIndex: round.roundIndex,
                })
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-coral/40 bg-coral/15 px-4 py-3 text-sm font-bold text-coral hover:bg-coral/25 transition cursor-pointer"
            >
              <Hand className="h-4 w-4" />
              <span>{translate(locale, "match.pass")}</span>
            </button>
          )}

          {canPrePass && (
            <button
              type="button"
              onClick={() =>
                sendMessage({
                  type: "pre_pass",
                  roundIndex: round.roundIndex,
                  enabled: !isPrePassed,
                })
              }
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-3 text-xs font-bold transition cursor-pointer ${
                isPrePassed
                  ? "border-coral bg-coral/20 text-coral"
                  : "border-white/15 bg-surface-elevated text-slate-300 hover:border-white/30"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {translate(
                  locale,
                  isPrePassed ? "match.pre_pass_active" : "match.pre_pass",
                )}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
