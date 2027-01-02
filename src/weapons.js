// The Merkava 4's weapons: the 120 mm main gun, the coaxial 7.62 mm machine gun and the smoke grenade launchers.
// Shells fly on a real ballistic path, land on the sand and explode; everything kicks up the fine powder.
import { pace } from "./pace.js";
import { addCloud, ageClouds, ageGust, blowAway, gusty } from "./smokewind.js";
import { Q } from "./quality.js";
import { layOn } from "./firecontrol.js";
import {
  Vector3, Color3, Color4, Matrix, Quaternion, MeshBuilder, StandardMaterial, DynamicTexture, ParticleSystem,
  PointLight, Mesh, TransformNode, Scalar, Texture,
} from "./babylon.js";

const G = 9.81;
const CHARGE = 0.32;          // s of wind-up before the shot
const SHELL_SPEED = 1150;     // m/s (a little slower than a real round, so the tracer can be seen)
const RELOAD = 4.5;           // s per round
// Ammunition, in single rounds (Gal 2026-12-25). START: what the game begins with. FULL: what an ammunition drop fills up to, so
// the most the tank ever holds from the first refill on. Shells: half of the real tank's 48. Machine gun: four belts of 200.
// Smoke: 2 presses of 6 grenades = the real tank's 12. The mortar's 10 is our suggestion, not settled yet.
export const START = { shells: 10, mg: 200, mortar: 10, smoke: 2 };
export const FULL = { shells: 24, mg: 800, mortar: 10, smoke: 2 };
const READY_ROUNDS = 10;      // rounds in the ready magazine. The rest is stowed in the hull and brought up when the magazine is empty
const MAG_REFILL = 14;        // s to refill the ready magazine from the hull stowage
const MG_RATE = 11;           // rounds per second
const MG_HEAT_TIME = 7;       // s of fire until the barrel overheats
const MG_COOL_TIME = 4;       // s to cool down once overheated
const MG_BELT = 200;          // rounds in a belt
export const MG_BELT_SWAP = 6; // s for the crew to feed in a new belt
const MG_SPEED = 820;
const SMOKE_SALVOS = START.smoke;
const WIND = new Vector3(1.6, 0, 0.55); // the same breeze that carries the dust

function glowTexture(scene, name, stops) {
  const S = 128;
  const t = new DynamicTexture(name, { width: S, height: S }, scene, false);
  const c = t.getContext();
  c.clearRect(0, 0, S, S);
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  for (const [o, col] of stops) g.addColorStop(o, col);
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  t.hasAlpha = true; t.update();
  return t;
}

function puffTexture(scene) {
  const S = 128;
  const t = new DynamicTexture("wpuff", { width: S, height: S }, scene, false);
  const c = t.getContext();
  c.clearRect(0, 0, S, S);
  for (const [x, y, r, a] of [[64, 64, 60, 0.6], [46, 56, 34, 0.4], [82, 70, 32, 0.4], [60, 84, 30, 0.35], [72, 44, 28, 0.35]]) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g; c.fillRect(0, 0, S, S);
  }
  t.hasAlpha = true; t.update();
  return t;
}

// Animated smoke sprite sheet from the Babylon.js asset library (CC BY 4.0, credited in src/credits.js).
// Real billowing smoke frames look far more natural than a drawn blob.
let sheetTex = null;
// effects share their textures: when one burns out it must not throw away the texture the others use
export function keepTexture(ps) {
  const dispose = ps.dispose.bind(ps);
  ps.dispose = () => dispose(false);
}
export function smokePS(name, capacity, scene) {
  if (!sheetTex) sheetTex = new Texture("fx/Smoke_SpriteSheet_8x8.webp", scene);
  const ps = new ParticleSystem(name, capacity, scene, null, true);
  ps.particleTexture = sheetTex;
  keepTexture(ps);
  ps.spriteCellWidth = ps.spriteCellHeight = 128;
  ps.startSpriteCellID = 0; ps.endSpriteCellID = 63;
  ps.spriteRandomStartCell = true;
  ps.spriteCellChangeSpeed = 0.25; // slow churn
  ps.spriteCellLoop = true;
  // fade far clouds by their own alpha. (Not textureMask: Babylon fills a masked-out texture with solid colour,
  // which drew far smoke as white squares with dark puffs in them - Gal's screenshot.)
  ps._fade = 1;
  const update = ps.updateFunction;
  ps.updateFunction = (list) => {
    update(list);
    if (ps._fade < 0.999) for (const q of list) q.color.a *= ps._fade;
  };
  farFade.add(ps); ps.onDisposeObservable.add(() => farFade.delete(ps));
  return ps;
}
// Smoke and dust clouds thin out into the haze with distance. Without this the fog turned a far smoke
// screen into one flat, solid, sand-coloured dome on the horizon (Gal's "solid circle" bug).
const farFade = new Set();
function fadeFarClouds(cam) {
  for (const ps of farFade) {
    const e = ps.emitter;
    if (!e || e.x === undefined) continue;
    const d = Math.max(0, Vector3.Distance(cam, e.position ?? e) - 40);
    const f = Math.exp(-Math.pow((d * 0.0065) / (ps._reach || 1), 2)); // _reach: how much further than usual it can be seen
    ps._fade = f * f;
  }
}

