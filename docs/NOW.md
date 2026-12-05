# NOW — Current Workspace State

- **Last updated:** 2026-12-05
- **Current milestone:** Overbid v2 + 6th Playable Theme (`desert-island`) — `https://overbid.cewjh-i.workers.dev` (6 themes, 238 total items).

## Shipped in v2 (Tasks 1–6)
1. **Collection Showcase & AI Final Scene (`task-1`):** Removed `slot_key` item overwrite mechanic; added unified `CollectionShowcase` grid (item tags hidden from UI) and simplified host ON/OFF `AiSceneSettings` (`top_k: 2` default: renders top 2 ranked players across 2P and 3+ matches, backed by extensible policy/entitlement resolver, `GameRoomDO` `ctx.waitUntil`, R2 `matches/{matchId}/scene-{playerId}.{ext}`, D1 snapshot, and `scene_render_update` WS push).
2. **Theme Asset Production Skill (`task-2`):** Packaged verified 4×4 DSLR photography sheet generation, memory-safe BiRefNet alpha cutout + dark-bg quality audit, R2 CORS upload, and idempotent D1 seeding into `.agents/skills/theme-asset-production/SKILL.md`.
3. **Editorial Auction House UI/UX (`task-3`):** Ground-up redesign with dual selectable UI themes — **`gallery` (Light Editorial Auction Catalog, default)** and **`salon` (Dark Night Auction Salon)** — `Playfair Display` + `Plus Jakarta Sans` + `JetBrains Mono`, progressive-disclosure Lobby drawer, keyboard shortcuts (`1`/`2`/`3`/`P`) + collapsible chat in Match, theme-aware `<canvas>` PNG export, and accessibility hardening.
4. **Pizza Craft Theme (`pizza-craft`, 48 items):** Added bilingual 4th theme (`Usta İşi Pizza: Taş Fırın Atölyesi` / `Pizza Craft: Stone Oven Atelier`) with 49 DSLR WebP assets uploaded to R2, D1 seeded across 4 themes (`142` items total), and 2×2 theme selector grid shipped live in `HomePage.tsx` and `LobbyPage.tsx`.
5. **Private Garage Theme (`car-garage`, 48 vehicles):** Added bilingual 5th theme (`Özel Garaj` / `Private Garage`) with 49 DSLR WebP assets uploaded to R2, D1 seeded across 5 themes (`190` items total), and 5-theme responsive selector grid (`grid-cols-2 sm:grid-cols-3` on `HomePage`, `grid-cols-2` on `LobbyPage`) shipped live.
6. **Desert Island Survival Theme (`desert-island`, 48 items):** Added bilingual 6th theme (`Issız Ada Hayatta Kalma` / `Desert Island Survival`, items-only with 4 absurd traps) with 49 DSLR WebP assets uploaded to R2, D1 seeded across 6 themes (`238` items total), and 6-theme `FALLBACK_THEMES` + exact symmetric `3×2` / `2×3` UI grids shipped live.

## Active Experimental Plan (Awaiting Approval)
- **Live 2.5D Scene POC (`breakfast-table`):** Detailed local-only plan documented in [`docs/plans/active/exp-breakfast-live-scene.md`](./plans/active/exp-breakfast-live-scene.md) — tests zero-extra-cost real-time 2.5D compositing + Dynamic Reflow on an isolated `exp/breakfast-live-scene` branch/worktree (zero push, zero remote R2/D1 writes). **Awaiting user approval before starting.**

## Next, in Order
1. Add GitHub `production` environment secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID = 8e48bfbe0756e8e730d36d9a1b2f836a`) in repo settings to activate automated GitHub Actions deploys (`.github/workflows/deploy.yml`).
2. **AI Final Scene Render (`SCENE_RENDER_PROVIDER = "auto"`):** Defaults to free Cloudflare Workers AI (`flux-2-klein-4b` → `flux-1-schnell`, 10,000 free Neurons/day), falling back to paid Gemini (`gemini-2.5-flash-image`), then `fal.ai` (`FAL_KEY`), and fail-open Collection Showcase.

## Locked Decisions
- **Repo:** `cewjh/overbid` (`main`, strict `.gitignore` + secret scan).
- **Stack:** Monorepo `pnpm workspaces`; Live runtime TS (`React 19 + Vite + Tailwind v4 + Motion + Zustand + Howler.js` + `@cloudflare/vite-plugin` + `Hono` + `PartyServer` DO/SQLite + `Drizzle/D1` + `R2` + `Vercel AI SDK + Zod + CF AI Gateway + Langfuse OTLP`); Offline pipeline & evals Python 3.13 + `uv` + `Pydantic v2` + `google-genai` + `rembg` + `Pillow` + `DeepEval` + `Langfuse`.

## Standing Context (Read Only When Needed)
- Archived Plans: [`docs/plans/archive/overbid-mvp.md`](./plans/archive/overbid-mvp.md), [`docs/plans/archive/task-1-showcase-and-ai-scene.md`](./plans/archive/task-1-showcase-and-ai-scene.md), [`docs/plans/archive/task-2-theme-asset-skill.md`](./plans/archive/task-2-theme-asset-skill.md), [`docs/plans/archive/task-3-ui-ux-redesign.md`](./plans/archive/task-3-ui-ux-redesign.md), [`docs/plans/archive/theme-pizza.md`](./plans/archive/theme-pizza.md), [`docs/plans/archive/theme-car-garage.md`](./plans/archive/theme-car-garage.md), [`docs/plans/archive/theme-desert-island.md`](./plans/archive/theme-desert-island.md)
- Architecture & Invariants: [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md) | [`docs/INVARIANTS.md`](./INVARIANTS.md)
