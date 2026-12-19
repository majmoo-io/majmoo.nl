import { drizzle } from 'drizzle-orm/postgres-js';
import { DATABASE_URL } from './env.ts';
import * as schema from './schema.ts';

if (!DATABASE_URL) throw new Error('DATABASE_URL is required.');

export const db = drizzle(DATABASE_URL, { schema });
export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
