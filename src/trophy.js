// Trophy ("Meil Ruach"), the Merkava 4M's active protection system.
// The real one is fully automatic. Here the player gives the order (Gal 2026-12-23): when something locks on to the tank an
// alert with a button comes up at the bottom of the screen; one press, and the system does all the rest by itself:
// - four flat radar panels on the turret watch all round; anything that will miss the tank is ignored
// - the launcher on the threatened side (or the other one, if that side is empty) swings round and fires a tight pattern of small penetrators that breaks the
//   threat up a few metres from the armour
// - three charges a side, then a slow automatic reload. One press covers one attack, a volley of three included.
// The same press swings the gun onto the last man who fired (slew.js).
// Any enemy can use it: call lockOn(position, seconds) while it takes aim, and register what it fires with addSource().
// The launchers are the model's own: they were part of larger meshes, so they are cut out here and hung on a pivot.
import { Vector3, Color4, Mesh, VertexData, TransformNode, ParticleSystem } from "./babylon.js";
import { smokePS, keepTexture } from "./weapons.js";
import { Q } from "./quality.js";

export const CHARGES = 3;
const GAP = 0.4, RELOAD = 18, MISS = 4.2; // s between shots of one side, s per charge, m: passes further out than this
const SLEW = 11; // rad/s
const FRESH = 3; // s after a shot that the one who fired matters more than the next one taking aim
const BURST = 17; // m from the tank: a threat this close is shot down. The real one does it nearer still, but then a phone would hardly show it
// the first rocket, in slow motion (rpglesson.js): there the penetrators are seen on their way, so the rocket may burst only when they
// reach it. At full speed all of it is over within a frame or two
const SHOWN = 18.5, WAY = 0.08, SNAP = 4; // m from the tank when the launcher fires; s the penetrators need to get there, about; how much faster the launcher turns
// where the launcher sits, in the turret's own space
const BOX = { x0: 1.53, x1: 1.8, y0: 0.905, y1: 1.34, z0: -0.64, z1: -0.43 }, PIVOT = { x: 1.665, y: 0.91, z: -0.53 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// take the triangles lying wholly inside a box (turret space) out of a mesh and return them as a new, compact mesh
function carve(mesh, toTurret, inside) {
  const pos = mesh.getVerticesData("position"), idx = mesh.getIndices();
  if (!pos || !idx) return null;
  const M = mesh.getWorldMatrix().multiply(toTurret), v = new Vector3(), ok = new Uint8Array(pos.length / 3);
  let any = false;
  for (let i = 0; i < ok.length; i++) {
    Vector3.TransformCoordinatesFromFloatsToRef(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], M, v);
    if (inside(v)) { ok[i] = 1; any = true; }
  }
  if (!any) return null;
  const keep = [], out = [], map = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    if (ok[idx[t]] && ok[idx[t + 1]] && ok[idx[t + 2]]) for (let k = 0; k < 3; k++) { let n = map.get(idx[t + k]); if (n === undefined) map.set(idx[t + k], (n = map.size)); out.push(n); }
    else keep.push(idx[t], idx[t + 1], idx[t + 2]);
  }
  if (!out.length) return null;
  const part = new Mesh(mesh.name + "_launcher", mesh.getScene());
  for (const [kind, size] of [["position", 3], ["normal", 3], ["tangent", 4], ["uv", 2], ["uv2", 2], ["color", 4]]) {
    const src = mesh.getVerticesData(kind); if (!src) continue;
    const dst = new Float32Array(map.size * size);
    for (const [o, n] of map) for (let k = 0; k < size; k++) dst[n * size + k] = src[o * size + k];
    part.setVerticesData(kind, dst, false, size);
  }
  part.setIndices(out);
  part.parent = mesh.parent; part.position.copyFrom(mesh.position); part.scaling.copyFrom(mesh.scaling);
  if (mesh.rotationQuaternion) part.rotationQuaternion = mesh.rotationQuaternion.clone(); else part.rotation.copyFrom(mesh.rotation);
  part.material = mesh.material; part.sideOrientation = mesh.sideOrientation; part.isPickable = false;
  if (keep.length) mesh.setIndices(keep); else mesh.setEnabled(false);
  part.computeWorldMatrix(true);
  return part;
}

