# NOW — Current Workspace State

- **Last updated:** 2026-12-09
- **Current milestone:** Overbid v2 + 48-Item Parity & Live 2.5D Engine — `https://overbid.cewjh-i.workers.dev` (**9 themes × 48 = 432 items**, all on Cloudflare R2). Phase A 2.5D cleanup shipped (17 items across `cigkofte-durum` & `lakeside-camp`); Phase B (`breakfast-table` 5 items) queued after image-generator quota reset.

## Shipped Recently
1. **Collection Showcase & AI Final Scene (`task-1`):** `CollectionShowcase` grid + host ON/OFF `AiSceneSettings` (`GameRoomDO` `ctx.waitUntil`, R2 snapshot, `scene_render_update`).
2. **Theme Asset & 2.5D Quality Skills:** DSLR 4×4 sheets + BiRefNet + `#141821` audit + R2 CORS + D1 seed ([`theme-asset-production`](../.agents/skills/theme-asset-production/SKILL.md)); physical scale + Safari-safe shadows + quality gates ([`scene-25d-quality`](../.agents/skills/scene-25d-quality/SKILL.md)).
3. **Editorial Auction House UI (`task-3`) + 2.5D Mode Badges (`ui-25d-mode-badges`):** `gallery` / `salon` UI themes, shortcuts (`1`/`2`/`3`/`P`), Lobby drawer, `<canvas>` PNG export, shared `ThemeSelectorGrid` + `FALLBACK_THEMES`, and minimal `2.5D` + `FlaskConical` corner pill w/ tooltip.
4. **48-Item Parity & 2.5D Physical Cleanup (`432` total items, all on R2):**
   - **Showcase (`6`):** `dream-room` (48), `pirate-ship` (48), `zombie-crew` (48), `pizza-craft` (48), `car-garage` (48), `desert-island` (48).
   - **Live 2.5D (`3`):** `breakfast-table` (48), `lakeside-camp` (48, shore + lake; Phase A replaced 8 items incl. flat-waterline craft & grounded shore gear), `cigkofte-durum` (48, 43 `wrap_interior` + 5 drinks-only `counter_side`; Phase A replaced 9 off-wrap items/side plates).
5. **2.5D Quality Gate (`250` combos/theme):** `sceneQuality.ts`, Tier 1 regressions (`sceneQuality.test.ts`), and Tier 2 250-trial sweep (`sceneQualityGate.test.ts`).

## Next, in Order
1. **Phase B (`breakfast-table` 5 items):** Replace `glass-cola-bottle`, `antique-copper-samovar`, `maple-berry-pancake-stack`, `avocado-sourdough-toast-plate`, `berry-granola-yogurt-bowl` once `image-generator` rolling quota resets.
2. Add GitHub `production` secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID = 8e48bfbe0756e8e730d36d9a1b2f836a`) to enable automated `.github/workflows/deploy.yml`.
3. Monitor Workers AI / Gemini / `fal.ai` final AI scene renders across live 9-theme matches.

## Locked Decisions
- **Repo:** `cewjh/overbid` (`main`, strict `.gitignore` + pre-commit secret scan).
- **Stack:** `pnpm` monorepo; TS (`React 19 + Vite + Tailwind v4 + Motion + Zustand + Howler.js` + `@cloudflare/vite-plugin` + `Hono` + `PartyServer` DO/SQLite + `Drizzle/D1` + `R2` + `Vercel AI SDK + Zod + CF AI Gateway + Langfuse OTLP`); Python 3.13 + `uv` + `google-genai` + `rembg` + `DeepEval` + `Langfuse`.

## Standing Context (Read Only When Needed)
- Archived Plans: `docs/plans/archive/` (`48-item-expansion-master.md`, `ui-25d-mode-badges.md`, `expand-*-48.md`, `overbid-mvp.md`, `task-1..3`, `theme-*.md`, `exp-breakfast-live-scene.md`, `scene-quality-testing.md`)
- Architecture & Invariants: [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md) | [`docs/INVARIANTS.md`](./INVARIANTS.md)
