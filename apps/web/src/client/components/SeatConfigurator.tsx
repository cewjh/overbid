import type { BotPersonality, SeatConfig, SeatKind } from "@overbid/game-core";
import { Bot, Lock, ShieldCheck, User } from "lucide-react";
import { translate } from "../i18n/index.js";
import { useGameStore } from "../store/useGameStore.js";

interface SeatConfiguratorProps {
  seats: SeatConfig[];
  players: Array<{
    id: string;
    seatIndex: number;
    kind: "human" | "bot";
    nickname: string;
    connected: boolean;
    isHost: boolean;
    personality?: BotPersonality;
  }>;
  isHost: boolean;
  onConfigureSeat: (
    seatIndex: number,
    kind: SeatKind,
    personality?: BotPersonality,
  ) => void;
}

const PERSONALITIES: BotPersonality[] = ["accountant", "shark", "bluffer"];

const PERSONALITY_LABELS: Record<BotPersonality, { tr: string; en: string }> = {
  accountant: { tr: "Muhasebeci", en: "Accountant" },
  shark: { tr: "Köpekbalığı", en: "Shark" },
  bluffer: { tr: "Blöfçü", en: "Bluffer" },
};

export function SeatConfigurator({
  seats,
  players,
  isHost,
  onConfigureSeat,
}: SeatConfiguratorProps) {
  const locale = useGameStore((s) => s.locale);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
          {translate(locale, "lobby.seats")}
        </h3>
        <span className="text-xs text-slate-400 tabular-nums">
          {seats.filter((s) => s.kind !== "closed").length} / 6
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {seats.map((seat) => {
          const occupant = players.find((p) => p.seatIndex === seat.seatIndex);
          const isHostSeat = occupant?.isHost ?? false;

          return (
            <div
              key={seat.seatIndex}
              className={`rounded-xl border p-3 transition ${
                seat.kind === "closed"
                  ? "border-white/5 bg-surface/40 opacity-60"
                  : "border-white/10 bg-surface-elevated"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/5 text-xs font-mono font-bold text-slate-300">
                    #{seat.seatIndex + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-semibold truncate">
                      {seat.kind === "human" && (
                        <User className="h-3.5 w-3.5 text-sky shrink-0" />
                      )}
                      {seat.kind === "bot" && (
                        <Bot className="h-3.5 w-3.5 text-gold shrink-0" />
                      )}
                      {seat.kind === "closed" && (
                        <Lock className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                      )}
                      <span className="truncate">
                        {occupant
                          ? occupant.nickname
                          : seat.kind === "human"
                            ? locale === "tr"
                              ? "Boş Koltuk"
                              : "Open Seat"
                            : translate(locale, "lobby.seat_closed")}
                      </span>
                      {isHostSeat && (
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald shrink-0" />
                      )}
                    </div>
                  </div>
                </div>

                {isHost && !isHostSeat && (
                  <div className="flex items-center gap-1 shrink-0">
                    {(["human", "bot", "closed"] as SeatKind[]).map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() =>
                          onConfigureSeat(
                            seat.seatIndex,
                            kind,
                            kind === "bot"
                              ? (seat.personality ?? "accountant")
                              : undefined,
                          )
                        }
                        className={`rounded-md px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          seat.kind === kind
                            ? "bg-gold text-canvas"
                            : "bg-white/5 text-slate-300 hover:bg-white/10"
                        }`}
                      >
                        {translate(
                          locale,
                          kind === "human"
                            ? "lobby.seat_human"
                            : kind === "bot"
                              ? "lobby.seat_bot"
                              : "lobby.seat_closed",
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {seat.kind === "bot" && isHost && (
                <div className="mt-2.5 flex items-center gap-1.5">
                  {PERSONALITIES.map((pers) => (
                    <button
                      key={pers}
                      type="button"
                      onClick={() =>
                        onConfigureSeat(seat.seatIndex, "bot", pers)
                      }
                      className={`flex-1 rounded-md py-1 text-[11px] font-medium transition cursor-pointer ${
                        (seat.personality ?? "accountant") === pers
                          ? "bg-gold/20 text-gold border border-gold/40"
                          : "bg-black/20 text-slate-400 border border-transparent hover:text-slate-200"
                      }`}
                    >
                      {PERSONALITY_LABELS[pers][locale]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
