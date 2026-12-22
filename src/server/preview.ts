import { createHash } from 'node:crypto';
import { onlineOnly } from '../catalog/location.ts';
import { formatDay, sameDayTime } from '../catalog/schedule.ts';
import type { PublicEvent } from './public-events.ts';

type Cover = {
  kind: string;
  title: string;
  speakers: string;
  organisers: string;
  date: string;
  details: string;
};

export type Preview = {
  title: string;
  description: string;
  imagePath: string;
  alt: string;
  cover: Cover;
};

const graphemes = new Intl.Segmenter('nl', { granularity: 'grapheme' });

function compact(value: string, limit: number) {
  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length <= limit) return text;
  const cut = graphemes.segment(text).containing(limit - 1)!.index;
  return `${text.slice(0, cut).trimEnd()}…`;
}

function preview(path: string, title: string, description: string, cover: Cover): Preview {
  const version = createHash('sha256').update('layout-3:').update(JSON.stringify(cover)).digest('hex').slice(0, 16);
  return {
    title: `${title} · Majmoo.nl`,
    description: compact(description, 240),
    imagePath: `/og${path}.jpg?v=${version}`,
    alt: compact([cover.kind, cover.title, cover.date, cover.details, cover.speakers, cover.organisers]
      .filter(Boolean).join(' · '), 420),
    cover,
  };
}

export function agendaPreview(past: boolean): Preview {
  const title = past ? 'Afgelopen lessen en lezingen' : 'Islamitische lessen en lezingen';
  return preview(past ? '/afgelopen' : '/agenda', title,
    past ? 'Bekijk eerdere islamitische lessen en lezingen en de bijbehorende sprekers en locaties.'
      : 'Vind een islamitische les of lezing bij jou in de buurt of online. Zoek op spreker, stad of taal.',
    { kind: past ? 'Archief' : 'Agenda', title, speakers: '', organisers: '', date: '', details: '' });
}

function schedule(event: PublicEvent) {
  const place = onlineOnly(event) ? 'Online'
    : event.city || event.locationName || event.address || event.postalCode || 'Online';
  if (event.message) return { date: '', details: compact(place, 140) };
  const { date, startTime, startSeason, endDate, endTime, endSeason } = event.display;
  const until = endDate && new Date(endDate).toLocaleDateString('nl-NL', {
    day: 'numeric', month: 'short', timeZone: 'UTC',
    year: endDate.slice(0, 4) === date.slice(0, 4) ? undefined : 'numeric',
  });
  const clock = startTime
    ? [startTime, startSeason]
    : endTime ? ['Tot', until, endTime, endSeason] : [];
  const details = [clock.filter(Boolean).join(' '), place].filter(Boolean).join(' · ');
  return { date: `${formatDay(date)} ${date.slice(0, 4)}`, details: compact(details, 140) };
}

function cancellationDate(event: PublicEvent) {
  const { date } = event.display;
  return `${formatDay(date)} ${date.slice(0, 4)}${sameDayTime(event)}`;
}

function cancellationScope(event: PublicEvent) {
  return event.cancellation === 'series' ? 'Geannuleerd: resterende lessen'
    : `Geannuleerd: ${cancellationDate(event).toLowerCase()}`;
}

export function eventTitle(event: PublicEvent) {
  return event.cancellation ? `${cancellationScope(event)} · ${event.title}` : event.title;
}

export function eventPreview(event: PublicEvent): Preview {
  const title = compact(event.title, 260);
  const speakers = compact(event.speakers.join(', '), 220);
  const organisers = compact(event.organisers.map(org => org.name).join(', '), 220);
  if (event.cancellation) {
    const details = event.cancellation === 'series' ? 'De resterende lessen gaan niet door.'
      : `Deze ${event.kind.toLowerCase()} gaat niet door.`;
    const description = [cancellationScope(event), title, speakers, organisers].filter(Boolean).join(' · ');
    const card = preview(event.publicPath, compact(eventTitle(event), 260), description, {
      kind: 'Geannuleerd', title, speakers, organisers, date: cancellationDate(event), details,
    });
    return { ...card, alt: compact(description, 420) };
  }
  const { date, details } = schedule(event);
  const description = [date, details, speakers, organisers].filter(Boolean).join(' · ');
  return preview(event.publicPath, title, description, { kind: event.kind, title, speakers, organisers, date, details });
}
