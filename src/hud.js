// On-screen display, modelled on mobile tank games Gal collected (see the project journal):
//  - a gunner's sight: crosses and stadia lines where you are looking (where the gun is ordered to go) and a
//    thin cross where the gun really points right now. The turret takes time to traverse, so the cross
//    trails the sight and settles in its middle once the gun is on target.
//  - a reload bar under the sight and a ring on the fire button, range next to the sight
//  - a top-down hull and turret marker at the bottom (which way the hull faces, which way the gun faces)
//  - dark see-through buttons with icons and round counts
//  - the tank's strength: a bar under that marker, and beside it what is out of order (Gal 2026-12-29)
// No score or timer. The map is in minimap.js.
import { met } from "./cue.js";
import { ICONS } from "./icons.js";
import { MORTAR_RELOAD } from "./mortar.js";
import { MG_BELT_SWAP } from "./weapons.js";

// what is out of order: red = broken, amber = patched up and not as good as new
const PART = {
  track: "M6 8h12a4 4 0 0 1 0 8H6a4 4 0 0 1 0-8ZM7.5 12h.1M12 12h.1M16.5 12h.1", engine: "M5 9h4V6h6v3h3l2 2v6h-3v2H8l-3-3ZM2 11v5",
  turret: "M12 8a5 5 0 1 0 .1 0M12 8V2M3 7a10 10 0 0 0 0 11M21 7a10 10 0 0 1 0 11", gun: "M3 9h6v6H3ZM9 11h9v2H9M18 9.5h3v5h-3Z",
  sight: "M12 5a7 7 0 1 0 .1 0M12 2v7M12 15v7M2 12h7M15 12h7", crew: "M12 4a3.5 3.5 0 1 0 .1 0M5 21v-3a7 6 0 0 1 14 0v3", fire: "M12 2c1 5 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-5 1-9Z",
};
const RING = 2 * Math.PI * 25; // circumference of the reload arc (r = 25 in a 56 box)

