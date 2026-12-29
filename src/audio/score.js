// The music of Ebbwall as data: tunes with their chords, and pieces that say who plays them. arrange() turns a piece into notes; test/score.mjs checks the harmony by rule.
// A tune: bars between |, a note is NAME:BEATS (the length stays until it changes), r = rest. Chords: one or two to a bar.
// The theme climbs a fifth (D A), steps down, and comes back. Everything else grows out of that fifth: it is turned round, squeezed when bread is short, broken in defeat.
export const TUNES = {
  // the theme of Ebbwall, 3 beats
  A1: ['D4:1 A4:2 | G4:1 F4 E4 | F4:1.5 E4:.5 D4:1 | E4:3', 'Dm | C | Bb | Am'],
  A2: ['D4:1 A4:2 | C5:1 B4 A4 | G4:1.5 F4:.5 E4:1 | D4:3', 'Dm | F | C | Dm'],
  B1: ['A4:1 D5:2 | C5:1 B4 G4 | A4:1.5 B4:.5 C5:1 | A4:3', 'Dm | G | F | Am'],
  B2: ['A4:1 D5:2 | E5:1 D5 C5 | B4:1.5 A4:.5 G4:1 | A4:3', 'Dm | C | G | A'],
  A3: ['D4:1 A4:2 | G4:1 F4 E4 | F4:1.5 E4:.5 D4:1 | C4:3', 'Dm | C | Bb | C'],
  // spring, 6 quick beats: the same fifth, dancing
  S1: ['G4:2 D5:1 D5:3 | C5:2 B4:1 A4:3 | B4:2 C5:1 B4:2 A4:1 | G4:3 A4:3', 'G | F | G | C D'],
  S2: ['G4:2 D5:1 D5:3 | E5:2 D5:1 C5:3 | B4:2 G4:1 A4:2 F#4:1 | G4:6', 'G | C | G D | G'],
  S3: ['D5:2 E5:1 F5:3 | E5:2 D5:1 C5:3 | D5:2 C5:1 B4:2 G4:1 | A4:6', 'Dm | C | G | D'],
  S4: ['D5:2 E5:1 F5:3 | E5:2 D5:1 C5:3 | B4:2 D5:1 A4:2 F#4:1 | G4:6', 'Dm | C | G D | G'],
  // summer, 4 slow beats, F major
  U1: ['F4:1 C5:2 A4:1 | Bb4:1.5 A4:.5 G4:2 | A4:1 F4 G4 A4 | G4:4', 'F | Gm | Dm | C'],
  U2: ['F4:1 C5:2 D5:1 | C5:1.5 A4:.5 F4:2 | G4:1 A4 Bb4 G4 | F4:4', 'F | F | C | F'],
  U3: ['A4:1 D5:2 C5:1 | Bb4:1.5 C5:.5 D5:2 | C5:1 A4 Bb4 C5 | A4:4', 'Dm | Bb | F | Am'],
  U4: ['A4:1 D5:2 E5:1 | F5:1.5 E5:.5 D5:2 | C5:1 Bb4 A4 G4 | F4:4', 'Dm | Bb | C | F'],
  // autumn: smoke and apples, over a drone
  V1: ['D4:1.5 E4:.5 F4:1 A4:1 | G4:1.5 F4:.5 E4:2 | F4:1 G4:.5 F4:.5 E4:1 D4:1 | C4:2 E4:2', 'Dm | C | Dm | Am'],
  V2: ['D4:1.5 E4:.5 F4:1 A4:1 | C5:1.5 B4:.5 A4:2 | G4:1 F4:.5 E4:.5 F4:1 E4:1 | D4:4', 'Dm | F | C | Dm'],
  V3: ['A4:1 D5:2 C5:1 | B4:1.5 A4:.5 G4:2 | A4:1 C5:.5 B4:.5 A4:1 G4:1 | A4:4', 'Dm | G | F | Am'],
  // winter: the theme with the cold let in between its steps
  W1: ['D5:1 A5:2 | r:3 | G5:1 F5 E5 | r:3 | F5:1.5 E5:.5 D5:1 | r:3 | E5:3 | r:3', 'Dm | Dm | C | C | Bb | Bb | Am | Am'],
  W2: ['D5:1 A5:2 | r:3 | Bb5:1 A5 G5 | r:3 | F5:1.5 E5:.5 C5:1 | r:3 | D5:3 | r:3', 'Dm | Dm | Gm | Gm | F | F | Dm | Dm'],
  // thin bread: one pipe over a hollow fifth. The climb shrinks from a fifth to a fourth, then to a step
  H1: ['D4:1 A4:2 | G4:3 | r:3 | F4:1.5 E4:.5 D4:1 | E4:3 | r:3', 'D5 | D5 | D5 | D5 | D5 | D5'],
  H2: ['D4:1 G4:2 | F4:3 | r:3 | D4:1 E4:2 | C4:3 | D4:3', 'D5 | D5 | D5 | D5 | D5 | D5'],
  // the watch on the wall, a low bow
  N1: ['A2:1 D3:2 | C3:1 B2 G2 | A2:1.5 B2:.5 C3:1 | A2:3', 'Dm | G | F | Am'],
  N2: ['A2:1 D3:2 | F3:1 E3 C3 | D3:1.5 C3:.5 A2:1 | D3:3', 'Dm | F | Dm | Dm'],
  N3: ['D3:1 A3:2 | G3:1 F3 E3 | F3:1.5 E3:.5 D3:1 | E3:3', 'Dm | C | Bb | Am'],
  // harvest home: a jig, 6 quick beats
  J1: ['D4:2 A4:1 A4:2 B4:1 | A4:1 G4 F#4 E4:3 | F#4:1 G4 F#4 E4:2 D4:1 | E4:3 C#4:3', 'D | A | D | A'],
  J2: ['D4:2 A4:1 A4:2 B4:1 | C5:2 B4:1 A4:3 | G4:1 A4 B4 A4 G4 E4 | D4:3 D4:3', 'D | Am | G A | D'],
  J3: ['F#5:2 E5:1 D5:2 A4:1 | B4:1 C#5 D5 A4:3 | B4:2 D5:1 A4:2 F#4:1 | E4:3 A4:3', 'D | G D | G D | A'],
  J4: ['F#5:2 E5:1 D5:2 A4:1 | B4:1 C#5 D5 A4:3 | G4:1 A4 B4 A4 G4 E4 | D4:3 D4:3', 'D | G D | G A | D'],
  // on the road
  M1: ['D4:1 A4:1.5 G4:.5 A4:1 | G4:1 F4 E4:2 | F4:1.5 E4:.5 D4:1 C4:1 | E4:3 r:1', 'Dm | C | Bb | Am'],
  M2: ['D4:1 A4:1.5 G4:.5 A4:1 | C5:1 B4 A4:2 | G4:1.5 F4:.5 E4:1 C4:1 | D4:3 r:1', 'Dm | F | C | Dm'],
  M3: ['A4:1 D5:1.5 C5:.5 D5:1 | C5:1 B4 G4:2 | A4:1.5 B4:.5 C5:1 B4:1 | A4:3 r:1', 'Dm | G | F | Am'],
  // the storm: the theme in long strides over a gallop
  X1: ['D4:1 A4:3 | G4:1.5 F4 E4:1 | F4:2 E4:1 D4:1 | E4:4', 'Dm | C | Bb | Am'],
  X2: ['D4:1 A4:3 | C5:1.5 B4 A4:1 | G4:2 F4:1 E4:1 | D4:4', 'Dm | F | C | Dm'],
  X3: ['A4:1 D5:3 | C5:1.5 B4 G4:1 | A4:2 B4:1 C5:1 | A4:4', 'Dm | G | F | Am'],
  X4: ['A4:1 D5:3 | E5:1.5 D5 C5:1 | B4:2 A4:1 G4:1 | A4:4', 'Dm | C | G | A'],
  X5: ['r:4 | r:4 | r:4 | r:4', 'Dm | Eb | Dm | Eb'],
  X6: ['r:4 | r:4 | r:4 | r:4', 'Bb | Gm | A | A'],
  // they are coming
  K1: ['r:4 | r:4 | r:4 | r:4', 'Dm | Dm | Eb | Dm'],
  K2: ['r:4 | r:4 | r:4 | r:4', 'Bb | Gm | Eb | A'],
  // won: the theme in the major at last
  G1: ['D4:1 A4:3 | G4:1 F#4 E4:2 | F#4:1.5 G4:.5 A4:1 F#4:1 | E4:4', 'D | Em | D | A'],
  G2: ['D4:1 A4:3 | D5:1.5 C#5:.5 B4:2 | A4:1 G4 F#4 E4 | D4:4', 'D | G | D A | D'],
  G3: ['A4:1 D5:3 | E5:1 D5 B4:2 | A4:1.5 B4:.5 C#5:2 | D5:4', 'D | G | A | D'],
  // lost: the theme begins four times, and each time it climbs less
  L1: ['D4:1 A4:2 | G4:2 r:1 | r:3 | D4:1 G4:2 | F4:2 r:1 | r:3', 'Dm | C | C | Gm | Dm | Dm'],
  L2: ['D4:1 F4:2 | E4:3 | r:3 | A3:1 E4:2 | r:3 | D4:3 | r:3', 'Bb | Am | Am | A | A | Dm | Dm'],
  // a funeral: slow, over a bass that only goes down
  F1: ['D4:2 A4:2 | G4:1 F4 E4:2 | F4:1.5 E4:.5 D4:2 | E4:4', 'Dm | C | Bb | A'],
  F2: ['D4:2 A4:2 | C5:1 Bb4 A4:2 | G4:1.5 F4:.5 E4:2 | D4:4', 'Dm | F | Gm A | Dm'],
  F3: ['A4:2 D5:2 | C5:1 Bb4 G4:2 | A4:1.5 G4:.5 F4:2 | E4:4', 'Dm | Gm | Dm | A'],
  // a wedding
  Q1: ['F4:1 C5:2 | Bb4:1 A4 G4 | A4:1.5 G4:.5 F4:1 | G4:3', 'F | Gm | F | C'],
  Q2: ['F4:1 C5:2 | D5:1 C5 Bb4 | A4:1.5 Bb4:.5 G4:1 | F4:3', 'F | Bb | F C | F'],
  Q3: ['C5:1 F5:2 | E5:1 D5 C5 | D5:1.5 C5:.5 Bb4:1 | C5:3', 'F | C | Bb | F'],
  Q4: ['C5:1 F5:2 | E5:1 D5 C5 | Bb4:1.5 A4:.5 G4:1 | F4:3', 'F | Am | Gm C | F'],
  // a child is born: rocking, 6 beats
  R1: ['D4:2 A4:1 A4:3 | B4:2 A4:1 F#4:3 | G4:2 F#4:1 E4:2 F#4:1 | E4:6', 'D | G D | G A | A'],
  R2: ['D4:2 A4:1 A4:3 | B4:2 A4:1 F#4:3 | G4:2 E4:1 F#4:2 E4:1 | D4:6', 'D | G D | G A | D'],
  // the heir
  E1: ['D4:1 A4:3 | r:4 | D4:1 A4:3 | r:4', 'Dm | Bb | Dm | C'],
  // the eight rulers: each a short theme in his own mode. Tamsa gallops, Gorrim counts, Isaura rolls like water, Wenna creeps by half steps, Brakk stamps, Oren looks up, Yrsa stands, Florian enters
  horse1: ['D4:1 F4 A4 D5:3 | C5:2 A4:1 G4:3 | F4:1 G4 A4 C5:2 B4:1 | A4:6', 'Dm | C | F | Dm'],
  horse2: ['D5:1 E5 F5 E5:2 D5:1 | C5:2 A4:1 G4:3 | A4:1 G4 F4 E4:2 C4:1 | D4:6', 'Dm | C | Am | Dm'],
  stone1: ['D3:2 D3:1 | A3:3 | Bb3:2 A3:1 | G3:3', 'Dm | Dm | Bb | Gm'],
  stone2: ['F3:2 F3:1 | G3:2 A3:1 | D3:2 C3:1 | D3:3', 'F | C | Dm | Dm'],
  sea1: ['G4:1 B4 D5 | E5:2 D5:1 | C5:1 B4 A4 | B4:3', 'G | C | Am | G'],
  sea2: ['G4:1 B4 D5 | G5:2 E5:1 | D5:1 C5 A4 | G4:3', 'G | C | D | G'],
  fen1: ['E3:2 F3:1 | G3:2 F3:1 | A3:1 G3 F3 | E3:3', 'Em | Em | F | Em'],
  fen2: ['B3:2 C4:1 | D4:2 C4:1 | B3:1 A3 F3 | E3:3', 'Em | G | Dm | Em'],
  ember1: ['E4:1 E4:.5 F4:.5 G4:1 F4:1 | E4:2 D4:2 | E4:1 E4:.5 F4:.5 G4:1 A4:1 | B4:4', 'Em | Dm | Em | Em'],
  ember2: ['C5:1 B4:.5 A4:.5 G4:1 A4:1 | B4:2 G4:2 | A4:1 G4:.5 F4:.5 G4:1 F4:1 | E4:4', 'Am | Em | F | Em'],
  star1: ['F4:1 A4 C5 | E5:2 D5:1 | B4:1 C5 D5 | C5:3', 'F | C | G | F'],
  star2: ['F4:1 A4 C5 | E5:1 F5 G5 | A5:1.5 G5:.5 E5:1 | F5:3', 'F | C | Am | F'],
  frost1: ['A3:3 | C4:2 B3:1 | A3:2 G3:1 | E3:3', 'Am | F | Am | Em'],
  frost2: ['A3:2 B3:1 | C4:2 D4:1 | E4:2 D4:1 | A3:3', 'Am | F | C | Am'],
  crown1: ['F4:1.5 F4:.5 A4:1 C5:1 | D5:2 C5:2 | Bb4:1.5 A4:.5 G4:1 A4:1 | C5:4', 'F | Bb | Gm | F'],
  crown2: ['F4:1.5 F4:.5 A4:1 C5:1 | F5:2 D5:2 | C5:1.5 Bb4:.5 G4:1 E4:1 | F4:4', 'F | Bb | C | F'],
  E2: ['A4:1 D5:2 C5:1 | B4:2 G4:2 | A4:1.5 B4:.5 C5:2 | D5:2 C5:1 B4:1 | A4:4 | D5:4', 'Dm | G | F | G | A | D'],
};

