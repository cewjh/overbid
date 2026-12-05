# Experimental Plan — Turkish Breakfast Feast (`breakfast-table`) & Real-Time 2.5D Live Scene Engine

- **Status:** Ready for Visual Review — local branch `exp/breakfast-live-scene`
- **Milestone Target:** Local-only POC validating zero-extra-cost real-time 2.5D compositing + Dynamic Reflow
- **Depends On:** None (strictly isolated from production themes, remote R2, and remote D1)

> **Fresh-Session Required Reading Order:**
> 1. [`AGENTS.md`](../../../AGENTS.md)
> 2. [`docs/NOW.md`](../../NOW.md)
> 3. [`docs/INVARIANTS.md`](../../INVARIANTS.md)
> 4. [`.agents/skills/theme-asset-production/SKILL.md`](../../../.agents/skills/theme-asset-production/SKILL.md)
> 5. [`.agents/skills/theme-asset-production/references/prompt-templates.md`](../../../.agents/skills/theme-asset-production/references/prompt-templates.md)
> 6. This plan (`docs/plans/active/exp-breakfast-live-scene.md`)

> **Isolation & Git Hygiene Rules:**
> - **Local-only execution:** Work strictly on an isolated branch/worktree (`exp/breakfast-live-scene`). **Never `git push`**, **never upload to remote R2** (`overbid-assets`), and **never write to remote D1** (`overbid-db --remote`) during this POC.
> - **Uncommitted `desert-island` guard:** `main` currently carries uncommitted `desert-island` changes (`HomePage.tsx`, `LobbyPage.tsx`, `e2e-smoke.test.ts`, `themes.json`, `docs/plans/active/theme-desert-island.md`). Before starting Step 1, isolate cleanly via `git worktree add ../overbid-exp-breakfast -b exp/breakfast-live-scene HEAD` (or confirm stashing/committing `desert-island` first) so experimental changes never mix with `desert-island`.
> - **Zero production impact:** Existing themes and `CollectionShowcase.tsx` remain untouched. Only `breakfast-table` routes to the experimental 2.5D live scene engine.
> - **Windows Toolchain Note:** If `uv` is not on default `PATH`, invoke `& "$env:USERPROFILE\.local\bin\uv.exe" --directory tools/pipeline run ...` or call `tools/pipeline/.venv/Scripts/{overbid-pipeline,python,pytest}.exe` directly.

---

## 1. Locked Theme Identity, Camera Lock & 2.5D Architecture Decisions

### 1.1 Theme Identity & Local-Only Asset Routing
- **`id`:** `"theme-breakfast-table"`
- **`slug`:** `"breakfast-table"`
- **`title`:** `{ "tr": "Serpme Kahvaltı Sofrası", "en": "Turkish Breakfast Feast" }`
- **`desc`:** `{ "tr": "Geniş ahşap kahvaltı sofranı bakır sahanda lezzetler, çıtır simit, bal-kaymak ve sofrayı sabote eden komik tuzaklarla gerçek zamanlı donat.", "en": "Fill your wide wooden breakfast table in real time with sizzling copper pans, crispy simit, clotted cream & honey, and absurd party traps." }`
- **`layout_mode`:** `"scene_slots"`
- **`aspect_ratio`:** `"16:9"`
- **Local Asset Keys:**
  - Backdrop: `"exp-assets/themes/breakfast-table/bg.webp"`
  - Items (`16`): `"exp-assets/themes/breakfast-table/items/<slug>.webp"`
  - Physical files live locally under `apps/web/public/exp-assets/themes/breakfast-table/` (served by Vite / Wrangler static assets from same origin).
- **Zero-Cost Local Asset URL Resolution (`apps/web/src/client/lib/assetUrl.ts`):**
  - Export `resolveAssetUrl(key: string): string`:
    - If `key.startsWith("/")` or `key.startsWith("exp-assets/")`, return `/${key.replace(/^\/+/, "")}` (same-origin local static asset, zero CORS taint, zero remote R2 dependency).
    - Otherwise return `${ASSETS_BASE}/${key}` (`https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev/${key}`).
  - Adopt `resolveAssetUrl` across experimental scene rendering and `resultCard.ts` / `CollectionShowcase.tsx` / `AuctionArena.tsx` only as needed so local `exp-assets/` keys render cleanly in both live matches and `<canvas>` PNG exports.

