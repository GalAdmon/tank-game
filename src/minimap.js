// The map in the top left corner (Gal 2026-12-28): a square picture of the ground from above, like the live feed of a drone, with
// the tank always near its middle and the enemies on it in red. It says roughly where things are around the tank, no more.
//
// Symbols: the ones armies really use, NATO APP-6 / MIL-STD-2525: a red diamond is "enemy", and the sign inside says what kind.
// Crossed lines are infantry (once the crossed belts on a soldier's chest), an oval is armour (a tank's track), and there are
// signs for an armoured personnel carrier and a truck. Drawn after milsymbol (MIT), with thicker lines, as they are tiny here.
// A diamond with nothing in it: an enemy no army has a sign for, that is, the giant spider.
//
// North stays up and the tank turns on the map: a map that turns loses the player where they came from and where they went (Gal).
// The tank stands a little back from the middle, away from where its hull points: what is ahead is worth more than what is behind
// (Gal). When it turns, its spot glides over, so the map does not jump.
//
// A tap anywhere on it folds it into a round button in its corner, and a tap on that opens it again (Gal). Key N on a computer.
//
// It is a projection on the view and not a thing in the world: whites and greys, see-through like the rest of the display (Gal).
//
// An enemy is marked when he fires, when the player fires at him on purpose, hit or miss, or when the player has kept the sight on
// him for two seconds, in any view (Gal 2027-01-02): sweeping the sight over the ground, or a burst that happens to pass by, marks nobody.
// The mark follows him where he really is and stays long enough to be of use. Whoever the player has found before the ambush opens
// stays marked until it does: that is what scanning ahead is good for.
//
// While the mortar is aimed its circle is on the map too, the size of the tank there (Gal 2026-12-31): from behind cover or smoke
// the arc over the sand is hard to judge, and the map shows the circle and the enemies who fired side by side. The mortar reaches
// further than the map, so the map slides over as far as it takes to keep the circle on it.
//
// It comes up as the tank first drives off to leave its compound, like an old television finding a channel (Gal 2027-01-01): snow,
// then the picture rolling past and torn sideways, then it locks. Clear well before the ramps, so the player sees the systems come up.
import { Vector3 } from "./babylon.js";
import { ICONS } from "./icons.js";
import { smokeBetween } from "./spider.js";
import { extraHeight } from "./berms.js";
import { ditchHeight } from "./ambushland.js";
import { land, roadU, toWorld, ROAD } from "./ambushland.js";

// ---- numbers to play with ----
const REACH = 130;      // m from the middle to the edge: the sand heaps and most of an ambush fit in, and a team is still a few fingers wide
const BACK = 0.12;      // how far back from the middle the tank stands, in parts of the map: about 155 m ahead and 95 m behind
const GLIDE = 0.7;      // s: how slowly that spot moves over when the tank turns
const RATE = 15;        // times a second it is drawn
const ICON = 8.2;       // px, half a symbol
const JOIN = 9;         // px: the same kind closer together than this share one symbol
const KEEP = 15, FADE = 1.5; // s a mark stays after the last shot or look (5 was gone before it could be used: Gal 2027-01-02), and how much of that it spends fading
const LOOK = 2, NEAR = 1.5, NEARER = 0.01, EYES = 340; // s the sight has to rest on him; m beside him that still count, and for each m further off; m, no further than this
const DUCK = 4, LOSE = 6; // s his hiding place still counts after he was last seen: they only put their heads up for a moment. s without the sight on him until the count starts again
const MEANT = 0.3;      // s the sight was on him before machine-gun rounds count as meant for him
const ON = 2.2, WIDE = 0.02; // the shot was meant for him: this close to the line of fire (m), and further off a little more (m for each m)
const RING = 7, IN = 11, PAN = 0.12; // px, the mortar's circle; how near the edge it may come; s, how fast the map slides after it
const SNOW = 1.3, ROLL = 3.6, TUNED = 4.8; // s from driving off: only snow until, the picture rolls by until, sharp from
const GREEN = "#7dff9a", RED = "#f0200c", LINE = "#fffaf0", DARK = "#2a0a06"; // the red of the threat arrow

