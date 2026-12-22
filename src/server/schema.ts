import { sql } from 'drizzle-orm';
import type { LabelledLink } from '../catalog/links.ts';
import type { Details, Series } from '../catalog/recurrence.ts';
import type { History } from '../channel/drafts.ts';
import type { Delivery } from '../channel/delivery.ts';
import {
  bigint, boolean, check, date, index, integer, jsonb, pgTable, primaryKey, text, timestamp, unique, uuid,
} from 'drizzle-orm/pg-core';

function referenceColumns() {
  return {
    id: uuid().defaultRandom().primaryKey(),
    name: text().notNull(),
    aliases: text().array().notNull().default([]),
  };
}

export const speakers = pgTable('speakers', referenceColumns());

export const organisations = pgTable('organisations', {
  ...referenceColumns(),
  slug: text().notNull().unique(),
  address: text(),
  postalCode: text('postal_code'),
  city: text(),
  description: text(),
  socials: jsonb().$type<LabelledLink[]>().notNull().default([]),
});

export const events = pgTable('events', {
  key: text().primaryKey(),
  slug: uuid().defaultRandom().notNull().unique(),
  revision: integer().notNull().default(1),
  revisedAt: timestamp('revised_at', { withTimezone: true }).notNull().defaultNow(),
  state: text({ enum: ['published', 'withdrawn'] }).notNull().default('published'),
  cancelled: boolean().notNull().default(false),
  afterPrayer: text('after_prayer').$type<NonNullable<Details['afterPrayer']>>(),
  translationCredit: text('translation_credit'),
  title: text().notNull(),
  kind: text({ enum: ['Les', 'Lezing'] }).notNull(),
  description: text(),
  showOrganiser: boolean('show_organiser').notNull().default(false),
  // Keep the submitted wall times as HH:mm; PostgreSQL time adds seconds on read.
  date: date({ mode: 'string' }).notNull(),
  timeZone: text('time_zone').notNull().default('Europe/Amsterdam'),
  startTime: text('start_time'),
  endDate: date('end_date', { mode: 'string' }),
  endTime: text('end_time'),
  sortAt: timestamp('sort_at', { withTimezone: true }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  previouslyStarted: boolean('previously_started').notNull().default(false),
  recurrence: jsonb().$type<Series>(),
  womenInPerson: boolean('women_in_person'),
  menInPerson: boolean('men_in_person'),
  online: boolean(),
  livestreams: jsonb().$type<LabelledLink[]>().notNull().default([]),
  spokenLanguages: text('spoken_languages').array(),
  locationName: text('location_name'),
  address: text(),
  postalCode: text('postal_code'),
  city: text(),
  flyerVersion: uuid('flyer_version'),
  flyerType: text('flyer_type'),
}, table => [
  check('events_state', sql`${table.state} IN ('published', 'withdrawn')`),
  check('events_kind', sql`${table.kind} IN ('Les', 'Lezing')`),
  check('events_flyer', sql`(${table.flyerVersion} IS NULL) = (${table.flyerType} IS NULL)
    AND ${table.flyerType} IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')`),
  index('events_sort_at').on(table.sortAt),
  index('events_expires_at').on(table.expiresAt),
]);

export const eventPaths = pgTable('event_paths', {
  path: text().primaryKey(),
  eventKey: text('event_key').notNull().references(() => events.key),
  // Null retains a historical bookmark; zero is the current canonical.
  position: integer(),
}, table => [unique().on(table.eventKey, table.position)]);

export const eventOrganisers = pgTable('event_organisers', {
  eventKey: text('event_key').notNull().references(() => events.key),
  organisationId: uuid('organisation_id').notNull().references(() => organisations.id),
  position: integer().notNull(),
  name: text().notNull(),
  description: text(),
  socials: jsonb().$type<LabelledLink[]>().notNull().default([]),
}, table => [
  primaryKey({ columns: [table.eventKey, table.organisationId] }),
  unique().on(table.eventKey, table.position),
]);

export const eventSpeakers = pgTable('event_speakers', {
  eventKey: text('event_key').notNull().references(() => events.key),
  speakerId: uuid('speaker_id').notNull().references(() => speakers.id),
  position: integer().notNull(),
  name: text().notNull(),
}, table => [
  primaryKey({ columns: [table.eventKey, table.speakerId] }),
  unique().on(table.eventKey, table.position),
]);

export const channelDrafts = pgTable('channel_drafts', {
  eventKey: text('event_key').primaryKey().references(() => events.key),
  revision: integer().notNull(),
  excluded: boolean().notNull().default(false),
  history: jsonb().$type<History>().notNull().default({}),
  delivery: jsonb().$type<Delivery>().notNull().default({ status: 'idle' }),
});

export const channelWorker = pgTable('channel_worker', {
  id: integer().primaryKey().default(1),
  nextUpdate: bigint('next_update', { mode: 'number' }).notNull().default(0),
  lastUpdate: timestamp('last_update', { withTimezone: true }),
  lastSweep: timestamp('last_sweep', { withTimezone: true }),
  lastPoll: timestamp('last_poll', { withTimezone: true }),
  pollError: boolean('poll_error').notNull().default(false),
}, table => [check('channel_worker_singleton', sql`${table.id} = 1`)]);
