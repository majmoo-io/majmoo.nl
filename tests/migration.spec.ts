import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import postgres from 'postgres';

type Query = postgres.TransactionSql;

// Paths as the old function wrote them: non-Latin letters, dotless i and modifier letters survived.
const uuidTitle = randomUUID();

async function insertUnsafePaths(db: Query) {
  const events: [string, string, string | null][] = [
    ['dalil', 'Dalil al-Talib', '/dr-mesut-suzen-hocamızın-dersleri/dalil-al-talib'],
    ['hervorming', 'De kenmerken van hervorming bij Ahl as-Sunnah wal-Jamaʿah',
      '/masjid-al-mukaram/de-kenmerken-van-hervorming-bij-ahl-as-sunnah-wal-jamaʿah'],
    ['fundamenten', 'De 6 fundamenten', '/dawahnl/de-6-fundamenten'],
    ['bezet', 'Kenmerken', '/masjid-al-mukaram/kenmerken-jama-ah'],
    ['verhuis', 'Kenmerken jamaʿah', '/masjid-al-mukaram/kenmerken-jamaʿah'],
    ['arabisch', 'الدرس', '/dawahnl/الدرس'],
  ];
  const [org] = await db`insert into organisations (name, slug) values
    ('Dr. Mesut Süzen Hocamızın Dersleri', 'dr-mesut-suzen-hocamızın-dersleri') returning id`;
  for (const [key, title, path] of events) {
    await db`insert into events (key, title, kind, date, sort_at, expires_at)
      values (${key}, ${title}, 'Les', '2027-02-03', now(), now())`;
    await db`insert into event_paths (path, event_key, position) values (${path as string}, ${key}, 0)`;
  }
  await db`insert into event_organisers (event_key, organisation_id, position, name)
    values ('dalil', ${org.id}, 0, 'Dr. Mesut Süzen Hocamızın Dersleri')`;
  // The bare UUID namespace under /agenda stays reserved for legacy redirects.
  await db`insert into events (key, title, kind, date, sort_at, expires_at)
    values ('uuidtitel', 'Titel', 'Les', '2027-02-03', now(), now())`;
  await db`insert into event_paths (path, event_key, position)
    values (${`/agenda/ʿ${uuidTitle}`}, 'uuidtitel', 0)`;
  // The shared /agenda namespace is not an organiser and keeps its name.
  await db`insert into events (key, title, kind, date, sort_at, expires_at)
    values ('agendaar', 'Zonder organisator', 'Les', '2027-02-03', now(), now())`;
  await db`insert into event_paths (path, event_key, position) values ('/agenda/الدرس', 'agendaar', 0)`;
  // One event listed under two unsafe organisers keeps both positions.
  await db`insert into organisations (name, slug) values ('Centrum ı', 'centrum-ı'), ('Centrum ø', 'centrum-ø')`;
  await db`insert into events (key, title, kind, date, sort_at, expires_at)
    values ('tweeling', 'Tweeling', 'Les', '2027-02-03', now(), now())`;
  await db`insert into event_paths (path, event_key, position) values
    ('/centrum-ı/tweeling-ʿles', 'tweeling', 0), ('/centrum-ø/tweeling-ʿles', 'tweeling', 1)`;
  // A retired address keeps pointing at the event and must stay untouched.
  await db`insert into event_paths (path, event_key, position) values ('/oud-ı/dalil', 'dalil', null)`;
}

async function expectAsciiFunction(db: Query) {
  expect(await db`select event_path_segment('Dalil ı İstanbul ʿAmr ß Øl Łódź الدرس') as v`)
    .toEqual([{ v: 'dalil-i-istanbul-amr-ss-ol-lodz' }]);
  expect(await db`select event_path_segment('الدرس') as v`).toEqual([{ v: '' }]);
  expect(await db`select event_path_segment('Æon Œuvre Đà') as v`).toEqual([{ v: 'aeon-oeuvre-da' }]);
}

