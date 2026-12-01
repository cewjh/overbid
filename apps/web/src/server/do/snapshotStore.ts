/**
 * Compact single-row JSON snapshot store in DO Embedded SQLite.
 * Minimizes row-write billing and avoids secondary index churn.
 */
export class SnapshotStore {
  private initialized = false;

  constructor(private readonly storage: DurableObjectStorage) {}

  ensureSchema(): void {
    if (this.initialized) return;
    this.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS room_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        snapshot_json TEXT NOT NULL,
        updated_at_ms INTEGER NOT NULL
      );
    `);
    this.initialized = true;
  }

  load<T>(): T | null {
    this.ensureSchema();
    const rows = this.storage.sql
      .exec<{ snapshot_json: string }>(
        "SELECT snapshot_json FROM room_state WHERE id = 1",
      )
      .toArray();
    const row = rows[0];
    if (!row) return null;
    return JSON.parse(row.snapshot_json) as T;
  }

  save<T>(snapshot: T, nowMs = Date.now()): void {
    this.ensureSchema();
    const serialized = JSON.stringify(snapshot);
    this.storage.sql.exec(
      `INSERT INTO room_state (id, snapshot_json, updated_at_ms)
       VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         snapshot_json = excluded.snapshot_json,
         updated_at_ms = excluded.updated_at_ms`,
      serialized,
      Math.floor(nowMs),
    );
  }

  clear(): void {
    this.ensureSchema();
    this.storage.sql.exec("DELETE FROM room_state WHERE id = 1");
  }
}
