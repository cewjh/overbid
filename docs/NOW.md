# NOW — Current Workspace State

- **Last updated:** 2026-12-02
- **Current milestone:** Phase 3 & 4 complete (Commit 15 DSLR photorealistic assets + R2/D1 seeded) — starting Phase 5 deploy & verification.

## Next, in Order
1. Commit 21: add `.github/workflows/deploy.yml`, deploy Worker + runtime secrets (`wrangler secret put`), configure GitHub secrets.
2. Commit 22: Tier 3 browser E2E (`browser` subagent), live DeepEval/Langfuse check, live `/api/health` smoke test.
3. Final Commit: archive `overbid-mvp.md`, finalize `docs/NOW.md`, push `main`.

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
