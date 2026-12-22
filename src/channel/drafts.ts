import { Temporal } from '@js-temporal/polyfill';
import { isDeepStrictEqual } from 'node:util';
import { onlineOnly } from '../catalog/location.ts';
import {
  firstBeyondLimit, occurrence, occurrences, onDate, seriesInfo, upcomingStarts, type Details, type Rule, type Series,
} from '../catalog/recurrence.ts';
import { bounds, dutchZone, formatDay } from '../catalog/schedule.ts';
import { announcement, cancellation, changeText, display, line, message } from './copy.ts';

export type Listing = {
  key: string; url: string; state: 'published' | 'withdrawn'; revision: number; revisedAt: number;
  details: Details; speakerIds: string[]; series?: Series; cancelled: boolean;
};

type Snapshot = {
  details: Details; speakerIds: string[]; rule?: Rule; closed?: 'cancelled' | 'stopped';
};
type Values = Record<string, string>;
export type History = { shared?: Snapshot; dismissed?: Values; skipped?: Values };
export type Draft = {
  text: string; url?: string; manual?: boolean; snapshot: Snapshot; changes: Values;
};

const fields = {
  time: ['date', 'startTime', 'endDate', 'endTime', 'timeZone', 'afterPrayer'],
  venue: ['locationName', 'address', 'postalCode', 'city'],
  speakers: ['speakers'], languages: ['spokenLanguages'], translation: ['translationCredit'],
  women: ['womenInPerson'], men: ['menInPerson'], online: ['online'], streams: ['livestreams'],
} as const;
type Field = keyof typeof fields;
const keys = Object.keys(fields) as Field[];
type Exception = NonNullable<Rule['exceptions']>[number];

function snapshot(item: Listing, now: Date): Snapshot {
  const { description: _, organisers, ...d } = item.details;
  const rule = item.series?.rule;
  const exceptions = new Map(rule?.exceptions?.map(e => [e.date, e]));
  // Live edits after a lesson starts are stored on the frozen lesson.
  for (const lesson of item.series?.history ?? []) {
    if (lesson.expiresAt <= now.getTime()) continue;
    const date = lesson.originalDate;
    const change = exceptions.get(date);
    if (change && 'cancelled' in change) continue;
    const regular = { ...item.details, livestreams: change?.livestreams ?? d.livestreams };
    if (lesson.online && signature('streams', regular, []) !== signature('streams', lesson, [])) {
      exceptions.set(date, { date, ...change, livestreams: lesson.livestreams ?? [] });
    }
  }
  return {
    details: { ...d, organisers: [] }, speakerIds: item.speakerIds,
    rule: rule && { ...rule, exceptions: [...exceptions.values()] },
    closed: item.cancelled ? 'cancelled' : item.series?.stopped ? 'stopped' : undefined,
  };
}

function signature(field: Field, d: Details, ids: string[]) {
  if (field === 'speakers') return JSON.stringify([...ids].sort());
  if (field === 'languages') return JSON.stringify([...(d.spokenLanguages ?? [])].sort());
  if (field === 'streams') return JSON.stringify(d.livestreams?.map(l => l.url).sort() ?? []);
  return JSON.stringify(fields[field].map(k => typeof d[k] === 'string' ? line(d[k]) : d[k]));
}

const exceptionMap = (s: Snapshot) => new Map(s.rule?.exceptions?.map(e => [e.date, e]));
const localDay = (ms: number) => Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(dutchZone).toPlainDate();
const endDay = (d: Details) => display(d).endDate ?? display(d).date;
const subject = (d: Details) => `${d.kind.toLowerCase()} van ${formatDay(display(d).date).toLowerCase()}`;

function boundary(s: Snapshot, date: string) {
  const override = s.rule?.exceptions?.find(e => !('cancelled' in e) && (e.moveTo ?? e.date) === date);
  return display(scheduled(s, date, override)).date;
}

function limit(s: Snapshot) {
  const { weeks, until } = s.rule!;
  if (!until) return weeks ? `${weeks} weken` : 'zonder vaste einddatum';
  const date = boundary(s, until);
  return `tot en met ${formatDay(date).toLowerCase()} ${date.slice(0, 4)}`;
}

