import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";

export const themes = sqliteTable("themes", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  titleTr: text("title_tr").notNull(),
  titleEn: text("title_en").notNull(),
  descTr: text("desc_tr").notNull(),
  descEn: text("desc_en").notNull(),
  layoutMode: text("layout_mode", {
    enum: ["scene_slots", "ordered_slots"],
  }).notNull(),
  aspectRatio: text("aspect_ratio").notNull().default("16:9"),
  bgR2Key: text("bg_r2_key").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at").notNull(),
});

export const items = sqliteTable("items", {
  id: text("id").primaryKey(),
  themeId: text("theme_id")
    .notNull()
    .references(() => themes.id, { onDelete: "cascade" }),
  slug: text("slug").notNull(),
  nameTr: text("name_tr").notNull(),
  nameEn: text("name_en").notNull(),
  descTr: text("desc_tr").notNull(),
  descEn: text("desc_en").notNull(),
  baseValue: integer("base_value").notNull(),
  slotKey: text("slot_key"),
  sceneX: real("scene_x").notNull(),
  sceneY: real("scene_y").notNull(),
  sceneW: real("scene_w").notNull(),
  zIndex: integer("z_index").notNull(),
  synergyTagsJson: text("synergy_tags_json").notNull(),
  antiSynergyTagsJson: text("anti_synergy_tags_json").notNull(),
  trapScore: integer("trap_score").notNull().default(0),
  botLinesJson: text("bot_lines_json").notNull(),
  r2Key: text("r2_key").notNull(),
});

export const matches = sqliteTable("matches", {
  id: text("id").primaryKey(),
  roomCode: text("room_code").notNull(),
  themeId: text("theme_id").notNull(),
  lang: text("lang", { enum: ["tr", "en"] }).notNull(),
  budget: integer("budget").notNull(),
  playerCount: integer("player_count").notNull(),
  botCount: integer("bot_count").notNull(),
  resultSnapshotJson: text("result_snapshot_json").notNull(),
  verdictJson: text("verdict_json").notNull(),
  judgeModel: text("judge_model").notNull(),
  durationMs: integer("duration_ms").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const insertThemeSchema = createInsertSchema(themes);
export const selectThemeSchema = createSelectSchema(themes);
export const insertItemSchema = createInsertSchema(items);
export const selectItemSchema = createSelectSchema(items);
export const insertMatchSchema = createInsertSchema(matches);
export const selectMatchSchema = createSelectSchema(matches);

export type ThemeRow = typeof themes.$inferSelect;
export type ItemRow = typeof items.$inferSelect;
export type MatchRow = typeof matches.$inferSelect;
export type NewMatchRow = typeof matches.$inferInsert;
