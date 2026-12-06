import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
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
