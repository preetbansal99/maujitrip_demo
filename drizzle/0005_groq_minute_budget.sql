CREATE TABLE `groq_minute_usage` (
	`id` integer PRIMARY KEY NOT NULL,
	`reserved_at` integer NOT NULL,
	`token_budget` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `live_ideas_quota` ADD `groq_at` integer;--> statement-breakpoint
ALTER TABLE `live_ideas_quota` ADD `groq_tokens` integer;
--> statement-breakpoint
CREATE TRIGGER `reserve_groq_minute_on_insert`
AFTER INSERT ON `live_ideas_quota` WHEN NEW.groq_at IS NOT NULL
BEGIN
  DELETE FROM groq_minute_usage WHERE reserved_at <= NEW.groq_at - 65000;
  INSERT INTO groq_minute_usage(reserved_at,token_budget) VALUES(NEW.groq_at,NEW.groq_tokens);
END;
--> statement-breakpoint
CREATE TRIGGER `reserve_groq_minute_on_rollover`
AFTER UPDATE OF groq_at ON `live_ideas_quota` WHEN NEW.groq_at IS NOT NULL
BEGIN
  DELETE FROM groq_minute_usage WHERE reserved_at <= NEW.groq_at - 65000;
  INSERT INTO groq_minute_usage(reserved_at,token_budget) VALUES(NEW.groq_at,NEW.groq_tokens);
END;
