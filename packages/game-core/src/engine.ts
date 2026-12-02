import type {
  AutoClaimEntry,
  AutoClaimReason,
  BudgetOption,
  ItemSpec,
  LayoutMode,
  MatchState,
  PlayerState,
  RoomSettings,
  RoundState,
  SeatConfig,
} from "./types.js";

export type EngineEvent =
  | {
      type: "round_started";
      roundIndex: number;
      item: ItemSpec;
      openingPlayerId: string;
      openingBid: number;
      activePlayerId: string;
      turnEndsAtMs: number;
    }
  | {
      type: "bid_placed";
      roundIndex: number;
      playerId: string;
      amount: number;
      nextPlayerId: string;
      turnEndsAtMs: number;
    }
  | {
      type: "player_passed";
      roundIndex: number;
      playerId: string;
      auto: boolean;
      nextPlayerId: string | null;
      turnEndsAtMs: number;
    }
  | {
      type: "round_won";
      roundIndex: number;
      winnerId: string;
      price: number;
      replacedItemId: string | null;
    }
  | {
      type: "auto_claims_resolved";
      winnerId: string;
      reason: AutoClaimReason;
      startingCash: number;
      startingSlotsUsed: number;
      maxSlots: number;
      claims: AutoClaimEntry[];
    }
  | {
      type: "match_judging";
      reason: "no_eligible_players" | "deck_exhausted";
    };

export interface EngineResult {
  state: MatchState;
  events: EngineEvent[];
}

export function getMinStepForBudget(budget: BudgetOption): number {
  return budget === 100 ? 5 : 1;
}

export function getQuickIncrements(
  budget: BudgetOption,
): readonly [number, number, number] {
  return budget === 100 ? ([5, 10, 20] as const) : ([1, 2, 5] as const);
}

export function getDefaultMaxSlots(activePlayerCount: number): number {
  return activePlayerCount <= 3 ? 5 : 4;
}

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createSeededRng(seed: string): () => number {
  let a = hashSeed(seed) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleDeckSeeded<T>(items: readonly T[], seed: string): T[] {
  const copy = [...items];
  const rng = createSeededRng(seed);
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    const swap = copy[j];
    if (tmp !== undefined && swap !== undefined) {
      copy[i] = swap;
      copy[j] = tmp;
    }
  }
  return copy;
}

export function isPlayerEligible(
  player: PlayerState,
  minStep: number,
): boolean {
  return player.slotsUsed < player.maxSlots && player.cash >= minStep;
}

export function willItemReplaceSlot(
  _player: PlayerState,
  _item: ItemSpec,
  _layoutMode: LayoutMode,
): boolean {
  // Slot replacement removed: won items always append into open slots up to maxSlots.
  return false;
}

export function createInitialMatchState(params: {
  roomCode: string;
  settings: RoomSettings;
  seats: SeatConfig[];
  players: PlayerState[];
}): MatchState {
  return {
    roomCode: params.roomCode,
    matchSeed: "",
    phase: "LOBBY",
    settings: { ...params.settings },
    seats: params.seats.map((s) => ({ ...s })),
    players: params.players
      .map((p) => ({
        ...p,
        ownedItems: [...p.ownedItems],
        replacedItems: [...p.replacedItems],
      }))
      .sort((a, b) => a.seatIndex - b.seatIndex),
    deck: [],
    deckCursor: 0,
    currentRound: null,
    openingCursor: 0,
    lastWinnerId: null,
  };
}

function cloneState(state: MatchState): MatchState {
  return {
    ...state,
    settings: { ...state.settings },
    seats: state.seats.map((s) => ({ ...s })),
    players: state.players.map((p) => ({
      ...p,
      ownedItems: [...p.ownedItems],
      replacedItems: [...p.replacedItems],
    })),
    deck: [...state.deck],
    currentRound: state.currentRound
      ? {
          ...state.currentRound,
          passedPlayerIds: [...state.currentRound.passedPlayerIds],
          prePassedPlayerIds: [...state.currentRound.prePassedPlayerIds],
        }
      : null,
  };
}

