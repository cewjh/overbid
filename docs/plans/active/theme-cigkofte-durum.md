# Active Plan — Legendary Cigkofte Wrap (`cigkofte-durum`) & Layered-Stack 2.5D Engine Mode

- **Status:** Verified Local — ready for Keep/Push sign-off (`exp/cigkofte-layered-scene`)
- **Milestone Target:** General-purpose `layered_stack` 2.5D composition mode (modular `polygonGeometry.ts` + `layeredLayout.ts` + `drizzle.ts`, Bridson Poisson-disk scattering inside `boundaryPolygon`, interleaved Z-order, rotation/flip transforms, 2-pass micro contact shadows, Safari-safe procedural glossy Bezier sauce drizzle) validated via `cigkofte-durum` (16 items, hybrid `wrap_interior` + `counter_side` zones).
- **Depends On:** [`packages/game-core/src/sceneLayout.ts`](../../../packages/game-core/src/sceneLayout.ts), [`packages/game-core/src/polygonGeometry.ts`](../../../packages/game-core/src/polygonGeometry.ts), [`packages/game-core/src/layeredLayout.ts`](../../../packages/game-core/src/layeredLayout.ts), [`packages/game-core/src/sceneQuality.ts`](../../../packages/game-core/src/sceneQuality.ts), [`apps/web/src/client/scene25d/renderer.ts`](../../../apps/web/src/client/scene25d/renderer.ts), [`apps/web/src/client/scene25d/drizzle.ts`](../../../apps/web/src/client/scene25d/drizzle.ts)

> **Fresh-Session Required Reading Order:**
> 1. [`AGENTS.md`](../../../AGENTS.md)
> 2. [`docs/NOW.md`](../../NOW.md)
> 3. [`docs/INVARIANTS.md`](../../INVARIANTS.md)
> 4. [`.agents/skills/theme-asset-production/SKILL.md`](../../../.agents/skills/theme-asset-production/SKILL.md)
> 5. [`.agents/skills/scene-25d-quality/SKILL.md`](../../../.agents/skills/scene-25d-quality/SKILL.md)
> 6. This plan (`docs/plans/active/theme-cigkofte-durum.md`)

> **Isolation & Git Hygiene Guardrails:**
> - Work strictly on local branch `exp/cigkofte-layered-scene` during development, asset processing, and verification.
> - **NEVER `git push`**, **NEVER upload to remote R2** (`overbid-assets`), **NEVER run `wrangler d1 execute ... --remote`**, and **NEVER run `wrangler deploy`** until all Tier 1–3 local tests, `/exp/scene` visual screenshots, and user sign-off are completed.
> - Leave `tools/pipeline/output/themes.json`, `tools/pipeline/src/overbid_pipeline/models.py`, and `apps/web/drizzle/seed_mvp_themes.sql` untouched.

---

## 1. Architecture & General-Purpose `layered_stack` Engine Extension

### 1.1 Theme Identity & Local Asset Routing
- **`id`:** `"theme-cigkofte-durum"`
- **`slug`:** `"cigkofte-durum"`
- **`title`:** `{ "tr": "Efsane Çiğköfte Dürüm", "en": "Legendary Cigkofte Wrap" }`
- **`desc`:** `{ "tr": "Taze lavaşının içini göbek marul, el yoğurması çiğköfte, harmanlanan domates-turp-turşu-cips ve parlak nar ekşisiyle donat; çikolata ve bütün çiğ soğan tuzaklarından kaç.", "en": "Build the ultimate lavash cigkofte wrap with crisp lettuce, hand-kneaded patties, woven tomatoes, radish, pickles, crunchy chips, and glossy pomegranate glaze while dodging party traps." }`
- **`layout_mode`:** `"scene_slots"`
- **`aspect_ratio`:** `"16:9"`
- **Local Asset Keys (`resolveAssetUrl` same-origin routing):**
  - Backdrop: `"exp-assets/themes/cigkofte-durum/bg.webp"`
  - Items (`16`): `"exp-assets/themes/cigkofte-durum/items/<slug>.webp"`
  - Physical files: `apps/web/public/exp-assets/themes/cigkofte-durum/`

