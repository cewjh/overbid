import { FalFluxKontextRenderer } from "./falAdapter.js";
import { GeminiFlashImageRenderer } from "./geminiAdapter.js";
import { resolveProviderOrder, type SceneRenderEnv } from "./policy.js";
import { WorkersAiFluxRenderer } from "./workersAiAdapter.js";

export interface SceneCompositionItemInput {
  slug: string;
  nameEn: string;
  descriptionEn?: string;
  paidPrice?: number;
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

function pickHero(
  items: SceneCompositionItemInput[],
): SceneCompositionItemInput | undefined {
  let hero: SceneCompositionItemInput | undefined;
  for (const it of items) {
    if (it.paidPrice === undefined) continue;
    if (!hero || it.paidPrice > (hero.paidPrice ?? -1)) hero = it;
  }
  return hero;
}

export function buildCompositionPrompt(req: SceneCompositionRequest): string {
  const referenced = req.items.filter((it) => it.imageBytes);
  const hero = pickHero(referenced.length > 0 ? referenced : req.items);
  const describe = (it: SceneCompositionItemInput): string => {
    const refIdx = referenced.indexOf(it);
    return refIdx >= 0 ? `${it.nameEn} (reference ${refIdx + 2})` : it.nameEn;
  };
  const supporting = req.items.filter((it) => it !== hero).map(describe);

  return [
    `Cinematic editorial photograph of the "${req.themeTitleEn}" setting, staged as a dramatic showcase of a winner's collection.`,
    "Reference 1 is the empty base scene: keep the same room, architecture and general viewpoint.",
    "The other references are identity references only (shape, color, material, details). Re-render each as a real physical object integrated into the scene: relit by the scene's own light, with matching contact shadows, reflections and color grading. They must never look like pasted cutouts or stickers.",
    hero
      ? `HERO ITEM: ${describe(hero)} - the clear focal point, placed prominently near the center and foreground, sharpest and slightly larger in frame, accented by a soft spotlight and rim light.`
      : "",
    supporting.length > 0
      ? `SUPPORTING ITEMS: ${supporting.join("; ")} - arranged naturally around the hero in logical places, slightly softer and less prominent.`
      : "",
    "Warm directional key light, subtle atmospheric haze and light rays, shallow depth of field, rich contrast, premium magazine-quality look.",
    "Do NOT add text, labels, watermarks, UI borders, or extra unrequested objects.",
  ]
    .filter(Boolean)
    .join(" ");
}

export function buildTextToImageScenePrompt(
  req: SceneCompositionRequest,
): string {
  const hero = pickHero(req.items);
  const line = (it: SceneCompositionItemInput): string =>
    it.descriptionEn ? `${it.nameEn} (${it.descriptionEn})` : it.nameEn;
  const supporting = req.items.filter((it) => it !== hero).map(line);

  return [
    `Cinematic editorial wide-angle photograph of a "${req.themeTitleEn}" setting, staged as a dramatic showcase.`,
    hero
      ? `HERO ITEM as the clear focal point, front and center, sharpest, with a soft spotlight and rim light: ${line(hero)}.`
      : req.items.length === 0
        ? "Empty architectural interior ready for curation."
        : "",
    supporting.length > 0
      ? `Supporting items arranged naturally around it, slightly softer: ${supporting.join("; ")}.`
      : "",
    "Warm directional key light, subtle atmospheric haze, shallow depth of field, rich contrast, contact shadows and natural reflections, 35mm editorial lens.",
    "Do NOT add text, labels, watermarks, UI borders, or collage frames.",
  ]
    .filter(Boolean)
    .join(" ");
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
