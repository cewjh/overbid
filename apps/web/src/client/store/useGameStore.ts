import type {
  AutoClaimEntry,
  AutoClaimReason,
  C2SMessage,
  JudgeVerdict,
  JudgeVerdictPartial,
  Locale,
  RoomStateView,
  S2CMessage,
  ThemeManifest,
} from "@overbid/game-core";
import PartySocket from "partysocket";
import { create } from "zustand";
import { soundManager } from "../audio/soundManager.js";
import { webPlatformAdapter } from "../platform/webAdapter.js";

const PLAYER_ID_KEY = "overbid.player.id";
const PLAYER_TOKEN_KEY = "overbid.player.token";
const PLAYER_NICK_KEY = "overbid.player.nickname";
const LOCALE_KEY = "overbid.locale";
const UI_THEME_KEY = "overbid.ui.theme";

export type UiTheme = "gallery" | "salon";

const CLOCK_SAMPLE_WINDOW = 8;
let clockSamples: number[] = [];

/**
 * Each sample is `serverNow - clientNow` and is biased low by the one-way
 * latency, so the largest recent sample is the least-biased estimate.
 */
function recordClockSample(serverNowMs: number): number {
  clockSamples.push(serverNowMs - Date.now());
  if (clockSamples.length > CLOCK_SAMPLE_WINDOW) clockSamples.shift();
  return Math.max(...clockSamples);
}

export type ClosingSequenceState =
  | {
      kind: "auto_claims";
      winnerId: string;
      winnerNickname: string;
      reason: AutoClaimReason;
      startingCash: number;
      startingSlotsUsed: number;
      maxSlots: number;
      claims: AutoClaimEntry[];
    }
  | {
      kind: "auction_complete";
    };

function getInitialUiTheme(): UiTheme {
  const saved = webPlatformAdapter.storage.getItem(UI_THEME_KEY);
  const resolved: UiTheme = saved === "salon" ? "salon" : "gallery";
  if (typeof document !== "undefined") {
    document.documentElement.dataset.uiTheme = resolved;
  }
  return resolved;
}

function getOrCreateStorageId(key: string): string {
  const existing = webPlatformAdapter.storage.getItem(key);
  if (existing) return existing;
  const created =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `id-${Math.random().toString(36).slice(2, 12)}`;
  webPlatformAdapter.storage.setItem(key, created);
  return created;
}

function getInitialLocale(): Locale {
  const saved = webPlatformAdapter.storage.getItem(LOCALE_KEY);
  if (saved === "tr" || saved === "en") return saved;
  if (typeof navigator !== "undefined" && navigator.language.startsWith("tr")) {
    return "tr";
  }
  return "en";
}

export interface ChatEntry {
  id: string;
  playerId: string;
  nickname: string;
  text: string;
  ts: number;
}

export interface TauntEntry {
  id: string;
  playerId: string;
  tauntId: string;
  ts: number;
}

interface GameStoreState {
  playerId: string;
  token: string;
  nickname: string;
  locale: Locale;
  uiTheme: UiTheme;
  mutedSound: boolean;
  themes: ThemeManifest[];
  themesLoaded: boolean;
  roomCode: string | null;
  wsConnected: boolean;
  /** Estimated `serverNow - clientNow` in ms, refreshed on every room_state. */
  clockOffsetMs: number;
  roomState: RoomStateView | null;
  chatMessages: ChatEntry[];
  tauntEvents: TauntEntry[];
  closingSequence: ClosingSequenceState | null;
  streamingVerdict: JudgeVerdictPartial | null;
  finalVerdict: JudgeVerdict | null;
  slotMapping: Record<string, string>;
  judgeResetNotice: string | null;
  judgeModel: string | null;
  matchPermalinkId: string | null;
  peekPlayerId: string | null;
  lastError: string | null;
  socket: PartySocket | null;

