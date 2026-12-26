// A real hole in an old hull (Gal 2026-12-25: "an actual hole that light comes through, not a black circle").
// The plate is cut open where the shell struck: every triangle under a jagged star is clipped away, on the plate and on
// the lining 5 cm behind it, so you look into the hull and out through the far side. Round the cut the paint is burnt
// off, the cut edge shows the thickness of the plate, and tongues of torn metal are bent in (way in) or out (way out).
// The new corners go into room kept free behind the vehicle's body (vehicles.js), so it stays one draw call.
// Modelled on the real thing: an M113 used as a range target (DVIDS 1166528-1166530).
import { Vector3 } from "@babylonjs/core";

export const ROOM = 6600; // spare corners per vehicle, enough for three shells or so
const N = 15, TORN = { x: 1826 / 2048, y: 108 / 1024, w: 200 / 2048, h: 140 / 1024 }; // where wreck-m113.webp keeps burnt paint (upper half) and torn metal (lower)
const IN = 0.16, OUT = 0.08; // how far behind and in front of the plate the cut reaches

// a convex polygon (rows of 8: position, normal, picture place; then 2: place on the plate) cut by a line: keeps a*x + b*y + c >= 0
function clip(poly, a, b, c) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], s = a * p[8] + b * p[9] + c, t = a * q[8] + b * q[9] + c;
    if (s >= 0) out.push(p);
    if ((s > 0) !== (t > 0) && s !== t) { const k = s / (s - t); out.push(p.map((v, j) => v + (q[j] - v) * k)); }
  }
  return out;
}

// how far a triangle keeps from the middle of the hole (0 = the middle is inside it)
function clear(t) {
  let left = 0, best = 1e9;
  for (let i = 0; i < 3; i++) {
    const ax = t[i][8], ay = t[i][9], ex = t[(i + 1) % 3][8] - ax, ey = t[(i + 1) % 3][9] - ay, k = Math.max(0, Math.min(1, -(ax * ex + ay * ey) / (ex * ex + ey * ey || 1)));
    if (ex * ay - ey * ax < 0) left++;
    best = Math.min(best, Math.hypot(ax + ex * k, ay + ey * k));
  }
  return left === 0 || left === 3 ? 0 : best;
}

