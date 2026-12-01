import { env, runInDurableObject } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import schedulerSource from "../src/server/do/scheduler.ts?raw";
import snapshotSource from "../src/server/do/snapshotStore.ts?raw";
import type { GameRoomDO } from "../src/server/index.js";

describe("DO scheduler and snapshotStore", () => {
  it("contains zero setTimeout or setInterval calls in DO modules", () => {
    for (const source of [schedulerSource, snapshotSource]) {
      expect(source).not.toMatch(/\bsetTimeout\s*\(/);
      expect(source).not.toMatch(/\bsetInterval\s*\(/);
    }
  });

  it("schedules multiple events, syncs earliest single alarm, and consumes idempotently", async () => {
    const id = env.GameRoom.idFromName("sched-test-1");
    const stub = env.GameRoom.get(id) as DurableObjectStub<GameRoomDO>;

    await runInDurableObject(stub, async (instance, state) => {
      const baseNow = instance.scheduler.now();
      await instance.scheduler.scheduleEvent(
        "ev-late",
        "ROOM_IDLE_TTL",
        baseNow + 60_000,
        { room: "ABCD" },
      );
      await instance.scheduler.scheduleEvent(
        "ev-soon",
        "TURN_TIMEOUT",
        baseNow + 500,
        { round: 1 },
      );
      await instance.scheduler.scheduleEvent(
        "ev-mid",
        "BOT_ACTION",
        baseNow + 5_000,
        { bot: "p2" },
      );

      expect(await state.storage.getAlarm()).toBe(Math.floor(baseNow + 500));
      expect(instance.scheduler.listEvents()).toHaveLength(3);

      // Consume due events at baseNow + 600 -> only ev-soon is consumed
      const due = instance.scheduler.consumeDueEvents(baseNow + 600);
      expect(due.map((e) => e.id)).toEqual(["ev-soon"]);

      // Idempotent second consume at same timestamp returns empty
      expect(instance.scheduler.consumeDueEvents(baseNow + 600)).toEqual([]);

      await instance.scheduler.syncNextAlarm();
      const remaining = instance.scheduler.listEvents();
      expect(remaining.map((e) => e.id)).toEqual(["ev-mid", "ev-late"]);
      expect(await state.storage.getAlarm()).toBe(remaining[0]?.dueAtMs);

      await instance.scheduler.cancelEventsByKind("BOT_ACTION");
      expect(instance.scheduler.listEvents().map((e) => e.id)).toEqual([
        "ev-late",
      ]);
      expect(await state.storage.getAlarm()).toBe(Math.floor(baseNow + 60_000));

      await instance.scheduler.cancelEvent("ev-late");
      expect(instance.scheduler.listEvents()).toHaveLength(0);
      expect(await state.storage.getAlarm()).toBeNull();
    });
  });

  it("persists and overwrites compact single-row room_state snapshot", async () => {
    const id = env.GameRoom.idFromName("snap-test-1");
    const stub = env.GameRoom.get(id) as DurableObjectStub<GameRoomDO>;

    await runInDurableObject(stub, async (instance, state) => {
      expect(instance.snapshots.load()).toBeNull();
      instance.snapshots.save({ phase: "LOBBY", count: 1 }, 1000);
      instance.snapshots.save({ phase: "ROUND_ACTIVE", count: 2 }, 2000);

      expect(
        instance.snapshots.load<{ phase: string; count: number }>(),
      ).toEqual({
        phase: "ROUND_ACTIVE",
        count: 2,
      });

      const rowCount = state.storage.sql
        .exec<{ c: number }>("SELECT COUNT(*) AS c FROM room_state")
        .one().c;
      expect(rowCount).toBe(1);

      instance.snapshots.clear();
      expect(instance.snapshots.load()).toBeNull();
    });
  });
});