export class Weapons {
  constructor(scene, tank, terrain, onKick) {
    this.scene = scene; this.tank = tank; this.terrain = terrain; this.onKick = onKick;
    this.targets = []; // things that can be hit (the spider): hitTest(a, b) -> point or null, onHit(point, big, velocity)
    this.puff = puffTexture(scene);
    if (!sheetTex) sheetTex = new Texture("fx/Smoke_SpriteSheet_8x8.webp", scene); // load now, not on first shot
    // warm-up: draw each kind of smoke once, out of sight, so its shader is ready before the first shot
    for (const blend of [ParticleSystem.BLENDMODE_ONEONE, ParticleSystem.BLENDMODE_STANDARD]) {
      const w = smokePS("warmup", 4, scene);
      w.emitter = new Vector3(0, -50, 0); w.blendMode = blend;
      w.manualEmitCount = 2; w.targetStopDuration = 0.5; w.disposeOnStop = true;
      w.start();
    }
    this.flashTex = glowTexture(scene, "flash", [[0, "rgba(255,250,220,1)"], [0.25, "rgba(255,200,90,0.9)"], [0.6, "rgba(255,120,30,0.35)"], [1, "rgba(255,90,0,0)"]]);

    // ---- where the guns are (gun pivot's own coordinates) ----
    const tip = tank.barrelTip;
    tip.computeWorldMatrix(true);
    const bb = tip.getBoundingInfo().boundingBox;
    const toGun = tank.gun.getWorldMatrix().clone().invert();
    const muzzleW = new Vector3((bb.minimumWorld.x + bb.maximumWorld.x) / 2, (bb.minimumWorld.y + bb.maximumWorld.y) / 2, bb.maximumWorld.z);
    this.muzzle = Vector3.TransformCoordinates(muzzleW, toGun);
    this.coax = this.muzzle.add(new Vector3(-0.34, -0.06, -2.75)); // beside the gun, on the mantlet (gunner's right)
    this.recoilParts = ["barrel_2", "barrel_tip"].map((n) => scene.getNodeByName(n)).filter(Boolean)
      .map((m) => ({ m, z: m.position.z, dir: Vector3.TransformNormal(new Vector3(0, 0, 1), m.parent.getWorldMatrix().clone().invert().multiply(tank.gun.getWorldMatrix())).normalize() }));
    this.recoil = 0;

    // ---- muzzle flashes ----
    const flashMat = new StandardMaterial("flashMat", scene);
    flashMat.diffuseTexture = this.flashTex; flashMat.emissiveTexture = this.flashTex; flashMat.opacityTexture = this.flashTex;
    flashMat.disableLighting = true; flashMat.backFaceCulling = false;
    flashMat.alphaMode = 1; // additive
    flashMat.fogEnabled = false;
    this.flash = MeshBuilder.CreatePlane("muzzleFlash", { size: 1 }, scene);
    this.flash.material = flashMat; this.flash.billboardMode = Mesh.BILLBOARDMODE_ALL;
    this.flash.isVisible = false; this.flash.isPickable = false;
    // spare flashes for impacts and grenade bursts, made up front so firing never has to build meshes
    this.flashPool = Array.from({ length: 8 }, (_, i) => { const f = this.flash.clone("flash" + i); f.isVisible = false; return f; });
    this.flashLong = MeshBuilder.CreatePlane("muzzleFlashLong", { width: 1, height: 1 }, scene); // the long tongue of fire
    this.flashLong.material = flashMat; this.flashLong.parent = tank.gun; this.flashLong.isVisible = false; this.flashLong.isPickable = false;
    this.flashLong.rotation.x = Math.PI / 2;
    this.flashLong.scaling.set(1.4, 5, 1); this.flashLong.computeWorldMatrix(true); // stretched from the start: a stretched thing is drawn by a program of its own, and it should be built in the lobby
    this.mgFlash = MeshBuilder.CreatePlane("mgFlash", { size: 0.35 }, scene);
    this.mgFlash.material = flashMat; this.mgFlash.billboardMode = Mesh.BILLBOARDMODE_ALL;
    this.mgFlash.isVisible = false; this.mgFlash.isPickable = false;
    this.light = new PointLight("gunLight", Vector3.Zero(), scene);
    this.light.diffuse = new Color3(1, 0.75, 0.4); this.light.intensity = 0; this.light.range = 60;
    this.impactLight = new PointLight("impactLight", Vector3.Zero(), scene);
    this.impactLight.diffuse = new Color3(1, 0.7, 0.35); this.impactLight.intensity = 0; this.impactLight.range = 50;
    this.flashTime = 0; this.mgFlashTime = 0;
    this.hull = { x: 0, v: 0, target: 0 }; this.charge = null; this.lastShot = null;
    this._makeRing(scene);

    // ---- tracers ----
    const tracerMat = new StandardMaterial("tracerMat", scene);
    tracerMat.emissiveColor = new Color3(1, 0.5, 0.2); tracerMat.disableLighting = true; tracerMat.fogEnabled = false; // tracers burn bright through the dust
    this.tracerMesh = MeshBuilder.CreateCylinder("tracer", { height: 1, diameter: 1, tessellation: 5 }, scene);
    this.tracerMesh.material = tracerMat; this.tracerMesh.isPickable = false;
    this.tracerMesh.alwaysSelectAsActiveMesh = true;
    this.tracerMesh.thinInstanceSetBuffer("matrix", new Float32Array(16), 16, false);
    this.tracerMesh.thinInstanceCount = 0;
    this.projectiles = [];

    // ---- craters ----
    const ct = new DynamicTexture("crater", { width: 128, height: 128 }, scene, true);
    const cc = ct.getContext();
    cc.clearRect(0, 0, 128, 128);
    let g = cc.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(70,58,42,0.65)"); g.addColorStop(0.45, "rgba(95,80,60,0.45)");
    g.addColorStop(0.7, "rgba(240,232,212,0.35)"); g.addColorStop(1, "rgba(240,232,212,0)");
    cc.fillStyle = g; cc.fillRect(0, 0, 128, 128);
    ct.hasAlpha = true; ct.update();
    const cm = new StandardMaterial("craterMat", scene);
    cm.diffuseTexture = ct; cm.useAlphaFromDiffuseTexture = true; cm.specularColor = new Color3(0, 0, 0);
    cm.zOffset = -2; cm.backFaceCulling = false;
    this.crater = MeshBuilder.CreateGround("crater", { width: 1, height: 1 }, scene);
    this.crater.material = cm; this.crater.isPickable = false; this.crater.alwaysSelectAsActiveMesh = true;
    this.craterBuf = new Float32Array(16 * 60);
    const hidden = Matrix.Translation(0, -1000, 0);
    for (let i = 0; i < 60; i++) hidden.copyToArray(this.craterBuf, i * 16);
    this.crater.thinInstanceSetBuffer("matrix", this.craterBuf, 16, false);
    this.nextCrater = 0;

    // ---- smoke grenades in flight ----
    const gm = new StandardMaterial("grenadeMat", scene);
    gm.diffuseColor = new Color3(0.3, 0.32, 0.25);
    this.grenadeMesh = MeshBuilder.CreateSphere("grenade", { diameter: 0.12, segments: 4 }, scene);
    this.grenadeMesh.material = gm; this.grenadeMesh.isVisible = false;
    this.grenades = [];
    // burning phosphorus pellets from the smoke grenades
    const pelMat = new StandardMaterial("pelletMat", scene);
    pelMat.emissiveColor = new Color3(1, 0.95, 0.8); pelMat.disableLighting = true; pelMat.fogEnabled = false;
    this.pelletMesh = MeshBuilder.CreateSphere("pellet", { diameter: 1, segments: 3 }, scene);
    this.pelletMesh.material = pelMat; this.pelletMesh.isPickable = false; this.pelletMesh.alwaysSelectAsActiveMesh = true;
    this.pelletMesh.thinInstanceSetBuffer("matrix", new Float32Array(16), 16, false);
    this.pelletMesh.thinInstanceCount = 0;
    this.pellets = []; this._pm = new Matrix();

    // ---- state the HUD shows ----
    this.rearm();
    this.reload = 0;
    this.mgHeat = 0; this.mgOverheat = false; this.mgCooldown = 0; this.mgCount = 0;
    this.smokeCooldown = 0;
    this.shake = 0;
  }

  // a full load of everything
  rearm() {
    this.ready = this.stowed = this.refill = 0; this.addShells(START.shells);
    this.belt = this.mgStowed = this.beltSwap = 0; this.addMg(START.mg); // belt: rounds in the gun, mgStowed: rounds in spare belts, beltSwap: s left until the new belt is in
    this.smoke = SMOKE_SALVOS;
  }

  // ---------- helpers ----------
  _gunWorld(local) { return Vector3.TransformCoordinates(local, this.tank.gun.getWorldMatrix()); }
  _gunDir() { return Vector3.TransformNormal(new Vector3(0, 0, 1), this.tank.gun.getWorldMatrix()).normalize(); }

  // which way a round leaves: along the gun, or exactly at the man the sight is on (firecontrol.js)
  _laid(from, speed) { const d = this._gunDir(); return layOn(window.__game, this._gunWorld(this.muzzle), d, speed, from) || d; }

  // The machine gun sits beside the cannon and its rounds are slower, so along the gun they pass beside what the sight is on, or fall
  // short of it. They are laid on the very point the sight shows (Gal 2027-01-02: bursts at the cars on the range went into the sand)
  _mgLaid(m) {
    const gun = this._gunDir(), man = layOn(window.__game, this._gunWorld(this.muzzle), gun, MG_SPEED, m); if (man) return man;
    const p = this.predictImpact(), d = p.subtract(m), far = d.length(); if (p.far || far < 10) return gun;
    if (p.unit?.kind === "soft") { const c = p.unit.pos.subtract(p), l = c.length(); d.addInPlace(c.scale(Math.min(0.35, l) / (l || 1))); } // at a car's very edge half the burst went past it: a hand's breadth in
    d.y += 0.5 * G * (far / MG_SPEED) ** 2; return d.normalize();
  }

  // where a shell fired now would land (for the aiming marker)
  predictImpact() {
    let p = this._gunWorld(this.muzzle), v = this._laid(p, SHELL_SPEED).scale(SHELL_SPEED);
    const dt = 0.01;
    let seg = p; // targets (spider, range, camp) are checked on three straight ~230 m legs of the flight (the arc sags only ~0.2 m over each)
    for (let i = 1; i <= 400; i++) {
      const q = p.add(v.scale(dt));
      v.y -= G * dt;
      if (q.y <= this.terrain.heightAt(q.x, q.z)) return this._targetOn(seg, q) || q;
      if (i <= 24 && this.ridges?.()) { const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, h = this.terrain.heightAt(mx, mz); if ((p.y + q.y) / 2 <= h) { const e = new Vector3(mx, h, mz); return this._targetOn(seg, e) || e; } }
      if (i % 20 === 0 && i <= 60) { const t = this._targetOn(seg, q); if (t) return this._sandBefore(t) || t; seg = q; }
      p = q;
    }
    // Aimed level or above the horizon (e.g. on a firing ramp) the shell never lands within reach:
    // still show the sights, on the flight path far out, with no range number.
    p.far = true;
    return p;
  }

