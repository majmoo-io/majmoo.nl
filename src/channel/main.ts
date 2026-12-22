import postgres from 'postgres';
import { openStore } from './store.ts';
import { telegram } from './telegram.ts';
import { command, runWorker } from './worker.ts';

async function main() {
  const [action, key, extra] = process.argv.slice(2);
  const { CHANNEL_ENABLED, CHANNEL_DATABASE_URL, SITE_ORIGIN,
    TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chatId, TELEGRAM_EDITOR_ID: userId } = process.env;
  if (!action && CHANNEL_ENABLED !== 'true') {
    console.log('Channel drafts disabled.');
    return;
  }
  const origin = URL.parse(SITE_ORIGIN ?? '');
  if (!CHANNEL_DATABASE_URL || !origin || origin.origin !== SITE_ORIGIN || origin.protocol !== 'https:') {
    throw new Error('Missing worker configuration');
  }
  const db = postgres(CHANNEL_DATABASE_URL, { max: 1, max_lifetime: null, onnotice: () => {} });
  try {
    const store = await openStore(db, origin.origin);
    try {
      if (action === 'status' && !key) return console.log(JSON.stringify(await store.status()));
      if (action) {
        if (!key || extra || !await store.acquire()) throw new Error('Invalid command or worker active');
        await command(store, action, key);
        return;
      }
      if (!token || !/^\d+:[\w-]+$/.test(token) || !chatId || !/^[1-9]\d*$/.test(chatId) ||
        !userId || userId !== chatId) throw new Error('Check private editor configuration');
      const stop = new AbortController();
      process.once('SIGINT', () => stop.abort());
      process.once('SIGTERM', () => stop.abort());
      await runWorker(store, telegram(token, chatId), { userId, chatId }, stop.signal);
    } finally { await store.close(); }
  } finally { await db.end(); }
}

main().catch(() => {
  console.error('Channel worker stopped. Check configuration, database access, ownership and delivery status.');
  process.exitCode = 1;
});
