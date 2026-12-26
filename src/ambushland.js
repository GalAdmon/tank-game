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

// long heaps: [u, v] to [u, v], height, foot to crest. steep: too steep for the tank to climb
const HEAPS = [
  { a: [32, -40], b: [38, 2], h: 4.3, w: 9.5, steep: true, k: 0.3 }, { a: [38, 2], b: [35, 40], h: 4.5, w: 9.5, steep: true, k: 1.9 }, // the long ridge on the left
  { a: [-50, -62], b: [-46, -20], h: 2.9, w: 7.5, steep: true, k: 4.1 },              // the short one on the right, behind whoever has driven in
  { a: [44, -74], b: [54, -62], h: 2.2, w: 6.5, steep: true, k: 2.2 },
  { a: [-43, 56], b: [-6.5, 56], h: 1.9, w: 4.6, steep: true, k: 5.3, flat: true }, { a: [6.5, 56], b: [12, 56], h: 1.9, w: 4.4, steep: true, k: 0.7, flat: true }, // the bank across the road, with the road itself left open: there the concrete stands
  { a: [29, 57], b: [47, 50], h: 2.4, w: 5.5, steep: true, k: 3.4, flat: true },
  { a: [-11, 110], b: [9, 106], h: 4.6, w: 13, k: 1.1 },                              // the knoll they command from
  { a: [-26, 138], b: [22, 142], h: 2.4, w: 9, k: 2.8 },                              // and the fold behind it, for the mortar
  { a: [58, 78], b: [66, 92], h: 2, w: 7, k: 3.9 }, { a: [-70, 84], b: [-60, 98], h: 2.2, w: 7, k: 0.9 },
  { a: [-74, 8], b: [-70, 24], h: 2.1, w: 7, k: 1.6 },
];
const lump = (t) => 0.5 * Math.sin(t * 0.33) + 0.3 * Math.sin(t * 0.81 + 1.3) + 0.2 * Math.sin(t * 1.7 + 0.5);

export const land = { on: false, x: 0, z: 0, s: 0, c: 1, m: 1 }; // where it is now: middle, sine and cosine of the way in, and which way round
export function setLand(x, z, yaw, m) { Object.assign(land, { on: true, x, z, yaw, s: Math.sin(yaw), c: Math.cos(yaw), m }); }
export function clearLand() { land.on = false; }
export const toLocal = (x, z) => { const dx = x - land.x, dz = z - land.z; return { u: (dx * land.c - dz * land.s) * land.m, v: dx * land.s + dz * land.c }; };
export const toWorld = (u, v) => ({ x: land.x + land.c * u * land.m + land.s * v, z: land.z - land.s * u * land.m + land.c * v });
// the part of the world whose ground it changes
export function landArea() {
  const p = [[-BOX.u, ROAD.v0], [BOX.u, ROAD.v0], [-BOX.u, ROAD.v1], [BOX.u, ROAD.v1]].map(([u, v]) => toWorld(u, v));
  return { x0: Math.min(...p.map((q) => q.x)), x1: Math.max(...p.map((q) => q.x)), z0: Math.min(...p.map((q) => q.z)), z1: Math.max(...p.map((q) => q.z)) };
}

function heaps(u, v, steepOnly) {
  let best = 0;
  for (const q of HEAPS) {
    if (steepOnly && !q.steep) continue;
    const bx = q.b[0] - q.a[0], bv = q.b[1] - q.a[1], L2 = bx * bx + bv * bv, t = Math.max(0, Math.min(1, ((u - q.a[0]) * bx + (v - q.a[1]) * bv) / L2));
    const du = q.a[0] + bx * t - u, dv = q.a[1] + bv * t - v, d2 = du * du + dv * dv; if (d2 > q.w * q.w * 1.3) continue;
    const L = t * Math.sqrt(L2) + q.k * 40, w = q.w * (1 + 0.1 * lump(L + 9)), s = 1 - Math.sqrt(d2) / w; if (s <= 0) continue;
    const e = q.flat ? Math.min(1, s / 0.85) : s, h = q.h * (1 + 0.12 * lump(L)) * e * e * (3 - 2 * e); if (h > best) best = h;
  }
  return best;
}
// how strongly the desert's own bushes and heaps are kept out of here (1: none at all)
export function landClears(x, z) { if (!land.on) return false; const p = toLocal(x, z); return Math.abs(p.u) < BOX.u && p.v > BOX.v0 && p.v < BOX.v1 || Math.abs(p.u - roadU(p.v)) < 9 && p.v > ROAD.v0 && p.v < ROAD.v1; }
export function landHeight(x, z) {
  if (!land.on) return 0;
  const p = toLocal(x, z); if (Math.abs(p.u) > BOX.u || p.v < ROAD.v0 || p.v > ROAD.v1) return 0;
  const r = Math.abs(p.u - roadU(p.v)), h = p.v > BOX.v0 && p.v < BOX.v1 ? heaps(p.u, p.v, false) : 0;
  return h || (r < 4 ? -0.16 * (1 - (r / 4) ** 2) : 0); // the road is worn a little into the sand
}
// how high the ground is where it is too steep to climb (as bermHeight is for the compound's banks)
export function landSteep(x, z) { if (!land.on) return 0; const p = toLocal(x, z); return Math.abs(p.u) > BOX.u || p.v < BOX.v0 || p.v > BOX.v1 ? 0 : heaps(p.u, p.v, true); }

const toSun = sunDirection().scale(-1);
// the colour of the ground there: slopes away from the sun darker (as on the heaps, mounds.js), stony ground on the ridges, the road packed and worn
export function landShade(x, z, nx, ny, nz) {
  if (!land.on) return 1;
  const p = toLocal(x, z); if (Math.abs(p.u) > BOX.u || p.v < ROAD.v0 || p.v > ROAD.v1) return 1;
  let k = 1; const r = Math.abs(p.u - roadU(p.v));
  if (p.v > BOX.v0 && p.v < BOX.v1) { const h = heaps(p.u, p.v, false); if (h > 0.02) k = (1 + Math.max(-0.46, Math.min(0.1, ((nx * toSun.x + ny * toSun.y + nz * toSun.z) / toSun.y - 1) * 0.7))) * (1 - (0.13 + 0.05 * lump(p.u * 1.1 + p.v * 0.7)) * Math.min(1, h / 1.6)); } // the sand has blown off the crests and the stony ground shows
  if (r < ROAD.half + 1.4) { const e = Math.min(1, (p.v - ROAD.v0) / 60, (ROAD.v1 - p.v) / 40); k *= 1 - 0.05 * e * Math.min(1, (ROAD.half + 1.4 - r) / 1.4); }
  return k;
}
export const landHump = (u, v) => heaps(u, v, false);
