import {
  type AiSceneSettings,
  BUDGET_OPTIONS,
  type BudgetOption,
  normalizeAiSceneSettings,
  type SceneRenderPolicyMode,
  TURN_DURATION_OPTIONS,
  type TurnDurationOption,
} from "@overbid/game-core";
import {
  Check,
  ChevronDown,
  Copy,
  Loader2,
  Play,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { SeatConfigurator } from "../components/SeatConfigurator.js";
import { translate } from "../i18n/index.js";
import { webPlatformAdapter } from "../platform/webAdapter.js";
import { useGameStore } from "../store/useGameStore.js";

const ASSETS_BASE = "https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev";

const FALLBACK_THEMES = [
  {
    slug: "dream-room",
    title: { tr: "İkonik Lüks Çatı Katı", en: "Iconic Luxury Dream Loft" },
    bgR2Key: "themes/dream-room/bg.webp",
  },
  {
    slug: "pirate-ship",
    title: { tr: "Korsan Kalyonu Güvertesi", en: "Pirate Galleon Deck" },
    bgR2Key: "themes/pirate-ship/bg.webp",
  },
  {
    slug: "zombie-crew",
    title: { tr: "Zombi Sığınağı Ekibi", en: "Zombie Bunker Crew" },
    bgR2Key: "themes/zombie-crew/bg.webp",
  },
];

export function LobbyPage({ roomCode }: { roomCode: string }) {
  const locale = useGameStore((s) => s.locale);
  const roomState = useGameStore((s) => s.roomState);
  const themes = useGameStore((s) => s.themes);
  const connectToRoom = useGameStore((s) => s.connectToRoom);
  const sendMessage = useGameStore((s) => s.sendMessage);
  const lastError = useGameStore((s) => s.lastError);

  const [copied, setCopied] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    connectToRoom(roomCode);
  }, [roomCode, connectToRoom]);

  if (!roomState) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <Loader2
          className="mx-auto h-7 w-7 animate-spin text-accent"
          aria-hidden="true"
        />
        <p className="mt-3 text-sm text-muted">
          {locale === "tr"
            ? `${roomCode} odasına bağlanılıyor…`
            : `Connecting to room ${roomCode}…`}
        </p>
      </div>
    );
  }

  const me = roomState.players.find((p) => p.id === roomState.viewerId);
  const isHost = me?.isHost ?? false;
  const activeSeatCount = roomState.seats.filter(
    (s) => s.kind !== "closed",
  ).length;
  const aiScene = normalizeAiSceneSettings(roomState.settings.aiScene);
  const displayThemes = themes.length > 0 ? themes : FALLBACK_THEMES;
  const activeTheme = displayThemes.find(
    (t) => t.slug === roomState.settings.themeSlug,
  );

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
      aiScene: patch.aiScene ?? aiScene,
    });
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-hairline bg-surface p-5">
        <div className="space-y-1">
          <span className="block text-xs font-medium text-muted">
            {translate(locale, "lobby.room_code")}
          </span>
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="font-mono text-3xl font-bold tracking-widest text-ink">
              {roomState.roomCode}
            </h1>
            <span className="text-sm text-muted tabular-nums">
              {activeTheme?.title[locale] ?? roomState.settings.themeSlug} · $
              {roomState.settings.budget} · {roomState.settings.maxSlots}{" "}
              {locale === "tr" ? "slot" : "slots"} ·{" "}
              {roomState.settings.turnDurationSec}s
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyInvite}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-[10px] border border-strong bg-subtle px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-positive" aria-hidden="true" />
              <span>{translate(locale, "lobby.copied")}</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 text-muted" aria-hidden="true" />
              <span>{translate(locale, "lobby.copy_invite")}</span>
            </>
          )}
        </button>
      </div>

      {lastError && (
        <div
          role="alert"
          className="rounded-[12px] border border-danger/30 bg-danger/10 px-4 py-3 text-sm font-medium text-danger"
        >
          {lastError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-[16px] border border-hairline bg-surface p-5 sm:p-6">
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
        </section>

        <aside className="lg:col-span-5 rounded-[16px] border border-hairline bg-surface p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink mb-3">
              {translate(locale, "lobby.theme")}
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {displayThemes.map((theme) => {
                const selected = roomState.settings.themeSlug === theme.slug;
                return (
                  <button
                    key={theme.slug}
                    type="button"
                    disabled={!isHost}
                    aria-pressed={selected}
                    onClick={() => updateSettings({ themeSlug: theme.slug })}
                    className={`overflow-hidden rounded-[10px] border text-left transition-colors cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed ${
                      selected
                        ? "border-accent ring-1 ring-accent bg-subtle"
                        : "border-hairline bg-canvas hover:border-strong"
                    }`}
                  >
                    <div className="aspect-video w-full bg-niche overflow-hidden">
                      <img
                        src={`${ASSETS_BASE}/${theme.bgR2Key}`}
                        alt={theme.title[locale]}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="px-2 py-1.5">
                      <div className="text-[11px] font-semibold text-ink truncate">
                        {theme.title[locale]}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {isHost ? (
            <div className="rounded-[12px] border border-hairline bg-canvas">
              <button
                type="button"
                aria-expanded={settingsOpen}
                onClick={() => setSettingsOpen((prev) => !prev)}
                className="flex w-full min-h-[46px] items-center justify-between px-4 py-3 text-left text-sm font-semibold text-ink hover:bg-subtle/60 transition-colors cursor-pointer rounded-[12px]"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal
                    className="h-4 w-4 text-muted"
                    aria-hidden="true"
                  />
                  <span>
                    {locale === "tr" ? "Oda Ayarları" : "Match Settings"}
                  </span>
                </span>
                <span className="inline-flex items-center gap-2 text-xs text-muted tabular-nums">
                  <span>
                    ${roomState.settings.budget} · {roomState.settings.maxSlots}{" "}
                    {locale === "tr" ? "slot" : "slots"} ·{" "}
                    {roomState.settings.turnDurationSec}s
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${settingsOpen ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </span>
              </button>

              {settingsOpen && (
                <div className="border-t border-hairline px-4 py-4 space-y-4">
                  <div>
                    <span className="block text-xs font-medium text-muted mb-2">
                      {translate(locale, "lobby.budget")}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {BUDGET_OPTIONS.map((opt) => {
                        const active = roomState.settings.budget === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            aria-pressed={active}
                            onClick={() => updateSettings({ budget: opt })}
                            className={`min-h-[36px] rounded-[8px] border px-3 py-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                              active
                                ? "border-accent bg-accent text-accent-fg"
                                : "border-hairline bg-surface text-ink hover:border-strong"
                            }`}
                          >
                            ${opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="block text-xs font-medium text-muted mb-2">
                        {translate(locale, "lobby.slots")}
                      </span>
                      <div className="flex gap-1.5">
                        {[3, 4, 5, 6].map((cnt) => {
                          const active = roomState.settings.maxSlots === cnt;
                          return (
                            <button
                              key={cnt}
                              type="button"
                              aria-pressed={active}
                              onClick={() => updateSettings({ maxSlots: cnt })}
                              className={`flex-1 min-h-[36px] rounded-[8px] border text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                                active
                                  ? "border-accent bg-accent text-accent-fg"
                                  : "border-hairline bg-surface text-ink hover:border-strong"
                              }`}
                            >
                              {cnt}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-muted mb-2">
                        {translate(locale, "lobby.turn_clock")}
                      </span>
                      <div className="flex gap-1.5">
                        {TURN_DURATION_OPTIONS.map((sec) => {
                          const active =
                            roomState.settings.turnDurationSec === sec;
                          return (
                            <button
                              key={sec}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                updateSettings({ turnDurationSec: sec })
                              }
                              className={`flex-1 min-h-[36px] rounded-[8px] border text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                                active
                                  ? "border-accent bg-accent text-accent-fg"
                                  : "border-hairline bg-surface text-ink hover:border-strong"
                              }`}
                            >
                              {sec}s
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-hairline pt-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                          <Sparkles
                            className="h-3.5 w-3.5 text-brass"
                            aria-hidden="true"
                          />
                          <span>
                            {locale === "tr"
                              ? "AI Final Sahne Render"
                              : "AI Final Scene Render"}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted">
                          {locale === "tr"
                            ? "Maç sonunda kazanılan eşyaları odaya yerleştirir."
                            : "Composites won items into the final room photo."}
                        </p>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={aiScene.enabled}
                        onClick={() =>
                          updateSettings({
                            aiScene: { ...aiScene, enabled: !aiScene.enabled },
                          })
                        }
                        className={`min-h-[36px] rounded-[8px] border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                          aiScene.enabled
                            ? "border-accent bg-accent text-accent-fg"
                            : "border-hairline bg-surface text-muted hover:text-ink"
                        }`}
                      >
                        {aiScene.enabled
                          ? locale === "tr"
                            ? "Açık"
                            : "On"
                          : locale === "tr"
                            ? "Kapalı"
                            : "Off"}
                      </button>
                    </div>

                    {aiScene.enabled && (
                      <div>
                        <label htmlFor="lobby-ai-policy" className="sr-only">
                          {locale === "tr"
                            ? "AI Render Kapsamı"
                            : "AI Render Scope"}
                        </label>
                        <select
                          id="lobby-ai-policy"
                          value={aiScene.policy}
                          onChange={(e) =>
                            updateSettings({
                              aiScene: {
                                ...aiScene,
                                policy: e.target.value as SceneRenderPolicyMode,
                              },
                            })
                          }
                          className="w-full min-h-[38px] rounded-[8px] border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink"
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
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-[12px] border border-hairline bg-canvas px-4 py-3 text-sm text-muted space-y-1">
              <div className="font-medium text-ink">
                {locale === "tr" ? "Oda Kuralları" : "Match Rules"}
              </div>
              <div className="text-xs tabular-nums">
                ${roomState.settings.budget} · {roomState.settings.maxSlots}{" "}
                {locale === "tr" ? "slot" : "slots"} ·{" "}
                {roomState.settings.turnDurationSec}s ·{" "}
                {aiScene.enabled
                  ? locale === "tr"
                    ? "AI Final Sahne Açık"
                    : "AI Final Scene On"
                  : locale === "tr"
                    ? "Koleksiyon Vitrini"
                    : "Collection Showcase"}
              </div>
            </div>
          )}

          {isHost ? (
            <button
              type="button"
              disabled={activeSeatCount < 2}
              onClick={() => sendMessage({ type: "start_match" })}
              className="w-full inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[10px] bg-accent px-5 py-3 text-sm font-semibold text-accent-fg hover:opacity-92 transition-opacity cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>{translate(locale, "lobby.start_match")}</span>
            </button>
          ) : (
            <div className="rounded-[10px] border border-hairline bg-subtle px-4 py-3 text-center text-sm text-muted">
              {translate(locale, "lobby.waiting_host")}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
