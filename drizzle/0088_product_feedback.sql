CREATE TABLE `product_feedback` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL REFERENCES `users`(`id`) ON DELETE CASCADE,
    `request_id` text NOT NULL,
    `category` text NOT NULL,
    `message` text NOT NULL,
    `status` text NOT NULL,
    `history_json` text NOT NULL,
    `version` integer NOT NULL,
    `read_version` integer NOT NULL,
    `created_at` text NOT NULL,
    `updated_at` text NOT NULL,
    CHECK (category IN ('pilot','idea','issue','question')),
    CHECK (length(trim(message)) BETWEEN 1 AND 2000),
    CHECK (status IN ('open','replied','reopened','resolved')),
    CHECK (json_valid(history_json) AND json_type(history_json) = 'array'),
    CHECK (version = json_array_length(history_json) + 1 AND read_version BETWEEN 1 AND version)
);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_product_feedback_request ON product_feedback(user_id, request_id);
--> statement-breakpoint
CREATE INDEX idx_product_feedback_user ON product_feedback(user_id, updated_at, id);
--> statement-breakpoint
CREATE INDEX idx_product_feedback_status ON product_feedback(status, updated_at, id);
