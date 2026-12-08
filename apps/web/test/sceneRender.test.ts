import { describe, expect, it, vi } from "vitest";
import { BREAKFAST_TABLE_CONFIG } from "../src/client/scene25d/breakfastConfig.js";
import { LAKESIDE_CAMP_CONFIG } from "../src/client/scene25d/lakesideCampConfig.js";
import {
  getLiveScene25DConfig,
  hasLiveScene25D,
} from "../src/client/scene25d/registry.js";
import { computeConfigPlacements } from "../src/client/scene25d/renderer.js";
import { sendSceneRenderTraceToLangfuse } from "../src/server/judge/langfuse.js";
import {
  FALLBACK_WORKERS_AI_MODEL,
  PRIMARY_GEMINI_MODEL,
} from "../src/server/judge/roastJudge.js";
import { FalFluxKontextRenderer } from "../src/server/scene/falAdapter.js";
import { GeminiFlashImageRenderer } from "../src/server/scene/geminiAdapter.js";
import {
  DefaultSceneRenderEntitlementResolver,
  resolveProviderOrder,
} from "../src/server/scene/policy.js";
import { directBaseSceneEditPrompt } from "../src/server/scene/promptDirector.js";
import {
  base64ToBytes,
  buildBaseSceneEditPrompt,
  buildTextToImageScenePrompt,
  bytesToBase64,
  cleanItemLabel,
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

    const customDirected =
      "Top the baked pizza in image 0 with crushed tomato sauce and melted mozzarella, warm oven glow.";
    const resDirected = await primaryOnly.renderComposite({
      ...SAMPLE_REQ,
      baseSceneRefBytes: refBytes,
      directedEditPrompt: customDirected,
    });
    expect(resDirected.modelUsed).toBe(
      "@cf/black-forest-labs/flux-2-klein-4b:bg-ref",
    );
    expect(resDirected.promptUsed).toBe(customDirected);
    expect(capturedPrompt).toBe(customDirected);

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

  it("cleans container labels and builds theme-agnostic action-first FLUX.2 prompts", () => {
    expect(cleanItemLabel("Osetra Caviar Tin")).toBe("Osetra Caviar");
    expect(cleanItemLabel("Chocolate Hazelnut Spread Jar")).toBe(
      "Chocolate Hazelnut Spread",
    );
    expect(cleanItemLabel("Ketchup & Mayo Squeeze Bottles")).toBe(
      "Ketchup & Mayo",
    );
    expect(cleanItemLabel("Mound of French Fries")).toBe("French Fries");
    expect(cleanItemLabel("Twin Brass Swivel Cannons")).toBe(
      "Twin Brass Swivel Cannons",
    );

    const general = buildBaseSceneEditPrompt({
      ...SAMPLE_REQ,
      items: [
        ...SAMPLE_REQ.items,
        {
          slug: "osetra-caviar-tin",
          nameEn: "Osetra Caviar Tin",
          descriptionEn: "Open caviar tin with mother-of-pearl spoon",
          r2Key: "themes/pizza-craft/items/osetra-caviar-tin.webp",
        },
      ],
    });
    expect(general.startsWith("Directly integrate ")).toBe(true);
    expect(general).toContain("image 0");
    expect(general).toContain("Crystal Chandelier Dome");
    expect(general).toContain("Osetra Caviar");
    expect(general).not.toContain("Tin");
    expect(general).not.toMatch(/\b(Do NOT|never|sticker|cutout)\b/i);

    const t2i = buildTextToImageScenePrompt({
      ...SAMPLE_REQ,
      themeDescEn: "Artisan stone-oven pizza studio",
    });
    expect(t2i).toContain("Crystal Chandelier Dome");
    expect(t2i).toContain("Artisan stone-oven pizza studio");
    expect(t2i).not.toMatch(/\bDo NOT\b/i);
  });

  it("directs scene prompt with Workers AI Gemma 4 26B first and falls back to Gemini 3.5 Flash-Lite", async () => {
    const empty = await directBaseSceneEditPrompt({
      env: {},
      req: { ...SAMPLE_REQ, items: [] },
    });
    expect(empty).toBeNull();

    const aiRunMock = vi.fn(async () => ({
      choices: [
        {
          message: {
            content:
              '"Place the tiered crystal chandelier in image 0 above the loft center with warm golden glow."',
          },
        },
      ],
    }));
    const gemmaViaBinding = await directBaseSceneEditPrompt({
      env: { AI: { run: aiRunMock } as unknown as Env["AI"] },
      req: SAMPLE_REQ,
    });
    expect(aiRunMock).toHaveBeenCalledWith(
      FALLBACK_WORKERS_AI_MODEL,
      expect.objectContaining({
        max_tokens: 180,
        temperature: 0.3,
        chat_template_kwargs: { enable_thinking: false },
      }),
    );
    expect(gemmaViaBinding).toEqual({
      prompt:
        "Place the tiered crystal chandelier in image 0 above the loft center with warm golden glow.",
      directorModel: FALLBACK_WORKERS_AI_MODEL,
    });

    const gemmaResult = await directBaseSceneEditPrompt({
      env: {},
      req: SAMPLE_REQ,
      workersAiRunner: async (_sys, user) => {
        expect(user).toContain("Crystal Chandelier Dome");
        expect(user).not.toContain("Tiered cut-glass chandelier");
        return '"Hang a gleaming tiered crystal chandelier above the center of the loft room, warm golden light."';
      },
    });
    expect(gemmaResult).toEqual({
      prompt:
        "In image 0, Hang a gleaming tiered crystal chandelier above the center of the loft room, warm golden light.",
      directorModel: FALLBACK_WORKERS_AI_MODEL,
    });

    const geminiFallback = await directBaseSceneEditPrompt({
      env: {},
      req: SAMPLE_REQ,
      workersAiRunner: async () => {
        throw new Error("Workers AI transient error");
      },
      geminiRunner: async () =>
        "Top the wood-fired pizza crust in image 0 with bubbling mozzarella and basil leaves, warm oven light.",
    });
    expect(geminiFallback).toEqual({
      prompt:
        "Top the wood-fired pizza crust in image 0 with bubbling mozzarella and basil leaves, warm oven light.",
      directorModel: PRIMARY_GEMINI_MODEL,
    });

    const bothFailed = await directBaseSceneEditPrompt({
      env: {},
      req: SAMPLE_REQ,
      workersAiRunner: async () => "too short",
      geminiRunner: async () => {
        throw new Error("Gemini down");
      },
    });
    expect(bothFailed).toBeNull();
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

  it("exports scene prompt director and image render spans to Langfuse under roomCode session and fails open", async () => {
    const missingKeys = await sendSceneRenderTraceToLangfuse(
      {},
      {
        roomCode: "ROOM1",
        matchId: "match-1",
        themeSlug: "zombie-crew",
        themeTitleEn: "Zombie Crew",
        playerId: "p-1",
        itemNames: ["Backpack Napalm Flamethrower"],
        directorModel: FALLBACK_WORKERS_AI_MODEL,
        directorLatencyMs: 250,
        directedPrompt: "Place a backpack napalm flamethrower in image 0.",
        renderModel: "@cf/black-forest-labs/flux-2-klein-4b:bg-ref",
        renderLatencyMs: 1400,
        renderPrompt: "Place a backpack napalm flamethrower in image 0.",
        imageR2Key: "matches/match-1/scene-p-1.png",
        imageUrl: "https://assets.example/matches/match-1/scene-p-1.png",
        contentType: "image/png",
        imageByteLength: 12345,
      },
    );
    expect(missingKeys).toBe(false);

    let postedUrl = "";
    let postedHeaders: Record<string, string> = {};
    let postedBody: Record<string, unknown> = {};
    const okFetch = vi.fn(
      async (url: string | URL | Request, init?: RequestInit) => {
        postedUrl = String(url);
        postedHeaders = (init?.headers ?? {}) as Record<string, string>;
        postedBody = JSON.parse(String(init?.body ?? "{}")) as Record<
          string,
          unknown
        >;
        return new Response("", { status: 200 });
      },
    );

    const ok = await sendSceneRenderTraceToLangfuse(
      {
        LANGFUSE_BASE_URL: "https://cloud.langfuse.com/",
        LANGFUSE_PUBLIC_KEY: "pk-test",
        LANGFUSE_SECRET_KEY: "sk-test",
      },
      {
        roomCode: "ROOM1",
        matchId: "match-1",
        themeSlug: "zombie-crew",
        themeTitleEn: "Zombie Crew",
        playerId: "p-1",
        itemNames: ["Backpack Napalm Flamethrower", "Michelin Campfire Chef"],
        directorModel: FALLBACK_WORKERS_AI_MODEL,
        directorLatencyMs: 250,
        directedPrompt:
          "In image 0, add a chef cooking over a campfire on the left and a flamethrower resting on the right.",
        renderModel: "@cf/black-forest-labs/flux-2-klein-4b:bg-ref",
        renderLatencyMs: 1400,
        renderPrompt:
          "In image 0, add a chef cooking over a campfire on the left and a flamethrower resting on the right.",
        imageR2Key: "matches/match-1/scene-p-1.png",
        imageUrl: "https://assets.example/matches/match-1/scene-p-1.png",
        contentType: "image/png",
        imageByteLength: 12345,
      },
      okFetch as typeof fetch,
    );

    expect(ok).toBe(true);
    expect(postedUrl).toBe(
      "https://cloud.langfuse.com/api/public/otel/v1/traces",
    );
    expect(postedHeaders["x-langfuse-ingestion-version"]).toBe("4");

    const spans = (
      postedBody as {
        resourceSpans: Array<{
          scopeSpans: Array<{
            spans: Array<{
              traceId: string;
              name: string;
              attributes: Array<{ key: string; value: Record<string, string> }>;
            }>;
          }>;
        }>;
      }
    ).resourceSpans[0]?.scopeSpans[0]?.spans;
    expect(spans).toHaveLength(2);
    expect(spans?.[0]?.traceId).toBe(spans?.[1]?.traceId);
    expect(spans?.[0]?.name).toBe("overbid.scene.prompt_director");
    expect(spans?.[1]?.name).toBe("overbid.scene.image_render");

    const attrMap = (spanIndex: number) =>
      Object.fromEntries(
        (spans?.[spanIndex]?.attributes ?? []).map((a) => [
          a.key,
          a.value.stringValue ?? a.value.intValue,
        ]),
      );

    expect(attrMap(0)["langfuse.session.id"]).toBe("ROOM1");
    expect(attrMap(0)["gen_ai.request.model"]).toBe(FALLBACK_WORKERS_AI_MODEL);
    expect(attrMap(0)["langfuse.observation.output"]).toContain("campfire");

    expect(attrMap(1)["langfuse.session.id"]).toBe("ROOM1");
    expect(attrMap(1)["gen_ai.request.model"]).toBe(
      "@cf/black-forest-labs/flux-2-klein-4b:bg-ref",
    );
    expect(attrMap(1)["langfuse.observation.output"]).toBe(
      "https://assets.example/matches/match-1/scene-p-1.png",
    );

    const failFetch = vi.fn(async () => {
      throw new Error("network down");
    });
    const failRes = await sendSceneRenderTraceToLangfuse(
      {
        LANGFUSE_PUBLIC_KEY: "pk-test",
        LANGFUSE_SECRET_KEY: "sk-test",
      },
      {
        roomCode: "ROOM1",
        matchId: "match-1",
        themeSlug: "zombie-crew",
        themeTitleEn: "Zombie Crew",
        playerId: "p-1",
        itemNames: [],
        directorModel: "deterministic-fallback",
        directorLatencyMs: 0,
        renderModel: "failed",
        renderLatencyMs: 100,
        renderPrompt: "fallback prompt",
        errorMessage: "AI failed",
      },
      failFetch as typeof fetch,
    );
    expect(failRes).toBe(false);
  });
});

function isPointInQuad(
  x: number,
  y: number,
  quad: {
    topLeft: { x: number; y: number };
    topRight: { x: number; y: number };
    bottomRight: { x: number; y: number };
    bottomLeft: { x: number; y: number };
  },
): boolean {
  const poly = [quad.topLeft, quad.topRight, quad.bottomRight, quad.bottomLeft];
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const pi = poly[i];
    const pj = poly[j];
    if (!pi || !pj) continue;
    const intersect =
      pi.y > y !== pj.y > y &&
      x < ((pj.x - pi.x) * (y - pi.y)) / (pj.y - pi.y + 1e-12) + pi.x;
    if (intersect) inside = !inside;
  }
  return inside;
}

