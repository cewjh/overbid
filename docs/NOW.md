# NOW — Current Workspace State

- **Last updated:** 2026-12-01
- **Current milestone:** Phase 0 in progress — Commit 1 complete (monorepo + GitHub `cewjh/overbid` initialized).

## Next, in Order
1. Complete Phase 0 (Commit 2: harness/hooks/CI; Commit 3: Wrangler, D1, R2 CORS, AI Gateway).
2. Execute Phase 1 (`packages/game-core`: turn-based auction engine, Utility AI bot, Zod WS protocol, Vitest suite).
3. Execute Phase 2 (Cloudflare Worker, Hono API, PartyServer `GameRoomDO` + `MatchmakerDO`, D1 Drizzle, Vercel AI SDK + AI Gateway Roast Judge, DeepEval/Langfuse evals).
4. Execute Phase 3 (`tools/pipeline` Python/Pydantic v2 offline content & asset pipeline + 3 MVP themes to R2/D1).
5. Execute Phase 4–5 (React 19 SPA, layered DOM scene, Canvas result card, i18n TR/EN, E2E verification, production deploy).

## Locked Decisions
- **Repo:** `cewjh/overbid` (Public, strict `.gitignore` + secret scan).
- **Stack:** Monorepo `pnpm workspaces`; Live runtime TS (`React 19 + Vite + Tailwind v4 + Motion + Zustand + Howler.js` + `@cloudflare/vite-plugin` + `Hono` + `PartyServer` DO/SQLite + `Drizzle/D1` + `R2` + `Vercel AI SDK + Zod + CF AI Gateway + Langfuse OTLP`); Offline pipeline & evals Python 3.13 + `uv` + `Pydantic v2` + `google-genai` + `rembg` + `Pillow` + `DeepEval` + `Langfuse`.
- **Core Rules:** 2–6 players (human/bot/closed seats), configurable budget (`$20/$30/$40/$50/$100`), turn-based auction with rotating mandatory opening bid (`minStep`, no item burning), Pass-Out + Pre-Pass, 8–10s shot clock, early bankruptcy allowed (no reserve lock), seeded Fisher-Yates item order, TR+EN i18n with English LLM system prompt + dynamic `output_language`.

## Open Questions
- None

## Standing Context (Read Only When Needed)
- Active Plan: [`docs/plans/active/overbid-mvp.md`](./plans/active/overbid-mvp.md)
- Architecture: [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md)
- Invariants: [`docs/INVARIANTS.md`](./INVARIANTS.md)
- Backlog: [`docs/backlog.md`](./backlog.md)
- Platform Notes: [`docs/platform-notes.md`](./platform-notes.md)
