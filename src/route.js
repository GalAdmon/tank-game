// The way of the story over the desert (Gal 2026-12-31): from one goal the player is sent to, to the next. Round it lies a wide
// corridor he can move in as he likes, also to get round an enemy. Past that the giant spiders have the desert (wilds.js).
//
//   G.route.to(x, z)    a new goal: the way now goes from where the tank is to there. Called by whoever puts a goal down:
//                       every ammunition pile, the ambush (its road in and out), every small team
//   G.route.off(x, z)   m outside the corridor; negative: inside it
const FREE = 220; // m to each side of the way. The men of an ambush lie up to 100 m from their road and reach 125 m: there is room to go round them
const EDGE = -100; // m: a goal that is due is put down before the tank gets this close to the edge, so there is always one to drive to
const START = [[0, 0], [-77, 70], [-78, 142], [-77, 70], [-105, 51]]; // compound, ramps, range, and the track on past the ramps

export class Route {
  constructor(game) { this.game = game; this.reset(); }
  reset() { this.legs = []; for (let i = 1; i < START.length; i++) this._leg(...START[i - 1], ...START[i]); this.goal = { x: START.at(-1)[0], z: START.at(-1)[1] }; }
  _leg(ax, az, bx, bz) { this.legs.push({ ax, az, bx, bz }); }
  // (from a tank that has strayed the way starts where it left it: otherwise every new goal would turn the desert it is in into the way)
  to(x, z) { const t = this.game.state.pos, p = this.off(t.x, t.z) > 0 ? this.nearest(t.x, t.z) : t, g = this.goal; if (g.x === x && g.z === z) return; this._leg(g.x, g.z, p.x, p.z); this._leg(p.x, p.z, x, z); this.goal = { x, z }; }
  // the point of the way nearest to here, and how far it is
  nearest(x, z) {
    let best = null;
    for (const { ax, az, bx, bz } of this.legs) {
      const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
      if (!best || d < best.d) best = { x: px, z: pz, d };
    }
    return best;
  }
  // the heading back to it, for a tank that has strayed; null: it has not
  back() { const { state: { pos: p }, wilds } = this.game; if (!wilds?.on || this.off(p.x, p.z) <= 0) return null; const n = this.nearest(p.x, p.z); return Math.atan2(n.x - p.x, n.z - p.z); }
  // about to leave the corridor, or out of it already
  get leaving() { const { state: { pos: p }, wilds } = this.game; return !!wilds?.on && this.off(p.x, p.z) > EDGE; }
  off(x, z) { return this.nearest(x, z).d - FREE; }
}
