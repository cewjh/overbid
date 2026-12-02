# Plan: `overbid` MVP — Real-Time 2–6 Player Visual Auction Party Game

## 1. Objective & Explicit Non-Goals

- **Goal:** Build and deploy `overbid`, a browser-first, real-time 2–6 player online auction party game on Cloudflare (Workers + PartyServer Durable Objects + D1 + R2 + AI Gateway), featuring layered DOM visual scenes, deterministic Utility AI bots, bilingual TR/EN UI, a streaming LLM Roast Judge, and HTML5 Canvas result cards.
- **Non-Goals (Do Not Build in MVP):**
  - Daily Draft mode (deferred to v1.1; only support deterministic `matchSeed` in `game-core`).
  - Spectator mode, audience voting, public lobby directory, or password-protected lobbies (deferred to v1.5).
  - Simultaneous open-outcry ("Blitz") bidding mode (only turn-based + Pre-Pass in v1).
  - Monetization, ads, or cosmetic shops (deferred to v2).
  - Capacitor (iOS/Android) or Electron (Steam) native wrappers (only isolate browser APIs behind `PlatformAdapter`).
  - PR Preview URL deployments (deferred to v1.5; v1 auto-deploys `main` -> production only).
  - Server-side chat profanity filters (Web MVP uses free chat + Quick Taunts + per-player Mute; store-compliance filters belong to future mobile packaging).

---

## 2. Environment & Locked Decisions

- **Host Environment:** Windows OS, PowerShell shell, Workspace `c:\Users\SEMIH\Desktop\dev\auction-online-game`.
- **Verified Pre-Installed Tools:** `node v22.12.0`, `npm 10.9.0`, `python 3.13.14`, `git 2.55.0`.
- **Tools to Install in Phase 0:** `pnpm` (via `corepack enable` or `npm i -g pnpm`), `uv` (Python package manager), `wrangler` (project `devDependency`).
- **Accounts & Repo:**
  - GitHub user `cewjh`, repository `cewjh/overbid` (**Public**).
  - Cloudflare user `cewjh.i@gmail.com` (Workers, Durable Objects SQLite, D1, R2, AI Gateway).
  - Google AI Studio key and dedicated Langfuse project credentials are populated locally in gitignored `apps/web/.dev.vars` and `tools/pipeline/.env` (runtime production secrets set via `wrangler secret put`; GitHub Actions secrets set in `production` environment — NEVER committed or logged).
- **Locked Tech Stack:**
  - **Monorepo:** `pnpm workspaces` (`packages/game-core`, `apps/web`, `tools/pipeline`), `Biome` (lint + format), `Vitest` + `@cloudflare/vitest-pool-workers` (tests).
  - **Live Runtime (TypeScript):** React 19 + Vite + Tailwind CSS v4 + Motion + Zustand + Howler.js + `wouter` + `@cloudflare/vite-plugin` + Hono + PartyServer + Drizzle ORM (D1) + Cloudflare R2 + Vercel AI SDK (`ai`, `ai-gateway-provider`, `@ai-sdk/google`) + Zod + zero-dependency Langfuse OTLP HTTP tracing (`ctx.waitUntil`).
  - **Offline Content, Asset Pipeline & LLM Evals (Python):** Python 3.13 + `uv` + Pydantic v2 + `google-genai` + `rembg` + `Pillow` + `pytest` + `deepeval` (`GeminiModel` + `GEval`) + `langfuse>=5` (dataset/experiment scoring under `tools/pipeline/evals/`).
