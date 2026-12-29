// One small place where saves live. Real files through the Mac app, else localStorage, else memory (tests).
const PRE = 'ebbwall4:';
export function pickStore() {
  const w = globalThis.window;
  if (w?.mac)
    return {
      kind: 'mac',
      list: () => w.mac.list(),
      read: (n) => w.mac.read(n),
      write: async (n, t) => {
        await w.mac.write(n, t);
        return true;
      },
    };
  try {
    const L = w.localStorage;
    L.setItem(PRE + 'try', '1');
    L.removeItem(PRE + 'try');
    return {
      kind: 'browser',
      list: async () =>
        Object.keys(L)
          .filter((k) => k.startsWith(PRE))
          .map((k) => k.slice(PRE.length)),
      read: async (n) => L.getItem(PRE + n),
      write: async (n, t) => {
        L.setItem(PRE + n, t);
        return true;
      },
    };
  } catch {
    return memoryStore();
  }
}
export function memoryStore(m = new Map()) {
  return {
    kind: 'memory',
    m,
    list: async () => [...m.keys()],
    read: async (n) => (m.has(n) ? m.get(n) : null),
    write: async (n, t) => {
      m.set(n, t);
      return true;
    },
  };
}
