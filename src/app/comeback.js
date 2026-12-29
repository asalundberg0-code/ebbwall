// The game comes back by itself. While a castle is open, a small file `running` names its place. A proper end empties it; if the page or the picture dies, or the Mac does, it is still there at the next start.
//   { slot, at: when it was last known to run, n: how often it came back lately, why: 'picture' or '' }
const NAME = 'running',
  SOON = 120e3;
export const words = (why, age) => {
  if (why === 'picture') return 'The screen went black for a moment, so the game started again. You are where you were.';
  const m = Math.round(age / 60e3);
  return `The game crashed and has started again. This is your last save${m < 1 ? ', from less than a minute ago' : m < 60 ? `, from ${m === 1 ? 'a minute' : m + ' minutes'} ago` : ''}. The clock stands still until you say go.`;
};
export function comeback({ game, ui, store, canvas, now = () => Date.now(), reload = () => location.reload() }) {
  let was = 0,
    tick = 0,
    gone = false,
    n = 0,
    line = Promise.resolve(),
    born = 0;
  const put = (o) => (line = line.then(() => store.write(NAME, o ? JSON.stringify(o) : '')).catch(() => {})),
    playing = () => (game.session && game.state && game.state !== 'title' ? game.session.slot : 0);
  const C = {
    // in every picture; looks twice a second and writes only when something changed, or once a minute
    frame() {
      if (gone || ++tick % 30) return;
      const s = playing();
      if (s && now() - born > SOON) n = 0;
      if (s === was && (!s || now() - C.at < 60e3)) return;
      was = s;
      C.at = now();
      put(s ? { slot: s, at: C.at, n } : null);
    },
    // the game ends as it should
    end() {
      gone = true;
      return put(null);
    },
    // the picture is lost: keep everything, then open again
    async lost() {
      if (gone) return;
      gone = true;
      const s = playing();
      try {
        await Promise.race([game.saveNow(), new Promise((r) => setTimeout(r, 4000))]);
      } catch {}
      if (s) await put({ slot: s, at: now(), n, why: 'picture' });
      reload();
    },
    // after the title is there: open what was open. Twice within a short time is enough, then the title stays
    async back() {
      let d = null;
      try {
        d = JSON.parse((await store.read(NAME)) || 'null');
      } catch {}
      born = now();
      if (!d?.slot) return false;
      n = now() - d.at < SOON + 60e3 ? (d.n || 0) + 1 : 1;
      if (n > 2) {
        await put(null);
        n = 0;
        ui.say('The game crashed a few times in a row, so it waits here. Your saves are safe. Close other programs, then open your castle.', true);
        return false;
      }
      C.at = now();
      was = d.slot;
      await put({ slot: d.slot, at: C.at, n });
      const p = await game.saves.peek(d.slot);
      if (!p || p.empty || p.bad || (p.mode === 'campaign' && !p.full)) {
        was = 0;
        await put(null);
        return false;
      }
      const age = Math.max(0, d.at - (p.saved || d.at));
      if (!(await game.openGame(d.slot))) {
        was = 0;
        await put(null);
        return false;
      }
      if (!game.paused) game.pause?.();
      ui.say(words(d.why, age), false);
      return true;
    },
    at: 0,
  };
  canvas?.addEventListener?.('webglcontextlost', (e) => {
    e.preventDefault();
    C.lost();
  });
  return C;
}
