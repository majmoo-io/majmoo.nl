ALTER TABLE "events" ADD COLUMN "public_path" text;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_public_path_unique" UNIQUE("public_path");--> statement-breakpoint
-- Fold Latin accents, keep non-Latin letters, and bound the size of the indexed path.
CREATE FUNCTION event_path_segment(value text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT trim(both '-' from left(regexp_replace(
    lower(normalize(regexp_replace(normalize(value, NFD), U&'[\0300-\036f]', '', 'g')) COLLATE pg_c_utf8),
    '[^[:alnum:]]+', '-', 'g'
  ), 100))
$$;--> statement-breakpoint
-- The unique constraint arbitrates concurrent claims. The publisher retries
-- with a fresh snapshot if another event claimed the same path first.
CREATE FUNCTION next_event_path(organiser text, title text, day date) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  org text := event_path_segment(organiser);
  topic text := coalesce(nullif(event_path_segment(title), ''), 'activiteit');
  base text;
  candidate text;
  occurrence integer := 1;
BEGIN
  IF org IN ('agenda', 'afgelopen', 'api', 'brand', 'flyers') THEN
    org := org || '-organisatie';
  ELSIF org IS NULL OR org = '' THEN
    org := 'agenda';
  END IF;
  -- Keep the old UUID namespace exclusively for redirects.
  IF org = 'agenda' AND topic ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN
    topic := 'activiteit-' || topic;
  END IF;

  base := '/' || org || '/' || topic;
  IF NOT EXISTS (SELECT FROM events WHERE public_path = base) THEN
    RETURN base;
  END IF;
  base := base || '-' || to_char(day, 'YYYY-MM-DD');
  candidate := base;
  WHILE EXISTS (SELECT FROM events WHERE public_path = candidate) LOOP
    occurrence := occurrence + 1;
    candidate := base || '-' || occurrence;
  END LOOP;
  RETURN candidate;
END
$$;--> statement-breakpoint
-- The earliest occurrence gets the short path. Reserve withdrawn links too.
DO $$
DECLARE
  listing record;
BEGIN
  FOR listing IN SELECT key, organiser_name, title, date FROM events ORDER BY sort_at, slug LOOP
    UPDATE events SET public_path = next_event_path(listing.organiser_name, listing.title, listing.date)
      WHERE key = listing.key;
  END LOOP;
END
$$;--> statement-breakpoint
ALTER TABLE "events" ALTER COLUMN "public_path" SET NOT NULL;
