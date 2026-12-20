import { expect, it } from 'vitest';
import { calendarFile, googleCalendar, subscriptionCalendar } from '../src/catalog/calendar';
import type { Details } from '../src/catalog/recurrence';

const lesson: Details = {
  title: 'Vragen & antwoorden', date: '2099-01-01', kind: 'Les', speakers: [], organisers: [],
};
const url = 'https://majmoo.nl/agenda/les';
const file = (item: Details) => calendarFile(item, url, 'test@majmoo.nl');
const google = (item: Details) => new URL(googleCalendar(item, url)).searchParams;

const site = new URL('https://majmoo.nl');
const revisedAt = new Date('2026-12-18T18:24:11Z');

it('returns a named empty subscription when nothing is scheduled', () => {
  const data = subscriptionCalendar([], site);
  expect(data).toMatch(/^BEGIN:VCALENDAR\r\nVERSION:2.0\r\n/);
  expect(data).toContain('X-WR-CALNAME:Majmoo.nl\r\n');
  expect(data).toContain('BEGIN:VTIMEZONE\r\nTZID:UTC\r\nBEGIN:STANDARD\r\n');
  expect(data).toContain('DTSTART:19700101T000000\r\nTZOFFSETFROM:+0000\r\nTZOFFSETTO:+0000\r\n');
  expect(data).toContain('END:STANDARD\r\nEND:VTIMEZONE\r\n');
  expect(data).not.toContain('VEVENT');
  expect(data.endsWith('END:VCALENDAR\r\n')).toBe(true);
});

it('keeps forbidden control characters out of calendar text without losing tabs or line breaks', () => {
  const data = file({ ...lesson, title: 'Les\u0007 1', description: 'Dag\t1\fPagina 2\u007f\nEinde' });
  expect(data).toContain('SUMMARY:Les 1\r\n');
  expect(data).toContain('DESCRIPTION:Dag\t1 Pagina 2\\nEinde');
});

it('keeps the stored revision time on refresh', () => {
  const entry = { lesson, slug: 'lesson', publicPath: '/agenda/les', revision: 1, revisedAt };
  const data = subscriptionCalendar([entry], site);
  expect(data).toContain('DTSTAMP:20261218T182411Z\r\n');
});

it('exports free occurrences with stable identities, practical notes and no alarms', () => {
  const base = { publicPath: '/agenda/les', revision: 3, slug: 'example', revisedAt };
  const data = subscriptionCalendar([
    { ...base, lesson: { ...lesson, originalDate: '2098-12-31', startTime: '19:30', speakers: ['Ali', 'باسم'],
      organisers: [{ name: 'De Bron', description: null }], spokenLanguages: ['ar', 'nl'], online: true,
      livestreams: [{ label: 'Luister\nBEGIN:VALARM', url: 'https://example.org/live' }] } },
    { ...base, slug: 'another', lesson },
  ], site);
  for (const line of data.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  const text = data.replaceAll('\r\n ', '');
  expect(text.match(/^BEGIN:VEVENT/gm)).toHaveLength(2);
  expect(text.match(/^TRANSP:TRANSPARENT/gm)).toHaveLength(2);
  expect(text.match(/^SEQUENCE:3/gm)).toHaveLength(2);
  expect(text).toContain('UID:example-2098-12-31@majmoo.nl');
  expect(text).toContain('UID:another@majmoo.nl');
  expect(text).toContain('DTSTART:20990101T183000Z');
  expect(text).toContain('DTSTART;VALUE=DATE:20990101');
  expect(text).not.toMatch(/^(BEGIN:VALARM|RRULE:|DTEND:)/m);
  expect(text).toContain('LOCATION:Online');
  expect(text).toMatch(/DESCRIPTION:.*Ali.*باسم.*Arabisch en Nederlands.*De Bron.*Luister\\nBEGIN:VALARM.*https:\/\/example.org\/live/);
  expect(text).toContain(`URL:${url}`);
});

it('keeps the second Dutch 02:30 when the organiser published in UTC', () => {
  const item = { ...lesson, date: '2027-10-31', timeZone: 'UTC', startTime: '01:30', endTime: '02:15' };
  expect(file(item)).toContain('DTSTART:20271031T013000Z\r\nDTEND:20271031T021500Z');
  expect(google(item).get('dates')).toBe('20271031T013000Z/20271031T021500Z');
});

it('exports the Amsterdam instants across an overnight daylight saving change', () => {
  const night = { ...lesson, date: '2026-03-28', startTime: '23:30', endDate: '2026-03-29', endTime: '03:30',
    locationName: 'De Bron', address: 'Singel 11', postalCode: '2311 AB', city: 'Leiden' };
  const data = file(night);
  expect(data).toContain('DTSTART:20260328T223000Z\r\nDTEND:20260329T013000Z');
  expect(data).toContain('LOCATION:De Bron\\, Singel 11\\, 2311 AB Leiden');
  expect(data).toContain(`URL:${url}`);
  const params = google(night);
  expect(params.get('dates')).toBe('20260328T223000Z/20260329T013000Z');
  expect(params.get('text')).toBe('Vragen & antwoorden');
  expect(params.get('details')).toContain(url);
  expect(params.get('location')).toBe('De Bron, Singel 11, 2311 AB Leiden');
});

it('uses a date reminder without a start and does not invent an end at midnight', () => {
  expect(file(lesson)).toContain('DTSTART;VALUE=DATE:20990101');
  expect(google(lesson).get('dates')).toBe('20990101/20990102');
  expect(file({ ...lesson, endTime: '19:30' })).toContain('19:30');
  const timed = { ...lesson, date: '2026-10-25', startTime: '02:30' };
  expect(file(timed)).toContain('DTSTART:20261025T003000Z');
  expect(file(timed)).not.toContain('DTEND');
  expect(google(timed).get('dates')).toBe('20261025T003000Z/20261025T003000Z');
});

it('preserves multilingual text while preventing injected calendar properties', () => {
  const title = 'Les; deel 1, ' + 'درس 📚'.repeat(12);
  const data = file({ ...lesson, title, description: 'Pad\\deel\r\nEND:VEVENT\nBEGIN:VEVENT\rRRULE:FREQ=DAILY' });
  expect(data.endsWith('END:VCALENDAR\r\n')).toBe(true);
  for (const line of data.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  const unfolded = data.replaceAll('\r\n ', '');
  expect(unfolded).toContain('SUMMARY:Les\\; deel 1\\, ' + 'درس 📚'.repeat(12));
  expect(unfolded).toContain('Pad\\\\deel\\nEND:VEVENT\\nBEGIN:VEVENT\\nRRULE:FREQ=DAILY');
  expect(unfolded.match(/^BEGIN:VEVENT/gm)).toHaveLength(1);
  expect(unfolded).not.toMatch(/^RRULE:/m);
});
