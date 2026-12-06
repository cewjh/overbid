---
name: scene-25d-quality
description: 2.5D live scene composition, real-world physical scale calibration, Safari-safe Canvas 2D shadows/reflections, showcase parity, and deterministic scene quality gate rules for overbid.
---

# `overbid` 2.5D Live Scene & Quality Gate Rules

Apply this skill whenever adding or modifying 2.5D live scenes (`packages/game-core/src/sceneLayout.ts`, `sceneQuality.ts`, `apps/web/src/client/scene25d/*`, `LiveScene25D.tsx`, `RoastPodium.tsx`).

## 1. Physical Scale & Multi-Zone Calibration
- Always author `realSizeCm`, `aspectRatio`, and `baselineY` (`0.80–0.99`) for every scene item from actual asset dimensions and tabletop/ground scale.
- Calibrate perspective depth bounds (`farScale` / `nearScale`) so depth scaling never inverts relative real-world dimensions within a zone (`1.12×` larger real object must stay visibly larger or near parity even in the back row).
- Apply horizontal foreshortening (`foreshortening`) for wide/deep floor or ground props tilted into the camera plane (e.g., mattresses, rugs, boats) so `realSizeCm` reflects their projected footprint rather than unprojected top-down length.
- Group items cleanly across multi-zone surfaces (`zones` in config), marking water surfaces declaratively with `surfaceMaterial: "water"` (plus optional `waterStyle`) so [`waterSurface.ts`](../../../apps/web/src/client/scene25d/waterSurface.ts) applies cool deep-water contact shadows, multi-strip wave reflections, broken perspective ripple arcs, and front waterline meniscus blending.
- Use curved `boundaryPolygon` + `containFootprint: true` (default when a scatter zone defines `boundaryPolygon`) so wide props keep their full horizontal base footprint (`x ± halfBaseW`) inside shorelines or terrain boundaries.
- For stacked/woven surfaces (`layoutMode: "layered_stack"`), define `boundaryPolygon` + `layerBand` (`base_bed < core < topping < sauce`) cleanly across [`polygonGeometry.ts`](../../../packages/game-core/src/polygonGeometry.ts), [`layeredLayout.ts`](../../../packages/game-core/src/layeredLayout.ts), and [`drizzle.ts`](../../../apps/web/src/client/scene25d/drizzle.ts); keep `EXACT_CENTER_STACK` and `LAYER_ORDER_VIOLATION` passing alongside scatter checks.

## 2. Safari / iOS-Safe Canvas 2D Rendering
- NEVER use `ctx.filter = "blur(...)"` (unsupported or inconsistent on Safari/WebKit).
- Generate soft cast shadows via an offscreen canvas using Canvas 1.0 native `octx.shadowBlur` and `shadowOffsetX`, leaving no double-edge ghosting across Chrome, Firefox, and Safari iOS/macOS.
- Always load backdrop and item cutouts with `crossOrigin="anonymous"` so HTML5 `<canvas>` PNG exports (`canvas.toBlob()`) never taint.

## 3. Showcase Strip & Podium Parity
- In-game (`LiveScene25D.tsx`), always keep the 6-slot visual inventory showcase strip directly beneath the live canvas (`cutout` thumbnail, localized title, `$paidPrice`, and numbered dashed empty slots).
- Post-game (`RoastPodium.tsx`), for every theme where `hasLiveScene25D(...)` returns `true`, provide the explicit `Canlı Sahne | Ürün Vitrini` (+ `AI Sahne` when `isAiReady`) view toggle.

## 4. Deterministic Quality Gate & Red-First Discipline
- **Pure Evaluator (`packages/game-core/src/sceneQuality.ts`):** `evaluateSceneQuality` enforces:
  - `OCCLUDED_ITEM`: foreground overlap must leave `visibleRatio >= 0.72` per item.
  - `SEVERE_OVERLAP`: pairwise core intersection `<= 0.25`.
  - `SCALE_INVERSION`: within the same zone, items with `A.realSizeCm >= B.realSizeCm * 1.12` must preserve `visualMaxDim(A) >= visualMaxDim(B) * 0.96`.
  - `OUT_OF_ZONE`: every item anchor `(x, y)` — plus horizontal base footprint edges (`x ± halfBaseW`) when `shouldContainFootprint(surface)` holds — inside its resolved zone's `boundaryPolygon` / `tableQuad`.
  - `VIEWPORT_CLIP`: rendered frame bounds inside safe `0.01..0.99` X / `0.025..0.985` Y.
  - `SPARSE_SCATTER`: multi-item zone nearest normalized neighbor distance `<= 2.35`.
- **Two-Tier Enforcement:**
  - **Tier 1 (pre-commit):** `packages/game-core/test/sceneQuality.test.ts` runs synthetic geometry assertions + real screenshot regression cases in `< 250 ms`.
  - **Tier 2 (`apps/web` Vitest):** `apps/web/test/sceneQualityGate.test.ts` automatically sweeps every theme in `listLiveScene25DConfigs()` across **150 seeded `1..6` item combinations per theme**.
- **Red-First Rule:** Whenever a browser screenshot reveals a scale inversion, occlusion, clipping, or reflection bug, add a failing (Red) deterministic test case to `sceneQuality.test.ts` first, verify the failure, and only then tune `sceneLayout.ts` or theme configs until green.
