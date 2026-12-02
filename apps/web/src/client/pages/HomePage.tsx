import { BUDGET_OPTIONS, type BudgetOption } from "@overbid/game-core";
import { ArrowRight, Gavel, Loader2, Sparkles, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { soundManager } from "../audio/soundManager.js";
import { translate } from "../i18n/index.js";
import { useGameStore } from "../store/useGameStore.js";

const ASSETS_BASE = "https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev";

export function HomePage() {
  const [, setLocation] = useLocation();
  const locale = useGameStore((s) => s.locale);
  const playerId = useGameStore((s) => s.playerId);
  const nickname = useGameStore((s) => s.nickname);
  const setNickname = useGameStore((s) => s.setNickname);
  const themes = useGameStore((s) => s.themes);

  const [selectedTheme, setSelectedTheme] = useState("dream-room");
  const [selectedBudget, setSelectedBudget] = useState<BudgetOption>(30);
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState<"create" | "quick" | null>(null);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!ticketId) return;
    let active = true;
    const timer = window.setInterval(async () => {
      try {
        const res = await fetch(
          `/api/matchmaking/ticket/global/${locale}/${encodeURIComponent(ticketId)}`,
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          status: string;
          roomCode?: string;
        };
        if (active && data.status === "matched" && data.roomCode) {
          window.clearInterval(timer);
          setBusy(null);
          setTicketId(null);
          setLocation(`/room/${data.roomCode}`);
        }
      } catch {
        // Keep polling
      }
    }, 1500);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [ticketId, locale, setLocation]);

  function resolvedNick(): string {
    const trimmed = nickname.trim();
    if (trimmed) return trimmed;
    const fallback = `Bidder-${playerId.slice(0, 4).toUpperCase()}`;
    setNickname(fallback);
    return fallback;
  }

  async function handleCreatePrivate() {
    soundManager.unlock();
    setErrorMsg(null);
    setBusy("create");
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname: resolvedNick(),
          locale,
          themeSlug: selectedTheme,
          budget: selectedBudget,
        }),
      });
      if (!res.ok) {
        throw new Error("Could not create room");
      }
      const data = (await res.json()) as { roomCode: string };
      setLocation(`/room/${data.roomCode}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error creating room");
      setBusy(null);
    }
  }

  async function handleQuickMatch() {
    soundManager.unlock();
    setErrorMsg(null);
    setBusy("quick");
    try {
      const res = await fetch("/api/matchmaking/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerId,
          nickname: resolvedNick(),
          locale,
          region: "global",
        }),
      });
      if (!res.ok) throw new Error("Matchmaking unavailable");
      const data = (await res.json()) as {
        status: string;
        ticketId: string;
        roomCode?: string;
      };
      if (data.status === "matched" && data.roomCode) {
        setBusy(null);
        setLocation(`/room/${data.roomCode}`);
      } else {
        setTicketId(data.ticketId);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Quick match failed");
      setBusy(null);
    }
  }

  function handleJoinByCode(e: React.FormEvent) {
    e.preventDefault();
    soundManager.unlock();
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length < 4) return;
    resolvedNick();
    setLocation(`/room/${cleaned}`);
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
      <div className="text-center max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-xs font-semibold text-gold mb-4">
          <Sparkles className="h-3.5 w-3.5" />
          <span>2–6 Players • Live AI Roast Judge</span>
        </div>
        <h1 className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight text-white">
          Bid Bold. <span className="text-gold">Regret Publicly.</span>
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-300">
          {translate(locale, "app.tagline")}
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-2xl border border-white/10 bg-surface/90 p-5 sm:p-6 shadow-2xl">
          <label
            htmlFor="home-nickname-input"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
          >
            {translate(locale, "home.nickname_label")}
          </label>
          <input
            id="home-nickname-input"
            type="text"
            maxLength={24}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder={translate(locale, "home.nickname_placeholder")}
            className="mt-2 w-full rounded-xl border border-white/15 bg-surface-elevated px-4 py-3 text-base font-semibold text-white placeholder:text-slate-500 focus:border-gold focus:outline-none"
          />

          <div className="mt-5">
            <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              {translate(locale, "lobby.theme")}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(themes.length > 0
                ? themes
                : [
                    {
                      slug: "dream-room",
                      title: { tr: "Hayal Odası", en: "Dream Room" },
                      bgR2Key: "themes/dream-room/bg.webp",
                    },
                    {
                      slug: "pirate-ship",
                      title: { tr: "Korsan Gemisi", en: "Pirate Ship" },
                      bgR2Key: "themes/pirate-ship/bg.webp",
                    },
                    {
                      slug: "zombie-crew",
                      title: { tr: "Zombi Ekibi", en: "Zombie Crew" },
                      bgR2Key: "themes/zombie-crew/bg.webp",
                    },
                  ]
              ).map((theme) => {
                const active = selectedTheme === theme.slug;
                return (
                  <button
                    key={theme.slug}
                    type="button"
                    onClick={() => setSelectedTheme(theme.slug)}
                    className={`group relative overflow-hidden rounded-xl border text-left transition cursor-pointer ${
                      active
                        ? "border-gold ring-2 ring-gold/40"
                        : "border-white/10 hover:border-white/25"
                    }`}
                  >
                    <div className="aspect-video w-full bg-surface-elevated overflow-hidden">
                      <img
                        src={`${ASSETS_BASE}/${theme.bgR2Key}`}
                        alt={theme.title[locale]}
                        className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    </div>
                    <div className="p-2.5 bg-surface-elevated/95">
                      <div className="text-xs font-bold text-white truncate">
                        {theme.title[locale]}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5">
            <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              {translate(locale, "lobby.budget")}
            </span>
            <div className="flex flex-wrap gap-2">
              {BUDGET_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSelectedBudget(opt)}
                  className={`rounded-xl px-3.5 py-2 text-sm font-mono font-bold tabular-nums transition cursor-pointer ${
                    selectedBudget === opt
                      ? "bg-gold text-canvas shadow-lg shadow-gold/20"
                      : "bg-surface-elevated text-slate-300 border border-white/10 hover:border-white/25"
                  }`}
                >
                  ${opt}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && (
            <p className="mt-4 rounded-lg border border-coral/40 bg-coral/10 px-3 py-2 text-xs text-coral">
              {errorMsg}
            </p>
          )}

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              disabled={busy !== null}
              onClick={handleQuickMatch}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-5 py-3.5 text-sm font-extrabold text-canvas shadow-lg shadow-gold/25 hover:bg-gold-glow transition cursor-pointer disabled:opacity-60"
            >
              {busy === "quick" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{translate(locale, "home.searching")}</span>
                </>
              ) : (
                <>
                  <Users className="h-4 w-4" />
                  <span>{translate(locale, "home.quick_match")}</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={busy !== null}
              onClick={handleCreatePrivate}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-gold/40 bg-gold/10 px-5 py-3.5 text-sm font-bold text-gold hover:bg-gold/20 transition cursor-pointer disabled:opacity-60"
            >
              {busy === "create" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Gavel className="h-4 w-4" />
              )}
              <span>{translate(locale, "home.create_room")}</span>
            </button>
          </div>
        </section>

        <aside className="lg:col-span-5 rounded-2xl border border-white/10 bg-surface/90 p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold text-white">
            {translate(locale, "home.join_room")}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {locale === "tr"
              ? "Arkadaşından aldığın 4–6 haneli oda kodunu gir."
              : "Enter the 4–6 character room code shared by your host."}
          </p>

          <form onSubmit={handleJoinByCode} className="mt-4 flex gap-2">
            <input
              type="text"
              maxLength={8}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder={translate(locale, "home.join_code_placeholder")}
              className="flex-1 rounded-xl border border-white/15 bg-surface-elevated px-3.5 py-2.5 font-mono text-base font-bold uppercase tracking-widest text-white placeholder:text-slate-500 focus:border-gold focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/20 transition cursor-pointer"
            >
              <span>{translate(locale, "home.join_room")}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
