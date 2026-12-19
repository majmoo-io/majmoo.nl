import { defineConfig } from 'drizzle-kit';
import { migrationDatabaseUrl } from './scripts/test-database';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/server/schema.ts',
  out: './drizzle',
  dbCredentials: { url: migrationDatabaseUrl() },
});
