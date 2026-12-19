import { z } from 'zod';
import { resolveSchedule, scheduleFields, validateInterval } from './schedule.ts';
import { attendanceFields, locationField, recurrenceRule } from './recurrence.ts';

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
  description: z.string().optional(),
  organiserIds,
  locationName: locationField.optional(),
  address: locationField.optional(),
  postalCode: locationField.optional(),
  city: locationField.optional(),
  speakerIds,
  recurrence: recurrenceRule.optional(),
});

export const eventInput = eventFields
  .extend({ speakerIds: speakerIds.default([]), organiserIds: organiserIds.default([]) })
  .superRefine((event, ctx) => {
    if (!ctx.issues.length) resolveSchedule(event, ctx);
  });

export const seriesTemplate = eventFields.superRefine((event, ctx) => {
  if (!ctx.issues.length) validateInterval(event, ctx);
});

export type EventInput = z.infer<typeof eventInput>;
