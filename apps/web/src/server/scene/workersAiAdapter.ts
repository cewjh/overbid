import {
  base64ToBytes,
  buildCompositionPrompt,
  buildTextToImageScenePrompt,
  type SceneCompositionRequest,
  type SceneCompositionResult,
  type SceneRenderer,
} from "./renderer.js";

export interface WorkersAiBinding {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

export function detectImageMime(
  bytes: Uint8Array,
): "image/jpeg" | "image/png" | "image/webp" {
  if (bytes.length >= 2 && bytes[0] === 0x89 && bytes[1] === 0x50) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return "image/jpeg";
}

export async function extractAiImageBytes(
  raw: unknown,
): Promise<Uint8Array | null> {
  if (!raw) return null;

  if (raw instanceof Uint8Array) {
    return raw.length > 0 ? raw : null;
  }

  if (raw instanceof ArrayBuffer) {
    const out = new Uint8Array(raw);
    return out.length > 0 ? out : null;
  }

  if (typeof ReadableStream !== "undefined" && raw instanceof ReadableStream) {
    const buf = await new Response(raw).arrayBuffer();
    const out = new Uint8Array(buf);
    return out.length > 0 ? out : null;
  }

  if (typeof raw === "object") {
    const obj = raw as { image?: unknown; result?: { image?: unknown } };
    const b64 =
      typeof obj.image === "string"
        ? obj.image
        : typeof obj.result?.image === "string"
          ? obj.result.image
          : null;
    if (b64 && b64.length > 0) {
      return base64ToBytes(b64);
    }
  }

  return null;
}

export class WorkersAiFluxRenderer implements SceneRenderer {
  private readonly ai: WorkersAiBinding;
  private readonly primaryModel: string;
  private readonly fallbackModel: string;

  constructor(opts: {
    ai: WorkersAiBinding;
    primaryModel?: string;
    fallbackModel?: string;
  }) {
    this.ai = opts.ai;
    this.primaryModel =
      opts.primaryModel ?? "@cf/black-forest-labs/flux-2-klein-4b";
    this.fallbackModel =
      opts.fallbackModel ?? "@cf/black-forest-labs/flux-1-schnell";
  }

  private async runMultipartKlein(form: FormData): Promise<Uint8Array | null> {
    const formResponse = new Response(form);
    const contentType =
      formResponse.headers.get("content-type") ?? "multipart/form-data";
    const raw = await this.ai.run(this.primaryModel, {
      multipart: {
        body: formResponse.body,
        contentType,
      },
    });
    return extractAiImageBytes(raw);
  }

  async renderComposite(
    req: SceneCompositionRequest,
  ): Promise<SceneCompositionResult> {
    const startMs = Date.now();
    const errors: string[] = [];

    // Attempt 1a: multi-reference image composition on flux-2-klein-4b
    if (req.baseSceneBytes) {
      try {
        const form = new FormData();
        form.append("prompt", buildCompositionPrompt(req));
        form.append("width", "1024");
        form.append("height", "576");
        form.append(
          "input_image_0",
          new Blob([new Uint8Array(req.baseSceneBytes)], {
            type: req.baseSceneMime ?? "image/webp",
          }),
          "base.webp",
        );

        let refIndex = 1;
        for (const item of req.items) {
          if (!item.imageBytes || refIndex > 3) continue;
          form.append(
            `input_image_${refIndex}`,
            new Blob([new Uint8Array(item.imageBytes)], {
              type: item.mimeType ?? "image/webp",
            }),
            `${item.slug}.webp`,
          );
          refIndex += 1;
        }

        const bytes = await this.runMultipartKlein(form);
        if (bytes) {
          return {
            imageBytes: bytes,
            contentType: detectImageMime(bytes),
            modelUsed: this.primaryModel,
            latencyMs: Date.now() - startMs,
          };
        }
        errors.push(`${this.primaryModel} (multi-ref): empty response`);
      } catch (err) {
        errors.push(
          `${this.primaryModel} (multi-ref): ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    // Attempt 1b: text-to-image on flux-2-klein-4b (falls back cleanly if input refs > 512px)
    try {
      const form = new FormData();
      form.append("prompt", buildTextToImageScenePrompt(req));
      form.append("width", "1024");
      form.append("height", "576");

      const bytes = await this.runMultipartKlein(form);
      if (bytes) {
        return {
          imageBytes: bytes,
          contentType: detectImageMime(bytes),
          modelUsed: this.primaryModel,
          latencyMs: Date.now() - startMs,
        };
      }
      errors.push(`${this.primaryModel} (t2i): empty response`);
    } catch (err) {
      errors.push(
        `${this.primaryModel} (t2i): ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    // Attempt 1c: ultra-fast text-to-image fallback on flux-1-schnell
    try {
      const raw = await this.ai.run(this.fallbackModel, {
        prompt: buildTextToImageScenePrompt(req),
        steps: 4,
      });
      const bytes = await extractAiImageBytes(raw);
      if (bytes) {
        return {
          imageBytes: bytes,
          contentType: detectImageMime(bytes),
          modelUsed: this.fallbackModel,
          latencyMs: Date.now() - startMs,
        };
      }
      errors.push(`${this.fallbackModel}: empty response`);
    } catch (err) {
      errors.push(
        `${this.fallbackModel}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    throw new Error(`Workers AI scene render failed: ${errors.join(" | ")}`);
  }
}
