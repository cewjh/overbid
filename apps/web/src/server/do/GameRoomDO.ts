import {
  type AiSceneSettings,
  applyBid,
  applyPass,
  type BotPersonality,
  type BudgetOption,
  C2SMessageSchema,
  createInitialMatchState,
  createSeededRng,
  decideBotAction,
  type EngineEvent,
  getDefaultMaxSlots,
  handleTurnTimeout,
  type ItemSpec,
  type JudgeVerdict,
  type Locale,
  type MatchState,
  normalizeAiSceneSettings,
  type PlayerState,
  type RenderedSceneRecord,
  type RoomSettings,
  type RoomStateView,
  resolveSceneRenderTargets,
  type S2CMessage,
  type SeatConfig,
  startMatch,
  type ThemeManifest,
  type TurnDurationOption,
  togglePrePass,
} from "@overbid/game-core";
import { type Connection, Server } from "partyserver";
import {
  getThemeManifestBySlug,
  insertMatchResult,
  updateMatchSnapshot,
} from "../db/queries.js";
import {
  sendJudgeTraceToLangfuse,
  sendSceneRenderTraceToLangfuse,
} from "../judge/langfuse.js";
import { streamRoastVerdict } from "../judge/roastJudge.js";
import {
  defaultEntitlementResolver,
  type SceneRenderEnv,
} from "../scene/policy.js";
import {
  type DirectedScenePromptResult,
  directBaseSceneEditPrompt,
} from "../scene/promptDirector.js";
import {
  buildBaseSceneEditPrompt,
  createSceneRenderer,
  type SceneCompositionRequest,
} from "../scene/renderer.js";
import { AlarmScheduler } from "./scheduler.js";
import { SnapshotStore } from "./snapshotStore.js";

const RECONNECT_GRACE_MS = 40_000;
const ROOM_IDLE_TTL_MS = 30 * 60_000;

interface ConnState {
  playerId: string;
  mutedPlayerIds: string[];
}

export interface RoomPersistedState {
  match: MatchState;
  theme: ThemeManifest;
  tokensByPlayerId: Record<string, string>;
  verdict: JudgeVerdict | null;
  slotMapping: Record<string, string>;
  matchPermalinkId: string | null;
  startedAtMs: number | null;
  renderedScenes: Record<string, RenderedSceneRecord>;
}

export interface InitRoomPayload {
  roomCode?: string;
  themeSlug?: string;
  budget?: BudgetOption;
  maxSlots?: number;
  turnDurationSec?: TurnDurationOption;
  lang?: Locale;
  aiScene?: AiSceneSettings;
  seats?: SeatConfig[];
  themeOverride?: ThemeManifest;
}

const BOT_PERSONALITIES: readonly BotPersonality[] = [
  "shark",
  "accountant",
  "bluffer",
];

function pickRandomBotPersonality(): BotPersonality {
  return (
    BOT_PERSONALITIES[Math.floor(Math.random() * BOT_PERSONALITIES.length)] ??
    "accountant"
  );
}

const BOT_NAMES: Record<BotPersonality, { tr: string; en: string }> = {
  shark: { tr: "Köpekbalığı Bot", en: "Shark Bot" },
  accountant: { tr: "Muhasebeci Bot", en: "Accountant Bot" },
  bluffer: { tr: "Blöfçü Bot", en: "Bluffer Bot" },
};

export function createFallbackTheme(slug = "dream-room"): ThemeManifest {
  const items: ItemSpec[] = Array.from({ length: 16 }, (_, i) => ({
    id: `${slug}-item-${i + 1}`,
    slug: `item-${i + 1}`,
    name: { tr: `Eşya ${i + 1}`, en: `Item ${i + 1}` },
    desc: { tr: `Açıklama ${i + 1}`, en: `Description ${i + 1}` },
    baseValue: 25 + ((i * 11) % 70),
    slotKey: `slot_${i % 6}`,
    sceneX: 12 + (i % 4) * 20,
    sceneY: 20 + (i % 3) * 22,
    sceneW: 18,
    zIndex: i + 1,
    synergyTags: i % 2 === 0 ? ["neon"] : ["cozy"],
    antiSynergyTags: [],
    trapScore: i % 5 === 0 ? 75 : 10,
    botLines: {
      onWin: { tr: ["Harika!"], en: ["Mine!"] },
      onOverpay: { tr: ["Biraz pahalı oldu"], en: ["Paid a bit much"] },
      onPass: { tr: ["Pas geçtim"], en: ["Passed"] },
    },
    r2Key: `themes/${slug}/items/item-${i + 1}.webp`,
  }));

  return {
    id: `theme-${slug}`,
    slug,
    title: { tr: "Hayal Odası", en: "Dream Room" },
    desc: { tr: "Temalı oda müzayedesi", en: "Themed room auction" },
    layoutMode: "scene_slots",
    aspectRatio: "16:9",
    bgR2Key: `themes/${slug}/bg.webp`,
    items,
  };
}

export class GameRoomDO extends Server<Env> {
  static options = { hibernate: true };

