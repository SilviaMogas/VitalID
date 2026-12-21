import 'server-only';
import { boundedBody, parseBody, object, PocketError } from './core';

const BASE = 'https://public.heypocketai.com/api/v1/public/recordings';
async function read(key: string, suffix: string): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(BASE + suffix, { headers: { Authorization: 'Bearer ' + key, Accept: 'application/json' },
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000) });
  } catch { throw new PocketError('pocket_unavailable', 502); }
  if (res.status === 401 || res.status === 403) throw new PocketError('reauth_required', 401);
  if (res.status === 404) throw new PocketError('recording_unavailable', 404);
  if (res.status === 429) throw new PocketError('rate_limited', 429);
  if (!res.ok) throw new PocketError('pocket_unavailable', 502);
  let body: Record<string, unknown>;
  try { body = parseBody(await boundedBody(res, 8 * 1024 * 1024)); } catch { throw new PocketError('unexpected_response', 502); }
  if (body.success !== true) throw new PocketError('unexpected_response', 502);
  return body;
}
export async function listRecordings(key: string, page = 1, limit = 20) {
  const body = object(await read(key, '?page=' + page + '&limit=' + limit));
  if (!Array.isArray(body.data)) throw new PocketError('unexpected_response', 502);
  return { recordings: body.data, more: object(body.pagination).has_more === true };
}
export async function recordingDetail(key: string, id: string) {
  const body = object(await read(key, '/' + encodeURIComponent(id) + '?include_transcript=false&include_summarizations=true'));
  if (!body.data) throw new PocketError('unexpected_response', 502);
  return body.data;
}
