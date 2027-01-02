// The concrete barrier (Jersey profile) used on the range, made to be used anywhere -> barrier.glb + barrier.webp.
// Shape: Poly Haven's scanned "Concrete Road Barrier" (CC0) with its own chips and knocks, drawn out from 1.5 to 3 m (the ends keep
// their size, only the middle gets longer). Its black and white paint is left off: the surface is Poly Haven's "Dirty Concrete" (CC0), with the
// scan's own hollows and chipped edges worked into it, damp streaks running down, and poodra on top and along the foot.
// Run from a folder with @gltf-transform/{core,extensions,functions}, meshoptimizer and sharp:
//   node bake.mjs <folder of the barrier: a.gltf, .bin, textures> <dirty concrete diffuse jpg> <out folder>
import { NodeIO, Document } from '@gltf-transform/core'; import { quantize } from '@gltf-transform/functions'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier as S } from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'fs';
await S.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), [, , SRC, CONCRETE, OUT] = process.argv;
const LEN = 3, W = 1024, H = 1024, PX = 1000 / LEN, WANT = 420, SAND = [206, 186, 152];
const prim = (await io.read(`${SRC}/a.gltf`)).getRoot().listMeshes()[0].listPrimitives()[0];
const P = Float32Array.from(prim.getAttribute('POSITION').getArray()), N = prim.getAttribute('NORMAL').getArray(), U = prim.getAttribute('TEXCOORD_0').getArray(), I = new Uint32Array(prim.getIndices().getArray());
let lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
const half = (hi[0] - lo[0]) / 2, mid = (hi[0] + lo[0]) / 2, zm = (hi[2] + lo[2]) / 2, KEEP = 0.38, add = LEN / 2 - half; // within KEEP of the middle it is stretched, outside that only moved apart
for (let i = 0; i < P.length; i += 3) { const x = P[i] - mid, a = Math.abs(x); P[i] = Math.sign(x) * (a < KEEP ? a * (KEEP + add) / KEEP : a + add); P[i + 2] -= zm; }
// the picture: front, back and top lie full length under each other, the two ends below them
const CH = [[12, 8], [12, 300], [12, 592], [12, 720], [320, 720]], TALL = 0.85;
const chart = (nx, ny, nz) => (ny > 0.75 ? 2 : Math.abs(nx) > 0.75 ? (nx > 0 ? 3 : 4) : nz > 0 ? 0 : 1);
const spot = (c, x, y, z) => { const [u, v] = CH[c]; return c < 2 ? [u + (x + LEN / 2) * PX, v + (TALL - y) * PX] : c === 2 ? [u + (x + LEN / 2) * PX, v + (z + 0.17) * PX] : [u + (z + 0.4) * PX, v + (TALL - y) * PX]; };
const faceN = (a, b, c) => { const e = [0, 1, 2].map((k) => P[b * 3 + k] - P[a * 3 + k]), f = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1; return n.map((v) => v / l); };
// the full scan laid onto that picture: how open each spot is (its AO) and which way it tilts
const ao = await sharp(`${SRC}/textures/${fs.readdirSync(`${SRC}/textures`).find((f) => f.includes('_arm_'))}`).extractChannel(0).raw().toBuffer({ resolveWithObject: true }), A = new Float32Array(W * H).fill(1), T = new Float32Array(W * H).fill(0), HIT = new Uint8Array(W * H), UP = new Float32Array(W * H);
for (let t = 0; t < I.length; t += 3) {
  const v = [I[t], I[t + 1], I[t + 2]], n = faceN(...v), c = chart(...n), q = v.map((i) => spot(c, P[i * 3], P[i * 3 + 1], P[i * 3 + 2])), d = (q[1][1] - q[2][1]) * (q[0][0] - q[2][0]) + (q[2][0] - q[1][0]) * (q[0][1] - q[2][1]); if (Math.abs(d) < 1e-9 || n[1] < -0.7) continue;
  const X = q.map((p) => p[0]), Y = q.map((p) => p[1]);
  for (let y = Math.max(0, Math.floor(Math.min(...Y))); y <= Math.min(H - 1, Math.ceil(Math.max(...Y))); y++) for (let x = Math.max(0, Math.floor(Math.min(...X))); x <= Math.min(W - 1, Math.ceil(Math.max(...X))); x++) {
    const a = ((q[1][1] - q[2][1]) * (x - q[2][0]) + (q[2][0] - q[1][0]) * (y - q[2][1])) / d, b = ((q[2][1] - q[0][1]) * (x - q[2][0]) + (q[0][0] - q[2][0]) * (y - q[2][1])) / d, g = 1 - a - b; if (a < -0.05 || b < -0.05 || g < -0.05) continue;
    const mix = (B, s, k) => B[v[0] * s + k] * a + B[v[1] * s + k] * b + B[v[2] * s + k] * g, w = ao.info.width, uu = mix(U, 2, 0), vv = mix(U, 2, 1), o = y * W + x;
    A[o] = ao.data[(Math.min(w - 1, Math.max(0, (vv * w) | 0)) * w + Math.min(w - 1, Math.max(0, (uu * w) | 0))) * ao.info.channels] / 255; const ny = mix(N, 3, 1), nx = mix(N, 3, 0); T[o] = c === 2 ? -Math.hypot(nx, mix(N, 3, 2)) : ny + 0.4 * nx; UP[o] = ny; HIT[o] = 1;
  }
}
const blur = (src, r) => { let s = src; for (const [dx, dy] of [[1, 0], [0, 1]]) { const o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let t = 0, n = 0; for (let k = -r; k <= r; k++) { const X = x + dx * k, Y = y + dy * k; if (X < 0 || Y < 0 || X >= W || Y >= H || !HIT[Y * W + X]) continue; t += s[Y * W + X]; n++; } o[y * W + x] = n ? t / n : 0; } s = o; } return s; };
const soft = blur(T, 7), rnd = (i, j = 0) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }, noise = (x, y = 0) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return (rnd(i, j) * (1 - u) + rnd(i + 1, j) * u) * (1 - w) + (rnd(i, j + 1) * (1 - u) + rnd(i + 1, j + 1) * u) * w; };
const C = await sharp(CONCRETE).resize(1024, 1024).removeAlpha().raw().toBuffer(), px = Buffer.alloc(W * H * 3), step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const o = y * W + x, c = y < 296 ? 0 : y < 588 ? 1 : y < 712 ? 2 : x < 316 ? 3 : 4, [u, v] = CH[c], m = (x - u) / PX, high = c === 2 ? TALL : TALL - (y - v) / PX; // m along it, m above the ground
  const at = (X, Y) => (((Y | 0) % 1024 + 1024) % 1024 * 1024 + ((X | 0) % 1024 + 1024) % 1024) * 3, p = at(m * 560 + c * 311, y * 1.68 + c * 177), q = at(m * 560 + 417 + c * 97, y * 1.68 + 603);
  const streak = c === 2 ? 0 : 0.13 * step(0.5, 0.95, noise(m * 15 + c * 40, high * 2.2) * 0.7 + 0.45 * noise(m * 47, high * 5)) * step(0.1, 0.75, high), edge = Math.max(-0.28, Math.min(0.3, HIT[o] ? (T[o] - soft[o]) * 0.55 : 0)), shade = (0.5 + 0.5 * A[o]) * (1 + edge) * (1 - streak) * (0.93 + 0.14 * noise(m * 2.1 + c * 9, high * 4)) * 1.22;
  const dusty = Math.min(0.85, 0.16 + (c === 2 ? 0.34 + 0.3 * noise(m * 9, y * 0.06) : 0) + 0.55 * step(0.26, 0.02, high + 0.12 * (noise(m * 6 + c * 20) - 0.5)) + 0.22 * step(0.45, 0.8, UP[o]) * (c === 2 ? 0 : 1)); // poodra: on top, on the sloping foot, and blown against the ground
  for (let k = 0; k < 3; k++) { const dark = C[p + k], light = C[q + k], g = Math.max(dark, 0.35 * dark + 0.65 * light); px[o * 3 + k] = Math.min(255, (g * (1 - dusty) + SAND[k] * dusty) * shade); }
}
// fewer triangles; corners are doubled where two parts of the picture meet
// (the little lifting loops do not survive this: they are left out)
const ups = []; for (let i = 0; i < P.length; i += 3) if (N[i + 1] > 0.95 && P[i + 1] > 0.6) ups.push(P[i + 1]); ups.sort((a, b) => a - b); const top = ups[ups.length >> 1] + 0.012, body = []; for (let t = 0; t < I.length; t += 3) if (Math.min(P[I[t] * 3 + 1], P[I[t + 1] * 3 + 1], P[I[t + 2] * 3 + 1]) < top) body.push(I[t], I[t + 1], I[t + 2]);
const at = new Float32Array(P.length); at.set(N); const J = S.simplifyWithAttributes(new Uint32Array(body), P, 3, at, 3, [0.12, 0.12, 0.12], null, WANT * 3, 0.1)[0], g = { P: [], N: [], U: [], I: [] }, map = new Map();
for (let t = 0; t < J.length; t += 3) { const v = [J[t], J[t + 1], J[t + 2]], n = faceN(...v), c = chart(...n); if (n[1] < -0.8) continue; // its underside is never seen
  for (const i of v) { const key = i * 8 + c; let w = map.get(key); if (w === undefined) { w = map.size; map.set(key, w); g.P.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); g.N.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); const q = spot(c, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); g.U.push(Math.min(1, Math.max(0, q[0] / W)), Math.min(1, Math.max(0, q[1] / H))); } g.I.push(w); } }
await sharp(px, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 80 }).toFile(`${OUT}/barrier.webp`);
const d = new Document(), b = d.createBuffer(), sc = d.createScene(), acc = (a, t) => d.createAccessor().setArray(a).setType(t).setBuffer(b);
sc.addChild(d.createNode('barrier').setMesh(d.createMesh('barrier').addPrimitive(d.createPrimitive().setAttribute('POSITION', acc(new Float32Array(g.P), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(g.N), 'VEC3')).setAttribute('TEXCOORD_0', acc(new Float32Array(g.U), 'VEC2')).setIndices(acc(new Uint32Array(g.I), 'SCALAR')))));
await d.transform(quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 14 })); await io.write(`${OUT}/barrier.glb`, d);
console.log('top', top, 'size', lo, hi, 'triangles', I.length / 3, '->', g.I.length / 3, 'corners', g.P.length / 3);
