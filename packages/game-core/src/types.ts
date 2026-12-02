export type Locale = "tr" | "en";

export const BUDGET_OPTIONS = [20, 30, 40, 50, 100] as const;
export type BudgetOption = (typeof BUDGET_OPTIONS)[number];

export const TURN_DURATION_OPTIONS = [8, 10] as const;
export type TurnDurationOption = (typeof TURN_DURATION_OPTIONS)[number];

export type BotPersonality = "shark" | "accountant" | "bluffer";

export type LayoutMode = "scene_slots" | "ordered_slots";

export type AutoClaimReason =
  | "others_slots_full"
  | "others_out_of_cash"
  | "others_ineligible";

export interface AutoClaimEntry {
  roundIndex: number;
  item: ItemSpec;
  price: number;
}

export type SceneRenderPolicyMode =
  | "off"
  | "duel_both_else_winner"
  | "winner_only"
  | "top_k"
  | "all";

export interface AiSceneSettings {
  enabled: boolean;
  policy: SceneRenderPolicyMode;
  topK?: number;
}

export interface RenderedSceneRecord {
  playerId: string;
  status: "pending" | "ready" | "failed";
  r2Key?: string;
  modelUsed?: string;
}

export type SeatKind = "human" | "bot" | "closed";

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const MIN_SLOTS_OVERRIDE = 3;
export const MAX_SLOTS_OVERRIDE = 6;

export interface SeatConfig {
  seatIndex: number;
  kind: SeatKind;
  personality?: BotPersonality;
}

export interface LocalizedText {
  tr: string;
  en: string;
}

export interface BotLines {
  onWin: { tr: string[]; en: string[] };
  onOverpay: { tr: string[]; en: string[] };
  onPass: { tr: string[]; en: string[] };
}

export interface ItemSpec {
  id: string;
  slug: string;
  name: LocalizedText;
  desc: LocalizedText;
  baseValue: number;
  slotKey: string | null;
  sceneX: number;
  sceneY: number;
  sceneW: number;
  zIndex: number;
  synergyTags: string[];
  antiSynergyTags: string[];
  trapScore: number;
  botLines: BotLines;
  r2Key: string;
}

export interface ThemeManifest {
  id: string;
  slug: string;
  title: LocalizedText;
  desc: LocalizedText;
  layoutMode: LayoutMode;
  aspectRatio: string;
  bgR2Key: string;
  items: ItemSpec[];
}

export interface OwnedItem {
  item: ItemSpec;
  paidPrice: number;
  roundIndex: number;
  replacedItemSlug?: string;
}

export interface ReplacedItemRecord {
  item: ItemSpec;
  paidPrice: number;
  roundIndex: number;
}

export interface PlayerState {
  id: string;
  seatIndex: number;
  kind: "human" | "bot";
  personality?: BotPersonality;
  nickname: string;
  locale: Locale;
  connected: boolean;
  isHost: boolean;
  cash: number;
  totalSpent: number;
  ownedItems: OwnedItem[];
  replacedItems: ReplacedItemRecord[];
  slotsUsed: number;
  maxSlots: number;
}

export type MatchPhase =
  | "LOBBY"
  | "ROUND_ACTIVE"
  | "ROUND_RESOLVING"
  | "JUDGING"
  | "FINISHED";

export interface RoundState {
  roundIndex: number;
  item: ItemSpec;
  openingSeatIndex: number;
  openingPlayerId: string;
  currentBid: number;
  highestBidderId: string;
  activePlayerId: string;
  passedPlayerIds: string[];
  prePassedPlayerIds: string[];
  turnEndsAtMs: number;
  turnSequence: number;
}

export interface RoomSettings {
  themeSlug: string;
  budget: BudgetOption;
  maxSlots: number;
  turnDurationSec: TurnDurationOption;
  lang: Locale;
  aiScene?: AiSceneSettings;
}

export interface MatchState {
  roomCode: string;
  matchSeed: string;
  phase: MatchPhase;
  settings: RoomSettings;
  seats: SeatConfig[];
  players: PlayerState[];
  deck: ItemSpec[];
  deckCursor: number;
  currentRound: RoundState | null;
  openingCursor: number;
  lastWinnerId: string | null;
}
