// Ammunition out in the desert (Gal 2026-12-25), two kinds:
//   drop: a stack left for the tank, strapped and orderly. Fills everything up to a full load
//   loot: crates somebody left behind, opened, tipped over and half sunk in the sand. Gives only what is still in them
// Both are simply there, lying on the sand (Gal 2026-12-29; before that the stack came down by parachute). They are put
// down where the player is not looking, so nothing ever pops into view.
// The first one is there as soon as the practice on the range is over; the spiders wait until it has been collected (or
// the tank has driven well away from it). After that, when ammunition runs low, more turns up out in the dust.
// To collect: drive up to it. The crew loads one kind after the other, and each kind has its own crates in the pile,
// which go as they are loaded: long wooden crates = shells, small green crates = mortar bombs, steel cans = machine-gun
// rounds, fibre tubes = smoke grenades.
// One mesh for the whole pile and one for its shadow (draw calls are tight), parts moved by rewriting their own vertices.
import { Texture, Mesh, VertexData, VertexBuffer, StandardMaterial, MaterialPluginBase, Color3, Vector3, Matrix } from "./babylon.js";
import { openModel } from "./files.js";
import dropUrl from "./assets/supply-drop.glb?url";
import lootUrl from "./assets/supply-loot.glb?url";
import picUrl from "./assets/supply.webp?url";
import { Posed, Patch } from "./debris.js";
import { sunDirection } from "./lighting.js";
import { inCompound, extraHeight } from "./berms.js";
import { FULL } from "./weapons.js";

// ---- numbers to play with ----
const LOOT = { shells: 6, mg: 200, mortar: 3, smoke: 1 };  // what is left in an abandoned pile
const LOW = { shells: 4, mg: 100 };                       // this little left of either: something turns up
const DROP_EVERY = 3;                                     // later on, every third one is a full stack, the others are leftovers
const FIRST_AT = 95, LATER_AT = 225;                      // m from the tank. Later ones start out hidden by the dust
const REACH = 12;                                         // m: close enough to load
const WAIT_UNSEEN = 10;                                   // s: how long an emptied pile still in view holds back the next one, which takes its place
const SHADE_STEP = 6000;                                  // corners of the shadow worked out per frame: all at once is a visible hitch on a phone
const LAYER = 0.45;                                       // m: height of the layer of shell crates the others stand on
const LEFT_BEHIND = 230;                                  // m: driven this far from the first drop = not interested

const LOADS = [ // in this order. group: its crates in the pile, btn: the button whose number goes up
  { kind: "mg", group: "cans", btn: "btnMg", time: 1.1 }, { kind: "smoke", group: "tubes", btn: "btnSmoke", time: 0.8 },
  { kind: "mortar", group: "bombs", btn: "btnMortar", time: 1.2 }, { kind: "shells", group: "shells", btn: "btnFire", time: 1.8 },
];

