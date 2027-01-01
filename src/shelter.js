// Is the tank in cover? (Gal 2027-01-01: a tank that waits in cover and is not hit slowly puts itself right again: hull.js.)
//
// In cover = at least three in four of the men with launchers could not see the tank from where they are, if they stood up. The
// same test their own eyes use, so a wall, a ridge or a dry stream bed counts exactly when it really hides the tank. Not all of
// them: a trained unit sits on every side, and then hardly a spot at the ambush would do (measured: 0 to 3 % of it. Like this: 13 %).
// Whoever still sees it may fire, and a hit starts the wait again. Rifles and snipers cannot hurt the armour, so they do not count.
// Smoke does not either: it only hides. In the walled camps, and where nobody is fighting the tank, it is always in cover.
// Men who have not opened fire yet are left out: that would tell the player that they are there.
//
// Seen in other games: The Getaway (lean on a wall, out of the fire, and recover), War Thunder (the crew starts on a track once
// the tank has stood still for a few seconds).
import { inCompound } from "./berms.js";

const REACH = 140; // m: a rocket's range, and a little more
const FEW = 0.25; // the share of them that may see it all the same
const EYES = 1.5;  // m, a man standing up; and the middle of the turret is this high above the ground:
const TURRET = 2;

export class Shelter {
  constructor(game) { this.game = game; this.reset(); }
  reset() { this.turn = 0; this.foes = []; this.covered = true; }
  _sees(u) {
    const { site: S, state: st, slew } = this.game, y = st.y + TURRET;
    if (S?.on) return S.los(u.x, S.ground(u.x, u.z) + EYES, u.z, st.pos.x, y, st.pos.z);
    return slew._clear({ x: u.x, y: u.y + EYES, z: u.z }, st.pos, y, 1.5);
  }
  _foes() {
    const { ambush: A, squad: Q, state: st } = this.game, out = [];
    if (A?.fighting) for (const m of A.men) if (!m.gone) out.push(m);
    if (Q?.on && !Q.waiting) out.push(...Q.men);
    return out.filter((m) => m.u.rpg && !m.u.down && m.mode !== "flee" && Math.hypot(m.u.x - st.pos.x, m.u.z - st.pos.z) < REACH);
  }
  // two men a frame: who sees it, a little at a time
  update() {
    const { state: st, spider: S, brood: B } = this.game;
    if (inCompound(st.pos.x, st.pos.z)) { this.covered = true; return; }
    if (S?.visible && S.aggro || B?.alive.length) { this.covered = false; return; } // no wall keeps these out
    const foes = this._foes(); for (let i = 0; i < Math.min(2, foes.length); i++) { const m = foes[(this.turn = (this.turn + 1) % foes.length)]; m.spots = this._sees(m.u); }
    this.covered = foes.filter((m) => m.spots !== false).length <= foes.length * FEW; // (whoever has not looked yet counts as seeing it)
  }
}
