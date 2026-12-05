import { BREAKFAST_TABLE_CONFIG } from "./breakfastConfig.js";
import { CIGKOFTE_DURUM_CONFIG } from "./cigkofteConfig.js";
import { LAKESIDE_CAMP_CONFIG } from "./lakesideCampConfig.js";
import type { LiveSceneThemeConfig } from "./types.js";

const LIVE_SCENE_CONFIGS: Record<string, LiveSceneThemeConfig> = {
  [BREAKFAST_TABLE_CONFIG.themeSlug]: BREAKFAST_TABLE_CONFIG,
  [LAKESIDE_CAMP_CONFIG.themeSlug]: LAKESIDE_CAMP_CONFIG,
  [CIGKOFTE_DURUM_CONFIG.themeSlug]: CIGKOFTE_DURUM_CONFIG,
};

export function hasLiveScene25D(themeSlug: string): boolean {
  return Object.hasOwn(LIVE_SCENE_CONFIGS, themeSlug);
}

export function getLiveScene25DConfig(
  themeSlug: string,
): LiveSceneThemeConfig | undefined {
  return LIVE_SCENE_CONFIGS[themeSlug];
}

export function listLiveScene25DConfigs(): LiveSceneThemeConfig[] {
  return Object.values(LIVE_SCENE_CONFIGS);
}
