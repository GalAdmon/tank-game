// Once the player has shot the side charge from afar (Gal 1.1.2027): קרני says what it was, now that it has gone up in a ball of fire, and
// suggests looking down the road through the thermal camera before going on. That teaches the thermal sight, and that there is another
// way than charging in with guns blazing. It is advice: nothing is locked or dimmed, and whoever drives on into them hears no more of it.
//   the gunner's view glows -> in there the thermal sight glows. Whoever is there, the player sees for himself:
// קרני says nothing about it (Gal 1.1.2027)
import { cue } from "./cue.js";

const LOOK = 2.5, NEAR = 20;   // s into the warning until the sight's button glows, m: this close to the suspicious thing it is too late to look for it
const SEE = 1.6;            // s to watch it blow up before she speaks
const POINT = 1.2;          // s into her line until the button glows and springs, just as she comes to the suggestion
const PATIENCE = 35;        // s until the button stops asking
const SCAN = 60;            // s the men ahead keep putting their heads up to see what has happened
const ON = -85;             // m along the road: this close to them it is too late to scan. Driving on before that does not put the button out: most players are still rolling when she speaks (Gal 2.1.2027)

export class ScanLesson {
  constructor(game) { this.game = game; this.t = null; this.cued = null; this.rock = null; }
  get on() { return this.t !== null; }
  start() {
    const G = this.game; if (this.on || !G.kit.has("thermal") || G.hull.sightGone) return; this.t = 0; this.said = false;
  }
  // before that: a suspicious thing ahead, and the sight is how to find it. The same quiet hint, until he looks through it or is there (Gal 2.1.2027)
  look(r) { this.rock = r; this.wait = 0; }
  _look(dt) {
    const G = this.game, r = this.rock, p = G.state.pos; this.wait += dt;
    if (!r.live || G.sight.on || G.hull.sightGone || this.wait > PATIENCE || G.ambush.phase !== "set" || Math.hypot(r.x - p.x, r.z - p.z) < NEAR) { this.rock = null; this._cue(null); return; }
    this._cue(this.wait > LOOK ? "btnSight" : null);
  }
  stop() { this.rock = null; this.t = null; this._cue(null); }
  _cue(id) { if (id === this.cued) return; this.cued = id; cue(id, false, true); }
  update(dt) {
    if (this.rock) this._look(dt); if (!this.on) return; const G = this.game, A = G.ambush, S = G.sight; this.t += dt;
    if (A.phase !== "set" || G.rpgLesson?.on || G.site.local(G.state.pos.x, G.state.pos.z).v > ON) { this.stop(); return; }
    if (!this.said) { if (this.t > SEE) { this.said = true; this.t = 0; A.curious = A.clock + SCAN; G.story.comms.say("kar_scan", { keep: true }); } return; }
    if (S.on && S.thermal) { this.stop(); return; } // he looks: that was the lesson
    this._cue(this.t < POINT || this.t > PATIENCE ? null : S.on ? "btnThermal" : "btnSight");
    if (this.t > SCAN) this.stop();
  }
}
