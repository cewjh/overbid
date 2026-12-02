import { describe, expect, it, vi } from "vitest";
import { FalFluxKontextRenderer } from "../src/server/scene/falAdapter.js";
import { GeminiFlashImageRenderer } from "../src/server/scene/geminiAdapter.js";
import {
  DefaultSceneRenderEntitlementResolver,
  resolveProviderOrder,
} from "../src/server/scene/policy.js";
import {
  base64ToBytes,
  buildBaseSceneEditPrompt,
  buildTextToImageScenePrompt,
  bytesToBase64,
  createSceneRenderer,
  FallbackSceneRenderer,
  type SceneCompositionRequest,
} from "../src/server/scene/renderer.js";
import {
  detectImageMime,
  WorkersAiFluxRenderer,
} from "../src/server/scene/workersAiAdapter.js";

const SAMPLE_REQ: SceneCompositionRequest = {
  themeSlug: "dream-room",
  themeTitleEn: "Dream Loft",
  bgR2Key: "themes/dream-room/bg.webp",
  baseSceneBytes: new Uint8Array([1, 2, 3, 4]),
  baseSceneMime: "image/webp",
  publicAssetsBaseUrl: "https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev",
  items: [
    {
      slug: "crystal-chandelier-dome",
      nameEn: "Crystal Chandelier Dome",
      descriptionEn: "Tiered cut-glass chandelier",
      r2Key: "themes/dream-room/items/crystal-chandelier-dome.webp",
      imageBytes: new Uint8Array([5, 6, 7, 8]),
      mimeType: "image/webp",
    },
  ],
};

describe("SceneRenderEntitlementResolver & Policy", () => {
  const resolver = new DefaultSceneRenderEntitlementResolver();

  it("denies when disabled by host or provider unconfigured", async () => {
    const disabled = await resolver.resolve({
      env: { GOOGLE_GENERATIVE_AI_API_KEY: "test-key" },
      roomCode: "ABCD",
      hostPlayerId: "u-1",
      requestedEnabled: false,
      requestedPolicy: "duel_both_else_winner",
      playerCount: 2,
    });
    expect(disabled).toEqual({
      allowed: false,
      effectivePolicy: "off",
      maxRenders: 0,
      reason: "disabled_by_host",
    });

    const unconfigured = await resolver.resolve({
      env: {},
      roomCode: "ABCD",
      hostPlayerId: "u-1",
      requestedEnabled: true,
      requestedPolicy: "duel_both_else_winner",
      playerCount: 2,
    });
    expect(unconfigured).toEqual({
      allowed: false,
      effectivePolicy: "off",
      maxRenders: 0,
      reason: "provider_unconfigured",
    });
  });

  it("allows free Cloudflare Workers AI binding with zero external API keys", async () => {
    const decision = await resolver.resolve({
      env: { AI: { run: async () => ({ image: "" }) } },
      roomCode: "FREE",
      hostPlayerId: "u-1",
      requestedEnabled: true,
      requestedPolicy: "duel_both_else_winner",
      playerCount: 2,
    });
    expect(decision).toEqual({
      allowed: true,
      effectivePolicy: "duel_both_else_winner",
      maxRenders: 2,
    });
  });

  it("resolves fallback order 1. workers-ai -> 2. gemini -> 3. fal under auto", () => {
    const ai = { run: async () => ({ image: "" }) };
    expect(
      resolveProviderOrder({
        AI: ai,
        GOOGLE_GENERATIVE_AI_API_KEY: "gem",
        FAL_KEY: "fal",
        SCENE_RENDER_PROVIDER: "auto",
      }),
    ).toEqual(["workers-ai", "gemini", "fal"]);

    expect(
      resolveProviderOrder({
        AI: ai,
        GOOGLE_GENERATIVE_AI_API_KEY: "gem",
        FAL_KEY: "fal",
        SCENE_RENDER_PROVIDER: "gemini",
      }),
    ).toEqual(["gemini", "workers-ai", "fal"]);
  });

  it("grants 2 renders for 2P duels and 1 render for 3+ matches under duel_both_else_winner", async () => {
    const duel = await resolver.resolve({
      env: { FAL_KEY: "fal-secret" },
      roomCode: "DUEL",
      hostPlayerId: "u-1",
      requestedEnabled: true,
      requestedPolicy: "duel_both_else_winner",
      playerCount: 2,
    });
    expect(duel).toEqual({
      allowed: true,
      effectivePolicy: "duel_both_else_winner",
      maxRenders: 2,
    });

    const trio = await resolver.resolve({
      env: { FAL_KEY: "fal-secret" },
      roomCode: "TRIO",
      hostPlayerId: "u-1",
      requestedEnabled: true,
      requestedPolicy: "duel_both_else_winner",
      playerCount: 4,
    });
    expect(trio).toEqual({
      allowed: true,
      effectivePolicy: "duel_both_else_winner",
      maxRenders: 1,
    });
  });

  it("supports winner_only and top_k caps", async () => {
    const top2 = await resolver.resolve({
      env: { GOOGLE_GENERATIVE_AI_API_KEY: "gk" },
      roomCode: "TOPK",
      hostPlayerId: "u-1",
      requestedEnabled: true,
      requestedPolicy: "top_k",
      requestedTopK: 2,
      playerCount: 5,
    });
    expect(top2.maxRenders).toBe(2);
  });
});