### 1.2 Locked Camera & Lighting Standard (The #1 Realism Lever)
- **Base Scene (`bg.webp`):**
  - `16:9` Canon EOS R5 35mm f/4 editorial DSLR photograph of an **empty** wide rustic solid-oak Turkish breakfast table shot from a **locked 35° elevated high-angle perspective**.
  - Warm natural morning window light entering from the **upper-left** (`lightDir = [-0.65, -0.76]`), soft sunlit kitchen/balcony background depth, completely clean uncluttered tabletop surface (**zero plates, zero cutlery, zero coasters, zero people, zero text**).
- **Studio `4×4` Item Contact Sheet (16 items, single `1:1` sheet):**
  - Canon EOS R5 85mm f/8 flat softbox DSLR photography on seamless `#888C94` neutral mid-gray backdrop.
  - **Every single item strictly matched to the same 35° elevated three-quarter tabletop viewing angle** as `bg.webp`.
  - Zero cast floor shadows, zero vignettes, zero grid borders, zero text/labels, generous `#888C94` padding on all 4 sides of every quadrant.

### 1.3 Offline Local Metadata Extraction (`tools/pipeline/scripts/build_exp_breakfast.py` — \$0)
- Reuses `overbid_pipeline.process_assets` (`process_background_image` capped `<= 280 KB`, `slice_grid_sheet` with memory-safe `birefnet-general` -> `birefnet-general-lite`, plus thin-object rescue from `references/prompt-templates.md` for glass/handles) and generates the mandatory `#141821` dark-background composite audit (`tools/pipeline/raw_assets/test_birefnet/breakfast-table_dark_audit.png`).
- Extracts per-item alpha geometry automatically (no paid APIs):
  - `naturalWidth`, `naturalHeight`, `aspectRatio`
  - `baselineY` (normalized `0..1` bottom contact line weighted across bottom non-transparent pixels)
  - `footprintWidthRatio` (horizontal contact width across the bottom 15% of the alpha mask)
- Extracts `bg.webp` ambient lighting profile (average tabletop warmth RGB, shadow tone RGB, luminance/contrast range) and generates `apps/web/src/client/scene25d/breakfastConfig.ts`.
- Outputs local-only idempotent SQL seed `apps/web/drizzle/seed_exp_breakfast.sql` applied **strictly with `--local`** (`--remote` is forbidden during this POC).
- `tools/pipeline/output/themes.json`, `tools/pipeline/src/overbid_pipeline/models.py`, and `apps/web/drizzle/seed_mvp_themes.sql` remain **100% untouched**.

### 1.4 Deterministic Spatial Reflow Engine (`packages/game-core/src/sceneLayout.ts`)
- Strictly pure TypeScript (zero DOM, Canvas, React, or Cloudflare imports — passes pure-core boundary tests).
- **Inputs:**
  - `items: SpatialItemInput[]` (`id`, `slug`, `heightClass: "tall" | "medium" | "low"`, `physicalScale`, `footprintW`, `synergyTags`)
  - `surface: PerspectiveSurface` (`tableQuad` in normalized `0..1` coordinates + `farScale` / `nearScale`)
  - `seed: string`
- **Algorithm (Position-Based Layout Synthesis / PBD, 40 iterations, `< 1 ms` for `1..6` items):**
  1. Maps `heightClass` to preferred depth bands on the perspective quad (`tall`: `v ∈ [0.14, 0.40]`, `medium`: `v ∈ [0.36, 0.68]`, `low`: `v ∈ [0.56, 0.88]`).
  2. **Dynamic Reflow:**
     - With `1` item: centers at the table's visual hero focal point (`u = 0.50`).
     - As items `2..6` arrive: initial anchors spread symmetrically across the surface and PBD iteratively applies:
       - **Footprint collision repulsion:** elliptical distance constraint so item bases never overlap.
       - **Synergy proximity attraction:** items sharing `synergyTags` gently pull closer together without violating collision clearance.
       - **Perspective quad boundary clamping:** 100% containment inside `tableQuad` margins.
       - **Occlusion avoidance:** keeps `tall` items behind `low` items and applies a lateral nudge if a tall item's center lines up directly behind a similar-height neighbor.
  3. **Output:** Deterministic `PlacedSceneItem[]` (`{ id, slug, x, y, scale, zIndex, depthV }`) sorted back-to-front by ground contact line `y`.