export class Hud {
  constructor() {
    const el = (html) => { const d = document.createElement("div"); d.innerHTML = html.trim(); const n = d.firstChild; document.body.appendChild(n); return n; };
    // Sight, inspired by the Merkava gunner's sight in Gal's reference stills (not a copy): four small
    // crosses, side stadia lines and top/bottom posts follow where you look; the thin centre cross is where
    // the gun really points and settles between the four crosses once the turret has caught up.
    const cross = (x, y) => `M${x - 7} ${y}h14M${x} ${y - 5}v10`;
    // motion blur on the sights only while they sweep fast across the screen (Gal): turning the turret, raising or
    // lowering the gun, or both at once. Not from the tank's own speed: the sights are stabilised. One blur per sight,
    // split into sideways and up/down parts so a diagonal sweep smears diagonally.
    el(`<svg width="0" height="0" style="position:absolute">
      <filter id="blurAim" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="0 0"/></filter>
      <filter id="blurGun" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="0 0"/></filter></svg>`);
    this.blurs = [
      { fe: document.querySelector("#blurAim feGaussianBlur"), prev: null, bx: 0, by: 0, sd: "0.0 0.0" },
      { fe: document.querySelector("#blurGun feGaussianBlur"), prev: null, bx: 0, by: 0, sd: "0.0 0.0" },
    ];
    // The blur is hung on a sight only while it blurs: Safari may paint the lines through it even at zero, and in the gunner's view
    // they cover most of the screen. In there they stay sharp: the hand is slow, and the screen itself smears nothing
    this.blurs.forEach((b, i) => { b.id = ["blurAim", "blurGun"][i]; });
    this.lastT = performance.now();
    this.aim = el(`<div id="aimRing"><svg viewBox="-100 -50 200 100"><g>
      <path class="ticks" d="${cross(0, -19)}${cross(0, 19)}${cross(-23, 0)}${cross(23, 0)}"/>
      <path class="stadia" d="M-96 -24H-48M-100 2H-62M-96 26H-48M48 -24H96M62 2H100M48 26H96M0 -50v13M0 37v13"/>
      <path class="base" d="M-20 33H20"/><path class="arc" d="M-20 33H20"/></g></svg><span class="lbl" dir="rtl"></span></div>`);
    this.arc = this.aim.querySelector(".arc"); this.lbl = this.aim.querySelector(".lbl");
    this.arc.style.strokeDasharray = `40 40`;
    this.gun = el(`<div id="gunMark"><svg viewBox="-30 -30 60 60"><g><path d="M-28 0H28M0 -28V28"/></g></svg></div>`);
    // hit marker (Gal): a small white X between the sights, at the gun's cross, when a shot hits something
    this.hit = el(`<div id="hitMark"><svg viewBox="-10 -10 20 20"><path d="M-7 -7L-2.5 -2.5M7 -7L2.5 -2.5M-7 7L-2.5 2.5M7 7L2.5 2.5"/></svg></div>`);
    this.hitT = -1;
    this.dial = el(`<div id="dial"><svg viewBox="-30 -30 60 60">
      <path class="view" d="M0 0L-9 -27A28 28 0 0 1 9 -27Z"/>
      <g class="hull"><path class="body" d="M-8 -10L-5 -14H5L8 -10V13H-8Z"/><path class="tl" d="M-8 -9v20"/><path class="tr" d="M8 -9v20"/><path class="en" d="M-4.5 -10.5H4.5"/><path class="fi" d="M-5 10.5H5"/></g>
      <g class="turret"><circle r="5.5"/><path d="M0 -5v-17"/></g></svg></div>`);
    this.bar = el(`<div id="tankBar"><i class="was"></i><i class="now"></i>${[["vehicle", 0, 4], ["people", 4, 7]].map(([c, a, b]) => `<div class="${c}">${Object.entries(PART).slice(a, b).map(([k, d]) => `<svg class="${k}" viewBox="0 0 24 24"><path d="${d}"/></svg>`).join("")}</div>`).join("")}</div>`);
    this.barNow = this.bar.querySelector(".now"); this.barWas = this.bar.querySelector(".was"); this.partI = Object.keys(PART).map((k) => [k, this.bar.querySelector("svg." + k)]);
    this.hullG = this.dial.querySelector(".hull"); this.turG = this.dial.querySelector(".turret");
    // Trophy: nothing on the screen until something locks on to the tank; then an alert that is itself the button
    // (Gal 2026-12-23). It takes the turret marker's place for those seconds. The button is on the right, by the thumb;
    // the arrow on the left shows where the threat is (Gal 2026-12-29).
    this.alert = el(`<button id="trophyAlert" dir="rtl" aria-label="מעיל רוח"><em class="act">${ICONS.trophy}</em>
      <span><b></b><i></i></span><svg class="where" viewBox="-30 -30 60 60"><path d="M0 -27L20 23L0 12L-20 23Z"/></svg></button>`);
    this.alertT = this.alert.querySelector("b"); this.alertS = this.alert.querySelector("i"); this.where = this.alert.querySelector(".where path");
    // icons and counters on the phone buttons
    this.btn = {};
    for (const [id, icon] of [["btnFire", "shell"], ["btnMg", "mg"], ["btnSmoke", "smoke"], ["btnMortar", "mortar"], ["btnSpin", "spin"]]) {
      const b = document.getElementById(id);
      b.innerHTML = `<svg class="rl" viewBox="0 0 56 56"><circle cx="28" cy="28" r="25"/></svg>${ICONS[icon]}<span class="n"></span>`;
      b.querySelector(".rl circle").style.strokeDasharray = `${RING} ${RING}`;
      this.btn[id] = { el: b, n: b.querySelector(".n"), rl: b.querySelector(".rl circle") };
    }
    this.status = document.getElementById("gunStatus"); // computer only: ammo counts (phones show them on the buttons)
    this.last = {};
  }

  hitMark(big) {
    this.hitT = performance.now(); this.hitBig = big;
    this.hit.classList.remove("pop"); void this.hit.offsetWidth; this.hit.classList.add("pop"); // restart the pop on every hit
    this.hit.classList.toggle("big", !!big);
  }

  _set(key, node, prop, value) { // touch the page only when something changed
    if (this.last[key] === value) return;
    this.last[key] = value; node[prop] = value;
  }

