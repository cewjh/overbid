import {
  type PlayerState,
  TAUNT_IDS,
  TAUNT_LABELS,
  type TauntId,
} from "@overbid/game-core";
import { ChevronDown, MessageSquare, Send, VolumeX } from "lucide-react";
import { useState } from "react";
import { translate } from "../i18n/index.js";
import { useGameStore } from "../store/useGameStore.js";

interface ChatTauntPanelProps {
  players: PlayerState[];
  viewerId: string;
  mutedPlayerIds: string[];
}

export function ChatTauntPanel({
  players,
  viewerId,
  mutedPlayerIds,
}: ChatTauntPanelProps) {
  const locale = useGameStore((s) => s.locale);
  const chatMessages = useGameStore((s) => s.chatMessages);
  const tauntEvents = useGameStore((s) => s.tauntEvents);
  const sendMessage = useGameStore((s) => s.sendMessage);

  const [expanded, setExpanded] = useState(false);
  const [text, setText] = useState("");
  const mutedSet = new Set(mutedPlayerIds);

  function handleSendChat(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    sendMessage({ type: "chat", text: trimmed });
    setText("");
  }

  const visibleChats = chatMessages.filter((m) => !mutedSet.has(m.playerId));
  const latestTaunt = tauntEvents
    .filter((t) => !mutedSet.has(t.playerId))
    .at(-1);
  const latestTauntSender = latestTaunt
    ? players.find((p) => p.id === latestTaunt.playerId)?.nickname
    : null;

  return (
    <section className="rounded-[16px] border border-hairline bg-surface">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full min-h-[48px] items-center justify-between px-4 py-3 text-left text-sm font-semibold text-ink hover:bg-subtle/60 transition-colors cursor-pointer rounded-[16px]"
      >
        <span className="inline-flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-muted" aria-hidden="true" />
          <span>
            {locale === "tr"
              ? "Masa Sohbeti ve Tepkiler"
              : "Table Chat & Reactions"}
          </span>
        </span>
        <span className="inline-flex items-center gap-2 text-xs text-muted tabular-nums">
          {visibleChats.length > 0 && <span>{visibleChats.length}</span>}
          <ChevronDown
            className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </span>
      </button>

      {latestTaunt && latestTauntSender && (
        <div className="mx-4 mb-3 rounded-[8px] border border-brass/35 bg-subtle px-3 py-1.5 text-xs font-medium text-ink">
          <span className="font-semibold text-brass">{latestTauntSender}:</span>{" "}
          {TAUNT_LABELS[latestTaunt.tauntId as TauntId]?.[locale] ??
            latestTaunt.tauntId}
        </div>
      )}

      {expanded && (
        <div className="border-t border-hairline p-4 space-y-3">
          {players.some((p) => p.id !== viewerId && p.kind === "human") && (
            <div className="flex flex-wrap gap-1.5">
              {players
                .filter((p) => p.id !== viewerId && p.kind === "human")
                .map((p) => {
                  const isMuted = mutedSet.has(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={isMuted}
                      onClick={() =>
                        sendMessage({
                          type: "mute_player",
                          targetPlayerId: p.id,
                          muted: !isMuted,
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        isMuted
                          ? "border-danger/40 bg-danger/10 text-danger"
                          : "border-hairline bg-canvas text-muted hover:text-ink"
                      }`}
                    >
                      <VolumeX className="h-3 w-3" aria-hidden="true" />
                      <span>{p.nickname}</span>
                    </button>
                  );
                })}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {TAUNT_IDS.map((tauntId) => (
              <button
                key={tauntId}
                type="button"
                onClick={() => sendMessage({ type: "taunt", tauntId })}
                className="min-h-[32px] rounded-[8px] border border-hairline bg-canvas px-2.5 py-1 text-xs font-medium text-ink hover:border-strong transition-colors cursor-pointer"
              >
                {TAUNT_LABELS[tauntId][locale]}
              </button>
            ))}
          </div>

          <div className="max-h-36 min-h-[72px] overflow-y-auto space-y-1.5 rounded-[10px] border border-hairline bg-canvas p-3 text-xs">
            {visibleChats.length === 0 ? (
              <p className="text-muted text-center py-4">
                {locale === "tr" ? "Henüz mesaj yok." : "No messages yet."}
              </p>
            ) : (
              visibleChats.map((msg) => (
                <div key={msg.id} className="leading-snug">
                  <span className="font-semibold text-accent">
                    {msg.nickname}:{" "}
                  </span>
                  <span className="text-ink break-words">{msg.text}</span>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSendChat} className="flex gap-2">
            <label htmlFor="table-chat-input" className="sr-only">
              {translate(locale, "match.chat_placeholder")}
            </label>
            <input
              id="table-chat-input"
              type="text"
              maxLength={200}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                locale === "tr" ? "Masaya yaz…" : "Write to the table…"
              }
              className="flex-1 min-h-[40px] rounded-[10px] border border-hairline bg-canvas px-3 py-2 text-xs text-ink placeholder:text-muted focus:border-accent"
            />
            <button
              type="submit"
              aria-label={translate(locale, "match.send")}
              className="inline-flex min-h-[40px] min-w-[44px] items-center justify-center rounded-[10px] bg-accent px-3 py-2 text-accent-fg hover:opacity-92 transition-opacity cursor-pointer"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
