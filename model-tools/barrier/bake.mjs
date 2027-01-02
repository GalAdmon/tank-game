// The concrete barrier (Jersey profile) used on the range, made to be used anywhere -> barrier.glb + barrier.webp.
// From "concrete road barrier photoscanned" by widthRider (Sketchfab, CC BY 4.0), downloaded by Gal: graffiti and stamps taken off its picture first
// (clean.py), then made lighter to draw, somewhat longer (the middle is drawn out, the ends keep their shape), and dusted with poodra on top and along the foot.
// Run from a folder with @gltf-transform/{core,extensions,functions}, meshoptimizer and sharp: node bake.mjs <the scan, glb> <its cleaned picture> <out folder>
import { NodeIO, Document } from '@gltf-transform/core'; import { quantize } from '@gltf-transform/functions'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier as S } from 'meshoptimizer'; import sharp from 'sharp';
await S.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), [, , SRC, PIC, OUT] = process.argv, LEN = 2.75, TALL = 0.83, WANT = 520, SAND = [206, 186, 152];
const node = (await io.read(SRC)).getRoot().listNodes().find((n) => n.getMesh()), M = node.getWorldMatrix(), prim = node.getMesh().listPrimitives()[0], p0 = prim.getAttribute('POSITION').getArray(), n0 = prim.getAttribute('NORMAL').getArray(), U = prim.getAttribute('TEXCOORD_0').getArray(), I = new Uint32Array(prim.getIndices().getArray()), P = new Float32Array(p0.length), N = new Float32Array(p0.length);
for (let i = 0; i < P.length; i += 3) { const w = [0, 1, 2].map((k) => M[k] * p0[i] + M[4 + k] * p0[i + 1] + M[8 + k] * p0[i + 2] + M[12 + k]), m = [0, 1, 2].map((k) => M[k] * n0[i] + M[4 + k] * n0[i + 1] + M[8 + k] * n0[i + 2]), l = Math.hypot(...m) || 1; P.set([w[2], w[1], -w[0]], i); N.set([m[2] / l, m[1] / l, -m[0] / l], i); } // lengthwise along X
const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
const big = TALL / (hi[1] - lo[1]), half = (hi[0] - lo[0]) / 2 * big, KEEP = half - 0.25, add = LEN / 2 - half; console.log('scan', hi.map((h, k) => +(h - lo[k]).toFixed(3)), 'scaled', big.toFixed(3), 'middle drawn out', ((KEEP + add) / KEEP).toFixed(2));
for (let i = 0; i < P.length; i += 3) { const x = (P[i] - (hi[0] + lo[0]) / 2) * big, a = Math.abs(x); P[i] = Math.sign(x) * (a < KEEP ? a * (KEEP + add) / KEEP : a + add); P[i + 1] = (P[i + 1] - lo[1]) * big; P[i + 2] = (P[i + 2] - (hi[2] + lo[2]) / 2) * big; }
// how high each point of the picture is on the barrier, and how much it faces up: that is where the sand lies
const { data, info } = await sharp(PIC).removeAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height, Y = new Float32Array(W * H).fill(9), UP = new Float32Array(W * H), AX = new Float32Array(W * H);
for (let t = 0; t < I.length; t += 3) {
  const v = [I[t], I[t + 1], I[t + 2]], q = v.map((i) => [U[i * 2] * W, U[i * 2 + 1] * H]), d = (q[1][1] - q[2][1]) * (q[0][0] - q[2][0]) + (q[2][0] - q[1][0]) * (q[0][1] - q[2][1]); if (Math.abs(d) < 1e-9) continue;
  const X = q.map((p) => p[0]), Z = q.map((p) => p[1]);
  for (let y = Math.max(0, Math.floor(Math.min(...Z)) - 1); y <= Math.min(H - 1, Math.ceil(Math.max(...Z)) + 1); y++) for (let x = Math.max(0, Math.floor(Math.min(...X)) - 1); x <= Math.min(W - 1, Math.ceil(Math.max(...X)) + 1); x++) {
    const a = ((q[1][1] - q[2][1]) * (x - q[2][0]) + (q[2][0] - q[1][0]) * (y - q[2][1])) / d, b = ((q[2][1] - q[0][1]) * (x - q[2][0]) + (q[0][0] - q[2][0]) * (y - q[2][1])) / d, g = 1 - a - b; if (a < -0.1 || b < -0.1 || g < -0.1) continue;
    const mix = (B, k) => B[v[0] * 3 + k] * a + B[v[1] * 3 + k] * b + B[v[2] * 3 + k] * g, o = y * W + x; Y[o] = mix(P, 1); UP[o] = mix(N, 1); AX[o] = mix(P, 0);
  }
}
const rnd = (i, j = 0) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }, noise = (x, y = 0) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return (rnd(i, j) * (1 - u) + rnd(i + 1, j) * u) * (1 - w) + (rnd(i, j + 1) * (1 - u) + rnd(i + 1, j + 1) * u) * w; }, step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
for (let o = 0; o < W * H; o++) { if (Y[o] > 8) continue; const m = AX[o], top = step(0.75, 0.95, UP[o]), slope = step(0.35, 0.7, UP[o]) * (1 - top), dust = Math.min(0.85, 0.08 + top * (0.35 + 0.35 * noise(m * 9, o / W / 9)) + slope * 0.2 * noise(m * 5) + 0.6 * step(0.2, 0.02, Y[o] + 0.1 * (noise(m * 6) - 0.5)));
  for (let k = 0; k < 3; k++) { const c = data[o * 3 + k], worn = Math.min(235, 170 * Math.pow(c / 200, 1.35)) * [1, 0.985, 0.95][k]; data[o * 3 + k] = Math.min(255, worn * (1 - dust) + SAND[k] * dust); } } // (the scan was lit brightly: taken down to grey concrete, with its streaks a little stronger)
const at = new Float32Array(P.length / 3 * 5); for (let i = 0; i < P.length / 3; i++) at.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2], U[i * 2 + 1]], i * 5);
const J = S.simplifyWithAttributes(I, P, 3, at, 5, [0.1, 0.1, 0.1, 0.6, 0.6], null, WANT * 3, 0.1)[0], g = { P: [], N: [], U: [], I: [] }, map = new Map();
for (let t = 0; t < J.length; t += 3) { const v = [J[t], J[t + 1], J[t + 2]]; if (v.every((i) => P[i * 3 + 1] < 0.03 || N[i * 3 + 1] < -0.8)) continue; // its underside is never seen
  for (const i of v) { let w = map.get(i); if (w === undefined) { w = map.size; map.set(i, w); g.P.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); g.N.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); g.U.push(U[i * 2], U[i * 2 + 1]); } g.I.push(w); } }
await sharp(data, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 80 }).toFile(`${OUT}/barrier.webp`);
const d = new Document(), b = d.createBuffer(), sc = d.createScene(), acc = (a, t) => d.createAccessor().setArray(a).setType(t).setBuffer(b);
sc.addChild(d.createNode('barrier').setMesh(d.createMesh('barrier').addPrimitive(d.createPrimitive().setAttribute('POSITION', acc(new Float32Array(g.P), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(g.N), 'VEC3')).setAttribute('TEXCOORD_0', acc(new Float32Array(g.U), 'VEC2')).setIndices(acc(new Uint32Array(g.I), 'SCALAR')))));
await d.transform(quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 14 })); await io.write(`${OUT}/barrier.glb`, d);
console.log('triangles', I.length / 3, '->', g.I.length / 3, 'corners', g.P.length / 3);
