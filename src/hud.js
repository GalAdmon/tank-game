// On-screen display, modelled on mobile tank games Gal collected (see the project journal):
//  - a gunner's sight: crosses and stadia lines where you are looking (where the gun is ordered to go) and a
//    thin cross where the gun really points right now. The turret takes time to traverse, so the cross
//    trails the sight and settles in its middle once the gun is on target.
//  - a reload bar under the sight and a ring on the fire button, range next to the sight
//  - a top-down hull and turret marker at the bottom (which way the hull faces, which way the gun faces)
//  - dark see-through buttons with icons and round counts
// No map, score, timer or health bars: there are no enemies yet, and a map would break the endless desert.
import { ICONS } from "./icons.js";

const RING = 2 * Math.PI * 25; // circumference of the reload arc (r = 25 in a 56 box)

export class Hud {
  constructor() {
    const el = (html) => { const d = document.createElement("div"); d.innerHTML = html.trim(); const n = d.firstChild; document.body.appendChild(n); return n; };
    // Sight, inspired by the Merkava gunner's sight in Gal's reference stills (not a copy): four small
    // crosses, side stadia lines and top/bottom posts follow where you look; the thin centre cross is where
    // the gun really points and settles between the four crosses once the turret has caught up.
    const cross = (x, y) => `M${x - 7} ${y}h14M${x} ${y - 5}v10`;
    this.aim = el(`<div id="aimRing"><svg viewBox="-100 -50 200 100">
      <path class="ticks" d="${cross(0, -19)}${cross(0, 19)}${cross(-23, 0)}${cross(23, 0)}"/>
      <path class="stadia" d="M-96 -24H-48M-100 2H-62M-96 26H-48M48 -24H96M62 2H100M48 26H96M0 -50v13M0 37v13"/>
      <path class="base" d="M-20 33H20"/><path class="arc" d="M-20 33H20"/></svg><span class="lbl"></span></div>`);
    this.arc = this.aim.querySelector(".arc"); this.lbl = this.aim.querySelector(".lbl");
    this.arc.style.strokeDasharray = `40 40`;
    this.gun = el(`<div id="gunMark"><svg viewBox="-30 -30 60 60"><path d="M-28 0H28M0 -28V28"/></svg></div>`);
    this.dial = el(`<div id="dial"><svg viewBox="-30 -30 60 60">
      <path class="view" d="M0 0L-9 -27A28 28 0 0 1 9 -27Z"/>
      <g class="hull"><path class="body" d="M-8 -10L-5 -14H5L8 -10V13H-8Z"/><path d="M-8 -9v20M8 -9v20"/></g>
      <g class="turret"><circle r="5.5"/><path d="M0 -5v-17"/></g></svg>
      <span id="dialSpeed"><b>0</b> km/h</span></div>`);
    this.hullG = this.dial.querySelector(".hull"); this.turG = this.dial.querySelector(".turret"); this.spd = this.dial.querySelector("b");
    // icons and counters on the phone buttons
    this.btn = {};
    for (const [id, icon] of [["btnFire", "shell"], ["btnMg", "mg"], ["btnSmoke", "smoke"]]) {
      const b = document.getElementById(id);
      b.innerHTML = `<svg class="rl" viewBox="0 0 56 56"><circle cx="28" cy="28" r="25"/></svg>${ICONS[icon]}<span class="n"></span>`;
      b.querySelector(".rl circle").style.strokeDasharray = `${RING} ${RING}`;
      this.btn[id] = { el: b, n: b.querySelector(".n"), rl: b.querySelector(".rl circle") };
    }
    this.status = document.getElementById("gunStatus"); // computer only: ammo counts (phones show them on the buttons)
    this.last = {};
  }

  _set(key, node, prop, value) { // touch the page only when something changed
    if (this.last[key] === value) return;
    this.last[key] = value; node[prop] = value;
  }

  // view, gun: screen points {x, y} or null; hullRel / turretRel: angles (radians) relative to the camera view
  update({ view, gun, range, weapons: w, kmh, hullRel, turretRel }) {
    const show = (node, p) => {
      node.style.opacity = p ? 1 : 0;
      if (p) node.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    };
    show(this.aim, view); show(this.gun, gun);
    const locked = view && gun && Math.hypot(view.x - gun.x, view.y - gun.y) < 7;
    this.aim.classList.toggle("lock", !!locked); this.gun.classList.toggle("lock", !!locked);

    // main gun: 0 = just fired, 1 = loaded
    const loading = w.ready === 0 ? (w.stowed > 0 ? 1 - w.refill / 14 : 0) : w.reload > 0 ? 1 - w.reload / 4.5 : 1;
    const ready = w.canFire();
    this.arc.style.strokeDashoffset = (40 * (1 - loading)).toFixed(1); // reload bar under the sight
    this.aim.classList.toggle("loading", !ready);
    const txt = w.ready === 0 && w.stowed === 0 ? "empty" : !ready ? (w.ready === 0 ? "magazine" : "loading") : range ? `${range} m` : "";
    this._set("lbl", this.lbl, "textContent", txt);

    const f = this.btn.btnFire, m = this.btn.btnMg, s = this.btn.btnSmoke;
    f.rl.style.strokeDashoffset = (RING * (1 - loading)).toFixed(1);
    f.el.classList.toggle("wait", !ready);
    this._set("nf", f.n, "textContent", `${w.ready}+${w.stowed}`);
    this._set("nm", m.n, "textContent", String(w.mgAmmo));
    this._set("ns", s.n, "textContent", String(w.smoke));
    s.el.classList.toggle("wait", w.smoke <= 0 || w.smokeCooldown > 0);
    s.rl.style.strokeDashoffset = (RING * (w.smokeCooldown > 0 ? w.smokeCooldown / 3 : 0)).toFixed(1);

    this.hullG.setAttribute("transform", `rotate(${(hullRel * 180 / Math.PI).toFixed(1)})`);
    this.turG.setAttribute("transform", `rotate(${(turretRel * 180 / Math.PI).toFixed(1)})`);
    this._set("kmh", this.spd, "textContent", String(kmh));
    this._set("st", this.status, "innerHTML", `<b>120</b> ${w.ready}+${w.stowed} · <b>MG</b> ${w.mgAmmo} · <b>Smoke</b> ${w.smoke}`);
  }
}
