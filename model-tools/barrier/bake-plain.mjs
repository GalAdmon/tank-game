// Concrete pieces whose picture needs no cleaning, for src/barriers.js. Set to size, their dents drawn into the picture, lightened, and dusted with poodra on top and along the foot.
//   block: the square block with its lifting loop, from "Concrete Barrier" by Sebastian Webster (Sketchfab, CC BY 4.0), its finest version
//   wall:  the tall wall (Bremer wall, T-wall), from "Concrete Barrier (vertical)" by tylerlherring (Sketchfab, CC BY 4.0)
//   hedgehog: the steel one, from "Hedgehog Anti-Tank Obstacle PBR" by gloomDelusion (Sketchfab, CC BY 4.0), with a fifth of its triangles
// All downloaded by Gal (2027-01-02). Run from a folder with @gltf-transform/{core,extensions,functions}, meshoptimizer and sharp: node bake-plain.mjs <block | wall | hedgehog> <the model, glb> <out folder>
import { NodeIO, Document } from '@gltf-transform/core'; import { quantize } from '@gltf-transform/functions'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import sharp from 'sharp'; import { MeshoptSimplifier as Simple } from 'meshoptimizer';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), [, , NAME, SRC, OUT] = process.argv, [WIDE, LIT, KEEP] = { block: [1.25, 170, 0.6], wall: [1.83, 205, 0.45], hedgehog: [1.6, 0, 1] }[NAME], SAND = [206, 186, 152], S = 1024;
const root = (await io.read(SRC)).getRoot(), node = root.listNodes().find((n) => n.getMesh() && (NAME !== 'block' || n.getMesh().getName().includes('LOD0'))), M = node.getWorldMatrix(), prim = node.getMesh().listPrimitives()[0], p0 = prim.getAttribute('POSITION').getArray(), n0 = prim.getAttribute('NORMAL').getArray(), steel = NAME === 'hedgehog'; let U = prim.getAttribute('TEXCOORD_0').getArray(), I = new Uint32Array(prim.getIndices().getArray()); let P = new Float32Array(p0.length), N = new Float32Array(p0.length);
for (let i = 0; i < P.length; i += 3) { const n = [0, 1, 2].map((k) => M[k] * n0[i] + M[4 + k] * n0[i + 1] + M[8 + k] * n0[i + 2]), l = Math.hypot(...n) || 1; P.set([0, 1, 2].map((k) => M[k] * p0[i] + M[4 + k] * p0[i + 1] + M[8 + k] * p0[i + 2] + M[12 + k]), i); N.set(n.map((v) => v / l), i); }
const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
const big = WIDE / (hi[0] - lo[0]); for (let i = 0; i < P.length; i++) P[i] = (P[i] - (i % 3 === 1 ? lo[1] : (lo[i % 3] + hi[i % 3]) / 2)) * big; console.log('size', hi.map((h, k) => ((h - lo[k]) * big).toFixed(2)).join(' x '));
const mat = prim.getMaterial(), raw = async (t) => (await sharp(Buffer.from(t.getImage())).resize(S, S).removeAlpha().raw().toBuffer()), pic = await raw(mat.getBaseColorTexture()), bump = await raw(mat.getNormalTexture());
const Y = new Float32Array(S * S).fill(99), UP = new Float32Array(S * S), AX = new Float32Array(S * S); // where on the block each point of the picture is, and how much it faces up
for (let t = 0; t < I.length; t += 3) {
  const v = [I[t], I[t + 1], I[t + 2]], q = v.map((i) => [U[i * 2] * S, U[i * 2 + 1] * S]), d = (q[1][1] - q[2][1]) * (q[0][0] - q[2][0]) + (q[2][0] - q[1][0]) * (q[0][1] - q[2][1]); if (Math.abs(d) < 1e-9) continue;
  const X = q.map((p) => p[0]), Z = q.map((p) => p[1]);
  for (let y = Math.max(0, Math.floor(Math.min(...Z)) - 1); y <= Math.min(S - 1, Math.ceil(Math.max(...Z)) + 1); y++) for (let x = Math.max(0, Math.floor(Math.min(...X)) - 1); x <= Math.min(S - 1, Math.ceil(Math.max(...X)) + 1); x++) {
    const a = ((q[1][1] - q[2][1]) * (x - q[2][0]) + (q[2][0] - q[1][0]) * (y - q[2][1])) / d, b = ((q[2][1] - q[0][1]) * (x - q[2][0]) + (q[0][0] - q[2][0]) * (y - q[2][1])) / d, g = 1 - a - b; if (a < -0.1 || b < -0.1 || g < -0.1) continue;
    const mix = (B, k) => B[v[0] * 3 + k] * a + B[v[1] * 3 + k] * b + B[v[2] * 3 + k] * g, o = y * S + x; Y[o] = mix(P, 1); UP[o] = mix(N, 1); AX[o] = mix(P, 0) + mix(P, 2);
  }
}
const rnd = (i, j = 0) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }, noise = (x, y = 0) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return (rnd(i, j) * (1 - u) + rnd(i + 1, j) * u) * (1 - w) + (rnd(i, j + 1) * (1 - u) + rnd(i + 1, j + 1) * u) * w; }, step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
for (let o = 0; o < S * S; o++) { const k0 = o * 3, rust = !steel && pic[k0] > pic[k0 + 2] * 1.7, dent = 1 + 0.5 * (bump[k0 + 1] - 128) / 128 + 0.25 * (bump[k0] - 128) / 128; if (Y[o] > 98) continue;
  const top = step(0.75, 0.95, UP[o]), dust = rust ? 0.15 : steel ? 0.12 + top * 0.35 * noise(AX[o] * 9, Y[o] * 9) + 0.3 * step(0.2, 0.02, Y[o]) : Math.min(0.85, 0.2 + 0.25 * noise(AX[o] * 4, Y[o] * 5) + top * (0.3 + 0.4 * noise(AX[o] * 7, o / S / 11)) + 0.65 * step(0.28, 0.02, Y[o] + 0.14 * (noise(AX[o] * 5) - 0.5)));
  for (let k = 0; k < 3; k++) { const c = Math.min(235, (rust ? pic[k0 + k] : steel ? 14 + pic[k0 + k] * 2.1 : LIT + (pic[k0 + k] * 1.5 - LIT) * KEEP) * dent); pic[k0 + k] = Math.min(255, c * (1 - dust) + SAND[k] * dust); } }
