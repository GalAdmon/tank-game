// Old vehicles standing on the target range (Gal 2026-12-24). Two kinds, and they answer fire differently:
//  armour (an old APC): a shell square on tears a real hole (breach.js), goes in, and spends itself in the far side,
//    which splits, so daylight shows through. The hull lurches back and rocks; the pressure inside blows the roof hatch
//    off, the ramp falls, wheels and track by the hole come away, and it stays leaning to that side: a hit has to be
//    clear from the firing ramps (Gal 2026-12-25). Dust, no fire and no explosion: the hulk was stripped long ago. A shell near the edge, or at a shallow angle, skids off. Machine-gun rounds only ring and spark.
//  soft (a scrapped car): a shell goes in one side and out of the other and flies on, the car is thrown a few metres and
//    bonnet, doors and bumpers go up in the air. No fire, no explosion. A machine-gun burst riddles it.
import { Matrix, Vector3, Quaternion } from "./babylon.js";
import { Posed, Chunk, Patch } from "./debris.js";
import { breach } from "./breach.js";

const GRAZE = 0.34;  // cosine: flatter than ~70 deg to the plate and the shell skids off
const EDGE = 0.3;    // m from the outline that counts as the edge
export const RIDDLED = 9; // machine-gun hits until a soft target counts as hit

export class Hulk {
  // mesh: vertices already in place in the world. parts: [{ name, start, count }], the rest (first) is the body
  constructor(game, terrain, mesh, parts, { kind, x, z }, { room, bodyI } = {}) {
    Object.assign(this, { game, terrain, kind, x, z, label: kind });
    this.posed = new Posed(mesh); this.mesh = mesh; this.idx = Uint32Array.from(mesh.getIndices()); this.uv = Float32Array.from(mesh.getVerticesData("uv")); Object.assign(this, { room, bodyI });
    this.patch = new Patch(terrain, x, z, 30);
    const all = this.posed.box(0, mesh.getTotalVertices()); this.c = all.c; this.h = all.h; this.R = all.h.length();
    this.parts = parts.map((p) => ({ ...p, box: this.posed.box(p.start, p.count), chunk: null }));
    this.body = this.parts[0]; this.loose = this.parts.slice(1);
    this.owner = new Uint8Array(mesh.getTotalVertices()); this.parts.forEach((p, i) => this.owner.fill(i, p.start, p.start + p.count));
    this.M = Matrix.Identity(); this.inv = Matrix.Identity(); this.hit = false; this.mg = 0; this.holes = [];
    // armour: slides a hand's breadth and rocks on its springs
    this.s = { x: 0, z: 0, vx: 0, vz: 0, yaw: 0, w: 0, px: 0, pz: 0, qx: 0, qz: 0, tx: 0, tz: 0 }; this.awake = false;
    this.car = kind === "soft" ? new Chunk(this.body.box.c, this.body.box.h, { bounce: 0.12, grip: 0.75 }) : null; // soft: flies as one solid box
    if (this.car) this.car.still = true;
    this._old(kind === "armor" ? [[0.3, 2, 1], [0.07, 2, 7]] : [[0.075, 1, 13], [0.16, 0, 1]]);
  }
  // it has been shot at for years: holes and scars from before, mostly on the side that faces the ramps
  _old(list) {
    const r = (a) => (Math.random() * 2 - 1) * a, S = Math.max(this.h.x, this.h.z);
    for (const [size, kind, n] of list) for (let i = 0; i < n; i++) {
      const from = new Vector3(this.c.x + r(S), this.c.y + 1, this.c.z - 14), to = new Vector3(this.c.x + r(S * 0.8), this.c.y + r(this.h.y * 0.75), this.c.z), d = to.subtract(from);
      const x = this._cross(from, from.add(d.scale(1.5)))[0]; if (!x) continue;
      this._hole(from.add(d.scale(1.5 * x.k)), this._normal(x.tri, d.normalize()), size, kind, x.tri);
    }
  }
  get pos() { return Vector3.TransformCoordinates(this.c, this.M); }

