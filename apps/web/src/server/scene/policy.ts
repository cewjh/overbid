import type { SceneRenderPolicyMode } from "@overbid/game-core";

export type SceneRenderProvider = "workers-ai" | "gemini" | "fal";

export interface SceneRenderEnv {
  AI?: {
    run(model: string, input: Record<string, unknown>): Promise<unknown>;
  };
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

const DEFAULT_PRIORITY: readonly SceneRenderProvider[] = [
  "workers-ai",
  "gemini",
  "fal",
];

function isProviderAvailable(
  provider: SceneRenderProvider,
  env: SceneRenderEnv,
): boolean {
  switch (provider) {
    case "workers-ai":
      return Boolean(env.AI && typeof env.AI.run === "function");
    case "gemini":
      return Boolean(env.GOOGLE_GENERATIVE_AI_API_KEY?.trim());
    case "fal":
      return Boolean(env.FAL_KEY?.trim());
  }
}

export function resolveProviderOrder(
  env: SceneRenderEnv,
): SceneRenderProvider[] {
  const available = DEFAULT_PRIORITY.filter((p) => isProviderAvailable(p, env));
  if (available.length === 0) return [];

  const preferred = env.SCENE_RENDER_PROVIDER?.toLowerCase().trim();
  if (
    preferred === "workers-ai" ||
    preferred === "gemini" ||
    preferred === "fal"
  ) {
    if (available.includes(preferred)) {
      return [preferred, ...available.filter((p) => p !== preferred)];
    }
  }

  return available;
}

export function resolveConfiguredProvider(
  env: SceneRenderEnv,
): SceneRenderProvider | null {
  return resolveProviderOrder(env)[0] ?? null;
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
