export const ASSETS_BASE =
  "https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev";

export function resolveAssetUrl(key: string): string {
  if (key.startsWith("/")) {
    return key;
  }
  if (key.startsWith("exp-assets/")) {
    return `/${key}`;
  }
  if (key.startsWith("http://") || key.startsWith("https://")) {
    return key;
  }
  return `${ASSETS_BASE}/${key.replace(/^\/+/, "")}`;
}
