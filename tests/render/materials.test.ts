import { describe, expect, it } from 'vitest';
import { isSoftwareRenderer } from '../../src/render/materials';

describe('isSoftwareRenderer', () => {
  it('kenal renderer software CI/emulator', () => {
    expect(isSoftwareRenderer('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)')).toBe(true);
    expect(isSoftwareRenderer('llvmpipe (LLVM 15.0.7, 256 bits)')).toBe(true);
  });
  it('GPU HP beneran bukan software', () => {
    expect(isSoftwareRenderer('Adreno (TM) 740')).toBe(false);
    expect(isSoftwareRenderer('Apple GPU')).toBe(false);
    expect(isSoftwareRenderer(null)).toBe(false);
  });
});
