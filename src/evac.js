// Getting a man who was hit out of the open (Gal 2026-12-27): the others of his team run to him, take him by the shoulders
// and drag him, bent over and walking backwards, to the nearest place the tank cannot see. Two are quicker than one.
//
// As it is really taught (care under fire): first the others make the enemy keep his head down, then the wounded man is moved
// to the closest cover, and no further. Dragging and not carrying: whoever does it stays low. For the game it is also the
// lightest way: one more movement, made from the walk while the game loads (soldiers.js), and no new model.
//
// The man who was hit is out of the fight for good; whoever drags him is not shooting meanwhile.
// Shared by the ambush and the small teams. The owner gives: place(man) -> where to, path(a, b) -> the way there, done(helper, man).
import { PACE } from "./soldiers.js";

const RUN = 4.8;            // m/s to him
const GRAB = 1.3;           // s to take hold of him
const DRAG = [1.35, 2];     // m/s, one man pulling, two
const HEAD = 1.62;          // m from the feet he stood on to the hands under his shoulders
const TRIES = 2;            // how often somebody goes out for the same man

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Evac {
  constructor(soldiers, owner) { this.S = soldiers; this.owner = owner; this.jobs = []; }
  clear() { this.jobs.length = 0; }
  of(m) { return this.jobs.find((j) => j.m === m); }
  // m has been hit, `help` go for him -> whether they do
  start(m, help) {
    if (!help.length || m.saved || this.of(m) || (m.tries || 0) >= TRIES) return false; const to = this.owner.place(m); if (!to) return false;
    m.tries = (m.tries || 0) + 1; const lay = m.lay ?? m.u.yaw + Math.PI, j = { m, to, help: help.slice(0, 2), stage: "run", t: 0, pi: 0, way: null }; // he falls on his back: his head lies behind where he stood
    m.lay = lay; for (const h of j.help) { h.mode = "help"; h.way = null; h.there = false; }
    this.jobs.push(j); return true;
  }
  _seat(j, i) { // at his head, one at each shoulder
    const l = j.m.lay, s = Math.sin(l), c = Math.cos(l), o = j.help.length > 1 ? (i ? 0.42 : -0.42) : 0, u = j.m.u; return { x: u.x + s * HEAD + c * o, z: u.z + c * HEAD - s * o };
  }
  _turn(u, to, step) { const e = wrap(to - u.yaw); u.yaw += Math.sign(e) * Math.min(Math.abs(e), step); }
  _clip(u, want) { if (u.clip !== want && !(u.clip === "hit" && u.then)) this.S.play(u, want); }

  update(dt) {
    for (const j of this.jobs.slice()) {
      for (const h of j.help.slice()) if (h.u.down || h.gone || h.mode !== "help") { h.u.bare = false; j.help.splice(j.help.indexOf(h), 1); } // hit himself, or he has let go
      if (!j.help.length) { this.jobs.splice(this.jobs.indexOf(j), 1); continue; }
      j.t += dt; const b = j.m.u;
      j.help.forEach((h, i) => { // on the way to him
        if (h.there) return; const u = h.u, seat = this._seat(j, i); h.way ||= { list: this.owner.path(u, seat), i: 0 };
        const last = h.way.i >= h.way.list.length - 1, p = last ? seat : h.way.list[h.way.i], dx = p.x - u.x, dz = p.z - u.z, d = Math.hypot(dx, dz), step = Math.min(d, RUN * dt);
        if (d < 0.35) { if (last) { h.there = true; this.S.play(u, "duck", "crouch"); u.rush = 1; } else h.way.i++; return; }
        this._turn(u, Math.atan2(dx, dz), 9 * dt); u.rush = RUN / (PACE.run * u.speed * u.tall); u.x += (dx / d) * step; u.z += (dz / d) * step; this._clip(u, "run");
      });
      const on = j.help.filter((h) => h.there); if (!on.length) continue;
      if (j.stage === "run") { j.stage = "grab"; j.t = 0; }
      for (const h of on) this._turn(h.u, j.m.lay + Math.PI, 7 * dt);
      if (j.stage === "grab") { if (j.t < GRAB || (j.t < GRAB + 2.5 && on.length < j.help.length)) continue; j.stage = "drag"; j.way = this.owner.path(b, j.to); b.bare = true; }
      // the drag: the one at his head goes along the way, the body follows like a trailer
      const p = j.way[j.pi]; if (!p) { this._done(j); continue; }
      const v = DRAG[on.length - 1], hx = b.x + Math.sin(j.m.lay) * HEAD, hz = b.z + Math.cos(j.m.lay) * HEAD, dx = p.x - hx, dz = p.z - hz, d = Math.hypot(dx, dz), k = Math.min(d, v * dt) / (d || 1);
      if (d < 0.4) { j.pi++; continue; }
      const nx = hx + dx * k, nz = hz + dz * k, ex = nx - b.x, ez = nz - b.z, l = Math.hypot(ex, ez) || 1; j.m.lay = Math.atan2(ex, ez); b.x = nx - (ex / l) * HEAD; b.z = nz - (ez / l) * HEAD; b.yaw = j.m.lay + Math.PI;
      on.forEach((h) => { const q = this._seat(j, j.help.indexOf(h)), u = h.u, r = Math.min(1, 6 * dt); u.x += (q.x - u.x) * r + dx * k * (1 - r); u.z += (q.z - u.z) * r + dz * k * (1 - r); u.bare = true; u.rush = v / (PACE.walk * u.speed * u.tall); this._clip(u, "drag"); });
    }
  }
  _done(j) {
    this.jobs.splice(this.jobs.indexOf(j), 1); j.m.saved = true;
    for (const h of j.help) { h.u.bare = false; h.u.rush = 1; if (h.there) this.S.play(h.u, "duck", "crouch"); this.owner.done(h, j.m); }
  }
}
