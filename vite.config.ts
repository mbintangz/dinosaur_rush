import { defineConfig } from 'vitest/config';
import { precachePlugin } from './tools/precache-plugin';

export default defineConfig({
  base: './',
  // Sprint 7 T4: daftar cache offline + sw.js dibikin setelah build
  plugins: [precachePlugin()],
  build: {
    target: 'es2022',
    rolldownOptions: {
      // Dua halaman: game di root, virtual office di /office/ (path relatif ke root project).
      input: { game: 'index.html', office: 'office/index.html' },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: { provider: 'v8', include: ['src/logic/**', 'src/input/**'], reporter: ['text', 'json-summary'] },
  },
});
