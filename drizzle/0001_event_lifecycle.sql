CREATE TABLE "event_speakers" (
	"event_key" text NOT NULL,
	"speaker_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "event_speakers_event_key_speaker_id_pk" PRIMARY KEY("event_key","speaker_id"),
	CONSTRAINT "event_speakers_event_key_position_unique" UNIQUE("event_key","position")
);
--> statement-breakpoint
CREATE TABLE "events" (
	"key" text PRIMARY KEY NOT NULL,
	"slug" uuid DEFAULT gen_random_uuid() NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"state" text DEFAULT 'published' NOT NULL,
	"title" text NOT NULL,
	"kind" text NOT NULL,
	"description" text,
	"date" date NOT NULL,
	"start_time" text,
	"end_date" date,
	"end_time" text,
	"sort_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"venue_id" uuid,
	"venue_name" text,
	"venue_address" text,
	"venue_city" text,
	"address_override" text,
	"city_override" text,
	"address" text GENERATED ALWAYS AS (coalesce(address_override, venue_address)) STORED,
	"city" text GENERATED ALWAYS AS (coalesce(city_override, venue_city)) STORED,
	"organiser_id" uuid,
	"organiser_name" text,
	"organiser_description" text,
	CONSTRAINT "events_slug_unique" UNIQUE("slug"),
	CONSTRAINT "events_state" CHECK ("events"."state" IN ('published', 'withdrawn')),
	CONSTRAINT "events_kind" CHECK ("events"."kind" IN ('Les', 'Lezing'))
);
--> statement-breakpoint
ALTER TABLE "event_speakers" ADD CONSTRAINT "event_speakers_event_key_events_key_fk" FOREIGN KEY ("event_key") REFERENCES "public"."events"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_speakers" ADD CONSTRAINT "event_speakers_speaker_id_speakers_id_fk" FOREIGN KEY ("speaker_id") REFERENCES "public"."speakers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_venue_id_places_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."places"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_organiser_id_places_id_fk" FOREIGN KEY ("organiser_id") REFERENCES "public"."places"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "events_sort_at" ON "events" USING btree ("sort_at");--> statement-breakpoint
CREATE INDEX "events_expires_at" ON "events" USING btree ("expires_at");