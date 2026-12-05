# INVARIANTS — Non-Negotiable Rules

These rules apply across every phase and commit. Anything that can be enforced mechanically belongs in pre-commit hooks, boundary tests, or CI.

## 1. Security & Secret Hygiene

- Never commit API keys, tokens, `.dev.vars`, `.env*`, or `*.key` files to the repository (public repo: `cewjh/overbid`).
- Every commit must pass the pre-commit secret pattern check (including `AQ\.`, `AIza`, `sk-`, `sk-lf-`).
- Live Google AI Studio keys belong strictly in local `.dev.vars` (gitignored), Cloudflare Secrets (`wrangler secret put`), or Cloudflare AI Gateway BYOK.
- Never expose `CLOUDFLARE_API_TOKEN` or deployment secrets to untrusted fork pull requests on the public repository (`deploy.yml` runs strictly on `push` to `main` / `workflow_dispatch`).
- LLM Judge prompts MUST NEVER receive raw user-entered nicknames, room names, or free-chat text. Always pass anonymized slot IDs (`p1..pN`) and static D1 item metadata, and map `{{p1}}..{{pN}}` placeholders back to display names only on the server/client.

## 2. Server Authority & Pure Core Boundary

- `GameRoomDO` + `packages/game-core` are the sole authority for turn order, timers, bids, cash balances, slot occupancy, and match termination. Client countdowns and UI bid validations are UX hints only.
- `packages/game-core` MUST have zero imports from Cloudflare (`cloudflare:*`, `partyserver`), React, DOM/Window APIs, or network clients so Vitest runs deterministically in milliseconds.

## 3. Durable Objects & Hibernation Discipline

- NEVER call `setTimeout` or `setInterval` inside any Durable Object (`GameRoomDO`, `MatchmakerDO`); open timers prevent WebSocket hibernation and cause runaway duration billing.
- Schedule all timed work (`TURN_TIMEOUT`, `BOT_ACTION`, `RECONNECT_GRACE`, `ROOM_IDLE_TTL`) in DO Embedded SQLite (`scheduled_events`) and drive it via the single system alarm (`ctx.storage.setAlarm`).
- `alarm()` handlers MUST be strictly idempotent (at-least-once delivery semantics).
- Keep DO SQLite writes compact (single JSON snapshot row + minimal `scheduled_events` table without secondary index bloat) and keep account-level Cloudflare Spending Limits enabled.

## 4. LLM Judge Fairness & Resilience

- Always Fisher-Yates shuffle the contestant array before serializing the LLM Judge prompt so `p1` is not systematically assigned to the host (positional bias mitigation).
- Always place `contestant_roasts` and `overall_commentary` BEFORE `rankings` and `winner_id` in the Zod output schema so the score and winner are anchored to the written reasoning.
- Handle mid-stream AI Gateway failures inside `GameRoomDO` by catching stream errors, emitting `judge_reset`, and falling back to the backup model (or `baseValue` sum emergency verdict if all providers fail).
- Emit Langfuse observability traces in Workers/DO strictly via non-blocking `ctx.waitUntil(...)` + direct OTLP HTTP `fetch` (zero `@opentelemetry/sdk-node` polyfills) inside a fail-open `try/catch` so telemetry outages never delay or break match completion.

## 5. Visual Assets & Canvas Export Integrity

- Generate all MVP theme and item/character visuals via the copyright-free internal `image-generator` + `rembg`/WebP pipeline with a unified per-theme art style (never scrape or mix third-party internet images).
- Serve all R2 theme/item WebP assets with explicit CORS headers (`Access-Control-Allow-Origin`) and load them with `crossOrigin = "anonymous"` in the Canvas result-card compositor.
- NEVER use `html2canvas` or `html-to-image` for result card PNG exports; render directly on HTML5 Canvas from the shared `%` coordinate + `z_index` manifest.
- NEVER use `ctx.filter` for Canvas shadows; use Safari-compatible Canvas `shadowBlur` (`shadowOffsetX` offscreen sprite) so Safari/iOS renders soft shadows consistently.
- Every 2.5D scene engine or theme config change must pass the deterministic `evaluateSceneQuality` unit/regression gate (Tier 1) and `sceneQualityGate` registry sweep (Tier 2).

## 6. Harness & Plan Hygiene

- Root `AGENTS.md` MUST stay `< 150 lines`; `docs/NOW.md` MUST stay `< 60 lines` and `< 5 KB`.
- Active plans in `docs/plans/active/` must remain 100% self-contained (zero backward chat references).

## 7. CI/CD & Deployment Discipline

- Always apply remote D1 migrations (`wrangler d1 migrations apply ... --remote`) BEFORE running `wrangler deploy`.
- Production deploys MUST serialize with `concurrency: { group: deploy-production, cancel-in-progress: false }`.
- Never deploy to production unless Biome, `tsc`, unit/DO tests, and `vite build` pass.