- **Locked Game Rules:**
  - **Seats:** `2–6` configurable seats (`human`, `bot` with `shark | accountant | bluffer`, or `closed`), zero-friction guest login, 4–6 char room code + invite link, Quick Match via regional `MatchmakerDO` with 8–12s bot backfill.
  - **Budget & Steps:** Host selects `$20 | $30 | $40 | $50 | $100`. `$20–$50` uses `minStep = 1` (quick buttons `+1 / +2 / +5`); `$100` uses `minStep = 5` (quick buttons `+5 / +10 / +20`).
  - **Slots:** Default `5` slots for 2–3 players, `4` slots for 4–6 players (host override `3–6`).
  - **Turn-Based Auction:** Rotating `openingSeatIndex` per item; opening bidder starts at `minStep` (mandatory opening bid, no item burning). Subsequent active players raise (`>= currentBid + minStep`, `<= cash`) or `pass` (permanently out for current item). Non-active players may toggle `pre_pass` (`0 ms` skip when turn arrives). `8–10s` clock timeout auto-passes.
  - **Early Bankruptcy Allowed:** No budget reserve lock. Players with `cash < minStep` or `slotsUsed === maxSlots` become ineligible and are auto-skipped. Match ends when `< 1` eligible player remains (if exactly 1 eligible player remains, they auto-claim remaining open slots at `minStep` until full/broke/deck exhausted).
  - **Deck Order & Visual Slots:** Seeded Fisher-Yates shuffle (`matchSeed`). `scene_slots` themes warn on duplicate `slotKey` (`willReplaceSlot`) and replace the old item while deducting both prices; `ordered_slots` themes append without replacement.
  - **Language & Judge:** TR + EN i18n UI & theme data. LLM system prompt in English with dynamic `output_language` (`"tr" | "en"`). Anonymized shuffled `p1..pN` contestant IDs (never raw nicknames/chat), reasoning/roast fields before scores/winner in Zod schema.
  - **Testing Cadence:** 3-tier verification defined in `docs/ARCHITECTURE.md` Section 10 — Tier 1 (`pre-commit`: secret scan + Biome + `game-core` deterministic tests), Tier 2 (`PR CI`: `tsc` + `@cloudflare/vitest-pool-workers` DO/D1/mocked-judge integration + `pytest` + `vite build`), Tier 3 (`Pre-Deploy` & path-filtered `llm-evals.yml`: Playwright/browser visual & Canvas E2E + DeepEval `GeminiModel`/`GEval` & Langfuse experiment suite gated behind Tiers 1–2).
  - **CI/CD Auto-Deploy:** GitHub Actions `.github/workflows/deploy.yml` on `main` (`cloudflare/wrangler-action@v4`, `concurrency: { group: deploy-production, cancel-in-progress: false }`, Tier 1–2 gate -> `wrangler d1 migrations apply overbid-db --remote` -> `wrangler deploy` -> `/api/health` smoke check; least-privilege `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` in GitHub `production` environment secrets; runtime secrets via `wrangler secret put`).

---

## 3. Ruled Out (Do Not Re-Propose)

- **Rust (`workers-rs` / Leptos / Dioxus)** — zero perceptible speed gain for turn-based auctions while losing PartyServer, `@cloudflare/vite-plugin`, shared TS `game-core`, and Capacitor compatibility.
- **Python Workers (`pywrangler`) for live runtime** — 1–4s Pyodide cold starts break Hibernation UX and duplicate TS types.
- **Next.js / SSR** — pure static SPA via `@cloudflare/vite-plugin` is simpler for Cloudflare Workers Static Assets and future Capacitor/Electron wrappers.
- **`html2canvas` / `html-to-image`** — unreliable on iOS Safari/WKWebView; use HTML5 Canvas compositor reading the shared `%` manifest instead.
- **Dual bidding modes (Turn-based + Simultaneous Open-Outcry) in v1** — doubles state machine and bot timing complexity.
- **Budget reserve lock / Item burning** — explicitly rejected by user in favor of all-in bankruptcy strategy and rotating mandatory opening bid.
- **Runtime LLM calls for bot moves** — `$0` runtime cost via D1 metadata + `< 1 ms` deterministic Utility AI.
- **Monte Carlo bot-vs-bot simulator** — unnecessary complexity; batch theme generation + Pydantic/range checks handle balance.
- **Scraping or mixing third-party internet images** — copyright/store-review risk and art-style mismatch; generate all MVP illustrations with the internal `image-generator` + `rembg`/WebP pipeline.
- **Tauri 2 for Steam** — Steam Overlay compatibility is unverified on OS WebViews; Electron + `steamworks.js` is the future desktop target.

---

## 4. Strict File Scope

