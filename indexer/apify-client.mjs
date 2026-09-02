const actorId = process.env.APIFY_ACTOR_ID || 'b2b_leads~x-real-time-data';
const token = process.env.APIFY_TOKEN || '';
const endpoint = `https://api.apify.com/v2/acts/${actorId}/run-sync-get-dataset-items`;
const signals = [['build',5],['ship',5],['founder',5],['startup',5],['saas',5],['developer',4],['engineer',4],['coding',4],['open source',4],['product',3],['launch',3],['maker',3],['code',3],['ai',2],['tech',2],['design',2],['app',2]];
const nonEnglish = /[\p{Script=Arabic}\p{Script=Cyrillic}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Devanagari}]/u;
const score = (text='') => signals.reduce((sum,[term,weight]) => sum + (text.toLowerCase().includes(term) ? weight : 0), 0);
const spaceId = (value) => String(value||'').match(/(?:x\.com|twitter\.com)\/i\/spaces\/([A-Za-z0-9]{1,20})/)?.[1];
const pick = (row, keys) => keys.map((key) => row?.[key]).find((value) => value !== undefined && value !== null);
const profileImage = (value) => String(value || '').replace('_normal.', '_400x400.');

async function runActor(input) {
  if (!token) throw new Error('APIFY_TOKEN is required.');
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(4 * 60 * 1000)
  });
  if (!response.ok) throw new Error(`Apify Actor ${response.status}: ${await response.text()}`);
  return response.json();
}

export async function fetchLiveBuilderSpaces() {
  const limit = Number(process.env.APIFY_SEARCH_LIMIT || 40);
  const searchRows = await runActor({
    enableSearch: true,
    searchTerms: [],
    searchQueries: ['filter:spaces lang:en'],
    searchType: 'Latest',
    searchMaxResultsPerQuery: limit,
    searchMaxPages: 1,
    maxItems: limit,
    maxRetries: 3
  });
  const ids = [...new Set(searchRows.flatMap((row) => {
    const values = [row.sourceUrl,row.url,row.inputRef,...(row.urls||[]),...(String(row.text||'').match(/https?:\/\/[^\s]+/g)||[])];
    return values.map(spaceId).filter(Boolean);
  }))].slice(0, Number(process.env.APIFY_RESOLVE_LIMIT || 20));
  if (!ids.length) return [];

  const rows = await runActor({
    enableSearch: false,
    enableSpaces: true,
    includeStreamUrl: true,
    includeRaw: true,
    spaceUrls: ids.map((id) => `https://x.com/i/spaces/${id}`),
    maxItems: ids.length,
    maxRetries: 3
  });
  return rows.flatMap((row) => {
    const id = pick(row,['spaceId','space_id','id']) || spaceId(row.sourceUrl) || spaceId(row.inputRef);
    const title = String(pick(row,['title','spaceTitle','name']) || 'Live on X');
    const state = String(pick(row,['state','spaceState','status']) || '').toLowerCase();
    const hls = pick(row,['audioStreamUrl','streamUrl','hlsUrl','playbackUrl','noRedirectPlaybackUrl']);
    const raw = row.raw?.data || {};
    const creator = raw.creator || {};
    const admin = raw.participants?.admins?.[0] || {};
    const username = pick(row,['hostUsername','creatorUsername','username','authorUsername']) || row.host?.username || creator.username || creator.screenName || admin.username || admin.screenName;
    const builderScore = score(`${title} ${pick(row,['hostBio','creatorBio','bio','description']) || creator.description || ''}`);
    if (!id || !hls || (state && !['running','live'].includes(state)) || nonEnglish.test(title)) return [];
    return [{
      id:String(id), title, handle:username?`@${String(username).replace(/^@/,'')}`:'@unknown', hls:String(hls),
      hostName: row.host?.displayName || creator.displayName || creator.name || admin.displayName || admin.name || username || 'Unknown host',
      avatar: profileImage(pick(row,['hostAvatar','creatorAvatar','avatarUrl','profileImageUrl','profile_image_url_https']) || row.host?.avatarUrl || creator.avatarUrl || creator.profileImageUrl || creator.profile_image_url_https || admin.avatarUrl || admin.profileImageUrl || admin.profile_image_url_https) || null,
      listeners:Number(pick(row,['participantCount','liveListeners','totalLiveListeners','listenerCount']) || raw.totalLiveListeners || raw.participants?.total || 0),
      speakers:Number((raw.participants?.admins?.length || 0) + (raw.participants?.speakers?.length || 0)),
      startedAt:Number(raw.startedAt || row.startedAt || 0),
      topics:(raw.topics || row.topics || []).map((topic) => typeof topic === 'string' ? topic : topic?.name).filter(Boolean).slice(0,3),
      builderScore, indexedAt:Date.now()
    }];
  });
}
