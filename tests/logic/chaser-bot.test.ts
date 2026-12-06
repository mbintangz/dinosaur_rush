import { describe, expect, test } from 'vitest';
import { CHASER } from '../../src/logic/chaser';
import { createGame } from '../../src/logic/game';
import { STAGES } from '../../src/logic/stages';
import { runBot } from './bot';

// QA S2–5 M1 (keputusan Rukia): awan harus bisa nyakitin, tapi pemain rapi nggak pernah ketangkep.
const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1);

describe(`chaser balance (creep ${CHASER.creepPerUnit}/u, +${CHASER.passBonus} pass, +${CHASER.rockBonus} rock)`, () => {
  for (const st of Object.values(STAGES)) {
    test(`${st.id}: perfect bot is never caught in 30 seeds`, () => {
      const bad: string[] = [];
      for (const seed of SEEDS) {
        const r = runBot(createGame(seed, st.length, st.recommended, st.id));
        if (r.caught > 0 || r.hits > 0 || r.status !== 'finished') bad.push(`seed ${seed}: caught ${r.caught} hits ${r.hits} ${r.status}`);
      }
      expect(bad).toEqual([]);
    });
  }

  test('bot that takes 2 hits early in wave 3 gets caught in ≥ 50% of seeds', () => {
    let caughtRuns = 0;
    let total = 0;
    for (const st of Object.values(STAGES)) {
      for (const seed of SEEDS) {
        let hitsInW3 = 0;
        let seen = 0;
        const r = runBot(createGame(seed, st.length, st.recommended, st.id), 1 / 30, (s, ev) => {
          for (; seen < ev.length; seen++) if (ev[seen].type === 'hit' && s.wave === 2) hitsInW3++;
          return s.wave === 2 && hitsInW3 < 2;
        });
        total++;
        if (r.caught > 0) caughtRuns++;
      }
    }
    expect(caughtRuns / total).toBeGreaterThanOrEqual(0.5);
  });
});
