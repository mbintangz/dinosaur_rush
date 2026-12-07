import { expect, test, vi } from 'vitest';
import { ciFromCheckRuns, createPoller, startPolling, type PollMeta } from '../../office/src/data/github';
import type { OfficeView } from '../../office/src/data/types';

type Handler = (url: string, init?: RequestInit) => Response;

function setup(handler: Handler) {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const views: { v: OfficeView; meta: PollMeta }[] = [];
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, headers: (init?.headers as Record<string, string>) ?? {} });
    return handler(url, init);
  }) as typeof fetch;
  const poller = createPoller({ owner: 'o', repo: 'r', fetchFn, onView: (v, meta) => views.push({ v, meta }) });
  return { calls, views, poller };
}

const statusJson = JSON.stringify({
  updatedAt: '2026-12-06T13:00:00Z',
  agents: { ichigo: { state: 'kerja', task: 'Bikin office', since: '2026-12-06T13:00:00Z' } },
});
const json = (body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'x-ratelimit-remaining': '50', ...headers } });

/** Server normal: raw files ada, API kasih etag "a" & 304 kalau If-None-Match cocok. */
const happy: Handler = (url, init) => {
  if (url.includes('raw.githubusercontent.com') && url.includes('status.json')) return new Response(statusJson);
  if (url.includes('raw.githubusercontent.com')) return new Response('- [x] a\n- [ ] b');
  const h = (init?.headers as Record<string, string>) ?? {};
  if (h['If-None-Match'] === '"a"') return new Response(null, { status: 304, headers: { 'x-ratelimit-remaining': '49' } });
  if (url.includes('/pulls')) return json([{}, {}], { etag: '"a"' });
  if (url.includes('/check-runs')) return json({ check_runs: [{ status: 'completed', conclusion: 'success' }] }, { etag: '"a"' });
  return json([], { etag: '"a"' });
};

const t0 = new Date('2026-12-06T14:00:00Z');
const later = (ms: number) => new Date(t0.getTime() + ms);

test('first tick builds a full view', async () => {
  const { poller, views } = setup(happy);
  await poller.tick(t0);
  const { v, meta } = views[0];
  expect(meta.delayed).toBe(false);
  expect(v.agents.ichigo.state).toBe('kerja');
  expect(v.openPrs).toBe(2);
  expect(v.ci).toBe('success');
  expect(v.sprintProgress).toEqual({ done: 1, total: 2 });
  expect(poller.nextDelayMs()).toBe(30_000);
});

test('raw files bust the CDN cache; API is only polled every 5 min', async () => {
  const { poller, calls } = setup(happy);
  await poller.tick(t0);
  const apiCalls = () => calls.filter((c) => c.url.includes('api.github.com')).length;
  expect(apiCalls()).toBe(3);
  await poller.tick(later(60_000));
  expect(apiCalls()).toBe(3);
  expect(calls.filter((c) => c.url.includes('status.json')).map((c) => c.url)[1]).toContain(`t=${later(60_000).getTime()}`);
  await poller.tick(later(300_000));
  expect(apiCalls()).toBe(6);
});

test('sends If-None-Match and reuses body on 304', async () => {
  const { poller, calls, views } = setup(happy);
  await poller.tick(t0);
  await poller.tick(later(300_000));
  const second = calls.filter((c) => c.url.includes('/pulls'))[1];
  expect(second.headers['If-None-Match']).toBe('"a"');
  expect(views[1].v.openPrs).toBe(2);
  expect(views[1].v.ci).toBe('success');
});

test('API rate limit -> delayed view keeps last data, status still polled every 5 s', async () => {
  let limited = false;
  const { poller, views } = setup((url, init) => {
    if (limited && url.includes('api.github.com'))
      return new Response('{}', { status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(t0.getTime() / 1000 + 900) } });
    return happy(url, init);
  });
  await poller.tick(t0);
  limited = true;
  await poller.tick(later(300_000));
  expect(views[1].meta.delayed).toBe(true);
  expect(views[1].v.openPrs).toBe(2);
  expect(poller.nextDelayMs()).toBe(30_000);
  limited = false;
  await poller.tick(later(900_000));
  expect(views[2].meta.delayed).toBe(false);
  expect(poller.nextDelayMs()).toBe(30_000);
});

test('low remaining quota pauses API until reset', async () => {
  const { poller, calls } = setup((url, init) => {
    const r = happy(url, init);
    if (url.includes('api.github.com')) {
      r.headers.set('x-ratelimit-remaining', '3');
      r.headers.set('x-ratelimit-reset', String(t0.getTime() / 1000 + 1800));
    }
    return r;
  });
  await poller.tick(t0);
  await poller.tick(later(600_000));
  expect(calls.filter((c) => c.url.includes('api.github.com'))).toHaveLength(3);
});

