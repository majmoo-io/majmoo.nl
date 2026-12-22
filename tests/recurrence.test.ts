import { describe, expect, it } from 'vitest';
import { eventInput } from '../src/catalog/event';
import {
  createSeries, editSeries, occurrences, onDate, readerSchedule, seriesInfo, setLessonLivestreams, subscriptionOccurrences,
  type Details, type Rule,
} from '../src/catalog/recurrence';

const start = new Date('2027-01-01T10:00:00Z');
const lesson: Details = {
  title: 'Les', kind: 'Les', date: '2027-01-06', startTime: '19:30', endTime: '21:00',
  city: 'Rotterdam', speakers: ['Ali'], organisers: [{ name: 'De Bron', description: null }],
};
const weekly: Rule = { frequency: 'weekly' };
it('clears, overrides and restores channel details per original date without changing past dates', () => {
  const template = { ...lesson, afterPrayer: 'Maghrib' as const, translationCredit: 'Met vertaling.' };
  const date = '2027-01-13';
  const series = createSeries({ ...weekly, exceptions: [
    { date, moveTo: '2027-01-14', afterPrayer: null, translationCredit: null },
    { date: '2027-01-20', afterPrayer: 'Isha', translationCredit: 'Door Ali.' },
  ] }, template, start);
  expect(onDate(series, template, '2027-01-14')?.translationCredit).toBeUndefined();
  expect(onDate(series, template, '2027-01-14')?.afterPrayer).toBeUndefined();
  expect(onDate(series, template, '2027-01-20')).toMatchObject({ afterPrayer: 'Isha', translationCredit: 'Door Ali.' });
  const next = { ...template, afterPrayer: 'Asr' as const };
  const reset = editSeries(series, template, next, { recurrence: { exceptions: [{ date, reset: true }] } },
    new Date('2027-01-07T10:00Z'));
  expect(onDate(reset, next, date)).toMatchObject({ afterPrayer: 'Asr', translationCredit: template.translationCredit });
  expect(onDate(reset, next, template.date)?.afterPrayer).toBe('Maghrib');
});
const youtube = [{ label: 'YouTube', url: 'https://youtube.com/@voorbeeld/live' }];
const mixlr = [{ label: 'Mixlr', url: 'https://mixlr.com/voorbeeld' }];
const dates = (rule: Rule, details = lesson) =>
  occurrences(createSeries(rule, details, start), details, start, false).map(o => o.date);

