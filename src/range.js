// Firing positions and a target range (Gal 2026-12-22). Four sand ramps to the right of the compound,
// in view from its exit (shape in berms.js), and in front of them, out toward the horizon, the targets
// (Gal 2026-12-24): one kind for every weapon that shoots, each at the distance that suits it.
//   machine gun: scrapped cars, ~48 m      mortar: dug-in cardboard infantry, ~70 m      cannon: old APCs, ~80 m
// (all a good fifth closer since 2026-12-25: Gal found them far off and hard to see)
// A green arrow (pointer.js) leads to the first ramp, and once the tank is up on a ramp, to the one target to shoot at.
// The player meets one weapon at a time (Gal 2026-12-25): one short line, the arrow on its target, a green glow
// round its button. First the target is found; then only that button works, until it has been used.
// A weapon is not on the screen at all before its turn (Gal 2027-01-01). One hit is enough to go on to the next
// weapon; the rest of the targets are there for whoever likes to shoot. Nothing hunts the tank until this is over (_over).
// Everything here is removed for good once that is done and the tank has driven far enough that the dust hides it.
import { blow } from "./smokewind.js";
import { cue, keepBack, lock } from "./cue.js";
import { MeshBuilder, Mesh, VertexData, Vector3, Matrix, Quaternion, StandardMaterial, DynamicTexture, Color3, Constants } from "./babylon.js";
import { rampHeight, RAMP_BOUNDS, RAMPS, FIRST_RAMP, removeRamps, dugoutHeight, DUGOUTS, dugBounds, DUG, inCompound, stopHeight, STOP_BOUNDS, STOP_H, ARM, RAMP } from "./berms.js";
import { drape } from "./magnan.js";
import { sunDirection } from "./lighting.js";
import { Breakables } from "./breakable.js";
import { above } from "./pointer.js";
import { Dugouts } from "./dugout.js";
import { Hulk } from "./hulk.js";
import { Patch } from "./debris.js";
import { loadVehicles } from "./vehicles.js";
import { FireDrum } from "./firedrum.js";
import { Barriers } from "./barriers.js";

