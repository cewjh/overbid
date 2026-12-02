import {
  getMinStepForBudget,
  getQuickIncrements,
  isPlayerEligible,
  type PlayerState,
  type RoomStateView,
} from "@overbid/game-core";
import { CheckCircle2, Clock, Gavel, Hand } from "lucide-react";
import { useEffect, useLayoutEffect, useRef } from "react";
import { translate } from "../i18n/index.js";
import { useGameStore } from "../store/useGameStore.js";

const ASSETS_BASE = "https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev";

interface AuctionArenaProps {
  roomState: RoomStateView;
  me: PlayerState | undefined;
}

export function AuctionArena({ roomState, me }: AuctionArenaProps) {
  const locale = useGameStore((s) => s.locale);
  const sendMessage = useGameStore((s) => s.sendMessage);
  const round = roomState.currentRound;

  const turnEndsAtMs = round?.turnEndsAtMs;
  const turnDurationMs = roomState.settings.turnDurationSec * 1000;
  const timerRef = useRef<HTMLDivElement>(null);
  const timerTextRef = useRef<HTMLSpanElement>(null);
  const timerBarRef = useRef<HTMLDivElement>(null);

  // Drive the timer straight from the DOM: no per-frame React renders, and the
  // effect only restarts when the turn deadline actually changes.
  useLayoutEffect(() => {
    if (turnEndsAtMs === undefined) return;
    let rafId = 0;
    let lastText = "";
    let lastUrgent: boolean | null = null;

    const paint = (): number => {
      const serverNow = Date.now() + useGameStore.getState().clockOffsetMs;
      const remaining = Math.max(0, turnEndsAtMs - serverNow);
      const ratio = Math.min(1, remaining / turnDurationMs);
      const urgent = ratio < 0.3;
      const text = `${(remaining / 1000).toFixed(1)}s`;

      if (timerBarRef.current) {
        timerBarRef.current.style.transform = `scaleX(${ratio})`;
        if (urgent !== lastUrgent) {
          timerBarRef.current.style.backgroundColor = urgent
            ? "var(--timer-urgent)"
            : "var(--timer-fill)";
        }
      }
      if (timerTextRef.current && text !== lastText) {
        timerTextRef.current.textContent = text;
        lastText = text;
      }
      if (timerRef.current && urgent !== lastUrgent) {
        timerRef.current.dataset.urgent = String(urgent);
      }
      lastUrgent = urgent;
      return remaining;
    };

    const tick = () => {
      if (paint() > 0) rafId = requestAnimationFrame(tick);
    };
    tick();

    // rAF is paused in background tabs; repaint immediately when we return.
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      cancelAnimationFrame(rafId);
      tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [turnEndsAtMs, turnDurationMs]);
  const minStep = getMinStepForBudget(roomState.settings.budget);
  const quickIncrements = getQuickIncrements(roomState.settings.budget);
  const isMyTurn = Boolean(round && me?.id === round.activePlayerId);
  const isHighestBidder = Boolean(round && me?.id === round.highestBidderId);
  const hasPassed = Boolean(
    round && me && round.passedPlayerIds.includes(me.id),
  );
  const isPrePassed = Boolean(
    round && me && round.prePassedPlayerIds.includes(me.id),
  );
  const eligible = me ? isPlayerEligible(me, minStep) : false;
  const canPrePass =
    Boolean(round && me) &&
    eligible &&
    !isMyTurn &&
    !isHighestBidder &&
    !hasPassed;

  // Keyboard shortcuts: 1, 2, 3 for quick bid steps; P for pass / pre-pass
  useEffect(() => {
    if (!round || !me) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "1" || e.key === "2" || e.key === "3") {
        const inc = quickIncrements[Number(e.key) - 1];
        if (!inc || !isMyTurn || !eligible) return;
        const targetAmount = round.currentBid + inc;
        if (targetAmount <= me.cash) {
          sendMessage({
            type: "bid",
            roundIndex: round.roundIndex,
            amount: targetAmount,
          });
        }
      } else if (e.key.toLowerCase() === "p") {
        if (isMyTurn && !isHighestBidder) {
          sendMessage({ type: "pass", roundIndex: round.roundIndex });
        } else if (canPrePass) {
          sendMessage({
            type: "pre_pass",
            roundIndex: round.roundIndex,
            enabled: !isPrePassed,
          });
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    round,
    me,
    quickIncrements,
    isMyTurn,
    eligible,
    isHighestBidder,
    canPrePass,
    isPrePassed,
    sendMessage,
  ]);

  if (!round) {
    return (
      <div className="rounded-[16px] border border-hairline bg-surface p-8 text-center text-sm text-muted">
        {locale === "tr" ? "Sonraki lot hazırlanıyor…" : "Preparing next lot…"}
      </div>
    );
  }

  const activePlayer = roomState.players.find(
    (p) => p.id === round.activePlayerId,
  );
  const highestBidder = roomState.players.find(
    (p) => p.id === round.highestBidderId,
  );

  return (
    <section className="rounded-[16px] border border-hairline bg-surface p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div
          aria-live="polite"
          className="flex flex-wrap items-center gap-2.5 text-sm"
        >
          <span className="font-mono text-xs font-semibold text-muted tabular-nums">
            {locale === "tr"
              ? `Lot #${round.roundIndex + 1}`
              : `Lot #${round.roundIndex + 1}`}
          </span>
          <span className="text-hairline" aria-hidden="true">
            |
          </span>
          {isMyTurn ? (
            <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-accent px-2.5 py-1 text-xs font-semibold text-accent-fg">
              <Gavel className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{translate(locale, "match.your_turn")}</span>
            </span>
          ) : (
            <span className="text-muted">
              {translate(locale, "match.waiting_for")}{" "}
              <strong className="font-semibold text-ink">
                {activePlayer?.nickname ?? "…"}
              </strong>
            </span>
          )}
        </div>

        <div
          ref={timerRef}
          className="inline-flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums text-ink data-[urgent=true]:text-danger"
        >
          <Clock className="h-4 w-4" aria-hidden="true" />
          <span ref={timerTextRef} />
        </div>
      </div>

      <div
        className="h-1.5 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: "var(--timer-track)" }}
      >
        <div
          ref={timerBarRef}
          className="h-full w-full origin-left will-change-transform"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
        <div className="sm:col-span-5 flex items-center justify-center rounded-[12px] border border-hairline bg-niche p-5 min-h-[200px]">
          <img
            src={`${ASSETS_BASE}/${round.item.r2Key}`}
            alt={round.item.name[locale]}
            className="max-h-44 w-auto object-contain niche-cutout"
          />
        </div>

        <div className="sm:col-span-7 space-y-3.5">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink leading-tight text-balance">
              {round.item.name[locale]}
            </h2>
            <p className="mt-1.5 text-sm text-muted leading-relaxed">
              {round.item.desc[locale]}
            </p>
          </div>

          <div className="flex items-center justify-between rounded-[12px] border border-hairline bg-canvas px-4 py-3">
            <div>
              <div className="text-xs font-medium text-muted">
                {translate(locale, "match.current_bid")}
              </div>
              <div className="text-sm font-semibold text-ink">
                {highestBidder?.nickname ?? "—"}
              </div>
            </div>
            <div className="font-mono text-3xl font-bold text-positive tabular-nums">
              ${round.currentBid}
            </div>
          </div>
        </div>
      </div>

      {me && (
        <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-hairline">
          {quickIncrements.map((inc, idx) => {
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
                className="flex-1 min-w-[92px] min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-accent px-3 py-2.5 text-sm font-semibold text-accent-fg hover:opacity-92 transition-opacity cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed tabular-nums"
              >
                <span>
                  +${inc} (${targetAmount})
                </span>
                <kbd className="hidden sm:inline-block rounded border border-current/25 px-1 text-[10px] font-mono opacity-75">
                  {idx + 1}
                </kbd>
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
              className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-danger/40 bg-danger/10 px-4 py-2.5 text-sm font-semibold text-danger hover:bg-danger/15 transition-colors cursor-pointer"
            >
              <Hand className="h-4 w-4" aria-hidden="true" />
              <span>{translate(locale, "match.pass")}</span>
              <kbd className="hidden sm:inline-block rounded border border-current/25 px-1 text-[10px] font-mono opacity-75">
                P
              </kbd>
            </button>
          )}

          {canPrePass && (
            <button
              type="button"
              aria-pressed={isPrePassed}
              onClick={() =>
                sendMessage({
                  type: "pre_pass",
                  roundIndex: round.roundIndex,
                  enabled: !isPrePassed,
                })
              }
              className={`min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-[10px] border px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                isPrePassed
                  ? "border-danger bg-danger/12 text-danger"
                  : "border-strong bg-subtle text-ink hover:bg-canvas"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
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
    </section>
  );
}