describe('reader schedule', () => {
  const first = '2027-01-06';
  const second = '2027-01-13';
  const cancel = (date: string) => ({ date, cancelled: true as const });
  const update = (date: string) => ({ recurrence: { exceptions: [cancel(date)] } });

  it('preserves a cancelled move and reset without changing confirmed history or the feed', () => {
    const moved = createSeries({ ...weekly, exceptions: [
      { date: first, moveTo: '2027-01-08', startTime: '18:30', city: 'Delft', spokenLanguages: ['ar'] },
    ] }, lesson, start);
    const series = editSeries(moved, lesson, lesson, update(first), start);
    const result = readerSchedule(series, lesson, start);
    expect(result.dates[0]).toMatchObject({ date: '2027-01-08', originalDate: first, startTime: '18:30',
      city: 'Delft', spokenLanguages: ['ar'] });
    expect(result.cancelled).toBe(true);
    expect(result.dates[1].date).toBe(second);
    const end = new Date('2027-01-08T20:00Z');
    expect(readerSchedule(series, lesson, end).dates[0].date).toBe(second);
    expect(onDate(series, lesson, '2027-01-08')).toBeUndefined();
    expect(occurrences(series, lesson, end, true)).toEqual([]);
    expect(subscriptionOccurrences(series, lesson, start)[0].date).toBe(second);
    const reset = editSeries(series, lesson, lesson, { recurrence: { exceptions: [{ date: first, reset: true }] } }, start);
    expect(readerSchedule(reset, lesson, start)).toMatchObject({ cancelled: false, laterCancelled: [] });
    expect(readerSchedule(reset, lesson, start).dates[0].date).toBe(first);
  });

  it.each([1, 2])('lets a publisher restore a future move after its original date in a %i-week course', weeks => {
    const move = { date: first, moveTo: '2027-01-08', startTime: '18:30', city: 'Delft' };
    const series = createSeries({ ...weekly, weeks, exceptions: [move] }, lesson, start);
    const between = new Date('2027-01-07T10:00Z');
    const cancelled = editSeries(series, lesson, lesson, update(first), between);
    expect(() => editSeries(cancelled, lesson, lesson, {
      recurrence: { exceptions: [{ date: first, reset: true }] },
    }, between)).toThrow();
    const restored = editSeries(cancelled, lesson, lesson, { recurrence: { exceptions: [move] } }, between);
    expect(readerSchedule(restored, lesson, between)).toMatchObject({ cancelled: false, laterCancelled: [] });
    expect(onDate(restored, lesson, move.moveTo)).toMatchObject({ originalDate: first, startTime: '18:30', city: 'Delft' });
  });

  it('resolves a same-day replacement before expiry filtering, even if cancelled or moved away', () => {
    const replacement = { date: second, moveTo: first, startTime: '15:00', endTime: '16:00', city: 'Delft' };
    const series = createSeries({ ...weekly, exceptions: [cancel(first), replacement] }, lesson, start);
    expect(readerSchedule(series, lesson, start).cancelled).toBe(false);
    const later = new Date('2027-01-06T15:00Z');
    expect(readerSchedule(series, lesson, later).dates[0].date).toBe('2027-01-20');
    const moved = editSeries(series, lesson, lesson, { recurrence: {
      exceptions: [{ ...replacement, moveTo: '2027-01-07' }],
    } }, start);
    expect(readerSchedule(moved, lesson, later).cancelled).toBe(true);
    const cancelled = editSeries(series, lesson, lesson, update(second), start);
    expect(readerSchedule(cancelled, lesson, start).dates[0]).toMatchObject({ date: first, city: 'Delft' });
    const after = readerSchedule(cancelled, lesson, later);
    expect(after.cancelled).toBe(false);
    expect(after.dates[0].date).toBe('2027-01-20');
  });

  it('reveals the still-live original cancellation if its later replacement moves away', () => {
    const replacement = { date: second, moveTo: first, startTime: '20:00', city: 'Leiden' };
    const series = createSeries({ ...weekly, exceptions: [cancel(first), replacement] }, lesson, start);
    const during = new Date('2027-01-06T18:45Z');
    const moved = editSeries(series, lesson, lesson, { recurrence: {
      exceptions: [{ ...replacement, moveTo: '2027-01-07' }],
    } }, during);
    const result = readerSchedule(moved, lesson, during);
    expect(result.cancelled).toBe(true);
    expect(result.dates[0]).toMatchObject({ date: first, startTime: '19:30', city: 'Rotterdam' });
    expect(readerSchedule(moved, lesson, new Date('2027-01-06T20:00Z')).dates[0].date).toBe('2027-01-07');
  });

  it('does not revive a missed bare cancellation when reconfirming with a later clock', () => {
    const series = createSeries({ ...weekly, confirmEveryMonths: 1, exceptions: [cancel('2027-02-10')] }, lesson, start);
    const late = new Date('2027-02-10T18:45Z');
    const changed = { ...lesson, startTime: '20:00' };
    const confirmed = editSeries(series, lesson, changed, { confirm: true }, late);
    expect(readerSchedule(confirmed, changed, late).dates[0].date).toBe('2027-02-17');
  });

  it('keeps three confirmed lessons alongside notices in the next three slots only', () => {
    const series = createSeries({ ...weekly, exceptions: [first, second, '2027-01-27', '2027-02-03'].map(cancel) }, lesson, start);
    const result = readerSchedule(series, lesson, start);
    expect(result.dates.map(o => o.date)).toEqual([first, '2027-01-20', '2027-02-10', '2027-02-17']);
    expect(result.laterCancelled.map(o => o.date)).toEqual([second, '2027-01-27']);
    expect(readerSchedule(series, lesson, new Date('2027-01-06T20:00Z')).dates[0].date).toBe(second);
  });

  it('expires the last notice at its overnight end even through an unrelated edit', () => {
    const long = { ...lesson, endDate: '2027-01-07', endTime: '01:30' };
    const series = createSeries({ ...weekly, weeks: 2, exceptions: [cancel(second)] }, long, start);
    const during = new Date('2027-01-14T00:29Z');
    expect(readerSchedule(series, long, during).dates.map(o => o.date)).toEqual([second]);
    expect(readerSchedule(series, long, new Date('2027-01-14T00:30Z')).dates).toEqual([]);
    const active = createSeries({ ...weekly, exceptions: [cancel(second)] }, long, start);
    const edited = editSeries(active, long, lesson, {}, new Date('2027-01-13T19:00Z'));
    expect(readerSchedule(edited, lesson, during).dates[0].date).toBe(second);
  });

  it('honours source midnight, clock gaps, breaks, stops and confirmation cutoffs', () => {
    const floating = { ...lesson, startTime: undefined, endTime: undefined, timeZone: 'Asia/Tokyo' };
    const series = createSeries({ ...weekly, exceptions: [cancel(first), cancel(second), cancel('2027-02-10')],
      breaks: [{ from: second, to: second }], confirmEveryMonths: 1 }, floating, start);
    const end = new Date('2027-01-06T15:00Z');
    expect(readerSchedule(series, floating, new Date(+end - 1)).cancelled).toBe(true);
    expect(readerSchedule(series, floating, end).dates.map(o => o.date)).toEqual(['2027-01-20', '2027-01-27', '2027-02-03']);
    expect(readerSchedule(series, floating, end).laterCancelled).toEqual([]);
    expect(readerSchedule({ ...series, stopped: true }, floating, start).dates).toEqual([]);
    const spring = { ...lesson, date: '2027-03-21', startTime: '02:30' };
    const gap = createSeries({ ...weekly, exceptions: [cancel('2027-03-28')] }, spring, start);
    expect(readerSchedule(gap, spring, start).laterCancelled).toEqual([]);
  });

  it('keeps only ongoing cancellation notices through their exact expiry after a stop', () => {
    const series = createSeries({ ...weekly, exceptions: [cancel(first), cancel(second)] }, lesson, start);
    const during = new Date('2027-01-06T18:45Z');
    const stopped = editSeries(series, lesson, lesson, { stop: true }, during);
    const beforeEnd = readerSchedule(stopped, lesson, new Date('2027-01-06T19:59:59.999Z'));
    expect(beforeEnd).toMatchObject({ cancelled: true, dates: [{ date: first }], laterCancelled: [] });
    expect(readerSchedule(stopped, lesson, new Date('2027-01-06T20:00Z')).dates).toEqual([]);
    expect(readerSchedule(stopped, lesson, new Date('2027-01-13T19:00Z')).dates).toEqual([]);
  });

  it('does not backfill an overnight cancellation missed during a pause', () => {
    const long = { ...lesson, endDate: '2027-01-07', endTime: '01:30' };
    const initial = createSeries({ ...weekly, confirmEveryMonths: 1 }, long, start);
    const paused = editSeries(initial, long, long, update('2027-02-10'), start);
    const late = new Date('2027-02-10T20:00Z');
    const confirmed = editSeries(paused, long, long, { confirm: true }, late);
    expect(readerSchedule(confirmed, long, late).dates[0].date).toBe('2027-02-17');
  });
});

