// Once the player has shot the side charge from afar (Gal 1.1.2027): קרני says what it was, now that it has gone up in a ball of fire, and
// suggests looking down the road through the thermal camera before going on. That teaches the thermal sight, and that there is another
// way than charging in with guns blazing. It is advice: nothing is locked, and whoever drives on hears no more of it.
//   the gunner's view glows -> in there the thermal sight glows. Whoever is there, the player sees for himself:
// קרני says nothing about it (Gal 1.1.2027)
import { cue } from "./cue.js";

const SEE = 1.6;            // s to watch it blow up before she speaks
const POINT = 3.2;          // s into her line until the button glows
const PATIENCE = 35;        // s until the button stops asking
const SCAN = 60;            // s the men ahead keep putting their heads up to see what has happened
const ON = 30;              // m driven towards them: the player has decided

export class ScanLesson {
  constructor(game) { this.game = game; this.t = null; this.cued = null; }
  get on() { return this.t !== null; }
  start() {
    const G = this.game; if (this.on || !G.kit.has("thermal") || G.hull.sightGone) return; this.t = 0; this.said = false; this.from = { x: G.state.pos.x, z: G.state.pos.z };
  }
  stop() { if (!this.on) return; this.t = null; this._cue(null); }
  _cue(id) { if (id === this.cued) return; this.cued = id; cue(id); }
  update(dt) {
    if (!this.on) return; const G = this.game, A = G.ambush, S = G.sight; this.t += dt;
    if (A.phase !== "set" || G.rpgLesson?.on || Math.hypot(G.state.pos.x - this.from.x, G.state.pos.z - this.from.z) > ON) { this.stop(); return; }
    if (!this.said) { if (this.t > SEE) { this.said = true; this.t = 0; A.curious = A.clock + SCAN; G.story.comms.say("kar_scan", { keep: true }); } return; }
    if (S.on && S.thermal) { this.stop(); return; } // he looks: that was the lesson
    this._cue(this.t < POINT || this.t > PATIENCE ? null : S.on ? "btnThermal" : "btnSight");
    if (this.t > SCAN) this.stop();
  }
}
