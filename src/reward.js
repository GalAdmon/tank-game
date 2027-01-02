// A new tool is given to the player (Gal 31.12.2026): it turns in to face him, large, in the middle of the screen, with a sound and a
// few words. Then it flies to its place among the buttons and lights up there in the green of the sight. The thermal camera has
// no button outside the gunner's view, so its icon slips behind that view's button: this is where it is from now on.
//
// Built after the card reveals of mobile games: a very short build-up, the prize held still long enough to look at, and only then
// on to its place. The world stands still meanwhile and no control works, so nothing is missed and nothing can happen to the tank (Gal 2.1.2027).
//
// The object is a real 3D model, rendered ahead of time (model-tools/rewards): 40 pictures of it turning, in one file. So it costs the
// phone's graphics nothing, and looks better than what could be drawn during play.
import { ICONS } from "./icons.js";
import { pace } from "./pace.js";
import thermalUrl from "./assets/reward-thermal.webp?url";
import smokeUrl from "./assets/reward-smoke.webp?url";
import spinUrl from "./assets/reward-spin.webp?url";

const COLS = 8, FRAMES = 40, POW = 1.25, TURN = 3; // how the pictures are laid out, and s the turning takes (POW: as in render.py)
const ITEMS = {
  thermal: { url: thermalUrl, w: 400, h: 400, icon: "thermal", btn: "btnThermal", name: "מצלמה טרמית", line: "מה שחם, לא מתחבא" },
  smoke: { url: smokeUrl, w: 400, h: 400, icon: "smoke", btn: "btnSmoke", name: "מסך עשן", line: "עכשיו רואים אותך, עכשיו לא" },
  spin: { url: spinUrl, w: 640, h: 376, icon: "spin", btn: "btnSpin", name: "מכת צריח", line: "מי שמתקרב, עף" },
};
const LAND = 0.95, HOLD = 3.7, FLY = 0.65, GLOW = 1.5, TUCK = 0.6; // s: it has arrived and is named; it leaves; the flight; the icon glows beside the sight's; it slips behind it
const STILL = 1e-3, STOP = 0.25, WAKE = 0.5; // pace while it is on (not quite 0: speeds are worked out by dividing by the time that went by); s the world takes to stop, and to get going again
const FRESH = 6;    // s the button goes on glowing
const PATIENCE = 6; // s it waits for the voices to finish
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, out = (t) => 1 - (1 - clamp(t)) ** 3;
const pop = (t) => { t = clamp(t) - 1; return 1 + 2.2 * t * t * t + 1.2 * t * t; }; // a little past its size, and back

export class Reward {
  constructor(game) {
    this.game = game; this.queue = []; this.now = null; this.wake = 0; this.pics = {};
    const el = this.el = document.createElement("div"); el.id = "reward"; el.dir = "rtl"; el.setAttribute("aria-live", "polite");
    el.innerHTML = `<i class="shade"></i><i class="rays"></i><canvas></canvas><p><small>ציוד חדש</small><b></b><span></span></p>`; document.body.appendChild(el);
    [this.shade, this.rays, this.canvas, this.words] = [".shade", ".rays", "canvas", "p"].map((q) => el.querySelector(q)); this.ctx = this.canvas.getContext("2d");
    const slot = this.slot = document.createElement("div"); slot.id = "rewardSlot"; document.body.appendChild(slot);
    // keys and mouse buttons do not reach the game while it is on (letting go of one does). The buttons on the screen: index.html, body.rewarding
    const stop = (e) => { if (!this.on || document.body.classList.contains("lobby") || e.code === "Escape") return; e.stopImmediatePropagation(); if (e.code === "Space" || e.code?.startsWith("Arrow")) e.preventDefault(); };
    addEventListener("keydown", stop, true); addEventListener("mousedown", (e) => { if (document.pointerLockElement) stop(e); }, true);
  }
  // its pictures, a while before they are needed
  ready(id) { if (this.pics[id]) return this.pics[id]; const i = this.pics[id] = new Image(); i.src = ITEMS[id].url; return i; }
  // then: when all of it is over
  give(id, then) { if (this.game.kit.has(id)) { then?.(); return; } this.ready(id).decode?.().catch(() => {}); this.queue.push({ id, then, age: 0 }); }
  get on() { return !!this.now; }
  get busy() { return !!this.now || this.queue.length > 0; }
  clear() { this.queue.length = 0; if (this.now || this.wake) { this.wake = 0; pace.world = 1; } this._end(); for (const b of document.querySelectorAll(".fresh")) b.classList.remove("fresh"); this.fresh = null; }

