import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const values = {};
const env = readFileSync('.env.example', 'utf8').replace(/<[a-z0-9-]+>/g, key => {
  const size = key.endsWith('-access-key-id>') ? 10 : 24;
  return values[key] ??= randomBytes(size).toString('hex');
});
writeFileSync('.env', env, { flag: 'wx', mode: 0o600 });
