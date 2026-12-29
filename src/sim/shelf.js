// Tests only: what is made once and is always the same (the land, the woods of a seed) is kept on disk between runs of node, so that a test starts in one second and not in twenty.
// In the game (browser, app) there is no process: both functions do nothing. The name of a file holds a print of the code that made it: changed code is never served old land.
// EBB_FRESH=1 makes everything new.
const P = globalThis.process,
  node = P?.versions?.node && P.getBuiltinModule && !P.env.EBB_FRESH ? (n) => P.getBuiltinModule('node:' + n) : null,
  EARTH = ['earth.js', 'atlas.js', 'world.js', 'defs.js', 'leaf.js', 'piece.js'],
  FILES = { earth: EARTH, woods: [...EARTH, 'land.js', 'roadnet.js'] },
  names = {};
function file(kind, more) {
  const fs = node('fs'),
    path = node('path'),
    dir = path.join(node('os').tmpdir(), 'ebbwall-shelf');
  if (!names[kind]) {
    const h = node('crypto').createHash('sha1');
    h.update(P.version + ' 2');
    for (const f of FILES[kind]) h.update(fs.readFileSync(new URL('./' + f, import.meta.url)));
    names[kind] = kind + '-' + h.digest('hex').slice(0, 16);
  }
  return path.join(dir, `${names[kind]}-${more}.bin`);
}
// At most GATE games are played by node at the same time on one Mac: twenty at once take longer than eight and eight and four. Who comes later waits, but never more than 40 s.
// A child of a test that is through does not wait. EBB_GATE=0 turns it off.
const GATE = +(P?.env?.EBB_GATE ?? 5); // 5: each game holds 500 to 800 MB, and with 16 GB more of them at once only wait for the disk
let through = !node || !GATE || P.env.EBB_THROUGH;
function gate() {
  if (through) return;
  through = P.env.EBB_THROUGH = '1';
  try {
    node('os').setPriority(12); // the rounds of the lead and the browsers go first
  } catch {
    // then not
  }
  try {
    const fs = node('fs'),
      dir = node('path').join(node('os').tmpdir(), 'ebbwall-gate'),
      nap = new Int32Array(new SharedArrayBuffer(4)),
      end = Date.now() + 40000;
    fs.mkdirSync(dir, { recursive: true });
    while (Date.now() < end) {
      for (let i = 0; i < GATE; i++) {
        const f = `${dir}/${i}`;
        try {
          fs.writeFileSync(f, '' + P.pid, { flag: 'wx' });
          P.on('exit', () => {
            try {
              if (fs.readFileSync(f, 'utf8') === '' + P.pid) fs.unlinkSync(f);
            } catch {
              // gone already
            }
          });
          return;
        } catch {
          // taken: is its owner still alive?
          try {
            const pid = +fs.readFileSync(f, 'utf8');
            if (pid) P.kill(pid, 0);
            else if (Date.now() - fs.statSync(f).mtimeMs > 2000) fs.unlinkSync(f);
          } catch (e) {
            if (e.code === 'ESRCH') fs.rmSync(f, { force: true });
          }
        }
      }
      Atomics.wait(nap, 0, 0, 200 + Math.random() * 200);
    }
  } catch {
    // no gate then
  }
}
export function from_shelf(kind, more) {
  if (!node) return null;
  gate();
  try {
    const d = new (node('v8').Deserializer)(node('fs').readFileSync(file(kind, more))); // the plain one: every array gets memory of its own, as when it is made
    d.readHeader();
    return d.readValue();
  } catch {
    return null; // not there yet, or half written: it is made
  }
}
export function to_shelf(kind, more, it) {
  if (!node) return;
  try {
    const fs = node('fs'),
      f = file(kind, more),
      dir = node('path').dirname(f),
      part = `${f}.${P.pid}`;
    fs.mkdirSync(dir, { recursive: true });
    const s = new (node('v8').Serializer)();
    s.writeHeader();
    s.writeValue(it);
    fs.writeFileSync(part, s.releaseBuffer());
    fs.renameSync(part, f);
    // no more than 60 files, the oldest go
    const old = fs
      .readdirSync(dir)
      .filter((x) => x.endsWith('.bin'))
      .map((x) => [fs.statSync(dir + '/' + x).mtimeMs, x])
      .sort((a, b) => b[0] - a[0])
      .slice(60);
    for (const [, x] of old) fs.unlinkSync(dir + '/' + x);
  } catch {
    // a full disk or another test at the same file: then it is made each time
  }
}
