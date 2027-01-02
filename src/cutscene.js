// Scenes that the game itself plays, like the ones in console games (Gal 1.1.2027): the same tank, light and dust, one camera
// that never cuts, and at its end it is exactly where the player's own camera stands, so the game simply goes on.
// A scene (see opening.js) is a list of camera keys round the tank, and things that happen on the way:
//   keys:   { t, a, r, h, look: [x, y, z], fov }  t: s. a: degrees round the tank, 0 in front of it, 90 on its right, 180 behind it.
//           r, h: m from the middle of the tank, and above the sand under it. look: what it looks at, in m on the tank (x to its left)
//   end:    s, when the camera has reached the player's own
//   events: [s, what happens]. Skipping runs all that are left at once, so the game is always left in the same state
import { Vector3 } from "./babylon.js";

const BARS_OUT = 0.9;     // s before the end the black bars begin to leave
const KEYS = new Set(["Escape", "Enter", "Space"]);
const noise = (t, n) => Math.sin(t * 1.7 + n) * 0.5 + Math.sin(t * 2.9 + n * 2.3) * 0.3 + Math.sin(t * 5.3 + n * 4.1) * 0.2; // a hand that holds the camera

export class Cutscene {
  constructor() {
    this.on = false; this.shake = 0;
    const el = this.el = document.createElement("div"); el.id = "film"; el.dir = "rtl"; el.innerHTML = `<i></i><i></i><button>דלג</button>`; document.body.appendChild(el);
    const dip = this.dip = document.createElement("div"); dip.id = "filmDip"; document.body.appendChild(dip);
    el.lastChild.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); this.skip(); });
    // no key reaches the game while it runs; three of them skip it
    addEventListener("keydown", (e) => { if (!this.on || document.body.classList.contains("lobby")) return; e.stopImmediatePropagation(); if (KEYS.has(e.code)) { e.preventDefault(); if (!e.repeat && this.t > 0.5) this.skip(); } }, true);
  }
  get leaving() { return this.on && this.t > this.film.end - BARS_OUT; } // the camera is nearly home: the player may already aim, and the first hint comes up
  // only the black bars, for a scene the player takes part in (rpglesson.js)
  bars(on) { this.el.className = on ? "on plain" : ""; document.body.classList.toggle("filming", on); document.body.classList.toggle("plainFilm", on); }
  // wait: s before it starts, while the screen is still dark. done: the player takes over
  play(film, { wait = 0, done } = {}) {
    Object.assign(this, { film, done, t: -wait, on: true, left: film.events.slice(), shake: 0 });
    this.dip.className = ""; this.el.className = "on"; document.body.classList.add("filming");
  }
  skip() { if (!this.on) return; this.dip.className = "on"; requestAnimationFrame(() => requestAnimationFrame(() => (this.dip.className = "open"))); this._end(); }
  stop() { this.left = []; this.done = null; this._end(); } // dropped: nothing more of it happens
  _end() {
    if (!this.on) return; this.on = false; this.el.className = ""; document.body.classList.remove("filming", "filmOut");
    const left = this.left, done = this.done; this.left = []; for (const [, f] of left) f(); done?.();
  }
  update(dt) {
    if (!this.on) return; this.t += dt; this.shake *= Math.exp(-dt * 2.6);
    while (this.left.length && this.left[0][0] <= this.t) this.left.shift()[1]();
    if (this.leaving) { this.el.className = "on leaving"; document.body.classList.add("filmOut"); } if (this.t >= this.film.end) this._end();
  }
  // moves the camera, which already stands where the player's own would be and looks at `ahead`: the last key of every scene
  place(camera, ahead, st) {
    if (!this.on) return;
    const s = Math.sin(st.heading), c = Math.cos(st.heading), eye = camera.position;
    const inTank = (p) => { const x = p.x - st.pos.x, z = p.z - st.pos.z; return [x * c - z * s, p.y - st.y, x * s + z * c]; };
    const e = inTank(eye), l = inTank(ahead), last = [180 + Math.atan2(e[0], -e[2]) * 180 / Math.PI, Math.hypot(e[0], e[2]), e[1], ...l, camera.fov];
    const keys = this.film.keys, rows = this.film.rows ||= keys.map((k) => [k.a, k.r, k.h, ...k.look, k.fov]), N = keys.length;
    const at = (i) => (i < N ? rows[i] : last), when = (i) => (i < N ? keys[i].t : this.film.end);
    let i = 0; while (i < N - 1 && this.t >= when(i + 1)) i++;
    const T = when(i + 1) - when(i), u = Math.max(0, Math.min(1, (this.t - when(i)) / T)), u2 = u * u, u3 = u2 * u;
    // the speed at a key: the average of both sides, and none at the end. A value that turns round there stops for a moment, so nothing overshoots
    const pace = (k, n) => {
      if (k === N) return 0; const next = (at(k + 1)[n] - at(k)[n]) / (when(k + 1) - when(k)); if (!k) return next;
      const prev = (at(k)[n] - at(k - 1)[n]) / (when(k) - when(k - 1)); return prev * next <= 0 ? 0 : 2 * prev * next / (prev + next);
    };
    const v = last.map((_, n) => at(i)[n] * (2 * u3 - 3 * u2 + 1) + pace(i, n) * T * (u3 - 2 * u2 + u) + at(i + 1)[n] * (3 * u2 - 2 * u3) + pace(i + 1, n) * T * (u3 - u2));
    const out = ([x, y, z]) => new Vector3(st.pos.x + x * c + z * s, st.y + y, st.pos.z - x * s + z * c);
    const a = v[0] * Math.PI / 180, calm = Math.min(1, (this.film.end - this.t) / 1.5), hand = 0.018 * calm, hit = 0.05 * this.shake * calm, w = this.t * 46;
    const p = out([-Math.sin(a) * v[1], v[2], Math.cos(a) * v[1]]), to = out([v[3], v[4], v[5]]);
    p.x += noise(this.t, 1) * hand + Math.sin(w) * hit * 0.5; p.y += noise(this.t, 5) * hand + Math.sin(w * 1.3 + 1) * hit; to.y += Math.sin(w * 1.1) * hit;
    eye.copyFrom(p); ahead.copyFrom(to); camera.fov = v[6];
  }
}