function breaks(s: Snapshot, today: string) {
  return (s.rule?.breaks ?? []).map(b => ({ from: boundary(s, b.from), to: boundary(s, b.to) }))
    .filter(b => b.to >= today)
    .map(b => `${b.from === b.to ? '' : formatDay(b.from) + ' t/m '}${formatDay(b.to)} ${b.to.slice(0, 4)}`)
    .sort().join(', ');
}

function facts(s: Snapshot) {
  const values: Values = {};
  for (const key of keys) values[key] = signature(key, s.details, s.speakerIds);
  if (s.closed) values.closed = s.closed;
  if (s.rule) {
    values.limit = JSON.stringify([s.rule.until, s.rule.weeks]);
    values.breaks = JSON.stringify(s.rule.breaks?.map(b => [b.from, b.to]).sort() ?? []);
    for (const [date, e] of exceptionMap(s)) {
      if ('cancelled' in e) values[`${date}/cancelled`] = 'true';
      else for (const key of keys) {
        const overrides = fields[key].map(k => k === 'date' ? e.moveTo : k in e ? Reflect.get(e, k) : undefined);
        if (overrides.some(v => v !== undefined)) {
          const normalized = key === 'streams' ? e.livestreams?.map(l => l.url).sort()
            : key === 'languages' ? e.spokenLanguages?.toSorted() ?? null
            : overrides.map(v => v === undefined ? { inherit: true } : typeof v === 'string' ? line(v) : v);
          values[`${date}/${key}`] = JSON.stringify(normalized);
        }
      }
    }
  }
  return values;
}

// Missing overrides restore the regular date, distinct from an explicit null
const value = (values: Values, key: string) => values[key] ?? 'inherit';

export function observe(item: Listing, history: History, now = new Date()): History {
  if (!history.skipped) return history;
  const current = facts(snapshot(item, now));
  const skipped = Object.fromEntries(Object.entries(history.skipped).filter(([k, v]) => value(current, k) === v));
  return { ...history, skipped };
}

function scheduled(s: Snapshot, date: string, e?: Exception) {
  return occurrence(s.details, date, e && !('cancelled' in e) ? e : undefined);
}

function savedSeries(s: Snapshot, current: Series): Series {
  // Reconfirmation extends eligibility without changing the last announced schedule.
  return { rule: { ...s.rule!, confirmEveryMonths: current.rule.confirmEveryMonths },
    publishedAt: current.publishedAt, confirmedFrom: current.confirmedFrom, history: [] };
}

function closedDraft(item: Listing, current: Snapshot, last: Snapshot, now: Date) {
  const stopped = current.closed === 'stopped';
  const at = stopped ? item.series?.settledAt ?? item.revisedAt : item.revisedAt;
  const saved = last.rule && savedSeries(last, item.series!);
  const next = !saved ? last.details : stopped ? upcomingStarts(saved, last.details, new Date(at)).next().value
    : occurrences(saved, last.details, new Date(at), false)[0];
  if (!next && saved && seriesInfo(saved, last.details, new Date(at)).seriesStatus === 'ended') return;
  const until = next ? endDay(next) : localDay(at).add({ days: 7 }).toString();
  if (localDay(now.getTime()).toString() > until) return;
  const body = last.rule ? stopped ? 'De lessenreeks is gestopt.' : 'De resterende lessen gaan niet door.'
    : cancellation(last.details);
  return message(stopped ? '🟠 *Wijziging*' : '🔴 *Geannuleerd*', last.details.title, body,
    item.state === 'published' ? item.url : undefined);
}

