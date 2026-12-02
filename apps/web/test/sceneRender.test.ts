import { describe, expect, it, vi } from "vitest";
import { FalFluxKontextRenderer } from "../src/server/scene/falAdapter.js";
import { GeminiFlashImageRenderer } from "../src/server/scene/geminiAdapter.js";
import { DefaultSceneRenderEntitlementResolver } from "../src/server/scene/policy.js";
import {
  base64ToBytes,
  bytesToBase64,
  createSceneRenderer,
  type SceneCompositionRequest,
} from "../src/server/scene/renderer.js";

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
  it("round-trips base64 bytes cleanly and selects configured provider", () => {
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
    expect(res.modelUsed).toBe("gemini-3.1-flash-image");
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
