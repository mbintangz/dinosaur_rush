import { deriveView } from './derive';
import type { CiState, OfficeView } from './types';

/**
 * Sumber data:
 * - status.json dibaca dari raw.githubusercontent.com tiap 5 dtk selama tab kelihatan (nggak makan kuota REST API).
 *   CDN raw nge-cache sampai 5 menit, jadi status dari jalur ini bisa telat ≤ 5 mnt (jalur cepat = Firebase, realtime.ts).
 *   File plan cukup tiap 60 dtk.
 * - PR open, CI, dan events dari REST API publik tanpa token. Limitnya 60 request/jam per IP,
 *   dan respons 304 TETAP dihitung kalau tanpa token, jadi API cuma dipanggil tiap 5 menit
 *   (3 request = 36/jam) dan berhenti dulu kalau sisa kuota menipis.
 */
/** QA office v3 O6: CDN raw nge-cache ±5 mnt, jadi poll lebih sering cuma buang request. Realtime tetap lewat Firebase. */
export const RAW_INTERVAL_MS = 30_000;
export const PLAN_INTERVAL_MS = 60_000;
export const API_INTERVAL_MS = 300_000;
/** raw gagal (jaringan / 429): coba lagi lebih jarang */
export const DELAYED_INTERVAL_MS = 60_000;
const LOW_QUOTA = 6;
export const DEFAULT_PLAN = 'docs/superpowers/plans/2026-12-06-sprint1-core-runner.md';
export const STATUS_BRANCH = 'office-status';

export interface PollMeta {
  delayed: boolean;
}

export interface Poller {
  tick(now?: Date): Promise<void>;
  nextDelayMs(): number;
  /** Status dari realtime (Firebase): raw status GitHub nggak di-fetch selama aktif. null = balik ke GitHub. */
  setExternalStatus(raw: string | null, now?: Date): void;
}

class RateLimited extends Error {
  constructor(readonly resetAt: number | null) {
    super('rate limited');
  }
}

export function createPoller(opts: {
  owner: string;
  repo: string;
  fetchFn?: typeof fetch;
  onView: (v: OfficeView, meta: PollMeta) => void;
}): Poller {
  const fetchFn = opts.fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const api = `https://api.github.com/repos/${opts.owner}/${opts.repo}`;
  const raw = `https://raw.githubusercontent.com/${opts.owner}/${opts.repo}`;
  const etags = new Map<string, { etag: string; body: unknown }>();

  let status: string | null = null;
  let planMd: string | null = null;
  let openPrs: number | null = null;
  let ci: CiState = 'unknown';
  let events: unknown[] = [];
  let nextApiAt = 0;
  let nextPlanAt = 0;
  let external = false;
  let delayed = false;
  let rawFailed = false;

  async function getRaw(path: string, now: Date): Promise<string | null> {
    const res = await fetchFn(`${raw}/${path}?t=${now.getTime()}`, { cache: 'no-store' });
    if (res.status === 404) return null;
    if (res.status === 429) throw new RateLimited(null);
    if (!res.ok) throw new Error(`raw ${res.status}`);
    return res.text();
  }

  async function getApi(path: string): Promise<unknown> {
    const url = `${api}${path}`;
    const cached = etags.get(url);
    const headers: Record<string, string> = { Accept: 'application/vnd.github+json' };
    if (cached) headers['If-None-Match'] = cached.etag;
    const res = await fetchFn(url, { headers });

    const remaining = Number(res.headers.get('x-ratelimit-remaining'));
    const reset = Number(res.headers.get('x-ratelimit-reset')) * 1000 || null;
    if ((res.status === 403 || res.status === 429) && (remaining === 0 || res.status === 429)) throw new RateLimited(reset);
    if (res.headers.has('x-ratelimit-remaining') && remaining <= LOW_QUOTA && reset) {
      nextApiAt = Math.max(nextApiAt, reset);
    }
    if (res.status === 304 && cached) return cached.body;
    if (!res.ok) throw new Error(`api ${res.status}`);
    const body: unknown = await res.json();
    const etag = res.headers.get('etag');
    if (etag) etags.set(url, { etag, body });
    return body;
  }

  async function pollRaw(now: Date) {
    if (!external) status = await getRaw(`${STATUS_BRANCH}/status.json`, now);
    if (now.getTime() < nextPlanAt) return;
    nextPlanAt = now.getTime() + PLAN_INTERVAL_MS;
    const s = status;
    let plan = DEFAULT_PLAN;
    try {
      const p = s ? (JSON.parse(s) as { activePlan?: unknown }).activePlan : undefined;
      if (typeof p === 'string' && /^[\w./-]+\.md$/.test(p) && !p.includes('..')) plan = p;
    } catch {
      /* status rusak: pakai plan default */
    }
    planMd = await getRaw(`development/${plan}`, now);
  }

  async function pollApi() {
    const prs = await getApi('/pulls?state=open&per_page=100');
    openPrs = Array.isArray(prs) ? prs.length : openPrs;
    const runs = await getApi('/commits/development/check-runs?per_page=20');
    ci = ciFromCheckRuns(runs);
    const ev = await getApi('/events?per_page=30');
    if (Array.isArray(ev)) events = ev;
  }

  return {
    async tick(now = new Date()) {
      let limited = false;
      let failed = false;
      const guard = async (fn: () => Promise<void>) => {
        try {
          await fn();
        } catch (e) {
          if (e instanceof RateLimited) {
            limited = true;
            if (e.resetAt) nextApiAt = Math.max(nextApiAt, e.resetAt);
          } else failed = true;
        }
      };
      await guard(() => pollRaw(now));
      rawFailed = limited || failed;
      if (now.getTime() >= nextApiAt) {
        const before = nextApiAt;
        await guard(() => pollApi());
        if (nextApiAt === before) nextApiAt = now.getTime() + API_INTERVAL_MS;
      }
      delayed = limited || failed;
      opts.onView(deriveView({ status, planMd, openPrs, ci, events }, now), { delayed });
    },
    nextDelayMs() {
      return rawFailed ? DELAYED_INTERVAL_MS : RAW_INTERVAL_MS;
    },
    setExternalStatus(raw, now = new Date()) {
      external = raw !== null;
      if (raw === null) return;
      status = raw;
      opts.onView(deriveView({ status, planMd, openPrs, ci, events }, now), { delayed });
    },
  };
}

/** Loop polling: jalan cuma selama tab kelihatan; tab dibuka lagi → langsung fetch. */
export function startPolling(
  poller: Poller,
  env: { isHidden(): boolean; onVisibility(cb: () => void): void; setTimeout(fn: () => void, ms: number): unknown; clearTimeout(id: unknown): void },
): void {
  let timer: unknown;
  let busy = false;
  const run = async () => {
    env.clearTimeout(timer);
    if (env.isHidden() || busy) return;
    busy = true;
    try {
      await poller.tick();
    } finally {
      busy = false;
    }
    if (!env.isHidden()) timer = env.setTimeout(run, poller.nextDelayMs());
  };
  env.onVisibility(() => {
    if (env.isHidden()) env.clearTimeout(timer);
    else void run();
  });
  void run();
}

export function ciFromCheckRuns(body: unknown): CiState {
  const runs = (body as { check_runs?: unknown })?.check_runs;
  if (!Array.isArray(runs) || runs.length === 0) return 'unknown';
  const list = runs as { status?: string; conclusion?: string | null }[];
  if (list.some((r) => r.conclusion === 'failure' || r.conclusion === 'timed_out' || r.conclusion === 'cancelled')) return 'failure';
  if (list.some((r) => r.status !== 'completed')) return 'pending';
  return 'success';
}