const BEHIND = 215; // the same when the player is looking the other way: gone before the ambush begins
const HIDE_AT = 320; // m from the nearest part of the range
// where the vehicles stand: x, z, heading (0 = its nose toward +Z), which model. Mostly side-on, dragged there years ago
// the tutorial area (Gal 2026-12-25): ramps and targets, together with the compound (_over). Driving out of it means "no thanks"
const AREA = { x0: -155, x1: -5, z0: 35, z1: 222 };
const inside = (a, p) => p.x > a.x0 && p.x < a.x1 && p.z > a.z0 && p.z < a.z1;
const SPOTS = [
  { kind: "soft", x: -52, z: 115, yaw: 1.25, model: "uno" }, { kind: "soft", x: -93, z: 121, yaw: -1.9, model: "sedan" },
  { kind: "armor", x: -85, z: 150, yaw: 1.42, model: "m113" }, { kind: "armor", x: -67, z: 155, yaw: -1.05, model: "m113" },
  { kind: "soft", x: -36, z: 119, yaw: 2.2, model: "sedan" }, { kind: "soft", x: -112, z: 117, yaw: -0.9, model: "uno" }, { kind: "armor", x: -104, z: 152, yaw: 1.85, model: "m113" },
];
// Concrete barriers that keep the tank out of the range (Gal 2027-01-02): one across the end of every ramp, one in every dip between the
// ramps, and on to both sides along the same line: as far as the sand bank (ARM) on the left, and some way past the last ramp on the right.
// Few of them, with room between (Gal): 3.25 m at most, and the tank is 3.8 m wide.
// The barrel reaches over them, and standing against them it still comes down to every target.
const BLOCK = RAMP.len - 0.55; // m up the ramp: on the level part, just short of where it drops away
const APART = 6;               // m from the middle of one to the middle of the next: half the way from ramp to ramp
function blocks() {
  const list = [], z = RAMPS[0].z + BLOCK, askew = (n) => 0.05 * Math.sin(n * 2.7 + 1); // set down by a crane, not with a ruler
  const put = (x, dz = 0, yaw = 0) => list.push({ x, z: z + dz + 0.12 * Math.sin(list.length * 1.9), yaw: yaw + askew(list.length) });
  for (let x = RAMPS[0].x; x <= RAMPS[3].x; x += APART) put(x);
  const [ax, ez] = ARM[ARM.length - 1], ex = ax - 6.2, x0 = RAMPS[3].x, n = Math.ceil((ex - x0) / APART); // the last one ends at the foot of the bank, not on its slope: there it hung in the air (Gal)
  for (let i = 1; i <= n; i++) put(x0 + ((ex - x0) * i) / n, (ez - z) * (i / n));
  for (let i = 1; i < 4; i++) put(RAMPS[0].x - i * 5.8, 0.4 * i * i, 0.13 * i); // bending off toward the targets
  return list;
}
// Two square blocks, one on each side of the track to the ambush (magnan.js draws it along z 51), where it leaves the ramps for open ground:
// they mark the way out of the compound and the training area (Gal 2027-01-02). 9.75 m clear between them, and the tank is 3.8 m wide.
const GATE = [{ x: -118, z: 45.5, yaw: 0.16 }, { x: -118.5, z: 56.5, yaw: -0.24 }];
const FRESH = (x, z) => { const h = Math.min(1, stopHeight(x, z) / STOP_H); return 1 - 0.27 * Math.min(1, h * 5) * (1 - 0.3 * h); }; // dug earth is darker than sand the sun and wind have bleached: in the same tone it could not be told from the desert behind it
const PRAISE = 2; // s between one weapon and the next, to see the hit before the eye is sent to another button
const STAGES = [ // the main gun first, the mortar (the one that has to be learned) last. keys: the same line for mouse and keyboard
  { kind: "armor", icon: "shell", btn: "btnFire", text: "תותח על הנגמ״ש. אש!" },
  { kind: "soft", icon: "mg", btn: "btnMg", text: "החזק", keys: "החזק לחצן ימני" },
  { kind: "dugout", icon: "mortar", btn: "btnMortar", text: "החזק, כוון, שחרר", keys: "החזק R, כוון, שחרר" },
];
// the first shell is taught in three steps (Gal 2026-12-27): into the gunner's view, the sight onto the target until its red
// outline says a shot would hit, and only then the fire button
const SHELL = {
  sight: { btn: "btnSight", text: "היכנס לכוונת", keys: "Z: היכנס לכוונת" },
  aim: { btn: null, text: "כוון למרכז הנגמ״ש" },
  fire: { btn: "btnFire", text: "על המטרה. אש!", keys: "על המטרה. לחץ: אש!" },
};
// the order in which they come onto the screen (Gal 2027-01-01): up on a ramp the sight, once inside it the cannon, after the shot the
// machine gun, and last the mortar
const ORDER = ["btnSight", "btnFire", "btnMg", "btnMortar"];
const FIND = { btnMg: "כוון למכונית", btnMortar: "כוון לעמדה" }; // the later weapons: first the target (Gal 2027-01-01)
const FACING = 0.2;  // rad off the dugout at which the mortar's target counts as found
const START = 9;     // m up the ramps from which a lesson may start, on any of them or between them
const NOSE_UP = 0.04; // rad the hull may still lean back there: more, and the gun can't come down to the targets
const SPOT = 15;     // m up the first ramp where the arrow stands: whoever stops with only the nose under it is far enough
const TIPS = {
  mgArmor: "מקלע לא חודר. החלף לתותח",
  ricochet: "ריקושט. כוון למרכז הדופן",
  mortarArmor: "מרגמה לא חודרת. החלף לתותח",
  dugShell: "מטרה מאחורי סוללה. החלף למרגמה",
};

