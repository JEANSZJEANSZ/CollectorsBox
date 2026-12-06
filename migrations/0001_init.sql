CREATE TABLE `friendships` (
	`user_a` text NOT NULL,
	`user_b` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`user_a`, `user_b`),
	FOREIGN KEY (`user_a`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_b`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `invites` (
	`code` text PRIMARY KEY NOT NULL,
	`created_by` text NOT NULL,
	`used_by` text,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `items` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`item_date` text NOT NULL,
	`month_key` text NOT NULL,
	`kind` text NOT NULL,
	`title` text,
	`note` text,
	`tag` text NOT NULL,
	`is_private` integer DEFAULT false NOT NULL,
	`front_key` text NOT NULL,
	`back_key` text,
	`thumb_key` text NOT NULL,
	`outline` text,
	`width_mm` integer NOT NULL,
	`height_mm` integer NOT NULL,
	`captured_at` integer NOT NULL,
	`captured_day` text NOT NULL,
	`created_at` integer NOT NULL,
	`location` text DEFAULT 'box' NOT NULL,
	`pos_x` real,
	`pos_y` real,
	`pos_z` real,
	`rot` text,
	`layout_updated_at` integer,
	`deleted_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `items_user_month_idx` ON `items` (`user_id`,`month_key`);--> statement-breakpoint
CREATE INDEX `items_user_day_idx` ON `items` (`user_id`,`captured_day`);--> statement-breakpoint
CREATE INDEX `items_user_deleted_idx` ON `items` (`user_id`,`deleted_at`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`google_sub` text NOT NULL,
	`email` text NOT NULL,
	`display_name` text NOT NULL,
	`avatar_url` text,
	`timezone` text DEFAULT 'UTC' NOT NULL,
	`longest_streak` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_google_sub_unique` ON `users` (`google_sub`);