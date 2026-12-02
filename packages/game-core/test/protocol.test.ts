import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  C2SMessageSchema,
  CreateRoomSchema,
  DEFAULT_AI_SCENE_SETTINGS,
  JudgeVerdictSchema,
  QuickMatchJoinSchema,
  resolveSceneRenderTargets,
  S2CMessageSchema,
} from "../src/index.js";
import type { PlayerState } from "../src/types.js";

describe("packages/game-core pure boundary", () => {
  it("has zero Cloudflare, PartyServer, React, DOM, or network imports", () => {
    const srcDir = join(import.meta.dirname, "..", "src");
    const files = readdirSync(srcDir).filter((f) => f.endsWith(".ts"));
    expect(files.length).toBeGreaterThan(0);

    const forbiddenPatterns = [
      /from\s+["']cloudflare:/,
      /from\s+["']partyserver/,
      /from\s+["']react/,
      /\bwindow\b/,
      /\bdocument\b/,
      /\bfetch\s*\(/,
    ];

    for (const file of files) {
      const content = readFileSync(join(srcDir, file), "utf8");
      for (const pattern of forbiddenPatterns) {
        expect(
          content,
          `${file} matched forbidden pattern ${pattern}`,
        ).not.toMatch(pattern);
      }
    }
  });
});

describe("JudgeVerdictSchema", () => {
  it("keeps roast and commentary strictly before rankings and winner_id", () => {
    const keys = Object.keys(JudgeVerdictSchema.shape);
    expect(keys).toEqual([
      "contestant_roasts",
      "overall_commentary",
      "rankings",
      "winner_id",
    ]);
  });

  it("validates a compliant verdict payload", () => {
    const parsed = JudgeVerdictSchema.parse({
      contestant_roasts: [
        {
          slot_id: "p1",
          roast: "Spent half the budget on a velvet beanbag.",
          best_buy: "Neon Lamp",
          worst_overpay: "Velvet Beanbag",
        },
        {
          slot_id: "p2",
          roast: "Hoarded cash until the lights went out.",
          best_buy: "Oak Desk",
          worst_overpay: "Plastic Plant",
        },
      ],
      overall_commentary: "Two chaos shoppers entered, one left with debt.",
      rankings: [
        { slot_id: "p1", score_0_to_100: 84, rank: 1 },
        { slot_id: "p2", score_0_to_100: 61, rank: 2 },
      ],
      winner_id: "p1",
    });
    expect(parsed.winner_id).toBe("p1");
  });
});

describe("C2S / S2C / HTTP Zod schemas", () => {
  it("accepts valid C2S messages and rejects oversized chat", () => {
    expect(
      C2SMessageSchema.parse({
        type: "bid",
        roundIndex: 0,
        amount: 12,
      }),
    ).toEqual({ type: "bid", roundIndex: 0, amount: 12 });

    expect(() =>
      C2SMessageSchema.parse({
        type: "chat",
        text: "x".repeat(201),
      }),
    ).toThrow();
  });

  it("validates HTTP room creation and quick match payloads", () => {
    expect(
      CreateRoomSchema.parse({
        nickname: "Kaan",
        locale: "tr",
        themeSlug: "dream-room",
        budget: 50,
      }).budget,
    ).toBe(50);

    expect(
      QuickMatchJoinSchema.parse({
        playerId: "u-1",
        nickname: "Alex",
      }).region,
    ).toBe("global");
  });

  it("validates S2C judge_reset and taunt_event", () => {
    expect(
      S2CMessageSchema.parse({
        type: "judge_reset",
        reason: "stream_error_fallback",
      }),
    ).toEqual({ type: "judge_reset", reason: "stream_error_fallback" });

    expect(
      S2CMessageSchema.parse({
        type: "taunt_event",
        id: "t-1",
        playerId: "p-1",
        tauntId: "trap_alert",
        ts: 1700000000000,
      }),
    ).toMatchObject({ type: "taunt_event", tauntId: "trap_alert" });

    expect(
      S2CMessageSchema.parse({
        type: "scene_render_update",
        playerId: "p-1",
        status: "ready",
        r2Key: "matches/m1/scene-p-1.png",
        modelUsed: "gemini-3.1-flash-image",
      }),
    ).toMatchObject({ type: "scene_render_update", status: "ready" });
  });
});

function stubPlayer(id: string, itemCount: number): PlayerState {
  return {
    id,
    seatIndex: Number(id.slice(-1)) || 0,
    kind: "human",
    nickname: id,
    locale: "en",
    connected: true,
    isHost: id === "u-0",
    cash: 10,
    totalSpent: 20,
    ownedItems: Array.from({ length: itemCount }, (_, i) => ({
      item: {
        id: `it-${i}`,
        slug: `it-${i}`,
        name: { tr: "A", en: "A" },
        desc: { tr: "B", en: "B" },
        baseValue: 50,
        slotKey: null,
        sceneX: 10,
        sceneY: 10,
        sceneW: 10,
        zIndex: 1,
        synergyTags: [],
        antiSynergyTags: [],
        trapScore: 0,
        botLines: {
          onWin: { tr: [], en: [] },
          onOverpay: { tr: [], en: [] },
          onPass: { tr: [], en: [] },
        },
        r2Key: "x.webp",
      },
      paidPrice: 5,
      roundIndex: i,
    })),
    replacedItems: [],
    slotsUsed: itemCount,
    maxSlots: 5,
  };
}

describe("resolveSceneRenderTargets", () => {
  const players3 = [
    stubPlayer("u-0", 2),
    stubPlayer("u-1", 3),
    stubPlayer("u-2", 0),
  ];
  const slotMapping = { p1: "u-1", p2: "u-0", p3: "u-2" };
  const rankings = [
    { slot_id: "p1", rank: 1 },
    { slot_id: "p2", rank: 2 },
    { slot_id: "p3", rank: 3 },
  ];

  it("renders both players on 2-player duels and winner-only on 3+ matches under duel_both_else_winner", () => {
    const duel = resolveSceneRenderTargets({
      players: players3.slice(0, 2),
      rankings: rankings.slice(0, 2),
      slotMapping,
      policy: "duel_both_else_winner",
    });
    expect(duel.map((p) => p.id)).toEqual(["u-1", "u-0"]);

    const trio = resolveSceneRenderTargets({
      players: players3,
      rankings,
      slotMapping,
      policy: "duel_both_else_winner",
    });
    expect(trio.map((p) => p.id)).toEqual(["u-1"]);
  });

  it("respects off, top_k, all, maxRenders caps and skips zero-item players", () => {
    expect(
      resolveSceneRenderTargets({
        players: players3,
        rankings,
        slotMapping,
        policy: "off",
      }),
    ).toEqual([]);

    expect(
      resolveSceneRenderTargets({
        players: players3,
        rankings,
        slotMapping,
        policy: "all",
      }).map((p) => p.id),
    ).toEqual(["u-1", "u-0"]);

    expect(
      resolveSceneRenderTargets({
        players: players3,
        rankings,
        slotMapping,
        policy: "top_k",
        topK: 3,
        maxRenders: 1,
      }).map((p) => p.id),
    ).toEqual(["u-1"]);
  });

  it("defaults AI scene policy to top_k (first 2 players across 2P and 3+ matches)", () => {
    expect(DEFAULT_AI_SCENE_SETTINGS).toEqual({
      enabled: false,
      policy: "top_k",
      topK: 2,
    });

    const players4 = [
      stubPlayer("u-0", 2),
      stubPlayer("u-1", 3),
      stubPlayer("u-2", 1),
      stubPlayer("u-3", 0),
    ];
    const map4 = { p1: "u-2", p2: "u-0", p3: "u-1", p4: "u-3" };
    const rank4 = [
      { slot_id: "p1", rank: 1 },
      { slot_id: "p2", rank: 2 },
      { slot_id: "p3", rank: 3 },
      { slot_id: "p4", rank: 4 },
    ];

    expect(
      resolveSceneRenderTargets({
        players: players4.slice(0, 2),
        rankings: [
          { slot_id: "p2", rank: 1 },
          { slot_id: "p3", rank: 2 },
        ],
        slotMapping: map4,
        policy: DEFAULT_AI_SCENE_SETTINGS.policy,
        topK: DEFAULT_AI_SCENE_SETTINGS.topK,
      }).map((p) => p.id),
    ).toEqual(["u-0", "u-1"]);

    expect(
      resolveSceneRenderTargets({
        players: players4,
        rankings: rank4,
        slotMapping: map4,
        policy: DEFAULT_AI_SCENE_SETTINGS.policy,
        topK: DEFAULT_AI_SCENE_SETTINGS.topK,
      }).map((p) => p.id),
    ).toEqual(["u-2", "u-0"]);
  });

  it("parses auto_claims_resolved S2C message payload", () => {
    const parsed = S2CMessageSchema.parse({
      type: "auto_claims_resolved",
      winnerId: "u-0",
      reason: "others_slots_full",
      startingCash: 25,
      startingSlotsUsed: 1,
      maxSlots: 4,
      claims: [
        {
          roundIndex: 4,
          price: 1,
          item: {
            id: "it-1",
            slug: "lamp",
            name: { tr: "Lamba", en: "Lamp" },
            desc: { tr: "Açıklama", en: "Description" },
            baseValue: 20,
            slotKey: null,
            sceneX: 50,
            sceneY: 50,
            sceneW: 20,
            zIndex: 1,
            synergyTags: ["warm"],
            antiSynergyTags: [],
            trapScore: 10,
            botLines: {
              onWin: { tr: ["ok"], en: ["ok"] },
              onOverpay: { tr: ["oh"], en: ["oh"] },
              onPass: { tr: ["pass"], en: ["pass"] },
            },
            r2Key: "themes/dream-room/items/lamp.webp",
          },
        },
      ],
    });
    expect(parsed.type).toBe("auto_claims_resolved");
  });
});
