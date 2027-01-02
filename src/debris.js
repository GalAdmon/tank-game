// Loose things that get thrown about on the range: cardboard figures, car doors and bonnets, a torn-off net.
// Each prop stays inside one merged mesh (draw calls are tight on a phone); moving a piece rewrites only its own
// vertices, and only while it moves.
import { Matrix, Vector3, Quaternion } from "./babylon.js";

const G = 9.81;

// a mesh whose vertex ranges can be placed one by one. `base` = the untouched shape, in world coordinates
export class Posed {
  constructor(mesh) {
    this.mesh = mesh;
    const pos = mesh.getVerticesData("position"), nor = mesh.getVerticesData("normal");
    this.pos = Float32Array.from(pos); this.nor = Float32Array.from(nor);
    this.livePos = Float32Array.from(pos); this.liveNor = Float32Array.from(nor);
    mesh.setVerticesData("position", this.livePos, true); mesh.setVerticesData("normal", this.liveNor, true);
    this.dirty = false;
  }
  pose(start, count, M) {
    const m = M.m, P = this.pos, N = this.nor, p = this.livePos, n = this.liveNor;
    for (let i = start * 3, e = (start + count) * 3; i < e; i += 3) {
      let x = P[i], y = P[i + 1], z = P[i + 2];
      p[i] = x * m[0] + y * m[4] + z * m[8] + m[12]; p[i + 1] = x * m[1] + y * m[5] + z * m[9] + m[13]; p[i + 2] = x * m[2] + y * m[6] + z * m[10] + m[14];
      x = N[i]; y = N[i + 1]; z = N[i + 2];
      n[i] = x * m[0] + y * m[4] + z * m[8]; n[i + 1] = x * m[1] + y * m[5] + z * m[9]; n[i + 2] = x * m[2] + y * m[6] + z * m[10];
    }
    this.dirty = true;
  }
  // the box round a range, in world coordinates: { c: middle, h: half sizes }
  box(start, count) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = start; i < start + count; i++) for (let k = 0; k < 3; k++) { const v = this.pos[i * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    return { c: new Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2), h: new Vector3((hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2, (hi[2] - lo[2]) / 2) };
  }
  commit() {
    if (!this.dirty) return false;
    this.dirty = false;
    this.mesh.updateVerticesData("position", this.livePos); this.mesh.updateVerticesData("normal", this.liveNor);
    this.mesh.refreshBoundingInfo();
    return true;
  }
}

const CORNERS = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) CORNERS.push(new Vector3(x, y, z));
const r = new Vector3(), rv = new Vector3(), vp = new Vector3(), J = new Vector3(), dq = new Quaternion();

