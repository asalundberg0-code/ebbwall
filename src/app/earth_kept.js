// The big land is the same in every game and takes 2 s to make. After the first start it is kept by the page (IndexedDB) and found again at the next one.
// Its name holds a print of the code that makes it (build.mjs), so a new version of the game never finds an old land. Whatever goes wrong here: it is made, as always.
/* global EARTH_PRINT */
import { earth_is, on_earth } from '../sim/land.js';
const PRINT = typeof EARTH_PRINT === 'string' ? EARTH_PRINT : '',
  WAIT = 500; // ms: longer than this nobody waits for it
const open = () =>
  new Promise((yes, no) => {
    const q = indexedDB.open('ebbwall-land', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('land');
    q.onsuccess = () => yes(q.result);
    q.onerror = q.onblocked = () => no(q.error);
  });
async function find() {
  const db = await open();
  try {
    return await new Promise((yes, no) => {
      const q = db.transaction('land').objectStore('land').get(PRINT);
      q.onsuccess = () => yes(q.result || null);
      q.onerror = () => no(q.error);
    });
  } finally {
    db.close();
  }
}
async function keep(E) {
  const db = await open();
  try {
    await new Promise((yes, no) => {
      const t = db.transaction('land', 'readwrite'),
        s = t.objectStore('land');
      s.clear(); // that of an older version
      s.put(E, PRINT);
      t.oncomplete = yes;
      t.onerror = t.onabort = () => no(t.error);
    });
  } finally {
    db.close();
  }
}
// True when it was there. Call it before anybody asks for a land.
export async function earth_kept() {
  if (!PRINT || typeof indexedDB === 'undefined') return false;
  let E = null;
  try {
    E = await Promise.race([find(), new Promise((f) => setTimeout(f, WAIT, null))]);
  } catch {
    // no such place here
  }
  if (E && earth_is(E)) return true;
  on_earth((E) => void keep(E).catch(() => {}));
  return false;
}
