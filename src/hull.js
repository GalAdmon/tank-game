// What being hit does to the tank (Gal 2026-12-26: realistic damage from every weapon, up to the tank being destroyed).
//
// The real thing: a Merkava 4 is thickest in front and on the front of the turret, thinner along the sides and thinnest
// behind. A light RPG warhead mostly fails against the front, can get through a side and is most dangerous from behind.
// Most hits do not finish a tank, they take something away from it: a track, the turret drive, the sights. (Lebanon 2006:
// of the tanks hit, fewer than half were penetrated.) The engine is in front, so what comes through there costs speed.
// The crew puts right what it can, slowly. Several hits through the armour, and it burns.
//
// strength: 100 = whole, 0 = destroyed. parts: what is out of order, and for how many seconds more.
import { Vector3, Color4, ParticleSystem } from "./babylon.js";
import { smokePS } from "./weapons.js";
import { Q } from "./quality.js";
import { Shelter } from "./shelter.js";

const HIT = { // strength lost: [front, side, rear] of the hull, then of the turret
  // at least 20 for every rocket that gets through: four at most can be survived, never five (Gal 2026-12-29)
  rpg: { hull: [21, 24, 33], turret: [20.5, 23, 28], door: 50 }, charge: { hull: [21, 24, 33], turret: [21, 24, 33] }, // a side charge does what a rocket does, low down: always the track (Gal 2026-12-29)
};
const BITE = [8.5, 9.2]; // the giant spider: one bite of the three in every attack. So four whole attacks finish the tank, as four rockets do (Gal 2026-12-31), and whoever shakes it off early is hurt less
const MEND = { track: 16, engine: 18, turret: 12, gun: 16, fire: 6, crew: 15 }; // s until the crew has it going again
// broken, then patched up in the field: it works again, but not as new, until spare parts come (Gal 2026-12-29: damage has to be felt)
const BROKEN = { track: 0.32, engine: 0.55, turret: 0.45, gun: 0.55 }, WORN = { track: 0.82, engine: 0.86, turret: 0.8, gun: 0.85 };
const HEAL = { still: 1, wait: 6, rate: 1 }; // standing in cover: m/s that still counts as standing, s without a hit before the crew starts, points a second: 45 s in cover bring back two rockets, and the men come looking meanwhile (Gal 2027-01-01: slowly)
const GLANCE = 1.05, SLOPE = 0.5;    // rad off square: a rocket that strikes flatter than this slides off; and how often the sloped front throws one off that comes straight
const RIFLE_SIGHT = 0.03, RIFLE_MOST = 2; // a rifle bullet at the sights: how often it does harm, and how far rifles alone can take it
export const PARTS = { track: "זחל נפגע. בתיקון", engine: "מנוע נפגע", turret: "צידוד נפגע", gun: "תותח נפגע. טעינה איטית", fire: "שריפה בטנק! בכיבוי", crew: "נפגעים בצוות" };
// The gunner's sight is electronic. Each bullet a sniper puts into it leaves it worse (Gal 2026-12-27), and
// 15 to 20 s after the last step down the crew has it back (Gal 2026-12-29: no lasting harm that decides the fight): 1 = it breaks up and comes back, 2 = noise stays on it, 3 = dead pixels too, hardly of use,
// 4 = gone, and only the outside view is left (gunsight.js draws it, jam.js breaks up the picture at each hit)
export const SIGHT_GONE = 4;
const SIGHT_BACK = [15, 20], SIGHT_WAKES = 2.5; // s until it starts to work again, and s of noise while it comes up
const SIGHT = [null, "אש צלף! כוונת נפגעה", "כוונת משובשת", "כוונת קורסת. חסל צלף", "כוונת מושבתת"];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

export class Hull {
  constructor(scene, game) { Object.assign(this, { scene, game }); this.onLost = []; this.shelter = new Shelter(game); this.reset(); }
  reset() { this.strength = 100; this.parts = {}; this.worn = {}; this.sights = 0; this.sightWait = 0; this.pull = 0; this.quiet = 99; this.lost = false; this.count = 0; this.stood = 0; this.mending = false; this.shelter.reset(); this._smoke(null); }