function changesForDate(date: string, old: Snapshot, item: Listing, from: Exception | undefined,
  to: Exception | undefined, changes: Values, now: Date) {
  const prefix = `${date}/`;
  const cancelled = to && 'cancelled' in to;
  const restored = from && 'cancelled' in from;
  const original = onDate(savedSeries(old, item.series!), old.details, from && 'moveTo' in from && from.moveTo || date);
  if (cancelled) {
    if (changes[prefix + 'cancelled'] && original?.originalDate === date &&
      endDay(original) >= localDay(now.getTime()).toString()) return cancellation(original);
    return;
  }
  const after = onDate(item.series!, item.details, to?.moveTo ?? date);
  if (!after || after.originalDate !== date || after.expiresAt <= now.getTime()) return;
  const before = original ?? scheduled(old, date, from);
  const details = keys.filter(k => changes[prefix + k] &&
    signature(k, before, []) !== signature(k, after, [])).map(k => changeText(k, before, after, subject(before)));
  if (restored && changes[prefix + 'cancelled']) {
    return [`De ${subject(after)} gaat toch door.`, ...details].join('\n');
  }
  if (!details.length) return;
  return `Voor de ${subject(before)}:\n${details.join('\n')}`;
}

function seriesChanges(series: Series, last: Snapshot, current: Snapshot, changes: Values, now: Date) {
  const pending = new Set(keys.filter(field => changes[field]));
  const dated = new Set<Field>();
  const lines: string[] = [];
  if (!pending.size) return lines;
  const prior = exceptionMap(last), latest = exceptionMap(current);
  for (const lesson of upcomingStarts(series, current.details, now)) {
    const date = lesson.originalDate;
    const from = prior.get(date), to = latest.get(date);
    const before = scheduled(last, date, from);
    const regular: string[] = [], specific: string[] = [];
    for (const field of pending) {
      if (changes[`${date}/${field}`]) continue;
      if (signature(field, before, last.speakerIds) === signature(field, lesson, current.speakerIds)) continue;
      const text = changeText(field, before, lesson, lesson.kind.toLowerCase());
      const overridden = fields[field].some(k => {
        const prop = k === 'date' ? 'moveTo' : k;
        return (to && prop in to) || (from && prop in from);
      });
      if (overridden) {
        if (to && fields[field].every(k => (k === 'date' ? 'moveTo' : k) in to ||
          last.details[k] === current.details[k])) continue;
        specific.push(text);
        dated.add(field);
      } else {
        regular.push(text);
        pending.delete(field);
      }
    }
    if (specific.length) lines.push(`${dayLabel(lesson)}:\n${specific.join('\n')}`);
    if (regular.length) {
      const scope = latest.size ? 'Voor de reguliere lessen vanaf' : 'Vanaf';
      lines.push(`${scope} ${dayLabel(lesson).toLowerCase()}:\n${regular.join('\n')}`);
    }
    // The first regular lesson covers all remaining defaults, even for an open series.
    if (!pending.size || (!from && !to)) break;
  }
  for (const field of pending) if (!dated.has(field)) delete changes[field];
  return lines;
}

export function prepare(item: Listing, history: History, now: Date): Draft | undefined {
  if (item.state === 'withdrawn' && !item.cancelled) return;
  const current = snapshot(item, now);
  const last = history.shared;
  const values = facts(current);
  const previous = last && facts(last);
  const changes: Values = {};
  for (const key of new Set([...Object.keys(values), ...Object.keys(previous ?? {})])) {
    const v = value(values, key);
    if ((!previous || v !== value(previous, key)) && history.skipped?.[key] !== v) changes[key] = v;
  }
  const data = { snapshot: current, changes };
  if (current.closed) {
    if (!last || !changes.closed) return;
    const result = closedDraft(item, current, last, now);
    return result && { ...result, ...data };
  }
  const next = item.series ? occurrences(item.series, item.details, now, false)[0]
    : bounds(item.details).expiresAt > now ? item.details : undefined;
  if (!last) {
    if (!next || isDeepStrictEqual(history.dismissed, values)) return;
    const { label, body } = announcement(next, current.rule);
    return { ...message(label, current.details.title, body, item.url), ...data };
  }
  if (!Object.keys(changes).length || (!item.series && !next)) return;
  const lines: string[] = [];
  const before = last.details, after = current.details;
  const today = localDay(now.getTime()).toString();
  const prior = exceptionMap(last), latest = exceptionMap(current);
  let red = false;
  if (current.rule && last.rule) {
    for (const date of [...new Set([...prior.keys(), ...latest.keys()])].sort()) {
      if (!Object.keys(changes).some(key => key.startsWith(date + '/'))) continue;
      const line = changesForDate(date, last, item, prior.get(date), latest.get(date), changes, now);
      if (line) {
        lines.push(line);
        const e = latest.get(date);
        if (e && 'cancelled' in e) red = true;
      } else for (const key of Object.keys(changes)) if (key.startsWith(date + '/')) delete changes[key];
    }
    if (changes.limit) {
      const removed = firstBeyondLimit(savedSeries(last, item.series!), last.details, current.rule);
      if (next || (removed && endDay(removed) >= today)) lines.push(`De lessenreeks loopt nu ${limit(current)}.`);
      else delete changes.limit;
    }
    if (changes.breaks) {
      const periods = breaks(current, today);
      if (periods !== breaks(last, today)) lines.push(periods ? `Geen les: ${periods}.` : 'De lespauze vervalt.');
      else delete changes.breaks;
    }
    lines.push(...seriesChanges(item.series!, last, current, changes, now));
  } else if (next) {
    for (const field of keys) {
      if (changes[field]) lines.push(changeText(field, before, after, subject(before)));
    }
  }
  if (!lines.length) return;
  if (!current.rule && !changes.time && !history.skipped?.time) lines.unshift(dayLabel(after));
  if (!current.rule && !onlineOnly(after) && !changes.venue && !history.skipped?.venue && after.city) lines.push(line(after.city));
  return { ...message(red ? '🔴 *Geannuleerd*' : '🟠 *Wijziging*', after.title, lines.join('\n\n'), item.url), ...data };
}

