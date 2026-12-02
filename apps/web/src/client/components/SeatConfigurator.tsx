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
  const openCount = seats.filter((s) => s.kind !== "closed").length;

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between border-b border-hairline pb-3">
        <h2 className="font-display text-xl font-semibold text-ink">
          {translate(locale, "lobby.seats")}
        </h2>
        <span className="text-sm font-medium text-muted tabular-nums">
          {openCount} / 6
        </span>
      </div>

      <div className="space-y-2.5">
        {seats.map((seat) => {
          const occupant = players.find((p) => p.seatIndex === seat.seatIndex);
          const isHostSeat = occupant?.isHost ?? false;

          return (
            <div
              key={seat.seatIndex}
              className={`rounded-[12px] border p-3.5 transition-colors ${
                seat.kind === "closed"
                  ? "border-hairline bg-canvas/60 opacity-65"
                  : "border-hairline bg-canvas"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-subtle font-mono text-xs font-bold text-muted tabular-nums">
                    {seat.seatIndex + 1}
                  </span>

                  <div className="flex items-center gap-2 min-w-0">
                    {seat.kind === "human" && (
                      <User
                        className="h-4 w-4 text-positive shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    {seat.kind === "bot" && (
                      <Bot
                        className="h-4 w-4 text-brass shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    {seat.kind === "closed" && (
                      <Lock
                        className="h-4 w-4 text-muted shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span className="text-sm font-semibold text-ink truncate">
                      {occupant
                        ? occupant.nickname
                        : seat.kind === "human"
                          ? locale === "tr"
                            ? "Boş Koltuk"
                            : "Open Seat"
                          : translate(locale, "lobby.seat_closed")}
                    </span>
                    {isHostSeat && (
                      <ShieldCheck
                        className="h-4 w-4 text-accent shrink-0"
                        aria-label={locale === "tr" ? "Ev Sahibi" : "Host"}
                      />
                    )}
                  </div>
                </div>

                {isHost && !isHostSeat && (
                  <div className="inline-flex items-center rounded-[8px] border border-hairline bg-subtle p-0.5 shrink-0">
                    {(["human", "bot", "closed"] as SeatKind[]).map((kind) => {
                      const active = seat.kind === kind;
                      return (
                        <button
                          key={kind}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            onConfigureSeat(
                              seat.seatIndex,
                              kind,
                              kind === "bot"
                                ? (seat.personality ?? "accountant")
                                : undefined,
                            )
                          }
                          className={`min-h-[32px] rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? "bg-surface text-ink shadow-xs"
                              : "text-muted hover:text-ink"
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
                      );
                    })}
                  </div>
                )}
              </div>

              {seat.kind === "bot" && isHost && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pl-9">
                  {PERSONALITIES.map((pers) => {
                    const selected =
                      (seat.personality ?? "accountant") === pers;
                    return (
                      <button
                        key={pers}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          onConfigureSeat(seat.seatIndex, "bot", pers)
                        }
                        className={`min-h-[30px] rounded-[8px] border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                          selected
                            ? "border-accent bg-accent/12 text-accent"
                            : "border-hairline bg-surface text-muted hover:text-ink"
                        }`}
                      >
                        {PERSONALITY_LABELS[pers][locale]}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
