import type { APIRoute } from 'astro';

export const prerender = false;

type LiveSpace = {
  id: string;
  title: string;
  handle: string;
  hls: string;
  description?: string;
  categories?: string[];
  listeners?: number;
  builderScore?: number;
  indexedAt: number;
};

const json = (value: unknown, init: ResponseInit = {}) => new Response(JSON.stringify(value), {
  ...init,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...init.headers,
  },
});

const envFor = (locals: App.Locals) => locals.runtime.env as {
  SPACES_INDEX: KVNamespace;
  INDEXER_SECRET?: string;
};

const validStream = (value: unknown) => {
  try {
    const url = new URL(String(value));
    return url.protocol === 'https:' && url.hostname.endsWith('.video.pscp.tv');
  } catch {
    return false;
  }
};

export const GET: APIRoute = async ({ locals }) => {
  const stored = await envFor(locals).SPACES_INDEX.get('live-feed', 'json') as {
    spaces?: LiveSpace[];
    updatedAt?: number;
  } | null;
  const now = Date.now();
  const spaces = (stored?.spaces || []).filter((space) =>
    validStream(space.hls) && now - space.indexedAt < 60 * 60 * 1000
  );
  return json({ spaces, updatedAt: stored?.updatedAt || null });
};

export const POST: APIRoute = async ({ request, locals }) => {
  const env = envFor(locals);
  const authorization = request.headers.get('authorization');
  if (!env.INDEXER_SECRET || authorization !== `Bearer ${env.INDEXER_SECRET}`) {
    return json({ error: 'Unauthorized' }, { status: 401 });
  }

  const payload = await request.json().catch(() => null) as { spaces?: LiveSpace[] } | null;
  if (!Array.isArray(payload?.spaces)) return json({ error: 'Invalid feed' }, { status: 400 });

  const spaces = payload.spaces
    .filter((space) =>
      typeof space?.id === 'string'
      && typeof space?.title === 'string'
      && typeof space?.handle === 'string'
      && validStream(space?.hls)
      && Number.isFinite(space?.indexedAt)
    )
    .slice(0, 100);

  await env.SPACES_INDEX.put('live-feed', JSON.stringify({
    spaces,
    updatedAt: Date.now(),
  }), { expirationTtl: 30 * 60 });

  return json({ ok: true, count: spaces.length });
};