  // ---- what the rest of the game asks
  _k(part) { return this.parts[part] ? BROKEN[part] : this.worn[part] ? WORN[part] : 1; }
  get drive() { return this.lost ? 0 : this._k("track") * this._k("engine") * (this.strength < 25 ? 0.85 : 1); }
  get turretRate() { return this._k("turret") * (this.parts.crew ? 0.75 : 1); }
  get gunRate() { return this._k("gun") * (this.parts.crew ? 0.6 : 1); }
  get covered() { return this.shelter.covered; } // hidden from nearly all the launchers (shelter.js)
  get sightGone() { return this.sights >= SIGHT_GONE; }

  // which way the armour is facing at p: 0 front, 1 side, 2 rear, and whether it is the turret
  zone(p) {
    const st = this.game.state, dx = p.x - st.pos.x, dz = p.z - st.pos.z, c = Math.cos(st.heading), s = Math.sin(st.heading), l = dx * s + dz * c, w = dx * c - dz * s;
    if (p.y > st.y + 1.8) { const a = Math.abs(wrap(Math.atan2(dx, dz) - st.heading - st.turretYaw)); return { turret: true, face: a < 0.8 ? 0 : a < 2.3 ? 1 : 2 }; }
    return { turret: false, face: l > 3.1 ? 0 : l < -3.1 ? 2 : 1, left: w > 0 };
  }

  // the door the crew uses, in the middle of the back: the thinnest place on the tank
  _door(p, from) {
    const st = this.game.state, dx = p.x - st.pos.x, dz = p.z - st.pos.z, c = Math.cos(st.heading), s = Math.sin(st.heading); if (dx * s + dz * c > -3.1 || Math.abs(dx * c - dz * s) > 0.85 || p.y > st.y + 2) return false;
    return !from || -(from.x * s + from.z * c) / (Math.hypot(from.x, from.z) || 1) > 0.7;
  }
  // does a rocket slide off? o.from: the way back to where it came from
  _glances(z, from) {
    if (z.face === 2 || !from) return false; const st = this.game.state, a = wrap(Math.atan2(from.x, from.z) - st.heading - (z.turret ? st.turretYaw : 0)), off = Math.abs(z.face === 0 ? a : Math.abs(a) - Math.PI / 2);
    return off > GLANCE || z.face === 0 && Math.random() < SLOPE;
  }

