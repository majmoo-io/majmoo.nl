import { and, arrayContains, eq, exists, gt, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { CalendarEntry } from '../catalog/calendar.ts';
import { languageCode, languageName } from '../catalog/languages.ts';
import {
  occurrences, onDate, seriesInfo, subscriptionOccurrences, type Details, type Occurrence, type Rule,
} from '../catalog/recurrence.ts';
import { dutchSchedule, dutchZone, formatDay, shiftsDutchDay, type DisplaySchedule } from '../catalog/schedule.ts';
import { db } from './db.ts';
import { details } from './event-details.ts';
import { activePaths } from './event-paths.ts';
import { eventOrganisers, eventPaths, events, eventSpeakers } from './schema.ts';

type DisplayOccurrence = Occurrence & { display: DisplaySchedule };

export type PublicEvent = Details & {
  slug: string;
  publicPath: string;
  sortAt: number;
  expiresAt: Date;
  display: DisplaySchedule;
  showOrganiser: boolean;
  repetition?: string;
  originalDate?: string;
  following?: DisplayOccurrence[];
  message?: string;
  flyerUrl?: string;
  flyerType?: string;
};

export function flyerUrl(slug: string, version: string) {
  return `/flyers/${slug}/${version}`;
}

const published = eq(events.state, 'published');
const sameEvent = eq(eventSpeakers.eventKey, events.key);

function listings() {
  const names = db.select({ name: eventSpeakers.name }).from(eventSpeakers)
    .where(sameEvent).orderBy(eventSpeakers.position);
  return db.select({
    slug: events.slug, revision: events.revision, revisedAt: events.revisedAt, paths: activePaths,
    expiresAt: events.expiresAt, sortAt: events.sortAt,
    title: events.title, kind: events.kind, description: events.description,
    showOrganiser: events.showOrganiser,
    date: events.date, timeZone: events.timeZone, startTime: events.startTime,
    endDate: events.endDate, endTime: events.endTime,
    locationName: events.locationName, address: events.address, postalCode: events.postalCode, city: events.city,
    womenInPerson: events.womenInPerson, menInPerson: events.menInPerson, online: events.online,
    livestreams: events.livestreams,
    spokenLanguages: events.spokenLanguages,
    recurrence: events.recurrence,
    organisers: sql<Details['organisers']>`coalesce((select jsonb_agg(
      jsonb_build_object('name', ${eventOrganisers.name}, 'description', ${eventOrganisers.description},
        'socials', ${eventOrganisers.socials})
      order by ${eventOrganisers.position}) from ${eventOrganisers}
      where ${eventOrganisers.eventKey} = ${events.key}), '[]'::jsonb)`,
    flyerVersion: events.flyerVersion, flyerType: events.flyerType,
    speakers: sql<string[]>`array${names}`,
  }).from(events);
}

type Listing = Awaited<ReturnType<typeof listings>>[number];

function repetition(rule: Rule, row: Listing, dates: DisplayOccurrence[]) {
  if (rule.frequency === 'daily') return 'Dagelijks';
  const cadence = { weekly: 'Wekelijks', biweekly: 'Om de week', monthly: 'Maandelijks' }[rule.frequency];
  // A move doesn't redefine the weekly pattern. When the regular lessons
  // straddle two Dutch weekdays, only promise the cadence.
  const label = (day: string) => rule.frequency === 'monthly'
    ? `de ${Number(day.slice(-2))}e` : formatDay(day).split(' ')[0].toLowerCase();
  if (row.timeZone === dutchZone) return `${cadence} op ${label(row.date)}`;
  const regular = dates.filter(item => item.originalDate === item.date && item.timeZone === row.timeZone &&
    item.startTime === (row.startTime ?? undefined) && (item.startTime || item.endTime === (row.endTime ?? undefined)));
  const first = regular[0];
  if (!first) return cadence;
  const day = label(first.display.date);
  if (regular.some(item => label(item.display.date) !== day)) return cadence;
  if (dates.length === 4) {
    const instant = first.startTime ? first.sortAt : first.endTime ? first.expiresAt : undefined;
    if (instant !== undefined && shiftsDutchDay(row.timeZone, instant)) return cadence;
    if (rule.frequency === 'monthly' && first.date !== first.display.date) return cadence;
  }
  return `${cadence} op ${day}`;
}

function identity(row: Pick<Listing, 'slug' | 'paths' | 'flyerVersion' | 'flyerType'>) {
  return {
    slug: row.slug, publicPath: row.paths[0],
    flyerUrl: row.flyerVersion ? flyerUrl(row.slug, row.flyerVersion) : undefined,
    flyerType: row.flyerType ?? undefined,
  };
}

function forReader(item: Occurrence): DisplayOccurrence {
  return { ...item, display: dutchSchedule(item, item.sortAt, item.expiresAt) };
}

function publicEvent(row: Listing, dates: Occurrence[] = [], archived = false): PublicEvent {
  const base = identity(row);
  const projected = dates.map(forReader);
  const [item, ...following] = projected;
  const lesson = item ?? details(row, row.speakers, row.organisers);
  return {
    ...base, ...lesson,
    showOrganiser: row.showOrganiser,
    display: item?.display ?? dutchSchedule(lesson, row.sortAt.getTime(), row.expiresAt.getTime()),
    sortAt: item?.sortAt ?? row.sortAt.getTime(),
    expiresAt: item ? new Date(item.expiresAt) : row.expiresAt,
    publicPath: archived && item ? `${base.publicPath}/${item.date}` : base.publicPath,
    repetition: row.recurrence && !archived ? repetition(row.recurrence.rule, row, projected) : undefined,
    following: following.length ? following : undefined,
  };
}

function search(q: string) {
  if (!q) return;
  const matches = (column: typeof events.title | typeof events.city | typeof eventSpeakers.name) =>
    sql`strpos(lower(${column}), lower(${q})) > 0`;
  // Match any speaker without dropping the other speakers from the projection.
  return or(matches(events.title), matches(events.city), exists(
    db.select({ name: eventSpeakers.name }).from(eventSpeakers)
      .where(and(sameEvent, matches(eventSpeakers.name))),
  ));
}

export async function agenda(params: URLSearchParams, now: Date, past: boolean) {
  const city = params.get('stad') ?? '';
  const requested = params.get('taal');
  const language = requested ? languageCode(requested) ?? 'und' : '';
  const q = params.get('q')?.trim().toLowerCase() ?? '';
  const period = past ? lte(events.expiresAt, now) : gt(events.expiresAt, now);
  // A URL can contain NUL, which PostgreSQL text cannot represent.
  const filters = city.includes('\0') || q.includes('\0')
    ? sql`false`
    : and(city ? eq(events.city, city) : undefined, search(q),
      language ? arrayContains(events.spokenLanguages, [language]) : undefined);
  const [rows, locations, spoken] = await Promise.all([
    listings().where(and(published, or(isNotNull(events.recurrence), and(period, filters)))),
    db.selectDistinct({ city: events.city }).from(events)
      .where(and(published, isNull(events.recurrence), isNotNull(events.city))),
    db.selectDistinct({ code: sql<string>`unnest(${events.spokenLanguages})` }).from(events)
      .where(and(published, isNull(events.recurrence), period)),
  ]);
  const cities = new Set(locations.flatMap(({ city }) => city?.trim() ? [city] : []));
  const codes = new Set(spoken.map(({ code }) => code));
  if (language) codes.add(language);
  const items: PublicEvent[] = [];
  for (const row of rows) {
    if (!row.recurrence) {
      items.push(publicEvent(row));
      continue;
    }
    // Choose the date before filtering: a match next week must not promote it.
    const dates = occurrences(row.recurrence, details(row, row.speakers, row.organisers), now, past);
    for (const item of past ? dates : dates.slice(0, 1)) {
      if (item.city) cities.add(item.city);
      for (const code of item.spokenLanguages ?? []) codes.add(code);
      if (language && !item.spokenLanguages?.includes(language)) continue;
      if (city && item.city !== city) continue;
      if (q && ![item.title, item.city, ...item.speakers].some(value => value?.toLowerCase().includes(q))) continue;
      items.push(publicEvent(row, past ? [item] : dates, past));
    }
  }
  items.sort((a, b) => (past ? -1 : 1) *
    (a.display.date.localeCompare(b.display.date) || a.sortAt - b.sortAt || a.slug.localeCompare(b.slug)));
  const languages = [...codes].map(code => ({ code, name: languageName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'nl'));
  return { items, cities: [...cities].sort((a, b) => a.localeCompare(b, 'nl')), languages, language };
}

export async function subscriptionEntries(now: Date): Promise<CalendarEntry[]> {
  const rows = await listings()
    .where(and(published, or(isNotNull(events.recurrence), gt(events.expiresAt, now))))
    .orderBy(events.slug);
  return rows.flatMap(row => {
    const template = details(row, row.speakers, row.organisers);
    const lessons = row.recurrence ? subscriptionOccurrences(row.recurrence, template, now)
      : [{ ...template, sortAt: row.sortAt.getTime(), expiresAt: row.expiresAt }];
    return lessons.map(lesson => ({
      lesson, slug: row.slug, publicPath: row.paths[0], revision: row.revision, revisedAt: row.revisedAt,
    }));
  });
}

export async function bySlug(slug: string) {
  if (!z.uuid().safeParse(slug).success) return null;
  const [row] = await db.select({
    slug: events.slug, paths: activePaths, flyerVersion: events.flyerVersion, flyerType: events.flyerType,
  }).from(events).where(and(published, eq(events.slug, slug)));
  return row ? identity(row) : null;
}

export async function byPath(path: string, date?: string, now = new Date()) {
  if (path.includes('\0') || (date !== undefined && !z.iso.date().safeParse(date).success)) return null;
  const owner = db.select({ key: eventPaths.eventKey }).from(eventPaths).where(eq(eventPaths.path, path));
  const [row] = await listings().where(and(published, eq(events.key, owner)));
  if (!row) return null;
  const historical = !row.paths.includes(path);
  const series = row.recurrence;
  const template = details(row, row.speakers, row.organisers);
  if (date) {
    const item = series && onDate(series, template, date);
    if (!item || item.expiresAt > now.getTime()) return null;
    return { event: publicEvent(row, [item], true), historical };
  }
  if (!series) return { event: publicEvent(row), historical };
  const dates = occurrences(series, template, now, false);
  const event = publicEvent(row, dates);
  if (!dates.length) {
    const { seriesStatus } = seriesInfo(series, template, now);
    event.message = seriesStatus === 'awaiting_confirmation' ? 'De volgende les is nog niet bevestigd.'
      : seriesStatus === 'active' ? 'Er staat nog geen volgende les gepland.' : 'Deze lessenreeks is afgelopen.';
    event.flyerUrl = undefined;
  }
  return { event, historical };
}
