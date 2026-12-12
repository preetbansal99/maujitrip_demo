CREATE TABLE `live_ideas_quota` (
	`slot` integer PRIMARY KEY NOT NULL,
	`day` text NOT NULL,
	`owner_hash` text NOT NULL,
	CONSTRAINT "live_ideas_slot" CHECK("live_ideas_quota"."slot" BETWEEN 1 AND 40),
	CONSTRAINT "live_ideas_owner" CHECK(length("live_ideas_quota"."owner_hash") = 64)
);
