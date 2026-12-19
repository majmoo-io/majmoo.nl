import { and, eq, isNotNull, ne, or, sql } from 'drizzle-orm';
import { db, type Transaction } from './db.ts';
import { eventPaths, events } from './schema.ts';

const paths = db.select({ path: eventPaths.path }).from(eventPaths)
  .where(and(eq(eventPaths.eventKey, events.key), isNotNull(eventPaths.position))).orderBy(eventPaths.position);
export const activePaths = sql<string[]>`array${paths}`;

export async function reservePaths(
  tx: Transaction, key: string, prefixes: string[], title: string, date: string,
) {
  // Serialize only allocations, not reads or ordinary edits. Acquire the lock
  // before the snapshot used to check overlapping sets in either order.
  const [row] = await tx.execute<{ base: string }>(sql`
    select pg_advisory_xact_lock(hashtext('majmoo.event-paths')), event_path_segment(${title}) as base`);
  const [current] = await tx.select({ path: eventPaths.path }).from(eventPaths)
    .where(and(eq(eventPaths.eventKey, key), eq(eventPaths.position, 0)));
  const base = row.base || 'activiteit';
  let first = current?.path.split('/')[2] ?? base;
  if (!prefixes.length && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(first)) {
    first = `activiteit-${first}`;
  }
  const roots = prefixes.length ? prefixes : ['agenda'];
  const dated = `${base}-${date}`;
  const taken = await tx.select({ path: eventPaths.path }).from(eventPaths).where(and(
    ne(eventPaths.eventKey, key),
    or(...roots.map(org => or(
      eq(eventPaths.path, `/${org}/${first}`),
      sql`starts_with(${eventPaths.path}, ${`/${org}/${dated}`})`,
    ))),
  ));
  const occupied = new Set(taken.map(r => r.path.split('/')[2]));
  let slug = first;
  for (let n = 1; occupied.has(slug); n++) slug = n === 1 ? dated : `${dated}-${n}`;

  // Free the positions, never the paths. An old link owned by this same
  // event can become active again when its organiser returns.
  await tx.update(eventPaths).set({ position: null })
    .where(and(eq(eventPaths.eventKey, key), isNotNull(eventPaths.position)));
  const active = await tx.insert(eventPaths).values(roots.map((org, position) => ({
    path: `/${org}/${slug}`, eventKey: key, position,
  }))).onConflictDoUpdate({
    target: eventPaths.path, set: { position: sql`excluded.position` }, setWhere: eq(eventPaths.eventKey, key),
  }).returning({ path: eventPaths.path });
  if (active.length !== roots.length) throw new Error('Incomplete event path allocation');
}