export class FiringRange {
  constructor(scene, terrain, game) {
    this.scene = scene; this.terrain = terrain; this.game = game; this.parts = []; this.t = 0; this.done = false; this.hulks = []; this.stage = null; this.tipAt = {}; this.fired = new Set();
    // the tank can run the flags down (Gal 2026-12-22)
    this.breakables = new Breakables(() => this.shade.update(this.flagShade), terrain);
    { // the ramps, the sand heaped round the dug-in infantry and the backstop: all of it one mesh, and all its shade another
      const heaps = [drape(scene, terrain, rampHeight, RAMP_BOUNDS, "ramps", 1.55), ...DUGOUTS.map((d) => drape(scene, terrain, dugoutHeight, dugBounds(d), "heap", DUG.h, 0.35)), drape(scene, terrain, stopHeight, STOP_BOUNDS, "stop", STOP_H, 0.8, FRESH)];
      for (const k of [0, 1]) { const list = heaps.map((h) => h[k]).filter(Boolean); if (list.length) this.parts.push(list.length > 1 ? Mesh.MergeMeshes(list, true, true) : list[0]); }
    }
    this.centre = new Vector3((RAMPS[0].x + RAMPS[3].x) / 2, 0, RAMPS[0].z + 8);
    this.sun = sunDirection();
    this.shade = new Shade(scene, this.sun);
    this._flags(scene, terrain);
    this.drum = new FireDrum(scene, terrain, this.breakables);
    { const s = this.shade.add(this.drum.mesh, () => this.drum.mesh._breakBase.livePos, (x, z) => terrain.heightAt(x, z)); this.drum.item.onSettled = () => this.shade.update(s); }
    this.dug = new Dugouts(scene, terrain, game);
    this.dugShade = this.shade.add(this.dug.mesh, () => this.dug.posed.livePos, (x, z) => this.dug.posts.reduce((a, b) => (Math.abs(x - b.x) < Math.abs(x - a.x) ? b : a)).patch.at(x, z));
    this._holes(scene);
    this.barriers = new Barriers(scene, terrain, game, blocks()); this.gate = new Barriers(scene, terrain, game, GATE, "block");
    const laid = Promise.all([this.barriers, this.gate].map((row) => row.ready.then(() => { const m = row.mesh; if (!m || this.gone) return; const p = m.getVerticesData("position"); this.shade.add(m, () => p, (x, z) => terrain.heightAt(x, z)); })));
    const vehicles = loadVehicles(scene, terrain, SPOTS).then((list) => {
      if (this.gone) { for (const v of list) v.mesh.dispose(false, true); return; }
      this.hulks = list.map((v, i) => { const h = new Hulk(game, terrain, v.mesh, v.parts, SPOTS[i], v); h.shade = this.shade.add(v.mesh, () => h.posed.livePos, h.patch.at); return h; });
    }).catch((e) => { this.failed = true; console.error("range vehicles did not load", e); });
    this.ready = Promise.all([vehicles, laid]);
  }

  // a red range flag at each firing position (red = live firing), so the row stands out from the compound exit
  _flags(scene, terrain) {
    const props = new StandardMaterial("rangeProps", scene);
    props.diffuseColor = new Color3(1, 1, 1); props.specularColor = new Color3(0, 0, 0); props.backFaceCulling = false;
    props.emissiveColor = new Color3(0.08, 0.07, 0.05);
    const tint = (m, c) => { const n = m.getTotalVertices(), col = []; for (let i = 0; i < n; i++) col.push(c[0], c[1], c[2], 1); m.setVerticesData("color", col); return m; };
    const POLE = [0.55, 0.5, 0.42], RED = [0.62, 0.16, 0.1], propList = [];
    for (const r of RAMPS) {
      const x = r.x - 4.6, z = r.z + 11, y = terrain.heightAt(x, z);
      const p = tint(MeshBuilder.CreateCylinder("rangePole", { height: 4, diameter: 0.06, tessellation: 6 }, scene), POLE);
      p.position.set(x, y + 1.9, z); propList.push(p);
      const f = tint(MeshBuilder.CreatePlane("rangeFlag", { width: 1.1, height: 0.7 }, scene), RED);
      f.position.set(x + 0.55 * 0.94, y + 3.5, z - 0.55 * 0.34); f.rotation.y = Math.PI / 2 + 0.35; // streaming downwind
      propList.push(f);
      const item = this.breakables.add({ name: "rangeFlag", kind: "topple", foot: new Vector3(x, y, z), radius: 0.25, height: 4, maxTilt: 1.53 });
      p.metadata = { breakable: item }; f.metadata = { breakable: item };
    }
    for (const m of propList) m.computeWorldMatrix(true);
    const counts = propList.map((m) => m.getTotalVertices()), tags = propList.map((m) => ({ metadata: m.metadata }));
    this.props = Mesh.MergeMeshes(propList, true, true);
    this.breakables.claim(this.props, tags, counts); this.props.material = props; this.props.isPickable = false; this.parts.push(this.props);
    this.flagShade = this.shade.add(this.props, () => this.props._breakBase.livePos, (x, z) => terrain.heightAt(x, z));
  }

