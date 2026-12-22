import { Temporal } from '@js-temporal/polyfill';
import { z } from 'zod';
import { spokenLanguages } from './languages.ts';
import { livestreams, type LabelledLink } from './links.ts';
import { bounds, dutchSchedule, dutchZone, type Schedule } from './schedule.ts';

const day = z.iso.date().refine(value => !value.startsWith('0000-'));
const clock = z.iso.time({ precision: -1 });
export const locationField = z.string().regex(/\S/, 'Vul de locatie in.').refine(v => !v.includes('\0'));
export const attendanceFields = {
  womenInPerson: z.boolean().nullish(),
  menInPerson: z.boolean().nullish(),
  online: z.boolean().nullish(),
};
export const channelFields = {
  afterPrayer: z.enum(['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']).nullish(),
  translationCredit: z.string().max(240).regex(/\S/).regex(/^[^\0\r\n\u2028\u2029]+$/).trim().nullish(),
};
const changes = z.strictObject({
  date: day, moveTo: day.optional(),
  startTime: clock.nullish(), endTime: clock.nullish(), endDate: day.nullish(),
  locationName: locationField.nullish(), address: locationField.nullish(),
  postalCode: locationField.nullish(), city: locationField.nullish(),
  ...attendanceFields,
  ...channelFields,
  livestreams,
  spokenLanguages,
}).refine(value => Object.keys(value).length > 1, 'Geef een wijziging op.');
const exception = z.union([z.strictObject({ date: day, cancelled: z.literal(true) }), changes]);
const policy = z.strictObject({
  weeks: z.int().positive().max(521722).optional(),
  until: day.optional(),
  confirmEveryMonths: z.int().positive().max(119988).optional(),
  breaks: z.array(z.strictObject({ from: day, to: day }).refine(b => b.from <= b.to)).optional(),
});
export const recurrenceRule = policy.extend({
  frequency: z.enum(['daily', 'weekly', 'biweekly', 'monthly']),
  exceptions: z.array(exception).optional(),
}).refine(r => !r.weeks || !r.until, 'Kies een aantal weken of een einddatum.');
export const seriesChanges = policy.extend({
  weeks: policy.shape.weeks.nullable(), until: policy.shape.until.nullable(),
  confirmEveryMonths: policy.shape.confirmEveryMonths.nullable(),
  exceptions: z.array(z.union([exception, z.strictObject({ date: day, reset: z.literal(true) })])).optional(),
}).refine(value => Object.keys(value).length > 0, 'Geef een wijziging op.');

export type Rule = z.infer<typeof recurrenceRule>;
type Actions = { recurrence?: z.infer<typeof seriesChanges>; confirm?: true; stop?: true };
export type Details = Schedule & {
  title: string; kind: 'Les' | 'Lezing'; description?: string;
  afterPrayer?: NonNullable<z.infer<typeof channelFields.afterPrayer>>;
  translationCredit?: string;
  locationName?: string; address?: string; postalCode?: string; city?: string;
  womenInPerson?: boolean; menInPerson?: boolean; online?: boolean;
  livestreams?: LabelledLink[];
  spokenLanguages?: string[];
  speakers: string[]; organisers: { name: string; description: string | null; socials?: LabelledLink[] }[];
};
export type Occurrence = Details & { originalDate: string; sortAt: number; expiresAt: number };
export type Series = {
  rule: Rule;
  publishedAt: number;
  confirmedFrom: string;
  // Everything started by this instant was settled under the previous template.
  settledAt?: number;
  history: Occurrence[];
  cancellations?: Occurrence[];
  // Missed identities must stay suppressed even if their time or zone changes.
  missed?: string[];
  stopped?: boolean;
};

const plain = Temporal.PlainDate.from;
function localDate(ms: number, schedule: Schedule) {
  return Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(schedule.timeZone ?? dutchZone).toPlainDate();
}

function invalid(message: string): never {
  throw new z.ZodError([{ code: 'custom', path: ['recurrence'], message }]);
}

