// One siege engine of the attackers: ram, ladder, tower, thrower or shield.
export class Engine_ {
  id = 0; kind = ''; p = { x: 0, y: 0 }; y = 0; angle = 0; hp = 100; hp_max = 100;
  state = 'move';     // move, wait, work (ram hitting, thrower shooting), raise, up (ladder or tower joined to a wall), down (fallen ladder), stuck, dead
  target = 0;         // piece id it works on
  crew = 0;           // hands on it now
  // used by the battle
  group = -1;
  reach = 0;          // ladder and tower: highest wall it can climb
  need = 4;           // hands wanted
  spot = null;        // where it wants to stand
  top = null;         // where climbers step off
  wi = 0;
  t0 = 0;             // time of the next hit, shot or climber
  lives = 2;
  born = 0;
  hands = [];         // soldiers working it
  long = false;       // a long ladder
}
