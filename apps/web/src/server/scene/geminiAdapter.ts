import {
  base64ToBytes,
  buildCompositionPrompt,
  bytesToBase64,
  type SceneCompositionRequest,
  type SceneCompositionResult,
  type SceneRenderer,
} from "./renderer.js";

interface GeminiInlinePart {
  inlineData?: {
    mimeType?: string;
    data?: string;
  };
}

interface GeminiImageResponse {
  candidates?: Array<{
    content?: {
      parts?: GeminiInlinePart[];
    };
  }>;
  error?: { message?: string };
}

export class GeminiFlashImageRenderer implements SceneRenderer {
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
    this.model = opts.model ?? "gemini-2.5-flash-image";
    this.fetchFn = opts.fetchFn ?? fetch;
    this.timeoutMs = opts.timeoutMs ?? 20_000;
  }

  async renderComposite(
    req: SceneCompositionRequest,
  ): Promise<SceneCompositionResult> {
    const startMs = Date.now();
    if (!req.baseSceneBytes) {
      throw new Error("GeminiFlashImageRenderer requires baseSceneBytes");
    }

    const prompt = buildCompositionPrompt(req);
    const parts: Array<
      { text: string } | { inline_data: { mime_type: string; data: string } }
    > = [
      { text: prompt },
      {
        inline_data: {
          mime_type: req.baseSceneMime ?? "image/webp",
          data: bytesToBase64(req.baseSceneBytes),
        },
      },
    ];

    for (const item of req.items) {
      if (!item.imageBytes) continue;
      parts.push({
        inline_data: {
          mime_type: item.mimeType ?? "image/webp",
          data: bytesToBase64(item.imageBytes),
        },
      });
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
    const response = await this.fetchFn(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          responseModalities: ["IMAGE"],
        },
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(
        `Gemini image render failed (${response.status}): ${errText.slice(0, 200)}`,
      );
    }

    const payload = (await response.json()) as GeminiImageResponse;
    const imagePart = payload.candidates?.[0]?.content?.parts?.find(
      (p) => p.inlineData?.data,
    );
    const b64 = imagePart?.inlineData?.data;
    if (!b64) {
      throw new Error("Gemini image response contained no inlineData bytes");
    }

    const rawMime = imagePart?.inlineData?.mimeType ?? "image/png";
    const contentType =
      rawMime === "image/webp" || rawMime === "image/jpeg"
        ? rawMime
        : "image/png";

    return {
      imageBytes: base64ToBytes(b64),
      contentType,
      modelUsed: this.model,
      latencyMs: Date.now() - startMs,
      promptUsed: prompt,
    };
  }
}
