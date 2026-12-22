import { describe, expect, it } from 'vitest';
import { createSeries, setLessonLivestreams, type Rule } from '../src/catalog/recurrence.ts';
import { decide, observe, prepare, type History, type Listing } from '../src/channel/drafts.ts';

const now = new Date('2027-01-01T10:00Z');
const original: Listing = {
  key: 'lesson', url: 'https://majmoo.nl/agenda/arabisch-voor-beginners', state: 'published',
  revision: 1, revisedAt: now.getTime(), cancelled: false, speakerIds: [],
  details: { title: 'Arabisch voor beginners', kind: 'Les', date: '2027-01-13', startTime: '19:30',
    speakers: [], organisers: [], city: 'Utrecht' },
};
const edit = (values: Partial<Listing['details']>) => ({ ...original, details: { ...original.details, ...values } });
const first = prepare(original, {}, now)!;
const shared = decide({}, first, 'share');
const update = (values: Partial<Listing['details']>, history: History = shared) => prepare(edit(values), history, now)!;
const series = (values: Partial<Rule> = {}): Listing => ({ ...original,
  series: createSeries({ frequency: 'weekly', ...values }, original.details, now) });
const announced = (item: Listing) => decide({}, prepare(item, {}, now)!, 'share');

describe('Dutch channel announcements', () => {
  it('keeps the plain text copy complete with a single link, and leaves unknown attendance out', () => {
    expect(first.text).toBe(`🟢 *Nieuwe les*\n\n*Arabisch voor beginners*\n\nWoensdag 13 januari 2027, 19:30 uur\nUtrecht\n\n${original.url}`);
    expect(first.url).toBe(original.url);
    expect(prepare(edit({ startTime: undefined }), {}, now)!.text).not.toContain('uur');
  });

  it('distinguishes a prayer reminder, a translator and a speaker', () => {
    const listing = edit({ kind: 'Lezing', startTime: '16:35', afterPrayer: 'Maghrib',
      translationCredit: 'Arabisch met Nederlandse vertaling door Ustadh Ali.', spokenLanguages: ['ar','nl'],
      locationName: 'Moskee De Bron', menInPerson: true, womenInPerson: true, online: true });
    const { text } = prepare(listing, {}, now)!;
    expect(text).toContain('🟢 *Nieuwe lezing*');
    expect(text).toContain('Maghrib is om 16:35 uur. De lezing begint na het gebed.');
    expect(text).toContain('Moskee De Bron, Utrecht');
    expect(text).toContain('Arabisch met Nederlandse vertaling door Ustadh Ali.');
    expect(text).toContain('Broeders en zusters zijn welkom. Ook online te volgen.');
    expect(text).not.toContain('Spreker');
    expect(prepare(edit({ afterPrayer: 'Maghrib', startTime: undefined }), {}, now)!.text).toContain('na het maghribgebed');
  });

  it('converts an international overnight online lesson and preserves its complete link under length pressure', () => {
    const listing = edit({ title: 'خطاب '.repeat(1200), startTime: '23:30', timeZone: 'America/New_York',
      endTime: '02:30', endDate: '2027-01-14', online: true, womenInPerson: false, menInPerson: false });
    const { text } = prepare(listing, {}, now)!;
    expect(text).toContain('Donderdag 14 januari 2027, 05:30');
    expect(text).toContain('08:30');
    expect(text).toContain('Alleen online');
    expect(text).not.toContain('Utrecht');
    expect(text.length).toBeLessThanOrEqual(4096);
    expect(text.endsWith(original.url)).toBe(true);
    expect(prepare({ ...listing, url: `${original.url}${'a'.repeat(4100)}` }, {}, now)?.manual).toBe(true);
  });

  it('ignores flyer, description, title spelling, list order, aliases and old dates', () => {
    expect(prepare({ ...edit({ title: 'Betere titel', description: 'test' }), revision: 4, url: 'https://majmoo.nl/a/b' },
      shared, now)).toBeUndefined();
    const languages = announced(edit({ spokenLanguages: ['nl','ar'] }));
    expect(update({ spokenLanguages: ['ar','nl'] }, languages)).toBeUndefined();
    expect(prepare(original, {}, new Date('2027-01-14T12:00Z'))).toBeUndefined();
    const named = { ...edit({ speakers: ['Ali'] }), speakerIds: ['a'] };
    expect(prepare({ ...edit({ speakers: ['Alie'] }), speakerIds: ['a'] }, announced(named), now)).toBeUndefined();
  });
});

