CREATE TABLE "places" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"aliases" text[] DEFAULT '{}' NOT NULL,
	"venue" boolean DEFAULT false NOT NULL,
	"organiser" boolean DEFAULT false NOT NULL,
	"address" text,
	"city" text,
	"description" text,
	CONSTRAINT "places_role" CHECK ("places"."venue" OR "places"."organiser")
);
--> statement-breakpoint
CREATE TABLE "speakers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"aliases" text[] DEFAULT '{}' NOT NULL
);
