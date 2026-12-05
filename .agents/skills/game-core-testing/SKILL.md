---
name: game-core-testing
description: Pure TypeScript boundary and deterministic auction state machine testing rules for packages/game-core.
---

# `packages/game-core` Testing Rules

1. **Zero Platform Imports:**
   - `packages/game-core/src` must never import `cloudflare:*`, `partyserver`, `react`, `window`, `document`, or `fetch`.
   - Maintain a static boundary test verifying imports in `packages/game-core/src/*.ts`.
2. **Deterministic Seeded PRNG:**
   - `shuffleDeckSeeded` must produce identical decks for identical `matchSeed` strings across runs.
3. **Required Auction Edge Cases:**
   - Budgets `$20-$50` use `minStep = 1`; `$100` uses `minStep = 5`.
   - Rotating `openingSeatIndex` with mandatory `minStep` opening bid (no item burning).
   - `pre_pass` skips the player in `0 ms` without resetting the turn clock.
   - Early bankruptcy (`cash < minStep`) marks the player ineligible; when only 1 eligible player remains, `resolveAutoClaims` assigns items at `minStep` until full, broke, or deck empty.
   - `scene_slots` replacement deducts both prices while updating the slot; `ordered_slots` appends without replacement.
4. **Utility AI Bot Coverage:**
   - Verify `accountant`, `shark`, and `bluffer` across `$20` and `$100` budgets always return legal actions in `< 1 ms`.
5. **2.5D Scene Layout & Quality Gate Coverage:**
   - Keep `sceneLayout.ts` and `sceneQuality.ts` strictly pure TypeScript (covered by the static import boundary check).
   - Verify deterministic PBD reflow (`computeDynamicSceneLayout`), multi-zone containment, and screenshot-derived `evaluateSceneQuality` regression cases (`OCCLUDED_ITEM`, `SEVERE_OVERLAP`, `SCALE_INVERSION`, `OUT_OF_ZONE`, `VIEWPORT_CLIP`, `SPARSE_SCATTER`) in `test/sceneQuality.test.ts`.
