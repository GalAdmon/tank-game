// The first minute (Gal 2026-12-25), one thing at a time, while the tank still stands in its compound:
//  1. aim:  the picture dims a little and a hand slides right, then left, leaving a white streak that shows which way.
//           Gone once the player has swept the sight clearly to one side
//  2. drive: the ramps are marked, then everything but the drive ring goes dark. Gone as soon as the tank moves
//  3. go:   nothing on the screen but the mark. No weapon buttons at all until the tank is out of the compound (armed)
// On a computer the same with a mouse in place of the hand, and the list of keys in place of the ring.
// The tank can't drive until the first is done (Gal 2027-01-01). After that nobody is held back: leaving the compound ends it whatever has been done.
import { inCompound } from "./berms.js";
import { ICONS } from "./icons.js";

// The turret check is done after one clear sideways sweep (Gal 2027-01-02: a touch by mistake used to end it)
const SWEEP = 0.48;           // rad to one side without stopping, about 80 px of a finger
const LEVEL = 4.5;            // how much more sideways than up or down (in rad; a finger turns three times as fast as it tilts)
const BREAK = 0.35;           // s without movement: a new sweep starts
const REACH = 118;            // px the hand slides to each side
const STREAK = 0.34;          // s of movement the streak keeps
const RING = 15;              // px from the fingertip to the ring round it
const LOOP = 4.3;             // s for one round of the hand
const MARK_FIRST = 1.3;       // s the mark on the ramps is seen before the rest goes dark
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
// where the hand is, -1..1 (left..right): from the middle to the right, a rest, all the way to the left, a rest
const slide = (t) => (t < 1.5 ? ease((t - 0.3) / 0.95) : 1 - 2 * ease((t - 1.65) / 1.35));

export class Intro {
  // onDrive: time to mark the ramps; onArmed: out of the compound, the weapons are the player's
  constructor(game, { onDrive, onArmed }) {
    Object.assign(this, { game, onDrive, onArmed }); this.step = "aim"; this.t = 0; this.side = this.tilt = this.rest = 0; this.armed = false;
    document.body.classList.add("turnOnly");
    this.touch = document.body.classList.contains("touch");
    document.body.classList.add("unarmed");
    const el = (id, html = "") => { const d = document.createElement("div"); d.id = id; d.innerHTML = html; document.body.appendChild(d); return d; };
    this.shade = el("introShade");
    this.hand = el("introHand", `<i class="streak"></i>${this.touch ? ICONS.hand : ICONS.mouse}`);
    this.hand.classList.toggle("mouse", !this.touch);
    this.streak = this.hand.firstChild; this.icon = this.hand.lastChild;
    this.parts = [".touch", ".toLeft", ".toRight"].map((q) => this.icon.querySelector(q)); // the mouse has none of them
  }

  _shade(level, hole = null) { // hole: the element left in the light
    const s = this.shade.style;
    if (hole) {
      const r = hole.getBoundingClientRect(), round = hole.id === "joy", m = round ? 16 : 6;
      s.left = `${r.left - m}px`; s.top = `${r.top - m}px`; s.width = `${r.width + 2 * m}px`; s.height = `${r.height + 2 * m}px`; s.borderRadius = round ? "50%" : "0";
    } else if (level) s.left = s.top = "-10px", s.width = s.height = "0";
    this.shade.className = level;
  }
  _say(text) { this.game.learn?.say(text, 1e6, 3); this.said = text; }
  _hush() { if (this.said) this.game.learn?.hush(this.said); this.said = null; }

