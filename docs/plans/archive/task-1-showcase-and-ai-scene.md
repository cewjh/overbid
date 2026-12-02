# Task 1 — Collection Showcase (Default), Slot Replacement Removal & Flexible AI Final Scene Render

- **Status:** Draft — awaiting user approval
- **Milestone Target:** Post-MVP v1 Architecture Upgrade (Phase A)
- **Depends On:** None (must land before Task 3 UI redesign consumes the new collection & AI scene contracts)

---

## 1. Problem Diagnosis & Goal

1. **Unintuitive Slot Replacement Rule (`willItemReplaceSlot`):** Overwriting a player's previously won item solely because another auction item shares an arbitrary `slot_key` (e.g., `floor_center`) feels punitive and artificial when the rest of the player's slots are empty.
2. **Sticker-Collage `LayeredScene`:** Pasting independently photographed DSLR cutouts onto static `16:9` perspective rooms with blind percentage coordinates creates scale mismatches, floating items, and harsh UI drop shadows.
3. **Solution (Option C + Toggleable Option A):**
   - **Remove slot replacement completely:** Every auction win fills the next open slot cleanly (`1/N → N/N`).
   - **Default Collection Showcase (Option C):** Unify all themes (`dream-room`, `pirate-ship`, `zombie-crew`, and future modes) onto an editorial studio **Collection Showcase** showing clean DSLR cutouts, paid prices, and synergy tags (`0ms` latency, `$0` extra API cost).
   - **Flexible AI Final Scene Render (Option A — Toggleable):** Add a configurable, entitlement-ready backend + R2 rendering pipeline that runs **in parallel** with the AI Roast Judge at match end to composite won items into the theme's `bg.webp` scene with cohesive perspective, lighting, and shadows.

---

## 2. Locked Decisions & Core Architecture

### 2.1 Zero Slot Replacement Rule (`packages/game-core`)
- Remove slot overwriting logic from `awardItemToPlayer()` in `packages/game-core/src/engine.ts` (`willItemReplaceSlot` always returns `false` or is removed along with `replaceMultiplier` in `packages/game-core/src/bot.ts`).
- Every won item appends directly to `player.ownedItems` up to `player.maxSlots`; `replacedItemId` on `round_won` remains `null` (or optional deprecated field in `protocol.ts` for schema compatibility) and `replacedItems` remains `[]`.
- Keep D1 schema columns (`items.slot_key`, `scene_x`, `scene_y`, `scene_w`, `z_index`) intact so zero destructive SQL migrations are needed; future modes may simply populate defaults.
- Update `apps/web/src/server/judge/promptBuilder.ts` and `tools/pipeline/evals/test_roast_judge_eval.py` so the Roast Judge evaluates collection value, synergies, traps, and cash spent without referencing replaced slots.

### 2.2 Extensible `SceneRenderPolicy` & Entitlement Architecture
Instead of hardcoding room render counts into the game loop, target selection and billing/gating are isolated behind clean pure policies:

- **Room / Protocol Settings (`packages/game-core/src/protocol.ts`):**
  - `SceneRenderPolicyModeSchema`: `"off" | "duel_both_else_winner" | "winner_only" | "top_k" | "all"`
  - `AiSceneSettingsSchema`:
    ```ts
    export const AiSceneSettingsSchema = z.object({
      enabled: z.boolean().default(false),
      policy: SceneRenderPolicyModeSchema.default("duel_both_else_winner"),
      topK: z.number().int().min(1).max(6).optional(),
    });
    ```
  - Add `aiScene: AiSceneSettingsSchema` inside `RoomSettingsSchema` and `update_settings` (C2S). Default on new rooms: `{ enabled: false, policy: "duel_both_else_winner" }`.
- **Target Resolution Rule (`resolveSceneRenderTargets`):**
  - `"off"` → `[]`
  - `"duel_both_else_winner"` *(default when enabled)* → if active `players.length === 2`, return **both players** (`rank 1` and `rank 2`); if `players.length >= 3`, return **winner only** (`rank 1`).
  - `"winner_only"` → `[rank 1]`
  - `"top_k"` → top `K` ranked players (`rank 1..K`)
  - `"all"` → all active players with `ownedItems.length > 0`
- **Future Subscription / Quota Hook (`apps/web/src/server/scene/policy.ts`):**
  ```ts
  export interface SceneRenderEntitlementContext {
    env: Env;
    roomCode: string;
    hostPlayerId: string;
    requestedEnabled: boolean;
    requestedPolicy: SceneRenderPolicyMode;
    playerCount: number;
  }

  export interface SceneRenderEntitlementDecision {
    allowed: boolean;
    effectivePolicy: SceneRenderPolicyMode;
    maxRenders: number;
    reason?: "disabled_by_host" | "provider_unconfigured" | "quota_exceeded" | "subscription_required";
  }

  export interface SceneRenderEntitlementResolver {
    resolve(ctx: SceneRenderEntitlementContext): Promise<SceneRenderEntitlementDecision>;
  }
  ```
  - **v1 Default Resolver:** Allows rendering whenever `requestedEnabled === true` AND a provider key (`FAL_KEY` or `GOOGLE_GENERATIVE_AI_API_KEY`) is present; caps `maxRenders` per match safely (e.g., `2` for duel, `1` for 3+ under `duel_both_else_winner`).
  - **Future Subscription Expansion:** Plugging in Cloudflare KV/D1 user credits, Stripe/Auth plan checks, or daily free allowances requires implementing only `SceneRenderEntitlementResolver.resolve(...)` with zero changes to `GameRoomDO`, `game-core`, or UI components.

