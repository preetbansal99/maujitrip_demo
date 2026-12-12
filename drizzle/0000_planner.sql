CREATE TABLE `preferences` (
	`owner` text PRIMARY KEY NOT NULL,
	`note` text NOT NULL,
	CONSTRAINT "preference_owner_format" CHECK(length("preferences"."owner") = 64),
	CONSTRAINT "notes_limit" CHECK(length("preferences"."note") <= 2000)
);
--> statement-breakpoint
CREATE TABLE `trips` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`created_at` text NOT NULL,
	`fingerprint` text NOT NULL,
	`title` text NOT NULL,
	`snapshot` text NOT NULL,
	CONSTRAINT "trip_id_format" CHECK(length("trips"."id") = 36),
	CONSTRAINT "trip_owner_format" CHECK(length("trips"."owner") = 64),
	CONSTRAINT "trip_json" CHECK(json_valid("trips"."snapshot"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `unique_owner_plan` ON `trips` (`owner`,`fingerprint`);--> statement-breakpoint
CREATE INDEX `trips_by_owner` ON `trips` (`owner`,`created_at`);