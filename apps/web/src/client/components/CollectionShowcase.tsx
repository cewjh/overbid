import type { OwnedItem } from "@overbid/game-core";
import { AnimatePresence, motion } from "motion/react";
import { useGameStore } from "../store/useGameStore.js";

const ASSETS_BASE = "https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev";

interface CollectionShowcaseProps {
  bgR2Key: string;
  ownedItems: OwnedItem[];
  maxSlots: number;
}

export function CollectionShowcase({
  bgR2Key,
  ownedItems,
  maxSlots,
}: CollectionShowcaseProps) {
  const locale = useGameStore((s) => s.locale);
  const cols = maxSlots <= 3 ? 3 : maxSlots === 4 ? 2 : 3;

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-white/10 bg-canvas p-3">
      <img
        src={`${ASSETS_BASE}/${bgR2Key}`}
        alt=""
        aria-hidden="true"
        crossOrigin="anonymous"
        className="absolute inset-0 h-full w-full object-cover opacity-20 select-none pointer-events-none"
      />

      <div
        className="relative z-10 grid gap-2.5"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        }}
      >
        <AnimatePresence mode="popLayout">
          {Array.from({ length: maxSlots }, (_, idx) => {
            const owned = ownedItems[idx];
            return (
              <div
                key={
                  owned
                    ? `${owned.item.id}-${owned.roundIndex}`
                    : `empty-slot-${idx}`
                }
                className={`aspect-[4/5] rounded-xl border p-2.5 flex flex-col items-center justify-between backdrop-blur-sm ${
                  owned
                    ? "border-gold/35 bg-surface/90 shadow-md"
                    : "border-white/10 bg-black/25 border-dashed"
                }`}
              >
                {owned ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.84, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ type: "spring", stiffness: 280, damping: 24 }}
                    className="flex h-full w-full flex-col items-center justify-between gap-1.5"
                  >
                    <div className="flex flex-1 w-full items-center justify-center overflow-hidden">
                      <img
                        src={`${ASSETS_BASE}/${owned.item.r2Key}`}
                        alt={owned.item.name[locale]}
                        crossOrigin="anonymous"
                        className="max-h-20 sm:max-h-24 w-auto object-contain"
                      />
                    </div>
                    <div className="w-full text-center">
                      <div className="text-[11px] font-semibold text-white line-clamp-2 leading-tight">
                        {owned.item.name[locale]}
                      </div>
                      <div className="mt-1 flex items-center justify-center gap-1.5 font-mono text-[11px] font-bold text-emerald tabular-nums">
                        <span>${owned.paidPrice}</span>
                        {owned.item.synergyTags[0] && (
                          <span className="text-[10px] font-normal text-slate-400">
                            #{owned.item.synergyTags[0]}
                          </span>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <span className="my-auto font-mono text-xs text-slate-500">
                    #{idx + 1}
                  </span>
                )}
              </div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
