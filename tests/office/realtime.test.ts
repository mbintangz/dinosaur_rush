import { expect, test } from 'vitest';
import { createRealtime } from '../../office/src/data/realtime';

class FakeES {
  static last: FakeES;
  listeners = new Map<string, ((e: MessageEvent) => void)[]>();
  closed = false;
  constructor(readonly url: string) {
    FakeES.last = this;
  }
  addEventListener(t: string, cb: (e: MessageEvent) => void) {
    this.listeners.set(t, [...(this.listeners.get(t) ?? []), cb]);
  }
  emit(t: string, data?: unknown) {
    for (const cb of this.listeners.get(t) ?? []) cb({ data: JSON.stringify(data) } as MessageEvent);
  }
  close() {
    this.closed = true;
  }
}
const ES = FakeES as unknown as typeof EventSource;

test('put then patch builds full status', () => {
  const got: string[] = [];
  const rt = createRealtime('https://x.firebasedatabase.app/', ES, (s) => got.push(s));
  expect(rt.mode).toBe('realtime');
  expect(FakeES.last.url).toBe('https://x.firebasedatabase.app/office/status.json');
  FakeES.last.emit('put', { path: '/', data: { agents: { rukia: { state: 'idle' } } } });
  FakeES.last.emit('patch', { path: '/agents/ichigo', data: { state: 'kerja', task: 'x', since: '2026-12-06T15:00:00Z' } });
  const last = JSON.parse(got[got.length - 1]);
  expect(last.agents.rukia.state).toBe('idle');
  expect(last.agents.ichigo).toEqual({ state: 'kerja', task: 'x', since: '2026-12-06T15:00:00Z' });
  FakeES.last.emit('put', { path: '/agents/rukia/state', data: 'review' });
  expect(JSON.parse(got[got.length - 1]).agents.rukia.state).toBe('review');
});

test('falls back to github after 3 errors in 30s', () => {
  let t = 0;
  let fell = 0;
  const rt = createRealtime('https://x', ES, () => {}, () => fell++, () => t);
  FakeES.last.emit('error');
  t = 40_000;
  FakeES.last.emit('error');
  FakeES.last.emit('error');
  expect(rt.mode).toBe('realtime');
  FakeES.last.emit('error');
  expect(rt.mode).toBe('github');
  expect(FakeES.last.closed).toBe(true);
  expect(fell).toBe(1);
});

test('no url or no EventSource → github mode', () => {
  expect(createRealtime(null, undefined, () => {}).mode).toBe('github');
  expect(createRealtime('https://x', undefined, () => {}).mode).toBe('github');
});
