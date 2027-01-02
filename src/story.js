// The story, stages 1 to 3 (Gal approved building them 31.12.2026; the rest waits for Gal's word):
//   1 practice: only קודקוד, who wins the player's trust        2 the road: קרני finds the side charge, then the ambush
//   3 the ammunition: the pickup comes for it, and for the first time the two voices do not agree
// Then the game goes on as before (campaign.js).
// This file decides who says what and when (the words are in lines.js, the speaking in comms.js), leads from stage to stage,
// remembers how far the player has come, and counts what the player chooses. The count is never shown.
import { Comms } from "./comms.js";
import { above } from "./pointer.js";
import { ScanLesson } from "./scanlesson.js";
import { FULL } from "./weapons.js";

const KEY = "tankStory";
export const TITLES = [null, "אימון", "הדרך לחי״ר", "תחמושת"], LAST = TITLES.length - 1; // the stages there are so far
const WARN = 8, NEAR = 110;        // קרני speaks up this many s before the side charge, at the speed the tank has now, and never closer than this (m): as the tank comes out of the slalom (slalom.js), still slow. Her line takes 4 s: whoever drives on flat out hears all of it and can still stop (Gal 1.1.2027). Not sooner: he has to see what she means
const AMBUSH = { x: -475, z: 51, yaw: -Math.PI / 2 }; // further along the track that passes beside the firing ramps (Gal 2.1.2027), not behind the targets. Any nearer and קרני is still speaking of the charge when a tank straight off the ramps reaches it
const ROAD = 120;                 // m more than usual to the first ambush: קרני introduces herself on the way, and the player has time to take it in
const HUSH = 9;                   // s קודקוד speaks of the ammunition and who is after it: the pickup is not announced before that
const SAFE = 14;                  // m: a side charge that goes off further away than this was shot by the player
const CALM = 2;                   // s between that and her first warning, at least
const BLACK = 0.7, OPEN = 1.4;    // s: the picture is dark, and comes back
const LOW = 45, WELL = 65;        // strength of the tank: under the first קרני advises to take cover, and she may say it again once it has been over the second

// what the rest of the game would write on the screen, and who says it now. null: nobody, the voices have it covered
const REPORT = { // what her map shows: קרני, from the moment she is there, each once in a fight. What is broken on the tank is written, not spoken
  "כיתור! הפנה חזית לאויב": "kar_flank", "אויב מאחור! הפנה חזית לאויב": "kar_behind", "פצמ״ר! אל תעצור": "kar_mortar", "האויב נסוג": "kar_leave",
};
const QUIET = new Set(["נזק כבד! פרוס עשן", "זיהוי! חוליות נ״ט", "היתקלות! נ״ט", "נותק מגע", "תצפיתן חוסל", "נפגעים בצוות", "גלגלים בדרך לתחמושת. עצור אותם!", "גלגלים נמלטו", "גלגלים הושמדו", "גלגלים הושמדו. התחמושת אבדה", "פגיעה"]);
const INSTEAD = { "אויב בגזרה. נוע לנקודה ב׳": "נוע לסימון", "פרוס עשן. אל תעצור": "אל תעצור" };

