import { describe, expect, it } from 'vitest';
import { eventFields, eventInput } from '../src/catalog/event';
import { bounds, formatDay } from '../src/catalog/schedule';

const listing = { key: 'a', title: 'درس', kind: 'Les', date: '2026-12-18' };

describe('source clocks', () => {
  it('rejects conversions beyond the supported Dutch and calendar years', () => {
    for (const input of [
      { date: '9999-12-31', timeZone: 'UTC', startTime: '23:30', endTime: '23:45' },
      { date: '9999-12-30', timeZone: 'UTC', startTime: '21:00', endDate: '9999-12-31', endTime: '23:45' },
      { date: '0001-01-01', timeZone: 'Asia/Tokyo', startTime: '01:00' },
      { date: '9999-12-31', timeZone: 'Asia/Tokyo' },
    ]) {
      expect(eventInput.safeParse({ ...listing, ...input }).success).toBe(false);
    }
    expect(eventInput.safeParse({ ...listing, date: '9999-12-31', timeZone: 'UTC', startTime: '20:00' }).success).toBe(true);
  });

  it('resolves named zones including fractional hours and expires at the next source day', () => {
    const evening = { date: '2027-03-19', startTime: '20:00', timeZone: 'Asia/Riyadh' };
    expect(bounds(evening)).toEqual({
      sortAt: new Date('2027-03-19T17:00Z'), expiresAt: new Date('2027-03-19T21:00Z'),
    });
    expect(bounds({ ...evening, timeZone: 'Asia/Kolkata' }).sortAt).toEqual(new Date('2027-03-19T14:30Z'));
    expect(eventInput.parse({ ...listing, ...evening }).timeZone).toBe('Asia/Riyadh');
    for (const timeZone of ['CST', '+03:00', 'GMT+3', 'Asia/Unknown', '', 'UTC\0']) {
      expect(() => bounds({ ...evening, timeZone })).toThrow();
    }
  });

  it('distinguishes a missing midnight from a missing explicit clock', () => {
    const midnight = { date: '2027-09-05', timeZone: 'America/Santiago' };
    expect(bounds(midnight).sortAt).toEqual(new Date('2027-09-05T04:00Z'));
    expect(bounds({ ...midnight, date: '2027-09-04' }).expiresAt).toEqual(new Date('2027-09-05T04:00Z'));
    expect(() => bounds({ ...midnight, startTime: '00:30' })).toThrow();
    expect(() => bounds({ date: '2027-03-14', timeZone: 'America/New_York', endTime: '02:30' })).toThrow();
    expect(bounds({ date: '2027-11-07', timeZone: 'America/New_York', startTime: '01:30' }).sortAt)
      .toEqual(new Date('2027-11-07T05:30Z'));
  });
});

describe('Amsterdam schedule', () => {
  it.each([
    [{ date: '2026-03-29' }, '2026-03-29T22:00:00.000Z'],
    [{ date: '2026-12-18', startTime: '19:30' }, '2026-12-18T23:00:00.000Z'],
    [
      { date: '2026-12-18', startTime: '23:30', endDate: '2026-12-19', endTime: '01:30' },
      '2026-12-19T00:30:00.000Z',
    ],
    [{ date: '2026-12-18', startTime: '19:30', endTime: '20:00' }, '2026-12-18T19:00:00.000Z'],
    [{ date: '2026-10-25', endTime: '02:30' }, '2026-10-25T00:30:00.000Z'],
  ] as const)('expires %o at %s exclusively', (s, expected) => {
    expect(bounds(s).expiresAt.toISOString()).toBe(expected);
  });

  it('sorts date-only events at local midnight', () => {
    expect(bounds({ date: '2026-03-29' }).sortAt.toISOString()).toBe('2026-03-28T23:00:00.000Z');
  });

  it('sorts a repeated start time at its earlier instant', () => {
    const s = { date: '2026-10-25', startTime: '02:30' };
    expect(bounds(s).sortAt.toISOString()).toBe('2026-10-25T00:30:00.000Z');
  });

  it('rejects invalid local times', () => {
    for (const s of [
      { date: '2026-02-30' },
      { date: '2026-03-29', startTime: '02:30' },
      { date: '2026-03-28', endDate: '2026-03-29', endTime: '02:30' },
      { date: '2026-12-18', startTime: '19:30', endTime: '19:00' },
      { date: '2026-12-18', endDate: '2026-12-19' },
      { date: '20261218' },
      { date: '2026-12-18', startTime: '9:30' },
      { date: '2026-12-18', startTime: '24:00' },
      { date: '2026-12-18', endTime: '19:30:00' },
    ]) {
      expect(() => bounds(s)).toThrow();
      expect(eventInput.safeParse({ ...listing, ...s }).success).toBe(false);
    }
  });

  it('formats the calendar day in Dutch', () => {
    expect(formatDay('2026-12-18')).toBe('Vrijdag 18 december');
  });
});

describe('event input', () => {
  it('keeps date-only input', () => {
    expect(eventInput.parse(listing).startTime).toBeUndefined();
    expect(eventInput.parse(listing).speakerIds).toEqual([]);
    expect(eventInput.parse(listing).organiserIds).toEqual([]);
  });

  it('preserves submitted details and accepts unreserved key characters', () => {
    const input = {
      ...listing,
      key: 'Les_12-3.a~b',
      kind: 'Lezing',
      title: '  درس  ',
      description: 'Regel 1\nRegel 2 ',
      locationName: 'Centrum',
      postalCode: '3011 AB',
      organiserIds: ['fc6d7f0c-a936-4390-8641-168a12bb1c4d'],
      speakerIds: ['de1a9746-7afa-4546-8d89-06915d2943af'],
      address: 'Dorpsstraat 1',
      city: 'Rotterdam',
    };
    expect(eventInput.parse(input)).toEqual(input);
  });

  it.each(['', '.', '..', '%2e', 'a/b', 'a b', 'a?b', 'a#b'])('rejects unroutable key %j', (key) => {
    expect(eventInput.safeParse({ ...listing, key }).success).toBe(false);
  });

  it.each([
    { title: ' \t ' },
    { kind: 'Workshop' },
    { venueId: '23c2f758-1d59-42be-a489-83487c130a29' },
    { organiserId: 'fc6d7f0c-a936-4390-8641-168a12bb1c4d' },
    { organiserIds: null },
    { organiserIds: ['invalid'] },
    { locationName: '   ' },
    { postalCode: '1234\0AB' },
    { speakerIds: ['invalid'] },
  ])('rejects invalid fields %o', (fields) => {
    expect(eventInput.safeParse({ ...listing, ...fields }).success).toBe(false);
  });

  it('allows partial corrections before merging without clearing omitted speakers', () => {
    const patch = eventFields.omit({ key: true }).partial();
    const changes = patch.parse({ endDate: '2026-12-19' });
    expect(changes).not.toHaveProperty('speakerIds');
    expect(eventInput.parse({ ...listing, endTime: '01:30', ...changes }).endDate).toBe('2026-12-19');
    expect(patch.parse({ speakerIds: [] })).toEqual({ speakerIds: [] });
    expect(patch.safeParse({ startTime: '7:30' }).success).toBe(false);
  });
});
