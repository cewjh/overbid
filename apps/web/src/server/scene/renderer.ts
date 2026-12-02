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
  baseSceneRefBytes?: Uint8Array;
  baseSceneRefMime?: string;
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

function formatItemDescriptions(items: SceneCompositionItemInput[]): string {
  return items
    .map((it) => {
      const desc = it.descriptionEn?.trim();
      return desc ? `${it.nameEn} (${desc})` : it.nameEn;
    })
    .join("; ");
}

export function buildBaseSceneEditPrompt(req: SceneCompositionRequest): string {
  const itemLines = formatItemDescriptions(req.items);

  if (req.themeSlug === "pizza-craft") {
    if (req.items.length === 0) {
      return "Edit image 0, keeping the exact stone oven kitchen, marble counter, wooden peel, and camera angle. Bake the dough on the wooden peel into a plain golden-blistered wood-fired pizza crust with warm oven glow, realistic textures, photorealistic editorial food photography on a 35mm lens.";
    }
    return [
      "Edit image 0, keeping the exact stone oven kitchen, marble counter, wooden peel, and camera angle.",
      `Transform the raw pizza dough on the wooden peel into a freshly baked, blistered wood-fired artisan pizza generously topped directly on the crust with every one of these ingredients: ${itemLines}.`,
      "All sauces are spread evenly over the dough, cheeses are melted and bubbling across the top, and every topping or unusual garnish rests visibly on the pizza itself in appetizing, true-to-scale proportion.",
      "Warm brick-oven glow matching image 0, rising steam, rich textures, natural shadows, sharp focus across the pizza, candid editorial food photography shot on a 35mm lens.",
    ].join(" ");
  }

  if (req.items.length === 0) {
    return `Edit image 0, keeping the exact "${req.themeTitleEn}" setting, architecture, camera angle, and lighting mood, clean editorial photograph shot on a 35mm lens.`;
  }

  return [
    `Edit image 0, keeping the exact "${req.themeTitleEn}" setting, architecture, camera angle, and lighting mood.`,
    `Seamlessly add and integrate all of these items into the scene where each logically belongs in natural use: ${itemLines}.`,
    "Every item is clearly visible, true-to-scale, and arranged with balanced spacing across the environment, physically grounded with realistic contact shadows, ambient occlusion, and surface reflections matching the light of image 0.",
    "Cohesive color grading, subtle atmospheric depth, sharp details throughout, candid cinematic editorial photograph shot on a 35mm lens.",
  ].join(" ");
}

export function buildCompositionPrompt(req: SceneCompositionRequest): string {
  const referenced = req.items.filter((it) => it.imageBytes);
  const describe = (it: SceneCompositionItemInput): string => {
    const refIdx = referenced.indexOf(it);
    const desc = it.descriptionEn?.trim();
    const label = desc ? `${it.nameEn} (${desc})` : it.nameEn;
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
  const itemLines = formatItemDescriptions(req.items);

  if (req.themeSlug === "pizza-craft") {
    if (req.items.length === 0) {
      return "Photorealistic editorial wide-angle food photograph of an artisan stone-oven pizzeria marble counter with a freshly baked plain golden-blistered wood-fired pizza crust on a wooden peel, warm brick-oven glow, 35mm lens.";
    }
    return [
      "Photorealistic editorial wide-angle food photograph of an artisan stone-oven pizzeria marble counter with a freshly baked, blistered wood-fired pizza on a wooden peel.",
      `The pizza is generously topped directly on the crust with every one of these ingredients: ${itemLines}.`,
      "All sauces are spread evenly over the dough, cheeses are melted and bubbling across the top, and every topping rests visibly on the pizza itself in appetizing, true-to-scale proportion.",
      "Warm brick-oven glow, rising steam, rich textures, natural shadows, sharp focus throughout, shot on a 35mm lens.",
    ].join(" ");
  }

  return [
    `Cinematic editorial wide-angle photograph of a "${req.themeTitleEn}" setting, as one believable, cohesive scene.`,
    itemLines
      ? `Each of these items sits where it logically belongs in this setting, naturally used or displayed, all clearly visible with balanced spacing and similar visual weight: ${itemLines}.`
      : "Clean architectural interior ready for curation, warm natural light, sharp focus throughout.",
    "Warm directional light, subtle atmospheric depth, shallow depth of field, rich contrast, contact shadows, and natural reflections, shot on a 35mm editorial lens.",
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
