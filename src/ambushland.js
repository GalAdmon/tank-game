// The lie of the land at an ambush site: a stretch of dirt road between two ridges, closed further on by a bank of sand with
// one way round it. Only shapes and sums here, no drawing: the ground itself (terrain.js) is made from them, so the tank
// drives on them, shells hit them, and men hide behind them. What stands on it is in site.js.
//
// The site has its own directions: v runs along the road (the tank comes from the low end), u across it, + being the left of
// a tank driving in. m = -1 turns the whole place round, left for right, so the next ambush is not the same picture.
import { sunDirection } from "./lighting.js";

export const BOX = { u: 98, v0: -112, v1: 178 };        // the site reaches this far
export const ROAD = { v0: -270, v1: 215, half: 2.7 };          // the road goes on past it at both ends
export const roadU = (v) => 5 * Math.sin(v / 38);
export const GATE = { u0: 14.5, u1: 25, v: 56 };        // the way left open: that is where they want the tank

// long heaps: [u, v] to [u, v], height, foot to crest.
const HEAPS = [
  { a: [32, -40], b: [38, 2], h: 4.3, w: 9.5, k: 0.3 }, { a: [38, 2], b: [35, 40], h: 4.5, w: 9.5, k: 1.9 }, // the long ridge on the left
  { a: [-50, -62], b: [-46, -20], h: 2.9, w: 7.5, k: 4.1 },              // the short one on the right, behind whoever has driven in
  { a: [44, -74], b: [54, -62], h: 2.2, w: 6.5, k: 2.2 },
  { a: [-43, 56], b: [-6.5, 56], h: 1.9, w: 4.6, k: 5.3, flat: true }, { a: [6.5, 56], b: [12, 56], h: 1.9, w: 4.4, k: 0.7, flat: true }, // the bank across the road, with the road itself left open: there the concrete stands
  { a: [29, 57], b: [47, 50], h: 2.4, w: 5.5, k: 3.4, flat: true },
  { a: [-11, 110], b: [9, 106], h: 4.6, w: 13, k: 1.1 },                              // the knoll they command from
  { a: [-26, 138], b: [22, 142], h: 2.4, w: 9, k: 2.8 },                              // and the fold behind it, for the mortar
  { a: [58, 78], b: [66, 92], h: 2, w: 7, k: 3.9 }, { a: [-70, 84], b: [-60, 98], h: 2.2, w: 7, k: 0.9 },
  { a: [-74, 8], b: [-70, 24], h: 2.1, w: 7, k: 1.6 },
];
// Sand heaps. The ones the wind made all lie along it, like everywhere in this desert. The ones the men threw up to hide behind
// lie across it, with a bush stuck on top, where no bush grows (Gal 2026-12-27): that gives them away. [u, v]
const BLOWN_HEAPS = [[17, -96], [-58, -98], [62, -88], [70, -34], [-76, -44], [16, -66], [19, -24], [66, 36], [-68, 62], [-16, 76], [22, 92], [60, 122], [-54, 126], [-14, -100]];
export const DUG_HEAPS = [[27, 15], [29, -14], [-38, -68]];
export const BLOWN = Math.atan2(0.55, 1.6); // the way the wind lies, from +x towards +z (the same breeze as in weapons.js)
// a dry stream bed: comes down from the right, turns and runs beside the road, back the way the tank has come
export const WADI = [[-98, -8], [-60, -5], [-40, -13], [-30, -29], [-27.5, -50], [-26, -80], [-30, -112]];
// Anti-tank ditches (Gal 2026-12-29): dug like a V, both sides at 45 deg. The field manuals: at least 1.8 m deep in sand, wider than the
// 3.5 m a tank can bridge, the spoil thrown loose towards the enemy, the ends tied into something that cannot be driven round.
// So the nose drops in and digs into the far side. [u, v] to [u, v]; from: the first ambush (0, 1, ...) that has it
const DITCHES = [{ a: [-37, 49], b: [-10.5, 49], from: 0 }, { a: [-25.5, 7.5], b: [9.5, 8], from: 1 }];
export const DITCH = 2.3, DITCH_SIDE = 7.2; // m: depth, which is also half its width; how far from its middle the ground is drawn by itself (site.js)
export let ditches = [];
const layDitch = (d) => { const A = toWorld(...d.a), B = toWorld(...d.b), L = Math.hypot(B.x - A.x, B.z - A.z), dx = (B.x - A.x) / L, dz = (B.z - A.z) / L, e = toWorld(d.a[0], d.a[1] + 1), w = (e.x - A.x) * -dz + (e.z - A.z) * dx > 0 ? 1 : -1; return { x: A.x, z: A.z, L, dx, dz, nx: -dz * w, nz: dx * w }; }; // n: across it, away from where the tank comes
// the ditch near this point: s, how far across from its middle (-: the side the tank comes from), t along it, k how deep it is there (1: all of it)
export function ditchNear(x, z, reach = DITCH) {
  if (!land.on) return null;
  for (const d of ditches) { const px = x - d.x, pz = z - d.z, t = px * d.dx + pz * d.dz; if (t < -reach || t > d.L + reach) continue; const s = px * d.nx + pz * d.nz; if (Math.abs(s) < reach) return { d, s, t, k: Math.max(0, Math.min(1, t / 2.4, (d.L - t) / 2.4)) }; }
  return null;
}
// how much the digging has changed the height of the ground here
export function ditchHeight(x, z) {
  const q = ditchNear(x, z, 5.6); if (!q || !q.k) return 0; const s = Math.abs(q.s); if (s < DITCH) return -(DITCH - s) * q.k;
  return q.s < 0 ? 0.26 * q.k * Math.sin(Math.PI * (s - DITCH) / 3.3) * (1 + 0.5 * lump(q.t * 2.1)) : 0;
}
export const ditchSink = (x, z) => (land.on && ditches.length && ditchNear(x, z, 4.3) ? -3.2 : 0); // the coarse ground is taken out of the way there
const DEEP = 1.55, FLOOR = 1.5, EDGE = 4.6; // m: depth, middle to the foot of the bank, middle to its top
const lump = (t) => 0.5 * Math.sin(t * 0.33) + 0.3 * Math.sin(t * 0.81 + 1.3) + 0.2 * Math.sin(t * 1.7 + 0.5);

