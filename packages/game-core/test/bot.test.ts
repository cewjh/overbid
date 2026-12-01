import { describe, expect, it } from "vitest";
import { decideBotAction, evaluateItemForBot } from "../src/bot.js";
import { createInitialMatchState, startMatch } from "../src/engine.js";
import type {
  BotPersonality,
  BudgetOption,
  ItemSpec,
  PlayerState,
  SeatConfig,
} from "../src/types.js";

function makeItem(overrides: Partial<ItemSpec> = {}): ItemSpec {
  return {
    id: "item-1",
    slug: "item-1",
    name: { tr: "Test Esya", en: "Test Item" },
    desc: { tr: "Aciklama", en: "Description" },
    baseValue: 60,
    slotKey: "desk",
    sceneX: 25,
    sceneY: 40,
    sceneW: 20,
    zIndex: 5,
    synergyTags: ["neon"],
    antiSynergyTags: [],
    trapScore: 10,
    botLines: {
      onWin: { tr: ["Aldim"], en: ["Got it"] },
      onOverpay: { tr: ["Pahali"], en: ["Pricey"] },
      onPass: { tr: ["Pas"], en: ["Pass"] },
    },
    r2Key: "themes/dream-room/items/item-1.webp",
    ...overrides,
  };
}

function setupMatch(
  budget: BudgetOption,
  personalities: BotPersonality[],
  items: ItemSpec[],
) {
  const seats: SeatConfig[] = Array.from({ length: 6 }, (_, i) => ({
    seatIndex: i,
    kind: i < personalities.length ? "bot" : "closed",
    personality: personalities[i],
  }));

  const players: PlayerState[] = personalities.map((personality, i) => ({
    id: `bot-${i}`,
    seatIndex: i,
    kind: "bot",
    personality,
    nickname: `Bot ${i}`,
    locale: "en",
    connected: true,
    isHost: i === 0,
    cash: budget,
    totalSpent: 0,
    ownedItems: [],
    replacedItems: [],
    slotsUsed: 0,
    maxSlots: 4,
  }));

  const base = createInitialMatchState({
    roomCode: "BOT1",
    settings: {
      themeSlug: "dream-room",
      budget,
      maxSlots: 4,
      turnDurationSec: 10,
      lang: "en",
    },
    seats,
    players,
  });

  return startMatch(base, items, "scene_slots", "bot-seed-42", 1000).state;
}

