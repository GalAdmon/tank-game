// The ambush site's loose things (Poly Haven, CC0): simplified and put on one shared picture -> ambush-props.glb + ambush-props.webp,
// and the picture of the mud-and-stone walls -> ruin-wall.webp.
// Run from a folder with @gltf-transform/{core,extensions,functions}, meshoptimizer and sharp: node bake.mjs <models folder> <wall diffuse jpg> <out folder>
import { NodeIO, Document } from '@gltf-transform/core'; import { quantize } from '@gltf-transform/functions'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier as S } from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'fs';
await S.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), [, , PH, WALL, OUT] = process.argv;
const C = 384, W = C * 4, H = C * 2;
const LIST = [['concrete_road_barrier', 0, 0, 380, 'barrier'], ['namaqualand_boulder_02', 1, 0, 520, 'boulder2'], ['namaqualand_boulder_03', 2, 0, 640, 'boulder3'], ['namaqualand_boulder_05', 3, 0, 260, 'boulder5'], ['old_tyre', 0, 1, 300, 'tyre'], ['barrel_03', 1, 1, 260, 'barrel'], ['namaqualand_rocks_01', 2, 1, 70, 'rock']];
const put = [], parts = [], SAND = [206, 186, 152];
for (const [n, cx, cy, want, name] of LIST) {
  const t = (k) => `${PH}/${n}/textures/${fs.readdirSync(`${PH}/${n}/textures`).find((f) => f.includes(k))}`;
  const ao = await sharp(t('_arm_')).resize(C, C).extractChannel(0).raw().toBuffer(), d = await sharp(t('_diff_')).resize(C, C).removeAlpha().raw().toBuffer();
  const lift = name === 'tyre' ? 1.2 : name === 'barrel' ? 1.1 : 1.15, dust = name === 'barrier' ? 0.3 : name.startsWith('b') && name !== 'barrel' || name === 'rock' ? 0.42 : name === 'barrel' ? 0.5 : 0.24; // poodra lies on everything
  for (let i = 0; i < C * C; i++) { const k = (0.45 + 0.55 * ao[i] / 255) * lift; for (let j = 0; j < 3; j++) d[i * 3 + j] = Math.min(255, (d[i * 3 + j] * (1 - dust) + SAND[j] * dust) * k); }
  put.push({ input: await sharp(d, { raw: { width: C, height: C, channels: 3 } }).png().toBuffer(), left: cx * C, top: cy * C });
  const doc = await io.read(`${PH}/${n}/a.gltf`); let q = 0;
  for (const node of doc.getRoot().listNodes()) { const m = node.getMesh(); if (!m) continue; const p = m.listPrimitives()[0];
    const P = Float32Array.from(p.getAttribute('POSITION').getArray()), N = p.getAttribute('NORMAL').getArray(), U = p.getAttribute('TEXCOORD_0').getArray(), I = new Uint32Array(p.getIndices().getArray()), at = new Float32Array(P.length / 3 * 5);
    for (let i = 0; i < P.length / 3; i++) at.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2], U[i * 2 + 1]], i * 5);
    let J = S.simplifyWithAttributes(I, P, 3, at, 5, [0.15, 0.15, 0.15, 0.8, 0.8], null, want * 3, 0.2)[0];
    if (J.length > want * 4.5) J = S.simplifySloppy(I, P, 3, null, want * 3, 0.2)[0];
    const g = { name: name + (name === 'rock' ? q++ : ''), P: [], N: [], U: [], I: [] }, map = new Map();
    for (const v of J) { let w = map.get(v); if (w === undefined) { w = map.size; map.set(v, w); g.P.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); g.N.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); const u = Math.min(0.995, Math.max(0.005, U[v * 2])), y = Math.min(0.995, Math.max(0.005, U[v * 2 + 1])); g.U.push((cx + u) * C / W, (cy + y) * C / H); } g.I.push(w); }
    parts.push(g); console.log(g.name, I.length / 3, '->', J.length / 3); }
}
await sharp({ create: { width: W, height: H, channels: 3, background: '#a08a68' } }).composite(put).webp({ quality: 78 }).toFile(`${OUT}/ambush-props.webp`);
await sharp(WALL).resize(768, 768).modulate({ brightness: 1.04, saturation: 0.95 }).webp({ quality: 74 }).toFile(`${OUT}/ruin-wall.webp`);
const d = new Document(), b = d.createBuffer(), sc = d.createScene(), A = (a, t) => d.createAccessor().setArray(a).setType(t).setBuffer(b);
for (const g of parts) sc.addChild(d.createNode(g.name).setMesh(d.createMesh(g.name).addPrimitive(d.createPrimitive().setAttribute('POSITION', A(new Float32Array(g.P), 'VEC3')).setAttribute('NORMAL', A(new Float32Array(g.N), 'VEC3')).setAttribute('TEXCOORD_0', A(new Float32Array(g.U), 'VEC2')).setIndices(A(new Uint32Array(g.I), 'SCALAR')))));
await d.transform(quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 14 })); await io.write(`${OUT}/ambush-props.glb`, d);
