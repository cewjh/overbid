import { willItemReplaceSlot } from "@overbid/game-core";
import { X } from "lucide-react";
import { AuctionArena } from "../components/AuctionArena.js";
import { ChatTauntPanel } from "../components/ChatTauntPanel.js";
import { LayeredScene } from "../components/LayeredScene.js";
import { OrderedSlotBoard } from "../components/OrderedSlotBoard.js";
import { PlayerStrip } from "../components/PlayerStrip.js";
import { RoastPodium } from "../components/RoastPodium.js";
import { useGameStore } from "../store/useGameStore.js";

export function MatchPage() {
  const locale = useGameStore((s) => s.locale);
  const roomState = useGameStore((s) => s.roomState);
  const streamingVerdict = useGameStore((s) => s.streamingVerdict);
  const finalVerdict = useGameStore((s) => s.finalVerdict);
  const slotMapping = useGameStore((s) => s.slotMapping);
  const judgeResetNotice = useGameStore((s) => s.judgeResetNotice);
  const matchPermalinkId = useGameStore((s) => s.matchPermalinkId);
  const peekPlayerId = useGameStore((s) => s.peekPlayerId);
  const setPeekPlayerId = useGameStore((s) => s.setPeekPlayerId);
  const lastError = useGameStore((s) => s.lastError);

  if (!roomState) return null;

  const me = roomState.players.find((p) => p.id === roomState.viewerId);
  const peekPlayer = peekPlayerId
    ? roomState.players.find((p) => p.id === peekPlayerId)
    : null;

  if (roomState.phase === "JUDGING" || roomState.phase === "FINISHED") {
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
    <div className="mx-auto max-w-6xl px-3 sm:px-4 py-4 space-y-4">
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
        <div className="rounded-xl border border-coral/40 bg-coral/10 px-4 py-2 text-xs text-coral">
          {lastError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 space-y-4">
          <AuctionArena
            roomState={roomState}
            me={me}
            layoutMode={roomState.layoutMode}
          />
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-white/10 bg-surface p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {me?.nickname ?? "Your Scene"}
              </span>
              <span className="font-mono text-xs text-emerald tabular-nums">
                {me ? `$${me.cash} • ${me.slotsUsed}/${me.maxSlots}` : ""}
              </span>
            </div>
            {roomState.layoutMode === "ordered_slots" ? (
              <OrderedSlotBoard
                bgR2Key={roomState.bgR2Key}
                ownedItems={me?.ownedItems ?? []}
                maxSlots={me?.maxSlots ?? roomState.settings.maxSlots}
              />
            ) : (
              <LayeredScene
                bgR2Key={roomState.bgR2Key}
                aspectRatio={roomState.aspectRatio}
                ownedItems={me?.ownedItems ?? []}
                highlightItem={roomState.currentRound?.item ?? null}
                willReplace={
                  me && roomState.currentRound
                    ? willItemReplaceSlot(
                        me,
                        roomState.currentRound.item,
                        roomState.layoutMode,
                      )
                    : false
                }
              />
            )}
          </div>

          <ChatTauntPanel
            players={roomState.players}
            viewerId={roomState.viewerId}
            mutedPlayerIds={roomState.mutedPlayerIds}
          />
        </div>
      </div>

      {peekPlayer && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                {peekPlayer.nickname} — ${peekPlayer.cash} (
                {peekPlayer.slotsUsed}/{peekPlayer.maxSlots})
              </h3>
              <button
                type="button"
                onClick={() => setPeekPlayerId(null)}
                className="rounded-lg bg-white/10 p-1.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {roomState.layoutMode === "ordered_slots" ? (
              <OrderedSlotBoard
                bgR2Key={roomState.bgR2Key}
                ownedItems={peekPlayer.ownedItems}
                maxSlots={peekPlayer.maxSlots}
              />
            ) : (
              <LayeredScene
                bgR2Key={roomState.bgR2Key}
                aspectRatio={roomState.aspectRatio}
                ownedItems={peekPlayer.ownedItems}
              />
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {peekPlayer.ownedItems.map((owned) => (
                <div
                  key={`${owned.item.id}-${owned.roundIndex}`}
                  className="rounded-xl border border-white/10 bg-surface-elevated p-2.5 text-xs"
                >
                  <div className="font-semibold text-white truncate">
                    {owned.item.name[locale]}
                  </div>
                  <div className="mt-0.5 font-mono text-emerald">
                    ${owned.paidPrice}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