// poodra on everything that faces up, worked out from which way it faces, so a tipped crate is dusty on its new top
class SandOnTop extends MaterialPluginBase {
  constructor(m) { super(m, "SandOnTop", 300, { SANDONTOP: false }); this._enable(true); }
  prepareDefines(d) { d.SANDONTOP = true; }
  getClassName() { return "SandOnTop"; }
  getCustomCode(type) {
    return type !== "fragment" ? null : { CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
      #ifdef SANDONTOP
      { float n = 0.5 + 0.25 * sin(vPositionW.x * 9.0 + sin(vPositionW.z * 7.0) * 1.7) + 0.25 * sin(vPositionW.z * 13.0 + vPositionW.x * 5.0);
        float up = smoothstep(0.35, 0.95, normalW.y);
        baseColor.rgb = mix(baseColor.rgb, vec3(0.80, 0.72, 0.58), 0.10 + up * (0.28 + 0.34 * n)); }
      #endif` };
  }
}

async function open(scene, url) { // -> { data, groups: { name: { start, count } } }
  const res = await openModel(url, scene);
  const pos = [], nor = [], uv = [], idx = [], groups = {}, v = new Vector3();
  for (const m of res.meshes) {
    const n = m.getTotalVertices(); if (!n) continue;
    const W = m.computeWorldMatrix(true), P = m.getVerticesData(VertexBuffer.PositionKind), N = m.getVerticesData(VertexBuffer.NormalKind), start = pos.length / 3;
    for (let i = 0; i < n * 3; i += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(P[i], P[i + 1], P[i + 2], W, v); pos.push(v.x, v.y, v.z);
      Vector3.TransformNormalFromFloatsToRef(N[i], N[i + 1], N[i + 2], W, v); v.normalize(); nor.push(v.x, v.y, v.z);
    }
    for (const q of m.getVerticesData(VertexBuffer.UVKind)) uv.push(q);
    for (const q of Array.from(m.getIndices()).reverse()) idx.push(q + start); // turned round, like the wrecks (vehicles.js)
    groups[m.name] = { start, count: n };
  }
  for (const m of res.meshes) m.dispose(false, true);
  const data = new VertexData(); data.positions = pos; data.normals = nor; data.uvs = uv; data.indices = idx;
  return { data, groups };
}

export class Supply {
  constructor(scene, terrain, game) {
    Object.assign(this, { scene, terrain, game }); this.site = null; this.pending = false; this.sent = 0; this.quiet = 0;
    this.onSent = []; // called with the site { kind, x, z, first, safe, near, taken, robbed } each time the player is told of one
    const m = this.mat = new StandardMaterial("supply", scene);
    m.specularColor = new Color3(0.07, 0.065, 0.055); m.specularPower = 20; m.emissiveColor = new Color3(0.22, 0.205, 0.17); m.backFaceCulling = false; m.twoSidedLighting = true;
    m.diffuseTexture = new Texture(picUrl, scene, false, false); new SandOnTop(m);
    const s = this.shadeMat = new StandardMaterial("supplyShade", scene);
    s.diffuseColor = s.specularColor = new Color3(0, 0, 0); s.emissiveColor = new Color3(0.2, 0.17, 0.12); s.disableLighting = true; s.alpha = 0.5; s.zOffset = -2; s.backFaceCulling = false;
    s.stencil.enabled = true; s.stencil.func = 517 /* not equal */; s.stencil.funcRef = 2; s.stencil.opStencilDepthPass = 7681 /* replace */; // overlapping parts of a shadow draw once
    this.files = {};
    this.ready = Promise.all([["drop", dropUrl], ["loot", lootUrl]].map(async ([k, u]) => { this.files[k] = this._build(await open(scene, u)); })).catch((e) => { console.error("ammunition crates did not load", e); this.failed = true; });
  }

  // Everything heavy is made once, while loading, and only shown, moved and hidden later: making it in the middle of play stutters
  _build({ data, groups }) {
    const mesh = new Mesh("supply", this.scene); data.applyToMesh(mesh, true); mesh.material = this.mat; mesh.isPickable = false; mesh.receiveShadows = true;
    const shade = new Mesh("supplyShadow", this.scene), d = new VertexData(), out = new Float32Array(data.positions.length); d.positions = out; d.indices = data.indices; d.applyToMesh(shade, true);
    shade.material = this.shadeMat; shade.isPickable = false;
    this.mat.forceCompilation(mesh); this.shadeMat.forceCompilation(shade);
    mesh.setEnabled(false); shade.setEnabled(false);
    return { mesh, posed: new Posed(mesh), shade, out, groups };
  }

  // practice is over: the first drop, close by
  // open: the game only now begins, so it may stand in plain view
  first(text = "מטווח הושלם. נוע לתחמושת", open = false) {
    if (this.sent || this.failed) return;
    this.pending = true; this.sent = 1; this.next = { t: 0, open }; // sent over the next few frames (update): together with the end of practice it was one long one
    this.game.learn?.say(text, 6, 4);
  }
  // the first drop was robbed: another one, close by, that nobody else goes for. Comes by itself once the leftovers are
  // collected, or at once when asked for
  again(text = "תחמושת נוספת. נוע לסימון") {
    if (this.failed) return; this.follow = 0; this._call("drop", 80, text, 4);
  }
  // A pile that waits beyond the ambush from the start (Gal 2027-01-01): it used to turn up when the fight was over, often behind the
  // player. at: places to choose from, null: forget it. Nobody is told of it, and nothing is loaded, until reveal()
  plan(at) { const s = this.site; if (s?.waiting) this._remove(); this.planned = at; }
  _lay() { // once the last one is out of sight, and while the place itself still is
    const o = this.site, p = this.game.state.pos, far = (q) => Math.hypot(q.x - p.x, q.z - p.z); if (this.failed || !this.files.drop || (o && !(o.taken && far(o) > 45 && !this._seen(o.x, o.z)))) return;
    const h = (x, z) => this.terrain.heightAt(x, z), at = this.planned.find((q) => { for (let a = 0; a < 6.2; a += 0.785) if (extraHeight(q.x + Math.cos(a) * 8, q.z + Math.sin(a) * 8) > 0.05) return false; return Math.abs(h(q.x + 2, q.z) - h(q.x - 2, q.z)) < 0.6 && Math.abs(h(q.x, q.z + 2) - h(q.x, q.z - 2)) < 0.6; }) || this.planned[0];
    if (far(at) < 190 && this._seen(at.x, at.z)) return; this.planned = null; this._send("drop", 0, at, null, true);
  }
  // the fight is over and the player is sent there. -> false: there is none, it has to be put down somewhere
  reveal(text) {
    if (this.planned) { const o = this.site; if (o?.taken && !this._seen(o.x, o.z)) this._remove(); this._lay(); this.planned = null; } const s = this.site; if (!s?.waiting) return false;
    const p = this.game.state.pos; s.waiting = false; s.from = Math.hypot(s.x - p.x, s.z - p.z); this._tell(s); if (text) this.game.learn?.say(text, 5, 4); return true;
  }
  // the next one, as soon as it can be put down without the player seeing it happen (update)
  _call(kind, dist, text, rank) { this.queued = { kind, dist, text, rank, t: 0 }; }
  // a practice scenario starts: nothing lying about from before
  clear() { this._remove(); this.planned = null; this.queued = this.next = null; this.follow = 0; this.pending = false; this.sent = 0; this.wasRobbed = false; this.quiet = 5; }

