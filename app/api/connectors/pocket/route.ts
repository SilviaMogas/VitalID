import { getCurrentUser } from '@/lib/auth/server';
import { getConsentStore, hasCurrentHealthConsent } from '@/lib/consent';
import { sessionRequestRejection } from '@/lib/same-origin';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { approval, boundedBody, credential, encryptionKey, identifier, invalidate, MAX_JSON, MAX_NOTES,
  ownerOf, parseBody, PocketError, POLICY, recordingMeta, summaries } from '@/lib/connectors/pocket/core';
import { listRecordings, recordingDetail } from '@/lib/connectors/pocket/client';
import { create, lookup, purge, save, type Connection } from '@/lib/connectors/pocket/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
function fail(code: string, status = 400): never { throw new PocketError(code, status); }
async function healthConsent(user: string) {
  if (!hasCurrentHealthConsent(await getConsentStore().latest(user))) fail('health_consent_required', 403);
}
async function commit(conn: Connection) {
  if (!await save(conn)) fail('connection_changed', 409);
}
function active(conn: Connection | null): asserts conn is Connection {
  if (!conn) fail('not_connected', 409);
  if (conn.state.policy !== POLICY) fail('consent_required', 403);
  if (!conn.state.key) fail('reauth_required', 401);
}
function publicState(conn: Connection | null) {
  if (!conn) return { connected: false };
  const s = conn.state;
  return { connected: true, webhookPath: '/api/connectors/pocket/webhook/' + conn.id,
    consentedAt: s.consentedAt, needsReconnect: !s.key, webhookConfigured: Boolean(s.signingSecret),
    webhookVerifiedAt: s.webhookVerifiedAt, checkedAt: s.checkedAt,
    notes: s.key ? s.notes : [], pendingReview: s.key ? s.pendingReview : [] };
}
async function redactOnRevocation(conn: Connection) {
  // The old key and its webhook secret cannot be reused; revoke locally and purge notes.
  // Retry CAS in case a webhook changed the same connection during the provider call.
  for (let n = 0; n < 5; n++) {
    const latest = await lookup('user_id', conn.userId);
    if (!latest || latest.id !== conn.id || !latest.state.key) return;
    latest.state.key = null;
    latest.state.signingSecret = null;
    latest.state.webhookVerifiedAt = null;
    latest.state.notes = [];
    latest.state.pendingReview = [];
    latest.state.deleted = [];
    if (await save(latest)) return;
  }
  fail('connection_changed', 409);
}
async function reconcile(conn: Connection) {
  const s = conn.state;
  if (!s.key) return;
  if (s.checkedAt && Date.now() - Date.parse(s.checkedAt) < 30_000) return;
  // A metadata read detects revoked credentials even if no notes are stored.
  await listRecordings(s.key, 1, 1);
  const ids = [...new Set(s.notes.map(n => n.recordingId))];
  const results = await Promise.all(ids.map(async id => {
    try { return { id, current: summaries(await recordingDetail(s.key!, id), s.owner, id) }; }
    catch (e) {
      if (e instanceof PocketError && e.code === 'recording_unavailable') return { id, current: null };
      throw e;
    }
  }));
  for (const { id, current } of results) {
    if (current === null) invalidate(s, id, true);
    else if (s.notes.some(n => n.recordingId === id && !current.some(c => c.digest === n.digest))) invalidate(s, id, false);
  }
  await healthConsent(conn.userId);
  s.checkedAt = new Date().toISOString();
  await commit(conn);
}
export async function POST(req: Request) {
  const rejected = sessionRequestRejection(req, { requireJson: true });
  if (rejected) return rejected;
  let conn: Connection | null = null;
  try {
    const user = await getCurrentUser();
    if (!user) return reply({ error: 'unauthenticated' }, 401);
    const body = parseBody(await boundedBody(req, MAX_JSON));
    // Withdrawal is available even after consent or encryption configuration is lost.
    if (body.action === 'disconnect') {
      await purge(user.id);
      return reply({ connected: false });
    }
    if (!isSupabaseConfigured()) fail('not_configured', 503);
    const cipherKey = encryptionKey();
    conn = await lookup('user_id', user.id);
    // A member can inspect connection status and remove it without current health consent.
    if (body.action === 'status' && !conn) return reply({ connected: false });
    await healthConsent(user.id);
    if (body.action === 'connect') {
      if (conn) fail('already_connected', 409);
      if (body.consent !== true) fail('consent_required', 403);
      const key = credential(body.key, 'pk_');
      // Pocket exposes no consumer identity endpoint; bind the personal key to the
      // recording owner from the authenticated API. A user must have an own recording.
      const { recordings } = await listRecordings(key, 1, 1);
      if (!recordings.length) fail('own_recording_required', 409);
      const owner = ownerOf(recordings[0]);
      await healthConsent(user.id);
      await create(user.id, { key, owner, signingSecret: null, consentedAt: new Date().toISOString(), policy: POLICY,
        checkedAt: null, webhookVerifiedAt: null, notes: [], pendingReview: [], deleted: [] });
      return reply(publicState(await lookup('user_id', user.id)));
    }
    if (body.action === 'status' && conn && !conn.state.key) return reply(publicState(conn));
    active(conn);
    const state = conn.state, key = state.key!;
    if (body.action === 'status') {
      await reconcile(conn);
      return reply(publicState(conn));
    }
    if (body.action === 'webhook') {
      state.signingSecret = credential(body.secret);
      state.webhookVerifiedAt = null;
      await commit(conn);
      return reply(publicState(conn));
    }
    if (body.action === 'list') {
      const page = body.page === undefined ? 1 : body.page;
      if (typeof page !== 'number' || !Number.isInteger(page) || page < 1 || page > 500) fail('invalid_page');
      const { recordings, more } = await listRecordings(key, page);
      const entries = recordings.filter(r => ownerOf(r) === state.owner).map(recordingMeta)
        .filter(r => !state.deleted.includes(r.recordingId));
      await healthConsent(user.id);
      const fresh = await lookup('user_id', user.id);
      if (fresh?.revision !== conn.revision) fail('connection_changed', 409);
      return reply({ entries, more });
    }
    const id = identifier(body.recordingId);
    if (body.action === 'remove') {
      state.notes = state.notes.filter(n => n.recordingId !== id || n.summaryId !== body.summaryId);
      state.pendingReview = state.pendingReview.filter(v => v !== id);
      await commit(conn);
      return reply(publicState(conn));
    }
    if (body.action !== 'preview' && body.action !== 'approve') fail('invalid_action');
    if (state.deleted.includes(id)) fail('recording_unavailable', 404);
    let candidates;
    try { candidates = summaries(await recordingDetail(key, id), state.owner, id); }
    catch (e) {
      if (e instanceof PocketError && e.code === 'recording_unavailable') { invalidate(state, id, true); await commit(conn); }
      throw e;
    }
    await healthConsent(user.id);
    if (!candidates.length) fail('summary_not_available', 409);
    if (body.action === 'preview') {
      const fresh = await lookup('user_id', user.id);
      if (fresh?.revision !== conn.revision) fail('connection_changed', 409);
      return reply({ previews: candidates.map(note => ({ ...note, approval: approval(note, conn!.revision, cipherKey) })) });
    }
    if (body.participantConsent !== true) fail('participant_consent_required', 403);
    const summaryId = identifier(body.summaryId);
    const selected = candidates.find(n => n.summaryId === summaryId);
    if (!selected || body.approval !== approval(selected, conn.revision, cipherKey)) fail('preview_changed', 409);
    const notes = state.notes.filter(n => n.recordingId !== id || n.summaryId !== summaryId);
    if (notes.length >= MAX_NOTES) fail('note_limit', 409);
    state.notes = [...notes, { ...selected, approvedAt: new Date().toISOString() }];
    state.pendingReview = state.pendingReview.filter(v => v !== id);
    state.checkedAt = null;
    await commit(conn);
    return reply(publicState(conn));
  } catch (e) {
    if (e instanceof PocketError) {
      if (e.code === 'reauth_required' && conn?.state.key) {
        try { await redactOnRevocation(conn); } catch { return reply({ error: 'storage_unavailable' }, 503); }
      }
      return reply({ error: e.code }, e.status);
    }
    // Never include a provider body, credentials, health data, or raw exception in logs/responses.
    return reply({ error: 'pocket_unavailable' }, 503);
  }
}
