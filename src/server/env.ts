import { existsSync } from 'node:fs';

// Use runtime values in both Node SSR and plain Node consumers (including Playwright).
if (existsSync('.env')) process.loadEnvFile();

export const {
  DATABASE_URL, PUBLISH_TOKEN, SITE_ORIGIN,
  S3_ENDPOINT, S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY,
} = process.env;