  // is this place inside the picture now?  (with room to spare, for the pile's size and its shadow)
  _seen(x, z) {
    const cam = this.scene.activeCamera, f = cam.getForwardRay(1).direction, dx = x - cam.globalPosition.x, dz = z - cam.globalPosition.z;
    return Math.abs(Math.atan2(dx * f.z - dz * f.x, dx * f.x + dz * f.z)) < this._half() + 0.1;
  }
  _half() { const cam = this.scene.activeCamera; return Math.atan(Math.tan(cam.fov / 2) * cam.getEngine().getAspectRatio(cam)); } // half the width of the picture, as an angle

  // a clear, fairly level place, as near as possible to where the player is looking but outside the picture (open: inside it)
  _spot(dist, open = false) {
    const st = this.game.state, yaw = this.game.view.yaw, R = this.game.range, e = this._half() + 0.2;
    const turns = open ? [0.35, -0.35, 0.7, -0.7, 0, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3.1] : [e, -e, e + 0.25, -e - 0.25, e + 0.5, -e - 0.5, e + 0.9, -e - 0.9, e + 1.4, -e - 1.4, 3.1];
    const W = this.game.route, gone = W ? W.off(st.pos.x, st.pos.z) : -1, away = gone > 0; const things = R && !R.gone ? R._all().map((t) => t.pos || t) : [];
    for (const far of [1, 1.2, 0.8, 1.45]) for (const a of turns) {
      const x = st.pos.x + Math.sin(yaw + a) * dist * far, z = st.pos.z + Math.cos(yaw + a) * dist * far, h = (dx, dz) => this.terrain.heightAt(x + dx, z + dz);
      if (!open && this._seen(x, z)) continue;
      if (away && W.off(x, z) > gone) continue; // the tank has strayed from the story's way: the ammunition leads it back, not further out
      if (inCompound(x, z, 18) || things.some((t) => Math.hypot(t.x - x, t.z - z) < 16)) continue;
      let ok = true; for (let q = 0; q < 8 && ok; q++) ok = extraHeight(x + Math.cos(q * 0.785) * 8, z + Math.sin(q * 0.785) * 8) < 0.05;
      if (ok && Math.abs(h(2, 0) - h(-2, 0)) < 0.6 && Math.abs(h(0, 2) - h(0, -2)) < 0.6) return { x, z };
    }
    const a = open ? 0 : Math.PI; return { x: st.pos.x + Math.sin(yaw + a) * dist, z: st.pos.z + Math.cos(yaw + a) * dist };
  }

