import { defineConfig } from 'drizzle-kit';
import { testDatabaseUrl } from './scripts/test-database';

const url = process.env.DB_TARGET === 'test' ? testDatabaseUrl() : process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required.');

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/server/schema.ts',
  out: './drizzle',
  dbCredentials: { url },
});
