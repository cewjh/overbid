import type {
  AiSceneSettings,
  PlayerState,
  SceneRenderPolicyMode,
} from "./types.js";

export const DEFAULT_AI_SCENE_SETTINGS: AiSceneSettings = {
  enabled: false,
  policy: "top_k",
  topK: 2,
};

export function normalizeAiSceneSettings(
  input?: Partial<AiSceneSettings> | null,
): AiSceneSettings {
  if (!input) return { ...DEFAULT_AI_SCENE_SETTINGS };
  const policy = input.policy ?? DEFAULT_AI_SCENE_SETTINGS.policy;
  const resolvedTopK =
    input.topK ??
    (policy === "top_k" ? DEFAULT_AI_SCENE_SETTINGS.topK : undefined);
  return {
    enabled: Boolean(input.enabled),
    policy,
    ...(resolvedTopK !== undefined ? { topK: resolvedTopK } : {}),
  };
}

/**
 * Resolves which players should receive an AI-composited final scene render
 * based on match size and configurable policy, independent of runtime billing.
 */
export function resolveSceneRenderTargets(params: {
  players: readonly PlayerState[];
  rankings: readonly { slot_id: string; rank: number }[];
  slotMapping: Record<string, string>;
  policy: SceneRenderPolicyMode;
  topK?: number;
  maxRenders?: number;
}): PlayerState[] {
  const { players, rankings, slotMapping, policy, topK, maxRenders } = params;
  if (policy === "off") return [];

  const nonEmptyPlayers = players.filter((p) => p.ownedItems.length > 0);
  if (nonEmptyPlayers.length === 0) return [];

  const byId = new Map(nonEmptyPlayers.map((p) => [p.id, p]));
  const orderedIds: string[] = [];

  const sortedRankings = [...rankings].sort((a, b) => a.rank - b.rank);
  for (const r of sortedRankings) {
    const pid = slotMapping[r.slot_id];
    if (pid && byId.has(pid) && !orderedIds.includes(pid)) {
      orderedIds.push(pid);
    }
  }
  for (const p of nonEmptyPlayers) {
    if (!orderedIds.includes(p.id)) {
      orderedIds.push(p.id);
    }
  }

  let limit = 0;
  switch (policy) {
    case "duel_both_else_winner":
      limit = players.length <= 2 ? 2 : 1;
      break;
    case "winner_only":
      limit = 1;
      break;
    case "top_k":
      limit = Math.max(1, topK ?? 1);
      break;
    case "all":
      limit = orderedIds.length;
      break;
  }

  if (maxRenders !== undefined) {
    limit = Math.min(limit, Math.max(0, maxRenders));
  }

  return orderedIds
    .slice(0, limit)
    .map((id) => byId.get(id))
    .filter((p): p is PlayerState => Boolean(p));
}
