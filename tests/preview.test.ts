import sharp from 'sharp';
import { expect, test } from 'vitest';
import type { PublicEvent } from '../src/server/public-events.ts';
import { agendaPreview, eventPreview } from '../src/server/preview.ts';
import { renderPreview, wrapText } from '../src/server/preview-image.ts';

const event: PublicEvent = {
  slug: 'example', publicPath: '/moskee/avond', kind: 'Lezing', title: 'Een gezellige avond',
  date: '2026-12-26', startTime: '23:20', display: { date: '2026-12-27', startTime: '18:20' },
  city: 'Amsterdam', speakers: ['Ustaadh Abulfadl', 'Ustaadh Said Aberkan'], organisers: [],
  showOrganiser: false, expiresAt: new Date('2026-12-27T23:00Z'), sortAt: 0,
};

test('a chat preview starts with the displayed Dutch schedule and includes both speakers', () => {
  const preview = eventPreview(event);
  expect(preview.description).toMatch(/^Zondag 27 december 2026 · 18:20 · Amsterdam/);
  expect(preview.description).toContain('Ustaadh Abulfadl, Ustaadh Said Aberkan');
  expect(preview.alt).toContain('Een gezellige avond');
  expect(preview.alt).toContain('Lezing');
  expect(preview.imagePath).toMatch(/^\/og\/moskee\/avond\.jpg\?v=\w+$/);
  expect(eventPreview({ ...event, city: 'Utrecht' }).imagePath).not.toBe(preview.imagePath);
  expect(eventPreview({ ...event, speakers: [] }).imagePath).not.toBe(preview.imagePath);
  expect(eventPreview({ ...event, flyerUrl: '/flyers/original' }).imagePath).toBe(preview.imagePath);
});

test('date-only and online events omit absent details and misleading locations', () => {
  const bare = { ...event, display: { date: '2026-12-27' }, speakers: [], city: undefined };
  const preview = eventPreview(bare);
  expect(preview.description).toContain('Zondag 27 december 2026');
  expect(preview.description).not.toMatch(/00:00|undefined|·\s*$/);
  const online = eventPreview({ ...event, online: true, womenInPerson: false, menInPerson: false });
  expect(online.description).toContain('Online');
  expect(online.alt).not.toContain('Amsterdam');
  expect(eventPreview({ ...bare, display: { ...bare.display, endTime: '16:00' } }).description)
    .toContain('Tot 16:00');
});

test('a paused series only advertises its title and public message', () => {
  const message = 'De volgende les is nog niet bevestigd.';
  const preview = eventPreview({ ...event, message });
  expect(preview.description).toBe(message);
  expect(preview.alt).toContain(message);
  expect(JSON.stringify(preview)).not.toMatch(/december|18:20|Amsterdam|Abulfadl/);
});

test('the archive and agenda have separate share cards', async () => {
  const agenda = agendaPreview(false);
  const past = agendaPreview(true);
  expect(agenda.imagePath).not.toBe(past.imagePath);
  expect(agenda.description).not.toBe(past.description);
  const [a, b] = await Promise.all([renderPreview(agenda), renderPreview(past)]);
  expect(a.equals(b)).toBe(false);
});

test('two-line text keeps whole speaker names and balances the sample heading', () => {
  const measure = (value: string) => value.length;
  expect(wrapText(event.speakers.join(', '), 33, 2, measure).rows)
    .toEqual(['Ustaadh Abulfadl,', 'Ustaadh Said Aberkan']);
  expect(wrapText('De rust van het gebed', 16, 2, measure).rows).toEqual(['De rust van', 'het gebed']);
  expect(wrapText('ü'.repeat(30), 8, 2, measure)).toEqual({ rows: ['üüüüüüüü', 'üüüüüüü…'], truncated: true });
});

test('long, multilingual headings fit above the same readable date and city', async () => {
  const long = { ...event, title: 'الدرس الأول ' + 'İstanbul'.repeat(70), speakers: ['يوسف', 'Süleyman '.repeat(60)] };
  const regular = await renderPreview(eventPreview(event));
  const image = await renderPreview(eventPreview(long));
  expect(await sharp(image).metadata()).toMatchObject({ format: 'jpeg', width: 1200, height: 630 });
  expect(image.byteLength).toBeLessThan(300_000);
  const region = (data: Buffer, top: number, height: number) =>
    sharp(data).extract({ left: 520, top, width: 680, height }).raw().toBuffer();
  expect((await region(image, 496, 134)).equals(await region(regular, 496, 134))).toBe(true);
  expect((await region(image, 150, 280)).equals(await region(regular, 150, 280))).toBe(false);
  expect((await region(image, 496, 134)).some(value => value > 210)).toBe(true);
});