  // something has hit the tank. kind: rpg, charge, mortar (o.near: m from the hull), sniper. o.from: {x, z}, the way back to
  // where it came from (else: the side of the tank p is on). -> strength lost; 0 for a rocket: it slid off
  hit(kind, p, o = {}) {
    if (this.lost) return 0; const z = this.zone(p), f = z.face; this.count++; if (kind !== "rifle" && kind !== "sniper") this.quiet = 0; this.last = kind; let d = 0;
    const out = (part, k = 1) => { const was = this.parts[part]; this.parts[part] = Math.max(was || 0, MEND[part] * k); if (part === "track") this.pull = z.left ? 1 : -1; if (!was) this.game.learn?.say(PARTS[part], 3.2, 3); };
    if (kind === "rpg") {
      if (this._glances(z, o.from)) { this.game.hitFrom?.show(o.from.x, o.from.z, 0); this.game.learn?.say("ריקושט", 1.6, 1); return 0; }
      const door = this._door(p, o.from); d = (door ? HIT.rpg.door : HIT.rpg[z.turret ? "turret" : "hull"][f]) * rnd(0.98, 1.04); if (door) this.game.learn?.say("פגיעה בדלת האחורית!", 3, 4); this.pierced = (this.pierced || 0) + 1;
      if (z.turret) { if (f || Math.random() < 0.3) out("turret"); else if (Math.random() < 0.45) out("gun"); }
      else if (f === 0) { if (Math.random() < 0.4) out("engine"); } else if (f === 1) { if (Math.random() < (p.y < this.game.state.y + 1.3 ? 0.75 : 0.4)) out("track"); } else { if (Math.random() < 0.6) out("fire"); out("crew"); } // the crew sits at the back, behind the thinnest armour
    } else if (kind === "charge") { d = HIT.charge.hull[f] * (o.k ?? 1); if ((o.k ?? 1) > 0.5) out("track", 1.1); }
    else if (kind === "mortar") { const near = o.near; d = near < 1 ? rnd(10, 14) : near < 4 ? rnd(3, 5) : near < 8 ? 1.2 : 0; }
    else if (kind === "spider") { d = rnd(...BITE); if (o.last) { const r = Math.random(); if (r < 0.45) out("track"); else if (r < 0.75) out("turret"); } } // it tears at what sticks out
    else if (kind === "rifle") { // at the glass on the roof: mostly it only rings
      if (this.sights >= RIFLE_MOST || Math.random() > RIFLE_SIGHT) { this.count--; return 0; } this.game.jam?.hit(); this._sightWorse();
    } else if (kind === "sniper") { this.game.jam?.hit(); if (this.sights < SIGHT_GONE) this._sightWorse(); }
    const st = this.game.state, w = o.from || { x: p.x - st.pos.x, z: p.z - st.pos.z }; this.game.hitFrom?.show(w.x, w.z, d);
    if (d) this._lose(d);
    return d;
  }
  _sightWorse() { this.game.learn?.say(SIGHT[++this.sights], 3.2, 3); this.sightWait = rnd(...SIGHT_BACK); }
  _sightHeals(dt) { // more hits on a dead sight do not keep it dead
    if (!this.sights || (this.sightWait -= dt) > 0) return; const bad = this.sights > 2;
    if (bad) { this.sights = 2; this.sightWait = SIGHT_WAKES; this.game.learn?.say("כוונת חזרה לפעול", 2.2, 2); } else this.sights = 0;
  }
  _lose(d) {
    const was = this.strength; this.strength = Math.max(0, was - d);
    if (was >= 35 && this.strength < 35 && this.strength > 0) this.game.learn?.say("נזק כבד! פרוס עשן", 3.6, 4);
    if (this.strength <= 0) this._destroyed();
  }
  _destroyed() {
    this.lost = true; const G = this.game, st = G.state, W = G.weapons, p = new Vector3(st.pos.x, st.y + 1.6, st.pos.z); st.speed = 0; this.parts = {}; this.worn = {};
    W._pooledFlash(p, 9, 0.35, 40); W._pooledFlash(p.add(new Vector3(0, 2, 0)), 5, 0.6, 14); W.sparks(p, new Vector3(0, 1, 0), 1.4); W.sandHeave(new Vector3(st.pos.x, st.y, st.pos.z), 0.6); W.shake = 1.2;
    G.sound?.tankLost?.(p); G.haptic?.(1); this._smoke("lost"); for (const f of this.onLost) f();
  }
  // everything put right (an ammunition drop brings spare parts too)
  mend(to = 100) { this.strength = Math.max(this.strength, to); this.parts = {}; this.worn = {}; this.sights = 0; this.sightWait = 0; this.pull = 0; }