  // every crossing of the line a-b with what is still on the vehicle: [{ k, n }] sorted, in its own untouched frame
  _cross(a, b, bodyOnly) {
    const P = this.posed.pos, I = this.idx, out = [], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    for (let i = 0, end = this.room ? this.room.i : I.length; i < end; i += 3) {
      if (bodyOnly && i === this.bodyI) { i = this.room.iStart; if (i >= end) break; }
      const o = this.owner[I[i]]; if (o && (bodyOnly || this.parts[o].chunk)) continue;
      const p = I[i] * 3, q = I[i + 1] * 3, r = I[i + 2] * 3;
      const e1x = P[q] - P[p], e1y = P[q + 1] - P[p + 1], e1z = P[q + 2] - P[p + 2], e2x = P[r] - P[p], e2y = P[r + 1] - P[p + 1], e2z = P[r + 2] - P[p + 2];
      const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x, det = e1x * hx + e1y * hy + e1z * hz;
      if (Math.abs(det) < 1e-9) continue;
      const f = 1 / det, sx = a.x - P[p], sy = a.y - P[p + 1], sz = a.z - P[p + 2], u = f * (sx * hx + sy * hy + sz * hz); if (u < 0 || u > 1) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = f * (dx * qx + dy * qy + dz * qz); if (v < 0 || u + v > 1) continue;
      const k = f * (e2x * qx + e2y * qy + e2z * qz); if (k < 0 || k > 1) continue;
      out.push({ k, tri: i, det });
    }
    return out.sort((m, n) => m.k - n.k);
  }
  _normal(tri, d) { // of the plate that was struck, turned to face the shot
    const P = this.posed.pos, I = this.idx, v = (i) => new Vector3(P[I[i] * 3], P[I[i] * 3 + 1], P[I[i] * 3 + 2]), a = v(tri);
    const n = Vector3.Cross(v(tri + 1).subtract(a), v(tri + 2).subtract(a)).normalize();
    return Vector3.Dot(n, d) > 0 ? n.scale(-1) : n;
  }
  // A scrapped car has no glass: a round aimed at its middle flew in at one window and out of the other, and did nothing at all
  // (Gal 2027-01-02). With car both above and below the line it is a hit, on the door under the window
  _window(a, b) {
    const by = (y) => { const o = new Vector3(0, y, 0); return this._cross(a.add(o), b.add(o)); };
    if (![0.2, 0.4, 0.6].some((y) => by(y).length)) return [];
    for (const y of [-0.15, -0.3, -0.45, -0.6]) { const x = by(y); if (x.length) return x; }
    return [];
  }
  hitTest(a, b) {
    // quick no: the line passes well clear of it
    const c = this.awake || this.hit ? this.pos : this.c, d = b.subtract(a), L2 = d.lengthSquared(); if (L2 < 1e-9) return null;
    const t = Math.max(0, Math.min(1, Vector3.Dot(c.subtract(a), d) / L2)), m = a.add(d.scale(t));
    if (Vector3.DistanceSquared(m, c) > this.R * this.R) return null;
    const la = Vector3.TransformCoordinates(a, this.inv), lb = Vector3.TransformCoordinates(b, this.inv); let x = this._cross(la, lb);
    if (!x.length && this.kind === "soft") x = this._window(la, lb);
    if (!x.length) return null;
    return { hulk: this, t: x[0].k, p: a.add(d.scale(x[0].k)), tri: x[0].tri };
  }

