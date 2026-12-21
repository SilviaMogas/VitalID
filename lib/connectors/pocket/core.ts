import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const POLICY = 'pocket-personal-summary-v1';
export const MAX_NOTES = 10;
export const MAX_WEBHOOK = 2 * 1024 * 1024;
export const MAX_JSON = 16 * 1024;
export type Note = { recordingId: string; summaryId: string; title: string; date: string | null; text: string; digest: string; approvedAt?: string };
export type PocketState = {
  key: string | null; signingSecret: string | null; owner: string; consentedAt: string;
  policy: string; checkedAt: string | null; webhookVerifiedAt: string | null; notes: Note[];
  pendingReview: string[]; deleted: string[];
};
export class PocketError extends Error {
  code: string; status: number;
  constructor(code: string, status = 400) { super(code); this.code = code; this.status = status; }
}
export const object = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
export function identifier(v: unknown): string {
  if (typeof v !== 'string' || !/^[a-zA-Z0-9_-]{1,160}$/.test(v)) throw new PocketError('invalid_id');
  return v;
}
export function credential(v: unknown, prefix = ''): string {
  if (typeof v !== 'string' || v.length < 8 || v.length > 1024 || /\s/.test(v) || !v.startsWith(prefix)) throw new PocketError('invalid_credential');
  return v;
}
export function encryptionKey(raw = process.env.POCKET_ENCRYPTION_KEY): Buffer {
  if (!raw || !/^[A-Za-z0-9+/]{43}=$/.test(raw)) throw new PocketError('not_configured', 503);
  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) throw new PocketError('not_configured', 503);
  return key;
}
export function seal(value: PocketState, key: Buffer, context: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(context));
  const bytes = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), bytes].map(b => b.toString('base64')).join('.');
}
export function open(value: string, key: Buffer, context: string): PocketState {
  const [iv, tag, bytes] = value.split('.').map(s => Buffer.from(s, 'base64'));
  const cipher = createDecipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(context));
  cipher.setAuthTag(tag);
  return JSON.parse(Buffer.concat([cipher.update(bytes), cipher.final()]).toString('utf8')) as PocketState;
}
export function verifyWebhook(secret: string, timestamp: string | null, raw: Buffer, signature: string | null, now = Date.now()): boolean {
  if (!timestamp || !/^\d{13}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > 300_000 ||
      !signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = createHmac('sha256', secret).update(timestamp + '.').update(raw).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}
export async function boundedBody(req: { body: ReadableStream<Uint8Array> | null }, limit: number): Promise<Buffer> {
  const reader = req.body?.getReader();
  if (!reader) throw new PocketError('invalid_body');
  let length = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) { await reader.cancel(); throw new PocketError('body_too_large', 413); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks);
}
export function parseBody(raw: Buffer): Record<string, unknown> {
  try { const body = JSON.parse(raw.toString('utf8')); if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error(); return body; }
  catch { throw new PocketError('invalid_json'); }
}
export function digest(value: unknown): string { return createHash('sha256').update(JSON.stringify(value)).digest('hex'); }
export function approval(note: Note, revision: string, key: Buffer): string {
  return createHmac('sha256', key).update(revision + ':' + note.digest).digest('hex');
}
const shortText = (v: unknown, max: number) => typeof v === 'string' ? v.slice(0, max) : '';
export function ownerOf(recording: unknown): string { return identifier(object(object(recording).recorded_by).user_id); }
export function recordingMeta(recording: unknown) {
  const r = object(recording);
  return { recordingId: identifier(r.id), title: shortText(r.title, 300) || 'Pocket recording',
    date: typeof r.recording_at === 'string' && Number.isFinite(Date.parse(r.recording_at)) ? new Date(r.recording_at).toISOString() : null };
}
export function summaries(recording: unknown, owner: string, recordingId: string): Note[] {
  const r = object(recording);
  if (ownerOf(r) !== owner || identifier(r.id) !== recordingId) throw new PocketError('owner_mismatch', 403);
  const meta = recordingMeta(r);
  const result: Note[] = [];
  for (const [id, raw] of Object.entries(object(r.summarizations))) {
    const row = object(raw);
    const summary = object(object(row.v2).summary);
    if (row.processingStatus !== 'completed' && row.processing_status !== 'completed') continue;
    const text = typeof summary.markdown === 'string' ? summary.markdown.trim() : '';
    if (!text || text.length > 40_000) continue;
    const note = { ...meta, summaryId: identifier(row.summarizationId ?? row.summarization_id ?? id), title: shortText(summary.title, 300) || meta.title, text };
    result.push({ ...note, digest: digest(note) });
  }
  return result.slice(0, 20);
}
export function invalidate(state: PocketState, recordingId: string, deleted: boolean) {
  const hadNote = state.notes.some(n => n.recordingId === recordingId);
  state.notes = state.notes.filter(n => n.recordingId !== recordingId);
  if (deleted) {
    // Tombstones stop an in-flight or late summary event from restoring deleted material.
    if (!state.deleted.includes(recordingId)) state.deleted.push(recordingId);
    state.pendingReview = state.pendingReview.filter(id => id !== recordingId);
  } else if (hadNote && !state.deleted.includes(recordingId) && !state.pendingReview.includes(recordingId)) {
    state.pendingReview.push(recordingId);
  }
}
export function applyEvent(state: PocketState, payload: Record<string, unknown>): boolean {
  if (payload.event === 'test') return false;
  if (payload.organization != null || object(payload.user).id !== state.owner) throw new PocketError('owner_mismatch', 403);
  if (!['summary.completed', 'summary.updated', 'summary.regenerated', 'recording.deleted'].includes(String(payload.event))) return false;
  const id = identifier(object(payload.recording).id);
  if (payload.event === 'recording.deleted') {
    if (state.deleted.includes(id)) return false;
    invalidate(state, id, true);
    return true;
  }
  // No persistence of webhook content, including transcripts or unselected summaries.
  // Invalidate only approved notes; fresh content requires a new exact preview.
  if (!state.notes.some(note => note.recordingId === id)) return false;
  // A completion can also represent changed content. Conservatively require review.
  invalidate(state, id, false);
  return true;
}
