// The 60 mm mortar. In a Merkava it is loaded and fired from inside, through a slot in the turret roof to the left of
// the main gun (our model has the slot). Its bomb goes up and over: it reaches behind berms and firing ramps where
// the flat-shooting main gun can't.
// Hold the button: the gun's sight gives way to a circle on the sand, tied to the tank by the arc the bomb will fly.
// Slide the finger: the circle moves. Let go: it fires (Gal 2026-12-23).
import { Vector3, Color3, Color4, MeshBuilder, Mesh, PBRMaterial, TransformNode, Quaternion, ParticleSystem } from "./babylon.js";
import { smokePS, START } from "./weapons.js";
import { Q } from "./quality.js";

const G = 9.81;
export const MORTAR_RELOAD = 2.4; // s: 25 bombs a minute, between the 20 a real 60 mm crew keeps up and the 30 it can do for a few minutes (Gal 2026-12-29: a little faster). Too short a gap for an RPG man to finish aiming, so steady fire pins him (Gal 2026-12-27)
const MIN = 22, MAX = 180; // m. The real one reaches 2,700 m; the dust hides anything past ~200
const YAW_PX = 0.0042, DIST_PX = 0.011; // how the circle follows the finger: rad per pixel sideways, share of the distance per pixel up or down
const PAN_AT = 0.45, SIDE = 0.72; // rad off the middle of the screen where the view starts to turn after the circle, and the furthest it goes
const flight = (d) => 2.3 + d / 85; // s in the air
export const MORTAR_BLAST = 9; // m
const SLOT = new Vector3(0.83, 0.62, 0.98), UP = 0.5; // the tube's rest place under the slot, and how far it rises (turret space)