  // a low sand heap just in front of a target stops the shell, though the long steps above pass over it
  _sandBefore(t) {
    const m = this._gunWorld(this.muzzle), d = Vector3.Distance(m, t);
    for (let k = Math.max(3, d - 30); k < d - 0.5; k += 1.5) { const q = Vector3.Lerp(m, t, k / d); if (q.y <= this.terrain.heightAt(q.x, q.z)) return q; }
    return null;
  }

  _targetOn(a, b) {
    let best = null, bd = Infinity; // the nearest one: what stands in front is what gets hit
    for (const tg of this.targets) {
      const h = tg.hitTest(a, b), d = h ? Vector3.DistanceSquared(a, h) : Infinity;
      if (d < bd) { bd = d; best = h; h.onTarget = true; h.target = tg; h.unit = tg._hit || null; } // unit: which one of a brood
    }
    return best;
  }

  // ---------- main gun ----------
  // ammunition taken on board: first what is ready to fire, then the stowage
  addShells(n) { const up = Math.min(n, READY_ROUNDS - this.ready); this.ready += up; this.stowed += n - up; if (up > 0) this.refill = 0; }
  addMg(n) { const up = Math.min(n, MG_BELT - this.belt); this.belt += up; this.mgStowed += n - up; if (up > 0) this.beltSwap = 0; }
  get shellsLeft() { return this.ready + this.stowed; }
  get mgLeft() { return this.belt + this.mgStowed; }

  canFire() { return this.reload <= 0 && this.ready > 0; }
  // Firing is staged like an anime action beat (Gal's direction: dramatised action):
  //   1. wind-up, about a third of a second: the tank leans a touch forward and the dusty air round
  //      the muzzle is sucked in towards it in streaks
  //   2. release: flash, blast ring, the tank slams back on its suspension
  //   3. the shell spirals out through the dust wall, opening a tunnel that slowly closes behind it
  // (A real Merkava fires instantly, and its fin-stabilised round spins only slowly. Kept dramatic on purpose.)
  fire() {
    if (!this.canFire() || this.charge || this.held?.()) return false; // held: the turret is spinning
    this.charge = { t: 0, dur: CHARGE };
    this.hull.target = 0.06; // lean in
    this._suckIn();
    window.__game?.sound?.charge?.();
    return true;
  }

  _release() {
    this.charge = null;
    this.ready--; this.reload = RELOAD;
    const m = this._gunWorld(this.muzzle), dir = this._gunDir();
    this.hull.target = 0; this.hull.v -= 2.6; // slammed back by the blast
    this._ring(m.add(dir.scale(1.5)), dir);
    this.lastShot = { start: m.clone(), dir: dir.clone(), t: 0 };
    const shell = { p: m.clone(), v: this._laid(m, SHELL_SPEED).scale(SHELL_SPEED), life: 5, big: true }; this.projectiles.push(shell); window.__game?.rpgLesson?.shot(shell); // the first one in the ambush: in slow motion
    // flash, light, recoil, blast
    this.flashTime = 0.09;
    this.flash.position.copyFrom(m.add(dir.scale(1.2)));
    this.light.position.copyFrom(m.add(dir.scale(4)).add(new Vector3(0, -0.6, 0))); this.light.intensity = 18; // the fireball lights the sand and hull orange
    this.light.range = 85;
    this.recoil = 1;
    this.shake = Math.max(this.shake, 0.35);
    this.onKick?.(1);
    window.__game?.sound?.cannon();
    this._fireball(m, dir);
    this._muzzleBlast(m, dir);
    window.__game?.brood?.muzzle(m, dir); // the blast throws small ones off their feet
    this._wisps();
    if (this.ready === 0 && this.stowed > 0) this.refill = MAG_REFILL;
    return true;
  }

  // write instance matrices into a reused buffer (grows only when needed) instead of a new one every frame
  _fill(mesh, key, list) {
    let arr = this[key];
    if (!arr || arr.length < list.length) {
      arr = this[key] = new Float32Array(Math.max(16 * 64, list.length * 2));
      mesh.thinInstanceSetBuffer("matrix", arr, 16, false);
    }
    if (list.length === 0 && mesh.thinInstanceCount === 0) return;
    arr.set(list);
    mesh.thinInstanceCount = list.length / 16;
    mesh.thinInstanceBufferUpdated("matrix");
  }

  // Air drawn into the muzzle: streaks of dust from a few metres round, rushing in and vanishing at it.
  _suckIn() {
    const s = this.scene, m = this._gunWorld(this.muzzle);
    const ps = new ParticleSystem("suckIn", 400, s);
    keepTexture(ps);
    ps.particleTexture = this.puff;
    ps.emitter = m;
    ps.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED; // drawn as streaks along their motion
    ps.startPositionFunction = (wm, pos) => {
      const r = 2.5 + Math.random() * 4, a = Math.random() * Math.PI * 2, b = Math.acos(Math.random() * 2 - 1);
      pos.set(m.x + r * Math.sin(b) * Math.cos(a), m.y + r * Math.cos(b) * 0.6, m.z + r * Math.sin(b) * Math.sin(a));
    };
    ps.startDirectionFunction = (wm, dir, p) => { // arrive at the muzzle as the charge ends
      const life = Math.max(0.05, CHARGE - (this.charge?.t || 0));
      p.lifeTime = life;
      dir.copyFrom(m.subtract(p.position).scaleInPlace(1 / life));
    };
    ps.minEmitPower = ps.maxEmitPower = 1;
    ps.addColorGradient(0, new Color4(0.95, 0.9, 0.8, 0)); ps.addColorGradient(0.3, new Color4(0.98, 0.94, 0.85, 0.7));
    ps.addColorGradient(1, new Color4(1, 0.97, 0.9, 0.2));
    ps.minSize = 0.06; ps.maxSize = 0.14; ps.minScaleY = 3; ps.maxScaleY = 6;
    ps.minLifeTime = ps.maxLifeTime = CHARGE;
    ps.emitRate = 700 * Q.particles; ps.targetStopDuration = CHARGE * 0.85; ps.disposeOnStop = true;
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    ps.start();
  }

  // The shell's wake: dust spun round its path in a corkscrew, thrown outwards.
  _swirl(a, b, travel) {
    if (!this.swirlPS) {
      const ps = this.swirlPS = smokePS("shellSwirl", 1500, this.scene);
      ps.emitter = new Vector3();
      ps.addColorGradient(0, new Color4(1.0, 0.95, 0.85, 0)); ps.addColorGradient(0.08, new Color4(1.0, 0.95, 0.86, 0.45));
      ps.addColorGradient(1, new Color4(0.95, 0.9, 0.8, 0));
      ps.addSizeGradient(0, 0.6); ps.addSizeGradient(1, 4);
      ps.minLifeTime = 1.2; ps.maxLifeTime = 2.6;
      ps.minEmitPower = ps.maxEmitPower = 1;
      ps.addDragGradient(0, 0.4); ps.addDragGradient(1, 0.95);
      ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
      ps.emitRate = 0;
      ps.startPositionFunction = (wm, pos, p) => {
        const sg = this._seg, t = Math.random();
        const d = Vector3.Lerp(sg.a, sg.b, t), along = sg.travel - (1 - t) * sg.len;
        const ang = along * 0.35; // one turn about every 18 m
        const u = sg.u, v = sg.v, r = 0.5;
        pos.copyFrom(d.add(u.scale(Math.cos(ang) * r)).add(v.scale(Math.sin(ang) * r)));
        p._swirl = { u, v, ang };
      };
      ps.startDirectionFunction = (wm, dir, p) => { // round the path and outwards: the corkscrew opens up
        const { u, v, ang } = p._swirl;
        const out = u.scale(Math.cos(ang)).add(v.scale(Math.sin(ang)));
        const tan = u.scale(-Math.sin(ang)).add(v.scale(Math.cos(ang)));
        dir.copyFrom(out.scale(5).add(tan.scale(9)));
      };
      ps.start();
    }
    const dir = b.subtract(a), len = dir.length();
    if (len < 1e-3) return;
    dir.scaleInPlace(1 / len);
    const u = Vector3.Cross(dir, Vector3.Up()).normalize(), v = Vector3.Cross(u, dir).normalize();
    this._seg = { a, b, len, travel, u, v };
    if (travel < 350) this.swirlPS.manualEmitCount = Math.round(Math.min(len, 40) * 4 * Q.particles);
  }

