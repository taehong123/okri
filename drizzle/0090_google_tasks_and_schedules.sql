CREATE TABLE `google_task_links` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`user_id` text NOT NULL,
	`item_id` text NOT NULL,
	`task_list_id` text NOT NULL,
	`google_task_id` text NOT NULL,
	`web_view_link` text DEFAULT '' NOT NULL,
	`synced_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_google_task_links_item` ON `google_task_links` (`owner_id`,`user_id`,`item_id`);
--> statement-breakpoint
CREATE INDEX `idx_google_task_links_owner` ON `google_task_links` (`owner_id`);
--> statement-breakpoint
CREATE TABLE `google_calendar_schedules` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`user_id` text NOT NULL,
	`client_request_id` text NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`starts_at` text NOT NULL,
	`ends_at` text NOT NULL,
	`timezone` text NOT NULL,
	`location` text DEFAULT '' NOT NULL,
	`calendar_id` text DEFAULT 'primary' NOT NULL,
	`google_event_id` text NOT NULL,
	`html_link` text DEFAULT '' NOT NULL,
	`source` text DEFAULT 'web' NOT NULL,
	`synced_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_google_calendar_schedules_request` ON `google_calendar_schedules` (`owner_id`,`user_id`,`client_request_id`);
--> statement-breakpoint
CREATE INDEX `idx_google_calendar_schedules_owner_start` ON `google_calendar_schedules` (`owner_id`,`starts_at`);
