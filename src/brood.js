// The young: a brood of small camel spiders (about 1.5 m, waist-high next to the tank) that boils up out of the sand
// after a giant one has died. They can't hurt the tank much one by one; they swarm it, climb on and jam the turret.
// They are here so every ability has a job: the machine gun picks them off far out, mortar and cannon break up a
// bunch, the tracks crush those in front, and a sharp turret swing throws off the ones already on the roof.
//
// Light enough for a phone: all of them are instances of one mesh (one draw call), and the legs are moved by the
// graphics chip (a small addition to the material), not by bones.
import { Vector3, Color3, Color4, Matrix, Quaternion, Mesh, VertexData, StandardMaterial, MaterialPluginBase, MeshBuilder, DynamicTexture, ParticleSystem, Ray } from "@babylonjs/core";
import { inYard, inCompound, YARD } from "./berms.js";
import { smokeBetween } from "./spider.js";
import { Q } from "./quality.js";

const MAX = 14, G = 9.81, RUN = 8.5;
const LOST = 105; // m: past this the haze hides them and they have been outrun
const HOLD = 0.09; // how much each one on the tank slows the turret
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// legs swing in the vertex shader. leg = (phase, how far out along the leg, side); bug = (gait clock, effort, curled up, -)
class LegsPlugin extends MaterialPluginBase {
  constructor(m) { super(m, "BroodLegs", 210, { BROODLEGS: false }); this._enable(true); }
  prepareDefines(d) { d.BROODLEGS = true; }
  getClassName() { return "LegsPlugin"; }
  getAttributes(a) { a.push("leg", "bug"); }
  getCustomCode(type) {
    if (type !== "vertex") return null;
    return {
      CUSTOM_VERTEX_DEFINITIONS: "attribute vec3 leg;\nattribute vec4 bug;\n",
      CUSTOM_VERTEX_UPDATE_POSITION: `
        float lw = leg.y; float lp = bug.x + leg.x * 6.2832;
        positionUpdated.z += sin(lp) * lw * 0.34 * bug.y;
        positionUpdated.y += max(0.0, cos(lp)) * lw * 0.26 * bug.y;
        positionUpdated.x = mix(positionUpdated.x, leg.z * 0.16, lw * bug.z * 0.8);
        positionUpdated.y = mix(positionUpdated.y, -0.30, lw * bug.z * 0.55);`,
    };
  }
}

