import {
  env,
  runDurableObjectAlarm,
  runInDurableObject,
} from "cloudflare:test";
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

  it("schedules multiple events, fires earliest via single alarm, and consumes idempotently", async () => {
    const id = env.GameRoom.idFromName("sched-test-1");
    const stub = env.GameRoom.get(id) as DurableObjectStub<GameRoomDO>;

    let baseNow = 0;
    await runInDurableObject(stub, async (instance, state) => {
      baseNow = instance.scheduler.now();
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

      const alarm = await state.storage.getAlarm();
      expect(alarm).toBe(Math.floor(baseNow + 500));
      expect(instance.scheduler.listEvents()).toHaveLength(3);

      // Advance logical clock past ev-soon without touching ev-mid (+5s)
      instance.scheduler.advanceClockForTest(600);
    });

    const ran = await runDurableObjectAlarm(stub);
    expect(ran).toBe(true);

    await runInDurableObject(stub, async (instance, state) => {
      const remaining = instance.scheduler.listEvents();
      expect(remaining.map((e) => e.id)).toEqual(["ev-mid", "ev-late"]);
      const nextAlarm = await state.storage.getAlarm();
      expect(nextAlarm).toBe(remaining[0]?.dueAtMs);

      const snapshot = instance.snapshots.load<{ handledIds: string[] }>();
      expect(snapshot?.handledIds).toEqual(["ev-soon"]);

      await instance.scheduler.cancelEventsByKind("BOT_ACTION");
      expect(instance.scheduler.listEvents().map((e) => e.id)).toEqual([
        "ev-late",
      ]);

      expect(instance.scheduler.consumeDueEvents(baseNow)).toEqual([]);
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
