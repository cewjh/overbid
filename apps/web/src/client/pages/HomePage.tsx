import { BUDGET_OPTIONS, type BudgetOption } from "@overbid/game-core";
import { ArrowRight, Gavel, Loader2, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { soundManager } from "../audio/soundManager.js";
import { translate } from "../i18n/index.js";
import { resolveAssetUrl } from "../lib/assetUrl.js";
import { useGameStore } from "../store/useGameStore.js";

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
  {
    slug: "pizza-craft",
    title: {
      tr: "Usta İşi Pizza: Taş Fırın Atölyesi",
      en: "Pizza Craft: Stone Oven Atelier",
    },
    bgR2Key: "themes/pizza-craft/bg.webp",
  },
  {
    slug: "car-garage",
    title: { tr: "Özel Garaj", en: "Private Garage" },
    bgR2Key: "themes/car-garage/bg.webp",
  },
  {
    slug: "desert-island",
    title: {
      tr: "Issız Ada Hayatta Kalma",
      en: "Desert Island Survival",
    },
    bgR2Key: "themes/desert-island/bg.webp",
  },
  {
    slug: "breakfast-table",
    title: {
      tr: "Serpme Kahvaltı Sofrası",
      en: "Turkish Breakfast Feast",
    },
    bgR2Key: "exp-assets/themes/breakfast-table/bg.webp",
  },
  {
    slug: "lakeside-camp",
    title: {
      tr: "Gölde Kamp & Hayatta Kalma",
      en: "Lakeside Wilderness Camp",
    },
    bgR2Key: "exp-assets/themes/lakeside-camp/bg.webp",
  },
  {
    slug: "cigkofte-durum",
    title: {
      tr: "Efsane Çiğköfte Dürüm",
      en: "Legendary Cigkofte Wrap",
    },
    bgR2Key: "exp-assets/themes/cigkofte-durum/bg.webp",
  },
];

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
        // Keep polling while ticket stays active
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
        throw new Error(
          locale === "tr" ? "Oda oluşturulamadı." : "Could not create room.",
        );
      }
      const data = (await res.json()) as { roomCode: string };
      setLocation(`/room/${data.roomCode}`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : locale === "tr"
            ? "Oda kurulurken hata oluştu."
            : "Error creating room.",
      );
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
      if (!res.ok) {
        throw new Error(
          locale === "tr"
            ? "Eşleştirme servisi şu an yanıt vermiyor."
            : "Matchmaking service is unavailable.",
        );
      }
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
      setErrorMsg(
        err instanceof Error
          ? err.message
          : locale === "tr"
            ? "Hızlı eşleşme başlatılamadı."
            : "Quick match failed.",
      );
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

  const displayThemes = themes.length > 0 ? themes : FALLBACK_THEMES;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-5 space-y-6 lg:pt-4">
          <div className="space-y-4">
            <p className="text-sm font-medium text-brass">
              {locale === "tr"
                ? "2–6 Kişilik Canlı Açık Artırma Partisi"
                : "2–6 Player Live Auction Party"}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-ink leading-[1.12] text-balance">
              {locale === "tr" ? (
                <>
                  Saçma eşyalara{" "}
                  <span className="italic font-semibold text-accent">
                    servet öde,
                  </span>{" "}
                  AI Jüri'ye yakalan.
                </>
              ) : (
                <>
                  Outbid rivals on{" "}
                  <span className="italic font-semibold text-accent">
                    absurd treasures,
                  </span>{" "}
                  get roasted live.
                </>
              )}
            </h1>
            <p className="text-base text-muted leading-relaxed max-w-md">
              {translate(locale, "app.tagline")}
            </p>
          </div>

          <div className="border-t border-hairline pt-6">
            <h2 className="font-display text-lg font-semibold text-ink">
              {translate(locale, "home.join_room")}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {locale === "tr"
                ? "Davet aldığın 4–6 haneli oda kodunu gir."
                : "Enter the 4–6 character room code from your host."}
            </p>

            <form onSubmit={handleJoinByCode} className="mt-3 flex gap-2">
              <label htmlFor="home-join-code" className="sr-only">
                {translate(locale, "home.join_code_placeholder")}
              </label>
              <input
                id="home-join-code"
                type="text"
                maxLength={8}
                autoComplete="off"
                spellCheck={false}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder={locale === "tr" ? "Örn. SQCHF4…" : "e.g. SQCHF4…"}
                className="flex-1 min-h-[44px] rounded-[10px] border border-hairline bg-surface px-3.5 py-2.5 font-mono text-sm font-bold uppercase tracking-widest text-ink placeholder:text-muted/70 focus:border-accent"
              />
              <button
                type="submit"
                disabled={joinCode.trim().length < 4}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-strong bg-subtle px-4 py-2.5 text-sm font-semibold text-ink hover:bg-surface transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span>{translate(locale, "home.join_room")}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>

        <section className="lg:col-span-7 rounded-[16px] border border-hairline bg-surface p-5 sm:p-7 space-y-6">
          <div>
            <label
              htmlFor="home-nickname-input"
              className="block text-sm font-semibold text-ink"
            >
              {translate(locale, "home.nickname_label")}
            </label>
            <input
              id="home-nickname-input"
              type="text"
              maxLength={24}
              autoComplete="nickname"
              spellCheck={false}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder={
                locale === "tr" ? "Örn. KaptanKaos…" : "e.g. VelvetShark…"
              }
              className="mt-2 w-full min-h-[46px] rounded-[10px] border border-hairline bg-canvas px-4 py-2.5 text-base font-medium text-ink placeholder:text-muted/70 focus:border-accent"
            />
          </div>

          <div>
            <span className="block text-sm font-semibold text-ink mb-2.5">
              {translate(locale, "lobby.theme")}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {displayThemes.map((theme) => {
                const active = selectedTheme === theme.slug;
                return (
                  <button
                    key={theme.slug}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedTheme(theme.slug)}
                    className={`group overflow-hidden rounded-[12px] border text-left transition-colors cursor-pointer ${
                      active
                        ? "border-accent ring-1 ring-accent bg-subtle"
                        : "border-hairline bg-canvas hover:border-strong"
                    }`}
                  >
                    <div className="aspect-video w-full bg-niche overflow-hidden">
                      <img
                        src={resolveAssetUrl(theme.bgR2Key)}
                        alt={theme.title[locale]}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="px-3 py-2.5">
                      <div className="text-xs font-semibold text-ink truncate">
                        {theme.title[locale]}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-ink mb-2.5">
              {translate(locale, "lobby.budget")}
            </span>
            <div className="flex flex-wrap gap-2">
              {BUDGET_OPTIONS.map((opt) => {
                const active = selectedBudget === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedBudget(opt)}
                    className={`min-h-[42px] rounded-[10px] border px-4 py-2 text-sm font-semibold tabular-nums transition-colors cursor-pointer ${
                      active
                        ? "border-accent bg-accent text-accent-fg"
                        : "border-hairline bg-canvas text-ink hover:border-strong"
                    }`}
                  >
                    ${opt}
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="rounded-[10px] border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm font-medium text-danger"
            >
              {errorMsg}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              disabled={busy !== null}
              onClick={handleQuickMatch}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[10px] bg-accent px-5 py-3 text-sm font-semibold text-accent-fg hover:opacity-92 transition-opacity cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
            >
              {busy === "quick" ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>{translate(locale, "home.searching")}</span>
                </>
              ) : (
                <>
                  <Users className="h-4 w-4" aria-hidden="true" />
                  <span>{translate(locale, "home.quick_match")}</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={busy !== null}
              onClick={handleCreatePrivate}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[10px] border border-strong bg-subtle px-5 py-3 text-sm font-semibold text-ink hover:bg-canvas transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
            >
              {busy === "create" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Gavel className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{translate(locale, "home.create_room")}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
