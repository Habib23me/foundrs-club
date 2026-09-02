import type { APIRoute } from 'astro';

export const prerender = false;

const decode = (value: string) => {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  return atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
};

const encode = (value: string) => btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const isAllowedMediaUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:'
      && url.hostname.endsWith('.video.pscp.tv')
      && url.pathname.includes('/Transcoding/v1/hls/');
  } catch {
    return false;
  }
};

const relayUrl = (url: string) => `/api/spaces/hls/${encode(url)}`;

export const GET: APIRoute = async ({ params, request }) => {
  let source = '';
  try { source = decode(params.encoded || ''); } catch { /* validated below */ }
  if (!source || !isAllowedMediaUrl(source)) {
    return new Response('Only X Spaces media-CDN URLs are allowed.', { status: 400 });
  }

  const upstreamHeaders: Record<string, string> = {
      accept: '*/*',
      referer: 'https://x.com/',
      'user-agent': 'Mozilla/5.0 (compatible; SpacesPlaybackSpike/0.1)',
  };
  const range = request.headers.get('range');
  if (range) upstreamHeaders.range = range;
  const upstream = await fetch(source, { headers: upstreamHeaders });
  if (!upstream.ok || !upstream.body) {
    return new Response(`Upstream media request failed (${upstream.status}).`, { status: 502 });
  }

  const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
  const headers = new Headers({
    'content-type': contentType,
    'cache-control': 'private, max-age=2',
    'x-content-type-options': 'nosniff',
  });

  if (/mpegurl|m3u8/i.test(contentType) || source.includes('.m3u8')) {
    const manifest = await upstream.text();
    const rewritten = manifest.split('\n').map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith('#')) {
        return line.replace(/URI="([^"]+)"/g, (_match, uri) => `URI="${relayUrl(new URL(uri, source).toString())}"`);
      }
      return relayUrl(new URL(trimmed, source).toString());
    }).join('\n');
    return new Response(rewritten, { status: 200, headers });
  }

  if (upstream.headers.has('content-length')) {
    headers.set('content-length', upstream.headers.get('content-length')!);
  }
  if (upstream.headers.has('content-range')) {
    headers.set('content-range', upstream.headers.get('content-range')!);
  }
  if (upstream.headers.has('accept-ranges')) {
    headers.set('accept-ranges', upstream.headers.get('accept-ranges')!);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
};
