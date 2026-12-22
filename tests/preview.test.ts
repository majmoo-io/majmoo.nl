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

test('cancellation scopes survive long titles and replace practical details in the image', async () => {
  const title = 'تعلّم اللغة العربية '.repeat(60);
  const ordinary = eventPreview({ ...event, title });
  for (const cancellation of ['date', 'series'] as const) {
    const preview = eventPreview({ ...event, title, cancellation });
    const scope = cancellation === 'date' ? 'zondag 27 december 2026' : 'resterende lessen';
    for (const text of [preview.title, preview.description, preview.alt]) {
      expect(text).toMatch(/^Geannuleerd/);
      expect(text.toLowerCase()).toContain(scope);
      expect(text).not.toMatch(/18:20|Amsterdam/);
    }
    expect(preview.cover.kind).toBe('Geannuleerd');
    expect(preview.cover.date).toContain('27 december 2026');
    expect(preview.cover.details).toBe(cancellation === 'date'
      ? 'Deze lezing gaat niet door.' : 'De resterende lessen gaan niet door.');
    expect(preview.imagePath).not.toBe(ordinary.imagePath);
    expect((await renderPreview(preview)).equals(await renderPreview(ordinary))).toBe(false);
  }
});

test('a shared Dutch day identifies the cancelled slot on the cover without advertising the confirmed time', () => {
  const following = [{ ...event, date: '2026-12-27', originalDate: '2026-12-27', expiresAt: +event.expiresAt,
    display: { date: '2026-12-27', startTime: '20:00' } }];
  for (const [display, expected] of [
    [event.display, 'om 18:20 uur'],
    [{ date: '2026-12-27', endTime: '17:00' }, '(tot 17:00 uur)'],
    [{ date: '2026-12-27' }, '(zonder tijdstip)'],
  ] as const) {
    const preview = eventPreview({ ...event, display, cancellation: 'date', following });
    expect(preview.cover.date).toBe(`Zondag 27 december 2026 ${expected}`);
    expect(preview.title).toContain(expected);
    expect(preview.description).toContain(expected);
    expect(preview.alt).toContain(expected);
    expect(JSON.stringify(preview)).not.toMatch(/20:00|00:00|Amsterdam/);
  }
});

test('date-only and online events omit absent details and misleading locations', () => {
  const bare = { ...event, display: { date: '2026-12-27' }, speakers: [], city: undefined };
  const preview = eventPreview(bare);
  expect(preview.description).toBe('Zondag 27 december 2026 · Online');
  expect(preview.description).not.toMatch(/00:00|undefined|·\s*$/);
  const online = eventPreview({ ...event, online: true, womenInPerson: false, menInPerson: false });
  expect(online.description).toContain('Online');
  expect(online.alt).not.toContain('Amsterdam');
  expect(eventPreview({ ...bare, display: { ...bare.display, endTime: '16:00' } }).description)
    .toContain('Tot 16:00');
});

test('a physical venue, address or postal code takes precedence over the missing-location fallback', () => {
  const place = { ...event, city: undefined, address: 'Singel 42', postalCode: '1012 AB' };
  expect(eventPreview({ ...place, locationName: 'De Horizon' }).cover.details).toBe('18:20 · De Horizon');
  expect(eventPreview(place).cover.details).toBe('18:20 · Singel 42');
  expect(eventPreview({ ...place, address: undefined }).cover.details).toBe('18:20 · 1012 AB');
  expect(eventPreview({ ...event, city: undefined }).cover.details).toBe('18:20 · Online');
});

test('a series uses the same displayed schedule and place as a one-off and refreshes when moved', () => {
  const series = { ...event, repetition: 'Wekelijks', organisers: [{ name: 'De Maan', description: null }] };
  const active = eventPreview(series);
  expect(active.cover.date).toBe('Zondag 27 december 2026');
  expect(active.cover.details).toBe('18:20 · Amsterdam');
  expect(active).toEqual(eventPreview({ ...event, organisers: series.organisers }));
  const moved = eventPreview({ ...series, display: { date: '2027-01-03' }, city: 'Utrecht' });
  expect(moved.imagePath).not.toBe(active.imagePath);
  expect(moved.description).toBe('Zondag 3 januari 2027 · Utrecht · Ustaadh Abulfadl, Ustaadh Said Aberkan · De Maan');
});

