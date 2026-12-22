import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import postgres from 'postgres';

for (const populated of [false, true]) {
  test(`migrate ${populated ? 'existing listings' : 'an empty catalog'} without losing links`, async () => {
    expect(process.env.DATABASE_URL).toBe(process.env.TEST_DATABASE_URL);
    const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {} });
    const schema = `migration_${randomUUID().replaceAll('-', '')}`;
    const former = randomUUID(), flyer = randomUUID(), slug = randomUUID();
    try {
      await sql.begin(async db => {
        await db`create schema ${db(schema)}`;
        await db`set local search_path to ${db(schema)}`;
        for (const file of readdirSync('drizzle').filter(f => f.endsWith('.sql')).sort()) {
          const ddl = readFileSync(`drizzle/${file}`, 'utf8').replaceAll('"public".', `"${schema}".`);
          for (const statement of ddl.split('--> statement-breakpoint')) {
            if (statement.trim()) await db.unsafe(statement);
          }
          if (!populated || !file.startsWith('0003_')) continue;
          await db`insert into places (name, venue, organiser) values
            ('Zaal', true, false), ('Centrum', true, true), ('Centrum', false, true)`;
          await db`insert into places (id, name, venue) values (${former}, 'Nieuw', true)`;
          await db`insert into events (key, title, kind, date, sort_at, expires_at, venue_address, venue_city, public_path)
            values ('blank', 'Lezing', 'Lezing', '2027-01-01', now(), now(), '  ', E'\\t', '/agenda/lezing')`;
          await db`insert into events (key, slug, revision, state, title, kind, date, sort_at, expires_at,
            venue_name, venue_address, venue_city, address_override, organiser_id, organiser_name,
            organiser_description, public_path, flyer_version, flyer_type)
            values ('les', ${slug}, 5, 'withdrawn', 'Les', 'Les', '2026-01-01', now(), now(),
            'Zaal', 'Singel 11', 'Leiden', 'Plein 9', ${former}, 'Oud', 'Historisch',
            '/oud/les-2026-01-01', ${flyer}, 'image/png')`;
          await db`with s as (insert into speakers (name) values ('Ali') returning id)
            insert into event_speakers select 'les', id, 0, 'Ali' from s`;
        }
        expect((await db`select to_regclass('organisations')::text as table`)[0].table).toBe('organisations');
        expect(await db`select next_organisation_slug('API') as reserved, next_organisation_slug('!') as empty`)
          .toEqual([{ reserved: 'api-organisatie', empty: 'organisatie' }]);
        if (populated) {
          expect(await db`select address, city from events where key = 'blank'`).toEqual([{ address: null, city: null }]);
          expect((await db`select slug from organisations order by slug`).map(r => r.slug))
            .toEqual(['centrum', 'centrum-2', 'nieuw']);
          const [event] = await db`select e.*, p.path, o.organisation_id, o.name, o.description as snapshot, o.socials,
            s.name as speaker from events e join event_paths p on p.event_key=e.key and p.position=0
            join event_organisers o on o.event_key=e.key and o.position=0 join event_speakers s on s.event_key=e.key`;
          expect(event).toMatchObject({
            key: 'les', slug, revision: 5, state: 'withdrawn', path: '/oud/les-2026-01-01',
            cancelled: false, after_prayer: null, translation_credit: null,
            time_zone: 'Europe/Amsterdam', spoken_languages: null, previously_started: false, livestreams: [], show_organiser: false,
            location_name: 'Zaal', address: 'Plein 9', city: 'Leiden', postal_code: null,
            women_in_person: null, men_in_person: null, online: null,
            organisation_id: former, name: 'Oud', snapshot: 'Historisch', socials: [], speaker: 'Ali', flyer_version: flyer,
          });
        }
        await db`drop schema ${db(schema)} cascade`;
      });
    } finally {
      await sql.end();
    }
  });
}
