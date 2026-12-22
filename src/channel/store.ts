import type { Sql } from 'postgres';
import { details } from '../server/event-details.ts';
import type { events } from '../server/schema.ts';
import type { Delivery } from './delivery.ts';
import type { History, Listing } from './drafts.ts';

type Entry = { item: Listing; revision: number; history: History; delivery: Delivery; excluded: boolean };
type Row = Parameters<typeof details>[0] & {
  key: string; state: Listing['state']; cancelled: boolean; path: string; revision: number;
  revisedAt: Date; recurrence: typeof events.$inferSelect['recurrence'];
  names: string[]; speakerIds: string[]; hosts: string[];
  observed: number; history: History; delivery: Delivery; excluded: boolean;
};

export type Store = Awaited<ReturnType<typeof openStore>>;
export class Changed extends Error {}

export async function openStore(db: Sql, origin: string) {
  const sql = await db.reserve();
  let ownsLock = false;
  let closed = false;
  function requireOwner() {
    if (!ownsLock || closed) throw new Error('Inactive channel worker');
  }
  return {
    async acquire() {
      if (ownsLock) return true;
      const [row] = await sql`select pg_try_advisory_lock(hashtext(current_schema()), hashtext('majmoo.channel')) as acquired`;
      ownsLock = row.acquired;
      return ownsLock;
    },
    async close() {
      if (closed) return;
      closed = true;
      try {
        if (ownsLock) await sql`select pg_advisory_unlock(hashtext(current_schema()), hashtext('majmoo.channel'))`;
      } finally { sql.release(); }
    },
    async activate() {
      requireOwner();
      // The marker and its excluded keys use one statement snapshot, including on an empty catalogue.
      await sql`with first_run as (
          insert into channel_worker default values on conflict do nothing returning id
        ) insert into channel_drafts (event_key, revision, excluded)
          select key, revision, true from events cross join first_run`;
    },
    async keys() {
      requireOwner();
      await sql`insert into channel_drafts (event_key, revision)
        select key, revision from events e where not exists
          (select from channel_drafts d where d.event_key = e.key) on conflict do nothing`;
      return (await sql`select event_key from channel_drafts where not excluded order by event_key`)
        .map(row => String(row.event_key));
    },
    async load(key: string): Promise<Entry> {
      const [row] = await sql<Row[]>`select e.key, e.state, e.cancelled, e.revision, e.revised_at as "revisedAt",
          e.title, e.kind, e.date::text, e.time_zone as "timeZone", e.start_time as "startTime",
          e.end_time as "endTime", e.end_date::text as "endDate", e.recurrence, null as description,
          e.location_name as "locationName", e.address, e.postal_code as "postalCode", e.city,
          e.women_in_person as "womenInPerson", e.men_in_person as "menInPerson", e.online,
          e.livestreams, e.spoken_languages as "spokenLanguages", e.after_prayer as "afterPrayer",
          e.translation_credit as "translationCredit", p.path,
          array(select name from event_speakers where event_key = e.key order by position) as names,
          array(select speaker_id from event_speakers where event_key = e.key order by position) as "speakerIds",
          array(select name from event_organisers where event_key = e.key order by position) as hosts,
          d.revision as observed, d.history, d.delivery, d.excluded
        from events e join event_paths p on p.event_key = e.key and p.position = 0
        join channel_drafts d on d.event_key = e.key where e.key = ${key}`;
      if (!row) throw new Error('Missing channel listing');
      const item: Listing = {
        key, url: new URL(row.path, origin).href, revision: row.revision, revisedAt: row.revisedAt.getTime(),
        state: row.state, cancelled: row.cancelled, series: row.recurrence ?? undefined, speakerIds: row.speakerIds,
        details: details(row, row.names, row.hosts.map(name => ({ name, description: null }))),
      };
      return { item, revision: row.observed, history: row.history, delivery: row.delivery, excluded: row.excluded };
    },
    async save(entry: Entry, afterRequest = false) {
      requireOwner();
      const { item, history, delivery, excluded } = entry;
      // Guard the decision or reservation against a newer publication. Always retain a returned message ID.
      const result = await sql`update channel_drafts set revision = ${item.revision}, excluded = ${excluded},
          history = ${sql.json(history)}, delivery = ${sql.json(delivery)}
        where event_key = ${item.key} and (${afterRequest} or exists
          (select from events where key = ${item.key} and revision = ${item.revision}))`;
      if (!result.count) throw new Changed();
    },
    async forMessage(messageId: number): Promise<string | undefined> {
      const [row] = await sql`select event_key from channel_drafts where not excluded
        and delivery->>'messageId' = ${String(messageId)}`;
      return row?.event_key;
    },
    async limitedUntil() {
      const [row] = await sql`select max((delivery->>'limitedUntil')::bigint) as until_ms from channel_drafts`;
      return Number(row.until_ms);
    },
    async offset() {
      const [row] = await sql`select case when last_update < now() - interval '6 days'
        then 0 else next_update end as next from channel_worker`;
      return Number(row.next);
    },
    async advance(next: number) {
      requireOwner();
      await sql`update channel_worker set next_update = ${next}, last_update = now()`;
    },
    async polled(failed: boolean) {
      requireOwner();
      await sql`update channel_worker set last_poll = now(), poll_error = ${failed}`;
    },
    async swept() {
      requireOwner();
      await sql`update channel_worker set last_sweep = now()`;
    },
    async status() {
      const [row] = await sql`select last_sweep as "lastSweep", last_poll as "lastPoll", poll_error as "pollError"
        from channel_worker`;
      const attention = await sql`select event_key, delivery->>'status' as status, delivery->>'retryAt' as retry_at
        from channel_drafts where delivery->>'status' not in ('idle','ready') order by event_key`;
      return { active: Boolean(row), ...row, attention };
    },
  };
}