export const land = { on: false, x: 0, z: 0, s: 0, c: 1, m: 1 }; // where it is now: middle, sine and cosine of the way in, and which way round
export function setLand(x, z, yaw, m, level = 0) {
  Object.assign(land, { on: true, level, x, z, yaw, s: Math.sin(yaw), c: Math.cos(yaw), m }); all = HEAPS.slice(); ditches = DITCHES.filter((d) => level >= d.from).map(layDitch);
  const lay = ([u, v], i, turn, half, w, h) => { const a = BLOWN + turn, wx = Math.cos(a) * half, wz = Math.sin(a) * half, du = (wx * land.c - wz * land.s) * m, dv = wx * land.s + wz * land.c; all.push({ a: [u - du, v - dv], b: [u + du, v + dv], h, w, k: i * 1.7 }); };
  BLOWN_HEAPS.forEach((p, i) => lay(p, i, 0.16 * lump(i * 5), 2.4, 3.7, 1.25 + 0.2 * lump(i * 3)));
  DUG_HEAPS.forEach((p, i) => lay(p, i, Math.PI / 2 + 0.2 * lump(i * 5), 2.3, 4, 1.8));
  near = new Map(); // which of them reach into each square: the men ask for the height of the ground thousands of times
  for (let i = -8; i <= 8; i++) for (let j = -9; j <= 14; j++) near.set(i * 100 + j, all.filter((q) => { const R = q.w * 1.15 + SQUARE; return Math.min(q.a[0], q.b[0]) - R < i * SQUARE && Math.max(q.a[0], q.b[0]) + R > i * SQUARE && Math.min(q.a[1], q.b[1]) - R < j * SQUARE && Math.max(q.a[1], q.b[1]) + R > j * SQUARE; }));
}
const SQUARE = 13; let all = HEAPS, near = new Map(); const NONE = [];
export function clearLand() { land.on = false; }
export const toLocal = (x, z) => { const dx = x - land.x, dz = z - land.z; return { u: (dx * land.c - dz * land.s) * land.m, v: dx * land.s + dz * land.c }; };
export const toWorld = (u, v) => ({ x: land.x + land.c * u * land.m + land.s * v, z: land.z - land.s * u * land.m + land.c * v });
// the part of the world whose ground it changes
export function landArea() {
  const p = [[-BOX.u, ROAD.v0], [BOX.u, ROAD.v0], [-BOX.u, ROAD.v1], [BOX.u, ROAD.v1]].map(([u, v]) => toWorld(u, v));
  return { x0: Math.min(...p.map((q) => q.x)), x1: Math.max(...p.map((q) => q.x)), z0: Math.min(...p.map((q) => q.z)), z1: Math.max(...p.map((q) => q.z)) };
}