function dayLabel(d: Details) {
  const date = display(d).date;
  return `${formatDay(date)} ${date.slice(0, 4)}`;
}

// A skipped field keeps its prior shared value even when the editor confirms a different change
function preserve(old: Snapshot, updated: Snapshot, skipped: Values) {
  const shared = structuredClone(updated);
  const prior = exceptionMap(old), latest = exceptionMap(shared);
  for (const key of Object.keys(skipped)) {
    if (key.includes('/')) {
      const [date, field] = key.split('/');
      const before = prior.get(date), after = latest.get(date);
      if (field === 'cancelled' || (before && 'cancelled' in before) || (after && 'cancelled' in after)) {
        if (before) latest.set(date, before);
        else latest.delete(date);
        continue;
      }
      const copy = { ...after, date };
      for (const prop of fields[field as Field]) {
        const name = prop === 'date' ? 'moveTo' : prop;
        if (before && name in before) Reflect.set(copy, name, Reflect.get(before, name));
        else Reflect.deleteProperty(copy, name);
      }
      if (Object.keys(copy).length > 1) latest.set(date, copy);
      else latest.delete(date);
    } else if (shared.rule && (key === 'limit' || key === 'breaks')) {
      if (key === 'breaks') shared.rule.breaks = old.rule?.breaks;
      else {
        shared.rule.until = old.rule?.until;
        shared.rule.weeks = old.rule?.weeks;
      }
    } else if (key in fields) {
      for (const prop of fields[key as Field]) Reflect.set(shared.details, prop, old.details[prop]);
      if (key === 'speakers') shared.speakerIds = old.speakerIds;
    }
  }
  if (shared.rule) shared.rule.exceptions = [...latest.values()];
  return shared;
}

export function decide(history: History, draft: Draft, action: 'share' | 'skip'): History {
  if (!history.shared) return action === 'share' ? { shared: draft.snapshot } : { dismissed: draft.changes };
  const skipped = { ...history.skipped };
  for (const k of Object.keys(draft.changes)) delete skipped[k];
  if (action === 'skip') return { shared: history.shared, skipped: { ...skipped, ...draft.changes } };
  const withheld = { ...skipped };
  const before = facts(history.shared), after = facts(draft.snapshot);
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (!(key in draft.changes) && before[key] !== after[key]) withheld[key] = value(after, key);
  }
  for (const key of Object.keys(withheld)) {
    const [date, field] = key.split('/');
    if (field && draft.changes[`${date}/cancelled`]) {
      delete withheld[key];
      delete skipped[key];
    }
  }
  return { shared: preserve(history.shared, draft.snapshot, withheld), skipped };
}
