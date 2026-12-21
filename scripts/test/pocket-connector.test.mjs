import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { applyEvent, approval, boundedBody, credential, encryptionKey, invalidate, MAX_JSON, open,
  parseBody, PocketError, POLICY, seal, summaries, verifyWebhook } from '../../lib/connectors/pocket/core.ts';

const key = randomBytes(32);
const fixture = (text = 'Remember to call the family.', owner = 'owner-A') => ({
  id: 'rec_1', title: 'A private conversation', recorded_by: { user_id: owner },
  recording_at: '2026-12-21T09:00:00Z', transcript: { segments: [{ text: 'DO NOT STORE' }] },
  summarizations: { sum_1: { summarizationId: 'sum_1', processingStatus: 'completed',
    v2: { summary: { title: 'Memory support', markdown: text }, actionItems: { secret: 'DO NOT STORE' } } } },
});
const note = summaries(fixture(), 'owner-A', 'rec_1')[0];
const state = () => ({
  key: 'pk_test_fake', signingSecret: 'synthetic-secret', owner: 'owner-A', consentedAt: new Date().toISOString(),
  policy: POLICY, checkedAt: null, webhookVerifiedAt: null, notes: [note], pendingReview: [], deleted: [],
});
const event = (event, owner = 'owner-A', id = 'rec_1') => ({
  event, user: { id: owner, email: 'do-not-store@example.invalid' }, recording: { id },
  transcript: [{ text: 'DO NOT STORE' }], summarizations: fixture().summarizations,
});

