import { defineConfig } from 'vitest/config';
import { precachePlugin } from './tools/precache-plugin';

export default defineConfig({
  base: './',
  // Sprint 7 T4: daftar cache offline + sw.js dibikin setelah build
  plugins: [precachePlugin()],
  // Virtual office pindah ke repo mbintangz/virtual-office; /office/ cuma halaman redirect statis (public/office/).
  build: { target: 'es2022' },
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: { provider: 'v8', include: ['src/logic/**', 'src/input/**'], reporter: ['text', 'json-summary'] },
  },
});
