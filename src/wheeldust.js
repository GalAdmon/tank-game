// What a car leaves behind on fine powder: dust, and the two lines its tyres press into the sand.
// From photos of trucks driving in the desert (DVIDS 7368893, 8415967): powder sprays low from every wheel, closes into one
// soft wall right behind the car, and that wall widens, rises and hangs long after the car has gone. From far away the
// wall is seen before the car is. Hard braking, setting off and sharp turns throw up much more.
import { ParticleSystem, Vector3, Color3, Color4, DynamicTexture, StandardMaterial } from "@babylonjs/core";
import { TrackMarks, softPuffTexture } from "./effects.js";
import { smokePS } from "./weapons.js";
import { Q } from "./quality.js";

const REACH = 2.6;                        // how much further than ordinary smoke it can be seen
const SPRAY = 6, HAZE = 1.7;              // puffs for every metre a second
const SLIDE = 9;                          // more puffs for every m/s2 of braking, setting off and turning
const TYRE = 0.27;                        // m, how wide a mark

const TAU = Math.PI * 2, r = (a, b) => a + Math.random() * (b - a);

function tyreMaterial(scene) {
  const t = new DynamicTexture("tyreMarks", { width: 64, height: 64 }, scene, true), c = t.getContext(); c.clearRect(0, 0, 64, 64);
  const g = c.createLinearGradient(0, 0, 64, 0); // powder squeezed up beside the tyre, a pressed groove between
  for (const [o, k] of [[0, "255,250,235,0"], [0.1, "255,250,235,0.5"], [0.24, "115,95,66,0.4"], [0.76, "115,95,66,0.4"], [0.9, "255,250,235,0.5"], [1, "255,250,235,0"]]) g.addColorStop(o, `rgba(${k})`);
  c.fillStyle = g; c.fillRect(0, 0, 64, 64); c.fillStyle = "rgba(75,60,40,0.28)";
  for (let y = 0; y < 64; y += 8) { c.fillRect(16, y, 14, 4); c.fillRect(34, y + 4, 14, 4); } // off-road blocks, left and right in turn
  t.update(); t.hasAlpha = true;
  const m = new StandardMaterial("tyreMarks", scene); m.diffuseTexture = t; m.useAlphaFromDiffuseTexture = true; m.specularColor = new Color3(0, 0, 0); m.zOffset = -2; m.backFaceCulling = false; return m;
}

export class WheelDust {
  // axle: the front and rear axle along the car, track: half the distance between its wheels
  constructor(scene, terrain, axle, track) {
    Object.assign(this, { scene, axle, track }); this.soft = softPuffTexture(scene); this.lastV = 0; this.slide = 0; this.quiet = 1e9;
    this.marks = new TrackMarks(scene, terrain, { name: "tyreMark", max: 1500, width: TYRE, side: track, back: axle[1], every: 0.7, gap: 4, along: true, mat: tyreMaterial(scene) });
    this.marks.mesh.setEnabled(false);
  }
  start(pos, yaw) {
    this.stop(); this.pos = pos; this.yaw = yaw; this.v = this.lastV = this.slide = 0; this.marks.last = [null, null];
    this.spray = this._spray(); this.haze = this._haze();
  }
  // what is in the air stays there and settles by itself
  stop() { for (const p of [this.spray, this.haze]) if (p) { p.disposeOnStop = true; p.stop(); } this.spray = this.haze = null; }