function lastDate(rule: Rule, anchor: string) {
  if (!rule.weeks) return rule.until;
  const last = plain(anchor).add({ days: rule.weeks * 7 - 1 });
  if (last.year > 9999) invalid('De einddatum ligt te ver in de toekomst.');
  return last.toString();
}

function deadline(series: Series) {
  const months = series.rule.confirmEveryMonths;
  if (!months) return null;
  const due = plain(series.confirmedFrom).add({ months });
  if (due.year > 9999) invalid('De bevestigingsdatum ligt te ver in de toekomst.');
  return due.toString();
}

// Align to the anchor in calendar days (or months), even when it is years ago.
function* regularDates(anchor: string, frequency: Rule['frequency'], from: string) {
  const start = plain(anchor);
  const first = from > anchor ? plain(from) : start;
  if (frequency === 'monthly') {
    let month = first.with({ day: 1 });
    while (month.year <= 9999) {
      if (month.daysInMonth >= start.day) {
        const date = month.with({ day: start.day });
        if (Temporal.PlainDate.compare(date, first) >= 0) yield date.toString();
      }
      month = month.add({ months: 1 });
    }
  } else {
    const days = { daily: 1, weekly: 7, biweekly: 14 }[frequency];
    let date = start.add({ days: Math.ceil(start.until(first).days / days) * days });
    while (date.year <= 9999) {
      yield date.toString();
      date = date.add({ days });
    }
  }
}

export function occurrence(details: Details, originalDate: string, change?: z.infer<typeof changes>): Occurrence {
  const date = change?.moveTo ?? originalDate;
  const offset = details.endDate && plain(details.date).until(plain(details.endDate)).days;
  const endDate = change?.endDate !== undefined ? change.endDate ?? undefined
    : offset ? plain(date).add({ days: offset }).toString() : undefined;
  const effective = { ...details, date, endDate };
  for (const field of ['startTime', 'endTime', 'locationName', 'address', 'postalCode', 'city'] as const) {
    if (change?.[field] !== undefined) effective[field] = change[field] ?? undefined;
  }
  for (const field of ['womenInPerson', 'menInPerson', 'online'] as const) {
    if (change?.[field] !== undefined) effective[field] = change[field] ?? undefined;
  }
  if (change?.spokenLanguages !== undefined) effective.spokenLanguages = change.spokenLanguages ?? undefined;
  if (change?.afterPrayer !== undefined) effective.afterPrayer = change.afterPrayer ?? undefined;
  if (change?.translationCredit !== undefined) effective.translationCredit = change.translationCredit ?? undefined;
  effective.livestreams = effective.online ? change?.livestreams ?? details.livestreams : undefined;
  const { sortAt, expiresAt } = bounds(effective);
  return { ...effective, originalDate, sortAt: sortAt.getTime(), expiresAt: expiresAt.getTime() };
}

function validate(series: Series, details: Details, now: Date, changed: string[]) {
  const { rule } = series;
  const last = lastDate(rule, details.date);
  deadline(series);
  if (last && last < details.date) invalid('De einddatum ligt vóór de eerste les.');
  const exceptions = rule.exceptions ?? [];
  const originals = new Set(exceptions.map(e => e.date));
  if (originals.size !== exceptions.length || new Set(changed).size !== changed.length) {
    invalid('Geef per datum één uitzondering op.');
  }
  const regular = (date: string) => regularDates(details.date, rule.frequency, date).next().value === date;
  const actual = new Set(series.history.map(item => item.date));
  const frozen = settledDates(series);
  const today = localDate(now.getTime(), details).toString();
  for (const e of exceptions) {
    if (frozen.has(e.date)) continue;
    const date = 'moveTo' in e && e.moveTo ? e.moveTo : e.date;
    // Past exceptions hidden by a break or confirmation cutoff never ran.
    // Don't validate them against a future lesson's new start or end time.
    if (date < today && !changed.includes(e.date)) continue;
    if (!regular(e.date) || date < details.date || (last && (e.date > last || date > last))) {
      invalid('De uitzondering valt buiten het lesrooster.');
    }
    if ('cancelled' in e) continue;
    if (actual.has(date) || (regular(date) && !originals.has(date))) {
      invalid('Er is al een les op deze datum.');
    }
    actual.add(date);
    const item = occurrence(details, e.date, e);
    if (e.livestreams?.length && !item.online) invalid('Livestreamlinks vereisen online deelname.');
    if (changed.includes(e.date) && item.sortAt <= now.getTime()) invalid('Kies een toekomstige les.');
  }
}

