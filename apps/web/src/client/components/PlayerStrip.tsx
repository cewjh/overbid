import { getMinStepForBudget, type PlayerState } from "@overbid/game-core";
import { Bot, Crown, Eye, WifiOff } from "lucide-react";
import { translate } from "../i18n/index.js";
import { useGameStore } from "../store/useGameStore.js";

interface PlayerStripProps {
  players: PlayerState[];
  viewerId: string;
  activePlayerId: string | null;
  highestBidderId: string | null;
  passedPlayerIds: string[];
  budget: 20 | 30 | 40 | 50 | 100;
  onPeekPlayer: (playerId: string) => void;
}

export function PlayerStrip({
  players,
  viewerId,
  activePlayerId,
  highestBidderId,
  passedPlayerIds,
  budget,
  onPeekPlayer,
}: PlayerStripProps) {
  const locale = useGameStore((s) => s.locale);
  const minStep = getMinStepForBudget(budget);
  const passedSet = new Set(passedPlayerIds);

  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {players.map((p) => {
        const isTurn = p.id === activePlayerId;
        const isHighest = p.id === highestBidderId;
        const isPassed = passedSet.has(p.id);
        const isIneligible = p.cash < minStep || p.slotsUsed >= p.maxSlots;
        const isMe = p.id === viewerId;

        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onPeekPlayer(p.id)}
            className={`group flex min-w-[148px] shrink-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
              isTurn
                ? "border-gold bg-gold/10 ring-1 ring-gold/40"
                : isHighest
                  ? "border-emerald/50 bg-emerald/10"
                  : isPassed || isIneligible
                    ? "border-white/5 bg-surface/50 opacity-60"
                    : "border-white/10 bg-surface hover:border-white/25"
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-xs font-bold text-white truncate">
                {p.kind === "bot" && (
                  <Bot className="h-3.5 w-3.5 text-gold shrink-0" />
                )}
                {p.isHost && (
                  <Crown className="h-3 w-3 text-amber-300 shrink-0" />
                )}
                {!p.connected && p.kind === "human" && (
                  <WifiOff className="h-3 w-3 text-coral shrink-0" />
                )}
                <span className="truncate">
                  {p.nickname}
                  {isMe ? (locale === "tr" ? " (Sen)" : " (You)") : ""}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2 font-mono text-[11px] tabular-nums">
                <span className="font-bold text-emerald">${p.cash}</span>
                <span className="text-slate-400">
                  {p.slotsUsed}/{p.maxSlots}
                </span>
              </div>
            </div>

            <Eye
              className="h-3.5 w-3.5 text-slate-500 group-hover:text-gold shrink-0 transition"
              aria-label={translate(locale, "match.peek_scene")}
            />
          </button>
        );
      })}
    </div>
  );
}
