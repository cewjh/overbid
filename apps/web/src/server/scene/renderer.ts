import { FalFluxKontextRenderer } from "./falAdapter.js";
import { GeminiFlashImageRenderer } from "./geminiAdapter.js";
import { resolveConfiguredProvider, type SceneRenderEnv } from "./policy.js";

export interface SceneCompositionItemInput {
  slug: string;
  nameEn: string;
  r2Key: string;
  imageBytes?: Uint8Array;
  mimeType?: string;
}

export interface SceneCompositionRequest {
  themeSlug: string;
  themeTitleEn: string;
  bgR2Key: string;
  baseSceneBytes?: Uint8Array;
  baseSceneMime?: string;
  items: SceneCompositionItemInput[];
  publicAssetsBaseUrl: string;
}

export interface SceneCompositionResult {
  imageBytes: Uint8Array;
  contentType: "image/webp" | "image/png" | "image/jpeg";
  modelUsed: string;
  latencyMs: number;
}

export interface SceneRenderer {
  renderComposite(
    req: SceneCompositionRequest,
  ): Promise<SceneCompositionResult>;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function buildCompositionPrompt(req: SceneCompositionRequest): string {
  const itemLines = req.items
    .map((it, idx) => `${idx + 2}. ${it.nameEn} (${it.slug})`)
    .join("; ");

  return [
    `Photorealistic architectural composite photograph of the "${req.themeTitleEn}" setting.`,
    "Reference 1 is the empty room/setting base photograph: preserve its exact camera angle, architecture, walls, floor, window lighting, and atmosphere.",
    `Realistically place ONLY these won items from the remaining reference images naturally into logical areas of the scene: ${itemLines}.`,
    "Ensure true-to-life physical scale, coherent 3D perspective, soft floor/surface contact shadows, ambient bounce lighting, and natural reflections.",
    "Do NOT add text, labels, watermarks, UI borders, or extra unrequested objects.",
  ].join(" ");
}

export function createSceneRenderer(
  env: SceneRenderEnv,
  fetchFn: typeof fetch = fetch,
): SceneRenderer | null {
  const provider = resolveConfiguredProvider(env);
  if (!provider) return null;

  if (provider === "fal" && env.FAL_KEY) {
    return new FalFluxKontextRenderer({
      apiKey: env.FAL_KEY,
      model: env.SCENE_RENDER_MODEL || "fal-ai/flux-pro/kontext/multi",
      fetchFn,
    });
  }

  if (provider === "gemini" && env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return new GeminiFlashImageRenderer({
      apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY,
      model: env.SCENE_RENDER_MODEL || "gemini-3.1-flash-image",
      fetchFn,
    });
  }

  return null;
}