  // Anime-style blast ring: a bright disc-shaped ring bursting out round the muzzle, across the shot.
  _makeRing(scene) {
    const S = 128, tex = new DynamicTexture("ringTex", { width: S, height: S }, scene, false), c = tex.getContext();
    const g = c.createRadialGradient(S / 2, S / 2, S * 0.28, S / 2, S / 2, S / 2);
    g.addColorStop(0, "rgba(255,248,230,0)"); g.addColorStop(0.55, "rgba(255,246,225,0.9)"); g.addColorStop(0.75, "rgba(255,240,215,0.35)"); g.addColorStop(1, "rgba(255,240,215,0)");
    c.fillStyle = g; c.fillRect(0, 0, S, S); tex.hasAlpha = true; tex.update();
    this.rings = [0, 1].map((i) => {
      const mat = new StandardMaterial("ringMat" + i, scene); // one each (own fade), sharing the texture
      mat.diffuseTexture = tex; mat.useAlphaFromDiffuseTexture = true; mat.disableLighting = true;
      mat.emissiveColor = new Color3(1, 1, 1); mat.backFaceCulling = false; mat.disableDepthWrite = true;
      const r = MeshBuilder.CreatePlane("blastRing" + i, { size: 1 }, scene);
      r.material = mat; r.isPickable = false;
      r.position.y = -1000; // parked out of sight when idle (kept "visible" so it is compiled before the first shot)
      return r;
    });
  }
  _ring(pos, dir) {
    const s = this.scene;
    this.rings.forEach((r, i) => {
      r.position.copyFrom(pos.add(dir.scale(i * 2.5)));
      r.lookAt(r.position.add(dir)); // face along the shot
      let t = -i * 0.03;
      const o = s.onBeforeRenderObservable.add(() => {
        t += s.getEngine().getDeltaTime() / 1000 * pace.world;
        const k = Math.max(0, t) / 0.32;
        r.scaling.setAll(1 + Math.pow(k, 0.5) * (i ? 9 : 14));
        r.material.alpha = Math.max(0, 1 - k) * (i ? 0.6 : 0.9);
        if (k >= 1) { r.position.y = -1000; s.onBeforeRenderObservable.remove(o); }
      });
    });
  }

  // show a spare flash for a moment: it fades out over `fade` seconds, growing by `grow` per second
  _pooledFlash(pos, size, fade, grow = 0) {
    const f = this.flashPool.find((x) => !x.isVisible);
    if (!f) return;
    f.position.copyFrom(pos); f.scaling.setAll(size); f.visibility = 1; f.isVisible = true;
    const s = this.scene;
    let t = 0;
    const o = s.onBeforeRenderObservable.add(() => {
      t += s.getEngine().getDeltaTime() / 1000 * pace.world;
      f.scaling.setAll(size + t * grow); f.visibility = Math.max(0, 1 - t / fade);
      if (t > fade + 0.03) { s.onBeforeRenderObservable.remove(o); f.isVisible = false; }
    });
  }

  // From Gal's slow-motion video: a faint grey-pink puff leaves the muzzle first, then a huge white-yellow
  // fireball (about twice the tank's height) rolls forward and down to the sand, turns orange and dies into
  // grey-brown smoke within ~0.8 s.
  _fireball(m, dir) {
    const s = this.scene;
    // precursor gas puff, pushed out just ahead of the flame
    const pre = smokePS("precursor", 30, s);
    pre.emitter = m.add(dir.scale(1.5));
    pre.minEmitBox = pre.maxEmitBox = Vector3.Zero();
    pre.direction1 = dir.scale(10).add(new Vector3(-1, -0.5, -1)); pre.direction2 = dir.scale(16).add(new Vector3(1, 0.8, 1));
    pre.minEmitPower = pre.maxEmitPower = 1;
    pre.addColorGradient(0, new Color4(1.15, 1.02, 1.0, 0.55)); pre.addColorGradient(1, new Color4(1.1, 1.05, 1.0, 0));
    pre.addSizeGradient(0, 1.2); pre.addSizeGradient(1, 5);
    pre.minLifeTime = 0.6; pre.maxLifeTime = 1.1;
    pre.addDragGradient(0, 0.8); pre.addDragGradient(1, 0.98);
    pre.manualEmitCount = Math.round(14 * Q.particles); pre.disposeOnStop = true; pre.targetStopDuration = 0.1;
    pre.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    pre.start();
    // the fireball: additive billows that bloom forward and spill down onto the sand
    const fb = smokePS("fireball", 120, s);
    fb.emitter = m.add(dir.scale(1.2));
    fb.minEmitBox = new Vector3(-0.4, -0.4, -0.4); fb.maxEmitBox = new Vector3(0.4, 0.4, 0.4);
    fb.direction1 = dir.scale(4).add(new Vector3(-7, -5, -7)); fb.direction2 = dir.scale(24).add(new Vector3(7, 1.5, 7)); // a wide, low bloom, not a ball
    fb.minEmitPower = fb.maxEmitPower = 1;
    // drawn as solid glowing billows (not additive: stacked additive puffs merged into one flat white disc)
    fb.addColorGradient(0, new Color4(2.6, 2.3, 1.7, 0.95));    // white-yellow core
    fb.addColorGradient(0.18, new Color4(2.4, 1.5, 0.6, 0.9));  // yellow-orange
    fb.addColorGradient(0.5, new Color4(1.6, 0.75, 0.3, 0.7));  // orange, darkening
    fb.addColorGradient(0.8, new Color4(0.95, 0.82, 0.7, 0.4)); // into grey-brown smoke
    fb.addColorGradient(1, new Color4(0.9, 0.82, 0.72, 0));
    fb.addSizeGradient(0, 1.2); fb.addSizeGradient(0.35, 4.2); fb.addSizeGradient(1, 6.5);
    fb.minLifeTime = 0.45; fb.maxLifeTime = 0.9;
    fb.addDragGradient(0, 0.75); fb.addDragGradient(0.3, 0.97); fb.addDragGradient(1, 0.99);
    fb.gravity = new Vector3(0, -6, 0); // rolls down toward the ground as in the frames
    fb.spriteCellChangeSpeed = 1.6;
    fb.manualEmitCount = Math.round(70 * Math.max(0.5, Q.particles)); fb.disposeOnStop = true; fb.targetStopDuration = 0.15;
    fb.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    fb.start();
    // a short line of bright cores along the blast to give the first frames their punch
    for (let i = 0; i < 3; i++) this._pooledFlash(m.add(dir.scale(2 + i * 2.6)).add(new Vector3(0, -0.25 * i, 0)), 3.5 + i * 1.3, 0.16 + i * 0.05, 12);
  }

  // Grey gas keeps curling out of the muzzle for a few seconds after the shot (bore evacuator venting).
  _wisps() {
    const s = this.scene;
    const ps = smokePS("wisps", 70, s); gusty(ps);
    const at = this._gunWorld(this.muzzle).clone();
    ps.emitter = at;
    ps.minEmitBox = ps.maxEmitBox = Vector3.Zero();
    ps.direction1 = new Vector3(-0.3, 0.4, -0.3); ps.direction2 = new Vector3(0.3, 1.1, 0.3);
    ps.minEmitPower = ps.maxEmitPower = 1;
    ps.addColorGradient(0, new Color4(0.95, 0.92, 0.88, 0.45)); ps.addColorGradient(1, new Color4(1.05, 1.02, 0.98, 0));
    ps.addSizeGradient(0, 0.3); ps.addSizeGradient(1, 2.2);
    ps.minLifeTime = 1.5; ps.maxLifeTime = 2.8;
    ps.gravity = WIND.scale(0.6).add(new Vector3(0, 0.4, 0));
    ps.emitRate = 18 * Q.particles; ps.disposeOnStop = true; ps.targetStopDuration = 2.6;
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    ps.start();
    let t = 0;
    const o = s.onBeforeRenderObservable.add(() => {
      t += s.getEngine().getDeltaTime() / 1000 * pace.world;
      at.copyFrom(this._gunWorld(this.muzzle)); // stays on the muzzle as the turret moves
      ps.emitRate = 18 * Q.particles * Math.max(0, 1 - t / 2.6);
      if (t > 2.7) s.onBeforeRenderObservable.remove(o);
    });
  }

