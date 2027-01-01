// The dark of the range lessons (Gal 2027-01-01): like the drive ring in the opening (intro.js), everything goes dark but the
// button being taught. Here the player also has to aim, so the target stays in the light too, through a soft round hole that
// follows it, and the gun sight and the arrow are drawn over the dark (index.html, body.spot).
// It is one small picture, clear in the middle and dark all round, stretched over the screen: moving it only moves a layer.
import { canvasSize } from "./canvassize.js";
import { Vector3 } from "./babylon.js";

const DARK = "rgba(20,16,10,.6)"; // as dark as the opening's
const TILE = 512;                 // px of the picture
const LEAST = 46, MOST = 0.36;    // the hole: px at least, and at most this share of the screen's height
const FADE = 500;                 // ms, as in index.html

export class Spotlight {
  constructor(toScreen) {
    this.toScreen = toScreen; this.at = null; this._p = new Vector3();
    const el = this.el = document.createElement("div"); el.id = "spotShade"; el.innerHTML = "<i></i>"; document.body.appendChild(el);
    this.pic = el.firstChild;
  }
  get on() { return !!this.at; }
  // at: a function giving the middle of the target (Vector3); r: m round it to leave in the light. null: lights on
  show(at, r = 3) {
    if (!at && !this.at) return;
    const was = this.on; this.at = at; this.r = r;
    if (was === this.on) return;
    clearTimeout(this.later); this.el.classList.toggle("on", this.on);
    if (this.on) document.body.classList.add("spot");
    else this.later = setTimeout(() => document.body.classList.remove("spot"), FADE); // the button stays on top until the dark is gone
  }
  update(canvas) {
    if (!this.at) return;
    const { w, h } = canvasSize(canvas), c = this.at(), s = this.toScreen(c), e = s && this.toScreen(this._p.set(c.x, c.y + this.r, c.z));
    // the picture reaches past the far corner wherever on the screen its middle is
    const size = 2.9 * Math.hypot(w, h), seen = s && e && s.x > -LEAST && s.x < w + LEAST && s.y > -LEAST && s.y < h + LEAST;
    const hole = seen ? Math.max(LEAST, Math.min(h * MOST, Math.hypot(e.x - s.x, e.y - s.y))) : 0, stop = Math.round((hole / size) * 400) / 4; // % of the picture
    if (stop !== this.stop) { this.stop = stop; this.pic.style.background = stop ? `radial-gradient(circle farthest-side, transparent ${stop * 1.6}%, ${DARK} ${stop * 2.6}%)` : DARK; }
    const x = seen ? s.x : w / 2, y = seen ? s.y : h / 2;
    this.pic.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${(size / TILE).toFixed(3)})`;
  }
}
