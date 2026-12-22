import { Temporal } from '@js-temporal/polyfill';
import { z } from 'zod';

const date = z.iso.date();
const time = z.iso.time({ precision: -1 });
export const dutchZone = 'Europe/Amsterdam';
const zones = new Set<string>(Intl.supportedValuesOf('timeZone'));

function namedZone(value: string) {
  if (value === 'UTC' || zones.has(value)) return true;
  // ICU also understands bare abbreviations and offsets. Accept only named
  // regions, including IANA aliases absent from supportedValuesOf (e.g. Kolkata).
  if (!/^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)+$/.test(value)) return false;
  try {
    Temporal.Instant.fromEpochMilliseconds(0).toZonedDateTimeISO(value);
    return true;
  } catch {
    return false;
  }
}

export const scheduleFields = z.object({
  date,
  timeZone: z.string().max(100).refine(namedZone, 'Gebruik een tijdzone zoals Europe/Amsterdam.').optional(),
  startTime: time.optional(),
  endDate: date.optional(),
  endTime: time.optional(),
});

export type Schedule = z.infer<typeof scheduleFields>;

// A recurring template is a wall-clock interval, not an instant on the
// historical anchor date. Each generated date separately checks DST gaps.
export function validateInterval(s: Schedule, ctx: z.RefinementCtx) {
  if (s.endDate && !s.endTime) {
    ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'Geef bij een einddatum ook een eindtijd op.' });
    return false;
  }
  const endDate = s.endDate ?? s.date;
  if (s.endTime && (endDate < s.date || (endDate === s.date && s.endTime <= (s.startTime ?? '00:00')))) {
    ctx.addIssue({ code: 'custom', path: ['endTime'], message: 'De eindtijd moet na het begin liggen.' });
    return false;
  }
  return true;
}

function localInstant(day: Temporal.PlainDate, zone: string, time?: string) {
  // A local day can begin after 00:00. An explicit time must still exist.
  if (!time) return new Date(day.toZonedDateTime(zone).epochMilliseconds);
  const local = day.toPlainDateTime(time);
  const zoned = local.toZonedDateTime(zone, { disambiguation: 'earlier' });
  // 'earlier' also shifts spring gaps backwards. Only accept an exact wall-clock match.
  if (!zoned.toPlainDateTime().equals(local)) return undefined;
  return new Date(zoned.epochMilliseconds);
}

export function resolveSchedule(s: Schedule, ctx: z.RefinementCtx) {
  function invalid(field: keyof Schedule, message: string): never {
    ctx.addIssue({ code: 'custom', path: [field], message });
    return z.NEVER;
  }

  if (!validateInterval(s, ctx)) return z.NEVER;

  const day = Temporal.PlainDate.from(s.date);
  const zone = s.timeZone ?? dutchZone;
  const sortAt = localInstant(day, zone, s.startTime);
  if (!sortAt) return invalid('startTime', `Deze begintijd bestaat niet in ${zone}.`);

  const expiresAt = s.endTime
    ? localInstant(s.endDate ? Temporal.PlainDate.from(s.endDate) : day, zone, s.endTime)
    : localInstant(day.add({ days: 1 }), zone);
  if (!expiresAt) return invalid('endTime', `Deze eindtijd bestaat niet in ${zone}.`);
  if (expiresAt <= sortAt) return invalid('endTime', 'De eindtijd moet na het begin liggen.');

  // API dates, public headings and iCalendar values all require four-digit
  // years. Check both projections at the edges, including the exclusive day
  // after a date-only reminder.
  if (day.year <= 1 || day.year === 9999 || s.endDate?.startsWith('9999-')) {
    const display = dutchSchedule(s, sortAt.getTime(), expiresAt.getTime());
    const outOfRange = (year: number) => year < 1 || year > 9999;
    if (outOfRange(Temporal.PlainDate.from(display.date).year) ||
      (s.startTime ? outOfRange(sortAt.getUTCFullYear()) : display.date === '9999-12-31')) {
      return invalid('date', 'Kies een datum die ook in de agenda een geldig jaartal heeft.');
    }
    if ((display.endDate && outOfRange(Temporal.PlainDate.from(display.endDate).year)) ||
      (s.startTime && s.endTime && outOfRange(expiresAt.getUTCFullYear()))) {
      return invalid('endDate', 'Kies een einddatum die ook in de agenda een geldig jaartal heeft.');
    }
  }

  return { sortAt, expiresAt };
}

const scheduleBounds = scheduleFields.transform(resolveSchedule);

export function bounds(s: Schedule): { sortAt: Date; expiresAt: Date } {
  return scheduleBounds.parse(s);
}

type Season = 'zomertijd' | 'wintertijd';
export type DisplaySchedule = Omit<Schedule, 'timeZone'> & {
  startSeason?: Season;
  endSeason?: Season;
};

