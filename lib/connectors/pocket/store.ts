import 'server-only';
import { createHmac, randomUUID } from 'node:crypto';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { encryptionKey, open, seal, PocketError, type PocketState } from './core';

type Row = { user_id: string; connection_id: string; revision: string; encrypted_state: string };
export type Connection = { userId: string; id: string; revision: string; state: PocketState };
const table = () => getSupabaseServerClient().from('vital_id_pocket_connections');
const context = (user: string, id: string) => 'vital-pocket-v1:' + user + ':' + id;
function unwrap(row: Row): Connection {
  return { userId: row.user_id, id: row.connection_id, revision: row.revision,
    state: open(row.encrypted_state, encryptionKey(), context(row.user_id, row.connection_id)) };
}
export async function lookup(field: 'user_id' | 'connection_id', id: string): Promise<Connection | null> {
  const { data, error } = await table().select('user_id,connection_id,revision,encrypted_state').eq(field, id).maybeSingle();
  if (error) throw new PocketError('storage_unavailable', 503);
  return data ? unwrap(data as Row) : null;
}
export async function create(userId: string, state: PocketState) {
  const id = randomUUID(), revision = randomUUID(), key = encryptionKey();
  // Unique keyed fingerprint prevents accidentally binding one personal Pocket
  // account to multiple Vital ID profiles without disclosing its raw subject.
  const owner_fingerprint = createHmac('sha256', key).update('pocket-owner:' + state.owner).digest('hex');
  const { error } = await table().insert({ user_id: userId, connection_id: id, revision, owner_fingerprint,
    encrypted_state: seal(state, key, context(userId, id)) });
  if (error) throw new PocketError(error.code === '23505' ? 'already_connected' : 'storage_unavailable', error.code === '23505' ? 409 : 503);
}
/** Compare-and-swap: a stale network response cannot resurrect a deleted note or connection. */
export async function save(conn: Connection): Promise<boolean> {
  const revision = randomUUID();
  const { data, error } = await table().update({ revision, encrypted_state: seal(conn.state, encryptionKey(), context(conn.userId, conn.id)) })
    .eq('user_id', conn.userId).eq('connection_id', conn.id).eq('revision', conn.revision).select('revision').maybeSingle();
  if (error) throw new PocketError('storage_unavailable', 503);
  if (data) conn.revision = revision;
  return Boolean(data);
}
export async function purge(userId: string) {
  const { error } = await table().delete().eq('user_id', userId);
  if (error) throw new PocketError('storage_unavailable', 503);
}
