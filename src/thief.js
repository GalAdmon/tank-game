// The ammunition thief (Gal 2026-12-25): a civilian Toyota pickup, no weapon on it, that races the player to an ammunition
// drop. If it gets there first it loads up and leaves only a little behind. It never attacks. When the tank comes close,
// or it takes a few hits, it runs, faster than the tank, and is lost in the dust. A shell or a long burst blows it up:
// it is full of fuel, unlike the old cars on the range, so there is a fireball and its parts fly.
// It always comes to the first drop, so the player learns about it, and after that every second or third time.
import { ParticleSystem, Texture, Vector3, Matrix, Color3, Color4, Mesh, StandardMaterial, VertexData } from "@babylonjs/core";
import { open, join, place } from "./vehicles.js";
import { Posed, Chunk, Patch } from "./debris.js";
import { sunDirection } from "./lighting.js";
import { inCompound, extraHeight } from "./berms.js";
import { smokePS, keepTexture } from "./weapons.js";
import { Q } from "./quality.js";
import { Weave, Nerve } from "./evade.js";

// ---- numbers to play with ----
const COME = 12.5, FLEE = 22;            // m/s: 45 km/h on the way, 80 running away (the tank tops out at 58)
const CHANCE = [0.35, 0.6, 0.8, 1];      // after 1, 2, 3, 4 calls in a row: how likely it is to come (the last one always)
const LOAD_TIME = 6;                     // s beside the pile until it is loaded
const LEAVES = 0.15;                     // the share it leaves behind
const SCARE = 42;                        // m: the tank this close and it runs
const NERVE = 3, BLOWS = 22;             // machine-gun hits until it runs, and until it blows up
const NEAR_MISS = 15, DIRECT = 4;        // m from a burst: frightened, and destroyed
const GONE = 270;                        // m: lost in the dust
const AXLE = [1.534, -1.13], TRACK = 0.642, WHEEL = 0.339; // where the wheels are, and how big

const TAU = Math.PI * 2, UP = new Vector3(0, 1, 0);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));
const say = (g, t, s = 4) => g.learn?.say(t, s, 3);

export class Thief {
  constructor(scene, terrain, game) {
    Object.assign(this, { scene, terrain, game }); this.mode = "none"; this.without = 0; this.weave = new Weave(); this.nerve = new Nerve([0.3, 0.7], [0.9, 2.2]);
    this.pos = new Vector3(); this.v = 0; this.yaw = 0; this.M = Matrix.Identity(); this.inv = Matrix.Identity();
    this.fire = new Texture("fx/fuel-explosion.webp", scene, false, true);
    const s = this.shadeMat = new StandardMaterial("thiefShade", scene);
    s.diffuseColor = s.specularColor = new Color3(0, 0, 0); s.emissiveColor = new Color3(0.2, 0.17, 0.12); s.disableLighting = true; s.alpha = 0.5; s.zOffset = -2; s.backFaceCulling = false;
    s.stencil.enabled = true; s.stencil.func = 517 /* not equal */; s.stencil.funcRef = 3; s.stencil.opStencilDepthPass = 7681 /* replace */; // overlapping parts of a shadow draw once
    this.ready = open(scene, "pickup").then((f) => {
      this.file = f; this.wheelPart = f.parts.find((p) => p.name === "wheel"); this.parts = f.parts.filter((p) => p !== this.wheelPart);
      const m = this.mat = new StandardMaterial("pickup", scene);
      m.diffuseTexture = f.texture; m.specularColor = new Color3(0.16, 0.15, 0.13); m.specularPower = 40; m.backFaceCulling = false; m.twoSidedLighting = true;
      this._build();
      return this.game.supply?.ready;
    }).then(() => { const f = this.game.supply?.files.drop; if (f) this.load = this._load(f); }).catch((e) => console.error("the pickup did not load", e));
  }
  get alive() { return this.mode === "come" || this.mode === "load" || this.mode === "flee"; }

