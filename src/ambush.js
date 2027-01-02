// The anti-tank ambush (Gal 2026-12-26): a dozen men wait along a road the tank has to take, and fight as a unit.
//
// Built on how such ambushes are really fought (sources in docs/specs/at-ambush.md):
//  - small teams, each with a launcher, spread out so that rockets come from several sides at once: a tank has one gun
//  - nobody fires before the commander's signal, when the tank is where they want it: stopped by an obstacle, side on
//  - sides and rear, not the front. After a shot: down, and somewhere else
//  - one party closes the way back, a mortar and a sniper keep the crew busy, smoke covers whoever is moving
//  - when it costs too much, or there is nothing left to fire, they leave, one group covering the other
//
// Who does what:
//   Ambush     the unit: setting it up, what the commander knows, what he decides, how it ends
//   one man    runs from cover to cover, keeps his head down, fires. His nerve (morale) goes up and down on its own account
// The plan (Gal 2026-12-27), one step after another:
//   cripple    let the tank come in between them. Never at its front: rockets from both flanks, never a single one, because one
//              alone is shot down by the Trophy. The aim is a track or the engine, and nothing else fires: a tank that can still
//              drive gets out from under mortar bombs, and bullets only give the others away (Gal 2026-12-29)
//   pin        only once a track or the engine is hit: mortar on it, sniper and rifles on its sights, and the launchers close the ring behind it
//   finish     several rockets at once, into the rear, where the crew sits
// A team that is shot at is covered: the others fire from their flanks while it changes place. With more than two teams
// wiped out the rest panic and run. Whoever is hit is dragged into cover by the others of his team (evac.js).
// One of them is the lookout (Gal 2026-12-27): he lies on a heap beside the way in and watches the tank nearly all the time, so
// he is the one a careful player can find first. The others keep their heads down and go by what he calls out. Without him
// each knows only what he sees when he puts his own head up: the signal, the rockets and the mortar all get worse.
// Where they hide is where an experienced crew would look: ruins, a stream bed by the road, heaps lying the wrong way (ambushland.js).
// The commander knows only what one of his men can see at that moment. In smoke, or behind a wall, the tank is lost to them,
// and they act on where it was. His orders take a second or two to arrive, longer once he is dead.
import { Vector3, Color4, ParticleSystem, Mesh, MeshBuilder, StandardMaterial, Color3, Matrix } from "./babylon.js";
import { smokeBetween } from "./spider.js";
import { smokePS, keepTexture } from "./weapons.js";
import { addCloud, blowAway } from "./smokewind.js";
import { PACE, RPG_LOOKS, RIFLE_LOOKS } from "./soldiers.js";
import { roadU } from "./ambushland.js";
import { ROCK } from "./site.js";
import { inCompound } from "./berms.js";
import { Evac } from "./evac.js";
import { weakSpot } from "./squad.js";
import { Q } from "./quality.js";

// ---- numbers to play with ----
const AHEAD = [285, 330, 250];       // m in front of the tank: far enough to come out of the haze by itself
const RUN = 5.1;                     // m/s
const AIM = [1.7, 1.7, 1.5];         // s a launcher is held on the tank before it fires: first ambush, second, later ones
const LOAD = [3.8, 5.5];                // s to put the next rocket in
const ROCKETS = 4;                   // each gunner carries
const TICK = 1.3;                    // s between the commander's decisions
const RUSH = 2.2;                    // s a man runs before he looks for something to drop behind
const DELAY = [0.7, 1.7];            // s for an order to reach a man
const BOMBS = 9, BOMB_EVERY = [6, 8]; // mortar rounds, s between them
const BOMB_FLIGHT = 3.6;             // s
const SHOT = [5, 7.5];                 // s between the sniper's shots
const REACHED = -75;                 // along the road: found out before the tank is this far, they fight it at long range, from the front (Gal 2.1.2027)
const LEFT = 2;                       // launchers there are at least when the fight begins, however many men were hit from afar before it (Gal 2027-01-01)
const PILE = [[9, 232], [-10, 236], [14, 246], [-16, 226], [20, 256]]; // the ammunition a little further on, beside the road: there from the start, so that the game only ever leads forward (Gal 2027-01-01)
const NEAREST = 290;                 // m before the middle: closer than this the place would come up before the player's eyes
const LEAVE = 190;                   // m from the middle: the tank has got away
const LAME = 2;                      // s of driving freely again before they take the tank for a sound one
const HALT = 4;                      // s the tank stands still near them before they take their chance
const CLOSE = 26, UNDER = 15;        // m: a man the tank can see gets out of its way, and one it cannot see does too
const HIGH = 0.8;                    // how much every metre above the tank is worth when they choose a place, in the same coin as 18 m of running
const KNOWN = 12;                    // s after the player last had his sight on a team, or fired at it, that it still hides behind smoke
const RING = 10;                     // s they give the launchers to get round behind it
const ALONE = 10;                    // s the last launcher waits between rockets, with nobody to fire together with
const FRONT = 0.75, REAR = 1.95;     // rad from the tank's nose: less than this is its front, more than that its rear
const BOUND = 4;                      // s from one team setting off to the next
const COVER = 6;                     // s between two rounds of covering fire
const SMOKES = 4.5;                   // s the remains of a side charge smoke
const HIDE = 75;                      // m: with the tank nearer than this only the lookout still puts his head up
const HOLD = 45;                      // m: a launcher in front of a tank that is still driving at him from further than this lets it come
const REACH = 125, LONG = 235;       // m a launcher fires at, in the trap and at long range
const STEADY = 0.65;                   // trained men: how much of a fright they take
const LOW = 0.82, SEEK = 16;          // m: the height of a man who crouches; how much further than planned he may look for a place that really hides him
const TOGETHER = 3, PATIENCE = 3;     // launchers in one volley, so that some get past the Trophy; s they wait for that many before two will do
const ROCKET = 80;                    // m/s (squad.js): the far ones fire a moment earlier, so that all arrive together
const PANIC = 2;                     // teams wiped out: with more than this many the rest run
const CHEST = 1.15;                  // m: the lookout stands behind something at least this high
const GIVE_UP = 20;                  // s of the tank hanging back before they go after it with what reaches

const rnd = (a = 0, b = 1) => a + Math.random() * (b - a), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (l) => l[(Math.random() * l.length) | 0];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// team, what he does, where he waits (u across the road, v along it), how far from there he may look for a good place
const FORCE = [
  { team: "A", role: "rpg", at: [31, 16], r: 6, kind: "heap" }, { team: "A", role: "rifle", at: [40, -8], r: 14 },
  { team: "B", role: "rpg", at: [-30, 12], r: 13, kind: "wall" }, { team: "B", role: "rifle", at: [-23, 24], r: 12 }, { team: "E", role: "rpg", at: [-36, 34], r: 12, spare: 3 },
  { team: "C", role: "rpg", at: [-37, -20], r: 8, kind: "wadi" }, { team: "C", role: "rifle", at: [-39, -65], r: 5, kind: "heap", eye: true },
  { team: "D", role: "rpg", at: [30, 60], r: 12 }, { team: "D", role: "rpg", at: [38, 32], r: 12, spare: 2 }, { team: "C", role: "rifle", at: [27, -78], r: 0, eye: true, bush: true },
  { team: "H", role: "leader", at: [6, 109], r: 12 }, { team: "H", role: "sniper", at: [-10, 111], r: 12 }, { team: "H", role: "sniper", at: [36, -16], r: 14, kind: "slope" },
  { team: "M", role: "mortar", at: [-3, 152], r: 0 }, { team: "M", role: "mortar", at: [2, 154], r: 0 },
  { team: "E", role: "trigger", at: [-26, 42], r: 12 }, { team: "B", role: "rpg", at: [-34, 2], r: 13, spare: 1 },
];
const MORE = [{ team: "A", role: "rifle", at: [38, 30], r: 12 }, { team: "D", role: "rpg", at: [38, 46], r: 12 }];

export class Ambush {
  constructor(scene, terrain, site, game) {
    Object.assign(this, { scene, terrain, site, game }); this.men = []; this.bombs = []; this.phase = "off"; this.due = null; this.level = 0; this.tries = 0; this.onEnd = null; this.later = [];
    this.evac = new Evac(game.soldiers, { place: (m) => this._shelter(m), path: (a, b) => this.site.path(a.x, a.z, b.x, b.z, this.seen), done: (h, m) => this._brought(h, m) });
    const m = this.bombMesh = MeshBuilder.CreateSphere("enemyBomb", { diameterX: 0.22, diameterY: 0.5, diameterZ: 0.22, segments: 5 }, scene), k = new StandardMaterial("enemyBomb", scene); k.diffuseColor = new Color3(0.16, 0.17, 0.12); k.specularColor = Color3.Black(); m.material = k; m.isPickable = false; m.setEnabled(false);
    this._tube();
  }
  _tube() { // their mortar: a tube on two legs and a plate
    const s = this.scene, a = MeshBuilder.CreateCylinder("t", { height: 1.25, diameter: 0.1, tessellation: 8 }, s), b = MeshBuilder.CreateCylinder("t", { height: 0.06, diameter: 0.5, tessellation: 10 }, s), c = MeshBuilder.CreateCylinder("t", { height: 1, diameter: 0.04, tessellation: 5 }, s), d = c.clone("t");
    a.rotation.x = -0.45; a.position.set(0, 0.6, 0); b.position.set(0, 0.03, 0.27); c.rotation.set(0.3, 0, 0.32); c.position.set(0.18, 0.45, -0.42); d.rotation.set(0.3, 0, -0.32); d.position.set(-0.18, 0.45, -0.42);
    const m = this.tube = Mesh.MergeMeshes([a, b, c, d], true); m.name = "enemyMortar"; const k = m.material = new StandardMaterial("enemyMortar", s); k.diffuseColor = new Color3(0.27, 0.26, 0.2); k.emissiveColor = new Color3(0.08, 0.075, 0.06); k.specularColor = new Color3(0.06, 0.06, 0.05); m.isPickable = false; m.setEnabled(false);
  }

  get busy() { return this.due !== null || (this.phase !== "off" && this.phase !== "over"); } // nobody else attacks meanwhile
  get fighting() { return this.phase === "fight" || this.phase === "leave"; }
  up(f) { return this.men.filter((m) => !m.u.down && !m.gone && (!f || f(m))); }
  // the next ambush, after `wait` seconds
  next(wait = 3, further = 0, at = null) { this.due = wait; this.tries = 0; this.further = further; this.at = at; } // for the story: at { x, z, yaw }, its own fixed place. further: m added to the way there, if the tank has already driven too near to that
  clear(keep = false) { this.game.supply?.plan(null); for (const s of this.burns || []) s.stop(); this.burns = null; for (const m of this.men) { this.game.trophy.unlock(m); this.game.soldiers.remove(m.u); } this.men.length = this.bombs.length = this.later.length = 0; this.evac.clear(); this.phase = "off"; this.due = null; this._mark(null); this.bombMesh.setEnabled(false); this.tube.setEnabled(false); if (!keep) this.site.remove(); }
  _mark(p) { const M = this.game.markers; if (this.mark) { M?.remove(this.mark); this.mark = null; } if (p) this.mark = M?.add("ב", p.x, p.z, 30); }
  say(text, secs = 3, level = 2) { if (level < 3 && this.clock - (this.said ?? -9) < 4) return; this.said = this.clock; this.game.learn?.say(text, secs, level); }

