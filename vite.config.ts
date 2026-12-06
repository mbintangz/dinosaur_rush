import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    rolldownOptions: {
      // Dua halaman: game di root, virtual office di /office/ (path relatif ke root project).
      input: { game: 'index.html', office: 'office/index.html' },
    },
  },
});
