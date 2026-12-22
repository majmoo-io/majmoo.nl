import { z } from 'zod';
import { spokenLanguages } from './languages.ts';
import { livestreams } from './links.ts';
import { resolveSchedule, scheduleFields, validateInterval } from './schedule.ts';
import { attendanceFields, channelFields, locationField, recurrenceRule } from './recurrence.ts';

const key = z.string().max(200).regex(/^[A-Za-z0-9._~-]+$/).refine((value) => value !== '.' && value !== '..');
const speakerIds = z.array(z.uuid());
const organiserIds = z.array(z.uuid());

// Corrections can validate individual fields before merging with the stored occurrence.
export const eventFields = z.strictObject({
  key,
  title: z.string().regex(/\S/),
  kind: z.enum(['Les', 'Lezing']),
  ...scheduleFields.shape,
  ...attendanceFields,
  ...channelFields,
  livestreams,
  spokenLanguages,
  description: z.string().optional(),
  organiserIds,
  showOrganiser: z.boolean().optional(),
  locationName: locationField.optional(),
  address: locationField.optional(),
  postalCode: locationField.optional(),
  city: locationField.optional(),
  speakerIds,
  recurrence: recurrenceRule.optional(),
});

function validateStreams(event: z.infer<typeof eventFields>, ctx: z.RefinementCtx) {
  if (event.livestreams?.length && !event.online) {
    ctx.addIssue({ code: 'custom', path: ['livestreams'], message: 'Livestreamlinks vereisen online deelname.' });
  }
}

export const eventInput = eventFields
  .extend({ speakerIds: speakerIds.default([]), organiserIds: organiserIds.default([]) })
  .superRefine(validateStreams)
  .superRefine((event, ctx) => {
    if (!ctx.issues.length) resolveSchedule(event, ctx);
  });

export const seriesTemplate = eventFields.superRefine(validateStreams).superRefine((event, ctx) => {
  if (!ctx.issues.length) validateInterval(event, ctx);
});

export type EventInput = z.infer<typeof eventInput>;
