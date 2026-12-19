import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';
import { testDatabaseUrl } from './scripts/test-database.ts';

const siteOrigin = 'http://127.0.0.1:4322';

// Set these before test discovery imports any DB clients. The web server and
// worker processes inherit them; workers reload this config after the switch.
if (process.env.TEST_WORKER_INDEX === undefined || !process.send) {
  if (existsSync('.env')) process.loadEnvFile();
  const databaseUrl = testDatabaseUrl();
  const { S3_BUCKET, TEST_S3_BUCKET, PUBLISH_TOKEN, TEST_PUBLISH_TOKEN } = process.env;
  if (!S3_BUCKET || !TEST_S3_BUCKET || S3_BUCKET === TEST_S3_BUCKET) {
    throw new Error('TEST_S3_BUCKET must be separate from S3_BUCKET.');
  }
  if (!TEST_PUBLISH_TOKEN || TEST_PUBLISH_TOKEN === PUBLISH_TOKEN) {
    throw new Error('TEST_PUBLISH_TOKEN must be separate from PUBLISH_TOKEN.');
  }
  const { TEST_S3_ACCESS_KEY_ID, TEST_S3_SECRET_ACCESS_KEY, MINIO_ROOT_USER } = process.env;
  if (MINIO_ROOT_USER || TEST_S3_ACCESS_KEY_ID || TEST_S3_SECRET_ACCESS_KEY) {
    if (!TEST_S3_ACCESS_KEY_ID || !TEST_S3_SECRET_ACCESS_KEY ||
        TEST_S3_ACCESS_KEY_ID === process.env.S3_ACCESS_KEY_ID || TEST_S3_ACCESS_KEY_ID === MINIO_ROOT_USER) {
      throw new Error('Set separate TEST_S3_ACCESS_KEY_ID and TEST_S3_SECRET_ACCESS_KEY credentials.');
    }
    process.env.S3_ACCESS_KEY_ID = TEST_S3_ACCESS_KEY_ID;
    process.env.S3_SECRET_ACCESS_KEY = TEST_S3_SECRET_ACCESS_KEY;
  }

  Object.assign(process.env, {
    DATABASE_URL: databaseUrl,
    PUBLISH_TOKEN: TEST_PUBLISH_TOKEN,
    SITE_ORIGIN: siteOrigin,
    S3_BUCKET: TEST_S3_BUCKET,
  });
}

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: { baseURL: siteOrigin },
  webServer: {
    command: process.env.E2E_BUILT === '1'
      ? 'HOST=127.0.0.1 PORT=4322 node ./dist/server/entry.mjs'
      : 'npm run dev -- --host 127.0.0.1 --port 4322 --ignore-lock',
    port: 4322,
    reuseExistingServer: false,
  },
});