// hulk: posed (corners), idx, body, room { v, i } = next free corner / index slot, uv. p, n: point on the plate and its outward normal
export function breach(hulk, p, n, R, wayOut) {
  const { idx, owner, room, uv } = hulk, P = hulk.posed.pos, M = hulk.posed.nor;
  if (room.vEnd - room.v < 1500) return false; // rather no new hole than half a hole
  const ax = Math.abs(n.y) < 0.9 ? Vector3.Cross(Vector3.Up(), n).normalize() : Vector3.Cross(Vector3.Forward(), n).normalize(), ay = Vector3.Cross(n, ax);
  const star = []; for (let i = 0; i < N; i++) { const a = ((i + (Math.random() - 0.5) * 0.7) / N) * Math.PI * 2, r = R * (0.72 + 0.5 * Math.random()), burnt = r + R * (0.1 + 0.32 * Math.random()); star.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, X: Math.cos(a) * burnt, Y: Math.sin(a) * burnt }); }
  const widest = Math.max(...star.map((q) => Math.hypot(q.X, q.Y)));
  const px = p.x, py = p.y, pz = p.z, reach = R * 1.9, first = room.v;
  const corner = (c) => { const v = room.v++; for (let k = 0; k < 3; k++) { P[v * 3 + k] = c[k]; M[v * 3 + k] = c[k + 3]; } uv[v * 2] = c[6]; uv[v * 2 + 1] = c[7]; owner[v] = 0; return v; };
  const add = (poly) => { if (poly.length < 3 || room.v + poly.length > room.vEnd || room.i + (poly.length - 2) * 3 > room.iEnd) return; const s = room.v; poly.forEach(corner); for (let k = 1; k < poly.length - 1; k++) { idx[room.i++] = s; idx[room.i++] = s + k; idx[room.i++] = s + k + 1; } };
  const end = room.i; // the pieces added below are not looked at again
  for (let t = 0; t < end; t += 3) {
    if (t === hulk.bodyI) t = room.iStart; // past the loose parts
    if (t >= end) break;
    const i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2]; if (i0 === i1) continue;
    let lowX = 1e9, hiX = -1e9, lowY = 1e9, hiY = -1e9, near = 1e9, far = -1e9;
    for (let c = t; c < t + 3; c++) {
      const i = idx[c] * 3, x = P[i] - px, y = P[i + 1] - py, z = P[i + 2] - pz, u = x * ax.x + y * ax.y + z * ax.z, v = x * ay.x + y * ay.y + z * ay.z, d = x * n.x + y * n.y + z * n.z;
      if (u < lowX) lowX = u; if (u > hiX) hiX = u; if (v < lowY) lowY = v; if (v > hiY) hiY = v; if (d < near) near = d; if (d > far) far = d;
    }
    if (hiX < -reach || lowX > reach || hiY < -reach || lowY > reach || far < -IN || near > OUT) continue;
    const tri = [i0, i1, i2].map((i) => { const x = P[i * 3] - px, y = P[i * 3 + 1] - py, z = P[i * 3 + 2] - pz; return [P[i * 3], P[i * 3 + 1], P[i * 3 + 2], M[i * 3], M[i * 3 + 1], M[i * 3 + 2], uv[i * 2], uv[i * 2 + 1], x * ax.x + y * ax.y + z * ax.z, x * ay.x + y * ay.y + z * ay.z]; });
    let part = tri; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) part = clip(part, a, b, reach);
    if (part.length < 3 || clear(tri) > widest) continue;
    near = 1e9; far = -1e9; for (const c of part) { const d = (c[0] - p.x) * n.x + (c[1] - p.y) * n.y + (c[2] - p.z) * n.z; near = Math.min(near, d); far = Math.max(far, d); }
    if (far < -IN || near > OUT || far - near > 0.6) continue;
    if (room.v + 170 > room.vEnd) break;
    idx[t + 1] = idx[t + 2] = i0; // gone; what is left of it comes back in pieces
    const plate = near > -0.03;
    for (let i = 0; i < N; i++) {
      const a = star[i], b = star[(i + 1) % N];
      let w = clip(tri, -a.y, a.x, 0); if (w.length < 3) continue;
      w = clip(w, b.y, -b.x, 0); if (w.length < 3) continue; // the slice of it between two rays from the middle
      const line = (x0, y0, x1, y1) => [y1 - y0, x0 - x1, x1 * y0 - x0 * y1]; // >= 0 outside the edge
      w = clip(w, ...line(a.x, a.y, b.x, b.y)); if (w.length < 3) continue;
      if (!plate) { add(w); continue; }
      const e = line(a.X, a.Y, b.X, b.Y); add(clip(w, ...e));
      const ring = clip(w, -e[0], -e[1], -e[2]).map((c) => { const q = c.slice(), r = Math.hypot(c[8], c[9]), r0 = Math.hypot(a.x + b.x, a.y + b.y) / 2, r1 = Math.hypot(a.X + b.X, a.Y + b.Y) / 2; q[6] = TORN.x + TORN.w * (0.04 + 0.9 * Math.min(1, Math.max(0, (r - r0) / (r1 - r0)))); q[7] = TORN.y + TORN.h * (0.03 + 0.48 * ((i + (Math.atan2(c[9], c[8]) - Math.atan2(a.y, a.x) + 6.2832) % 6.2832 / 0.42) / N % 1)); return q; });
      add(ring);
    }
  }
  if (room.v === first) return false;
  // the thickness of the plate, and tongues of torn metal
  const at = (x, y, d) => [p.x + ax.x * x + ay.x * y + n.x * d, p.y + ax.y * x + ay.y * y + n.y * d, p.z + ax.z * x + ay.z * y + n.z * d];
  const metal = (pts) => {
    const a = Vector3.FromArray(pts[0]), m = Vector3.Cross(Vector3.FromArray(pts[1]).subtract(a), Vector3.FromArray(pts[2]).subtract(a)).normalize(), u0 = Math.random() * 0.6, v0 = 0.58 + Math.random() * 0.12;
    add(pts.map((q, k) => [...q, m.x, m.y, m.z, TORN.x + TORN.w * (u0 + (k === 1 || k === 2 ? 0.35 : 0.02)), TORN.y + TORN.h * (v0 + (k > 1 ? 0.25 : 0))]));
  };
  for (let i = 0; i < N; i++) {
    const a = star[i], b = star[(i + 1) % N];
    metal([at(a.x, a.y, 0.004), at(b.x, b.y, 0.004), at(b.x * 0.97, b.y * 0.97, -0.06), at(a.x * 0.97, a.y * 0.97, -0.06)]);
    if (Math.random() < 0.3) continue;
    const out = wayOut || Math.random() < 0.3, k = out ? 0.92 + Math.random() * 0.35 : 0.5 + Math.random() * 0.3, d = (out ? 1 : -1) * R * (0.25 + Math.random() * 0.45), s = 0.3 + Math.random() * 0.4;
    const tx = (a.x + (b.x - a.x) * s) * k, ty = (a.y + (b.y - a.y) * s) * k, kx = (a.x + b.x) * 0.5 * (k + 1) * 0.5, ky = (a.y + b.y) * 0.5 * (k + 1) * 0.5, sx = (b.x - a.x) * 0.36, sy = (b.y - a.y) * 0.36;
    metal([at(a.x, a.y, 0), at(b.x, b.y, 0), at(kx + sx, ky + sy, d * 0.42), at(kx - sx, ky - sy, d * 0.42)]); // bent once half way
    metal([at(kx - sx, ky - sy, d * 0.42), at(kx + sx, ky + sy, d * 0.42), at(tx, ty, d)]);
  }
  hulk.body.count = room.v; // the new pieces move with the body
  return true;
}
