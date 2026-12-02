# NOW — Current Workspace State

- **Last updated:** 2026-12-01
- **Current milestone:** Phase 4 in progress — Commit 16 complete (React 19 + Vite 8 + Tailwind v4 + Zustand + Howler + PlatformAdapter).

## Next, in Order
1. Complete Phase 4 (Commits 17–20: Home/Lobby, AuctionArena, LayeredScene/OrderedSlotBoard, RoastPodium/Canvas).
2. Finalize Commit 15 (BiRefNet cutouts + photorealistic sheets once image quota resets, upload R2, seed D1).
2. Execute Phase 2 (`apps/web/src/server` + `tools/pipeline/evals`: Commits 7–12 — D1, DO scheduler/rooms/matchmaker, Roast Judge + Langfuse OTLP, DeepEval).
3. Execute Phase 3 (`tools/pipeline`: Commits 13–15 — offline content & asset pipeline + 3 MVP themes to R2/D1).
4. Execute Phase 4–5 (React 19 SPA, layered DOM scene, Canvas result card, E2E verification, production deploy).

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
