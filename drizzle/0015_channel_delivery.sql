CREATE TABLE "channel_drafts" (
	"event_key" text PRIMARY KEY NOT NULL,
	"revision" integer NOT NULL,
	"excluded" boolean DEFAULT false NOT NULL,
	"history" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"delivery" jsonb DEFAULT '{"status":"idle"}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "channel_worker" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"next_update" bigint DEFAULT 0 NOT NULL,
	"last_update" timestamp with time zone,
	"last_sweep" timestamp with time zone,
	"last_poll" timestamp with time zone,
	"poll_error" boolean DEFAULT false NOT NULL,
	CONSTRAINT "channel_worker_singleton" CHECK ("channel_worker"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE "channel_drafts" ADD CONSTRAINT "channel_drafts_event_key_events_key_fk" FOREIGN KEY ("event_key") REFERENCES "public"."events"("key") ON DELETE no action ON UPDATE no action;