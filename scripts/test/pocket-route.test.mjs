import { registerHooks } from 'node:module';
import { createHmac, randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { harness } from './pocket-route-stubs.mjs';

// Only replace external systems. Exercise real member and webhook route handlers,
// raw signature verification, consent gate, approval token, and domain logic.
const root = new URL('../../', import.meta.url);
const stub = new URL('./pocket-route-stubs.mjs', import.meta.url).href;
const mocked = new Set(['@/lib/auth/server','@/lib/consent','@/lib/supabase/env',
  '@/lib/connectors/pocket/store','@/lib/connectors/pocket/client']);
registerHooks({ resolve(specifier, context, next) {
  if (mocked.has(specifier)) return { url: stub, shortCircuit: true };
  if (specifier.startsWith('@/')) return next(new URL(specifier.slice(2) + '.ts', root).href, context);
  return next(specifier, context);
}});
const { POST } = await import('../../app/api/connectors/pocket/route.ts');
const { POST: webhook } = await import('../../app/api/connectors/pocket/webhook/[id]/route.ts');
process.env.POCKET_ENCRYPTION_KEY = randomBytes(32).toString('base64');
const A = { id: 'member-a' }, B = { id: 'member-b' };
const API_URL = 'https://vitalid.site/api/connectors/pocket';
const secret = 'fake_webhook_secret_1';
const fixture = (owner, id = 'rec_1', text = 'Private summary') => ({
  id, title: 'Recording', recorded_by: { user_id: owner },
  recording_at: '2026-12-21T00:00:00Z', transcript: 'NOT SAVED',
  summarizations: { sum_1: { summarizationId: 'sum_1', processingStatus: 'completed', v2: { summary: { title: 'Summary', markdown: text } } } },
});
function setup() {
  Object.assign(harness, { user: A, consent: true, rows: new Map(),
    remote: new Map([['pk_fake_owner_a', [fixture('ownerA')]], ['pk_fake_owner_b', [fixture('ownerB', 'rec_2')]]]),
    revoked: new Set(), beforeDetail: null });
}
async function action(action, data = {}, expected = 200, origin = 'https://vitalid.site') {
  const res = await POST(new Request(API_URL, { method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ action, ...data }) }));
  assert.equal(res.status, expected); assert.equal(res.headers.get('cache-control'), 'no-store');
  return res.json();
}
const connect = () => action('connect', { key: 'pk_fake_owner_a', consent: true });
async function approve() {
  const { previews } = await action('preview', { recordingId: 'rec_1' });
  const n = previews[0];
  return action('approve', { recordingId: n.recordingId, summaryId: n.summaryId, approval: n.approval, participantConsent: true });
}
async function event(id, event, owner = 'ownerA', sign = secret) {
  const raw = JSON.stringify({ event, user: { id: owner }, recording: { id: 'rec_1' }, transcript: 'NOT SAVED' });
  const ts = String(Date.now());
  const signature = createHmac('sha256', sign).update(ts + '.').update(raw).digest('hex');
  return webhook(new Request(API_URL + '/webhook/' + id, { method: 'POST', headers: { 'X-HeyPocket-Timestamp': ts, 'X-HeyPocket-Signature': signature }, body: raw }), { params: Promise.resolve({ id }) });
}
test('session, CSRF and explicit consent gates; unauthenticated and cross-origin cannot connect', async () => {
  setup(); harness.user = null;
  await action('connect', { key: 'pk_fake_owner_a', consent: true }, 401);
  harness.user = A;
  await action('connect', { key: 'pk_fake_owner_a', consent: true }, 403, 'https://other.invalid');
  await action('connect', { key: 'pk_fake_owner_a' }, 403);
  harness.consent = false;
  await action('connect', { key: 'pk_fake_owner_a', consent: true }, 403);
  assert.equal(harness.rows.size, 0);
});
test('connect, browse, preview and approve only selected summaries; separate user scope', async () => {
  setup();
  const c = await connect(); assert.equal(c.connected, true);
  assert.ok(!JSON.stringify(c).includes('pk_fake_owner_a'));
  const list = await action('list'); assert.deepEqual(list.entries.map(e => e.recordingId), ['rec_1']);
  assert.ok(!JSON.stringify(list).includes('Private summary'));
  const preview = await action('preview', { recordingId: 'rec_1' });
  assert.equal(preview.previews[0].text, 'Private summary');
  assert.equal(harness.rows.get(A.id).state.notes.length, 0);
  await action('approve', { recordingId: 'rec_1', summaryId: 'sum_1', approval: preview.previews[0].approval }, 403);
  const saved = await approve(); assert.equal(saved.notes.length, 1); assert.ok(saved.notes[0].approvedAt);
  assert.ok(!JSON.stringify(saved).includes('NOT SAVED'));
  harness.user = B;
  assert.deepEqual(await action('status'), { connected: false });
  await action('preview', { recordingId: 'rec_1', user_id: A.id }, 409);
  await action('disconnect', { user_id: A.id });
  assert.equal(harness.rows.get(A.id).state.notes.length, 1);
});
test('stale approval is rejected when provider updates the exact text', async () => {
  setup(); await connect();
  const { previews } = await action('preview', { recordingId: 'rec_1' });
  harness.remote.set('pk_fake_owner_a', [fixture('ownerA', 'rec_1', 'New text')]);
  await action('approve', { recordingId: 'rec_1', summaryId: 'sum_1', approval: previews[0].approval, participantConsent: true }, 409);
  assert.equal(harness.rows.get(A.id).state.notes.length, 0);
});
test('webhook rejects wrong owner and signature, marks update for reapproval and handles missed deletion', async () => {
  setup(); const c = await connect();
  const id = c.webhookPath.split('/').at(-1);
  await action('webhook', { secret });
  await approve();
  assert.equal((await event(id, 'recording.deleted', 'ownerB')).status, 403);
  assert.equal((await event(id, 'recording.deleted', 'ownerA', 'incorrect')).status, 401);
  assert.equal((await event(id, 'summary.updated')).status, 204);
  assert.equal(harness.rows.get(A.id).state.notes.length, 0);
  assert.deepEqual(harness.rows.get(A.id).state.pendingReview, ['rec_1']);
  await approve();
  harness.remote.set('pk_fake_owner_a', []); // at-most-once webhook missed
  const status = await action('status');
  assert.deepEqual(status.notes, []);
  assert.deepEqual(harness.rows.get(A.id).state.deleted, ['rec_1']);
  assert.equal((await event(id, 'recording.deleted')).status, 204);
});
test('revoked personal key purges local credentials and notes, withdrawal works without health consent', async () => {
  setup(); await connect(); await action('webhook', { secret }); await approve();
  harness.revoked.add('pk_fake_owner_a');
  await action('status', {}, 401);
  const row = harness.rows.get(A.id).state;
  assert.equal(row.key, null); assert.equal(row.signingSecret, null); assert.deepEqual(row.notes, []);
  harness.consent = false;
  await action('disconnect');
  assert.equal(harness.rows.has(A.id), false);
});
test('disconnect during in-flight preview prevents the sensitive response and never recreates the connection', async () => {
  setup(); await connect();
  harness.beforeDetail = async () => { await action('disconnect'); };
  await action('preview', { recordingId: 'rec_1' }, 409);
  assert.equal(harness.rows.has(A.id), false);
});
test('one personal Pocket subject cannot be linked to another Vital ID member', async () => {
  setup(); await connect();
  harness.user = B;
  await action('connect', { key: 'pk_fake_owner_a', consent: true }, 409);
  assert.equal(harness.rows.size, 1);
});