  update(dt) {
    if (this.lost) { this.mending = false; this._place(); return; }
    this._sightHeals(dt); this.quiet += dt; for (const k of Object.keys(this.parts)) {
      if (k === "fire") this.strength = Math.max(Math.min(this.strength, 6), this.strength - 0.8 * dt);
      if ((this.parts[k] -= dt * (this.parts.crew && k !== "crew" && k !== "fire" ? 0.6 : 1)) <= 0) { delete this.parts[k]; if (BROKEN[k]) this.worn[k] = true; if (k === "track") { this.pull = 0; this.game.learn?.say("זחל תוקן חלקית", 2.2, 2); } }
    }
    this._heal(dt);
    if (!this.mending && this.quiet > 14 && this.strength < 60 && !this.game.ambush?.fighting && !this.game.squad?.on && !(this.game.spider?.visible && this.game.spider.aggro)) this.strength = Math.min(60, this.strength + dt * 0.8); // out of the fight the crew patches up what it can
    this._smoke(this.parts.fire ? "fire" : null); this._place();
  }
  // Standing in cover, and not hit for a while: slowly all the way back to new, the patched parts last. A hit, driving off or
  // being seen stops it. Gal 2027-01-01
  _heal(dt) {
    this.shelter.update(); this.stood = this.covered && Math.abs(this.game.state.speed) < HEAL.still ? this.stood + dt : 0;
    const hurt = this.strength < 100 || Object.keys(this.worn).length > 0;
    this.mending = hurt && !this.parts.fire && Math.min(this.stood, this.quiet) > HEAL.wait; if (!this.mending) return;
    this.strength = Math.min(100, this.strength + HEAL.rate * dt); if (this.strength >= 100 && !Object.keys(this.parts).length) this.worn = {};
  }
  // fire and its smoke: at the back while it burns, all of it once it is destroyed. A hit engine does not smoke (Gal 2026-12-29)
  _smoke(kind) {
    if (kind === this.kind) return; this.kind = kind; if (this.ps) { this.ps.disposeOnStop = true; this.ps.stop(); this.ps = null; } if (this.flame) { this.flame.disposeOnStop = true; this.flame.stop(); this.flame = null; } if (!kind) return;
    const big = kind === "lost", k = big ? 1 : 0.75, ps = this.ps = smokePS("hullSmoke", big ? 320 : 120, this.scene), c = big ? 0.16 : 0.34;
    ps.emitter = new Vector3(); ps.minEmitBox = new Vector3(-0.5, 0, -0.5); ps.maxEmitBox = new Vector3(0.5, 0.2, 0.5); ps.direction1 = new Vector3(-0.5, 2, -0.5); ps.direction2 = new Vector3(0.7, big ? 6 : 3.6, 0.7); ps.minEmitPower = 0.6; ps.maxEmitPower = 1;
    ps.addColorGradient(0, new Color4(c, c * 0.95, c * 0.88, 0)); ps.addColorGradient(0.08, new Color4(c, c * 0.95, c * 0.88, 0.75 * k + 0.1)); ps.addColorGradient(1, new Color4(c + 0.35, c + 0.32, c + 0.27, 0));
    ps.addSizeGradient(0, 0.7 + k * 0.6); ps.addSizeGradient(1, big ? 11 : 3 + 3 * k); ps.minLifeTime = big ? 4 : 1.8; ps.maxLifeTime = big ? 8 : 3.4; ps.gravity = new Vector3(1.3, big ? 0.5 : 0.3, 0.5); ps.blendMode = ParticleSystem.BLENDMODE_STANDARD; ps.emitRate = (big ? 36 : 14 + 16 * k) * Q.particles; ps.start();
    const f = this.flame = smokePS("hullFire", 90, this.scene); f.emitter = new Vector3(); f.minEmitBox = new Vector3(-0.6, 0, -0.6); f.maxEmitBox = new Vector3(0.6, 0.2, 0.6); f.direction1 = new Vector3(-0.4, 2, -0.4); f.direction2 = new Vector3(0.5, big ? 5 : 3, 0.5); f.minEmitPower = 0.6; f.maxEmitPower = 1;
    f.addColorGradient(0, new Color4(2.4, 1.7, 0.7, 0.9)); f.addColorGradient(0.5, new Color4(1.8, 0.7, 0.22, 0.75)); f.addColorGradient(1, new Color4(0.4, 0.3, 0.25, 0)); f.addSizeGradient(0, big ? 1.4 : 0.6); f.addSizeGradient(1, big ? 2.6 : 1);
    f.minLifeTime = 0.35; f.maxLifeTime = 0.8; f.spriteCellChangeSpeed = 1.5; f.blendMode = ParticleSystem.BLENDMODE_STANDARD; f.emitRate = (big ? 60 : 30) * Q.particles; f.start();
  }
  _place() {
    const st = this.game.state, s = Math.sin(st.heading), c = Math.cos(st.heading), back = this.kind === "fire" ? -3.4 : 0;
    if (this.ps) this.ps.emitter.set(st.pos.x + s * back, st.y + (this.kind === "lost" ? 2.4 : 1.7), st.pos.z + c * back); if (this.flame) this.flame.emitter.set(st.pos.x + s * back, st.y + (this.kind === "lost" ? 2.3 : 1.5), st.pos.z + c * back);
  }
}
