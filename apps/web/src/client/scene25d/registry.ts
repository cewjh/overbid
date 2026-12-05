import { BREAKFAST_TABLE_CONFIG } from "./breakfastConfig.js";
import type { LiveSceneThemeConfig } from "./types.js";

const LIVE_SCENE_CONFIGS: Record<string, LiveSceneThemeConfig> = {
  [BREAKFAST_TABLE_CONFIG.themeSlug]: BREAKFAST_TABLE_CONFIG,
};

export function hasLiveScene25D(themeSlug: string): boolean {
  return Object.hasOwn(LIVE_SCENE_CONFIGS, themeSlug);
}

export function getLiveScene25DConfig(
  themeSlug: string,
): LiveSceneThemeConfig | undefined {
  return LIVE_SCENE_CONFIGS[themeSlug];
}
