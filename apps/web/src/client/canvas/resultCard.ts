import type {
  JudgeVerdict,
  LayoutMode,
  Locale,
  PlayerState,
  RenderedSceneRecord,
} from "@overbid/game-core";
import { resolveAssetUrl } from "../lib/assetUrl.js";
import { listLiveScene25DConfigs } from "../scene25d/registry.js";
import {
  computeConfigPlacements,
  drawLiveScene25DFrame,
} from "../scene25d/renderer.js";
import type { UiTheme } from "../store/useGameStore.js";

interface CanvasPalette {
  bgTop: string;
  bgBottom: string;
  outerBorder: string;
  brand: string;
  headerMeta: string;
  cardFill: string;
  cardBorderWinner: string;
  cardBorderNormal: string;
  viewportFill: string;
  tileFill: string;
  tileBorder: string;
  bgAlpha: number;
  winnerText: string;
  inkText: string;
  mutedText: string;
  scoreText: string;
  footerFill: string;
  footerBorder: string;
  footerLabel: string;
}

const PALETTES: Record<UiTheme, CanvasPalette> = {
  gallery: {
    bgTop: "#F6F4EF",
    bgBottom: "#ECE8DF",
    outerBorder: "rgba(154, 107, 22, 0.45)",
    brand: "#155E4B",
    headerMeta: "#5C5852",
    cardFill: "#FFFFFF",
    cardBorderWinner: "#9A6B16",
    cardBorderNormal: "#DFDBD2",
    viewportFill: "#ECE8DF",
    tileFill: "#E5E1D8",
    tileBorder: "#D2CCC0",
    bgAlpha: 0.18,
    winnerText: "#9A6B16",
    inkText: "#171614",
    mutedText: "#4A4640",
    scoreText: "#155E4B",
    footerFill: "#FFFFFF",
    footerBorder: "#DFDBD2",
    footerLabel: "#9A6B16",
  },
  salon: {
    bgTop: "#121417",
    bgBottom: "#171B21",
    outerBorder: "rgba(212, 168, 83, 0.45)",
    brand: "#D4A853",
    headerMeta: "#9E9A92",
    cardFill: "#1A1E24",
    cardBorderWinner: "#D4A853",
    cardBorderNormal: "rgba(255, 255, 255, 0.12)",
    viewportFill: "#15181E",
    tileFill: "#12151B",
    tileBorder: "rgba(255, 255, 255, 0.08)",
    bgAlpha: 0.24,
    winnerText: "#D4A853",
    inkText: "#F3F1EC",
    mutedText: "#C7C2B8",
    scoreText: "#2FA87A",
    footerFill: "#1A1E24",
    footerBorder: "rgba(255, 255, 255, 0.12)",
    footerLabel: "#D4A853",
  },
};

export function resolvePlaceholders(
  text: string,
  slotMapping: Record<string, string>,
  players: readonly PlayerState[],
): string {
  return text.replace(/\{\{(p[1-6])\}\}/g, (_full, slotId: string) => {
    const playerId = slotMapping[slotId];
    const player = players.find((p) => p.id === playerId);
    return player?.nickname ?? slotId;
  });
}

function loadImageWithCors(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): void {
  const words = text.split(/\s+/);
  let line = "";
  let currentY = y;
  let linesDrawn = 0;

  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;
    const width = ctx.measureText(testLine).width;
    if (width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = word;
      currentY += lineHeight;
      linesDrawn += 1;
      if (linesDrawn >= maxLines - 1) {
        const remaining = words.slice(words.indexOf(word)).join(" ");
        ctx.fillText(remaining.slice(0, 72), x, currentY);
        return;
      }
    } else {
      line = testLine;
    }
  }
  if (line && linesDrawn < maxLines) {
    ctx.fillText(line, x, currentY);
  }
}

export interface RenderResultCardParams {
  roomCode: string;
  themeTitle: string;
  bgR2Key: string;
  layoutMode: LayoutMode;
  locale: Locale;
  players: PlayerState[];
  verdict: JudgeVerdict;
  slotMapping: Record<string, string>;
  renderedScenes?: Record<string, RenderedSceneRecord>;
  uiTheme?: UiTheme;
}

