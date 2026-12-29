// The pictures of works of the later ages (Defs.WORKS): trenches, wire, gun posts. laid(q, at, look): draws one, answers how high it is, 0 = it is none of them
import { KITS, model } from './models_of.js';

// [model of view/kits, how many side by side, size]
const LOOK = {
  bank: ['ww_trench', 2, 0.75],
  gunpit: ['ww_trench_gun', 1, 0.8],
  starditch: ['ww_trench', 2, 0.85],
  riflepit: ['ww_trench', 2, 0.75],
  wire: ['ww_wire', 2, 0.75],
  blockhouse: ['ww_bunker', 1, 0.8],
  trench: ['ww_trench', 2, 0.75],
  mines: ['ww_wire_post', 3, 0.8],
  bunker_gun: ['ww_gun_bunker', 1, 0.75],
  tankditch: ['ww_teeth', 2, 0.75],
  quicktrench: ['ww_trench', 2, 0.75],
  minefield: ['ww_wire_post', 4, 0.8],
  smartmines: ['ww_wire_post', 3, 0.8],
  sentrypost: ['ww_flak', 1, 0.45],
  fence: ['ww_wire', 2, 0.75],
};
export function laid(q, at, look) {
  const o = LOOK[q.sub];
  if (!o) return 0;
  if (q.dead) return 0.3;
  const [id, n, k] = o,
    name = model(id, look, 0);
  for (let i = 0; i < n; i++) at(name, ((i + 0.5) / n - 0.5) * q.w, 0, 0, 0, k, k, k);
  return (KITS[id].size.h || 1.2) * k;
}
