import { randomUUID } from 'node:crypto';
import { PocketError } from '../../lib/connectors/pocket/core.ts';

export const harness = { user: null, consent: true, rows: new Map(), remote: new Map(), revoked: new Set(), beforeDetail: null };
export async function getCurrentUser() { return harness.user; }
export function getConsentStore() { return { latest: async () => harness.consent }; }
export function hasCurrentHealthConsent(c) { return c === true; }
export function isSupabaseConfigured() { return true; }
export async function lookup(field, id) {
  const row = field === 'user_id' ? harness.rows.get(id) : [...harness.rows.values()].find(r => r.id === id);
  return row ? structuredClone(row) : null;
}
export async function create(userId, state) {
  if (harness.rows.has(userId) || [...harness.rows.values()].some(r => r.state.owner === state.owner)) throw new PocketError('already_connected', 409);
  harness.rows.set(userId, { userId, id: randomUUID(), revision: randomUUID(), state: structuredClone(state) });
}
export async function save(conn) {
  const current = harness.rows.get(conn.userId);
  if (!current || current.id !== conn.id || current.revision !== conn.revision) return false;
  conn.revision = randomUUID();
  harness.rows.set(conn.userId, structuredClone(conn)); return true;
}
export async function purge(userId) { harness.rows.delete(userId); }
function remote(key) {
  if (harness.revoked.has(key)) throw new PocketError('reauth_required', 401);
  return harness.remote.get(key) ?? [];
}
export async function listRecordings(key) { return { recordings: structuredClone(remote(key)), more: false }; }
export async function recordingDetail(key, id) {
  const result = structuredClone(remote(key).find(r => r.id === id));
  if (!result) throw new PocketError('recording_unavailable', 404);
  if (harness.beforeDetail) await harness.beforeDetail();
  return result;
}
