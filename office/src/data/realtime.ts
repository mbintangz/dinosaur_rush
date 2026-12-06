// Status realtime dari Firebase RTDB (SSE lewat EventSource, tanpa SDK). URL publik; secret nggak pernah di client.
export const RT_URL = 'https://virtual-office-af0ea-default-rtdb.asia-southeast1.firebasedatabase.app';
const MAX_ERRORS = 3;
const ERROR_WINDOW_MS = 30_000;

type Json = Record<string, unknown>;
const isObj = (x: unknown): x is Json => typeof x === 'object' && x !== null && !Array.isArray(x);

function setAt(root: Json, path: string, data: unknown, merge: boolean): Json {
  const keys = path.split('/').filter(Boolean);
  if (!keys.length) {
    if (merge && isObj(data)) return { ...root, ...data };
    return isObj(data) ? { ...data } : {};
  }
  const out: Json = { ...root };
  let cur = out;
  for (const k of keys.slice(0, -1)) {
    cur[k] = isObj(cur[k]) ? { ...(cur[k] as Json) } : {};
    cur = cur[k] as Json;
  }
  const last = keys[keys.length - 1];
  if (data === null) delete cur[last];
  else cur[last] = merge && isObj(data) && isObj(cur[last]) ? { ...(cur[last] as Json), ...data } : data;
  return out;
}

export interface Realtime {
  readonly mode: 'realtime' | 'github';
  close(): void;
}

/**
 * Buka stream `{url}/office/status.json`. put/patch dirakit jadi objek status penuh lalu dikirim ke onStatus
 * (string JSON, jadi deriveView tetap sama). Error 3× dalam 30 dtk → tutup, mode 'github', panggil onFallback.
 */
export function createRealtime(
  url: string | null,
  ES: typeof EventSource | undefined,
  onStatus: (raw: string) => void,
  onFallback: () => void = () => {},
  now: () => number = Date.now,
): Realtime {
  let mode: 'realtime' | 'github' = url && ES ? 'realtime' : 'github';
  if (mode === 'github') return { mode, close() {} };
  const es = new ES!(`${url!.replace(/\/$/, '')}/office/status.json`);
  let obj: Json = {};
  const errors: number[] = [];
  const handle = (merge: boolean) => (e: MessageEvent) => {
    try {
      const msg = JSON.parse(String(e.data)) as { path?: unknown; data?: unknown };
      if (typeof msg.path !== 'string') return;
      obj = setAt(obj, msg.path, msg.data, merge);
      onStatus(JSON.stringify(obj));
    } catch {
      /* event rusak: abaikan */
    }
  };
  const fallback = () => {
    if (mode === 'github') return;
    mode = 'github';
    es.close();
    onFallback();
  };
  es.addEventListener('put', handle(false) as EventListener);
  es.addEventListener('patch', handle(true) as EventListener);
  es.addEventListener('cancel', fallback);
  es.addEventListener('auth_revoked', fallback);
  es.addEventListener('error', () => {
    const t = now();
    errors.push(t);
    while (errors.length && t - errors[0] > ERROR_WINDOW_MS) errors.shift();
    if (errors.length >= MAX_ERRORS) fallback();
  });
  return {
    get mode() {
      return mode;
    },
    close() {
      es.close();
    },
  };
}
