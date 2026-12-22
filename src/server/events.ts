import { and, eq, inArray, isNotNull, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { eventFields, eventInput, seriesTemplate, type EventInput } from '../catalog/event.ts';
import { sameLanguages } from '../catalog/languages.ts';
import { createSeries, editSeries, onDate, seriesChanges, seriesInfo, setLessonLivestreams } from '../catalog/recurrence.ts';
import { bounds, dutchZone } from '../catalog/schedule.ts';
import { db, type Transaction } from './db.ts';
import { activePaths, reservePaths } from './event-paths.ts';
import { details } from './event-details.ts';
import { SITE_ORIGIN } from './env.ts';
import { eventOrganisers, events, eventSpeakers, organisations, speakers } from './schema.ts';

type EventRow = typeof events.$inferSelect;
type Update = Partial<Omit<typeof events.$inferInsert, 'key' | 'slug' | 'revision' | 'revisedAt'>>;
type Identity = Pick<EventRow, 'key' | 'slug' | 'revision' | 'state'>;
export type Receipt = Identity & { url: string; urls: string[] };

const fields = eventFields.shape;
export const eventChanges = eventFields.omit({ key: true }).extend({
  startTime: fields.startTime.nullable(),
  endTime: fields.endTime.nullable(),
  endDate: fields.endDate.nullable(),
  description: fields.description.nullable(),
  locationName: fields.locationName.nullable(),
  address: fields.address.nullable(),
  postalCode: fields.postalCode.nullable(),
  city: fields.city.nullable(),
  lessonDate: fields.date,
  recurrence: seriesChanges,
  confirm: z.literal(true),
  stop: z.literal(true),
}).partial().refine(changes => Object.keys(changes).length > 0, 'Geef een wijziging op.')
  .refine(changes => changes.lessonDate === undefined ||
    (changes.livestreams !== undefined && Object.keys(changes).length === 2),
  { path: ['lessonDate'], message: 'Geef bij een lesdatum alleen livestreamlinks op.' });

export type EventChanges = z.infer<typeof eventChanges>;

export class EventError extends Error {
  status: number;
  code: string;
  field?: string;

  constructor(status: number, code: string, message: string, field?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

function invalid(field: keyof EventInput, message: string): never {
  throw new EventError(422, 'invalid_event', message, field);
}

const receiptFields = { key: events.key, slug: events.slug, revision: events.revision, state: events.state,
  paths: activePaths };

function receipt({ key, slug, revision, state, paths }: Identity & { paths: string[] }): Receipt {
  const urls = paths.map(path => new URL(path, SITE_ORIGIN).href);
  return { key, slug, revision, state, url: urls[0], urls };
}

async function readReceipt(tx: Transaction, key: string) {
  const [row] = await tx.select(receiptFields).from(events).where(eq(events.key, key));
  return receipt(row);
}

function eventValues(input: EventInput, anchorBounds?: Pick<EventRow, 'sortAt' | 'expiresAt'>) {
  // PostgreSQL text and date cannot represent embedded NUL or ISO year zero.
  for (const field of ['title', 'description', 'address', 'city'] as const) {
    if (input[field]?.includes('\0')) invalid(field, 'Ongeldig teken in de tekst.');
  }
  for (const field of ['date', 'endDate'] as const) {
    if (input[field]?.startsWith('0000-')) invalid(field, 'Gebruik een geldig jaartal.');
  }
  return {
    title: input.title, kind: input.kind, description: input.description ?? null,
    afterPrayer: input.afterPrayer ?? null, translationCredit: input.translationCredit ?? null,
    showOrganiser: input.showOrganiser ?? false,
    date: input.date, timeZone: input.timeZone ?? dutchZone, startTime: input.startTime ?? null,
    endDate: input.endDate ?? null, endTime: input.endTime ?? null,
    locationName: input.locationName ?? null, address: input.address ?? null,
    postalCode: input.postalCode ?? null, city: input.city ?? null,
    womenInPerson: input.womenInPerson ?? null, menInPerson: input.menInPerson ?? null, online: input.online ?? null,
    livestreams: input.livestreams ?? [],
    spokenLanguages: input.spokenLanguages ?? null,
    ...(anchorBounds ?? bounds(input)),
  };
}

async function linkOrganisers(tx: Transaction, input: EventInput, previous?: string[]) {
  const ids = input.organiserIds.map(id => id.toLowerCase());
  if (new Set(ids).size !== ids.length) invalid('organiserIds', 'Geef elke organisator maar één keer op.');
  const rows = ids.length ? await tx.select().from(organisations).where(inArray(organisations.id, ids)) : [];
  const byId = new Map(rows.map(row => [row.id, row]));
  const ordered = ids.map(id => byId.get(id) ?? invalid('organiserIds', `Onbekende organisator: ${id}.`));
  if (!previous || previous.length !== ids.length || previous.some((id, i) => id !== ids[i])) {
    await reservePaths(tx, input.key, ordered.map(row => row.slug), input.title, input.date);
  }
  if (previous?.length) await tx.delete(eventOrganisers).where(eq(eventOrganisers.eventKey, input.key));
  if (ordered.length) await tx.insert(eventOrganisers).values(ordered.map(({ id, name, description, socials }, position) =>
    ({ eventKey: input.key, organisationId: id, position, name, description, socials })));
}

async function speakerSnapshots(tx: Transaction, eventKey: string, speakerIds: string[]) {
  if (!speakerIds.length) return [];
  const ids = speakerIds.map(id => id.toLowerCase());
  if (new Set(ids).size !== ids.length) invalid('speakerIds', 'Geef elke spreker maar één keer op.');
  const rows = await tx.select({ id: speakers.id, name: speakers.name }).from(speakers).where(inArray(speakers.id, ids));
  const names = new Map(rows.map(row => [row.id, row.name]));
  return ids.map((speakerId, position) => {
    const name = names.get(speakerId);
    if (name === undefined) invalid('speakerIds', `Onbekende spreker: ${speakerId}.`);
    return { eventKey, speakerId, position, name };
  });
}

export async function publish(input: EventInput): Promise<Receipt> {
  return db.transaction(async tx => {
    const { key } = input;
    const [existing] = await tx.select(receiptFields).from(events).where(eq(events.key, key));
    if (existing) return receipt(existing);
    const values = eventValues(input);
    const recurrence = input.recurrence && createSeries(input.recurrence, details(values), new Date());
    const [record] = await tx.insert(events).values({ key, ...values, recurrence })
      .onConflictDoNothing({ target: events.key }).returning({ key: events.key });
    if (!record) return readReceipt(tx, key);
    const names = await speakerSnapshots(tx, key, input.speakerIds);
    await linkOrganisers(tx, input);
    if (names.length) await tx.insert(eventSpeakers).values(names);
    return readReceipt(tx, key);
  });
}

// Hold the row lock through all related writes, including speaker or flyer changes.
export async function reviseEvent(
  key: string,
  revision: number,
  update: 'withdraw' | 'cancel' | ((tx: Transaction, current: EventRow) => Promise<Update>),
): Promise<Receipt> {
  return db.transaction(async tx => {
    const [current] = await tx.select().from(events).where(eq(events.key, key)).for('update');
    if (!current) throw new EventError(404, 'not_found', 'Deze activiteit bestaat niet.', 'key');
    const removingNotice = update === 'withdraw' && current.cancelled;
    if (current.revision !== revision || (current.state !== 'published' && !removingNotice)) {
      throw new EventError(409, 'revision_conflict', 'Deze activiteit is al gewijzigd of ingetrokken.', 'revision');
    }
    const values: Update = typeof update === 'function' ? await update(tx, current)
      : { state: 'withdrawn', cancelled: update === 'cancel' };
    await tx.update(events).set({ ...values, revision: revision + 1, revisedAt: sql`clock_timestamp()` })
      .where(eq(events.key, key));
    return readReceipt(tx, key);
  });
}

export async function correct(key: string, revision: number, changes: EventChanges): Promise<Receipt> {
  return reviseEvent(key, revision, async (tx, current) => {
    const { recurrence, confirm, stop, lessonDate, ...edits } = changes;
    if (!current.recurrence && (recurrence || confirm || stop || lessonDate)) invalid('recurrence', 'Dit is geen lessenreeks.');
    const presenters = await tx.select().from(eventSpeakers)
      .where(eq(eventSpeakers.eventKey, key)).orderBy(eventSpeakers.position);
    const hosts = await tx.select().from(eventOrganisers)
      .where(eq(eventOrganisers.eventKey, key)).orderBy(eventOrganisers.position);
    const now = new Date();
    const before = details(current, presenters.map(row => row.name),
      hosts.map(({ name, description, socials }) => ({ name, description, socials })));
    if (lessonDate && current.recurrence && edits.livestreams) {
      return { recurrence: setLessonLivestreams(current.recurrence, before, lessonDate, edits.livestreams, now) };
    }
    const organiserIds = hosts.map(row => row.organisationId);
    const merged = {
      key, title: current.title, kind: current.kind, description: current.description,
      afterPrayer: current.afterPrayer, translationCredit: current.translationCredit,
      showOrganiser: current.showOrganiser,
      date: current.date, timeZone: current.timeZone, startTime: current.startTime,
      endDate: current.endDate, endTime: current.endTime,
      locationName: current.locationName, address: current.address, postalCode: current.postalCode,
      womenInPerson: current.womenInPerson, menInPerson: current.menInPerson, online: current.online,
      livestreams: edits.online === false || edits.online === null ? [] : current.livestreams,
      spokenLanguages: current.spokenLanguages,
      city: current.city, speakerIds: presenters.map(row => row.speakerId), organiserIds,
      ...edits,
    };
    const previouslyStarted = !current.recurrence && (current.previouslyStarted || current.sortAt <= now);
    if (previouslyStarted) {
      for (const field of ['womenInPerson', 'menInPerson', 'online'] as const) {
        if (merged[field] !== current[field]) invalid(field, 'Deelname kan na aanvang niet meer worden gewijzigd.');
      }
      if (!sameLanguages(merged.spokenLanguages, current.spokenLanguages)) {
        invalid('spokenLanguages', 'De voertaal kan na aanvang niet meer worden gewijzigd.');
      }
    }
    const historicalAnchor = current.recurrence && current.sortAt <= now;
    const schema = historicalAnchor ? seriesTemplate : eventInput;
    const input = schema.parse(Object.fromEntries(Object.entries(merged).filter(([, value]) => value !== null)), {
      error: z.locales.nl().localeError,
    });
    const values = eventValues(input, historicalAnchor
      ? { sortAt: current.sortAt, expiresAt: current.expiresAt } : undefined);
    const series = current.recurrence && editSeries(current.recurrence, before, details(values), { recurrence, confirm, stop }, now);
    if (changes.organiserIds !== undefined) await linkOrganisers(tx, input, organiserIds);
    if (changes.speakerIds !== undefined) {
      const names = await speakerSnapshots(tx, key, input.speakerIds);
      await tx.delete(eventSpeakers).where(eq(eventSpeakers.eventKey, key));
      if (names.length) await tx.insert(eventSpeakers).values(names);
    }
    return { ...values, previouslyStarted, recurrence: series };
  });
}

export async function withdraw(key: string, revision: number, cancelled = false): Promise<Receipt> {
  return reviseEvent(key, revision, cancelled ? 'cancel' : 'withdraw');
}

export async function findEvents(title?: string, date?: string, status?: string) {
  if (title?.includes('\0')) invalid('title', 'Ongeldige zoekterm.');
  if (date && (!fields.date.safeParse(date).success || date.startsWith('0000-'))) {
    invalid('date', 'Gebruik een geldige datum.');
  }
  // Read links and revision in the same statement so they describe the same edit.
  const ids = db.select({ id: eventSpeakers.speakerId }).from(eventSpeakers)
    .where(eq(eventSpeakers.eventKey, events.key)).orderBy(eventSpeakers.position);
  const organisers = db.select({ id: eventOrganisers.organisationId }).from(eventOrganisers)
    .where(eq(eventOrganisers.eventKey, events.key)).orderBy(eventOrganisers.position);
  const rows = await db.select({
    ...receiptFields, title: events.title, date: events.date, kind: events.kind, recurrence: events.recurrence,
    afterPrayer: events.afterPrayer, translationCredit: events.translationCredit, cancelled: events.cancelled,
    showOrganiser: events.showOrganiser,
    timeZone: events.timeZone, startTime: events.startTime, endTime: events.endTime, endDate: events.endDate,
    speakerIds: sql<string[]>`array${ids}`, organiserIds: sql<string[]>`array${organisers}`,
    locationName: events.locationName, address: events.address, postalCode: events.postalCode, city: events.city,
    womenInPerson: events.womenInPerson, menInPerson: events.menInPerson, online: events.online,
    livestreams: events.livestreams,
    spokenLanguages: events.spokenLanguages,
  }).from(events).where(and(
    title ? sql`strpos(lower(${events.title}), lower(${title})) > 0` : undefined,
    date ? or(eq(events.date, date), isNotNull(events.recurrence)) : undefined,
    status ? and(isNotNull(events.recurrence), eq(events.state, 'published')) : undefined,
  )).orderBy(events.sortAt, events.key);
  const now = new Date();
  return rows.flatMap(({ paths, recurrence, afterPrayer, translationCredit, cancelled, ...row }) => {
    const listing = { ...row, ...receipt({ ...row, paths }), ...(afterPrayer && { afterPrayer }),
      ...(translationCredit && { translationCredit }), ...(cancelled && { cancelled }) };
    if (!recurrence) return [listing];
    const template = details({ ...row, description: null });
    const lesson = date ? onDate(recurrence, template, date) : undefined;
    if (date && !lesson) return [];
    const info = seriesInfo(recurrence, template, now);
    if (status && status !== info.seriesStatus) return [];
    return [{ ...listing, recurrence: recurrence.rule, ...info,
      ...(lesson && { lessonLivestreams: lesson.livestreams ?? [] }) }];
  });
}
