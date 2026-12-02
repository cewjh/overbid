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
  themeDescEn?: string;
  bgR2Key: string;
  baseSceneBytes?: Uint8Array;
  baseSceneMime?: string;
  baseSceneRefBytes?: Uint8Array;
  baseSceneRefMime?: string;
  directedEditPrompt?: string;
  items: SceneCompositionItemInput[];
  publicAssetsBaseUrl: string;
}

export interface SceneCompositionResult {
  imageBytes: Uint8Array;
  contentType: "image/webp" | "image/png" | "image/jpeg";
  modelUsed: string;
  latencyMs: number;
  promptUsed?: string;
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

export function cleanItemLabel(nameEn: string): string {
  const original = nameEn.trim();
  if (!original) return "";

  const cleaned = original
    .replace(/^(?:mound|pile|stack)\s+of\s+/i, "")
    .replace(
      /\b(?:squeeze\s+bottles?|bottles?|tins?|jars?|box(?:es)?|cartons?|bowls?|mortars?|stacks?|piles?|bunch(?:es)?)\b/gi,
      "",
    )
    .replace(/\s+/g, " ")
    .trim();

  return cleaned || original;
}

export function buildBaseSceneEditPrompt(req: SceneCompositionRequest): string {
  if (req.items.length === 0) {
    return `Enhance the lighting and crisp photographic detail of image 0 for the "${req.themeTitleEn}" setting, keeping the exact architecture, camera angle, and mood, shot on a 35mm lens.`;
  }

  const itemNames = req.items.map((it) => cleanItemLabel(it.nameEn)).join(", ");

  return [
    `Directly integrate ${itemNames} into the main focal area of image 0 so every item is visibly in active use within this "${req.themeTitleEn}" scene—applied directly onto the central dish or subject when crafting one, or naturally positioned in functional spots when furnishing a space.`,
    "Every item is clearly visible, true-to-scale, and naturally blended with realistic contact shadows, surface reflections, and unified lighting matching image 0.",
    "Keep the surrounding background, camera angle, and warm atmosphere from image 0, candid cinematic editorial photograph shot on a 35mm lens.",
  ].join(" ");
}

export function buildCompositionPrompt(req: SceneCompositionRequest): string {
  const referenced = req.items.filter((it) => it.imageBytes);
  const describe = (it: SceneCompositionItemInput): string => {
    const refIdx = referenced.indexOf(it);
    const label = cleanItemLabel(it.nameEn);
    return refIdx >= 0 ? `${label} [reference ${refIdx + 2}]` : label;
  };

  return [
    `Cinematic editorial photograph of the "${req.themeTitleEn}" setting, staged as one believable, cohesive scene.`,
    "Reference 1 is the empty base scene: keep the same room, architecture, camera angle, and lighting mood.",
    `Place and integrate these items from the remaining references: ${req.items.map(describe).join("; ")}.`,
    "Place every item where it logically belongs in natural use, applying sauces, toppings, and ingredients directly onto the dish or setting rather than leaving them in packaging or bowls. Keep all items clearly visible with balanced spacing and similar visual weight.",
    "Re-render every item as a real physical object relit by the scene's own light, with realistic contact shadows, ambient occlusion, surface reflections, and cohesive color grading.",
    "Warm directional light, subtle atmospheric depth, sharp focus throughout, candid editorial photography shot on a 35mm lens.",
  ].join(" ");
}

export function buildTextToImageScenePrompt(
  req: SceneCompositionRequest,
): string {
  if (req.items.length === 0) {
    return `Cinematic editorial wide-angle photograph of a "${req.themeTitleEn}" setting, clean environment ready for curation, warm natural light, sharp focus throughout, shot on a 35mm editorial lens.`;
  }

  const itemNames = req.items.map((it) => cleanItemLabel(it.nameEn)).join(", ");
  const desc = req.themeDescEn?.trim();

  return [
    `Cinematic editorial wide-angle photograph of a "${req.themeTitleEn}" scene${desc ? ` (${desc})` : ""}, with ${itemNames} visibly integrated where each logically belongs in active natural use.`,
    "Every item is clearly visible, true-to-scale, with balanced spacing and unified lighting, contact shadows, subtle atmospheric depth, and sharp focus throughout on a 35mm editorial lens.",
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