// one rigid piece: a box that flies, bounces off the sand, tumbles and comes to rest on a face
export class Chunk {
  // c: middle of the piece where it stood; h: half sizes. from: matrix it had when it broke loose (or none)
  constructor(c, h, { drag = 0.05, bounce = 0.25, grip = 0.7, flutter = 0, from = null } = {}) {
    this.home = c.clone(); this.h = new Vector3(Math.max(0.03, h.x), Math.max(0.03, h.y), Math.max(0.03, h.z));
    this.p = from ? Vector3.TransformCoordinates(c, from) : c.clone();
    this.q = from ? Quaternion.FromRotationMatrix(from.getRotationMatrix()) : Quaternion.Identity();
    this.v = new Vector3(); this.w = new Vector3();
    this.inertia = (this.h.lengthSquared() * 2) / 9; // per kilo, the same about every axis: near enough for scrap
    const half = [this.h.x, this.h.y, this.h.z], least = Math.min(...half); this.thin = half.indexOf(least);
    this.tall = [0, 1, 2].filter((i) => half[i] > 1.4 * least); this.half = half; // the ways it cannot stay standing
    Object.assign(this, { drag, bounce, grip, flutter }); this.rest = 0; this.still = false; this.landed = 0;
    this.M = new Matrix(); this._R = new Matrix();
  }
  // returns the hardest knock against the ground in this step, m/s
  step(dt, ground) {
    if (this.still) return 0;
    let knock = 0;
    const n = Math.max(1, Math.ceil(dt / 0.012)), d = dt / n;
    for (let s = 0; s < n; s++) {
      this.v.y -= G * d;
      const k = Math.max(0, 1 - this.drag * this.v.length() * d); this.v.scaleInPlace(k); this.w.scaleInPlace(1 - 0.15 * d);
      if (this.flutter && this.p.y > ground(this.p.x, this.p.z) + 0.6) { this.w.x += (Math.random() - 0.5) * this.flutter * d; this.w.z += (Math.random() - 0.5) * this.flutter * d; }
      this.p.addInPlaceFromFloats(this.v.x * d, this.v.y * d, this.v.z * d);
      dq.set(this.w.x * d * 0.5, this.w.y * d * 0.5, this.w.z * d * 0.5, 0); // q' = q + (w q) / 2
      const q = this.q, qx = dq.x * q.w + dq.y * q.z - dq.z * q.y, qy = dq.y * q.w + dq.z * q.x - dq.x * q.z, qz = dq.z * q.w + dq.x * q.y - dq.y * q.x, qw = -dq.x * q.x - dq.y * q.y - dq.z * q.z;
      q.set(q.x + qx, q.y + qy, q.z + qz, q.w + qw); q.normalize();
      q.toRotationMatrix(this._R);
      const g = ground(this.p.x, this.p.z);
      if (this.p.y - g > this.h.length() + 0.3) continue;
      let deep = 0, touch = 0, near = 0;
      for (const c of CORNERS) {
        r.set(c.x * this.h.x, c.y * this.h.y, c.z * this.h.z); Vector3.TransformNormalToRef(r, this._R, rv);
        const pen = ground(this.p.x + rv.x, this.p.z + rv.z) - (this.p.y + rv.y);
        if (pen > -0.025) near++; // it trembles by a hair while lying still: that counts as touching
        if (pen <= 0) continue;
        touch++; deep = Math.max(deep, pen);
        Vector3.CrossToRef(this.w, rv, vp); vp.addInPlace(this.v);
        if (vp.y >= 0) continue;
        knock = Math.max(knock, -vp.y);
        const den = 1 + (rv.x * rv.x + rv.z * rv.z) / this.inertia, e = vp.y < -1.2 ? this.bounce : 0; // unit mass, straight-up push
        const jn = (-(1 + e) * vp.y) / den, side = Math.hypot(vp.x, vp.z), jt = Math.min(this.grip * jn, side / (1 + rv.lengthSquared() / this.inertia));
        J.set(side > 1e-4 ? (-vp.x / side) * jt : 0, jn, side > 1e-4 ? (-vp.z / side) * jt : 0);
        this.v.addInPlace(J); Vector3.CrossToRef(rv, J, vp); this.w.addInPlace(vp.scaleInPlace(1 / this.inertia));
      }
      if (deep) this.p.y += deep * 0.6;
      if (touch) { this.w.scaleInPlace(1 - Math.min(0.5, (near === 2 ? 1 : 4) * d)); // balancing on an edge: let it fall over
        this.v.x *= 1 - 2 * d; this.v.z *= 1 - 2 * d; }
      if (near) for (const i of this.tall) this._topple(i, d);
      const calm = near >= 2 && this.v.lengthSquared() < 0.12 && this.w.lengthSquared() < 0.35;
      this.rest = calm ? this.rest + (near > 2 ? d : d / 5) : 0; // on two corners it may only be balancing on an edge: give it time to roll over
      if (this.rest > 0.35) { this.still = true; break; }
    }
    return knock;
  }
  // A real wreck has no flat end to stand on, and its nose crumples. The box here does, and it used to stay standing on it
  // (Gal's screenshot of the pickup upright on its nose). So a piece standing on a narrow end is tipped over.
  _topple(i, d) {
    const m = this._R.m, up = m[i * 4 + 1]; if (Math.abs(up) < 0.7) return;
    let x = m[this.thin * 4], z = m[this.thin * 4 + 2]; const l = Math.hypot(x, z) || 1; // always over its narrow side
    if ((x * m[i * 4] + z * m[i * 4 + 2]) * up < 0) { x = -x; z = -z; }
    const a = ((1.8 * G) / this.half[i]) * d / l; this.w.x += z * a; this.w.z -= x * a; this.rest = 0;
  }
  matrix() {
    this.q.toRotationMatrix(this._R);
    return Matrix.Translation(-this.home.x, -this.home.y, -this.home.z).multiply(this._R).multiply(Matrix.Translation(this.p.x, this.p.y, this.p.z));
  }
}

// the ground under one prop, measured once on a 1 m grid: loose pieces and shadows ask for it thousands of times
export class Patch {
  constructor(terrain, x, z, half = 26) {
    Object.assign(this, { terrain, half, x0: Math.floor(x - half), z0: Math.floor(z - half) }); this.n = half * 2 + 2;
    this.g = new Float32Array(this.n * this.n);
    for (let j = 0; j < this.n; j++) for (let i = 0; i < this.n; i++) this.g[j * this.n + i] = terrain.heightAt(this.x0 + i, this.z0 + j);
    this.at = this.at.bind(this);
  }
  at(x, z) {
    const fx = x - this.x0, fz = z - this.z0, i = Math.floor(fx), j = Math.floor(fz), n = this.n;
    if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return this.terrain.heightAt(x, z);
    const u = fx - i, v = fz - j, g = this.g, k = j * n + i;
    return (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + n] * (1 - u) + g[k + n + 1] * u) * v;
  }
}
