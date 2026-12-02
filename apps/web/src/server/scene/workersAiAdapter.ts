import {
  base64ToBytes,
  buildBaseSceneEditPrompt,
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

    // Attempt 1a: single base-scene edit on flux-2-klein-4b (<512px bg-ref.webp as input_image_0)
    const baseRefBytes = req.baseSceneRefBytes ?? req.baseSceneBytes;
    const baseRefMime = req.baseSceneRefBytes
      ? (req.baseSceneRefMime ?? "image/webp")
      : (req.baseSceneMime ?? "image/webp");
    if (baseRefBytes) {
      try {
        const editPrompt =
          req.directedEditPrompt?.trim() || buildBaseSceneEditPrompt(req);
        const form = new FormData();
        form.append("prompt", editPrompt);
        form.append("width", "1024");
        form.append("height", "576");
        form.append(
          "input_image_0",
          new Blob([new Uint8Array(baseRefBytes)], {
            type: baseRefMime,
          }),
          "base-ref.webp",
        );

        const bytes = await this.runMultipartKlein(form);
        if (bytes) {
          return {
            imageBytes: bytes,
            contentType: detectImageMime(bytes),
            modelUsed: `${this.primaryModel}:bg-ref`,
            latencyMs: Date.now() - startMs,
            promptUsed: editPrompt,
          };
        }
        errors.push(`${this.primaryModel} (bg-ref): empty response`);
      } catch (err) {
        errors.push(
          `${this.primaryModel} (bg-ref): ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    const t2iPrompt = buildTextToImageScenePrompt(req);

    // Attempt 1b: text-to-image on flux-2-klein-4b (falls back cleanly if base-ref edit fails)
    try {
      const form = new FormData();
      form.append("prompt", t2iPrompt);
      form.append("width", "1024");
      form.append("height", "576");

      const bytes = await this.runMultipartKlein(form);
      if (bytes) {
        return {
          imageBytes: bytes,
          contentType: detectImageMime(bytes),
          modelUsed: `${this.primaryModel}:t2i`,
          latencyMs: Date.now() - startMs,
          promptUsed: t2iPrompt,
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
        prompt: t2iPrompt,
        steps: 4,
      });
      const bytes = await extractAiImageBytes(raw);
      if (bytes) {
        return {
          imageBytes: bytes,
          contentType: detectImageMime(bytes),
          modelUsed: this.fallbackModel,
          latencyMs: Date.now() - startMs,
          promptUsed: t2iPrompt,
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