  _muzzleBlast(m, dir) {
    const s = this.scene;
    // smoke and gas from the muzzle
    const ps = smokePS("blast", 160, s); gusty(ps);
    ps.emitter = m.clone();
    ps.minEmitBox = ps.maxEmitBox = Vector3.Zero();
    ps.direction1 = dir.scale(2).add(new Vector3(-1.5, 0.3, -1.5)); ps.direction2 = dir.scale(7).add(new Vector3(1.5, 1.5, 1.5));
    ps.minEmitPower = 0.8; ps.maxEmitPower = 1.6;
    ps.addColorGradient(0, new Color4(0.85, 0.78, 0.7, 0.0)); ps.addColorGradient(0.08, new Color4(0.9, 0.82, 0.72, 0.75)); ps.addColorGradient(1, new Color4(1.12, 1.07, 1.0, 0)); // the fireball dies into grey-brown smoke
    ps.addSizeGradient(0, 1.5); ps.addSizeGradient(1, 8);
    ps.minLifeTime = 2.5; ps.maxLifeTime = 6;
    ps.addDragGradient(0, 0.5); ps.addDragGradient(0.2, 0.9); ps.addDragGradient(1, 0.98);
    ps.gravity = WIND.scale(0.5).add(new Vector3(0, 0.3, 0));
    ps.manualEmitCount = Math.round((90) * Q.particles); ps.disposeOnStop = true; ps.targetStopDuration = 0.3;
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    ps.start();
    // the blast pressure blows the powder off the ground in a ring around and in front of the tank
    const ground = new Vector3(m.x, this.terrain.heightAt(m.x, m.z) + 0.3, m.z).add(new Vector3(dir.x, 0, dir.z).scale(-1.5));
    const pd = smokePS("blastDust", 260, s); gusty(pd);
    // through the enlarged sight of a phone every puff covers the whole picture: fewer and thicker ones hide as much, for less than half the drawing
    const sight = window.__game?.sight, few = sight?.on && sight.touch, thick = few ? 1.5 : 1;
    pd.emitter = ground;
    pd.minEmitBox = new Vector3(-2.5, 0, -2.5); pd.maxEmitBox = new Vector3(2.5, 0.4, 2.5);
    pd.direction1 = new Vector3(-5, 0.4, -5).add(dir.scale(1)); pd.direction2 = new Vector3(5, 2.2, 5).add(dir.scale(6));
    pd.minEmitPower = 0.7; pd.maxEmitPower = 1.3;
    pd.addColorGradient(0, new Color4(1.13, 1.05, 0.90, 0.0)); pd.addColorGradient(0.06, new Color4(1.13, 1.05, 0.90, few ? 0.9 : 0.75));
    pd.addColorGradient(0.5, new Color4(1.17, 1.11, 0.97, 0.45 * thick)); pd.addColorGradient(1, new Color4(1.22, 1.16, 1.05, 0));
    pd.addSizeGradient(0, 2); pd.addSizeGradient(0.3, 7); pd.addSizeGradient(1, 13);
    pd.minLifeTime = 6; pd.maxLifeTime = 12;
    pd.addDragGradient(0, 0.4); pd.addDragGradient(0.2, 0.9); pd.addDragGradient(1, 0.98);
    pd.gravity = WIND.scale(0.2).add(new Vector3(0, 0.06, 0)).add(dir.scale(-0.9)); // the video: the dust cloud sweeps back along the hull, then drifts off
    pd.manualEmitCount = Math.round((few ? 80 : 190) * Q.particles); pd.disposeOnStop = true; pd.targetStopDuration = 0.4;
    pd.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    pd.start();
  }

  // k: how big, compared with the main gun's shell (the 60 mm mortar bomb is smaller)
  _explode(p, big, k = 1) {
    const s = this.scene;
    if (k < 1) window.__game?.sound?.mortarHit?.(p); else window.__game?.sound?.impact(p, big);
    if (!big) window.__game?.sound?.sand?.(p, 0.25); // rounds kicking up the poodra
    if (big) {
      // flash
      this._pooledFlash(p.add(new Vector3(0, 1.2, 0)), 9 * k, 0.18, 30 * k);
      // one light kept for all impacts: adding a new light would make every material rebuild its shader (a stutter)
      const l = this.impactLight;
      l.position.copyFrom(p.add(new Vector3(0, 3, 0)));
      let t = 0;
      if (this._impactObs) s.onBeforeRenderObservable.remove(this._impactObs);
      this._impactObs = s.onBeforeRenderObservable.add(() => {
        t += s.getEngine().getDeltaTime() / 1000 * pace.world;
        l.intensity = Math.max(0, 25 * k * (1 - t / 0.3));
        if (t > 0.35) { l.intensity = 0; s.onBeforeRenderObservable.remove(this._impactObs); this._impactObs = null; }
      });
    }
    // fountain of sand and dust
    const n = big ? k : 0.2;
    const ps = smokePS("impact", big ? 420 : 40, s); gusty(ps);
    ps.emitter = p.clone();
    ps.minEmitBox = new Vector3(-0.6, 0, -0.6).scale(n * 2); ps.maxEmitBox = new Vector3(0.6, 0.5, 0.6).scale(n * 2);
    ps.direction1 = new Vector3(-4, 10, -4).scale(big ? k : 0.4); ps.direction2 = new Vector3(4, 22, 4).scale(big ? k : 0.4);
    ps.minEmitPower = 0.6; ps.maxEmitPower = 1.6;
    ps.addColorGradient(0, new Color4(0.95, 0.87, 0.73, 0.9)); ps.addColorGradient(0.2, new Color4(1.1, 1.02, 0.88, 0.7)); // pale sand, never dark
    ps.addColorGradient(1, new Color4(1.17, 1.12, 1.01, 0));
    ps.addSizeGradient(0, big ? 2 * k : 0.4); ps.addSizeGradient(1, big ? 14 * k : 1.8);
    ps.minLifeTime = big ? 3 : 0.8; ps.maxLifeTime = big ? 9 * k : 1.8;
    ps.addDragGradient(0, 0.1); ps.addDragGradient(1, 0.9);
    ps.gravity = new Vector3(WIND.x, big ? -3 : -6, WIND.z);
    ps.manualEmitCount = Math.round((big ? 260 * k : 18) * Q.particles); ps.disposeOnStop = true; ps.targetStopDuration = 0.5;
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    ps.start();
    if (!big) return;
    // sand thrown up (Gal 2026-12-21: not dark balls; a real shell in fine sand throws thousands of pale grains):
    // a fast narrow jet of grains straight up, a wider spray of grains out to the sides, both falling back as sand rain
    const grains = (name, count, d1, d2, pMin, pMax, life) => {
      const g = new ParticleSystem(name, count, s);
      g.particleTexture = this.puff; g.emitter = p.clone(); keepTexture(g);
      g.minEmitBox = new Vector3(-0.8, 0, -0.8); g.maxEmitBox = new Vector3(0.8, 0.3, 0.8);
      g.direction1 = d1; g.direction2 = d2; g.minEmitPower = pMin; g.maxEmitPower = pMax;
      g.color1 = new Color4(0.93, 0.86, 0.72, 1); g.color2 = new Color4(0.8, 0.72, 0.58, 1); g.colorDead = new Color4(0.9, 0.84, 0.7, 0);
      g.minSize = 0.05; g.maxSize = 0.16; g.minLifeTime = life * 0.6; g.maxLifeTime = life;
      g.gravity = new Vector3(WIND.x * 0.3, -G, WIND.z * 0.3);
      g.addDragGradient(0, 0.02); g.addDragGradient(1, 0.25);
      g.blendMode = ParticleSystem.BLENDMODE_STANDARD;
      g.manualEmitCount = Math.round(count * 0.85 * Q.particles); g.disposeOnStop = true; g.targetStopDuration = 0.25;
      g.start();
    };
    grains("sandGrains", Math.round(140 * k), new Vector3(-9, 12, -9), new Vector3(9, 30, 9), 0.55 * Math.sqrt(k), 1.05 * Math.sqrt(k), 2.8 * k); // one system (same cost as the old clods)
    // crater left in the sand
    const size = (4.5 + Math.random()) * k;
    this.scar(p, size);
    const cam = s.activeCamera;
    if (cam) this.shake = Math.max(this.shake, Scalar.Clamp(1 - Vector3.Distance(cam.position, p) / 250, 0, 1) * 0.5 * k);
  }

