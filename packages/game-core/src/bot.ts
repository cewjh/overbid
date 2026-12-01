import {
  createSeededRng,
  getMinStepForBudget,
  getQuickIncrements,
  isPlayerEligible,
  willItemReplaceSlot,
} from "./engine.js";
import type {
  BotPersonality,
  ItemSpec,
  LayoutMode,
  MatchState,
  PlayerState,
} from "./types.js";

export type BotDecision =
  | { action: "bid"; amount: number }
  | { action: "pass" };

export interface BotValuation {
  fairPrice: number;
  maxWillingBid: number;
}

function getOwnedTags(player: PlayerState): Set<string> {
  const tags = new Set<string>();
  for (const owned of player.ownedItems) {
    for (const tag of owned.item.synergyTags) {
      tags.add(tag);
    }
  }
  return tags;
}

export function evaluateItemForBot(params: {
  item: ItemSpec;
  player: PlayerState;
  state: MatchState;
  layoutMode: LayoutMode;
  roundIndex?: number;
}): BotValuation {
  const { item, player, state, layoutMode } = params;
  const personality: BotPersonality = player.personality ?? "accountant";
  const budgetPerSlot =
    state.settings.budget / Math.max(1, state.settings.maxSlots);
  const baseFair = (item.baseValue / 50) * budgetPerSlot;

  const ownedTags = getOwnedTags(player);
  let synergyCount = 0;
  for (const tag of item.synergyTags) {
    if (ownedTags.has(tag)) synergyCount += 1;
  }
  let antiCount = 0;
  for (const tag of item.antiSynergyTags) {
    if (ownedTags.has(tag)) antiCount += 1;
  }

  const synergyMultiplier = 1 + synergyCount * 0.2 - antiCount * 0.25;

  const trapSensitivity =
    personality === "accountant" ? 0.65 : personality === "shark" ? 0.4 : 0.25;
  const trapMultiplier = Math.max(
    0.25,
    1 - (item.trapScore / 100) * trapSensitivity,
  );

  const replaceMultiplier = willItemReplaceSlot(player, item, layoutMode)
    ? 0.55
    : 1;

  const fairPrice = Math.max(
    0,
    baseFair *
      Math.max(0.3, synergyMultiplier) *
      trapMultiplier *
      replaceMultiplier,
  );

  let personalityMultiplier = 1.05;
  if (personality === "shark") {
    personalityMultiplier =
      item.baseValue >= 70 ? 1.35 : item.baseValue < 40 ? 0.65 : 1.0;
  } else if (personality === "bluffer") {
    const rIdx = params.roundIndex ?? state.currentRound?.roundIndex ?? 0;
    const rng = createSeededRng(`${state.matchSeed}:${rIdx}:${player.id}`);
    personalityMultiplier = 0.8 + rng() * 0.5;
  }

  const maxWillingBid = Math.max(0, fairPrice * personalityMultiplier);
  return { fairPrice, maxWillingBid };
}

export function decideBotAction(params: {
  state: MatchState;
  playerId: string;
  layoutMode: LayoutMode;
}): BotDecision {
  const { state, playerId, layoutMode } = params;
  const round = state.currentRound;
  if (state.phase !== "ROUND_ACTIVE" || !round) {
    return { action: "pass" };
  }

  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    return { action: "pass" };
  }

  const minStep = getMinStepForBudget(state.settings.budget);
  if (!isPlayerEligible(player, minStep)) {
    return { action: "pass" };
  }

  const minLegalBid = round.currentBid + minStep;
  if (player.cash < minLegalBid) {
    return { action: "pass" };
  }

  const { maxWillingBid } = evaluateItemForBot({
    item: round.item,
    player,
    state,
    layoutMode,
    roundIndex: round.roundIndex,
  });

  const personality: BotPersonality = player.personality ?? "accountant";
  const cap = Math.min(player.cash, Math.floor(maxWillingBid));

  if (cap < minLegalBid) {
    return { action: "pass" };
  }

  const increments = getQuickIncrements(state.settings.budget);
  let targetBid = minLegalBid;

  if (personality === "shark" && round.item.baseValue >= 70) {
    const jump = round.currentBid + increments[1];
    if (jump <= cap && jump <= player.cash) {
      targetBid = jump;
    }
  } else if (personality === "bluffer") {
    const passed = new Set(round.passedPlayerIds);
    const activeRivals = state.players.filter(
      (p) =>
        p.id !== player.id && !passed.has(p.id) && isPlayerEligible(p, minStep),
    );
    const minRivalCash = activeRivals.reduce(
      (min, r) => Math.min(min, r.cash),
      Number.POSITIVE_INFINITY,
    );
    const rng = createSeededRng(
      `${state.matchSeed}:${round.roundIndex}:${round.turnSequence}:${player.id}`,
    );
    const tightRival = minRivalCash <= minLegalBid + minStep * 2;
    if (
      (tightRival || rng() > 0.65) &&
      round.currentBid + increments[1] <= cap
    ) {
      targetBid = round.currentBid + increments[1];
    }
  }

  targetBid = Math.max(
    minLegalBid,
    Math.min(player.cash, Math.round(targetBid)),
  );
  if (targetBid < minLegalBid || targetBid > player.cash) {
    return { action: "pass" };
  }

  return { action: "bid", amount: targetBid };
}
