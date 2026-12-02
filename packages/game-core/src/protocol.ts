import { z } from "zod";
import { TAUNT_IDS } from "./i18n.js";

export const LocaleSchema = z.enum(["tr", "en"]);
export const BudgetOptionSchema = z.union([
  z.literal(20),
  z.literal(30),
  z.literal(40),
  z.literal(50),
  z.literal(100),
]);
export const TurnDurationOptionSchema = z.union([z.literal(8), z.literal(10)]);
export const BotPersonalitySchema = z.enum(["shark", "accountant", "bluffer"]);
export const SeatKindSchema = z.enum(["human", "bot", "closed"]);
export const LayoutModeSchema = z.enum(["scene_slots", "ordered_slots"]);
export const SceneRenderPolicyModeSchema = z.enum([
  "off",
  "duel_both_else_winner",
  "winner_only",
  "top_k",
  "all",
]);
export const AiSceneSettingsSchema = z.object({
  enabled: z.boolean().default(false),
  policy: SceneRenderPolicyModeSchema.default("top_k"),
  topK: z.number().int().min(1).max(6).optional(),
});
export const RenderedSceneRecordSchema = z.object({
  playerId: z.string().min(1),
  status: z.enum(["pending", "ready", "failed"]),
  r2Key: z.string().optional(),
  modelUsed: z.string().optional(),
});
export const MatchPhaseSchema = z.enum([
  "LOBBY",
  "ROUND_ACTIVE",
  "ROUND_RESOLVING",
  "JUDGING",
  "FINISHED",
]);
export const TauntIdSchema = z.enum(TAUNT_IDS);

export const LocalizedTextSchema = z.object({
  tr: z.string().min(1),
  en: z.string().min(1),
});

export const BotLinesSchema = z.object({
  onWin: z.object({ tr: z.array(z.string()), en: z.array(z.string()) }),
  onOverpay: z.object({ tr: z.array(z.string()), en: z.array(z.string()) }),
  onPass: z.object({ tr: z.array(z.string()), en: z.array(z.string()) }),
});

export const ItemSpecSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  name: LocalizedTextSchema,
  desc: LocalizedTextSchema,
  baseValue: z.number().int().min(1).max(100),
  slotKey: z.string().nullable(),
  sceneX: z.number().min(0).max(100),
  sceneY: z.number().min(0).max(100),
  sceneW: z.number().min(0).max(100),
  zIndex: z.number().int(),
  synergyTags: z.array(z.string()),
  antiSynergyTags: z.array(z.string()),
  trapScore: z.number().int().min(0).max(100),
  botLines: BotLinesSchema,
  r2Key: z.string().min(1),
});

export const SeatConfigSchema = z.object({
  seatIndex: z.number().int().min(0).max(5),
  kind: SeatKindSchema,
  personality: BotPersonalitySchema.optional(),
});

export const OwnedItemSchema = z.object({
  item: ItemSpecSchema,
  paidPrice: z.number().int().nonnegative(),
  roundIndex: z.number().int().nonnegative(),
  replacedItemSlug: z.string().optional(),
});

export const ReplacedItemRecordSchema = z.object({
  item: ItemSpecSchema,
  paidPrice: z.number().int().nonnegative(),
  roundIndex: z.number().int().nonnegative(),
});

export const PlayerStateSchema = z.object({
  id: z.string().min(1),
  seatIndex: z.number().int().min(0).max(5),
  kind: z.enum(["human", "bot"]),
  personality: BotPersonalitySchema.optional(),
  nickname: z.string().min(1).max(24),
  locale: LocaleSchema,
  connected: z.boolean(),
  isHost: z.boolean(),
  cash: z.number().int().nonnegative(),
  totalSpent: z.number().int().nonnegative(),
  ownedItems: z.array(OwnedItemSchema),
  replacedItems: z.array(ReplacedItemRecordSchema),
  slotsUsed: z.number().int().nonnegative(),
  maxSlots: z.number().int().min(3).max(6),
});

export const RoomSettingsSchema = z.object({
  themeSlug: z.string().min(1),
  budget: BudgetOptionSchema,
  maxSlots: z.number().int().min(3).max(6),
  turnDurationSec: TurnDurationOptionSchema,
  lang: LocaleSchema,
  aiScene: AiSceneSettingsSchema.optional(),
});