// what an accompaniment does in one bar: [beat, step on the ladder of the chord (0 root, 1 fifth, 2 octave, 3 tenth, 4 twelfth, 5 two octaves), loudness, length]
export const FIGURES = {
  walk3: [
    [0, 0, 1, 3],
    [1, 2, 0.7, 2],
    [2, 3, 0.62, 1],
  ],
  flow3: [
    [0, 0, 1, 3],
    [0.5, 1, 0.6, 2],
    [1, 2, 0.72, 2],
    [1.5, 3, 0.62, 1.5],
    [2, 4, 0.68, 1],
    [2.5, 3, 0.55, 1],
  ],
  still3: [
    [0, 0, 1, 3],
    [2, 1, 0.5, 1],
  ],
  walk4: [
    [0, 0, 1, 4],
    [1, 2, 0.6, 3],
    [2, 1, 0.75, 2],
    [3, 3, 0.6, 1],
  ],
  flow4: [
    [0, 0, 1, 4],
    [0.5, 1, 0.55, 2],
    [1, 2, 0.65, 2],
    [1.5, 3, 0.6, 2],
    [2, 4, 0.72, 2],
    [2.5, 3, 0.55, 1.5],
    [3, 2, 0.6, 1],
    [3.5, 1, 0.5, 1],
  ],
  jig: [
    [0, 0, 1, 2],
    [2, 3, 0.5, 1],
    [3, 1, 0.8, 2],
    [5, 3, 0.5, 1],
  ],
  rock: [
    [0, 0, 1, 6],
    [1, 1, 0.55, 4],
    [2, 2, 0.6, 3],
    [3, 3, 0.72, 3],
    [4, 2, 0.55, 2],
    [5, 1, 0.5, 1],
  ],
  roll: [
    [0, 0, 1, 3],
    [1, 1, 0.6, 2],
    [2, 2, 0.65, 2],
    [3, 3, 0.8, 2],
    [4, 4, 0.6, 2],
    [5, 3, 0.55, 1],
  ],
  gallop: [
    [0, 0, 1, 0.4],
    [0.5, 0, 0.6, 0.35],
    [0.75, 0, 0.7, 0.25],
    [1, 1, 0.85, 0.4],
    [1.5, 0, 0.6, 0.35],
    [1.75, 0, 0.7, 0.25],
    [2, 3, 0.95, 0.4],
    [2.5, 0, 0.6, 0.35],
    [2.75, 0, 0.7, 0.25],
    [3, 1, 0.85, 0.4],
    [3.5, 2, 0.7, 0.4],
  ],
  creep: [
    [0, 0, 1, 0.8],
    [1, 0, 0.6, 0.7],
    [1.5, 0, 0.55, 0.45],
    [2, 3, 0.8, 0.8],
    [3, 1, 0.65, 0.7],
    [3.5, 0, 0.5, 0.45],
  ],
  stab: [
    [0, 0, 1, 0.9],
    [0, 1, 0.8, 0.9],
    [1.5, 2, 0.85, 0.7],
    [1.5, 1, 0.7, 0.7],
    [3, 0, 0.8, 0.7],
    [3, 1, 0.7, 0.7],
  ],
  run: [
    [0, 2, 0.8, 0.25],
    [0.25, 3, 0.6, 0.25],
    [0.5, 4, 0.7, 0.25],
    [0.75, 3, 0.6, 0.25],
    [1, 2, 0.8, 0.25],
    [1.25, 3, 0.6, 0.25],
    [1.5, 4, 0.7, 0.25],
    [1.75, 3, 0.6, 0.25],
    [2, 5, 0.85, 0.25],
    [2.25, 4, 0.6, 0.25],
    [2.5, 3, 0.7, 0.25],
    [2.75, 4, 0.6, 0.25],
    [3, 5, 0.8, 0.25],
    [3.25, 4, 0.6, 0.25],
    [3.5, 3, 0.7, 0.25],
    [3.75, 2, 0.6, 0.25],
  ],
  // the later ages: a waltz at the upright piano, a lilt between the beats, a slow pulse
  waltz3: [
    [0, 0, 1, 1.2],
    [1, 2, 0.5, 0.6],
    [1, 3, 0.45, 0.6],
    [2, 2, 0.5, 0.6],
    [2, 3, 0.45, 0.6],
  ],
  lilt3: [
    [0, 0, 1, 1.4],
    [1.5, 2, 0.6, 0.5],
    [2, 1, 0.7, 0.9],
  ],
  pulse3: [
    [0, 2, 0.8, 0.4],
    [1, 3, 0.6, 0.4],
    [1.5, 2, 0.4, 0.4],
    [2, 4, 0.65, 0.4],
  ],
  root: [[0, 0, 1, 99]],
  fifth: [
    [0, 0, 1, 99],
    [0, 1, 0.8, 99],
  ],
};

