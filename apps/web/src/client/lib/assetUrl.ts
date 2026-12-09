export const ASSETS_BASE =
  "https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev";

const ASSET_CACHE_VERSIONS: Record<string, string> = {
  "themes/cigkofte-durum/bg.webp": "2",
};

export function resolveAssetUrl(key: string): string {
  if (key.startsWith("/")) {
    return key;
  }
  if (key.startsWith("http://") || key.startsWith("https://")) {
    return key;
  }
  const normalized = key.replace(/^\/+/, "");
  const version = ASSET_CACHE_VERSIONS[normalized];
  return version
    ? `${ASSETS_BASE}/${normalized}?v=${version}`
    : `${ASSETS_BASE}/${normalized}`;
}
