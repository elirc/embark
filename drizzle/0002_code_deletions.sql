CREATE TABLE `code_deletions` (
	`user_id` text NOT NULL,
	`scope` text NOT NULL,
	`scope_id` text NOT NULL,
	`deleted_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `scope`, `scope_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
