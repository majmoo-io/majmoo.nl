import { Temporal } from '@js-temporal/polyfill';
import { languageLabel, languageList } from './languages.ts';
import { location } from './location.ts';
import type { Details } from './recurrence.ts';
import { bounds, dutchSchedule, formatDay } from './schedule.ts';

const utc = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');

type CalendarLesson = Details & { sortAt?: number; expiresAt?: Date | number };

export type CalendarEntry = {
  lesson: CalendarLesson & { originalDate?: string };
  slug: string;
  publicPath: string;
  revision: number;
  revisedAt: Date;
};

export function calendarUid(slug: string, originalDate?: string) {
  return `${slug}${originalDate ? `-${originalDate}` : ''}@majmoo.nl`;
}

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
  return value.replace(/\f/g, ' ').replace(/[\x00-\x08\x0b\x0e-\x1f\x7f]/g, '')
    .replace(/[\\;,]/g, '\\$&').replace(/\r\n?|\n/g, '\\n');
}

// RFC 5545 counts the leading space on continuation lines toward the 75 octets
function fold(line: string) {
  if (Buffer.byteLength(line) <= 75) return line;
  const bytes = Buffer.from(line);
  const parts: string[] = [];
  let start = 0;
  while (start < bytes.length) {
    let end = Math.min(start + (start ? 74 : 75), bytes.length);
    // Back up to the start of the next UTF-8 character
    while (end < bytes.length && (bytes[end] & 0xc0) === 0x80) end--;
    parts.push(bytes.toString('utf8', start, end));
    start = end;
  }
  return parts.join('\r\n ');
}

function practicalDetails(item: Details) {
  const { speakers, spokenLanguages, organisers, livestreams } = item;
  return [
    speakers.length && `${speakers.length === 1 ? 'Spreker' : 'Sprekers'}: ${speakers.join(', ')}`,
    spokenLanguages?.length && `${languageLabel(spokenLanguages)}: ${languageList(spokenLanguages)}`,
    organisers.length && `${organisers.length === 1 ? 'Organisator' : 'Organisatoren'}: ${organisers.map(o => o.name).join(', ')}`,
    ...livestreams?.map(link => `${link.label}: ${link.url}`) ?? [],
  ].filter(Boolean).join('\n');
}

function calendarEvent(item: CalendarLesson, url: string, uid: string, stamp: string, revision?: number) {
  const { start, end, until } = interval(item);
  const type = item.startTime ? '' : ';VALUE=DATE';
  const subscribed = revision !== undefined;
  const venue = location(item) || (subscribed && item.online ? 'Online' : '');
  const description = [subscribed && practicalDetails(item), notes(item, url, until)].filter(Boolean).join('\n\n');
  return [
    'BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${stamp}`,
    ...(subscribed ? [`SEQUENCE:${revision}`, 'TRANSP:TRANSPARENT'] : []),
    `DTSTART${type}:${start}`,
    ...(end ? [`DTEND${type}:${end}`] : []),
    `SUMMARY:${escapeText(item.title)}`,
    ...(venue ? [`LOCATION:${escapeText(venue)}`] : []),
    `DESCRIPTION:${escapeText(description)}`, `URL:${url}`, 'END:VEVENT',
  ];
}

function calendar(lines: string[]) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Majmoo.nl//Agenda//NL',
    ...lines, 'END:VCALENDAR', '',
  ].map(fold).join('\r\n');
}

export function calendarFile(item: CalendarLesson, url: string, uid: string): string {
  return calendar(calendarEvent(item, url, uid, utc(new Date())));
}

export function subscriptionCalendar(entries: CalendarEntry[], site: URL): string {
  const lines = ['NAME:Majmoo.nl', 'X-WR-CALNAME:Majmoo.nl'];
  // RFC 5545 requires a component even when the last event has been withdrawn
  if (!entries.length) lines.push(
    'BEGIN:VTIMEZONE', 'TZID:UTC', 'BEGIN:STANDARD', 'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0000', 'TZOFFSETTO:+0000', 'END:STANDARD', 'END:VTIMEZONE',
  );
  for (const { lesson, slug, publicPath, revision, revisedAt } of entries) {
    const url = new URL(publicPath, site).href;
    lines.push(...calendarEvent(lesson, url, calendarUid(slug, lesson.originalDate), utc(revisedAt), revision));
  }
  return calendar(lines);
}
