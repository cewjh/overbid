# Architecture — `overbid`

`overbid` is a real-time, 2–6 player online auction party game where players compete with a shared budget to assemble themed visual collections (scenes or lineups) before an AI Roast Judge streams the final verdict.

---

## 1. System Topology

```mermaid
flowchart LR
  Client["React 19 SPA (Browser)"]
  Edge["CF Worker (Static Assets + Hono API)"]
  Match["MatchmakerDO (Sharded by region:lang)"]
  Room["GameRoomDO (PartyServer + SQLite + Single Alarm)"]
  D1["Cloudflare D1 (Themes, Items, Matches)"]
  R2["Cloudflare R2 + CDN (CORS WebP Assets)"]
  AIGW["Cloudflare AI Gateway"]
  Gemini["Gemini Flash-Lite (Primary)"]
  WAI["Workers AI (Fallback)"]

  Client -->|"HTTPS / SPA / REST"| Edge
  Client <-->|"WSS (PartySocket)"| Room
  Client -->|"GET WebP (crossOrigin)"| R2
  Edge -->|"Create / Lookup"| Match
  Edge -->|"Route /parties/*"| Room
  Edge <-->|"Drizzle ORM"| D1
  Match -->|"Spawn Bot Backfill"| Room
  Room <-->|"Seed Items / Persist Result"| D1
  Room -->|"streamText + Output.object"| AIGW
  AIGW --> Gemini
  AIGW -.->|"Pre-stream Fallback"| WAI
```

---

## 2. Monorepo Directory Layout (`pnpm workspaces`)

```text
overbid/
├── package.json                  # Workspace scripts, Biome, Vitest
├── pnpm-workspace.yaml           # packages/*, apps/*
├── biome.json                    # Formatter + Linter config
├── AGENTS.md                     # Minimal root harness (<150 lines)
├── .agents/skills/               # Targeted on-demand agent skills
├── .githooks/                    # POSIX pre-commit (secret scan + biome + core tests) + commit-msg
├── .github/workflows/
│   ├── ci.yml                    # Tiered PR CI
│   ├── deploy.yml                # main -> D1 migrations -> Cloudflare Workers auto-deploy
│   └── llm-evals.yml             # Path-filtered DeepEval + Langfuse CI suite
├── docs/
│   ├── NOW.md                    # Workspace pointer (<60 lines, <5 KB)
│   ├── ARCHITECTURE.md           # This file
│   ├── INVARIANTS.md             # Non-negotiable system & security rules
│   ├── backlog.md                # Deferred post-MVP features
│   ├── platform-notes.md         # Future Capacitor (iOS/Android) & Steam (Electron) checklists
│   └── plans/
│       ├── active/               # Zero-history executable plans
│       └── archive/              # Completed plans
├── packages/
│   └── game-core/                # Pure TypeScript (ZERO CF, React, DOM, or network imports)
│       ├── package.json
│       └── src/
│           ├── types.ts          # Core domain types & constants
│           ├── protocol.ts       # Shared Zod C2S / S2C WebSocket & HTTP schemas
│           ├── engine.ts         # Turn-based auction state machine + Fisher-Yates deck
│           ├── bot.ts            # Normalized Utility AI + 3 personalities
│           ├── i18n.ts           # Typed i18n key registry (TR + EN)
│           └── index.ts
├── apps/
│   └── web/                      # Unified SPA + Cloudflare Worker (@cloudflare/vite-plugin)
│       ├── package.json
│       ├── vite.config.ts        # React + Tailwind v4 + cloudflare()
│       ├── wrangler.jsonc        # Workers Static Assets, D1, R2, DO SQLite migrations, AI binding
│       ├── drizzle.config.ts
│       ├── drizzle/              # D1 SQL migrations
│       └── src/
│           ├── client/           # React 19 SPA
│           │   ├── main.tsx
│           │   ├── App.tsx
│           │   ├── store/        # Zustand game + WS + audio store
│           │   ├── platform/     # PlatformAdapter interface + WebPlatformAdapter
│           │   ├── audio/        # Howler.js sound manager
│           │   ├── i18n/         # TR / EN dictionaries
│           │   ├── canvas/       # HTML5 Canvas result-card compositor
│           │   ├── components/   # LayeredScene, AuctionArena, PlayerStrip, RoastPodium, ChatBox
│           │   └── pages/        # Home, Lobby, Match, ResultPermalink
│           └── server/           # Cloudflare Worker + Durable Objects
│               ├── index.ts      # Hono API + PartyServer router
│               ├── db/           # Drizzle schema + D1 helpers
│               ├── do/
│               │   ├── scheduler.ts   # SQLite single-alarm event queue
│               │   ├── GameRoomDO.ts  # PartyServer Server + Hibernation + SQLite snapshot
│               │   └── MatchmakerDO.ts# Regional quick-match queue + bot backfill
│               └── judge/
│                   ├── roastJudge.ts  # Vercel AI SDK + AI Gateway + Fallbacks
│                   ├── promptBuilder.ts
│                   └── langfuse.ts    # Zero-dep Workers OTLP tracer (ctx.waitUntil)
└── tools/
    └── pipeline/                 # Python 3.13 + uv offline content & asset generator
        ├── pyproject.toml
        ├── src/overbid_pipeline/
        │   ├── models.py         # Pydantic v2 schemas (ThemeSpec, ItemSpec, BotLines)
        │   ├── generate_theme.py # Single-batch comparative scoring via google-genai
        │   ├── process_assets.py # rembg + Pillow WebP resize/optimize
        │   ├── publish.py        # R2 upload + D1 seed SQL generation
        │   └── cli.py
        ├── evals/                # DeepEval (GeminiModel + GEval) + Langfuse dataset sync
        │   ├── golden_matches.json
        │   ├── test_roast_judge_eval.py
        │   └── run_langfuse_experiment.py
        └── tests/
```

