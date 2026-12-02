import { FalFluxKontextRenderer } from "./falAdapter.js";
import { GeminiFlashImageRenderer } from "./geminiAdapter.js";
import { resolveProviderOrder, type SceneRenderEnv } from "./policy.js";
import { WorkersAiFluxRenderer } from "./workersAiAdapter.js";

export interface SceneCompositionItemInput {
  slug: string;
  nameEn: string;
  descriptionEn?: string;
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

export function buildTextToImageScenePrompt(
  req: SceneCompositionRequest,
): string {
  const itemLines = req.items
    .map((it) =>
      it.descriptionEn ? `${it.nameEn} (${it.descriptionEn})` : it.nameEn,
    )
    .join("; ");

  return [
    `Photorealistic architectural DSLR wide-angle photograph of a "${req.themeTitleEn}" setting, curated cleanly as a cohesive showcase.`,
    itemLines
      ? `Naturally staged with these specific items: ${itemLines}.`
      : "Empty architectural interior ready for curation.",
    "True-to-life physical scale, coherent 3D perspective, soft floor and surface contact shadows, natural bounce lighting, 35mm editorial lens depth.",
    "Do NOT add text, labels, watermarks, UI borders, or collage frames.",
  ].join(" ");
}

export class FallbackSceneRenderer implements SceneRenderer {
  private readonly renderers: readonly SceneRenderer[];

  constructor(renderers: readonly SceneRenderer[]) {
    this.renderers = renderers;
  }

  async renderComposite(
    req: SceneCompositionRequest,
  ): Promise<SceneCompositionResult> {
    const errors: string[] = [];
    for (const renderer of this.renderers) {
      try {
        return await renderer.renderComposite(req);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
    throw new Error(
      `All scene renderers failed (${errors.length}): ${errors.join(" -> ")}`,
    );
  }
}

export function createSceneRenderer(
  env: SceneRenderEnv,
  fetchFn: typeof fetch = fetch,
): SceneRenderer | null {
  const order = resolveProviderOrder(env);
  if (order.length === 0) return null;

  const renderers: SceneRenderer[] = [];
  for (const provider of order) {
    if (provider === "workers-ai" && env.AI) {
      renderers.push(
        new WorkersAiFluxRenderer({
          ai: env.AI,
          primaryModel: env.SCENE_RENDER_MODEL?.startsWith("@cf/")
            ? env.SCENE_RENDER_MODEL
            : undefined,
        }),
      );
    } else if (provider === "gemini" && env.GOOGLE_GENERATIVE_AI_API_KEY) {
      const geminiModel =
        env.SCENE_RENDER_MODEL &&
        !env.SCENE_RENDER_MODEL.startsWith("@cf/") &&
        !env.SCENE_RENDER_MODEL.startsWith("fal-ai/")
          ? env.SCENE_RENDER_MODEL
          : "gemini-2.5-flash-image";
      renderers.push(
        new GeminiFlashImageRenderer({
          apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY,
          model: geminiModel,
          fetchFn,
        }),
      );
    } else if (provider === "fal" && env.FAL_KEY) {
      renderers.push(
        new FalFluxKontextRenderer({
          apiKey: env.FAL_KEY,
          model: env.SCENE_RENDER_MODEL?.startsWith("fal-ai/")
            ? env.SCENE_RENDER_MODEL
            : "fal-ai/flux-pro/kontext/multi",
          fetchFn,
        }),
      );
    }
  }

  if (renderers.length === 0) return null;
  if (renderers.length === 1) return renderers[0] ?? null;
  return new FallbackSceneRenderer(renderers);
}