export class Story {
  // fresh: everything cleared away and the tank outside the range, ready to go (main.js)
  constructor(game, { fresh }) {
    this.game = game; this.fresh = fresh; this.comms = game.comms = new Comms(game); this.stage = 0; this.on = false; this.times = []; this.cutting = null; this.scan = new ScanLesson(game); this._zero();
    try { this.kept = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { this.kept = {}; } this.kept.choices ||= {};
    const el = this.black = document.createElement("div"); el.id = "storyBlack"; document.body.appendChild(el);
    game.hull.onLost.push(() => { this.comms.clear(); this.times.length = 0; this._suspect(null); this.scan.stop(); });
  }
  _zero() { this.scan.stop(); this.hold = false; this.rock = null; this.warned = this.told = false; this.met = Infinity; this.clock = 0; this.truck = null; this.full = this.marked = this.low = false; this.spoken = new Set(); }

  // ---------- how far the player has come, on this device
  get saved() { return this.kept.stage || 1; }
  get played() { return !!this.kept.stage; }
  forget() { this.kept = { choices: {} }; this._keep(); } // the player starts all over
  _keep() { try { localStorage.setItem(KEY, JSON.stringify(this.kept)); } catch { /* until the page closes */ } }
  _reach(n) { this.stage = n; this.kept.stage = n; this._keep(); }
  choose(what, mercy) { this.kept.choices[what] = mercy ? 1 : -1; this._keep(); } // by name, so playing a stage again replaces the choice and does not count twice
  earned(tool) { this.kept[tool] = true; this._keep(); } // the turret spin comes from the desert, not from a stage: it is remembered by itself
  get leaning() { return Object.values(this.kept.choices).reduce((a, b) => a + b, 0); }

  again() { if (!this.kept.rpg) return; delete this.kept.rpg; this._keep(); } // the second stage chosen from the menu: the first rocket is shown again

  // ---------- from stage to stage
  // everything off: a practice scenario, or a new start
  clear() { this.on = false; this.stage = 0; this.times.length = 0; this.comms.clear(); this.game.reward.clear(); this._suspect(null); this._zero(); this.cutting = null; this.black.className = ""; }
  get dark() { return !!this.cutting && !this.cutting.opening; } // nobody drives while there is nothing to see
  // straight into a stage, from the menu. A moment of black, while the tank and the ground are put in place. While playing, one
  // stage runs into the next without any of it, and without a title (Gal 31.12.2026)
  begin(n, film) {
    this.game.reward.ready(["thermal", "smoke", "spin"][Math.min(n, 3) - 1]);
    this.comms.clear(); this.times.length = 0; this.game.learn?.clear(); if (n > 1) this.fresh(); // (clears the story too, so it comes first)
    this.black.className = "on"; this.cutting = { t: 0 }; this._zero(); this.on = true; if (n > 1 || !this.kept.stage) this._reach(n); this.stage = n; this.game.kit.from(n);
    if (n === 1 && film) { this.hold = true; this.game.opening(BLACK, () => { this.hold = false; }); }
    else if (n === 1) { this.hold = true; this.cutting.after = () => { this.hold = false; this.comms.say("kod_call", { keep: true }); }; }
    if (n === 2) this._road(BLACK + 2.5); if (n === 3) this.cutting.after = () => this._ammo();
  }
  _cutting(dt) {
    const c = this.cutting; if (!c) return; c.t += dt;
    if (!c.opening && c.t > BLACK) { c.opening = true; this.black.className = "open"; c.after?.(); }
    if (c.t > BLACK + OPEN) { this.cutting = null; this.black.className = ""; }
  }
  // 2. on the way. hello: s until קרני introduces herself
  _road(hello) {
    const G = this.game, W = G.weapons; G.training = false;
    G.supply.sent ||= 1; // the desert beside the road has its spiders (wilds.js)
    W.addShells(FULL.shells - W.shellsLeft); W.addMg(FULL.mg - W.mgLeft); G.ambush.level = 0; G.ambush.next(0, ROAD, AMBUSH);
    this._later(hello, () => this.comms.say("kar_hello", { keep: true, then: () => { this.met = this.clock; } }));
  }
  _later(s, f) { this.times.push({ s, f }); }
  _point(at) { if (at || this.pointing) this.game.pointer?.aim(at, true); this.pointing = !!at; document.body.classList.toggle("suspect", this.pointing); } // (meanwhile the goal's own marker is away: two green signs on top of each other say nothing)

  // ---------- what the rest of the game tells it
  // text: a line about to be written on the screen -> undefined: go on, a string: write this instead, null: not needed
  takes(text) {
    if (!this.on && this.stage <= LAST) return undefined;
    const id = REPORT[text];
    if (id) { this._once(id); return null; } if (text === "נזק כבד! פרוס עשן") return null;
    if (!this.on) return undefined;
    return QUIET.has(text) || text.startsWith("מארב נהדף") ? null : INSTEAD[text];
  }
  _once(id, o) { if (this.spoken.has(id)) return; this.spoken.add(id); this.comms.say(id, o); } // once in a fight
  aimed() { if (this.on && this.stage === 1) this.comms.say("kod_range"); }
  ramp() { if (this.on && this.stage === 1) { this.comms.say("kod_ramp"); } }
  weapon(btn) { if (this.on && this.stage === 1) this.comms.say(btn === "btnMg" ? "kod_mg" : "kod_mortar", { now: true }); }
  ranged() {
    if (!this.on || this.stage !== 1) return false;
    const go = (then) => this._later(1.2, () => this.game.reward.give("thermal", () => this._later(1, then))); // first the prize for it (Gal 31.12.2026)
    if (this.saved > 1) { go(() => this.game.playStage(this.saved)); return true; } // only practising again: back to where the player had got to
    go(() => { this.game.reward.ready("smoke"); this._zero(); this._reach(2); this.comms.say("kod_go", { now: true }); this._road(4.5); }); return true;
  }
  fought() { // the ambush is over, one way or the other
    if (!this.on || this.stage !== 2) return false;
    this._suspect(null); this._later(2.5, () => this.game.reward.give("smoke", () => this._later(1, () => { this._reach(3); this._ammo(); }))); return true;
  }
  supplied() { if (!this.on || this.stage !== 3) return false; this.full = true; return true; }

  // ---------- 3. the ammunition, and the pickup that wants it too
  _ammo() { const S = this.game.supply; this.truck = "wait"; S.pending = true; S.wasRobbed = false; S.sent ||= 1; if (!S.reveal()) { if (this.cutting) S._send("drop", 120, S._spot(120, true)); else S._call("drop", 95, null, 4); } if (S.site) S.site.hush = HUSH; this.comms.say("kod_ammo", { keep: true }); }
  _watchTruck() {
    const T = this.game.thief, C = this.comms, say = (id) => C.say(id, { keep: true });
    if (this.truck === "wait" && T.alive && T.seen) { this.truck = "come"; say("kar_truck"); say("kar_unarmed"); }
    if (this.truck === "come" && (T.mode === "flee" || T.mode === "none")) { this.truck = "fled"; this.choose("truck3", true); }
    if (T.mode === "wreck" && this.truck && this.truck !== "dead") { this.truck = "dead"; this.choose("truck3", false); C.clear(); say("kar_killed"); }
    if (this.full && !C.busy && !this.times.length && (this.truck !== "come")) { this.full = false; this._later(1.5, () => C.say("kod_next", { then: () => this._end() })); }
  }
  _end() {
    this._reach(LAST + 1); this.on = false; const G = this.game; G.campaign.stage = "teams"; G.campaign.teams = 0; G.squad.next();
  }

  // ---------- 2. the side charge, which looks like a rock: something suspicious, on the map and under the green arrow, and the player decides
  _watchRock(st) {
    const X = this.game.site, A = this.game.ambush, r = X.on ? X.charges.find((c) => c.rock) : null, C = this.comms;
    if (r !== this.rock) { this.rock = r; this.warned = this.told = false; this._suspect(null); } if (!r || this.told) return;
    const d = Math.hypot(r.x - st.pos.x, r.z - st.pos.z);
    if (!r.live) {
      this.told = true; this._suspect(null); if (d > SAFE && A.phase === "set") this.scan.start(); return;
    }
    const me = X.local(st.pos.x, st.pos.z).v, at = X.local(r.x, r.z).v; if (me > at + 12 || A.fighting) { this.told = true; this._suspect(null); return; } // driven past it
    if (this.warned || d > Math.max(NEAR, Math.abs(st.speed) * WARN) || A.phase !== "set" || (d > NEAR && !(this.clock - this.met > CALM))) return; this.warned = true;
    this._suspect(r); C.say("kar_object", { keep: true });
  }
  _suspect(r) { this._point(r && above(r.x, r.y + 1.1, r.z)); this.game.miniMap.suspect = r; }
  // ---------- any fight, from the first ambush on: what קרני sees on her map and on the tank
  _watchFight() {
    const G = this.game, C = this.comms, H = G.hull; if (G.rpgLesson?.on) return; if (!G.ambush.fighting && !G.squad.on) this.spoken.clear();
    if (G.trophy.lock && this.stage === 2 && G.ambush.fighting && !this.spoken.has("kar_trophy")) this._once("kar_trophy", { now: true });
    if (!this.marked && !C.busy && G.miniMap.box && G.miniMap.marks) { this.marked = true; C.say("kar_marked"); } // how enemies come to be on the map: once is enough
    if (H.strength > WELL) this.low = false; else if (H.strength < LOW && !this.low && !H.covered && !(G.spider?.visible && G.spider.aggro) && !G.brood?.alive.length) { this.low = true; C.say("kar_low", { now: true }); } // it cannot wait behind other news. In cover already: no need. No wall keeps spiders out
  }

  update(dt) {
    if (document.body.classList.contains("lobby")) return; this.clock += dt; this._cutting(dt); this.comms.update(this.game.realDt ?? dt);
    for (const t of this.times.slice()) if ((t.s -= dt) <= 0) { const i = this.times.indexOf(t); if (i >= 0) { this.times.splice(i, 1); t.f(); } }
    if (this.dark || this.game.hull.lost) return; if (this.stage > 1) this._watchFight(); if (!this.on) return;
    if (this.stage === 2) { this._watchRock(this.game.state); this.scan.update(dt); } else if (this.stage === 3) this._watchTruck();
  }
}