test('encryption key must be exactly 32 bytes and never falls back', () => {
  assert.deepEqual(encryptionKey(key.toString('base64')), key);
  for (const invalid of ['', 'short', Buffer.alloc(16).toString('base64')]) {
    assert.throws(() => encryptionKey(invalid), PocketError);
  }
});
test('AES-GCM encrypts credentials and approved note, with owner/connection AAD', () => {
  const encrypted = seal(state(), key, 'member-1:connection-1');
  assert.ok(!encrypted.includes('pk_test_fake') && !encrypted.includes(note.text));
  assert.deepEqual(open(encrypted, key, 'member-1:connection-1').notes, [note]);
  assert.throws(() => open(encrypted, key, 'member-2:connection-1'));
  assert.throws(() => open(encrypted, key, 'member-1:connection-2'));
  assert.throws(() => open(encrypted, randomBytes(32), 'member-1:connection-1'));
  assert.notEqual(encrypted, seal(state(), key, 'member-1:connection-1'));
});
test('summary extraction excludes transcripts, actions, speakers and raw provider data', () => {
  assert.equal(note.text, 'Remember to call the family.');
  assert.equal(note.date, '2026-12-21T09:00:00.000Z');
  assert.ok(!JSON.stringify(note).includes('DO NOT STORE'));
  assert.deepEqual(Object.keys(note).sort(), ['date','digest','recordingId','summaryId','text','title']);
});
test('rejects wrong Pocket account or recording id', () => {
  assert.throws(() => summaries(fixture(undefined, 'owner-B'), 'owner-A', 'rec_1'), /owner_mismatch/);
  assert.throws(() => summaries(fixture(), 'owner-A', 'rec_2'), /owner_mismatch/);
});
test('does not ingest incomplete, missing, oversized or unsupported summary shapes', () => {
  assert.deepEqual(summaries({ ...fixture(), summarizations: null }, 'owner-A', 'rec_1'), []);
  const unfinished = fixture(); unfinished.summarizations.sum_1.processingStatus = 'processing';
  assert.deepEqual(summaries(unfinished, 'owner-A', 'rec_1'), []);
  assert.deepEqual(summaries(fixture('x'.repeat(40_001)), 'owner-A', 'rec_1'), []);
});
test('approval binds the exact preview to server key and connection revision', () => {
  const token = approval(note, 'revision-1', key);
  assert.notEqual(token, approval(note, 'revision-2', key));
  assert.notEqual(token, approval(summaries(fixture('changed'), 'owner-A', 'rec_1')[0], 'revision-1', key));
  assert.notEqual(token, approval(note, 'revision-1', randomBytes(32)));
});
test('raw-byte signature verifies, rejects stale, malformed, incorrect and reserialized requests', () => {
  const raw = Buffer.from('{"event": "summary.completed"}');
  const now = Date.now(), ts = String(now);
  const signature = createHmac('sha256', 'secret').update(ts + '.').update(raw).digest('hex');
  assert.equal(verifyWebhook('secret', ts, raw, signature, now), true);
  assert.equal(verifyWebhook('secret', ts, raw, signature, now + 300_001), false);
  assert.equal(verifyWebhook('wrong', ts, raw, signature, now), false);
  assert.equal(verifyWebhook('secret', ts, Buffer.from('{"event":"summary.completed"}'), signature, now), false);
  assert.equal(verifyWebhook('secret', ts, raw, 'bad', now), false);
  assert.equal(verifyWebhook('secret', null, raw, signature, now), false);
});
test('signed deletion removes every summary for the recording and is idempotent', () => {
  const s = state(); s.notes.push({ ...note, summaryId: 'sum_2' });
  assert.equal(applyEvent(s, event('recording.deleted')), true);
  assert.deepEqual(s.notes, []); assert.deepEqual(s.deleted, ['rec_1']);
  assert.equal(applyEvent(s, event('recording.deleted')), false);
  assert.equal(applyEvent(s, event('summary.completed')), false);
  assert.ok(!JSON.stringify(s).includes(note.text));
});
test('summary events never import content; changed approved summaries require review', () => {
  for (const e of ['summary.updated', 'summary.regenerated', 'summary.completed']) {
    const s = state();
    assert.equal(applyEvent(s, event(e)), true);
    assert.deepEqual(s.notes, []);
    assert.deepEqual(s.pendingReview, ['rec_1']);
    assert.equal(applyEvent(s, event(e)), false);
    assert.ok(!JSON.stringify(s).includes('DO NOT STORE'));
  }
});
test('unselected recording webhook contains no persisted content', () => {
  const s = state();
  assert.equal(applyEvent(s, event('summary.completed', 'owner-A', 'rec_2')), false);
  assert.deepEqual(s, stateWithSameTime(s));
});
function stateWithSameTime(s) { return { ...state(), consentedAt: s.consentedAt }; }
test('rejects cross-account and organization deliveries', () => {
  const s = state();
  assert.throws(() => applyEvent(s, event('recording.deleted', 'other')), /owner_mismatch/);
  assert.throws(() => applyEvent(s, { ...event('recording.deleted'), organization: { id: 'org' } }), /owner_mismatch/);
  assert.deepEqual(s.notes, [note]);
});
test('deletion clears review marker and never resurrects notes', () => {
  const s = state(); invalidate(s, 'rec_1', false); invalidate(s, 'rec_1', true); invalidate(s, 'rec_1', false);
  assert.deepEqual(s.pendingReview, []); assert.deepEqual(s.notes, []); assert.deepEqual(s.deleted, ['rec_1']);
});
test('bounded parsing rejects oversized and malformed incoming JSON', async () => {
  const req = new Request('https://vitalid.site', { method: 'POST', body: 'a'.repeat(MAX_JSON + 1) });
  await assert.rejects(boundedBody(req, MAX_JSON), /body_too_large/);
  assert.throws(() => parseBody(Buffer.from('[]')), /invalid_json/);
  assert.throws(() => parseBody(Buffer.from('not JSON')), /invalid_json/);
  assert.deepEqual(parseBody(Buffer.from('{"action":"status"}')), { action: 'status' });
});
test('personal key validation rejects organization and whitespace credentials', () => {
  assert.equal(credential('pk_test_fake', 'pk_'), 'pk_test_fake');
  assert.throws(() => credential('org_fake', 'pk_'), /invalid_credential/);
  assert.throws(() => credential('pk_test fake', 'pk_'), /invalid_credential/);
});
test('private persistence is server-only and connection changes use a revision check', () => {
  const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
  const sql = read('supabase/migrations/20261221_vital_id_pocket.sql');
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /revoke all privileges[\s\S]*from public, anon, authenticated/i);
  assert.match(sql, /grant select, insert, update, delete[\s\S]*to service_role/i);
  assert.match(sql, /owner_fingerprint text not null unique/i);
  assert.match(sql, /references auth.users\(id\) on delete cascade/i);
  const store = read('lib/connectors/pocket/store.ts');
  assert.match(store, /\.eq\('user_id', conn.userId\)\.eq\('connection_id', conn.id\)\.eq\('revision', conn.revision\)/);
  assert.match(store, /import 'server-only'/);
  const route = read('app/api/connectors/pocket/route.ts');
  assert.match(route, /sessionRequestRejection\(req, \{ requireJson: true \}\)/);
  assert.match(route, /lookup\('user_id', user.id\)/);
  assert.match(route, /body.participantConsent !== true/);
  assert.match(route, /body.approval !== approval/);
  const webhook = read('app/api/connectors/pocket/webhook/[id]/route.ts');
  assert.ok(webhook.indexOf('!verifyWebhook') < webhook.indexOf('const payload = parseBody'));
});
