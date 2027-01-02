// Concrete barriers (Gal 2027-01-02), for any place that needs them: give a list of spots, get a row that stops the tank.
//
//   const row = new Barriers(scene, terrain, game, [{ x, z, yaw }, ...]);   // yaw: 0 = it lies along X. One is 2.75 m long, 0.8 m high
//                                       a fifth argument, "block": square blocks with a lifting loop, 1.25 m each way. "wall": tall walls, 1.83 m long and 3.66 m high. "hedgehog": steel beams welded into a star, 1.35 m high
//                                       a sixth, rails [{ x, z, yaw, half }]: what the tank feels instead, so it slides along a row that stands apart and is not caught on every piece
//   row.ready      a promise: the model has arrived and the row is drawn (row.mesh)
//   row.stop(st)   pushes the tank back out of them, as if it had driven into something that does not move
//   row.dispose()
//
// All of a row is one mesh. The models: see model-tools/barrier. Shells and bullets stop at it, and nothing breaks it.
import { Mesh, VertexData, StandardMaterial, Color3, Vector3, Matrix } from "./babylon.js";
import { open } from "./vehicles.js";

// m. half: half its length; foot, neck: half as thick at the foot and above; step: where it gets thin; high: the concrete itself, without the loop
const KINDS = { barrier: { half: 1.375, foot: 0.3, neck: 0.12, step: 0.36, high: 0.82 }, block: { half: 0.625, foot: 0.625, neck: 0.625, step: 0.6, high: 1.25 }, hedgehog: { half: 0.8, foot: 0.8, neck: 0.3, step: 0.5, high: 1.2 }, wall: { half: 0.915, foot: 0.57, neck: 0.2, step: 0.75, high: 3.66, bow: 0.04 } };
const TANK = { w: 1.9, l: 4 };       // m, half the hull (as in site.js)
const SINK = 0.05;                   // m into the sand

// where the line a-b enters a box round the middle (x +-hx, y y0..y1, z +-hz), as a share of it. null: it does not
function enter(a, d, hx, y0, y1, hz) {
  let t0 = 0, t1 = 1;
  for (const [p, v, lo, hi] of [[a.x, d.x, -hx, hx], [a.y, d.y, y0, y1], [a.z, d.z, -hz, hz]]) {
    if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) return null; continue; }
    const q = (lo - p) / v, r = (hi - p) / v; t0 = Math.max(t0, Math.min(q, r)); t1 = Math.min(t1, Math.max(q, r)); if (t0 > t1) return null;
  }
  return t0;
}