  scar(p, size) {
    Matrix.ComposeToRef(new Vector3(size, 1, size), Quaternion.RotationAxis(Vector3.Up(), Math.random() * 6.3),
      new Vector3(p.x, this.terrain.heightAt(p.x, p.z) + 0.03, p.z), Matrix.Identity()).copyToArray(this.craterBuf, this.nextCrater * 16);
    this.nextCrater = (this.nextCrater + 1) % 60;
    this.crater.thinInstanceBufferUpdated("matrix");
  }

  // a low wave of poodra, e.g. where something heavy falls onto the sand
  dustPuff(p, scale = 1) {
    const ps = smokePS("fallDust", 90, this.scene); gusty(ps);
    ps.emitter = p.clone();
    ps.minEmitBox = new Vector3(-1.5, 0, -1.5).scale(scale); ps.maxEmitBox = new Vector3(1.5, 0.4, 1.5).scale(scale);
    ps.direction1 = new Vector3(-5, 0.5, -5); ps.direction2 = new Vector3(5, 2.5, 5);
    ps.minEmitPower = 0.5; ps.maxEmitPower = 1.2;
    ps.addColorGradient(0, new Color4(0.95, 0.88, 0.74, 0.75)); ps.addColorGradient(1, new Color4(1.15, 1.1, 0.98, 0));
    ps.addSizeGradient(0, 1.5 * scale); ps.addSizeGradient(1, 7 * scale);
    ps.minLifeTime = 2.5; ps.maxLifeTime = 6;
    ps.addDragGradient(0, 0.3); ps.addDragGradient(1, 0.95);
    ps.gravity = new Vector3(WIND.x, -0.4, WIND.z);
    ps.manualEmitCount = Math.round(60 * Q.particles); ps.disposeOnStop = true; ps.targetStopDuration = 0.4;
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    ps.start();
  }

  // steel struck hard: a spray of white-hot splinters along dir, and a small bright flash (k = 1 for a shell)
  sparks(p, dir, k = 1) {
    if (k < 0.2 && Math.random() < 0.5) return; // machine gun: not every round, and only a few splinters
    if (k > 0.3) this._pooledFlash(p, 1.4 * k, 0.09, 14 * k);
    const s = this.scene, ps = new ParticleSystem("sparks", 90, s);
    keepTexture(ps); ps.particleTexture = this.flashTex; ps.emitter = p.clone(); ps.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
    ps.minEmitBox = ps.maxEmitBox = Vector3.Zero();
    const w = 5 + 7 * Math.min(1, k), f = 16 * Math.sqrt(Math.min(1.5, k) + 0.1);
    ps.direction1 = dir.scale(f * 0.4).add(new Vector3(-w, -w * 0.3, -w)); ps.direction2 = dir.scale(f).add(new Vector3(w, w * 1.1, w)); ps.minEmitPower = 0.5; ps.maxEmitPower = 1.2;
    ps.color1 = new Color4(1, 0.9, 0.6, 1); ps.color2 = new Color4(1, 0.65, 0.25, 1); ps.colorDead = new Color4(0.8, 0.25, 0.05, 0);
    ps.minSize = 0.05; ps.maxSize = 0.05 + 0.08 * Math.min(1, k); ps.minScaleY = 3; ps.maxScaleY = 9; ps.minLifeTime = 0.15; ps.maxLifeTime = 0.35 + 0.4 * Math.min(1, k);
    ps.gravity = new Vector3(0, -G, 0); ps.blendMode = ParticleSystem.BLENDMODE_ONEONE;
    ps.manualEmitCount = Math.ceil(Math.min(80, 4 + 50 * k) * Math.max(0.5, Q.particles)); ps.disposeOnStop = true; ps.targetStopDuration = 0.15; ps.start();
  }

  // years of poodra jump off every surface of something that has just been struck, and drift away
  shaken(c, h, dir) {
    const ps = smokePS("shaken", 60, this.scene); gusty(ps);
    ps.emitter = c.clone(); ps.minEmitBox = h.scale(-0.9); ps.maxEmitBox = h.scale(0.95);
    ps.direction1 = dir.scale(1).add(new Vector3(-1.6, 0.2, -1.6)); ps.direction2 = dir.scale(3).add(new Vector3(1.6, 2.2, 1.6)); ps.minEmitPower = 0.5; ps.maxEmitPower = 1.1;
    ps.addColorGradient(0, new Color4(1.05, 0.97, 0.82, 0.55)); ps.addColorGradient(0.4, new Color4(1.12, 1.05, 0.92, 0.3)); ps.addColorGradient(1, new Color4(1.17, 1.12, 1, 0));
    ps.addSizeGradient(0, 0.7); ps.addSizeGradient(1, 4.5); ps.minLifeTime = 1.2; ps.maxLifeTime = 3.2; ps.addDragGradient(0, 0.3); ps.addDragGradient(1, 0.95);
    ps.gravity = new Vector3(WIND.x, -0.2, WIND.z); ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    ps.manualEmitCount = Math.round(46 * Q.particles); ps.disposeOnStop = true; ps.targetStopDuration = 0.3; ps.start();
  }

  // a shell went into a closed hull: years of dust blown out of the roof (high enough to see from the firing ramps) and
  // back out of the hole, then a
  // column that keeps rising until the smoke of the player's own gun has cleared: that is when they look for the hit
  blownOpen(roof, hole, n) {
    const go = (at, a, b, count, size, life, stop, rate) => {
      const ps = smokePS("blownOpen", count + 40, this.scene); gusty(ps); ps.emitter = at.clone(); ps.minEmitBox = new Vector3(-0.5, 0, -0.5); ps.maxEmitBox = new Vector3(0.5, 0.2, 0.5);
      ps.direction1 = a; ps.direction2 = b; ps.minEmitPower = 0.4; ps.maxEmitPower = 1.1;
      ps.addColorGradient(0, new Color4(0.76, 0.67, 0.53, 0.9)); ps.addColorGradient(0.35, new Color4(0.9, 0.81, 0.67, 0.65)); ps.addColorGradient(1, new Color4(1.16, 1.1, 0.98, 0));
      ps.addSizeGradient(0, size * 0.25); ps.addSizeGradient(1, size); ps.minLifeTime = life * 0.5; ps.maxLifeTime = life; ps.addDragGradient(0, 0.15); ps.addDragGradient(1, 0.95);
      ps.gravity = new Vector3(WIND.x, -0.3, WIND.z); ps.blendMode = ParticleSystem.BLENDMODE_STANDARD; ps.disposeOnStop = true; ps.targetStopDuration = stop;
      if (rate) ps.emitRate = rate * Q.particles; else ps.manualEmitCount = Math.round(count * Q.particles);
      ps.start();
    };
    go(roof, new Vector3(-2.5, 9, -2.5), new Vector3(2.5, 18, 2.5), 75, 6.5, 4, 0.4);
    go(hole, n.scale(3).add(new Vector3(-1.5, -0.5, -1.5)), n.scale(10).add(new Vector3(1.5, 2.5, 1.5)), 30, 2.6, 2, 0.3);
    go(roof, new Vector3(-0.5, 2.5, -0.5), new Vector3(0.5, 5, 0.5), 60, 4.5, 4, 14, 11);
  }

