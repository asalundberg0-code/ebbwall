// The ways into a castle that the later ages bring (docs/full/war.md 11), rows like GROUND_WAYS in siege.js, where they are joined in. No imports: siege.js spreads them while it loads.
//   from: the age it begins with · best, bad: the grounds (FORTPLAN) it is made for, and those where it is slow work · needs: read by late_need in siege_late.js
//   gift.guns: their guns on towers and in bastions fall silent · gift.shells: times the harm they do in the storm
//   gift, secs, spirit, hunger, men, night: as in GROUND_WAYS · fly: what the sky pays when it is ready, in the words of air_spent (air.js)
export const LATE_WAYS = {
  trench: {
    ...{ from: 4, name: 'Trench to the wall', words: 'Engineers dig forward by night and blow a hole.', secs: 110, needs: 'engineer', gift: { wall: 1 } },
    ...{ best: ['river', 'star'], bad: ['cliff', 'marsh', 'hill', 'terrace'], hard: 'Rock, water or a steep slope: slow digging.' },
  },
  cut: {
    ...{ from: 4, name: 'Cut rails and roads', words: 'Not one train and not one truck comes through.', secs: 45, needs: 'fast', spirit: -10, hunger: 2, gift: { nerve: -0.15, shells: 0.7 } },
    ...{ best: ['hill', 'ring', 'cliff', 'marsh'], bad: ['river', 'harbour', 'terrace', 'bridge'], hard: 'They have other ways to get their bread.' },
  },
  bombs: {
    ...{ from: 4, name: 'Bombs on the wall', words: 'Your planes come back until it lies open.', secs: 90, needs: 'planes', fly: { airstrike: 1 }, spirit: -6, gift: { wall: 1 } },
    ...{ best: ['terrace', 'ring', 'bridge', 'harbour'], bad: ['cliff', 'marsh', 'star'], hard: 'Most bombs fall beside it, or into earth.' },
  },
  drop: {
    ...{ from: 5, name: 'Men from the air', words: 'They land inside when you storm, and open a gate.', secs: 60, needs: 'drop', fly: { paradrop: 1 }, gift: { gate: 1 } },
    ...{ best: ['cliff', 'harbour', 'river'], bad: ['ring', 'star'], hard: 'Hardly any room to land between the walls.' },
  },
  drones: {
    ...{ from: 6, name: 'Drones at their guns', words: 'A swarm looks for every gun on the wall.', secs: 40, needs: 'drones', fly: { drones: 1 }, spirit: -6, gift: { guns: 1, nerve: -0.1 } },
    ...{ best: ['star', 'hill'], bad: ['ring'], hard: 'Guns on all sides: it takes a long time.' },
  },
  lance: {
    ...{ from: 7, name: 'Strike from orbit', words: 'One light from the sky, and that wall is gone.', secs: 15, needs: 'lance', fly: { orbital: 1 }, spirit: -10, gift: { wall: 1 } },
    ...{ best: ['hill', 'terrace', 'bridge'], bad: ['cliff', 'marsh'], hard: 'It burns rock and mud, not the wall.' },
  },
};