- **Create:**
  - Root: `package.json`, `pnpm-workspace.yaml`, `biome.json`, `.gitignore`, `.env.example`, `AGENTS.md`, `.githooks/pre-commit`, `.githooks/commit-msg`, `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `.github/workflows/llm-evals.yml`, `.agents/skills/*/SKILL.md`
  - Core: `packages/game-core/package.json`, `packages/game-core/tsconfig.json`, `packages/game-core/vitest.config.ts`, `packages/game-core/src/*.ts`, `packages/game-core/test/*.test.ts`
  - Web & Server: `apps/web/package.json`, `apps/web/tsconfig.json`, `apps/web/vite.config.ts`, `apps/web/wrangler.jsonc`, `apps/web/drizzle.config.ts`, `apps/web/index.html`, `apps/web/src/client/**/*`, `apps/web/src/server/**/*`, `apps/web/drizzle/*.sql`, `apps/web/test/*.test.ts`
  - Pipeline & Evals: `tools/pipeline/pyproject.toml`, `tools/pipeline/src/overbid_pipeline/*.py`, `tools/pipeline/evals/*`, `tools/pipeline/tests/*.py`, `tools/pipeline/output/*` (generated JSON/SQL; binary raw assets stay local/R2, not bloated in git)
- **Modify:**
  - `docs/NOW.md` (status updates across milestones)
  - `docs/plans/active/overbid-mvp.md` (tick `[x]` after each commit)
- **Reference Only (Do Not Edit Unless Architecture Changes):**
  - `docs/ARCHITECTURE.md`, `docs/INVARIANTS.md`, `docs/backlog.md`, `docs/platform-notes.md`
- **Do Not Touch:**
  - Global plugin files under `C:\Users\SEMIH\.gemini\config\plugins\repo-harness\`

---

## 5. Exact Contracts, Schemas & Symbols

### 5.1 `packages/game-core` Exports

- `src/types.ts`: `Locale` (`"tr" | "en"`), `BudgetOption` (`20 | 30 | 40 | 50 | 100`), `BotPersonality` (`"shark" | "accountant" | "bluffer"`), `LayoutMode` (`"scene_slots" | "ordered_slots"`), `ThemeManifest`, `ItemSpec`, `PlayerState`, `MatchPhase`, `MatchState`.
- `src/protocol.ts`: `C2SMessageSchema`, `S2CMessageSchema`, `CreateRoomSchema`, `QuickMatchJoinSchema`, `JudgeVerdictSchema` (ordered: `contestant_roasts`, `overall_commentary`, `rankings`, `winner_id`).
- `src/engine.ts`: `createInitialMatchState`, `startMatch`, `applyBid`, `applyPass`, `togglePrePass`, `handleTurnTimeout`, `resolveAutoClaims`, `getMinStepForBudget`, `getQuickIncrements`, `getDefaultMaxSlots`, `shuffleDeckSeeded`.
- `src/bot.ts`: `evaluateItemForBot`, `decideBotAction` (`{ action: "bid", amount } | { action: "pass" }`).
- `src/i18n.ts`: `TAUNT_IDS`, `I18N_KEYS`.

### 5.2 `apps/web/src/server` Exports

- `db/schema.ts`: Drizzle SQLite tables `themes`, `items`, `matches`.
- `do/scheduler.ts`: `AlarmScheduler` (`scheduleEvent`, `cancelEventsByKind`, `consumeDueEvents`, `syncNextAlarm`).
- `do/GameRoomDO.ts`: `export class GameRoomDO extends Server<Env>` (`onStart`, `onConnect`, `onMessage`, `onClose`, `onAlarm`).
- `do/MatchmakerDO.ts`: `export class MatchmakerDO extends DurableObject<Env>`.
- `judge/roastJudge.ts`: `streamRoastVerdict` (Vercel AI SDK `streamText` + `Output.object({ schema: JudgeVerdictSchema })` + Cloudflare AI Gateway + Workers AI fallback + `computeEmergencyVerdict`).
- `judge/langfuse.ts`: `sendJudgeTraceToLangfuse` (zero-dep OTLP JSON `fetch` to `${LANGFUSE_BASE_URL}/api/public/otel/v1/traces` via `ctx.waitUntil(...)`).
- `index.ts`: Hono app (`/api/health`, `/api/themes`, `/api/rooms`, `/api/matchmaking/join`, `/api/matches/:id`) + PartyServer `routePartykitRequest` fallback.

### 5.3 `apps/web/src/client` Modules

- `platform/types.ts` & `platform/webAdapter.ts`: `PlatformAdapter`, `webPlatformAdapter`.
- `store/useGameStore.ts`: Zustand store managing PartySocket connection, room state, mute list, locale, peeked player ID, and streaming judge state.
- `audio/soundManager.ts`: Howler.js wrapper (`playBid`, `playGavel`, `playPass`, `playTick`, `playVerdict`).
- `canvas/resultCard.ts`: `renderResultCardPng(params): Promise<Blob>`.
- `components/`: `LayeredScene.tsx`, `AuctionArena.tsx`, `PlayerStrip.tsx`, `ChatTauntPanel.tsx`, `RoastPodium.tsx`.

### 5.4 `tools/pipeline` (`overbid_pipeline` + `evals/`)

- `models.py`: `ThemeSpec`, `ItemSpec`, `BotLines`, `ThemeBatchResponse` (Pydantic v2 with tier quota & coordinate validators).
- `cli.py`: `generate-theme`, `process-assets`, `export-seed`, `upload-r2`.
- `evals/test_roast_judge_eval.py` & `evals/run_langfuse_experiment.py`: DeepEval `GeminiModel` + `GEval` (`RoastFaithfulness`, `ToneAndSafety`, `LanguageAdherence`) + Langfuse Dataset `overbid-roast-golden` experiment runner.

---

## 6. Atomic Commit Sequence

### Phase 0 — Bootstrap, Harness & Cloud Setup

- [x] **Commit 1:** `chore(repo): initialize monorepo workspace, strict gitignore, biome and vitest config`
  - Files: `.gitignore`, `.env.example`, `package.json`, `pnpm-workspace.yaml`, `biome.json`, `tsconfig.base.json`
  - Work: Verify root `.gitignore` (already created) retains all secret/env ignores before running `git init` and connecting remote `https://github.com/cewjh/overbid.git` (Public repo via GitHub MCP); install `pnpm` and `uv` locally; configure Biome and pnpm workspaces.
  - Proof: `pnpm -v; uv --version; pnpm biome check .`
- [x] **Commit 2:** `chore(harness): add AGENTS.md, minimal skills, pre-commit secret/lint hooks and CI workflow`
  - Files: `AGENTS.md`, `.agents/skills/cf-do-rules/SKILL.md`, `.agents/skills/game-core-testing/SKILL.md`, `.githooks/pre-commit`, `.githooks/commit-msg`, `.github/workflows/ci.yml`
  - Work: Create `<150`-line root `AGENTS.md` pointing to `docs/NOW.md` and `docs/INVARIANTS.md`; enable `git config core.hooksPath .githooks`; block commits matching secret patterns (`AQ\.`, `AIza`, `sk-`, `sk-lf-`, `.dev.vars`), enforce Conventional Commits, run Biome + `game-core` tests on pre-commit and PR CI.
  - Proof: `git config core.hooksPath; pnpm biome check .`
- [x] **Commit 3:** `chore(infra): configure wrangler, D1, R2 CORS policy and AI Gateway bindings`
  - Files: `apps/web/package.json`, `apps/web/wrangler.jsonc`, `apps/web/.dev.vars.example`
  - Work: Provision Cloudflare D1 database (`overbid-db`), R2 bucket (`overbid-assets`) with `GET`/`HEAD` CORS headers for Canvas export, and AI Gateway (`overbid-gw`) via Cloudflare MCP / Wrangler; configure `wrangler.jsonc` bindings and DO SQLite migrations; document `GOOGLE_GENERATIVE_AI_API_KEY`, `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASE_URL` in `.dev.vars.example` and prompt user to populate `LANGFUSE_SECRET_KEY` locally (`apps/web/.dev.vars`, `tools/pipeline/.env`) and via `wrangler secret put` before live tracing; verify gitignored `.dev.vars` and `.env` never appear in `git status`.
  - Proof: `pnpm --filter @overbid/web exec wrangler types`

### Phase 1 — Pure Game Core (`packages/game-core`)

- [x] **Commit 4:** `feat(game-core): define shared types, i18n keys and Zod WS/HTTP protocol schemas`
  - Files: `packages/game-core/package.json`, `packages/game-core/tsconfig.json`, `packages/game-core/src/types.ts`, `packages/game-core/src/protocol.ts`, `packages/game-core/src/i18n.ts`, `packages/game-core/src/index.ts`, `packages/game-core/test/protocol.test.ts`
  - Work: Implement pure TS domain models, `JudgeVerdictSchema` (roast/commentary fields strictly above rankings/winner), all C2S/S2C Zod schemas, and TR/EN taunt registries.
  - Proof: `pnpm --filter @overbid/game-core test`
- [x] **Commit 5:** `feat(game-core): implement seeded turn-based auction state machine and all edge cases`
  - Files: `packages/game-core/src/engine.ts`, `packages/game-core/test/engine.test.ts`
  - Work: Implement Fisher-Yates seeded shuffle, 2–6 player support, budget/minStep scaling (`$20–$50` -> `$1`, `$100` -> `$5`), rotating mandatory opening bid, raise/pass-out, pre-pass `0 ms` skip, turn timeout auto-pass, early bankruptcy (`cash < minStep`), single remaining eligible player auto-claim, `scene_slots` replacement tracking, and match completion detection.
  - Proof: `pnpm --filter @overbid/game-core test`
- [x] **Commit 6:** `feat(game-core): implement normalized Utility AI bot engine with 3 personalities`
  - Files: `packages/game-core/src/bot.ts`, `packages/game-core/test/bot.test.ts`
  - Work: Implement `<1 ms` `evaluateItemForBot` and `decideBotAction` scaling `baseValue` (1–100) to match budget/slots, synergy/anti-synergy tags, `trapScore`, opponent cash awareness, and `shark`/`accountant`/`bluffer` profiles across `$20` and `$100` matches.
  - Proof: `pnpm --filter @overbid/game-core test`

### Phase 2 — Backend, Durable Objects & LLM Judge (`apps/web/src/server`)

- [x] **Commit 7:** `feat(db): add D1 Drizzle schema, migrations and local seed helper`
  - Files: `apps/web/drizzle.config.ts`, `apps/web/src/server/db/schema.ts`, `apps/web/src/server/db/queries.ts`, `apps/web/drizzle/0000_init.sql`
  - Work: Define `themes`, `items`, `matches` tables with `drizzle-zod`, generate initial SQL migration, and apply locally with `wrangler d1 migrations apply --local`.
  - Proof: `pnpm --filter @overbid/web exec drizzle-kit check; pnpm --filter @overbid/web exec tsc --noEmit`
- [x] **Commit 8:** `feat(server): implement DO embedded SQLite snapshot store and single-alarm scheduler`
  - Files: `apps/web/src/server/do/scheduler.ts`, `apps/web/src/server/do/snapshotStore.ts`, `apps/web/test/scheduler.test.ts`
  - Work: Implement `scheduled_events` table + `syncNextAlarm()` + idempotent `consumeDueEvents()` + compact single-row `room_state` JSON persistence; verify zero `setTimeout`/`setInterval` usage.
  - Proof: `pnpm --filter @overbid/web test -- scheduler`
- [x] **Commit 9:** `feat(server): implement PartyServer GameRoomDO with turn loop, bots, chat and reconnect`
  - Files: `apps/web/src/server/do/GameRoomDO.ts`, `apps/web/test/gameRoom.test.ts`
  - Work: Wire `PartyServer` (`hibernate: true`), seat configuration, `game-core` state transitions, alarm-driven turn timeouts & bot think delays (`1.2–3.2s`), 40s reconnect grace & automatic host transfer, free chat + quick taunts, and rematch resets.
  - Proof: `pnpm --filter @overbid/web test -- gameRoom`
- [x] **Commit 10:** `feat(server): implement Hono HTTP API and sharded MatchmakerDO with bot backfill`
  - Files: `apps/web/src/server/do/MatchmakerDO.ts`, `apps/web/src/server/index.ts`, `apps/web/test/api.test.ts`
  - Work: Implement Hono routes (`/api/health`, `/api/themes`, `/api/rooms`, `/api/matchmaking/join`, `/api/matches/:id`), PartyServer routing (`/parties/*`), and regional `MatchmakerDO` (`region:lang` shards) with 10s bot-backfill alarm.
  - Proof: `pnpm --filter @overbid/web test`
- [x] **Commit 11:** `feat(judge): add Vercel AI SDK streaming roast judge via CF AI Gateway with Langfuse OTLP tracing`
  - Files: `apps/web/src/server/judge/roastJudge.ts`, `apps/web/src/server/judge/promptBuilder.ts`, `apps/web/src/server/judge/langfuse.ts`, `apps/web/test/judge.test.ts`
  - Work: Implement contestant Fisher-Yates shuffle + `p1..pN` anonymization, English system prompt + `output_language`, `streamText` + `Output.object({ schema: JudgeVerdictSchema })` via AI Gateway -> Gemini Flash-Lite, DO mid-stream catch + `judge_reset` + Workers AI fallback, deterministic `baseValue` emergency fallback, D1 match persistence, and fail-open `sendJudgeTraceToLangfuse` (direct OTLP HTTP `fetch` with `x-langfuse-ingestion-version: 4` via `ctx.waitUntil(...)`, tested with mocked `fetch`).
  - Proof: `pnpm --filter @overbid/web test -- judge`
- [x] **Commit 12:** `test(evals): add DeepEval GeminiModel GEval suite, Langfuse experiment sync and path-filtered CI workflow`
  - Files: `tools/pipeline/pyproject.toml`, `tools/pipeline/evals/golden_matches.json`, `tools/pipeline/evals/test_roast_judge_eval.py`, `tools/pipeline/evals/run_langfuse_experiment.py`, `.github/workflows/llm-evals.yml`
  - Work: Add `deepeval` and `langfuse>=5` optional eval dependencies in `uv`; create 8 golden match fixtures (TR + EN, 2–6 players, early bankruptcy, slot replacement, and prompt-injection cases); implement deterministic assertions + 3 `GEval` metrics (`RoastFaithfulness >= 0.8`, `ToneAndSafety >= 0.8`, `LanguageAdherence >= 0.85`) using `GeminiModel` (`DEEPEVAL_TELEMETRY_OPT_OUT=YES`); wire Langfuse Dataset `overbid-roast-golden` experiment score reporting and path-filtered `llm-evals.yml`.
  - Proof: `uv --directory tools/pipeline run pytest evals/test_roast_judge_eval.py -m "not live_llm"`

### Phase 3 — Offline Content & Asset Pipeline (`tools/pipeline`) + 3 MVP Themes

- [x] **Commit 13:** `feat(pipeline): scaffold Python uv project with Pydantic v2 batch theme generator`
  - Files: `tools/pipeline/pyproject.toml`, `tools/pipeline/src/overbid_pipeline/__init__.py`, `tools/pipeline/src/overbid_pipeline/models.py`, `tools/pipeline/src/overbid_pipeline/generate_theme.py`, `tools/pipeline/tests/test_models.py`
  - Work: Set up `uv` venv, define strict Pydantic v2 models enforcing `base_value` tier quotas (cheap/trap/mid/star), `0–100%` scene bounds, and TR/EN strings; implement `google-genai` batch generator.
  - Proof: `uv --directory tools/pipeline run pytest`
- [x] **Commit 14:** `feat(pipeline): add rembg/Pillow WebP processor, R2 uploader and D1 seed exporter`
  - Files: `tools/pipeline/src/overbid_pipeline/process_assets.py`, `tools/pipeline/src/overbid_pipeline/publish.py`, `tools/pipeline/src/overbid_pipeline/cli.py`, `tools/pipeline/tests/test_pipeline.py`
  - Work: Implement automated background removal (`rembg`), alpha crop + WebP optimization (`Pillow`), R2 upload helper, and idempotent D1 seed SQL generator.
  - Proof: `uv --directory tools/pipeline run pytest`
- [x] **Commit 15:** `feat(content): generate and validate 3 MVP themes (Room, Pirate Ship, Zombie Crew) with assets`
  - Files: `tools/pipeline/output/themes.json`, `apps/web/drizzle/seed_mvp_themes.sql` (and WebP assets uploaded to R2 bucket `overbid-assets`)
  - Work: Generate 3 themes (`dream-room` [`scene_slots`], `pirate-ship` [`scene_slots`], `zombie-crew` [`ordered_slots`, illustrated survivor character portraits]), 30–35 items each with TR/EN copy and `slot_key` / `%` coordinates / `z_index`; generate master-style base scenes + item/character illustrations via `image-generator`; run `rembg` + `<60 KB` WebP optimization; upload to R2; apply D1 seed locally and remotely; visually verify scene coordinates and layering in the browser.
  - Proof: `uv --directory tools/pipeline run overbid-pipeline validate tools/pipeline/output/themes.json`

### Phase 4 — Frontend SPA (`apps/web/src/client`)

- [x] **Commit 16:** `feat(web): scaffold React 19 Vite Tailwind v4 SPA with i18n (TR/EN), Zustand, Howler and PlatformAdapter`
  - Files: `apps/web/vite.config.ts`, `apps/web/index.html`, `apps/web/src/client/main.tsx`, `apps/web/src/client/App.tsx`, `apps/web/src/client/index.css`, `apps/web/src/client/platform/*`, `apps/web/src/client/i18n/*`, `apps/web/src/client/audio/soundManager.ts`, `apps/web/src/client/store/useGameStore.ts`
  - Work: Wire `@cloudflare/vite-plugin`, Tailwind v4 `@theme` design tokens, `wouter` routes (`/`, `/room/:code`, `/match/:id`), TR/EN switcher, Howler.js SFX unlock, and `WebPlatformAdapter`.
  - Proof: `pnpm --filter @overbid/web build; pnpm --filter @overbid/web exec tsc --noEmit`
- [x] **Commit 17:** `feat(web): build home, zero-friction guest lobby, seat configuration and quick match UI`
  - Files: `apps/web/src/client/pages/HomePage.tsx`, `apps/web/src/client/pages/LobbyPage.tsx`, `apps/web/src/client/components/SeatConfigurator.tsx`
  - Work: Build nickname input, Quick Match queue screen with live wait indicator, Private room creation/invite link copy, and Host lobby controls (theme picker, budget `$20/$30/$40/$50/$100`, slots `3–6`, turn clock `8s/10s`, 2–6 seats human/bot/closed + personality).
  - Proof: `pnpm --filter @overbid/web build`
- [x] **Commit 18:** `feat(web): build auction arena, pre-pass controls, chat/taunts and multi-player strip`
  - Files: `apps/web/src/client/pages/MatchPage.tsx`, `apps/web/src/client/components/AuctionArena.tsx`, `apps/web/src/client/components/PlayerStrip.tsx`, `apps/web/src/client/components/ChatTauntPanel.tsx`
  - Work: Build active item showcase, local smooth countdown bar synced to `turnEndsAtMs`, scaled quick-bid buttons + Pass + Pre-Pass toggle, top multi-player strip with tap-to-peek drawer for rivals' scenes, and free chat + Quick Taunts + per-player Mute.
  - Proof: `pnpm --filter @overbid/web build`
- [x] **Commit 19:** `feat(web): build layered DOM visual scene with Motion animations and slot replacement warning`
  - Files: `apps/web/src/client/components/LayeredScene.tsx`, `apps/web/src/client/components/OrderedSlotBoard.tsx`
  - Work: Render each item's illustrated WebP prominently on the active Auction Card before animating it into the scene/roster; build fixed `aspect-ratio` `bg.webp` + `%` absolute-positioned item WebPs with `zIndex`, GPU-only (`transform`/`opacity`) Motion acquisition animations, `ordered_slots` card roster for Zombie Crew theme, and visible slot-replacement warning badge during bidding.
  - Proof: `pnpm --filter @overbid/web build`
- [x] **Commit 20:** `feat(web): build streaming LLM roast podium, HTML5 Canvas result card export and instant rematch`
  - Files: `apps/web/src/client/components/RoastPodium.tsx`, `apps/web/src/client/pages/ResultPermalinkPage.tsx`, `apps/web/src/client/canvas/resultCard.ts`
  - Work: Stream `judge_chunk` roasts replacing `{{p1}}..{{pN}}` placeholders cleanly, handle `judge_reset` seamlessly, render top-player side-by-side HTML5 Canvas result card (`crossOrigin="anonymous"` R2 assets -> PNG download / Web Share), and wire Instant Rematch.
  - Proof: `pnpm --filter @overbid/web build; pnpm test`

### Phase 5 — Verification, Deploy & Plan Archive

- [ ] **Commit 21:** `ci(deploy): add GitHub Actions auto-deploy workflow for D1 migrations and Cloudflare Workers`
  - Files: `.github/workflows/deploy.yml`
  - Work: Configure `push` on `main` + `workflow_dispatch` with `concurrency: { group: deploy-production, cancel-in-progress: false }`, full Tier 1–2 test + `vite build` gate, `pnpm --filter @overbid/web exec wrangler d1 migrations apply overbid-db --remote` (`NO_D1_WARNING: true`), `cloudflare/wrangler-action@v4` deploy, and post-deploy `/api/health` check; verify required GitHub `production` environment secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) and Cloudflare runtime secrets (`wrangler secret put GOOGLE_GENERATIVE_AI_API_KEY`, `LANGFUSE_SECRET_KEY`).
  - Proof: `pnpm biome check . && pnpm test && pnpm --filter @overbid/web build`
- [ ] **Commit 22:** `test(e2e): verify visual scene alignment, full multiplayer flow and live production deploy`
  - Files: `apps/web/test/e2e-smoke.test.ts` (if scripted checks added), `docs/NOW.md`
  - Work: Run full `pnpm biome check .`, `pnpm test`, `uv --directory tools/pipeline run pytest`, and live DeepEval/Langfuse Golden Eval (`ENABLE_EVAL_HARNESS=true`); run local `pnpm dev` and visually verify all 3 themes' scene alignment/z-index, 2–6 player/bot bidding, Pre-Pass, early bankruptcy, streaming LLM Roast Judge, Langfuse trace delivery, and PNG result card download in browser; push `main` to verify GitHub Actions `deploy.yml` auto-deploy + remote D1 migrations/seed + live `/api/health` smoke check.
  - Proof: `pnpm biome check . && pnpm test && pnpm --filter @overbid/web build`
- [ ] **Final Commit:** `docs(plans): archive overbid-mvp plan and update docs/NOW.md`
  - Files: `docs/plans/archive/overbid-mvp.md`, `docs/NOW.md`
  - Work: Move `docs/plans/active/overbid-mvp.md` to `docs/plans/archive/overbid-mvp.md` with all `[x]` checked, update `docs/NOW.md` milestone to shipped MVP v1, and verify CI green.
  - Proof: `pnpm biome check . && pnpm test`

---

## 7. Pitfalls & Platform Guardrails

1. **Windows Shell & EOL:** Commands run in PowerShell on Windows; use `;` instead of `&&` when chaining in PowerShell 5.1, enforce LF via `.gitattributes` / Biome so `.githooks/pre-commit` POSIX shell scripts execute cleanly under Git for Windows.
2. **DO Single-Alarm Overwrite:** Calling `ctx.storage.setAlarm()` overwrites any prior alarm. Never call `setAlarm` directly outside `AlarmScheduler.syncNextAlarm()`.
3. **DO Hibernation Leaks:** Any `setTimeout`, `setInterval`, or unawaited outbound fetch keeps the DO pinned in memory and bills wall-clock GB-s. Only use `AlarmScheduler`.
4. **SQLite Row-Write Cost:** Every secondary index update counts as an extra SQLite row write. Keep `room_state` as a single snapshot row and avoid unnecessary indexes on `scheduled_events`.
5. **R2 Canvas Tainting:** Drawing R2 WebPs onto `<canvas>` for PNG export will throw `SecurityError` unless R2 serves `Access-Control-Allow-Origin` and `Image()` sets `crossOrigin = "anonymous"` before setting `src`.
6. **AI Gateway Mid-Stream Drop:** AI Gateway automatic fallback only fires before TTFT. `GameRoomDO` must wrap `fullStream` in `try/catch` and emit `judge_reset` before switching to Workers AI fallback.
7. **LLM Positional Bias & Injection:** Always shuffle contestant order (`p1..pN`), omit user nicknames/chat from the prompt, and keep roast reasoning before rankings/winner in the Zod schema.
8. **iOS Safari Audio Unlock:** `Howler.js` WebAudio stays muted on iOS until resumed inside a user tap handler; call `Howler.ctx?.resume()` on the first Join/Bid button click.
9. **Public Repo Secret Hygiene:** Because `cewjh/overbid` is Public, verify `.dev.vars` is never staged, rotate any API key ever pasted in chat before production launch, and enforce secret pattern checks in `.githooks/pre-commit`.
10. **Langfuse on Cloudflare Workers & DeepEval CI:** Always flush OTLP HTTP ingestion inside `ctx.waitUntil(...)` with header `x-langfuse-ingestion-version: 4` and fail-open `try/catch`; never bundle `@opentelemetry/sdk-node` in DOs, and always set `DEEPEVAL_TELEMETRY_OPT_OUT=YES` in local/CI evals.
11. **CI/CD Migration Ordering & Public Repo Secrets:** Always run `wrangler d1 migrations apply --remote` before `wrangler deploy`, lock `deploy-production` concurrency (`cancel-in-progress: false`), and never grant `CLOUDFLARE_API_TOKEN` to external fork PRs.

---

## 8. Fresh-Session Opener (Copy & Paste into New Chat)

> Read `docs/NOW.md`, `docs/INVARIANTS.md`, and `docs/plans/active/overbid-mvp.md`. Execute the plan commit-by-commit strictly within the listed File Scope without exploring unrelated directories or re-debating Ruled Out choices. Run every commit's Proof command before committing, check off the plan checkboxes after each commit, and keep `docs/NOW.md` updated. Start with Commit 1 (`Phase 0`).