test('404 status.json -> banner "belum ada status", plan falls back to default', async () => {
  const { poller, views, calls } = setup((url, init) => (url.includes('status.json') ? new Response('', { status: 404 }) : happy(url, init)));
  await poller.tick(t0);
  expect(views[0].v.banner).toBe('belum ada status');
  expect(views[0].meta.delayed).toBe(false);
  expect(calls.some((c) => c.url.includes('sprint1-core-runner.md'))).toBe(true);
});

test('activePlan from status.json is used, path traversal rejected', async () => {
  const withPlan = (p: string) => setup((url, init) =>
    url.includes('status.json') ? new Response(JSON.stringify({ updatedAt: '', activePlan: p, agents: {} })) : happy(url, init));
  const a = withPlan('docs/plans/s2.md');
  await a.poller.tick(t0);
  expect(a.calls.some((c) => c.url.includes('/development/docs/plans/s2.md'))).toBe(true);
  const b = withPlan('../../evil.md');
  await b.poller.tick(t0);
  expect(b.calls.some((c) => c.url.includes('evil'))).toBe(false);
});

test('network error -> delayed, no crash', async () => {
  const { poller, views } = setup(() => {
    throw new TypeError('offline');
  });
  await poller.tick(t0);
  expect(views[0].meta.delayed).toBe(true);
  expect(views[0].v.banner).toBe('belum ada status');
});

test('ci from check runs', () => {
  expect(ciFromCheckRuns({ check_runs: [] })).toBe('unknown');
  expect(ciFromCheckRuns(null)).toBe('unknown');
  expect(ciFromCheckRuns({ check_runs: [{ status: 'completed', conclusion: 'success' }, { status: 'in_progress', conclusion: null }] })).toBe('pending');
  expect(ciFromCheckRuns({ check_runs: [{ status: 'completed', conclusion: 'failure' }, { status: 'in_progress' }] })).toBe('failure');
});

function loopEnv() {
  let hidden = false;
  const listeners: (() => void)[] = [];
  return {
    env: {
      isHidden: () => hidden,
      onVisibility: (cb: () => void) => listeners.push(cb),
      setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
      clearTimeout: (id: unknown) => clearTimeout(id as ReturnType<typeof setTimeout>),
    },
    setHidden(h: boolean) {
      hidden = h;
      for (const l of listeners) l();
    },
  };
}

test('status polled every 30s while visible, API every 300s', async () => {
  vi.useFakeTimers({ now: t0 });
  try {
    const { poller, calls } = setup(happy);
    const { env } = loopEnv();
    startPolling(poller, env);
    await vi.advanceTimersByTimeAsync(0);
    const api0 = calls.filter((c) => c.url.includes('api.github.com')).length;
    const st0 = calls.filter((c) => c.url.includes('status.json')).length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls.filter((c) => c.url.includes('status.json')).length - st0).toBe(2);
    expect(calls.filter((c) => c.url.includes('api.github.com')).length).toBe(api0);
  } finally {
    vi.useRealTimers();
  }
});

test('hidden tab stops all polling; visible resumes immediately', async () => {
  vi.useFakeTimers({ now: t0 });
  try {
    const { poller, calls } = setup(happy);
    const l = loopEnv();
    startPolling(poller, l.env);
    await vi.advanceTimersByTimeAsync(0);
    l.setHidden(true);
    const n = calls.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls.length).toBe(n);
    l.setHidden(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.filter((c) => c.url.includes('status.json')).length).toBeGreaterThan(calls.slice(0, n).filter((c) => c.url.includes('status.json')).length);
  } finally {
    vi.useRealTimers();
  }
});

test('raw failure backs off to 60 s; external realtime status skips raw status fetch', async () => {
  const bad = setup((url, init) => (url.includes('status.json') ? new Response('', { status: 500 }) : happy(url, init)));
  await bad.poller.tick(t0);
  expect(bad.poller.nextDelayMs()).toBe(60_000);
  const { poller, calls, views } = setup(happy);
  poller.setExternalStatus(JSON.stringify({ agents: { rukia: { state: 'review', task: 'x', since: '' } } }), t0);
  expect(views[0].v.agents.rukia.state).toBe('review');
  await poller.tick(t0);
  expect(calls.some((c) => c.url.includes('status.json'))).toBe(false);
  expect(views[1].v.agents.rukia.state).toBe('review');
});
