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

export function subscriptionCalendar(entries: CalendarEntry[], site: URL, now: Date): string {
  const stamp = utc(now);
  const lines = ['NAME:Majmoo.nl', 'X-WR-CALNAME:Majmoo.nl'];
  for (const { lesson, slug, publicPath, revision } of entries) {
    const url = new URL(publicPath, site).href;
    lines.push(...calendarEvent(lesson, url, calendarUid(slug, lesson.originalDate), stamp, revision));
  }
  return calendar(lines);
}
