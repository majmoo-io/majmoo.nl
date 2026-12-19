import { afterEach, describe, expect, it, vi } from 'vitest';
import { testDatabaseUrl } from '../scripts/test-database';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('test database isolation', () => {
  it.each([
    ['127.0.0.1', '[::ffff:127.0.0.1]'],
    ['[::ffff:7f00:1]', 'localhost'],
    ['[::1]', '[0:0:0:0:0:ffff:7f00:0001]'],
    ['127.12.34.56', '[::ffff:127.12.34.56]'],
  ])('rejects the same database via %s and %s', (devHost, testHost) => {
    vi.stubEnv('DATABASE_URL', `postgres://developer@${devHost}:55437/majmoo`);
    vi.stubEnv('TEST_DATABASE_URL', `postgresql://tester@${testHost}:55437/majmoo`);
    expect(testDatabaseUrl).toThrow(/TEST_DATABASE_URL/);
  });

  it.each([
    '0.0.0.0', '0', '0x0', '00.00.00.00.', '[::]', '[0:0:0:0:0:0:0:0]',
    '[::ffff:0.0.0.0]', '[0:0:0:0:0:ffff:0000:0000]',
  ])('rejects unspecified host %s in either database URL', host => {
    const unspecified = `postgres://user@${host}:55437/majmoo`;
    vi.stubEnv('DATABASE_URL', 'postgres://developer@127.0.0.1:55437/majmoo');
    vi.stubEnv('TEST_DATABASE_URL', unspecified);
    expect(testDatabaseUrl).toThrow(/unspecified/i);

    vi.stubEnv('DATABASE_URL', unspecified);
    vi.stubEnv('TEST_DATABASE_URL', 'postgres://tester@localhost:55437/majmoo_test');
    expect(testDatabaseUrl).toThrow(/unspecified/i);
  });

  it.each([
    'postgres://[::ffff:127.0.0.1]:55437/majmoo_test',
    'postgres://[::ffff:127.0.0.1]:55438/majmoo',
    'postgres://[::ffff:192.0.2.1]:55437/majmoo',
  ])('allows a distinct target at %s', url => {
    vi.stubEnv('DATABASE_URL', 'postgres://127.0.0.1:55437/majmoo');
    vi.stubEnv('TEST_DATABASE_URL', url);
    expect(testDatabaseUrl()).toBe(url);
  });
});
