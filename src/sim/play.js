// The player's own story in the full game: what was shown, his aims, his log and the numbers of the pace keeper. docs/FULL.md 3.2 and 4.7.
// play_new gives the defaults; full_state (worldsum.js) puts them in at the start and what is missing after a load.
export const play_new = () => ({
  v: 1,
  seat: 'home',
  open: { at: 0, t: 0, on: 1, short: 0, x: {} }, // short: 'I have played Ebbwall'
  stop_for: { siege: 1, risky: 1, loved: 1, every: 1 },
  hold_as: null,
  shown: {},
  aims: [],
  learned: {},
  sights: [], // what stands on the land and waits for a word (sights.js)
  due: [], // and what comes back later of such a choice
  wait: [], // letters that wait for a free line, at most 6
  asked: 0, // the player's clock when a letter last came or went
  same: {}, // what a letter is about -> [your last answer, how often running], for standing answers
  aimed: { done: {}, next: {}, swap: {}, n: {} }, // aims: day done, when a group gets its next, day of the last swap, what you did so far
  tale: { next: 260, small: 100, age: 1, n: 0, told: {} }, // stories: when the next may come (player's clock), how many in this age, which
  log: [], // the last 120 news
  said: {}, // what was shown in the last hour, so that no words come twice (news.js)
  arc: { year0: 1080, age_t: [0], pic: [], picks: [] },
  exile: null, // {t, host, stage}
  beat: {
    pc: 0, // the player's clock
    t: 0,
    fight_t: 0,
    order_t: 0,
    n: 0,
    last: 0,
    seen: 0,
    hurt: 0,
    card: 0,
    tense: 0,
    wave: 0,
    busy: 0,
    used: {},
    n_age: {},
    kinds: [],
    size: { small: 0, mid: 0, big: 0 },
    tempo: 1,
    // pace.js: letters of the last hour and orders of the last minute (player's clock), the last small order [key, when],
    // your places and inventions at the last look, when a city was lost and when kings last fought without you, 1 = learning is pushed, 1 = he sleeps
    age: 1,
    asks: [],
    acts: [],
    did: ['', 0],
    came: 0, // when the world last brought something, on the player's clock
    own: 0,
    arts: 0,
    lost: 0,
    war_t: 0,
    push: 0,
    sleep: 0,
  },
});
// Small orders of the page. mark: it has shown something ('ask:<id>' = a letter, whose time runs from now on).
const STOPS = ['siege', 'risky', 'loved', 'every'],
  MARKS = 60; // others than letters
export const PLAY_ops = {
  weight: { mark: 0, stop_for: 0 },
  mark(c, cmd) {
    const k = cmd.k,
      S = c.play?.shown;
    if (!S || typeof k !== 'string' || !/^[a-z0-9_:.]{1,40}$/i.test(k)) return { ok: false, why: 'There is nothing to mark.' };
    if (S[k] !== undefined) return { ok: true };
    if (k.startsWith('ask:') && !c.asks.some((q) => 'ask:' + q.id === k)) return { ok: false, why: 'That letter is gone.' };
    return {
      ok: true,
      act: () => {
        S[k] = c.play.beat.pc;
        const L = Object.keys(S).filter((x) => !x.startsWith('ask:'));
        for (const x of L.slice(0, -MARKS)) delete S[x];
      },
    };
  },
  stop_for(c, cmd) {
    if (!c.play || !STOPS.includes(cmd.what)) return { ok: false, why: 'Choose what should stop the clock.' };
    return { ok: true, act: () => void (c.play.stop_for[cmd.what] = cmd.on ? 1 : 0) };
  },
};
