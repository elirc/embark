CREATE TABLE `reveals` (
	`user_id` text NOT NULL,
	`item_type` text NOT NULL,
	`item_id` text NOT NULL,
	`revealed_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `item_type`, `item_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `activity_days` ADD `items` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `activity_days` ADD `sources` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `review_cards` ADD `lesson_id` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `review_cards` ADD `kind` text DEFAULT 'quiz' NOT NULL;--> statement-breakpoint
ALTER TABLE `review_cards` ADD `last_reviewed_at` integer;--> statement-breakpoint
ALTER TABLE `saved_code` ADD `file_updated_at` text DEFAULT '{}' NOT NULL;