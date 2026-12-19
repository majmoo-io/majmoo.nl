import { Temporal } from '@js-temporal/polyfill';
import { location } from './location.ts';
import type { Details } from './recurrence.ts';
import { bounds, dutchSchedule, formatDay } from './schedule.ts';

const utc = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');

type CalendarLesson = Details & { sortAt?: number; expiresAt?: Date | number };

function interval(item: CalendarLesson) {
  const { sortAt, expiresAt } = item.sortAt !== undefined && item.expiresAt !== undefined
    ? { sortAt: new Date(item.sortAt), expiresAt: new Date(item.expiresAt) }
    : bounds(item);
  if (!item.startTime) {
    const local = dutchSchedule(item, sortAt.getTime(), expiresAt.getTime());
    const tomorrow = Temporal.PlainDate.from(local.date).add({ days: 1 });
    const day = local.endDate ? `${formatDay(local.endDate)} ` : '';
    const until = local.endTime && `Tot ${day}${local.endTime} uur${local.endSeason ? ` ${local.endSeason}` : ''}`;
    return { start: local.date.replaceAll('-', ''), end: tomorrow.toString().replaceAll('-', ''), until };
  }
  return { start: utc(sortAt), end: item.endTime ? utc(expiresAt) : undefined };
}

function notes(item: Details, url: string, until?: string) {
  return [until, item.description, url].filter(Boolean).join('\n\n');
}

export function googleCalendar(item: CalendarLesson, url: string): string {
  const { start, end, until } = interval(item);
  const params = new URLSearchParams({
    action: 'TEMPLATE', text: item.title, dates: `${start}/${end ?? start}`, details: notes(item, url, until),
  });
  const venue = location(item);
  if (venue) params.set('location', venue);
  return `https://calendar.google.com/calendar/render?${params}`;
}

function escapeText(value: string) {
  return value.replace(/[\\;,]/g, '\\$&').replace(/\r\n?|\n/g, '\\n');
}

// RFC 5545 folds at 75 octets, including the space on continuation lines.
function fold(line: string) {
  let bytes = 0;
  let result = '';
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (bytes + size > 75) {
      result += '\r\n ';
      bytes = 1;
    }
    result += char;
    bytes += size;
  }
  return result;
}

export function calendarFile(item: CalendarLesson, url: string, uid: string): string {
  const { start, end, until } = interval(item);
  const type = item.startTime ? '' : ';VALUE=DATE';
  const venue = location(item);
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Majmoo.nl//Agenda//NL', 'BEGIN:VEVENT',
    `UID:${uid}`, `DTSTAMP:${utc(new Date())}`, `DTSTART${type}:${start}`,
    ...(end ? [`DTEND${type}:${end}`] : []),
    `SUMMARY:${escapeText(item.title)}`,
    ...(venue ? [`LOCATION:${escapeText(venue)}`] : []),
    `DESCRIPTION:${escapeText(notes(item, url, until))}`, `URL:${url}`,
    'END:VEVENT', 'END:VCALENDAR', '',
  ].map(fold).join('\r\n');
}
