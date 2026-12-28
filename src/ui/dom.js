import { icon } from './icons.js';
// small makers for the screens
export function h(tag,at={},...kids) { const [t,...c]=tag.split('.'); const e=document.createElement(t||'div'); if (c.length) e.className=c.join(' ');
  for (const k in at) { const v=at[k]; if (v===undefined||v===null||v===false) continue; if (k==='html') e.innerHTML=v; else if (k==='style') e.style.cssText=v; else if (k.startsWith('on')) e.addEventListener(k.slice(2),v); else e.setAttribute(k,v===true?'':v); }
  for (const k of kids.flat()) if (k!==null&&k!==undefined&&k!==false) e.append(k); return e; }
export const ic=(n,s=24,cls='')=>h('span.ico'+(cls?'.'+cls:''),{ html:icon(n,s) });
let click=()=>{}; export const onClick=f=>click=f;
// kind: oak brass red parch. o: {ic, icSize, tip, cls, on, off, picked, key, style, hover}
export function btn(words,kind,o={},act) { const b=h('button.k.'+kind+(o.cls?'.'+o.cls:'')+(o.picked?'.on':''),{ type:'button', 'data-tip':o.tip, style:o.style, 'aria-label':o.tip&&!words?o.tip:undefined, 'data-n':o.n, 'aria-pressed':o.picked===undefined?undefined:String(!!o.picked) }, o.ic?ic(o.ic,o.icSize||20):null, o.html?h('span.ico',{ html:o.html }):null, words?h('span',{},words):null, o.key?h('i.key',{},o.key):null);
  b.disabled=!!o.off; b.tabIndex=-1; b.addEventListener('click',e=>{ b.blur(); click(); act?.(e); }); if (o.hover) { b.addEventListener('pointerenter',()=>o.hover(true)); b.addEventListener('pointerleave',()=>o.hover(false)); } return b; }
export const rule=()=>h('div.rule');
export const fill=(e,...kids)=>{ e.replaceChildren(...kids.flat().filter(Boolean)); return e; };
