# NOW — Current Workspace State

- **Last updated:** 2026-12-02
- **Current milestone:** MVP v1 Shipped Live — `https://overbid.cewjh-i.workers.dev` (3 themes, 94 DSLR assets on R2, remote D1 + DO + Roast Judge + Langfuse OTLP verified).

## Next, in Order
1. Add GitHub `production` environment secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID = 8e48bfbe0756e8e730d36d9a1b2f836a`) in repo settings to activate automated GitHub Actions deploys (`.github/workflows/deploy.yml`).
2. Review photorealistic dark-bg asset previews; if approved, package the DSLR + BiRefNet pipeline into `.agents/skills/theme-asset-production/SKILL.md` for future themes.
3. Optional: inspect UI interactively on `https://overbid.cewjh-i.workers.dev` (Chrome DevTools subagent was skipped as `DevToolsActivePort` was not enabled).

## Locked Decisions
- **Repo:** `cewjh/overbid` (Public, strict `.gitignore` + secret scan).
- **Stack:** Monorepo `pnpm workspaces`; Live runtime TS (`React 19 + Vite + Tailwind v4 + Motion + Zustand + Howler.js` + `@cloudflare/vite-plugin` + `Hono` + `PartyServer` DO/SQLite + `Drizzle/D1` + `R2` + `Vercel AI SDK + Zod + CF AI Gateway + Langfuse OTLP`); Offline pipeline & evals Python 3.13 + `uv` + `Pydantic v2` + `google-genai` + `rembg` + `Pillow` + `DeepEval` + `Langfuse`.
- **Core Rules:** 2–6 players (human/bot/closed seats), configurable budget (`$20/$30/$40/$50/$100`), turn-based auction with rotating mandatory opening bid (`minStep`, no item burning), Pass-Out + Pre-Pass, 8–10s shot clock, early bankruptcy allowed (no reserve lock), seeded Fisher-Yates item order, TR+EN i18n with English LLM system prompt + dynamic `output_language`.

## Open Questions
- None

## Standing Context (Read Only When Needed)
- Archived Plan: [`docs/plans/archive/overbid-mvp.md`](./plans/archive/overbid-mvp.md)
- Architecture: [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md)
- Invariants: [`docs/INVARIANTS.md`](./INVARIANTS.md)
- Backlog: [`docs/backlog.md`](./backlog.md)
- Platform Notes: [`docs/platform-notes.md`](./platform-notes.md)
