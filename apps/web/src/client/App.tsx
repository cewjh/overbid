import { Globe, Moon, Sun, Volume2, VolumeX } from "lucide-react";
import { MotionConfig } from "motion/react";
import { useEffect } from "react";
import { Route, Switch } from "wouter";
import { ConnectionBanner } from "./components/ConnectionBanner.js";
import { ExpSceneSandboxPage } from "./pages/ExpSceneSandboxPage.js";
import { HomePage } from "./pages/HomePage.js";
import { LobbyPage } from "./pages/LobbyPage.js";
import { MatchPage } from "./pages/MatchPage.js";
import { ResultPermalinkPage } from "./pages/ResultPermalinkPage.js";
import { useGameStore } from "./store/useGameStore.js";

function RoomRouter({ roomCode }: { roomCode: string }) {
  const roomState = useGameStore((s) => s.roomState);
  if (roomState && roomState.phase !== "LOBBY") {
    return <MatchPage />;
  }
  return <LobbyPage roomCode={roomCode} />;
}

export function App() {
  const locale = useGameStore((s) => s.locale);
  const setLocale = useGameStore((s) => s.setLocale);
  const uiTheme = useGameStore((s) => s.uiTheme);
  const setUiTheme = useGameStore((s) => s.setUiTheme);
  const mutedSound = useGameStore((s) => s.mutedSound);
  const toggleMuteSound = useGameStore((s) => s.toggleMuteSound);
  const fetchThemes = useGameStore((s) => s.fetchThemes);

  useEffect(() => {
    void fetchThemes();
  }, [fetchThemes]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh flex flex-col bg-canvas text-ink">
        <header className="sticky top-0 z-30 border-b border-hairline bg-canvas/92 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
            <a
              href="/"
              className="font-display text-2xl font-bold tracking-tight text-ink hover:opacity-80 transition-opacity"
            >
              overbid
            </a>

            <div className="flex items-center gap-2">
              <fieldset
                aria-label={locale === "tr" ? "Görünüm teması" : "Visual theme"}
                className="inline-flex items-center rounded-[10px] border border-hairline bg-subtle p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={uiTheme === "gallery"}
                  onClick={() => setUiTheme("gallery")}
                  className={`inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer min-h-[34px] ${
                    uiTheme === "gallery"
                      ? "bg-surface text-ink shadow-xs"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{locale === "tr" ? "Galeri" : "Gallery"}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={uiTheme === "salon"}
                  onClick={() => setUiTheme("salon")}
                  className={`inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer min-h-[34px] ${
                    uiTheme === "salon"
                      ? "bg-surface text-ink shadow-xs"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{locale === "tr" ? "Salon" : "Salon"}</span>
                </button>
              </fieldset>

              <button
                type="button"
                aria-label={
                  locale === "tr"
                    ? "Dili İngilizce yap"
                    : "Switch language to Turkish"
                }
                onClick={() => setLocale(locale === "en" ? "tr" : "en")}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-hairline bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-strong transition-colors cursor-pointer min-h-[38px]"
              >
                <Globe className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                <span>{locale === "tr" ? "TR" : "EN"}</span>
              </button>

              <button
                type="button"
                onClick={toggleMuteSound}
                aria-pressed={mutedSound}
                aria-label={
                  locale === "tr"
                    ? mutedSound
                      ? "Sesi aç"
                      : "Sesi kapat"
                    : mutedSound
                      ? "Unmute audio"
                      : "Mute audio"
                }
                className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-[10px] border border-hairline bg-surface text-ink hover:border-strong transition-colors cursor-pointer"
              >
                {mutedSound ? (
                  <VolumeX className="h-4 w-4 text-danger" aria-hidden="true" />
                ) : (
                  <Volume2
                    className="h-4 w-4 text-positive"
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>
          </div>
        </header>

        <ConnectionBanner />

        <main className="flex-1">
          <Switch>
            <Route path="/">{() => <HomePage />}</Route>
            <Route path="/room/:code">
              {(params) => <RoomRouter roomCode={params.code} />}
            </Route>
            <Route path="/match/:id">
              {(params) => <ResultPermalinkPage matchId={params.id} />}
            </Route>
            <Route path="/exp/scene">{() => <ExpSceneSandboxPage />}</Route>
            <Route>{() => <HomePage />}</Route>
          </Switch>
        </main>
      </div>
    </MotionConfig>
  );
}
export default App;