function getClockwiseEligibleFrom(
  players: PlayerState[],
  startSeatIndex: number,
  minStep: number,
): PlayerState[] {
  const sorted = [...players]
    .filter((p) => isPlayerEligible(p, minStep))
    .sort((a, b) => a.seatIndex - b.seatIndex);
  if (sorted.length === 0) return [];
  const startIdx = sorted.findIndex((p) => p.seatIndex >= startSeatIndex);
  if (startIdx <= 0) return sorted;
  return [...sorted.slice(startIdx), ...sorted.slice(0, startIdx)];
}

function awardItemToPlayer(
  player: PlayerState,
  item: ItemSpec,
  price: number,
  roundIndex: number,
  _layoutMode: LayoutMode,
): { replacedItemId: string | null } {
  player.cash -= price;
  player.totalSpent += price;
  player.ownedItems.push({ item, paidPrice: price, roundIndex });
  player.slotsUsed = player.ownedItems.length;
  return { replacedItemId: null };
}

export function resolveAutoClaims(
  inputState: MatchState,
  layoutMode: LayoutMode,
): EngineResult {
  const state = cloneState(inputState);
  const events: EngineEvent[] = [];
  const minStep = getMinStepForBudget(state.settings.budget);

  const initialEligible = state.players.filter((p) =>
    isPlayerEligible(p, minStep),
  );
  const initialSole = initialEligible.length === 1 ? initialEligible[0] : null;
  const startingCash = initialSole?.cash ?? 0;
  const startingSlotsUsed = initialSole?.slotsUsed ?? 0;
  const maxSlots = initialSole?.maxSlots ?? state.settings.maxSlots;

  let reason: AutoClaimReason = "others_ineligible";
  if (initialSole) {
    const others = state.players.filter((p) => p.id !== initialSole.id);
    if (others.length > 0 && others.every((p) => p.slotsUsed >= p.maxSlots)) {
      reason = "others_slots_full";
    } else if (others.length > 0 && others.every((p) => p.cash < minStep)) {
      reason = "others_out_of_cash";
    }
  }

  const claims: AutoClaimEntry[] = [];
  while (state.deckCursor < state.deck.length) {
    const eligible = state.players.filter((p) => isPlayerEligible(p, minStep));
    if (eligible.length !== 1) {
      break;
    }
    const sole = eligible[0];
    const item = state.deck[state.deckCursor];
    if (!sole || !item) break;

    const roundIndex = state.deckCursor;
    state.deckCursor += 1;
    awardItemToPlayer(sole, item, minStep, roundIndex, layoutMode);
    state.lastWinnerId = sole.id;
    claims.push({
      roundIndex,
      item,
      price: minStep,
    });
  }

  if (initialSole && claims.length > 0) {
    events.push({
      type: "auto_claims_resolved",
      winnerId: initialSole.id,
      reason,
      startingCash,
      startingSlotsUsed,
      maxSlots,
      claims,
    });
  }

  state.currentRound = null;
  state.phase = "JUDGING";
  events.push({
    type: "match_judging",
    reason:
      state.deckCursor >= state.deck.length
        ? "deck_exhausted"
        : "no_eligible_players",
  });
  return { state, events };
}

