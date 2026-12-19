ALTER TABLE "event_organisers" ADD COLUMN "socials" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "organisations" ADD COLUMN "socials" jsonb DEFAULT '[]'::jsonb NOT NULL;