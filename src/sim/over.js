// Two helpers for a land with thousands of pieces. Neither changes anything and nothing here is saved.
//   new Over(land)          the pieces of the land with some of them replaced: what it would be like, without copying them all
//   near_index(list)        (x0, y0, x1, y1) => the pieces that may touch that box, in the order of the list
export class Over {
  constructor(land) {
    this.land = land;
    this.base = land.pieces;
    this.instead = new Map();
    this.lists = new Map();
  }
  get size() {
    return this.base.size;
  }
  get(id) {
    return this.instead.get(id) || this.base.get(id);
  }
  has(id) {
    return this.base.has(id);
  }
  // only for a piece that is there already, and it stays in its place
  set(id, q) {
    this.instead.set(id, q);
    this.lists.clear();
    return this;
  }
  of(place) {
    let l = this.lists.get(place);
    if (!l) this.lists.set(place, (l = this.land.at_place(place).map((q) => this.instead.get(q.id) || q)));
    return l;
  }
  keys() {
    return this.base.keys();
  }
  *values() {
    for (const q of this.base.values()) yield this.instead.get(q.id) || q;
  }
  *entries() {
    for (const q of this.values()) yield [q.id, q];
  }
  [Symbol.iterator]() {
    return this.entries();
  }
  forEach(f) {
    for (const q of this.values()) f(q, q.id, this);
  }
}

const SQUARE = 16;
export function near_index(list) {
  const by = new Map(),
    key = (i, j) => i * 4096 + j;
  let n = 0,
    big = 0;
  for (const q of list) {
    const k = key(Math.floor(q.p.x / SQUARE), Math.floor(q.p.y / SQUARE)),
      l = by.get(k);
    if (l) l.push([n++, q]);
    else by.set(k, [[n++, q]]);
    big = Math.max(big, q.w + q.d);
  }
  big += 4; // a tower that is being improved may grow a little
  return (x0, y0, x1, y1) => {
    const out = [];
    for (let i = Math.floor((x0 - big) / SQUARE), a = Math.floor((x1 + big) / SQUARE); i <= a; i++)
      for (let j = Math.floor((y0 - big) / SQUARE), b = Math.floor((y1 + big) / SQUARE); j <= b; j++) {
        const l = by.get(key(i, j));
        if (l) for (const e of l) out.push(e);
      }
    return out.sort((a, b) => a[0] - b[0]).map((e) => e[1]);
  };
}