### 1.5 Real-Time 2.5D Natural Compositor (`apps/web/src/client/scene25d/`)
- Pure HTML5 `<canvas>` 2D + offscreen silhouette/grading cache (`renderer.ts` + `LiveScene25D.tsx`): zero new npm dependencies, 60 FPS on mobile `390px`, native `canvas.toBlob()` PNG export compatibility.
- **4 Realism Layers per item (drawn back-to-front):**
  1. **Directional Perspective Cast Shadow:** Offscreen alpha silhouette tinted with the background shadow tone (warm deep umber), vertically squashed (`scaleY ≈ 0.28`), skewed away from the upper-left morning window light (`skewX ≈ +0.42`), softly blurred, composited with `multiply` blend mode anchored at `baselineY`.
  2. **Contact AO Shadow:** Tight dark soft radial ellipse directly underneath `(x, baselineY)` proportional to `footprintWidth`, composited with `multiply` so items visibly rest on the wood grain.
  3. **Color & Light Harmonization:** Subtle warm morning light grading (`brightness`/`contrast`/`saturate` + faint warm directional highlight matching `bg.webp`'s ambient profile) cached per item on an offscreen canvas so per-frame render cost stays minimal.
  4. **Tactile Animation ("Juice"):** Newly won item drops gently onto the table with spring easing while its contact shadow tightens and darkens as elevation approaches `0`; existing items glide smoothly (`lerp`/spring) into their updated Dynamic Reflow coordinates.
- **Opt-In Scene Router (`apps/web/src/client/components/SceneDisplay.tsx`):**
  - Renders `<LiveScene25D>` when `themeSlug === "breakfast-table"`, and renders `<CollectionShowcase>` for all other themes (or as fail-open fallback if `<LiveScene25D>` cannot initialize).
  - Wired into `MatchPage.tsx` (main collection panel + rival peek modal), `RoastPodium.tsx`, `ResultPermalinkPage.tsx`, and `resultCard.ts`.

### 1.6 Interactive Sandbox Route (`/exp/scene`)
- Local test route (`apps/web/src/client/pages/ExpSceneSandboxPage.tsx`, registered in `App.tsx`) for rapid visual iteration without waiting on auction timers:
  - Click any of the 16 breakfast items to add/remove (`0..6` items) and observe live Dynamic Reflow.
  - One-click presets: **1 Hero**, **2 Cola + Simit Reflow**, **4 Tall + Low Synergy**, **6 Full Feast**.
  - Live tuning sliders: cast shadow opacity, shadow skew, contact AO strength, warm tint intensity.
  - Toggleable `390px` mobile frame preview + real `canvas.toBlob()` PNG export test button.

---

## 2. Complete 16-Item Roster (`breakfast-table`, Single `4×4` Sheet)

**Tier Quotas:** Star (`baseValue >= 70`): `8` · Mid (`31..69`): `4` · Trap (`trapScore >= 65` or `baseValue <= 30`): `4` · Zero slug collisions with existing 6 themes.

| # | Slug | TR Name | EN Name | Height | Scale | Value | Trap | Synergy / Anti-Synergy | Studio Visual Spec (35° Elevated DSLR, `#888C94`, No Shadow) |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `copper-tea-kettle` | Bakır Çaydanlık | Hammered Copper Double Teapot | `tall` | `1.00` | 92 | 0 | `tea,classic,hot` / `trap,cold` | Hammered Anatolian copper two-tier çaydanlık teapot with dark walnut handles, warm metallic sheen, 35° tabletop angle |
| 2 | `fresh-orange-juice-carafe` | Portakal Suyu Sürahisi | Fresh Orange Juice Carafe | `tall` | `0.90` | 68 | 0 | `drink,fresh,sweet` / `trap` | Clear fluted glass carafe filled with vibrant fresh-squeezed orange juice and subtle pulp texture, 35° tabletop angle |
| 3 | `glass-cola-bottle` | Cam Şişe Kola | Cold Glass Cola Bottle | `tall` | `0.78` | 54 | 15 | `drink,cold,street` / `classic,tea` | Classic contoured dark glass cola bottle with subtle condensation droplets and plain unmarked red cap, 35° tabletop angle |
| 4 | `french-press-coffee` | Filtre Kahve French Press | Glass French Press Coffee | `tall` | `0.86` | 76 | 0 | `drink,hot,modern` / `trap` | Brushed stainless-steel and borosilicate glass French press filled with rich dark brewed coffee, 35° tabletop angle |
| 5 | `sesame-simit-plate` | Çıtır Simit Tabağı | Crispy Sesame Simit Plate | `low` | `0.95` | 84 | 0 | `pastry,tea,street,classic` / `trap` | Glossy golden-baked Turkish sesame-crusted braided simit ring served on a small handmade white ceramic plate, 35° angle |
| 6 | `copper-pan-menemen` | Bakır Sahanda Menemen | Copper Pan Menemen | `low` | `1.05` | 90 | 0 | `hot_pan,classic,savory` / `trap,cold` | Two-handled hammered copper sahan pan filled with glossy tomato-pepper scrambled menemen topped with green herbs, 35° angle |
| 7 | `sizzling-sucuk-eggs` | Sahanda Sucuklu Yumurta | Sizzling Sucuk & Eggs Pan | `low` | `1.02` | 88 | 0 | `hot_pan,savory,classic` / `trap,sweet` | Small copper skillet with charred beef sucuk slices and two sunny-side-up eggs with glossy yolks, 35° tabletop angle |
| 8 | `artisan-cheese-platter` | Ezine & Kaşar Peynir Tabağı | Artisan Cheese Platter | `low` | `1.08` | 80 | 0 | `dairy,classic,savory,pastry` / `trap` | Oval porcelain platter holding creamy white Ezine feta blocks, aged yellow kaşar slices, and braided string cheese, 35° angle |
| 9 | `honey-kaymak-plate` | Bal & Manda Kaymağı | Honeycomb & Clotted Cream Plate | `low` | `0.88` | 86 | 0 | `sweet,dairy,pastry,classic` / `trap` | Small ceramic dish with rolled ivory buffalo kaymak clotted cream and golden natural honeycomb oozing amber honey, 35° angle |
| 10 | `aegean-olive-bowl` | Ege Zeytin Kasesi | Aegean Mixed Olive Bowl | `low` | `0.80` | 62 | 0 | `savory,classic,fresh` / `trap` | Rustic stoneware bowl filled with glossy black Gemlik and cracked green Aegean olives with oregano, 35° angle |
| 11 | `golden-pisi-basket` | Sıcak Pişi Sepeti | Golden Fried Pisi Basket | `medium` | `0.92` | 74 | 0 | `pastry,hot,sweet,dairy` / `trap` | Small woven basket lined with cream linen holding puffed golden fried Turkish pişi dough pillows, 35° tabletop angle |
| 12 | `crispy-su-boregi` | Tepsi Su Böreği | Flaky Cheese Su Boregi Plate | `low` | `1.00` | 78 | 0 | `pastry,savory,tea,classic` / `trap` | Ceramic plate with two golden layered cheese su böreği squares showing flaky buttered pastry layers, 35° angle |
| 13 | `burnt-single-toast` | Yanık Tek Dilim Bayat Tost | Burnt Single Slice Toast | `low` | `0.76` | 16 | 82 | `trap` / `classic,hot_pan,sweet` | Sad solitary over-charred blackened white bread toast slice sitting crooked on a chipped small saucer, 35° angle |
| 14 | `lukewarm-paper-cup-tea` | Karton Bardakta Ilık Çay | Lukewarm Paper Cup Tea | `medium` | `0.62` | 18 | 78 | `trap,street` / `classic,tea` | Cheap crumpled white disposable paper cup with a limp hanging tea bag string over the rim, 35° tabletop angle |
| 15 | `empty-olive-pit-dish` | Boş Zeytin Çekirdeği Tabağı | Empty Olive Pit Dish | `low` | `0.72` | 10 | 90 | `trap` / `classic,savory,fresh` | Small white ceramic side dish containing a messy pile of discarded olive pits and crumpled napkin corner, 35° angle |
| 16 | `single-plastic-jam-packet` | Tek Kullanımlık Plastik Reçel | Single Foil Jam Packet | `low` | `0.55` | 20 | 75 | `trap` / `sweet,classic,dairy` | Tiny single-serve hotel plastic strawberry jam blister pack with plain unmarked foil lid, 35° tabletop angle |

---

## 3. Exact File Scope

### New Files (Experimental POC)
- `packages/game-core/src/sceneLayout.ts` — pure deterministic PBD Dynamic Reflow solver
- `packages/game-core/test/sceneLayout.test.ts` — determinism, bounds, collision, tall/low occlusion, synergy, and pure-boundary tests
- `tools/pipeline/scripts/build_exp_breakfast.py` — local asset slicing, dark audit, alpha baseline/footprint + ambient extraction, local SQL generator
- `apps/web/drizzle/seed_exp_breakfast.sql` — local-only D1 seed (`--local` only)
- `apps/web/public/exp-assets/themes/breakfast-table/bg.webp` *(local POC static backdrop)*
- `apps/web/public/exp-assets/themes/breakfast-table/items/*.webp` *(16 local cutout WebPs)*
- `apps/web/src/client/lib/assetUrl.ts` — `resolveAssetUrl` helper (`exp-assets/` local vs R2 CDN)
- `apps/web/src/client/scene25d/types.ts` — scene surface, ambient profile, and item geometry types
- `apps/web/src/client/scene25d/breakfastConfig.ts` — generated tabletop quad, ambient profile, and 16-item geometry/height metadata
- `apps/web/src/client/scene25d/renderer.ts` — HTML5 Canvas 2D compositor (directional cast shadow, contact AO, warm grading, spring drop/reflow animation)
- `apps/web/src/client/components/LiveScene25D.tsx` — interactive 60 FPS canvas scene component
- `apps/web/src/client/components/SceneDisplay.tsx` — opt-in router (`breakfast-table` -> `LiveScene25D`, everything else -> `CollectionShowcase`)
- `apps/web/src/client/pages/ExpSceneSandboxPage.tsx` — `/exp/scene` visual stress-test & tuning page

### Minimal Modified Files
- `packages/game-core/src/index.ts` — re-export `sceneLayout.js`
- `apps/web/src/client/App.tsx` — add `/exp/scene` route
- `apps/web/src/client/pages/HomePage.tsx` & `LobbyPage.tsx` — add `breakfast-table` entry to local `FALLBACK_THEMES`
- `apps/web/src/client/pages/MatchPage.tsx`, `apps/web/src/client/components/RoastPodium.tsx`, `apps/web/src/client/pages/ResultPermalinkPage.tsx` — swap `<CollectionShowcase>` calls to `<SceneDisplay themeSlug={...}>`
- `apps/web/src/client/canvas/resultCard.ts` — support `resolveAssetUrl` and render `breakfast-table` podium scenes via the 2.5D compositor
- `apps/web/src/client/components/AuctionArena.tsx` & `CollectionShowcase.tsx` — use `resolveAssetUrl` so local `exp-assets/` items display cleanly during bidding/fallback

### Explicitly Untouched Files (Production Guard)
- `tools/pipeline/output/themes.json`
- `tools/pipeline/src/overbid_pipeline/models.py`
- `apps/web/drizzle/seed_mvp_themes.sql`
- Remote R2 bucket `overbid-assets` and remote D1 database `overbid-db`

---

## 4. Atomic Implementation Steps

1. **Step 0 — Worktree / Branch Isolation:**
   - Create isolated worktree/branch `exp/breakfast-live-scene` from `HEAD` without touching `main` or uncommitted `desert-island` files. Verify `git push` is never invoked.
2. **Step 1 — Experimental Assets, Audit & Metadata Extraction (Commit 1):**
   - Generate `bg.webp` and single `4×4` contact sheet matching the locked 35° high-angle morning window-light spec; inspect both via `read_file` before slicing.
   - Run `tools/pipeline/scripts/build_exp_breakfast.py` to slice via BiRefNet, rescue thin/glass edges if needed, generate `tools/pipeline/raw_assets/test_birefnet/breakfast-table_dark_audit.png`, inspect `#141821` audit via `read_file`, extract `breakfastConfig.ts`, and write `apps/web/drizzle/seed_exp_breakfast.sql`.
   - Verify byte caps (`<= 280 KB` bg, `<= 60 KB` items) and alpha fill (`>= 8%`).
3. **Step 2 — Pure Spatial Reflow Engine (Commit 2):**
   - Implement `packages/game-core/src/sceneLayout.ts` and export from `packages/game-core/src/index.ts`.
   - Write comprehensive Vitest unit tests in `packages/game-core/test/sceneLayout.test.ts`.
   - Proof: `pnpm --filter @overbid/game-core test; pnpm typecheck`.
4. **Step 3 — 2.5D Compositor & `/exp/scene` Sandbox (Commit 3):**
   - Implement `assetUrl.ts`, `scene25d/{types,breakfastConfig,renderer}.ts`, `LiveScene25D.tsx`, `ExpSceneSandboxPage.tsx`, and wire `/exp/scene` in `App.tsx`.
   - Visually inspect `1`, `2`, `4`, `6`-item compositions and tune shadow/AO/tint parameters in the sandbox.
5. **Step 4 — Opt-In Live Match & Export Wiring + Local D1 Seed (Commit 4):**
   - Implement `SceneDisplay.tsx`, wire `MatchPage.tsx`, `RoastPodium.tsx`, `ResultPermalinkPage.tsx`, `resultCard.ts`, `AuctionArena.tsx`, `HomePage.tsx`, `LobbyPage.tsx`.
   - Seed local D1 ONLY: `NO_D1_WARNING=true pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --file=drizzle/seed_exp_breakfast.sql --local`.
6. **Step 5 — Full 3-Tier Verification & Visual Sign-Off Report:**
   - Run all Tier 1, Tier 2, and Tier 3 checks below and present `1/2/4/6`-item screenshots to the user for Keep vs Rollback decision.

---

## 5. Verification Plan & Visual Acceptance Criteria

### Offline Asset Gate
- Visually inspect `bg.webp`, raw `4×4` sheet, and `#141821` 16-item dark audit via `read_file` (zero gray halos, zero cut handles/rims, consistent ~35° camera angle).
- Enforce `bg.webp <= 280 KB`, every item WebP `<= 60 KB`, dimensions `>= 40×40`, alpha fill `>= 8%`.

### Tier 1 & Tier 2 (Automated Deterministic Gates)
- `pnpm biome check .`
- `pnpm typecheck`
- `pnpm --filter @overbid/game-core test` — must pass:
  - Seeded determinism (identical `seed` + `items` -> identical coordinates),
  - `100+` randomized `1..6` item combinations stay strictly inside `tableQuad` bounds with zero footprint overlap,
  - `tall` items (`copper-tea-kettle`, `glass-cola-bottle`, `french-press-coffee`) always resolve behind `low` items (`sesame-simit-plate`, `copper-pan-menemen`, `honey-kaymak-plate`) with lower `zIndex`,
  - Synergy pairs pull closer than non-synergy controls,
  - Pure-core boundary test passes (zero DOM/Canvas/React/CF imports).
- `pnpm --filter @overbid/web test` — zero regressions in DO, Judge, and existing theme integration tests.
- `pnpm --filter @overbid/web build` — clean production bundle build.

### Tier 3 (Real Browser & E2E Verification)
- **`/exp/scene` Sandbox Screenshots (Desktop + `390px` Mobile):**
  - Capture and inspect `1` item (Hero center), `2` items (Cola + Simit dynamic reflow), `4` items (Tall + Low + Synergy), and `6` items (Full Feast) to confirm natural contact shadows, directional lighting match, zero floating sticker look, and clean mobile framing.
- **Local Match E2E (`wrangler --local` / local dev):**
  - Play a match with `breakfast-table` against bots; verify table updates smoothly on every round win, rival peek dialog shows rival's live 2.5D table, and selecting `dream-room` still renders `CollectionShowcase`.
- **Canvas PNG Export Check:**
  - Trigger `canvas.toBlob()` PNG export on both `/exp/scene` and match end `RoastPodium`; verify non-empty PNG output with zero CORS taint exceptions.

### Human Visual Sign-Off Gate
- Present `1`, `2`, `4`, and `6`-item live scene screenshots and test results to the user for the final **Keep / Iterate / Rollback** decision.

---

## 6. One-Command Rollback & Cleanup

If the visual experiment is rejected:
1. Remove the experimental worktree and branch:
   ```powershell
   git worktree remove ../overbid-exp-breakfast --force
   git branch -D exp/breakfast-live-scene
   ```
   *(Or if executed directly on a branch: `git checkout main; git branch -D exp/breakfast-live-scene`)*
2. Optionally remove the local-only D1 row:
   ```powershell
   pnpm --filter @overbid/web exec wrangler d1 execute overbid-db --command="DELETE FROM themes WHERE slug = 'breakfast-table';" --local
   ```
Zero remote R2 files, zero remote D1 rows, and zero production theme assets are affected.

---

## 7. Re-Plan Triggers

Stop and re-plan if any of these occur:
1. The generated `4×4` sheet shows severe camera-angle drift across items (e.g., mix of 0° side views and 90° flat-lays) -> switch to two `2×4` sheets or targeted single-item regenerations locked to 35°.
2. BiRefNet erodes translucent glass (`fresh-orange-juice-carafe`, `glass-cola-bottle`, `french-press-coffee`) or thin handles (`copper-tea-kettle`) despite thin-object rescue -> apply custom luminance/color-distance matte rescue per affected cell.
3. Canvas 2D color harmonization cannot adequately blend bright studio items into the morning tabletop after shadow/AO/tint tuning -> evaluate adding a lightweight WebGL2 fragment shader pass inside `LiveScene25D.tsx`.
4. Any step threatens `main`'s uncommitted `desert-island` work or attempts a remote Cloudflare operation.
