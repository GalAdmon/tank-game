// What the giant spider throws at the tank from a distance: gobs of digestive fluid.
// A real solifuge chews its prey into a liquid paste before swallowing it. Spitting that paste is our own
// exaggeration, made so there is something in the air for the Trophy system (trophy.js) to shoot down.
// Every gob, and every smear stuck to the tank, is an instance of one small mesh: one draw call in all.
import { Vector3, Color3, Color4, Matrix, Quaternion, MeshBuilder, StandardMaterial, ParticleSystem } from "@babylonjs/core";
import { Q } from "./quality.js";

const G = 9.81, SPEED = 30; // m/s along the ground: slow enough to see coming and drive away from
export const GOO_TIME = 7; // s a smear slows the turret
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

export class Spit {
  constructor(scene, terrain, tank, weapons, game) {
    Object.assign(this, { scene, terrain, tank, weapons, game });
    this.globs = []; this.smears = []; this.goo = 0;
    const mat = new StandardMaterial("gooMat", scene);
    mat.diffuseColor = new Color3(0.36, 0.31, 0.2); mat.specularColor = new Color3(0.3, 0.28, 0.22); mat.specularPower = 60; // wet
    mat.emissiveColor = new Color3(0.13, 0.1, 0.05);
    const m = this.mesh = MeshBuilder.CreateIcoSphere("goo", { radius: 0.5, subdivisions: 2, flat: false }, scene);
    { // lumpy, not a ball
      const p = m.getVerticesData("position");
      for (let i = 0; i < p.length; i += 3) { const k = 1 + 0.16 * Math.sin(p[i] * 9 + 1) * Math.cos(p[i + 1] * 8) + 0.1 * Math.sin(p[i + 2] * 13); p[i] *= k; p[i + 1] *= k; p[i + 2] *= k; }
      m.setVerticesData("position", p);
      const n = new Float32Array(p.length); // outward normals (the automatic ones come out inside-out in our right-handed scene)
      for (let i = 0; i < p.length; i += 3) { const k = 1 / Math.hypot(p[i], p[i + 1], p[i + 2]); n[i] = p[i] * k; n[i + 1] = p[i + 1] * k; n[i + 2] = p[i + 2] * k; }
      m.setVerticesData("normal", n);
    }
    m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true;
    m.thinInstanceSetBuffer("matrix", new Float32Array(16 * 64), 16, false); m.thinInstanceCount = 0; m.setEnabled(false);
    // drops shed in flight and splashed about when a gob bursts
    const ps = this.drops = new ParticleSystem("gooDrops", 260, scene);
    ps.particleTexture = weapons.puff; ps.emitter = new Vector3(0, -100, 0);
    ps.color1 = new Color4(0.86, 0.78, 0.56, 0.95); ps.color2 = new Color4(0.7, 0.61, 0.4, 0.95); ps.colorDead = new Color4(0.7, 0.62, 0.42, 0);
    ps.minSize = 0.06; ps.maxSize = 0.24; ps.minLifeTime = 0.35; ps.maxLifeTime = 0.9;
    ps.minEmitBox = new Vector3(-0.3, -0.3, -0.3); ps.maxEmitBox = new Vector3(0.3, 0.3, 0.3);
    ps.direction1 = new Vector3(-3, -1, -3); ps.direction2 = new Vector3(3, 4, 3); ps.minEmitPower = 0.5; ps.maxEmitPower = 1.6;
    ps.gravity = new Vector3(0, -G, 0); ps.blendMode = ParticleSystem.BLENDMODE_STANDARD; ps.emitRate = 0; ps.start();
    this._m = new Matrix(); this._q = new Quaternion(); this._s = new Vector3();
  }

  launch(from, at) {
    const d = Math.max(4, Math.hypot(at.x - from.x, at.z - from.z)), T = d / SPEED;
    const v = new Vector3((at.x - from.x) / T, (at.y - from.y + 0.5 * G * T * T) / T, (at.z - from.z) / T);
    this.globs.push({ p: from.clone(), v, t: 0, spin: rnd(0, 6) });
    this.game.sound?.spit?.(from);
  }