  // view, gun: screen points {x, y} or null; hullRel / turretRel: angles (radians) relative to the camera view
  update({ smoke, view, gun, range, weapons: w, hullRel, turretRel, aimAngles, mortar, trophy, threat, slowed, spin, hull, inside }) {
    const show = (node, p) => {
      node.style.opacity = p ? 1 : 0;
      if (p) node.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    };
    const away = mortar.aiming || spin.active; // the gun's sight steps aside for the mortar's circle, and while the turret spins
    show(this.aim, away ? null : view); show(this.gun, away ? null : gun);
    const hp = gun || view;
    if (performance.now() - this.hitT < 700 && hp) this.hit.style.transform = `translate(${hp.x.toFixed(1)}px, ${hp.y.toFixed(1)}px)`;
    // Blur from how fast each sight sweeps across the world (the view sight stays mid-screen while the world
    // slides under it, so screen movement can't tell): turning = sideways smear, raising/lowering = up/down smear.
    const now = performance.now(), dt = Math.max(1, now - this.lastT) / 1000; this.lastT = now;
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    [[aimAngles?.view, 1], [aimAngles?.gun, 1.6]].forEach(([a, gain], i) => {
      const b = this.blurs[i];
      const ry = a && b.prev ? Math.abs(wrap(a.yaw - b.prev.yaw)) / dt : 0, rp = a && b.prev ? Math.abs(a.pitch - b.prev.pitch) / dt : 0;
      b.prev = a ? { yaw: a.yaw, pitch: a.pitch } : null;
      // rad/s: a calm aim stays sharp; a fast sweep smears a little (Gal: "טיפה")
      const tx = Math.min(3.5, Math.max(0, (ry * gain - 0.45) * 2.2)), ty = Math.min(3.5, Math.max(0, (rp * gain - 0.25) * 4));
      const k = Math.min(1, dt * 12); // quick to appear, quick to settle, no flicker
      b.bx += (tx - b.bx) * k; b.by += (ty - b.by) * k;
      const sd = `${(Math.round(b.bx * 5) / 5).toFixed(1)} ${(Math.round(b.by * 5) / 5).toFixed(1)}`;
      const on = sd !== "0.0 0.0" && !inside;
      if (on && sd !== b.sd) { b.sd = sd; b.fe.setAttribute("stdDeviation", sd); }
      if (on !== !!b.on) { b.on = on; const g = (i ? this.gun : this.aim).querySelector("g"); if (on) g.setAttribute("filter", `url(#${b.id})`); else g.removeAttribute("filter"); }
    });
    const locked = view && gun && Math.hypot(view.x - gun.x, view.y - gun.y) < 7;
    this.aim.classList.toggle("lock", !!locked); this.gun.classList.toggle("lock", !!locked);

    // main gun: 0 = just fired, 1 = loaded
    const loading = w.ready === 0 ? (w.stowed > 0 ? 1 - w.refill / 14 : 0) : w.reload > 0 ? 1 - w.reload / 4.5 : 1;
    const ready = w.canFire();
    this.arc.style.strokeDashoffset = (40 * (1 - loading)).toFixed(1); // reload bar under the sight
    this.aim.classList.toggle("loading", !ready);
    const txt = ready && range ? `${range} מ׳` : ""; // no words while loading: the bar under the sight shows it
    this._set("lbl", this.lbl, "textContent", txt);

    const f = this.btn.btnFire, m = this.btn.btnMg, s = this.btn.btnSmoke;
    // loading = the button goes empty, then fills back up from the bottom in its normal colour (Gal 2026-12-21)
    const fill = (b, wait, k) => { b.el.classList.toggle("wait", wait); const v = wait ? Math.max(0, Math.min(1, k)).toFixed(2) : "1"; if (this.last["fill" + b.el.id] !== v) { this.last["fill" + b.el.id] = v; b.el.style.setProperty("--fill", v); } };
    fill(f, !ready, loading);
    // cooling down, or a new belt going in: whichever takes longer
    fill(m, w.mgOverheat || !w.belt, Math.min(w.mgOverheat ? 1 - w.mgHeat : 1, w.belt ? 1 : w.beltSwap > 0 ? 1 - w.beltSwap / MG_BELT_SWAP : 0));
    const smokeWait = w.smoke <= 0 || w.smokeCooldown > 0;
    fill(s, smokeWait, w.smoke > 0 ? 1 - w.smokeCooldown / 3 : 0);
    // ready to fire, and small beside it what is stowed (nothing there = no second number)
    const count = (now, more) => `${now}${more ? `<small>+${more}</small>` : ""}`;
    this._set("nf", f.n, "innerHTML", count(w.ready, w.stowed));
    this._set("nm", m.n, "innerHTML", count(w.belt, w.mgStowed)); // left in the belt + in spare belts
    this._set("ns", s.n, "textContent", String(w.smoke));

    // mortar: hidden until it has been unlocked
    const o = this.btn.btnMortar;
    if (this.last.mu !== mortar.unlocked) { this.last.mu = mortar.unlocked; o.el.classList.toggle("locked", !mortar.unlocked); }
    fill(o, mortar.reload > 0 || !mortar.bombs, mortar.bombs ? 1 - mortar.reload / MORTAR_RELOAD : 0);
    this._set("no", o.n, "textContent", String(mortar.bombs));
    if (this.last.su !== spin.unlocked) { // the turret spin too; its lesson lights it up when the first small spiders come (spinlesson.js)
      this.last.su = spin.unlocked; document.body.classList.toggle("noSpin", !spin.unlocked);
    }
    fill(this.btn.btnSpin, !spin.ready, spin.loading);
    const al = !trophy.alert ? "" : trophy.armed ? "armed" : trophy.charges ? "lock" : "empty";
    if (this.last.al !== al) {
      this.last.al = al; this.alert.className = al; document.body.classList.toggle("alert", !!al);
      const [t, u] = { lock: ["נעילה!", document.body.classList.contains("touch") ? "הפעל מעיל רוח" : "T: הפעל מעיל רוח"], armed: ["מעיל רוח", "מיירט"], empty: ["נעילה!", "צודד ליורה"] }[al] || ["", ""];
      if (al) { this.alertT.textContent = t; this.alertS.textContent = u; }
    }
    if (al && threat !== null) { const th = (threat * 180 / Math.PI).toFixed(0); if (this.last.th !== th) { this.last.th = th; this.where.setAttribute("transform", `rotate(${th})`); } }
    if (this.last.sl !== slowed) { this.last.sl = slowed; this.turG.classList.toggle("slow", slowed); }

    // the marker shows the tank's own state: paler to red as it takes hits, and the part that is out of order
    if (hull) {
      const hs = hull.lost ? "h4" : hull.strength > 75 ? "" : hull.strength > 50 ? "h1" : hull.strength > 25 ? "h2" : "h3", p = hull.parts, cls = [hs, p.track && (hull.pull > 0 ? "tl" : "tr"), p.engine && "en", p.fire && "fi", p.gun && "gu"].filter(Boolean).join(" ");
      if (this.last.hc !== cls) { this.last.hc = cls; this.dial.className = cls; }
      const left = Math.ceil(hull.strength); if (this.last.hp !== left) { // what was just lost stays bright for a moment, then runs out
        const drop = left < (this.last.hp ?? 100) - 1; this.last.hp = left; this.barNow.style.transform = this.barWas.style.transform = `scaleX(${left / 100})`; if (drop) { this.bar.classList.remove("hit"); void this.bar.offsetWidth; this.bar.classList.add("hit"); }
      }
      if (this.last.mend !== hull.mending) { this.last.mend = hull.mending; this.bar.classList.toggle("mend", hull.mending); } // being put right, in cover
      if (this.last.hb !== hs) { this.bar.classList.remove(this.last.hb || "h0"); this.bar.classList.add(hs || "h0"); this.last.hb = hs; }
      for (const [k, n] of this.partI) this._set("p" + k, n.style, "color", k === "sight" ? (hull.sights >= 3 ? "#ff5a3c" : hull.sights ? "#ffb35c" : "") : p[k] ? "#ff5a3c" : hull.worn[k] ? "#ffb35c" : "");
      if (this.last.si !== hull.sights) { this.last.si = hull.sights; document.body.classList.toggle("sightBroken", hull.sights >= 3); }
    }
    this.hullG.setAttribute("transform", `rotate(${(hullRel * 180 / Math.PI).toFixed(1)})`);
    this.turG.setAttribute("transform", `rotate(${(turretRel * 180 / Math.PI).toFixed(1)})`);
    const stat = (now, more) => `<bdi dir="ltr">${now}${more ? ` +${more}` : ""}</bdi>`;
    this._set("st", this.status, "innerHTML", !met("btnFire") ? "" : `<b>120</b> ${stat(w.ready, w.stowed)}${!met("btnMg") ? "" : ` · <b>מקלע</b> ${stat(w.belt, w.mgStowed)}${w.beltSwap > 0 ? " (שרשור נטען)" : w.mgOverheat ? " (מתקרר)" : w.mgHeat > 0 ? ` (חום ${Math.round(w.mgHeat * 100)}%)` : ""}`}${smoke ? ` · <b>עשן</b> ${w.smoke}` : ""}${mortar.unlocked && met("btnMortar") ? ` · <b>מרגמה</b> ${mortar.bombs}${mortar.bombs && mortar.reload > 0 ? " (נטענת)" : ""}` : ""}`);
  }
}