export class Barriers {
  constructor(scene, terrain, game, spots, kind = "barrier", rails = null) {
    Object.assign(this, { scene, terrain, game, kind: KINDS[kind] });
    this.list = spots.map(({ x, z, yaw = 0 }) => ({ x, z, yaw, c: Math.cos(yaw), s: Math.sin(yaw) })); for (const o of this.list) this._stand(o);
    this.rails = rails ? rails.map(({ x, z, yaw, half }) => ({ x, z, half, c: Math.cos(yaw), s: Math.sin(yaw) })) : this.list; // what the tank feels
    const xs = this.list.map((o) => o.x), zs = this.list.map((o) => o.z); this.box = [Math.min(...xs) - 2, Math.max(...xs) + 2, Math.min(...zs) - 2, Math.max(...zs) + 2];
    game.weapons?.targets.push(this);
    this.ready = open(scene, kind).then((f) => { if (this.gone) f.texture.dispose(); else this._build(f.parts[0], f.texture); }).catch((e) => console.error("the barriers did not load", e));
  }
  // on the ground as it is now: it leans with it along its length (a tall wall hardly), and goes down until no part of its foot hangs in the air
  _stand(o) {
    const { half: HALF, foot: FOOT, bow = 0.3 } = this.kind, { x, z, c, s } = o, h = (k, w = 0) => this.terrain.heightAt(x + c * k + s * w, z - s * k + c * w), lean = Math.max(-bow, Math.min(bow, Math.atan2(h(HALF * 0.8) - h(-HALF * 0.8), HALF * 1.6)));
    let y = Infinity; for (const k of [-HALF, -HALF / 2, 0, HALF / 2, HALF]) for (const w of [-FOOT, 0, FOOT]) y = Math.min(y, h(k, w) - k * Math.tan(lean));
    o.g = h(0); o.M = Matrix.RotationYawPitchRoll(o.yaw, 0, lean).multiply(Matrix.Translation(x, y - SINK, z)); o.back = Matrix.Invert(o.M);
  }
  // The ground can change under them: heaps come and go, a road is worn in. Looks at one a frame -> true: they have all been stood up afresh
  settle() {
    const o = this.list[this.look = ((this.look ?? -1) + 1) % this.list.length]; if (!this.mesh || Math.abs(this.terrain.heightAt(o.x, o.z) - o.g) < 0.02) return false;
    for (const q of this.list) this._stand(q); const { pos, nor } = this._shape(); this.mesh.updateVerticesData("position", new Float32Array(pos)); this.mesh.updateVerticesData("normal", new Float32Array(nor)); this.mesh.refreshBoundingInfo(); return true;
  }
  _shape() {
    const p = this.part, pos = [], nor = [], v = new Vector3();
    this.list.forEach((o, i) => { const turn = (i * 7) % 3 === 1 ? -1 : 1; // some lie the other way round
      for (let k = 0; k < p.pos.length; k += 3) {
        Vector3.TransformCoordinatesFromFloatsToRef(p.pos[k] * turn, p.pos[k + 1], p.pos[k + 2] * turn, o.M, v); pos.push(v.x, v.y, v.z);
        Vector3.TransformNormalFromFloatsToRef(p.nor[k] * turn, p.nor[k + 1], p.nor[k + 2] * turn, o.M, v); nor.push(v.x, v.y, v.z);
      } }); return { pos, nor };
  }
  _build(p, texture) {
    this.part = p; const { pos, nor } = this._shape(), uv = [], col = [], idx = [], n = p.pos.length / 3;
    this.list.forEach((o, i) => {
      const tone = 0.93 + 0.1 * Math.abs(Math.sin(i * 12.9898 + 1)); for (let k = 0; k < n; k++) col.push(tone, tone, tone * 0.99, 1); // no two are quite the same grey
      for (const q of p.uv) uv.push(q); for (const q of p.idx) idx.push(q + i * n);
    });
    const m = this.mesh = new Mesh("barriers", this.scene), d = new VertexData(); d.positions = pos; d.normals = nor; d.uvs = uv; d.colors = col; d.indices = idx; d.applyToMesh(m, true);
    const a = m.material = new StandardMaterial("barrierMat", this.scene); a.diffuseTexture = texture; texture.anisotropicFilteringLevel = 4; a.specularColor = new Color3(0.05, 0.048, 0.042); a.specularPower = 20; a.emissiveColor = new Color3(0.17, 0.155, 0.13); a.backFaceCulling = false; a.twoSidedLighting = true;
    m.isPickable = false; m.receiveShadows = true;
  }

  // ---------- rounds
  hitTest(a, b) {
    const B = this.box; if (Math.max(a.x, b.x) < B[0] || Math.min(a.x, b.x) > B[1] || Math.max(a.z, b.z) < B[2] || Math.min(a.z, b.z) > B[3]) return null;
    const { half: HALF, foot: FOOT, neck: NECK, step: STEP, high: HIGH } = this.kind; let best = null; for (const o of this.list) {
      const p = Vector3.TransformCoordinates(a, o.back), d = Vector3.TransformCoordinates(b, o.back).subtractInPlace(p);
      for (const [y, hz] of [[STEP, FOOT], [HIGH, NECK]]) { const t = enter(p, d, HALF, 0, y, hz); if (t !== null && (best === null || t < best)) best = t; }
    }
    return best === null ? null : Vector3.Lerp(a, b, best);
  }
  onHit(p, big) { if (!big) { this.game.weapons.dustPuff(p, 0.35); this.game.sound?.impact?.(p, false); } } // (a shell bursts on it: weapons.js)