  // a gob is gone: burst in the air, on the sand or on the armour
  splash(p, n = 40) { this.drops.emitter = p.clone(); this.drops.manualEmitCount = Math.round(n * Math.max(0.5, Q.particles)); }
  remove(g) { const i = this.globs.indexOf(g); if (i >= 0) this.globs.splice(i, 1); }

  _hitTank(p) {
    const st = this.game.state, c = Math.cos(st.heading), s = Math.sin(st.heading), dx = p.x - st.pos.x, dz = p.z - st.pos.z;
    return Math.abs(dx * c - dz * s) < 2.1 && Math.abs(dx * s + dz * c) < 4.3 && p.y < st.y + 3.1;
  }

  _stick(p) { // smears ride on the turret, so they turn with it
    const inv = this.tank.turret.getWorldMatrix().clone().invert(), at = Vector3.TransformCoordinates(p, inv);
    for (let i = 0; i < 7; i++) {
      const x = Math.max(-1.5, Math.min(1.5, at.x + rnd(-0.7, 0.7))), z = Math.max(-2, Math.min(1.3, at.z + rnd(-0.9, 0.9)));
      const y = this.game.roofAt?.(x, z) ?? 1.0;
      this.smears.push({ x, y, z, r: rnd(0.55, 1.15), life: GOO_TIME * rnd(0.8, 1.1), a: rnd(0, 6) });
    }
    if (this.smears.length > 30) this.smears.splice(0, this.smears.length - 30);
    this.goo = GOO_TIME;
  }

  update(dt) {
    this.goo = Math.max(0, this.goo - dt);
    if (!this.globs.length && !this.smears.length) { if (this.mesh.isEnabled()) { this.mesh.thinInstanceCount = 0; this.mesh.setEnabled(false); } return; }
    for (const g of this.globs.slice()) {
      g.t += dt; g.spin += dt * 5;
      // short steps, so a gob can't pass through the turret between two frames
      for (let i = 0, n = Math.max(1, Math.ceil(dt * 40)); i < n; i++) {
        g.v.y -= G * dt / n; g.p.addInPlace(g.v.scale(dt / n));
        if (this._hitTank(g.p)) {
          this.remove(g); this.splash(g.p, 90); this._stick(g.p);
          this.game.sound?.splat?.(g.p, 1); this.weapons.shake = Math.max(this.weapons.shake, 0.3);
          this.game.haptic?.(0.4); this.game.learn?.on("goo");
          break;
        }
        const gy = this.terrain.heightAt(g.p.x, g.p.z);
        if (g.p.y <= gy) { this.remove(g); g.p.y = gy + 0.1; this.splash(g.p, 45); this.weapons.dustPuff(g.p, 0.3); this.game.sound?.splat?.(g.p, 0.4); break; }
      }
    }
    if (this.globs.length && this.drops.manualEmitCount <= 0) { // a dripping trail
      const g = this.globs[(Math.random() * this.globs.length) | 0]; this.drops.emitter = g.p.clone(); this.drops.manualEmitCount = 2;
    }
    this.smears = this.smears.filter((s) => (s.life -= dt) > 0);
    const list = this._list || (this._list = []); list.length = 0;
    for (const g of this.globs) { // stretched along the flight, wobbling
      const sp = g.v.length(), w = 1.15 + 0.12 * Math.sin(g.spin * 3);
      Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, g.v.scale(1 / sp), this._q);
      Matrix.ComposeToRef(this._s.set(w, 2.1 - w * 0.4, w), this._q, g.p, this._m); list.push(...this._m.m);
    }
    const wm = this.tank.turret.getWorldMatrix();
    for (const s of this.smears) {
      const k = Math.min(1, s.life / 2), drip = 1 + (GOO_TIME - s.life) * 0.05;
      Quaternion.RotationAxisToRef(Vector3.UpReadOnly, s.a, this._q);
      Matrix.ComposeToRef(this._s.set(s.r * k * drip, 0.13 * k, s.r * 0.8 * k), this._q, new Vector3(s.x, s.y + 0.02, s.z), this._m);
      list.push(...this._m.multiply(wm).m);
    }
    this.mesh.setEnabled(list.length > 0);
    this.weapons._fill(this.mesh, "_gooArr", list);
  }
}