  // a round goes in at h, flying v. Returns what becomes of the round: { quiet, go: { p, v } }
  struck(h, big, v) {
    const dir = v.normalizeToNew(), ld = Vector3.TransformNormal(dir, this.inv); let ln = this._normal(h.tri, ld), n = Vector3.TransformNormal(ln, this.M);
    let lp = Vector3.TransformCoordinates(h.p, this.inv), S = this.game.sound, W = this.game.weapons;
    if (!big) return this._bullet(h.p, lp, ln, n, dir, S, W, h.tri);
    if (this.kind === "armor") {
      // a wheel, a track or a hatch in the way stops nothing: what counts is the plate behind it
      const through = this._cross(lp.subtract(ld.scale(0.05)), lp.add(ld.scale(6)), true), plate = through.find((x) => Math.abs(x.det) > 0.4 && x.k < 0.2) || through[0];
      const enter = plate && { p: lp.add(ld.scale(plate.k * 6.05 - 0.05)), n: this._normal(plate.tri, ld), tri: plate.tri };
      if (!enter) { this._shed(h.p, dir, n, 0.9); this._lurch(h.p, dir, 0.5); W?.sparks(h.p, n, 1); S?.pierce?.(h.p); this.hit = true; return { quiet: true }; }
      lp = enter.p; ln = enter.n; n = Vector3.TransformNormal(ln, this.M); h.tri = enter.tri;
      // the edge: would the same shot a hand's breadth further out have missed altogether?
      const side = Vector3.Cross(ld, Vector3.Up()).normalize(), far = ld.scale(9), miss = (o) => { const a = lp.add(o).subtract(ld.scale(3)); return !this._cross(a, a.add(far)).length; };
      let out = null; for (const o of [side.scale(EDGE), side.scale(-EDGE), new Vector3(0, EDGE, 0)]) if (miss(o)) out = (out || Vector3.Zero()).add(o);
      const cos = -Vector3.Dot(ld, ln);
      if (out || cos < GRAZE) { // skids off, screaming, and lands somewhere far behind
        const o = out ? Vector3.TransformNormal(out.normalize(), this.M).scale(0.3 + Math.random() * 0.2) : n.scale(2 * cos);
        const nv = dir.add(o).add(new Vector3(0, 0.12 + Math.random() * 0.16, 0)).normalize().scale(v.length() * 0.42);
        W?.sparks(h.p, nv.normalizeToNew(), 1); S?.ricochet?.(h.p);
        this._hole(lp, ln, 0.34, 2, h.tri); this._lurch(h.p, dir, 0.25);
        this.game.range?.told("ricochet");
        return { quiet: true, go: { p: h.p.add(nv.normalizeToNew().scale(0.4)), v: nv } };
      }
      this._open(lp, ln, 0.4, false, h.tri);
      const back = through.filter((x) => x.k * 6.05 > 0.9 && x.k * 6.05 < 3.6).pop(); // the far wall, a frame later (one cut a frame is enough for a phone), when it is near enough: hit lengthways the shell is spent inside
      if (back) { const q = lp.add(ld.scale((back.k - plate.k) * 6.05)), m = this._normal(back.tri, ld.scale(-1)); if (Math.abs(Vector3.Dot(m, ld)) > 0.35) this.next = () => this._open(q, m, 0.38, true, back.tri); }
      this._lurch(h.p, dir, 1.15); this._shed(h.p, dir, n, 1.55);
      this.s.tx = Math.max(-0.11, Math.min(0.11, this.s.tx - dir.z * 0.1)); this.s.tz = Math.max(-0.11, Math.min(0.11, this.s.tz + dir.x * 0.1)); // down on the side that lost its track
      W?.sparks(h.p, n, 1.6); W?.sparks(h.p.add(dir.scale(0.2)), n.add(new Vector3(0, 0.6, 0)).normalize(), 1);
      W?.shaken(this.pos, this.h, n); W?.blownOpen?.(this.pos.add(new Vector3(0, this.h.y * 0.8, 0)), h.p, n); S?.pierce?.(h.p); S?.scrap?.(this.pos, 0.8);
      this.hit = true;
      return { quiet: true };
    }
    // soft: right through. The way out is torn wider than the way in
    const x = this._cross(lp.subtract(ld.scale(0.3)), lp.add(ld.scale(14))), last = x[x.length - 1], outK = last ? last.k * 14.3 - 0.3 : 1.5;
    const lq = lp.add(ld.scale(Math.max(0.6, outK)));
    this._hole(lp, ln, 0.3, 0, h.tri); if (last) this._hole(lq, this._normal(last.tri, ld.scale(-1)), 0.55, 0, last.tri);
    const q = Vector3.TransformCoordinates(lq, this.M);
    W?.sparks(h.p, n, 0.6); W?.sparks(q, dir, 0.8); W?.shaken(this.pos, this.h, dir); S?.carHit?.(h.p);
    this._throw(h.p, dir, 1);
    this.hit = true;
    return { quiet: true, go: { p: q.add(dir.scale(0.3)), v: v.scale(0.86) } };
  }

