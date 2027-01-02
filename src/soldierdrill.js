// Practice > soldiers: a place to look at the soldiers from the tank, before it is decided how they fight. They stand, take
// aim, walk and run at different distances. They do not shoot at the tank; whoever is hit or run over falls.
import { PACE, RPG_LOOKS } from "./soldiers.js";

// to the right of straight ahead (m), how far (m), which way he faces from the tank's point of view (0 = towards it), movement
const MEN = [
  [-6, 34, 0.35, "idle"], [-1.5, 38, 0, "aim"], [7, 33, -0.5, "walk"],
  [-16, 58, 0.2, "aim"], [-12, 61, 0, "idle"], [3, 60, 1.57, "run"], [16, 56, -0.15, "aim"],
  [-24, 88, 0, "aim"], [-6, 92, -1.57, "walk"], [9, 90, 0, "idle"], [13, 93, 0.1, "aim"], [28, 86, 1.57, "run"],
];
const LEG = { walk: 9, run: 22 }; // m there, and back again

export class SoldierDrill {
  constructor(soldiers) { this.s = soldiers; this.movers = []; }
  start(pos, yaw) {
    this.stop(); const s = Math.sin(yaw), c = Math.cos(yaw);
    for (const [i, [r, d, turn, clip]] of MEN.entries()) { // every look on the sheet, in order
      const look = i % 10;
      const u = this.s.add(pos.x + s * d + c * r, pos.z + c * d - s * r, yaw + Math.PI + turn, clip, { look, rpg: RPG_LOOKS.includes(look) });
      if (u && PACE[clip]) this.movers.push({ u, clip, gone: 0, want: u.yaw });
    }
  }
  stop() { this.s.clear(); this.movers.length = 0; }
  update(dt) {
    for (const m of this.movers) {
      const u = m.u; if (u.down || u.clip !== m.clip) continue;
      const v = PACE[m.clip] * u.speed * u.tall * dt; u.x += Math.sin(u.yaw) * v; u.z += Math.cos(u.yaw) * v; m.gone += v;
      if (m.gone > LEG[m.clip]) { m.gone = 0; m.want += Math.PI; }
      const e = Math.atan2(Math.sin(m.want - u.yaw), Math.cos(m.want - u.yaw)); u.yaw += Math.sign(e) * Math.min(Math.abs(e), 3 * dt);
    }
  }
}