  // every hole and scar on every vehicle: one little torn-metal picture, drawn as instances that ride on their vehicle
  _holes(scene) {
    const make = (name, W, H, draw) => { // thin instances of one drawn picture
      const t = new DynamicTexture(name, { width: W, height: H }, scene, true), c = t.getContext(); c.clearRect(0, 0, W, H);
      const blob = (r0, col, jag, sy = 1) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, q = r0 * (1 + jag * Math.sin(i * 2.4) * Math.cos(i * 5.1)); c.lineTo(W / 2 + Math.cos(a) * q, H / 2 + Math.sin(a) * q * sy); } c.fill(); };
      draw(blob, c); t.update(); t.hasAlpha = true;
      const m = new StandardMaterial(name, scene); m.diffuseTexture = t; m.useAlphaFromDiffuseTexture = true; m.transparencyMode = 1; m.alphaCutOff = 0.4; m.specularColor = new Color3(0.15, 0.15, 0.15); m.backFaceCulling = false; m.twoSidedLighting = true; m.zOffset = -0.4; m.emissiveColor = new Color3(0.2, 0.19, 0.17);
      const mesh = MeshBuilder.CreatePlane(name, { size: 1 }, scene); mesh.material = m; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true;
      const buf = new Float32Array(16 * 160); mesh.thinInstanceSetBuffer("matrix", buf, 16, false); mesh.thinInstanceCount = 0; mesh.setEnabled(false); this.parts.push(mesh);
      return { mesh, buf, n: 0 };
    };
    // a hole: burnt edge, bright torn metal, black inside. A scar: paint scraped off down to the metal, rust round it
    this.holeSets = [
      make("holes", 64, 64, (blob) => { blob(29, "#6b5a47", 0.16); blob(23, "#b3aa9c", 0.14); blob(18, "#8f877b", 0.18); blob(16, "#14110e", 0.14); }),
      make("scars", 128, 48, (blob, c) => { blob(60, "#7d5a3e", 0.1, 0.3); blob(52, "#a59c8e", 0.12, 0.2); c.fillStyle = "#4a4138"; for (let i = 0; i < 5; i++) c.fillRect(24 + i * 6, 18 + i * 3, 66 - i * 5, 1.6); }),
    ];
  }
  _placeHoles() {
    const M = new Matrix(), q = new Quaternion(); for (const s of this.holeSets) s.n = 0;
    for (const h of this.hulks) {
      h.newHoles = false;
      if (h.holes.length > 40) h.holes.splice(0, h.holes.length - 40);
      for (const o of h.holes) {
        const scar = o.kind === 2, set = this.holeSets[scar ? 1 : 0];
        Quaternion.FromUnitVectorsToRef(Vector3.Forward(), o.n, q);
        Matrix.ComposeToRef(scar ? new Vector3(o.size * 2.4, o.size * 0.9, 1) : new Vector3(o.size, o.size, 1), Quaternion.RotationAxis(o.n, scar ? (o.a - 3.1) * 0.1 : o.a).multiply(q), o.p, M);
        M.multiply(o.part.chunk ? o.part.chunk.matrix() : h.M).copyToArray(set.buf, set.n++ * 16); // a hole in a door goes with the door
      }
    }
    for (const s of this.holeSets) { s.mesh.setEnabled(s.n > 0); s.mesh.thinInstanceCount = s.n; s.mesh.thinInstanceBufferUpdated("matrix"); }
  }

  // ---------- the weapons ask every target: did this round (from a to b) hit you? -> the point, or null
  hitTest(a, b) {
    this._last = null; let best = null;
    if (Math.max(a.z, b.z) > 90 && Math.min(a.z, b.z) < 230) {
      for (const h of this.hulks) { const q = h.hitTest(a, b); if (q && (!best || q.t < best.t)) best = q; }
      const m = this.dug.hitTest(a, b);
      if (m && (!best || Vector3.DistanceSquared(m.p, a) < Vector3.DistanceSquared(best.p, a))) best = m;
    }
    this._hit = best?.hulk || null; // which one the gun is on, for its outline (foe.js)
    if (best) { this._last = best; return best.p; }
    const p = this.breakables.hitTest(a, b); this._flag = !!p;
    return p;
  }
  onHit(p, big, v) {
    const h = this._last; this._last = null;
    if (!h) { if (this._flag) { this._flag = false; this.breakables.onHit(p, big, v); } return; }
    this.game.hitMark?.(big);
    if (h.hulk) return h.hulk.struck(h, big, v);
    this.dug.shot(h, big, v);
    return { quiet: true, go: { p: p.add(v.normalizeToNew().scale(0.3)), v: v.clone() } }; // cardboard stops nothing
  }
  onBlast(p, v, o) {
    if (this.gone) return;
    this.breakables.onBlast(p, v);
    const mortar = !!o?.radius;
    const was = this._left().length;
    if (mortar) this.fired.add("btnMortar");
    if (this.dug.blast(p, mortar)) this.game.hitMark?.(true);
    else if (!mortar && this.dug.posts.some((q) => !q.hit && Math.hypot(p.x - q.x, p.z - q.z) < 7)) this.told("dugShell");
    for (const h of this.hulks) h.blast(p, o?.radius);
    if (mortar && this._left().length < was) this.game.hitMark?.(true);
  }
  bump(state) {
    if (this.gone) return 0;
    this.drum.bump(state, this.breakables); let lose = Math.max(this.dug.bump(state), this.breakables.bump(state));
    for (const h of this.hulks) lose = Math.max(lose, h.bump(state));
    return lose;
  }

  // ---------- leading the player through it
  _all() { return [...this.hulks, ...this.dug.posts]; }
  _left() { return this._all().filter((t) => !t.hit); }
  // something did not work: say why, at most every 12 s for the same thing
  told(tip) { if (this.done || this.t < (this.tipAt[tip] || 0)) return; this.tipAt[tip] = this.t + 12; this.game.learn?.say(TIPS[tip], 4, 3); }
  // Over as soon as one of these is true (Gal 2026-12-25), and then for good, nobody is ever sent back here:
  // one target of every kind is down; every weapon has been fired once, hit or miss; or the tank has driven out of the area
  _over(tank) {
    if (!inside(AREA, tank) && !inCompound(tank.x, tank.z, 35)) return "left";
    return STAGES.every((s) => this._down(s)) || STAGES.every((s) => this.fired.has(s.btn)) ? "learned" : null;
  }
  _of(s) { return this._all().filter((t) => (t.kind || t.label) === s.kind); }
  _out(s) { const G = this.game; return this.fired.has(s.btn) && !(s.btn === "btnFire" ? G.weapons.shellsLeft : s.btn === "btnMg" ? G.weapons.mgLeft : G.mortar.bombs); } // nothing left to fire: on to the next weapon
  _down(s) { return this._of(s).some((t) => t.hit); }
  // which weapons have been fired so far (a mortar bomb counts when it lands, see onBlast: the hit is worth seeing first)
  _watch(w) {
    if (!w) return;
    if (this.lastShot === undefined) this.lastShot = w.lastShot || null;
    if (w.lastShot !== this.seenShot) { this.seenShot = w.lastShot; if (w.lastShot && this.stage?.btn === "btnFire") blow(); } // a gust takes the dust off, so the next target can be found
    if (w.lastShot && w.lastShot !== this.lastShot && this.t - (this.shotT ??= this.t) > 1) this.fired.add("btnFire"); // the shell has landed by now
    if (w.mgHeat > 0) this.fired.add("btnMg");
  }
  end() { if (this.done) return; this.done = true; this._cue(null); lock(null); keepBack([]); this.stage = null; this._point(null); this.game.rangeDone?.(); }
  _point(at) { this.game.pointer?.aim(at); }
  // the point just over a target (it may have been knocked about)
  _tip(t) { return t.men ? above(t.x, t.y + 3.4, t.z) : () => { const p = t.pos.clone(); p.y += t.h.y + 0.9; return p; }; }
  // Far enough up to shoot: anywhere along the row of ramps, or already past it, once the gun can come down to the targets (Gal
  // 2027-01-01: it used to take one exact spot). On the way up the hull leans back, and from there the gun can't reach them
  _up(tank) {
    if (!inside(AREA, tank)) return false;
    if (tank.z > RAMP_BOUNDS.z1) return true;
    const s = this.game.state, turn = -s.heading; // the targets lie toward +Z
    return tank.x > RAMP_BOUNDS.x0 && tank.x < RAMP_BOUNDS.x1 && tank.z > FIRST_RAMP.z + START && s.pitch * Math.cos(turn) - s.roll * Math.sin(turn) > -NOSE_UP;
  }
  _guide(dt, tank) {
    const G = this.game;
    keepBack(G.unlockAll || this.failed ? [] : ORDER.slice(this.met ??= 0)); // nothing until the tank is up on a ramp (and everything at once if the targets did not load: there is no lesson then)
    if (!this.hulks.length || !G.armed()) { lock(null); return; } // still in the compound: that is the opening's business (intro.js)
    this._watch(G.weapons);
    const over = this._over(tank);
    if (over) { this.end(); return; } // main.js sends an ammunition drop
    const here = this.here ? inside(AREA, tank) : this._up(tank);
    if (!here) { // not up on a ramp yet: the arrow stands over the first one
      if (this.here || !this.led) {
        this.here = false; this._cue(null);
        this._point(above(FIRST_RAMP.x, this.terrain.heightAt(FIRST_RAMP.x, FIRST_RAMP.z + SPOT) + 1.6, FIRST_RAMP.z + SPOT));
        if (!this.led) { this.led = true; G.story?.ramp(); }
      }
      // stopped on the way up, with the gun still pointing at the sky: say so
      this.shortT = rampHeight(tank.x, tank.z) > 0.3 && Math.abs(G.state.speed) < 0.5 ? (this.shortT || 0) + dt : 0;
      if (this.shortT > 1.2) { this.shortT = -8; G.learn?.say("התקדם מעט", 3, 2); }
      lock(null); return;
    }
    // a target brought down with another weapon is fine, but its own weapon still gets its turn
    const st = STAGES.find((s) => !this._out(s) && (!this._down(s) || !this.fired.has(s.btn))) || STAGES[STAGES.length - 1];
    if (this.stage && this.stage !== st && this.pause === undefined) { // this weapon is done: a moment to enjoy it, with nothing marked
      this.pause = PRAISE; this._cue(null); this._point(null); this.sayT = 0;
      G.story?.weapon(st.btn); // קודקוד says what comes next
    }
    if (this.pause > 0) { this.pause -= dt; return; }
    this.pause = undefined;
    if (this.stage !== st || !this.here) {
      const all = this._of(st), still = all.filter((t) => !t.hit), next = (still.length ? still : all).sort((a, b) => Math.abs(a.x - tank.x) - Math.abs(b.x - tank.x))[0];
      this._point(this._tip(next));
      this._cue(null); this.step = null; this.used = false;
      if (st.btn === "btnMortar") this.game.sight?.toggle(false); // its button is not in the gunner's view
      this.sayT = this.stage && this.stage !== st ? 0.05 : 0.6; this.again = 25; // the line and the glow come together
      this.stage = st; this.next = next; this.here = true;
      this._meet(st.btn === "btnFire" ? "btnSight" : st.btn);
    }
    if (st.btn === "btnFire") this._shell(); else this._find(st, tank);
    this._lock(st);
    if (this.sayT > 0 && (this.sayT -= dt) <= 0) G.learn?.say(this._line(st), 6, 2);
    if ((this.again -= dt) <= 0) { this.again = 30; G.learn?.say(this._line(st), 5, 1); } // stuck for a while: once more
  }
  // what the aiming help (focus.js) may close in on: targets still standing, and one just hit, watched for a moment
  watched() { return this._all().filter((t) => !t.hit || t === this.next || this.t - (t.hitT ??= this.t) < 3.2); }
  // Which step of the first shell it is. Skipping ahead is fine: a shot that hits ends the lesson from any step, and whoever
  // has been in the gunner's view once is not sent back into it
  _shell() {
    const G = this.game, s = G.sight; if (s.want || G.hull?.sightGone) { this.sighted = true; this._meet("btnFire"); }
    const on = G.foe?.target === this && (!s.want || s.k > 0.95); // the outline is up, and the camera has arrived
    if (this._down(this.stage)) { this._cue(null); this._point(null); this.sayT = 0; return; } // it is hit: the next weapon comes in a moment
    const step = !this.sighted ? "sight" : on ? "fire" : "aim";
    if (step === this.step) return;
    const back = this.step === "fire"; if (back) G.learn?.hush(this._line(this.stage)); this.step = step;
    this._cue(SHELL[step].btn, step === "fire");
    this._point(step === "fire" ? null : this._tip(this.next)); // the red outline marks it now
    if (!back && !(step === "fire" && this.t < (this.fireT || 0))) { this.sayT = 0.05; this.again = 14; if (step === "fire") this.fireT = this.t + 8; } // slipping on and off the target does not repeat the lines
  }
  // the machine gun and the mortar: no button marked until the player has the target in front of him
  _find(st, tank) {
    const G = this.game, t = this.next; if (this.step === "use") return;
    const off = Math.atan2(t.x - tank.x, t.z - tank.z) - G.view.yaw;
    const found = st.btn === "btnMg" ? G.foe?.target === this || G.weapons.mgHeat > 0 : G.mortar.aiming || Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < FACING;
    if (!found) { this.step = "find"; return; }
    if (this.step === "find") { G.learn?.hush(FIND[st.btn]); this.sayT = 0.05; this.again = 25; }
    this.step = "use"; this._cue(st.btn);
  }
  // the vehicle being taught gets the red outline an enemy gets while the gun is on it
  marks(h) { return !this.done && !h.hit && !!this.stage && h.kind === this.stage.kind; }
  _line(st) { if (this.step === "find") return FIND[st.btn]; const l = (st.btn === "btnFire" && SHELL[this.step]) || st; return document.body.classList.contains("touch") ? l.text : l.keys || l.text; }
  // the weapon being taught: its button (on a computer, its row in the list of keys) glows and hops, the others are off (_lock)
  _cue(id, now = false) {
    if (this.cued === id) return; this.cued = id; cue(id, now);
    if (id && id !== this.lit) { this.lit = id; this.used = false; this.shot0 = this.game.weapons?.lastShot; }
  }
  _meet(id) { const n = ORDER.indexOf(id) + 1; if (n > (this.met || 0)) { this.met = n; this.game.haptic?.(0.3); } } // it comes onto the screen
  // One button at a time (Gal 2027-01-01): only the one being taught works, until it has been used. In between, its weapon and the
  // way in and out of the gunner's view
  _lock(st) {
    const G = this.game, id = this.cued, w = G.weapons, m = G.mortar;
    if (id && (id === "btnFire" ? w.charge || w.lastShot !== this.shot0 : id === "btnMg" ? w.mgHeat > 0 : id === "btnMortar" ? m.aiming || m.queue || m.shots.length : G.sight.want)) this.used = true;
    lock(id && !this.used && id !== "btnMg" ? [id] : st.btn === "btnMortar" ? [st.btn] : [st.btn, "btnSight"]);
    // (the machine gun is fired from inside the sight or out of it, so the way in and out stays open)
  }

  update(dt, tankPos) {
    if (this.gone) return;
    if (document.body.classList.contains("lobby")) return;
    const dRamps = Math.hypot(tankPos.x - this.centre.x, tankPos.z - this.centre.z);
    const dTargets = Math.hypot(tankPos.x + 78, tankPos.z - 142);
    const far = Math.min(dRamps, dTargets); if (this.done && (far > HIDE_AT || far > BEHIND && this.game.supply && [[-135, 130], [-20, 130], [-78, 60], [-145, 180], [-78, 192], [-13, 180]].every((p) => !this.game.supply._seen(...p)))) { this.dispose(); return; }
    this.t += dt;
    this.breakables.update(dt); this.drum.update(this.t);
    let holes = false, moved = [];
    for (const h of this.hulks) { if (h.update(dt)) moved.push(h.shade); if (h.newHoles || moved.length) holes = true; }
    if (this.dug.update(dt)) moved.push(this.dugShade);
    if (holes) this._placeHoles();
    for (const m of moved) (this.stale ||= new Set()).add(m);
    if (this.stale?.size && (this.shadeT = (this.shadeT || 0) - dt) <= 0) { // shadows follow whatever moves, ten times a second
      this.shadeT = 0.1; for (const m of this.stale) this.shade.update(m); this.stale.clear();
    }
    if (!this.done) this._guide(dt, tankPos);
  }

  dispose() {
    this.gone = true; removeRamps(); this.barriers.dispose(); this.gate.dispose(); this.shade.dispose(); this.dug.dispose(); this.drum.dispose(); for (const h of this.hulks) h.dispose(); this._cue(null); lock(null); keepBack([]);
    if (!this.done) this._point(null); // (once it is over the arrow belongs to others: the range vanishes in the haze behind the tank and took the arrow off the side charge with it)
    const i = this.game.weapons?.targets.indexOf(this); if (i >= 0) this.game.weapons.targets.splice(i, 1);
    // the ramps wear the desert's own sand texture: let go of it first, or the whole desert turns black with them
    const sand = this.terrain.mesh.material.diffuseTexture;
    for (const p of this.parts) { if (p.material?.diffuseTexture === sand) p.material.diffuseTexture = null; p.dispose(false, true); }
    this.parts = [];
  }
}