  // ---------- choosing the ground, and taking up places
  _begin() {
    const st = this.game.state, dir = this.game.route.back() ?? this.game.view.yaw; /* strayed from the story's way: back towards it, never further out */ if (!this.site.files || !this.game.soldiers.lods) return false;
    { const q = this.at; if (q && (st.pos.x - q.x) * Math.sin(q.yaw) + (st.pos.z - q.z) * Math.cos(q.yaw) < -NEAREST) return this.begin(q.x, q.z, q.yaw, 1); }
    for (const near of AHEAD) for (const a of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3.1]) {
      const d = near + (this.further || 0), yaw = dir + a, x = st.pos.x + Math.sin(yaw) * d, z = st.pos.z + Math.cos(yaw) * d, s = Math.sin(yaw), c = Math.cos(yaw);
      let ok = true; for (let v = -200; v <= 180 && ok; v += 38) for (const u of v < -112 ? [0] : [-98, 0, 98]) { const px = x + c * u + s * v, pz = z - s * u + c * v; if (px > -205 && px < 55 && pz > -75 && pz < (this.further ? 180 : 265)) { ok = false; break; } } // clear of the compound and the range
      if (ok) return this.begin(x, z, yaw, this.level % 2 ? -1 : 1);
    }
    return false;
  }
  begin(x, z, yaw, side) {
    this.spot = { x, z, yaw, side }; this.eased = 1 + Math.min(3, this.tries) * 0.15; if (!this.site.place(x, z, yaw, side, this.level, !this.tries)) return false; this.man(); this._mark(this.site.at(0, 175)); if (!this.game.campaign?.off) this.game.supply?.plan(PILE.map((p) => this.site.at(...p))); for (const v of [-165, 175]) { const p = this.site.at(0, v); this.game.route?.to(p.x, p.z); }
    return true;
  }
  // the men, each in his place, heads down
  man() {
    this.calm = 0;
    const S = this.game.soldiers, X = this.site; for (const m of this.men) S.remove(m.u); this.men.length = this.bombs.length = this.later.length = 0; this.evac.clear();
    Object.assign(this, { plan: "cripple", planned: 0, free: 0, covered: -9, wiped: 0, learned: false, shut: false, blind: false, range: null, fired: 0, shot: false, gave: undefined, volley: 0, behind: false, phase: "set", due: null, clock: 0, t: 0, tick: 0, seen: null, lost: 0, confused: 0, idle: 0, bomb: null, stopped: this.game.trophy.stopped, shotsAt: 0, last: null, still: 0, dead: 0, smokeLeft: 8 + this.level, held: undefined, hot: -9, bounds: -9, screen: -9, hits: 0, away: 0, spin: 0, glimpse: 0, eyeDown: 0, halt: 0, relief: 0, known: {}, top: 0 }); this.mg = this.game.weapons.mgCount;
    // after the second loss there is one launcher less, after the third two
    const eye = (v) => { const p = X.at(roadU(v), v); return { x: p.x, y: X.ground(p.x, p.z) + 2.6, z: p.z }; }, from = [-110, -85, -65, -45, -25, -5].map(eye), zone = eye(32), way = [-190, -150, -110].map(eye), list = [...FORCE, ...MORE.slice(0, this.level)].filter((o) => !(o.spare && this.tries >= o.spare)); let r = 0, f = 0;
    for (const o of list) {
      const rpg = o.role === "rpg", taken = (s) => this.men.some((m) => dist(m.spot, s) < 3.2); let best = null, bs = Infinity;
      if (o.r) for (const s of X.spots) {
        const d = Math.hypot(s.u - o.at[0], s.v - o.at[1]); if (d > o.r + SEEK || d > bs || taken(s)) continue;
        const cost = d + (o.kind && s.kind !== o.kind ? 9 : 0) + (o.eye ? [...way, ...from].reduce((n, e) => n + (X.shows(s.x, s.z, e) ? 0 : 6) + (X.hides(s.x, s.z, e, LOW) ? 0 : 9), 0) : from.reduce((n, e) => n + (X.hides(s.x, s.z, e, LOW) ? 0 : 9), 0) + (X.hides(s.x, s.z, zone) ? 0 : 5) + (X.shows(s.x, s.z, zone) ? 0 : 14)); // (the lookout: only his head may show)
        if (cost < bs) { bs = cost; best = s; }
      }
      const p = best || X.at(...o.at), look = rpg ? RPG_LOOKS[r++ % 2] : RIFLE_LOOKS[f++ % RIFLE_LOOKS.length], u = S.add(p.x, p.z, 0, "crouch", { look, rpg }); if (!u) continue;
      const m = { u, role: o.role, team: o.team, spot: { x: p.x, z: p.z }, home: o.at, mode: "cover", t: rnd(0, 1), left: 0, morale: rnd(0.85, 1), nerve: rnd(0.75, 1.25), pinned: 0, rockets: rpg ? ROCKETS : 0, check: rnd(0, 1), order: null, wait: rnd(...SHOT) * 0.5, chief: o.role === "leader", eye: !!o.eye, bush: !!o.bush };
      u.shield = (b) => S.low(u) && !X.los(b.x, X.ground(b.x, b.z) + 0.7, b.z, u.x, X.ground(u.x, u.z) + 0.8, u.z); // something solid between him and the burst
      const k = zone; u.yaw = Math.atan2(k.x - u.x, k.z - u.z); this.men.push(m);
    }
    const B = this.game.bushes; if (B) { B.cut = this.men.filter((m) => m.bush).map((m) => m.spot); B.at = null; }
    this.total = this.force = this.men.length; const t = X.at(-0.5, 150.5); this.tube.position.set(t.x, X.ground(t.x, t.z), t.z); this.tube.rotation.y = this.spot.yaw; this.tube.setEnabled(true);
  }
  // after the tank was destroyed: the same ground, everything standing again, a little easier. Without the false rock: that is behind the player, and he knows it by now
  again() { const s = this.spot; if (!s) return null; this.clear(); this.begin(s.x, s.z, s.yaw, s.side); const p = this.site.at(roadU(-165), -165); return { x: p.x, z: p.z, yaw: s.yaw }; }

  // ---------- what reaches them of what the tank does
  hitTest() { return null; } onHit() {}
  onBlast(p) { this.game.rpgLesson?.landed(p); this.heard(p, 1); }
  heard(p, k = 1) { // a shell or a bomb close by
    if (this.phase === "off" || this.phase === "over") return; let near = 99;
    for (const m of this.up()) { const d = dist(m.u, p); near = Math.min(near, d); if (d < 17) this.hot = this.clock; if (d < 12) { this.known[m.team] = this.clock; this._under(m.team); } if (d < 17) this._shake(m, (d < 8 ? 0.42 : 0.19) * k * (m.u.shield(p) ? 0.6 : 1), d < 10 ? 3 : 1.5); }
    if (this.phase === "set" && near < 15) this._open("found");
  }
  _shake(m, d, pin = 0) { m.morale = Math.max(0, m.morale - d * m.nerve * STEADY); m.pinned = Math.max(m.pinned, pin * m.nerve * (m.morale < 0.4 ? 1.5 : 1)); }
  _bullets() { // machine-gun rounds going by a man's head
    const W = this.game.weapons, n = W.mgCount - this.mg; this.mg = W.mgCount; if (n <= 0) return;
    const o = W._gunWorld(W.coax), d = W._gunDir(), st = this.game.state;
    for (const m of this.up()) { const dx = m.u.x - o.x, dz = m.u.z - o.z, t = dx * d.x + dz * d.z; if (t < 4 || t > 220) continue; const off = Math.hypot(dx - d.x * t, dz - d.z * t); if (off > 3 || Math.abs(o.y + d.y * t - m.u.y - 1) > 2.5) continue; this._shake(m, 0.022 * n, 1.6); this.hot = this.clock; this.known[m.team] = this.clock; this._under(m.team); if (this.phase === "set") { this.found = (this.found || 0) + n; if (this.found > 6) this._open("found"); } }
  }
  scored() { if (!this.fighting) return; this.hits++; for (const m of this.up()) m.morale = Math.min(1, m.morale + 0.12); this.shotsAt = 0; } // a rocket went home

  // the tank as one of them sees it now
  _spy(dt) {
    const st = this.game.state, up = this.men; this.lost += dt; if (!up.length) return;
    const told = !!this.eye; for (let i = 0; i < 2; i++) {
      const m = up[(this.spin = (this.spin + 1) % up.length)]; if (m.u.down || m.gone || m.role === "mortar" || (m.pinned > 0 && m.morale < 0.5)) continue;
      if (!told && this.phase !== "set" && this.game.soldiers.low(m.u)) { if (this.clock < this.glimpse) continue; this.glimpse = this.clock + rnd(1.4, 3.6); } // nobody calls the tank out to him: he has to put his own head up
      const g = this.site.ground(m.u.x, m.u.z); if (smokeBetween(this.game.weapons, m.u, st.pos) || !this.site.los(m.u.x, g + 1.5, m.u.z, st.pos.x, st.y + 2, st.pos.z)) continue;
      this.lost = 0; this.seen = { x: st.pos.x, y: st.y + 2.4, z: st.pos.z, heading: st.heading, speed: st.speed }; break;
    }
  }
  get stuck() { return !!this.site.stuck && !this.site.stuck.free; } // nose down in a ditch
  _do(secs, f) { this.later.push({ at: this.clock + secs * (this.confused > 0 ? 2.2 : 1), f }); }
  get eye() { return this.men.find((m) => m.eye && !m.u.down && !m.gone && m.mode !== "flee" && !(m.pinned > 0.5 && m.morale < 0.5)); } // the lookout, as long as he can do his work
  get chief() { return this.men.find((m) => m.chief && !m.u.down && !m.gone); }

  // ---------- the signal
  _open(why) {
    if (this.phase !== "set") return; const st = this.game.state, s = this.site.local(st.pos.x, st.pos.z);
    this.phase = "fight"; this.t = 0; this._mark(null); this.shot = false; this.far = why === "found" && s.v < REACHED; this._muster(); this.begun = Math.hypot(s.u, s.v - 20);
    const told = !!this.eye || why !== "found"; this.seen ||= { x: st.pos.x, y: st.y + 2.4, z: st.pos.z, heading: st.heading, speed: st.speed }; this.lost = 0; /* its own guns have told them where it stands */ if (!told) this.confused = 8; this.game.learn?.knows?.("squad");
    this.say(why === "found" ? (told ? "זיהוי! חוליות נ״ט" : "תצפיתן חוסל") : "היתקלות! נ״ט", 3.2, 4);
    const G = this.up((m) => m.role === "rpg"); // everyone who has the tank in front of him, together
    const ready = G.filter((m) => this._angle(m, this.seen) > this._front && this.site.shows(m.u.x, m.u.z, this.seen)), go = this._pair(ready.filter((m) => dist(m.u, this.seen) < this._reach && this._gun(m) > (this.far ? 0.04 : 0.25)), this.seen, this.level ? TOGETHER : 2); if (go.length > 1) this._volley(go, told ? (why === "found" ? 1.2 : 0.4) : 4);
    if (why === "found") for (const m of this.up((m) => !m.bush && m.role !== "rpg" && m.role !== "mortar")) { m.pinned = Math.min(m.pinned, 0.8); m.support = this.clock + rnd(5, 8); m.wait = rnd(0.2, 1.4); } // shot at: whoever sees it shoots back at once, while the launchers get ready
    this.tick = go.length > 1 ? 1.5 : 0.3; this.bomb = 5; this.stage = s.v; // nobody in a good place? then they run to one at once
  }
  // Whoever was hit from afar stays hit, and that many fewer are here. But the fight itself always comes (Gal 2027-01-01): the others have
  // had time to pull themselves together and to share out the launchers, and until a rocket has been fired at the tank nobody gives up
  _muster() {
    for (const m of this.up()) m.morale = Math.max(m.morale, 0.7); for (const m of this.men) if (m.u.down) m.saved = true; // nobody goes back for those now
    this.wiped = 0; this._arm(); this.force = this.up().length;
  }
  _arm() {
    const E = this.seen || { x: this.game.state.pos.x, y: this.game.state.y + 2.4, z: this.game.state.pos.z }, has = () => this.up((m) => m.role === "rpg" && m.rockets > 0), h = this.game.state.heading, D = (p) => Math.abs(dist(p, E) - (this.far ? 150 : 70)) + (Math.abs(wrap(Math.atan2(p.x - E.x, p.z - E.z) - h)) < FRONT + 0.1 ? 60 : 0) + (this.site.shows(p.x, p.z, E) ? 0 : 50); // off its nose, and where one only has to stand up to see it
    const free = this.up((m) => (m.role === "rifle" || m.role === "trigger") && !m.eye && !this.site.shows(m.u.x, m.u.z, E)).sort((a, b) => D(a.u) - D(b.u));
    while (has().length < LEFT && free.length) { const o = free.shift(); o.role = "rpg"; o.u.rpg = o.u.loaded = true; o.rockets = ROCKETS; }
    // nobody left to take it: men from further back, in a place the tank cannot look into
    const S = this.site, spots = S.spots.filter((s) => dist(s, E) > (this.far ? 100 : 45) && dist(s, E) < (this.far ? 215 : 115) && S.hides(s.x, s.z, E, LOW) && !this.up().some((m) => dist(m.u, s) < 4)).sort((a, b) => D(a) - D(b)); let n = 0;
    while (has().length < LEFT && spots.length) {
      const k = n++ ? spots.findIndex((s) => Math.abs(wrap(Math.atan2(s.x - E.x, s.z - E.z) - this.from)) > 0.8) : 0, s = spots.splice(Math.max(0, k), 1)[0]; this.from = Math.atan2(s.x - E.x, s.z - E.z); if (!this._man1("A", "rpg", s, E)) break;
    }
    if (n) { const s = spots.shift(); if (s) this._man1("A", "rifle", s, E); }
  }
  _man1(team, role, p, E) {
    const rpg = role === "rpg", S = this.game.soldiers; for (const m of this.men.filter((m) => m.u.down && m.fell && !this.site.shows(m.u.x, m.u.z, E)).slice(0, 1)) { S.remove(m.u); this.men.splice(this.men.indexOf(m), 1); } // there is only room for so many
    const u = S.add(p.x, p.z, Math.atan2(E.x - p.x, E.z - p.z), "crouch", { look: pick(rpg ? RPG_LOOKS : RIFLE_LOOKS), rpg }); if (!u) return null;
    const m = { u, role, team, spot: { x: p.x, z: p.z }, home: [0, 0], mode: "cover", t: 0, left: 0, morale: 0.95, nerve: rnd(0.75, 1.1), pinned: 0, rockets: rpg ? ROCKETS : 0, check: rnd(0, 1), order: null, wait: rnd(1, 3), chief: false, eye: false, bush: false };
    u.shield = (b) => S.low(u) && !this.site.los(b.x, this.site.ground(b.x, b.z) + 0.7, b.z, u.x, this.site.ground(u.x, u.z) + 0.8, u.z); this.men.push(m); return m;
  }
  launched(u) { if (this.phase === "fight" && this.men.some((m) => m.u === u)) this.shot = true; } // squad.js: a rocket is on its way
  // the tank has turned back before anything was fired at it: down again, and wait for it
  _settle() {
    this.phase = "set"; this.later.length = 0; this.halt = this.idle = this.in = this.away = this.found = 0; this.held = undefined; this.mark || this._mark(this.site.at(0, 175));
    for (const m of this.up()) { this.game.trophy.unlock(m); m.order = null; m.support = 0; m.look = rnd(6, 15); if (m.mode === "aim") this._down(m); }
  }
  // the two (or more) launchers that see the tank from the most different sides
  _pair(list, E, n = 2) {
    if (list.length < 2) return []; const at = (m) => Math.atan2(m.u.x - E.x, m.u.z - E.z); let best = null, wide = -1;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const w = Math.abs(wrap(at(list[i]) - at(list[j]))); if (w > wide) { wide = w; best = [list[i], list[j]]; } }
    return n > 2 ? [...best, ...list.filter((m) => !best.includes(m))].slice(0, n) : best;
  }
  // rockets that arrive together: each aims for as long as it takes to fire at the same moment
  _volley(list, delay = 0) { if (this.game.rpgLesson?.due) list = this.game.rpgLesson.pick(list, this.seen || this.game.state.pos); const aim = AIM[Math.min(this.level, 2)] * (this.eased || 1), E = this.seen || this.game.state.pos, far = Math.max(...list.map((m) => dist(m.u, E))), at = this.clock + delay + aim + 0.4; list.forEach((m) => { m.order = { at: at + (far - dist(m.u, E)) / ROCKET + rnd(0, 0.08), aim }; }); this.volley = at; this._distract(list, E, delay); }
  // the first rocket is being shown in slow motion (rpglesson.js): nobody else fires, and nobody is about to when it is over
  holdFire() { for (const m of this.men) { if (m.order || m.mode === "aim") this.game.trophy.unlock(m); m.order = null; m.support = 0; if (m.mode === "aim") this._down(m); } this.bombs.length = 0; this.bombMesh.setEnabled(false); }
  resume() { this.calm = this.clock + 3; this.volley = this.clock + 3; this.tick = 1.2; for (const m of this.men) m.wait = Math.max(m.wait, 2.5); if (this.bomb !== null) this.bomb = Math.max(this.bomb, 4); }
  // rifles cannot hurt the tank. They are there to turn the player's head: just before the rockets come, two of them open up from another side (Gal 2026-12-29)
  _distract(list, E, delay) {
    const at = (m) => Math.atan2(m.u.x - E.x, m.u.z - E.z), off = (m) => Math.min(...list.map((q) => Math.abs(wrap(at(q) - at(m))))), men = this.up((m) => (m.role === "rifle" || m.role === "trigger") && !m.bush && m.mode === "cover" && this.site.shows(m.u.x, m.u.z, E)).sort((a, b) => off(b) - off(a)).slice(0, 2);
    for (const m of men) this._do(delay * 0.5 + rnd(0, 0.4), () => { m.support = this.clock + 4.5; m.wait = 0; });
  }

  // ---------- the commander
  _command(dt) {
    this.confused = Math.max(0, this.confused - dt); if (!this.chief && !this.confused && this.up().length > 2) { const n = this.up((m) => m.role === "rifle" || m.role === "trigger").sort((a, b) => b.morale - a.morale)[0]; if (n) n.chief = true; } // somebody takes over
    if ((this.tick -= dt) > 0) return; this.tick = TICK * rnd(0.8, 1.2); if (!this.shot) { const T = this.game.state; this.seen = { x: T.pos.x, y: T.y + 2.4, z: T.pos.z, heading: T.heading, speed: T.speed }; this.lost = 0; for (const m of this.up()) m.morale = Math.max(m.morale, 0.5); if (!this.up((m) => m.role === "rpg" && m.rockets > 0).length) this._arm(); } const st = this.game.state, men = this.up(), E = this.seen; if (!men.length || !E) return;
    const me = this.site.local(E.x, E.z); if (this.far && me.v > REACHED) { this.far = false; this.t = Math.min(this.t, 9); } const guns = men.filter((m) => m.role === "rpg"), rockets = guns.reduce((n, m) => n + m.rockets, 0), mood = men.reduce((n, m) => n + m.morale, 0) / men.length, share = men.length / this.force;
    if (this.level && this.eyeDown && this.clock - this.eyeDown > 20 && !this.men.some((m) => m.eye && !m.u.down && !m.gone)) { const n = men.filter((m) => m.role === "rifle" || m.role === "trigger").sort((a, b) => b.morale - a.morale)[0]; if (n) n.eye = true; this.eyeDown = 0; } // from the second ambush on, somebody takes his place
    // is it still worth it?
    if (this.shot && (share <= 0.27 || men.length < 2 || !rockets || !this.far && mood < 0.16 || (!this.far && !this.men.some((m) => m.role === "leader" && !m.u.down) && share < 0.4) || this.t > (men.length > 3 ? this.far ? 1e9 : 210 : 90))) return this._leave(!rockets ? "dry" : "broken");
    if (this.shot) for (const m of this.men) if (m.u.down && !m.saved && this.clock - m.downAt > 2) this._rescue(m);
    this._plan(E, guns);
    const moved = this.last ? dist(E, this.last) : 9; this.still = moved < 2.5 ? this.still + TICK : 0; const back = this.last && me.v < this.site.local(this.last.x, this.last.z).v - 2; this.last = { x: E.x, z: E.z };
    if (this.lost > 2.4) { // they have lost sight of it: no wild shooting. The mortar works on the last place, the others use the time to move
      if (!this.blind) { this.blind = true; const t = pick(guns); if (t && t.mode === "cover") this._do(rnd(...DELAY), () => this._bound(t.team)); }
      return;
    }
    if (this.blind) { this.blind = false; this.tick = 0.8; return; }
    // the tank is coming straight at somebody: he gives ground under smoke, and those beside it fire at its flank
    const charged = Math.abs(E.speed) > 3 && men.find((m) => m.role !== "mortar" && m.mode !== "run" && dist(m.u, E) < 42 && Math.abs(wrap(Math.atan2(m.u.x - E.x, m.u.z - E.z) - E.heading - (E.speed < 0 ? Math.PI : 0))) < 0.35);
    if (charged && this.clock - (this.gave ?? -20) > 9) {
      this.gave = this.clock; const t = charged.team; if (this._known(t)) this._smoke(charged.u, E);
      for (const m of men) if (m.team === t && dist(m.u, E) < 55) this._do(rnd(0.2, 0.9), () => this._shift(m, 34)); const o = this._able(guns.filter((m) => m.team !== t), E); if (o.length > 1 && this.clock > (this.volley || 0) + this._gap) this._volley(o.slice(0, 2), 0.5); return;
    }
    if (back && me.v < 12 && !this.shut) { this.shut = true; const c = guns.filter((m) => m.team === "C"); const o = this._able(guns, E); if (this._able(c, E).length && o.length > 1) this._volley(this._pair(o, E, TOGETHER), 0.3); }
    if (this.clock < (this.volley || 0) + 1) return; // one thing at a time
    const all = this._able(guns, E), armed = guns.filter((m) => m.rockets > 0), since = this.clock - (this.volley || 0);
    if (this.game.trophy.stopped - this.stopped >= 2 && !this.learned && guns.length > 1) this.learned = true; // from now on: more rockets at once, to beat the Trophy
    let list = [], wait = this._gap;
    if (this.plan === "cripple" || this.plan === "pin" && since > 5) list = all; else if (this.plan === "finish") { const rear = all.filter((m) => this._angle(m, E) > REAR); if (rear.length || this.clock - this.planned > 5) list = [...rear, ...all.filter((m) => !rear.includes(m))]; }
    { const away = list.filter((m) => this._gun(m) > 0.4); if (away.length > 1) list = away; } // whoever has the gun on him stays down, and those it is not looking at fire
    const enough = Math.min(TOGETHER, armed.length); if (list.length >= 2 && list.length < enough && since < PATIENCE + wait) list = []; // not yet: the others are still getting into place
    if (list.length < 2 && !(!this.shot && this.t > (this.far ? 2 : 8) && list.length) && !(armed.length === 1 && list.length && since > ALONE)) list = []; // never one alone, unless there is only one left
    if (list.length && since > wait) {
      const rear = this.plan === "finish" && list.some((m) => this._angle(m, E) > REAR); const n = (this.learned ? TOGETHER + 1 : TOGETHER) - (this.tries > 1 ? 1 : 0), back = list.filter((m) => this._angle(m, E) > REAR); this._volley(list.length < 2 ? list : this.plan === "finish" && back.length ? [...back, ...list.filter((m) => !back.includes(m))].slice(0, n) : this._pair(list, E, n), rnd(...DELAY) * (this.confused > 0 ? 2 : 1)); this.shotsAt++;
      if (rear && !this.behind) { this.behind = true; this.say("אויב מאחור! הפנה חזית לאויב", 3.2, 3); }
    }
    // whoever has the tank's front before him, or nothing, works his way round. While it is pinned they all go for its rear, two at a time and under smoke
    const ring = this.plan !== "cripple" && !this.far, good = ring ? REAR : this._front, poor = guns.filter((m) => m.mode === "cover" && !m.order && m.pinned <= 0 && m.rockets && (this._angle(m, E) < good || !this.site.shows(m.u.x, m.u.z, E)) && this.clock - (m.moved ?? -9) > 3 && !this._waits(m, E)).filter((m) => this._gun(m) > 0.4 || !all.length).sort((a, b) => this._gun(b) - this._gun(a)); // nobody gets up while the gun is on him
    // one team at a time, and only once the others are there to cover it. With nobody able to fire, two
    const go = [...new Set(poor.map((m) => m.team))].slice(0, all.length ? 1 : 2); if (this.clock - this.bounds > (all.length ? BOUND : 2)) for (const t of go) this._do(rnd(0.2, 0.7), () => this._bound(t, this._behind({ team: t }), go.length > 1 ? 1 : false));
  }
  // a team changes its place while all the others keep the tank busy (Gal 2026-12-29). fire: it is being shot at and cannot wait its turn
  _bound(team, rear = false, fire = false) {
    if (this.phase !== "fight") return false; if (this.men.some((o) => !o.u.down && !o.gone && o.mode === "run" && o.team !== team)) { if (fire === true) this._do(1.8, () => this._bound(team, rear, 1)); if (fire !== 1) return false; } // somebody else is out in the open: one more moment
    const men = this.up((m) => m.team === team && m.role !== "mortar" && m.mode === "cover" && !m.order), lead = men.find((m) => m.role === "rpg") || men[0]; if (!lead) return false;
    let n = 0; for (const m of men) { m.moved = this.clock; if (m === lead || this.site.hides(m.u.x, m.u.z, this.seen || this.game.state.pos) === false || m.role !== "sniper") { if (this._shift(m, 0, rear && m.role === "rpg")) n++; } }
    if (!n) return false; this.bounds = this.clock; this._cover(team); return true;
  }
  _cover(team) {
    const E = this.seen; if (!E || this.lost > 2.4) return; const rest = this.up((m) => m.team !== team && m.mode === "cover");
    for (const m of rest) if (m.role !== "rpg" && m.role !== "mortar") { m.support = this.clock + 6; m.wait = Math.min(m.wait, rnd(0.1, 0.9)); }
    const guns = this._able(rest.filter((m) => m.role === "rpg"), E); if (guns.length > 1 && this.clock > (this.volley || 0) + Math.max(1.5, this._gap)) this._volley(this._pair(guns, E, TOGETHER), 0.3);
  }
  // which step of the plan they are at
  _plan(E, guns) {
    const P = this.game.hull.parts, slow = P.track || P.engine || this.stuck; this.free = slow || Math.abs(E.speed) < 3 ? 0 : this.free + TICK; const to = (p) => { this.plan = p; this.planned = this.clock; };
    if (this.plan === "cripple") {
      if (!slow) return; to("pin"); this.range = null; this.bomb = Math.min(this.bomb ?? 9, 1.5); for (const m of this.men) if (m.role === "sniper") m.wait = Math.min(m.wait, 2);
      this.say("כיתור! הפנה חזית לאויב", 3.4, 3); return;
    }
    if (!slow || this.free > LAME) return to("cripple"); // it drives again: back to the start
    const armed = guns.filter((m) => m.rockets > 0), behind = this._able(armed, E).filter((m) => this._angle(m, E) > REAR).length;
    if (this.plan === "pin" && (behind >= Math.min(2, armed.length) || this.clock - this.planned > RING)) return to("finish");
    if (this.plan === "finish" && !behind && this.clock - this.planned > 12) { to("pin"); } // it has turned round on them: close the ring again
  }
  // the tank is shooting at one team: the others fire from where they are, so that it can get away to another place
  _under(team) {
    if (this.phase !== "fight" || this.clock - this.covered < COVER || !this.seen || this.lost > 2.4) return; const E = this.seen, free = this.up((m) => m.team !== team && m.role !== "mortar" && m.mode === "cover" && m.morale > 0.25), eyes = free.filter((m) => m.role !== "rpg" && this.site.shows(m.u.x, m.u.z, E));
    const guns = this._able(free.filter((m) => m.role === "rpg"), E); if (!eyes.length && guns.length < 2) return; this.covered = this.clock;
    for (const m of eyes) this._do(rnd(0.15, 0.7), () => { m.wait = 0; m.pinned = 0; m.support = this.clock + 5; });
    if (guns.length > 1 && this.clock > (this.volley || 0) + Math.max(1.5, this._gap)) this._volley(this._pair(guns, E, TOGETHER), 0.6);
    for (const m of this.up((o) => o.team === team && o.role !== "mortar")) { if (m.mode === "cover" && !m.order) m.pinned = Math.min(m.pinned, 1.5); }
    this._do(rnd(1.1, 1.9), () => { const g = this.men.find((m) => m.team === team && m.role === "rpg" && !m.u.down); if (!g || !this.seen || !this._waits(g, this.seen)) this._bound(team, this.plan !== "cripple", true); });
  }
  // somebody is down: the others of his team go and get him, once the tank has other things to look at
  _rescue(m) {
    if (this.phase !== "fight" || m.role === "mortar" || this.evac.jobs.length > 1 || this.evac.of(m)) return; const fit = (o) => o.mode === "cover" && !o.order && o.pinned <= 0.3 && o.morale > 0.25 && dist(o.u, this.game.state.pos) > 24;
    const own = this.up((o) => o.team === m.team && fit(o) && dist(o.u, m.u) < 34); if (!own.length) return;
    const near = this.up((o) => o.team !== m.team && (o.role === "rifle" || o.role === "trigger") && fit(o) && dist(o.u, m.u) < 18); // a second pair of hands from the next team, if there is one close by
    if (!this.evac.start(m, [...own, ...near].sort((a, b) => dist(a.u, m.u) - dist(b.u, m.u)))) return; this._under(m.team); if (this.seen && this._known(m.team) && Math.random() < 0.35) this._smoke(m.u, this.seen);
  }
  // the nearest place out of the tank's sight
  _shelter(m) {
    const E = this.seen, X = this.site; if (!E) return null; const now = dist(m.u, E), list = []; for (const s of X.spots) { const d = dist(m.u, s); if (d < 7 || d > 24 || dist(s, E) < now - 4 || this.men.some((o) => !o.u.down && dist(o.spot, s) < 2.5)) continue; list.push([Math.abs(d - 11) + rnd(0, 3), s]); }
    list.sort((a, b) => a[0] - b[0]); for (const [, s] of list.slice(0, 50)) if (X.hides(s.x, s.z, E)) return s; return null;
  }
  // he is in cover now. Whoever brought him fights on from there, and takes his launcher over
  _brought(h, m) {
    h.spot = { x: h.u.x, z: h.u.z }; this._go(h, "cover"); h.check = 1.5; h.wait = rnd(2, 5); if (this.phase === "leave") return this._flee(h);
    if (m.role === "rpg" && m.rockets > 0 && h.role === "rifle") this._takes(h, m);
  }
  _takes(o, m) { o.role = "rpg"; o.u.rpg = true; o.u.loaded = false; o.rockets = m.rockets; m.rockets = 0; o.load = 5; }
  // s between volleys. The first ambush opens a little slower, and after every loss they press less hard
  get _gap() { return (this.far && this.shot ? 4 : 0) + 0.5 + 2.5 * Math.min(5, this.tries); }
  // at long range the whole tank is in front of them: nobody waits for its flank
  get _front() { return this.far ? 0 : FRONT; }
  get _reach() { return this.far ? LONG : REACH; }
  _able(list, E) { return list.filter((m) => m.mode === "cover" && m.u.loaded && m.rockets > 0 && !m.order && m.pinned <= 0 && dist(m.u, E) > 20 && dist(m.u, E) < this._reach && this._angle(m, E) > (this.shot || this.t < 8 ? this._front : 0) && this.site.shows(m.u.x, m.u.z, E)); }
  _behind(m) { return this.plan !== "cripple" || Math.abs(this.seen?.speed || 0) < 3 || m.team === "C" || m.team === "E"; } // who goes for the rear door: two teams always, and all of them once the tank is not going anywhere
  _gun(m) { const st = this.game.state; return Math.abs(wrap(Math.atan2(m.u.x - st.pos.x, m.u.z - st.pos.z) - st.heading - st.turretYaw)); } // how far the tank's gun is from pointing at him
  _waits(m, E) { return !this.far && this.plan === "cripple" && this.still < 4 && this.t < 45 && this._angle(m, E) < FRONT && dist(m.u, E) > HOLD; } // it is still driving into the middle of them: down, and let it come
  _angle(m, E) { return Math.abs(wrap(Math.atan2(m.u.x - E.x, m.u.z - E.z) - E.heading)); } // 0: in front of the tank, pi: behind it

  _leave(why) {
    this.phase = "leave"; this.why = why; this.t = 0; const men = this.up(), E = this.seen || this.game.state.pos; for (const m of men) { m.order = null; }

    if (why === "panic") { // no order any more: everyone for himself, nobody covers anybody
      this.say("האויב נסוג", 3.8, 4); men.forEach((m) => { m.morale *= 0.4; this._do(rnd(0.1, 1.2), () => this._flee(m)); }); return;
    }
    this.say("האויב נסוג", 3.6, 4);
    const near = men.filter((m) => m.role !== "mortar").sort((a, b) => dist(a.u, E) - dist(b.u, E)); for (const m of near.filter((m) => this._known(m.team)).slice(0, 2)) this._smoke(m.u, E);
    // the ones nearest go first; a gunner further off fires a last rocket to cover them
    const cover = this._able(near.filter((m) => m.role === "rpg"), E).slice(-1); if (cover.length && this.level) this._volley(cover, 1);
    near.forEach((m, i) => this._do(cover.includes(m) ? 6 : 0.4 + i * 0.35, () => { if (m.mode !== "help") this._flee(m); })); // whoever is dragging a man brings him in first for (const m of men) if (m.role === "mortar") this._do(2 + rnd(0, 1), () => this._flee(m));
  }
  // out of the fight, but not across the open: from one place the tank cannot see to the next, with a breath at each (Gal 2026-12-29)
  _flee(m) {
    if (m.u.down) return; this.game.trophy.unlock(m); m.order = null; const T = this.game.state.pos, E = { x: T.x, y: this.game.state.y + 2.4, z: T.z }, now = dist(m.u, T), list = [];
    for (const s of this.site.spots) { const run = dist(m.u, s), gain = dist(s, T) - now; if (run < 6 || run > 50 || gain < 5 || dist(s, T) < 24 || this.men.some((o) => o !== m && !o.u.down && dist(o.spot, s) < 3)) continue; list.push([run - gain * 0.6, s]); }
    list.sort((a, b) => a[0] - b[0]); const s = now < 130 && list.slice(0, 60).find((q) => this.site.hides(q[1].x, q[1].z, E))?.[1]; m.exit = !s;
    if (s) { this._go(m, "flee"); m.spot = { x: s.x, z: s.z }; m.path = this.site.path(m.u.x, m.u.z, s.x, s.z, E); m.pi = 0; } else this._out(m);
  }
  _out(m) { const e = this.seen || this.game.state.pos, l = this.site.local(m.u.x, m.u.z), t = this.site.local(e.x, e.z), v = l.v < -20 && t.v > l.v ? -106 : 168, p = this.site.at(clamp(l.u * 1.1, -80, 80), v); this._go(m, "flee"); m.path = this.site.path(m.u.x, m.u.z, p.x, p.z, this.seen); m.pi = 0; }

  // ---------- places to fight from
  _find(m, far = 0, rear = false) { // rear: behind the tank, whatever it takes
    const E = this.seen, X = this.site, list = []; if (!E) return null; const low = E.y - 2.4, own = X.ground(m.u.x, m.u.z); // above the tank, and nobody comes down to it from a high place without need
    for (const s of X.spots) {
      const d = Math.hypot(s.x - E.x, s.z - E.z), run = dist(m.u, s); if (d < Math.max(30, far) || d > (this.far ? 215 : 105) || run > (rear ? 62 : 48) || run < 4) continue; if (this.men.some((o) => o !== m && !o.u.down && dist(o.spot, s) < 4)) continue;
      const a = Math.abs(wrap(Math.atan2(s.x - E.x, s.z - E.z) - E.heading)), cost = run * 0.045 + Math.abs(d - (this.far ? 130 : 52)) * 0.045 + (a < FRONT ? 2.5 : 0) - (a > 0.8 ? 1.1 : 0) - (a > 2.2 ? 0.5 : 0) - (rear ? Math.min(a, 2.4) * 1.9 : 0) + rnd(0, 0.4) - clamp(X.ground(s.x, s.z) - low, -1.5, 3.5) * HIGH + Math.max(0, own - X.ground(s.x, s.z) - 1) * 0.8; list.push([cost, s]);
    }
    list.sort((a, b) => a[0] - b[0]); for (let i = 0; i < Math.min(110, list.length); i++) { const s = list[i][1]; if (X.hides(s.x, s.z, E) && X.shows(s.x, s.z, E)) return s; } return null;
  }
  _shift(m, far = 0, rear = false) { if (m.u.down || m.gone || m.mode === "flee" || m.mode === "aim" || m.mode === "shoot" || m.mode === "help" || m.role === "mortar") return false; const s = this._find(m, far, rear); if (!s) return false; m.bush = false; m.spot = { x: s.x, z: s.z }; m.path = this.site.path(m.u.x, m.u.z, s.x, s.z, this.seen); m.pi = 0; m.rest = 0; m.ran = 0; m.order = null; this._go(m, "run"); this._screen(m); return true; }
  // has the player found this team? Only then is smoke any use: before that it would only show him where they are (Gal 2026-12-29)
  _known(team) { return this.clock - (this.known[team] ?? -99) < KNOWN; }
  _noticed(dt) {
    if ((this.look = (this.look || 0) - dt) > 0) return; this.look = 0.15; const st = this.game.state, g = this.game.weapons._gunDir(), aim = Math.atan2(g.x, g.z), y = st.y + 2.6;
    for (const m of this.up()) {
      const dx = m.u.x - st.pos.x, dz = m.u.z - st.pos.z, d = Math.hypot(dx, dz), on = d < 180 && Math.abs(wrap(Math.atan2(dx, dz) - aim)) < Math.max(0.03, 1.8 / d) && !smokeBetween(this.game.weapons, st.pos, m.u) && this.site.los(st.pos.x, y, st.pos.z, m.u.x, this.site.ground(m.u.x, m.u.z) + (this.game.soldiers.low(m.u) ? 0.85 : 1.5), m.u.z);
      m.sighted = on ? (m.sighted || 0) + 1 : 0; if (m.sighted > 1) this.known[m.team] = this.clock;
    }
  }
  // across the open under fire: smoke first, between the tank and the stretch it can see, and then they run
  _screen(m) {
    const E = this.seen; if (!E || this.phase === "set" || !this._known(m.team) || dist(m.u, E) < CLOSE) return; if (this.clock - this.screen < 5) { if (this.screenTeam === m.team) m.rest = Math.max(m.rest, 1.2 - (this.clock - this.screen)); return; }
    let a = m.u, n = 0, x = 0, z = 0; for (const p of m.path) { const d = dist(a, p), k = Math.ceil(d / 3); for (let i = 1; i <= k; i++) { const q = { x: a.x + ((p.x - a.x) * i) / k, z: a.z + ((p.z - a.z) * i) / k }; if (!this.site.hides(q.x, q.z, E, 1.2)) { n++; x += q.x; z += q.z; } } a = p; }
    if (n < 2 || this.smokeLeft <= 0) return; this._smoke({ x: x / n, z: z / n }, E); this.screen = this.clock; this.screenTeam = m.team; m.rest = 1.2; this.screens = (this.screens || 0) + 1;
  }
  _go(m, mode, left = 0) { m.mode = mode; m.t = 0; m.left = left; }
  _clip(m, want) { const u = m.u; if (u.clip === want || (["rise", "duck", "hit"].includes(u.clip) && u.then)) return; this.game.soldiers.play(u, want); }

  // ---------- one man
  _man(m, dt, st) {
    const u = m.u, S = this.game.soldiers, E = this.seen; m.t += dt; m.left -= dt; m.pinned = Math.max(0, m.pinned - dt); if (m.mode === "cover" && !m.pinned) m.morale = Math.min(1 - 0.4 * (this.dead / this.total), Math.max(m.morale, m.morale + dt * (this.chief ? 0.03 : 0.012)));
    if (u.rpg && !u.loaded && m.rockets > 0 && m.mode === "cover" && !m.pinned && (m.load -= dt) <= 0) u.loaded = true;
    const now = dist(u, st.pos), eye = E || st.pos, face = Math.atan2(eye.x - u.x, eye.z - u.z), turn = (to, rate) => { const e = wrap(to - u.yaw); u.yaw += Math.sign(e) * Math.min(Math.abs(e), rate * dt); };
    if (m.mode !== "run" && m.mode !== "flee" && m.mode !== "help") u.rush = 1;
    if (this.fighting && m.mode !== "flee" && m.morale < 0.1) { this._flee(m); return; } // he has had enough
    if ((this.phase !== "set" || now < UNDER) && now < (m.bush ? UNDER : CLOSE + (m.role === "mortar" ? 8 : 0)) && m.mode !== "flee" && this.clock > (m.dodge || 0) && (now < UNDER || m.role === "mortar" || !this.site.hides(u.x, u.z, { x: st.pos.x, y: st.y + 2.4, z: st.pos.z }))) { // the tank is almost on top of him: out of its way, to other cover or right out of the fight
      m.dodge = this.clock + 2; const p = m.path?.[m.pi]; if (m.mode === "run" && p && dist(p, st.pos) > now) return; // (already on his way out)
      if (m.mode === "aim") this.game.trophy.unlock(m); m.order = null; m.mode = "cover"; if (m.role === "mortar" || !this._shift(m, 30)) this._flee(m); return;
    }
    switch (m.mode) {
      case "help": break; // evac.js moves him
      case "run": case "flee": {
        const p = m.path?.[m.pi];
        if (m.rest > 0 && now > CLOSE) { m.rest -= dt; turn(face, 3); this._clip(m, "crouch"); break; } // down behind something, before the next rush
        if (!p && m.mode === "flee" && !m.exit) { S.play(u, "duck", "crouch"); this._flee(m); m.rest = this.why === "panic" ? rnd(0.3, 0.9) : rnd(1, 2.2); m.ran = 0; break; }
        m.ran = (m.ran || 0) + dt; if (p && m.ran > RUSH && now > 34 && (m.path.length - m.pi > 1 || dist(p, u) > 6)) { m.ran = RUSH - 0.35; if (this.site.hides(u.x, u.z, { x: st.pos.x, y: st.y + 2.4, z: st.pos.z })) { m.ran = 0; m.rest = rnd(0.7, 1.5); S.play(u, "duck", "crouch"); break; } } // out of sight on the way: he drops there
        if (!p) { if (m.mode === "flee") { u.x += Math.sin(u.yaw) * RUN * dt; u.z += Math.cos(u.yaw) * RUN * dt; if (now > 120) this._gone(m); break; } S.play(u, "duck", "crouch"); this._go(m, "cover"); m.check = 0.8; break; }
        const dx = p.x - u.x, dz = p.z - u.z, d = Math.hypot(dx, dz), v = RUN * (m.mode === "flee" ? 1.08 : 1) * (m.pinned > 0 ? 0.92 : 1), step = Math.min(d, v * dt); if (d < 0.5) { m.pi++; break; }
        turn(Math.atan2(dx, dz), 8); u.rush = v / (PACE.run * u.speed * u.tall); u.x += (dx / d) * step; u.z += (dz / d) * step; this._clip(m, "run"); if (m.mode === "flee" && now > 165) this._gone(m); break;
      }
      case "cover": {
        if (m.role === "mortar") { this._clip(m, m.serve > 0 ? "idle" : "crouch"); m.serve = Math.max(0, (m.serve || 0) - dt); turn(now < 60 ? Math.atan2(st.pos.x - u.x, st.pos.z - u.z) : this.spot.yaw + Math.PI, 3); break; }
        turn(face, 3); if (this.phase === "set") { this._lookout(m, dt, now); break; } if (m.peek) { m.peek = false; S.play(u, "duck", "crouch"); } this._clip(m, "crouch");
        if ((m.check -= dt) <= 0) { m.check = rnd(0.9, 1.5); if (E && !m.bush && !(this.far && !this.shot && m.role === "rpg") && this.lost < 2 && m.pinned < 1 && !this._waits(m, E) && !this.site.hides(u.x, u.z, E)) { const other = this.men.some((o) => o.mode === "run" && !o.u.down && o.team !== m.team); m.held = other ? (m.held || 0) + 1 : 0; if (m.held % 5 === 0 && this._shift(m)) break; } } // the tank has come round: this place is no good any more. If others are on the move he holds on for a moment
        if (m.pinned > 0) break;
        if (m.role === "rpg") {
          if (!this.chief && !m.order && u.loaded && m.rockets > 0 && this.lost < 1 && this.clock > (this.volley || 0) + ALONE) { if (this._able([m], E).length) this._volley([m], rnd(1, 3)); } // nobody gives orders: he decides for himself
          const o = m.order; if (o && (this.phase === "fight" || this.phase === "leave") && this.clock > o.at - o.aim) {
            const now2 = { x: st.pos.x, y: st.y + 2.4, z: st.pos.z }; // he has to see it himself, whatever the others report
            if (!u.loaded || !m.rockets || !this.site.shows(u.x, u.z, now2) || smokeBetween(this.game.weapons, u, st.pos) || this.clock > o.at + 2) { m.order = null; break; }
            S.play(u, "rise", "aim"); this._go(m, "aim", Math.max(1.2, o.at - this.clock)); if (!this.game.rpgLesson?.due) { this.game.trophy.lockOn(new Vector3(u.x, u.y + 1.4, u.z), m.left + 0.3, m); this.game.learn?.on("rpg"); } // the very first one is called out when it flies
          }
          break;
        }
        if (this.phase === "leave" || m.bush || m.role !== "sniper" && this.plan === "cripple" && !(m.support > this.clock) || this.phase === "fight" && this.t < 2.5 && !(m.support > this.clock)) break; m.wait -= dt * (m.role !== "sniper" ? 1 : this.game.hull.sights > 3 ? 0.5 : this.plan === "cripple" ? 0.85 : 1.3); if (m.wait > 0 || this.lost > 0.8 || !this.site.shows(u.x, u.z, E)) break;
        if (m.role === "sniper") { S.play(u, "rise", "aim"); this._go(m, "aim", 1.7); m.glint = false; } else { S.play(u, "rise", "aim"); this._go(m, "aim", rnd(0.6, 1.3)); m.bursts = (m.support > this.clock ? 3 : 1) + ((Math.random() * 3) | 0); }
        break;
      }
      case "aim": {
        turn(face, 3); if ((m.role === "rpg" && m.left < 1.1 ? m.pinned > 1 && m.morale < 0.45 : m.pinned > 0.4 && m.morale < 0.75) || u.clip === "hit" || smokeBetween(this.game.weapons, u, st.pos)) { this.game.trophy.unlock(m); m.order = null; this._down(m); break; } // shaken, or the tank has vanished
        this._clip(m, "aim"); if (m.role === "sniper" && !m.glint && m.left < 0.9) { m.glint = true; this.game.weapons._pooledFlash(new Vector3(u.x + Math.sin(u.yaw) * 0.6, u.y + 1.55, u.z + Math.cos(u.yaw) * 0.6), 0.9, 0.22, 1); } // the sun on his glass
        if (m.left > 0) break; S.play(u, "shoot"); this._go(m, "shoot", m.role === "rpg" ? 0.65 : 0.72); m.shots = 0;
        if (m.role === "rpg") { m.order = null; m.rockets--; m.load = rnd(...LOAD) * (m.morale < 0.4 ? 1.4 : 1); this.game.squad._launch(m, st, { lead: Math.min(1, 0.95 + this.level * 0.02), at: weakSpot(u, st, this.plan !== "cripple"), miss: 0.2 + (1 - m.morale) * 1.2 + dist(u, st.pos) * 0.007 }); }
        else if (m.role === "sniper") this._snipe(m, st);
        break;
      }
      case "shoot":
        if (m.role !== "rpg" && m.role !== "sniper") while (m.shots < 3 && m.t > 0.034 + m.shots * 0.1) { m.shots++; this.game.squad._bullet(u, st); }
        if (m.left > 0) break; if (m.bursts > 1) { m.bursts--; S.play(u, "aim"); this._go(m, "aim", rnd(0.3, 0.8)); break; }
        this._down(m); if (this.phase === "fight" && (m.role === "rpg" || Math.random() < 0.3)) this._do(rnd(0.3, 1.6), () => { if (!this._bound(m.team, this._behind(m), 1)) this._shift(m, 0, this._behind(m)); }); // he has shown himself: somewhere else
        break;
    }
    m.role === "rpg" && u.down && this.game.trophy.unlock(m);
  }
  // while they wait, they take turns looking over their cover for the tank: hard to see in the haze, but a warm head and
  // shoulders in the thermal sight give the ambush away before the tank is in it (Gal 2026-12-27)
  _lookout(m, dt, now) {
    if (m.bush) { m.peek = now < 330; return; } // he sits in a clump of cut branches and only watches
    if (m.slide && !m.peek) { const u = m.u, dx = m.slide.x - u.x, dz = m.slide.z - u.z, d = Math.hypot(dx, dz), k = Math.min(1, 0.9 * dt / (d || 1)); u.x += dx * k; u.z += dz * k; if (d < 0.1) { m.spot = { x: u.x, z: u.z }; m.slide = null; } }
    if (this.curious > this.clock && !m.eye) { const st = this.game.state; if (now > HIDE && now < 300 && this.site.shows(m.u.x, m.u.z, { x: st.pos.x, y: st.y + 2.4, z: st.pos.z })) { // their charge has gone off and no tank was hit: one after the other looks what has happened
      if ((m.look = Math.min(m.look ?? 9, m.peek ? 5 : 4) - dt) <= 0) { m.peek = !m.peek; m.look = m.peek ? rnd(3.5, 5) : rnd(1.5, 4); this.game.soldiers.play(m.u, m.peek ? "rise" : "duck", m.peek ? "idle" : "crouch"); } return; } }
    m.look = (m.look ?? rnd(0, 6)) - dt; const near = m.eye ? 45 : HIDE; if (m.look > 0 && !(m.peek && now < near)) return; // the closer it gets the stiller they lie
    m.peek = !m.peek && now > near && now < (m.eye ? 330 : 260); m.look = m.eye ? (m.peek ? rnd(7, 11) : rnd(1.5, 2.6)) : m.peek ? rnd(2.2, 3.5) : rnd(8, 14); // the lookout hardly ever takes his eyes off it, the others rely on him
    if (m.eye && !m.peek && !m.slide) { // the tank has come round: he creeps round his heap
      const st = this.game.state, X = this.site, e = { x: st.pos.x, y: st.y + 2.4, z: st.pos.z }; if (!X.hides(m.u.x, m.u.z, e, CHEST)) { m.slide = X.spots.filter((s) => s.kind === "heap" && dist(s, m.u) < 9 && X.hides(s.x, s.z, e, CHEST) && X.shows(s.x, s.z, e)).sort((a, b) => dist(a, m.u) - dist(b, m.u))[0] || null; if (m.slide) m.look = 1 + dist(m.slide, m.u) / 0.9; }
    }
    if (m.eye && m.peek) this._do(rnd(1, 4), () => { if (m.peek && this.phase === "set") this.game.squad._glass(m.u, this.game.state); });
    if (m.peek) this.game.soldiers.play(m.u, "rise", "idle"); else if (m.u.clip !== "crouch") this.game.soldiers.play(m.u, "duck", "crouch");
  }
  _down(m) { this.game.soldiers.play(m.u, "duck", "crouch"); this._go(m, "cover"); m.wait = m.role === "sniper" ? rnd(...SHOT) : rnd(3, 7); }
  _gone(m) { m.gone = true; this.game.trophy.unlock(m); this.game.soldiers.remove(m.u); }

  _snipe(m, st) { // he cannot hurt the armour, but he can take out the electronic sight, hit by hit (hull.js)
    const u = m.u, s = Math.sin(u.yaw), c = Math.cos(u.yaw), W = this.game.weapons, from = new Vector3(u.x + s * 0.9, u.y + 1.5, u.z + c * 0.9), at = new Vector3(st.pos.x + rnd(-0.8, 0.8), st.y + 2.5, st.pos.z + rnd(-0.8, 0.8)); W._pooledFlash(from, 1, 0.07, 6); this.game.sound?.sniper?.(from);
    if (dist(u, st.pos) < (this.far ? LONG : 140) && Math.random() < clamp(0.75 - Math.abs(st.speed) * 0.045, 0.12, 0.8)) { W.sparks(at, new Vector3(-s, 0.4, -c), 0.3); this.game.sound?.plink?.(at); this.game.hull.hit("sniper", at, { from: { x: -s, z: -c } }); }
  }

  // ---------- smoke, the mortar, the charges
  _smoke(from, E) {
    if (this.smokeLeft <= 0) return; this.smokeLeft--; this.smoke(from, E);
  }
  smoke(from, E) { // a hand grenade's worth of smoke, far thinner than the tank's own screen (Gal 2026-12-29), between him and the tank (the small teams use it too, squad.js)
    const dx = E.x - from.x, dz = E.z - from.z, d = Math.hypot(dx, dz) || 1, k = Math.min(12, d * 0.35), x = from.x + (dx / d) * k, z = from.z + (dz / d) * k, p = new Vector3(x, this.terrain.heightAt(x, z) + 1, z);
    const cloud = addCloud(this.game.weapons, p, 1); cloud.k = 0.7; this.game.sound?.smokeBurn?.();
    const s = smokePS("theirSmoke", 90, this.scene); blowAway(s, cloud); s.emitter = p; s.minEmitBox = new Vector3(-1.5, -0.6, -1.5); s.maxEmitBox = new Vector3(1.5, 0.4, 1.5); s.direction1 = new Vector3(-2.6, 0.2, -2.6); s.direction2 = new Vector3(2.6, 1.3, 2.6); s.minEmitPower = 0.5; s.maxEmitPower = 1.1;
    s.addColorGradient(0, new Color4(1.3, 1.29, 1.26, 0)); s.addColorGradient(0.08, new Color4(1.32, 1.31, 1.28, 0.36)); s.addColorGradient(0.65, new Color4(1.34, 1.33, 1.3, 0.22)); s.addColorGradient(1, new Color4(1.36, 1.35, 1.32, 0)); s.addSizeGradient(0, 2); s.addSizeGradient(0.2, 6); s.addSizeGradient(1, 12);
    s.minLifeTime = 11; s.maxLifeTime = 19; s.addDragGradient(0, 0.4); s.addDragGradient(1, 0.97); s.gravity = new Vector3(0.6, 0.06, 0.2); s.blendMode = ParticleSystem.BLENDMODE_STANDARD; s.emitRate = 8 * Math.max(0.6, Q.particles); s.targetStopDuration = 6; s.disposeOnStop = true; s.start();
  }
  _mortar(dt, st) {
    const crew = this.up((m) => m.role === "mortar" && m.mode === "cover" && !m.pinned);
    if (this.fighting && this.plan !== "cripple" && this.bomb !== null && crew.length && (this.bomb -= dt) <= 0) {
      this.fired = this.fired || 0; const E = this.seen, own = E && this.up().some((m) => m.role !== "mortar" && dist(m.u, E) < 13); this.bomb = rnd(...BOMB_EVERY) * (crew.length > 1 ? 1 : 1.6) * (this.level ? 0.85 : 1);
      if (E && !own && this.fired < BOMBS + this.level * 2 && this.phase === "fight") {
        if (!this.range || dist(this.range, E) > 20) this.range = { x: E.x, z: E.z, e: 15 }; else { if (this.lost < 3) { const told = this.eye; this.range.e = Math.max(told ? 2.2 : 6, this.range.e * (told ? 0.55 : 0.8)); this.range.x = E.x; this.range.z = E.z; } } // somebody watches where they fall and corrects: a tank that stands still is found
        const r = this.range, a = rnd(0, 6.28), q = r.e * rnd(0.45, 1), at = new Vector3(r.x + Math.cos(a) * q, 0, r.z + Math.sin(a) * q); at.y = this.terrain.heightAt(at.x, at.z); this.fired++;
        const t = this.tube.position, from = new Vector3(t.x, t.y + 1.2, t.z), T = BOMB_FLIGHT, v = new Vector3((at.x - from.x) / T, (at.y - from.y + 4.905 * T * T) / T, (at.z - from.z) / T); this.bombs.push({ p: from.clone(), v, t: 0, at }); for (const m of crew) m.serve = 1.4;
        this.game.weapons._pooledFlash(from, 1.2, 0.1, 6); this.game.sound?.theirMortar?.(from); const s = smokePS("tubeSmoke", 26, this.scene); s.emitter = from; s.minEmitBox = s.maxEmitBox = Vector3.Zero(); s.direction1 = new Vector3(-0.8, 2.5, -0.8); s.direction2 = new Vector3(0.8, 8, 0.8); s.minEmitPower = 0.5; s.maxEmitPower = 1; s.addColorGradient(0, new Color4(1.1, 1.07, 1, 0.8)); s.addColorGradient(1, new Color4(1.1, 1.06, 1, 0)); s.addSizeGradient(0, 0.6); s.addSizeGradient(1, 4.5); s.minLifeTime = 1.6; s.maxLifeTime = 3.4; s.addDragGradient(0, 0.6); s.addDragGradient(1, 0.97); s.gravity = new Vector3(1, 0.3, 0.4); s.manualEmitCount = 20; s.targetStopDuration = 0.1; s.disposeOnStop = true; s.blendMode = ParticleSystem.BLENDMODE_STANDARD; s.start();
        if (this.fired === 1) this.say("פצמ״ר! אל תעצור", 3);
      }
    }
    for (const b of this.bombs.slice()) {
      b.t += dt; b.v.y -= 9.81 * dt; b.p.addInPlaceFromFloats(b.v.x * dt, b.v.y * dt, b.v.z * dt); if (!b.heard && BOMB_FLIGHT - b.t < (this.game.sound?.FALL || 0)) { b.heard = true; this.game.sound.bombFall(b.at); }
      if (b.t < BOMB_FLIGHT) continue; this.bombs.splice(this.bombs.indexOf(b), 1); this.game.weapons._explode(b.at, true, 0.55); this.site.onBlast(b.at, null, { radius: 6 }); this.game.soldiers._blast(b.at, 5, true);
      const c = Math.cos(st.heading), s = Math.sin(st.heading), dx = b.at.x - st.pos.x, dz = b.at.z - st.pos.z, near = Math.hypot(Math.max(0, Math.abs(dx * s + dz * c) - 3.8), Math.max(0, Math.abs(dx * c - dz * s) - 1.8)); if (near < 8) { this.game.hull.hit("mortar", new Vector3(b.at.x, st.y + 2.5, b.at.z), { near, from: { x: -b.v.x, z: -b.v.z } }); if (near < 4) { this.game.sound?.plink?.(b.at); this.game.haptic?.(0.5); } }
    }
    const b = this.bombs[this.bombs.length - 1]; this.bombMesh.setEnabled(!!b); if (b) this.bombMesh.position.copyFrom(b.p);
  }
  _charges(st) { // a man watches each one and closes the circuit as the tank comes level with it. Without him it stays quiet
    const s = this.site, me = s.local(st.pos.x, st.pos.z);
    for (const c of s.charges) { if (!c.live || c.set) continue;
      if (c.rock) { // nobody watches it: it goes off when the hull is level with it
        const dx = c.x - st.pos.x, dz = c.z - st.pos.z, S = Math.sin(st.heading), C = Math.cos(st.heading); if (Math.abs(dx * S + dz * C) < ROCK.along && Math.abs(dx * C - dz * S) < ROCK.side) this.blow(c); continue;
      }
      const d = Math.hypot(me.u - c.u, me.v - c.v); if (d > c.reach) { c.was = d; continue; }
      const w = this.men.find((m) => m.role === "trigger" && !m.u.down && !m.gone && m.mode !== "flee" && m.pinned < 1), closing = c.was !== undefined && d < c.was - 0.001; c.was = d; if (!w || smokeBetween(this.game.weapons, w.u, st.pos) || (closing && d > 5.5)) continue; c.set = true; this._do(0.15, () => this.blow(c)); }
  }
  blow(c) {
    if (!c.live) return; c.live = false; this.site.hideCharge(c); const st = this.game.state, W = this.game.weapons, p = new Vector3(c.x, c.y, c.z), dx = c.x - st.pos.x, dz = c.z - st.pos.z, d = Math.hypot(dx, dz);
    this.game.sound?.sideCharge?.(p); this._jet(p, d < 14 ? new Vector3(-dx, 0, -dz).normalize() : this._toRoad(c)); this.game.soldiers._blast(p, 7); this.site.onBlast(p, null, { radius: 6 });
    if (d < 14) { const k = d < 7 ? 1 : d < 10 ? 0.55 : 0.2; this.game.hull.hit("charge", new Vector3(c.x, st.y + 1, c.z), { k }); st.speed *= 0.3; W.sparks(new Vector3(st.pos.x + dx * 0.3, st.y + 1, st.pos.z + dz * 0.3), new Vector3(-dx, 2, -dz).normalize(), 1); W.shake = Math.max(W.shake, 0.9); this.game.haptic?.(1); this.scored(); }
    this.heard(p, 0.5); if (this.phase === "set" && !c.rock) this._open("charge"); // the rock only cripples it on the way in: they wait until it is between them
  }

  _toRoad(c) { const l = this.site.local(c.x, c.z), a = this.site.at(roadU(l.v), l.v); return new Vector3(a.x - c.x, 0, a.z - c.z).normalize(); }
  // a side charge throws everything one way, low over the ground, at the tank: a flat fan of fire, splinters and dirt, with only a small kick behind it
  _jet(p, dir) {
    const W = this.game.weapons, a = Math.atan2(dir.x, dir.z), at = p.add(dir.scale(0.5)); W._pooledFlash(p.add(dir.scale(1.4)), 5, 0.13, 26); W.sparks(at, dir.add(new Vector3(0, 0.12, 0)).normalize(), 1.4);
    const fan = (name, n, wide, slow, fast, up) => {
      const s = smokePS(name, n, this.scene); s.emitter = at.clone(); s.minEmitBox = new Vector3(-0.2, -0.15, -0.2); s.maxEmitBox = new Vector3(0.2, 0.25, 0.2); s.minEmitPower = s.maxEmitPower = 1; s.updateSpeed = 1 / 60; s.blendMode = ParticleSystem.BLENDMODE_STANDARD;
      s.startDirectionFunction = (wm, d) => { const t = a + (Math.random() + Math.random() - 1) * wide, v = rnd(slow, fast); d.set(Math.sin(t) * v, rnd(up[0], up[1]) * v, Math.cos(t) * v); }; s.manualEmitCount = Math.round(n * 0.9 * Math.max(0.5, Q.particles)); s.targetStopDuration = 0.1; s.disposeOnStop = true; return s;
    };
    const pic = this.game.thief?.fire; // the pictures of a fuel explosion the pickup goes up in (thief.js), thrown one way: a tongue of flame across the road that turns to black smoke
    const flame = (name, n) => { const f = new ParticleSystem(name, n, this.scene, null, true); f.particleTexture = pic; keepTexture(f); f.spriteCellWidth = f.spriteCellHeight = 256; f.spriteCellLoop = false; f.spriteCellChangeSpeed = 1; f.blendMode = ParticleSystem.BLENDMODE_STANDARD; f.disposeOnStop = true; f.minInitialRotation = -0.6; f.maxInitialRotation = 0.6; return f; };
    if (pic) {
      const ball = flame("chargeBall", 10); ball.startSpriteCellID = 0; ball.endSpriteCellID = 24; ball.emitter = p.add(dir.scale(0.8)).add(new Vector3(0, 0.5, 0)); ball.minEmitBox = new Vector3(-0.3, -0.2, -0.3); ball.maxEmitBox = new Vector3(0.3, 0.3, 0.3); ball.minEmitPower = ball.maxEmitPower = 1;
      ball.startDirectionFunction = (wm, d) => { const t = a + (Math.random() + Math.random() - 1) * 0.45, v = rnd(3, 17); d.set(Math.sin(t) * v, rnd(0.6, 2.4), Math.cos(t) * v); };
      ball.addSizeGradient(0, 1.6, 2.4); ball.addSizeGradient(0.18, 4, 5.5); ball.addSizeGradient(1, 6.5, 9); ball.minLifeTime = 1.2; ball.maxLifeTime = 2; ball.addDragGradient(0, 0.1); ball.addDragGradient(0.3, 0.75); ball.addDragGradient(1, 0.92); ball.gravity = new Vector3(0.9, 0.9, 0.4);
      ball.addColorGradient(0, new Color4(1.2, 1.1, 1, 1)); ball.addColorGradient(0.6, new Color4(1, 1, 1, 0.9)); ball.addColorGradient(1, new Color4(1, 1, 1, 0)); ball.manualEmitCount = 8; ball.targetStopDuration = 0.2; ball.start();
      // then only the remains smoke, for a few seconds, out of the hole itself: there is nothing there to go on burning (Gal 1.1.2027)
      const soot = smokePS("chargeSoot", 60, this.scene); soot.emitter = new Vector3(p.x, this.site.ground(p.x, p.z), p.z); soot.minEmitBox = new Vector3(-0.35, 0, -0.35); soot.maxEmitBox = new Vector3(0.35, 0.08, 0.35); soot.direction1 = new Vector3(-0.1, 0.5, -0.1); soot.direction2 = new Vector3(0.25, 1.1, 0.2); soot.updateSpeed = 1 / 60;
      soot.addColorGradient(0, new Color4(0.16, 0.14, 0.12, 0)); soot.addColorGradient(0.15, new Color4(0.16, 0.14, 0.12, 0.34)); soot.addColorGradient(0.5, new Color4(0.27, 0.24, 0.2, 0.17)); soot.addColorGradient(1, new Color4(0.4, 0.36, 0.3, 0));
      soot.addSizeGradient(0, 0.8); soot.addSizeGradient(0.3, 1.9); soot.addSizeGradient(1, 3.4); soot.minInitialRotation = 0; soot.maxInitialRotation = 6.28; // (small ones show up as separate balls)
      soot.minLifeTime = 1.4; soot.maxLifeTime = 2.4; soot.gravity = new Vector3(0.5, 0.25, 0.2); soot.blendMode = ParticleSystem.BLENDMODE_STANDARD; soot.addEmitRateGradient?.(0, 20 * Q.particles); soot.addEmitRateGradient?.(1, 4 * Q.particles); soot.targetStopDuration = SMOKES; soot.disposeOnStop = true; soot.start();
      this.burns = [soot];
    }
    const dirt = fan("chargeDirt", 90, 0.8, 6, 24, [0, 0.3]); dirt.addColorGradient(0, new Color4(0.55, 0.47, 0.38, 0.9)); dirt.addColorGradient(0.3, new Color4(0.72, 0.63, 0.5, 0.75)); dirt.addColorGradient(1, new Color4(1, 0.92, 0.8, 0)); dirt.addSizeGradient(0, 0.7); dirt.addSizeGradient(0.25, 2.2); dirt.addSizeGradient(1, 5); dirt.minLifeTime = 1.6; dirt.maxLifeTime = 3.6; dirt.addDragGradient(0, 0.05); dirt.addDragGradient(0.12, 0.75); dirt.addDragGradient(1, 0.96); dirt.gravity = new Vector3(0.8, 0.1, 0.4); dirt.start();
    this.site.scorch(p, dir);
  }

  // ---------- every frame
  update(dt) {
    const G = this.game, st = G.state; if (document.body.classList.contains("lobby") || G.hull.lost) { this._mortarStop?.(); return; }
    if (this.brief > 0 && (this.brief -= dt) <= 0 && this.phase === "set") G.learn?.say("אויב בגזרה. נוע לנקודה ב׳", 5, 3);
    // building the place takes one long frame: do it while the tank stands (it has just loaded ammunition), and only after a long wait while it drives
    if (this.due !== null && !inCompound(st.pos.x, st.pos.z) && (this.due -= dt) <= 0 && (Math.abs(st.speed) < 0.6 || this.due < -25 || G.route.leaving)) { if (!this._begin()) this.due = 2; else this.brief = 4.5; return; }
    if (this.phase === "off") return; this.clock += dt; const me = this.site.on ? this.site.local(st.pos.x, st.pos.z) : { u: 0, v: 0 }, from = Math.hypot(me.u, me.v - 20);
    if (this.phase === "over") { if (from > 330 && this.site.on) this.clear(); return; }
    this._bullets(); this._noticed(dt); for (const m of this.men) if (m.u.down && !m.fell) this._fell(m);
    for (const e of this.later.slice()) if (this.clock >= e.at) { this.later.splice(this.later.indexOf(e), 1); e.f(); }
    this._spy(dt); if (this.phase === "set") this._watch(dt, me, from, st); else { this.t += dt; if (this.phase === "fight") this._command(dt); }
    if (this.phase === "off") return; this.evac.update(dt); if (this.clock > (this.calm || 0) && !this.game.rpgLesson?.on) this._charges(st); this._mortar(dt, st); for (const m of this.men) if (!m.u.down && !m.gone) this._man(m, dt, st);
    if (this.phase === "leave" && (!this.up((m) => dist(m.u, st.pos) < 150).length || this.t > 45)) return this._end("won");
    if (this.phase === "fight" && !this.up().length) { if (this.shot) return this._end("won"); this._arm(); }
    if (this.fighting) { this.away = from > Math.max(LEAVE, this.begun + 45) ? this.away + dt : 0; if (this.away > 5) { if ((!this.shot || this.far) && me.v < 0) this._settle(); else this._end("escaped"); } }
  }
  // still hidden: is it time?
  _watch(dt, me, from, st) {
    if (from > 430 && !this.game.wilds?.on) { const w = this.level; this.clear(); this.level = w; this.next(1); return; } // the tank went another way: they set up again in front of it. Not in the story: there they stay put, and the spiders (wilds.js) turn it back
    const zone = Math.abs(me.u) < 20 && me.v > 17 && me.v < 60, e = { x: st.pos.x, y: st.y + 2.4, z: st.pos.z }, near = this.up((m) => { const d = dist(m.u, st.pos); return d < 13 || d < 18 && !this.site.hides(m.u.x, m.u.z, e); }).length, inside = Math.abs(me.u) < 75 && me.v > -75 && me.v < 130; this.idle = inside || from < 150 && me.v > REACHED ? this.idle + dt * (Math.abs(st.speed) < 3 ? 1 : 0.35) : 0; this.in = zone ? (this.in || 0) + dt : 0; this.top = zone ? Math.max(this.top || 0, Math.abs(st.speed)) : 0;
    if (near) return this._open("near"); if (this.site.stuck) return this._open("ditch");
    if (this.in > 0.6) { const v = Math.abs(st.speed); if (v < 3 || v < this.top * 0.6 || me.v > 47 || Math.abs(wrap(st.heading - this.spot.yaw)) > 0.7 || this.in > 7) this._open("zone"); return; } // the obstacle has done its work: the tank slows down, or turns to find a way round. That is the moment they have waited for (Gal 2026-12-29)
    this.halt = inside && Math.abs(st.speed) < 1.2 ? (this.halt || 0) + dt : 0; if (this.halt > 1 && this.seen) { // it has stopped short of the place: a tank that stands is a gift all the same. The launchers creep to where they see its flanks, and then
      const guns = this.up((m) => m.role === "rpg"), able = this._able(guns, this.seen); if (this.halt > HALT && this._pair(able, this.seen).length || this.halt > HALT * 3) return this._open("halt");
      for (const m of guns) if (!able.includes(m) && m.mode === "cover" && this.clock > (m.crept || 0)) { m.crept = this.clock + 4; this._shift(m); }
    }
    if (this.idle > GIVE_UP && this.lost < 3) this._open("near"); // it will not come in: they use what they have
    if (this.site.charges.every((c) => c.live) && me.v > 70) this._open("near");
  }
  _fell(m) {
    m.fell = true; m.downAt = this.clock; this.dead++; this.game.trophy.unlock(m); const boss = m.role === "leader"; for (const o of this.up()) { const d = dist(o.u, m.u); this._shake(o, d < 18 ? 0.2 : o.team === m.team ? 0.12 : 0.05, d < 12 ? 1.5 : 0); if (boss) this._shake(o, 0.16); }
    if (m.chief) { m.chief = false; this.confused = 9; if (this.fighting) this.say("מפקד האויב חוסל", 3.2, 3); }
    if (m.role === "mortar" && !this.up((o) => o.role === "mortar").length && this.fighting) this.say("מרגמת האויב שותקה", 2.8, 3); if (m.role === "sniper" && this.fighting) this.say("צלף חוסל", 2.4);
    if (m.eye) { this.eyeDown = this.clock; if (this.fighting) this.say("תצפיתן חוסל", 2.6, 3); }
    if (this.phase === "set") this._open("found");
    this._under(m.team); const mates = this.men.filter((o) => o.team === m.team); if (mates.every((o) => o.u.down || o.gone)) { // that was the last of a team
      this.wiped++; if (this.phase === "fight" && this.shot && !this.far && this.wiped > PANIC) return this._leave("panic");
    }
    if (m.role === "rpg" && m.rockets > 0) this._do(rnd(4, 7), () => { // somebody close by takes the launcher up
      if (m.saved || this.evac.of(m) || !m.rockets) return; const o = this.up((q) => q.role === "rifle" && q.mode === "cover" && q.morale > 0.35 && dist(q.u, m.u) < 32).sort((a, b) => dist(a.u, m.u) - dist(b.u, m.u))[0]; if (!o || this.phase !== "fight") return;
      const x = m.u.x, z = m.u.z; o.path = this.site.path(o.u.x, o.u.z, x, z, this.seen); o.pi = 0; o.spot = { x, z }; this._go(o, "run"); const near = () => { if (o.u.down || this.phase !== "fight") return; if (dist(o.u, { x, z }) > 2) return this._do(0.6, near); if (o.mode !== "help" && m.rockets) this._takes(o, m); }; this._do(0.6, near);
    });
  }
  _end(how) {
    const left = this.up().length; this.evac.clear(); for (const m of this.men) if (!m.u.down) this._gone(m); this.phase = "over"; this.later.length = 0; this._mark(null); this.onEnd?.(how, { dead: this.dead, left, total: this.total, hits: this.hits });
  }
}
