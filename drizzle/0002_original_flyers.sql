ALTER TABLE "events" ADD COLUMN "flyer_version" uuid;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "flyer_type" text;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_flyer" CHECK (("events"."flyer_version" IS NULL) = ("events"."flyer_type" IS NULL)
    AND "events"."flyer_type" IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf'));