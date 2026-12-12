import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchLiveBuilderSpaces } from './apify-client.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const cacheFile = join(here, '.spaces-cache.json');
const feedUrl = process.env.FEED_URL || 'https://app.oriane.xyz/api/spaces/feed';
const secret = process.env.INDEXER_SECRET || '';
const intervalMs = Number(process.env.SCAN_INTERVAL_MS || 60000);
if (!secret) throw new Error('INDEXER_SECRET is required.');
await mkdir(join(here, 'logs'), { recursive: true });

const loadCache = async () => {
  try { return JSON.parse(await readFile(cacheFile, 'utf8')); }
  catch { return {}; }
};
const saveCache = (cache) => writeFile(cacheFile, JSON.stringify(cache), { mode: 0o600 });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function publish(spaces) {
  const response = await fetch(feedUrl, {
    method: 'POST',
    headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/json' },
    body: JSON.stringify({ spaces })
  });
  if (!response.ok) throw new Error(`Feed publish failed: ${response.status} ${await response.text()}`);
}

async function scan() {
  const now = Date.now();
  const cache = await loadCache();
  const discovered = await fetchLiveBuilderSpaces();
  const merged = new Map(Object.values(cache).map((space) => [space.id,space]));
  for (const space of discovered) merged.set(space.id,space);
  const feed = [...merged.values()]
    .filter((space) => space.hls && now - space.indexedAt < 10 * 60 * 1000)
    .sort((a, b) => (b.builderScore || 0) - (a.builderScore || 0));
  await saveCache(Object.fromEntries(feed.map((space) => [space.id, space])));
  await publish(feed);
  console.log(`${new Date().toISOString()} published ${feed.length} live Spaces (${discovered.length} returned by Apify)`);
}

for (;;) {
  try { await scan(); }
  catch (error) { console.error(`${new Date().toISOString()} scan failed:`, error.message); }
  await sleep(intervalMs);
}
