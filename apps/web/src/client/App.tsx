import { Globe, Volume2, VolumeX } from "lucide-react";
import { useEffect } from "react";
import { Route, Switch } from "wouter";
import { translate } from "./i18n/index.js";
import { useGameStore } from "./store/useGameStore.js";

function PlaceholderView({ label }: { label: string }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 text-center">
      <h1 className="font-display text-4xl font-extrabold tracking-tight text-gold">
        overbid
      </h1>
      <p className="mt-3 text-slate-300">{label}</p>
    </div>
  );
}

export function App() {
  const locale = useGameStore((s) => s.locale);
  const setLocale = useGameStore((s) => s.setLocale);
  const mutedSound = useGameStore((s) => s.mutedSound);
  const toggleMuteSound = useGameStore((s) => s.toggleMuteSound);
  const fetchThemes = useGameStore((s) => s.fetchThemes);

  useEffect(() => {
    void fetchThemes();
  }, [fetchThemes]);

  return (
    <div className="min-h-dvh flex flex-col text-slate-100">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-canvas/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <a
            href="/"
            className="flex items-center gap-2 font-display text-xl font-extrabold tracking-tight"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gold text-canvas font-black">
              O
            </span>
            <span>{translate(locale, "app.title")}</span>
          </a>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLocale(locale === "en" ? "tr" : "en")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-200 hover:border-gold/50 transition cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-gold" />
              {locale}
            </button>
            <button
              type="button"
              onClick={toggleMuteSound}
              aria-label="Toggle sound"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-surface-elevated text-slate-200 hover:border-gold/50 transition cursor-pointer"
            >
              {mutedSound ? (
                <VolumeX className="h-4 w-4 text-coral" />
              ) : (
                <Volume2 className="h-4 w-4 text-emerald" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Switch>
          <Route path="/">
            {() => <PlaceholderView label={translate(locale, "app.tagline")} />}
          </Route>
          <Route path="/room/:code">
            {(params) => <PlaceholderView label={`Room ${params.code}`} />}
          </Route>
          <Route path="/match/:id">
            {(params) => <PlaceholderView label={`Match ${params.id}`} />}
          </Route>
          <Route>{() => <PlaceholderView label="404" />}</Route>
        </Switch>
      </main>
    </div>
  );
}
export default App;