  setNickname: (nickname: string) => void;
  setLocale: (locale: Locale) => void;
  setUiTheme: (theme: UiTheme) => void;
  toggleMuteSound: () => void;
  setPeekPlayerId: (playerId: string | null) => void;
  dismissClosingSequence: () => void;
  clearError: () => void;
  fetchThemes: () => Promise<void>;
  connectToRoom: (roomCode: string) => void;
  disconnectRoom: () => void;
  sendMessage: (msg: C2SMessage) => void;
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  playerId: getOrCreateStorageId(PLAYER_ID_KEY),
  token: getOrCreateStorageId(PLAYER_TOKEN_KEY),
  nickname: webPlatformAdapter.storage.getItem(PLAYER_NICK_KEY) ?? "",
  locale: getInitialLocale(),
  uiTheme: getInitialUiTheme(),
  mutedSound: soundManager.isMuted(),
  themes: [],
  themesLoaded: false,
  roomCode: null,
  wsConnected: false,
  clockOffsetMs: 0,
  roomState: null,
  chatMessages: [],
  tauntEvents: [],
  closingSequence: null,
  streamingVerdict: null,
  finalVerdict: null,
  slotMapping: {},
  judgeResetNotice: null,
  judgeModel: null,
  matchPermalinkId: null,
  peekPlayerId: null,
  lastError: null,
  socket: null,

  setNickname(nickname) {
    webPlatformAdapter.storage.setItem(PLAYER_NICK_KEY, nickname);
    set({ nickname });
  },

  setLocale(locale) {
    webPlatformAdapter.storage.setItem(LOCALE_KEY, locale);
    set({ locale });
  },

