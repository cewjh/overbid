---
name: cf-do-rules
description: Cloudflare Durable Objects, PartyServer hibernation, single-alarm SQLite scheduler, and Workers OTLP tracing rules for overbid.
---

# Cloudflare Durable Objects & Workers Rules

1. **Zero `setTimeout` / `setInterval` in Durable Objects:**
   - Open JS timers prevent WebSocket hibernation and cause continuous duration billing.
   - Always schedule `TURN_TIMEOUT`, `BOT_ACTION`, `RECONNECT_GRACE`, and `ROOM_IDLE_TTL` via `AlarmScheduler` (`scheduled_events` SQLite table + `syncNextAlarm()`).
2. **Single-Alarm Safety:**
   - Never call `ctx.storage.setAlarm()` outside `AlarmScheduler.syncNextAlarm()`.
   - `onAlarm()` must be strictly idempotent and consume due events transactionally before executing handlers.
3. **Compact SQLite Snapshot:**
   - Persist room state in a single `room_state (id = 1)` row rather than high-churn normalized tables or extra indexes.
4. **LLM Judge Resilience & Langfuse OTLP:**
   - Wrap AI Gateway `fullStream` in `try/catch`; emit `judge_reset` before switching to Workers AI fallback, and fall back to deterministic `baseValue` scoring on total outage.
   - Flush Langfuse OTLP traces strictly via `this.ctx.waitUntil(...)` with direct `fetch` and `x-langfuse-ingestion-version: 4` inside a fail-open `try/catch`.
5. **D1 Migrations Before Deploy:**
   - Always apply `wrangler d1 migrations apply overbid-db --remote` before `wrangler deploy`.
