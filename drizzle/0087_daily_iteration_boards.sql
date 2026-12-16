CREATE TABLE `daily_iteration_boards` (
	`id` text NOT NULL,
	`owner_id` text NOT NULL,
	`title` text NOT NULL,
	`rows_json` text NOT NULL,
	`days_json` text NOT NULL,
	`version` integer NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`owner_id`, `id`),
	FOREIGN KEY (`owner_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "iteration_title" CHECK(length(trim("daily_iteration_boards"."title")) between 1 and 100),
	CONSTRAINT "iteration_rows" CHECK(json_valid("daily_iteration_boards"."rows_json") and json_array_length("daily_iteration_boards"."rows_json") between 1 and 20),
	CONSTRAINT "iteration_days" CHECK(json_valid("daily_iteration_boards"."days_json") and json_type("daily_iteration_boards"."days_json") = 'object'),
	CONSTRAINT "iteration_version" CHECK("daily_iteration_boards"."version" > 0)
);
--> statement-breakpoint
CREATE TRIGGER backup_revision_daily_iteration_boards_insert AFTER INSERT ON daily_iteration_boards
BEGIN
  UPDATE workspace_backup_state SET revision=revision+1 WHERE owner_id=NEW.owner_id;
END;
--> statement-breakpoint
CREATE TRIGGER backup_revision_daily_iteration_boards_update AFTER UPDATE ON daily_iteration_boards
BEGIN
  UPDATE workspace_backup_state SET revision=revision+1 WHERE owner_id=NEW.owner_id;
END;
--> statement-breakpoint
CREATE TRIGGER backup_revision_daily_iteration_boards_delete AFTER DELETE ON daily_iteration_boards
BEGIN
  UPDATE workspace_backup_state SET revision=revision+1 WHERE owner_id=OLD.owner_id;
END;
