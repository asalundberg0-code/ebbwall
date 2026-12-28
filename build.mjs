// node build.mjs [out.html]: everything into one file that works offline.
import { build } from 'esbuild'; import { readFileSync, writeFileSync, existsSync } from 'node:fs'; import { resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const here=dirname(fileURLToPath(import.meta.url)), out=resolve(process.argv[2]||resolve(here,'ebbwall4.html')), missing=new Set();
// a part another helper has not finished yet becomes empty instead of stopping the build
const gaps={ name:'gaps', setup(b) { b.onResolve({ filter:/^\.\.?\// },a=>{ const p=resolve(a.resolveDir,a.path); if (!existsSync(p)) { missing.add(p.slice(here.length+1)); return { path:p, namespace:'gap' }; } }); b.onLoad({ filter:/.*/, namespace:'gap' },()=>({ contents:'module.exports={}', loader:'js' })); } };
const r=await build({ absWorkingDir:here, entryPoints:['src/app/main.js'], bundle:true, minify:!process.argv.includes('--plain'), format:'iife', target:['es2022','safari17'], write:false, legalComments:'none', plugins:[gaps], logLevel:'error' });
const js=r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'), html=readFileSync(resolve(here,'page.html'),'utf8').replace('/*GAME*/',()=>'/* Ebbwall 4. 3D drawing by three.js, MIT licence, (c) 2010-2026 three.js authors */\n'+js); writeFileSync(out,html);
console.log(out,(html.length/1024).toFixed(0)+' KB',missing.size?'MISSING '+[...missing].join(' '):'');
