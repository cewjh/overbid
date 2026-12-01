import { CreateRoomSchema, QuickMatchJoinSchema } from "@overbid/game-core";
import { Hono } from "hono";
import { routePartykitRequest } from "partyserver";
import { getActiveThemesWithItems, getMatchById } from "./db/queries.js";
import { createFallbackTheme, GameRoomDO } from "./do/GameRoomDO.js";
import { generateRoomCode, MatchmakerDO } from "./do/MatchmakerDO.js";

export { GameRoomDO, MatchmakerDO };

const app = new Hono<{ Bindings: Env }>();

app.get("/api/health", (c) => {
  return c.json({ ok: true, service: "overbid" });
});

app.get("/api/themes", async (c) => {
  const themes = await getActiveThemesWithItems(c.env.DB);
  return c.json({
    themes: themes.length > 0 ? themes : [createFallbackTheme("dream-room")],
  });
});

app.post("/api/rooms", async (c) => {
  const raw = await c.req.json().catch(() => null);
  const parsed = CreateRoomSchema.safeParse(raw);
  if (!parsed.success) {
    return c.json({ error: parsed.error.flatten() }, 400);
  }

  const roomCode = generateRoomCode(6);
  const id = c.env.GameRoom.idFromName(roomCode);
  const stub = c.env.GameRoom.get(id);
  await stub.fetch("http://do/init", {
    method: "POST",
    body: JSON.stringify({
      roomCode,
      themeSlug: parsed.data.themeSlug,
      budget: parsed.data.budget,
      lang: parsed.data.locale,
    }),
  });

  return c.json(
    {
      roomCode,
      roomUrl: `/room/${roomCode}`,
    },
    201,
  );
});

app.post("/api/matchmaking/join", async (c) => {
  const raw = await c.req.json().catch(() => null);
  const parsed = QuickMatchJoinSchema.safeParse(raw);
  if (!parsed.success) {
    return c.json({ error: parsed.error.flatten() }, 400);
  }

  const shardKey = `${parsed.data.region}:${parsed.data.locale}`;
  const id = c.env.Matchmaker.idFromName(shardKey);
  const stub = c.env.Matchmaker.get(id);

  const res = await stub.fetch("http://mm/join", {
    method: "POST",
    body: JSON.stringify({
      playerId: parsed.data.playerId,
      nickname: parsed.data.nickname,
      locale: parsed.data.locale,
    }),
  });
  const payload = await res.json();
  return c.json(payload, res.status as 200);
});

app.get("/api/matchmaking/ticket/:region/:lang/:ticketId", async (c) => {
  const { region, lang, ticketId } = c.req.param();
  const id = c.env.Matchmaker.idFromName(`${region}:${lang}`);
  const stub = c.env.Matchmaker.get(id);
  const res = await stub.fetch(
    `http://mm/ticket/${encodeURIComponent(ticketId)}`,
  );
  const payload = await res.json();
  return c.json(payload, res.status as 200 | 404);
});

app.get("/api/matches/:id", async (c) => {
  const match = await getMatchById(c.env.DB, c.req.param("id"));
  if (!match) {
    return c.json({ error: "Match not found" }, 404);
  }
  return c.json({
    id: match.id,
    roomCode: match.roomCode,
    themeId: match.themeId,
    lang: match.lang,
    budget: match.budget,
    playerCount: match.playerCount,
    botCount: match.botCount,
    judgeModel: match.judgeModel,
    durationMs: match.durationMs,
    createdAt: match.createdAt,
    snapshot: JSON.parse(match.resultSnapshotJson) as unknown,
    verdict: JSON.parse(match.verdictJson) as unknown,
  });
});

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/parties/")) {
      const partyRes = await routePartykitRequest(request, env);
      if (partyRes) return partyRes;
    }

    if (url.pathname.startsWith("/api/")) {
      return app.fetch(request, env, ctx);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not Found", { status: 404 });
  },
};
