import { describe, expect, it } from "vitest";
import {
  applyBid,
  applyPass,
  createInitialMatchState,
  getDefaultMaxSlots,
  getMinStepForBudget,
  getQuickIncrements,
  handleTurnTimeout,
  shuffleDeckSeeded,
  startMatch,
  togglePrePass,
  willItemReplaceSlot,
} from "../src/engine.js";
import type {
  BudgetOption,
  ItemSpec,
  PlayerState,
  SeatConfig,
} from "../src/types.js";

function makeItems(count: number, withSameSlot = false): ItemSpec[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `item-${i}`,
    slug: `item-${i}`,
    name: { tr: `Esya ${i}`, en: `Item ${i}` },
    desc: { tr: `Aciklama ${i}`, en: `Description ${i}` },
    baseValue: 30 + ((i * 7) % 60),
    slotKey: withSameSlot ? "floor_center" : `slot_${i % 6}`,
    sceneX: 10 + (i % 5) * 15,
    sceneY: 20 + (i % 4) * 15,
    sceneW: 18,
    zIndex: i + 1,
    synergyTags: i % 2 === 0 ? ["neon"] : ["cozy"],
    antiSynergyTags: [],
    trapScore: i === 2 ? 85 : 10,
    botLines: {
      onWin: { tr: ["Aldim"], en: ["Mine"] },
      onOverpay: { tr: ["Pahali"], en: ["Pricey"] },
      onPass: { tr: ["Pas"], en: ["Pass"] },
    },
    r2Key: `themes/dream-room/items/item-${i}.webp`,
  }));
}

function makePlayers(
  count: number,
  budget: BudgetOption = 30,
  maxSlots = getDefaultMaxSlots(count),
): { seats: SeatConfig[]; players: PlayerState[] } {
  const seats: SeatConfig[] = Array.from({ length: 6 }, (_, i) => ({
    seatIndex: i,
    kind: i < count ? (i === 0 ? "human" : "bot") : "closed",
    personality: i > 0 && i < count ? "accountant" : undefined,
  }));

  const players: PlayerState[] = Array.from({ length: count }, (_, i) => ({
    id: `p-${i}`,
    seatIndex: i,
    kind: i === 0 ? "human" : "bot",
    personality: i === 0 ? undefined : "accountant",
    nickname: `Player ${i}`,
    locale: "en",
    connected: true,
    isHost: i === 0,
    cash: budget,
    totalSpent: 0,
    ownedItems: [],
    replacedItems: [],
    slotsUsed: 0,
    maxSlots,
  }));

  return { seats, players };
}

describe("budget & slot helpers", () => {
  it("scales minStep and quick increments correctly", () => {
    expect(getMinStepForBudget(20)).toBe(1);
    expect(getMinStepForBudget(50)).toBe(1);
    expect(getMinStepForBudget(100)).toBe(5);
    expect(getQuickIncrements(30)).toEqual([1, 2, 5]);
    expect(getQuickIncrements(100)).toEqual([5, 10, 20]);
    expect(getDefaultMaxSlots(2)).toBe(5);
    expect(getDefaultMaxSlots(3)).toBe(5);
    expect(getDefaultMaxSlots(4)).toBe(4);
    expect(getDefaultMaxSlots(6)).toBe(4);
  });
});

describe("shuffleDeckSeeded", () => {
  it("produces identical order for identical seeds and differs across seeds", () => {
    const items = makeItems(20);
    const a = shuffleDeckSeeded(items, "seed-alpha").map((i) => i.id);
    const b = shuffleDeckSeeded(items, "seed-alpha").map((i) => i.id);
    const c = shuffleDeckSeeded(items, "seed-beta").map((i) => i.id);

    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });
});

