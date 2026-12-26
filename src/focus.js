// Help with aiming at what is hard to aim at (Gal 2026-12-24): when the sight rests near a target that is far away, or
// small, the view closes in a little and the aim turns finer. Every target counts: the range and the spiders alike.
// Never for something close: there the player needs to see around the tank.
// Kept calm on purpose, a view that pumps in and out makes people dizzy:
//  - at most 1.4x, growing with distance, so there is no step between "close" and "far"
//  - it starts only once the sight slows down near a target, and lets go much further out than it started
//  - it eases in and out, and main.js closes in on the sight itself, so the sight stays put on the screen
import { smokeBetween } from "./spider.js";

const MAX = 0.4;               // extra magnification at full strength (1.4x)
const SLOW = 0.3;              // the aim turns at most 30% slower (Gal 2026-12-25: 70% felt like being pulled to the target)
const NEAR = 48, FAR = 130;    // m: nothing at all closer than NEAR; any target gets full help from FAR
const step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const turn = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));

// how much help a target of radius r (m) deserves at distance d (m), 0..1
export function need(d, r) {
  const small = 1 - step(0.02, 0.055, r / d);
  return step(NEAR, 80, d) * Math.max(small, step(70, FAR, d)) * (1 - step(170, 210, d)); // past ~200 m the dust hides it
}

export class Focus {
  constructor(game, terrain) {
    this.game = game; this.terrain = terrain; this.list = []; this.sight = new WeakMap(); this.t = 0;
    this.z = 0; this.v = 0; this.want = 0; this.low = 0; this.hold = false; this.sweep = 0; this.dist = 90;
  }
  get mag() { return 1 + MAX * this.z; }

  // everything worth aiming at right now: { key, d, yaw, elev, wide (half its width, as an angle), k (help) }
  _gather(pos, y) {
    const G = this.game, out = this.list; out.length = 0;
    const add = (key, x, ty, z, r) => {
      const dx = x - pos.x, dz = z - pos.z, d = Math.hypot(dx, dz), k = need(d, r);
      if (k > 0.01) out.push({ key, x, y: ty, z, d, k, yaw: Math.atan2(dx, dz), elev: Math.atan2(ty - y, d), wide: Math.atan(r / d) });
    };
    if (G.range && !G.range.gone) for (const t of G.range.watched()) add(t, t.x, t.men ? t.y + 1 : t.c.y, t.z, t.men ? 1.5 : t.R);
    const s = G.spider; if (s?.visible && !["dead", "wait"].includes(s.mode)) add(s, s.pos.x, s.root.position.y, s.pos.z, 3.5);
    if (G.brood) for (const b of G.brood.list) if (!["dead", "flat", "on", "dig"].includes(b.mode)) add(b, b.p.x, b.p.y + 0.4, b.p.z, 0.62 * b.size);
    if (G.soldiers) for (const u of G.soldiers.list) if (!u.down) add(u, u.x, u.y + 1.1, u.z, 0.9);
    if (G.thief?.alive) add(G.thief, G.thief.pos.x, G.thief.pos.y + 1, G.thief.pos.z, 1.9);
  }
  // can it be seen from the tank, over the berms and through the smoke? Looked up four times a second
  _seen(o, pos, y) {
    let s = this.sight.get(o.key); if (s && this.t < s.until) return s.ok;
    let ok = !smokeBetween(this.game.weapons, pos, o);
    for (let m = 6; ok && m < o.d - 6; m += 5) { const f = m / o.d; if (this.terrain.heightAt(pos.x + (o.x - pos.x) * f, pos.z + (o.z - pos.z) * f) > y + (o.y - y) * f) ok = false; }
    this.sight.set(o.key, { ok, until: this.t + 0.25 }); return ok;
  }

  // aim: { yaw, elev } where the sight points; off: no help wanted now (mortar, lobby)
  update(dt, pos, y, aim, speed, off) {
    this.t += dt;
    const rate = this.prev === undefined ? 0 : turn(aim.yaw - this.prev) / dt; this.prev = aim.yaw;
    this.sweep += (rate - this.sweep) * (1 - Math.exp(-dt * 10));
    let tight = 0, loose = 0, at = null;
    if (off) this.list.length = 0; else this._gather(pos, y);
    const drive = 1 - step(4, 9, Math.abs(speed)); // driving fast, the player needs the whole view
    for (const o of this.list) {
      const a = Math.max(0, turn(o.yaw - aim.yaw) - o.wide), e = Math.max(0, Math.abs(o.elev - aim.elev) - o.wide);
      if (a > 0.24 || e > 0.3 || !this._seen(o, pos, y)) { o.k = 0; continue; }
      const l = o.k * (1 - step(0.12, 0.24, a)) * (1 - step(0.15, 0.3, e));
      if (l > loose) { loose = l; at = o; }
      tight = Math.max(tight, (1 - step(0.03, 0.1, a)) * (1 - step(0.08, 0.16, e)));
    }
    if (!this.hold && tight > 0.5 && this.sweep < 0.6) this.hold = true;
    if (loose < 0.01) this.hold = false;
    const now = this.hold ? loose * drive : 0;
    if (now >= this.want - 0.02) { this.want = now; this.low = 0; }
    else if ((this.low += dt) > 0.4 || off) this.want = now; // a target lost for a blink changes nothing
    if (at) this.dist += (at.d - this.dist) * (1 - Math.exp(-dt * 3));
    // a critically damped spring: no jerk at the start, none at the end
    const w = 2 / (this.want > this.z ? 0.3 : 0.4), x = w * dt, ex = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const c = this.z - this.want, q = (this.v + w * c) * dt;
    this.v = (this.v - w * q) * ex; this.z = Math.max(0, Math.min(1, this.want + (c + q) * ex));
  }

  // how fast the aim follows the hand (1 = as always): finer on a target that is hard to hit. The zoom's own share
  // (1 / mag) and the target's are not added up: the stronger one counts, so it never slows by more than SLOW
  steady(yaw) {
    let f = 1 / this.mag;
    for (const o of this.list) if (o.k) f = Math.min(f, 1 - SLOW * o.k * (1 - step(0.03, 0.1, Math.max(0, turn(o.yaw - yaw) - o.wide))));
    return f;
  }
}
