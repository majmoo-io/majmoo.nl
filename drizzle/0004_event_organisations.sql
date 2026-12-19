CREATE TABLE "event_organisers" (
	"event_key" text NOT NULL,
	"organisation_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"name" text NOT NULL,
	"description" text,
	CONSTRAINT "event_organisers_event_key_organisation_id_pk" PRIMARY KEY("event_key","organisation_id"),
	CONSTRAINT "event_organisers_event_key_position_unique" UNIQUE("event_key","position")
);
--> statement-breakpoint
CREATE TABLE "event_paths" (
	"path" text PRIMARY KEY NOT NULL,
	"event_key" text NOT NULL,
	"position" integer,
	CONSTRAINT "event_paths_event_key_position_unique" UNIQUE("event_key","position")
);
--> statement-breakpoint
CREATE TABLE "organisations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"aliases" text[] DEFAULT '{}' NOT NULL,
	"slug" text NOT NULL,
	"address" text,
	"postal_code" text,
	"city" text,
	"description" text,
	CONSTRAINT "organisations_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE FUNCTION next_organisation_slug(value text) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  base text := coalesce(nullif(event_path_segment(value), ''), 'organisatie');
  candidate text;
  suffix integer := 1;
BEGIN
  IF base IN ('agenda', 'afgelopen', 'api', 'brand', 'flyers') THEN
    base := base || '-organisatie';
  END IF;
  candidate := base;
  WHILE EXISTS (SELECT FROM organisations WHERE slug = candidate) LOOP
    suffix := suffix + 1;
    candidate := base || '-' || suffix;
  END LOOP;
  RETURN candidate;
END
$$;--> statement-breakpoint
-- Preserve the original records, including venue-only entries, outside the active catalog.
ALTER TABLE places RENAME TO legacy_places;--> statement-breakpoint
DO $$
DECLARE
  place record;
BEGIN
  FOR place IN SELECT * FROM legacy_places p
    WHERE organiser OR EXISTS (SELECT FROM events WHERE organiser_id = p.id)
    ORDER BY id
  LOOP
    INSERT INTO organisations (id, name, aliases, slug, address, city, description)
      VALUES (place.id, place.name, place.aliases, next_organisation_slug(place.name),
              place.address, place.city, place.description);
  END LOOP;
END
$$;--> statement-breakpoint
INSERT INTO event_organisers (event_key, organisation_id, position, name, description)
  SELECT e.key, o.id, 0, coalesce(e.organiser_name, o.name), e.organiser_description
  FROM events e JOIN organisations o ON o.id = e.organiser_id;--> statement-breakpoint
INSERT INTO event_paths (path, event_key, position)
  SELECT public_path, key, 0 FROM events;--> statement-breakpoint
DROP FUNCTION next_event_path(text, text, date);--> statement-breakpoint
ALTER TABLE "events" DROP CONSTRAINT "events_public_path_unique";--> statement-breakpoint
ALTER TABLE "events" DROP CONSTRAINT "events_venue_id_places_id_fk";
--> statement-breakpoint
ALTER TABLE "events" DROP CONSTRAINT "events_organiser_id_places_id_fk";
--> statement-breakpoint
ALTER TABLE "events" ALTER COLUMN "address" DROP EXPRESSION;--> statement-breakpoint
ALTER TABLE "events" ALTER COLUMN "city" DROP EXPRESSION;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "recurrence" jsonb;--> statement-breakpoint
ALTER TABLE "events" RENAME COLUMN "venue_name" TO "location_name";--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "postal_code" text;--> statement-breakpoint
ALTER TABLE "event_organisers" ADD CONSTRAINT "event_organisers_event_key_events_key_fk" FOREIGN KEY ("event_key") REFERENCES "public"."events"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_organisers" ADD CONSTRAINT "event_organisers_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_paths" ADD CONSTRAINT "event_paths_event_key_events_key_fk" FOREIGN KEY ("event_key") REFERENCES "public"."events"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" DROP COLUMN "public_path";--> statement-breakpoint
ALTER TABLE "events" DROP COLUMN "venue_id";--> statement-breakpoint
ALTER TABLE "events" DROP COLUMN "venue_address";--> statement-breakpoint
ALTER TABLE "events" DROP COLUMN "venue_city";--> statement-breakpoint
ALTER TABLE "events" DROP COLUMN "address_override";--> statement-breakpoint
ALTER TABLE "events" DROP COLUMN "city_override";--> statement-breakpoint
ALTER TABLE "events" DROP COLUMN "organiser_id";--> statement-breakpoint
ALTER TABLE "events" DROP COLUMN "organiser_name";--> statement-breakpoint
ALTER TABLE "events" DROP COLUMN "organiser_description";
