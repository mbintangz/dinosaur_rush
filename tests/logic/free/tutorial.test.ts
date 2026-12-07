import { describe, expect, it } from 'vitest';
import type { DinoId } from '../../../src/logic/dinos';
import { freeTimeScale, stepFree, type FreeEvent, type FreeGame } from '../../../src/logic/free/freeGame';
import type { FreeAction } from '../../../src/logic/free/mover';
import { createFreeTutorial, FREE_TUTORIAL_STEPS } from '../../../src/logic/free/tutorial';

const DT = 1 / 60;

/** Bot tutorial: belok buat step steer, aksi yang bener pas baris udah deket. */
function botInput(s: FreeGame, skip?: string) {
  const tut = s.tutorial!;
  const row = tut.rows[tut.step];
  const d = row.z - s.player.z;
  const p = s.player;
  const tx = row.id === 'steer' && d < 30 && d > -2 ? 3 : 0;
  const want = Math.atan2(tx - p.x, 6);
  const ax = Math.max(-1, Math.min(1, (want - p.heading) * 3));
  const actions: FreeAction[] = [];
  const at: Record<string, [number, FreeAction]> = { jump: [3.2, 'jump'], slide: [2.5, 'slide'], ba: [1.6, 'ba'], sa: [2.5, 'sa'] };
  const a = at[row.id];
  if (a && row.id !== skip && d <= a[0] && d > 0) actions.push(a[1]);
  if (row.id === 'ba' && s.player.dino === 'trex' && d <= 4.5 && d > 0) actions.push('ba');
  return { active: true, ax, actions };
}

function run(dino: DinoId, frames: number, skip?: string) {
  let s = createFreeTutorial(dino);
  const events: FreeEvent[] = [];
  for (let i = 0; i < frames && s.status === 'running'; i++) {
    const r = stepFree(s, botInput(s, skip), DT);
    s = r.state;
    events.push(...r.events);
  }
  return { s, events };
}

describe('tutorial mode bebas', () => {
  it('6 step berurutan', () => {
    expect(FREE_TUTORIAL_STEPS.map((x) => x.id)).toEqual(['steer', 'jump', 'slide', 'ba', 'sa', 'coins']);
  });

  for (const dino of ['bronto', 'trex', 'stego'] as const)
    it(`${dino}: bot lulus 6 step berurutan → tutorialDone`, () => {
      const { s, events } = run(dino, 60 * 120);
      const done = events.filter((e) => e.type === 'tutorialStepDone').map((e) => e.step);
      expect(done).toEqual([0, 1, 2, 3, 4, 5]);
      expect(events.at(-1)?.type).toBe('tutorialDone');
      expect(s.status).toBe('finished');
      expect(s.tutorial?.done).toBe(true);
      expect(events.filter((e) => e.type === 'tutorialPrompt').map((e) => e.step)).toEqual([0, 1, 2, 3, 4, 5]);
    });

  it('nabrak di step jump → mundur ke z − 14, nyawa 3, prompt muncul lagi', () => {
    let s = createFreeTutorial('bronto');
    const events: FreeEvent[] = [];
    let rewound = false;
    for (let i = 0; i < 60 * 60 && !rewound; i++) {
      const before = s;
      const r = stepFree(s, botInput(s, 'jump'), DT);
      s = r.state;
      events.push(...r.events);
      if (before.tutorial!.step === 1 && s.player.z < before.player.z - 5) rewound = true;
    }
    expect(rewound).toBe(true);
    const row = s.tutorial!.rows[1];
    expect(s.player.z).toBe(row.z - 14);
    expect(s.player.hearts).toBe(3);
    expect(s.runStats.hits).toBe(0);
    expect(s.status).toBe('running');
    // prompt step 1 keluar lagi sesudah mundur (z − 14 masih dalam jarak prompt)
    expect(events.filter((e) => e.type === 'tutorialPrompt' && e.step === 1).length).toBe(2);
  });

  it('timeScale 0.25 cuma dalam 12 u sebelum baris', () => {
    const s = createFreeTutorial('bronto');
    const row = s.tutorial!.rows[0];
    const at = (z: number) => freeTimeScale({ ...s, player: { ...s.player, z } });
    expect(at(row.z - 20)).toBe(1);
    expect(at(row.z - 12)).toBe(0.25);
    expect(at(row.z)).toBe(0.25);
    expect(at(row.end + 0.5)).toBe(1);
  });

  it('nggak ada timer kalah', () => {
    let s = createFreeTutorial('bronto');
    for (let i = 0; i < 60 * 400; i++) s = stepFree(s, { active: false, ax: 0, actions: [] }, DT).state;
    expect(s.status).toBe('running');
    expect(s.timeLeft).toBe(s.timeLimit);
  });
});
