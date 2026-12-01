CREATE TABLE `items` (
	`id` text PRIMARY KEY NOT NULL,
	`theme_id` text NOT NULL,
	`slug` text NOT NULL,
	`name_tr` text NOT NULL,
	`name_en` text NOT NULL,
	`desc_tr` text NOT NULL,
	`desc_en` text NOT NULL,
	`base_value` integer NOT NULL,
	`slot_key` text,
	`scene_x` real NOT NULL,
	`scene_y` real NOT NULL,
	`scene_w` real NOT NULL,
	`z_index` integer NOT NULL,
	`synergy_tags_json` text NOT NULL,
	`anti_synergy_tags_json` text NOT NULL,
	`trap_score` integer DEFAULT 0 NOT NULL,
	`bot_lines_json` text NOT NULL,
	`r2_key` text NOT NULL,
	FOREIGN KEY (`theme_id`) REFERENCES `themes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `matches` (
	`id` text PRIMARY KEY NOT NULL,
	`room_code` text NOT NULL,
	`theme_id` text NOT NULL,
	`lang` text NOT NULL,
	`budget` integer NOT NULL,
	`player_count` integer NOT NULL,
	`bot_count` integer NOT NULL,
	`result_snapshot_json` text NOT NULL,
	`verdict_json` text NOT NULL,
	`judge_model` text NOT NULL,
	`duration_ms` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `themes` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`title_tr` text NOT NULL,
	`title_en` text NOT NULL,
	`desc_tr` text NOT NULL,
	`desc_en` text NOT NULL,
	`layout_mode` text NOT NULL,
	`aspect_ratio` text DEFAULT '16:9' NOT NULL,
	`bg_r2_key` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `themes_slug_unique` ON `themes` (`slug`);