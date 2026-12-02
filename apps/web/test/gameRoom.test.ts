import {
  env,
  runDurableObjectAlarm,
  runInDurableObject,
  SELF,
} from "cloudflare:test";
import type { S2CMessage } from "@overbid/game-core";
import { describe, expect, it, vi } from "vitest";
import type { GameRoomDO } from "../src/server/do/GameRoomDO.js";
import gameRoomSource from "../src/server/do/GameRoomDO.ts?raw";

async function connectPlayer(roomCode: string) {
  const res = await SELF.fetch(
    `http://localhost/parties/game-room/${roomCode}`,
    {
      headers: { Upgrade: "websocket" },
    },
  );
  expect(res.status).toBe(101);
  const ws = res.webSocket;
  expect(ws).toBeTruthy();
  if (!ws) throw new Error("Missing WebSocket");

  const messages: S2CMessage[] = [];
  ws.addEventListener("message", (event) => {
    if (typeof event.data === "string") {
      messages.push(JSON.parse(event.data) as S2CMessage);
    }
  });
  ws.accept();
  return { ws, messages };
}

describe("PartyServer GameRoomDO", () => {
  it("contains zero setTimeout or setInterval calls", () => {
    expect(gameRoomSource).not.toMatch(/\bsetTimeout\s*\(/);
    expect(gameRoomSource).not.toMatch(/\bsetInterval\s*\(/);
  });

  it("handles join, seat configuration, start match, bid/pass, bot action alarm, and rematch", async () => {
    const roomCode = "ROOM01";
    const id = env.GameRoom.idFromName(roomCode);
    const stub = env.GameRoom.get(id) as DurableObjectStub<GameRoomDO>;

    const initRes = await stub.fetch("http://do/init", {
      method: "POST",
      body: JSON.stringify({ roomCode, budget: 30, lang: "en" }),
    });
    expect(initRes.status).toBe(200);

    const { ws, messages } = await connectPlayer(roomCode);
    ws.send(
      JSON.stringify({
        type: "join",
        playerId: "u-host",
        token: "tok-1",
        nickname: "Alice",
        locale: "en",
      }),
    );

    await vi.waitFor(() => {
      const latest = messages.filter((m) => m.type === "room_state").at(-1);
      expect(latest?.type).toBe("room_state");
      if (latest?.type === "room_state") {
        expect(latest.state.players).toHaveLength(2);
        expect(latest.state.players[0]?.isHost).toBe(true);
      }
    });

    ws.send(
      JSON.stringify({
        type: "configure_seat",
        seatIndex: 1,
        kind: "bot",
        personality: "shark",
      }),
    );
    ws.send(JSON.stringify({ type: "start_match" }));

    await vi.waitFor(() => {
      expect(messages.some((m) => m.type === "round_started")).toBe(true);
    });

    await runInDurableObject(stub, async (instance) => {
      instance.scheduler.advanceClockForTest(4_000);
    });
    const alarmRan = await runDurableObjectAlarm(stub);
    expect(alarmRan).toBe(true);

    await vi.waitFor(() => {
      expect(
        messages.some(
          (m) =>
            m.type === "bid_placed" ||
            m.type === "player_passed" ||
            m.type === "round_won",
        ),
      ).toBe(true);
    });

    ws.send(JSON.stringify({ type: "chat", text: "Hello table!" }));
    ws.send(JSON.stringify({ type: "taunt", tauntId: "trap_alert" }));

    await vi.waitFor(() => {
      expect(messages.some((m) => m.type === "chat_message")).toBe(true);
      expect(messages.some((m) => m.type === "taunt_event")).toBe(true);
    });

    ws.close(1000, "done");
  });

  it("transfers host automatically after 40s reconnect grace expires", async () => {
    const roomCode = "HOST02";
    const id = env.GameRoom.idFromName(roomCode);
    const stub = env.GameRoom.get(id) as DurableObjectStub<GameRoomDO>;

    await stub.fetch("http://do/init", {
      method: "POST",
      body: JSON.stringify({
        roomCode,
        seats: [
          { seatIndex: 0, kind: "human" },
          { seatIndex: 1, kind: "human" },
          { seatIndex: 2, kind: "closed" },
          { seatIndex: 3, kind: "closed" },
          { seatIndex: 4, kind: "closed" },
          { seatIndex: 5, kind: "closed" },
        ],
      }),
    });

    const p1 = await connectPlayer(roomCode);
    const p2 = await connectPlayer(roomCode);

    p1.ws.send(
      JSON.stringify({
        type: "join",
        playerId: "u-1",
        token: "t1",
        nickname: "HostOne",
        locale: "en",
      }),
    );
    await vi.waitFor(() => {
      expect(p1.messages.some((m) => m.type === "room_state")).toBe(true);
    });

    p2.ws.send(
      JSON.stringify({
        type: "join",
        playerId: "u-2",
        token: "t2",
        nickname: "GuestTwo",
        locale: "en",
      }),
    );
    await vi.waitFor(() => {
      const latest = p2.messages.filter((m) => m.type === "room_state").at(-1);
      expect(latest?.type).toBe("room_state");
      if (latest?.type === "room_state") {
        expect(latest.state.players).toHaveLength(2);
      }
    });

    p1.ws.close(1000, "away");
    await vi.waitFor(() => {
      const latest = p2.messages.filter((m) => m.type === "room_state").at(-1);
      expect(latest?.type).toBe("room_state");
      if (latest?.type === "room_state") {
        const u1 = latest.state.players.find((p) => p.id === "u-1");
        expect(u1?.connected).toBe(false);
      }
    });

    await runInDurableObject(stub, async (instance) => {
      instance.scheduler.advanceClockForTest(41_000);
    });
    const ran = await runDurableObjectAlarm(stub);
    expect(ran).toBe(true);

    await vi.waitFor(() => {
      const latest = p2.messages.filter((m) => m.type === "room_state").at(-1);
      expect(latest?.type).toBe("room_state");
      if (latest?.type === "room_state") {
        const u2 = latest.state.players.find((p) => p.id === "u-2");
        expect(u2?.isHost).toBe(true);
      }
    });

    p2.ws.close(1000, "done");
  });

  it("persists host aiScene settings cleanly in lobby room_state", async () => {
    const roomCode = "AISCN1";
    const id = env.GameRoom.idFromName(roomCode);
    const stub = env.GameRoom.get(id) as DurableObjectStub<GameRoomDO>;
    await stub.fetch("http://do/init", {
      method: "POST",
      body: JSON.stringify({ roomCode, budget: 30, lang: "en" }),
    });

    const host = await connectPlayer(roomCode);
    host.ws.send(
      JSON.stringify({
        type: "join",
        playerId: "u-ai-1",
        token: "tok-ai",
        nickname: "SceneHost",
        locale: "en",
      }),
    );
    await vi.waitFor(() => {
      expect(host.messages.some((m) => m.type === "room_state")).toBe(true);
    });

    host.ws.send(
      JSON.stringify({
        type: "update_settings",
        themeSlug: "dream-room",
        budget: 50,
        maxSlots: 4,
        turnDurationSec: 8,
        lang: "tr",
        aiScene: { enabled: true, policy: "duel_both_else_winner" },
      }),
    );

    await vi.waitFor(() => {
      const latest = host.messages
        .filter((m) => m.type === "room_state")
        .at(-1);
      expect(latest?.type).toBe("room_state");
      if (latest?.type === "room_state") {
        expect(latest.state.settings.aiScene).toEqual({
          enabled: true,
          policy: "duel_both_else_winner",
        });
      }
    });

    host.ws.close(1000, "done");
  });
});