  // ---------- will it come?
  // the player has just been told of ammunition (supply.js)
  sent(site) {
    if (site.safe || !this.file) return;
    if (!site.first && Math.random() > CHANCE[Math.min(this.without++, CHANCE.length - 1)]) return;
    this.without = 0; this.next = site; // it sets out a frame later: the crates themselves are work enough for this one
  }
  _start(site) {
    this.remove(); this.site = site;
    const st = this.game.state, dx = site.x - st.pos.x, dz = site.z - st.pos.z, d = Math.hypot(dx, dz), out = Math.atan2(dx, dz);
    const far = COME * (6 + 1.45 * (d / 13)); // the tank, driving straight there, arrives well before it has loaded
    let best = null;
    for (const a of [0.5, -0.5, 0.9, -0.9, 0.15, -0.15, 1.3, -1.3]) { // out of the dust, from the far side
      const y = out + a * (0.8 + Math.random() * 0.4), p = { x: site.x + Math.sin(y) * far, z: site.z + Math.cos(y) * far };
      if (Math.hypot(p.x - st.pos.x, p.z - st.pos.z) < 235) continue;
      if (this._clear(p.x, p.z, Math.atan2(site.x - p.x, site.z - p.z), far - 8)) { best = p; break; }
      best ||= p;
    }
    best ||= { x: site.x + Math.sin(out) * far, z: site.z + Math.cos(out) * far };
    this.pos.set(best.x, 0, best.z); this.yaw = Math.atan2(site.x - best.x, site.z - best.z); this.v = COME; this.steer = 0; this.roll = 0; this.lean = 0; this.dive = 0; this.t = 0; this.think = 0; this.want = this.yaw;
    this.hits = 0; this.cargo = null; this.seen = false; this.mode = "come"; this.weave.reset(); this.nerve.reset();
    this._fresh();
  }
  // made once, while the game loads, and then kept: building it in the middle of the game is a stutter
  _build() {
    const { mesh, parts } = join(this.scene, "pickup", this.parts, Matrix.Identity()); this.mesh = mesh; mesh.material = this.mat; mesh.alwaysSelectAsActiveMesh = true;
    this.posed = new Posed(mesh); this.bits = parts.map((p) => ({ ...p, box: this.posed.box(p.start, p.count), chunk: null })); this.box = this.posed.box(0, mesh.getTotalVertices());
    const w = this.wheels = join(this.scene, "pickupWheels", [this.wheelPart], Matrix.Identity()).mesh; w.material = this.mat; w.alwaysSelectAsActiveMesh = true;
    this.wheelBuf = new Float32Array(64); w.thinInstanceSetBuffer("matrix", this.wheelBuf, 16, false);
    this.shade = mesh.clone("pickupShade"); this.shade.material = this.shadeMat; this.shade.isPickable = false; this.shade.alwaysSelectAsActiveMesh = true;
    this.rolls = [0, 1, 2, 3].map((i) => ({ side: i % 2 ? -1 : 1, z: AXLE[i >> 1], front: i < 2, chunk: null })); this._show(false);
  }
  _show(on) { for (const m of [this.mesh, this.wheels, this.shade]) m?.setEnabled(on); }
  // whole and clean again
  _fresh() {
    this.mat.diffuseColor = new Color3(1, 1, 1); this.mat.emissiveColor = new Color3(0.2, 0.185, 0.155); this.glass = false;
    for (const b of this.bits) { if (b.chunk) this.posed.pose(b.start, b.count, Matrix.Identity()); b.chunk = null; b.set = false; } this.posed.commit();
    for (const w of this.rolls) w.chunk = null;
    this._show(true); this.trail = this._trail(); this._stand(0);
  }
  remove() {
    this.trail?.stop(); if (this.trail) { this.trail.disposeOnStop = true; this.trail = null; }
    this.smoke?.stop(); this.flames?.stop(); this.smoke = this.flames = null;
    this.cargo?.setEnabled(false); this.cargo = null; this._show(false); this.next = null; this.mode = "none"; this.game.sound?.pickupDrive?.(null);
  }