### 2.3 Provider-Agnostic `SceneRenderer` Adapter (`apps/web/src/server/scene/`)
- **Interface (`apps/web/src/server/scene/renderer.ts`):**
  ```ts
  export interface SceneCompositionRequest {
    baseSceneBytes: Uint8Array;
    baseSceneMime: string;
    items: Array<{
      slug: string;
      nameEn: string;
      imageBytes: Uint8Array;
      mimeType: string;
    }>;
    themeSlug: string;
    themeTitleEn: string;
    outputWidth?: number;
  }

  export interface SceneCompositionResult {
    imageBytes: Uint8Array;
    contentType: "image/webp" | "image/png" | "image/jpeg";
    modelUsed: string;
    latencyMs: number;
  }

  export interface SceneRenderer {
    renderComposite(req: SceneCompositionRequest): Promise<SceneCompositionResult>;
  }
  ```
- **Adapters:**
  1. `geminiAdapter.ts` (`gemini-3.1-flash-image` / Nano Banana 2 via `@google/genai` or REST `generateContent`): passes `bg.webp` + each won item `.webp` inline data + structured architectural composition prompt (*preserve empty room perspective/lighting from reference 1, realistically place references 2..N inside the room with physical scale, floor contact shadows, reflections, and perspective; never add extra people/text*).
  2. `falAdapter.ts` (`FLUX.2 Kontext` via Fal.ai REST queue/run endpoint with `FAL_KEY` secret): multi-image composition using R2 public HTTPS URLs directly as image inputs, ideal for ~2–5s latency and low per-image cost (~$0.01–$0.04).
  - Provider selected cleanly by `env.SCENE_RENDER_PROVIDER ?? "gemini"` (with automatic check that the corresponding key exists).

### 2.4 Non-Blocking DO Execution, R2 Storage & Fail-Open Guarantees (`GameRoomDO.ts`)
- Must obey `cf-do-rules` strictly: zero `setTimeout`/`setInterval`; bounded fetch timeouts via `AbortSignal.timeout(20_000)`.
- **Parallel Flow on `JUDGING`:**
  1. `GameRoomDO.runJudging()` resolves entitlement & target players via `resolveSceneRenderTargets(...)`.
  2. Immediately broadcasts `judge_chunk` / `scene_render_update` (`status: "pending"`) for targeted players while firing `streamRoastVerdict(...)`.
  3. Runs target renders in parallel (capped by `maxRenders`), writing successful outputs to R2 bucket `env.ASSETS_BUCKET.put("matches/${matchPermalinkId}/scene-${playerId}.png", bytes, { httpMetadata: { contentType } })`.
  4. Saves `renderedScenes` map into `matches.result_snapshot_json` (D1) + broadcasts `S2C` `scene_render_update` (`status: "ready" | "failed"`, `r2Key?`, `modelUsed?`).
  5. If rendering takes longer than `streamRoastVerdict` OR if a render fails/times out/key is missing: `judge_final` STILL emits immediately, pending scenes continue cleanly inside `ctx.waitUntil(...)` with a `20s` timeout (updating R2/clients fail-open), and UI gracefully shows the **Collection Showcase** if `failed`.

### 2.5 Unified Frontend Showcase & Podium (`apps/web/src/client/`)
- Replace `LayeredScene.tsx` + `OrderedSlotBoard.tsx` split with unified `CollectionShowcase.tsx`:
  - Renders across all 3 themes consistently (`scene_slots` and future modes alike).
  - Displays owned DSLR studio cutouts inside clean gallery/salon pedestals with subtle hover details (`name`, `$paidPrice`, synergy tags) and clearly numbered remaining empty slots up to `maxSlots`.
  - Zero `willItemReplaceSlot` warning banner in `AuctionArena.tsx` or red pulse box overlays.
- Update `RoastPodium.tsx`, `ResultPermalinkPage.tsx`, and `canvas/resultCard.ts`:
  - When AI rendered scene `r2Key` is `"ready"`, showcase the AI photorealistic room image prominently with a 1-click toggle to inspect the item-by-item **Collection Showcase**; while `"pending"`, show an editorial shimmer card without blocking roast reading; when `"off"` or `"failed"`, render the crisp **Collection Showcase** natively.
  - `canvas/resultCard.ts` loads either the AI composite R2 image (`crossOrigin="anonymous"`) or draws the studio item grid on canvas for PNG export.