export const RoundStateSchema = z.object({
  roundIndex: z.number().int().nonnegative(),
  item: ItemSpecSchema,
  openingSeatIndex: z.number().int().min(0).max(5),
  openingPlayerId: z.string().min(1),
  currentBid: z.number().int().positive(),
  highestBidderId: z.string().min(1),
  activePlayerId: z.string().min(1),
  passedPlayerIds: z.array(z.string()),
  prePassedPlayerIds: z.array(z.string()),
  turnEndsAtMs: z.number().int().nonnegative(),
  turnSequence: z.number().int().nonnegative(),
});

/**
 * STRICT ORDER INVARIANT:
 * `contestant_roasts` and `overall_commentary` MUST appear before `rankings` and `winner_id`
 * so the LLM anchors its numerical ranking and winner choice to its written reasoning.
 */
export const JudgeContestantRoastSchema = z.object({
  slot_id: z.string().regex(/^p[1-6]$/),
  roast: z.string().min(1),
  best_buy: z.string().min(1),
  worst_overpay: z.string().min(1),
});

export const JudgeRankingSchema = z.object({
  slot_id: z.string().regex(/^p[1-6]$/),
  score_0_to_100: z.number().min(0).max(100),
  rank: z.number().int().min(1).max(6),
});

export const JudgeVerdictSchema = z.object({
  contestant_roasts: z.array(JudgeContestantRoastSchema).min(2).max(6),
  overall_commentary: z.string().min(1),
  rankings: z.array(JudgeRankingSchema).min(2).max(6),
  winner_id: z.string().regex(/^p[1-6]$/),
});

export type JudgeVerdict = z.infer<typeof JudgeVerdictSchema>;

export const JudgeVerdictPartialSchema = JudgeVerdictSchema.deepPartial();
export type JudgeVerdictPartial = z.infer<typeof JudgeVerdictPartialSchema>;

// HTTP Request Schemas
export const CreateRoomSchema = z.object({
  nickname: z.string().trim().min(1).max(24),
  locale: LocaleSchema.default("en"),
  themeSlug: z.string().min(1).default("dream-room"),
  budget: BudgetOptionSchema.default(30),
});

export const QuickMatchJoinSchema = z.object({
  playerId: z.string().trim().min(1).max(64),
  nickname: z.string().trim().min(1).max(24),
  locale: LocaleSchema.default("en"),
  region: z.string().trim().min(2).max(16).default("global"),
});

// Client -> Server WebSocket Messages
export const C2SMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("join"),
    playerId: z.string().min(1).max(64),
    token: z.string().min(1).max(128),
    nickname: z.string().trim().min(1).max(24),
    locale: LocaleSchema,
  }),
  z.object({
    type: z.literal("update_settings"),
    themeSlug: z.string().min(1),
    budget: BudgetOptionSchema,
    maxSlots: z.number().int().min(3).max(6),
    turnDurationSec: TurnDurationOptionSchema,
    lang: LocaleSchema,
    aiScene: AiSceneSettingsSchema.optional(),
  }),
  z.object({
    type: z.literal("configure_seat"),
    seatIndex: z.number().int().min(0).max(5),
    kind: SeatKindSchema,
    personality: BotPersonalitySchema.optional(),
  }),
  z.object({
    type: z.literal("start_match"),
  }),
  z.object({
    type: z.literal("bid"),
    roundIndex: z.number().int().nonnegative(),
    amount: z.number().int().positive(),
  }),
  z.object({
    type: z.literal("pass"),
    roundIndex: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal("pre_pass"),
    roundIndex: z.number().int().nonnegative(),
    enabled: z.boolean(),
  }),
  z.object({
    type: z.literal("chat"),
    text: z.string().trim().min(1).max(200),
  }),
  z.object({
    type: z.literal("taunt"),
    tauntId: TauntIdSchema,
  }),
  z.object({
    type: z.literal("mute_player"),
    targetPlayerId: z.string().min(1).max(64),
    muted: z.boolean(),
  }),
  z.object({
    type: z.literal("rematch"),
    nextThemeSlug: z.string().min(1).optional(),
  }),
]);

