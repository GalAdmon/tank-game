// Being hard to hit (Gal 2026-12-25): shared by the giant spider and the pickup.
// Research (Richardson et al. 2018, people tracking virtual prey): the hardest thing to follow runs fast and turns by angles
// nobody can guess. Making everything random at once adds nothing, so speed and purpose stay and only the turns are drawn by lot.
import { Vector3 } from "@babylonjs/core";
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

// A course cut into legs. Each has its own angle off the straight line, length and speed. It mostly swaps sides, but not
// always: a steady left-right-left is as easy to read as a straight line.
export class Weave {
  constructor() { this.reset(); }
  reset() { this.left = 0; this.side = Math.random() < 0.5 ? 1 : -1; this.angle = 0; this.pace = 1; }
  // o: angle [from, to] (rad), time [from, to] (s), pace [from, to] (share of full speed). true when a new leg begins
  step(dt, o) {
    if ((this.left -= dt) > 0) return false;
    if (Math.random() < 0.68) this.side = -this.side;
    this.angle = this.side * rnd(...o.angle); this.left = rnd(...o.time); this.pace = rnd(...o.pace); return true;
  }
  cut() { this.left = 0; }
}

// It notices the gun resting on it. Not at once, and not again right after: between two dodges there is time to shoot.
// The wind-up of a shot is not noticed on purpose, a target that jumps at the trigger itself would feel like cheating.
export class Nerve {
  constructor(notice, rest) { this.notice = notice; this.rest = rest; this.reset(); }
  reset() { this.on = 0; this.wait = rnd(...this.rest) * 0.5; this.need = rnd(...this.notice); }
  // pos: its middle, r: how close to it the gun must point (m). true = now
  feels(dt, game, pos, r) {
    this.wait -= dt;
    const w = game.weapons, st = game.state; if (!w || !st) return false;
    const g = w._gunDir(), dx = pos.x - st.pos.x, dz = pos.z - st.pos.z, l = Math.hypot(g.x, g.z) || 1;
    const ahead = (dx * g.x + dz * g.z) / l, off = Math.abs(dx * g.z - dz * g.x) / l;
    this.on = ahead > 0 && off < r ? this.on + dt : Math.max(0, this.on - dt * 2);
    if (this.wait > 0 || this.on < this.need) return false;
    this.startle(); return true;
  }
  startle() { this.on = 0; this.wait = rnd(...this.rest); this.need = rnd(...this.notice); }
}
export const turned = (d, a) => new Vector3(d.x * Math.cos(a) + d.z * Math.sin(a), 0, d.z * Math.cos(a) - d.x * Math.sin(a));