---

## 3. Core Auction State Machine (`packages/game-core`)

### 3.1 Lifecycle Phases

`LOBBY` -> `ROUND_ACTIVE` -> `ROUND_RESOLVING` -> (next item or `JUDGING`) -> `FINISHED` -> (`REMATCH` resets back to `LOBBY` / `ROUND_ACTIVE` with fresh `matchSeed`).

### 3.2 Budget, Step & Slot Configuration

Host configures room parameters (defaults adapt to seat count):

| Budget Option              | `minStep` (Opening & Min Raise) | Quick Bid Buttons     |
| :------------------------- | :------------------------------ | :-------------------- |
| `$20`, `$30`, `$40`, `$50` | `$1`                            | `+$1`, `+$2`, `+$5`   |
| `$100`                     | `$5`                            | `+$5`, `+$10`, `+$20` |

- **Player Seats:** `2` to `6` seats. Each seat is `human`, `bot` (personality: `shark` | `accountant` | `bluffer`), or `closed`.
- **Default Slots per Player:** `2–3` active seats -> `5` slots; `4–6` active seats -> `4` slots (host can override between `3` and `6`).
- **Turn Clock:** Configurable `8s` or `10s` per active turn (`turnDurationMs`).

### 3.3 Turn-Based Bidding & Edge Cases

1. **Seeded Deck Order:** At match start, `matchSeed` (random UUID/entropy for normal matches; deterministic string ready for future Daily Draft) drives a Fisher-Yates shuffle over the theme's 30–35 item pool.
2. **Eligible Player:** A player is eligible for bidding if `slotsUsed < maxSlots` AND `cash >= minStep`.
3. **Rotating Mandatory Opening Bid (No Item Burning):**
   - Each round rotates `openingSeatIndex` clockwise to the next eligible player.
   - The opening player automatically opens the item at `currentBid = minStep` (`openingBid` is mandatory—no burning/skipping items to preserve pace and trap-item tension).
   - Bidding then proceeds clockwise to the next eligible player who has not passed in the current round.
4. **Raise or Pass-Out:**
   - On their turn, the active player either raises (`newBid >= currentBid + minStep` and `newBid <= player.cash`) or passes (`pass`), permanently leaving the current item's auction.
   - **Pre-Pass (`prePassedPlayerIds`):** Any non-active player can toggle Pre-Pass while waiting; when the turn cursor reaches them, the engine skips them in `0 ms` without resetting the clock.
   - **Turn Timeout:** Expiring the `8–10s` clock triggers an automatic `pass`.