export type C2SMessage = z.infer<typeof C2SMessageSchema>;

export const RoomStateViewSchema = z.object({
  roomCode: z.string().min(4).max(8),
  phase: MatchPhaseSchema,
  settings: RoomSettingsSchema,
  layoutMode: LayoutModeSchema,
  aspectRatio: z.string(),
  bgR2Key: z.string(),
  seats: z.array(SeatConfigSchema),
  players: z.array(PlayerStateSchema),
  currentRound: RoundStateSchema.nullable(),
  remainingDeckCount: z.number().int().nonnegative(),
  lastWinnerId: z.string().nullable(),
  viewerId: z.string().min(1),
  mutedPlayerIds: z.array(z.string()),
  serverNowMs: z.number().int().nonnegative(),
  verdict: JudgeVerdictSchema.nullable().optional(),
  slotMapping: z.record(z.string(), z.string()).optional(),
  matchPermalinkId: z.string().nullable().optional(),
  renderedScenes: z.record(z.string(), RenderedSceneRecordSchema).optional(),
});

export type RoomStateView = z.infer<typeof RoomStateViewSchema>;

export const AutoClaimReasonSchema = z.enum([
  "others_slots_full",
  "others_out_of_cash",
  "others_ineligible",
]);
export const AutoClaimEntrySchema = z.object({
  roundIndex: z.number().int().nonnegative(),
  item: ItemSpecSchema,
  price: z.number().int().positive(),
});

// Server -> Client WebSocket Messages
export const S2CMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("room_state"),
    state: RoomStateViewSchema,
  }),
  z.object({
    type: z.literal("round_started"),
    roundIndex: z.number().int().nonnegative(),
    item: ItemSpecSchema,
    openingPlayerId: z.string().min(1),
    openingBid: z.number().int().positive(),
    activePlayerId: z.string().min(1),
    turnEndsAtMs: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal("bid_placed"),
    roundIndex: z.number().int().nonnegative(),
    playerId: z.string().min(1),
    amount: z.number().int().positive(),
    nextPlayerId: z.string().min(1),
    turnEndsAtMs: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal("player_passed"),
    roundIndex: z.number().int().nonnegative(),
    playerId: z.string().min(1),
    auto: z.boolean(),
    nextPlayerId: z.string().nullable(),
    turnEndsAtMs: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal("round_won"),
    roundIndex: z.number().int().nonnegative(),
    winnerId: z.string().min(1),
    price: z.number().int().positive(),
    replacedItemId: z.string().nullable(),
  }),
  z.object({
    type: z.literal("auto_claims_resolved"),
    winnerId: z.string().min(1),
    reason: AutoClaimReasonSchema,
    startingCash: z.number().int().nonnegative(),
    startingSlotsUsed: z.number().int().nonnegative(),
    maxSlots: z.number().int().min(1),
    claims: z.array(AutoClaimEntrySchema),
  }),
  z.object({
    type: z.literal("chat_message"),
    id: z.string().min(1),
    playerId: z.string().min(1),
    nickname: z.string().min(1),
    text: z.string().min(1).max(200),
    ts: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal("taunt_event"),
    id: z.string().min(1),
    playerId: z.string().min(1),
    tauntId: TauntIdSchema,
    ts: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal("judge_chunk"),
    partial: JudgeVerdictPartialSchema,
    slotMapping: z.record(z.string(), z.string()),
  }),
  z.object({
    type: z.literal("judge_reset"),
    reason: z.string().min(1),
  }),
  z.object({
    type: z.literal("judge_final"),
    verdict: JudgeVerdictSchema,
    slotMapping: z.record(z.string(), z.string()),
    matchPermalinkId: z.string().min(1),
    judgeModel: z.string().min(1),
  }),
  z.object({
    type: z.literal("scene_render_update"),
    playerId: z.string().min(1),
    status: z.enum(["pending", "ready", "failed"]),
    r2Key: z.string().optional(),
    modelUsed: z.string().optional(),
  }),
  z.object({
    type: z.literal("error"),
    code: z.string().min(1),
    message: z.string().min(1),
  }),
]);

export type S2CMessage = z.infer<typeof S2CMessageSchema>;
