import type {
  JudgeVerdict,
  LayoutMode,
  Locale,
  PlayerState,
  RenderedSceneRecord,
} from "@overbid/game-core";

const ASSETS_BASE = "https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev";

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
  maxLines = 4,
): number {
  const words = text.split(/\s+/);
  let line = "";
  let currentY = y;
  let linesDrawn = 0;

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      currentY += lineHeight;
      linesDrawn += 1;
      line = word;
      if (linesDrawn >= maxLines - 1) {
        break;
      }
    } else {
      line = candidate;
    }
  }
  if (line && linesDrawn < maxLines) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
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
  } = params;

  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 760;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("2D canvas context unavailable");
  }

  // Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 1200, 760);
  bgGrad.addColorStop(0, "#090B12");
  bgGrad.addColorStop(1, "#161B2E");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1200, 760);

  // Outer gold accent border
  ctx.strokeStyle = "rgba(245, 185, 66, 0.45)";
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 1164, 724);

  // Header
  ctx.fillStyle = "#F5B942";
  ctx.font = "800 34px 'Bricolage Grotesque', sans-serif";
  ctx.fillText("OVERBID", 44, 68);

  ctx.fillStyle = "#CBD5E1";
  ctx.font = "600 18px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(`${themeTitle}  •  #${roomCode}`, 220, 66);

  // Order top 2-3 ranked players
  const rankedPlayers = verdict.rankings
    .slice()
    .sort((a, b) => a.rank - b.rank)
    .map((r) => {
      const pid = slotMapping[r.slot_id];
      const player = players.find((p) => p.id === pid);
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

  // Preload bg + item + AI scene R2 images with crossOrigin="anonymous"
  const bgImg = await loadImageWithCors(`${ASSETS_BASE}/${bgR2Key}`);
  const itemImageMap = new Map<string, HTMLImageElement>();
  const aiSceneImageMap = new Map<string, HTMLImageElement>();
  const uniqueKeys = new Set<string>();
  for (const entry of rankedPlayers) {
    const aiRec = renderedScenes[entry.player.id];
    if (aiRec?.status === "ready" && aiRec.r2Key) {
      uniqueKeys.add(aiRec.r2Key);
    }
    for (const owned of entry.player.ownedItems) {
      uniqueKeys.add(owned.item.r2Key);
    }
  }
  await Promise.all(
    Array.from(uniqueKeys).map(async (key) => {
      const img = await loadImageWithCors(`${ASSETS_BASE}/${key}`);
      if (!img) return;
      if (key.startsWith("matches/")) {
        aiSceneImageMap.set(key, img);
      } else {
        itemImageMap.set(key, img);
      }
    }),
  );

  // Draw side-by-side top 2 player scenes
  const cardWidth = 534;
  const sceneHeight = 300;
  const startY = 104;

  rankedPlayers.forEach((entry, idx) => {
    const x = 44 + idx * (cardWidth + 44);
    const isWinner = entry.ranking.rank === 1;

    ctx.fillStyle = "#121624";
    ctx.fillRect(x, startY, cardWidth, 430);
    ctx.strokeStyle = isWinner ? "#F5B942" : "rgba(255,255,255,0.14)";
    ctx.lineWidth = isWinner ? 3 : 1.5;
    ctx.strokeRect(x, startY, cardWidth, 430);

    // Scene / Showcase viewport
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 8, startY + 8, cardWidth - 16, sceneHeight);
    ctx.clip();

    const aiRec = renderedScenes[entry.player.id];
    const aiImg =
      aiRec?.status === "ready" && aiRec.r2Key
        ? aiSceneImageMap.get(aiRec.r2Key)
        : undefined;

    if (aiImg) {
      ctx.drawImage(aiImg, x + 8, startY + 8, cardWidth - 16, sceneHeight);
    } else {
      if (bgImg) {
        ctx.globalAlpha = 0.25;
        ctx.drawImage(bgImg, x + 8, startY + 8, cardWidth - 16, sceneHeight);
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = "#0D101B";
        ctx.fillRect(x + 8, startY + 8, cardWidth - 16, sceneHeight);
      }

      const items = entry.player.ownedItems;
      const cols = Math.min(3, Math.max(1, items.length));
      const rows = Math.max(1, Math.ceil(items.length / cols));
      const pad = 12;
      const innerW = cardWidth - 16 - pad * 2;
      const innerH = sceneHeight - pad * 2;
      const cellW = innerW / cols;
      const cellH = innerH / rows;

      items.forEach((owned, i) => {
        const img = itemImageMap.get(owned.item.r2Key);
        if (!img) return;
        const c = i % cols;
        const r = Math.floor(i / cols);
        const boxX = x + 8 + pad + c * cellW + 4;
        const boxY = startY + 8 + pad + r * cellH + 4;
        const maxW = cellW - 8;
        const maxH = cellH - 8;
        const ratio = Math.min(
          maxW / Math.max(1, img.width),
          maxH / Math.max(1, img.height),
        );
        const dw = img.width * ratio;
        const dh = img.height * ratio;
        ctx.drawImage(
          img,
          boxX + (maxW - dw) / 2,
          boxY + (maxH - dh) / 2,
          dw,
          dh,
        );
      });
    }
    ctx.restore();

    // Player stats & roast excerpt
    const infoY = startY + sceneHeight + 36;
    ctx.fillStyle = isWinner ? "#F5B942" : "#F8FAFC";
    ctx.font = "800 22px 'Bricolage Grotesque', sans-serif";
    ctx.fillText(
      `#${entry.ranking.rank} ${entry.player.nickname}`,
      x + 16,
      infoY,
    );

    ctx.fillStyle = "#22C55E";
    ctx.font = "700 18px 'JetBrains Mono', monospace";
    ctx.fillText(
      `${Math.round(entry.ranking.score_0_to_100)}/100 • $${entry.player.totalSpent} ${locale === "tr" ? "harcandı" : "spent"}`,
      x + 16,
      infoY + 26,
    );

    if (entry.roast) {
      ctx.fillStyle = "#CBD5E1";
      ctx.font = "500 14px 'Plus Jakarta Sans', sans-serif";
      const cleanRoast = resolvePlaceholders(
        entry.roast.roast,
        slotMapping,
        players,
      );
      wrapText(ctx, cleanRoast, x + 16, infoY + 52, cardWidth - 32, 19, 3);
    }
  });

  // Overall commentary footer
  ctx.fillStyle = "#121624";
  ctx.fillRect(44, 560, 1112, 152);
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(44, 560, 1112, 152);

  ctx.fillStyle = "#F5B942";
  ctx.font = "700 14px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(
    locale === "tr" ? "AI JÜRİ KARARI" : "AI ROAST JUDGE VERDICT",
    64,
    590,
  );

  ctx.fillStyle = "#F8FAFC";
  ctx.font = "500 17px 'Plus Jakarta Sans', sans-serif";
  const commentary = resolvePlaceholders(
    verdict.overall_commentary,
    slotMapping,
    players,
  );
  wrapText(ctx, commentary, 64, 620, 1072, 24, 3);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Canvas PNG export failed"));
    }, "image/png");
  });
}