5. **Round Resolution:**
   - As soon as only one non-passed contender remains (the `highestBidderId`), that player wins the item immediately, `cash -= currentBid`, and the item attaches to their inventory/scene.
   - **Early Bankruptcy Allowed:** No budget reserve lock is enforced; players may go all-in. Any player whose `cash < minStep` or `slotsUsed === maxSlots` becomes ineligible for future rounds and is skipped.
   - **Pool Exhaustion Guard:** If the deck reaches the last item before players fill slots, remaining rounds resolve normally until the deck is empty or all players are ineligible.
6. **Match Termination:** The match transitions to `JUDGING` immediately after a round resolves if fewer than 1 eligible player remains (everyone has either filled all slots or dropped below `minStep`), OR if only 1 eligible player remains with no contenders? Note: if 1 eligible player remains and still has `cash >= minStep` and open slots, they auto-receive the next items at `minStep` until full/broke, or the round ends cleanly without dead air. Specifically: when only 1 eligible player remains at round start, they take items at `minStep` via `ROUND_RESOLVING` ticks until full/broke, then transition to `JUDGING`.
7. **Scene Slot Replacement (`scene_slots` vs `ordered_slots`):**
   - Themes with `layoutMode: "scene_slots"` map items to optional `slotKey` anchors (e.g. `floor_center`, `wall_left`). If a player already owns an item with that `slotKey`, the client shows an in-auction warning (`willReplaceSlot`); winning the new item replaces the previous item in the visual scene while deducting **both** prices from budget.
   - Themes with `layoutMode: "ordered_slots"` (e.g. Zombie Apocalypse Crew character cards) append items sequentially without replacement.

### 3.4 Normalized Utility AI Bot Engine (`packages/game-core/src/bot.ts`)

- Item `baseValue` is stored on a normalized `1–100` scale.
- At evaluation time, the bot converts `baseValue` into match-currency fair value relative to `budget` and `maxSlots`:
  - `budgetPerSlot = budget / maxSlots`
  - `fairPrice = (baseValue / 50) * budgetPerSlot` + synergy bonuses (`+20%` per matching `synergyTag` already owned) - anti-synergy penalties (`-25%` per conflict) - trap adjustment (`trapScore`).
- **3 Personalities:**
  - `accountant`: bids up to `~1.05x fairPrice`, avoids high `trapScore`, disciplined spacing.
  - `shark`: bids aggressively (`~1.35x`) on high-`baseValue` (`>= 70`) items, passes early on cheap filler.
  - `bluffer`: injects seeded variance (`0.8x–1.3x`) and occasional `+2/+5` jump raises when opponents hold tight cash.
- Bot decisions execute server-side in `< 1 ms`, scheduled with a natural `1200–3200 ms` delay via the DO Alarm Queue.

---

## 4. Shared Zod WebSocket & HTTP Protocol

### 4.1 WebSocket Messages (`packages/game-core/src/protocol.ts`)

- **Client -> Server (`C2SMessageSchema`):**
  - `join`: `{ playerId, token, nickname, locale }`
  - `update_settings`: `{ themeId, budget, maxSlots, turnDurationSec, lang }` (Host only, `LOBBY`)
  - `configure_seat`: `{ seatIndex, kind: "human" | "bot" | "closed", personality? }` (Host only, `LOBBY`)
  - `start_match`: `{}` (Host only, `>= 2` active seats)
  - `bid`: `{ roundIndex, amount }`
  - `pass`: `{ roundIndex }`
  - `pre_pass`: `{ roundIndex, enabled }`
  - `chat`: `{ text }` (max 200 chars, free text for Web MVP)
  - `taunt`: `{ tauntId }`
  - `mute_player`: `{ targetPlayerId, muted }` (client/session scoped)
  - `rematch`: `{ nextThemeId? }`
- **Server -> Client (`S2CMessageSchema`):**
  - `room_state`: full authoritative snapshot (personalized with `viewerId`, muted IDs, server `nowMs`)
  - `round_started`: `{ roundIndex, item, openingPlayerId, openingBid, activePlayerId, turnEndsAtMs }`
  - `bid_placed`: `{ roundIndex, playerId, amount, nextPlayerId, turnEndsAtMs }`
  - `player_passed`: `{ roundIndex, playerId, auto, nextPlayerId, turnEndsAtMs }`
  - `round_won`: `{ roundIndex, winnerId, price, replacedItemId? }`
  - `chat_message`: `{ id, playerId, nickname, text, ts }`
  - `taunt_event`: `{ id, playerId, tauntId, ts }`
  - `judge_chunk`: `{ partial }` (streaming partial Zod object)
  - `judge_reset`: `{ reason }` (sent if mid-stream fallback triggers)
  - `judge_final`: `{ verdict, matchPermalinkId }`
  - `error`: `{ code, message }`

