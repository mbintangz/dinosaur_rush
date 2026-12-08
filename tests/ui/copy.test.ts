import { describe, expect, it } from 'vitest';
import { KEY_ACTION } from '../../src/input/analog';
import { STAGES } from '../../src/logic/stages';
import { BLURB } from '../../src/ui/select';
import { mmss } from '../../src/ui/stageSelect';

describe('teks UI sesuai mode bebas (temuan docs S14)', () => {
  it('BLURB pakai BA/SA baru, tanpa kata jalur/lane', () => {
    for (const s of Object.values(BLURB)) {
      expect(s).not.toMatch(/jalur|lane|Tahan|Tap/i);
      expect(s).toMatch(/^BA: .+ · SA: .+/);
    }
    expect(BLURB.trex).toContain('Seruduk');
    expect(BLURB.trex).toContain('Kepala Raksasa');
  });
  it('kartu stage: batas waktu m:ss', () => {
    expect([STAGES.land, STAGES.dirt, STAGES.forest].map((d) => mmss(d.timeLimit))).toEqual(['2:00', '2:45', '3:30']);
    expect(mmss(65)).toBe('1:05');
  });
  it('S / s = slide (sama kayak ↓)', () => {
    expect(KEY_ACTION.s).toBe('slide');
    expect(KEY_ACTION.S).toBe('slide');
    expect(KEY_ACTION.ArrowDown).toBe('slide');
  });
});