### 1.2 Locked Camera, Lighting & Hybrid Surface Zones
- **Base Scene (`bg.webp`):**
  - `16:9` Canon EOS R5 35mm f/4 elevated **`50°` high-angle** editorial DSLR photograph of a clean rustic warm wood & pale marble street-food preparation counter.
  - Center-left features one **empty, freshly baked flat tan lavash wrap** laid horizontally across an angled serving sheet/parchment; clean open counter surface on the right third for beverages/bottles.
  - Natural warm daylight from the upper-left; completely empty wrap & counter (**zero garnishes, zero lettuce, zero lemons, zero sauces, zero cutlery, zero text or logos**).
- **Hybrid 2-Zone Configuration (`surfaceZones`):**
  1. `wrap_interior` (`layoutMode: "layered_stack"`): Bounded inside the flat open lavash strip polygon (`tableQuad`). Handles layered bed, core patties, interleaved toppings, and top glossy Bezier sauces.
  2. `counter_side` (`layoutMode: "scatter"`): Clean counter area beside the wrap using the standard PBD scatter engine (`referenceSizeCm` matching glasses/bottles).

### 1.3 Pure Layout Engine Extension (`packages/game-core/src/`)
Zero breaking changes for existing `"scatter"` themes (`breakfast-table`, `lakeside-camp`):
- **Modular Structure:** Geometry helpers live in [`polygonGeometry.ts`](../../../packages/game-core/src/polygonGeometry.ts), stacked layout logic in [`layeredLayout.ts`](../../../packages/game-core/src/layeredLayout.ts), and scatter PBD + zone orchestration in [`sceneLayout.ts`](../../../packages/game-core/src/sceneLayout.ts) (re-exporting everything cleanly).
- **`PerspectiveSurface` extension:**
  - `layoutMode?: "scatter" | "layered_stack"` (defaults to `"scatter"` when omitted).
  - `boundaryPolygon?: readonly QuadPoint[]` (optional freeform polygon, e.g., 20-vertex lavash silhouette extracted from `bg.webp`).
- **New `LayerBand` type & item metadata fields:**
  - `export type LayerBand = "base_bed" | "core" | "topping" | "sauce";` (priority `0`, `1`, `2`, `3`).
  - `cigkofte-durum` uses authentic wrap layering: smeared cigkofte (`base_bed`, `sceneR2Key: ...-spread.webp`) -> leafy greens (`core`) -> woven diced/sliced toppings (`topping`) -> procedural glossy sauce (`sauce`).
  - Extend `SpatialItemInput` with optional `layerBand?: LayerBand`, `scatterCount?: number`, `maxRotationDeg?: number`, `allowFlipX?: boolean`, `baselineY?: number`.
  - Extend `PlacedSceneItem` with optional `rotationDeg?: number`, `flipX?: boolean`, `pieceIndex?: number`, `layerBand?: LayerBand`.
- **Deterministic `computeLayeredStackLayout` & Hybrid Zone Ordering:**
  - Runs a separate deterministic seeded **Bridson Fast Poisson-Disk sampling (`O(N)`)** pool **per `layerBand`** inside `boundaryPolygon` (zero `Math.random()`), with up to 3 `minDist` relaxation retries (`×0.85`) and stratified polygon fallback guaranteeing 100% placement.
  - Expands each item into `scatterCount` instances (`1–4`, unique per-piece IDs `${item.id}#p${pieceIndex}`) with bounded rotation (`±maxRotationDeg`), `allowFlipX`, and 4-corner polygon containment (`fitLayeredPieceInsidePolygon`).
  - Interleaves pieces sharing a `layerBand` round-robin by `pieceIndex` (`tomato-1 -> radish-1 -> ...`).
  - In `computeMultiZoneSceneLayout`, hybrid zones sort deterministically (`layered_stack` zones first by `zoneId`, then `scatter` zones by `zoneId`) regardless of item acquisition order.