### 4.2 HTTP Endpoints (Hono in `apps/web/src/server/index.ts`)

- `GET /api/health` -> `{ ok: true }`
- `GET /api/themes` -> Active themes + item manifests (cached)
- `POST /api/rooms` -> Creates a room code (4–6 chars), initializes `GameRoomDO`, returns `{ roomCode, roomUrl }`
- `POST /api/matchmaking/join` -> Enqueues player into `MatchmakerDO` (`region:lang`), returns match ticket / room assignment
- `GET /api/matches/:id` -> Fetches saved match summary + verdict JSON from D1 for shareable result links

---

## 5. Cloudflare Durable Objects & Single-Alarm Scheduler

### 5.1 `GameRoomDO` (PartyServer `Server` + WebSocket Hibernation)

- Uses `PartyServer` (`class GameRoomDO extends Server<Env>`) with `static options = { hibernate: true }`.
- **State Persistence (SQLite):**
  - `room_state (id INTEGER PRIMARY KEY CHECK (id = 1), snapshot_json TEXT NOT NULL, updated_at_ms INTEGER NOT NULL)` — single compact row updated on state transitions to minimize SQLite row-write costs.
  - `scheduled_events (id TEXT PRIMARY KEY, kind TEXT NOT NULL, due_at_ms INTEGER NOT NULL, payload_json TEXT)` — stores active timers (`TURN_TIMEOUT`, `BOT_ACTION`, `RECONNECT_GRACE`, `ROOM_IDLE_TTL`).
- **Single-Alarm Pattern (`apps/web/src/server/do/scheduler.ts`):**
  - Durable Objects allow only ONE active system alarm per object.
  - Every `scheduleEvent(kind, dueAtMs, payload)` upserts into `scheduled_events` and calls `syncNextAlarm()`, which queries `SELECT MIN(due_at_ms) FROM scheduled_events` and calls `this.ctx.storage.setAlarm(minDueAt)`.
  - `onAlarm()` queries all events with `due_at_ms <= Date.now()`, deletes/consumes them transactionally, executes idempotent handlers, and calls `syncNextAlarm()`.
  - Timers broadcast absolute `turnEndsAtMs` epoch to clients; clients render smooth local countdowns.
- **Reconnect & Host Migration:**
  - Disconnected human seats get a `40s` `RECONNECT_GRACE` event. If the host disconnects and grace expires, host authority transfers automatically to the next connected human player (or closes if none remain).

### 5.2 `MatchmakerDO`

- Sharded by `${region}:${lang}` DO IDs (`idFromName`) to prevent a single global bottleneck.
- Pairs incoming quick-match players into a 2-player (or host-requested size) room immediately when available, or spawns a bot-backfill `GameRoomDO` after `8–12s` via `scheduled_events`.

---

## 6. Data Schemas (D1 Drizzle & R2 Assets)

### 6.1 D1 Tables (`apps/web/src/server/db/schema.ts`)

- `themes`: `id`, `slug` (unique), `title_tr`, `title_en`, `desc_tr`, `desc_en`, `layout_mode` (`"scene_slots" | "ordered_slots"`), `aspect_ratio` (e.g. `"16:9"`), `bg_r2_key`, `is_active`, `created_at`
- `items`: `id`, `theme_id` (FK), `slug`, `name_tr`, `name_en`, `desc_tr`, `desc_en`, `base_value` (1..100), `slot_key` (nullable), `scene_x` (0..100%), `scene_y` (0..100%), `scene_w` (0..100%), `z_index` (int), `synergy_tags_json`, `anti_synergy_tags_json`, `trap_score` (0..100), `bot_lines_json` (`onWin`, `onOverpay`, `onPass` in TR/EN), `r2_key`
- `matches`: `id`, `room_code`, `theme_id`, `lang`, `budget`, `player_count`, `bot_count`, `result_snapshot_json`, `verdict_json`, `judge_model`, `duration_ms`, `created_at` _(serves both shareable result permalinks and observability analytics)_

