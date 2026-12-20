import { createHash } from 'node:crypto';
import { onlineOnly } from '../catalog/location.ts';
import { formatDay } from '../catalog/schedule.ts';
import type { PublicEvent } from './public-events.ts';

type Cover = {
  kind: string;
  title: string;
  subtitle: string;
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
  const version = createHash('sha256').update('layout-1:').update(JSON.stringify(cover)).digest('hex').slice(0, 16);
  return {
    title: `${title} · Majmoo.nl`,
    description: compact(description, 240),
    imagePath: `/og${path}.jpg?v=${version}`,
    alt: compact([cover.kind, cover.title, cover.date, cover.details, cover.subtitle].filter(Boolean).join(' · '), 420),
    cover,
  };
}

export function agendaPreview(past: boolean): Preview {
  const title = past ? 'Afgelopen lessen en lezingen' : 'Islamitische lessen en lezingen';
  return preview(past ? '/afgelopen' : '/agenda', title,
    past ? 'Bekijk eerdere islamitische lessen en lezingen en de bijbehorende sprekers en locaties.'
      : 'Vind een islamitische les of lezing bij jou in de buurt of online. Zoek op spreker, stad of taal.',
    { kind: past ? 'Archief' : 'Agenda', title, subtitle: '', date: '', details: '' });
}

export function eventPreview(event: PublicEvent): Preview {
  const title = compact(event.title, 260);
  if (event.message) {
    return preview(event.publicPath, title, event.message,
      { kind: event.kind, title, subtitle: event.message, date: '', details: '' });
  }

  const { date, startTime, startSeason, endDate, endTime, endSeason } = event.display;
  const day = `${formatDay(date)} ${date.slice(0, 4)}`;
  const clock = startTime
    ? [startTime, startSeason]
    : endTime ? ['Tot', endDate && formatDay(endDate), endTime, endSeason] : [];
  const place = onlineOnly(event) ? 'Online' : event.city || event.locationName;
  const details = [clock.filter(Boolean).join(' '), place].filter(Boolean).join(' · ');
  const speakers = compact(event.speakers.join(', '), 220);
  return preview(event.publicPath, title, [day, details, speakers].filter(Boolean).join(' · '), {
    kind: event.kind, title, subtitle: speakers, date: day, details: compact(details, 140),
  });
}
