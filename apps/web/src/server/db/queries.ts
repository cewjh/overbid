import type { BotLines, ItemSpec, ThemeManifest } from "@overbid/game-core";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema.js";

function parseJsonArray(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === "string")
      : [];
  } catch {
    return [];
  }
}

function parseBotLines(raw: string): BotLines {
  const empty: BotLines = {
    onWin: { tr: [], en: [] },
    onOverpay: { tr: [], en: [] },
    onPass: { tr: [], en: [] },
  };
  try {
    const parsed = JSON.parse(raw) as Partial<BotLines>;
    return {
      onWin: parsed.onWin ?? empty.onWin,
      onOverpay: parsed.onOverpay ?? empty.onOverpay,
      onPass: parsed.onPass ?? empty.onPass,
    };
  } catch {
    return empty;
  }
}

function rowToItemSpec(row: schema.ItemRow): ItemSpec {
  return {
    id: row.id,
    slug: row.slug,
    name: { tr: row.nameTr, en: row.nameEn },
    desc: { tr: row.descTr, en: row.descEn },
    baseValue: row.baseValue,
    slotKey: row.slotKey,
    sceneX: row.sceneX,
    sceneY: row.sceneY,
    sceneW: row.sceneW,
    zIndex: row.zIndex,
    synergyTags: parseJsonArray(row.synergyTagsJson),
    antiSynergyTags: parseJsonArray(row.antiSynergyTagsJson),
    trapScore: row.trapScore,
    botLines: parseBotLines(row.botLinesJson),
    r2Key: row.r2Key,
  };
}

function rowToThemeManifest(
  row: schema.ThemeRow,
  itemRows: schema.ItemRow[],
): ThemeManifest {
  return {
    id: row.id,
    slug: row.slug,
    title: { tr: row.titleTr, en: row.titleEn },
    desc: { tr: row.descTr, en: row.descEn },
    layoutMode: row.layoutMode,
    aspectRatio: row.aspectRatio,
    bgR2Key: row.bgR2Key,
    items: itemRows.map(rowToItemSpec),
  };
}

export async function getActiveThemesWithItems(
  d1: D1Database,
): Promise<ThemeManifest[]> {
  const db = drizzle(d1, { schema });
  const themeRows = await db
    .select()
    .from(schema.themes)
    .where(eq(schema.themes.isActive, true));
  if (themeRows.length === 0) return [];

  const allItems = await db.select().from(schema.items);
  const itemsByTheme = new Map<string, schema.ItemRow[]>();
  for (const item of allItems) {
    const bucket = itemsByTheme.get(item.themeId);
    if (bucket) {
      bucket.push(item);
    } else {
      itemsByTheme.set(item.themeId, [item]);
    }
  }

  return themeRows.map((t) =>
    rowToThemeManifest(t, itemsByTheme.get(t.id) ?? []),
  );
}

export async function getThemeManifestBySlug(
  d1: D1Database,
  slug: string,
): Promise<ThemeManifest | null> {
  const db = drizzle(d1, { schema });
  const [themeRow] = await db
    .select()
    .from(schema.themes)
    .where(eq(schema.themes.slug, slug))
    .limit(1);
  if (!themeRow) return null;

  const itemRows = await db
    .select()
    .from(schema.items)
    .where(eq(schema.items.themeId, themeRow.id));

  return rowToThemeManifest(themeRow, itemRows);
}

export async function insertMatchResult(
  d1: D1Database,
  record: schema.NewMatchRow,
): Promise<void> {
  const db = drizzle(d1, { schema });
  await db.insert(schema.matches).values(record);
}

export async function updateMatchSnapshot(
  d1: D1Database,
  matchId: string,
  resultSnapshotJson: string,
): Promise<void> {
  const db = drizzle(d1, { schema });
  await db
    .update(schema.matches)
    .set({ resultSnapshotJson })
    .where(eq(schema.matches.id, matchId));
}

export async function getMatchById(
  d1: D1Database,
  matchId: string,
): Promise<schema.MatchRow | null> {
  const db = drizzle(d1, { schema });
  const [row] = await db
    .select()
    .from(schema.matches)
    .where(eq(schema.matches.id, matchId))
    .limit(1);
  return row ?? null;
}

export async function seedThemeManifest(
  d1: D1Database,
  manifest: ThemeManifest,
  nowMs = Date.now(),
): Promise<void> {
  const db = drizzle(d1, { schema });
  await db
    .insert(schema.themes)
    .values({
      id: manifest.id,
      slug: manifest.slug,
      titleTr: manifest.title.tr,
      titleEn: manifest.title.en,
      descTr: manifest.desc.tr,
      descEn: manifest.desc.en,
      layoutMode: manifest.layoutMode,
      aspectRatio: manifest.aspectRatio,
      bgR2Key: manifest.bgR2Key,
      isActive: true,
      createdAt: nowMs,
    })
    .onConflictDoUpdate({
      target: schema.themes.id,
      set: {
        slug: manifest.slug,
        titleTr: manifest.title.tr,
        titleEn: manifest.title.en,
        descTr: manifest.desc.tr,
        descEn: manifest.desc.en,
        layoutMode: manifest.layoutMode,
        aspectRatio: manifest.aspectRatio,
        bgR2Key: manifest.bgR2Key,
        isActive: true,
      },
    });

  for (const item of manifest.items) {
    await db
      .insert(schema.items)
      .values({
        id: item.id,
        themeId: manifest.id,
        slug: item.slug,
        nameTr: item.name.tr,
        nameEn: item.name.en,
        descTr: item.desc.tr,
        descEn: item.desc.en,
        baseValue: item.baseValue,
        slotKey: item.slotKey,
        sceneX: item.sceneX,
        sceneY: item.sceneY,
        sceneW: item.sceneW,
        zIndex: item.zIndex,
        synergyTagsJson: JSON.stringify(item.synergyTags),
        antiSynergyTagsJson: JSON.stringify(item.antiSynergyTags),
        trapScore: item.trapScore,
        botLinesJson: JSON.stringify(item.botLines),
        r2Key: item.r2Key,
      })
      .onConflictDoUpdate({
        target: schema.items.id,
        set: {
          slug: item.slug,
          nameTr: item.name.tr,
          nameEn: item.name.en,
          descTr: item.desc.tr,
          descEn: item.desc.en,
          baseValue: item.baseValue,
          slotKey: item.slotKey,
          sceneX: item.sceneX,
          sceneY: item.sceneY,
          sceneW: item.sceneW,
          zIndex: item.zIndex,
          synergyTagsJson: JSON.stringify(item.synergyTags),
          antiSynergyTagsJson: JSON.stringify(item.antiSynergyTags),
          trapScore: item.trapScore,
          botLinesJson: JSON.stringify(item.botLines),
          r2Key: item.r2Key,
        },
      });
  }
}
