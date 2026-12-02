import { DurableObject } from "cloudflare:workers";
import type { BotPersonality, Locale, SeatConfig } from "@overbid/game-core";
import { AlarmScheduler } from "./scheduler.js";

const BACKFILL_DELAY_MS = 10_000;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const BOT_PERSONALITIES: readonly BotPersonality[] = [
  "shark",
  "accountant",
  "bluffer",
];

function pickRandomBotPersonality(): BotPersonality {
  return (
    BOT_PERSONALITIES[Math.floor(Math.random() * BOT_PERSONALITIES.length)] ??
    "accountant"
  );
}

export function generateRoomCode(length = 6): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let code = "";
  for (let i = 0; i < length; i += 1) {
    const b = bytes[i] ?? 0;
    code += CODE_ALPHABET[b % CODE_ALPHABET.length] ?? "A";
  }
  return code;
}

export class MatchmakerDO extends DurableObject<Env> {
  readonly scheduler: AlarmScheduler;
  private initialized = false;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.scheduler = new AlarmScheduler(ctx.storage);
  }

  private ensureSchema(): void {
    if (this.initialized) return;
    this.scheduler.ensureSchema();
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS mm_queue (
        player_id TEXT PRIMARY KEY,
        nickname TEXT NOT NULL,
        locale TEXT NOT NULL,
        ticket_id TEXT NOT NULL,
        joined_at_ms INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS mm_tickets (
        ticket_id TEXT PRIMARY KEY,
        status TEXT NOT NULL,
        room_code TEXT,
        room_url TEXT,
        updated_at_ms INTEGER NOT NULL
      );
    `);
    this.initialized = true;
  }

  private async provisionRoom(
    lang: Locale,
    seats: SeatConfig[],
  ): Promise<{ roomCode: string; roomUrl: string }> {
    const roomCode = generateRoomCode(6);
    const id = this.env.GameRoom.idFromName(roomCode);
    const stub = this.env.GameRoom.get(id);
    await stub.fetch("http://do/init", {
      method: "POST",
      body: JSON.stringify({
        roomCode,
        themeSlug: "dream-room",
        budget: 30,
        lang,
        seats,
      }),
    });
    return { roomCode, roomUrl: `/room/${roomCode}` };
  }

  override async fetch(request: Request): Promise<Response> {
    this.ensureSchema();
    const url = new URL(request.url);

    if (request.method === "POST" && url.pathname.endsWith("/join")) {
      const body = (await request.json()) as {
        playerId: string;
        nickname: string;
        locale: Locale;
      };
      const now = this.scheduler.now();

      // Check if this player already has an open ticket
      const existingQueue = this.ctx.storage.sql
        .exec<{ ticket_id: string }>(
          "SELECT ticket_id FROM mm_queue WHERE player_id = ?",
          body.playerId,
        )
        .toArray()[0];
      if (existingQueue) {
        return Response.json({
          status: "queued",
          ticketId: existingQueue.ticket_id,
        });
      }

      // Check if another player is waiting to pair immediately
      const waiting = this.ctx.storage.sql
        .exec<{
          player_id: string;
          nickname: string;
          locale: string;
          ticket_id: string;
        }>(
          "SELECT player_id, nickname, locale, ticket_id FROM mm_queue WHERE player_id != ? ORDER BY joined_at_ms ASC LIMIT 1",
          body.playerId,
        )
        .toArray()[0];

      const ticketId = crypto.randomUUID();
      if (waiting) {
        const room = await this.provisionRoom(body.locale, [
          { seatIndex: 0, kind: "human" },
          { seatIndex: 1, kind: "human" },
          {
            seatIndex: 2,
            kind: "bot",
            personality: pickRandomBotPersonality(),
          },
          { seatIndex: 3, kind: "closed" },
          { seatIndex: 4, kind: "closed" },
          { seatIndex: 5, kind: "closed" },
        ]);

        this.ctx.storage.sql.exec(
          "DELETE FROM mm_queue WHERE player_id = ?",
          waiting.player_id,
        );
        this.ctx.storage.sql.exec(
          `UPDATE mm_tickets SET status = 'matched', room_code = ?, room_url = ?, updated_at_ms = ? WHERE ticket_id = ?`,
          room.roomCode,
          room.roomUrl,
          now,
          waiting.ticket_id,
        );
        this.ctx.storage.sql.exec(
          `INSERT INTO mm_tickets (ticket_id, status, room_code, room_url, updated_at_ms)
           VALUES (?, 'matched', ?, ?, ?)`,
          ticketId,
          room.roomCode,
          room.roomUrl,
          now,
        );

        await this.scheduler.cancelEvent(`backfill-${waiting.ticket_id}`);
        return Response.json({
          status: "matched",
          ticketId,
          roomCode: room.roomCode,
          roomUrl: room.roomUrl,
        });
      }

      this.ctx.storage.sql.exec(
        `INSERT INTO mm_queue (player_id, nickname, locale, ticket_id, joined_at_ms)
         VALUES (?, ?, ?, ?, ?)`,
        body.playerId,
        body.nickname,
        body.locale,
        ticketId,
        now,
      );
      this.ctx.storage.sql.exec(
        `INSERT INTO mm_tickets (ticket_id, status, room_code, room_url, updated_at_ms)
         VALUES (?, 'queued', NULL, NULL, ?)`,
        ticketId,
        now,
      );
      await this.scheduler.scheduleEvent(
        `backfill-${ticketId}`,
        "MATCHMAKER_BACKFILL",
        now + BACKFILL_DELAY_MS,
        { ticketId, playerId: body.playerId, locale: body.locale },
      );

      return Response.json({ status: "queued", ticketId });
    }

    if (request.method === "GET" && url.pathname.includes("/ticket/")) {
      const ticketId = url.pathname.split("/ticket/").pop() ?? "";
      const row = this.ctx.storage.sql
        .exec<{
          ticket_id: string;
          status: string;
          room_code: string | null;
          room_url: string | null;
        }>(
          "SELECT ticket_id, status, room_code, room_url FROM mm_tickets WHERE ticket_id = ?",
          ticketId,
        )
        .toArray()[0];
      if (!row) {
        return Response.json({ error: "Ticket not found" }, { status: 404 });
      }
      return Response.json({
        ticketId: row.ticket_id,
        status: row.status,
        roomCode: row.room_code,
        roomUrl: row.room_url,
      });
    }

    return new Response("Not Found", { status: 404 });
  }

  override async alarm(): Promise<void> {
    this.ensureSchema();
    const now = this.scheduler.now();
    const due = this.scheduler.consumeDueEvents(now);

    for (const ev of due) {
      if (ev.kind !== "MATCHMAKER_BACKFILL") continue;
      const payload = ev.payload as {
        ticketId: string;
        playerId: string;
        locale: Locale;
      } | null;
      if (!payload) continue;

      const stillWaiting = this.ctx.storage.sql
        .exec<{ player_id: string }>(
          "SELECT player_id FROM mm_queue WHERE ticket_id = ?",
          payload.ticketId,
        )
        .toArray()[0];
      if (!stillWaiting) continue;

      const room = await this.provisionRoom(payload.locale, [
        { seatIndex: 0, kind: "human" },
        { seatIndex: 1, kind: "bot", personality: pickRandomBotPersonality() },
        { seatIndex: 2, kind: "bot", personality: pickRandomBotPersonality() },
        { seatIndex: 3, kind: "closed" },
        { seatIndex: 4, kind: "closed" },
        { seatIndex: 5, kind: "closed" },
      ]);

      this.ctx.storage.sql.exec(
        "DELETE FROM mm_queue WHERE ticket_id = ?",
        payload.ticketId,
      );
      this.ctx.storage.sql.exec(
        `UPDATE mm_tickets SET status = 'matched', room_code = ?, room_url = ?, updated_at_ms = ? WHERE ticket_id = ?`,
        room.roomCode,
        room.roomUrl,
        now,
        payload.ticketId,
      );
    }

    await this.scheduler.syncNextAlarm();
  }
}