describe('calendar subscription window', () => {
  const today = new Date('2026-12-31T23:10:00Z');
  const daily: Details = { ...lesson, date: '2027-01-01' };

  it('rolls by Dutch days through the spring clock change independently of the reader', () => {
    const series = createSeries({ frequency: 'daily' }, daily, today);
    const dates = subscriptionOccurrences(series, daily, today);
    expect(dates).toHaveLength(90);
    expect(dates[0].date).toBe('2027-01-01');
    expect(dates.at(-1)?.date).toBe('2027-03-31');
    expect(occurrences(series, daily, today, false)).toHaveLength(4);
    expect(subscriptionOccurrences(series, daily, new Date('2027-01-01T23:00Z')).at(-1)?.date).toBe('2027-04-01');
  });

  it.each([
    ['Asia/Tokyo', '01:00', '2027-04-01'],
    ['America/New_York', '22:30', '2027-03-30'],
    ['Asia/Tokyo', undefined, '2027-03-31'],
  ] as const)('uses the displayed date for %s at %s', (timeZone, startTime, last) => {
    const item = { ...daily, timeZone, startTime, endTime: undefined };
    const series = createSeries({ frequency: 'daily' }, item, today);
    expect(subscriptionOccurrences(series, item, today).at(-1)?.date).toBe(last);
  });

  it('uses the actual day for moves across the cutoff, retaining their original identities', () => {
    const series = createSeries({ ...weekly, exceptions: [
      { date: '2027-03-31', moveTo: '2027-04-01' },
      { date: '2027-04-07', moveTo: '2027-03-30' },
    ] }, lesson, today);
    const dates = subscriptionOccurrences(series, lesson, today);
    expect(dates.at(-1)).toMatchObject({ date: '2027-03-30', originalDate: '2027-04-07' });
    expect(dates.some(item => item.originalDate === '2027-03-31')).toBe(false);
    expect(subscriptionOccurrences(series, lesson, new Date('2027-01-02T00:00Z')).at(-1))
      .toMatchObject({ date: '2027-04-01', originalDate: '2027-03-31' });
  });

  it('honours cancellations, breaks, inclusive end dates and exclusive confirmation deadlines', () => {
    const rule = { ...weekly, confirmEveryMonths: 1, breaks: [{ from: '2027-01-13', to: '2027-01-17' }],
      exceptions: [{ date: '2027-01-20', cancelled: true as const }] };
    const scheduled = (r: Rule) => subscriptionOccurrences(createSeries(r, lesson, today), lesson, today).map(d => d.date);
    expect(scheduled(rule)).toEqual(['2027-01-06', '2027-01-27', '2027-02-03']);
    expect(scheduled({ ...rule, until: '2027-01-27' })).toEqual(['2027-01-06', '2027-01-27']);
    expect(scheduled({ frequency: 'daily', confirmEveryMonths: 1 }).at(-1)).toBe('2027-02-05');
  });

  it('keeps ongoing overnight history after a stop until exact expiry', () => {
    const item = { ...lesson, endDate: '2027-01-07', endTime: '02:00' };
    const series = createSeries(weekly, item, start);
    const during = new Date('2027-01-07T00:00Z');
    const stopped = editSeries(series, item, item, { stop: true }, during);
    expect(subscriptionOccurrences(stopped, item, during).map(d => d.date)).toEqual(['2027-01-06']);
    expect(subscriptionOccurrences(stopped, item, new Date('2027-01-07T01:00Z'))).toEqual([]);
  });
});