describe("auction engine state machine", () => {
  it("rotates mandatory opening bid and awards item on pass-out", () => {
    const { seats, players } = makePlayers(3, 30, 3);
    const base = createInitialMatchState({
      roomCode: "ABCD",
      settings: {
        themeSlug: "dream-room",
        budget: 30,
        maxSlots: 3,
        turnDurationSec: 10,
        lang: "en",
      },
      seats,
      players,
    });

    const items = makeItems(15);
    const r0 = startMatch(base, items, "scene_slots", "seed-1", 1000);
    expect(r0.state.phase).toBe("ROUND_ACTIVE");
    expect(r0.state.currentRound?.openingPlayerId).toBe("p-0");
    expect(r0.state.currentRound?.currentBid).toBe(1);
    expect(r0.state.currentRound?.activePlayerId).toBe("p-1");

    // p-1 raises to 4, p-2 passes, p-0 passes -> p-1 wins at 4
    const r1 = applyBid(r0.state, "p-1", 0, 4, "scene_slots", 2000);
    expect(r1.state.currentRound?.activePlayerId).toBe("p-2");

    const r2 = applyPass(r1.state, "p-2", 0, "scene_slots", 3000);
    expect(r2.state.currentRound?.activePlayerId).toBe("p-0");

    const r3 = applyPass(r2.state, "p-0", 0, "scene_slots", 4000);
    expect(
      r3.events.some(
        (e) => e.type === "round_won" && e.winnerId === "p-1" && e.price === 4,
      ),
    ).toBe(true);

    const p1 = r3.state.players.find((p) => p.id === "p-1");
    expect(p1?.cash).toBe(26);
    expect(p1?.slotsUsed).toBe(1);

    // Next round rotates opener to p-1
    expect(r3.state.currentRound?.roundIndex).toBe(1);
    expect(r3.state.currentRound?.openingPlayerId).toBe("p-1");
    expect(r3.state.currentRound?.activePlayerId).toBe("p-2");
  });

  it("skips pre-passed players in 0 ms and resolves round when all others pre-pass", () => {
    const { seats, players } = makePlayers(3, 30, 3);
    const base = createInitialMatchState({
      roomCode: "PRE1",
      settings: {
        themeSlug: "dream-room",
        budget: 30,
        maxSlots: 3,
        turnDurationSec: 8,
        lang: "en",
      },
      seats,
      players,
    });

    const items = makeItems(12);
    const started = startMatch(base, items, "scene_slots", "seed-pre", 1000);
    // Active is p-1. p-2 toggles pre-pass while waiting.
    const withPrePass = togglePrePass(started.state, "p-2", 0, true);
    // p-1 bids 5 -> p-2 is skipped in 0ms -> turn goes directly to p-0!
    const afterBid = applyBid(withPrePass, "p-1", 0, 5, "scene_slots", 2000);
    expect(afterBid.state.currentRound?.activePlayerId).toBe("p-0");
    expect(
      afterBid.events.some(
        (e) => e.type === "player_passed" && e.playerId === "p-2" && e.auto,
      ),
    ).toBe(true);

    // Now if p-0 also passes, p-1 wins immediately
    const afterPass = applyPass(afterBid.state, "p-0", 0, "scene_slots", 3000);
    expect(
      afterPass.events.some(
        (e) => e.type === "round_won" && e.winnerId === "p-1" && e.price === 5,
      ),
    ).toBe(true);
  });

  it("handles turn timeout idempotently", () => {
    const { seats, players } = makePlayers(2, 100, 3);
    const base = createInitialMatchState({
      roomCode: "TMO1",
      settings: {
        themeSlug: "dream-room",
        budget: 100,
        maxSlots: 3,
        turnDurationSec: 10,
        lang: "en",
      },
      seats,
      players,
    });
    const started = startMatch(
      base,
      makeItems(10),
      "scene_slots",
      "seed-tmo",
      1000,
    );
    expect(started.state.currentRound?.currentBid).toBe(5);
    expect(started.state.currentRound?.activePlayerId).toBe("p-1");

    // Stale turnSequence is ignored
    const stale = handleTurnTimeout(started.state, 0, 99, "scene_slots", 11000);
    expect(stale.events).toHaveLength(0);

    // Current turnSequence auto-passes p-1 -> p-0 wins at $5
    const timedOut = handleTurnTimeout(
      started.state,
      0,
      1,
      "scene_slots",
      11000,
    );
    expect(
      timedOut.events.some(
        (e) => e.type === "round_won" && e.winnerId === "p-0" && e.price === 5,
      ),
    ).toBe(true);
  });

  it("allows early bankruptcy and auto-claims remaining open slots for sole eligible survivor", () => {
    const { seats, players } = makePlayers(2, 20, 3);
    const base = createInitialMatchState({
      roomCode: "BNK1",
      settings: {
        themeSlug: "dream-room",
        budget: 20,
        maxSlots: 3,
        turnDurationSec: 10,
        lang: "en",
      },
      seats,
      players,
    });

    const started = startMatch(
      base,
      makeItems(10),
      "scene_slots",
      "seed-bnk",
      1000,
    );
    // p-0 opened at 1; p-1 goes all-in for 20; p-0 passes -> p-1 has $0 left (ineligible!)
    const bidAllIn = applyBid(started.state, "p-1", 0, 20, "scene_slots", 2000);
    const won = applyPass(bidAllIn.state, "p-0", 0, "scene_slots", 3000);

    // Since p-1 has $0 (< minStep=1), only p-0 remains eligible -> auto-claims 3 slots at $1 each, then JUDGING
    expect(won.state.phase).toBe("JUDGING");
    expect(won.state.currentRound).toBeNull();
    const p0 = won.state.players.find((p) => p.id === "p-0");
    const p1 = won.state.players.find((p) => p.id === "p-1");
    expect(p1?.cash).toBe(0);
    expect(p1?.slotsUsed).toBe(1);
    expect(p0?.slotsUsed).toBe(3);
    expect(p0?.cash).toBe(17);
  });

  it("always appends won items into open slots without replacing same-slotKey items", () => {
    const { seats, players } = makePlayers(2, 30, 3);
    const base = createInitialMatchState({
      roomCode: "SLT1",
      settings: {
        themeSlug: "dream-room",
        budget: 30,
        maxSlots: 3,
        turnDurationSec: 10,
        lang: "en",
      },
      seats,
      players,
    });

    const sameSlotItems = makeItems(6, true);
    const s0 = startMatch(
      base,
      sameSlotItems,
      "scene_slots",
      "seed-slot",
      1000,
    );
    // Round 0: p-0 opened, p-1 passes -> p-0 wins item 0 for $1
    const r0 = applyPass(s0.state, "p-1", 0, "scene_slots", 2000);
    const p0After0 = r0.state.players.find((p) => p.id === "p-0");
    const nextItem = r0.state.currentRound?.item;
    expect(p0After0?.slotsUsed).toBe(1);
    expect(p0After0).toBeDefined();
    expect(nextItem).toBeDefined();
    if (!p0After0 || !nextItem) return;
    expect(willItemReplaceSlot(p0After0, nextItem, "scene_slots")).toBe(false);
    expect(willItemReplaceSlot(p0After0, nextItem, "ordered_slots")).toBe(
      false,
    );

    // Round 1: p-1 opened, p-0 bids 5, p-1 passes -> p-0 wins second item with same slotKey cleanly
    const b1 = applyBid(r0.state, "p-0", 1, 5, "scene_slots", 3000);
    const r1 = applyPass(b1.state, "p-1", 1, "scene_slots", 4000);
    const p0After1 = r1.state.players.find((p) => p.id === "p-0");
    expect(p0After1?.totalSpent).toBe(6);
    expect(p0After1?.cash).toBe(24);
    expect(p0After1?.slotsUsed).toBe(2);
    expect(p0After1?.ownedItems).toHaveLength(2);
    expect(p0After1?.replacedItems).toHaveLength(0);
  });

  it("transitions to JUDGING when deck is exhausted", () => {
    const { seats, players } = makePlayers(2, 30, 5);
    const base = createInitialMatchState({
      roomCode: "DCK1",
      settings: {
        themeSlug: "dream-room",
        budget: 30,
        maxSlots: 5,
        turnDurationSec: 10,
        lang: "en",
      },
      seats,
      players,
    });

    const started = startMatch(
      base,
      makeItems(2),
      "ordered_slots",
      "seed-deck",
      1000,
    );
    const r0 = applyPass(started.state, "p-1", 0, "ordered_slots", 2000);
    const r1 = applyPass(r0.state, "p-0", 1, "ordered_slots", 3000);
    expect(r1.state.phase).toBe("JUDGING");
    expect(
      r1.events.some(
        (e) => e.type === "match_judging" && e.reason === "deck_exhausted",
      ),
    ).toBe(true);
  });

  it("emits auto_claims_resolved with exact reason, starting stats, and claims without round_won spam", () => {
    // Case 1: others_out_of_cash
    const cashSetup = makePlayers(2, 20, 3);
    const cashBase = createInitialMatchState({
      roomCode: "ACL1",
      settings: {
        themeSlug: "dream-room",
        budget: 20,
        maxSlots: 3,
        turnDurationSec: 10,
        lang: "en",
      },
      seats: cashSetup.seats,
      players: cashSetup.players,
    });
    const cashStarted = startMatch(
      cashBase,
      makeItems(10),
      "scene_slots",
      "seed-acl-cash",
      1000,
    );
    const allIn = applyBid(
      cashStarted.state,
      "p-1",
      0,
      20,
      "scene_slots",
      2000,
    );
    const cashWon = applyPass(allIn.state, "p-0", 0, "scene_slots", 3000);

    const cashAuto = cashWon.events.find(
      (e) => e.type === "auto_claims_resolved",
    );
    expect(cashAuto).toBeDefined();
    if (cashAuto?.type === "auto_claims_resolved") {
      expect(cashAuto.winnerId).toBe("p-0");
      expect(cashAuto.reason).toBe("others_out_of_cash");
      expect(cashAuto.startingCash).toBe(20);
      expect(cashAuto.startingSlotsUsed).toBe(0);
      expect(cashAuto.maxSlots).toBe(3);
      expect(cashAuto.claims).toHaveLength(3);
      expect(cashAuto.claims.every((c) => c.price === 1)).toBe(true);
    }
    expect(cashWon.events.filter((e) => e.type === "round_won")).toHaveLength(
      1,
    );

    // Case 2: others_slots_full (2 slots max: p-0 wins twice -> full -> p-1 claims 2)
    const slotSetup = makePlayers(2, 30, 2);
    const slotBase = createInitialMatchState({
      roomCode: "ACL2",
      settings: {
        themeSlug: "dream-room",
        budget: 30,
        maxSlots: 2,
        turnDurationSec: 10,
        lang: "en",
      },
      seats: slotSetup.seats,
      players: slotSetup.players,
    });
    const s0 = startMatch(
      slotBase,
      makeItems(10),
      "scene_slots",
      "seed-acl-slots",
      1000,
    );
    // Round 0: p-0 opens $1, p-1 passes -> p-0 (1/2)
    const afterR0 = applyPass(s0.state, "p-1", 0, "scene_slots", 2000);
    // Round 1: p-1 opened $1, p-0 bids $2, p-1 passes -> p-0 fills 2/2 -> p-1 auto-claims 2 slots
    const b1 = applyBid(afterR0.state, "p-0", 1, 2, "scene_slots", 3000);
    const afterR1 = applyPass(b1.state, "p-1", 1, "scene_slots", 4000);

    expect(afterR1.state.phase).toBe("JUDGING");
    const slotAuto = afterR1.events.find(
      (e) => e.type === "auto_claims_resolved",
    );
    expect(slotAuto).toBeDefined();
    if (slotAuto?.type === "auto_claims_resolved") {
      expect(slotAuto.winnerId).toBe("p-1");
      expect(slotAuto.reason).toBe("others_slots_full");
      expect(slotAuto.startingCash).toBe(30);
      expect(slotAuto.startingSlotsUsed).toBe(0);
      expect(slotAuto.maxSlots).toBe(2);
      expect(slotAuto.claims).toHaveLength(2);
    }
    expect(afterR1.events.filter((e) => e.type === "round_won")).toHaveLength(
      1,
    );
  });
});
