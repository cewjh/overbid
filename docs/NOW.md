# NOW — Current Workspace State

- **Last updated:** 2026-12-06
- **Current milestone:** Overbid v2 + Live 2.5D Scene Engine (`breakfast-table`, `lakeside-camp` & `cigkofte-durum`) — `https://overbid.cewjh-i.workers.dev` (9 themes, 286 total items).

## Shipped in v2 (Tasks 1–9)
1. **Collection Showcase & AI Final Scene (`task-1`):** Unified `CollectionShowcase` grid (tags hidden) and host ON/OFF `AiSceneSettings` (`top_k: 2` default via `GameRoomDO` `ctx.waitUntil`, R2 snapshot, and `scene_render_update` WS push).
2. **Theme Asset Production Skill (`task-2`):** Packaged 4×4 DSLR sheet generation, BiRefNet alpha cutout + dark-bg audit, R2 CORS upload, and D1 seeding into [`.agents/skills/theme-asset-production/SKILL.md`](../.agents/skills/theme-asset-production/SKILL.md).
3. **Editorial Auction House UI/UX (`task-3`):** Dual `gallery` / `salon` UI themes, `Playfair Display` + `Plus Jakarta Sans` + `JetBrains Mono`, Lobby settings drawer, shortcuts (`1`/`2`/`3`/`P`), and `<canvas>` PNG export.
4. **Pizza Craft (`pizza-craft`, 48 items):** Added bilingual 4th theme (49 R2 WebP assets) and responsive theme selector grids.
5. **Private Garage (`car-garage`, 48 vehicles):** Added bilingual 5th theme (49 R2 WebP assets) to live `HomePage.tsx` & `LobbyPage.tsx` selectors.
6. **Desert Island Survival (`desert-island`, 48 items):** Added bilingual 6th theme (49 R2 WebP assets, 4 traps) to D1 & `FALLBACK_THEMES`.
7. **Live 2.5D Scene Engine + Two Real-Time Themes (`breakfast-table` & `lakeside-camp`, 16 items each):** Shipped `sceneLayout.ts` PBD multi-zone compositor, Safari-native `octx.shadowBlur` cast shadows, water wave reflections (`isWaterZone`), 6-slot visual inventory strip, and `RoastPodium` `Canlı Sahne | Ürün Vitrini` (+ `AI Sahne`) toggle.
8. **2.5D Scene Quality Gate & Skill:** Added pure TS `sceneQuality.ts` evaluator, Tier 1 screenshot regressions (`sceneQuality.test.ts`), Tier 2 150-combo per-theme sweep (`sceneQualityGate.test.ts`), and [`.agents/skills/scene-25d-quality/SKILL.md`](../.agents/skills/scene-25d-quality/SKILL.md).
9. **Cigkofte Wrap + `layered_stack` Mode (`cigkofte-durum`, 16 items):** Extracted `polygonGeometry.ts`, `layeredLayout.ts`, and `drizzle.ts`; added 20-vertex `boundaryPolygon` containment, Bridson Poisson-disk scattering, interleaved Z-order, rotation/flip transforms, and Safari-safe Bezier sauce drizzles.

## Next, in Order
1. Add GitHub `production` environment secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID = 8e48bfbe0756e8e730d36d9a1b2f836a`) in repo settings to activate automated GitHub Actions deploys (`.github/workflows/deploy.yml`).
2. Monitor Workers AI (`flux-2-klein-4b` → `flux-1-schnell`) / Gemini / `fal.ai` final AI scene renders across live 9-theme matches.

## Locked Decisions
- **Repo:** `cewjh/overbid` (`main`, strict `.gitignore` + pre-commit secret scan).
- **Stack:** Monorepo `pnpm workspaces`; Live runtime TS (`React 19 + Vite + Tailwind v4 + Motion + Zustand + Howler.js` + `@cloudflare/vite-plugin` + `Hono` + `PartyServer` DO/SQLite + `Drizzle/D1` + `R2` + `Vercel AI SDK + Zod + CF AI Gateway + Langfuse OTLP`); Offline pipeline Python 3.13 + `uv` + `google-genai` + `rembg` + `DeepEval` + `Langfuse`.

## Standing Context (Read Only When Needed)
- Archived Plans: [`overbid-mvp.md`](./plans/archive/overbid-mvp.md), [`task-1-showcase-and-ai-scene.md`](./plans/archive/task-1-showcase-and-ai-scene.md), [`task-2-theme-asset-skill.md`](./plans/archive/task-2-theme-asset-skill.md), [`task-3-ui-ux-redesign.md`](./plans/archive/task-3-ui-ux-redesign.md), [`theme-pizza.md`](./plans/archive/theme-pizza.md), [`theme-car-garage.md`](./plans/archive/theme-car-garage.md), [`theme-desert-island.md`](./plans/archive/theme-desert-island.md), [`exp-breakfast-live-scene.md`](./plans/archive/exp-breakfast-live-scene.md), [`scene-quality-testing.md`](./plans/archive/scene-quality-testing.md), [`theme-cigkofte-durum.md`](./plans/archive/theme-cigkofte-durum.md)
- Architecture & Invariants: [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md) | [`docs/INVARIANTS.md`](./INVARIANTS.md)