export class Mortar {
  constructor(scene, tank, terrain, weapons, game) {
    Object.assign(this, { scene, tank, terrain, weapons, game });
    this.reload = 0; this.bombs = START.mortar; this.side = 0; this.dist = 60; this.view = 0; this.unlocked = false; this.aiming = false; this.rise = 0; this.up = 0; this.shots = []; this.queue = null;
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
    this.bombMeshes = [this.bomb, this.bomb.clone("mortarBomb2")]; // a far bomb flies longer than the reload: two can be in the air
    // where it will land: a ring round the spot, drawn on the screen with the same thin green line as the sights
    // (a ring lying on the sand is seen almost edge-on from the tank and disappears past ~40 m)
    this.svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); this.svg.id = "mortarRing";
    const line = (cls) => { const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("class", cls); this.svg.appendChild(p); return p; };
    this.path = line("spot"); this.arc = line("arc"); document.body.appendChild(this.svg);
    this._p = new Vector3();
  }

  hold() {
    if (!this.unlocked || this.aiming) return;
    if (this.bombs <= 0) { this.game.sound?.dry?.(); return; }
    this.aiming = true; this.queue = null; this.start = true; this.side = 0;
  }
  // the finger slid this many pixels while holding
  drag(dx, dy) {
    if (!this.aiming) return;
    this.side = Math.max(-SIDE, Math.min(SIDE, this.side - dx * YAW_PX));
    this.dist = Math.max(MIN, Math.min(MAX, this.dist * Math.exp(-dy * DIST_PX)));
  }
  release() {
    if (!this.aiming) return false;
    this.aiming = false;
    this.queue = { at: this.target.clone() }; // goes off as soon as the tube is up and loaded
    return true;
  }
  // where the circle is now, and how much of its size is left as the bomb comes down (while aiming, the map shows it too: src/minimap.js)
  get spot() {
    if (this.aiming) return this.start ? null : { at: this.target, k: 1 }; if (this.queue) return { at: this.queue.at, k: 1 };
    const s = this.shots[this.shots.length - 1]; return s ? { at: s.at, k: Math.max(0.15, 1 - s.t / s.T) } : null;
  }
  cancel() { this.aiming = false; this.queue = null; }

  // The circle starts where the sight was (measured on open ground, so a berm or ramp in front doesn't shorten it), then
  // it is the finger's: so far to the side of the middle of the screen, so far away.
  _aim(dt, want, wantYaw, wantGun) {
    const st = this.game.state, view = this.game.view;
    if (this.start) {
      this.start = false;
      const down = Math.tan(Math.max(1e-3, -(wantGun - (st.pitch * Math.cos(wantYaw) - st.roll * Math.sin(wantYaw)))));
      this.dist = Math.max(MIN, Math.min(120, want?.onTarget ? Math.hypot(want.x - st.pos.x, want.z - st.pos.z) : 2.45 / down));
    }
    const over = Math.abs(this.side) - PAN_AT; // held out at the side: the view turns after it, so any direction can be reached
    if (over > 0) view.yaw += Math.sign(this.side) * over * 3.2 * dt;
    const yaw = view.yaw + this.side, x = st.pos.x + Math.sin(yaw) * this.dist, z = st.pos.z + Math.cos(yaw) * this.dist;
    this.target.set(x, this.terrain.heightAt(x, z), z);
  }

  _spot(c, r, toScreen) {
    const N = 40, p = this._p; let d = "";
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
      const s = toScreen(p.set(x, this.terrain.heightAt(x, z) + 0.1, z)); if (!s) return "";
      d += `${i ? "L" : "M"}${s.x.toFixed(1)} ${s.y.toFixed(1)}`;
    }
    return d + "Z";
  }

  // the way the bomb will go, from the tube to the middle of the circle: the very sum _launch uses
  _path(at, toScreen) {
    const m = this._mouth(), T = flight(Math.hypot(at.x - m.x, at.z - m.z)), vy = (at.y - m.y + 0.5 * G * T * T) / T, p = this._p, N = 36; let d = "";
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * T, s = toScreen(p.set(m.x + (at.x - m.x) * (i / N), m.y + vy * t - 0.5 * G * t * t, m.z + (at.z - m.z) * (i / N)));
      if (s) d += `${d ? "L" : "M"}${s.x.toFixed(1)} ${s.y.toFixed(1)}`;
    }
    return d;
  }
  _mouth() { this.node.computeWorldMatrix(true); return Vector3.TransformCoordinates(new Vector3(0, 0.52, 0), this.node.getWorldMatrix()); }

  _launch(at) {
    this.queue = null; this.reload = MORTAR_RELOAD; this.bombs--;
    const m = this._mouth();
    const d = Math.hypot(at.x - m.x, at.z - m.z), T = flight(d);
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
    if (this.bombs > 0 && this.reload > 0.9 && this.reload - dt <= 0.9) this.game.sound?.mortarLoad?.(); // the next bomb goes in
    this.reload = Math.max(0, this.reload - dt); this.up = Math.max(0, this.up - dt);
    if (this.aiming) this._aim(dt, want, wantYaw, wantGun);
    this.view += ((this.aiming ? 1 : 0) - this.view) * (1 - Math.exp(-dt * 7)); // the camera lifts a little while aiming (main.js)
    const out = this.aiming || this.queue || this.up > 0;
    if (out || this.rise > 0) {
      this.rise = Math.max(0, Math.min(1, this.rise + (out ? dt / 0.22 : -dt / 0.5)));
      const e = this.rise * this.rise * (3 - 2 * this.rise);
      this.node.position.y = SLOT.y + UP * e;
      this.tube.setEnabled(this.rise > 0);
    }
    if (this.queue && this.rise >= 1 && this.reload <= 0) this._launch(this.queue.at);
    // the ring: while aiming at the aim point, afterwards closing in on the spot as the bomb comes down
    const s = this.shots[this.shots.length - 1];
    const show = this.aiming || this.queue || s;
    if (!!show !== this._shown) { this._shown = !!show; this.svg.style.display = show ? "block" : "none"; }
    if (show) {
      const { at: c, k } = this.spot, r = MORTAR_BLAST * 0.55 * k;
      this.path.setAttribute("d", this._spot(c, r, toScreen));
      this.arc.setAttribute("d", this.aiming || this.queue ? this._path(c, toScreen) : "");
    }
    for (const b of this.shots.slice()) {
      b.t += dt; b.v.y -= G * dt; b.p.addInPlace(b.v.scale(dt));
      if (!b.heard && b.T - b.t < (this.game.sound?.FALL || 0)) { b.heard = true; this.game.sound.bombFall(b.at); }
      if (b.t < b.T && b.p.y > this.terrain.heightAt(b.p.x, b.p.z)) continue;
      this.shots.splice(this.shots.indexOf(b), 1);
      const p = b.at.clone(); p.y = this.terrain.heightAt(p.x, p.z);
      this.weapons._explode(p, true, 0.6);
      for (const t of this.weapons.targets.slice()) t.onBlast?.(p, null, { radius: MORTAR_BLAST, damage: 30 });
    }
    this.bombMeshes.forEach((mesh, i) => {
      const b = this.shots[i]; mesh.setEnabled(!!b);
      if (b) { mesh.position.copyFrom(b.p); Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, b.v.normalizeToNew(), mesh.rotationQuaternion); }
    });
  }
}