### 1.4 Quality Gate Extension (`packages/game-core/src/sceneQuality.ts`)
Existing `"scatter"` thresholds (`OCCLUDED_ITEM`, `SEVERE_OVERLAP`, `SCALE_INVERSION`, `OUT_OF_ZONE`, `VIEWPORT_CLIP`, `SPARSE_SCATTER`) stay unchanged.
- Extend `SceneQualityViolationCode` with `"LAYER_ORDER_VIOLATION"` and `"EXACT_CENTER_STACK"`, plus 4-corner rotated `OUT_OF_ZONE` containment against `boundaryPolygon` (for non-`sauce` layered items). Registered themes run automatically in `apps/web/test/sceneQualityGate.test.ts` (150 seeded `1..6` combinations per theme).

### 1.5 Safari-Safe Renderer, Transforms & Sauce Drizzle (`apps/web/src/client/scene25d/`)
- **`types.ts` & `drizzle.ts`:** `DrizzleStyleConfig` (`bodyColors`, optional `secondaryBodyColors`, `shadowRgba`, `highlightRgba`, `strokeWidthRatio`, `passes`, `bodyAlpha`) + optional `sceneR2Key` for authentic live scene variants.
- **`renderer.ts` & `drizzle.ts`:**
  - Theme-scoped `shadowSpriteCache` / `gradedSpriteCache` (`${config.themeSlug}:${meta.slug}`) and cache reset in `LiveScene25D` on theme changes.
  - Isolated `rotationDeg` + `flipX` transforms and 2-pass Safari-safe micro shadows (`octx.shadowBlur` + contact AO, zero `ctx.filter`).
  - Organic, polygon-clamped 3D glossy Bezier drizzle (`drawGlossySauceDrizzle` in `drizzle.ts`) checking `isPointInPolygon` for every droplet so zero sauce drops spill off the lavash; DSLR bottle/spoon WebPs show on Auction Cards, Showcase Strip, and `Ürün Vitrini`.

---

## 2. Complete 16-Item Bilingual Roster (`cigkofte-durum`, Single `4×4` Sheet)

**Tier Quotas:** Star (`baseValue >= 70`): `9` · Mid (`31..69`): `3` · Trap (`trapScore >= 65` or `baseValue <= 30`): `4` · Zero slug collisions across all existing themes.

