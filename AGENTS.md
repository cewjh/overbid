# AGENTS.md — `overbid` Engineering Harness

`overbid` is a real-time 2–6 player visual auction party game on Cloudflare Workers, PartyServer Durable Objects, D1, R2, and AI Gateway, with a Python `uv` offline content & DeepEval pipeline.

## Essential Reading (In Order)
- [`docs/NOW.md`](./docs/NOW.md) — Current milestone, active work, and standing pointers.
- [`docs/INVARIANTS.md`](./docs/INVARIANTS.md) — Non-negotiable security, DO hibernation, LLM fairness, Canvas CORS, and CI/CD rules.
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — System topology, state machine, Zod protocol, DO/D1/R2 schemas, 3-tier testing, and auto-deploy.
- [`docs/plans/active/`](./docs/plans/active/) — Active task plans (completed plans live in [`docs/plans/archive/`](./docs/plans/archive/)).

## Workspace Commands
- `pnpm biome check .` — Lint & format check (Tier 1).
- `pnpm typecheck` — TypeScript check across workspace packages (Tier 2).
- `pnpm --filter @overbid/game-core test` — Pure auction state machine & Utility AI bot tests (Tier 1).
- `pnpm --filter @overbid/web test` — Cloudflare Worker/DO/D1/Judge Vitest pool tests (Tier 2).
- `pnpm --filter @overbid/web build` — Production Vite + `@cloudflare/vite-plugin` build (Tier 2).
- `uv --directory tools/pipeline run pytest -m "not live_llm"` — Offline pipeline & deterministic eval tests (Tier 2). If `uv` is not in `PATH` on Windows, use `$env:USERPROFILE\.local\bin\uv.exe` or `tools/pipeline/.venv/Scripts/{pytest,overbid-pipeline,python}.exe`.

## Non-Negotiable Rules (Summary)
1. **Public Repo Secret Hygiene:** Never commit `.dev.vars`, `.env`, `*.key`, or API tokens (`AIza...`, `sk-...`, `sk-lf-...`, `AQ....`). Local Worker secrets live in `apps/web/.dev.vars` and Python pipeline secrets live in `tools/pipeline/.env` (none required at repo root).
2. **Pure Core Boundary:** `packages/game-core` must never import `cloudflare:*`, `partyserver`, React, DOM/Window APIs, or network clients.
3. **DO Single-Alarm & Hibernation:** Never use `setTimeout` or `setInterval` in Durable Objects; route all timers through `AlarmScheduler` + SQLite `scheduled_events`.
4. **LLM Judge Anonymity & Order:** Fisher-Yates shuffle contestants, pass `p1..pN` only (zero raw nicknames/chat), keep roast/commentary before `rankings` and `winner_id`.
5. **Canvas Export Integrity:** Never use `html2canvas`/`html-to-image`; render directly on `<canvas>` with `crossOrigin="anonymous"` R2 assets.
6. **On-Demand Skills:** Load `.agents/skills/cf-do-rules/SKILL.md` for DO/Worker changes, `.agents/skills/game-core-testing/SKILL.md` for `game-core` changes, and `.agents/skills/theme-asset-production/SKILL.md` when creating themes, prompts, or WebP cutouts.
