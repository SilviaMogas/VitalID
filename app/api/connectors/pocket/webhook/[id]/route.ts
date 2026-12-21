import { applyEvent, boundedBody, MAX_WEBHOOK, parseBody, PocketError, verifyWebhook } from '@/lib/connectors/pocket/core';
import { lookup, save } from '@/lib/connectors/pocket/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const reply = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply(404);
    const raw = await boundedBody(req, MAX_WEBHOOK);
    // Recheck signature and connection on each CAS retry (secret rotations invalidate old deliveries).
    for (let n = 0; n < 5; n++) {
      const conn = await lookup('connection_id', id);
      if (!conn?.state.signingSecret || !verifyWebhook(conn.state.signingSecret, req.headers.get('X-HeyPocket-Timestamp'),
          raw, req.headers.get('X-HeyPocket-Signature'))) return reply(401);
      const payload = parseBody(raw);
      const changed = applyEvent(conn.state, payload);
      const verified = Boolean(conn.state.webhookVerifiedAt);
      if (!verified) conn.state.webhookVerifiedAt = new Date().toISOString();
      if (!changed && verified) return reply(204);
      if (await save(conn)) return reply(204);
    }
    return reply(503);
  } catch (e) { return reply(e instanceof PocketError ? e.status : 503); }
}
