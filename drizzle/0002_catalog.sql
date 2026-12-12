CREATE TABLE `catalog_active` (
	`id` integer PRIMARY KEY NOT NULL,
	`edition` text NOT NULL,
	FOREIGN KEY (`edition`) REFERENCES `catalog_editions`(`digest`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "catalog_single_edition" CHECK("catalog_active"."id"=1)
);
--> statement-breakpoint
CREATE TABLE `catalog_editions` (
	`digest` text PRIMARY KEY NOT NULL,
	`captured_at` text NOT NULL,
	`loaded_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "catalog_digest_length" CHECK(length("catalog_editions"."digest") = 64)
);
--> statement-breakpoint
CREATE TABLE `catalog_info` (
	`edition` text NOT NULL,
	`id` integer NOT NULL,
	`source_id` integer NOT NULL,
	`section` text NOT NULL,
	`slug` text NOT NULL,
	`category` text,
	`heading` text NOT NULL,
	`body` text,
	PRIMARY KEY(`edition`, `id`),
	FOREIGN KEY (`edition`,`source_id`) REFERENCES `catalog_sources`(`edition`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `catalog_sections` ON `catalog_info` (`edition`,`section`,`slug`);--> statement-breakpoint
CREATE TABLE `catalog_item_details` (
	`edition` text NOT NULL,
	`item_id` integer NOT NULL,
	`field` text NOT NULL,
	`position` integer NOT NULL,
	`value` text NOT NULL,
	PRIMARY KEY(`edition`, `item_id`, `field`, `position`),
	FOREIGN KEY (`edition`,`item_id`) REFERENCES `catalog_items`(`edition`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "catalog_position" CHECK("catalog_item_details"."position">=0)
);
--> statement-breakpoint
CREATE INDEX `catalog_facets` ON `catalog_item_details` (`edition`,`field`,`value`,`item_id`);--> statement-breakpoint
CREATE TABLE `catalog_items` (
	`edition` text NOT NULL,
	`id` integer NOT NULL,
	`source_id` integer NOT NULL,
	`kind` text NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`destination` text,
	`city` text,
	`country` text,
	`domestic` integer,
	`origin` text,
	`origin_code` text,
	`destination_code` text,
	`days` integer,
	`nights` integer,
	`amount_paise` integer,
	`list_price_paise` integer,
	`two_adult_total_paise` integer,
	`min_travellers` integer,
	`max_travellers` integer,
	`hotel_stars` integer,
	`meal_plan` text,
	`price_basis` text,
	`tax_note` text,
	`summary` text,
	`status` text,
	`detail_url` text,
	`listing_url` text,
	`source_section` text,
	`note` text,
	`category` text,
	`code` text,
	`expires_on` text,
	`display_count` integer,
	PRIMARY KEY(`edition`, `id`),
	FOREIGN KEY (`edition`,`source_id`) REFERENCES `catalog_sources`(`edition`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "catalog_kind" CHECK("catalog_items"."kind" IN ('packages','hotels','flights','buses','activities','destinations','offers','searchForms','categories')),
	CONSTRAINT "catalog_domestic" CHECK("catalog_items"."domestic" IN (0,1)),
	CONSTRAINT "catalog_duration" CHECK("catalog_items"."days" > 0 AND "catalog_items"."nights" >= 0),
	CONSTRAINT "catalog_price" CHECK("catalog_items"."amount_paise" >= 0 AND "catalog_items"."list_price_paise" >= 0 AND "catalog_items"."two_adult_total_paise" >= 0),
	CONSTRAINT "catalog_party" CHECK("catalog_items"."min_travellers">0 AND "catalog_items"."max_travellers">0 AND "catalog_items"."min_travellers" <= "catalog_items"."max_travellers"),
	CONSTRAINT "catalog_stars" CHECK("catalog_items"."hotel_stars" BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `catalog_kind_slug` ON `catalog_items` (`edition`,`kind`,`slug`);--> statement-breakpoint
CREATE INDEX `catalog_kind_place` ON `catalog_items` (`edition`,`kind`,`destination`,`id`);--> statement-breakpoint
CREATE TABLE `catalog_itinerary` (
	`edition` text NOT NULL,
	`item_id` integer NOT NULL,
	`day` integer NOT NULL,
	`title` text,
	`description` text,
	`place` text,
	`hotel` text,
	`meal_codes` text,
	PRIMARY KEY(`edition`, `item_id`, `day`),
	FOREIGN KEY (`edition`,`item_id`) REFERENCES `catalog_items`(`edition`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "catalog_day_number" CHECK("catalog_itinerary"."day">0)
);
--> statement-breakpoint
CREATE TABLE `catalog_sources` (
	`edition` text NOT NULL,
	`id` integer NOT NULL,
	`url` text NOT NULL,
	PRIMARY KEY(`edition`, `id`),
	FOREIGN KEY (`edition`) REFERENCES `catalog_editions`(`digest`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `catalog_unique_url` ON `catalog_sources` (`edition`,`url`);