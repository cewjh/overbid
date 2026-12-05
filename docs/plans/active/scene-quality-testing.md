# Scene Quality Testing Plan — 2.5D Composite Geometry, Visibility & Multi-Theme Gate

- **Status:** Verified Green — local branch `exp/breakfast-live-scene`
- **Milestone Target:** Deterministic pre-commit & Vitest visual quality gates catching occlusion, scale inversion, overlap, zone escapes, and viewport clipping before any code or assets are pushed.
- **Depends On:** [`packages/game-core/src/sceneLayout.ts`](../../../packages/game-core/src/sceneLayout.ts)

> **Fresh-Session Required Reading Order:**
> 1. [`AGENTS.md`](../../../AGENTS.md)
> 2. [`docs/NOW.md`](../../NOW.md)
> 3. [`docs/INVARIANTS.md`](../../INVARIANTS.md)
> 4. [`.agents/skills/game-core-testing/SKILL.md`](../../../.agents/skills/game-core-testing/SKILL.md)
> 5. This plan (`docs/plans/active/scene-quality-testing.md`)

---

## 1. Architecture & Non-Negotiable Rules

1. **Pure Core Authority (`docs/INVARIANTS.md §2`):** All spatial/visual quality evaluation logic lives in [`packages/game-core/src/sceneQuality.ts`](../../../packages/game-core/src/sceneQuality.ts) using pure TypeScript (zero DOM/React/`cloudflare:*`/network imports). Both pre-commit checks (`< 250 ms`), `@overbid/web` multi-theme integration gates, and optional dev browser debug bridges consume the exact same deterministic evaluator.
2. **Pre-Commit Automatic Protection (`.githooks/pre-commit`):** Because `.githooks/pre-commit` already executes `pnpm biome check .` and `pnpm --filter @overbid/game-core test` on every commit, any failing regression in `packages/game-core/test/sceneQuality.test.ts` mechanically blocks broken layout or scale changes locally before commit or push.
3. **Strict Red-First Discipline:** Implement the evaluator and all reproduction/gate tests first against the unmodified layout engine (`sceneLayout.ts`) and theme configs (`breakfastConfig.ts`, `lakesideCampConfig.ts`), record the observed failing violations cleanly, and only then move to the layout/renderer fix phase.

---

## 2. Three-Tier Scene Quality Architecture

### Tier 1 — Pure Deterministic Geometric Gate (`packages/game-core`, `< 200 ms`, every commit)
Evaluated per scene via `evaluateSceneQuality(placed, items, zones, defaultZone, thresholds)`:

- **Rendered Box Projection (`computeSceneRect`):** Replicates the canvas draw math (`computeItemBoxNorm(placed.scale, aspect, activeSurface.baseItemWidthRatio)`, centered horizontally on `placed.x`, bottom-anchored via `placed.y - baselineY * heightNorm`) so test measurements match live HTML5 `<canvas>` output pixel-for-pixel.
- **Core Occlusion & Visibility (`OCCLUDED_ITEM`):** Computes exact 2D rectangle-union area (`computeUnionArea` sweep-line over sorted X slabs) across each item's trimmed core box (inset `12%` horizontally, `10%` vertically to ignore transparent sprite margins) against all foreground items (`zIndex > entry.zIndex`, or equal `zIndex` with `y > entry.y`).
  - Threshold: `visibleRatio >= 0.65` (no item may have more than 35% of its visible core hidden behind foreground props).
- **Severe Overlap (`SEVERE_OVERLAP`):** Measures pairwise core intersection `intersectionArea / min(coreAreaA, coreAreaB)` across all pairs.
  - Threshold: `maxPairOverlapRatio <= 0.35`.
- **Real-World Scale Consistency (`SCALE_INVERSION`):** Within the same `zone`, for every pair `(A, B)` where `A.realSizeCm >= B.realSizeCm * 1.12`, compares `16:9` aspect-normalized visual max dimension `Math.max(widthNorm * 16, heightNorm * 9)`.
  - Threshold: `visualMaxDim(A) >= visualMaxDim(B) * 0.96` (perspective depth may narrow contrast, never invert a clearly larger object behind a smaller foreground object).
- **Zone Containment, Viewport Framing & Cohesion (`OUT_OF_ZONE`, `VIEWPORT_CLIP`, `SPARSE_SCATTER`):**
  - Every item anchor `(x, y)` must fall inside its resolved zone's `tableQuad`.
  - Rendered bounding boxes must stay inside safe normalized frame bounds (`x1 >= 0.01`, `x2 <= 0.99`, `y1 >= 0.025`, `y2 <= 0.985`).
  - Zones with `>= 2` items must maintain `nearestNormDist <= 2.35`.

### Tier 2 — Registry-Wide Theme Sweep (`apps/web/test/sceneQualityGate.test.ts`, pre-push / Vitest)
Automatically discovers every theme registered in `listLiveScene25DConfigs()` (`breakfast-table`, `lakeside-camp`, and any future 2.5D themes):
1. Audits metadata completeness (`realSizeCm > 0`, `aspectRatio > 0.25`, `baselineY ∈ [0.80, 0.99]`, valid `zone`).
2. Runs **150 seeded `1..6` combinations per theme** through `computeConfigPlacements` + `evaluateSceneQuality`, summarizing violation counts by code before failing on any non-zero violation.

### Tier 3 — Live Browser & Optional Offline Multimodal Audit (On-Demand Local Verification)
- **Live Browser Debug Bridge (`LiveScene25D.tsx`, planned for fix phase):** Exposes read-only scene inspection state on `window.__overbidSceneDebug` in dev/sandbox mode so Chromium verification asserts live image load (`naturalWidth > 0`), `0` console/network errors, `PNG export` CORS readiness, and live `evaluateSceneQuality` pass status.
- **Optional Multimodal Check (Langfuse / DeepEval):** Reserved for new theme creation and major visual refactors using binary pass/fail visual checklists paired with side-by-side screenshots in Langfuse rather than uncalibrated numerical VLM scores.

---

## 3. Initial Red-Phase Checklist (No Fixes Allowed Yet)
1. Create [`packages/game-core/src/sceneQuality.ts`](../../../packages/game-core/src/sceneQuality.ts) and re-export from [`packages/game-core/src/index.ts`](../../../packages/game-core/src/index.ts).
2. Create [`packages/game-core/test/sceneQuality.test.ts`](../../../packages/game-core/test/sceneQuality.test.ts) covering:
   - Evaluator self-tests (synthetic clean scene passes; synthetic `OCCLUDED_ITEM`, `SEVERE_OVERLAP`, `SCALE_INVERSION`, `OUT_OF_ZONE`, and `VIEWPORT_CLIP` cases trigger accurately).
   - Regression Repro #1 (`TestHost` 5 items on `lakeside-camp`: `wooden-fish-trap-crate`, `canvas-aframe-tent`, `deflated-blue-air-mattress`, `soggy-cardboard-box-shelter`, `brass-hurricane-lantern`).
   - Regression Repro #2 (`Köpekbalığı Bot #2` 5 items on `lakeside-camp`: `stone-ring-campfire`, `iron-tripod-dutch-oven`, `wood-burning-camp-stove`, `portable-solar-generator`, `campfire-acoustic-guitar`).
3. Create [`apps/web/test/sceneQualityGate.test.ts`](../../../apps/web/test/sceneQualityGate.test.ts) auditing all registered 2.5D configs across 150 seeded combinations per theme.
4. Run `pnpm biome check .`, `pnpm typecheck`, `pnpm --filter @overbid/game-core test`, and `pnpm --filter @overbid/web test` to confirm clean compilation and capture exact Red-phase failures.