function settledDates(series: Series) {
  return new Set([...series.history.map(item => item.originalDate), ...series.missed ?? []]);
}

export function createSeries(rule: Rule, details: Details, now: Date): Series {
  const today = localDate(now.getTime(), details).toString();
  const series = { rule, publishedAt: now.getTime(), confirmedFrom: today > details.date ? today : details.date, history: [] };
  for (const e of rule.exceptions ?? []) {
    if (e.date < today || (e.date === today && occurrence(details, e.date).sortAt <= now.getTime())) {
      invalid('Wijzig alleen een toekomstige les.');
    }
  }
  validate(series, details, now, rule.exceptions?.map(e => e.date) ?? []);
  return series;
}

// Merge moves by actual date with the regular stream. Never walk to infinity:
// callers stop at a requested day or after finding the occurrences they need.
function* generate(series: Series, details: Details, from: string, through: string, skipped: string[]) {
  if (series.stopped) return;
  const { rule } = series;
  const last = lastDate(rule, details.date);
  const due = deadline(series);
  const replacements = new Map<string, z.infer<typeof changes>>();
  const excluded = settledDates(series);
  for (const e of rule.exceptions ?? []) {
    if (excluded.has(e.date)) continue;
    excluded.add(e.date);
    if (!('cancelled' in e)) replacements.set(e.moveTo ?? e.date, e);
  }
  const moved = [...replacements.keys()].filter(d => d >= from).sort().values();
  let replacement = moved.next().value;
  let dates = regularDates(details.date, rule.frequency, from);
  let regular = dates.next().value;
  while (regular || replacement) {
    const useChange = replacement && (!regular || replacement <= regular);
    const date = useChange ? replacement! : regular!;
    if (date > through || (last && date > last) || (due && date >= due)) break;
    if (useChange) replacement = moved.next().value;
    if (date === regular) regular = dates.next().value;
    if (!useChange && excluded.has(date)) continue;
    const holiday = rule.breaks?.find(b => b.from <= date && date <= b.to);
    if (holiday) {
      if (holiday.to >= through || holiday.to === '9999-12-31') break;
      dates = regularDates(details.date, rule.frequency, plain(holiday.to).add({ days: 1 }).toString());
      regular = dates.next().value;
      while (replacement && replacement <= holiday.to) replacement = moved.next().value;
      continue;
    }
    const change = replacements.get(date);
    let item: Occurrence;
    try {
      item = occurrence(details, change?.date ?? date, change);
    } catch (error) {
      if (!(error instanceof z.ZodError)) throw error;
      skipped.push(date);
      continue;
    }
    if (item.expiresAt <= series.publishedAt || item.sortAt <= (series.settledAt ?? -Infinity)) continue;
    yield item;
  }
}

function earliest(series: Series, details: Details, ms: number) {
  const days = details.endDate ? plain(details.date).until(plain(details.endDate)).days : 0;
  let first = localDate(ms, details).subtract({ days }).toString();
  for (const e of series.rule.exceptions ?? []) {
    if ('endDate' in e && e.endDate && e.endDate >= first && (e.moveTo ?? e.date) < first) first = e.moveTo ?? e.date;
  }
  return first;
}

