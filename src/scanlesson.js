// Once the player has shot the side charge from afar (Gal 1.1.2027): קרני says what it was, now that it has gone up in a ball of fire, and
// suggests looking down the road through the thermal camera before going on. That teaches the thermal sight, and that there is another
// way than charging in with guns blazing. It is advice: nothing is locked, and whoever drives on hears no more of it.
//   the gunner's view glows -> in there the thermal sight glows -> the sight comes over somebody warm: קרני sees him too
import { cue } from "./cue.js";

const SEE = 1.6;            // s to watch it blow up before she speaks
const POINT = 3.2;          // s into her line until the button glows
const PATIENCE = 35;        // s until the button stops asking
const SCAN = 60;            // s the men ahead keep putting their heads up to see what has happened
const MIDDLE = 0.075, HOLD = 0.4; // rad from the middle of the picture, s: somebody is being looked at
const ON = 30;              // m driven towards them: the player has decided

export class ScanLesson {
  constructor(game) { this.game = game; this.t = null; this.cued = null; }
  get on() { return this.t !== null; }
  start() {
    const G = this.game; if (this.on || !G.kit.has("thermal") || G.hull.sightGone) return; this.t = 0; this.said = this.used = false; this.held = 0; this.from = { x: G.state.pos.x, z: G.state.pos.z };
  }
  stop() { if (!this.on) return; this.t = null; this._cue(null); }
  _cue(id) { if (id === this.cued) return; this.cued = id; cue(id); }
  // somebody who shows himself, near the middle of the picture
  _found() {
    const G = this.game, A = G.ambush, st = G.state, e = { x: st.pos.x, y: st.y + 2.4, z: st.pos.z }, d = G.scene.activeCamera.getForwardRay(1).direction, yaw = Math.atan2(d.x, d.z);
    return A.men.some((m) => !m.u.down && !m.gone && (m.peek || m.eye) && Math.abs(Math.atan2(Math.sin(Math.atan2(m.u.x - e.x, m.u.z - e.z) - yaw), Math.cos(Math.atan2(m.u.x - e.x, m.u.z - e.z) - yaw))) < MIDDLE && A.site.shows(m.u.x, m.u.z, e));
  }
  update(dt) {
    if (!this.on) return; const G = this.game, A = G.ambush, S = G.sight; this.t += dt;
    if (A.phase !== "set" || G.rpgLesson?.on || Math.hypot(G.state.pos.x - this.from.x, G.state.pos.z - this.from.z) > ON) { this.stop(); return; }
    if (!this.said) { if (this.t > SEE) { this.said = true; this.t = 0; A.curious = A.clock + SCAN; G.story.comms.say("kar_scan", { keep: true }); } return; }
    if (S.on && S.thermal) this.used = true;
    this._cue(this.used || this.t < POINT || this.t > PATIENCE ? null : S.on ? "btnThermal" : "btnSight");
    if (S.on && S.thermal && !G.story.comms.busy) { this.held = this._found() ? this.held + dt : 0; if (this.held > HOLD) { G.story.comms.say("kar_people"); this.stop(); return; } }
    if (this.t > SCAN) this.stop();
  }
}