  setUiTheme(uiTheme) {
    webPlatformAdapter.storage.setItem(UI_THEME_KEY, uiTheme);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.uiTheme = uiTheme;
    }
    set({ uiTheme });
  },

  toggleMuteSound() {
    const next = !get().mutedSound;
    soundManager.setMuted(next);
    set({ mutedSound: next });
  },

  setPeekPlayerId(peekPlayerId) {
    set({ peekPlayerId });
  },

  dismissClosingSequence() {
    set({ closingSequence: null });
  },

  clearError() {
    set({ lastError: null });
  },

  async fetchThemes() {
    if (get().themesLoaded) return;
    try {
      const res = await fetch("/api/themes");
      if (!res.ok) return;
      const data = (await res.json()) as { themes?: ThemeManifest[] };
      if (Array.isArray(data.themes)) {
        set({ themes: data.themes, themesLoaded: true });
      }
    } catch {
      // Retryable on next page mount
    }
  },

  connectToRoom(rawRoomCode) {
    const roomCode = rawRoomCode.trim().toUpperCase();
    const existing = get().socket;
    if (existing && get().roomCode === roomCode) {
      return;
    }
    if (existing) {
      existing.close();
    }

    const host =
      typeof window !== "undefined" ? window.location.host : "localhost:5173";
    const socket = new PartySocket({
      host,
      party: "game-room",
      room: roomCode,
    });

    socket.addEventListener("open", () => {
      const state = get();
      const nick =
        state.nickname.trim() ||
        `Player-${state.playerId.slice(0, 4).toUpperCase()}`;
      clockSamples = [];
      set({ wsConnected: true, lastError: null });
      const joinMsg: C2SMessage = {
        type: "join",
        playerId: state.playerId,
        token: state.token,
        nickname: nick,
        locale: state.locale,
      };
      socket.send(JSON.stringify(joinMsg));
    });

    socket.addEventListener("close", () => {
      set({ wsConnected: false });
    });

    socket.addEventListener("message", (event) => {
      if (typeof event.data !== "string") return;
      let msg: S2CMessage;
      try {
        msg = JSON.parse(event.data) as S2CMessage;
      } catch {
        return;
      }

      if (msg.type === "room_state") {
        set((prev) => {
          let nextClosing = prev.closingSequence;
          if (msg.state.phase === "LOBBY") {
            nextClosing = null;
          } else if (
            prev.roomState &&
            (prev.roomState.phase === "ROUND_ACTIVE" ||
              prev.roomState.phase === "ROUND_RESOLVING") &&
            (msg.state.phase === "JUDGING" || msg.state.phase === "FINISHED") &&
            !prev.closingSequence
          ) {
            nextClosing = { kind: "auction_complete" };
          } else if (
            prev.closingSequence?.kind === "auto_claims" &&
            prev.closingSequence.winnerNickname ===
              prev.closingSequence.winnerId
          ) {
            const autoSeq = prev.closingSequence;
            const matched = msg.state.players.find(
              (p) => p.id === autoSeq.winnerId,
            );
            if (matched) {
              nextClosing = {
                ...autoSeq,
                winnerNickname: matched.nickname,
              };
            }
          }

          return {
            roomState: msg.state,
            clockOffsetMs: recordClockSample(msg.state.serverNowMs),
            closingSequence: nextClosing,
            finalVerdict:
              msg.state.verdict ??
              (msg.state.phase === "LOBBY" ? null : prev.finalVerdict),
            slotMapping:
              msg.state.slotMapping ??
              (msg.state.phase === "LOBBY" ? {} : prev.slotMapping),
            matchPermalinkId:
              msg.state.matchPermalinkId ??
              (msg.state.phase === "LOBBY" ? null : prev.matchPermalinkId),
            streamingVerdict:
              msg.state.phase === "LOBBY" ? null : prev.streamingVerdict,
            judgeResetNotice:
              msg.state.phase === "LOBBY" ? null : prev.judgeResetNotice,
          };
        });
      } else if (msg.type === "bid_placed") {
        soundManager.playBid();
      } else if (msg.type === "player_passed") {
        soundManager.playPass();
      } else if (msg.type === "round_won") {
        soundManager.playGavel();
      } else if (msg.type === "auto_claims_resolved") {
        const currentPlayers = get().roomState?.players ?? [];
        const winner = currentPlayers.find((p) => p.id === msg.winnerId);
        set({
          closingSequence: {
            kind: "auto_claims",
            winnerId: msg.winnerId,
            winnerNickname: winner?.nickname ?? msg.winnerId,
            reason: msg.reason,
            startingCash: msg.startingCash,
            startingSlotsUsed: msg.startingSlotsUsed,
            maxSlots: msg.maxSlots,
            claims: msg.claims,
          },
        });
      } else if (msg.type === "chat_message") {
        set((prev) => ({
          chatMessages: [...prev.chatMessages.slice(-49), msg],
        }));
      } else if (msg.type === "taunt_event") {
        set((prev) => ({
          tauntEvents: [...prev.tauntEvents.slice(-19), msg],
        }));
      } else if (msg.type === "judge_chunk") {
        set({
          streamingVerdict: msg.partial,
          slotMapping: msg.slotMapping,
        });
      } else if (msg.type === "judge_reset") {
        set({
          streamingVerdict: null,
          judgeResetNotice: msg.reason,
        });
      } else if (msg.type === "judge_final") {
        soundManager.playVerdict();
        set({
          finalVerdict: msg.verdict,
          slotMapping: msg.slotMapping,
          matchPermalinkId: msg.matchPermalinkId,
          judgeModel: msg.judgeModel,
        });
      } else if (msg.type === "scene_render_update") {
        set((prev) => {
          if (!prev.roomState) return prev;
          return {
            roomState: {
              ...prev.roomState,
              renderedScenes: {
                ...(prev.roomState.renderedScenes ?? {}),
                [msg.playerId]: {
                  playerId: msg.playerId,
                  status: msg.status,
                  ...(msg.r2Key ? { r2Key: msg.r2Key } : {}),
                  ...(msg.modelUsed ? { modelUsed: msg.modelUsed } : {}),
                },
              },
            },
          };
        });
      } else if (msg.type === "error") {
        set({ lastError: msg.message });
      }
    });

    clockSamples = [];
    set({
      socket,
      roomCode,
      roomState: null,
      chatMessages: [],
      tauntEvents: [],
      closingSequence: null,
      streamingVerdict: null,
      finalVerdict: null,
      judgeResetNotice: null,
      matchPermalinkId: null,
      lastError: null,
    });
  },

  disconnectRoom() {
    const socket = get().socket;
    if (socket) {
      socket.close();
    }
    set({
      socket: null,
      roomCode: null,
      wsConnected: false,
      roomState: null,
      closingSequence: null,
    });
  },

  sendMessage(msg) {
    soundManager.unlock();
    const socket = get().socket;
    if (!socket) return;
    socket.send(JSON.stringify(msg));
  },
}));

// Browsers throttle or kill sockets in background tabs / after sleep. When the
// user returns (or the network comes back), nudge PartySocket to reconnect
// right away instead of waiting for its backoff timer.
if (typeof window !== "undefined") {
  const nudgeReconnect = () => {
    if (document.visibilityState === "hidden") return;
    const socket = useGameStore.getState().socket;
    if (socket && socket.readyState === WebSocket.CLOSED) {
      socket.reconnect();
    }
  };
  document.addEventListener("visibilitychange", nudgeReconnect);
  window.addEventListener("online", nudgeReconnect);
}