### 6.2 R2 Bucket Layout & CORS

- Keys: `themes/{themeSlug}/bg.webp` and `themes/{themeSlug}/items/{itemSlug}.webp`.
- Served via public custom domain / R2 public bucket behind Cloudflare CDN caching.
- **CORS Policy (Mandatory):** Configured on R2 bucket to allow `GET`/`HEAD` from the app origin (`Access-Control-Allow-Origin` + `Access-Control-Allow-Methods: GET, HEAD`) so the frontend HTML5 Canvas result-card compositor can draw R2 images with `crossOrigin="anonymous"` without tainting the canvas.

---

## 7. LLM Roast Judge Protocol (`apps/web/src/server/judge/roastJudge.ts`)

1. **Input Sanitization & Bias Mitigation:**
   - Shuffle the array of active players using Fisher-Yates before building the prompt.
   - Assign neutral slot IDs (`p1`, `p2`, ..., `pN`) mapped internally back to `playerId` and display nickname.
   - Never pass raw user nicknames or chat logs into the LLM prompt.
   - Instruct the model (in English system prompt) to refer to players using `{{p1}}`, `{{p2}}`, etc., and produce output in `output_language` (`"tr"` or `"en"`).
2. **Streaming Structured Output (`Vercel AI SDK`):**
   - `streamText` with `Output.object({ schema: JudgeVerdictSchema })` routed through Cloudflare AI Gateway (`createAiGateway({ binding: env.AI.gateway("overbid-gw") })` or REST gateway config).
   - **Schema Field Order:**
     1. `contestant_roasts`: array of `{ slot_id, roast, best_buy, worst_overpay }`
     2. `overall_commentary`: witty summary paragraph
     3. `rankings`: array of `{ slot_id, score_0_to_100, rank }`
     4. `winner_id`: winning `slot_id`
3. **3-Tier Resilience Chain:**
   - **Tier 1 (Primary):** Google Gemini Flash-Lite (`gemini-3.1-flash-lite` or latest available Flash-Lite identifier via AI Gateway).
   - **Tier 2 (Pre-stream + Mid-stream Fallback):** Pre-stream failures fall back at AI Gateway to Cloudflare Workers AI (`@cf/...` fast instruct model). If an error occurs _after_ tokens begin streaming, `GameRoomDO` catches the stream exception, emits `judge_reset`, and executes a single non-primary retry via Workers AI.
   - **Tier 3 (Total Outage Emergency Close):** Sums normalized `baseValue` (minus overpay penalty) from D1 metadata to compute deterministic rankings and localized fallback roast text so no match ever hangs on the judging screen.
4. **Edge Observability (`apps/web/src/server/judge/langfuse.ts` — Langfuse OTLP on Workers):**
   - Do **NOT** bundle `@opentelemetry/sdk-node` in Cloudflare Workers (avoids Node polyfill bloat and DO hibernation locks).
   - Send lightweight OTLP JSON spans via native `fetch` to `POST ${LANGFUSE_BASE_URL}/api/public/otel/v1/traces` with Basic Auth (`LANGFUSE_PUBLIC_KEY:LANGFUSE_SECRET_KEY`) and header `x-langfuse-ingestion-version: 4`, executed inside `this.ctx.waitUntil(...)` in `GameRoomDO` so traces flush before isolate eviction without blocking WebSocket responses.
   - Span attributes record `service.name = "overbid-edge"`, `langfuse.session.id = roomCode`, `langfuse.observation.type = "generation"`, `gen_ai.request.model`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `theme_slug`, `output_language`, `fallback_tier`, anonymized `input`/`output`, and error status. Failures are caught and logged fail-open so observability never disrupts gameplay.

---

## 8. Frontend SPA, Visual Scene & Canvas Result Card