async function expectReAddressed(db: Query) {
  // organiser and event re-addressed, old paths kept as history
  expect(await db`select slug from organisations where name like 'Dr. Mesut%'`)
    .toEqual([{ slug: 'dr-mesut-suzen-hocamizin-dersleri' }]);
  expect(await db`select path, position from event_paths order by path`).toEqual(expect.arrayContaining([
    { path: '/dr-mesut-suzen-hocamizin-dersleri/dalil-al-talib', position: 0 },
    { path: '/dr-mesut-suzen-hocamızın-dersleri/dalil-al-talib', position: null },
    { path: '/masjid-al-mukaram/de-kenmerken-van-hervorming-bij-ahl-as-sunnah-wal-jama-ah', position: 0 },
    { path: '/masjid-al-mukaram/de-kenmerken-van-hervorming-bij-ahl-as-sunnah-wal-jamaʿah', position: null },
    { path: '/dawahnl/de-6-fundamenten', position: 0 },
    { path: '/oud-ı/dalil', position: null },
    // an existing address is never taken over
    { path: '/masjid-al-mukaram/kenmerken-jama-ah', position: 0 },
    { path: '/masjid-al-mukaram/kenmerken-jama-ah-2', position: 0 },
    { path: '/masjid-al-mukaram/kenmerken-jamaʿah', position: null },
    // a title without Latin letters falls back to the dated activity name
    { path: '/dawahnl/activiteit-2027-02-03', position: 0 },
    { path: '/dawahnl/الدرس', position: null },
    // both active paths of one event are moved and keep their positions
    { path: '/agenda/activiteit-2027-02-03', position: 0 },
    { path: '/agenda/الدرس', position: null },
    { path: `/agenda/activiteit-${uuidTitle}`, position: 0 },
    { path: `/agenda/ʿ${uuidTitle}`, position: null },
    { path: '/centrum-i/tweeling-les', position: 0 },
    { path: '/centrum-o/tweeling-les', position: 1 },
    { path: '/centrum-ı/tweeling-ʿles', position: null },
    { path: '/centrum-ø/tweeling-ʿles', position: null },
  ]));
  expect(await db`select path, position from event_paths where event_key = 'tweeling' and position is not null order by position`)
    .toEqual([{ path: '/centrum-i/tweeling-les', position: 0 }, { path: '/centrum-o/tweeling-les', position: 1 }]);
  expect(await db`select count(*)::int as n from event_paths where position is not null and path !~ '^/[a-z0-9-]+/[a-z0-9-]+$'`)
    .toEqual([{ n: 0 }]);
  expect(await db`select count(*)::int as n from organisations where slug !~ '^[a-z0-9-]+$'`).toEqual([{ n: 0 }]);
}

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
          if (populated && file.startsWith('0015_')) await insertUnsafePaths(db);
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
            .toEqual(['centrum', 'centrum-2', 'centrum-i', 'centrum-o', 'dr-mesut-suzen-hocamizin-dersleri', 'nieuw']);
          const [event] = await db`select e.*, p.path, o.organisation_id, o.name, o.description as snapshot, o.socials,
            s.name as speaker from events e join event_paths p on p.event_key=e.key and p.position=0
            join event_organisers o on o.event_key=e.key and o.position=0 join event_speakers s on s.event_key=e.key where e.key = 'les'`;
          expect(event).toMatchObject({
            key: 'les', slug, revision: 5, state: 'withdrawn', path: '/oud/les-2026-01-01',
            cancelled: false, after_prayer: null, translation_credit: null,
            time_zone: 'Europe/Amsterdam', spoken_languages: null, previously_started: false, livestreams: [], show_organiser: false,
            location_name: 'Zaal', address: 'Plein 9', city: 'Leiden', postal_code: null,
            women_in_person: null, men_in_person: null, online: null,
            organisation_id: former, name: 'Oud', snapshot: 'Historisch', socials: [], speaker: 'Ali', flyer_version: flyer,
          });
        }
        await expectAsciiFunction(db);
        if (populated) await expectReAddressed(db);
        await db`drop schema ${db(schema)} cascade`;
      });
    } finally {
      await sql.end();
    }
  });
}
