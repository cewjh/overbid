import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  C2SMessageSchema,
  CreateRoomSchema,
  JudgeVerdictSchema,
  QuickMatchJoinSchema,
  S2CMessageSchema,
} from "../src/protocol.js";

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
  });
});