  _send(kind, dist, at = this._spot(dist), patch = null, waiting = false) {
    const f = this.files[kind], T = this.terrain;
    this._remove();
    const y = T.heightAt(at.x, at.z), pitch = -Math.atan2(T.heightAt(at.x, at.z + 1) - T.heightAt(at.x, at.z - 1), 2), roll = Math.atan2(T.heightAt(at.x + 1, at.z) - T.heightAt(at.x - 1, at.z), 2);
    const mesh = f.mesh; mesh.setEnabled(true);
    mesh.rotation.set(pitch, Math.random() * 6.28, roll); mesh.position.set(at.x, y, at.z);
    const s = this.site = { kind, x: at.x, z: at.z, y, mesh, posed: f.posed, shade: f.shade, out: f.out, patch: patch || new Patch(T, at.x, at.z, 14), groups: f.groups, taken: false, gone: new Set(), step: -1, t: 0, got: 0, r: kind === "drop" ? 1.3 : 1.7, near: false, waiting, from: 0 };
    this._shade(s); if (!waiting) this._tell(s);
  }
  // it is the player's goal from now on
  _tell(s) {
    const at = s; s.marker = this.game.markers?.add("", s.x, s.z, 18, "ammo");
    const R = this.game.route; s.first = this.pending && !this.wasRobbed; s.safe = this.pending && !!this.wasRobbed; if (this.pending || R && R.off(this.game.state.pos.x, this.game.state.pos.z) < 0) R?.to(at.x, at.z); for (const f of this.onSent) f(s);
  }

  // somebody else got here first: only this share of everything is left (rounded up), and most of the crates are gone
  rob(share = 0.15) {
    const s = this.site; if (!s || s.taken || s.robbed) return false;
    s.robbed = share; if (this.pending) this.wasRobbed = true;
    for (const g of ["straps", "bombs", "shells"]) this._show(s, g, 0);
    s.posed.commit(); this._shade(s); return true;
  }

  // one part of the pile: 1 = as made, 0 = gone, between = squashed flat
  _show(s, group, k) {
    const g = s.groups[group]; if (!g) return;
    if (!k) s.gone.add(group);
    s.posed.pose(g.start, g.count, k ? Matrix.Scaling(1, k, 1) : Matrix.Scaling(0, 0, 0));
    if (s.kind === "drop" && group === "shells" && !k) for (const q of ["bombs", "cans", "tubes"]) { // they stood on the shells: whatever nobody needed comes down a layer
      const t = s.groups[q]; if (t && !s.gone.has(q)) s.posed.pose(t.start, t.count, Matrix.Translation(0, -LAYER, 0));
    }
  }

  // the pile's shadow on the sand, worked out again a slice per frame; until it is ready the one from before stays
  _shade(s) { s.shadeAt = 0; }
  _shadeStep(s) {
    if (s.shadeAt === undefined) return;
    const m = s.mesh.computeWorldMatrix(true).m, P = s.posed.livePos, o = s.out, sun = this.sun ||= sunDirection(), at = s.patch.at, end = Math.min(P.length, s.shadeAt + SHADE_STEP * 3);
    for (let i = s.shadeAt; i < end; i += 3) {
      const a = P[i], b = P[i + 1], c = P[i + 2], x = a * m[0] + b * m[4] + c * m[8] + m[12], y = a * m[1] + b * m[5] + c * m[9] + m[13], z = a * m[2] + b * m[6] + c * m[10] + m[14];
      const t = Math.max(0, (y - at(x, z)) / -sun.y), u = x + sun.x * t, w = z + sun.z * t;
      o[i] = u; o[i + 1] = at(u, w) + 0.02; o[i + 2] = w;
    }
    s.shadeAt = end; if (end < P.length) return;
    s.shadeAt = undefined; s.shade.updateVerticesData("position", o); s.shade.refreshBoundingInfo(); s.shade.setEnabled(true);
  }
  _remove() {
    const s = this.site; if (!s) return; this.site = null; this._glow(null);
    if (s.marker) this.game.markers?.remove(s.marker);
    s.shade.setEnabled(false); s.mesh.setEnabled(false);
    for (const g of Object.values(s.groups)) s.posed.pose(g.start, g.count, Matrix.IdentityReadOnly); // whole again for the next time
    s.posed.commit();
  }

  // ---- how much there is of each kind, and putting more in ----
  _have(kind) { const w = this.game.weapons; return kind === "shells" ? w.shellsLeft : kind === "mg" ? w.mgLeft : kind === "smoke" ? w.smoke : this.game.mortar.bombs; }
  _give(kind, n) {
    const w = this.game.weapons;
    if (kind === "shells") w.addShells(n); else if (kind === "mg") w.addMg(n); else if (kind === "smoke") w.smoke += n; else this.game.mortar.bombs += n;
  }
  _glow(id) { if (this.lit === id) return; for (const el of document.querySelectorAll(".loadAmmo")) el.classList.remove("loadAmmo"); this.lit = id; if (id) document.querySelectorAll(`#${id}, #hud [data-btn="${id}"]`).forEach((el) => el.classList.add("loadAmmo")); }