// one young solifuge, standing on y = 0, facing +Z, body about 1.1 m plus legs. The colours of the giant, paler.
function buildMesh(scene) {
  const P = [], C = [], I = [], L = [];
  const v = (x, y, z, c, leg = [0, 0, 0]) => { P.push(x, y, z); C.push(c[0], c[1], c[2], 1); L.push(...leg); return P.length / 3 - 1; };
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const SAND = [0.9, 0.78, 0.56], PALE = [0.97, 0.88, 0.7], HEAD = [0.84, 0.62, 0.37], ABD = [0.55, 0.48, 0.41], SIDE = [0.84, 0.74, 0.58], DARK = [0.2, 0.09, 0.05];
  const DUST = [0.86, 0.78, 0.63], HAIR = [0.34, 0.24, 0.14], hairs = [];
  // poodra settles on whatever faces up, in uneven patches
  const dusty = (c, up, x, z) => mix(c, DUST, clamp(up * 0.55 + 0.25 * Math.sin(x * 31 + z * 17) * Math.cos(z * 23 - x * 11), 0, 0.7));
  // a bristle: one thin sliver, seen from both sides
  const hair = (at, dir, len, w = 0.007, lg = [0, 0, 0]) => {
    const px = Math.abs(dir[2]) > 0.7 ? [w, 0, 0] : [0, 0, w], a = v(at[0] - px[0], at[1], at[2] - px[2], HAIR, lg), b = v(at[0] + px[0], at[1], at[2] + px[2], HAIR, lg);
    const t = v(at[0] + dir[0] * len, at[1] + dir[1] * len, at[2] + dir[2] * len, mix(HAIR, PALE, 0.5), lg);
    I.push(a, b, t, a, t, b); hairs.push([a, dir], [b, dir], [t, dir]);
  };
  let seed = 7; const rs = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); // same coat every time
  const blob = (c, r, nu, nv, col) => {
    const base = P.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const th = (i / nu) * Math.PI * 2, ph = (j / nv) * Math.PI, n = [Math.cos(th) * Math.sin(ph), Math.sin(th) * Math.sin(ph), -Math.cos(ph)];
      v(c[0] + n[0] * r[0], c[1] + n[1] * r[1], c[2] + n[2] * r[2], r[1] > 0.05 ? dusty(col(n, j / nv), n[1], n[0] + c[0], n[2] + c[2]) : col(n, j / nv));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, d = a + nu + 1; I.push(a, d, b, b, d, d + 1); }
  };
  blob([0, 0.36, -0.42], [0.2, 0.17, 0.4], 10, 12, (n, t) => mix(mix(SIDE, ABD, clamp(n[1] * 1.5 + 0.3, 0, 1)), [0.32, 0.27, 0.23], Math.pow(0.5 - 0.5 * Math.cos(t * Math.PI * 2 * 6.5), 6) * 0.7)); // ringed abdomen
  blob([0, 0.36, 0.05], [0.16, 0.12, 0.2], 8, 6, () => HEAD);
  blob([0, 0.4, 0.25], [0.19, 0.15, 0.17], 9, 7, (n) => mix(HEAD, [0.6, 0.4, 0.22], clamp(-n[1], 0, 1)));
  for (const s of [-1, 1]) {
    blob([s * 0.035, 0.535, 0.34], [0.03, 0.03, 0.03], 5, 4, () => [0.02, 0.02, 0.02]); // eyes
    blob([s * 0.085, 0.37, 0.5], [0.08, 0.1, 0.2], 7, 7, (n, t) => mix(PALE, DARK, clamp((t - 0.72) / 0.28, 0, 1))); // jaws, dark at the tips
  }
  const coat = (c, r, n, len, back) => { for (let i = 0; i < n; i++) { // hair standing off the body, swept back
    const th = rs() * Math.PI * 1.5 - Math.PI * 0.25, z = rs() * 1.8 - 0.9, q = Math.sqrt(1 - z * z), d = [Math.cos(th) * q, Math.sin(th) * q, z];
    const at = d.map((x, k) => c[k] + x * r[k] * 0.98), dir = [d[0], d[1] + 0.2, d[2] - back], l = Math.hypot(...dir); hair(at, dir.map((x) => x / l), len * (0.6 + rs() * 0.8)); } };
  coat([0, 0.36, -0.42], [0.2, 0.17, 0.4], 70, 0.11, 0.7); coat([0, 0.38, 0.12], [0.17, 0.14, 0.24], 30, 0.09, 0.3);
  // legs: a bent tube, hip -> knee -> foot. phase gives the alternating gait
  const leg = (hip, knee, foot, r, phase, side, move) => {
    const pts = [hip, knee, foot], N = 5, rows = [];
    for (let k = 0; k <= 4; k++) {
      const u = k / 4, a = u < 0.5 ? pts[0] : pts[1], b = u < 0.5 ? pts[1] : pts[2], t = u < 0.5 ? u * 2 : (u - 0.5) * 2;
      const c = [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t), rr = r * (1 - 0.65 * u), row = [];
      for (let i = 0; i <= N; i++) { const th = (i / N) * Math.PI * 2; row.push(v(c[0], c[1] + Math.cos(th) * rr, c[2] + Math.sin(th) * rr * 1.1, dusty(mix(mix(SAND, PALE, u), [0.5, 0.34, 0.18], Math.max(0, 1 - Math.abs(u - 0.5) * 7) * 0.5), Math.cos(th) * 0.8, c[0], c[2]), [phase, u * move, side])); }
      rows.push(row);
    }
    for (let i = 0; i < 14; i++) { // long bristles standing out from the legs, as on the mother
      const u = 0.12 + rs() * 0.8, a = u < 0.5 ? hip : knee, b = u < 0.5 ? knee : foot, t = u < 0.5 ? u * 2 : (u - 0.5) * 2, th = rs() * Math.PI * 2;
      const at = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t), dir = [side * 0.35, Math.cos(th), Math.sin(th)], l = Math.hypot(...dir); hair(at, dir.map((x) => x / l), 0.09 + rs() * 0.09, 0.006, [phase, u * move, side]);
    }
    for (let k = 0; k < 4; k++) for (let i = 0; i < N; i++) { const a = rows[k][i], b = rows[k][i + 1], c = rows[k + 1][i], d = rows[k + 1][i + 1]; I.push(a, c, b, b, c, d); }
  };
  for (const s of [-1, 1]) {
    leg([s * 0.12, 0.38, 0.3], [s * 0.3, 0.52, 0.62], [s * 0.22, 0.2, 0.98], 0.045, s * 0.2, s, 0.45); // pedipalps, held out in front
    [[0.16, 0.62, 0.52], [0.04, 0.78, 0.12], [-0.06, 0.74, -0.42], [-0.12, 0.6, -0.86]].forEach(([hz, kx, fz], i) =>
      leg([s * 0.12, 0.36, hz], [s * kx * 0.62, 0.62, (hz + fz) / 2], [s * kx, 0.0, fz], 0.038, ((i % 2) ^ (s > 0 ? 1 : 0)) * 0.5 + i * 0.06, s, 1));
  }
  const N = []; VertexData.ComputeNormals(P, I, N);
  for (const [i, d] of hairs) { N[i * 3] = d[0] * 0.5; N[i * 3 + 1] = 0.8; N[i * 3 + 2] = d[2] * 0.5; }
  const m = new Mesh("brood", scene), vd = new VertexData(); vd.positions = P; vd.indices = I; vd.normals = N; vd.colors = C; vd.applyToMesh(m);
  m.setVerticesData("leg", L, false, 3);
  return m;
}

