// Nebkhas: low heaps of wind-blown sand caught round dry bushes, as in the sands of Sinai and the western Negev, in loose groups of four, scattered over the open desert, so that the
// soldiers with RPGs have something to hide behind. They are part of the ground itself: the tank drives over them, bullets and shells
// hit them, and a man crouching behind one is out of sight. Always in the same places, worked out from the position alone.
//
// What an experienced crew looks for (Gal 2026-12-27): the wind makes the heaps, so they all lie the same way, and bushes grow
// low, where the water runs. In one group out of five men have been at work: heaps that lie across the wind, or with a bush
// stuck on the very top. That is where the RPG teams hide (squad.js), though not every such place has somebody in it.
import { Mesh, VertexData, StandardMaterial, Color3 } from "./babylon.js";
import { sunDirection } from "./lighting.js";
import { land, landClears, landHump, wadi, toLocal, toWorld, roadU, BLOWN, DUG_HEAPS } from "./ambushland.js";
import { extraHeight, inCompound } from "./berms.js";

const SIDE = 70;             // m: one group in every square of this size
const START = { x0: -200, x1: 50, z0: -70, z1: 260 }; // none round the compound and the range
const REACH = 22;            // m from the middle of a group: nothing further out

const hash = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k + 17, 1442695); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const cache = new Map();
const toSun = sunDirection().scale(-1);

function group(i, j) {
  const key = i * 100003 + j; let g = cache.get(key); if (g !== undefined) return g;
  const x = (i + 0.34 + 0.32 * hash(i, j, 0)) * SIDE, z = (j + 0.34 + 0.32 * hash(i, j, 1)) * SIDE;
  if (x > START.x0 - REACH && x < START.x1 + REACH && z > START.z0 - REACH && z < START.z1 + REACH) g = null;
  else {
    const worked = hash(i, j, 90) < 0.2, first = Math.floor(hash(i, j, 91) * 4), odd = 2 + Math.round(hash(i, j, 92));
    g = { x, z, worked, list: [] };
    for (let n = 0; n < 4; n++) {
      const a = n * Math.PI / 2 + hash(i, j, 10 + n), r = 8.5 + 6.5 * hash(i, j, 20 + n), made = worked && (n + 4 - first) % 4 < odd, tell = made ? hash(i, j, 70 + n) : 0, turned = made && (tell < 0.4 || tell > 0.7), bush = made && tell >= 0.4;
      const t = BLOWN + (hash(i, j, 30 + n) - 0.5) * 0.44 + (turned ? Math.PI / 2 : 0);
      g.list.push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, a: 5.4 + 1.4 * hash(i, j, 40 + n), b: 3.5 + 0.6 * hash(i, j, 50 + n), h: 1.25 + 0.2 * hash(i, j, 60 + n) + (made ? 0.1 : 0), c: Math.cos(t), s: Math.sin(t), made, bush });
    }
  }
  if (g && land.on) for (const [a, b] of [[0, 0], [-REACH, 0], [REACH, 0], [0, -REACH], [0, REACH]]) if (landClears(x + a, z + b)) { g = null; break; } // not on an ambush site: it has its own shapes
  if (cache.size > 400) cache.clear();
  cache.set(key, g); return g;
}