it('explains only the net change since sharing and suppresses a reversal', () => {
  expect(update({ startTime: '20:00' }).text).toContain('De les van woensdag 13 januari begint om 20:00 uur in plaats van 19:30 uur.');
  expect(update({ startTime: '20:15' }).text).toContain('20:15 uur in plaats van 19:30 uur');
  expect(prepare(original, shared, now)).toBeUndefined();
  expect(update({ date: '2027-01-15', city: 'Delft' }).text).toMatch(/13 januari.*15 januari/s);
  expect(update({ city: 'Delft' }).text).toMatch(/Utrecht.*Delft/s);
  expect(update({ spokenLanguages: ['nl'] }).text).toContain('Nederlands');
  expect(update({ translationCredit: 'Met vertaling door Ali.' }).text).toContain('Ali');
  expect(update({ womenInPerson: false }).text).toContain('zusters');
  expect(update({ menInPerson: true }).text).toContain('broeders');
  expect(update({ online: true }).text).toContain('online');
  const live = (id: string) => edit({ online: true, livestreams: [{ label: 'YouTube', url: `https://example.org/${id}` }] });
  expect(prepare(live('b'), announced(live('a')), now)?.text).toMatch(/livestream/i);
});

it('keeps skips separate from shared values through another decision and clears a reverted suppression', () => {
  const withSpeaker = { ...edit({ speakers: ['Ali'] }), speakerIds: ['1'] };
  const skip = decide(shared, prepare(withSpeaker, shared, now)!, 'skip');
  expect(prepare(withSpeaker, skip, now)).toBeUndefined();
  const time = { ...withSpeaker, details: { ...withSpeaker.details, startTime: '20:15' } };
  const draft = prepare(time, skip, now)!;
  expect(draft.text).toContain('20:15');
  expect(draft.text).not.toContain('Ali');
  const next = JSON.parse(JSON.stringify(decide(skip, draft, 'share')));
  expect(prepare(time, next, now)).toBeUndefined();
  expect(prepare(withSpeaker, observe(original, skip), now)?.text).toContain('Ali');
  const dismissed = decide({}, first, 'skip');
  expect(prepare({ ...original, revision: 2 }, dismissed, now)).toBeUndefined();
  expect(update({ city: 'Delft' }, dismissed).text).toContain('Nieuwe les');
});

it('distinguishes ordinary withdrawals from cancellations and removes dead links', () => {
  const withdrawn = { ...original, state: 'withdrawn' as const };
  const cancelled = { ...withdrawn, cancelled: true };
  expect(prepare(withdrawn, shared, now)).toBeUndefined();
  expect(prepare(cancelled, {}, now)).toBeUndefined();
  const notice = prepare(cancelled, shared, now)!;
  expect(notice.text).toContain('🔴 *Geannuleerd*');
  expect(notice.text).not.toContain('https:');
  expect(notice.url).toBeUndefined();
  expect(prepare(cancelled, decide(shared, notice, 'share'), now)).toBeUndefined();
});

