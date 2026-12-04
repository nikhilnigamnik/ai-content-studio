CREATE TABLE `style_presets` (
	`id` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`brief` text NOT NULL,
	`settings` text NOT NULL,
	`archived_at` integer,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL
);