// Between the groups, single heaps on two sides of every square: a man on foot gets from one group to the next without a long run in the open (Gal 2026-12-29)
const alone = new Map(), NONE = [];
function lone(i, j) {
  const key = i * 100003 + j; let l = alone.get(key); if (l !== undefined) return l; l = [];
  for (let n = 0; n < 2; n++) {
    const p = 8 + 3 * hash(i, j, 110 + n), q = SIDE * (0.2 + 0.6 * hash(i, j, 112 + n)), x = i * SIDE + (n ? q : p), z = j * SIDE + (n ? p : q), t = BLOWN + (hash(i, j, 114 + n) - 0.5) * 0.44;
    if (x > START.x0 - 8 && x < START.x1 + 8 && z > START.z0 - 8 && z < START.z1 + 8) continue; if (land.on && [[0, 0], [-8, 0], [8, 0], [0, -8], [0, 8]].some(([a, b]) => landClears(x + a, z + b))) continue;
    l.push({ x, z, lone: true, list: [{ x, z, a: 5 + 1.4 * hash(i, j, 116 + n), b: 3.4 + 0.5 * hash(i, j, 118 + n), h: 1.2 + 0.2 * hash(i, j, 120 + n), c: Math.cos(t), s: Math.sin(t) }] });
  }
  if (!l.length) l = NONE; if (alone.size > 400) alone.clear(); alone.set(key, l); return l;
}

export function forgetMounds() { cache.clear(); alone.clear(); } // an ambush site has been put down or taken away

export function moundHeight(x, z) {
  const i = Math.floor(x / SIDE), j = Math.floor(z / SIDE), g = group(i, j); // nothing reaches out of its own square
  let h = 0; if (x - i * SIDE < 18 || z - j * SIDE < 18) for (const o of lone(i, j)) h = rise(o.list, x, z, h);
  return !g || Math.abs(x - g.x) > REACH || Math.abs(z - g.z) > REACH ? h : rise(g.list, x, z, h);
}
function rise(list, x, z, h) {
  for (const m of list) {
    const dx = x - m.x, dz = z - m.z; if (dx > 7 || dx < -7 || dz > 7 || dz < -7) continue; const u = (dx * m.c + dz * m.s) / m.a, v = (dz * m.c - dx * m.s) / m.b, d = u * u + v * v;
    if (d < 1) { const k = Math.min(1, (1 - Math.sqrt(d)) / 0.72); h = Math.max(h, m.h * k * k * (3 - 2 * k)); }
  }
  return h;
}

// the groups within r of a point
export function groupsNear(x, z, r, singles = false) { // singles: the lone heaps between them too
  const out = [];
  for (let i = Math.floor((x - r) / SIDE); i <= Math.floor((x + r) / SIDE); i++) for (let j = Math.floor((z - r) / SIDE); j <= Math.floor((z + r) / SIDE); j++) {
    const g = group(i, j); if (g && Math.hypot(g.x - x, g.z - z) < r) out.push(g); if (singles) for (const o of lone(i, j)) if (Math.hypot(o.x - x, o.z - z) < r) out.push(o);
  }
  return out;
}

// how much lighter or darker the sand looks on a heap: the haze flattens all light, and without this nobody would see them.
// nx, ny, nz: which way the ground faces there
export function moundShade(x, z, nx, ny, nz) {
  if (!moundHeight(x, z)) return 1;
  const k = (nx * toSun.x + ny * toSun.y + nz * toSun.z) / toSun.y - 1;
  return 1 + Math.max(-0.34, Math.min(0.1, k * 0.55));
}

