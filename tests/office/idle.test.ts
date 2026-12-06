import { describe, expect, test } from 'vitest';
import { planAgents, STRETCH_MS, type AgentPlan } from '../../office/src/data/idle';
import { ROLES, type AgentState, type RoleId } from '../../office/src/data/types';

const T0 = Date.parse('2026-12-06T03:00:00Z'); // 10:00 WIB
const all = (s: AgentState) => Object.fromEntries(ROLES.map((r) => [r, s])) as Record<RoleId, AgentState>;
type Prev = Partial<Record<RoleId, AgentPlan>>;

/** jalankan n replan tiap 1 dtk, panggil cek di tiap langkah */
function simulate(states: Record<RoleId, AgentState>, n: number, night: boolean, check: (p: Record<RoleId, AgentPlan>, prev: Prev) => void, idleSince = {}) {
  let prev: Prev = {};
  for (let i = 0; i < n; i++) {
    const plan = planAgents(prev, states, new Date(T0 + i * 7_000), night, idleSince);
    check(plan, prev);
    prev = plan;
  }
}

describe('planAgents', () => {
  test('non-idle → desk immediately', () => {
    const prev: Prev = { ichigo: { activity: 'kopi', spot: 'kopi', start: T0 - 5000, until: T0 + 60_000 } };
    const plan = planAgents(prev, { ...all('idle'), ichigo: 'kerja' }, new Date(T0), false);
    expect(plan.ichigo.activity).toBe('desk');
    expect(plan.ichigo.spot).toBe('desk');
  });

  test('leaving desk starts with 10s peregangan', () => {
    const prev: Prev = { rukia: { activity: 'desk', spot: 'desk', start: T0 - 1000, until: T0 - 1000 } };
    const plan = planAgents(prev, all('idle'), new Date(T0), false);
    expect(plan.rukia.activity).toBe('peregangan');
    expect(plan.rukia.until).toBe(T0 + STRETCH_MS);
  });

  test('ngobrol needs a partner', () => {
    const states = { ...all('kerja'), rukia: 'idle' as const };
    simulate(states, 500, false, (p) => expect(p.rukia.activity).not.toBe('ngobrol'));
  });

  test('ngobrol pairs are mutual and end when partner goes to work', () => {
    let seen = false;
    simulate(all('idle'), 500, false, (p) => {
      for (const r of ROLES) {
        if (p[r].activity !== 'ngobrol') continue;
        seen = true;
        const q = p[r].partner!;
        expect(p[q].activity).toBe('ngobrol');
        expect(p[q].partner).toBe(r);
      }
    });
    expect(seen).toBe(true);
    const prev: Prev = {
      aizen: { activity: 'ngobrol', spot: 'tengah', start: T0, until: T0 + 60_000, partner: 'inoue' },
      inoue: { activity: 'ngobrol', spot: 'tengah', start: T0, until: T0 + 60_000, partner: 'aizen' },
    };
    const plan = planAgents(prev, { ...all('idle'), inoue: 'review' }, new Date(T0 + 1000), false);
    expect(plan.inoue.activity).toBe('desk');
    expect(plan.aizen.activity).not.toBe('ngobrol');
  });

  test('capacity ≤ 2 per spot (6 idle at night, 500 replans)', () => {
    simulate(all('idle'), 500, true, (p) => {
      const count = new Map<string, number>();
      for (const r of ROLES) if (p[r].spot !== 'desk') count.set(p[r].spot, (count.get(p[r].spot) ?? 0) + 1);
      for (const c of count.values()) expect(c).toBeLessThanOrEqual(2);
    });
  });

  test('no same activity twice in a row', () => {
    simulate(all('idle'), 500, false, (p, prev) => {
      for (const r of ROLES) {
        const q = prev[r];
        if (q && q !== p[r] && q.until <= p[r].start) expect(p[r].activity).not.toBe(q.activity);
      }
    });
  });

  test('deterministic within a 10-min block', () => {
    const a = planAgents({}, all('idle'), new Date(T0 + 1000), false);
    const b = planAgents({}, all('idle'), new Date(T0 + 1000), false);
    expect(a).toEqual(b);
  });

  test('tidur only at night or after 60 min idle', () => {
    simulate(all('idle'), 500, false, (p) => {
      for (const r of ROLES) expect(p[r].activity).not.toBe('tidur');
    });
    let nightSleep = false;
    simulate(all('idle'), 500, true, (p) => {
      if (ROLES.some((r) => p[r].activity === 'tidur')) nightSleep = true;
    });
    expect(nightSleep).toBe(true);
    let longIdleSleep = false;
    const since = Object.fromEntries(ROLES.map((r) => [r, T0 - 2 * 3600_000]));
    simulate(all('idle'), 500, false, (p) => {
      if (ROLES.some((r) => p[r].activity === 'tidur')) longIdleSleep = true;
    }, since);
    expect(longIdleSleep).toBe(true);
  });
});
