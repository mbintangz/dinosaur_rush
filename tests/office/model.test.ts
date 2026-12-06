import { describe, expect, it } from 'vitest';
import { fitScale, isGlb, isModelFile, pickClip, safeModelUrl } from '../../office/src/data/model';

const head = (magic: string, v: number) => new Uint8Array([...magic].map((c) => c.charCodeAt(0)).concat([v, 0, 0, 0]));

describe('model .glb avatar', () => {
  it('kenali file .glb dari nama/MIME', () => {
    expect(isModelFile({ name: 'bronto.GLB', type: '' })).toBe(true);
    expect(isModelFile({ name: 'x.bin', type: 'model/gltf-binary' })).toBe(true);
    expect(isModelFile({ name: 'a.png', type: 'image/png' })).toBe(false);
    expect(isModelFile({ name: 'a.gltf', type: 'model/gltf+json' })).toBe(false);
  });
  it('cek header GLB v2', () => {
    expect(isGlb(head('glTF', 2))).toBe(true);
    expect(isGlb(head('glTF', 1))).toBe(false);
    expect(isGlb(head('\x89PNG', 2))).toBe(false);
    expect(isGlb(new Uint8Array([0x67]))).toBe(false);
  });
  it('blokir URL eksternal di dalam model', () => {
    expect(safeModelUrl('https://evil.example/tex.png')).toBe('data:,');
    expect(safeModelUrl('tex.png')).toBe('data:,');
    expect(safeModelUrl('blob:http://localhost/abc')).toBe('blob:http://localhost/abc');
    expect(safeModelUrl('data:image/png;base64,AAA')).toBe('data:image/png;base64,AAA');
  });
  it('skala ke tinggi 2.3', () => {
    expect(fitScale({ x: 1, y: 4.6, z: 1 })).toBeCloseTo(0.5);
    expect(fitScale({ x: 2, y: 0, z: 1 })).toBeCloseTo(1.15);
    expect(fitScale({ x: 0, y: 0, z: 0 })).toBe(1);
    expect(fitScale({ x: 1, y: Infinity, z: 1 })).toBeCloseTo(2.3);
  });
  it('pilih clip animasi sesuai pose', () => {
    const names = ['Armature|Idle', 'Armature|Walk', 'Wave_Hand'];
    expect(pickClip(names, 'walk')).toBe(1);
    expect(pickClip(names, 'wave')).toBe(2);
    expect(pickClip(names, 'idle')).toBe(0);
    expect(pickClip(names, 'sit')).toBe(0); // fallback ke idle
    expect(pickClip(['Dance'], 'walk')).toBe(0);
    expect(pickClip([], 'idle')).toBe(-1);
  });
});
