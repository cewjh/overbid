import { getMinStepForBudget, type PlayerState } from "@overbid/game-core";
import { Bot, Crown, Eye, WifiOff } from "lucide-react";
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
        const label = `${p.nickname} — $${p.cash}, ${p.slotsUsed}/${p.maxSlots}`;

        return (
          <button
            key={p.id}
            type="button"
            aria-label={
              locale === "tr"
                ? `${label} koleksiyonunu incele`
                : `Inspect collection of ${label}`
            }
            onClick={() => onPeekPlayer(p.id)}
            className={`group flex min-w-[154px] min-h-[54px] shrink-0 items-center justify-between gap-2.5 rounded-[12px] border px-3.5 py-2 text-left transition-colors cursor-pointer ${
              isTurn
                ? "border-accent ring-1 ring-accent bg-surface"
                : isHighest
                  ? "border-brass/60 bg-surface"
                  : isPassed || isIneligible
                    ? "border-hairline bg-subtle/60 opacity-65"
                    : "border-hairline bg-surface hover:border-strong"
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-ink truncate">
                {p.kind === "bot" && (
                  <Bot
                    className="h-3.5 w-3.5 text-brass shrink-0"
                    aria-hidden="true"
                  />
                )}
                {p.isHost && (
                  <Crown
                    className="h-3 w-3 text-brass shrink-0"
                    aria-hidden="true"
                  />
                )}
                {!p.connected && p.kind === "human" && (
                  <WifiOff
                    className="h-3 w-3 text-danger shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span className="truncate">
                  {p.nickname}
                  {isMe ? (locale === "tr" ? " (Sen)" : " (You)") : ""}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs tabular-nums">
                <span className="font-semibold text-positive">${p.cash}</span>
                <span className="text-muted">
                  {p.slotsUsed}/{p.maxSlots}
                </span>
                {isHighest && (
                  <span className="text-[11px] font-medium text-brass">
                    {locale === "tr" ? "Önde" : "Lead"}
                  </span>
                )}
              </div>
            </div>

            <Eye
              className="h-3.5 w-3.5 text-muted group-hover:text-ink shrink-0 transition-colors"
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
}
