CREATE TABLE `attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`problem_id` text NOT NULL,
	`problem_type` text NOT NULL,
	`prompt` text NOT NULL,
	`expected_display` text NOT NULL,
	`user_input` text NOT NULL,
	`result` text NOT NULL,
	`time_ms` integer NOT NULL,
	`answered_at` integer NOT NULL,
	`local_date` text NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `attempts_session_answered_idx` ON `attempts` (`session_id`,`answered_at`);--> statement-breakpoint
CREATE INDEX `attempts_local_date_idx` ON `attempts` (`local_date`);--> statement-breakpoint
CREATE INDEX `attempts_answered_at_idx` ON `attempts` (`answered_at`);--> statement-breakpoint
CREATE INDEX `attempts_problem_id_idx` ON `attempts` (`problem_id`);--> statement-breakpoint
CREATE INDEX `attempts_result_idx` ON `attempts` (`result`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`started_at` integer NOT NULL,
	`ended_at` integer,
	`category` text NOT NULL,
	`levels` text NOT NULL,
	`mode` text NOT NULL,
	`target_count` integer,
	`time_limit_ms` integer,
	`status` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `sessions_status_started_idx` ON `sessions` (`status`,`started_at`);--> statement-breakpoint
CREATE INDEX `sessions_started_idx` ON `sessions` (`started_at`);--> statement-breakpoint
CREATE INDEX `sessions_category_idx` ON `sessions` (`category`);