describe("SceneRenderer Adapters", () => {
  it("round-trips base64 bytes cleanly and selects single or fallback renderer", () => {
    const raw = new Uint8Array([10, 20, 30, 255]);
    expect(base64ToBytes(bytesToBase64(raw))).toEqual(raw);
    expect(createSceneRenderer({})).toBeNull();
    expect(createSceneRenderer({ FAL_KEY: "f" })).toBeInstanceOf(
      FalFluxKontextRenderer,
    );
    expect(
      createSceneRenderer({
        GOOGLE_GENERATIVE_AI_API_KEY: "g",
        SCENE_RENDER_PROVIDER: "gemini",
      }),
    ).toBeInstanceOf(GeminiFlashImageRenderer);
    expect(
      createSceneRenderer({
        AI: { run: async () => ({ image: "" }) },
        GOOGLE_GENERATIVE_AI_API_KEY: "g",
        FAL_KEY: "f",
        SCENE_RENDER_PROVIDER: "auto",
      }),
    ).toBeInstanceOf(FallbackSceneRenderer);
  });

  it("renders via Workers AI flux-2-klein-4b single bg-ref multipart and falls back to t2i and flux-1-schnell", async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2]);
    expect(detectImageMime(pngBytes)).toBe("image/png");

    let capturedBodyText = "";
    let capturedPrompt = "";
    let capturedInput0Bytes: Uint8Array | null = null;
    const runSuccess = vi.fn(async (model: string, input: unknown) => {
      expect(model).toBe("@cf/black-forest-labs/flux-2-klein-4b");
      const mp = (
        input as { multipart?: { body: ReadableStream; contentType: string } }
      ).multipart;
      expect(mp?.body).toBeDefined();
      expect(mp?.contentType).toBeDefined();
      if (mp) {
        const clone = new Response(mp.body, {
          headers: { "content-type": mp.contentType },
        });
        const fd = await clone.formData();
        capturedPrompt = String(fd.get("prompt") ?? "");
        const f0 = fd.get("input_image_0");
        if (f0 instanceof File) {
          capturedInput0Bytes = new Uint8Array(await f0.arrayBuffer());
        }
        expect(fd.get("input_image_1")).toBeNull();
        expect(fd.get("input_image_2")).toBeNull();
        expect(fd.get("input_image_3")).toBeNull();
        capturedBodyText = `has0=${f0 !== null}`;
      }
      return { image: bytesToBase64(pngBytes) };
    });

    const refBytes = new Uint8Array([9, 9, 9, 9]);
    const primaryOnly = new WorkersAiFluxRenderer({ ai: { run: runSuccess } });
    const res1 = await primaryOnly.renderComposite({
      ...SAMPLE_REQ,
      baseSceneRefBytes: refBytes,
      baseSceneRefMime: "image/webp",
    });
    expect(res1.imageBytes).toEqual(pngBytes);
    expect(res1.contentType).toBe("image/png");
    expect(res1.modelUsed).toBe("@cf/black-forest-labs/flux-2-klein-4b:bg-ref");
    expect(capturedBodyText).toBe("has0=true");
    expect(capturedInput0Bytes).toEqual(refBytes);
    expect(capturedPrompt).toContain("image 0");
    expect(capturedPrompt).toContain("Crystal Chandelier Dome");
    expect(runSuccess).toHaveBeenCalledTimes(1);

    const t2iPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 7, 8]);
    let t2iCall = 0;
    const runT2iFallback = vi.fn(async () => {
      t2iCall += 1;
      if (t2iCall === 1) throw new Error("bg-ref failed");
      return { image: bytesToBase64(t2iPng) };
    });
    const withT2i = new WorkersAiFluxRenderer({ ai: { run: runT2iFallback } });
    const resT2i = await withT2i.renderComposite(SAMPLE_REQ);
    expect(resT2i.modelUsed).toBe("@cf/black-forest-labs/flux-2-klein-4b:t2i");
    expect(runT2iFallback).toHaveBeenCalledTimes(2);

    const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const runFallback = vi.fn(async (model: string) => {
      if (model === "@cf/black-forest-labs/flux-2-klein-4b") {
        throw new Error("Input image exceeds 512px");
      }
      return { image: bytesToBase64(jpgBytes) };
    });

    const withSchnell = new WorkersAiFluxRenderer({ ai: { run: runFallback } });
    const res2 = await withSchnell.renderComposite(SAMPLE_REQ);
    expect(res2.imageBytes).toEqual(jpgBytes);
    expect(res2.contentType).toBe("image/jpeg");
    expect(res2.modelUsed).toBe("@cf/black-forest-labs/flux-1-schnell");
    expect(runFallback).toHaveBeenCalledTimes(3);
  });

  it("builds positive-only FLUX.2 prompts for base-scene edit and pizza-craft", () => {
    const general = buildBaseSceneEditPrompt(SAMPLE_REQ);
    expect(general).toContain("Edit image 0");
    expect(general).toContain(
      "Crystal Chandelier Dome (Tiered cut-glass chandelier)",
    );
    expect(general).not.toMatch(/\b(Do NOT|never|sticker|cutout)\b/i);

    const pizzaPrompt = buildBaseSceneEditPrompt({
      ...SAMPLE_REQ,
      themeSlug: "pizza-craft",
      themeTitleEn: "Pizza Craft: Stone Oven Atelier",
      items: [
        {
          slug: "san-marzano-tomato-sauce",
          nameEn: "San Marzano Tomato Sauce",
          descriptionEn: "Velvety sweet crushed San Marzano tomato sauce",
          r2Key: "themes/pizza-craft/items/san-marzano-tomato-sauce.webp",
        },
        {
          slug: "burrata-orb",
          nameEn: "Creamy Burrata",
          descriptionEn: "Fresh creamy burrata torn over hot crust",
          r2Key: "themes/pizza-craft/items/burrata-orb.webp",
        },
      ],
    });
    expect(pizzaPrompt).toContain("Edit image 0");
    expect(pizzaPrompt).toContain(
      "freshly baked, blistered wood-fired artisan pizza",
    );
    expect(pizzaPrompt).toContain("San Marzano Tomato Sauce");
    expect(pizzaPrompt).toContain("spread evenly over the dough");
    expect(pizzaPrompt).not.toMatch(/\b(Do NOT|never|sticker|cutout)\b/i);

    const t2iPizza = buildTextToImageScenePrompt({
      ...SAMPLE_REQ,
      themeSlug: "pizza-craft",
      themeTitleEn: "Pizza Craft",
    });
    expect(t2iPizza).toContain("wood-fired pizza");
    expect(t2iPizza).not.toMatch(/\bDo NOT\b/i);
  });

  it("executes 3-tier fallback chain 1. workers-ai -> 2. gemini -> 3. fal in order", async () => {
    const order: string[] = [];
    const expectedFal = new Uint8Array([9, 8, 7]);
    const renderer = createSceneRenderer(
      {
        AI: {
          run: async (model: string) => {
            order.push(model);
            throw new Error("Workers AI daily neurons exhausted");
          },
        },
        GOOGLE_GENERATIVE_AI_API_KEY: "gem-key",
        FAL_KEY: "fal-key",
        SCENE_RENDER_PROVIDER: "auto",
      },
      (async (url: string | URL | Request) => {
        const u = String(url);
        if (u.includes("generativelanguage.googleapis.com")) {
          order.push("gemini");
          return new Response("billing required", { status: 403 });
        }
        if (u.includes("fal.run")) {
          order.push("fal");
          return new Response(
            JSON.stringify({
              images: [
                {
                  url: "https://fal.media/result.webp",
                  content_type: "image/webp",
                },
              ],
            }),
            { status: 200 },
          );
        }
        return new Response(expectedFal, { status: 200 });
      }) as typeof fetch,
    );

    expect(renderer).not.toBeNull();
    const res = await renderer?.renderComposite(SAMPLE_REQ);
    expect(order).toEqual([
      "@cf/black-forest-labs/flux-2-klein-4b",
      "@cf/black-forest-labs/flux-2-klein-4b",
      "@cf/black-forest-labs/flux-1-schnell",
      "gemini",
      "fal",
    ]);
    expect(res?.imageBytes).toEqual(expectedFal);
    expect(res?.contentType).toBe("image/webp");
  });

  it("calls Gemini image endpoint and returns decoded image bytes", async () => {
    const expected = new Uint8Array([99, 100, 101]);
    const mockFetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      inlineData: {
                        mimeType: "image/png",
                        data: bytesToBase64(expected),
                      },
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );

    const renderer = new GeminiFlashImageRenderer({
      apiKey: "test-gem",
      fetchFn: mockFetch as typeof fetch,
    });
    const res = await renderer.renderComposite(SAMPLE_REQ);
    expect(res.imageBytes).toEqual(expected);
    expect(res.contentType).toBe("image/png");
    expect(res.modelUsed).toBe("gemini-2.5-flash-image");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("calls Fal Kontext endpoint with R2 URLs and downloads rendered WebP", async () => {
    const expected = new Uint8Array([77, 88, 99]);
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            images: [
              { url: "https://fal.media/out.webp", content_type: "image/webp" },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(expected, { status: 200 }));

    const renderer = new FalFluxKontextRenderer({
      apiKey: "fal-key",
      fetchFn: mockFetch as typeof fetch,
    });
    const res = await renderer.renderComposite(SAMPLE_REQ);
    expect(res.imageBytes).toEqual(expected);
    expect(res.contentType).toBe("image/webp");
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});
