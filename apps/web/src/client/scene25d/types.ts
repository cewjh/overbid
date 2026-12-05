import type {
  HeightClass,
  LocalizedText,
  PerspectiveSurface,
} from "@overbid/game-core";

export interface LiveSceneItemMeta {
  slug: string;
  name: LocalizedText;
  zone?: string;
  heightClass: HeightClass;
  physicalScale: number;
  realSizeCm?: number;
  synergyTags: string[];
  r2Key: string;
  naturalWidth: number;
  naturalHeight: number;
  aspectRatio: number;
  baselineY: number;
  footprintWidthRatio: number;
}

export interface LiveSceneAmbientProfile {
  ambientRgb: [number, number, number];
  shadowRgb: [number, number, number];
  meanLuminance: number;
}

export interface LiveScene25DStyleConfig {
  shadowOpacity: number;
  shadowSkewX: number;
  shadowScaleY: number;
  shadowBlurPx: number;
  contactAoOpacity: number;
  warmTintAlpha: number;
  brightness: number;
  contrast: number;
  saturate: number;
}

export interface LiveSceneThemeConfig {
  themeSlug: string;
  bgKey: string;
  surface: PerspectiveSurface;
  defaultZone?: string;
  zones?: Record<string, PerspectiveSurface>;
  ambient: LiveSceneAmbientProfile;
  defaultStyle: LiveScene25DStyleConfig;
  items: Record<string, LiveSceneItemMeta>;
}