function started(series: Series, details: Details, now: Date) {
  const from = series.settledAt === undefined ? earliest(series, details, series.publishedAt)
    : localDate(series.settledAt, details).toString();
  const today = localDate(now.getTime(), details).toString();
  const result = [...series.history];
  for (const item of generate(series, details, from, today, [])) {
    if (item.sortAt <= now.getTime()) result.push(item);
  }
  return result;
}

export function occurrences(series: Series, details: Details, now: Date, past: boolean, skipped: string[] = []) {
  const ms = now.getTime();
  if (past) return started(series, details, now).filter(item => item.expiresAt <= ms);
  const result = series.history.filter(item => item.expiresAt > ms);
  for (const item of generate(series, details, earliest(series, details, ms), '9999-12-31', skipped)) {
    if (item.expiresAt > ms) result.push(item);
    if (result.length >= 4) break;
  }
  return result.slice(0, 4);
}

function noticeSlot(details: Details, date: string, change?: z.infer<typeof changes>) {
  try {
    const item = occurrence(details, date, change);
    return { ...item, livestreams: undefined, description: undefined, afterPrayer: undefined, translationCredit: undefined };
  } catch (error) {
    if (!(error instanceof z.ZodError)) throw error;
    // A regular time in a clock gap was never advertised
    return undefined;
  }
}

function withinSchedule(series: Series, details: Details) {
  const last = lastDate(series.rule, details.date);
  const due = deadline(series);
  return (date: string) => (!last || date <= last) && (!due || date < due) &&
    !series.rule.breaks?.some(b => b.from <= date && date <= b.to);
}

function cancellationSlots(series: Series, details: Details) {
  const saved = series.cancellations ?? [];
  const excluded = settledDates(series);
  const frozen = new Set(saved.map(item => item.originalDate));
  const occupied = new Set(series.history.map(item => item.date));
  const slots = new Map<string, Occurrence>();
  for (const e of series.rule.exceptions ?? []) {
    if (excluded.has(e.date)) continue;
    if (!('cancelled' in e)) {
      occupied.add(e.moveTo ?? e.date);
      continue;
    }
    if (frozen.has(e.date)) continue;
    const item = noticeSlot(details, e.date);
    if (item && item.sortAt > (series.settledAt ?? -Infinity)) slots.set(e.date, item);
  }
  for (const item of saved) {
    if (!excluded.has(item.originalDate)) slots.set(item.originalDate, item);
  }
  return { slots, occupied };
}

function visibleCancellations(series: Series, details: Details, now: Date) {
  const eligible = withinSchedule(series, details);
  const { slots, occupied } = cancellationSlots(series, details);
  // The most recently cancelled replacement owns its day, even after expiry.
  const byDay = new Map<string, Occurrence>();
  for (const item of slots.values()) byDay.set(item.date, item);
  return [...byDay.values()].filter(item =>
    item.expiresAt > now.getTime() && item.expiresAt > series.publishedAt &&
    (!series.stopped || item.sortAt <= (series.settledAt ?? -Infinity)) &&
    eligible(item.date) && !occupied.has(item.date) &&
    (item.originalDate === item.date || !onDate(series, details, item.date)));
}

export function readerSchedule(series: Series, details: Details, now: Date) {
  const confirmed = occurrences(series, details, now, false);
  const notices = visibleCancellations(series, details, now);
  const slots = [...confirmed, ...notices].sort((a, b) => a.sortAt - b.sortAt).slice(0, 4);
  const cancelled = !!slots[0] && notices.includes(slots[0]);
  return {
    dates: cancelled ? [slots[0], ...confirmed.slice(0, 3)] : confirmed,
    cancelled,
    laterCancelled: slots.slice(1).filter(item => notices.includes(item)),
  };
}

export function* upcomingStarts(series: Series, details: Details, now: Date) {
  const ms = now.getTime();
  for (const item of generate(series, details, localDate(ms, details).toString(), '9999-12-31', [])) {
    if (item.sortAt > ms) yield item;
  }
}