  _common(ps, y) {
    ps.emitter = this.pos.clone(); ps._reach = REACH; ps.gravity = new Vector3(1.6, 0.25, 0.55); ps.minAngularSpeed = -0.5; ps.maxAngularSpeed = 0.5; ps.minInitialRotation = 0; ps.maxInitialRotation = TAU;
    ps.addDragGradient(0, 0.05); ps.addDragGradient(0.3, 0.6); ps.addDragGradient(1, 0.9); ps.blendMode = ParticleSystem.BLENDMODE_STANDARD; ps.emitRate = 0; ps.updateSpeed = 1 / 60;
    ps.startPositionFunction = (_, at) => { // at one of the wheels, mostly the rear ones, spread over the way covered since the last frame
      const l = (Math.random() < 0.25 ? this.axle[0] : this.axle[1]) - 0.35 - Math.random() * this.v / 45, w = (Math.random() < 0.5 ? -1 : 1) * this.track + r(-0.25, 0.25), s = Math.sin(this.yaw), c = Math.cos(this.yaw);
      at.copyFromFloats(this.pos.x + s * l + c * w, this.pos.y + y + Math.random() * 0.2, this.pos.z + c * l - s * w);
    };
    ps.start(); return ps;
  }
  // the churning powder thrown up by the wheels
  _spray() {
    const ps = smokePS("wheelSpray", 700, this.scene);
    ps.addColorGradient(0, new Color4(1.4, 1.27, 1.04, 0)); ps.addColorGradient(0.04, new Color4(1.4, 1.27, 1.04, 0.38)); ps.addColorGradient(0.4, new Color4(1.46, 1.34, 1.12, 0.15)); ps.addColorGradient(1, new Color4(1.5, 1.4, 1.2, 0));
    ps.addSizeGradient(0, 0.45, 0.8); ps.addSizeGradient(0.12, 1.5, 2.3); ps.addSizeGradient(0.4, 3.4, 5); ps.addSizeGradient(1, 6.5, 9); ps.minLifeTime = 2.5; ps.maxLifeTime = 5.5;
    return this._common(ps, 0.1);
  }
  // the soft wall that is left hanging in the air
  _haze() {
    const ps = smokePS("wheelHaze", 260, this.scene); ps.isAnimationSheetEnabled = false; ps.particleTexture = this.soft;
    ps.addColorGradient(0, new Color4(0.86, 0.78, 0.64, 0)); ps.addColorGradient(0.12, new Color4(0.87, 0.79, 0.65, 0.3)); ps.addColorGradient(0.5, new Color4(0.89, 0.82, 0.69, 0.2)); ps.addColorGradient(1, new Color4(0.92, 0.86, 0.75, 0));
    ps.addSizeGradient(0, 1.6, 2.2); ps.addSizeGradient(0.2, 5, 7); ps.addSizeGradient(1, 12, 17); ps.minLifeTime = 6; ps.maxLifeTime = 10;
    return this._common(ps, 0.7);
  }

  // where the car is now; world: its matrix, turn: how fast it turns (rad/s)
  drive(dt, world, pos, yaw, v, turn) {
    if (!this.spray || dt <= 0) return; this.pos = pos; this.yaw = yaw; this.v = v;
    const slide = Math.min(11, Math.abs(v - this.lastV) / dt * 0.7 + Math.abs(turn * v) * 0.8); this.lastV = v; this.slide += (slide - this.slide) * (1 - Math.exp(-dt * 6));
    const s = Math.sin(yaw), c = Math.cos(yaw), k = v / 22, go = v < 0.6 ? 0 : 1, extra = this.slide * SLIDE * Math.min(1, v / 6);
    this.spray.emitRate = go * (v * SPRAY + extra) * Q.particles; this.haze.emitRate = go * (v * HAZE + extra * 0.12) * Q.particles;
    for (const [ps, up, out] of [[this.spray, 1.5, 1.3], [this.haze, 1, 0.9]]) {
      ps.emitter.copyFrom(pos); // back and up off the tyres, and out to the sides; the car drags some of it along
      ps.direction1.set(s * (v * 0.12 - 1.5) - out, 0.2, c * (v * 0.12 - 1.5) - out); ps.direction2.set(s * v * 0.22 + out, up * (0.6 + k), c * v * 0.22 + out);
      ps.minEmitPower = 0.6 + k * 0.5; ps.maxEmitPower = 1.1 + k * 1.3;
    }
    if (go) { this.quiet = 0; this.marks.mesh.setEnabled(true); this.marks.press(world, yaw, turn * 0.6); }
  }
  // every frame, whether or not a car is there: the marks slowly fill in (centre: the player)
  update(dt, centre) {
    if (!this.marks.mesh.isEnabled()) return;
    this.marks.age(centre, dt); if ((this.quiet += dt) > 95) this.marks.mesh.setEnabled(false);
  }
}