  readonly scheduler: AlarmScheduler;
  readonly snapshots: SnapshotStore;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.scheduler = new AlarmScheduler(ctx.storage);
    this.snapshots = new SnapshotStore(ctx.storage);
  }

  override async onStart(): Promise<void> {
    this.scheduler.ensureSchema();
    this.snapshots.ensureSchema();
  }

  private async resolveTheme(
    slug: string,
    override?: ThemeManifest,
  ): Promise<ThemeManifest> {
    if (override) return override;
    try {
      const fromDb = await getThemeManifestBySlug(this.env.DB, slug);
      if (fromDb && fromDb.items.length > 0) return fromDb;
    } catch {
      // Fall back when D1 is unseeded in isolated unit tests
    }
    return createFallbackTheme(slug);
  }

  private buildDefaultSeats(customSeats?: SeatConfig[]): SeatConfig[] {
    if (customSeats && customSeats.length === 6) {
      return customSeats.map((s, idx) => ({ ...s, seatIndex: idx }));
    }
    return [
      { seatIndex: 0, kind: "human" },
      { seatIndex: 1, kind: "bot", personality: pickRandomBotPersonality() },
      { seatIndex: 2, kind: "closed" },
      { seatIndex: 3, kind: "closed" },
      { seatIndex: 4, kind: "closed" },
      { seatIndex: 5, kind: "closed" },
    ];
  }

  private createBotPlayer(
    seatIndex: number,
    personality: BotPersonality,
    budget: BudgetOption,
    maxSlots: number,
    lang: Locale,
  ): PlayerState {
    return {
      id: `bot-seat-${seatIndex}`,
      seatIndex,
      kind: "bot",
      personality,
      nickname: `${BOT_NAMES[personality][lang]} #${seatIndex + 1}`,
      locale: lang,
      connected: true,
      isHost: false,
      cash: budget,
      totalSpent: 0,
      ownedItems: [],
      replacedItems: [],
      slotsUsed: 0,
      maxSlots,
    };
  }

  private async ensureRoomState(
    initPayload?: InitRoomPayload,
  ): Promise<RoomPersistedState> {
    const existing = this.snapshots.load<RoomPersistedState>();
    if (existing && !initPayload) return existing;

    const roomCode = (
      initPayload?.roomCode ??
      this.name ??
      "ROOM"
    ).toUpperCase();
    const themeSlug = initPayload?.themeSlug ?? "dream-room";
    const theme = await this.resolveTheme(
      themeSlug,
      initPayload?.themeOverride,
    );
    const seats = this.buildDefaultSeats(initPayload?.seats);
    const activeCount = seats.filter((s) => s.kind !== "closed").length;
    const budget: BudgetOption = initPayload?.budget ?? 30;
    const maxSlots = initPayload?.maxSlots ?? getDefaultMaxSlots(activeCount);
    const lang: Locale = initPayload?.lang ?? "en";
    const settings: RoomSettings = {
      themeSlug: theme.slug,
      budget,
      maxSlots,
      turnDurationSec: initPayload?.turnDurationSec ?? 10,
      lang,
      aiScene: normalizeAiSceneSettings(initPayload?.aiScene),
    };

    const players: PlayerState[] = [];
    for (const seat of seats) {
      if (seat.kind === "bot") {
        const personality = seat.personality ?? pickRandomBotPersonality();
        seat.personality = personality;
        players.push(
          this.createBotPlayer(
            seat.seatIndex,
            personality,
            budget,
            maxSlots,
            lang,
          ),
        );
      }
    }

    const persisted: RoomPersistedState = {
      match: createInitialMatchState({
        roomCode,
        settings,
        seats,
        players,
      }),
      theme,
      tokensByPlayerId: {},
      verdict: null,
      slotMapping: {},
      matchPermalinkId: null,
      startedAtMs: null,
      renderedScenes: {},
    };

    const now = this.scheduler.now();
    this.snapshots.save(persisted, now);
    await this.scheduler.scheduleEvent(
      "room-idle-ttl",
      "ROOM_IDLE_TTL",
      now + ROOM_IDLE_TTL_MS,
      {},
    );
    return persisted;
  }

  override async onRequest(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname.endsWith("/init")) {
      const payload = (await request
        .json()
        .catch(() => ({}))) as InitRoomPayload;
      const state = await this.ensureRoomState(payload);
      return Response.json({ ok: true, roomCode: state.match.roomCode });
    }
    if (request.method === "GET" && url.pathname.endsWith("/state")) {
      const state = await this.ensureRoomState();
      return Response.json({
        roomCode: state.match.roomCode,
        phase: state.match.phase,
        playerCount: state.match.players.length,
        settings: state.match.settings,
      });
    }
    return new Response("Not Found", { status: 404 });
  }

  override async onConnect(connection: Connection): Promise<void> {
    await this.ensureRoomState();
    if (!connection.state) {
      connection.setState({
        playerId: "",
        mutedPlayerIds: [],
      } satisfies ConnState);
    }
  }

  private buildRoomStateView(
    persisted: RoomPersistedState,
    viewerId: string,
    mutedPlayerIds: string[],
  ): RoomStateView {
    const { match, theme } = persisted;
    return {
      roomCode: match.roomCode,
      phase: match.phase,
      settings: match.settings,
      layoutMode: theme.layoutMode,
      aspectRatio: theme.aspectRatio,
      bgR2Key: theme.bgR2Key,
      seats: match.seats,
      players: match.players,
      currentRound: match.currentRound,
      remainingDeckCount: Math.max(0, match.deck.length - match.deckCursor),
      lastWinnerId: match.lastWinnerId,
      viewerId,
      mutedPlayerIds,
      serverNowMs: this.scheduler.now(),
      verdict: persisted.verdict,
      slotMapping: persisted.slotMapping,
      matchPermalinkId: persisted.matchPermalinkId,
      renderedScenes: persisted.renderedScenes ?? {},
    };
  }

  private sendTo(connection: Connection, msg: S2CMessage): void {
    connection.send(JSON.stringify(msg));
  }

  private broadcastMessage(msg: S2CMessage): void {
    this.broadcast(JSON.stringify(msg));
  }

  private broadcastRoomState(persisted: RoomPersistedState): void {
    for (const conn of this.getConnections<ConnState>()) {
      const cState = (conn.state as ConnState | null) ?? {
        playerId: "spectator",
        mutedPlayerIds: [],
      };
      this.sendTo(conn, {
        type: "room_state",
        state: this.buildRoomStateView(
          persisted,
          cState.playerId || "spectator",
          cState.mutedPlayerIds,
        ),
      });
    }
  }

  private sendError(
    connection: Connection,
    code: string,
    message: string,
  ): void {
    this.sendTo(connection, { type: "error", code, message });
  }

  private getConnState(connection: Connection): ConnState {
    return (
      (connection.state as ConnState | null) ?? {
        playerId: "",
        mutedPlayerIds: [],
      }
    );
  }

  private async scheduleTurnAlarms(
    persisted: RoomPersistedState,
  ): Promise<void> {
    await this.scheduler.cancelEventsByKind("TURN_TIMEOUT");
    await this.scheduler.cancelEventsByKind("BOT_ACTION");

    const round = persisted.match.currentRound;
    if (persisted.match.phase !== "ROUND_ACTIVE" || !round) {
      return;
    }

    await this.scheduler.scheduleEvent(
      `turn-timeout-${round.roundIndex}-${round.turnSequence}`,
      "TURN_TIMEOUT",
      round.turnEndsAtMs,
      {
        roundIndex: round.roundIndex,
        turnSequence: round.turnSequence,
      },
    );

    const activePlayer = persisted.match.players.find(
      (p) => p.id === round.activePlayerId,
    );
    if (activePlayer?.kind === "bot") {
      const rng = createSeededRng(
        `${persisted.match.matchSeed}:${round.roundIndex}:${round.turnSequence}:delay`,
      );
      const thinkDelayMs = 1200 + Math.floor(rng() * 2000);
      await this.scheduler.scheduleEvent(
        `bot-action-${round.roundIndex}-${round.turnSequence}`,
        "BOT_ACTION",
        this.scheduler.now() + thinkDelayMs,
        {
          playerId: activePlayer.id,
          roundIndex: round.roundIndex,
          turnSequence: round.turnSequence,
        },
      );
    }
  }

  private async emitEngineEventsAndSync(
    persisted: RoomPersistedState,
    events: EngineEvent[],
  ): Promise<void> {
    for (const ev of events) {
      if (ev.type === "round_started") {
        this.broadcastMessage({
          type: "round_started",
          roundIndex: ev.roundIndex,
          item: ev.item,
          openingPlayerId: ev.openingPlayerId,
          openingBid: ev.openingBid,
          activePlayerId: ev.activePlayerId,
          turnEndsAtMs: ev.turnEndsAtMs,
        });
      } else if (ev.type === "bid_placed") {
        this.broadcastMessage({
          type: "bid_placed",
          roundIndex: ev.roundIndex,
          playerId: ev.playerId,
          amount: ev.amount,
          nextPlayerId: ev.nextPlayerId,
          turnEndsAtMs: ev.turnEndsAtMs,
        });
      } else if (ev.type === "player_passed") {
        this.broadcastMessage({
          type: "player_passed",
          roundIndex: ev.roundIndex,
          playerId: ev.playerId,
          auto: ev.auto,
          nextPlayerId: ev.nextPlayerId,
          turnEndsAtMs: ev.turnEndsAtMs,
        });
      } else if (ev.type === "round_won") {
        this.broadcastMessage({
          type: "round_won",
          roundIndex: ev.roundIndex,
          winnerId: ev.winnerId,
          price: ev.price,
          replacedItemId: ev.replacedItemId,
        });
      } else if (ev.type === "auto_claims_resolved") {
        this.broadcastMessage({
          type: "auto_claims_resolved",
          winnerId: ev.winnerId,
          reason: ev.reason,
          startingCash: ev.startingCash,
          startingSlotsUsed: ev.startingSlotsUsed,
          maxSlots: ev.maxSlots,
          claims: ev.claims,
        });
      }
    }

    const now = this.scheduler.now();
    this.snapshots.save(persisted, now);

    if (persisted.match.phase === "JUDGING") {
      await this.scheduler.cancelEventsByKind("TURN_TIMEOUT");
      await this.scheduler.cancelEventsByKind("BOT_ACTION");
      this.broadcastRoomState(persisted);
      await this.runJudging(persisted);
      return;
    }

    await this.scheduleTurnAlarms(persisted);
    this.broadcastRoomState(persisted);
  }

  /**
   * Streams structured Roast Judge verdict via AI Gateway with Workers AI and
   * deterministic emergency fallbacks, persists D1 summary, and exports Langfuse OTLP trace.
   */
  protected async runJudging(persisted: RoomPersistedState): Promise<void> {
    const matchPermalinkId = crypto.randomUUID();
    const judgeResult = await streamRoastVerdict({
      env: this.env,
      match: persisted.match,
      theme: persisted.theme,
      outputLanguage: persisted.match.settings.lang,
      shuffleSeed: `${persisted.match.matchSeed}:judge`,
      onPartial: (partial, slotMapping) => {
        this.broadcastMessage({
          type: "judge_chunk",
          partial,
          slotMapping,
        });
      },
      onReset: (reason) => {
        this.broadcastMessage({
          type: "judge_reset",
          reason,
        });
      },
    });

    const now = this.scheduler.now();
    const durationMs = persisted.startedAtMs
      ? Math.max(0, now - persisted.startedAtMs)
      : judgeResult.latencyMs;

    persisted.verdict = judgeResult.verdict;
    persisted.slotMapping = judgeResult.slotMapping;
    persisted.matchPermalinkId = matchPermalinkId;
    persisted.match.phase = "FINISHED";

    const aiSettings = normalizeAiSceneSettings(
      persisted.match.settings.aiScene,
    );
    const hostPlayerId =
      persisted.match.players.find((p) => p.isHost)?.id ?? "unknown";
    const entitlement = await defaultEntitlementResolver.resolve({
      env: this.env as unknown as SceneRenderEnv,
      roomCode: persisted.match.roomCode,
      hostPlayerId,
      requestedEnabled: aiSettings.enabled,
      requestedPolicy: aiSettings.policy,
      requestedTopK: aiSettings.topK,
      playerCount: persisted.match.players.length,
    });

    const renderTargets = entitlement.allowed
      ? resolveSceneRenderTargets({
          players: persisted.match.players,
          rankings: judgeResult.verdict.rankings,
          slotMapping: judgeResult.slotMapping,
          policy: entitlement.effectivePolicy,
          topK: aiSettings.topK,
          maxRenders: entitlement.maxRenders,
        })
      : [];

    const initialRenderedScenes: Record<string, RenderedSceneRecord> = {};
    for (const target of renderTargets) {
      initialRenderedScenes[target.id] = {
        playerId: target.id,
        status: "pending",
      };
    }
    persisted.renderedScenes = initialRenderedScenes;
    this.snapshots.save(persisted, now);

    const buildSnapshotPayload = (
      renderedScenes: Record<string, RenderedSceneRecord>,
    ) =>
      JSON.stringify({
        roomCode: persisted.match.roomCode,
        theme: {
          slug: persisted.theme.slug,
          title: persisted.theme.title,
          layoutMode: persisted.theme.layoutMode,
          aspectRatio: persisted.theme.aspectRatio,
          bgR2Key: persisted.theme.bgR2Key,
        },
        players: persisted.match.players,
        slotMapping: judgeResult.slotMapping,
        renderedScenes,
      });

    const botCount = persisted.match.players.filter(
      (p) => p.kind === "bot",
    ).length;
    try {
      await insertMatchResult(this.env.DB, {
        id: matchPermalinkId,
        roomCode: persisted.match.roomCode,
        themeId: persisted.theme.id,
        lang: persisted.match.settings.lang,
        budget: persisted.match.settings.budget,
        playerCount: persisted.match.players.length,
        botCount,
        resultSnapshotJson: buildSnapshotPayload(initialRenderedScenes),
        verdictJson: JSON.stringify(judgeResult.verdict),
        judgeModel: judgeResult.modelUsed,
        durationMs,
        createdAt: now,
      });
    } catch {
      // Non-fatal in isolated DO tests without D1 migrations
    }

    if (judgeResult.fallbackTier !== "primary") {
      const logPayload = JSON.stringify({
        event: "roast_judge_fallback",
        roomCode: persisted.match.roomCode,
        matchId: matchPermalinkId,
        themeSlug: persisted.theme.slug,
        fallbackTier: judgeResult.fallbackTier,
        modelUsed: judgeResult.modelUsed,
        latencyMs: judgeResult.latencyMs,
        primaryError: judgeResult.primaryError,
        fallbackError: judgeResult.fallbackError,
      });
      if (judgeResult.fallbackTier === "emergency") {
        console.error(logPayload);
      } else {
        console.warn(logPayload);
      }
    }

    this.ctx.waitUntil(
      sendJudgeTraceToLangfuse(this.env, {
        roomCode: persisted.match.roomCode,
        matchId: matchPermalinkId,
        themeSlug: persisted.theme.slug,
        outputLanguage: persisted.match.settings.lang,
        model: judgeResult.modelUsed,
        fallbackTier: judgeResult.fallbackTier,
        latencyMs: judgeResult.latencyMs,
        inputTokens: judgeResult.inputTokens,
        outputTokens: judgeResult.outputTokens,
        anonymizedInput: judgeResult.anonymizedInput,
        verdict: judgeResult.verdict,
        errorMessage: judgeResult.errorMessage,
        primaryError: judgeResult.primaryError,
        fallbackError: judgeResult.fallbackError,
        fallbackRawOutput: judgeResult.fallbackRawOutput,
      }),
    );

    this.broadcastMessage({
      type: "judge_final",
      verdict: judgeResult.verdict,
      slotMapping: judgeResult.slotMapping,
      matchPermalinkId,
      judgeModel: judgeResult.modelUsed,
    });
    for (const sceneRec of Object.values(initialRenderedScenes)) {
      this.broadcastMessage({
        type: "scene_render_update",
        playerId: sceneRec.playerId,
        status: sceneRec.status,
      });
    }
    this.broadcastRoomState(persisted);

    if (renderTargets.length > 0) {
      this.ctx.waitUntil(
        this.executePendingSceneRenders({
          roomCode: persisted.match.roomCode,
          matchPermalinkId,
          theme: persisted.theme,
          targets: renderTargets,
          buildSnapshotPayload,
        }),
      );
    }
  }

  private async loadAssetBytes(
    r2Key: string,
  ): Promise<{ bytes: Uint8Array; mimeType: string } | null> {
    try {
      if (this.env.ASSETS_BUCKET) {
        const obj = await this.env.ASSETS_BUCKET.get(r2Key);
        if (obj) {
          const buf = new Uint8Array(await obj.arrayBuffer());
          const mimeType = obj.httpMetadata?.contentType ?? "image/webp";
          return { bytes: buf, mimeType };
        }
      }
    } catch {
      // Fallback to public CDN URL
    }

    try {
      const base = (
        this.env.PUBLIC_ASSETS_BASE_URL ??
        "https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev"
      ).replace(/\/+$/, "");
      const res = await fetch(`${base}/${r2Key}`, {
        signal: AbortSignal.timeout(8_000),
      });
      if (!res.ok) return null;
      return {
        bytes: new Uint8Array(await res.arrayBuffer()),
        mimeType: res.headers.get("content-type") ?? "image/webp",
      };
    } catch {
      return null;
    }
  }

  private async executePendingSceneRenders(params: {
    roomCode: string;
    matchPermalinkId: string;
    theme: ThemeManifest;
    targets: PlayerState[];
    buildSnapshotPayload: (
      renderedScenes: Record<string, RenderedSceneRecord>,
    ) => string;
  }): Promise<void> {
    const { roomCode, matchPermalinkId, theme, targets, buildSnapshotPayload } =
      params;
    const sceneEnv = this.env as unknown as SceneRenderEnv;
    const renderer = createSceneRenderer(sceneEnv);
    const finalizedScenes: Record<string, RenderedSceneRecord> = {};

    const markFailed = (playerId: string) => {
      const rec: RenderedSceneRecord = { playerId, status: "failed" };
      finalizedScenes[playerId] = rec;
      const latest = this.snapshots.load<RoomPersistedState>();
      if (latest && latest.matchPermalinkId === matchPermalinkId) {
        latest.renderedScenes = {
          ...(latest.renderedScenes ?? {}),
          [playerId]: rec,
        };
        this.snapshots.save(latest, this.scheduler.now());
      }
      this.broadcastMessage({
        type: "scene_render_update",
        playerId,
        status: "failed",
      });
    };

    if (!renderer) {
      for (const t of targets) markFailed(t.id);
      return;
    }

    const bgRefR2Key = theme.bgR2Key.replace(
      /(\/|^)bg(\.[^./]+)$/,
      "$1bg-ref$2",
    );
    const [baseAsset, baseRefAsset] = await Promise.all([
      this.loadAssetBytes(theme.bgR2Key),
      bgRefR2Key !== theme.bgR2Key
        ? this.loadAssetBytes(bgRefR2Key)
        : Promise.resolve(null),
    ]);
    const publicBase =
      this.env.PUBLIC_ASSETS_BASE_URL ??
      "https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev";

    await Promise.allSettled(
      targets.map(async (player) => {
        let itemNames: string[] = player.ownedItems
          .slice(0, 6)
          .map((owned) => owned.item.name.en);
        let directed: DirectedScenePromptResult | null = null;
        let directorLatencyMs = 0;
        let renderStartedAt = Date.now();
        let fallbackPrompt = "";

        try {
          const itemInputs = await Promise.all(
            player.ownedItems.slice(0, 6).map(async (owned) => {
              const asset = await this.loadAssetBytes(owned.item.r2Key);
              return {
                slug: owned.item.slug,
                nameEn: owned.item.name.en,
                descriptionEn: owned.item.desc.en,
                r2Key: owned.item.r2Key,
                imageBytes: asset?.bytes,
                mimeType: asset?.mimeType,
              };
            }),
          );
          itemNames = itemInputs.map((i) => i.nameEn);

          const compositionReq: SceneCompositionRequest = {
            themeSlug: theme.slug,
            themeTitleEn: theme.title.en,
            themeDescEn: theme.desc.en,
            bgR2Key: theme.bgR2Key,
            baseSceneBytes: baseAsset?.bytes,
            baseSceneMime: baseAsset?.mimeType,
            baseSceneRefBytes: baseRefAsset?.bytes,
            baseSceneRefMime: baseRefAsset?.mimeType,
            items: itemInputs,
            publicAssetsBaseUrl: publicBase,
          };
          fallbackPrompt = buildBaseSceneEditPrompt(compositionReq);

          const directorStartedAt = Date.now();
          directed = await directBaseSceneEditPrompt({
            env: this.env,
            req: compositionReq,
          }).catch(() => null);
          directorLatencyMs = Date.now() - directorStartedAt;

          renderStartedAt = Date.now();
          const res = await renderer.renderComposite({
            ...compositionReq,
            directedEditPrompt: directed?.prompt,
          });

          const ext =
            res.contentType === "image/webp"
              ? "webp"
              : res.contentType === "image/jpeg"
                ? "jpg"
                : "png";
          const outKey = `matches/${matchPermalinkId}/scene-${player.id}.${ext}`;
          await this.env.ASSETS_BUCKET.put(outKey, res.imageBytes, {
            httpMetadata: { contentType: res.contentType },
          });

          const readyRec: RenderedSceneRecord = {
            playerId: player.id,
            status: "ready",
            r2Key: outKey,
            modelUsed: res.modelUsed,
          };
          finalizedScenes[player.id] = readyRec;

          const latest = this.snapshots.load<RoomPersistedState>();
          if (latest && latest.matchPermalinkId === matchPermalinkId) {
            latest.renderedScenes = {
              ...(latest.renderedScenes ?? {}),
              [player.id]: readyRec,
            };
            this.snapshots.save(latest, this.scheduler.now());
          }
          this.broadcastMessage({
            type: "scene_render_update",
            playerId: player.id,
            status: "ready",
            r2Key: outKey,
            modelUsed: res.modelUsed,
          });

          await sendSceneRenderTraceToLangfuse(this.env, {
            roomCode,
            matchId: matchPermalinkId,
            themeSlug: theme.slug,
            themeTitleEn: theme.title.en,
            playerId: player.id,
            itemNames,
            directorModel: directed?.directorModel ?? "deterministic-fallback",
            directorLatencyMs,
            directedPrompt: directed?.prompt,
            renderModel: res.modelUsed,
            renderLatencyMs: res.latencyMs,
            renderPrompt: res.promptUsed ?? directed?.prompt ?? fallbackPrompt,
            imageR2Key: outKey,
            imageUrl: `${publicBase.replace(/\/+$/, "")}/${outKey}`,
            contentType: res.contentType,
            imageByteLength: res.imageBytes.byteLength,
          });
        } catch (err) {
          markFailed(player.id);
          await sendSceneRenderTraceToLangfuse(this.env, {
            roomCode,
            matchId: matchPermalinkId,
            themeSlug: theme.slug,
            themeTitleEn: theme.title.en,
            playerId: player.id,
            itemNames,
            directorModel: directed?.directorModel ?? "deterministic-fallback",
            directorLatencyMs,
            directedPrompt: directed?.prompt,
            renderModel: "failed",
            renderLatencyMs: Date.now() - renderStartedAt,
            renderPrompt: directed?.prompt ?? fallbackPrompt,
            errorMessage: err instanceof Error ? err.message : String(err),
          });
        }
      }),
    );

    try {
      await updateMatchSnapshot(
        this.env.DB,
        matchPermalinkId,
        buildSnapshotPayload(finalizedScenes),
      );
    } catch {
      // Non-fatal in isolated DO unit tests
    }
  }

  private syncSeatPlayers(persisted: RoomPersistedState): void {
    const { match } = persisted;
    const activeSeatCount = match.seats.filter(
      (s) => s.kind !== "closed",
    ).length;
    if (match.settings.maxSlots < 3 || match.settings.maxSlots > 6) {
      match.settings.maxSlots = getDefaultMaxSlots(activeSeatCount);
    }

    const updatedPlayers: PlayerState[] = [];
    for (const seat of match.seats) {
      const existing = match.players.find(
        (p) => p.seatIndex === seat.seatIndex,
      );
      if (seat.kind === "closed") {
        continue;
      }
      if (seat.kind === "bot") {
        const personality = seat.personality ?? pickRandomBotPersonality();
        seat.personality = personality;
        updatedPlayers.push(
          this.createBotPlayer(
            seat.seatIndex,
            personality,
            match.settings.budget,
            match.settings.maxSlots,
            match.settings.lang,
          ),
        );
      } else if (existing && existing.kind === "human") {
        updatedPlayers.push({
          ...existing,
          cash: match.settings.budget,
          maxSlots: match.settings.maxSlots,
        });
      }
    }

    if (
      updatedPlayers.some((p) => p.kind === "human") &&
      !updatedPlayers.some((p) => p.isHost)
    ) {
      const firstHuman = updatedPlayers.find((p) => p.kind === "human");
      if (firstHuman) firstHuman.isHost = true;
    }

    match.players = updatedPlayers.sort((a, b) => a.seatIndex - b.seatIndex);
  }

  override async onMessage(
    connection: Connection,
    rawMessage: string | ArrayBuffer,
  ): Promise<void> {
    if (typeof rawMessage !== "string") return;
    let json: unknown;
    try {
      json = JSON.parse(rawMessage);
    } catch {
      this.sendError(connection, "INVALID_JSON", "Message must be valid JSON");
      return;
    }

    const parsed = C2SMessageSchema.safeParse(json);
    if (!parsed.success) {
      this.sendError(connection, "INVALID_PAYLOAD", parsed.error.message);
      return;
    }

    const msg = parsed.data;
    const persisted = await this.ensureRoomState();
    const connState = this.getConnState(connection);

    if (msg.type === "join") {
      const existingPlayer = persisted.match.players.find(
        (p) => p.id === msg.playerId,
      );
      if (existingPlayer) {
        const expectedToken = persisted.tokensByPlayerId[msg.playerId];
        if (expectedToken && expectedToken !== msg.token) {
          this.sendError(connection, "UNAUTHORIZED", "Invalid reconnect token");
          return;
        }
        persisted.tokensByPlayerId[msg.playerId] = msg.token;
        existingPlayer.connected = true;
        existingPlayer.nickname = msg.nickname;
        existingPlayer.locale = msg.locale;
        await this.scheduler.cancelEvent(`reconnect-${msg.playerId}`);
      } else {
        if (persisted.match.phase !== "LOBBY") {
          this.sendError(
            connection,
            "MATCH_IN_PROGRESS",
            "Cannot join an active match",
          );
          return;
        }

        // Find open human seat, or upgrade first closed seat if room has <6 seats
        let targetSeat = persisted.match.seats.find(
          (s) =>
            s.kind === "human" &&
            !persisted.match.players.some((p) => p.seatIndex === s.seatIndex),
        );
        if (!targetSeat) {
          const closedSeat = persisted.match.seats.find(
            (s) => s.kind === "closed",
          );
          if (closedSeat) {
            closedSeat.kind = "human";
            targetSeat = closedSeat;
          }
        }
        if (!targetSeat) {
          this.sendError(connection, "ROOM_FULL", "All seats are occupied");
          return;
        }

        const hasHost = persisted.match.players.some(
          (p) => p.kind === "human" && p.isHost,
        );
        persisted.tokensByPlayerId[msg.playerId] = msg.token;
        persisted.match.players.push({
          id: msg.playerId,
          seatIndex: targetSeat.seatIndex,
          kind: "human",
          nickname: msg.nickname,
          locale: msg.locale,
          connected: true,
          isHost: !hasHost,
          cash: persisted.match.settings.budget,
          totalSpent: 0,
          ownedItems: [],
          replacedItems: [],
          slotsUsed: 0,
          maxSlots: persisted.match.settings.maxSlots,
        });
        persisted.match.players.sort((a, b) => a.seatIndex - b.seatIndex);
      }

      connection.setState({
        playerId: msg.playerId,
        mutedPlayerIds: connState.mutedPlayerIds,
      } satisfies ConnState);
      this.snapshots.save(persisted, this.scheduler.now());
      this.broadcastRoomState(persisted);
      return;
    }

    const sender = persisted.match.players.find(
      (p) => p.id === connState.playerId,
    );
    if (!sender) {
      this.sendError(connection, "NOT_JOINED", "Send join message first");
      return;
    }

    if (msg.type === "mute_player") {
      const nextMuted = msg.muted
        ? Array.from(new Set([...connState.mutedPlayerIds, msg.targetPlayerId]))
        : connState.mutedPlayerIds.filter((id) => id !== msg.targetPlayerId);
      connection.setState({
        playerId: connState.playerId,
        mutedPlayerIds: nextMuted,
      } satisfies ConnState);
      this.sendTo(connection, {
        type: "room_state",
        state: this.buildRoomStateView(persisted, sender.id, nextMuted),
      });
      return;
    }

    if (msg.type === "chat") {
      this.broadcastMessage({
        type: "chat_message",
        id: crypto.randomUUID(),
        playerId: sender.id,
        nickname: sender.nickname,
        text: msg.text,
        ts: this.scheduler.now(),
      });
      return;
    }

    if (msg.type === "taunt") {
      this.broadcastMessage({
        type: "taunt_event",
        id: crypto.randomUUID(),
        playerId: sender.id,
        tauntId: msg.tauntId,
        ts: this.scheduler.now(),
      });
      return;
    }

    if (msg.type === "update_settings") {
      if (!sender.isHost || persisted.match.phase !== "LOBBY") {
        this.sendError(
          connection,
          "FORBIDDEN",
          "Only host in LOBBY can update settings",
        );
        return;
      }
      if (msg.themeSlug !== persisted.theme.slug) {
        persisted.theme = await this.resolveTheme(msg.themeSlug);
      }
      persisted.match.settings = {
        themeSlug: persisted.theme.slug,
        budget: msg.budget,
        maxSlots: msg.maxSlots,
        turnDurationSec: msg.turnDurationSec,
        lang: msg.lang,
        aiScene: normalizeAiSceneSettings(
          msg.aiScene ?? persisted.match.settings.aiScene,
        ),
      };
      this.syncSeatPlayers(persisted);
      this.snapshots.save(persisted, this.scheduler.now());
      this.broadcastRoomState(persisted);
      return;
    }

    if (msg.type === "configure_seat") {
      if (!sender.isHost || persisted.match.phase !== "LOBBY") {
        this.sendError(
          connection,
          "FORBIDDEN",
          "Only host in LOBBY can configure seats",
        );
        return;
      }
      const seat = persisted.match.seats[msg.seatIndex];
      if (!seat) {
        this.sendError(connection, "INVALID_SEAT", "Invalid seat index");
        return;
      }
      if (msg.seatIndex === sender.seatIndex && msg.kind !== "human") {
        this.sendError(
          connection,
          "CANNOT_REMOVE_HOST",
          "Host cannot close or replace their own seat",
        );
        return;
      }
      const prevPersonality =
        seat.kind === "bot" ? seat.personality : undefined;
      seat.kind = msg.kind;
      seat.personality =
        msg.kind === "bot"
          ? (msg.personality ?? prevPersonality ?? pickRandomBotPersonality())
          : undefined;

      const activeSeats = persisted.match.seats.filter(
        (s) => s.kind !== "closed",
      ).length;
      persisted.match.settings.maxSlots = getDefaultMaxSlots(activeSeats);
      this.syncSeatPlayers(persisted);
      this.snapshots.save(persisted, this.scheduler.now());
      this.broadcastRoomState(persisted);
      return;
    }

    if (msg.type === "start_match") {
      if (!sender.isHost) {
        this.sendError(connection, "FORBIDDEN", "Only host can start match");
        return;
      }
      try {
        const now = this.scheduler.now();
        persisted.startedAtMs = now;
        persisted.verdict = null;
        persisted.slotMapping = {};
        persisted.matchPermalinkId = null;
        persisted.renderedScenes = {};
        const result = startMatch(
          persisted.match,
          persisted.theme.items,
          persisted.theme.layoutMode,
          crypto.randomUUID(),
          now,
        );
        persisted.match = result.state;
        await this.emitEngineEventsAndSync(persisted, result.events);
      } catch (err) {
        this.sendError(
          connection,
          "START_FAILED",
          err instanceof Error ? err.message : "Failed to start match",
        );
      }
      return;
    }

    if (msg.type === "bid") {
      try {
        const result = applyBid(
          persisted.match,
          sender.id,
          msg.roundIndex,
          msg.amount,
          persisted.theme.layoutMode,
          this.scheduler.now(),
        );
        persisted.match = result.state;
        await this.emitEngineEventsAndSync(persisted, result.events);
      } catch (err) {
        this.sendError(
          connection,
          "INVALID_BID",
          err instanceof Error ? err.message : "Invalid bid",
        );
      }
      return;
    }

    if (msg.type === "pass") {
      try {
        const result = applyPass(
          persisted.match,
          sender.id,
          msg.roundIndex,
          persisted.theme.layoutMode,
          this.scheduler.now(),
        );
        persisted.match = result.state;
        await this.emitEngineEventsAndSync(persisted, result.events);
      } catch (err) {
        this.sendError(
          connection,
          "INVALID_PASS",
          err instanceof Error ? err.message : "Invalid pass",
        );
      }
      return;
    }

    if (msg.type === "pre_pass") {
      try {
        persisted.match = togglePrePass(
          persisted.match,
          sender.id,
          msg.roundIndex,
          msg.enabled,
        );
        this.snapshots.save(persisted, this.scheduler.now());
        this.broadcastRoomState(persisted);
      } catch (err) {
        this.sendError(
          connection,
          "INVALID_PRE_PASS",
          err instanceof Error ? err.message : "Invalid pre_pass",
        );
      }
      return;
    }

    if (msg.type === "rematch") {
      if (!sender.isHost) {
        this.sendError(
          connection,
          "FORBIDDEN",
          "Only host can trigger rematch",
        );
        return;
      }
      if (msg.nextThemeSlug && msg.nextThemeSlug !== persisted.theme.slug) {
        persisted.theme = await this.resolveTheme(msg.nextThemeSlug);
        persisted.match.settings.themeSlug = persisted.theme.slug;
      }
      persisted.verdict = null;
      persisted.slotMapping = {};
      persisted.matchPermalinkId = null;
      persisted.startedAtMs = null;
      persisted.renderedScenes = {};
      persisted.match.phase = "LOBBY";
      persisted.match.currentRound = null;
      persisted.match.deck = [];
      persisted.match.deckCursor = 0;
      persisted.match.lastWinnerId = null;
      for (const p of persisted.match.players) {
        p.cash = persisted.match.settings.budget;
        p.totalSpent = 0;
        p.ownedItems = [];
        p.replacedItems = [];
        p.slotsUsed = 0;
        p.maxSlots = persisted.match.settings.maxSlots;
      }
      this.snapshots.save(persisted, this.scheduler.now());
      this.broadcastRoomState(persisted);
    }
  }

  override async onClose(connection: Connection): Promise<void> {
    const connState = this.getConnState(connection);
    if (!connState.playerId) return;

    const stillOpen = Array.from(this.getConnections<ConnState>()).some(
      (c) =>
        c.id !== connection.id &&
        (c.state as ConnState | null)?.playerId === connState.playerId,
    );
    if (stillOpen) return;

    const persisted = this.snapshots.load<RoomPersistedState>();
    if (!persisted) return;

    const player = persisted.match.players.find(
      (p) => p.id === connState.playerId,
    );
    if (!player) return;

    const now = this.scheduler.now();
    player.connected = false;
    this.snapshots.save(persisted, now);

    await this.scheduler.scheduleEvent(
      `reconnect-${player.id}`,
      "RECONNECT_GRACE",
      now + RECONNECT_GRACE_MS,
      { playerId: player.id },
    );
    this.broadcastRoomState(persisted);
  }

  override async onAlarm(): Promise<void> {
    const persisted = this.snapshots.load<RoomPersistedState>();
    const due = this.scheduler.consumeDueEvents(this.scheduler.now());
    if (!persisted || due.length === 0) {
      await this.scheduler.syncNextAlarm();
      return;
    }

    for (const ev of due) {
      if (ev.kind === "TURN_TIMEOUT") {
        const payload = ev.payload as {
          roundIndex: number;
          turnSequence: number;
        } | null;
        if (!payload || persisted.match.phase !== "ROUND_ACTIVE") continue;
        const result = handleTurnTimeout(
          persisted.match,
          payload.roundIndex,
          payload.turnSequence,
          persisted.theme.layoutMode,
          this.scheduler.now(),
        );
        if (result.events.length > 0) {
          persisted.match = result.state;
          await this.emitEngineEventsAndSync(persisted, result.events);
        }
      } else if (ev.kind === "BOT_ACTION") {
        const payload = ev.payload as {
          playerId: string;
          roundIndex: number;
          turnSequence: number;
        } | null;
        if (
          !payload ||
          persisted.match.phase !== "ROUND_ACTIVE" ||
          !persisted.match.currentRound ||
          persisted.match.currentRound.roundIndex !== payload.roundIndex ||
          persisted.match.currentRound.turnSequence !== payload.turnSequence ||
          persisted.match.currentRound.activePlayerId !== payload.playerId
        ) {
          continue;
        }
        const decision = decideBotAction({
          state: persisted.match,
          playerId: payload.playerId,
          layoutMode: persisted.theme.layoutMode,
        });
        const result =
          decision.action === "bid"
            ? applyBid(
                persisted.match,
                payload.playerId,
                payload.roundIndex,
                decision.amount,
                persisted.theme.layoutMode,
                this.scheduler.now(),
              )
            : applyPass(
                persisted.match,
                payload.playerId,
                payload.roundIndex,
                persisted.theme.layoutMode,
                this.scheduler.now(),
              );
        persisted.match = result.state;
        await this.emitEngineEventsAndSync(persisted, result.events);
      } else if (ev.kind === "RECONNECT_GRACE") {
        const payload = ev.payload as { playerId: string } | null;
        if (!payload) continue;
        const player = persisted.match.players.find(
          (p) => p.id === payload.playerId,
        );
        if (player && !player.connected && player.isHost) {
          player.isHost = false;
          const nextHuman = persisted.match.players.find(
            (p) => p.kind === "human" && p.connected,
          );
          if (nextHuman) {
            nextHuman.isHost = true;
          }
          this.snapshots.save(persisted, this.scheduler.now());
          this.broadcastRoomState(persisted);
        }
      } else if (ev.kind === "ROOM_IDLE_TTL") {
        const anyConnectedHuman = persisted.match.players.some(
          (p) => p.kind === "human" && p.connected,
        );
        if (!anyConnectedHuman && persisted.match.phase === "LOBBY") {
          this.snapshots.clear();
          await this.scheduler.cancelEventsByKind("TURN_TIMEOUT");
          await this.scheduler.cancelEventsByKind("BOT_ACTION");
          await this.scheduler.cancelEventsByKind("RECONNECT_GRACE");
        }
      }
    }

    await this.scheduler.syncNextAlarm();
  }
}