describe('series', () => {
  const history = announced(series());
  it('updates an ongoing stream saved in history, then retires the update at the end of the lesson', () => {
    const item = series();
    item.details = { ...item.details, online: true, endTime: '21:00' };
    const before = announced(item);
    const during = new Date('2027-01-13T19:00Z');
    item.series = setLessonLivestreams(item.series!, item.details, item.details.date,
      [{ label: 'Live', url: 'https://example.test/live' }], during);
    expect(prepare(item, before, during)?.text).toMatch(/13 januari.*livestream/s);
    expect(prepare(item, before, new Date('2027-01-13T20:01Z'))).toBeUndefined();
  });
  it('keeps the previous location when a venue change was skipped', () => {
    const skipped = decide(shared, update({ city: 'Delft' }), 'skip');
    const draft = update({ city: 'Delft', startTime: '20:00' }, skipped);
    expect(draft.text).not.toContain('Delft');
    expect(decide(skipped, draft, 'share').shared?.details.city).toBe('Utrecht');
  });
  it('ignores a past break and does not announce a change for a date during a break', () => {
    expect(prepare(series({ breaks: [{ from: '2026-12-01', to: '2026-12-07' }] }), history, now)).toBeUndefined();
    const breaks = [{ from: '2027-01-20', to: '2027-01-25' }];
    const item = series({ breaks, exceptions: [{ date: '2027-01-20', cancelled: true }] });
    expect(prepare(item, announced(series({ breaks })), now)).toBeUndefined();
  });
  it('allows seven days from a stop when an expired confirmation left no upcoming date', () => {
    const item = series({ confirmEveryMonths: 1 });
    const stopped = { ...item, revisedAt: Date.parse('2027-03-01T10:00Z'), series: { ...item.series!, stopped: true } };
    expect(prepare(stopped, announced(item), new Date('2027-03-07T10:00Z'))?.text).toContain('gestopt');
    expect(prepare(stopped, announced(item), new Date('2027-03-09T10:00Z'))).toBeUndefined();
  });
  it('does not extend the deadline for a stop when a flyer changes', () => {
    const stopped = series();
    stopped.series = { ...stopped.series!, stopped: true, settledAt: now.getTime() };
    stopped.revisedAt = Date.parse('2027-01-15T10:00Z');
    expect(prepare(stopped, history, new Date('2027-01-15T11:00Z'))).toBeUndefined();
  });
  it('keeps the identifying date when a speaker list needs condensing', () => {
    const listing = edit({ speakers: Array(500).fill('Ustadh Ali') });
    expect(prepare(listing, {}, now)?.text).toContain('13 januari 2027, 19:30 uur');
  });
  it('does not use a publication time as the start of a cancelled overnight date', () => {
    const night = { ...original.details, endDate: '2027-01-14', endTime: '01:00' };
    const cancelled = { ...series({ exceptions: [{ date: night.date, cancelled: true }] }), details: night };
    const before = announced({ ...series(), details: night });
    expect(prepare(cancelled, before, new Date('2027-01-14T22:59Z'))?.text).toContain('Geannuleerd');
    expect(prepare(cancelled, before, new Date('2027-01-14T23:00Z'))).toBeUndefined();
  });
  it('announces once and distinguishes later dated changes from the natural passage of time', () => {
    expect(prepare(series(), {}, now)?.text).toContain('🔵 *Nieuwe lessenreeks*');
    expect(prepare(series(), history, new Date('2027-01-17T10:00Z'))).toBeUndefined();
    const move = series({ exceptions: [{ date: '2027-02-24', moveTo: '2027-02-25', startTime: '21:00' }] });
    expect(prepare(move, history, now)?.text).toMatch(/24 februari.*25 februari.*21:00/s);
    expect(prepare(series({ breaks: [{ from: '2027-01-18', to: '2027-01-24' }] }), history, now)?.text).toContain('18 januari');
    expect(prepare(series({ until: '2027-04-14' }), history, now)?.text).toContain('14 april');
    expect(prepare({ ...original, series: { ...series().series!, stopped: true } }, history, now)?.text).toContain('gestopt');
  });
  it('keeps a cancellation of the last date through the Dutch day and reports its restoration', () => {
    const item = series({ weeks: 1 });
    const cancelled = series({ weeks: 1, exceptions: [{ date: '2027-01-13', cancelled: true }] });
    const before = announced(item);
    const draft = prepare(cancelled, before, new Date('2027-01-13T22:59Z'))!;
    expect(draft.text).toContain('De les van woensdag 13 januari in Utrecht gaat niet door.');
    expect(draft.text).toContain(original.url);
    expect(prepare(cancelled, before, new Date('2027-01-13T23:00Z'))).toBeUndefined();
    expect(prepare(item, decide(before, draft, 'share'), now)?.text).toContain('gaat toch door');
  });
});
