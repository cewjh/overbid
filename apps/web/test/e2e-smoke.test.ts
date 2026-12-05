import { env, SELF } from "cloudflare:test";
import { beforeAll, describe, expect, it } from "vitest";
import initSql from "../drizzle/0000_init.sql?raw";
import { seedThemeManifest } from "../src/server/db/queries.js";
import { createFallbackTheme } from "../src/server/do/GameRoomDO.js";

async function applyInitMigration(db: D1Database) {
  const statements = initSql
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const stmt of statements) {
    await db.prepare(stmt).run();
  }
}

describe("Overbid E2E HTTP & DO smoke", () => {
  beforeAll(async () => {
    await applyInitMigration(env.DB);
    await seedThemeManifest(
      env.DB,
      createFallbackTheme("dream-room"),
      1700000000000,
    );
    await seedThemeManifest(
      env.DB,
      createFallbackTheme("pirate-ship"),
      1700000000000,
    );
    await seedThemeManifest(
      env.DB,
      createFallbackTheme("zombie-crew"),
      1700000000000,
    );
    await seedThemeManifest(
      env.DB,
      createFallbackTheme("pizza-craft"),
      1700000000000,
    );
    await seedThemeManifest(
      env.DB,
      createFallbackTheme("car-garage"),
      1700000000000,
    );
    await seedThemeManifest(
      env.DB,
      createFallbackTheme("desert-island"),
      1700000000000,
    );
  });

  it("serves all 6 seeded themes and provisions a WebSocket-ready room", async () => {
    const healthRes = await SELF.fetch("http://localhost/api/health");
    expect(healthRes.status).toBe(200);
    expect(await healthRes.json()).toEqual({ ok: true, service: "overbid" });

    const themesRes = await SELF.fetch("http://localhost/api/themes");
    expect(themesRes.status).toBe(200);
    const themesData = (await themesRes.json()) as {
      themes: Array<{ slug: string; layoutMode: string; bgR2Key: string }>;
    };
    const slugs = themesData.themes.map((t) => t.slug);
    expect(slugs).toEqual(
      expect.arrayContaining([
        "dream-room",
        "pirate-ship",
        "zombie-crew",
        "pizza-craft",
        "car-garage",
        "desert-island",
      ]),
    );

    const createRes = await SELF.fetch("http://localhost/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nickname: "SmokeHost",
        themeSlug: "zombie-crew",
        budget: 50,
        locale: "tr",
      }),
    });
    expect(createRes.status).toBe(201);
    const { roomCode } = (await createRes.json()) as { roomCode: string };
    expect(roomCode).toMatch(/^[A-Z0-9]{6}$/);

    const wsRes = await SELF.fetch(
      `http://localhost/parties/game-room/${roomCode}`,
      {
        headers: { Upgrade: "websocket" },
      },
    );
    expect(wsRes.status).toBe(101);
    expect(wsRes.webSocket).toBeTruthy();
    wsRes.webSocket?.accept();
    wsRes.webSocket?.close();
  });
});
