// The turret spin gets its lesson when the first small spiders come (Gal 2026-12-26), taught like the weapons on the range:
// the green arrow on the nearest one, the button glowing, one short line. The blow only reaches the length of the barrel,
// so there are two lines: let them come, and then "now". A spin that hits nobody is told why.
// Learned once a spin has hit or shaken off at least one. If they all die some other way, the next brood teaches it.
import { Vector3 } from "@babylonjs/core";
import { inCompound } from "./berms.js";
import { cue } from "./cue.js";

const NEAR = 8.5;    // m from the tank: by the time a finger is down they are within the barrel's reach (about 6.5 m)
const SWITCH = 4;    // m closer another one has to be before the arrow leaves the one it is on
const AGAIN = 9;     // s until the same line is said once more
const PRAISE = 2.4;  // s

export class SpinLesson {
  constructor(game) { this.game = game; this.done = false; this.on = false; this.tip = new Vector3(); }

  _say(text, secs, level = 3) { this.said = text; this.game.learn?.say(text, secs, level); }
  _stop() { if (!this.on) return; this.on = false; this.at = null; this.near = null; this.game.pointer?.aim(null); cue(null); this.game.learn?.hush(this.said); }

  update(dt) {
    const G = this.game, { brood, spin, state } = G;
    if (this.praise > 0 && (this.praise -= dt) <= 0) G.learn?.on("brood"); // and the other ways to deal with them
    if (this.done || !brood?.waves || !spin.unlocked || document.body.classList.contains("lobby")) return;
    const live = brood.alive;
    if (!live.length || inCompound(state.pos.x, state.pos.z)) { this._stop(); this.spinning = false; return; }

    // a spin has just ended: did it do anything?
    if (spin.active && !this.spinning) this.rode = brood.riders > 0;
    const ended = this.spinning && !spin.active; this.spinning = spin.active;
    if (ended) {
      if (this.rode || [...spin.hit].some((x) => x !== G.spider)) {
        this._stop(); this.done = true; G.learn?.knows("riders"); this.praise = PRAISE; this._say("מכה! ככה מעיפים אותם מהטנק", PRAISE); return;
      }
      this._say("מוקדם מדי. חכו שהם יגיעו אל הטנק", 3.5); this.sayT = 4;
    }

    const far = (x) => Math.hypot(x.p.x - state.pos.x, x.p.z - state.pos.z);
    const first = live.reduce((a, b) => (far(b) < far(a) ? b : a));
    if (!live.includes(this.at) || far(first) < far(this.at) - SWITCH) this.at = first;
    if (!this.on) { this.on = true; this.sayT = 0; }
    const near = spin.ready && (brood.riders > 0 || far(first) < NEAR);
    if (near !== this.near) {
      this.near = near; cue("btnSpin", near); if (near) this.sayT = 0;
      // up close they are half hidden by the turret, and what matters is the button: the arrow has done its work
      G.pointer?.aim(near ? null : () => this.tip.set(this.at.p.x, this.at.p.y + 1.3 * this.at.size, this.at.p.z));
    }
    if ((this.sayT -= dt) > 0 || spin.active) return;
    this.sayT = AGAIN;
    const touch = document.body.classList.contains("touch");
    if (near) this._say(touch ? "עכשיו! לחצו על כפתור הסיבוב" : "עכשיו! לחצו Q לסיבוב הצריח", 4);
    else this._say("סיבוב צריח: תנו לעכבישונים להתקרב לטנק", 5);
  }
}