  // something the size of a house breaks out of the ground: a wide curtain of powder and grains thrown up, and a hollow left
  // (k < 1: a mortar bomb inside a dug position: narrower, but as high)
  sandHeave(p, k = 1) {
    const s = this.scene, up = new Vector3(0, 1, 0);
    const c = smokePS("heave", 200, s);
    c.emitter = p.clone(); c.minEmitBox = new Vector3(-5 * k, 0, -5 * k); c.maxEmitBox = new Vector3(5 * k, 0.6, 5 * k);
    c.direction1 = new Vector3(-4, 5, -4); c.direction2 = new Vector3(4, 13, 4); c.minEmitPower = 0.5; c.maxEmitPower = 1.2;
    c.addColorGradient(0, new Color4(0.98, 0.9, 0.76, 0.85)); c.addColorGradient(0.35, new Color4(1.1, 1.02, 0.88, 0.6)); c.addColorGradient(1, new Color4(1.17, 1.12, 1.01, 0));
    c.addSizeGradient(0, 2.5 * k); c.addSizeGradient(1, 11 * k); c.minLifeTime = 1.6; c.maxLifeTime = 5;
    c.addDragGradient(0, 0.1); c.addDragGradient(1, 0.9); c.gravity = new Vector3(WIND.x, -4, WIND.z);
    c.manualEmitCount = Math.round(170 * Math.sqrt(k) * Q.particles); c.disposeOnStop = true; c.targetStopDuration = 0.5; c.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    c.start();
    const g = new ParticleSystem("heaveGrains", 260, s); // sand pouring off its back
    g.particleTexture = this.puff; g.emitter = p.clone(); keepTexture(g);
    g.minEmitBox = new Vector3(-5 * k, 0, -5 * k); g.maxEmitBox = new Vector3(5 * k, 1, 5 * k); g.direction1 = new Vector3(-5, 7, -5); g.direction2 = new Vector3(5, 17, 5); g.minEmitPower = 0.5; g.maxEmitPower = 1;
    g.color1 = new Color4(0.93, 0.86, 0.72, 1); g.color2 = new Color4(0.8, 0.72, 0.58, 1); g.colorDead = new Color4(0.9, 0.84, 0.7, 0);
    g.minSize = 0.08; g.maxSize = 0.24; g.minLifeTime = 1.2; g.maxLifeTime = 2.4; g.gravity = new Vector3(0, -G, 0); g.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    g.manualEmitCount = Math.round(240 * Math.sqrt(k) * Q.particles); g.disposeOnStop = true; g.targetStopDuration = 0.4; g.start();
    Matrix.ComposeToRef(new Vector3(9 * k, 1, 9 * k), Quaternion.RotationAxis(up, Math.random() * 6.3), new Vector3(p.x, this.terrain.heightAt(p.x, p.z) + 0.03, p.z), Matrix.Identity()).copyToArray(this.craterBuf, this.nextCrater * 16);
    this.nextCrater = (this.nextCrater + 1) % 60; this.crater.thinInstanceBufferUpdated("matrix");
  }

  // ---------- coaxial machine gun ----------
  _mgShot() {
    const m = this._gunWorld(this.coax), dir = this._mgLaid(m);
    // a little spread, like a real machine gun on a moving tank
    const spread = new Vector3((Math.random() - 0.5) * 0.006, (Math.random() - 0.5) * 0.006, (Math.random() - 0.5) * 0.006);
    const v = dir.add(spread).normalize().scale(MG_SPEED);
    this.mgCount++;
    if (--this.belt === 0) { window.__game?.sound?.dry?.(); if (this.mgStowed > 0) this.beltSwap = MG_BELT_SWAP; }
    this.projectiles.push({ p: m.clone(), v, life: 3, big: false, tracer: this.mgCount % 3 === 0 }); // every third round a tracer
    this.mgFlashTime = 0.04;
    this.mgFlash.position.copyFrom(m.add(dir.scale(0.25)));
    window.__game?.sound?.mg();
  }

  // ---------- smoke grenades ----------
  fireSmoke() {
    if (this.smoke <= 0 || this.smokeCooldown > 0) return false;
    this.smoke--; this.smokeCooldown = 3;
    window.__game?.sound?.smoke(); // one salvo of six grenades
    const tm = this.tank.turret.getWorldMatrix();
    for (let i = 0; i < 6; i++) {
      const side = i < 3 ? 1 : -1, k = i % 3;
      const yaw = side * (0.18 + k * 0.22); // a fan across the front of the turret
      const from = Vector3.TransformCoordinates(new Vector3(side * 1.1, 1.3, 0.6), tm);
      const d = Vector3.TransformNormal(new Vector3(Math.sin(yaw), 0, Math.cos(yaw)), tm).normalize();
      const g = this.grenadeMesh.createInstance("gren");
      g.position.copyFrom(from);
      this.grenades.push({ g, p: from, v: d.scale(30).add(new Vector3(0, 6.5, 0)), t: 0, fuse: 0.92 + Math.random() * 0.16 });
    }
    return true;
  }

