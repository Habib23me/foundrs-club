import type { APIRoute } from 'astro';

export const prerender = false;
const allowed = new Set(['page_view', 'play', 'next', 'join', 'share']);

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const body = await request.json() as Record<string, unknown>;
    const event = String(body.event || '');
    if (!allowed.has(event)) return new Response(null, { status: 400 });
    const runtime = (locals as any).runtime;
    const db = runtime?.env?.ANALYTICS_DB;
    if (!db) return new Response(null, { status: 204 });
    const ua = request.headers.get('user-agent') || '';
    const device = /Mobile|Android|iPhone|iPad/i.test(ua) ? 'mobile' : 'desktop';
    let referrer = '';
    try { referrer = new URL(request.headers.get('referer') || '').hostname; } catch {}
    await db.prepare('INSERT INTO interactions (event_type, space_id, session_id, visitor_id, device, country, referrer_host) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(event, String(body.spaceId || '').slice(0, 32) || null, String(body.sessionId || '').slice(0, 64) || null, String(body.visitorId || '').slice(0, 64) || null, device, request.headers.get('cf-ipcountry'), referrer || null)
      .run();
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 204 });
  }
};