| # | Slug | TR / EN Name | Zone | Band | Scat | Rot° | Size (cm) | Val / Trap | Synergy / Anti-Synergy | Studio Cutout Spec (`50°` DSLR, `#888C94`, No Shadow) |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `gobek-marul-leaves` | Göbek Marul Yaprakları / Crisp Iceberg Lettuce Leaves | `wrap_interior` | `core` | 2 | 18 | 8.6 | 72 / 0 | `greens,fresh,classic` / `trap` | Pair of overlapping crisp bright-green iceberg lettuce leaves with pale ribs |
| 2 | `arugula-mint-bed` | Taze Roka & Nane / Fresh Arugula & Mint | `wrap_interior` | `core` | 2 | 22 | 8.2 | 68 / 0 | `greens,fresh,herb` / `trap` | Small loose bundle of fresh dark-green peppery arugula and vibrant mint leaves |
| 3 | `hand-kneaded-cigkofte` | El Yoğurması Çiğköfte / Hand-Kneaded Cigkofte | `wrap_interior` | `base_bed` | 1 | 4 | 27 | 94 / 0 | `core,classic,savory` / `trap,sweet` | Pressed cigkofte mounds (`card`) + smeared wrap bed (`sceneR2Key`: `...-spread.webp`) |
| 4 | `extra-spicy-isot-cigkofte` | Bol İsotlu Acı Çiğköfte / Extra Spicy Urfa Isot Cigkofte | `wrap_interior` | `base_bed` | 1 | 4 | 27 | 90 / 0 | `core,spicy,savory` / `trap,sweet` | Urfa isot mounds (`card`) + smeared wrap bed (`sceneR2Key`: `...-spread.webp`) |
| 5 | `sliced-vine-tomatoes` | İnce Domates Dilimleri / Fresh Vine Tomato Slices | `wrap_interior` | `topping` | 3 | 32 | 6.2 | 76 / 0 | `fresh,classic,topping` / `trap` | Two juicy crescent slices of ripe red vine tomato showing crisp seeded pulp |
| 6 | `crimson-radish-slices` | Kırmızı Turp Dilimleri / Crisp Red Radish Slices | `wrap_interior` | `topping` | 3 | 35 | 6.0 | 66 / 0 | `crunch,fresh,topping` / `trap` | Two thin white-and-magenta-rimmed red radish rounds separated slightly on `#888C94` |
| 7 | `crunchy-gherkin-pickles` | Çıtır Kornişon Turşu / Crunchy Gherkin Pickle Slices | `wrap_interior` | `topping` | 3 | 35 | 5.6 | 80 / 0 | `crunch,tangy,topping` / `trap` | Three ridged diagonally cut crunchy brined green gherkin pickle coins |
| 8 | `spicy-tortilla-chips` | Baharatlı Üçgen Cips / Spicy Nacho Triangle Chips | `wrap_interior` | `topping` | 4 | 42 | 7.5 | 84 / 0 | `crunch,spicy,street` / `trap` | Two overlapping chili-dusted golden-red crispy corn tortilla triangles (no brand text) |
| 9 | `pomegranate-red-cabbage` | Tane Nar & Mor Lahana / Pomegranate & Pickled Red Cabbage | `wrap_interior` | `topping` | 3 | 25 | 7.5 | 78 / 0 | `tangy,fresh,topping` / `trap` | Small loose scatter of vibrant magenta shredded pickled cabbage topped with ruby pomegranate arils |
| 10 | `pomegranate-molasses-drizzle` | Hakiki Nar Ekşisi / Authentic Pomegranate Molasses | `wrap_interior` | `sauce` | 1 | 0 | 14 | 88 / 0 | `glaze,tangy,classic` / `trap,sweet` | Dark unmarked amber-tinted glass bottle (`drizzleStyle` thin ruby glaze, `bodyAlpha: 0.62`) |
| 11 | `urfa-hot-chili-sauce` | Özel Urfa Acı Sosu / Urfa Fire Chili Sauce | `wrap_interior` | `sauce` | 1 | 0 | 14 | 74 / 0 | `glaze,spicy` / `trap,sweet` | Small unmarked clear glass chili sauce bottle (`drizzleStyle` thin fiery glaze, `bodyAlpha: 0.68`) |
| 12 | `copper-cup-frothy-ayran` | Köpüklü Bakır Tas Ayran / Frothy Copper-Cup Ayran | `counter_side` | — | 1 | 0 | 14 | 86 / 0 | `drink,classic,cool` / `trap` | Hand-hammered Anatolian copper bowl/cup brimming with frothy white foamy ayran yogurt drink |
| 13 | `chocolate-spread-spoon` | Kaşık Çikolata Kreması / Chocolate Hazelnut Spread Spoon | `wrap_interior` | `sauce` | 1 | 0 | 12 | 14 / 88 | `trap,sweet` / `classic,savory,spicy` | Metal spoon dipped in thick glossy brown chocolate-hazelnut spread (`drizzleStyle`, `bodyAlpha: 0.88`) |
| 14 | `ketchup-mayo-squeeze` | Bol Ketçap & Mayonez / Ketchup & Mayo Overload | `wrap_interior` | `sauce` | 1 | 0 | 15 | 18 / 82 | `trap` / `classic,glaze` | Pair of red & cream squeeze bottles (`drizzleStyle` red/cream twin glaze, `bodyAlpha: 0.84`) |
| 15 | `whole-unpeeled-raw-onion` | Bütün Kabuklu Çiğ Soğan / Whole Unpeeled Raw Onion | `wrap_interior` | `topping` | 1 | 12 | 9.5 | 12 / 90 | `trap` / `fresh,classic` | One hefty unpeeled dry golden-brown whole raw onion bulb with papery stem sitting intact |
| 16 | `warm-flat-soda-bottle` | Ilık Gazı Kaçmış Şalgam/Soda / Warm Flat Street Soda | `counter_side` | — | 1 | 0 | 13 | 16 / 78 | `trap` / `drink,classic,cool` | Half-empty unmarked plastic soda bottle with crooked cap and lukewarm flat red-purple liquid |

---

## 3. Visual Asset Generation & Offline Metadata (`build_exp_cigkofte.py`)