// call before the shadows and dust are set up, so the cut-out parts get both
export function cutLaunchers(scene, tank) {
  tank.turret.computeWorldMatrix(true);
  const inv = tank.turret.getWorldMatrix().clone().invert(), parts = tank.turret.getChildMeshes().filter((m) => /^Object_/.test(m.name) && m.getTotalVertices());
  return [1, -1].map((side) => {
    const node = new TransformNode("trophy" + (side > 0 ? "L" : "R"), scene);
    node.parent = tank.turret; node.position.set(side * PIVOT.x, PIVOT.y, PIVOT.z); node.computeWorldMatrix(true);
    const inside = (v) => { const x = v.x * side; return x > BOX.x0 && x < BOX.x1 && v.y > BOX.y0 && v.y < BOX.y1 && v.z > BOX.z0 && v.z < BOX.z1; };
    const cut = parts.map((m) => { m.computeWorldMatrix(true); return carve(m, inv, inside); }).filter(Boolean);
    const one = cut.length > 1 && cut.every((c) => c.material === cut[0].material) ? Mesh.MergeMeshes(cut, true, true) : null;
    for (const c of one ? [one] : cut) c.setParent(node);
    return { side, node, yaw: 0, want: 0, charges: CHARGES, wait: 0, load: 0, hold: 0, kick: 0 };
  });
}

export class Trophy {
  constructor(scene, launchers, weapons, game) {
    Object.assign(this, { scene, launchers, weapons, game });
    this.stopped = 0; this.sources = []; this.locks = []; this.armed = false; this.quiet = 0; this.done = 0; this.shooter = null; this.since = 0;
    const ps = this.sparks = new ParticleSystem("trophySparks", 90, scene); // the penetrators and hot bits
    ps.particleTexture = weapons.flashTex; ps.emitter = new Vector3(0, -100, 0); keepTexture(ps);
    ps.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
    ps.color1 = new Color4(1, 0.85, 0.5, 1); ps.color2 = new Color4(1, 0.6, 0.25, 1); ps.colorDead = new Color4(0.6, 0.3, 0.1, 0);
    ps.minSize = 0.08; ps.maxSize = 0.18; ps.minScaleY = 3; ps.maxScaleY = 7; ps.minLifeTime = 0.12; ps.maxLifeTime = 0.38;
    ps.minEmitPower = 1; ps.maxEmitPower = 1; ps.gravity = new Vector3(0, -6, 0); ps.emitRate = 0;
    ps.blendMode = ParticleSystem.BLENDMODE_ONEONE; ps.start();
  }

  // list(): what is in the air ({p, v} each); kill(x): it has been shot down
  addSource(list, kill) { this.sources.push({ list, kill }); }
  // something has the tank in its sights and will fire within `secs`
  lockOn(p, secs, by) { if (!this.lock) this._alarm(); this.unlock(by); this.locks.push({ p, left: secs, by }); this.locks.sort((a, b) => a.left - b.left); }
  unlock(by) { this.locks = this.locks.filter((l) => l.by !== by); } // he was hit, or took cover, before he fired
  get lock() { return this.locks[0] || null; } // several may aim at once: the one who fires first
  _alarm() { if (this.alert) return; this.game.sound?.locked?.(); this.game.haptic?.(0.3); }
  get charges() { return this.launchers.reduce((n, L) => n + L.charges, 0); }
  // the alert is up while something is locked on or on its way
  get alert() { return !!this.lock || this.threat !== null && this.threat !== undefined || this.quiet > 0; }
  // somebody has fired at the tank: u, the man himself
  fired(u) { this.shooter = u; this.since = 0; if (this.armed) this.game.slew?.also(u); }
  // who the gun should turn to: the last one who fired in this attack, or, if nobody has for a while, the one taking aim now
  _source() {
    const s = this.shooter?.down ? null : this.shooter, aims = this.lock?.by?.u;
    return s && (this.since < FRESH || !aims) ? s : aims || null;
  }
  arm() {
    if (!this.alert) return false; this.game.rpgLesson?.press();
    const u = this._source(); if (u) this.game.slew?.press(u); // even while the Trophy is loading, or armed already
    if (this.armed || !this.charges) return false;
    this.armed = true; this.game.sound?.latch?.(0.8); return true;
  }