  // cut the plate open (or, once there is no room left for more, a painted hole)
  _open(p, n, R, wayOut, tri) {
    if (!this.room || !breach(this, p, n, R, wayOut)) return this._hole(p, n, R, 0, tri);
    this.holes = this.holes.filter((o) => o.part !== this.body || Vector3.DistanceSquared(o.p, p) > R * R * 2.6); this.newHoles = true;
    this.cut = this.awake = true;
  }
  // what comes off: the roof hatch goes up, the ramp drops, and whatever sits within r of the hole is thrown clear
  _shed(p, dir, n, r) {
    const c = this.pos, rnd = (a) => (Math.random() - 0.5) * a; let wheels = 0;
    for (const q of this.loose) {
      if (q.chunk) continue;
      const at = this._at(q), d = Vector3.Distance(at, p), roof = /cargo|lid|hatch|vent/.test(q.name), side = /wheel|track/.test(q.name);
      const near = d < r + (side ? q.box.h.length() * 0.45 : 0.2);
      if (!(near || q.name === "cargo" || (q.name === "ramp" && r > 1) || (roof && r > 1 && Math.random() < 0.6))) continue;
      if (side && q.name.startsWith("wheel") && ++wheels > 3) continue;
      const o = at.subtract(c); o.y = 0; o.normalize();
      if (roof) this._free(q, new Vector3(o.x * 1.5 + dir.x * 2 + rnd(3), 9 + Math.random() * 4, o.z * 1.5 + dir.z * 2 + rnd(3)), 7);
      else if (q.name === "ramp") this._free(q, new Vector3(o.x * 4.5, 2.2, o.z * 4.5), 2);
      else { const s = side ? n : o, k = 3 + Math.random() * 4; this._free(q, new Vector3(s.x * k + rnd(3), 3 + Math.random() * 4.5, s.z * k + rnd(3)), q.name.startsWith("track") ? 3 : 7); }
    }
  }

  _bullet(p, lp, ln, n, dir, S, W, tri) {
    if (this.kind === "armor") {
      this._hole(lp, ln, 0.07, 2, tri); W?.sparks(p, n, 0.12); S?.ping?.(p); this.game.range?.told("mgArmor");
      return { quiet: true };
    }
    this._hole(lp, ln, 0.075, 1, tri); W?.sparks(p, n, 0.08); S?.tin?.(p);
    if (this.car.still) { this.jolt = Math.min(1, (this.jolt || 0) + 0.3); this.awake = true; }
    if (++this.mg === RIDDLED) { this.hit = true; this._drop(dir); S?.glass?.(p); W?.dustPuff(this.pos, 0.5); }
    else if (this.mg > RIDDLED && this.mg % 14 === 0) this._drop(dir); // keeps shedding bits while it is being shot up
    return { quiet: true };
  }

