// npm run assets:build — export model original ke public/assets/*.glb + manifest.json.
// Pakai Vite dev server + Chromium (Playwright) karena GLTFExporter butuh lingkungan browser.
import { writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from '@playwright/test';

const OUT = 'public/assets';
mkdirSync(OUT, { recursive: true });
const server = await createServer({ server: { port: 5199, strictPort: true }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('page error:', e));
  await page.goto('http://localhost:5199/scripts/assets/export.html');
  await page.waitForFunction(() => window.exportReady === true, null, { timeout: 60000 });
  const files = await page.evaluate(() => window.exportAssets());
  for (const [name, data] of Object.entries(files)) {
    writeFileSync(`${OUT}/${name}`, Buffer.from(data, 'base64'));
    console.log('wrote', name);
  }
  mkdirSync('public/icons', { recursive: true });
  const icons = await page.evaluate(() => window.exportIcons());
  for (const [name, data] of Object.entries(icons)) {
    writeFileSync(`public/icons/${name}`, Buffer.from(data, 'base64'));
    console.log('wrote icons/' + name);
  }
} finally {
  await browser.close();
  await server.close();
}
await import('./check.mts').then((m) => m.writeManifest());
