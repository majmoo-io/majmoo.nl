import type { Details } from '../catalog/recurrence.ts';
import type { events } from './schema.ts';

type ChannelFields = 'afterPrayer' | 'translationCredit';
type EventDetails = Pick<typeof events.$inferSelect, Exclude<keyof Details, 'speakers' | 'organisers' | ChannelFields>>
  & Partial<Pick<typeof events.$inferSelect, ChannelFields>>;

// Keep storage identifiers and the schedule's own history out of each frozen lesson.
export function details(row: EventDetails, speakers: string[] = [], organisers: Details['organisers'] = []): Details {
  return {
    title: row.title, kind: row.kind, date: row.date, timeZone: row.timeZone, speakers, organisers,
    afterPrayer: row.afterPrayer ?? undefined, translationCredit: row.translationCredit ?? undefined,
    startTime: row.startTime ?? undefined, endDate: row.endDate ?? undefined, endTime: row.endTime ?? undefined,
    description: row.description ?? undefined, locationName: row.locationName ?? undefined,
    address: row.address ?? undefined, postalCode: row.postalCode ?? undefined, city: row.city ?? undefined,
    womenInPerson: row.womenInPerson ?? undefined, menInPerson: row.menInPerson ?? undefined, online: row.online ?? undefined,
    livestreams: row.livestreams,
    spokenLanguages: row.spokenLanguages ?? undefined,
  };
}
