import { expect, test } from 'vitest';
import { countCheckboxes, deriveView, eventsToJournal, isDaytime, isStale, parseStatus } from '../../office/src/data/derive';

const now = new Date('2026-12-06T14:00:00Z'); // 21:00 WIB
const base = { status: null, planMd: null, openPrs: 0, ci: 'unknown' as const, events: [] };

test('missing status -> all idle + banner', () => {
  const v = deriveView(base, now);
  expect(Object.values(v.agents).every((a) => a.state === 'idle')).toBe(true);
  expect(v.banner).toBe('belum ada status');
});

test('malformed JSON -> idle + banner, no throw', () => {
  const v = deriveView({ ...base, status: '{oops' }, now);
  expect(v.banner).toBe('status rusak');
  expect(Object.keys(v.agents)).toHaveLength(6);
});

test('JSON with wrong shape -> status rusak', () => {
  expect(parseStatus('[1,2]').error).toBe('status rusak');
  expect(parseStatus('{"agents": 5}').error).toBe('status rusak');
});

test('unknown role ignored, unknown state -> idle', () => {
  const raw = JSON.stringify({
    updatedAt: now.toISOString(),
    agents: {
      ichigo: { state: 'ngoding', task: 'x', since: now.toISOString() },
      zaraki: { state: 'kerja', task: 'y', since: now.toISOString() },
    },
  });
  const v = deriveView({ ...base, status: raw }, now);
  expect(v.agents.ichigo.state).toBe('idle');
  expect(Object.keys(v.agents)).toHaveLength(6);
  expect(v.banner).toBeNull();
});

test('task text is trimmed and capped', () => {
  const raw = JSON.stringify({ updatedAt: '', agents: { inoue: { state: 'kerja', task: 'a'.repeat(200), since: now.toISOString() } } });
  expect(deriveView({ ...base, status: raw }, now).agents.inoue.task.length).toBeLessThanOrEqual(80);
});

test('stale after 2h unless idle', () => {
  expect(isStale({ state: 'kerja', task: '', since: '2026-12-06T11:59:00Z' }, now)).toBe(true);
  expect(isStale({ state: 'kerja', task: '', since: '2026-12-06T12:01:00Z' }, now)).toBe(false);
  expect(isStale({ state: 'idle', task: '', since: '2026-12-01T00:00:00Z' }, now)).toBe(false);
  expect(isStale({ state: 'kerja', task: '', since: 'bukan tanggal' }, now)).toBe(false);
});

test('checkboxes', () => {
  expect(countCheckboxes('- [x] a\n- [ ] b\n- [X] c')).toEqual({ done: 2, total: 3 });
  expect(countCheckboxes('  - [x] **Step 1:** nested\n* [ ] star')).toEqual({ done: 1, total: 2 });
  expect(countCheckboxes('no boxes')).toBeNull();
  expect(deriveView({ ...base, planMd: 'no boxes' }, now).sprintProgress).toBeNull();
});

test('activeCount counts non-idle', () => {
  const raw = JSON.stringify({
    updatedAt: '',
    agents: {
      aizen: { state: 'kerja', task: '', since: now.toISOString() },
      rukia: { state: 'nunggu', task: '', since: now.toISOString() },
    },
  });
  expect(deriveView({ ...base, status: raw }, now).activeCount).toBe(2);
});

test('daytime in WIB', () => {
  expect(isDaytime(new Date('2026-12-06T00:00:00Z'))).toBe(true); // 07:00
  expect(isDaytime(new Date('2026-12-05T23:00:00Z'))).toBe(true); // 06:00
  expect(isDaytime(new Date('2026-12-06T10:59:00Z'))).toBe(true); // 17:59
  expect(isDaytime(new Date('2026-12-06T11:00:00Z'))).toBe(false); // 18:00
  expect(isDaytime(now)).toBe(false);
});

test('events -> journal (push, PR, newest first, max 20, junk ignored)', () => {
  const events = [
    { type: 'PushEvent', created_at: '2026-12-06T13:00:00Z', actor: { login: 'mbintangz' }, payload: { ref: 'refs/heads/development', commits: [{ message: 'feat: lari\n\ndetail' }] } },
    { type: 'PullRequestEvent', created_at: '2026-12-06T13:30:00Z', actor: { login: 'mbintangz' }, payload: { action: 'closed', number: 3, pull_request: { merged: true, title: 'Sprint 1' } } },
    { type: 'PullRequestEvent', created_at: '2026-12-06T12:00:00Z', actor: { login: 'mbintangz' }, payload: { action: 'opened', number: 2, pull_request: { merged: false, title: 'Plan' } } },
    { type: 'WatchEvent', created_at: '2026-12-06T12:00:00Z' },
    null,
    'junk',
  ];
  const j = eventsToJournal(events);
  expect(j.map((x) => x.text)).toEqual(['PR #3 merged: Sprint 1', 'push ke development: feat: lari', 'PR #2 opened: Plan']);
  expect(j[0].kind).toBe('pr');
  const push0 = events[0] as Record<string, unknown>;
  const many = Array.from({ length: 40 }, (_, i) => ({ ...push0, created_at: new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString() }));
  expect(eventsToJournal(many)).toHaveLength(20);
});

test('status changes appear in the journal', () => {
  const raw = JSON.stringify({ updatedAt: '', agents: { urahara: { state: 'review', task: 'Tes Sprint 1', since: '2026-12-06T13:45:00Z' } } });
  const v = deriveView({ ...base, status: raw }, now);
  expect(v.journal[0]).toMatchObject({ who: 'Urahara', kind: 'status', text: 'review: Tes Sprint 1' });
});
