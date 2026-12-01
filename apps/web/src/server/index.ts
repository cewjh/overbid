import { DurableObject } from "cloudflare:workers";
import { AlarmScheduler } from "./do/scheduler.js";
import { SnapshotStore } from "./do/snapshotStore.js";

export class GameRoomDO extends DurableObject<Env> {
  readonly scheduler: AlarmScheduler;
  readonly snapshots: SnapshotStore;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.scheduler = new AlarmScheduler(ctx.storage);
    this.snapshots = new SnapshotStore(ctx.storage);
  }

  override async fetch(): Promise<Response> {
    return new Response("GameRoomDO stub", { status: 200 });
  }

  override async alarm(): Promise<void> {
    const events = this.scheduler.consumeDueEvents(this.scheduler.now());
    if (events.length > 0) {
      const existing = this.snapshots.load<{ handledIds: string[] }>() ?? {
        handledIds: [],
      };
      this.snapshots.save({
        handledIds: [...existing.handledIds, ...events.map((e) => e.id)],
      });
    }
    await this.scheduler.syncNextAlarm();
  }
}

export class MatchmakerDO extends DurableObject<Env> {
  override async fetch(): Promise<Response> {
    return new Response("MatchmakerDO stub", { status: 200 });
  }
}

export default {
  async fetch(): Promise<Response> {
    return new Response("ok", { status: 200 });
  },
};
