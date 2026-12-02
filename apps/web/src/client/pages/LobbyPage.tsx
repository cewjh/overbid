import {
  type AiSceneSettings,
  BUDGET_OPTIONS,
  type BudgetOption,
  normalizeAiSceneSettings,
  type SceneRenderPolicyMode,
  TURN_DURATION_OPTIONS,
  type TurnDurationOption,
} from "@overbid/game-core";
import { Check, Copy, Loader2, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { SeatConfigurator } from "../components/SeatConfigurator.js";
import { translate } from "../i18n/index.js";
import { webPlatformAdapter } from "../platform/webAdapter.js";
import { useGameStore } from "../store/useGameStore.js";

export function LobbyPage({ roomCode }: { roomCode: string }) {
  const locale = useGameStore((s) => s.locale);
  const roomState = useGameStore((s) => s.roomState);
  const themes = useGameStore((s) => s.themes);
  const connectToRoom = useGameStore((s) => s.connectToRoom);
  const sendMessage = useGameStore((s) => s.sendMessage);
  const lastError = useGameStore((s) => s.lastError);

  const [copied, setCopied] = useState(false);

  useEffect(() => {
    connectToRoom(roomCode);
  }, [roomCode, connectToRoom]);

  if (!roomState) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-gold" />
        <p className="mt-3 text-sm text-slate-300">
          {locale === "tr"
            ? `${roomCode} odasına bağlanılıyor...`
            : `Connecting to room ${roomCode}...`}
        </p>
      </div>
    );
  }

  const me = roomState.players.find((p) => p.id === roomState.viewerId);
  const isHost = me?.isHost ?? false;
  const activeSeatCount = roomState.seats.filter(
    (s) => s.kind !== "closed",
  ).length;

  async function handleCopyInvite() {
    const url = `${webPlatformAdapter.getOrigin()}/room/${roomState?.roomCode ?? roomCode}`;
    const ok = await webPlatformAdapter.copyText(url);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  }

  function updateSettings(
    patch: Partial<{
      themeSlug: string;
      budget: BudgetOption;
      maxSlots: number;
      turnDurationSec: TurnDurationOption;
      aiScene: AiSceneSettings;
    }>,
  ) {
    if (!roomState) return;
    sendMessage({
      type: "update_settings",
      themeSlug: patch.themeSlug ?? roomState.settings.themeSlug,
      budget: patch.budget ?? roomState.settings.budget,
      maxSlots: patch.maxSlots ?? roomState.settings.maxSlots,
      turnDurationSec:
        patch.turnDurationSec ?? roomState.settings.turnDurationSec,
      lang: locale,
      aiScene:
        patch.aiScene ?? normalizeAiSceneSettings(roomState.settings.aiScene),
    });
  }

  const aiScene = normalizeAiSceneSettings(roomState.settings.aiScene);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-surface p-5">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {translate(locale, "lobby.room_code")}
          </span>
          <div className="font-mono text-3xl font-extrabold tracking-widest text-gold">
            {roomState.roomCode}
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyInvite}
          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-surface-elevated px-4 py-2.5 text-xs font-bold text-slate-100 hover:border-gold/50 transition cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald" />
              <span>{translate(locale, "lobby.copied")}</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 text-gold" />
              <span>{translate(locale, "lobby.copy_invite")}</span>
            </>
          )}
        </button>
      </div>

      {lastError && (
        <div className="rounded-xl border border-coral/40 bg-coral/10 px-4 py-2.5 text-sm text-coral">
          {lastError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-surface p-5">
          <SeatConfigurator
            seats={roomState.seats}
            players={roomState.players}
            isHost={isHost}
            onConfigureSeat={(seatIndex, kind, personality) =>
              sendMessage({
                type: "configure_seat",
                seatIndex,
                kind,
                personality,
              })
            }
          />
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-surface p-5 space-y-5">
          <div>
            <label
              htmlFor="lobby-theme-select"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2"
            >
              {translate(locale, "lobby.theme")}
            </label>
            <select
              id="lobby-theme-select"
              disabled={!isHost}
              value={roomState.settings.themeSlug}
              onChange={(e) => updateSettings({ themeSlug: e.target.value })}
              className="w-full rounded-xl border border-white/15 bg-surface-elevated px-3.5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {(themes.length > 0
                ? themes
                : [
                    {
                      slug: "dream-room",
                      title: { tr: "Hayal Odası", en: "Dream Room" },
                    },
                    {
                      slug: "pirate-ship",
                      title: { tr: "Korsan Gemisi", en: "Pirate Ship" },
                    },
                    {
                      slug: "zombie-crew",
                      title: { tr: "Zombi Ekibi", en: "Zombie Crew" },
                    },
                  ]
              ).map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.title[locale]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              {translate(locale, "lobby.budget")}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {BUDGET_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={!isHost}
                  onClick={() => updateSettings({ budget: opt })}
                  className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold tabular-nums transition cursor-pointer disabled:opacity-60 ${
                    roomState.settings.budget === opt
                      ? "bg-gold text-canvas"
                      : "bg-surface-elevated text-slate-300 border border-white/10"
                  }`}
                >
                  ${opt}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                {translate(locale, "lobby.slots")}
              </span>
              <div className="flex gap-1.5">
                {[3, 4, 5, 6].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    disabled={!isHost}
                    onClick={() => updateSettings({ maxSlots: cnt })}
                    className={`flex-1 rounded-lg py-1.5 font-mono text-xs font-bold transition cursor-pointer disabled:opacity-60 ${
                      roomState.settings.maxSlots === cnt
                        ? "bg-gold text-canvas"
                        : "bg-surface-elevated text-slate-300 border border-white/10"
                    }`}
                  >
                    {cnt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                {translate(locale, "lobby.turn_clock")}
              </span>
              <div className="flex gap-1.5">
                {TURN_DURATION_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={!isHost}
                    onClick={() => updateSettings({ turnDurationSec: sec })}
                    className={`flex-1 rounded-lg py-1.5 font-mono text-xs font-bold transition cursor-pointer disabled:opacity-60 ${
                      roomState.settings.turnDurationSec === sec
                        ? "bg-gold text-canvas"
                        : "bg-surface-elevated text-slate-300 border border-white/10"
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-surface-elevated/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-white">
                  {locale === "tr"
                    ? "AI Final Sahne Render"
                    : "AI Final Scene Render"}
                </div>
                <div className="text-[11px] text-slate-400">
                  {locale === "tr"
                    ? "Maç sonunda eşyaları odaya fotogerçekçi yerleştirir"
                    : "Composites won items into final scene at match end"}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={aiScene.enabled}
                disabled={!isHost}
                onClick={() =>
                  updateSettings({
                    aiScene: { ...aiScene, enabled: !aiScene.enabled },
                  })
                }
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer disabled:opacity-60 ${
                  aiScene.enabled
                    ? "bg-emerald text-slate-950"
                    : "bg-surface border border-white/15 text-slate-300"
                }`}
              >
                {aiScene.enabled
                  ? locale === "tr"
                    ? "Açık"
                    : "ON"
                  : locale === "tr"
                    ? "Kapalı"
                    : "OFF"}
              </button>
            </div>

            {aiScene.enabled && (
              <select
                aria-label={
                  locale === "tr" ? "AI Render Kapsamı" : "AI Render Scope"
                }
                disabled={!isHost}
                value={aiScene.policy}
                onChange={(e) =>
                  updateSettings({
                    aiScene: {
                      ...aiScene,
                      policy: e.target.value as SceneRenderPolicyMode,
                    },
                  })
                }
                className="w-full rounded-lg border border-white/15 bg-surface px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                <option value="duel_both_else_winner">
                  {locale === "tr"
                    ? "2 kişide ikisi, 3+ kişide sadece kazanan"
                    : "Both players in 2P duel, winner only in 3+"}
                </option>
                <option value="winner_only">
                  {locale === "tr" ? "Sadece Kazanan" : "Winner only"}
                </option>
                <option value="top_k">
                  {locale === "tr" ? "İlk K Oyuncu" : "Top K players"}
                </option>
                <option value="all">
                  {locale === "tr" ? "Tüm Oyuncular" : "All players"}
                </option>
              </select>
            )}
          </div>

          {isHost ? (
            <button
              type="button"
              disabled={activeSeatCount < 2}
              onClick={() => sendMessage({ type: "start_match" })}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald/20 hover:brightness-110 transition cursor-pointer disabled:opacity-50"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{translate(locale, "lobby.start_match")}</span>
            </button>
          ) : (
            <div className="rounded-xl border border-white/10 bg-surface-elevated px-4 py-3 text-center text-xs text-slate-300">
              {translate(locale, "lobby.waiting_host")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
