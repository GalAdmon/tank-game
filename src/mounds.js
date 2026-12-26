// Nebkhas: low heaps of wind-blown sand caught round dry bushes, as in the sands of Sinai and the western Negev, in loose groups of four, scattered over the open desert, so that the
// soldiers with RPGs have something to hide behind. They are part of the ground itself: the tank drives over them, bullets and shells
// hit them, and a man crouching behind one is out of sight. Always in the same places, worked out from the position alone.
import { Mesh, VertexData, StandardMaterial, Color3 } from "@babylonjs/core";
import { sunDirection } from "./lighting.js";
import { land, landClears } from "./ambushland.js";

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
    g = { x, z, list: [] };
    for (let n = 0; n < 4; n++) {
      const a = n * Math.PI / 2 + hash(i, j, 10 + n), r = 8.5 + 6.5 * hash(i, j, 20 + n), t = hash(i, j, 30 + n) * Math.PI;
      g.list.push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, a: 4.6 + 1.6 * hash(i, j, 40 + n), b: 3.7 + 0.7 * hash(i, j, 50 + n), h: 1.25 + 0.2 * hash(i, j, 60 + n), c: Math.cos(t), s: Math.sin(t) });
    }
  }
  if (g && land.on) for (const [a, b] of [[0, 0], [-REACH, 0], [REACH, 0], [0, -REACH], [0, REACH]]) if (landClears(x + a, z + b)) { g = null; break; } // not on an ambush site: it has its own shapes
  if (cache.size > 400) cache.clear();
  cache.set(key, g); return g;
}

export function forgetMounds() { cache.clear(); } // an ambush site has been put down or taken away

export function moundHeight(x, z) {
  const g = group(Math.floor(x / SIDE), Math.floor(z / SIDE)); // a group never reaches out of its own square
  if (!g || Math.abs(x - g.x) > REACH || Math.abs(z - g.z) > REACH) return 0;
  let h = 0;
  for (const m of g.list) {
    const dx = x - m.x, dz = z - m.z, u = (dx * m.c + dz * m.s) / m.a, v = (dz * m.c - dx * m.s) / m.b, d = u * u + v * v;
    if (d < 1) { const k = Math.min(1, (1 - Math.sqrt(d)) / 0.72); h = Math.max(h, m.h * k * k * (3 - 2 * k)); }
  }
  return h;
}

// the groups within r of a point
export function groupsNear(x, z, r) {
  const out = [];
  for (let i = Math.floor((x - r) / SIDE); i <= Math.floor((x + r) / SIDE); i++) for (let j = Math.floor((z - r) / SIDE); j <= Math.floor((z + r) / SIDE); j++) {
    const g = group(i, j); if (g && Math.hypot(g.x - x, g.z - z) < r) out.push(g);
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

// ---- the dry bushes that hold them: one small mesh, drawn many times in one go
const VIEW = 130, BUSHES = 2;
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
    m.isPickable = false; m.alwaysSelectAsActiveMesh = true; this.buf = new Float32Array(16 * 400); m.thinInstanceSetBuffer("matrix", this.buf, 16, false); m.thinInstanceCount = 0;
  }
  // only when the tank has moved on a good way: they stand still
  update(x, z) {
    if (this.at && Math.hypot(x - this.at.x, z - this.at.z) < 25) return; this.at = { x, z }; let n = 0;
    for (const g of groupsNear(x, z, VIEW)) g.list.forEach((m, i) => {
      for (let b = 0; b < BUSHES && n < 400; b++) {
        const q = (j) => hash(Math.round(m.x * 10), Math.round(m.z * 10), 70 + b * 5 + j), a = q(0) * 6.28, r = (b ? 0.25 + 0.4 * q(1) : 0.1), px = m.x + Math.cos(a) * r * m.a * 0.8, pz = m.z + Math.sin(a) * r * m.a * 0.8, k = (b ? 0.6 : 0.95) + 0.4 * q(2), t = q(3) * 6.28;
        this.buf.set([k * Math.cos(t), 0, k * Math.sin(t), 0, 0, k * 0.85, 0, 0, -k * Math.sin(t), 0, k * Math.cos(t), 0, px, this.terrain.heightAt(px, pz) - 0.04, pz, 1], n++ * 16);
      }
    });
    this.mesh.thinInstanceCount = n; this.mesh.setEnabled(n > 0); this.mesh.thinInstanceBufferUpdated("matrix");
  }
}
