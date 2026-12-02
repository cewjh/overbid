import type { ItemSpec, OwnedItem } from "@overbid/game-core";
import { AnimatePresence, motion } from "motion/react";
import { useGameStore } from "../store/useGameStore.js";

const ASSETS_BASE = "https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev";

interface LayeredSceneProps {
  bgR2Key: string;
  aspectRatio?: string;
  ownedItems: OwnedItem[];
  highlightItem?: ItemSpec | null;
  willReplace?: boolean;
}

export function LayeredScene({
  bgR2Key,
  aspectRatio = "16 / 9",
  ownedItems,
  highlightItem = null,
  willReplace = false,
}: LayeredSceneProps) {
  const locale = useGameStore((s) => s.locale);
  const cssAspect = aspectRatio.includes(":")
    ? aspectRatio.replace(":", " / ")
    : aspectRatio;

  return (
    <div
      className="relative w-full overflow-hidden rounded-xl border border-white/10 bg-canvas shadow-inner"
      style={{ aspectRatio: cssAspect }}
    >
      <img
        src={`${ASSETS_BASE}/${bgR2Key}`}
        alt="Scene backdrop"
        crossOrigin="anonymous"
        className="absolute inset-0 h-full w-full object-cover select-none pointer-events-none"
      />

      <AnimatePresence mode="popLayout">
        {ownedItems.map((owned) => (
          <motion.div
            key={`${owned.item.id}-${owned.roundIndex}`}
            initial={{ opacity: 0, scale: 0.65, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.75 }}
            transition={{ type: "spring", stiffness: 280, damping: 22 }}
            className="absolute pointer-events-none"
            style={{
              left: `${owned.item.sceneX}%`,
              top: `${owned.item.sceneY}%`,
              width: `${owned.item.sceneW}%`,
              zIndex: owned.item.zIndex,
            }}
            title={`${owned.item.name[locale]} ($${owned.paidPrice})`}
          >
            <img
              src={`${ASSETS_BASE}/${owned.item.r2Key}`}
              alt={owned.item.name[locale]}
              crossOrigin="anonymous"
              className="w-full h-auto object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.65)]"
            />
          </motion.div>
        ))}
      </AnimatePresence>

      {highlightItem && (
        <div
          className={`absolute rounded-lg border-2 border-dashed pointer-events-none transition ${
            willReplace
              ? "border-coral bg-coral/15 animate-pulse"
              : "border-gold/70 bg-gold/10"
          }`}
          style={{
            left: `${highlightItem.sceneX}%`,
            top: `${highlightItem.sceneY}%`,
            width: `${highlightItem.sceneW}%`,
            height: `${Math.min(35, Math.max(14, highlightItem.sceneW * 0.9))}%`,
            zIndex: 90,
          }}
        />
      )}
    </div>
  );
}
