import type { OwnedItem } from "@overbid/game-core";
import { hasLiveScene25D } from "../scene25d/registry.js";
import { CollectionShowcase } from "./CollectionShowcase.js";
import { LiveScene25D } from "./LiveScene25D.js";

interface SceneDisplayProps {
  themeSlug: string;
  bgR2Key: string;
  ownedItems: OwnedItem[];
  maxSlots: number;
  seed?: string;
}

export function SceneDisplay({
  themeSlug,
  bgR2Key,
  ownedItems,
  maxSlots,
  seed,
}: SceneDisplayProps) {
  if (hasLiveScene25D(themeSlug)) {
    return (
      <LiveScene25D
        themeSlug={themeSlug}
        bgR2Key={bgR2Key}
        ownedItems={ownedItems}
        maxSlots={maxSlots}
        seed={seed}
      />
    );
  }

  return (
    <CollectionShowcase
      bgR2Key={bgR2Key}
      ownedItems={ownedItems}
      maxSlots={maxSlots}
    />
  );
}
