import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { expect, test } from '@playwright/test';

test('database outages return complete errors without logging queries or search terms', async ({ request }) => {
  test.skip(process.env.E2E_BUILT !== '1', 'Checks response streaming and logging in the standalone server.');
  const server = spawn(process.execPath, ['dist/server/entry.mjs'], {
    env: {
      ...process.env, HOST: '127.0.0.1', PORT: '0',
      DATABASE_URL: 'postgres://reader:syntheticpassword@127.0.0.1:1/unavailable',
    },
  });
  let logs = '';
  server.stdout.on('data', chunk => { logs += chunk; });
  server.stderr.on('data', chunk => { logs += chunk; });
  const origin = () => logs.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
  const closed = once(server, 'close');
  try {
    await expect.poll(origin).toBeTruthy();
    for (const path of ['/?q=syntheticsearch', '/afgelopen?stad=syntheticcity', '/agenda/syntheticlesson', '/agenda.ics']) {
      const response = await request.get(origin() + path);
      expect(response.status()).toBe(503);
      expect(response.headers()['cache-control']).toBe('no-store');
      expect(await response.text()).not.toMatch(/synthetic|failed query|params:/i);
    }
  } finally {
    server.kill();
    await closed;
  }
  expect(logs).toContain('database');
  expect(logs).not.toMatch(/synthetic|failed query|params:/i);
});
