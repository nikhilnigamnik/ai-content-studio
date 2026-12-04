CREATE TABLE `event_packs` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`preset_id` text NOT NULL,
	`music_track_id` text,
	`format_ids` text NOT NULL,
	`instructions` text,
	`start_date` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`music_track_id`) REFERENCES `music_tracks`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `events` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL
);
--> statement-breakpoint
ALTER TABLE `edits` ADD `event_id` text REFERENCES events(id) ON DELETE cascade;--> statement-breakpoint
ALTER TABLE `edits` ADD `pack_id` text REFERENCES event_packs(id) ON DELETE set null;--> statement-breakpoint
ALTER TABLE `media_assets` ADD `recorded_at` integer;--> statement-breakpoint
ALTER TABLE `media_assets` ADD `event_id` text REFERENCES events(id) ON DELETE set null;