export function firstBeyondLimit(previous: Series, details: Details, rule: Rule) {
  const end = lastDate(rule, details.date);
  if (!end || end === '9999-12-31') return;
  const from = plain(end).add({ days: 1 }).toString();
  return generate(previous, details, from, '9999-12-31', []).next().value;
}

export function subscriptionOccurrences(series: Series, details: Details, now: Date): Occurrence[] {
  const ms = now.getTime();
  const cutoff = Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(dutchZone)
    .toPlainDate().add({ days: 90 }).toString();
  const result = series.history.filter(item => item.expiresAt > ms);
  // The first excluded source day can still be the last eligible Dutch day.
  for (const item of generate(series, details, earliest(series, details, ms), cutoff, [])) {
    if (item.expiresAt <= ms) continue;
    if (dutchSchedule(item, item.sortAt, item.expiresAt).date < cutoff) result.push(item);
  }
  return result;
}

export function onDate(series: Series, details: Details, date: string) {
  return series.history.find(item => item.date === date) ?? generate(series, details, date, date, []).next().value;
}

export function setLessonLivestreams(
  series: Series, details: Details, date: string, links: LabelledLink[], now: Date,
): Series {
  const lesson = onDate(series, details, date);
  if (!lesson) invalid('Op deze datum is er geen les.');
  if (!lesson.online) invalid('Deze les is niet online te volgen.');
  if (lesson.sortAt <= now.getTime()) {
    const history = started(series, details, now).map(item =>
      item.date === date ? { ...item, livestreams: links } : item);
    return { ...series, history };
  }

  const exceptions = new Map(series.rule.exceptions?.map(e => [e.date, e]));
  const original = lesson.originalDate;
  const previous = exceptions.get(original);
  exceptions.set(original, { date: original, ...previous, livestreams: links });
  return { ...series, rule: { ...series.rule, exceptions: [...exceptions.values()] } };
}

// A publisher can still lift a break, reset a cancellation or confirm before
// the last actual start. A moved lesson no longer runs on its original date.
function scheduled(series: Series, includeCancelled = false): Series {
  const exceptions = series.rule.exceptions?.filter(e => !includeCancelled || !('cancelled' in e));
  return { ...series, rule: { ...series.rule, confirmEveryMonths: undefined, breaks: undefined, exceptions } };
}

function hasRemainingStart(series: Series, details: Details, now: Date) {
  const last = lastDate(series.rule, details.date);
  if (series.cancellations?.some(item => item.sortAt > now.getTime() && (!last || item.date <= last))) return true;
  const today = localDate(now.getTime(), details).toString();
  const skipped: string[] = [];
  for (const item of generate(scheduled(series, true), details, today, '9999-12-31', skipped)) {
    if (item.sortAt > now.getTime()) return true;
  }
  return skipped.some(date => date > today);
}

export function seriesInfo(series: Series, details: Details, now: Date) {
  const skippedDates: string[] = [];
  const [next] = occurrences(series, details, now, false, skippedDates);
  const confirmBy = deadline(series);
  const today = localDate(now.getTime(), details).toString();
  const ended = !next && !hasRemainingStart(series, details, now);
  const seriesStatus = series.stopped ? 'stopped' : ended ? 'ended'
    : confirmBy && (!next || today >= confirmBy) ? 'awaiting_confirmation' : 'active';
  return { seriesStatus, confirmBy, nextDate: next?.date ?? null, skippedDates };
}