export class Brood {
  constructor(scene, terrain, tank, weapons, game) {
    Object.assign(this, { scene, terrain, tank, weapons, game });
    this.list = []; this.waves = 0; this.wait = null; this.kills = 0; this.spinSum = 0; this.hullSum = 0; this.prevTurret = null; this.sq = 0;
    const m = this.mesh = buildMesh(scene), mat = new StandardMaterial("broodMat", scene);
    mat.specularColor = new Color3(0.12, 0.11, 0.1); mat.specularPower = 24; mat.backFaceCulling = false; new LegsPlugin(mat);
    m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true;
    this.mb = new Float32Array(16 * MAX * 2); this.bb = new Float32Array(4 * MAX * 2);
    m.thinInstanceSetBuffer("matrix", this.mb, 16, false); m.thinInstanceSetBuffer("bug", this.bb, 4, false);
    // soft shadows on the sand under all of them: one more draw call
    const tex = new DynamicTexture("broodBlob", { width: 32, height: 32 }, scene, false), c = tex.getContext(), gr = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, "rgba(0,0,0,0.55)"); gr.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = gr; c.fillRect(0, 0, 32, 32); tex.update(); tex.hasAlpha = true;
    const bm = new StandardMaterial("broodBlobMat", scene); bm.diffuseTexture = tex; bm.opacityTexture = tex; bm.disableLighting = true; bm.emissiveColor = new Color3(0.25, 0.22, 0.18); bm.zOffset = -2;
    this.blob = MeshBuilder.CreateGround("broodBlob", { width: 1.7, height: 2.1 }, scene); this.blob.material = bm; this.blob.isPickable = false; this.blob.alwaysSelectAsActiveMesh = true;
    this.sb = new Float32Array(16 * MAX * 2); this.blob.thinInstanceSetBuffer("matrix", this.sb, 16, false);
    const o = this.one = buildMesh(scene), flat = new StandardMaterial("broodOutline", scene);
    flat.disableLighting = true; flat.emissiveColor = Color3.White(); flat.fogEnabled = false; flat.backFaceCulling = false; new LegsPlugin(flat);
    o.material = flat; o.isPickable = false; o.alwaysSelectAsActiveMesh = true; o.layerMask = 0; // never on the screen itself
    this.oneM = new Float32Array(16); this.oneB = new Float32Array(4); o.thinInstanceSetBuffer("matrix", this.oneM, 16, false); o.thinInstanceSetBuffer("bug", this.oneB, 4, false);
    flat.forceCompilation(o, undefined, { useInstances: true });
    this._show(0);
    const sp = this.splat = new ParticleSystem("broodSplat", 260, scene); // pale body fluid, as the giant's
    sp.particleTexture = weapons.puff; sp.emitter = new Vector3(0, -100, 0); sp.color1 = new Color4(0.75, 0.72, 0.42, 1); sp.color2 = new Color4(0.55, 0.5, 0.3, 1); sp.colorDead = new Color4(0.5, 0.45, 0.3, 0);
    sp.minSize = 0.07; sp.maxSize = 0.26; sp.minLifeTime = 0.3; sp.maxLifeTime = 0.8; sp.direction1 = new Vector3(-3, 1, -3); sp.direction2 = new Vector3(3, 5, 3); sp.minEmitPower = 0.6; sp.maxEmitPower = 1.4;
    sp.gravity = new Vector3(0, -G, 0); sp.blendMode = ParticleSystem.BLENDMODE_STANDARD; sp.emitRate = 0; sp.start();
    this._slots();
  }

  // a single one of them, standing exactly as it is drawn now: for the red outline (foe.js)
  outline(x) {
    this.oneM.set(this.mb.subarray(x.i * 16, x.i * 16 + 16)); this.oneB.set(this.bb.subarray(x.i * 4, x.i * 4 + 4));
    this.one.thinInstanceBufferUpdated("matrix"); this.one.thinInstanceBufferUpdated("bug");
    return this.one;
  }

  _show(n) { for (const x of [this.mesh, this.blob]) { x.thinInstanceCount = n; x.setEnabled(n > 0); } }

  // places on the tank they can cling to: measured once on the real model, by looking straight down on it
  _slots() {
    const meshes = new Set(this.tank.root.getChildMeshes().filter((m) => m.getTotalVertices() > 200 && m.isEnabled() && /^Object_|^barrel$/.test(m.name)));
    const st = this.game.state, base = this.tank.root.position;
    const top = (node, x, z) => {
      node.computeWorldMatrix(true);
      const w = Vector3.TransformCoordinates(new Vector3(x, 0, z), node.getWorldMatrix());
      const hit = this.scene.pickWithRay(new Ray(new Vector3(w.x, base.y + 6, w.z), new Vector3(0, -1, 0), 8), (m) => meshes.has(m));
      if (!hit?.pickedPoint) return null;
      const inv = node.getWorldMatrix().clone().invert(), p = Vector3.TransformCoordinates(hit.pickedPoint, inv);
      return p;
    };
    this.slots = [];
    for (const [x, z] of [[0.7, 0.35], [-0.75, 0.75], [0.35, 1.25], [0.75, -1.9], [-0.1, -2.1], [-0.95, -1.9], [0.1, -0.7]]) { const p = top(this.tank.turret, x, z); if (p) this.slots.push({ node: this.tank.turret, turret: true, p, yaw: rnd(-3, 3) }); }
    for (const [x, z] of [[1.0, 3.3], [-1.1, 3.1], [1.2, -3.5], [-1.1, -3.6]]) { const p = top(this.tank.root, x, z); if (p) this.slots.push({ node: this.tank.root, turret: false, p, yaw: rnd(-3, 3) }); }
    // the goo needs to know how high the turret roof is at any point: a coarse table of the same measurement
    const N = 8, tab = []; for (let i = 0; i <= N; i++) { tab.push([]); for (let j = 0; j <= N; j++) tab[i].push(top(this.tank.turret, -1.5 + (3 * i) / N, -2 + (3.3 * j) / N)?.y ?? 0.95); }
    this.game.roofAt = (x, z) => tab[clamp(Math.round(((x + 1.5) / 3) * N), 0, N)][clamp(Math.round(((z + 2) / 3.3) * N), 0, N)];
  }

  get alive() { return this.list.filter((b) => !["dead", "flat"].includes(b.mode)); }
  get riders() { let n = 0; for (const b of this.list) if (b.mode === "on") n++; return n; }
  // the drag on the turret (1 = free)
  get turretDrag() { return Math.max(0.35, 1 - this.riders * HOLD); }

  // a brood breaks out of the sand, in a loose bunch ahead of the tank
  spawn(n = 6 + this.waves * 2, dist = rnd(48, 62), yaw = null) {
    const st = this.game.state; n = Math.min(MAX, n);
    const a = yaw ?? st.heading + st.turretYaw + rnd(-0.7, 0.7);
    let cx = st.pos.x + Math.sin(a) * dist, cz = st.pos.z + Math.cos(a) * dist;
    if (inCompound(cx, cz, 14)) { cx = 2 * st.pos.x - cx; cz = 2 * st.pos.z - cz; if (inCompound(cx, cz, 14)) return false; }
    const live = this.list.filter((b) => !["dead", "flat"].includes(b.mode)); // whoever is still alive fights on
    n = Math.min(n, MAX - live.length); if (n <= 0) return true;
    this.list = live.concat(this.list.filter((b) => !live.includes(b)).slice(-MAX)); // old bodies stay a while
    for (let i = 0; i < n; i++) {
      const r = rnd(0, 7), t = rnd(0, 6.28), x = cx + Math.cos(t) * r, z = cz + Math.sin(t) * r;
      this.list.push({ p: new Vector3(x, this.terrain.heightAt(x, z) - 0.9, z), v: new Vector3(), yaw: a + Math.PI + rnd(-0.6, 0.6), size: rnd(0.95, 1.35), mode: "dig", t: -i * 0.12, gait: rnd(0, 6), effort: 0, curl: 0, seed: rnd(0, 100), tumble: 0, flat: 1, seen: true });
    }
    this.waves++; this.goal = new Vector3(st.pos.x, 0, st.pos.z);
    this.weapons.dustPuff(new Vector3(cx, this.terrain.heightAt(cx, cz) + 0.2, cz), 2);
    this.game.sound?.sand?.(new Vector3(cx, 0, cz), 1); this.game.sound?.heave?.(new Vector3(cx, 0, cz), 0.6); this.game.sound?.broodCry?.(new Vector3(cx, 0, cz), 0.9);
    this.game.learn?.on("brood");
    return true;
  }

  // Left behind in the haze by a tank that just drives off: they burrow, and come up again together ahead of it.
  // Twice at most, then they have lost it for good.
  _cutOff(x) {
    const st = this.game.state;
    if ((x.hops || 0) >= 2) { x.mode = "dead"; x.t = 99; return; }
    if (!this.trap || this.trap.until < performance.now()) {
      const a = st.heading + (st.speed < -1 ? Math.PI : 0) + rnd(-0.3, 0.3), r = 46 + Math.abs(st.speed) * 1.5;
      this.trap = { x: st.pos.x + Math.sin(a) * r, z: st.pos.z + Math.cos(a) * r, n: 0, until: performance.now() + 700 };
      if (inCompound(this.trap.x, this.trap.z, 14)) { this.trap = null; return; }
      const at = new Vector3(this.trap.x, this.terrain.heightAt(this.trap.x, this.trap.z) + 0.2, this.trap.z);
      this.weapons.dustPuff(at, 1.4); this.game.sound?.sand?.(at, 0.8);
    }
    const r = rnd(0, 6), t = rnd(0, 6.28);
    x.p.set(this.trap.x + Math.cos(t) * r, 0, this.trap.z + Math.sin(t) * r); x.p.y = this.terrain.heightAt(x.p.x, x.p.z) - 0.9;
    x.yaw = Math.atan2(st.pos.x - x.p.x, st.pos.z - x.p.z); x.mode = "dig"; x.t = -0.12 * this.trap.n++; x.puffed = false; x.sp = 0; x.hops = (x.hops || 0) + 1;
  }

  // ---- the weapons' questions
  hitTest(a, b) {
    if (!this.mesh.isEnabled()) return null;
    const d = b.subtract(a), L = d.length(); if (L < 1e-6) return null;
    const dir = d.scale(1 / L); let bt = Infinity; this._hit = null;
    for (const x of this.list) {
      if (["dead", "flat", "on"].includes(x.mode)) continue; // no shooting at your own roof
      const r = 0.62 * x.size, cx = x.p.x - a.x, cy = x.p.y + 0.4 * x.size - a.y, cz = x.p.z - a.z, tc = cx * dir.x + cy * dir.y + cz * dir.z;
      if (tc < 0 || tc > L + r) continue;
      const d2 = cx * cx + cy * cy + cz * cz - tc * tc; if (d2 > r * r) continue;
      if (tc < bt) { bt = tc; this._hit = x; }
    }
    return this._hit ? a.add(dir.scale(Math.min(bt, L))) : null;
  }
  onHit(p, big, v) { if (this._hit) { this.game.hitMark?.(big); this._kill(this._hit, v ? v.normalizeToNew().scale(big ? 9 : 3) : null); this._hit = null; if (big) this.blast(p, 7); } }
  onBlast(p, v, o) { if (this.blast(p, o?.radius ?? 8)) this.game.hitMark?.(true); }

  // everything within r of p dies near the middle, or is thrown and stunned further out. Returns how many were caught
  blast(p, r) {
    let n = 0;
    for (const x of this.list) {
      if (["dead", "flat"].includes(x.mode)) continue;
      const away = x.p.subtract(p), d = away.length(); if (d > r) continue;
      away.y = 0; away.normalize(); n++;
      const push = away.scale(4 + 8 * (1 - d / r)).add(new Vector3(0, 4 + 5 * (1 - d / r), 0));
      if (d < r * 0.75 && x.mode !== "on") this._kill(x, push); else this._throw(x, push);
    }
    return n;
  }

  // the main gun's blast clears whatever stands in front of the muzzle
  muzzle(m, dir) {
    for (const x of this.list) {
      if (["dead", "flat"].includes(x.mode)) continue;
      const to = x.p.subtract(m), d = to.length(), f = Vector3.Dot(to, dir) / Math.max(d, 0.01);
      if (d < 5 || (d < 13 && f > 0.75)) this._throw(x, dir.scale(9).add(to.scale(4 / Math.max(d, 1))).add(new Vector3(0, 4, 0)));
    }
  }

  _kill(x, push) {
    x.mode = "dead"; x.t = 0; this.kills++;
    x.v.set(push?.x || 0, Math.max(2.5, push?.y || 0), push?.z || 0); x.air = true;
    this.splat.emitter = x.p.add(new Vector3(0, 0.4, 0)); this.splat.manualEmitCount = Math.max(0, this.splat.manualEmitCount) + 14;
    this.game.sound?.broodDie?.(x.p);
  }
  _throw(x, push) { x.mode = "fly"; x.t = 0; x.v.copyFrom(push); x.slot = null; }
  _flatten(x) {
    x.mode = "flat"; x.t = 0; x.v.set(0, 0, 0); this.kills++; x.yaw = this.game.state.heading + rnd(-0.5, 0.5);
    this.splat.emitter = x.p.add(new Vector3(0, 0.2, 0)); this.splat.manualEmitCount = Math.max(0, this.splat.manualEmitCount) + 24;
    this.game.sound?.splat?.(x.p, 0.7); this.game.hitMark?.(false);
    this.weapons.shake = Math.max(this.weapons.shake, 0.1); this.game.learn?.on("squashed");
  }

  // shake off riders: turret swing for those on the turret, hard hull turning for those on the hull
  _shed(dt) {
    const st = this.game.state;
    const sp = this.prevTurret === null ? 0 : wrap(st.turretYaw - this.prevTurret); this.prevTurret = st.turretYaw;
    // how far it has swung lately in one direction (rad); it leaks away, so only a real swing counts
    const leak = Math.exp(-dt * 0.3); // slow enough that even a turret weighed down by many riders gets there
    this.spinSum = (Math.sign(sp) === Math.sign(this.spinSum) || Math.abs(sp) < 1e-5 ? this.spinSum : 0) * leak + sp;
    this.hullSum = (Math.sign(st.turn) === Math.sign(this.hullSum) || !st.turn ? this.hullSum : 0) * leak + st.turn * dt;
    const out = (x, w) => {
      const c = st.pos, dx = x.p.x - c.x, dz = x.p.z - c.z, L = Math.hypot(dx, dz) || 1;
      this._throw(x, new Vector3((dx / L) * rnd(4, 6) + (dz / L) * 4 * Math.sign(w), rnd(2.5, 4), (dz / L) * rnd(4, 6) - (dx / L) * 4 * Math.sign(w)));
    };
    let n = 0;
    for (const x of this.list) {
      if (x.mode !== "on" || x.t < 0.3) continue;
      // either swing throws them; the ones on the hull hold on better against the turret's
      const T = this.spinSum * (x.slot.turret ? 1 : 0.7), H = this.hullSum, w = Math.abs(T) > Math.abs(H) ? T : H;
      if (Math.abs(w) > x.grip) { out(x, w); n++; }
    }
    if (n) { this.game.sound?.swing?.(0.35); this.game.learn?.on("shaken"); }
  }

  update(dt) {
    const st = this.game.state, game = this.game;
    if (document.body.classList.contains("lobby")) return;
    // when: some seconds after a giant one has died (never with the tank inside a compound)
    if (this.wait !== null && !inCompound(st.pos.x, st.pos.z) && (this.wait -= dt) <= 0) { this.wait = this.spawn() ? null : 4; }
    if (!this.list.length) { if (this.mesh.isEnabled()) this._show(0); return; }
    this._shed(dt);
    const c = Math.cos(st.heading), s = Math.sin(st.heading), tankMoves = Math.abs(st.speed) > 1.2 || Math.abs(st.turn) > 0.35, safe = inYard(st.pos.x, st.pos.z, 6);
    const free = this.slots.filter((o) => !this.list.some((x) => x.slot === o));
    let near = null, nearD = 1e9;
    for (const x of this.list) {
      x.t += dt;
      const gy = this.terrain.heightAt(x.p.x, x.p.z), dx = st.pos.x - x.p.x, dz = st.pos.z - x.p.z, dist = Math.hypot(dx, dz);
      const lx = -dx * c + dz * s, lz = -dx * s - dz * c; // in the hull's frame
      const under = Math.abs(lx) < 1.95 && Math.abs(lz) < 3.9;
      switch (x.mode) {
        case "dig": { // out of the sand, one after the other
          const k = clamp(x.t / 0.7, 0, 1); x.p.y = gy - 0.9 * (1 - k); x.effort = 1.2; x.gait += dt * 22; x.pitch = -0.7 * (1 - k);
          if (x.t > 0 && !x.puffed) { x.puffed = true; if (Math.random() < 0.4) this.weapons.dustPuff(x.p.add(new Vector3(0, 0.9, 0)), 0.3); }
          if (k >= 1) { x.mode = "run"; x.t = 0; x.pitch = 0; }
          break;
        }
        case "run": {
          if (Math.floor(x.t * 4) !== Math.floor((x.t - dt) * 4)) x.seen = !smokeBetween(this.weapons, x.p, st.pos); // look 4 times a second
          if (x.seen) this.goal.set(st.pos.x, 0, st.pos.z);
          let gx = this.goal.x - x.p.x, gz = this.goal.z - x.p.z; const gd = Math.hypot(gx, gz) || 1;
          // runs in darting curves; blinded by smoke it scurries about where it last saw the tank
          let yaw = Math.atan2(gx, gz) + Math.sin(x.t * 1.7 + x.seed) * (gd > 10 ? 0.55 : 0.15);
          if (!x.seen && gd < 14) yaw = x.yaw + Math.sin(x.t * 2 + x.seed) * 2;
          if (safe) yaw = Math.atan2(x.p.x - (YARD.x0 + YARD.x1) / 2, x.p.z - (YARD.z0 + YARD.z1) / 2); // compounds are safe ground: it turns back
          const stop = Math.sin(x.t * 0.9 + x.seed * 3) > 0.93 && gd > 12; // the sudden stops of the real animal
          for (const o of this.list) if (o !== x && o.mode === "run") { const ax = x.p.x - o.p.x, az = x.p.z - o.p.z, ad = ax * ax + az * az; if (ad < 2.2 && ad > 1e-4) { x.p.x += ax * dt * 2; x.p.z += az * dt * 2; } }
          x.yaw = wrap(x.yaw + clamp(wrap(yaw - x.yaw), -7 * dt, 7 * dt));
          const want = stop ? 0 : RUN * (0.85 + 0.3 * Math.sin(x.seed)) * (x.seen ? 1 : 0.6);
          x.sp = (x.sp || 0) + (want - (x.sp || 0)) * (1 - Math.exp(-dt * 8));
          x.p.x += Math.sin(x.yaw) * x.sp * dt; x.p.z += Math.cos(x.yaw) * x.sp * dt; x.p.y = this.terrain.heightAt(x.p.x, x.p.z);
          x.effort = clamp(x.sp / 6, 0, 1); x.gait += dt * (4 + x.sp * 3.2);
          if (dist < nearD) { nearD = dist; near = x; }
          if (dist > LOST && !safe) { this._cutOff(x); break; }
          if (under && tankMoves) { this._flatten(x); break; }
          if (safe && dist > 90) { x.mode = "dead"; x.t = 99; break; } // lost in the dust
          // at the hull: up it goes
          if (Math.abs(lx) < 3.1 && Math.abs(lz) < 5.6 && x.seen && free.length && Math.abs(st.speed) < 9 && !safe) {
            let bi = 0, bd = 1e9; free.forEach((o, i) => { const w = Vector3.TransformCoordinates(o.p, o.node.getWorldMatrix()), d = Math.hypot(w.x - x.p.x, w.z - x.p.z) + rnd(0, 1.5); if (d < bd) { bd = d; bi = i; } });
            x.slot = free.splice(bi, 1)[0]; x.from = x.p.clone(); x.mode = "jump"; x.t = 0; x.grip = rnd(0.45, 0.95);
          } else if (under) { x.p.x += Math.sign(lx || 1) * c * dt * 6; x.p.z -= Math.sign(lx || 1) * s * dt * 6; } // no room: back out from under
          break;
        }
        case "jump": {
          const k = Math.min(1, x.t / 0.42), w = Vector3.TransformCoordinates(x.slot.p, x.slot.node.getWorldMatrix());
          x.p.set(x.from.x + (w.x - x.from.x) * k, x.from.y + (w.y - x.from.y) * k + Math.sin(k * Math.PI) * 1.0, x.from.z + (w.z - x.from.z) * k);
          x.yaw = Math.atan2(w.x - x.from.x, w.z - x.from.z); x.effort = 0.6; x.gait += dt * 20; x.pitch = -0.6 * Math.cos(k * Math.PI);
          if (k >= 1) { x.mode = "on"; x.t = 0; x.pitch = 0; x.gnaw = rnd(0.5, 1.5); game.sound?.sand?.(x.p, 0.2); game.learn?.on("riders"); }
          break;
        }
        case "on": { // clings to the armour and gnaws
          x.effort = 0.18 + 0.2 * Math.max(0, Math.sin(x.t * 3 + x.seed)); x.gait += dt * 9;
          if ((x.gnaw -= dt) <= 0) { x.gnaw = rnd(1.4, 3); game.sound?.gnaw?.(); }
          break;
        }
        case "fly": case "dead": {
          if (x.mode === "dead" && !x.air) { x.curl = Math.min(1, x.curl + dt * 3); x.effort = Math.max(0, x.effort - dt * 2); if (x.t > 14) x.p.y -= dt * 0.12; break; }
          x.v.y -= G * dt; x.p.addInPlace(x.v.scale(dt)); x.tumble += dt * 9; x.effort = 1; x.gait += dt * 25;
          if (x.p.y <= gy && x.v.y < 0) {
            x.p.y = gy; x.air = false; game.sound?.sand?.(x.p, 0.35);
            if (x.mode === "dead") { x.tumble = Math.PI; x.t = 0; } else { x.mode = "stun"; x.t = 0; x.tumble = Math.PI; }
          }
          break;
        }
        case "stun": // on its back, legs in the air: the moment to run it over
          x.effort = 1; x.gait += dt * 16;
          if (under && tankMoves) { this._flatten(x); break; }
          if (x.t > 1.7) { x.mode = "run"; x.t = 0; x.tumble = 0; x.sp = 0; }
          break;
        case "flat": x.effort = 0; x.flat = Math.max(0.13, x.flat - dt * 9); if (x.t > 14) x.p.y -= dt * 0.03; break;
      }
    }
    this.list = this.list.filter((x) => !(["dead", "flat"].includes(x.mode) && x.t > 20));
    // the patter of the closest runner
    if (near && nearD < 60 && (this.sq -= dt) <= 0) { this.sq = rnd(0.16, 0.26); game.sound?.patter?.(near.p); }
    // write them out
    const m = this._mm || (this._mm = new Matrix()), q = this._qq || (this._qq = new Quaternion()), sv = this._sv || (this._sv = new Vector3()), pv = this._pv || (this._pv = new Vector3());
    let i = 0, n = 0;
    for (const x of this.list) {
      if (i >= MAX * 2) break;
      if (x.mode === "on") {
        const tilt = Matrix.Compose(sv.setAll(x.size), Quaternion.RotationYawPitchRoll(x.slot.yaw + Math.sin(x.t * 0.8 + x.seed) * 0.4, 0, 0), x.slot.p);
        tilt.multiplyToRef(x.slot.node.getWorldMatrix(), m); x.p.copyFrom(m.getTranslation());
      } else {
        const back = x.tumble ? 0.42 * x.size * (1 - Math.cos(x.tumble)) / 2 * 1.5 : 0; // rolled onto its back it lies on its back, not in the sand
        Quaternion.RotationYawPitchRollToRef(x.yaw, x.pitch || 0, x.tumble, q);
        Matrix.ComposeToRef(sv.set(x.size * (2 - x.flat) * (x.flat < 1 ? 0.75 : 1), x.size * x.flat, x.size), q, pv.set(x.p.x, x.p.y + back, x.p.z), m);
      }
      m.copyToArray(this.mb, i * 16); this.bb.set([x.gait, x.effort, x.curl, 0], i * 4); x.i = i; i++;
      if (x.mode !== "on" && x.p.y > -500 && x.flat > 0.5) {
        const gy = this.terrain.heightAt(x.p.x, x.p.z); if (x.p.y < gy - 0.3) continue;
        const k = x.size * clamp(1 - (x.p.y - gy) * 0.3, 0.2, 1);
        Matrix.ComposeToRef(sv.set(k, 1, k), Quaternion.RotationAxisToRef(Vector3.UpReadOnly, x.yaw, q), pv.set(x.p.x, gy + 0.05, x.p.z), m); m.copyToArray(this.sb, n * 16); n++;
      }
    }
    this.mesh.setEnabled(i > 0); this.mesh.thinInstanceCount = i; this.blob.setEnabled(n > 0); this.blob.thinInstanceCount = n;
    if (i) { this.mesh.thinInstanceBufferUpdated("matrix"); this.mesh.thinInstanceBufferUpdated("bug"); }
    if (n) this.blob.thinInstanceBufferUpdated("matrix");
  }
}
