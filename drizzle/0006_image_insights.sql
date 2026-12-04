ALTER TABLE `images` ADD `insights` text;--> statement-breakpoint
ALTER TABLE `images` ADD `is_analysing` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `images` ADD `insights_error` text;