  // How a tank smoke grenade works: a small charge throws it 30-40 m out; about a second later it bursts
  // a few metres above the ground and scatters dozens of burning phosphorus pellets in a dome. Each pellet
  // burns white-hot and trails thick white smoke as it falls, and keeps smoking on the ground for a while.
  // Within two or three seconds the trails merge into a white wall that hides the tank, and then the wind takes
  // it apart (smokewind.js).
  _smokeBurst(p) {
    const cloud = addCloud(this, p); // the enemies can't see through these
    const s = this.scene;
    // the burst flash
    this._pooledFlash(p, 3, 0.12);
    // burning pellets thrown out in a dome
    const pellets = [];
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, up = Math.random() * 0.7 - 0.1; // mostly outwards and down
      const sp = 6 + Math.random() * 7;
      pellets.push({
        p: p.clone(),
        v: new Vector3(Math.cos(a) * (1 - up * 0.6), up, Math.sin(a) * (1 - up * 0.6)).normalize().scale(sp),
        burn: 6 + Math.random() * 6, landed: false,
      });
    }
    this.pellets.push(...pellets);
    // white smoke pouring from every pellet, in the air and on the ground
    const trail = smokePS("wpTrail", 300, s); blowAway(trail, cloud);
    trail.emitter = p.clone();
    trail.startPositionFunction = (wm, pos) => {
      const alive = pellets.filter((q) => q.burn > 0);
      const q = alive.length ? alive[(Math.random() * alive.length) | 0] : pellets[0];
      pos.copyFrom(q.p);
      if (q.landed) pos.y += 0.6; // smoke from pellets on the ground starts a little above the sand
    };
    trail.direction1 = new Vector3(-0.4, 0.2, -0.4); trail.direction2 = new Vector3(0.4, 0.9, 0.4);
    trail.minEmitPower = 0.3; trail.maxEmitPower = 0.9;
    trail.addColorGradient(0, new Color4(1.70, 1.70, 1.70, 0.0)); trail.addColorGradient(0.03, new Color4(1.65, 1.65, 1.63, 0.64));
    trail.addColorGradient(0.6, new Color4(1.60, 1.60, 1.58, 0.43)); trail.addColorGradient(1, new Color4(1.58, 1.58, 1.56, 0));
    trail.addSizeGradient(0, 3); trail.addSizeGradient(0.1, 12); trail.addSizeGradient(1, 30);
    trail.minLifeTime = 25; trail.maxLifeTime = 45;
    trail.emitRate = 55 * Q.particles; // closes fast: that is when it is needed
    trail.addDragGradient(0, 0.6); trail.addDragGradient(1, 0.98);
    trail.gravity = WIND.scale(0.4).add(new Vector3(0, 0.12, 0)); // hot smoke rises a little, then drifts away
    trail.minAngularSpeed = -0.25; trail.maxAngularSpeed = 0.25;
    trail.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    trail.targetStopDuration = 4; trail.disposeOnStop = true; // on the puffs' own slow clock: about 7 s of the game
    trail.start();
    // a dense puff right at the burst point
    const core = smokePS("wpCore", 120, s); blowAway(core, cloud);
    core.emitter = p.clone();
    core.minEmitBox = new Vector3(-0.5, -0.5, -0.5); core.maxEmitBox = new Vector3(0.5, 0.5, 0.5);
    core.direction1 = new Vector3(-3, -1, -3); core.direction2 = new Vector3(3, 3, 3);
    core.minEmitPower = 1; core.maxEmitPower = 2;
    core.addColorGradient(0, new Color4(1.70, 1.70, 1.70, 0.95)); core.addColorGradient(1, new Color4(1.60, 1.60, 1.58, 0));
    core.addSizeGradient(0, 5); core.addSizeGradient(1, 24);
    core.minLifeTime = 18; core.maxLifeTime = 30;
    core.addDragGradient(0, 0.5); core.addDragGradient(1, 0.98);
    core.gravity = WIND.scale(0.4).add(new Vector3(0, 0.1, 0));
    core.manualEmitCount = Math.round((80) * Q.particles); core.targetStopDuration = 0.3; core.disposeOnStop = true;
    core.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    core.start();
  }

  // ---------- every frame ----------
  update(dt, mgHeld) {
    const cam = this.scene.activeCamera;
    if (cam) fadeFarClouds(cam.globalPosition);
    ageClouds(this, dt); ageGust(dt);
    if (this.charge && (this.charge.t += dt) >= this.charge.dur) this._release();
    if (this.lastShot) this.lastShot.t += dt;
    // the hull rides forward and back on its suspension (metres along the gun's direction)
    for (let i = 0, n = Math.ceil(dt / 0.01); i < n; i++) {
      const h = this.hull, d = dt / n;
      h.v += ((h.target - h.x) * 90 - h.v * 9) * d; h.x += h.v * d;
    }
    // main gun reload and magazine refill
    if (this.reload > 0) this.reload = Math.max(0, this.reload - dt * (window.__game?.hull?.gunRate ?? 1)); // slower with a damaged gun
    if (this.refill > 0) {
      this.refill -= dt;
      if (this.refill > 1 && Math.floor(this.refill / 2.2) !== Math.floor((this.refill + dt) / 2.2)) window.__game?.sound?.rack?.();
      if (this.refill <= 0) { window.__game?.sound?.rackDone?.(); const n = Math.min(READY_ROUNDS, this.stowed); this.ready += n; this.stowed -= n; this.refill = 0; }
    }
    if (this.smokeCooldown > 0) this.smokeCooldown -= dt;

    // machine gun
    this.mgCooldown -= dt;
    if (mgHeld && !this.mgWas && (this.mgOverheat || !this.belt)) window.__game?.sound?.dry?.();
    this.mgWas = mgHeld;
    if (this.beltSwap > 0 && (this.beltSwap -= dt) <= 0) { this.beltSwap = 0; this.belt = Math.min(MG_BELT, this.mgStowed); this.mgStowed -= this.belt; if (!this.mgOverheat) window.__game?.sound?.mgReady?.(); }
    const firing = mgHeld && !this.mgOverheat && this.belt > 0;
    if (firing) {
      while (this.mgCooldown <= 0 && this.belt > 0) { this._mgShot(); this.mgCooldown += 1 / MG_RATE; }
      this.mgHeat = Math.min(1, this.mgHeat + dt / MG_HEAT_TIME);
      if (this.mgHeat >= 1) { this.mgOverheat = true; window.__game?.sound?.mgHot?.(); } // barrel too hot: stop and let it cool
    } else {
      if (this.mgCooldown < 0) this.mgCooldown = 0;
      this.mgHeat = Math.max(0, this.mgHeat - dt / (this.mgOverheat ? MG_COOL_TIME : MG_COOL_TIME * 1.5));
      if (this.mgHeat <= 0) { if (this.mgOverheat && this.belt) window.__game?.sound?.mgReady?.(); this.mgOverheat = false; }
    }

    // barrel recoil: slams back, then runs out again
    if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 1.6);
    const back = this.recoil > 0.9 ? (1 - this.recoil) / 0.1 : this.recoil / 0.9; // 0..1
    for (const r of this.recoilParts) r.m.position.z = r.z - r.dir.z * back * 0.43; // MG253 recoils 430 mm

    // flashes
    this.flashTime -= dt;
    this.flash.isVisible = this.flashLong.isVisible = this.flashTime > 0;
    if (this.flashTime > 0) {
      const k = this.flashTime / 0.09;
      this.flash.scaling.setAll(3.2 * (0.6 + k));
      this.flashLong.scaling.set(1.4 * k + 0.4, 5 * k + 1, 1);
      this.flashLong.position.copyFrom(this.muzzle.add(new Vector3(0, 0, 2.2 * k + 0.6)));
    }
    this.light.intensity = Math.max(0, this.light.intensity - dt * (this.light.intensity > 6 ? 30 : 14)); // glow lingers ~0.6 s like the video
    this.mgFlashTime -= dt;
    this.mgFlash.isVisible = this.mgFlashTime > 0;
    if (this.mgFlash.isVisible) this.mgFlash.rotation.z = Math.random() * 6.3;

    // shells and bullets
    const live = [];
    const buf = [];
    const mtx = new Matrix();
    for (const pr of this.projectiles) {
      const next = pr.p.add(pr.v.scale(dt));
      pr.v.y -= G * dt;
      pr.life -= dt;
      // the ground first, in short steps: a shell covers 20 m and more in a frame and used to fly right through a narrow ridge
      const far = Vector3.Distance(pr.p, next), cam = this.scene.activeCamera?.globalPosition; let over = pr.p; // over: the last spot known to be above the ground
      if (cam && far > 4 && Vector3.DistanceSquared(cam, pr.p) < 62500) for (let i = 1, n = Math.ceil(far / 3); i < n; i++) { const q = Vector3.Lerp(pr.p, next, i / n); if (q.y <= this.terrain.heightAt(q.x, q.z)) { next.copyFrom(q); break; } over = q; }
      let struck = null, after = null, by = null, nearest = Infinity;
      for (const tg of this.targets) { const h = tg.hitTest(pr.p, next), d = h ? Vector3.DistanceSquared(pr.p, h) : Infinity; if (d < nearest) { nearest = d; struck = h; by = tg; } } // the nearest thing in the way stops it
      if (by) after = by.onHit(struck, pr.big, pr.v);
      if (struck) { // most things stop a round and a shell bursts on them; some let it through or throw it off (hulk.js)
        if (pr.big && !after?.quiet) this._explode(struck, true);
        if (after?.go && (pr.hops = (pr.hops || 0) + 1) < 8) { pr.p = after.go.p; pr.v = after.go.v; live.push(pr); }
        continue;
      }
      const gy = this.terrain.heightAt(next.x, next.z);
      if (next.y <= gy) {
        // find the crossing point between this frame and the last
        const a = over.y - this.terrain.heightAt(over.x, over.z), b = next.y - gy;
        const t = a / Math.max(1e-6, a - b);
        const hit = Vector3.Lerp(over, next, Scalar.Clamp(t, 0, 1));
        hit.y = this.terrain.heightAt(hit.x, hit.z);
        this._explode(hit, pr.big);
        if (pr.big) for (const tg of this.targets) tg.onBlast?.(hit, pr.v); // shells landing close still hurt
        if (pr.big && this.lastShot) this.lastShot.len = Vector3.Distance(this.lastShot.start, hit);
        continue;
      }
      if (pr.big) this._swirl(pr.p, next, pr.travel = (pr.travel || 0) + Vector3.Distance(pr.p, next));
      pr.p = next;
      if (pr.life <= 0) continue;
      live.push(pr);
      if ((pr.big || pr.tracer) && !pr.film) {
        const len = pr.big ? 8 : 6, w = pr.big ? 0.12 : 0.08;
        const dir = pr.v.normalizeToNew();
        const q = Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, dir, new Quaternion());
        Matrix.ComposeToRef(new Vector3(w, len, w), q, pr.p.subtract(dir.scale(len / 2)), mtx);
        buf.push(...mtx.m);
      }
    }
    this.projectiles = live;
    this._fill(this.tracerMesh, "_tracerArr", buf);

    // smoke grenades: arc out and burst
    this.grenades = this.grenades.filter((gr) => {
      gr.t += dt;
      gr.v.y -= G * dt;
      gr.p.addInPlace(gr.v.scale(dt));
      gr.g.position.copyFrom(gr.p);
      const gy = this.terrain.heightAt(gr.p.x, gr.p.z);
      if (gr.t > gr.fuse || (gr.t > 0.2 && gr.p.y < gy + 2.5)) { // fuses differ slightly, so they don't all burst at once // time fuse: bursts about a second out, a few metres up
        this._smokeBurst(new Vector3(gr.p.x, Math.max(gy + 2.5, gr.p.y), gr.p.z));
        gr.g.dispose();
        return false;
      }
      return true;
    });

    // burning pellets: fall, land, keep burning on the sand
    const pb = [];
    this.pellets = this.pellets.filter((q) => {
      q.burn -= dt;
      if (q.burn <= 0) return false;
      if (!q.landed) {
        q.v.y -= G * dt;
        q.v.scaleInPlace(1 - 0.6 * dt); // air drag
        q.p.addInPlace(q.v.scale(dt));
        const gy = this.terrain.heightAt(q.p.x, q.p.z);
        if (q.p.y <= gy + 0.05) { q.p.y = gy + 0.05; q.landed = true; }
      }
      const glow = Math.min(1, q.burn / 2) * (q.landed ? 0.55 : 1) * (0.85 + Math.random() * 0.3);
      Matrix.ComposeToRef(new Vector3(glow, glow, glow).scale(0.22), Quaternion.Identity(), q.p, this._pm);
      pb.push(...this._pm.m);
      return true;
    });
    this._fill(this.pelletMesh, "_pelletArr", pb);

    this.shake = Math.max(0, this.shake - dt * 1.4);
  }
}