---

## 3. Exact File Scope

- **Core Game Engine & Protocol:**
  - `packages/game-core/src/types.ts`
  - `packages/game-core/src/protocol.ts`
  - `packages/game-core/src/engine.ts`
  - `packages/game-core/src/bot.ts`
  - `packages/game-core/test/engine.test.ts`
  - `packages/game-core/test/bot.test.ts`
  - `packages/game-core/test/protocol.test.ts`
- **Backend Scene Rendering & DO Integration:**
  - `apps/web/src/server/scene/policy.ts` *(new)*
  - `apps/web/src/server/scene/renderer.ts` *(new)*
  - `apps/web/src/server/scene/geminiAdapter.ts` *(new)*
  - `apps/web/src/server/scene/falAdapter.ts` *(new)*
  - `apps/web/src/server/do/GameRoomDO.ts`
  - `apps/web/src/server/judge/promptBuilder.ts`
  - `apps/web/src/server/index.ts`
  - `apps/web/wrangler.jsonc` & `apps/web/worker-configuration.d.ts`
  - `apps/web/.dev.vars.example`
  - `tools/pipeline/evals/test_roast_judge_eval.py`
- **Frontend Consumption & Store:**
  - `apps/web/src/client/store/useGameStore.ts`
  - `apps/web/src/client/components/CollectionShowcase.tsx` *(new, replaces `LayeredScene.tsx` / `OrderedSlotBoard.tsx`)*
  - `apps/web/src/client/components/AuctionArena.tsx`
  - `apps/web/src/client/components/RoastPodium.tsx`
  - `apps/web/src/client/pages/LobbyPage.tsx`
  - `apps/web/src/client/pages/MatchPage.tsx`
  - `apps/web/src/client/pages/ResultPermalinkPage.tsx`
  - `apps/web/src/client/canvas/resultCard.ts`
  - `apps/web/src/client/i18n/tr.ts` & `apps/web/src/client/i18n/en.ts`
- **Tests:**
  - `apps/web/test/sceneRender.test.ts` *(new)*
  - `apps/web/test/gameRoom.test.ts`
  - `apps/web/test/judge.test.ts`
  - `apps/web/test/e2e-smoke.test.ts`

---

## 4. Atomic Commit Breakdown

1. **Commit A1:** `refactor(game-core): remove slot replacement mechanic and add scene render policy schemas`
   - Remove `willItemReplaceSlot` overwrite behavior; allow bots/players to collect cleanly up to `maxSlots`; add `AiSceneSettingsSchema`, `SceneRenderPolicyModeSchema`, and `scene_render_update` `S2C` message schema.
   - Proof: `pnpm --filter @overbid/game-core test; pnpm typecheck`
2. **Commit A2:** `feat(server): add extensible SceneRenderPolicy, entitlement hook and multi-provider SceneRenderer`
   - Implement `policy.ts` (`duel_both_else_winner`, `winner_only`, `top_k`, `all`, entitlement resolver interface), `renderer.ts`, `geminiAdapter.ts`, `falAdapter.ts`, and comprehensive mocked unit tests in `apps/web/test/sceneRender.test.ts`.
   - Proof: `pnpm --filter @overbid/web test; pnpm typecheck`
3. **Commit A3:** `feat(do): wire parallel AI scene rendering to GameRoomDO, R2 persistence and judge prompt`
   - Wire `update_settings` `aiScene`, non-blocking render dispatch in `runJudging()`, R2 storage + `result_snapshot_json` persistence, Langfuse attributes, and Roast Judge prompt cleanup.
   - Proof: `pnpm --filter @overbid/web test; pnpm biome check .; uv --directory tools/pipeline run pytest -m "not live_llm"`
4. **Commit A4:** `feat(web): replace LayeredScene with CollectionShowcase and wire AI final scene reveal + Canvas card`
   - Delete `LayeredScene.tsx` & `OrderedSlotBoard.tsx`, implement `CollectionShowcase.tsx`, wire Lobby AI Scene toggle + policy picker, live Match Showcase, Podium pending/ready/fallback AI reveal, and Canvas export.
   - Proof: `pnpm biome check .; pnpm test; pnpm --filter @overbid/web build`

---

## 5. Verification Plan

- **Tier 1:** `pnpm biome check .`, `pnpm --filter @overbid/game-core test` (zero overwrite, `duel_both_else_winner` edge cases: 2P -> 2 targets, 3P+ -> 1 target, empty inventory skipped), pure boundary preserved.
- **Tier 2:** `pnpm --filter @overbid/web test` (mocked Gemini/Fal adapters verifying timeout fail-open, R2 key write, D1 snapshot persistence, `ctx.waitUntil` completion cleanly under `@cloudflare/vitest-pool-workers`).
- **Tier 3:** Manual/browser test toggling AI Scene `OFF` (pure Collection Showcase) and `ON` (when provider key configured), verifying `<canvas>` PNG download with zero CORS taint errors.
