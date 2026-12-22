// The 60 mm mortar. In a Merkava it is loaded and fired from inside, through a slot in the turret roof to the left of
// the main gun (our model has the slot). Its bomb goes up and over: it reaches behind berms and firing ramps where
// the flat-shooting main gun can't.
// Hold the button: a ring on the sand shows where the bomb will land. Let go: it fires.
import { Vector3, Color3, Color4, MeshBuilder, Mesh, PBRMaterial, TransformNode, Quaternion, ParticleSystem } from "@babylonjs/core";
import { smokePS } from "./weapons.js";
import { Q } from "./quality.js";

const G = 9.81;
export const MORTAR_ROUNDS = 12, MORTAR_RELOAD = 3.5;
const MIN = 22, MAX = 180; // m. The real one reaches 2,700 m; the dust hides anything past ~200
export const MORTAR_BLAST = 9; // m
const SLOT = new Vector3(0.83, 0.62, 0.98), UP = 0.5; // the tube's rest place under the slot, and how far it rises (turret space)

export class Mortar {
  constructor(scene, tank, terrain, weapons, game) {
    Object.assign(this, { scene, tank, terrain, weapons, game });
    this.rounds = MORTAR_ROUNDS; this.reload = 0; this.unlocked = false; this.aiming = false; this.rise = 0; this.up = 0; this.shots = []; this.queue = null;
    this.target = new Vector3();
    // the tube: thin steel, painted like the turret, open at the top
    const mat = new PBRMaterial("mortarMat", scene);
    mat.albedoColor = new Color3(0.3, 0.28, 0.21); mat.metallic = 0.25; mat.roughness = 0.72; // turret paint under a film of dust
    const node = this.node = new TransformNode("mortar", scene); node.parent = tank.turret; node.position.copyFrom(SLOT); node.rotation.x = 0.2;
    const prof = [[0.034, 0.0], [0.043, 0.0], [0.043, 0.44], [0.052, 0.45], [0.052, 0.5], [0.034, 0.5], [0.034, 0.05]].map(([r, y]) => new Vector3(r, y, 0));
    this.tube = MeshBuilder.CreateLathe("mortarTube", { shape: prof, tessellation: 14, closed: true, sideOrientation: Mesh.DOUBLESIDE }, scene);
    this.tube.parent = node; this.tube.material = mat; this.tube.isPickable = false; this.tube.receiveShadows = true;
    this.tube.setEnabled(false);
    // the bomb: teardrop body with a tail fin
    const bomb = [[0, 0.17], [0.016, 0.16], [0.03, 0.11], [0.03, 0.05], [0.014, -0.05], [0.012, -0.12], [0.03, -0.12], [0.03, -0.16], [0, -0.16]].map(([r, y]) => new Vector3(r * 1.7, y * 1.7, 0)); // a bit oversize so it can be seen
    this.bomb = MeshBuilder.CreateLathe("mortarBomb", { shape: bomb, tessellation: 10, sideOrientation: Mesh.DOUBLESIDE }, scene);
    this.bomb.material = mat; this.bomb.isPickable = false; this.bomb.setEnabled(false); this.bomb.rotationQuaternion = new Quaternion();
    // where it will land: a ring round the spot, drawn on the screen with the same thin green line as the sights
    // (a ring lying on the sand is seen almost edge-on from the tank and disappears past ~40 m)
    this.svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); this.svg.id = "mortarRing";
    this.path = document.createElementNS("http://www.w3.org/2000/svg", "path"); this.svg.appendChild(this.path); document.body.appendChild(this.svg);
    this._p = new Vector3();
  }

  canFire() { return this.unlocked && this.rounds > 0 && this.reload <= 0 && !this.queue; }
  hold() { if (this.unlocked && this.rounds > 0) { this.aiming = true; if (this.canFire()) this.game.sound?.latch?.(1); } }
  release() {
    if (!this.aiming) return false;
    this.aiming = false;
    if (!this.canFire()) return false;
    this.queue = { at: this.target.clone() }; // goes off as soon as the tube is up
    return true;
  }

  // Where it is aimed: under the sight, but measured on open ground, so a berm or ramp in front doesn't shorten it.
  _aim(want, wantYaw, wantGun) {
    const st = this.game.state, yaw = st.heading + wantYaw;
    const down = Math.tan(Math.max(1e-3, -(wantGun - (st.pitch * Math.cos(wantYaw) - st.roll * Math.sin(wantYaw)))));
    let d = Math.max(MIN, Math.min(MAX, 2.45 / down));
    if (want?.onTarget) d = Math.max(8, Math.min(MAX, Math.hypot(want.x - st.pos.x, want.z - st.pos.z))); // the sight rests on something: drop it there
    const x = st.pos.x + Math.sin(yaw) * d, z = st.pos.z + Math.cos(yaw) * d;
    this.target.set(x, this.terrain.heightAt(x, z), z);
  }

  _drawRing(c, r, dim, toScreen) {
    const N = 40, p = this._p; let d = "", ok = true;
    for (let i = 0; i < N && ok; i++) {
      const a = (i / N) * Math.PI * 2, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
      const s = toScreen(p.set(x, this.terrain.heightAt(x, z) + 0.1, z)); if (!s) ok = false; else d += `${i ? "L" : "M"}${s.x.toFixed(1)} ${s.y.toFixed(1)}`;
    }
    const m = ok && toScreen(p.set(c.x, c.y + 0.1, c.z));
    if (m) d += `ZM${(m.x - 5).toFixed(1)} ${(m.y - 15).toFixed(1)}L${m.x.toFixed(1)} ${(m.y - 9).toFixed(1)}L${(m.x + 5).toFixed(1)} ${(m.y - 15).toFixed(1)}`; // a small "down here" mark over the middle
    this.path.setAttribute("d", ok ? d : ""); this.svg.style.opacity = dim ? 0.4 : 1;
  }

  _launch(at) {
    this.queue = null; this.rounds--; this.reload = MORTAR_RELOAD;
    this.node.computeWorldMatrix(true);
    const wm = this.node.getWorldMatrix(), m = Vector3.TransformCoordinates(new Vector3(0, 0.52, 0), wm);
    const d = Math.hypot(at.x - m.x, at.z - m.z), T = 2.3 + d / 85;
    const v = new Vector3((at.x - m.x) / T, (at.y - m.y + 0.5 * G * T * T) / T, (at.z - m.z) / T);
    this.shots.push({ p: m.clone(), v, t: 0, T, at });
    const w = this.weapons;
    w._pooledFlash(m, 0.7, 0.08, 5); w.hull.v -= 0.25; w.shake = Math.max(w.shake, 0.12);
    const ps = smokePS("mortarSmoke", 40, this.scene); // a round grey puff and a thin column
    ps.emitter = m; ps.minEmitBox = ps.maxEmitBox = Vector3.Zero(); ps.direction1 = new Vector3(-0.8, 2, -0.8); ps.direction2 = new Vector3(0.8, 8, 0.8);
    ps.minEmitPower = 0.5; ps.maxEmitPower = 1; ps.addColorGradient(0, new Color4(1.05, 1.02, 0.96, 0.7)); ps.addColorGradient(1, new Color4(1.1, 1.06, 1, 0));
    ps.addSizeGradient(0, 0.3); ps.addSizeGradient(1, 2.6); ps.minLifeTime = 0.9; ps.maxLifeTime = 2.2; ps.addDragGradient(0, 0.6); ps.addDragGradient(1, 0.97);
    ps.gravity = new Vector3(1, 0.3, 0.4); ps.manualEmitCount = Math.round(28 * Math.max(0.5, Q.particles)); ps.targetStopDuration = 0.1; ps.disposeOnStop = true;
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD; ps.start();
    this.game.sound?.mortar?.();
    this.up = 1.1; // stays up a moment, then drops back inside
  }

  update(dt, want, wantYaw, wantGun, toScreen) {
    this.reload = Math.max(0, this.reload - dt); this.up = Math.max(0, this.up - dt);
    if (this.aiming) this._aim(want, wantYaw, wantGun);
    const out = this.aiming || this.queue || this.up > 0;
    if (out || this.rise > 0) {
      this.rise = Math.max(0, Math.min(1, this.rise + (out ? dt / 0.22 : -dt / 0.5)));
      const e = this.rise * this.rise * (3 - 2 * this.rise);
      this.node.position.y = SLOT.y + UP * e;
      this.tube.setEnabled(this.rise > 0);
    }
    if (this.queue && this.rise >= 1) this._launch(this.queue.at);
    // the ring: while aiming at the aim point, afterwards closing in on the spot as the bomb comes down
    const s = this.shots[this.shots.length - 1];
    const show = this.aiming || this.queue || s;
    if (!!show !== this._shown) { this._shown = !!show; this.svg.style.display = show ? "block" : "none"; }
    if (show) {
      const c = this.aiming ? this.target : this.queue ? this.queue.at : s.at;
      const r = this.aiming || this.queue || !s ? MORTAR_BLAST * 0.55 : MORTAR_BLAST * 0.55 * Math.max(0.15, 1 - s.t / s.T);
      this._drawRing(c, r, this.aiming && !this.canFire(), toScreen);
    }
    for (const b of this.shots.slice()) {
      b.t += dt; b.v.y -= G * dt; b.p.addInPlace(b.v.scale(dt));
      if (b.t < b.T && b.p.y > this.terrain.heightAt(b.p.x, b.p.z)) continue;
      this.shots.splice(this.shots.indexOf(b), 1);
      const p = b.at.clone(); p.y = this.terrain.heightAt(p.x, p.z);
      this.weapons._explode(p, true, 0.6);
      for (const t of this.weapons.targets.slice()) t.onBlast?.(p, null, { radius: MORTAR_BLAST, damage: 30 });
    }
    const b = this.shots[this.shots.length - 1];
    this.bomb.setEnabled(!!b);
    if (b) { this.bomb.position.copyFrom(b.p); Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, b.v.normalizeToNew(), this.bomb.rotationQuaternion); }
  }
}
