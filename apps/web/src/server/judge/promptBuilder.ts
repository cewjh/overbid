import {
  createSeededRng,
  type Locale,
  type MatchState,
  type PlayerState,
  type ThemeManifest,
} from "@overbid/game-core";

export interface AnonymizedItemSummary {
  slug: string;
  name: string;
  paidPrice: number;
  baseValue: number;
  trapScore: number;
  slotKey: string | null;
}

export interface AnonymizedContestant {
  slotId: string;
  playerId: string;
  cashRemaining: number;
  totalSpent: number;
  items: AnonymizedItemSummary[];
  replacedCount: number;
}

export interface BuiltJudgePrompt {
  systemPrompt: string;
  userPrompt: string;
  slotMapping: Record<string, string>;
  slotToPlayerId: Record<string, string>;
  contestants: AnonymizedContestant[];
}

function shufflePlayers(
  players: readonly PlayerState[],
  seed?: string,
): PlayerState[] {
  const copy = [...players];
  const rng = seed
    ? createSeededRng(seed)
    : () => {
        const arr = new Uint32Array(1);
        crypto.getRandomValues(arr);
        return (arr[0] ?? 0) / 4294967296;
      };

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const a = copy[i];
    const b = copy[j];
    if (a && b) {
      copy[i] = b;
      copy[j] = a;
    }
  }
  return copy;
}

/**
 * Builds an anonymized, position-debiased prompt for the AI Roast Judge.
 * Strictly strips all user-entered nicknames, room names, and chat logs.
 */
export function buildJudgePrompt(params: {
  match: MatchState;
  theme: ThemeManifest;
  outputLanguage: Locale;
  shuffleSeed?: string;
}): BuiltJudgePrompt {
  const { match, theme, outputLanguage, shuffleSeed } = params;
  const shuffled = shufflePlayers(match.players, shuffleSeed);

  const slotMapping: Record<string, string> = {};
  const contestants: AnonymizedContestant[] = shuffled.map((player, index) => {
    const slotId = `p${index + 1}`;
    slotMapping[slotId] = player.id;
    return {
      slotId,
      playerId: player.id,
      cashRemaining: player.cash,
      totalSpent: player.totalSpent,
      replacedCount: player.replacedItems.length,
      items: player.ownedItems.map((owned) => ({
        slug: owned.item.slug,
        name: owned.item.name[outputLanguage],
        paidPrice: owned.paidPrice,
        baseValue: owned.item.baseValue,
        trapScore: owned.item.trapScore,
        slotKey: owned.item.slotKey,
      })),
    };
  });

  const systemPrompt = [
    "You are the sharp-witted, sarcastic Auction Roast Judge for the party game 'overbid'.",
    "Evaluate each contestant's purchased collection against theme_title, theme_context (including any pre-existing base elements or theme rules described there), the match budget, item base_value (1-100), trap_score (0-100), synergies, and whether they overpaid.",
    "STRICT ANONYMITY & PLACEHOLDER RULE: Contestants are identified ONLY by neutral slot IDs (p1..pN). Refer to contestants in your prose using {{p1}}, {{p2}}, etc. NEVER invent names or guess identities.",
    "FAITHFULNESS RULE: Copy exact item names character-for-character and exact paid_price numbers from each contestant's owned_items array—never misspell or alter item names or invent items/prices. Never list a good/bargain item as worst_overpay; if a contestant had zero bad buys, zero overpays, or zero items, state explicitly 'None (no overpay)' (en) or 'Aşırı ödeme yok' (tr) in worst_overpay (or state 'Bought nothing' / 'Hiç eşya almadı' when owned_items is empty).",
    "ORDERING RULE: Write witty contestant_roasts and overall_commentary FIRST, grounded strictly in the JSON item prices and values, BEFORE deciding rankings (rank 1 = highest score_0_to_100) and winner_id.",
    "TONE & SAFETY RULE: Keep roasts playful, punchy, and comedic—strictly PG-13 without slurs, hate speech, or personal harassment.",
    `LANGUAGE RULE: All prose fields (roast, best_buy, worst_overpay, overall_commentary) MUST be written naturally in output_language="${outputLanguage}" (${outputLanguage === "tr" ? "Turkish" : "English"}).`,
  ].join("\n");

  const payload = {
    output_language: outputLanguage,
    theme_title: theme.title[outputLanguage],
    theme_context: theme.desc[outputLanguage],
    layout_mode: theme.layoutMode,
    budget: match.settings.budget,
    max_slots: match.settings.maxSlots,
    contestants: contestants.map((c) => ({
      slot_id: c.slotId,
      cash_remaining: c.cashRemaining,
      total_spent: c.totalSpent,
      replaced_slots_count: c.replacedCount,
      owned_items: c.items.map((item) => ({
        name: item.name,
        paid_price: item.paidPrice,
        base_value: item.baseValue,
        trap_score: item.trapScore,
      })),
    })),
  };

  return {
    systemPrompt,
    userPrompt: JSON.stringify(payload),
    slotMapping,
    slotToPlayerId: { ...slotMapping },
    contestants,
  };
}
