import { X } from "lucide-react";
import { useEffect } from "react";
import { AuctionArena } from "../components/AuctionArena.js";
import { ChatTauntPanel } from "../components/ChatTauntPanel.js";
import { ClosingSequenceOverlay } from "../components/ClosingSequenceOverlay.js";
import { PlayerStrip } from "../components/PlayerStrip.js";
import { RoastPodium } from "../components/RoastPodium.js";
import { SceneDisplay } from "../components/SceneDisplay.js";
import { useGameStore } from "../store/useGameStore.js";

export function MatchPage() {
  const locale = useGameStore((s) => s.locale);
  const roomState = useGameStore((s) => s.roomState);
  const closingSequence = useGameStore((s) => s.closingSequence);
  const dismissClosingSequence = useGameStore((s) => s.dismissClosingSequence);
  const streamingVerdict = useGameStore((s) => s.streamingVerdict);
  const finalVerdict = useGameStore((s) => s.finalVerdict);
  const slotMapping = useGameStore((s) => s.slotMapping);
  const judgeResetNotice = useGameStore((s) => s.judgeResetNotice);
  const matchPermalinkId = useGameStore((s) => s.matchPermalinkId);
  const peekPlayerId = useGameStore((s) => s.peekPlayerId);
  const setPeekPlayerId = useGameStore((s) => s.setPeekPlayerId);
  const lastError = useGameStore((s) => s.lastError);

  useEffect(() => {
    if (!peekPlayerId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPeekPlayerId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [peekPlayerId, setPeekPlayerId]);

  if (!roomState) return null;

  const me = roomState.players.find((p) => p.id === roomState.viewerId);
  const peekPlayer = peekPlayerId
    ? roomState.players.find((p) => p.id === peekPlayerId)
    : null;

  if (roomState.phase === "JUDGING" || roomState.phase === "FINISHED") {
    if (closingSequence) {
      return (
        <ClosingSequenceOverlay
          sequence={closingSequence}
          onComplete={dismissClosingSequence}
        />
      );
    }
    return (
      <RoastPodium
        roomState={roomState}
        streamingVerdict={streamingVerdict}
        finalVerdict={finalVerdict}
        slotMapping={slotMapping}
        judgeResetNotice={judgeResetNotice}
        matchPermalinkId={matchPermalinkId}
        isHost={me?.isHost ?? false}
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-3 sm:px-4 py-5 space-y-5">
      <PlayerStrip
        players={roomState.players}
        viewerId={roomState.viewerId}
        activePlayerId={roomState.currentRound?.activePlayerId ?? null}
        highestBidderId={roomState.currentRound?.highestBidderId ?? null}
        passedPlayerIds={roomState.currentRound?.passedPlayerIds ?? []}
        budget={roomState.settings.budget}
        onPeekPlayer={(id) => setPeekPlayerId(id)}
      />

      {lastError && (
        <div
          role="alert"
          className="rounded-[12px] border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm font-medium text-danger"
        >
          {lastError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          <AuctionArena roomState={roomState} me={me} />
        </div>

        <div className="lg:col-span-5 space-y-4">
          <section className="rounded-[16px] border border-hairline bg-surface p-4 sm:p-5 space-y-3">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-lg font-semibold text-ink">
                {me
                  ? locale === "tr"
                    ? `${me.nickname} Koleksiyonu`
                    : `${me.nickname}'s Collection`
                  : locale === "tr"
                    ? "Koleksiyon"
                    : "Collection"}
              </h3>
              <span className="font-mono text-xs font-semibold text-positive tabular-nums">
                {me ? `$${me.cash} · ${me.slotsUsed}/${me.maxSlots}` : ""}
              </span>
            </div>
            <SceneDisplay
              themeSlug={roomState.settings.themeSlug}
              bgR2Key={roomState.bgR2Key}
              ownedItems={me?.ownedItems ?? []}
              maxSlots={me?.maxSlots ?? roomState.settings.maxSlots}
              seed={roomState.roomCode}
            />
          </section>

          <ChatTauntPanel
            players={roomState.players}
            viewerId={roomState.viewerId}
            mutedPlayerIds={roomState.mutedPlayerIds}
          />
        </div>
      </div>

      {peekPlayer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={peekPlayer.nickname}
          className="fixed inset-0 z-40 flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label={locale === "tr" ? "Vitrini kapat" : "Close showcase"}
            className="fixed inset-0 cursor-default bg-black/60 backdrop-blur-xs"
            onClick={() => setPeekPlayerId(null)}
          />
          <div className="relative z-10 w-full max-w-2xl rounded-[16px] border border-strong bg-surface p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-hairline pb-3">
              <div>
                <h3 className="font-display text-xl font-bold text-ink">
                  {peekPlayer.nickname}
                </h3>
                <p className="text-xs text-muted tabular-nums">
                  ${peekPlayer.cash} {locale === "tr" ? "kalan" : "remaining"} ·{" "}
                  {peekPlayer.slotsUsed}/{peekPlayer.maxSlots}{" "}
                  {locale === "tr" ? "slot" : "slots"}
                </p>
              </div>
              <button
                type="button"
                aria-label={locale === "tr" ? "Kapat" : "Close"}
                onClick={() => setPeekPlayerId(null)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-hairline bg-subtle text-ink hover:border-strong transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <SceneDisplay
              themeSlug={roomState.settings.themeSlug}
              bgR2Key={roomState.bgR2Key}
              ownedItems={peekPlayer.ownedItems}
              maxSlots={peekPlayer.maxSlots}
              seed={`${roomState.roomCode}-${peekPlayer.id}`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