// Baked sun shadows of everything on the range, in one mesh: every prop's shape laid down along the sunlight onto the
// sand. Only the part belonging to a prop that moved is worked out again.
export class Shade {
  constructor(scene, sun) {
    this.scene = scene; this.sun = sun; this.items = [];
    const m = this.mat = new StandardMaterial("rangeShadow", scene);
    m.diffuseColor = new Color3(0, 0, 0); m.specularColor = new Color3(0, 0, 0); m.emissiveColor = new Color3(0.2, 0.17, 0.12); m.disableLighting = true;
    m.alpha = 0.5; m.backFaceCulling = false; m.zOffset = -2;
    m.stencil.enabled = true; m.stencil.func = Constants.NOTEQUAL; m.stencil.funcRef = 1; m.stencil.opStencilDepthPass = Constants.REPLACE; // overlapping parts of a shadow draw once, one even tone
  }
  add(mesh, live, ground) {
    const it = { live, ground, n: mesh.getTotalVertices(), idx: Array.from(mesh.getIndices()) }; this.items.push(it);
    let n = 0; const idx = []; for (const q of this.items) { q.start = n; for (const i of q.idx) idx.push(i + n); n += q.n; }
    this.pos = new Float32Array(n * 3); for (const q of this.items) this._lay(q);
    this.mesh?.dispose(); this.mesh = new Mesh("rangeShade", this.scene); const vd = new VertexData(); vd.positions = this.pos; vd.indices = idx; vd.applyToMesh(this.mesh, true);
    this.mesh.material = this.mat; this.mesh.isPickable = false; this.mesh.alwaysSelectAsActiveMesh = true;
    return it;
  }
  _lay(it) {
    const p = it.live(), o = this.pos, s = this.sun, k = it.start * 3;
    for (let i = 0; i < it.n * 3; i += 3) {
      const t = Math.max(0, (p[i + 1] - it.ground(p[i], p[i + 2])) / -s.y), x = p[i] + s.x * t, z = p[i + 2] + s.z * t;
      o[k + i] = x; o[k + i + 1] = it.ground(x, z) + 0.03; o[k + i + 2] = z;
    }
  }
  update(it) { this._lay(it); this.mesh.updateVerticesData("position", this.pos); }
  dispose() { this.mesh?.dispose(); this.mat.dispose(); }
}