const dutch = (ms: number) => Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(dutchZone);
const clock = (value: Temporal.ZonedDateTime) => value.toPlainTime().toString({ smallestUnit: 'minute' });

// On the Dutch autumn transition either end of a lesson can be ambiguous,
// even when the interval itself doesn't cross the transition.
function repeatedHour(value?: Temporal.ZonedDateTime): Season | undefined {
  if (!value || value.hour !== 2) return;
  const wall = value.toPlainDateTime();
  const first = wall.toZonedDateTime(dutchZone, { disambiguation: 'earlier' });
  const second = wall.toZonedDateTime(dutchZone, { disambiguation: 'later' });
  if (!first.equals(second)) return value.equals(first) ? 'zomertijd' : 'wintertijd';
}

// Project resolved instants only for clocks the organiser actually supplied.
// Keep a bare date floating; for an end-only lesson, count back from the
// converted end day by the advertised number of overnight boundaries.
export function dutchSchedule(s: Schedule, sortAt: number, expiresAt: number): DisplaySchedule {
  const start = s.startTime ? dutch(sortAt) : undefined;
  const end = s.endTime ? dutch(expiresAt) : undefined;
  let date = start?.toPlainDate().toString() ?? s.date;
  if (!start && end) {
    const days = s.endDate ? Temporal.PlainDate.from(s.date).until(s.endDate).days : 0;
    date = end.toPlainDate().subtract({ days }).toString();
  }
  const endDate = end?.toPlainDate().toString();
  return {
    date, startTime: start && clock(start), endTime: end && clock(end),
    endDate: endDate !== date ? endDate : undefined,
    startSeason: repeatedHour(start), endSeason: repeatedHour(end),
  };
}

type Displayed = Schedule & { sortAt: number; display: DisplaySchedule };

// The preview is only four lessons long. Check the relative offsets across
// a full seasonal cycle without expanding an open-ended series. If the
// same source clock can move to another Dutch day, omit the weekday.
export function shiftsDutchDay(sourceZone: string, ms: number) {
  const start = dutch(ms);
  const wall = start.withTimeZone(sourceZone).toPlainDateTime();
  const until = start.add({ years: 1 });
  for (const zone of [dutchZone, sourceZone]) {
    let change = start.withTimeZone(zone).getTimeZoneTransition('next');
    while (change && Temporal.ZonedDateTime.compare(change, until) <= 0) {
      const nanoseconds = change.withTimeZone(dutchZone).offsetNanoseconds
        - change.withTimeZone(sourceZone).offsetNanoseconds;
      if (!wall.add({ nanoseconds }).toPlainDate().equals(start.toPlainDate())) return true;
      change = change.getTimeZoneTransition('next');
    }
  }
  return false;
}

export function clockChange(first: Displayed, later: Displayed[]) {
  if (!first.startTime || !later.every(item => item.startTime === first.startTime && item.timeZone === first.timeZone)) {
    return;
  }
  const changed = later.find(item => item.display.startTime !== first.display.startTime);
  if (!changed) return;
  const offsetChange = dutch(changed.sortAt).offsetNanoseconds - dutch(first.sortAt).offsetNanoseconds;
  const reason = offsetChange > 0 ? 'de zomertijd' : offsetChange < 0 ? 'de wintertijd' : 'het tijdsverschil';
  const date = formatDay(changed.display.date).split(' ').slice(1).join(' ');
  const stable = later.slice(later.indexOf(changed)).every(item => item.display.startTime === changed.display.startTime);
  return `Door ${reason} begint de les ${stable ? 'vanaf' : 'op'} ${date} om ${changed.display.startTime} uur.`;
}

export function formatDay(value: string): string {
  const day = Temporal.PlainDate.from(date.parse(value)).toLocaleString('nl-NL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return day.charAt(0).toUpperCase() + day.slice(1);
}

type Slot = { display: DisplaySchedule };

// Two distinct source dates can land on the same day in the Netherlands.
export function sameDayTime(event: Slot & { following?: Slot[]; laterCancelled?: Slot[] }, lesson: Slot = event) {
  const { date, startTime, startSeason, endTime, endSeason, endDate } = lesson.display;
  const slots = [event, ...event.following ?? [], ...event.laterCancelled ?? []];
  if (!slots.some(other => other !== lesson && other.display.date === date)) return '';
  if (startTime) return ` om ${startTime} uur${startSeason ? ` ${startSeason}` : ''}`;
  if (!endTime) return ' (zonder tijdstip)';
  const day = endDate ? `${formatDay(endDate).toLowerCase()} ` : '';
  return ` (tot ${day}${endTime} uur${endSeason ? ` ${endSeason}` : ''})`;
}