  // will it hit us, and when? null = it will pass by
  _threat(g) {
    const st = this.game.state, dx = st.pos.x - g.p.x, dz = st.pos.z - g.p.z;
    const vx = g.v.x - Math.sin(st.heading) * st.speed, vz = g.v.z - Math.cos(st.heading) * st.speed, v2 = vx * vx + vz * vz;
    const t = (dx * vx + dz * vz) / v2;
    if (t <= 0 || t > 2.5) return null;
    if (Math.hypot(dx - vx * t, dz - vz * t) > MISS) return null;
    return { g, t, d: Math.hypot(dx, dz) };
  }

  _fire(L, g, src) {
    const slow = this.game.rpgLesson?.on, at = slow ? g.p.add(g.v.scale(WAY)) : g.p; // where they will meet
    const w = this.weapons, m = L.node.getAbsolutePosition().add(new Vector3(0, 0.22, 0)), to = at.subtract(m), d = to.length(); to.scaleInPlace(1 / d);
    L.charges--; L.wait = GAP; L.load = 0; L.kick = 1; L.hold = 1.2; this.stopped++;
    const mz = m.add(to.scale(0.35));
    w._pooledFlash(mz, 1.3, 0.09, 6);
    const S = this.sparks, [v0, v1, out] = slow ? [(d - 1.6) / WAY, d / WAY, 7] : [d / 0.16, d / 0.1, 9]; // slow: one tight swarm, and the rocket bursts when it gets there (_reached)
    S.emitter = mz.clone(); S.direction1 = to.scale(v0).add(new Vector3(-out, -out * 0.8, -out)); S.direction2 = to.scale(v1).add(new Vector3(out, out, out));
    [S.minLifeTime, S.maxLifeTime, S.minSize, S.maxSize] = slow ? [WAY * 1.5, WAY * 1.9, 0.14, 0.26] : [0.12, 0.38, 0.08, 0.18];
    this.sparks.manualEmitCount = Math.round(60 * Math.max(0.5, Q.particles));
    // smoke: a grey jet at the launcher, a dark ball with a pale rim where the threat died
    const puff = (name, at, n, d1, d2, s0, s1, life, c0) => {
      const p = smokePS(name, n, this.scene);
      p.emitter = at.clone(); p.minEmitBox = p.maxEmitBox = Vector3.Zero(); p.direction1 = d1; p.direction2 = d2; p.minEmitPower = p.maxEmitPower = 1;
      p.addColorGradient(0, c0); p.addColorGradient(1, new Color4(1.05, 1, 0.92, 0)); p.addSizeGradient(0, s0); p.addSizeGradient(1, s1);
      p.minLifeTime = life * 0.6; p.maxLifeTime = life; p.addDragGradient(0, 0.7); p.addDragGradient(1, 0.98);
      p.gravity = new Vector3(0.8, 0.3, 0.3); p.manualEmitCount = Math.round(n * Math.max(0.5, Q.particles)); p.targetStopDuration = 0.1; p.disposeOnStop = true;
      p.blendMode = ParticleSystem.BLENDMODE_STANDARD; p.start(); if (slow) (this.smoke ||= []).push(p);
    };
    puff("trophyJet", mz, 14, to.scale(5).add(new Vector3(-1, -0.5, -1)), to.scale(13).add(new Vector3(1, 1, 1)), 0.4, 2.4, 1.3, new Color4(0.95, 0.92, 0.86, 0.6));
    const shot = { g, src, from: mz, to, left: WAY, hit: () => {
      w._pooledFlash(g.p, 3.2, 0.14, 22);
      w._pooledFlash(g.p.add(new Vector3(0, 0.2, 0)), 1.6, 0.26, 6);
      puff("trophyBurst", g.p, 26, new Vector3(-9, -6, -9), new Vector3(9, 9, 9), 0.9, 4.2, 1.8, new Color4(0.42, 0.38, 0.33, 0.85));
      src.kill(g);
      this.game.brood?.blast(g.p, 6); // the real one is a danger to anyone on foot close by
      w.shake = Math.max(w.shake, 0.22);
      this.game.sound?.trophyBurst?.(g.p);
    } };
    this.game.sound?.trophy?.(L.side); if (slow) this.shot = shot; else shot.hit();
    this.game.learn?.on("trophy");
  }

