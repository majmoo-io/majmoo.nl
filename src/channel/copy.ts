import { languageList } from '../catalog/languages.ts';
import { location, onlineOnly } from '../catalog/location.ts';
import type { Details, Rule } from '../catalog/recurrence.ts';
import { bounds, dutchSchedule, formatDay, type Schedule } from '../catalog/schedule.ts';

export type Timing = Schedule & Pick<Details, 'afterPrayer'>;
export const line = (s: string) => s.replace(/\s+/gu, ' ').trim();
const sentence = (s: string) => /[.!?]$/.test(s) ? s : s + '.';
const noun = (d: Details) => d.kind.toLowerCase();
const place = (d: Details) => onlineOnly(d) ? 'Alleen online'
  : [d.locationName ?? d.address, d.city].filter(Boolean).join(', ');

export function display(s: Timing) {
  const { sortAt, expiresAt } = bounds(s);
  return dutchSchedule(s, sortAt.getTime(), expiresAt.getTime());
}

function day(date: string) {
  return `${formatDay(date)} ${date.slice(0, 4)}`;
}

function clock(s: Timing) {
  const { startTime, startSeason, endDate, endTime, endSeason } = display(s);
  const start = startTime && [startTime, 'uur', startSeason].filter(Boolean).join(' ');
  const end = endTime && [endDate && day(endDate), endTime, 'uur', endSeason].filter(Boolean).join(' ');
  return [start, end && `tot ${end}`].filter(Boolean).join(' ');
}

function timing(s: Timing, subject: string) {
  const date = day(display(s).date);
  if (!s.afterPrayer) return [date, clock(s)].filter(Boolean).join(', ');
  const prayer = s.afterPrayer;
  const { startTime, startSeason } = display(s);
  const start = [startTime, 'uur', startSeason].filter(Boolean).join(' ');
  const note = startTime ? `${prayer} is om ${start}. De ${subject} begint na het gebed.`
    : `De ${subject} begint na het ${prayer.toLowerCase()}gebed.`;
  return `${date}\n${note}`;
}

const cadence = { daily: 'Dagelijks', weekly: 'Wekelijks', biweekly: 'Om de week', monthly: 'Maandelijks' };

export function announcement(d: Details, rule?: Rule) {
  const label = rule ? '🔵 *Nieuwe lessenreeks*' : `🟢 *Nieuwe ${noun(d)}*`;
  const where = place(d);
  const date = timing(d, noun(d)).split('\n');
  const lines = [rule && `${cadence[rule.frequency]}. Eerstvolgende ${noun(d)}:`, date[0], where && line(where)];
  const language = d.translationCredit || (d.spokenLanguages?.length && languageList(d.spokenLanguages));
  const info = [date[1], language && sentence(line(language))];
  const both = d.menInPerson && d.womenInPerson;
  const welcome = both ? 'Broeders en zusters zijn welkom.'
    : d.menInPerson ? 'Broeders zijn welkom.' : d.womenInPerson ? 'Zusters zijn welkom.' : '';
  const attendance = onlineOnly(d) ? '' : [
    welcome, d.menInPerson === false && 'Geen plek voor broeders op locatie.',
    d.womenInPerson === false && 'Geen plek voor zusters op locatie.',
    d.online && (welcome ? 'Ook online te volgen.' : 'Online te volgen.'),
  ].filter(Boolean).join(' ');
  const speakers = d.speakers.map(line).join(', ');
  return { label, body: [speakers.length > 400 ? 'Bekijk alle sprekers op Majmoo.nl.' : speakers, lines.filter(Boolean).join('\n'),
    info.filter(Boolean).join('\n'), attendance].filter(Boolean).join('\n\n') };
}

export function timingChange(before: Timing, after: Timing, subject: string) {
  const old = display(before), next = display(after);
  if (after.afterPrayer && (old.endTime !== next.endTime || old.endDate !== next.endDate ||
    old.endSeason !== next.endSeason)) {
    const end = (d: typeof old) => d.endTime
      ? [d.endDate && day(d.endDate), d.endTime, 'uur', d.endSeason].filter(Boolean).join(' ') : 'nog niet bekend';
    const change = `Eindtijd: ${end(next)} (eerder: ${end(old)}).`;
    if (before.afterPrayer === after.afterPrayer && old.date === next.date &&
      old.startTime === next.startTime && old.startSeason === next.startSeason) return `De ${subject}:\n${change}`;
    return `Eerder: ${timing(before, subject.split(' ')[0])}\nNu: ${timing(after, subject.split(' ')[0])}\n${change}`;
  }
  if (old.date === next.date && !before.afterPrayer && !after.afterPrayer &&
    old.startTime && next.startTime && old.startTime !== next.startTime &&
    !old.startSeason && !next.startSeason && old.endTime === next.endTime && old.endDate === next.endDate) {
    return `De ${subject} begint om ${next.startTime} uur in plaats van ${old.startTime} uur.`;
  }
  return `Eerder: ${timing(before, subject.split(' ')[0])}\nNu: ${timing(after, subject.split(' ')[0])}`;
}

export function changeText(field: string, before: Details, after: Details, subject: string) {
  switch (field) {
    case 'time': return timingChange(before, after, subject);
    case 'venue': {
      const old = line(location(before)), next = line(location(after));
      return [old && `Eerdere locatie: ${old}`, `Nieuwe locatie: ${next || 'nog niet bekend'}`].filter(Boolean).join('\n');
    }
    case 'speakers': return after.speakers.length ? `Spreker${after.speakers.length > 1 ? 's' : ''}: ${after.speakers.map(line).join(', ')}`
      : 'De spreker is nog niet bevestigd.';
    case 'languages': return `Voertaal: ${languageList(after.spokenLanguages)}`;
    case 'translation': return after.translationCredit ? sentence(line(after.translationCredit)) : 'De vertaling is niet meer bevestigd.';
    case 'women': case 'men': {
      const answer = field === 'women' ? after.womenInPerson : after.menInPerson;
      return `Deelname op locatie voor ${field === 'women' ? 'zusters' : 'broeders'}: ${
        answer === undefined ? 'nog niet bekend' : answer ? 'mogelijk' : 'niet mogelijk'}.`;
    }
    case 'online': return after.online === undefined ? 'Online deelname is nog niet bevestigd.'
      : after.online ? 'De bijeenkomst is ook online te volgen.' : 'De bijeenkomst is niet online te volgen.';
    case 'streams': return after.livestreams?.length
      ? 'De livestreamlink is bijgewerkt. Je vindt de link op Majmoo.nl.' : 'De livestreamlink is verwijderd.';
    default: throw new Error('Unknown announcement field');
  }
}

export function cancellation(d: Details) {
  const where = onlineOnly(d) ? '' : d.city && ` in ${line(d.city)}`;
  return `De ${noun(d)} van ${formatDay(display(d).date).toLowerCase()}${where || ''} gaat niet door.`;
}

export function message(label: string, title: string, body: string, url?: string) {
  const short = (s: string, limit: number) => s.length <= limit ? s : s.slice(0, limit - 1).toWellFormed() + '…';
  const header = `${label}\n\n*${short(line(title).replaceAll('*', ''), 300)}*\n\n`;
  const footer = url ? `\n\n${url}` : '';
  const limit = 4096 - header.length - footer.length;
  if (body.length > limit) return { text: '', manual: true };
  return { text: header + body + footer, url };
}