  _begin(q) {
    const it = ITEMS[q.id]; this.now = { ...q, it, t: 0, frame: -1 }; this.wake = 0; this.game.mortar.cancel(); this.game.sound?.hush?.(true); this.game.sight.toggle(false); // from outside, where its place on the screen is seen
    this.canvas.width = it.w; this.canvas.height = it.h; this.words.querySelector("b").textContent = it.name; this.words.querySelector("span").textContent = it.line;
    this.slot.innerHTML = ICONS[it.icon]; document.body.classList.add("rewarding"); this.game.sound?.reward?.();
  }
  _end() {
    const n = this.now; this.now = null; document.body.classList.remove("rewarding"); this.el.className = this.slot.className = ""; this.slot.removeAttribute("style");
    if (n) { this.game.sound?.hush?.(false); document.getElementById(n.it.btn).classList.remove("coming"); delete this.pics[n.id]; } // the pictures are large: let go of them
  }
  _glow(el) { this._dull(); el.classList.add("fresh"); this.fresh = { el, left: FRESH }; }
  _dull() { this.fresh?.el.classList.remove("fresh"); this.fresh = null; }

  // where it goes: its button, or on a computer its row in the list of keys. The thermal sight's own place is beside the sight's
  // button, but empty outside that view
  _place(it) {
    const touch = document.body.classList.contains("touch"), mid = (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, el: e }; };
    if (!touch) return mid(document.querySelector(`#hud [data-btn="${it.btn}"]`));
    if (it.btn !== "btnThermal") return mid(document.getElementById(it.btn));
    const s = mid(document.getElementById("btnSight")); return { x: s.x + 72, y: s.y, el: s.el, behind: true };
  }

  _picture(n) {
    const i = this.ready(n.id), f = Math.min(FRAMES - 1, Math.floor((n.t / TURN) ** (1 / POW) * (FRAMES - 1))); if (f === n.frame || !i.complete || !i.naturalWidth) return; n.frame = f;
    const { w, h } = n.it; this.ctx.clearRect(0, 0, w, h); this.ctx.drawImage(i, (f % COLS) * w, Math.floor(f / COLS) * h, w, h, 0, 0, w, h);
  }

  // dt: s on the player's own clock. Before the rest of the frame: it sets the pace of the world
  update(dt) {
    if (document.body.classList.contains("lobby")) return; const G = this.game;
    if (this.fresh && (this.fresh.left -= dt) <= 0) this._dull();
    if (!this.now && this.wake > 0) { this.wake = Math.max(0, this.wake - dt); pace.world = Math.max(STILL, 1 - ease(this.wake / WAKE)); }
    const q = this.queue[0];
    if (!this.now) { if (!q || G.hull.lost || G.wilds.fight || ((q.age += dt) < PATIENCE && G.comms.busy)) return; this._begin(this.queue.shift()); }
    const n = this.now, t = (n.t += dt), leave = t - HOLD, it = n.it; this._picture(n); pace.world = Math.max(STILL, 1 - ease(t / STOP));
    this.el.classList.toggle("on", t < HOLD); this.el.classList.toggle("named", t > LAND && t < HOLD);
    if (leave > 0 && !n.to) { // it is the player's from now on, and there is a place for it on the screen
      G.kit.add(n.id); n.to = this._place(it); if (!n.to.behind) document.getElementById(it.btn).classList.add("coming");
      const r = this.canvas.getBoundingClientRect(); n.from = { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height };
      this.slot.style.left = `${n.to.x}px`; this.slot.style.top = `${n.to.y}px`; G.sound?.rewardGo?.();
    }
    const f = leave / FLY, k = ease(f), c = this.canvas.style;
    if (f <= 0) { c.opacity = clamp(t / 0.18); c.transform = `translate(-50%, 0) scale(${(0.25 + 0.75 * pop(t / LAND)).toFixed(3)})`; return; }
    if (f < 1) { // up a little and over, shrinking into its icon
      const x = (n.to.x - n.from.x) * k, y = (n.to.y - n.from.y) * k - Math.sin(k * Math.PI) * 34; c.transform = `translate(calc(-50% + ${x.toFixed(1)}px), ${y.toFixed(1)}px) scale(${(1 + (58 / n.from.h - 1) * out(f)).toFixed(3)})`; c.opacity = 1 - ease((f - 0.7) / 0.3); return;
    }
    if (!n.there) { // there. The button itself, or the icon that shows where to look for it
      n.there = true; c.opacity = 0; document.getElementById(it.btn).classList.remove("coming"); G.sound?.rewardSet?.(); G.haptic?.(0.3);
      if (n.to.behind) this.slot.className = "on"; else this._glow(n.to.el);
    }
    const g = leave - FLY; if (!n.to.behind) { if (g > 0.4) this._finish(); return; }
    const s = ease((g - GLOW) / TUCK), move = 72 * s; // behind the sight's button: whatever that one covers is cut away
    this.slot.style.transform = `translate(${-move}px, 0)`; const hole = `radial-gradient(circle at ${29 - 72 + move}px 29px, transparent 29px, #000 30px)`; this.slot.style.maskImage = this.slot.style.webkitMaskImage = hole;
    if (s >= 1) { this._glow(n.to.el); this.game.sight.show = true; this._finish(); } // in there, its own button glows until it has been tried
  }
  _finish() { const then = this.now.then; this._end(); this.wake = WAKE; then?.(); }
}
