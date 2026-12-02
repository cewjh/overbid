import {
  buildCompositionPrompt,
  type SceneCompositionRequest,
  type SceneCompositionResult,
  type SceneRenderer,
} from "./renderer.js";

interface FalImageResponse {
  images?: Array<{
    url: string;
    content_type?: string;
  }>;
}

export class FalFluxKontextRenderer implements SceneRenderer {
  private readonly apiKey: string;
  private readonly model: string;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;

  constructor(opts: {
    apiKey: string;
    model?: string;
    fetchFn?: typeof fetch;
    timeoutMs?: number;
  }) {
    this.apiKey = opts.apiKey;
    this.model = opts.model ?? "fal-ai/flux-pro/kontext/multi";
    this.fetchFn = opts.fetchFn ?? fetch;
    this.timeoutMs = opts.timeoutMs ?? 20_000;
  }

  async renderComposite(
    req: SceneCompositionRequest,
  ): Promise<SceneCompositionResult> {
    const startMs = Date.now();
    const base = req.publicAssetsBaseUrl.replace(/\/+$/, "");
    const imageUrls = [
      `${base}/${req.bgR2Key}`,
      ...req.items.map((item) => `${base}/${item.r2Key}`),
    ];

    const prompt = buildCompositionPrompt(req);
    const endpoint = `https://fal.run/${this.model}`;
    const response = await this.fetchFn(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Key ${this.apiKey}`,
      },
      body: JSON.stringify({
        prompt,
        image_urls: imageUrls,
        output_format: "webp",
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(
        `Fal scene render failed (${response.status}): ${errText.slice(0, 200)}`,
      );
    }

    const payload = (await response.json()) as FalImageResponse;
    const outputUrl = payload.images?.[0]?.url;
    if (!outputUrl) {
      throw new Error("Fal response did not include an output image URL");
    }

    const imgRes = await this.fetchFn(outputUrl, {
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!imgRes.ok) {
      throw new Error(`Fal output fetch failed (${imgRes.status})`);
    }
    const buf = new Uint8Array(await imgRes.arrayBuffer());
    const rawCt =
      payload.images?.[0]?.content_type ??
      imgRes.headers.get("content-type") ??
      "image/webp";
    const contentType = rawCt.includes("png")
      ? "image/png"
      : rawCt.includes("jpeg") || rawCt.includes("jpg")
        ? "image/jpeg"
        : "image/webp";

    return {
      imageBytes: buf,
      contentType,
      modelUsed: this.model,
      latencyMs: Date.now() - startMs,
      promptUsed: prompt,
    };
  }
}
