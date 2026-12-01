export type ScheduledEventKind =
  | "TURN_TIMEOUT"
  | "BOT_ACTION"
  | "RECONNECT_GRACE"
  | "ROOM_IDLE_TTL"
  | "MATCHMAKER_BACKFILL";

export interface ScheduledEventRow {
  id: string;
  kind: ScheduledEventKind;
  due_at_ms: number;
  payload_json: string | null;
}

export interface ScheduledEvent<TPayload = unknown> {
  id: string;
  kind: ScheduledEventKind;
  dueAtMs: number;
  payload: TPayload;
}

/**
 * Single-alarm Durable Object scheduler backed by DO Embedded SQLite.
 * Never uses setTimeout or setInterval so WebSocket hibernation remains intact.
 */
export class AlarmScheduler {
  private initialized = false;
  private clockOffsetMs = 0;

  constructor(private readonly storage: DurableObjectStorage) {}

  now(): number {
    return Date.now() + this.clockOffsetMs;
  }

  /** Test-only deterministic clock advance; never used in production runtime. */
  advanceClockForTest(deltaMs: number): void {
    this.clockOffsetMs += deltaMs;
  }

  ensureSchema(): void {
    if (this.initialized) return;
    this.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS scheduled_events (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        due_at_ms INTEGER NOT NULL,
        payload_json TEXT
      );
    `);
    this.initialized = true;
  }

  async scheduleEvent(
    id: string,
    kind: ScheduledEventKind,
    dueAtMs: number,
    payload?: unknown,
  ): Promise<void> {
    this.ensureSchema();
    const payloadJson = payload === undefined ? null : JSON.stringify(payload);
    this.storage.sql.exec(
      `INSERT INTO scheduled_events (id, kind, due_at_ms, payload_json)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         kind = excluded.kind,
         due_at_ms = excluded.due_at_ms,
         payload_json = excluded.payload_json`,
      id,
      kind,
      Math.floor(dueAtMs),
      payloadJson,
    );
    await this.syncNextAlarm();
  }

  async cancelEvent(id: string): Promise<void> {
    this.ensureSchema();
    this.storage.sql.exec("DELETE FROM scheduled_events WHERE id = ?", id);
    await this.syncNextAlarm();
  }

  async cancelEventsByKind(kind: ScheduledEventKind): Promise<void> {
    this.ensureSchema();
    this.storage.sql.exec("DELETE FROM scheduled_events WHERE kind = ?", kind);
    await this.syncNextAlarm();
  }

  consumeDueEvents(nowMs: number): ScheduledEvent[] {
    this.ensureSchema();
    const cutoff = Math.floor(nowMs);
    const rows = this.storage.sql
      .exec<{
        id: string;
        kind: string;
        due_at_ms: number;
        payload_json: string | null;
      }>(
        "SELECT id, kind, due_at_ms, payload_json FROM scheduled_events WHERE due_at_ms <= ? ORDER BY due_at_ms ASC, id ASC",
        cutoff,
      )
      .toArray();

    if (rows.length === 0) {
      return [];
    }

    this.storage.sql.exec(
      "DELETE FROM scheduled_events WHERE due_at_ms <= ?",
      cutoff,
    );

    return rows.map((row) => ({
      id: row.id,
      kind: row.kind as ScheduledEventKind,
      dueAtMs: row.due_at_ms,
      payload: row.payload_json
        ? (JSON.parse(row.payload_json) as unknown)
        : null,
    }));
  }

  listEvents(): ScheduledEvent[] {
    this.ensureSchema();
    const rows = this.storage.sql
      .exec<{
        id: string;
        kind: string;
        due_at_ms: number;
        payload_json: string | null;
      }>(
        "SELECT id, kind, due_at_ms, payload_json FROM scheduled_events ORDER BY due_at_ms ASC, id ASC",
      )
      .toArray();

    return rows.map((row) => ({
      id: row.id,
      kind: row.kind as ScheduledEventKind,
      dueAtMs: row.due_at_ms,
      payload: row.payload_json
        ? (JSON.parse(row.payload_json) as unknown)
        : null,
    }));
  }

  async syncNextAlarm(): Promise<number | null> {
    this.ensureSchema();
    const row = this.storage.sql
      .exec<{ min_due: number | null }>(
        "SELECT MIN(due_at_ms) AS min_due FROM scheduled_events",
      )
      .one();
    const minDue = row?.min_due ?? null;
    if (minDue !== null) {
      await this.storage.setAlarm(minDue);
      return minDue;
    }
    await this.storage.deleteAlarm();
    return null;
  }
}