if (steel) { // the small rivets go first
  await Simple.ready; const at = new Float32Array(P.length / 3 * 5); for (let i = 0; i < P.length / 3; i++) at.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2], U[i * 2 + 1]], i * 5);
  const J = Simple.simplifyWithAttributes(I, P, 3, at, 5, [0.1, 0.1, 0.1, 0.4, 0.4], null, 1000 * 3, 0.012, ['Prune'])[0], map = new Map(), p = [], n = [], u = [];
  const K = Array.from(J, (i) => { let w = map.get(i); if (w === undefined) { w = map.size; map.set(i, w); p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); n.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); u.push(U[i * 2], U[i * 2 + 1]); } return w; });
  I = new Uint32Array(K); P = new Float32Array(p); N = new Float32Array(n); U = new Float32Array(u);
}
await sharp(pic, { raw: { width: S, height: S, channels: 3 } }).resize(512, 512).webp({ quality: 82 }).toFile(`${OUT}/${NAME}.webp`);
const d = new Document(), b = d.createBuffer(), sc = d.createScene(), acc = (a, t) => d.createAccessor().setArray(a).setType(t).setBuffer(b);
sc.addChild(d.createNode(NAME).setMesh(d.createMesh(NAME).addPrimitive(d.createPrimitive().setAttribute('POSITION', acc(P, 'VEC3')).setAttribute('NORMAL', acc(N, 'VEC3')).setAttribute('TEXCOORD_0', acc(new Float32Array(U), 'VEC2')).setIndices(acc(I, 'SCALAR')))));
await d.transform(quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 14 })); await io.write(`${OUT}/${NAME}.glb`, d); console.log('triangles', I.length / 3);