export function editSeries(series: Series, before: Details, after: Details, actions: Actions, now: Date): Series {
  if (before.date !== after.date) invalid('De eerste datum van de reeks staat vast.');
  const { recurrence, confirm, stop } = actions;
  const { seriesStatus, confirmBy } = seriesInfo(series, before, now);
  if (series.stopped || seriesStatus === 'ended') invalid('Deze lessenreeks is afgelopen.');
  if (stop && (confirm || recurrence)) invalid('Stop de reeks met een afzonderlijke wijziging.');
  const today = localDate(now.getTime(), before).toString();
  const newToday = localDate(now.getTime(), after).toString();
  if (confirmBy && today >= confirmBy && recurrence?.confirmEveryMonths !== undefined && !confirm) {
    invalid('Bevestig de lessenreeks eerst.');
  }
  const { exceptions: updates = [], ...policy } = recurrence ?? {};
  const exceptions = new Map(series.rule.exceptions?.map(e => [e.date, e]));
  const history = started(series, before, now);
  if (before.online && !after.online) {
    const frozen = new Set(history.map(item => item.originalDate));
    for (const [date, e] of exceptions) {
      if (!frozen.has(date) && 'livestreams' in e && e.livestreams?.length && e.online === undefined) {
        exceptions.set(date, { ...e, livestreams: [] });
      }
    }
  }
  const missed = new Set(series.missed);
  // Settle against the old schedule, including slots hidden by a replacement or pause.
  const { slots: cancellations } = cancellationSlots(series, before);
  const eligible = withinSchedule(series, before);
  for (const item of cancellations.values()) {
    if (item.sortAt <= now.getTime() && !eligible(item.date)) missed.add(item.originalDate);
  }
  // A zone correction may cross midnight. Inspect the dates on both sides
  // of the edit, including lessons hidden by a break or confirmation cutoff.
  const [first, last] = [today, newToday].sort();
  // Inspect the underlying slots even when an earlier edit has already
  // advanced settledAt past them. Frozen and missed identities stay excluded.
  const slots = { ...scheduled(series), settledAt: undefined, publishedAt: -Infinity };
  const boundary = [...generate(slots, before, first, last, [])];
  for (const item of boundary) {
    if (item.sortAt <= now.getTime() && !history.some(h => h.originalDate === item.originalDate)) {
      missed.add(item.originalDate);
    }
  }
  for (const update of updates) {
    const previous = exceptions.get(update.date);
    const date = previous && 'moveTo' in previous && previous.moveTo || update.date;
    const saved = cancellations.get(update.date);
    const past = date < today && (!saved || saved.sortAt <= now.getTime());
    if (past || missed.has(update.date) || history.some(item => item.originalDate === update.date)) {
      invalid('Wijzig alleen een toekomstige les.');
    }
    if ('cancelled' in update) {
      if (!previous || !('cancelled' in previous)) {
        const item = noticeSlot(before, update.date, previous);
        if (item && item.sortAt > now.getTime()) cancellations.set(update.date, item);
      }
    } else cancellations.delete(update.date);
    if ('reset' in update) {
      if (!previous || occurrence(after, update.date).sortAt <= now.getTime()) invalid('Kies een toekomstige les.');
      if (history.some(item => item.date === update.date)) invalid('Er is al een les op deze datum.');
      exceptions.delete(update.date);
    } else exceptions.set(update.date, update);
  }
  // Moving an unstarted lesson behind the edit cutoff would silently lose it.
  if (before.startTime !== after.startTime || before.timeZone !== after.timeZone) {
    for (const { originalDate, sortAt } of boundary) {
      if (sortAt <= now.getTime()) continue;
      const change = exceptions.get(originalDate);
      if (change && 'cancelled' in change) continue;
      if (occurrence(after, originalDate, change).sortAt <= now.getTime()) invalid('Kies een toekomstige begintijd.');
    }
  }
  const merged = { ...series.rule, ...policy, exceptions: [...exceptions.values()] };
  const rule = recurrenceRule.parse(Object.fromEntries(Object.entries(merged).filter(([, value]) => value !== null)));
  if (confirm && !series.rule.confirmEveryMonths && !rule.confirmEveryMonths) invalid('Er is geen bevestiging nodig.');
  const updated: Series = {
    ...series, rule, history, missed: [...missed], cancellations: [...cancellations.values()],
    settledAt: now.getTime(), stopped: stop,
    confirmedFrom: confirm || !series.rule.confirmEveryMonths ? newToday : series.confirmedFrom,
  };
  validate(updated, after, now, updates.map(e => e.date));
  return updated;
}
