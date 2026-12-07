import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import type { Plugin } from 'vite';
import { precacheList } from './precache';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/**
 * Setelah build selesai: daftar semua file di dist (kecuali /office/ = halaman redirect ke repo VO, (kecuali /office/ & .map) .map), tulis precache.json,
 * dan sw.js dari template dengan daftar itu disuntik → sw.js berubah tiap deploy, jadi browser tahu ada versi baru.
 */
export function precachePlugin(template = 'src/sw/sw.template.js'): Plugin {
  let outDir = 'dist';
  let root = process.cwd();
  return {
    name: 'dr-precache',
    apply: 'build',
    configResolved(c) {
      root = c.root;
      outDir = resolve(c.root, c.build.outDir);
    },
    closeBundle() {
      const files = walk(outDir).map((p) => relative(outDir, p).split(sep).join('/'));
      const list = precacheList(files, (f) => createHash('sha1').update(readFileSync(join(outDir, f))).digest('hex'));
      writeFileSync(join(outDir, 'precache.json'), JSON.stringify(list));
      const sw = readFileSync(resolve(root, template), 'utf8').replace('__PRECACHE__', JSON.stringify(list));
      writeFileSync(join(outDir, 'sw.js'), sw);
    },
  };
}
