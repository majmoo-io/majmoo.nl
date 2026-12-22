import { and, arrayContains, eq, exists, gt, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { CalendarEntry } from '../catalog/calendar.ts';
import { languageCode, languageName } from '../catalog/languages.ts';
import {
  occurrences, onDate, readerSchedule, seriesInfo, subscriptionOccurrences, type Details, type Occurrence, type Rule,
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
  cancellation?: 'date' | 'series';
  laterCancelled?: DisplayOccurrence[];
  message?: string;
  flyerUrl?: string;
  flyerType?: string;
};

export function flyerUrl(slug: string, version: string) {
  return `/flyers/${slug}/${version}`;
}

const published = eq(events.state, 'published');
const cancelled = eq(events.cancelled, true);
const readable = or(published, cancelled);
const sameEvent = eq(eventSpeakers.eventKey, events.key);

function listings() {
  const names = db.select({ name: eventSpeakers.name }).from(eventSpeakers)
    .where(sameEvent).orderBy(eventSpeakers.position);
  return db.select({
    slug: events.slug, state: events.state, revision: events.revision, revisedAt: events.revisedAt, paths: activePaths,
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

function notice(event: PublicEvent, cancellation: 'date' | 'series'): PublicEvent {
  return { ...event, cancellation, description: undefined, livestreams: undefined,
    flyerUrl: undefined, flyerType: undefined };
}

function readerEvent(row: Listing, now: Date) {
  const series = row.recurrence;
  if (!series) {
    if (row.state === 'published') return publicEvent(row);
    return row.expiresAt > now ? notice(publicEvent(row), 'date') : undefined;
  }
  const template = details(row, row.speakers, row.organisers);
  if (row.state === 'withdrawn') {
    // Pin the notice to the first real lesson at withdrawal, even across a week boundary.
    const [slot] = occurrences(series, template, row.revisedAt, false);
    if (slot && slot.expiresAt > now.getTime()) return notice(publicEvent(row, [slot]), 'series');
    return;
  }
  const { dates, cancelled, laterCancelled } = readerSchedule(series, template, now);
  if (!dates.length) return;
  const event = publicEvent(row, dates);
  if (laterCancelled.length) event.laterCancelled = laterCancelled.map(forReader);
  return cancelled ? notice(event, 'date') : event;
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
  const visibility = past ? published : readable;
  // A URL can contain NUL, which PostgreSQL text cannot represent.
  const filters = city.includes('\0') || q.includes('\0')
    ? sql`false`
    : and(city ? eq(events.city, city) : undefined, search(q),
      language ? arrayContains(events.spokenLanguages, [language]) : undefined);
  const [rows, locations, spoken] = await Promise.all([
    listings().where(and(visibility, or(isNotNull(events.recurrence), and(period, filters)))),
    db.selectDistinct({ city: events.city }).from(events)
      .where(and(or(published, past ? undefined : and(cancelled, period)), isNull(events.recurrence), isNotNull(events.city))),
    db.selectDistinct({ code: sql<string>`unnest(${events.spokenLanguages})` }).from(events)
      .where(and(visibility, isNull(events.recurrence), period)),
  ]);
  const cities = new Set(locations.flatMap(({ city }) => city?.trim() ? [city] : []));
  const codes = new Set(spoken.map(({ code }) => code));
  if (language) codes.add(language);
  function matchesLesson(item: Details) {
    if (item.city) cities.add(item.city);
    for (const code of item.spokenLanguages ?? []) codes.add(code);
    if (language && !item.spokenLanguages?.includes(language)) return false;
    if (city && item.city !== city) return false;
    return !q || [item.title, item.city, ...item.speakers].some(value => value?.toLowerCase().includes(q));
  }
  const items: PublicEvent[] = [];
  for (const row of rows) {
    if (past && row.recurrence) {
      const dates = occurrences(row.recurrence, details(row, row.speakers, row.organisers), now, true);
      for (const item of dates) {
        if (matchesLesson(item)) items.push(publicEvent(row, [item], true));
      }
      continue;
    }
    // Choose the date before filtering: a match next week must not promote it.
    const event = readerEvent(row, now);
    if (event && (!row.recurrence || matchesLesson(event))) items.push(event);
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

export async function bySlug(slug: string, now = new Date()) {
  if (!z.uuid().safeParse(slug).success) return null;
  const [row] = await listings().where(and(readable, eq(events.slug, slug)));
  if (!row) return null;
  return row.state === 'published' ? identity(row) : readerEvent(row, now) ?? null;
}

function ownsPath(path: string) {
  const owner = db.select({ key: eventPaths.eventKey }).from(eventPaths).where(eq(eventPaths.path, path));
  return eq(events.key, owner);
}

export async function calendarEvent(path: string, now: Date): Promise<PublicEvent | undefined> {
  if (path.includes('\0')) return;
  const [row] = await listings().where(and(published, ownsPath(path)));
  if (!row) return;
  if (!row.recurrence) return publicEvent(row);
  const dates = occurrences(row.recurrence, details(row, row.speakers, row.organisers), now, false);
  if (dates.length) return publicEvent(row, dates);
}

export async function byPath(path: string, date?: string, now = new Date()) {
  if (path.includes('\0') || (date !== undefined && !z.iso.date().safeParse(date).success)) return null;
  const [row] = await listings().where(and(date ? published : readable, ownsPath(path)));
  if (!row) return null;
  const historical = !row.paths.includes(path);
  const series = row.recurrence;
  if (date) {
    const item = series && onDate(series, details(row, row.speakers, row.organisers), date);
    if (!item || item.expiresAt > now.getTime()) return null;
    return { event: publicEvent(row, [item], true), historical };
  }
  const current = readerEvent(row, now);
  if (current) return { event: current, historical };
  if (!series || row.state !== 'published') return null;
  const event = publicEvent(row);
  const { seriesStatus } = seriesInfo(series, details(row, row.speakers, row.organisers), now);
  event.message = seriesStatus === 'awaiting_confirmation' ? 'De volgende les is nog niet bevestigd.'
    : seriesStatus === 'active' ? 'Er staat nog geen volgende les gepland.' : 'Deze lessenreeks is afgelopen.';
  event.flyerUrl = undefined;
  return { event, historical };
}