1. **Generate `16:9` Base Scene (`bg.webp`):** Invoke `image-generator` with locked `50°` elevated DSLR counter + clean flat tan lavash prompt; inspect visually via `read_file`, then process with `process_background_image(..., max_width=1280)` (`<= 280 KB`).
2. **Generate Single `4×4` Studio Contact Sheet:** Invoke `image-generator` on seamless `#888C94` mid-gray matching the `50°` elevated pitch (soft flatbox illumination, zero floor shadows, generous quadrant padding); visually inspect every cell via `read_file` before slicing.
3. **BiRefNet Slicing & Mandatory `#141821` Dark-Background Audit:**
   - Slice via `tools/pipeline/scripts/build_exp_cigkofte.py` (reusing `overbid_pipeline.process_assets` memory-safe `birefnet-general` -> `birefnet-general-lite`, thin-object rescue if clear bottle highlights erode).
   - Output `tools/pipeline/raw_assets/test_birefnet/cigkofte-durum_dark_audit.png` across all 16 items and inspect visually via `read_file`.
   - Enforce `<= 60 KB` per item WebP, `>= 40x40` dimensions, and generate `apps/web/src/client/scene25d/cigkofteConfig.ts` + local idempotent SQL seed `apps/web/drizzle/seed_exp_cigkofte.sql`.
4. **Wire UI Discovery & Sandbox Presets (Local-Only):**
   - Register `CIGKOFTE_DURUM_CONFIG` in `apps/web/src/client/scene25d/registry.ts`.
   - Add `cigkofte-durum` card entry to `FALLBACK_THEMES` in `apps/web/src/client/pages/HomePage.tsx` and `LobbyPage.tsx`.
   - Add `Çiğköfte Dürüm` selector and dedicated layered presets to `apps/web/src/client/pages/ExpSceneSandboxPage.tsx` (`1: Sadece Çiğköfte`, `2: Domates + Turp Harman`, `4: Marul + Çiğköfte + Domates + Turp + Nar Ekşisi`, `6: Tam Efsane Dürüm + Ayran`, `Tuzak: Çikolata & Bütün Soğan`).

---

## 4. Local-Only Verification & Pre-Push Gate

All tiers below MUST pass locally before requesting user sign-off; zero remote commands are permitted prior to approval:
1. **Tier 1 (`packages/game-core`, `pnpm --filter @overbid/game-core test`):**
   - Pure TS import guard passes with zero DOM/CF imports.
   - Bridson Poisson-disk `computeLayeredStackLayout` determinism across identical `matchSeed` strings.
   - All `wrap_interior` pieces stay inside the lavash `tableQuad`; `counter_side` items stay on counter.
   - Explicit Tomato + Radish weaving test verifies alternating `zIndex` order (never solid block occlusion).
   - Strict `base_bed < core < topping < sauce` band ordering + `EXACT_CENTER_STACK` guard tests + zero regression across all 44 existing tests.
2. **Tier 2 (`pnpm biome check .`, `pnpm typecheck`, `pnpm --filter @overbid/web test`, `pnpm --filter @overbid/web build`):**
   - `apps/web/test/sceneQualityGate.test.ts` automatically sweeps `cigkofte-durum`, `breakfast-table`, and `lakeside-camp` across **150 seeded `1..6` item combinations per theme** with `0` violations.
3. **Tier 3 (Local Visual & Match Browser Inspection on `http://localhost:5173`):**
   - Apply `apps/web/drizzle/seed_exp_cigkofte.sql` strictly with `--local`.
   - Inspect `/exp/scene` across Tomato + Radish weave, full wrap + ayran, and traps via browser screenshots (`read_file`), verifying Safari-safe shadows, Bezier glossy sauce sheen, 6-slot showcase strip, and `0` console/network errors.
   - Play a local match using `cigkofte-durum`, verifying in-match canvas weaving, `ClosingSequenceOverlay`, `RoastPodium` (`Canlı Sahne | Ürün Vitrini`), and PNG canvas export (`canvas.toBlob()`).
4. **Sign-Off Checkpoint:** Present local screenshots, test metrics, and `git diff --stat` to the user for Keep / Tune / Rollback approval before any merge or remote publish.