export async function renderResultCardPng(
  params: RenderResultCardParams,
): Promise<Blob> {
  const {
    roomCode,
    themeTitle,
    bgR2Key,
    locale,
    players,
    verdict,
    slotMapping,
    renderedScenes = {},
    uiTheme = "gallery",
  } = params;

  const p = PALETTES[uiTheme] ?? PALETTES.gallery;

  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 760;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("2D canvas context unavailable");
  }

  // Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 1200, 760);
  bgGrad.addColorStop(0, p.bgTop);
  bgGrad.addColorStop(1, p.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1200, 760);

  // Outer editorial frame border
  ctx.strokeStyle = p.outerBorder;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(18, 18, 1164, 724);

  // Masthead
  ctx.fillStyle = p.brand;
  ctx.font = "700 32px 'Playfair Display', Georgia, serif";
  ctx.fillText("OVERBID", 44, 68);

  ctx.fillStyle = p.headerMeta;
  ctx.font = "600 17px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(`${themeTitle}  ·  #${roomCode}`, 220, 66);

  // Top 2 ranked players side-by-side
  const rankedPlayers = verdict.rankings
    .slice()
    .sort((a, b) => a.rank - b.rank)
    .map((r) => {
      const pid = slotMapping[r.slot_id];
      const player = players.find((pl) => pl.id === pid);
      const roast = verdict.contestant_roasts.find(
        (c) => c.slot_id === r.slot_id,
      );
      return { ranking: r, player, roast };
    })
    .filter(
      (
        entry,
      ): entry is {
        ranking: JudgeVerdict["rankings"][number];
        player: PlayerState;
        roast: JudgeVerdict["contestant_roasts"][number] | undefined;
      } => Boolean(entry.player),
    )
    .slice(0, 2);

  // Preload bg + item + live scene + AI scene assets (local same-origin or R2 with crossOrigin="anonymous")
  const liveConfig = listLiveScene25DConfigs().find((cfg) =>
    bgR2Key.includes(cfg.themeSlug),
  );
  const bgImg = await loadImageWithCors(resolveAssetUrl(bgR2Key));
  const itemImageMap = new Map<string, HTMLImageElement>();
  const itemSlugImageMap = new Map<string, HTMLImageElement>();
  const aiSceneImageMap = new Map<string, HTMLImageElement>();
  const uniqueKeys = new Set<string>();
  const slugByKey = new Map<string, string>();
  const sceneKeyBySlug = new Map<string, string>();
  for (const entry of rankedPlayers) {
    const aiRec = renderedScenes[entry.player.id];
    if (aiRec?.status === "ready" && aiRec.r2Key) {
      uniqueKeys.add(aiRec.r2Key);
    }
    for (const owned of entry.player.ownedItems) {
      uniqueKeys.add(owned.item.r2Key);
      slugByKey.set(owned.item.r2Key, owned.item.slug);
      const sceneKey = liveConfig?.items[owned.item.slug]?.sceneR2Key;
      if (sceneKey) {
        uniqueKeys.add(sceneKey);
        sceneKeyBySlug.set(owned.item.slug, sceneKey);
      }
    }
  }
  await Promise.all(
    Array.from(uniqueKeys).map(async (key) => {
      const img = await loadImageWithCors(resolveAssetUrl(key));
      if (!img) return;
      if (key.startsWith("matches/")) {
        aiSceneImageMap.set(key, img);
      } else {
        itemImageMap.set(key, img);
        const slug = slugByKey.get(key);
        if (slug && !sceneKeyBySlug.has(slug)) {
          itemSlugImageMap.set(slug, img);
        }
        for (const [scSlug, scKey] of sceneKeyBySlug.entries()) {
          if (scKey === key) {
            itemSlugImageMap.set(scSlug, img);
          }
        }
      }
    }),
  );

  // Draw side-by-side player cards
  const cardWidth = 534;
  const sceneHeight = 300;
  const startY = 104;

  rankedPlayers.forEach((entry, idx) => {
    const x = 44 + idx * (cardWidth + 44);
    const isWinner = entry.ranking.rank === 1;

    ctx.fillStyle = p.cardFill;
    ctx.fillRect(x, startY, cardWidth, 432);
    ctx.strokeStyle = isWinner ? p.cardBorderWinner : p.cardBorderNormal;
    ctx.lineWidth = isWinner ? 2.5 : 1.5;
    ctx.strokeRect(x, startY, cardWidth, 432);

    // Showcase viewport
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 10, startY + 10, cardWidth - 20, sceneHeight);
    ctx.clip();

    const aiRec = renderedScenes[entry.player.id];
    const aiImg =
      aiRec?.status === "ready" && aiRec.r2Key
        ? aiSceneImageMap.get(aiRec.r2Key)
        : undefined;

    if (aiImg) {
      ctx.drawImage(aiImg, x + 10, startY + 10, cardWidth - 20, sceneHeight);
    } else if (liveConfig) {
      const vpW = cardWidth - 20;
      const vpH = sceneHeight;
      const off = document.createElement("canvas");
      off.width = vpW;
      off.height = vpH;
      const octx = off.getContext("2d");
      if (octx) {
        const entries = entry.player.ownedItems.map((owned, i) => ({
          id: `${owned.item.slug}-${owned.roundIndex}-${i}`,
          slug: owned.item.slug,
        }));
        const placements = computeConfigPlacements(
          entries,
          liveConfig,
          `${roomCode}-${entry.player.id}`,
        );
        drawLiveScene25DFrame({
          ctx: octx,
          width: vpW,
          height: vpH,
          bgImg,
          itemImages: itemSlugImageMap,
          placements,
          config: liveConfig,
        });
        ctx.drawImage(off, x + 10, startY + 10, vpW, vpH);
      }
    } else {
      ctx.fillStyle = p.viewportFill;
      ctx.fillRect(x + 10, startY + 10, cardWidth - 20, sceneHeight);

      if (bgImg) {
        ctx.globalAlpha = p.bgAlpha;
        ctx.drawImage(bgImg, x + 10, startY + 10, cardWidth - 20, sceneHeight);
        ctx.globalAlpha = 1;
      }

      const items = entry.player.ownedItems;
      const cols = Math.min(3, Math.max(1, items.length));
      const rows = Math.max(1, Math.ceil(items.length / cols));
      const pad = 12;
      const innerW = cardWidth - 20 - pad * 2;
      const innerH = sceneHeight - pad * 2;
      const cellW = innerW / cols;
      const cellH = innerH / rows;

      items.forEach((owned, i) => {
        const img = itemImageMap.get(owned.item.r2Key);
        const c = i % cols;
        const r = Math.floor(i / cols);
        const boxX = x + 10 + pad + c * cellW + 4;
        const boxY = startY + 10 + pad + r * cellH + 4;
        const boxW = cellW - 8;
        const boxH = cellH - 8;

        ctx.fillStyle = p.tileFill;
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = p.tileBorder;
        ctx.lineWidth = 1;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        if (!img) return;
        const maxW = boxW - 10;
        const maxH = boxH - 10;
        const ratio = Math.min(
          maxW / Math.max(1, img.width),
          maxH / Math.max(1, img.height),
        );
        const dw = img.width * ratio;
        const dh = img.height * ratio;
        ctx.drawImage(
          img,
          boxX + 5 + (maxW - dw) / 2,
          boxY + 5 + (maxH - dh) / 2,
          dw,
          dh,
        );
      });
    }
    ctx.restore();

    // Player stats & roast excerpt
    const infoY = startY + sceneHeight + 38;
    ctx.fillStyle = isWinner ? p.winnerText : p.inkText;
    ctx.font = "700 22px 'Playfair Display', Georgia, serif";
    ctx.fillText(
      `#${entry.ranking.rank} ${entry.player.nickname}`,
      x + 18,
      infoY,
    );

    ctx.fillStyle = p.scoreText;
    ctx.font = "700 16px 'JetBrains Mono', monospace";
    ctx.fillText(
      `${Math.round(entry.ranking.score_0_to_100)}/100 · $${entry.player.totalSpent} ${locale === "tr" ? "harcandı" : "spent"}`,
      x + 18,
      infoY + 25,
    );

    if (entry.roast) {
      ctx.fillStyle = p.mutedText;
      ctx.font = "500 14px 'Plus Jakarta Sans', sans-serif";
      const cleanRoast = resolvePlaceholders(
        entry.roast.roast,
        slotMapping,
        players,
      );
      wrapText(ctx, cleanRoast, x + 18, infoY + 50, cardWidth - 36, 19, 3);
    }
  });

  // Overall commentary footer
  ctx.fillStyle = p.footerFill;
  ctx.fillRect(44, 560, 1112, 152);
  ctx.strokeStyle = p.footerBorder;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(44, 560, 1112, 152);

  ctx.fillStyle = p.footerLabel;
  ctx.font = "700 13px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(
    locale === "tr" ? "AI JÜRİ KARARI" : "AI ROAST JUDGE VERDICT",
    64,
    588,
  );

  ctx.fillStyle = p.inkText;
  ctx.font = "500 16px 'Plus Jakarta Sans', sans-serif";
  const commentary = resolvePlaceholders(
    verdict.overall_commentary,
    slotMapping,
    players,
  );
  wrapText(ctx, commentary, 64, 618, 1072, 23, 3);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Canvas PNG export failed"));
    }, "image/png");
  });
}