  _load(s, dt) {
    if (s.step < 0) { s.step = 0; s.t = 0; s.got = 0; s.want = null; }
    const L = LOADS[s.step];
    if (!L) { this._done(s); return; }
    if (s.want === null) {
      const room = Math.max(0, FULL[L.kind] - this._have(L.kind)); s.want = s.kind === "drop" ? room : Math.min(room, LOOT[L.kind]);
      if (s.robbed) s.want = Math.ceil(s.want * s.robbed);
      if (!s.want) { s.step++; s.want = null; return; } // no need of this kind: its crates stay
      this._glow(L.btn); this.game.sound?.supply?.(L.kind);
      if (s.kind === "drop") this._show(s, "straps", 0);
    }
    s.t += dt; const due = Math.min(s.want, Math.floor(s.want * Math.min(1, s.t / L.time)));
    if (due > s.got) { this._give(L.kind, due - s.got); s.got = due; s.any = true; }
    if (s.t >= L.time) { this._show(s, L.group, 0); s.posed.commit(); this._shade(s); s.step++; s.t = 0; s.got = 0; s.want = null; }
  }
  _done(s) {
    s.taken = true; this._glow(null); this.quiet = 20;
    if (s.marker) { this.game.markers?.remove(s.marker); s.marker = null; }
    if (s.any) this.game.sound?.rackDone?.(); this.game.hull?.mend(s.kind === "drop" ? 100 : 70); // spare parts and a breather
    this.game.learn?.say(s.robbed ? "תחמושת נבזזה. מלאי חלקי" : s.kind === "drop" ? "תחמושת מלאה. טנק כשיר" : "תחמושת חלקית", 5, 3);
    if (this.pending && s.robbed) this.follow = 5; else this._free(); // only a full load counts
  }
  _free() { if (!this.pending) return; this.pending = false; this.game.supplied?.(); } // the spiders may come now

  // the pile is solid: 65 tonnes could flatten it, but nobody drives over live shells
  blocks(st) {
    const s = this.site; if (!s) return false;
    const dx = s.x - st.pos.x, dz = s.z - st.pos.z, c = Math.cos(st.heading), n = Math.sin(st.heading), l = Math.abs(dx * n + dz * c), w = Math.abs(dx * c - dz * n);
    return l < 4 + s.r && w < 1.9 + s.r;
  }

  update(dt, pos) {
    if (document.body.classList.contains("lobby")) return;
    const q = this.queued;
    if (q && this.files[q.kind]) {
      const o = this.site; q.t += dt;
      if (!o || !this._seen(o.x, o.z) || q.t > WAIT_UNSEEN) { this.queued = null; this._send(q.kind, q.dist); if (q.text) this.game.learn?.say(q.text, 5, q.rank); }
    }
    if (this.next && this.files.drop) { const n = this.next; if (++n.t === 2 || (n.t > 2 && !n.open && this._seen(n.at.x, n.at.z))) { n.at = this._spot(FIRST_AT, n.open); n.t = 2; } else if (n.t === 3) n.patch = new Patch(this.terrain, n.at.x, n.at.z, 14); else if (n.t === 4) { this.next = null; this._send("drop", FIRST_AT, n.at, n.patch); } }
    if (this.failed) { this._free(); return; }
    if (this.planned) this._lay();
    if (this.follow > 0 && (this.follow -= dt) <= 0) this.again();
    const s = this.site;
    if (s) {
      const d = Math.hypot(s.x - pos.x, s.z - pos.z);
      if (s.waiting) { s.posed.commit(); this._shadeStep(s); return; }
      if (!s.taken) { if (d < REACH + (s.near ? 3 : 0)) { s.near = true; this._load(s, dt); } else if (s.near) { s.near = false; this._glow(null); } }
      s.posed.commit(); this._shadeStep(s);
      if (this.pending && d > Math.max(LEFT_BEHIND, s.from + 60) && !this.game.wilds?.on) this._free(); // (in the story it stays the goal, and whoever drives off meets the spiders)
      if ((s.taken && d > LATER_AT && !this.follow) || (!this.pending && d > Math.max(420, s.from + 60))) this._remove(); // out of sight in the dust
      if (!s.taken) return;
    }
    if (this.queued || this.pending || this.game.ambush?.busy || this.game.hull?.lost || !this.sent || (this.quiet -= dt) > 0) return;
    if (this._have("shells") > LOW.shells && this._have("mg") > LOW.mg) return;
    const drop = ++this.sent % DROP_EVERY === 0; this.quiet = 20;
    this._call(drop ? "drop" : "loot", drop ? 110 : LATER_AT, "תחמושת אוזלת. נוע לסימון", 2);
  }
}