function openNextRound(
  state: MatchState,
  layoutMode: LayoutMode,
  nowMs: number,
): EngineResult {
  const events: EngineEvent[] = [];
  const minStep = getMinStepForBudget(state.settings.budget);

  if (state.deckCursor >= state.deck.length) {
    state.currentRound = null;
    state.phase = "JUDGING";
    events.push({ type: "match_judging", reason: "deck_exhausted" });
    return { state, events };
  }

  const eligibleOrdered = getClockwiseEligibleFrom(
    state.players,
    state.openingCursor,
    minStep,
  );

  if (eligibleOrdered.length === 0) {
    state.currentRound = null;
    state.phase = "JUDGING";
    events.push({ type: "match_judging", reason: "no_eligible_players" });
    return { state, events };
  }

  if (eligibleOrdered.length === 1) {
    return resolveAutoClaims(state, layoutMode);
  }

  const opener = eligibleOrdered[0];
  const nextActive = eligibleOrdered[1];
  const item = state.deck[state.deckCursor];
  if (!opener || !nextActive || !item) {
    state.currentRound = null;
    state.phase = "JUDGING";
    events.push({ type: "match_judging", reason: "no_eligible_players" });
    return { state, events };
  }

  const roundIndex = state.deckCursor;
  state.deckCursor += 1;
  state.openingCursor = (opener.seatIndex + 1) % 6;

  const turnEndsAtMs = nowMs + state.settings.turnDurationSec * 1000;
  const round: RoundState = {
    roundIndex,
    item,
    openingSeatIndex: opener.seatIndex,
    openingPlayerId: opener.id,
    currentBid: minStep,
    highestBidderId: opener.id,
    activePlayerId: nextActive.id,
    passedPlayerIds: [],
    prePassedPlayerIds: [],
    turnEndsAtMs,
    turnSequence: 1,
  };

  state.currentRound = round;
  state.phase = "ROUND_ACTIVE";

  events.push({
    type: "round_started",
    roundIndex,
    item,
    openingPlayerId: opener.id,
    openingBid: minStep,
    activePlayerId: nextActive.id,
    turnEndsAtMs,
  });

  return { state, events };
}

export function startMatch(
  inputState: MatchState,
  items: readonly ItemSpec[],
  layoutMode: LayoutMode,
  matchSeed: string,
  nowMs: number,
): EngineResult {
  if (inputState.phase !== "LOBBY" && inputState.phase !== "FINISHED") {
    throw new Error(`Cannot start match from phase ${inputState.phase}`);
  }
  if (inputState.players.length < 2) {
    throw new Error("At least 2 active players are required to start a match");
  }
  if (items.length === 0) {
    throw new Error("Theme item pool cannot be empty");
  }

  const state = cloneState(inputState);
  state.matchSeed = matchSeed;
  state.deck = shuffleDeckSeeded(items, matchSeed);
  state.deckCursor = 0;
  state.openingCursor = 0;
  state.lastWinnerId = null;
  state.currentRound = null;

  for (const player of state.players) {
    player.cash = state.settings.budget;
    player.totalSpent = 0;
    player.ownedItems = [];
    player.replacedItems = [];
    player.slotsUsed = 0;
    player.maxSlots = state.settings.maxSlots;
  }

  return openNextRound(state, layoutMode, nowMs);
}

