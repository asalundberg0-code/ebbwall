// Small buttons beside "Not enough steel": buy it, build what makes it, dig for it (sim/way_out.js). k = the campaign game (k.c, k.act).
import { btn } from '../dom.js';
import { go_way } from '../../sim/way_out.js';
export const way_buttons = (k, L, then) =>
  L.map((w) =>
    btn(w.btn, 'parch', { cls: 'sm', n: 'way-' + w.id, tip: w.text }, () => {
      const r = go_way(k.c, w);
      if (r.cmd) {
        if (k.act(r.cmd).ok) k.g.ui.say(w.text.replace(/[.]$/, '') + ': done.');
      } else k.g.ui.say(r.why || 'That cannot be done now.');
      then?.();
    }),
  );
