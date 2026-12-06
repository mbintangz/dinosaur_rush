import { MISSIONS, missionProgress, type MissionStage, type RunResult } from '../logic/missions';

export type RunLike = Omit<RunResult, 'finished'> & { finished?: boolean };

/** Daftar 5 misi stage. stars = bintang yang sudah pernah didapat (⭐ di depan). */
export function createMissionList(root: HTMLElement) {
  return {
    render(stage: MissionStage, run: RunLike | null, stars: readonly boolean[] = []) {
      root.className = 'missions';
      root.innerHTML = '';
      MISSIONS[stage].forEach((m, i) => {
        const row = document.createElement('div');
        row.className = `m${m.special ? ' special' : ''}${stars[i] ? ' got' : ''}`;
        const star = document.createElement('span');
        star.className = 'st';
        star.textContent = stars[i] ? '⭐' : '☆';
        const label = document.createElement('span');
        label.className = 'lb';
        label.textContent = m.label;
        row.append(star, label);
        if (run) {
          const p = document.createElement('span');
          p.className = 'pg';
          p.textContent = missionProgress(m, run);
          row.append(p);
        }
        root.append(row);
      });
    },
  };
}