describe("LiveScene25D Multi-Zone Registry & Config Placements", () => {
  it("registers both breakfast-table and lakeside-camp without cross-interference", () => {
    expect(hasLiveScene25D("breakfast-table")).toBe(true);
    expect(hasLiveScene25D("lakeside-camp")).toBe(true);
    expect(getLiveScene25DConfig("breakfast-table")).toBe(
      BREAKFAST_TABLE_CONFIG,
    );
    expect(getLiveScene25DConfig("lakeside-camp")).toBe(LAKESIDE_CAMP_CONFIG);
  });

  it("isolates lakeside-camp shore_ground vs lake_water zones and sorts global zIndex", () => {
    const placed = computeConfigPlacements(
      [
        { id: "camp-1", slug: "canvas-aframe-tent" },
        { id: "camp-2", slug: "stone-ring-campfire" },
        { id: "camp-3", slug: "folding-director-chair" },
        { id: "camp-4", slug: "enamel-coffee-kettle" },
        { id: "lake-1", slug: "cedar-wood-canoe" },
        { id: "lake-2", slug: "pink-flamingo-pool-float" },
      ],
      LAKESIDE_CAMP_CONFIG,
      "lakeside-test",
    );

    expect(placed).toHaveLength(6);
    const shoreQuad = LAKESIDE_CAMP_CONFIG.zones?.shore_ground?.tableQuad;
    const lakeQuad = LAKESIDE_CAMP_CONFIG.zones?.lake_water?.tableQuad;
    expect(shoreQuad).toBeDefined();
    expect(lakeQuad).toBeDefined();
    if (!shoreQuad || !lakeQuad) return;

    for (const p of placed) {
      if (p.id.startsWith("lake-")) {
        expect(p.zone).toBe("lake_water");
        expect(isPointInQuad(p.x, p.y, lakeQuad)).toBe(true);
      } else {
        expect(p.zone).toBe("shore_ground");
        expect(isPointInQuad(p.x, p.y, shoreQuad)).toBe(true);
      }
    }
    expect(placed.map((p) => p.zIndex)).toEqual([10, 11, 12, 13, 14, 15]);
  });
});