const SIGNS = {
  men: "M-4.6 -4.6L4.6 4.6M4.6 -4.6L-4.6 4.6",
  tank: "M-2.6 -2.6H2.6A2.6 2.6 0 0 1 2.6 2.6H-2.6A2.6 2.6 0 0 1 -2.6 -2.6Z",
  apc: "M-3.6 4V-2.4L0 -4L3.6 -2.4V4Z",
  truck: "M-3.6 -3.6V3.6H3.6V-3.6Q0 -1.2 -3.6 -3.6Z",
  beast: "",
};
const PX = 1.5;         // points per metre of the picture of the ground

export class MiniMap {
  constructor(game) {
    this.game = game; this.found = new Set(); /* found by the player before the ambush has opened */ this.looks = new Map(); /* enemy -> { s: how long the sight has been on him, at: when last, seen: when he last showed himself } */ this.known = new Map(); /* enemy -> when he, or the player at him, last fired */ this.suspect = null; /* {x, z}: something suspicious קרני has marked (story.js) */ this.boot = null; /* s since it was switched on; null: not yet */ this.due = this.t = this.mg = this.sx = this.sy = 0; this.shown = this.folded = false;
    const c = this.canvas = document.createElement("canvas"); c.id = "miniMap"; c.setAttribute("aria-hidden", "true"); document.body.appendChild(c);
    this.ctx = c.getContext("2d"); this.ground = null;
    const b = this.button = document.createElement("button"); b.id = "btnMap"; b.setAttribute("aria-label", "מפה"); b.innerHTML = ICONS.map; document.body.appendChild(b);
    for (const el of [c, b]) el.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); this.fold(el === c); });
    addEventListener("keydown", (e) => { if (e.code === "KeyN" && !e.repeat && this.shown) this.fold(!this.folded); });
    this.icons = {}; for (const k in SIGNS) this.icons[k] = null;
    addEventListener("resize", () => (this.size = 0));
  }
  clear() { this.known.clear(); this.found.clear(); this.looks.clear(); }
  get marks() { for (const u of this.known.keys()) if (this.game.soldiers?.list.includes(u)) return true; return false; } // is there a soldier on it?
  restart() { this.boot = null; } // the tank is back in its compound, as at the start
  fold(on) { this.folded = on; this.due = 0; this._show(); this.game.sound?.menu?.(); }
  _show() { this.canvas.classList.toggle("on", this.shown && !this.folded); this.button.classList.toggle("on", this.shown && this.folded); }
  get box() { return this.shown ? (this.folded ? this.button : this.canvas) : null; } // what is on the screen now: markers keep off it

  // ---------- the ground from above, from the heights the terrain keeps anyway: slopes lit from the north-west as on every map,
  // thin contour lines, and the bushes as dark dots. Made again when the ground re-centres, a few rows in each frame
  *_paint() {
    const T = this.game.terrain, H = T.heights, m = T.n + 2, ox = T.ox - 2, oz = T.oz - 2, small = this.small ||= Object.assign(document.createElement("canvas"), { width: m, height: m });
    const g = small.getContext("2d"), I = g.createImageData(m, m), D = I.data, B = new Float32Array(m * m);
    for (let j = 0; j < m; j++) { for (let i = 0; i < m; i++) B[j * m + i] = H[j * m + i] + extraHeight(ox + i * 2, oz + j * 2) + ditchHeight(ox + i * 2, oz + j * 2); if (j % 40 === 39) yield; }
    for (let j = 1; j < m - 1; j++) {
      for (let i = 1; i < m - 1; i++) {
        const k = j * m + i, h = B[k], dx = (B[k + 1] - B[k - 1]) / 4, dz = (B[k + m] - B[k - m]) / 4, s = Math.hypot(dx, dz);
        const lit = Math.max(-0.42, Math.min(0.3, (dz - dx) * -1.15)); // north is +z and west is +x: a slope that falls that way is bright
        const f = h / 0.5, off = Math.abs(f - Math.round(f)) * 0.5, line = s > 0.004 ? Math.max(0, 1 - off / (s * 2)) * Math.min(1, 0.09 / s) : 0; // a contour every half metre, one point wide, and none where they would run together
        const grain = ((Math.imul(i * 73 + ox, 374761393) ^ Math.imul(j * 91 + oz, 668265263)) >>> 24) / 255 - 0.5;
        const o = ((m - 1 - j) * m + (m - 1 - i)) * 4; // east (-x) is on the right
        const v = 0.36 + 0.03 * h + lit * 1.35 + 0.05 * grain, c = v + (1 - v) * 0.5 * line; // level ground is a grey glass, slopes and lines show on it in white and in black
        D[o] = D[o + 1] = D[o + 2] = 255 * c; D[o + 3] = 255 * Math.min(0.68, 0.22 + 0.8 * Math.abs(lit) + 0.2 * line);
      }
      if (j % 40 === 0) yield;
    }
    g.putImageData(I, 0, 0);
    const big = Object.assign(this.spare || document.createElement("canvas"), { width: m * 2 * PX, height: m * 2 * PX }), b = big.getContext("2d");
    b.imageSmoothingQuality = "high"; b.drawImage(small, 0, 0, big.width, big.height);
    const G = { canvas: big, x1: ox + (m - 0.5) * 2, z1: oz + (m - 0.5) * 2 }, at = (x, z) => [(G.x1 - x) * PX, (G.z1 - z) * PX];
    const S = this.game.site;
    if (land.on) { // the road to the ambush
      b.strokeStyle = "rgba(255,255,255,.4)"; b.lineWidth = 1.6; b.lineJoin = "round";
      for (const e of [-1, 1]) { b.beginPath(); for (let v = ROAD.v0; v <= ROAD.v1; v += 6) { const p = toWorld(roadU(v) + e, v); b.lineTo(...at(p.x, p.z)); } b.stroke(); }
    }
    const P = this.game.bushes, n = P?.mesh.thinInstanceCount || 0; b.fillStyle = "rgba(20,20,20,.4)";
    for (let i = 0; i < n; i++) { const [x, y] = at(P.buf[i * 16 + 12], P.buf[i * 16 + 14]); b.fillRect(x - 0.9, y - 0.9, 1.8, 1.8); }
    if (S?.on) { b.fillStyle = "rgba(255,255,255,.6)"; for (const q of S.things) { const [x, y] = at(q.x, q.z), r = q.what === "car" ? 3 : 1.6; b.fillRect(x - r, y - r, r * 2, r * 2); } }
    this.spare = this.ground?.canvas || null; this.ground = G;
  }
  _refresh() {
    if (this.job) { if (this.job.next().done) this.job = null; return; }
    const T = this.game.terrain; if (T.job || T.changed) return;
    if (this.from !== T.heights) { this.from = T.heights; this.job = this._paint(); }
  }

  // ---------- who is marked
  // everyone there is: f(who, kind, x, y, z)
  _each(f) {
    const G = this.game, S = G.soldiers, R = G.range, T = G.thief, W = G.spider;
    for (const u of S?.list || []) if (!u.down) f(u, "men", u.x, u.y + (S.low(u) ? 0.7 : 1.1), u.z);
    if (R && !R.gone) for (const h of R._all()) if (!h.hit) { const p = h.pos || h; f(h, h.kind === "armor" ? "apc" : h.kind === "soft" ? "truck" : "men", p.x, p.y + 0.9, p.z); }
    if (T?.alive) f(T, "truck", T.pos.x, T.pos.y + 0.9, T.pos.z);
    if (W?.visible && !["dying", "dead", "wait"].includes(W.mode)) f(W, "beast", W.pos.x, W.root.position.y, W.pos.z);
    for (const b of G.brood?.list || []) if (!["dead", "flat", "dig", "on"].includes(b.mode)) f(b, "small", b.p.x, b.p.y + 0.3, b.p.z);
  }
  // is there a clear line from the tank to him?
  _sees(x, y, z) {
    const G = this.game, st = G.state, d = Math.hypot(x - st.pos.x, z - st.pos.z), eye = st.y + 2.6; if (smokeBetween(G.weapons, st.pos, { x, y, z })) return false;
    if (G.slalom?.rows.some((r) => r.hitTest(new Vector3(st.pos.x, eye, st.pos.z), new Vector3(x, y, z)))) return false;
    if (G.site?.on) return G.site.los(st.pos.x, eye, st.pos.z, x, y, z);
    for (let m = 6; m < d - 3; m += 4) { const f = m / d; if (G.terrain.heightAt(st.pos.x + (x - st.pos.x) * f, st.pos.z + (z - st.pos.z) * f) > eye + (y - eye) * f) return false; }
    return true;
  }
  // every frame: has the player just fired the cannon or the machine gun? Then whoever was in plain sight under the gun is marked
  _shot() {
    const W = this.game.weapons, shell = this.charging && !W.charge, fired = shell || W.mgCount > this.mg; this.charging = !!W.charge; this.mg = W.mgCount; if (!fired) return;
    const o = W._gunWorld(W.coax), d = W._gunDir(), L = Math.hypot(d.x, d.z) || 1;
    this._each((who, kind, x, y, z) => {
      if (!shell && !((this.looks.get(who)?.s || 0) >= MEANT)) return;
      const dx = x - o.x, dz = z - o.z, t = (dx * d.x + dz * d.z) / L, wide = ON + WIDE * t + (kind === "beast" ? 3 : 0);
      if (t > 2 && Math.abs(dx * d.z - dz * d.x) / L < wide && Math.abs(o.y + (d.y / L) * t - y) < wide + 0.5 && this._sees(x, y + 0.5, z)) this.known.set(who, this.t);
    });
  }
  _look() { // the ones who are firing
    const G = this.game; for (const u of G.soldiers?.list || []) if (!u.down && u.clip === "shoot") this.known.set(u, this.t);
    for (const m of G.ambush?.men || []) if (m.serve > 0 && !m.u.down) this.known.set(m.u, this.t); // the mortar crew
    this._rest(); for (const [k, t] of this.known) if (this.t - t > KEEP) this.known.delete(k);
  }

  // the ones the player keeps the sight on
  _rest() {
    const G = this.game, A = G.ambush, F = this.found, W = G.weapons, now = this.t, dt = Math.min(0.2, now - (this.rested ?? now)); this.rested = now;
    const o = W._gunWorld(W.coax).clone(), d = W._gunDir(), L = Math.hypot(d.x, d.z) || 1, before = A?.phase === "set", there = new Set();
    this._each((who, kind, x, y, z) => {
      there.add(who); const dx = x - o.x, dz = z - o.z, t = (dx * d.x + dz * d.z) / L, wide = NEAR + NEARER * t + (kind === "beast" ? 2 : 0);
      if (t < 2 || t > EYES || Math.abs(dx * d.z - dz * d.x) / L > wide || Math.abs(o.y + (d.y / L) * t - y) > wide + 1) return;
      const k = this.looks.get(who) || { s: 0, at: now, seen: -99 }; if (!(kind === "men" && G.soldiers.low(who)) && this._sees(x, y + 0.5, z)) k.seen = now;
      if (now - k.seen > DUCK) return; if (now - k.at > LOSE) k.s = 0; k.s += dt; k.at = now; this.looks.set(who, k);
      if (k.s >= LOOK) { this.known.set(who, now); if (before && A.men.some((m) => m.u === who)) F.add(who); }
    });
    for (const k of this.looks.keys()) if (!there.has(k) || now - this.looks.get(k).at > LOSE) this.looks.delete(k);
    if (!before) F.clear(); for (const u of F) if (u.down) F.delete(u); else this.known.set(u, now);
  }

  // ---------- drawing
  _icon(kind) { // each symbol is drawn once
    const S = Math.ceil(ICON * 2 * this.k) + 2, c = Object.assign(document.createElement("canvas"), { width: S, height: S }), g = c.getContext("2d");
    g.translate(S / 2, S / 2); g.scale(this.k * ICON / 10, this.k * ICON / 10); g.lineJoin = "round";
    const d = new Path2D("M0 -9.3L9.3 0L0 9.3L-9.3 0Z"), p = new Path2D(SIGNS[kind]);
    g.fillStyle = RED; g.fill(d); g.strokeStyle = DARK; g.lineWidth = 1.2; g.stroke(d);
    g.strokeStyle = LINE; g.lineWidth = 1.8; if (kind === "tank") { g.fillStyle = LINE; g.fill(p); } g.stroke(p); return c;
  }
  _fit() {
    const c = this.canvas; if (!c.offsetWidth) return false; // (its own size, whatever the folding does to it on the screen)
    this.size = c.offsetWidth; this.tall = c.offsetHeight; this.k = Math.min(3, devicePixelRatio || 1); c.width = Math.round(this.size * this.k); c.height = Math.round(this.tall * this.k);
    for (const k in SIGNS) this.icons[k] = this._icon(k); return true;
  }
  _draw(yaw) {
    if (!this.size && !this._fit()) return;
    const G = this.game, st = G.state, g = this.ctx, S = this.size, T = this.tall, k = S / 2 / REACH, px = st.pos.x, pz = st.pos.z;
    const aim = G.mortar?.aiming ? G.mortar.spot : null, f = 1 - Math.exp(-(this.t - (this.drawn ?? this.t)) / PAN); this.drawn = this.t;
    let mx = S * (0.5 + BACK * this.bx), my = T * (0.5 + BACK * this.by); // mx, my: the tank's spot
    const over = (v, size) => Math.max(IN, Math.min(size - IN, v)) - v; // how far the circle is off the map
    this.sx += ((aim ? over(mx - (aim.at.x - px) * k, S) : 0) - this.sx) * f; this.sy += ((aim ? over(my - (aim.at.z - pz) * k, T) : 0) - this.sy) * f; mx += this.sx; my += this.sy;
    const at = (x, z) => [mx - (x - px) * k, my - (z - pz) * k];
    g.setTransform(this.k, 0, 0, this.k, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, S, T); const M = this.ground;
    if (M) g.drawImage(M.canvas, (M.x1 - px - mx / k) * PX, (M.z1 - pz - my / k) * PX, S / k * PX, T / k * PX, 0, 0, S, T);
    if (G.site?.on) { // walls, as long as they stand
      g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 1.3; g.beginPath(); for (const p of G.site.panels) if (p.up) { g.moveTo(...at(p.ax, p.az)); g.lineTo(...at(p.bx, p.bz)); } g.stroke();
    }
    // what the camera sees, and the tank: its hull, and its gun
    g.save(); g.translate(mx, my); g.save(); g.rotate(-yaw); const L = S / 2;
    const e = g.createLinearGradient(0, 0, 0, -L); e.addColorStop(0, "rgba(255,250,235,.26)"); e.addColorStop(1, "rgba(255,250,235,0)"); g.fillStyle = e; g.beginPath(); g.moveTo(0, 0); g.lineTo(-L * 0.75, -L); g.lineTo(L * 0.75, -L); g.fill(); g.restore();
    // thin lines round a dark glass, like the marker at the bottom of the screen
    g.lineJoin = g.lineCap = "round"; g.strokeStyle = LINE; g.fillStyle = "rgba(20,16,10,.55)"; g.rotate(-st.heading); g.lineWidth = 0.8; g.beginPath(); g.moveTo(-4.2, -4.8); g.lineTo(-2.4, -7.4); g.lineTo(2.4, -7.4); g.lineTo(4.2, -4.8); g.lineTo(4.2, 6.6); g.lineTo(-4.2, 6.6); g.closePath(); g.fill(); g.stroke();
    g.rotate(-st.turretYaw); g.beginPath(); g.arc(0, 0, 2.2, 0, 7); g.moveTo(0, -2.2); g.lineTo(0, -13); g.stroke(); g.restore();
    // enemies, where they are now. Close ones of a kind share a symbol, and those off the map wait at its edge, smaller
    const list = [];
    if (this.known.size) this._each((who, kind, wx, wy, wz) => {
      const since = this.known.get(who); if (since === undefined) return;
      let [x, y] = at(wx, wz); const r = Math.max((x - mx) / (S - mx - ICON), (mx - x) / (mx - ICON), (y - my) / (T - my - ICON), (my - y) / (my - ICON)), out = r > 1; if (out) { x = mx + (x - mx) / r; y = my + (y - my) / r; }
      const a = Math.max(0, Math.min(1, (KEEP - this.t + since) / FADE));
      if (kind === "small") { if (!out) { g.globalAlpha = a; g.fillStyle = RED; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); } return; } // small spiders: dots
      const o = list.find((q) => q.kind === kind && q.out === out && Math.hypot(q.x - x, q.y - y) < JOIN);
      if (o) { o.x += (x - o.x) / ++o.n; o.y += (y - o.y) / o.n; o.a = Math.max(o.a, a); } else list.push({ kind, x, y, out, a, n: 1 });
    });
    const w = this.icons.men.width / this.k; for (const o of list) { const z = o.out ? w * 0.72 : w; g.globalAlpha = o.a; g.drawImage(this.icons[o.kind], o.x - z / 2, o.y - z / 2, z, z); }
    if (this.suspect) { // a question mark in a ring, in the green of the arrow over the thing itself: nobody knows yet what it is, so no enemy's red
      let [x, y] = at(this.suspect.x, this.suspect.z); const r = Math.max(1, (x - mx) / (S - mx - IN), (mx - x) / (mx - IN), (y - my) / (T - my - IN), (my - y) / (my - IN)); x = mx + (x - mx) / r; y = my + (y - my) / r;
      g.globalAlpha = 1; g.beginPath(); g.arc(x, y, 7.5, 0, 7); g.fillStyle = "rgba(10,20,12,.7)"; g.fill(); g.strokeStyle = GREEN; g.lineWidth = 1.4; g.stroke(); g.fillStyle = GREEN; g.font = "700 11px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("?", x, y + 0.5);
    }
    if (aim) { // the mortar's circle; only while it is aimed: left there until the bomb landed, it looked like a bug (Gal 2027-01-01)
      const [x, y] = at(aim.at.x, aim.at.z), q = RING; g.globalAlpha = 1; g.beginPath(); g.arc(x, y, q, 0, 7); g.moveTo(x + 0.9, y); g.arc(x, y, 0.9, 0, 7);
      for (const [c, w] of [["rgba(10,20,12,.6)", 2.8], [GREEN, 1.3]]) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
    }
  }

  // an old television finding its channel, over the finished picture: the picture slides down past a dark bar (no vertical hold
  // yet), its lines are pulled sideways (no horizontal hold yet), and snow lies over it, less and less
  _tune() {
    const t = this.boot, g = this.ctx, c = this.canvas, W = c.width, H = c.height, R = Math.random, c01 = (v) => Math.max(0, Math.min(1, v));
    if (!this.snow) { // one sheet of snow, laid down somewhere else each time
      const s = this.snow = Object.assign(document.createElement("canvas"), { width: 256, height: 256 }), q = s.getContext("2d"), I = q.createImageData(256, 256);
      for (let i = 0; i < I.data.length; i += 4) { const v = R(); I.data[i] = I.data[i + 1] = I.data[i + 2] = 40 + 205 * v * v; I.data[i + 3] = 235; }
      q.putImageData(I, 0, 0); this.copy = document.createElement("canvas");
    }
    const k = this.copy; if (k.width !== W || k.height !== H) { k.width = W; k.height = H; } const q = k.getContext("2d"); q.clearRect(0, 0, W, H); q.drawImage(c, 0, 0);
    const seen = c01((t - SNOW) / 0.9), left = c01((ROLL - t) / (ROLL - SNOW)), loose = c01((TUNED - t) / (TUNED - SNOW)) ** 1.5; // how much of the picture there is, how far it still has to roll, how loose its lines are
    const roll = H * ((2.6 * left * left) % 1), bar = H * 0.07, step = Math.max(2, Math.round(H / 64)), wave = R() * 6.3;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.globalAlpha = seen;
    for (let y = 0; y < H; y += step) {
      const from = (y - roll + H) % H, h = Math.min(step, H - y, H - from), pull = W * loose * (0.16 * Math.sin(y / H * 5 + t * 3) + 0.05 * Math.sin(y / H * 31 + wave) + (R() < 0.12 ? 0.3 * (R() - 0.5) : 0));
      if (h >= 1) g.drawImage(k, 0, from, W, h, pull, y, W, h);
    }
    if (left > 0) { g.fillStyle = "rgba(12,12,12,.7)"; g.fillRect(0, roll - bar / 2, W, bar); }
    // snow: all of it at first, then thinning out, with a last gust as the picture locks
    g.globalAlpha = c01(0.8 - 0.62 * seen * (1 - 0.4 * loose) - 0.35 * c01((t - ROLL) / (TUNED - ROLL)) + (Math.abs(t - ROLL) < 0.12 ? 0.25 : 0)); const z = this.k * 1.1, n = 256 * z;
    g.imageSmoothingEnabled = false; for (let y = -R() * n; y < H; y += n) for (let x = -R() * n; x < W; x += n) g.drawImage(this.snow, x, y, n, n); g.imageSmoothingEnabled = true; g.globalAlpha = 1;
  }

  // yaw: where the camera looks. off: hidden now. early: the tank is still in its compound, where the map comes up only once it drives
  update(dt, yaw, off, early) {
    this.t += dt; this._refresh();
    if (this.boot === null && !off) { if (!early) this.boot = TUNED; else if (Math.abs(this.game.state.speed) > 0.4) this.boot = 0; } // (straight into the field, or from a saved stage: it has been on for long)
    if (this.boot === null) off = true; else if (!off && this.boot < TUNED) this.boot += dt;
    const h = this.game.state.heading, f = this.bx === undefined ? 1 : 1 - Math.exp(-dt / GLIDE), sx = Math.sin(h), sy = Math.cos(h); this.bx = (this.bx ?? 0) + (sx - (this.bx ?? 0)) * f; this.by = (this.by ?? 0) + (sy - (this.by ?? 0)) * f;
    this._shot(); if (off === this.shown) { this.shown = !off; this._show(); }
    if ((this.due -= dt) > 0 && !this.game.mortar?.aiming) return; // (every frame while the mortar is aimed: the circle must keep up with the finger)
    this.due = Math.min(1 / RATE, Math.max(0, this.due + 1 / RATE)); // (never more than one turn ahead: drawing every frame used to pile up, and the map then froze for as long as the mortar had been aimed)
    this._look(); if (!off && !this.folded) { this._draw(yaw); if (this.boot < TUNED && this.size) this._tune(); }
  }
}