describe('recurring lessons', () => {
  it('livestreams require online, normalize HTTPS links and reject duplicates', () => {
    const data = { key: 'lesson', date: lesson.date, kind: 'Les', title: 'Les', online: true };
    const raw = { label: ' Mixlr ', url: 'https://MIXLR.com' };
    const parsed = eventInput.parse({ ...data, livestreams: [raw] });
    expect(parsed.livestreams).toEqual([{ label: 'Mixlr', url: 'https://mixlr.com/' }]);
    for (const online of [undefined, null, false]) {
      expect(eventInput.safeParse({ ...data, online, livestreams: [raw] }).success).toBe(false);
    }
    for (const livestreams of [null, 'Mixlr', [{ ...raw, label: ' ' }], [{ ...raw, url: 'http://mixlr.com' }],
      [{ ...raw, url: 'https://user:pass@mixlr.com' }], [raw, { label: 'Dubbel', url: 'https://mixlr.com/' }]]) {
      expect(eventInput.safeParse({ ...data, livestreams }).success).toBe(false);
      expect(eventInput.safeParse({ ...data, recurrence: {
        ...weekly, exceptions: [{ date: lesson.date, livestreams }],
      } }).success).toBe(false);
    }
  });

  it.each(['Kanaal\uD83D', '\u200B', '\u2066 \u200F', '\uFE0F'])(
    'rejects malformed or invisible livestream names on events and exceptions: %j', label => {
      const base = { key: 'lesson', date: lesson.date, kind: 'Les', title: 'Les', online: true };
      const livestreams = [{ label, url: 'https://example.org/live' }];
      expect(eventInput.safeParse({ ...base, livestreams }).success).toBe(false);
      expect(eventInput.safeParse({ ...base, recurrence: {
        ...weekly, exceptions: [{ date: lesson.date, livestreams }],
      } }).success).toBe(false);
    },
  );

  it('livestreams follow the actual lesson through moves, overrides, reset and late corrections', () => {
    const before = { ...lesson, online: true, livestreams: youtube };
    const series = createSeries({ ...weekly, exceptions: [
      { date: lesson.date, moveTo: '2027-01-07', city: 'Leiden', startTime: '20:00' },
      { date: '2027-01-13', livestreams: [] }, { date: '2027-01-20', online: false },
      { date: '2027-01-27', online: null },
    ] }, before, start);
    const moved = '2027-01-07';
    const [first, cleared, offline, unknown] = occurrences(series, before, start, false);
    expect(first).toMatchObject({ date: moved, livestreams: youtube });
    for (const item of [cleared, offline, unknown]) expect(item.livestreams ?? []).toEqual([]);
    expect(() => setLessonLivestreams(series, before, lesson.date, mixlr, start)).toThrow();
    expect(() => setLessonLivestreams(series, before, offline.date, mixlr, start)).toThrow();
    const future = setLessonLivestreams(series, before, moved, mixlr, start);
    expect(onDate(future, before, moved)).toEqual({ ...first, livestreams: mixlr });
    const during = new Date('2027-01-07T19:05Z');
    const live = setLessonLivestreams(future, before, moved, [], during);
    expect(occurrences(live, before, during, false)[0]).toEqual({ ...first, livestreams: [] });
    const now = new Date('2027-01-08T10:00Z');
    const after = { ...before, title: 'Nieuwe reeks', livestreams: mixlr };
    const edited = editSeries(live, before, after, {
      recurrence: { exceptions: [{ date: cleared.originalDate, reset: true }] },
    }, now);
    expect(onDate(edited, after, moved)).toEqual({ ...first, livestreams: [] });
    expect(onDate(edited, after, cleared.date)?.livestreams).toEqual(mixlr);
    const stopped = editSeries(edited, after, after, { stop: true }, now);
    const corrected = setLessonLivestreams(stopped, after, moved, youtube, now);
    expect(occurrences(corrected, after, now, true)).toEqual([{ ...first, livestreams: youtube }]);
    expect(seriesInfo(corrected, after, now).seriesStatus).toBe('stopped');
    expect(() => setLessonLivestreams(stopped, after, cleared.date, youtube, now)).toThrow();
  });

  it.each(['ended', 'awaiting_confirmation'] as const)('corrects only real livestream dates when %s', status => {
    const base = { ...lesson, online: true };
    const rule = status === 'ended' ? { weeks: 4 } : { confirmEveryMonths: 1 };
    const series = createSeries({ ...weekly, ...rule, exceptions: [
      { date: '2027-01-13', cancelled: true },
    ] }, base, start);
    const now = new Date('2027-03-01T10:00Z');
    const original = occurrences(series, base, now, true);
    const dates = ['2027-01-06', '2027-01-20', '2027-01-27'];
    if (status === 'awaiting_confirmation') dates.push('2027-02-03');
    expect(original.map(item => item.date)).toEqual(dates);
    const updated = setLessonLivestreams(series, base, '2027-01-20', mixlr, now);
    expect(occurrences(updated, base, now, true)).toEqual([
      original[0], { ...original[1], livestreams: mixlr }, ...original.slice(2),
    ]);
    expect(seriesInfo(updated, base, now).seriesStatus).toBe(status);
    for (const date of ['2027-01-13', '2027-02-10']) {
      expect(() => setLessonLivestreams(updated, base, date, mixlr, now)).toThrow();
    }
  });

  it('disabling a series clears livestreams on dates that inherit online attendance', () => {
    const base = { ...lesson, online: true, livestreams: youtube };
    const series = createSeries({ ...weekly, exceptions: [
      { date: lesson.date, livestreams: mixlr }, { date: '2027-01-13', online: true, livestreams: mixlr },
    ] }, base, start);
    const offline = { ...lesson, online: false };
    const disabled = editSeries(series, base, offline, {}, start);
    const enabled = editSeries(disabled, offline, { ...lesson, online: true }, {}, start);
    const [first, second] = occurrences(enabled, { ...lesson, online: true }, start, false);
    expect(first.livestreams ?? []).toEqual([]);
    expect(second.livestreams).toEqual(mixlr);
    expect(() => createSeries({ ...weekly, exceptions: [{ date: lesson.date, livestreams: mixlr }] },
      offline, start)).toThrow();
  });

  it('normalizes spoken languages in order, including date exceptions, without accepting aliases twice', () => {
    const data = { key: 'lesson', date: lesson.date, kind: 'Les', title: 'Les' };
    const input = eventInput.parse({ ...data, spokenLanguages: ['NLD', 'AR', 'prs'],
      recurrence: { ...weekly, exceptions: [{ date: lesson.date, spokenLanguages: ['RIF', 'eng'] }] } });
    expect(input.spokenLanguages).toEqual(['nl', 'ar', 'prs']);
    expect(input.recurrence?.exceptions).toEqual([{ date: lesson.date, spokenLanguages: ['rif', 'en'] }]);
    for (const spokenLanguages of [[], 'nl', [null], [''], ['xx'], ['nl-NL'], ['root'], ['en\n'],
      ['mis'], ['mul'], ['und'], ['zxx'], ['nl', 'NLD'], ['prs', 'drw']]) {
      expect(eventInput.safeParse({ ...data, spokenLanguages }).success, JSON.stringify(spokenLanguages)).toBe(false);
    }
  });

  it.each([['tw', 'twi', 'ak'], ['bh', 'bih', 'bho']])(
    'treats %s and %s as the same spoken language', (short, long, canonical) => {
      const data = { key: 'lesson', date: lesson.date, kind: 'Les', title: 'Les' };
      expect(eventInput.safeParse({ ...data, spokenLanguages: [short, long] }).success).toBe(false);
      for (const code of [short, long]) {
        expect(eventInput.parse({ ...data, spokenLanguages: [code] }).spokenLanguages).toEqual([canonical]);
      }
    },
  );

  it('freezes the languages of a moved date and lets later lessons clear or reset their languages', () => {
    const before = { ...lesson, spokenLanguages: ['nl'] };
    const series = createSeries({ ...weekly, exceptions: [
      { date: lesson.date, moveTo: '2027-01-07', spokenLanguages: ['ar', 'tr'] },
      { date: '2027-01-13', spokenLanguages: null },
      { date: '2027-01-20', spokenLanguages: ['nl'] },
    ] }, before, start);
    const now = new Date('2027-01-08T10:00Z');
    const after = { ...before, spokenLanguages: ['en'] };
    const edited = editSeries(series, before, after, {
      recurrence: { exceptions: [{ date: '2027-01-20', reset: true }] },
    }, now);
    expect(occurrences(edited, after, now, true)[0]).toMatchObject({ date: '2027-01-07', spokenLanguages: ['ar', 'tr'] });
    const [unknown, reset] = occurrences(edited, after, now, false);
    expect(unknown.spokenLanguages).toBeUndefined();
    expect(reset.spokenLanguages).toEqual(['en']);
  });

  it('skips only gaps in the source zone and resolves each later wall time afresh', () => {
    const ny = { ...lesson, date: '2027-03-07', startTime: '02:30', timeZone: 'America/New_York' };
    const series = createSeries(weekly, ny, start);
    expect(seriesInfo(series, ny, start).skippedDates).toEqual(['2027-03-14']);
    expect(occurrences(series, ny, start, false).map(o => new Date(o.sortAt).toISOString())).toEqual([
      '2027-03-07T07:30:00.000Z', '2027-03-21T06:30:00.000Z',
      '2027-03-28T06:30:00.000Z', '2027-04-04T06:30:00.000Z',
    ]);
  });

  it('finds and freezes a late western lesson after Dutch midnight', () => {
    const west = { ...lesson, timeZone: 'America/New_York', startTime: '22:30', endTime: '23:30' };
    const before = new Date('2027-01-07T02:00Z');
    const series = createSeries({ ...weekly, exceptions: [{ date: west.date, city: 'Boston' }] }, west, before);
    const during = new Date('2027-01-07T04:00Z');
    const changed = { ...west, timeZone: 'Asia/Riyadh' };
    const edited = editSeries(series, west, changed, {}, during);
    const [current, next] = occurrences(edited, changed, during, false);
    expect(current).toMatchObject({ date: west.date, city: 'Boston', timeZone: west.timeZone });
    expect(next.sortAt).toBe(Date.parse('2027-01-13T19:30Z'));
    expect(occurrences(edited, changed, new Date('2027-01-07T04:30Z'), true)).toEqual([current]);
    expect(() => editSeries(series, west, changed, {}, before)).toThrow();
  });

  it('uses the organiser calendar for pauses and late confirmation across midnight', () => {
    const east = { ...lesson, date: '2027-01-01', timeZone: 'Asia/Tokyo', startTime: '23:00',
      endDate: '2027-01-02', endTime: '01:00' };
    const series = createSeries({ frequency: 'daily', confirmEveryMonths: 1 }, east, start);
    const due = new Date('2027-01-31T15:00Z');
    expect(seriesInfo(series, east, due)).toMatchObject({ seriesStatus: 'awaiting_confirmation', nextDate: '2027-01-31' });
    const late = new Date('2027-02-02T15:30Z');
    const resumed = editSeries(series, east, east, { confirm: true }, late);
    expect(seriesInfo(resumed, east, late)).toMatchObject({ nextDate: '2027-02-03', confirmBy: '2027-03-03' });
  });

  it('does not replay a missed day when a zone correction moves the local date back', () => {
    const east = { ...lesson, timeZone: 'Asia/Tokyo', startTime: '23:00', endTime: '23:30' };
    const west = { ...east, timeZone: 'America/New_York' };
    const series = createSeries({ ...weekly, breaks: [{ from: east.date, to: east.date }] }, east, start);
    const now = new Date('2027-01-06T16:00Z');
    const revised = editSeries(series, east, west, { recurrence: { breaks: [] } }, now);
    expect(seriesInfo(revised, west, now).nextDate).toBe('2027-01-13');
  });

  it('keeps a missed start behind the cutoff when the zone changes after reconfirmation', () => {
    const east = { ...lesson, date: '2027-01-01', timeZone: 'Asia/Tokyo', startTime: '23:00', endTime: '23:30' };
    const west = { ...east, timeZone: 'America/New_York' };
    const series = createSeries({ frequency: 'daily', confirmEveryMonths: 1 }, east, start);
    const late = new Date('2027-02-01T16:00Z');
    const resumed = editSeries(series, east, east, { confirm: true }, late);
    expect(seriesInfo(resumed, east, late).nextDate).toBe('2027-02-02');
    const later = new Date('2027-02-01T16:01Z');
    const edited = editSeries(resumed, east, west, {}, later);
    expect(seriesInfo(edited, west, later).nextDate).toBe('2027-02-02');
  });

  it('does not reset a cancellation onto the date of a frozen move in a new zone', () => {
    const east = { ...lesson, date: '2027-01-01', timeZone: 'Asia/Tokyo', startTime: '20:00', endTime: '23:00' };
    const west = { ...east, timeZone: 'America/New_York' };
    const series = createSeries({ frequency: 'daily', exceptions: [
      { date: east.date, moveTo: '2027-01-02' }, { date: '2027-01-02', cancelled: true },
    ] }, east, start);
    const during = new Date('2027-01-02T12:00Z');
    const reset = { recurrence: { exceptions: [{ date: '2027-01-02', reset: true as const }] } };
    expect(() => editSeries(series, east, west, reset, during)).toThrow();
    const edited = editSeries(series, east, west, {}, during);
    expect(occurrences(edited, west, during, false).map(o => o.date))
      .toEqual(['2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05']);
  });

  it('accepts a calendar rule but rejects conflicting limits and untrusted state', () => {
    const parse = (recurrence: unknown) => eventInput.safeParse({ key: 'lesson', date: lesson.date,
      kind: 'Les', title: 'Les', recurrence }).success;
    expect(parse({ ...weekly, weeks: 6 })).toBe(true);
    for (const bad of [{ weeks: 0 }, { weeks: 6, until: '2027-01-15' }, { frequency: 'never' },
      { history: [] }, { confirmEveryMonths: -1 }, { exceptions: [{ date: '2027-02-30' }] }]) {
      expect(parse({ ...weekly, ...bad })).toBe(false);
    }
  });

  it('counts calendar weeks and applies breaks on the actual date after a move', () => {
    const rule: Rule = { ...weekly, weeks: 6, exceptions: [
      { date: '2027-01-13', cancelled: true }, { date: '2027-01-20', moveTo: '2027-01-22' },
    ], breaks: [{ from: '2027-01-20', to: '2027-01-20' }, { from: '2027-01-25', to: '2027-01-31' }] };
    expect(dates(rule)).toEqual(['2027-01-06', '2027-01-22', '2027-02-03', '2027-02-10']);
    expect(dates({ ...rule, breaks: [{ from: '2027-01-22', to: '2027-01-29' }] }))
      .toEqual(['2027-01-06', '2027-02-03', '2027-02-10']);
  });

  it('keeps the cadence through short months, inclusive ends and clock changes', () => {
    expect(dates({ frequency: 'monthly' }, { ...lesson, date: '2027-01-31' }))
      .toEqual(['2027-01-31', '2027-03-31', '2027-05-31', '2027-07-31']);
    expect(dates({ frequency: 'biweekly', until: '2027-01-20' })).toEqual(['2027-01-06', '2027-01-20']);
    const sunday = { ...lesson, date: '2027-03-21', startTime: '02:30' };
    const series = createSeries(weekly, sunday, start);
    const items = occurrences(series, sunday, start, false);
    expect(items.map(o => o.date)).toEqual(['2027-03-21', '2027-04-04', '2027-04-11', '2027-04-18']);
    expect(seriesInfo(series, sunday, start).skippedDates).toContain('2027-03-28');
    expect(items[1].sortAt).toBe(Date.parse('2027-04-04T00:30Z'));
    expect(dates(weekly, { ...sunday, date: '2027-10-31' })[0]).toBe('2027-10-31');
    const fall = occurrences(series, sunday, new Date('2027-10-30T12:00Z'), false);
    expect(fall[0].sortAt).toBe(Date.parse('2027-10-31T00:30Z'));
  });

  it('advances at expiry, including a class already in progress at publication', () => {
    const anchor = { ...lesson, date: '2024-01-03' };
    const now = new Date('2027-01-06T19:00Z');
    const series = createSeries(weekly, anchor, now);
    expect(occurrences(series, anchor, now, true)).toEqual([]);
    expect(occurrences(series, anchor, now, false)[0].date).toBe('2027-01-06');
    const later = new Date('2027-01-20T20:00Z');
    expect(occurrences(series, anchor, later, true).map(o => o.date))
      .toEqual(['2027-01-06', '2027-01-13', '2027-01-20']);
    expect(occurrences(series, anchor, later, false)[0].date).toBe('2027-01-27');
  });

  it('pauses at Amsterdam midnight without truncating an overnight lesson or backfilling missed dates', () => {
    const night = { ...lesson, date: '2027-01-01', endDate: '2027-01-02', startTime: '22:30', endTime: '01:00' };
    const series = createSeries({ frequency: 'daily', confirmEveryMonths: 1 }, night, start);
    const due = new Date('2027-01-31T23:00Z');
    expect(seriesInfo(series, night, due)).toMatchObject({ confirmBy: '2027-02-01', seriesStatus: 'awaiting_confirmation' });
    expect(occurrences(series, night, due, false).map(o => o.date)).toEqual(['2027-01-31']);
    const later = new Date('2027-02-05T22:00Z');
    expect(occurrences(series, night, later, false)).toEqual([]);
    expect(() => editSeries(series, night, night, { recurrence: { confirmEveryMonths: null } }, later)).toThrow();
    const confirmed = editSeries(series, night, night, { confirm: true }, later);
    expect(seriesInfo(confirmed, night, later)).toMatchObject({ confirmBy: '2027-03-05', nextDate: '2027-02-06' });
    expect(occurrences(confirmed, night, new Date('2027-02-07T10:00Z'), true).slice(-2).map(o => o.date))
      .toEqual(['2027-01-31', '2027-02-06']);
  });

  it('preserves started lessons across edits and a permanent stop', () => {
    const series = createSeries(weekly, lesson, start);
    const during = new Date('2027-01-06T19:00Z');
    const changed = { ...lesson, title: 'Nieuw', city: 'Leiden', startTime: '20:30', speakers: ['Zahra'] };
    const edited = editSeries(series, lesson, changed, {}, during);
    const next = occurrences(edited, changed, during, false);
    expect(next[0]).toMatchObject({ title: 'Les', city: 'Rotterdam', speakers: ['Ali'] });
    expect(next[1]).toMatchObject({ date: '2027-01-13', title: 'Nieuw', speakers: ['Zahra'] });
    const stopped = editSeries(edited, changed, changed, { stop: true }, during);
    expect(occurrences(stopped, changed, during, false)).toHaveLength(1);
    expect(occurrences(stopped, changed, new Date('2027-01-06T20:00Z'), false)).toEqual([]);
    expect(() => editSeries(stopped, changed, changed, { confirm: true }, during)).toThrow();
  });

  it('freezes attendance for a moved lesson with an explicitly unknown answer', () => {
    const before = { ...lesson, womenInPerson: true, menInPerson: false, online: true };
    const series = createSeries({ ...weekly, exceptions: [
      { date: '2027-01-06', moveTo: '2027-01-07', online: null },
      { date: '2027-01-13', womenInPerson: false },
    ] }, before, start);
    const later = new Date('2027-01-08T10:00Z');
    const after = { ...before, menInPerson: true };
    const edited = editSeries(series, before, after, {}, later);
    const [past] = occurrences(edited, after, later, true);
    expect(past).toMatchObject({ date: '2027-01-07', womenInPerson: true, menInPerson: false });
    expect(past.online).toBeUndefined();
    const [exception, regular] = occurrences(edited, after, later, false);
    expect(exception).toMatchObject({ womenInPerson: false, menInPerson: true, online: true });
    expect(regular).toMatchObject({ womenInPerson: true, menInPerson: true, online: true });
  });

  it('allows an extension before expiry, never after the end during a pause', () => {
    const rule = { ...weekly, until: '2027-02-10', confirmEveryMonths: 1 };
    const series = createSeries(rule, lesson, start);
    const extended = editSeries(series, lesson, lesson, { recurrence: { until: '2027-04-30' } }, start);
    const late = new Date('2027-02-15T12:00Z');
    expect(seriesInfo(extended, lesson, late).seriesStatus).toBe('awaiting_confirmation');
    expect(seriesInfo(series, lesson, late).seriesStatus).toBe('ended');
    expect(() => editSeries(series, lesson, lesson, { confirm: true }, late)).toThrow();
    expect(() => editSeries(series, lesson, lesson, { recurrence: { weeks: 20, until: null } }, late)).toThrow();
  });

  it('can lift a holiday covering the remaining dates and keeps a moved lesson', () => {
    const rule = { ...weekly, until: '2027-01-15', breaks: [{ from: '2027-01-01', to: '2027-01-15' }],
      exceptions: [{ date: '2027-01-13', moveTo: '2027-01-15' }] };
    const series = createSeries(rule, lesson, start);
    const reopened = editSeries(series, lesson, lesson, { recurrence: { breaks: [] } }, start);
    expect(occurrences(reopened, lesson, start, false).map(o => o.date)).toEqual(['2027-01-06', '2027-01-15']);
  });

  it('lets a publisher confirm on the actual last day before a moved start', () => {
    const series = createSeries({ ...weekly, until: '2027-02-12', confirmEveryMonths: 1,
      exceptions: [{ date: '2027-02-10', moveTo: '2027-02-12' }] }, lesson, start);
    const morning = new Date('2027-02-12T10:00Z');
    expect(seriesInfo(series, lesson, morning).seriesStatus).toBe('awaiting_confirmation');
    const confirmed = editSeries(series, lesson, lesson, { confirm: true }, morning);
    expect(seriesInfo(confirmed, lesson, morning).nextDate).toBe('2027-02-12');
    expect(seriesInfo(confirmed, lesson, new Date('2027-02-12T20:00Z')).seriesStatus).toBe('ended');
  });

  it('cannot extend a course once its final lesson moved earlier has ended', () => {
    const series = createSeries({ ...weekly, until: '2027-02-10',
      exceptions: [{ date: '2027-02-10', moveTo: '2027-02-08' }] }, lesson, start);
    const expiry = new Date('2027-02-08T20:00Z');
    expect(seriesInfo(series, lesson, expiry).seriesStatus).toBe('ended');
    expect(() => editSeries(series, lesson, lesson, { recurrence: { until: '2027-03-01' } }, expiry)).toThrow();
  });

  it('rejects a shared time edit that moves an upcoming start into the past', () => {
    const series = createSeries({ ...weekly, exceptions: [{ date: '2027-01-13', moveTo: '2027-01-15' }] }, lesson, start);
    const evening = new Date('2027-01-06T17:00Z');
    expect(() => editSeries(series, lesson, { ...lesson, startTime: '17:00' }, {}, evening)).toThrow();
    const moved = new Date('2027-01-15T17:00Z');
    expect(() => editSeries(series, lesson, { ...lesson, startTime: '17:00' }, {}, moved)).toThrow();
  });

  it('rejects resetting a move to an original start that has passed', () => {
    const series = createSeries({ ...weekly, exceptions: [{ date: '2027-01-13', moveTo: '2027-01-15' }] }, lesson, start);
    const between = new Date('2027-01-14T11:00Z');
    expect(() => editSeries(series, lesson, lesson, {
      recurrence: { exceptions: [{ date: '2027-01-13', reset: true }] },
    }, between)).toThrow();
    expect(seriesInfo(series, lesson, between).nextDate).toBe('2027-01-15');
  });

  it('never restores a missed start later on the day of a late confirmation', () => {
    const series = createSeries({ ...weekly, confirmEveryMonths: 1,
      exceptions: [{ date: '2027-02-10', city: 'Delft' }] }, lesson, start);
    const later = new Date('2027-02-10T19:00Z');
    const changed = { ...lesson, startTime: '20:30' };
    const confirmed = editSeries(series, lesson, changed, { confirm: true }, later);
    expect(seriesInfo(confirmed, changed, later).nextDate).toBe('2027-02-17');
  });

  it.each(['holiday', 'overdue'])('excludes a missed %s exception from future time validation', reason => {
    const series = createSeries({ ...weekly, exceptions: [{ date: '2027-02-10', startTime: '20:30' }],
      ...reason === 'holiday' ? { breaks: [{ from: '2027-02-10', to: '2027-02-10' }] } : { confirmEveryMonths: 1 },
    }, lesson, start);
    const later = new Date('2027-02-11T12:00Z');
    const next = { ...lesson, endTime: '20:00' };
    const updated = editSeries(series, lesson, next, reason === 'overdue' ? { confirm: true } : {}, later);
    expect(occurrences(updated, next, later, false)[0]).toMatchObject({ date: '2027-02-17', endTime: '20:00' });
    expect(occurrences(updated, next, later, true).map(item => item.date)).not.toContain('2027-02-10');
  });

  it('keeps the policy origin when changing intervals and requires confirmation after the due date', () => {
    const series = createSeries(weekly, lesson, start);
    const jan10 = new Date('2027-01-10T12:00Z');
    const checks = editSeries(series, lesson, lesson, { recurrence: { confirmEveryMonths: 2 } }, jan10);
    const changed = editSeries(checks, lesson, lesson, { recurrence: { confirmEveryMonths: 1 } }, new Date('2027-01-20T12:00Z'));
    const before = new Date('2027-02-09T22:59:59Z');
    expect(seriesInfo(changed, lesson, before).confirmBy).toBe('2027-02-10');
    const late = new Date('2027-02-12T12:00Z');
    expect(() => editSeries(changed, lesson, lesson, { recurrence: { confirmEveryMonths: 3 } }, late)).toThrow();
    const confirmed = editSeries(changed, lesson, lesson, { confirm: true, recurrence: { confirmEveryMonths: 3 } }, late);
    expect(seriesInfo(confirmed, lesson, late)).toMatchObject({ nextDate: '2027-02-17', confirmBy: '2027-05-12' });
  });

  it('rejects a move or cancellation of a date that has already started', () => {
    const before = new Date('2027-01-06T18:29Z');
    const during = new Date('2027-01-06T18:30Z');
    const series = createSeries(weekly, lesson, before);
    const edited = editSeries(series, lesson, lesson, {}, during);
    for (const date of ['2027-01-06', '2027-01-07']) {
      expect(() => editSeries(edited, lesson, lesson, {
        recurrence: { exceptions: [{ date, cancelled: true }] },
      }, during)).toThrow();
    }
    expect(() => createSeries({ ...weekly, exceptions: [{ date: '2027-01-06', moveTo: '2027-01-08' }] }, lesson, during)).toThrow();
  });
});