  // the turret check comes first, and until it is done the tank stays put (Gal 2027-01-01: people drove off and then did not know how to turn the turret)
  get aiming() { return !this.armed && this.step === "aim"; }
  _clear() { this._shade(""); document.body.classList.remove("showAim"); this.hand.classList.remove("on"); this._hush(); }
  // from the top, with the tank back in its place in the compound (the "אימון" button)
  restart() {
    this._clear(); Object.assign(this, { step: "aim", t: 0, side: 0, tilt: 0, rest: 0, done: false, armed: false, shown: undefined, dark: false }); document.body.classList.add("turnOnly");
    document.body.classList.add("unarmed");
  }
  // a practice scenario, or everything unlocked: straight to the weapons
  skip() { this._clear(); this.step = "done"; document.body.classList.remove("turnOnly"); this._arm(); }
  _arm() { if (this.armed) return; this.armed = true; document.body.classList.remove("unarmed"); this.onArmed?.(); }

  update(dt, st) {
    if (this.armed) return;
    if (document.body.classList.contains("lobby")) return;
    if (this.game.unlockAll || !inCompound(st.pos.x, st.pos.z, -4)) { this.skip(); return; }
    if (this.game.story?.hold && !this.game.cut?.leaving) return; // the opening scene, until its bars begin to leave
    this.t += dt;
    const moving = Math.abs(st.speed) > 0.4 || Math.abs(st.turn) > 0.08;
    if ((this.rest += dt) > BREAK) this.side = this.tilt = 0;
    if (this.step === "aim") this._aim(moving);
    else if (this.step === "drive") this._drive(moving);
  }

  // what the player's own hand does to the aim (main.js)
  swept(yaw, up) {
    if (!this.aiming || !this.shown) return;
    this.side += yaw; this.tilt += Math.abs(up); this.rest = 0;
    if (Math.abs(this.side) > SWEEP && Math.abs(this.side) > this.tilt * LEVEL) this.done = true;
  }

  _aim(moving) {
    if (this.done) { this._clear(); this.step = "drive"; document.body.classList.remove("turnOnly"); this.t = 0; this.onDrive?.(); return; }
    const on = !moving; // already driving: nothing in the way until the tank stands again
    if (on !== this.shown) {
      this.shown = on;
      if (!on) { this._clear(); return; }
      this._shade("soft"); document.body.classList.add("showAim"); this.hand.classList.add("on"); this.t0 = this.t;
      if (!this.touch) this._say("לחץ והזז עכבר"); // on a phone the hand says it all
    }
    if (!on) return;
    const t = (this.t - this.t0) % LOOP, x = slide(t) * REACH, from = slide(Math.max(0.3, t - STREAK)) * REACH, len = Math.abs(x - from);
    const seen = Math.min(1, t / 0.15) * (1 - ease((t - 3.55) / 0.4)), press = ease((t - 0.05) / 0.25) * (1 - ease((t - 3.2) / 0.3));
    this.hand.style.setProperty("--seen", seen.toFixed(2));
    this.icon.style.transform = `translate(${x.toFixed(1)}px, 0) scale(${(1.12 - 0.12 * press).toFixed(3)})`;
    // at rest both arrows show; on the move the one behind gives way to the streak
    const moved = Math.min(1, len / 30), [touch, left, right] = this.parts;
    if (touch) { touch.style.opacity = press.toFixed(2); left.style.opacity = (x > from ? 1 - moved : 1).toFixed(2); right.style.opacity = (x < from ? 1 - moved : 1).toFixed(2); }
    // the streak: thin and clear where the finger was, thick and white at the finger
    // it starts at the edge of the ring round the fingertip, so the finger itself stays a clean outline
    const back = x >= from ? -1 : 1;
    this.streak.style.width = `${Math.max(0, len - RING).toFixed(1)}px`;
    this.streak.style.transform = `translate(${(x + back * RING).toFixed(1)}px, 0) scaleX(${back})`;
  }

  _drive(moving) {
    if (moving) { this._clear(); this.step = "go"; return; }
    if (this.t < MARK_FIRST || this.dark) return;
    this.dark = true;
    this._shade("deep", document.getElementById(this.touch ? "joy" : "hud"));
    if (!this.touch) this._say("W A S D: נוע");
  }
}