- **Stack:** React 19 + Vite + Tailwind CSS v4 + Motion + Zustand + Howler.js + `wouter`.
- **Dual-Use Item Visuals:** Every item has its own transparent WebP illustration (never plain-text-only auction cards). The same asset is displayed large on the center Auction Card during bidding and animates directly into the winner's `LayeredScene` (`scene_slots`) or `OrderedSlotBoard` (`ordered_slots`).
- **Layered Visual Scene (`LayeredScene.tsx`):**
  - Fixed `aspect-ratio` container rendering `bg.webp` (`object-cover`) + absolute-positioned transparent item WebPs using `%` (`left`, `top`, `width`, `zIndex`).
  - Item acquisition animates exclusively with GPU-composited `transform` and `opacity` via Motion springs.
  - Multi-player mobile UX: center shows the current auction card + player's own live scene; top compact player strip shows avatars, remaining cash, and filled slots (tapping any rival opens an instant peek drawer of their scene).
- **Canvas Result Card (`apps/web/src/client/canvas/resultCard.ts`):**
  - Pure HTML5 `<canvas>` draws the top 2 (or top 3 podium) scenes side-by-side from the exact same `%` + `zIndex` item coordinates, overlays player names, spend, and winner roast quote, and exports PNG via `canvas.toBlob()`.
- **Audio Juice (`Howler.js`):** Preloaded lightweight SFX (bid tick, gavel slam, coin spend, timer warning, roast drumroll) unlocked on first user tap with mute toggle persisted in `PlatformAdapter.storage`.

---

## 9. Offline Content & Asset Pipeline (`tools/pipeline`)

- Managed with `uv` (`Python 3.13`, `pyproject.toml`).
- **Batch Theme Generation:** Sends one structured prompt per theme (`google-genai` + Pydantic v2 `ThemeBatchSchema`) requesting `30–35` items simultaneously with explicit tier quotas (e.g., `6` cheap/trap items, `16` mid-tier items, `10` star items) so comparative pricing prevents score clustering.
- **4-Step Visual Production Workflow (Copyright-Free & Style-Unified):**
  1. **Base Scene (`bg.webp`):** Generate one master-style empty base scene per theme using Antigravity's built-in `image-generator` with a locked camera angle and unified 2D illustrated style (no scraping or mixing third-party internet images).
  2. **Item / Character Illustrations:** Generate `30–35` matching transparent-ready illustrations per theme on clean solid backgrounds using the same master style prompt (evaluating individual vs `3×3`/`4×4` grid sheet slicing for maximum style consistency).
  3. **Post-Processing & Upload (`tools/pipeline`):** Run `rembg` background removal, `Pillow` alpha-crop + `<60 KB` transparent WebP compression, and upload to Cloudflare R2.
  4. **Browser Visual Verification:** Preview all theme items placed on `bg.webp` in the browser to verify `%` coordinates (`scene_x`, `scene_y`, `scene_w`) and `z_index` layering before finalizing the D1 seed.
- **Validation & Publishing:** Validates coordinate bounds (`0–100%`), tag consistency, and bilingual (`tr` + `en`) strings via `pytest` / Pydantic validators, uploads WebP assets to R2, and outputs idempotent D1 seed SQL files.

---

## 10. Testing & Verification Strategy

`overbid` uses a 3-tier verification cadence across its 4 project profiles (`Game/Simulation`, `Backend/DO`, `Web UI`, and `LLM Judge`):