  clearSmoke() { for (const p of this.smoke || []) if (this.scene.particleSystems.includes(p)) p.dispose(); this.smoke = null; } // out of the way for the next picture
  // the front of the swarm, as it is drawn, is at the rocket. Going by the clock alone, the rocket burst before it was hit (Gal 1.1.2027)
  _reached({ g, from, to }) { const way = Vector3.Dot(g.p.subtract(from), to) - 0.3; return this.sparks.particles.some((q) => Vector3.Dot(q.position.subtract(from), to) >= way); }

  update(dt) {
    if (this.game.rpgLesson?.quiet) return; // (the first rocket: the alert comes a moment later)
    const st = this.game.state, aim = st.heading + st.turretYaw, shot = this.shot;
    if (shot) { if (!shot.src.list().includes(shot.g)) this.shot = null; else if (((shot.left -= dt) < -WAY || this._reached(shot))) { this.shot = null; shot.hit(); } } // gone by itself: the scene was left in the middle
    this.threat = null; this.since += dt;
    let near = null;
    for (const src of this.sources) for (const g of src.list()) { const t = this._threat(g); if (t && (!near || t.t < near.t)) { near = t; near.src = src; } }
    for (const l of this.locks) l.left -= dt; if (this.lock?.left <= 0) this.locks = this.locks.filter((l) => l.left > 0);
    const from = near ? near.g.p : this.lock?.p;
    if (from) { if (!this.quiet && !this.lock) this._alarm(); this.threat = Math.atan2(from.x - st.pos.x, from.z - st.pos.z); this.quiet = 0.7; } // compass bearing, for the alert's arrow
    else if ((this.quiet = Math.max(0, this.quiet - dt)) === 0) { this.armed = false; this.shooter = null; } // over: the next attack needs a new press
    for (const L of this.launchers) {
      L.wait = Math.max(0, L.wait - dt); L.hold = Math.max(0, L.hold - dt);
      if (L.charges < CHARGES && (L.load += dt / RELOAD) >= 1) { L.charges++; L.load = 0; if (L.charges === 1) this.game.sound?.latch?.(0.5); }
      if (!L.hold) L.want = 0;
    }
    if (this.armed && from && !this.shot) {
      const rel = wrap(this.threat - aim); // + = the tank's left; the near side goes first
      const L = this.launchers.filter((x) => x.charges > 0 && x.wait <= 0.2).sort((a, b) => (rel * b.side > 0) - (rel * a.side > 0))[0];
      if (L) {
        const p = L.node.getAbsolutePosition(), a = wrap(Math.atan2(from.x - p.x, from.z - p.z) - aim);
        if (Math.abs(wrap(a - L.want)) > 0.6 && L.hold <= 0) this.game.sound?.launcherTurn?.(L.side);
        L.want = a; L.hold = Math.max(L.hold, 0.4);
        if (near && near.d < (this.game.rpgLesson?.on ? SHOWN : BURST) && L.wait <= 0 && (near.d < BURST * 0.6 || Math.abs(wrap(L.want - L.yaw)) < 0.25)) this._fire(L, near.g, near.src);
      }
    }
    for (const L of this.launchers) {
      const d = wrap(L.want - L.yaw), s = (L.hold > 0 ? SLEW * (this.game.rpgLesson?.on ? SNAP : 1) : 2.5) * dt; // snaps out, eases home
      L.yaw = wrap(L.yaw + Math.max(-s, Math.min(s, d)));
      L.kick = Math.max(0, L.kick - dt * 6);
      L.node.rotation.set(-0.12 * L.kick, L.yaw, 0);
    }
  }
}