// ---- dry bushes: one small mesh, drawn many times in one go. Thinly scattered on the low flat ground, thicker in a stream bed
const VIEW = 170, FAR = 270, PATCH = 15, MANY = 620; // m, m (the ones on top of a heap are there to be found from afar), m: one bush or none in every square
export class Bushes {
  constructor(scene, terrain) {
    this.terrain = terrain; this.at = null;
    const pos = [], idx = [], col = [], nor = [], r = (k) => hash(k, 7, 3); let k = 0;
    for (let i = 0; i < 90; i++) { // thin twigs out of one root, grey-brown below and pale and dusty at the tips
      const a = i * 2.4 + r(k++), lean = 0.1 + 1.25 * r(k++), len = 0.5 + 0.35 * r(k++), w = 0.011 + 0.01 * r(k++), s = Math.sin(a), c = Math.cos(a), t = 0.7 + 0.5 * r(k++);
      const p = [[0.12 * s * r(k), 0, 0.12 * c * r(k)], [Math.sin(lean) * len * s, Math.cos(lean) * len + 0.05, Math.sin(lean) * len * c]];
      const b = pos.length / 3;
      p.forEach((q, j) => { const ww = [w, w * 1.5][j]; for (const e of [-1, 1]) { pos.push(q[0] + c * ww * e, q[1], q[2] - s * ww * e); nor.push(s * 0.3, 1, c * 0.3); col.push(...[[0.4, 0.34, 0.26], [0.62, 0.57, 0.42]][j].map((v) => v * t), 1); } });
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    const m = this.mesh = new Mesh("bushes", scene), v = new VertexData(); v.positions = pos; v.indices = idx; v.colors = col; v.normals = nor; v.applyToMesh(m);
    const mat = m.material = new StandardMaterial("bushes", scene); mat.backFaceCulling = false; mat.specularColor = Color3.Black(); mat.emissiveColor = new Color3(0.12, 0.11, 0.09);
    m.isPickable = false; m.alwaysSelectAsActiveMesh = true; this.buf = new Float32Array(16 * MANY); m.thinInstanceSetBuffer("matrix", this.buf, 16, false); m.thinInstanceCount = 0;
  }
  // only when the tank has moved on a good way: they stand still
  update(x, z) {
    if (this.at && Math.hypot(x - this.at.x, z - this.at.z) < 25) return; this.at = { x, z }; let n = 0;
    const put = (px, pz, k, t, sink = 0.04) => { if (n < MANY) this.buf.set([k * Math.cos(t), 0, k * Math.sin(t), 0, 0, k * 0.85, 0, 0, -k * Math.sin(t), 0, k * Math.cos(t), 0, px, this.terrain.heightAt(px, pz) - sink, pz, 1], n++ * 16); };
    const crown = (px, pz, key) => { for (let b = 0; b < 3; b++) { const q = (j) => hash(key, b, 70 + j), a = q(0) * 6.28, r = b ? 0.45 + 0.35 * q(1) : 0; put(px + Math.cos(a) * r, pz + Math.sin(a) * r, 1.05 + 0.35 * q(2), q(3) * 6.28, 0.1); } };
    for (const g of groupsNear(x, z, FAR)) for (const m of g.list) if (m.bush) crown(m.x, m.z, Math.round(m.x * 10));
    if (land.on) for (const p of this.cut || []) crown(p.x, p.z, Math.round(p.x * 7)); // the lookout's hide: a clump on open ground, thicker than any that grows here
    if (land.on) DUG_HEAPS.forEach(([u, v], i) => { const p = toWorld(u, v); crown(p.x, p.z, i); });
    for (let i = Math.floor((x - VIEW) / PATCH); i <= (x + VIEW) / PATCH; i++) for (let j = Math.floor((z - VIEW) / PATCH); j <= (z + VIEW) / PATCH; j++) {
      const px = (i + hash(i, j, 100)) * PATCH, pz = (j + hash(i, j, 101)) * PATCH, k = 0.45 + 0.6 * hash(i, j, 103) ** 2; if (Math.hypot(px - x, pz - z) > VIEW) continue;
      let some = 0.6; if (land.on && landClears(px, pz)) { const p = toLocal(px, pz); if (landHump(p.u, p.v) > 0.03 || Math.abs(p.u - roadU(p.v)) < 5 || this.taken?.(p.u, p.v)) continue; if (wadi(p.u, p.v) > 0.4) some = 1; }
      if (hash(i, j, 102) > some || moundHeight(px, pz) > 0.02 || inCompound(px, pz, 5) || extraHeight(px, pz) > 0.02) continue;
      put(px, pz, k, hash(i, j, 104) * 6.28);
    }
    this.mesh.thinInstanceCount = n; this.mesh.setEnabled(n > 0); this.mesh.thinInstanceBufferUpdated("matrix");
  }
}