function heaps(u, v) {
  let best = 0;
  for (const q of near.get(Math.floor(u / SQUARE) * 100 + Math.floor(v / SQUARE)) || NONE) {
    const bx = q.b[0] - q.a[0], bv = q.b[1] - q.a[1], L2 = bx * bx + bv * bv, t = Math.max(0, Math.min(1, ((u - q.a[0]) * bx + (v - q.a[1]) * bv) / L2));
    const du = q.a[0] + bx * t - u, dv = q.a[1] + bv * t - v, d2 = du * du + dv * dv; if (d2 > q.w * q.w * 1.3) continue;
    const L = t * Math.sqrt(L2) + q.k * 40, w = q.w * (1 + 0.1 * lump(L + 9)), s = 1 - Math.sqrt(d2) / w; if (s <= 0) continue;
    const e = q.flat ? Math.min(1, s / 0.85) : s, h = q.h * (1 + 0.12 * lump(L)) * e * e * (3 - 2 * e); if (h > best) best = h;
  }
  return best;
}
// how deep the stream bed is here
export function wadi(u, v) {
  if (v > 4 || u > -18) return 0; let d2 = 99, at = 0, run = 0;
  for (let i = 1; i < WADI.length; i++) { const a = WADI[i - 1], b = WADI[i], bu = b[0] - a[0], bv = b[1] - a[1], L = Math.hypot(bu, bv), t = Math.max(0, Math.min(1, ((u - a[0]) * bu + (v - a[1]) * bv) / (L * L))), e = (a[0] + bu * t - u) ** 2 + (a[1] + bv * t - v) ** 2; if (e < d2) { d2 = e; at = run + t * L; } run += L; }
  const d = Math.sqrt(d2) + 0.35 * lump(at * 0.6), k = Math.max(0, Math.min(1, (EDGE - d) / (EDGE - FLOOR))); return DEEP * (1 + 0.1 * lump(at)) * k * k * (3 - 2 * k) * Math.min(1, at / 16, (run - at) / 16);
}
// how strongly the desert's own bushes and heaps are kept out of here (1: none at all)
export function landClears(x, z) { if (!land.on) return false; const p = toLocal(x, z); return Math.abs(p.u) < BOX.u && p.v > BOX.v0 && p.v < BOX.v1 || Math.abs(p.u - roadU(p.v)) < 9 && p.v > ROAD.v0 && p.v < ROAD.v1; }
export function landHeight(x, z) {
  if (!land.on) return 0;
  const p = toLocal(x, z); if (Math.abs(p.u) > BOX.u || p.v < ROAD.v0 || p.v > ROAD.v1) return 0;
  const r = Math.abs(p.u - roadU(p.v)), h = p.v > BOX.v0 && p.v < BOX.v1 ? heaps(p.u, p.v) : 0;
  const w = h ? 0 : wadi(p.u, p.v); if (w && p.v > BOX.v0) return -w;
  return h || (r < 4 ? -0.16 * (1 - (r / 4) ** 2) : 0); // the road is worn a little into the sand
}

const toSun = sunDirection().scale(-1);
// the colour of the ground there: slopes away from the sun darker (as on the heaps, mounds.js), stony ground on the ridges, the road packed and worn
export function landShade(x, z, nx, ny, nz) {
  if (!land.on) return 1;
  const p = toLocal(x, z); if (Math.abs(p.u) > BOX.u || p.v < ROAD.v0 || p.v > ROAD.v1) return 1;
  let k = 1; const r = Math.abs(p.u - roadU(p.v));
  if (p.v > BOX.v0 && p.v < BOX.v1) { const h = heaps(p.u, p.v); if (h > 0.02) k = (1 + Math.max(-0.46, Math.min(0.1, ((nx * toSun.x + ny * toSun.y + nz * toSun.z) / toSun.y - 1) * 0.7))) * (1 - (0.13 + 0.05 * lump(p.u * 1.1 + p.v * 0.7)) * Math.min(1, h / 1.6)); else { const w = wadi(p.u, p.v); if (w > 0.02) k = (1 + Math.max(-0.5, Math.min(0.1, ((nx * toSun.x + ny * toSun.y + nz * toSun.z) / toSun.y - 1) * 0.8))) * (1 - 0.1 * Math.min(1, w)); } } // the sand has blown off the crests and the stony ground shows
  if (r < ROAD.half + 1.4) { const e = Math.min(1, (p.v - ROAD.v0) / 60, (ROAD.v1 - p.v) / 40); k *= 1 - 0.05 * e * Math.min(1, (ROAD.half + 1.4 - r) / 1.4); }
  return k;
}
export const landHump = (u, v) => heaps(u, v);
