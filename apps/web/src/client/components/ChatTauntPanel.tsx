import {
  type PlayerState,
  TAUNT_IDS,
  TAUNT_LABELS,
  type TauntId,
} from "@overbid/game-core";
import { MessageSquare, Send, VolumeX } from "lucide-react";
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
    <div className="rounded-2xl border border-white/10 bg-surface p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
          <MessageSquare className="h-3.5 w-3.5 text-gold" />
          <span>Table Chat & Taunts</span>
        </div>

        <div className="flex flex-wrap gap-1">
          {players
            .filter((p) => p.id !== viewerId && p.kind === "human")
            .map((p) => {
              const isMuted = mutedSet.has(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    sendMessage({
                      type: "mute_player",
                      targetPlayerId: p.id,
                      muted: !isMuted,
                    })
                  }
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
                    isMuted
                      ? "bg-coral/20 text-coral border border-coral/40"
                      : "bg-white/5 text-slate-400 hover:text-white"
                  }`}
                >
                  <VolumeX className="h-2.5 w-2.5" />
                  <span>{p.nickname}</span>
                </button>
              );
            })}
        </div>
      </div>

      {latestTaunt && latestTauntSender && (
        <div className="rounded-lg border border-gold/30 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold">
          <span className="text-white">{latestTauntSender}:</span>{" "}
          {TAUNT_LABELS[latestTaunt.tauntId as TauntId]?.[locale] ??
            latestTaunt.tauntId}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {TAUNT_IDS.map((tauntId) => (
          <button
            key={tauntId}
            type="button"
            onClick={() => sendMessage({ type: "taunt", tauntId })}
            className="rounded-full border border-white/10 bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-gold/50 hover:text-gold transition cursor-pointer"
          >
            {TAUNT_LABELS[tauntId][locale]}
          </button>
        ))}
      </div>

      <div className="max-h-36 min-h-[72px] overflow-y-auto space-y-1.5 rounded-xl bg-black/25 p-2.5 text-xs">
        {visibleChats.length === 0 ? (
          <p className="text-slate-500 text-center py-4">
            {locale === "tr" ? "Henüz mesaj yok." : "No messages yet."}
          </p>
        ) : (
          visibleChats.map((msg) => (
            <div key={msg.id} className="leading-snug">
              <span className="font-bold text-gold">{msg.nickname}: </span>
              <span className="text-slate-200 break-words">{msg.text}</span>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSendChat} className="flex gap-2">
        <input
          type="text"
          maxLength={200}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={translate(locale, "match.chat_placeholder")}
          className="flex-1 rounded-xl border border-white/15 bg-surface-elevated px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-gold focus:outline-none"
        />
        <button
          type="submit"
          aria-label={translate(locale, "match.send")}
          className="inline-flex items-center justify-center rounded-xl bg-white/10 px-3 py-2 text-white hover:bg-gold hover:text-canvas transition cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}