describe("Utility AI Bot Engine", () => {
  it("scales fairPrice proportionally between $20 and $100 budgets", () => {
    const item = makeItem({ baseValue: 50, trapScore: 0 });
    const s20 = setupMatch(
      20,
      ["accountant", "shark"],
      [item, makeItem({ id: "i2", slug: "i2" })],
    );
    const s100 = setupMatch(
      100,
      ["accountant", "shark"],
      [item, makeItem({ id: "i2", slug: "i2" })],
    );

    const p20 = s20.players[0];
    const p100 = s100.players[0];
    expect(p20).toBeDefined();
    expect(p100).toBeDefined();
    if (!p20 || !p100) return;

    const v20 = evaluateItemForBot({
      item,
      player: p20,
      state: s20,
      layoutMode: "scene_slots",
    });
    const v100 = evaluateItemForBot({
      item,
      player: p100,
      state: s100,
      layoutMode: "scene_slots",
    });

    expect(v100.fairPrice).toBeCloseTo(v20.fairPrice * 5, 5);
  });

  it("rewards synergy tags, penalizes traps, and penalizes slot replacement", () => {
    const item = makeItem({
      baseValue: 60,
      trapScore: 0,
      slotKey: "desk",
      synergyTags: ["neon"],
    });
    const trapItem = makeItem({
      baseValue: 60,
      trapScore: 90,
      slotKey: "wall",
      synergyTags: [],
    });
    const state = setupMatch(40, ["accountant", "shark"], [item, trapItem]);
    const player = state.players[0];
    if (!player) return;

    const plainVal = evaluateItemForBot({
      item,
      player,
      state,
      layoutMode: "scene_slots",
    });
    const trapVal = evaluateItemForBot({
      item: trapItem,
      player,
      state,
      layoutMode: "scene_slots",
    });
    expect(trapVal.fairPrice).toBeLessThan(plainVal.fairPrice);

    // Give player an owned item with matching synergy tag AND same slotKey
    const playerWithSynergy: PlayerState = {
      ...player,
      ownedItems: [
        {
          item: makeItem({
            id: "owned-1",
            slug: "owned-1",
            slotKey: "other",
            synergyTags: ["neon"],
          }),
          paidPrice: 8,
          roundIndex: 0,
        },
      ],
    };
    const synVal = evaluateItemForBot({
      item,
      player: playerWithSynergy,
      state,
      layoutMode: "scene_slots",
    });
    expect(synVal.fairPrice).toBeGreaterThan(plainVal.fairPrice);

    const playerWithSameSlot: PlayerState = {
      ...player,
      ownedItems: [
        {
          item: makeItem({
            id: "owned-2",
            slug: "owned-2",
            slotKey: "desk",
            synergyTags: [],
          }),
          paidPrice: 8,
          roundIndex: 0,
        },
      ],
    };
    const replaceVal = evaluateItemForBot({
      item,
      player: playerWithSameSlot,
      state,
      layoutMode: "scene_slots",
    });
    expect(replaceVal.fairPrice).toBeLessThan(plainVal.fairPrice);
  });

  it("differentiates shark, accountant, and bluffer decisions and always returns legal actions in <1ms", () => {
    const starItem = makeItem({ baseValue: 90, trapScore: 0 });
    const fillerItem = makeItem({
      id: "filler",
      slug: "filler",
      baseValue: 20,
      trapScore: 50,
    });
    const state = setupMatch(
      100,
      ["accountant", "shark", "bluffer"],
      [starItem, fillerItem, makeItem({ id: "i3", slug: "i3" })],
    );

    const shark = state.players.find((p) => p.personality === "shark");
    const accountant = state.players.find(
      (p) => p.personality === "accountant",
    );
    const bluffer = state.players.find((p) => p.personality === "bluffer");
    if (!shark || !accountant || !bluffer) return;

    const sharkStar = evaluateItemForBot({
      item: starItem,
      player: shark,
      state,
      layoutMode: "scene_slots",
    });
    const accStar = evaluateItemForBot({
      item: starItem,
      player: accountant,
      state,
      layoutMode: "scene_slots",
    });
    expect(sharkStar.maxWillingBid).toBeGreaterThan(accStar.maxWillingBid);

    const sharkFiller = evaluateItemForBot({
      item: fillerItem,
      player: shark,
      state,
      layoutMode: "scene_slots",
    });
    const accFiller = evaluateItemForBot({
      item: fillerItem,
      player: accountant,
      state,
      layoutMode: "scene_slots",
    });
    expect(sharkFiller.maxWillingBid).toBeLessThan(accFiller.maxWillingBid);

    const t0 = performance.now();
    for (let i = 0; i < 50; i += 1) {
      const decision = decideBotAction({
        state,
        playerId: shark.id,
        layoutMode: "scene_slots",
      });
      if (decision.action === "bid") {
        expect(decision.amount).toBeGreaterThanOrEqual(
          (state.currentRound?.currentBid ?? 0) + 5,
        );
        expect(decision.amount).toBeLessThanOrEqual(shark.cash);
      }
    }
    const elapsed = performance.now() - t0;
    expect(elapsed).toBeLessThan(50);

    // Bluffer produces deterministic decision for the same state
    const b1 = decideBotAction({
      state,
      playerId: bluffer.id,
      layoutMode: "scene_slots",
    });
    const b2 = decideBotAction({
      state,
      playerId: bluffer.id,
      layoutMode: "scene_slots",
    });
    expect(b1).toEqual(b2);
  });
});
