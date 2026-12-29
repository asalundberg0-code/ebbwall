// node build.mjs [out.html]: everything into one file that works offline.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const here = dirname(fileURLToPath(import.meta.url)),
  out = resolve(process.argv[2] || resolve(here, 'ebbwall4.html')),
  missing = new Set();
// a part another helper has not finished yet becomes empty instead of stopping the build
const gaps = {
  name: 'gaps',
  setup(b) {
    b.onResolve({ filter: /^\.\.?\// }, (a) => {
      const p = resolve(a.resolveDir, a.path);
      if (!existsSync(p)) {
        missing.add(p.slice(here.length + 1));
        return { path: p, namespace: 'gap' };
      }
    });
    b.onLoad({ filter: /.*/, namespace: 'gap' }, () => ({ contents: 'module.exports={}', loader: 'js' }));
  },
};
// a print of the code that makes the big land, see src/app/earth_kept.js
const earth = createHash('sha1');
for (const f of ['earth.js', 'atlas.js', 'world.js', 'defs.js', 'leaf.js', 'piece.js']) earth.update(readFileSync(resolve(here, 'src/sim', f)));
const r = await build({
  absWorkingDir: here,
  entryPoints: ['src/app/main.js'],
  bundle: true,
  minify: !process.argv.includes('--plain'),
  format: 'iife',
  target: ['es2022', 'safari17'],
  write: false,
  define: { EARTH_PRINT: JSON.stringify(earth.digest('hex').slice(0, 16)) },
  legalComments: 'none',
  plugins: [gaps],
  logLevel: 'error',
});
// the licence of three.js asks to travel with every copy
const licence = readFileSync(resolve(here, 'THIRD-PARTY.md'), 'utf8').match(/```\n([^]*?)```/)[1].replace(/\*\//g, '');
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'),
  html = readFileSync(resolve(here, 'page.html'), 'utf8').replace(
    '/*GAME*/',
    () => `/* Ebbwall 5. 3D drawing by three.js:\n${licence} */\n` + js,
  );
writeFileSync(out, html);
console.log(out, (html.length / 1024).toFixed(0) + ' KB', missing.size ? 'MISSING ' + [...missing].join(' ') : '');
