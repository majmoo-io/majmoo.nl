import { BlockList } from 'node:net';

// Node matches IPv4 subnets against IPv4-mapped IPv6 addresses as well.
const loopback = new BlockList();
loopback.addSubnet('127.0.0.0', 8);
loopback.addAddress('::1', 'ipv6');

function databaseTarget(value: string, purpose: 'test' | 'migration') {
  const url = URL.parse(value);
  if (!url || !['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname ||
      url.pathname.length < 2 || url.hostname.includes(',') ||
      ['host', 'hostaddr', 'port', 'dbname', 'database'].some(key => url.searchParams.has(key))) {
    throw new Error('Use an explicit PostgreSQL host, port and database path without target overrides.');
  }

  // PostgreSQL URLs don't canonicalise hostnames like HTTP URLs do.
  const hostname = URL.parse(`http://${url.hostname}`)?.hostname.replace(/\.$/, '');
  if (!hostname) throw new Error('Invalid PostgreSQL host.');
  // Unspecified destinations can route locally, including IPv4 mapped into IPv6.
  if (['0.0.0.0', '[::]', '[::ffff:0:0]'].includes(hostname)) {
    throw new Error('Unspecified PostgreSQL host. Use an explicit destination address.');
  }
  const local = hostname === 'localhost' || (hostname.startsWith('[')
    ? loopback.check(hostname.slice(1, -1), 'ipv6')
    : loopback.check(hostname));
  // Loopback aliases may overlap for test isolation, but don't prove a migration target matches.
  const host = purpose === 'test' && local ? 'localhost' : hostname;
  return `${host}:${url.port || process.env.PGPORT || 5432}${decodeURIComponent(url.pathname)}`;
}

export function testDatabaseUrl() {
  const { DATABASE_URL, TEST_DATABASE_URL } = process.env;
  if (!DATABASE_URL || !TEST_DATABASE_URL ||
      databaseTarget(DATABASE_URL, 'test') === databaseTarget(TEST_DATABASE_URL, 'test')) {
    throw new Error('TEST_DATABASE_URL must point to a database separate from DATABASE_URL.');
  }
  return TEST_DATABASE_URL;
}

export function migrationDatabaseUrl() {
  if (process.env.DB_TARGET === 'test') return testDatabaseUrl();
  const { DATABASE_URL, MIGRATION_DATABASE_URL } = process.env;
  const url = MIGRATION_DATABASE_URL || DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required.');
  if (DATABASE_URL && MIGRATION_DATABASE_URL &&
      databaseTarget(DATABASE_URL, 'migration') !== databaseTarget(MIGRATION_DATABASE_URL, 'migration')) {
    throw new Error('MIGRATION_DATABASE_URL and DATABASE_URL must target the same database.');
  }
  return url;
}