  // a burst close by: a mortar bomb (r = its radius) or a shell in the sand (r undefined)
  blast(p, r) {
    const c = this.pos, d = Math.hypot(p.x - c.x, p.z - c.z), near = Math.hypot(this.h.x, this.h.z);
    if (d > near + (r ? 2.5 : 1.5)) return;
    const away = new Vector3(c.x - p.x, 0, c.z - p.z); if (away.lengthSquared() < 0.2) away.set(Math.random() - 0.5, 0, Math.random() - 0.5); away.normalize();
    if (this.kind === "armor") { this._lurch(p, away, 0.35); this.game.weapons?.shaken(c, this.h, away); if (r) this.game.range?.told("mortarArmor"); return; }
    this._throw(p, away.add(new Vector3(0, 0.6, 0)), r ? 0.7 : 0.45); this.game.sound?.carHit?.(p); this.hit = true;
  }

  // the tank shoves it: a car is light, 11 tonnes of APC are not
  bump(st) {
    const c = this.pos, dx = c.x - st.pos.x, dz = c.z - st.pos.z; if (dx * dx + dz * dz > 80) return 0;
    const cs = Math.cos(st.heading), sn = Math.sin(st.heading), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs, r = Math.min(this.h.x, this.h.z) + 0.25;
    if (Math.abs(lx) > 1.9 + r || Math.abs(lz) > 4.7 + r || Math.sign(lz) !== Math.sign(st.speed || 1)) return 0;
    const v = Math.abs(st.speed), f = new Vector3(sn, 0, cs).scale(Math.sign(st.speed || 1));
    if (v > 0.5 && !(this.rung > 0)) { this.rung = 0.7; this.game.sound?.ram?.(Math.min(1, v / 8)); }
    if (this.kind === "armor") { this.s.vx = f.x * v * 0.7; this.s.vz = f.z * v * 0.7; this.s.w = lx * -0.05 * v; this.awake = true; return 0.12; }
    this.car.still = false; this.car.rest = 0; this.awake = true; this.car.v.x = f.x * v * 1.05; this.car.v.z = f.z * v * 1.05; this.car.w.y += lx * -0.02 * v;
    if (v > 6) { this._drop(f); }
    return 0.03;
  }

  // ---------- how it moves
  _lurch(p, dir, k) {
    const c = this.pos, s = this.s, rx = p.x - c.x, rz = p.z - c.z;
    s.vx += dir.x * 1.5 * k; s.vz += dir.z * 1.5 * k;
    s.w += (rz * dir.x - rx * dir.z) * 0.16 * k; // struck off-centre it slews round
    s.qx += dir.z * 0.55 * k; s.qz += -dir.x * 0.55 * k; // and tips away from the blow
    this.awake = true;
  }
  _throw(p, dir, k) {
    const c = this.pos, b = this.car, r = p.subtract(c), J = new Vector3(dir.x * 7.5, 2.6 + Math.max(0, dir.y) * 3, dir.z * 7.5).scale(k);
    b.still = false; b.rest = 0; b.v.addInPlace(J); b.w.addInPlace(Vector3.Cross(r, J).scale(0.22)); this.awake = true;
    // whatever was still hanging on goes up in the air; parts next to the hole go hardest
    let n = 0;
    for (const q of this.loose.slice().sort((m, o) => Vector3.DistanceSquared(this._at(m), p) - Vector3.DistanceSquared(this._at(o), p))) {
      if (q.chunk || (n && Math.random() > 0.8 * k)) continue; n++;
      this._free(q, new Vector3(dir.x * (2 + Math.random() * 5) + (Math.random() - 0.5) * 4, (6 + Math.random() * 7) * Math.sqrt(k), dir.z * (2 + Math.random() * 5) + (Math.random() - 0.5) * 4), 7);
    }
  }
  _at(q) { return Vector3.TransformCoordinates(q.box.c, q.chunk ? q.chunk.matrix() : this.M); }
  _drop(dir) { const q = this.loose.find((o) => !o.chunk && o.name !== "wheel"); if (q) this._free(q, new Vector3(dir.x, 1.6, dir.z).scale(1.1), 2.5); }
  _free(q, v, spin) {
    q.chunk = new Chunk(q.box.c, q.box.h, { from: this.M, bounce: 0.3, grip: 0.6, drag: 0.02 });
    q.chunk.p.y += 0.12; q.chunk.v.copyFrom(v); q.chunk.w.set((Math.random() - 0.5) * 2 * spin, (Math.random() - 0.5) * spin, (Math.random() - 0.5) * 2 * spin); this.awake = true;
  }
  // kind 0: shell, 1: bullet through tin, 2: a scar on armour
  _hole(p, n, size, kind, tri) { this.holes.push({ part: this.parts[this.owner[this.idx[tri]]], p: p.add(n.scale(0.012 + this.holes.length * 0.00015)), n, size, kind, a: Math.random() * 6.3 }); this.newHoles = true; }