function advanceTurnOrResolve(
  state: MatchState,
  round: RoundState,
  fromSeatIndex: number,
  layoutMode: LayoutMode,
  nowMs: number,
  events: EngineEvent[],
): EngineResult {
  const minStep = getMinStepForBudget(state.settings.budget);
  const passedSet = new Set(round.passedPlayerIds);
  const prePassedSet = new Set(round.prePassedPlayerIds);

  const ordered = getClockwiseEligibleFrom(
    state.players,
    (fromSeatIndex + 1) % 6,
    minStep,
  ).filter((p) => !passedSet.has(p.id));

  // If highest bidder ran out of cash (impossible here since cash >= bid >= minStep) or is sole non-passed:
  let nextActive: PlayerState | null = null;
  for (const candidate of ordered) {
    if (candidate.id === round.highestBidderId) {
      // Cycled all the way back to highestBidderId -> they win immediately
      nextActive = null;
      break;
    }
    if (prePassedSet.has(candidate.id)) {
      round.passedPlayerIds.push(candidate.id);
      prePassedSet.delete(candidate.id);
      round.prePassedPlayerIds = round.prePassedPlayerIds.filter(
        (id) => id !== candidate.id,
      );
      events.push({
        type: "player_passed",
        roundIndex: round.roundIndex,
        playerId: candidate.id,
        auto: true,
        nextPlayerId: null,
        turnEndsAtMs: round.turnEndsAtMs,
      });
      continue;
    }
    nextActive = candidate;
    break;
  }

  if (!nextActive) {
    // Award item to highestBidderId
    const winner = state.players.find((p) => p.id === round.highestBidderId);
    if (!winner) {
      throw new Error(`Missing highest bidder ${round.highestBidderId}`);
    }
    const { replacedItemId } = awardItemToPlayer(
      winner,
      round.item,
      round.currentBid,
      round.roundIndex,
      layoutMode,
    );
    state.lastWinnerId = winner.id;
    state.currentRound = null;
    state.phase = "ROUND_RESOLVING";

    events.push({
      type: "round_won",
      roundIndex: round.roundIndex,
      winnerId: winner.id,
      price: round.currentBid,
      replacedItemId,
    });

    const nextResult = openNextRound(state, layoutMode, nowMs);
    return {
      state: nextResult.state,
      events: [...events, ...nextResult.events],
    };
  }

  const turnEndsAtMs = nowMs + state.settings.turnDurationSec * 1000;
  round.activePlayerId = nextActive.id;
  round.turnEndsAtMs = turnEndsAtMs;
  round.turnSequence += 1;

  // Backfill nextPlayerId on any trailing pre-pass events in this transition
  for (const ev of events) {
    if (ev.type === "player_passed" && ev.nextPlayerId === null) {
      ev.nextPlayerId = nextActive.id;
      ev.turnEndsAtMs = turnEndsAtMs;
    }
  }

  return { state, events };
}

export function applyBid(
  inputState: MatchState,
  playerId: string,
  roundIndex: number,
  amount: number,
  layoutMode: LayoutMode,
  nowMs: number,
): EngineResult {
  if (inputState.phase !== "ROUND_ACTIVE" || !inputState.currentRound) {
    throw new Error("No active round for bid");
  }
  const round = inputState.currentRound;
  if (round.roundIndex !== roundIndex) {
    throw new Error(
      `Stale roundIndex ${roundIndex}, active is ${round.roundIndex}`,
    );
  }
  if (round.activePlayerId !== playerId) {
    throw new Error(`It is not ${playerId}'s turn`);
  }

  const minStep = getMinStepForBudget(inputState.settings.budget);
  const player = inputState.players.find((p) => p.id === playerId);
  if (!player) {
    throw new Error(`Unknown player ${playerId}`);
  }
  if (!isPlayerEligible(player, minStep)) {
    throw new Error(`Player ${playerId} is not eligible to bid`);
  }
  if (!Number.isInteger(amount) || amount < round.currentBid + minStep) {
    throw new Error(
      `Bid ${amount} below minimum ${round.currentBid + minStep}`,
    );
  }
  if (amount > player.cash) {
    throw new Error(`Bid ${amount} exceeds player cash ${player.cash}`);
  }

  const state = cloneState(inputState);
  const nextRound = state.currentRound;
  if (!nextRound) throw new Error("Missing cloned round");

  nextRound.currentBid = amount;
  nextRound.highestBidderId = playerId;
  nextRound.prePassedPlayerIds = nextRound.prePassedPlayerIds.filter(
    (id) => id !== playerId,
  );

  const events: EngineEvent[] = [
    {
      type: "bid_placed",
      roundIndex,
      playerId,
      amount,
      nextPlayerId: playerId,
      turnEndsAtMs: nextRound.turnEndsAtMs,
    },
  ];

  const result = advanceTurnOrResolve(
    state,
    nextRound,
    player.seatIndex,
    layoutMode,
    nowMs,
    events,
  );

  const bidEvent = result.events[0];
  if (bidEvent?.type === "bid_placed" && result.state.currentRound) {
    bidEvent.nextPlayerId = result.state.currentRound.activePlayerId;
    bidEvent.turnEndsAtMs = result.state.currentRound.turnEndsAtMs;
  }

  return result;
}

