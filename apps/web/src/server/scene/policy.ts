import type { SceneRenderPolicyMode } from "@overbid/game-core";

export interface SceneRenderEnv {
  GOOGLE_GENERATIVE_AI_API_KEY?: string;
  FAL_KEY?: string;
  SCENE_RENDER_PROVIDER?: string;
  SCENE_RENDER_MODEL?: string;
  PUBLIC_ASSETS_BASE_URL?: string;
}

export interface SceneRenderEntitlementContext {
  env: SceneRenderEnv;
  roomCode: string;
  hostPlayerId: string;
  requestedEnabled: boolean;
  requestedPolicy: SceneRenderPolicyMode;
  requestedTopK?: number;
  playerCount: number;
}

export interface SceneRenderEntitlementDecision {
  allowed: boolean;
  effectivePolicy: SceneRenderPolicyMode;
  maxRenders: number;
  reason?:
    | "disabled_by_host"
    | "provider_unconfigured"
    | "quota_exceeded"
    | "subscription_required";
}

export interface SceneRenderEntitlementResolver {
  resolve(
    ctx: SceneRenderEntitlementContext,
  ): Promise<SceneRenderEntitlementDecision>;
}

export function resolveConfiguredProvider(
  env: SceneRenderEnv,
): "fal" | "gemini" | null {
  const preferred = env.SCENE_RENDER_PROVIDER?.toLowerCase();
  if (preferred === "fal" && env.FAL_KEY?.trim()) {
    return "fal";
  }
  if (preferred === "gemini" && env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) {
    return "gemini";
  }
  if (env.FAL_KEY?.trim()) return "fal";
  if (env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) return "gemini";
  return null;
}

/**
 * Default v1 entitlement resolver.
 * Future subscription / credit tiers can replace or wrap this single interface
 * without touching GameRoomDO or packages/game-core.
 */
export class DefaultSceneRenderEntitlementResolver
  implements SceneRenderEntitlementResolver
{
  async resolve(
    ctx: SceneRenderEntitlementContext,
  ): Promise<SceneRenderEntitlementDecision> {
    if (!ctx.requestedEnabled || ctx.requestedPolicy === "off") {
      return {
        allowed: false,
        effectivePolicy: "off",
        maxRenders: 0,
        reason: "disabled_by_host",
      };
    }

    if (!resolveConfiguredProvider(ctx.env)) {
      return {
        allowed: false,
        effectivePolicy: "off",
        maxRenders: 0,
        reason: "provider_unconfigured",
      };
    }

    let maxRenders = 1;
    switch (ctx.requestedPolicy) {
      case "duel_both_else_winner":
        maxRenders = ctx.playerCount <= 2 ? 2 : 1;
        break;
      case "winner_only":
        maxRenders = 1;
        break;
      case "top_k":
        maxRenders = Math.min(6, Math.max(1, ctx.requestedTopK ?? 1));
        break;
      case "all":
        maxRenders = Math.min(6, Math.max(1, ctx.playerCount));
        break;
    }

    return {
      allowed: true,
      effectivePolicy: ctx.requestedPolicy,
      maxRenders,
    };
  }
}

export const defaultEntitlementResolver =
  new DefaultSceneRenderEntitlementResolver();
