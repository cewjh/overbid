import type { OwnedItem } from "@overbid/game-core";
import { AnimatePresence, motion } from "motion/react";
import { useGameStore } from "../store/useGameStore.js";

const ASSETS_BASE = "https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev";

interface OrderedSlotBoardProps {
  bgR2Key: string;
  ownedItems: OwnedItem[];
  maxSlots: number;
}

export function OrderedSlotBoard({
  bgR2Key,
  ownedItems,
  maxSlots,
}: OrderedSlotBoardProps) {
  const locale = useGameStore((s) => s.locale);

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-white/10 bg-canvas p-3">
      <img
        src={`${ASSETS_BASE}/${bgR2Key}`}
        alt="Squad backdrop"
        crossOrigin="anonymous"
        className="absolute inset-0 h-full w-full object-cover opacity-35 select-none pointer-events-none"
      />

      <div
        className="relative z-10 grid gap-2"
        style={{
          gridTemplateColumns: `repeat(${Math.min(maxSlots, 5)}, minmax(0, 1fr))`,
        }}
      >
        <AnimatePresence>
          {Array.from({ length: maxSlots }, (_, idx) => {
            const owned = ownedItems[idx];
            return (
              <div
                key={
                  owned
                    ? `${owned.item.id}-${owned.roundIndex}`
                    : `empty-${idx}`
                }
                className={`aspect-[3/4] rounded-xl border p-2 flex flex-col items-center justify-between backdrop-blur-sm ${
                  owned
                    ? "border-gold/40 bg-surface/85 shadow-lg"
                    : "border-white/10 bg-black/35 border-dashed"
                }`}
              >
                {owned ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.75, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ type: "spring", stiffness: 300, damping: 24 }}
                    className="flex h-full w-full flex-col items-center justify-between"
                  >
                    <img
                      src={`${ASSETS_BASE}/${owned.item.r2Key}`}
                      alt={owned.item.name[locale]}
                      crossOrigin="anonymous"
                      className="h-16 sm:h-20 w-auto object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.7)]"
                    />
                    <div className="w-full text-center">
                      <div className="text-[10px] font-bold text-white line-clamp-2 leading-tight">
                        {owned.item.name[locale]}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] font-bold text-emerald">
                        ${owned.paidPrice}
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <span className="my-auto font-mono text-[11px] text-slate-500">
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
