ALTER TABLE `live_ideas_quota` ADD `request_hash` text;--> statement-breakpoint
CREATE UNIQUE INDEX `unique_live_turn` ON `live_ideas_quota` (`day`,`request_hash`);