| Tier                                | When It Runs                                   | Cost & Speed                          | Scope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| :---------------------------------- | :--------------------------------------------- | :------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tier 1 (`pre-commit` / local)**   | Every commit / edit                            | Seconds, `$0`, 100% deterministic     | Secret pattern scan (`.dev.vars`, `.env`, API key prefixes); Biome lint & format; `packages/game-core` Vitest suite (Fisher-Yates seed determinism, turn/pass/pre-pass/early-bankruptcy/auto-claim/slot-replacement edge cases, Utility AI bot across `$20–$100`, pure-core zero-CF/DOM import guard, Zod schema & prompt-injection redaction checks).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Tier 2 (`PR CI` / commit gate)**  | Every PR / push                                | 1–2 min, `$0`, deterministic w/ mocks | Workspace `tsc --noEmit`; `apps/web` Cloudflare Worker/DO integration tests via `@cloudflare/vitest-pool-workers` (SQLite single-alarm scheduler, `GameRoomDO` hibernation/turns/bots/reconnect/host-transfer, `MatchmakerDO` sharding & backfill, Hono API + local D1 Drizzle migrations, mocked LLM Judge streaming + `judge_reset` mid-stream fallback + `baseValue` emergency fallback); `tools/pipeline` Python `pytest`; production `vite build`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **Tier 3 (`Pre-Deploy / Release`)** | Before release / when prompts or scenes change | Budgeted (real browser + real LLM)    | Browser visual & E2E verification (`Playwright` / Antigravity browser): 2–6 player flow, mobile `390px` viewport, all 3 themes' layered scene `%` alignment & `z_index`, HTML5 Canvas PNG export (`toBlob` with R2 CORS — no tainted canvas), TR/EN i18n toggle. **DeepEval + Langfuse Eval Suite (`tools/pipeline/evals/`, `.github/workflows/llm-evals.yml`):** triggered manually or on path changes (`roastJudge.ts`, `promptBuilder.ts`, `protocol.ts`, `evals/**`) strictly AFTER Tiers 1–2 pass. Uses DeepEval `GeminiModel` (`temperature=0.0`, `DEEPEVAL_TELEMETRY_OPT_OUT=YES`) across 8+ golden match fixtures (TR/EN, 2–6 players, bankruptcy, slot replacement, prompt-injection cases): deterministic checks (Zod/Pydantic validity, `winner_id == rank #1`, zero `{{pN}}` leaks, positional symmetry) + 3 `GEval` rubrics (`RoastFaithfulness >= 0.8` citations match input items/prices, `ToneAndSafety >= 0.8` playful roast without slurs/abuse, `LanguageAdherence >= 0.85` matches `output_language`). `run_langfuse_experiment.py` syncs fixtures to Langfuse Dataset `overbid-roast-golden` and logs scores via `langfuse>=5` (`run_experiment()` / `api.scores.create(request=[...])`) for prompt regression tracking. |

### Verification Guardrails

1. **Deterministic gate first:** Never invoke live LLM evals if lint, typecheck, schema, or unit tests fail.
2. **No grading relaxation:** Never weaken assertions, lower eval thresholds, or skip failing tests in the same change.
3. **Zero tolerance for flaky tests:** Fix timing/async races at the root (e.g., via deterministic `matchSeed` and `AlarmScheduler` mocks) rather than retrying blindly.
4. **Escaped bugs become golden tests:** Every production or browser bug gets captured as a permanent unit/integration or golden eval regression case.

---

## 11. CI/CD & Auto-Deployment (GitHub Actions -> Cloudflare)

- **Workflow (`.github/workflows/deploy.yml`):** Triggers on `push` to `main` and `workflow_dispatch` (no PR Preview URLs in v1).
- **Concurrency Lock:** `concurrency: { group: deploy-production, cancel-in-progress: false }` serializes deployments so concurrent merges never collide on D1 migrations.
- **Pre-Deploy Quality Gate:** Runs full Tier 1 & Tier 2 checks (`pnpm biome check .`, `tsc --noEmit`, `game-core` Vitest, `apps/web` Worker/DO integration tests, `tools/pipeline` `pytest`, and `pnpm --filter @overbid/web build`) before touching Cloudflare.
- **Database-First Sequence:**
  1. Apply remote D1 migrations first: `pnpm --filter @overbid/web exec wrangler d1 migrations apply overbid-db --remote` (`NO_D1_WARNING: true`) using expand-and-contract forward-compatible SQL migrations.
  2. Deploy Worker + Static Assets + Durable Objects via `cloudflare/wrangler-action@v4` (`Wrangler >= 4.135.0`) authenticated with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from GitHub `production` environment secrets.
- **Zero-Downtime Durable Objects:** Cloudflare Durable Objects defer code updates by default (up to 5 minutes) and keep WebSocket Hibernation connections intact across code rollouts.
- **Post-Deploy Verification & Rollback:** Workflow verifies `GET <prod-url>/api/health` returns `200 OK`; Worker code rolls back via `wrangler rollback`, and D1 data rolls back via Cloudflare's 30-day Time Travel recovery.
- **Least-Privilege Secrets:** `CLOUDFLARE_API_TOKEN` is scoped strictly to the target account (`Workers Scripts: Edit`, `D1: Edit`, `Account Settings: Read`). Runtime secrets (`GOOGLE_GENERATIVE_AI_API_KEY`, `LANGFUSE_SECRET_KEY`) are provisioned once via `wrangler secret put` and never overwritten by CI deploys.
