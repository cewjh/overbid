import {
  env,
  runDurableObjectAlarm,
  runInDurableObject,
  SELF,
} from "cloudflare:test";
import { beforeAll, describe, expect, it } from "vitest";
import initSql from "../drizzle/0000_init.sql?raw";
import {
  insertMatchResult,
  seedThemeManifest,
} from "../src/server/db/queries.js";
import { createFallbackTheme } from "../src/server/do/GameRoomDO.js";
import matchmakerSource from "../src/server/do/MatchmakerDO.ts?raw";
import type { MatchmakerDO } from "../src/server/index.js";

async function applyInitMigration(db: D1Database) {
  const statements = initSql
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const stmt of statements) {
    await db.prepare(stmt).run();
  }
}

describe("Hono API & MatchmakerDO", () => {
  beforeAll(async () => {
    await applyInitMigration(env.DB);
  });

  it("MatchmakerDO contains zero setTimeout or setInterval calls", () => {
    expect(matchmakerSource).not.toMatch(/\bsetTimeout\s*\(/);
    expect(matchmakerSource).not.toMatch(/\bsetInterval\s*\(/);
  });

  it("GET /api/health returns ok", async () => {
    const res = await SELF.fetch("http://localhost/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, service: "overbid" });
  });

  it("GET /api/themes returns seeded D1 themes", async () => {
    const theme = createFallbackTheme("pirate-ship");
    await seedThemeManifest(env.DB, theme, 1700000000000);

    const res = await SELF.fetch("http://localhost/api/themes");
    expect(res.status).toBe(200);
    const data = (await res.json()) as { themes: Array<{ slug: string }> };
    expect(data.themes.some((t) => t.slug === "pirate-ship")).toBe(true);
  });

  it("POST /api/rooms creates a room and rejects invalid payloads", async () => {
    const badRes = await SELF.fetch("http://localhost/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nickname: "", budget: 999 }),
    });
    expect(badRes.status).toBe(400);

    const res = await SELF.fetch("http://localhost/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nickname: "Semih",
        locale: "tr",
        themeSlug: "dream-room",
        budget: 50,
      }),
    });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { roomCode: string; roomUrl: string };
    expect(body.roomCode).toMatch(/^[A-Z0-9]{6}$/);
    expect(body.roomUrl).toBe(`/room/${body.roomCode}`);
  });

  it("MatchmakerDO pairs two humans immediately and bot-backfills solo player after 10s", async () => {
    // 1. Two humans in region "eu:en" pair immediately
    const j1 = await SELF.fetch("http://localhost/api/matchmaking/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        playerId: "h-1",
        nickname: "Alice",
        locale: "en",
        region: "eu",
      }),
    });
    const d1 = (await j1.json()) as { status: string; ticketId: string };
    expect(d1.status).toBe("queued");

    const j2 = await SELF.fetch("http://localhost/api/matchmaking/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        playerId: "h-2",
        nickname: "Bob",
        locale: "en",
        region: "eu",
      }),
    });
    const d2 = (await j2.json()) as {
      status: string;
      roomCode: string;
      roomUrl: string;
    };
    expect(d2.status).toBe("matched");
    expect(d2.roomCode).toHaveLength(6);

    const t1 = await SELF.fetch(
      `http://localhost/api/matchmaking/ticket/eu/en/${d1.ticketId}`,
    );
    const td1 = (await t1.json()) as { status: string; roomCode: string };
    expect(td1.status).toBe("matched");
    expect(td1.roomCode).toBe(d2.roomCode);

    // 2. Solo player in "na:tr" gets bot-backfilled after 10s alarm
    const solo = await SELF.fetch("http://localhost/api/matchmaking/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        playerId: "h-solo",
        nickname: "Can",
        locale: "tr",
        region: "na",
      }),
    });
    const soloData = (await solo.json()) as {
      status: string;
      ticketId: string;
    };
    expect(soloData.status).toBe("queued");

    const mmId = env.Matchmaker.idFromName("na:tr");
    const mmStub = env.Matchmaker.get(mmId) as DurableObjectStub<MatchmakerDO>;
    await runInDurableObject(mmStub, async (instance) => {
      instance.scheduler.advanceClockForTest(11_000);
    });
    const alarmRan = await runDurableObjectAlarm(mmStub);
    expect(alarmRan).toBe(true);

    const soloTicket = await SELF.fetch(
      `http://localhost/api/matchmaking/ticket/na/tr/${soloData.ticketId}`,
    );
    const soloTicketJson = (await soloTicket.json()) as {
      status: string;
      roomCode: string;
    };
    expect(soloTicketJson.status).toBe("matched");
    expect(soloTicketJson.roomCode).toHaveLength(6);
  });

  it("GET /api/matches/:id returns saved match or 404", async () => {
    const missing = await SELF.fetch(
      "http://localhost/api/matches/does-not-exist",
    );
    expect(missing.status).toBe(404);

    await insertMatchResult(env.DB, {
      id: "match-123",
      roomCode: "ABCD12",
      themeId: "theme-dream-room",
      lang: "en",
      budget: 30,
      playerCount: 2,
      botCount: 1,
      resultSnapshotJson: JSON.stringify({ players: [] }),
      verdictJson: JSON.stringify({ winner_id: "p1" }),
      judgeModel: "gemini-2.5-flash-lite",
      durationMs: 1200,
      createdAt: 1700000000000,
    });

    const found = await SELF.fetch("http://localhost/api/matches/match-123");
    expect(found.status).toBe(200);
    const json = (await found.json()) as { id: string; roomCode: string };
    expect(json.id).toBe("match-123");
    expect(json.roomCode).toBe("ABCD12");
  });
});
