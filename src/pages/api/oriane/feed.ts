import type { APIRoute } from 'astro';

export const prerender = false;

const SEARCH_URL = 'https://connect.oriane.xyz/rest/contents/search';
const CACHE_KEY = 'oriane-feed-v3';
// Oriane bills per returned row, so every visitor is served from this cache.
const FRESH_MS = 60 * 60 * 1000;
const LIMIT = 30;
const MAX_ITEMS = 20;
// A video is founder content when its caption is tagged that way and the speaker talks like a founder.
const CAPTION_TERMS = [
  'startup', 'startups', 'founder', 'founders', 'cofounder', 'saas', 'building in public', 'buildinpublic',
  'bootstrapped', 'entrepreneur',
];
const SPOKEN_PHRASES = [
  'my startup', 'our startup', 'startup founder', 'as a founder', 'building in public', 'product market fit',
  'first customers', 'first customer', 'paying customers', 'raised a seed', 'y combinator', 'bootstrapped',
  'i started the company', 'i started my company', 'my co-founder', 'my cofounder', 'started my business',
  'our investors',
];

type OrianeResult = {
  id: string;
  platform: 'instagram' | 'tiktok' | 'youtube';
  platformId: string | null;
  platformType: string | null;
  profileHandle: string | null;
  profileDisplayName: string | null;
  profilePictureUrl: string | null;
  profileFollowersCount: number | null;
  title: string | null;
  caption: string | null;
  thumbnailMediaUrl: string | null;
  publishedAt: string | null;
  viewsCount: number | null;
  likesCount: number | null;
  commentsCount: number | null;
  hashtags: string[] | null;
  media: { type: string; duration: number | null }[] | null;
};

type Cached = { items: unknown[]; updatedAt: number };

const json = (value: unknown, init: ResponseInit = {}) => new Response(JSON.stringify(value), {
  ...init,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...init.headers,
  },
});

// Instagram is left out: its embeds only link out to instagram.com, they cannot play in the page.
const PLATFORMS = ['youtube', 'tiktok'];

const links = (item: OrianeResult) => {
  const id = encodeURIComponent(item.platformId || '');
  const handle = encodeURIComponent(item.profileHandle || '');
  if (!id) return null;
  if (item.platform === 'tiktok') {
    return { url: `https://www.tiktok.com/@${handle}/video/${id}`, embed: `https://www.tiktok.com/player/v1/${id}?autoplay=1&loop=1&rel=0&description=0&music_info=0` };
  }
  if (item.platform === 'youtube') {
    return { url: `https://www.youtube.com/watch?v=${id}`, embed: `https://www.youtube.com/embed/${id}?autoplay=1&playsinline=1&enablejsapi=1&rel=0` };
  }
  return null;
};

const search = async (apiKey: string) => {
  const after = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const params = new URLSearchParams({ projection: 'basic', limit: String(LIMIT), sort: 'viewsCount:desc' });
  const response = await fetch(`${SEARCH_URL}?${params}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      operator: 'and',
      filters: {
        platform: { includes: PLATFORMS },
        format: { includes: ['video'] },
        transcriptLanguage: { includes: ['en'] },
        publishedAt: { after },
        caption: { includesExactly: { values: CAPTION_TERMS, operator: 'or' } },
        transcript: { includesExactly: { values: SPOKEN_PHRASES, operator: 'or' } },
      },
    }),
  });
  if (!response.ok) throw new Error(`Oriane search failed: ${response.status}`);
  const payload = await response.json() as { data?: { results?: OrianeResult[] } };
  const handles = new Set<string>();
  return (payload.data?.results || []).flatMap((item) => {
    const link = links(item);
    const handle = `${item.platform}:${item.profileHandle}`;
    if (!link || !item.thumbnailMediaUrl || handles.has(handle)) return [];
    handles.add(handle);
    return [{
      id: item.id,
      platform: item.platform,
      url: link.url,
      embed: link.embed,
      handle: item.profileHandle || '',
      name: item.profileDisplayName || item.profileHandle || '',
      avatar: item.profilePictureUrl || '',
      followers: item.profileFollowersCount || 0,
      title: item.title || '',
      caption: (item.caption || '').slice(0, 600),
      thumbnail: item.thumbnailMediaUrl,
      publishedAt: item.publishedAt,
      views: item.viewsCount || 0,
      likes: item.likesCount || 0,
      comments: item.commentsCount || 0,
      duration: item.media?.[0]?.duration || 0,
      hashtags: (item.hashtags || []).slice(0, 4),
    }];
  }).slice(0, MAX_ITEMS);
};

export const GET: APIRoute = async ({ locals }) => {
  const env = locals.runtime.env;
  const cached = await env.SPACES_INDEX.get(CACHE_KEY, 'json') as Cached | null;
  if (cached && Date.now() - cached.updatedAt < FRESH_MS) return json(cached);
  if (!env.ORIANE_API_KEY) return json({ error: 'Feed is not configured' }, { status: 503 });
  try {
    const fresh: Cached = { items: await search(env.ORIANE_API_KEY), updatedAt: Date.now() };
    await env.SPACES_INDEX.put(CACHE_KEY, JSON.stringify(fresh));
    return json(fresh);
  } catch {
    // A stale feed is better than none when Oriane is down or out of credits.
    return cached ? json(cached) : json({ error: 'Feed unavailable' }, { status: 502 });
  }
};
