-- Public addresses must survive link previews and chat apps, so keep them to
-- [a-z0-9-]. Fold the letters Unicode does not decompose, drop everything else.
-- The explicit collation keeps lower() independent of the database locale.
CREATE OR REPLACE FUNCTION event_path_segment(value text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT trim(both '-' from left(regexp_replace(
    replace(replace(replace(replace(replace(replace(replace(
      lower(regexp_replace(normalize(value, NFD), U&'[\0300-\036f]', '', 'g') COLLATE pg_c_utf8),
      'ı', 'i'), 'ß', 'ss'), 'ø', 'o'), 'ł', 'l'), 'đ', 'd'), 'æ', 'ae'), 'œ', 'oe'),
    '[^a-z0-9]+', '-', 'g'
  ), 100))
$$;--> statement-breakpoint
-- Move existing non-compliant addresses. Old paths stay as history (position
-- null) so published links keep redirecting; safe addresses are never touched.
DO $$
DECLARE
  organisation record;
  address record;
  current_event text;
  renamed jsonb := '{}';
  first_segment text;
  base text;
  segment text;
  candidate text;
  chosen jsonb;
  attempt integer;
BEGIN
  -- Same lock as reservePaths, so a concurrent publication cannot claim a path mid-move.
  PERFORM pg_advisory_xact_lock(hashtext('majmoo.event-paths'));

  FOR organisation IN SELECT id, slug, name FROM organisations
    WHERE slug !~ '^[a-z0-9-]+$' ORDER BY id
  LOOP
    UPDATE organisations SET slug = next_organisation_slug(organisation.name)
      WHERE id = organisation.id RETURNING slug INTO first_segment;
    renamed := renamed || jsonb_build_object(organisation.slug, first_segment);
  END LOOP;

  FOR address IN SELECT p.path, p.event_key, p.position, e.date
    FROM event_paths p JOIN events e ON e.key = p.event_key
    WHERE p.position IS NOT NULL AND p.path !~ '^/[a-z0-9-]+/[a-z0-9-]+$'
    ORDER BY p.event_key, p.position
  LOOP
    IF address.event_key IS DISTINCT FROM current_event THEN
      chosen := '{}';
    END IF;
    current_event := address.event_key;

    first_segment := split_part(address.path, '/', 2);
    IF renamed ? first_segment THEN
      first_segment := renamed ->> first_segment;
    ELSIF first_segment <> 'agenda' THEN
      -- /agenda is the shared namespace of events without an organiser.
      first_segment := coalesce(nullif(event_path_segment(first_segment), ''), 'organisatie');
      IF first_segment IN ('agenda', 'afgelopen', 'api', 'brand', 'flyers') THEN
        first_segment := first_segment || '-organisatie';
      END IF;
    END IF;

    base := nullif(event_path_segment(split_part(address.path, '/', 3)), '');
    IF base IS NULL THEN
      base := 'activiteit-' || to_char(address.date, 'YYYY-MM-DD');
    ELSIF first_segment = 'agenda' AND base ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN
      -- Bare UUIDs under /agenda are reserved for legacy redirects.
      base := 'activiteit-' || base;
    END IF;

    -- Positions of one event keep the same name when their organisers allow it.
    segment := coalesce(chosen ->> base, base);
    attempt := 1;
    LOOP
      candidate := '/' || first_segment || '/' || segment;
      EXIT WHEN NOT EXISTS (SELECT FROM event_paths WHERE path = candidate);
      attempt := attempt + 1;
      segment := base || '-' || attempt;
    END LOOP;
    chosen := chosen || jsonb_build_object(base, segment);

    UPDATE event_paths SET position = NULL WHERE path = address.path;
    INSERT INTO event_paths (path, event_key, position)
      VALUES (candidate, address.event_key, address.position);
  END LOOP;
END
$$;