export function applyPass(
  inputState: MatchState,
  playerId: string,
  roundIndex: number,
  layoutMode: LayoutMode,
  nowMs: number,
  auto = false,
): EngineResult {
  if (inputState.phase !== "ROUND_ACTIVE" || !inputState.currentRound) {
    throw new Error("No active round for pass");
  }
  const round = inputState.currentRound;
  if (round.roundIndex !== roundIndex) {
    throw new Error(
      `Stale roundIndex ${roundIndex}, active is ${round.roundIndex}`,
    );
  }
  if (round.activePlayerId !== playerId) {
    throw new Error(`It is not ${playerId}'s turn`);
  }
  if (round.highestBidderId === playerId) {
    throw new Error("Highest bidder cannot pass");
  }

  const player = inputState.players.find((p) => p.id === playerId);
  if (!player) {
    throw new Error(`Unknown player ${playerId}`);
  }

  const state = cloneState(inputState);
  const nextRound = state.currentRound;
  if (!nextRound) throw new Error("Missing cloned round");

  if (!nextRound.passedPlayerIds.includes(playerId)) {
    nextRound.passedPlayerIds.push(playerId);
  }
  nextRound.prePassedPlayerIds = nextRound.prePassedPlayerIds.filter(
    (id) => id !== playerId,
  );

  const passEvent: EngineEvent = {
    type: "player_passed",
    roundIndex,
    playerId,
    auto,
    nextPlayerId: null,
    turnEndsAtMs: nextRound.turnEndsAtMs,
  };

  const result = advanceTurnOrResolve(
    state,
    nextRound,
    player.seatIndex,
    layoutMode,
    nowMs,
    [passEvent],
  );

  if (result.state.currentRound) {
    passEvent.nextPlayerId = result.state.currentRound.activePlayerId;
    passEvent.turnEndsAtMs = result.state.currentRound.turnEndsAtMs;
  }

  return result;
}

export function togglePrePass(
  inputState: MatchState,
  playerId: string,
  roundIndex: number,
  enabled: boolean,
): MatchState {
  if (inputState.phase !== "ROUND_ACTIVE" || !inputState.currentRound) {
    throw new Error("No active round for pre_pass");
  }
  const round = inputState.currentRound;
  if (round.roundIndex !== roundIndex) {
    throw new Error(
      `Stale roundIndex ${roundIndex}, active is ${round.roundIndex}`,
    );
  }
  if (round.activePlayerId === playerId) {
    throw new Error("Active player must pass directly instead of pre_pass");
  }
  if (round.highestBidderId === playerId) {
    throw new Error("Current highest bidder cannot pre_pass");
  }
  if (round.passedPlayerIds.includes(playerId)) {
    throw new Error("Player already passed this round");
  }

  const state = cloneState(inputState);
  const nextRound = state.currentRound;
  if (!nextRound) throw new Error("Missing cloned round");

  if (enabled) {
    if (!nextRound.prePassedPlayerIds.includes(playerId)) {
      nextRound.prePassedPlayerIds.push(playerId);
    }
  } else {
    nextRound.prePassedPlayerIds = nextRound.prePassedPlayerIds.filter(
      (id) => id !== playerId,
    );
  }

  return state;
}

export function handleTurnTimeout(
  inputState: MatchState,
  roundIndex: number,
  expectedTurnSequence: number,
  layoutMode: LayoutMode,
  nowMs: number,
): EngineResult {
  if (
    inputState.phase !== "ROUND_ACTIVE" ||
    !inputState.currentRound ||
    inputState.currentRound.roundIndex !== roundIndex ||
    inputState.currentRound.turnSequence !== expectedTurnSequence
  ) {
    return { state: inputState, events: [] };
  }

  return applyPass(
    inputState,
    inputState.currentRound.activePlayerId,
    roundIndex,
    layoutMode,
    nowMs,
    true,
  );
}
