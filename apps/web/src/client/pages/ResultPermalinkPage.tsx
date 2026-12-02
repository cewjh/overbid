import type {
  JudgeVerdict,
  LayoutMode,
  Locale,
  PlayerState,
  RenderedSceneRecord,
} from "@overbid/game-core";
import { Download, Loader2, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import {
  renderResultCardPng,
  resolvePlaceholders,
} from "../canvas/resultCard.js";
import { CollectionShowcase } from "../components/CollectionShowcase.js";
import { translate } from "../i18n/index.js";
import { webPlatformAdapter } from "../platform/webAdapter.js";
import { useGameStore } from "../store/useGameStore.js";

const ASSETS_BASE = "https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev";

interface MatchApiPayload {
  id: string;
  roomCode: string;
  lang: Locale;
  snapshot: {
    theme: {
      slug: string;
      title: Record<Locale, string>;
      layoutMode: LayoutMode;
      aspectRatio: string;
      bgR2Key: string;
    };
    players: PlayerState[];
    slotMapping: Record<string, string>;
    renderedScenes?: Record<string, RenderedSceneRecord>;
  };
  verdict: JudgeVerdict;
}

export function ResultPermalinkPage({ matchId }: { matchId: string }) {
  const locale = useGameStore((s) => s.locale);
  const [data, setData] = useState<MatchApiPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/matches/${encodeURIComponent(matchId)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Match not found");
        return (await res.json()) as MatchApiPayload;
      })
      .then((json) => {
        if (active) setData(json);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load match");
        }
      });
    return () => {
      active = false;
    };
  }, [matchId]);

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center text-coral">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-gold" />
      </div>
    );
  }

  const { snapshot, verdict, roomCode } = data;
  const winnerPid = snapshot.slotMapping[verdict.winner_id];
  const winner = snapshot.players.find((p) => p.id === winnerPid);

  async function handleExport() {
    setExporting(true);
    try {
      const blob = await renderResultCardPng({
        roomCode,
        themeTitle: snapshot.theme.title[locale],
        bgR2Key: snapshot.theme.bgR2Key,
        layoutMode: snapshot.theme.layoutMode,
        locale,
        players: snapshot.players,
        verdict,
        slotMapping: snapshot.slotMapping,
        renderedScenes: snapshot.renderedScenes,
      });
      webPlatformAdapter.downloadBlob(blob, `overbid-${roomCode}.png`);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 space-y-6">
      <div className="rounded-2xl border border-gold/40 bg-surface p-6 text-center space-y-2">
        <Trophy className="mx-auto h-9 w-9 text-gold" />
        <div className="text-xs font-bold uppercase tracking-widest text-gold">
          {snapshot.theme.title[locale]} • #{roomCode}
        </div>
        <h1 className="font-display text-3xl font-extrabold text-white">
          {winner?.nickname ?? verdict.winner_id}
        </h1>
        <p className="text-sm text-slate-300 max-w-2xl mx-auto">
          {resolvePlaceholders(
            verdict.overall_commentary,
            snapshot.slotMapping,
            snapshot.players,
          )}
        </p>

        <div className="pt-2">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-xl bg-gold px-5 py-2.5 text-sm font-extrabold text-canvas hover:bg-gold-glow transition cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>{translate(locale, "judge.download_card")}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {verdict.rankings
          .slice()
          .sort((a, b) => a.rank - b.rank)
          .map((rank) => {
            const pid = snapshot.slotMapping[rank.slot_id];
            const player = snapshot.players.find((p) => p.id === pid);
            const roast = verdict.contestant_roasts.find(
              (r) => r.slot_id === rank.slot_id,
            );
            if (!player) return null;

            return (
              <div
                key={player.id}
                className="rounded-2xl border border-white/10 bg-surface p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-lg font-bold text-white">
                    #{rank.rank} {player.nickname}
                  </span>
                  <span className="font-mono text-base font-extrabold text-emerald">
                    {Math.round(rank.score_0_to_100)}/100
                  </span>
                </div>

                {snapshot.renderedScenes?.[player.id]?.status === "ready" &&
                snapshot.renderedScenes[player.id]?.r2Key ? (
                  <div className="overflow-hidden rounded-xl border border-gold/30 bg-canvas">
                    <img
                      src={`${ASSETS_BASE}/${snapshot.renderedScenes[player.id]?.r2Key}`}
                      alt={`${player.nickname} AI scene`}
                      crossOrigin="anonymous"
                      className="w-full aspect-video object-cover"
                    />
                  </div>
                ) : (
                  <CollectionShowcase
                    bgR2Key={snapshot.theme.bgR2Key}
                    ownedItems={player.ownedItems}
                    maxSlots={player.maxSlots}
                  />
                )}

                {roast && (
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {resolvePlaceholders(
                      roast.roast,
                      snapshot.slotMapping,
                      snapshot.players,
                    )}
                  </p>
                )}
              </div>
            );
          })}
      </div>
    </div>
  );
}
