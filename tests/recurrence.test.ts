import { describe, expect, it } from 'vitest';
import { eventInput } from '../src/catalog/event';
import {
  createSeries, editSeries, occurrences, seriesInfo, type Details, type Rule,
} from '../src/catalog/recurrence';

const start = new Date('2027-01-01T10:00:00Z');
const lesson: Details = {
  title: 'Les', kind: 'Les', date: '2027-01-06', startTime: '19:30', endTime: '21:00',
  city: 'Rotterdam', speakers: ['Ali'], organisers: [{ name: 'De Bron', description: null }],
};
const weekly: Rule = { frequency: 'weekly' };
const dates = (rule: Rule, details = lesson) =>
  occurrences(createSeries(rule, details, start), details, start, false).map(o => o.date);

describe('recurring lessons', () => {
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