  // ---------- the tank: two rectangles on the ground, pushed apart the shortest way
  _touch(st, o) { // how deep the hull is in this one, and which way is out. null: clear of it
    const s = Math.sin(st.heading), c = Math.cos(st.heading), dx = st.pos.x - o.x, dz = st.pos.z - o.z; const { half, foot: FOOT } = this.kind, HALF = o.half ?? half, far = HALF + 5.1; if (dx * dx + dz * dz > far * far) return null;
    let least = Infinity, nx = 0, nz = 0; // the hull's length is (s, c) and its width (c, -s); the barrier's length is (o.c, -o.s) and its thickness (o.s, o.c)
    for (const [ax, az] of [[s, c], [c, -s], [o.c, -o.s], [o.s, o.c]]) {
      const d = dx * ax + dz * az, reach = TANK.l * Math.abs(s * ax + c * az) + TANK.w * Math.abs(c * ax - s * az) + HALF * Math.abs(o.c * ax - o.s * az) + FOOT * Math.abs(o.s * ax + o.c * az), deep = reach - Math.abs(d);
      if (deep <= 0) return null; if (deep < least) { least = deep; const k = d < 0 ? -1 : 1; nx = ax * k; nz = az * k; }
    }
    return { least, nx, nz };
  }
  stop(st, dt = 1 / 60) {
    const B = this.box, r = 4.5; if (this.gone || st.pos.x < B[0] - r || st.pos.x > B[1] + r || st.pos.z < B[2] - r || st.pos.z > B[3] + r) { this.free = null; return false; }
    const s = Math.sin(st.heading), c = Math.cos(st.heading), from = st.speed; let hit = false;
    for (let round = 0; round < 2; round++) for (const o of this.rails) {
      const t = this._touch(st, o); if (!t) continue; const { least, nx, nz } = t;
      st.pos.x += nx * least; st.pos.z += nz * least; hit = true;
      const into = -(s * nx + c * nz) * st.speed, share = into / Math.abs(st.speed || 1);
      if (this.rails !== this.list && into > 0 && share < 0.8) { // at a slant along a smooth wall: it scrapes along and the wall turns it, rather than holding it fast
        const way = Math.sign(st.speed), k = Math.sign((s * -nz + c * nx) * way), e = Math.atan2(-nz * k * way, nx * k * way) - st.heading, by = Math.max(-dt, Math.min(dt, Math.atan2(Math.sin(e), Math.cos(e)))) * 0.9;
        st.heading += by; if (this.game.view) this.game.view.yaw += by; st.speed *= Math.exp(-share * 1.5 * dt);
      } else if (into > 0) st.speed *= 1 - Math.min(1, into / Math.abs(st.speed)); // what is left is the part along it
    }
    // in a gap too narrow for it two barriers push it opposite ways, and it would work its way through: back to where it last stood clear of both
    if (hit && this.rails.some((o) => (this._touch(st, o)?.least || 0) > 0.01)) {
      const f = this.free; if (f && Math.hypot(f.x - st.pos.x, f.z - st.pos.z) < 3) { st.pos.x = f.x; st.pos.z = f.z; if (this.game.view) this.game.view.yaw += f.heading - st.heading; st.heading = f.heading; st.turn = 0; st.speed = 0; }
    } else this.free = { x: st.pos.x, z: st.pos.z, heading: st.heading };
    const lost = Math.abs(from) - Math.abs(st.speed);
    if (hit && lost > 2.5) { this.game.sound?.ram?.(Math.min(0.8, lost * 0.07)); this.game.weapons.shake = Math.max(this.game.weapons.shake, Math.min(0.6, lost * 0.05)); this.game.haptic?.(0.5); }
    return hit;
  }

  dispose() { this.gone = true; const l = this.game.weapons?.targets, i = l ? l.indexOf(this) : -1; if (i >= 0) l.splice(i, 1); this.mesh?.dispose(false, true); this.mesh = null; }
}
