ALTER TABLE "events" ADD COLUMN "cancelled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "after_prayer" text;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "translation_credit" text;