  update(dt) {
    if (this.rung > 0) this.rung -= dt;
    if (!this.awake) return false;
    if (this.next && !this.cut) { this.next(); this.next = null; }
    const c = this.c; let moving = false;
    if (this.kind === "armor") {
      const s = this.s, v = Math.hypot(s.vx, s.vz), slow = Math.max(0, v - 5.5 * dt) / (v || 1); // tracks dug into sand stop it quickly
      s.vx *= slow; s.vz *= slow; s.x += s.vx * dt; s.z += s.vz * dt; s.yaw += s.w * dt; s.w *= Math.exp(-dt * 6);
      for (let i = 0, m = Math.ceil(dt / 0.01), d = dt / m; i < m; i++) { s.qx += ((s.tx - s.px) * 95 - s.qx * 5.5) * d; s.qz += ((s.tz - s.pz) * 95 - s.qz * 5.5) * d; s.px += s.qx * d; s.pz += s.qz * d; }
      moving = v > 0.02 || Math.abs(s.qx) + Math.abs(s.qz) + (Math.abs(s.px - s.tx) + Math.abs(s.pz - s.tz)) * 5 > 0.012;
      const foot = c.y - this.h.y, dy = this.patch.at(c.x + s.x, c.z + s.z) - this.patch.at(c.x, c.z);
      this.M = Matrix.Translation(-c.x, -foot, -c.z).multiply(Matrix.RotationY(s.yaw)).multiply(Matrix.RotationX(s.px)).multiply(Matrix.RotationZ(s.pz)).multiply(Matrix.Translation(c.x + s.x, foot + dy, c.z + s.z));
    } else {
      if (!this.car.still) { const k = this.car.step(dt, this.patch.at); if (k > 2 && !(this.thud > 0)) { this.thud = 0.5; this.game.sound?.scrap?.(this.car.p, 1); this.game.weapons?.dustPuff(new Vector3(this.car.p.x, this.patch.at(this.car.p.x, this.car.p.z), this.car.p.z), 0.7); } moving = true; }
      this.thud = Math.max(0, (this.thud || 0) - dt);
      this.M = this.car.matrix();
      if (this.jolt > 0) { this.jolt = Math.max(0, this.jolt - dt * 3); this.jt = (this.jt || 0) + dt; this.M = Matrix.Translation(-c.x, -c.y, -c.z).multiply(Matrix.RotationZ(Math.sin(this.jt * 45) * 0.008 * this.jolt)).multiply(Matrix.Translation(c.x, c.y, c.z)).multiply(this.M); moving = true; }
    }
    this.M.invertToRef(this.inv);
    this.posed.pose(this.body.start, this.body.count, this.M);
    for (const q of this.loose) {
      if (!q.chunk) { this.posed.pose(q.start, q.count, this.M); continue; }
      if (q.chunk.still) continue;
      if (q.chunk.step(dt, this.patch.at) > 2 && !q.rang) { q.rang = true; this.game.sound?.scrap?.(q.chunk.p, 0.4); }
      this.posed.pose(q.start, q.count, q.chunk.matrix()); moving = true;
    }
    if (this.cut) { this.cut = false; this.mesh.updateIndices(this.idx); this.mesh.updateVerticesData("uv", this.uv); }
    this.awake = moving;
    return this.posed.commit();
  }
  dispose() { this.mesh.dispose(false, true); }
}