test('without a confirmed lesson the card still shows a place without recycling a date or time', async () => {
  const paused = { ...event, repetition: 'Wekelijks', message: 'De volgende les is nog niet bevestigd.' };
  const card = eventPreview(paused);
  expect(JSON.stringify(card)).not.toMatch(/december|18:20|volgende les|Wekelijks/);
  expect(card.cover.details).toBe('Amsterdam');
  const online = eventPreview({ ...paused, city: undefined });
  expect(online.cover.details).toBe('Online');
  const footer = async (data: typeof card) => sharp(await renderPreview(data))
    .extract({ left: 50, top: 530, width: 650, height: 75 }).raw().toBuffer();
  expect((await footer(card)).equals(await footer(online))).toBe(false);
});

test('organiser names appear on the image even when the agenda row omits them', async () => {
  const organisers = ['De Maan', 'De Zon'].map(name => ({ name, description: null }));
  const both = eventPreview({ ...event, organisers });
  const single = eventPreview({ ...event, organisers: organisers.slice(0, 1) });
  expect(both.cover.organisers).toBe('De Maan, De Zon');
  expect(JSON.stringify(both)).not.toContain('Organisatie:');
  expect(both.alt).toContain('De Maan, De Zon');
  expect(both.description).toContain('De Maan, De Zon');
  expect(single.imagePath).not.toBe(both.imagePath);
  expect((await renderPreview(single)).equals(await renderPreview(both))).toBe(false);
});

test('an overnight end-only time leaves room for the location and footer', async () => {
  const display = { date: '2027-09-22', endDate: '2027-09-23', endTime: '01:30' };
  const preview = eventPreview({ ...event, city: 'Rotterdam', display });
  expect(preview.cover.details).toBe('Tot 23 sep 01:30 · Rotterdam');
  const footer = async (card: typeof preview) => sharp(await renderPreview(card))
    .extract({ left: 976, top: 540, width: 224, height: 66 }).raw().toBuffer();
  const logo = await footer(preview);
  expect(logo.some(value => value > 210)).toBe(true);
  expect(logo.equals(await footer(eventPreview({ ...event, city: 'Rotterdam '.repeat(20) })))).toBe(true);
});

test('full-width Arabic titles have a clear gap between lines', async () => {
  const title = 'الدرس الثاني في أحكام الصلاة والوضوء وأركان الإسلام';
  const image = await renderPreview(eventPreview({ ...event, title, speakers: [] }));
  const text = await sharp(image).extract({ left: 50, top: 126, width: 1100, height: 330 })
    .greyscale().raw().toBuffer();
  const rows = Array.from({ length: 330 }, (_, i) =>
    text.subarray(i * 1100, (i + 1) * 1100).some(value => value > 180) ? '#' : '.').join('');
  expect(rows).toMatch(/#{30,}\.{5,}#{30,}/);
  expect(text.subarray(0, 1100 * 20).every(value => value < 60)).toBe(true);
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

test('a long title balances its last two lines without leaving a single short word', () => {
  const { rows } = wrapText('Een voorbeeld van goed gedrag in de les', 18, 4, text => text.length);
  expect(rows).toEqual(['Een voorbeeld van', 'goed gedrag', 'in de les']);
});

test('long, multilingual headings fit above the same readable date and city', async () => {
  const long = { ...event, title: 'الدرس الأول ' + 'İstanbul'.repeat(70), speakers: ['يوسف', 'Süleyman '.repeat(60)] };
  const regular = await renderPreview(eventPreview(event));
  const image = await renderPreview(eventPreview(long));
  expect(await sharp(image).metadata()).toMatchObject({ format: 'jpeg', width: 1200, height: 630 });
  expect(image.byteLength).toBeLessThan(300_000);
  const region = (data: Buffer, top: number, height: number) =>
    sharp(data).extract({ left: 0, top, width: 1200, height }).raw().toBuffer();
  expect((await region(image, 496, 134)).equals(await region(regular, 496, 134))).toBe(true);
  expect((await region(image, 150, 280)).equals(await region(regular, 150, 280))).toBe(false);
  expect((await region(image, 496, 134)).some(value => value > 210)).toBe(true);
});
