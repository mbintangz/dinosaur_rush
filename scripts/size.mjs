// npm run size — ukuran JS hasil build (gzip), gagal kalau > 400 KB (budget Sprint 6).
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const BUDGET = 400 * 1024;
const dir = 'dist/assets';
let total = 0;
for (const f of readdirSync(dir).filter((x) => x.endsWith('.js'))) {
  const gz = gzipSync(readFileSync(`${dir}/${f}`)).length;
  total += gz;
  console.log(`${f.padEnd(36)} ${(gz / 1024).toFixed(1)} KB gzip`);
}
console.log(`total JS gzip: ${(total / 1024).toFixed(1)} KB (budget ${BUDGET / 1024} KB)`);
if (total > BUDGET) process.exit(1);