  // ---------- driving
  // no berm, ramp, range target or pile of crates on the way
  _clear(x, z, yaw, len) {
    const R = this.game.range, things = R && !R.gone ? R._all().map((t) => t.pos || t) : [], s = Math.sin(yaw), c = Math.cos(yaw);
    for (let k = 4; k <= len; k += 4) { const px = x + s * k, pz = z + c * k; if (inCompound(px, pz, 6) || extraHeight(px, pz) > 0.25) return false; }
    for (const t of things) { const l = (t.x - x) * s + (t.z - z) * c; if (l > 0 && l < len + 4 && Math.abs((t.x - x) * c - (t.z - z) * s) < 5) return false; }
    return true;
  }
  // the clear way nearest to where it wants to go
  _steerFor(yaw, len) {
    for (const a of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7]) if (this._clear(this.pos.x, this.pos.z, yaw + a, len)) return yaw + a;
    return yaw;
  }
  _drive(dt, speed, accel) {
    const b = this.v; this.v = toward(this.v, speed, accel * dt);
    const wild = this.mode === "flee", grip = wild ? 8 : 6.5, turn = Math.min(this.v / 6.5, grip / Math.max(1, this.v)); // its turning circle, and how hard loose sand can hold it (running for his life, he lets it slide)
    const e = wrap(this.want - this.yaw), rate = Math.max(-turn, Math.min(turn, e * (wild ? 3.5 : 2.2))); this.turnRate = (this.turnRate || 0) + (rate - (this.turnRate || 0)) * (1 - Math.exp(-dt * (wild ? 9 : 5)));
    this.yaw += this.turnRate * dt; this.steer = this.v > 0.5 ? Math.atan((this.turnRate * 2.66) / this.v) : this.steer * 0.95;
    this.pos.x += Math.sin(this.yaw) * this.v * dt; this.pos.z += Math.cos(this.yaw) * this.v * dt; this.roll += (this.v / WHEEL) * dt;
    const k = 1 - Math.exp(-dt * 5); this.lean += (this.turnRate * this.v * 0.012 - this.lean) * k; this.dive += (-((this.v - b) / dt) * 0.009 - this.dive) * k;
  }
  // set it down on the sand, wheels and shadow with it
  _stand(dt) {
    const p = this.pos, bump = this.v * 0.0011, t = this.t; // light springs on ripples
    const G = place(this.terrain, { x: p.x, z: p.z, yaw: this.yaw, sink: 0.05 });
    this.M = Matrix.RotationYawPitchRoll(0, this.dive + Math.sin(t * 11.3) * bump, this.lean + Math.sin(t * 8.1 + 1) * bump).multiply(Matrix.Translation(0, Math.sin(t * 13.7) * bump * 1.3, 0)).multiply(G);
    p.y = this.terrain.heightAt(p.x, p.z); this.M.invertToRef(this.inv); this.mesh.freezeWorldMatrix(this.M.clone()); // a copy: the mesh writes into the one it is given
    this.rolls.forEach((w, i) => Matrix.RotationY(w.side < 0 ? Math.PI : 0).multiply(Matrix.RotationX(this.roll)).multiply(Matrix.RotationY(w.front ? this.steer : 0)).multiply(Matrix.Translation(w.side * TRACK, WHEEL, w.z)).multiply(G).copyToArray(this.wheelBuf, i * 16));
    this.wheels.thinInstanceBufferUpdated("matrix");
    const h = (dx, dz) => this.terrain.heightAt(p.x + dx, p.z + dz);
    this._shadow(this.M, p, new Vector3(h(-1.5, 0) - h(1.5, 0), 3, h(0, -1.5) - h(0, 1.5)).normalize());
    if (this.cargo) this.cargo.freezeWorldMatrix(this.cargo.fit.multiply(this.M));
  }
  // the same shape laid flat along the sunlight onto the ground through p (n: which way that ground faces)
  _shadow(M, p, n) {
    const s = sunDirection(), k = 1 / Vector3.Dot(n, s), d = Vector3.Dot(n, p), P = [];
    for (const [i, a] of [n.x, n.y, n.z].entries()) P.push((i === 0) - a * s.x * k, (i === 1) - a * s.y * k, (i === 2) - a * s.z * k, 0);
    P.push(d * s.x * k, d * s.y * k + 0.05, d * s.z * k, 1);
    this.shade.freezeWorldMatrix(M.multiply(Matrix.FromArray(P)));
  }
  _trail() { // the wall of poodra behind anything that drives fast out here
    const ps = smokePS("pickupDust", 320, this.scene); ps.emitter = this.pos.clone();
    ps.addColorGradient(0, new Color4(1.4, 1.27, 1.04, 0)); ps.addColorGradient(0.06, new Color4(1.4, 1.27, 1.04, 0.5)); ps.addColorGradient(0.45, new Color4(1.46, 1.34, 1.12, 0.3)); ps.addColorGradient(1, new Color4(1.5, 1.4, 1.2, 0));
    ps.addSizeGradient(0, 0.9); ps.addSizeGradient(0.25, 3.4); ps.addSizeGradient(1, 8.5); ps.minLifeTime = 3; ps.maxLifeTime = 6.5;
    ps.addDragGradient(0, 0.05); ps.addDragGradient(0.3, 0.6); ps.addDragGradient(1, 0.9); ps.gravity = new Vector3(1.6, 0.25, 0.55);
    ps.minAngularSpeed = -0.5; ps.maxAngularSpeed = 0.5; ps.minInitialRotation = 0; ps.maxInitialRotation = TAU;
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD; ps.emitRate = 0; ps.updateSpeed = 1 / 60; ps.start(); return ps;
  }
  _dust() {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), e = this.trail.emitter, v = this.v, side = 1.1;
    e.set(this.pos.x - s * 1.7, this.pos.y + 0.25, this.pos.z - c * 1.7);
    this.trail.minEmitBox.set(-side, 0, -side); this.trail.maxEmitBox.set(side, 0.3, side);
    this.trail.direction1.set(-s * 1.2 - 1.1, 0.4, -c * 1.2 - 1.1); this.trail.direction2.set(-s * 2.4 + 1.1, 1.9, -c * 2.4 + 1.1);
    this.trail.minEmitPower = 0.5 + v * 0.06; this.trail.maxEmitPower = 1 + v * 0.14;
    this.trail.emitRate = v < 1 ? 0 : (4 + v * 2.6) * Q.particles;
  }

  // ---------- stealing
  _take() {
    const S = this.game.supply; if (S.site !== this.site || !S.rob(LEAVES)) return false;
    this.cargo = this.load; this.cargo?.setEnabled(true); return true; // the crates that left the pile now stand in the back
  }
  // the crates of a pile that it takes, as a load that fits its bed. Made while loading, like everything heavy
  _load(f) {
    const pos = [], nor = [], uv = [], idx = [], map = new Map(), P = f.posed.pos, N = f.posed.nor, U = f.mesh.getVerticesData("uv"), I = f.mesh.getIndices();
    for (const g of ["shells", "bombs"]) { const r = f.groups[g]; if (r) for (let i = r.start; i < r.start + r.count; i++) { map.set(i, pos.length / 3); pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); uv.push(U[i * 2], U[i * 2 + 1]); } }
    for (let i = 0; i < I.length; i += 3) if (map.has(I[i])) idx.push(map.get(I[i]), map.get(I[i + 1]), map.get(I[i + 2]));
    if (!idx.length) return null;
    const m = new Mesh("stolen", this.scene), d = new VertexData(); d.positions = pos; d.normals = nor; d.uvs = uv; d.indices = idx; d.applyToMesh(m);
    m.material = this.game.supply.mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.setEnabled(false);
    const b = m.getBoundingInfo().boundingBox, c = b.center, h = b.extendSize, turned = h.x > h.z, k = Math.min(0.62 / (turned ? h.z : h.x), 0.72 / (turned ? h.x : h.z), 0.45 / h.y);
    m.fit = Matrix.Translation(-c.x, -c.y + h.y, -c.z).multiply(Matrix.Scaling(k, k, k)).multiply(Matrix.RotationY(turned ? Math.PI / 2 : 0)).multiply(Matrix.Translation(0, 0.8, -1.35));
    return m;
  }
  _run(why) {
    if (this.mode === "flee") return; this.mode = "flee"; this.think = 0; this.weave.cut(); this.t0 = this.t;
    this.game.sound?.pickupEscape?.(this.pos); if (this.v > 5) this.game.sound?.pickupSkid?.(this.pos);
    if (why) say(this.game, why);
  }

  // ---------- being shot at
  hitTest(a, b) { // its outline, a hand's breadth generous: it is a small thing that moves
    if (!this.alive) return null;
    const p = Vector3.TransformCoordinates(a, this.inv), q = Vector3.TransformCoordinates(b, this.inv), { c, h } = this.box; let t0 = 0, t1 = 1;
    for (const k of ["x", "y", "z"]) {
      const d = q[k] - p[k], lo = c[k] - h[k] - 0.1, hi = c[k] + h[k] + 0.1;
      if (Math.abs(d) < 1e-9) { if (p[k] < lo || p[k] > hi) return null; continue; }
      const m = (lo - p[k]) / d, n = (hi - p[k]) / d; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); if (t0 > t1) return null;
    }
    const at = p.add(q.subtract(p).scale(t0)); if (at.y > 1.25 && (at.z < -0.1 || at.z > 1.2) && q.y > 1.25) return null; // over the bed or the bonnet
    return a.add(b.subtract(a).scale(t0));
  }
  onHit(p, big, v) {
    this.game.hitMark?.(big); const dir = v.normalizeToNew();
    if (big) { this.explode(dir); return { quiet: true }; }
    this.game.weapons.sparks(p, dir.scale(-1), 0.1); this.game.sound?.tin?.(p);
    this._hurt(1, dir); return { quiet: true };
  }
  onBlast(p, v, o) { // a mortar bomb, or a shell in the sand beside it
    if (!this.alive) return; const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
    if (d < DIRECT) { this.game.hitMark?.(true); this.explode(new Vector3(this.pos.x - p.x, 0, this.pos.z - p.z).normalize()); } else if (d < NEAR_MISS) this._hurt(NERVE + 3, UP);
  }
  _hurt(n, dir) {
    this.hits += n; if (this.hits >= BLOWS) { this.explode(dir); return; }
    if (this.hits >= 9 && !this.glass) { this.glass = true; this.game.sound?.glass?.(this.pos); }
    if (this.hits >= NERVE) this._run(this.cargo ? null : "הברחתם אותו! התחמושת שלכם");
  }

  // the tank goes over whatever is in its way
  bump(st) {
    if (this.mode === "none") return 0;
    const at = this.alive ? this.pos : this.bits[0].chunk.p, dx = at.x - st.pos.x, dz = at.z - st.pos.z; if (dx * dx + dz * dz > 60) return 0;
    const s = Math.sin(st.heading), c = Math.cos(st.heading), l = dx * s + dz * c, w = dx * c - dz * s; if (Math.abs(l) > 5.4 || Math.abs(w) > 2.8) return 0;
    if (this.alive) { if (Math.abs(st.speed) > 3) { this.game.sound?.ram?.(1); this.explode(new Vector3(s, 0, c)); return 0.15; } return 0; }
    if (Math.sign(l) !== Math.sign(st.speed || 1) || Math.abs(st.speed) < 0.3) return 0;
    const b = this.bits[0].chunk; b.still = false; b.rest = 0; b.v.x = s * st.speed * 1.05; b.v.z = c * st.speed * 1.05; this.awake = true; return 0.03;
  }

  // ---------- the fuel goes up
  explode(dir) {
    if (!this.alive) return;
    const W = this.game.weapons, p = this.pos.clone(), M = this.M, v = new Vector3(Math.sin(this.yaw) * this.v, 0, Math.cos(this.yaw) * this.v), r = (a) => (Math.random() * 2 - 1) * a;
    this.mode = "wreck"; this.awake = true; this.t = 0; this.trail.stop(); this.trail.disposeOnStop = true; this.trail = null; this.cargo?.setEnabled(false); this.cargo = null;
    this.patch = new Patch(this.terrain, p.x, p.z, 16); this.game.sound?.pickupDrive?.(null); this.game.sound?.fuelBlast?.(p);
    W._explode(p.add(new Vector3(0, 0.3, 0)), true, 0.8); W.dustPuff(p, 1.6); W.shaken(p.add(UP), new Vector3(1.4, 0.8, 2.2), dir);
    this.mesh.unfreezeWorldMatrix(); this.mesh.freezeWorldMatrix(Matrix.Identity());
    const free = (c, h, from, up, out) => { // everything goes up and away from the tank under the bed
      const k = new Chunk(c, h, { from, bounce: 0.3, grip: 0.6, drag: 0.015 }), a = k.p.subtract(p); a.y = 0; a.normalize();
      k.v.set(a.x * out + dir.x * 2 + v.x * 0.6 + r(2), up, a.z * out + dir.z * 2 + v.z * 0.6 + r(2)); k.w.set(r(9), r(5), r(9)); return k;
    };
    for (const b of this.bits) b.chunk = b.name === "body" ? free(b.box.c, b.box.h, M, 5.2, 0) : free(b.box.c, b.box.h, M, 8 + Math.random() * 8, 4 + Math.random() * 6);
    const body = this.bits[0].chunk; body.w.set(r(1.6), r(1), (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random())); body.bounce = 0.12;
    this.rolls.forEach((w, i) => { const from = Matrix.FromArray(this.wheelBuf, i * 16); w.chunk = free(Vector3.Zero(), new Vector3(0.3, WHEEL * 0.8, WHEEL * 0.8), from, 6 + Math.random() * 9, 6 + Math.random() * 7); });
    this.mat.diffuseColor = new Color3(0.36, 0.32, 0.28); this.mat.emissiveColor = new Color3(0.075, 0.066, 0.056); // scorched
    this._fireball(p, v); this._burn();
    say(this.game, this.site.robbed ? "פגיעה! התחמושת שגנב התפוצצה איתו" : "פגיעה! התחמושת שלכם");
  }
  // Unity Labs' pictures of a fuel explosion (CC0), each played once from flash to black smoke
  // (the rows of the file are in reverse order: the engine reads them from the bottom up)
  _fireball(p, v) {
    const ps = new ParticleSystem("fuelBall", 8, this.scene, null, true); ps.particleTexture = this.fire; keepTexture(ps);
    ps.spriteCellWidth = ps.spriteCellHeight = 256; ps.startSpriteCellID = 0; ps.endSpriteCellID = 24; ps.spriteCellLoop = false; ps.spriteCellChangeSpeed = 1;
    ps.emitter = p.add(new Vector3(0, 2.6, 0)); ps.minEmitBox = new Vector3(-1.3, -0.6, -1.3); ps.maxEmitBox = new Vector3(1.3, 1.6, 1.3);
    ps.direction1 = new Vector3(-1.2 + v.x * 0.2, 2, -1.2 + v.z * 0.2); ps.direction2 = new Vector3(1.2 + v.x * 0.2, 5, 1.2 + v.z * 0.2); ps.minEmitPower = 0.7; ps.maxEmitPower = 1.1;
    ps.addSizeGradient(0, 8, 10); ps.addSizeGradient(0.2, 14, 17); ps.addSizeGradient(1, 19, 24); ps.minLifeTime = 1.9; ps.maxLifeTime = 2.9;
    ps.addColorGradient(0, new Color4(1.15, 1.1, 1, 1)); ps.addColorGradient(0.6, new Color4(1, 1, 1, 0.95)); ps.addColorGradient(1, new Color4(1, 1, 1, 0)); ps.addDragGradient(0, 0.1); ps.addDragGradient(1, 0.8);
    ps.minInitialRotation = -0.5; ps.maxInitialRotation = 0.5; ps.gravity = new Vector3(1.6, 1.2, 0.55); ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    ps.manualEmitCount = 5; ps.disposeOnStop = true; ps.targetStopDuration = 0.2; ps.start();
  }
  // what is left burns for a while: low flames and a leaning column of black smoke
  _burn() {
    const s = this.smoke = smokePS("wreckSmoke", 90, this.scene); s.emitter = this.pos.clone(); s.minEmitBox = new Vector3(-0.7, 0.4, -0.7); s.maxEmitBox = new Vector3(0.7, 1, 0.7);
    s.direction1 = new Vector3(-0.4, 2.4, -0.4); s.direction2 = new Vector3(0.6, 4, 0.5); s.minEmitPower = 0.8; s.maxEmitPower = 1.2;
    s.addColorGradient(0, new Color4(0.12, 0.11, 0.1, 0)); s.addColorGradient(0.08, new Color4(0.14, 0.13, 0.12, 0.75)); s.addColorGradient(0.5, new Color4(0.3, 0.28, 0.26, 0.4)); s.addColorGradient(1, new Color4(0.55, 0.52, 0.47, 0));
    s.addSizeGradient(0, 1.4); s.addSizeGradient(0.4, 4.5); s.addSizeGradient(1, 9); s.minLifeTime = 4; s.maxLifeTime = 7; s.gravity = new Vector3(0.9, 0.35, 0.3);
    s.minInitialRotation = 0; s.maxInitialRotation = TAU; s.blendMode = ParticleSystem.BLENDMODE_STANDARD; s.emitRate = 11 * Q.particles; s.targetStopDuration = 40; s.disposeOnStop = true; s.start();
    const f = this.flames = new ParticleSystem("wreckFlames", 24, this.scene, null, true); f.particleTexture = this.fire; keepTexture(f); f.spriteCellWidth = f.spriteCellHeight = 256; f.startSpriteCellID = 6; f.endSpriteCellID = 13; f.spriteCellLoop = false; f.spriteCellChangeSpeed = 1;
    f.emitter = this.pos.clone(); f.minEmitBox = new Vector3(-0.8, 0.3, -1.1); f.maxEmitBox = new Vector3(0.8, 0.8, 1.1); f.direction1 = new Vector3(-0.2, 1.2, -0.2); f.direction2 = new Vector3(0.4, 2.4, 0.3); f.minEmitPower = 0.7; f.maxEmitPower = 1.1;
    f.addSizeGradient(0, 1.2, 1.8); f.addSizeGradient(1, 2.4, 3.2); f.addColorGradient(0, new Color4(1.2, 1.1, 1, 0)); f.addColorGradient(0.15, new Color4(1.2, 1.1, 1, 0.95)); f.addColorGradient(1, new Color4(1, 0.9, 0.8, 0)); f.minLifeTime = 0.6; f.maxLifeTime = 1.1; f.minInitialRotation = 0; f.maxInitialRotation = TAU;
    f.blendMode = ParticleSystem.BLENDMODE_STANDARD; f.emitRate = 12; f.targetStopDuration = 26; f.disposeOnStop = true; f.start();
  }
  _wreck(dt) {
    const body = this.bits[0].chunk; for (const e of [this.smoke, this.flames]) e?.emitter.copyFrom(body.p);
    if (!this.awake) return; let moving = false; const S = this.game.sound;
    const step = (k, loud) => { const n = k.step(dt, this.patch.at); if (n > 2.5 && !k.rang) { k.rang = true; S?.scrap?.(k.p, loud); this.game.weapons.dustPuff(new Vector3(k.p.x, this.patch.at(k.p.x, k.p.z), k.p.z), loud > 0.7 ? 0.8 : 0.25); } moving = true; };
    for (const b of this.bits) if (!b.chunk.still || !b.set) { step(b.chunk, b === this.bits[0] ? 1 : 0.4); this.posed.pose(b.start, b.count, b.chunk.matrix()); b.set = true; }
    this.rolls.forEach((w, i) => { if (!w.chunk.still) { step(w.chunk, 0.2); w.chunk.matrix().copyToArray(this.wheelBuf, i * 16); } });
    this.posed.commit(); this.wheels.thinInstanceBufferUpdated("matrix");
    this._shadow(Matrix.Identity(), new Vector3(body.p.x, this.patch.at(body.p.x, body.p.z), body.p.z), UP); this.awake = moving;
  }

  update(dt, tank) {
    if (this.next) { const s = this.next; this.next = null; this._start(s); }
    if (this.mode === "none" || document.body.classList.contains("lobby")) { this.game.sound?.pickupDrive?.(null); return; }
    this.t += dt; const d = Math.hypot(this.pos.x - tank.x, this.pos.z - tank.z), site = this.site, S = this.game.supply;
    if (this.mode === "wreck") { this._wreck(dt); if (d > 340) this.remove(); return; }
    if (this.mode !== "flee") {
      if (!this.seen && (d < 185 || this.t > 9)) { this.seen = true; say(this.game, "טנדר בדרך לגנוב את התחמושת! הקדימו אותו או ירו בו", 5); }
      if (S.site !== site || site.taken) this._run(); else if (d < SCARE) this._run("הטנדר בורח! התחמושת שלכם");
    }
    // the driver sees the gun on him: a new course at once
    if (this.v > 3 && this.nerve.feels(dt, this.game, this.pos, 3)) this.weave.cut();
    if (this.mode === "come") {
      const dx = site.x - this.pos.x, dz = site.z - this.pos.z, l = Math.hypot(dx, dz);
      // pulls up beside the pile, not into it
      if (l > 40 && this.weave.step(dt, { angle: [0.12, 0.62], time: [0.9, 2.8], pace: [0.85, 1.25] })) this.think = 0;
      if ((this.think -= dt) <= 0) { this.think = 0.3; const y = Math.atan2(dx, dz), aim = l > 9 ? y + Math.asin(Math.min(0.9, 3.4 / l)) : this.yaw; this.want = l > 30 ? this._steerFor(aim + (l > 40 ? this.weave.angle : 0), Math.min(l - 8, 36)) : aim; }
      const ahead = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw), room = Math.max(0, ahead);
      this._drive(dt, l < 30 ? Math.min(COME, Math.sqrt(2 * 4 * room) + (room > 0.4 ? 0.4 : 0)) : l > 40 ? COME * this.weave.pace : COME, l < 30 ? 6 : 3);
      if (this.v < 0.1 && l < 12) { this.mode = "load"; this.left = LOAD_TIME; this.game.sound?.pickupSkid?.(this.pos); }
    } else if (this.mode === "load") {
      this.v = 0; this.dive *= 0.95;
      if (site.landed && (this.left -= dt) <= 0) { const got = this._take(); this._run(got ? "הטנדר גנב את התחמושת! נשאר רק מעט" : null); }
    } else {
      // zigzags while the tank is near; further off, where the dust hides him, he runs straighter
      const k = Math.max(0.5, Math.min(1, (190 - d) / 90)), brake = Math.random() < 0.3; // now and then he stamps on the brake to turn sharper
      if (this.weave.step(dt, { angle: [0.35 * k, 0.95 * k], time: brake ? [0.5, 0.9] : [0.6, 1.7], pace: brake ? [1 - 0.42 * k, 1 - 0.25 * k] : [0.92, 1] })) this.think = 0;
      if ((this.think -= dt) <= 0) { this.think = 0.3; const away = Math.atan2(this.pos.x - tank.x, this.pos.z - tank.z); this.want = this._steerFor(away + this.weave.angle, 45); }
      this._drive(dt, FLEE * this.weave.pace, this.v > FLEE * this.weave.pace ? 9 : 5.5); if (d > GONE) { this.remove(); return; }
    }
    this._stand(dt); this._dust();
    this.game.sound?.pickupDrive?.(this.pos, this.v, this.mode === "flee");
  }
}