// A piece: speed, beats in a bar, and lines. A line plays tunes, one after the other; who = [instrument, what it does, loudness, more].
// what: tune (more.up = octaves up or down), second (a second voice under the tune), pad (held chords that move as little as they can), a figure, 'x..x' (a drum: X loud, x middle, o soft), or notes of its own.
// layer (only in the pieces that go round): from which heat on it plays; tide: 1 only when it goes well, -1 only when it goes badly
const L = (tunes, ...who) => ({ tunes: tunes.split(' '), who });
export const PIECES = {
  title: {
    name: 'Ebbwall',
    bpm: 84,
    bar: 3,
    lines: [
      {
        tunes: ['A1'],
        mute: 1,
        who: [
          ['harp', 'flow3', 0.5],
          ['horn', 'r:3 | r:3 | D3:1 A3:2 | r:3', 0.42, { far: 1 }],
        ],
      },
      L('A1 A2', ['pipe', 'tune', 0.62, { up: 1 }], ['harp', 'flow3', 0.5]),
      L('B1 B2', ['fiddle', 'tune', 0.62], ['harp', 'flow3', 0.46], ['viols', 'pad', 0.26], ['viol', 'root', 0.3]),
      L(
        'A3 A2',
        ['horns', 'tune', 0.5],
        ['fiddle', 'tune', 0.34, { up: 1 }],
        ['choir', 'pad', 0.42],
        ['harp', 'flow3', 0.42],
        ['viol', 'root', 0.42],
        ['war', 'X.....o.....', 0.42],
      ),
      {
        tunes: ['A1'],
        mute: 1,
        bars: 2,
        who: [
          ['pipe', 'D5:1 A5:2 | r:3', 0.4],
          ['harp', 'walk3', 0.36],
        ],
      },
    ],
  },
  day: {
    name: 'By the mill',
    bpm: 92,
    bar: 3,
    leads: [
      ['lute', 'pipe'],
      ['pipe', 'lute'],
      ['harp', 'pipe'],
    ],
    lines: [
      L('A1 A2', ['lead', 'tune', 0.62], ['harp', 'walk3', 0.42]),
      L('B1 B2', ['other', 'tune', 0.56], ['harp', 'flow3', 0.4], ['viol', 'root', 0.22]),
      L('A3 A2', ['lead', 'tune', 0.6], ['other', 'second', 0.3], ['harp', 'walk3', 0.42], ['viol', 'root', 0.22]),
    ],
  },
  spring: {
    name: 'Green lane',
    bpm: 212,
    bar: 6,
    leads: [
      ['pipe', 'lute'],
      ['lute', 'pipe'],
      ['pipe', 'harp'],
    ],
    lines: [
      L('S1 S2', ['lead', 'tune', 0.56], ['harp', 'jig', 0.42]),
      L('S3 S4', ['other', 'tune', 0.54], ['harp', 'roll', 0.38], ['viol', 'root', 0.2]),
      L('S1 S2', ['lead', 'tune', 0.56], ['other', 'second', 0.32], ['harp', 'jig', 0.42], ['jing', 'o..o..', 0.1]),
    ],
  },
  summer: {
    name: 'Long light',
    bpm: 76,
    bar: 4,
    leads: [
      ['lute', 'pipe'],
      ['harp', 'lute'],
      ['pipe', 'lute'],
    ],
    lines: [
      L('U1 U2', ['lead', 'tune', 0.58], ['lute', 'walk4', 0.4], ['viols', 'pad', 0.16]),
      L('U3 U4', ['other', 'tune', 0.52], ['harp', 'flow4', 0.38], ['viols', 'pad', 0.2], ['viol', 'root', 0.24]),
    ],
  },
  autumn: {
    name: 'Smoke and apples',
    bpm: 80,
    bar: 4,
    leads: [
      ['viol', 'pipe'],
      ['lute', 'viol'],
    ],
    lines: [
      L('V1 V2', ['lead', 'tune', 0.62, { low: 1 }], ['wheel', 'drone', 0.17], ['lute', 'walk4', 0.36]),
      L(
        'V3 V2',
        ['other', 'tune', 0.5],
        ['lead', 'second', 0.26, { low: 1 }],
        ['wheel', 'drone', 0.17],
        ['lute', 'flow4', 0.34],
        ['frame', 'x.....o.', 0.16],
      ),
    ],
  },
  winter: {
    name: 'White fields',
    bpm: 58,
    bar: 3,
    lines: [L('W1 W2', ['dulcimer', 'tune', 0.74], ['glass', 'pad', 0.2, { reg: 62 }], ['harp', 'still3', 0.24])],
  },
  hunger: {
    name: 'Thin bread',
    bpm: 52,
    bar: 3,
    lines: [
      L(
        'H1 H2',
        ['pipe', 'tune', 0.5],
        ['glass', 'D4:3 | D4:3 | D4:3 | D4:3 | D4:3 | D4:3', 0.26, { hold: 1 }],
        ['glass', 'r:3 | A4:3 | A4:3 | r:3 | A4:3 | A4:3', 0.15, { hold: 1 }],
      ),
    ],
  },
  night: {
    name: 'Lanterns',
    bpm: 66,
    bar: 3,
    solo: 1,
    lines: [
      L('A1 A2', ['lute', 'tune', 0.56], ['lute', 'still3', 0.36]),
      L('B1 B2', ['lute', 'tune', 0.54], ['lute', 'walk3', 0.34]),
      L('A3 A2', ['lute', 'tune', 0.5], ['lute', 'still3', 0.34]),
    ],
  },
  watch: {
    name: 'The watch',
    bpm: 60,
    bar: 3,
    solo: 1,
    lines: [
      L('N1 N2', ['viol', 'tune', 0.5], ['hum', 'pad', 0.12, { reg: 50 }]),
      L('N3 N2', ['viol', 'tune', 0.52], ['hum', 'pad', 0.16, { reg: 50 }], ['harp', 'still3', 0.22]),
    ],
  },
  feast: {
    name: 'Harvest home',
    bpm: 336,
    bar: 6,
    lines: [
      L('J1 J2', ['fiddle', 'tune', 0.6], ['lute', 'jig', 0.44], ['tabor', 'X..x.x', 0.26], ['wheel', 'drone', 0.12]),
      L(
        'J1 J2',
        ['fiddle', 'tune', 0.5],
        ['shawm', 'tune', 0.42],
        ['lute', 'jig', 0.44],
        ['tabor', 'X.xx.x', 0.3],
        ['jing', 'x..x..', 0.2],
        ['wheel', 'drone', 0.13],
      ),
      L('J3 J4', ['pipe', 'tune', 0.52], ['fiddle', 'second', 0.3], ['harp', 'jig', 0.44], ['tabor', 'x..x..', 0.2], ['clap', '...x..', 0.22]),
      L(
        'J3 J4',
        ['shawm', 'tune', 0.42],
        ['pipe', 'tune', 0.38, { up: 0 }],
        ['lute', 'roll', 0.4],
        ['tabor', 'X.xx.x', 0.32],
        ['jing', 'x..x.x', 0.2],
        ['clap', '...X..', 0.26],
        ['wheel', 'drone', 0.13],
      ),
      L(
        'J1 J2',
        ['fiddle', 'tune', 0.56],
        ['shawm', 'tune', 0.44],
        ['pipe', 'tune', 0.34, { up: 1 }],
        ['lute', 'roll', 0.42],
        ['viol', 'root', 0.34],
        ['tabor', 'X.xxxx', 0.34],
        ['jing', 'x.xx.x', 0.22],
        ['clap', '...X..', 0.28],
        ['wheel', 'drone', 0.13],
      ),
    ],
  },
  march: {
    name: 'The road',
    bpm: 104,
    bar: 4,
    lines: [
      L('M1 M2', ['pipe', 'tune', 0.54, { up: 1 }], ['frame', 'X.x.x.xxX.x.x...', 0.34]),
      L(
        'M3 M2',
        ['pipe', 'tune', 0.46, { up: 1 }],
        ['fiddle', 'tune', 0.48],
        ['lute', 'walk4', 0.4],
        ['viol', 'fifth', 0.24],
        ['frame', 'X.x.x.xxX.x.xxxx', 0.38],
        ['tabor', '....x.......x.xo', 0.16],
      ),
    ],
  },
  victory: {
    name: 'The banner holds',
    bpm: 82,
    bar: 4,
    lines: [
      L(
        'G1 G2',
        ['horns', 'tune', 0.5],
        ['viols', 'pad', 0.38],
        ['choir', 'pad', 0.3],
        ['viol', 'root', 0.44],
        ['war', 'X.....x.X.......', 0.4],
        ['harp', 'flow4', 0.36],
      ),
      L(
        'G3',
        ['horns', 'tune', 0.5],
        ['fiddle', 'tune', 0.5, { up: 0 }],
        ['choir', 'pad', 0.5],
        ['viols', 'pad', 0.44],
        ['viol', 'fifth', 0.46],
        ['war', 'X.....x.X...x.x.', 0.46],
        ['harp', 'flow4', 0.36],
        ['bells', 'D5:4 | r:4 | A4:4 | D5:4', 0.3],
      ),
    ],
  },
  defeat: {
    name: 'Broken',
    bpm: 56,
    bar: 3,
    lines: [L('L1 L2', ['viol', 'tune', 0.56], ['hum', 'pad', 0.18, { reg: 50 }], ['viol', 'root', 0.22, { dn: 1 }])],
  },
  funeral: {
    name: 'Bell and bier',
    bpm: 58,
    bar: 4,
    lines: [
      L('F1 F2', ['hum', 'tune', 0.5], ['viol', 'root', 0.4], ['frame', 'x...............', 0.22], ['toll', 'X...............', 0.32, { every: 2 }]),
      L(
        'F3 F2',
        ['fiddle', 'tune', 0.5],
        ['hum', 'pad', 0.4, { reg: 50 }],
        ['viol', 'root', 0.42],
        ['frame', 'x.........o.....', 0.24],
        ['toll', 'X...............', 0.32, { every: 2 }],
      ),
    ],
  },
  wedding: {
    name: 'Ring and ribbon',
    bpm: 80,
    bar: 3,
    lines: [
      L('Q1 Q2', ['pipe', 'tune', 0.5, { up: 1 }], ['harp', 'flow3', 0.5]),
      L('Q3 Q4', ['fiddle', 'tune', 0.54], ['viols', 'pad', 0.24], ['harp', 'flow3', 0.46], ['viol', 'root', 0.28]),
      L(
        'Q1 Q2',
        ['fiddle', 'tune', 0.5],
        ['pipe', 'tune', 0.4, { up: 1 }],
        ['viol', 'second', 0.32],
        ['choir', 'pad', 0.22],
        ['harp', 'flow3', 0.46],
        ['bells', 'F5:3 | r:3 | C5:3 | r:3 | F5:3 | r:3 | C5:3 | F5:3', 0.2],
      ),
    ],
  },
  birth: {
    name: 'Hush, little wall',
    bpm: 138,
    bar: 6,
    solo: 1,
    lines: [
      L('R1 R2', ['harp', 'tune', 0.56, { up: 1 }], ['harp', 'rock', 0.34]),
      L('R1 R2', ['pipe', 'tune', 0.36, { up: 1 }], ['hum', 'pad', 0.28], ['harp', 'rock', 0.36]),
    ],
  },
  heir: {
    name: 'The ring is passed on',
    bpm: 76,
    bar: 4,
    lines: [
      L('E1', ['horn', 'tune', 0.5], ['viols', 'pad', 0.24], ['war', 'X...............', 0.4]),
      L(
        'E2',
        ['choir', 'pad', 0.4],
        ['viols', 'tune', 0.46],
        ['horn', 'second', 0.34],
        ['viol', 'root', 0.4],
        ['war', 'X.......x.......', 0.4],
        ['harp', 'flow4', 0.34],
      ),
    ],
  },
  ended: {
    name: 'After the noise',
    bpm: 60,
    bar: 4,
    lines: [
      {
        tunes: ['X2'],
        bars: 1,
        mute: 1,
        who: [
          ['war', 'X...............', 0.6],
          ['viols', 'D3:4', 0.3],
          ['viol', 'D2:4', 0.36],
          ['choir', 'A3:4', 0.22],
        ],
      },
    ],
  },
  near: {
    name: 'They are coming',
    bpm: 76,
    bar: 4,
    round: 1,
    lines: [
      L(
        'K1 K2',
        ['war', 'X.....o.x.......', 0.5, { layer: 0 }],
        ['viol', 'creep', 0.4, { layer: 0.18 }],
        ['viols', 'pad', 0.26, { layer: 0.36, reg: 46 }],
        ['horn', 'D3:1 A3:3 | r:4 | r:4 | r:4 | D3:1 A3:3 | r:4 | Bb3:1 A3:3 | r:4', 0.34, { layer: 0.45, far: 1 }],
        ['tap', 'x.o.x.oox.o.x.oo', 0.18, { layer: 0.55 }],
        ['glass', 'A5:4 | A5:4 | Bb5:4 | A5:4 | F5:4 | G5:4 | G5:4 | A5:4', 0.14, { layer: 0.65 }],
      ),
    ],
  },
  battle: {
    name: 'Storm on the wall',
    bpm: 132,
    bar: 4,
    round: 1,
    lines: [
      L(
        'X1 X2 X3 X4',
        ['war', 'X.....x.X..x..x.', 0.56, { layer: 0 }],
        ['viol', 'gallop', 0.44, { layer: 0.05 }],
        ['frame', 'x.xxX.xxx.xxX.xx', 0.28, { layer: 0.25 }],
        ['viols', 'stab', 0.3, { layer: 0.3 }],
        ['horns', 'tune', 0.5, { layer: 0.42, tide: 1 }],
        [
          'choir',
          'D4:4 | C4:4 | Bb3:4 | A3:4 | D4:4 | C4:4 | Bb3:2 A3:2 | A3:4 | D4:4 | D4:4 | C4:4 | C4:4 | D4:4 | C4:4 | B3:4 | C#4:4',
          0.46,
          { layer: 0.42, tide: -1 },
        ],
        ['choir', 'pad', 0.32, { layer: 0.75, tide: 1 }],
        ['tabor', '....X.......X..x', 0.2, { layer: 0.5 }],
        ['fiddle', 'run', 0.22, { layer: 0.68 }],
      ),
      L(
        'X5 X6',
        ['war', 'X..x..X.X..x..xx', 0.6, { layer: 0 }],
        ['viol', 'gallop', 0.44, { layer: 0.05 }],
        ['frame', 'x.xxX.xxx.xxX.xx', 0.3, { layer: 0.25 }],
        ['viols', 'stab', 0.32, { layer: 0.3 }],
        ['choir', 'A3:4 | Bb3:4 | A3:4 | G3:4 | F3:4 | G3:4 | A3:4 | C#4:4', 0.44, { layer: 0.4 }],
        ['horns', 'r:4 | r:2 Eb4:1 D4:1 | r:4 | r:2 Eb4:1 D4:1 | D4:1.5 D4:1.5 D4:1 | D4:1.5 D4:1.5 D4:1 | C#4:4 | E4:4', 0.4, { layer: 0.5 }],
        ['tabor', '....X.......X.xx', 0.22, { layer: 0.5 }],
      ),
    ],
  },
};
// The eight rulers: who plays, in which mode, how fast (the table KINGDOMS[id].key of the sim, in notes). Heard in a talk and over their land; nothing louder than a guest in the room
const theme = (name, bpm, bar, ...lines) => ({ name, bpm, bar, lines });
Object.assign(PIECES, {
  king_horse: theme(
    'Dust on the Long Grass',
    237,
    6,
    L('horse1 horse2', ['fiddle', 'tune', 0.5], ['lute', 'jig', 0.36], ['frame', 'x..o.o', 0.14]),
    L('horse2', ['fiddle', 'tune', 0.46], ['harp', 'roll', 0.34], ['frame', 'x.oo.o', 0.16]),
  ),
  king_stone: theme(
    'Ninety keys',
    71,
    3,
    L('stone1 stone2', ['horns', 'tune', 0.46], ['hum', 'pad', 0.18, { reg: 55 }], ['war', 'x...........', 0.22]),
  ),
  king_sea: theme('The bill, darling', 84, 3, L('sea1 sea2', ['pipe', 'tune', 0.5], ['harp', 'flow3', 0.4], ['viol', 'root', 0.16])),
  king_fen: theme(
    'Nine days in the reeds',
    67,
    3,
    L('fen1 fen2', ['viol', 'tune', 0.52], ['lute', 'still3', 0.26], ['glass', 'pad', 0.12, { reg: 64 }]),
  ),
  king_ember: theme(
    'Whose barn is that',
    94,
    4,
    L('ember1 ember2', ['shawm', 'tune', 0.42], ['war', 'x...o.x.x...o...', 0.3], ['tabor', '..o...o...o..oo.', 0.14], ['viol', 'fifth', 0.18]),
  ),
  king_star: theme(
    'Nine minutes slow',
    80,
    3,
    L('star1 star2', ['harp', 'tune', 0.54, { up: 0 }], ['harp', 'still3', 0.28], ['glass', 'pad', 0.13, { reg: 62 }]),
  ),
  king_frost: theme(
    'Until the pot is empty',
    65.5,
    3,
    L('frost1 frost2', ['choir', 'tune', 0.52], ['viol', 'root', 0.24], ['war', 'o...........', 0.2]),
  ),
  king_crown: theme(
    'Rise, rise',
    80,
    4,
    L('crown1 crown2', ['horns', 'tune', 0.4], ['viols', 'pad', 0.2], ['harp', 'walk4', 0.34], ['viol', 'root', 0.2]),
  ),
  // the tune of your house in the first age; the later ages are in HOUSE
  house: theme(
    'The house',
    84,
    3,
    L('A1', ['pipe', 'tune', 0.5, { up: 1 }], ['harp', 'flow3', 0.44]),
    L('A2', ['fiddle', 'tune', 0.5], ['pipe', 'tune', 0.26, { up: 1 }], ['harp', 'flow3', 0.42], ['viol', 'root', 0.26]),
  ),
});
// The one tune of the title (A1 A2) in the clothes of ages 2 to 7, played by synth.tune(). Two bars alone first, then the tune twice as long as a breath. room: seconds of echo
const wear = (name, bpm, room, alone, ...lines) => ({ name, bpm, bar: 3, room, lines: [{ tunes: ['A1'], mute: 1, bars: 2, who: alone }, ...lines] });
export const HOUSE = {
  2: wear(
    'The house, in lace',
    88,
    1.3,
    [['quill', 'flow3', 0.4]],
    L('A1', ['oboe', 'tune', 0.34, { up: 1 }], ['quill', 'flow3', 0.4], ['gamba', 'root', 0.24]),
    L('A2', ['oboe', 'tune', 0.34, { up: 1 }], ['quill', 'second', 0.34], ['quill', 'flow3', 0.36], ['gamba', 'fifth', 0.2]),
  ),
  3: wear(
    'The house, in smoke',
    96,
    1.1,
    [['piano', 'waltz3', 0.42]],
    L('A1', ['piano', 'tune', 0.56, { up: 1 }], ['piano', 'waltz3', 0.36]),
    L('A2', ['brass', 'tune', 0.32], ['brass', 'second', 0.2], ['piano', 'tune', 0.34, { up: 1 }], ['piano', 'waltz3', 0.36]),
  ),
  4: wear(
    'The house, by a window',
    68,
    1.6,
    [['piano', 'still3', 0.42]],
    L('A1', ['piano', 'tune', 0.5], ['piano', 'still3', 0.36]),
    L('A2', ['mute', 'tune', 0.24], ['strings', 'pad', 0.13], ['piano', 'still3', 0.36], ['snare', 'o...oo', 0.12]),
  ),
  5: wear(
    'The house, late at night',
    100,
    1.2,
    [
      ['bass', 'lilt3', 0.5],
      ['nylon', 'flow3', 0.2],
    ],
    L('A1', ['tine', 'tune', 0.5], ['bass', 'lilt3', 0.5], ['nylon', 'flow3', 0.18]),
    L('A2', ['tine', 'tune', 0.46, { up: 1 }], ['tine', 'second', 0.28, { up: 1 }], ['bass', 'lilt3', 0.5], ['nylon', 'flow3', 0.18]),
  ),
  6: wear(
    'The house, in glass',
    76,
    2.4,
    [
      ['warm', 'pad', 0.13],
      ['blip', 'pulse3', 0.2],
    ],
    L('A1', ['felt', 'tune', 0.54, { up: 1 }], ['warm', 'pad', 0.13], ['blip', 'pulse3', 0.18]),
    L('A2', ['felt', 'tune', 0.52, { up: 1 }], ['felt', 'second', 0.28], ['warm', 'pad', 0.15], ['blip', 'pulse3', 0.16], ['bass', 'root', 0.3]),
  ),
  7: wear(
    'The house, far away',
    58,
    3.8,
    [['breath', 'pad', 0.2]],
    L('A1', ['bowl', 'tune', 0.34, { up: 1 }], ['breath', 'pad', 0.18]),
    L('A2', ['silver', 'tune', 0.6], ['silver', 'still3', 0.34], ['breath', 'pad', 0.12]), // the harp of the first morning
  ),
};
PIECES.lastwar = { ...PIECES.battle, name: 'The last war', bpm: 140, shift: 2, floor: 0.3 };
// which pieces fit a calm hour. The first is taken more often.
export const CALM = {
  spring: ['spring', 'day'],
  summer: ['summer', 'day'],
  autumn: ['autumn', 'day'],
  winter: ['winter', 'watch'],
  night: ['night', 'watch'],
  hunger: ['hunger'],
  grief: ['watch', 'hunger'],
};

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = (n) => {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
  return PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1);
};
export function chord(s) {
  const m = /^([A-G])([#b]?)(m|5)?$/.exec(s),
    r = (PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12;
  return {
    name: s,
    root: r,
    tones: m[3] === '5' ? [r, (r + 7) % 12] : [r, (r + (m[3] === 'm' ? 3 : 4)) % 12, (r + 7) % 12],
    third: m[3] === '5' ? 7 : m[3] === 'm' ? 3 : 4,
  };
}
export function notes(s) {
  const out = [];
  let d = 1;
  for (const bar of s.split('|')) {
    const L = [];
    let b = 0;
    for (const t of bar.trim().split(/\s+/)) {
      const [n, x] = t.split(':');
      if (x) d = +x;
      L.push({ b, d, m: n === 'r' ? null : midi(n) });
      b += d;
    }
    L.beats = b;
    out.push(L);
  }
  return out;
}
export const chords = (s) => s.split('|').map((b) => b.trim().split(/\s+/).map(chord));
const at = (C, bar, b, len) => {
  const c = C[bar];
  return c[Math.min(c.length - 1, Math.floor((b / len) * c.length + 1e-6))];
};
export const RANGE = {
  lute: [38, 86],
  harp: [36, 88],
  dulcimer: [50, 90],
  pipe: [60, 88],
  fiddle: [55, 86],
  viol: [36, 66],
  viols: [38, 78],
  choir: [41, 67],
  hum: [41, 73],
  horn: [38, 78],
  horns: [43, 78],
  shawm: [59, 84],
  glass: [50, 91],
  wheel: [38, 58],
  bells: [62, 82],
  toll: [0, 0],
  // the clothes of the later ages
  quill: [38, 89],
  oboe: [58, 91],
  gamba: [36, 66],
  piano: [33, 96],
  brass: [46, 74],
  mute: [55, 82],
  strings: [43, 84],
  tine: [40, 88],
  bass: [31, 67],
  nylon: [40, 83],
  felt: [40, 90],
  warm: [43, 76],
  blip: [43, 84],
  breath: [41, 76],
  bowl: [60, 91],
  silver: [36, 88],
};
const DRUMS = new Set(['snare', 'war', 'frame', 'tap', 'tabor', 'jing', 'clap', 'toll']);

// piece -> { bars:[{ t, len, ev:[{ t, d, m, v, ins, .. }] }], secs }. t in seconds. seed: which lead plays, and the small unevenness of hands. Same seed, same performance.
export function arrange(id, seed = 1) {
  const P = PIECES[id] ?? HOUSE[id],
    len = P.bar,
    spb = 60 / P.bpm,
    bars = [];
  let a = (seed * 7919 + 13) | 0;
  const r = () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    tri = () => r() + r() - 1;
  const lead = P.leads?.[seed % P.leads.length] ?? [],
    S = P.shift || 0;
  let T = 0,
    count = 0,
    voices = {};
  const total = P.lines.reduce((n, l) => n + (l.bars ?? l.tunes.reduce((k, t) => k + TUNES[t][0].split('|').length, 0)), 0);
  for (const line of P.lines) {
    const tune = line.tunes.flatMap((t) => notes(TUNES[t][0])),
      C = line.tunes.flatMap((t) => chords(TUNES[t][1])),
      n = line.bars ?? tune.length,
      own = line.who.map((w) => (/[:|]/.test(w[1]) ? notes(w[1]) : null)),
      low = {};
    for (let q = 0; q < n; q++, count++) {
      // time gives a little at the end of a phrase, and more at the very end
      const ph = q % 4,
        last = count === total - 1,
        give = P.round
          ? 1
          : (ph === 3 ? 1.035 : ph === 2 ? 1.012 : 1) * (P.solo && ph === 3 ? 1.05 : 1) * (!P.round && count === total - 2 ? 1.08 : last ? 1.22 : 1),
        sb = spb * give,
        B = { t: T, len: len * sb, line: P.lines.indexOf(line), phrase: ph === 0, ev: [] },
        arc = P.round ? 1 : 0.9 + 0.16 * Math.sin((Math.PI * (ph + 0.5)) / 4) - (last ? 0.12 : 0);
      line.who.forEach(([ins0, what, vol, o = {}], w) => {
        const ins = ins0 === 'lead' ? lead[0] : ins0 === 'other' ? lead[1] : ins0,
          dn = ins === 'viol' && (ins0 !== 'viol' || what === 'second' || (what === 'tune' && tune[0].some((x) => x.m > 62))) ? -12 : 0,
          key = w + ins + what;
        const put = (b, d, m, v, x = {}) => {
          const k = DRUMS.has(ins) ? null : m + S;
          const strong = b === 0 ? 1.08 : Math.abs(b - Math.round(b)) < 0.01 ? 1 : 0.93;
          const j = P.round ? 0.004 : 0.009;
          B.ev.push({
            t: Math.max(0, T + b * sb + tri() * j),
            d: d * sb,
            b,
            m: k,
            v: v * vol * arc * strong * (1 + tri() * 0.09),
            ins,
            what,
            layer: o.layer,
            tide: o.tide,
            far: o.far,
            line: B.line,
            ...x,
          });
        };
        const mel = (L, up, role) =>
          L.forEach((x, i) => {
            if (x.m === null) return;
            const m = x.m + up,
              nx = L[i + 1];
            const step = i > 0 && L[i - 1].m !== null && Math.abs(L[i - 1].m - x.m) <= 2 && L[i - 1].m !== x.m;
            if (
              role === 'tune' &&
              !P.round &&
              x.d >= 2 &&
              ['pipe', 'fiddle', 'lute'].includes(ins) &&
              r() < 0.22 &&
              id !== 'funeral' &&
              id !== 'defeat'
            ) {
              const g = scaleStep(id, m, 1);
              put(Math.max(0, x.b - 0.0), 0.12, g, 0.5, { grace: 1 });
              put(x.b + 0.1, x.d - 0.1, m, 0.95, { slur: 1 });
            } else put(x.b, x.d, m, 1, { slur: step });
          });
        if (own[w]) {
          const L = own[w][q % own[w].length];
          if (o.hold && L[0].m !== null && L.length === 1) {
            const p = q % own[w].length;
            if (p > 0 && own[w][p - 1][0].m === L[0].m) return;
            let k = 1;
            while (p + k < own[w].length && own[w][p + k][0].m === L[0].m) k++;
            put(0, len * k, L[0].m, 1);
          } else mel(L, 0, 'own');
        } else if (what === 'tune') {
          if (!line.mute) mel(tune[q], 12 * (o.up || 0) + dn, 'tune');
        } else if (what === 'second') {
          if (!line.mute) mel(second(tune[q], C[q], len, low, id, RANGE[ins][0] - (ins === 'pipe' ? 12 : dn)), ins === 'pipe' ? 12 : dn, 'second');
        } else if (what === 'pad') {
          const cs = C[q];
          cs.forEach((c, i) => {
            let hold = 1;
            if (cs.length === 1) {
              const pr = q > 0 && C[q - 1].length === 1 && C[q - 1][0].name === c.name;
              if (pr && !P.round) return;
              while (!P.round && q + hold < n && C[q + hold].length === 1 && C[q + hold][0].name === c.name) hold++;
            }
            const shy = line.mute
                ? []
                : line.who.flatMap(([wi, ww, , wo = {}]) =>
                    ww === 'tune'
                      ? tune
                          .slice(q, q + hold)
                          .flat()
                          .filter((x) => x.m !== null && x.d >= (len === 6 ? 1 : 0.75))
                          .map((x) => x.m + 12 * (wo.up || 0) + (wo.low ? -12 : 0))
                      : [],
                  ),
              v = (voices[key] = lead3(voices[key], c, o.reg ?? (ins === 'choir' ? 53 : ins === 'hum' ? 52 : 58), RANGE[ins], shy));
            for (const m of v) put((i * len) / cs.length, (len / cs.length) * hold, m, 0.8, { slur: q > 0 || i > 0 });
          });
        } else if (what === 'drone') {
          if (q % 4 === 0) put(0, len * Math.min(4, n - q), id === 'feast' ? 50 : 38, 1);
        } else if (FIGURES[what]) {
          const base = ins === 'harp' || ins === 'lute' ? 40 : ins === 'viol' ? 36 : ins === 'fiddle' ? 50 : 43;
          for (const [b, s, v, d] of FIGURES[what]) {
            if (b >= len) continue;
            const c = at(C, q, b, len);
            if (b > 0 && d > 90) continue;
            const lo = base + ((((c.root - base) % 12) + 12) % 12) - (o.dn && base + ((((c.root - base) % 12) + 12) % 12) - 12 >= 36 ? 12 : 0),
              m = lo + [0, 7, 12, 12 + c.third, 19, 24][s];
            const cl = C[q].length;
            if (what === 'root' || what === 'fifth') {
              for (let k = 0; k < cl; k++) {
                const c2 = C[q][k];
                let l2 = base + ((((c2.root - base) % 12) + 12) % 12);
                if (s === 0 && k === 0 && !line.mute && tune[q][0].m !== null) {
                  const t = tune[q][0].m,
                    z = low[key];
                  if (z && z[0] !== t && z[1] !== l2) {
                    const h0 = (t - l2 + 120) % 12,
                      h1 = (z[0] - z[1] + 120) % 12;
                    if (h0 === h1 && (h0 === 0 || h0 === 7) && Math.sign(t - z[0]) === Math.sign(l2 - z[1]))
                      l2 += c2.third === 7 ? 0 : c2.third - (l2 + c2.third > 50 ? 12 : 0);
                  }
                  if (l2 < base) l2 += 12;
                  low[key] = [t, l2];
                }
                put((k * len) / cl, len / cl, l2 + (s === 1 ? 7 : 0), v, { slur: 1 });
              }
            } else put(b, Math.min(d, len - b + (d > 1 ? 0.5 : 0)), m, v);
          }
        } else {
          if (o.every && count % o.every) return;
          const st = what.length,
            sl = len / st;
          for (let i = 0; i < st; i++) {
            const c = what[i];
            if (c !== '.') put(i * sl, sl, 0, c === 'X' ? 1 : c === 'x' ? 0.62 : 0.36);
          }
        }
      });
      B.ev.sort((x, y) => x.t - y.t);
      bars.push(B);
      T += B.len;
    }
  }
  return { id, bars, secs: T, round: !!P.round, floor: P.floor || 0 };
}
// what synth.tune() plays in age 2 to 7: the notes in a row, and room at the end to die away
export function house(age, seed = 1) {
  const A = arrange(age, seed),
    notes = A.bars.flatMap((b) => b.ev);
  return { notes, secs: Math.ceil(A.secs + 4.5), room: HOUSE[age].room };
}
// the scale a piece is written in, for second voices and small ornaments
export const SCALE = {
  king_stone: [0, 2, 4, 5, 7, 9, 10],
  king_sea: [0, 2, 4, 6, 7, 9, 11],
  king_crown: [0, 2, 4, 5, 7, 9, 10],
  spring: [0, 2, 4, 5, 7, 9, 11],
  summer: [0, 2, 4, 5, 7, 9, 10],
  wedding: [0, 2, 4, 5, 7, 9, 10],
  feast: [1, 2, 4, 6, 7, 9, 11],
  birth: [1, 2, 4, 6, 7, 9, 11],
  victory: [1, 2, 4, 6, 7, 9, 11],
  winter: [0, 2, 4, 5, 7, 9, 10],
  defeat: [0, 2, 4, 5, 7, 9, 10],
  funeral: [0, 2, 4, 5, 7, 9, 10],
};
const DORIAN = [0, 2, 4, 5, 7, 9, 11];
export const scaleOf = (id) => SCALE[id] ?? DORIAN;
function scaleStep(id, m, n) {
  const S = scaleOf(id);
  do m += n;
  while (!S.includes(((m % 12) + 12) % 12));
  return m;
}
// a second voice: on the beat a note of the chord, a third to a sixth below; between the beats it follows by step
function second(T, C, len, mem, id, lo = 0) {
  return T.map((x) => {
    if (x.m === null) return x;
    const c = C[Math.min(C.length - 1, Math.floor((x.b / len) * C.length + 1e-6))];
    const strong = x.d >= 1 || x.b === 0,
      L = [];
    for (let k = 3; k <= 9; k++) {
      const m = x.m - k,
        pc = ((m % 12) + 12) % 12;
      if (m < lo || !(strong ? c.tones.includes(pc) : scaleOf(id).includes(pc))) continue;
      L.push([Math.abs(k - 4) * 0.5 + (mem.m !== undefined ? Math.abs(m - mem.m) * 0.6 : 0) + (k === 5 || k === 7 ? 2.5 : 0), m]);
    }
    if (!L.length) return { ...x, m: null };
    L.sort((p, q) => p[0] - q[0]);
    mem.m = L[0][1];
    return { ...x, m: L[0][1] };
  });
}
// three held voices near `reg`, each going to the closest note of the next chord
function lead3(old, c, reg, [lo, hi], shy = []) {
  const T = c.tones,
    all = [];
  for (let m = Math.max(lo, reg - 7); m <= Math.min(hi, reg + 12); m++)
    if (T.includes(((m % 12) + 12) % 12) && !shy.some((x) => Math.abs(x - m) === 1 || x - m === 13)) all.push(m);
  if (!old) {
    const i = Math.max(
      0,
      all.findIndex((m) => m >= reg - 3),
    );
    return all.slice(i, i + 3);
  }
  let best = null,
    bv = 1e9;
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++)
      for (let k = j + 1; k < all.length; k++) {
        const v = [all[i], all[j], all[k]];
        if (v[2] - v[0] > 16 || new Set(v.map((m) => m % 12)).size < Math.min(T.length, 3)) continue;
        let s = 0,
          up = 0;
        for (let q = 0; q < 3; q++) {
          s += Math.abs(v[q] - (old[q] ?? v[q]));
          up += Math.sign(v[q] - (old[q] ?? v[q]));
        }
        s += Math.abs(v[1] - reg) * 0.25 + (Math.abs(up) === 3 ? 1.5 : 0);
        if (s < bv) {
          bv = s;
          best = v;
        }
      }
  return best ?? all.slice(0, 3);
}
