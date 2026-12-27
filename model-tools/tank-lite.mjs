// Makes the two tank models the game loads, out of the split one (tank-split.glb = the old public/tank-web.glb, see README.md):
//   tank-web.glb   full detail, for computers
//   tank-lite.glb  for phones: fewer triangles and smaller pictures. On a phone one screen point covers about 2 cm of the
//                  tank, so whatever is smaller than that cannot be seen, but it still costs memory and time.
// In both, everything but the tracks shares one set of pictures (an atlas), so the game can draw the whole hull in one go.
// Before that there were 28 materials, and every separate one costs the processor time in every frame.
// Both come already painted Sinai grey with a film of dust. The game used to do that itself at every start, on the phone,
// and kept both the old and the new pictures in memory.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, joinPrimitives, weldPrimitive, draco, compactPrimitive } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import draco3d from "draco3dgltf";
import sharp from "sharp";

const [src, outWeb, outLite] = process.argv.slice(2);
const SINAI = [126, 124, 106];  // IDF "Sinai grey": a grey with a khaki-green cast
const UV = 3;           // how much sliding of the picture counts as error (metres per whole picture)
const SAND = [224, 211, 186];

// the model's olive green as Sinai grey, keeping all of its detail, with a thin film of powder. null: not a painted part
function repaint(px, w) {
  const green = (r, g, b) => g >= r * 0.92 && g > b * 1.05, lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b, lums = [];
  for (let i = 0; i < px.length; i += 28) if (green(px[i], px[i + 1], px[i + 2])) lums.push(lum(px[i], px[i + 1], px[i + 2]));
  if (lums.length < 50) return null;
  const ref = lums.sort((a, b) => a - b)[lums.length >> 1] || 80, out = Buffer.alloc(px.length);
  for (let i = 0, p = 0; i < px.length; i += 4, p++) {
    let r = px[i], g = px[i + 1], b = px[i + 2];
    if (green(r, g, b)) { const k = Math.min(1.6, lum(r, g, b) / ref); r = SINAI[0] * k; g = SINAI[1] * k; b = SINAI[2] * k; }
    const x = p % w, y = (p / w) | 0, n = (Math.sin(x * 0.045 + y * 0.013) + Math.sin(y * 0.052 - x * 0.021) + Math.sin((x + y) * 0.11)) / 3, dust = 0.03 + 0.03 * n;
    [r, g, b].forEach((v, c) => { out[i + c] = v + (SAND[c] - v) * dust; }); out[i + 3] = px[i + 3];
  }
  return out;
}

// ---- one set of pictures for the whole tank. Sizes are for the full model; the phone's has half of them
const W = 2048, H = 3072, PAD = 8; // PAD: each piece carries on past its edge, so neighbours don't bleed in when seen from afar
const SLOT = [[/^(11c59d00|36ce3ad5|912aa8a8|ea152723|4cec11a9)/, 1024], [/^149de193/, 512], [/^(4eeedd3d|d933c2ab|4cbec17e)/, 256], [/^(7fd21b86|b556845f|e1456f93|fe8f3705|9dfbb06a|e799894a)/, 128], [/./, 32]];
const srgb = (x) => Math.round(255 * Math.pow(x, 1 / 2.2));

async function atlas(doc, root, scale) {
  const parts = new Map();
  for (const n of root.listNodes()) for (const p of n.getMesh()?.listPrimitives() ?? []) {
    const m = p.getMaterial(); if (/track/.test(m.getName())) continue;
    if (!parts.has(m)) parts.set(m, { m, prims: [], lo: [9, 9], hi: [-9, -9] });
    const q = parts.get(m), t = p.getAttribute("TEXCOORD_0"); q.prims.push(p); if (!t) { q.lo = [0, 0]; q.hi = [0, 0]; continue; }
    const a = t.getMin([]), b = t.getMax([]); for (const i of [0, 1]) { q.lo[i] = Math.min(q.lo[i], a[i]); q.hi[i] = Math.max(q.hi[i], b[i]); }
  }
  const list = [...parts.values()];
  for (const q of list) {
    q.flat = q.hi[0] - q.lo[0] > 1.01 || q.hi[1] - q.lo[1] > 1.01 || !q.m.getBaseColorTexture(); // repeats its picture (three tiny parts): one even colour instead
    q.off = q.flat ? [0, 0] : [Math.floor(q.lo[0] + 0.005), Math.floor(q.lo[1] + 0.005)]; // back into 0..1
    q.u0 = q.lo.map((v, i) => Math.max(0, v - q.off[i])); q.u1 = q.hi.map((v, i) => Math.min(1, v - q.off[i]));
    const s = SLOT.find(([re]) => re.test(q.m.getName()))[1]; q.w = q.h = s;
  }
  // all sizes are powers of two: take the smallest free square that is big enough and quarter it down to size
  const free = []; for (let y = 0; y < H; y += 1024) for (let x = 0; x < W; x += 1024) free.push([x, y, 1024]);
  for (const q of list.sort((a, b) => b.h - a.h)) {
    free.sort((a, b) => a[2] - b[2]); const i = free.findIndex((f) => f[2] >= q.w); if (i < 0) throw new Error("the atlas is full");
    let [x, y, s] = free.splice(i, 1)[0]; while (s > q.w) { s /= 2; free.push([x + s, y, s], [x, y + s, s], [x + s, y + s, s]); }
    q.x = x; q.y = y;
  }
  const raw = new Map(), read = async (t) => { if (!raw.has(t)) raw.set(t, await sharp(Buffer.from(t.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true })); return raw.get(t); };
  const paint = async (k, blank, pick, change) => {
    const aw = W * k, ah = H * k, out = Buffer.alloc(aw * ah * 4); for (let i = 0; i < out.length; i++) out[i] = blank[i & 3];
    for (const q of list) {
      const t = pick(q.m), w = q.w * k, h = q.h * k, pad = PAD * k * (q.w < 64 ? 0.5 : 1), iw = Math.max(1, Math.round(w - 2 * pad)), ih = Math.max(1, Math.round(h - 2 * pad)); let px = null;
      if (t) {
        const { data, info } = await read(t), L = Math.min(info.width - 1, Math.floor(q.u0[0] * info.width)), T = Math.min(info.height - 1, Math.floor(q.u0[1] * info.height));
        let im = sharp(data, { raw: info });
        if (!q.flat) im = im.extract({ left: L, top: T, width: Math.max(1, Math.round(q.u1[0] * info.width) - L), height: Math.max(1, Math.round(q.u1[1] * info.height) - T) });
        else im = sharp(await im.resize(1, 1, { kernel: "cubic", fit: "fill" }).raw().toBuffer(), { raw: { width: 1, height: 1, channels: 4 } });
        px = await im.resize(iw, ih, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer();
      }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const c = [...blank]; if (px) { const a = Math.max(0, Math.min(iw - 1, Math.round(i - pad))), b = Math.max(0, Math.min(ih - 1, Math.round(j - pad))), o = (b * iw + a) * 4; for (let n = 0; n < 4; n++) c[n] = px[o + n]; }
        change(c, q.m, !!t); const o = ((q.y * k + j) * aw + q.x * k + i) * 4; for (let n = 0; n < 4; n++) out[o + n] = Math.max(0, Math.min(255, c[n]));
      }
    }
    return sharp(out, { raw: { width: aw, height: ah, channels: 4 } });
  };
  const tex = async (name, im, q, alpha) => doc.createTexture(name).setMimeType("image/webp").setImage(await (alpha ? im : im.removeAlpha()).webp({ quality: q, alphaQuality: 90 }).toBuffer());
  const base = await tex("paint", await paint(scale, [128, 128, 128, 255], (m) => m.getBaseColorTexture(), (c, m, has) => { if (!has) m.getBaseColorFactor().slice(0, 3).forEach((v, i) => { c[i] = srgb(v); }); }), 86, true);
  const normal = await tex("relief", await paint(scale, [128, 128, 255, 255], (m) => m.getNormalTexture(), () => {}), 88);
  // shade in red, roughness in green, metal in blue. The game caps metal at a quarter (lighting.js), so that is what a full blue stands for
  const rough = await tex("rough", await paint(scale / 2, [255, 255, 255, 255], (m) => m.getMetallicRoughnessTexture(), (c, m) => { if (!m.getOcclusionTexture()) c[0] = 255; c[2] *= Math.min(1, m.getMetallicFactor() / 0.25); }), 84);
  const glow = await tex("glow", await paint(scale / 4, [0, 0, 0, 255], (m) => m.getEmissiveTexture(), (c, m) => { const f = Math.pow(m.getEmissiveFactor()[0] / 0.5, 1 / 2.2); for (let i = 0; i < 3; i++) c[i] *= f; }), 84);
  const make1 = (name, cut) => doc.createMaterial(name).setDoubleSided(true).setAlphaMode(cut ? "BLEND" : "OPAQUE").setBaseColorTexture(base).setNormalTexture(normal).setMetallicRoughnessTexture(rough).setOcclusionTexture(rough).setEmissiveTexture(glow).setEmissiveFactor([0.5, 0.5, 0.5]);
  const solid = make1("tank", false), cut = make1("tankCut", true);
  for (const q of list) for (const p of q.prims) {
    const pos = p.getAttribute("POSITION"), t = p.getAttribute("TEXCOORD_0"), n = pos.getCount(), uv = new Float32Array(n * 2), e = [], pad = PAD * (q.w < 64 ? 0.5 : 1);
    for (let i = 0; i < n; i++) {
      if (t) t.getElement(i, e);
      for (const c of [0, 1]) { const f = q.flat || !t ? 0.5 : (e[c] - q.off[c] - q.u0[c]) / Math.max(1e-6, q.u1[c] - q.u0[c]), at = [q.x, q.y][c], s = [q.w, q.h][c]; uv[i * 2 + c] = (at + pad + Math.max(0, Math.min(1, f)) * (s - 2 * pad)) / [W, H][c]; }
    }
    p.setAttribute("TEXCOORD_0", doc.createAccessor().setType("VEC2").setArray(uv).setBuffer(root.listBuffers()[0]));
    const see = q.m.getAlphaMode() === "BLEND" && q.m.getBaseColorTexture(); p.setMaterial(see ? cut : solid);
  }
}

async function make(out, lite) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "draco3d.decoder": await draco3d.createDecoderModule(), "draco3d.encoder": await draco3d.createEncoderModule() });
  const doc = await io.read(src), root = doc.getRoot();

  // ---- pictures. The glow under the paint (a faint copy of the original colour) stays unpainted, as it always was
  const painted = new Map();
  const glow = new Map();
  for (const m of root.listMaterials()) {
    const base = m.getBaseColorTexture(); if (!base || /track/.test(m.getName())) continue;
    const e = m.getEmissiveTexture();
    if (e) { if (!glow.has(e)) glow.set(e, doc.createTexture("glow").setImage(e.getImage()).setMimeType(e.getMimeType())); m.setEmissiveTexture(glow.get(e)); }
    if (!painted.has(base)) {
      const { data, info } = await sharp(Buffer.from(base.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), done = repaint(data, info.width);
      painted.set(base, done ? doc.createTexture("paint").setMimeType("image/webp").setImage(await sharp(done, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: lite ? 78 : 70, alphaQuality: 90 }).toBuffer()) : base);
    }
    m.setBaseColorTexture(painted.get(base));
  }
  await atlas(doc, root, lite ? 0.5 : 1);
  await doc.transform(prune({ keepExtras: true }));

  // wheels made of several pieces: one, now that they share their pictures
  for (const n of root.listNodes()) { const m = n.getMesh(), ps = m?.listPrimitives() ?? []; if (ps.length < 2) continue; const one = joinPrimitives(ps); ps.forEach((p) => m.removePrimitive(p)); m.addPrimitive(one); }
  // ---- shape. Which way the picture runs over the surface (TANGENT) is worked out while drawing: a third less memory
  for (const n of root.listNodes()) for (const p of n.getMesh()?.listPrimitives() ?? []) p.setAttribute("TANGENT", null);
  let before = 0, after = 0;
  if (lite) {
    await MeshoptSimplifier.ready;
    const seen = new Set();
    for (const n of root.listNodes()) for (const p of n.getMesh()?.listPrimitives() ?? []) {
      if (seen.has(p) || !p.getIndices()) continue; seen.add(p);
      const c0 = p.getIndices().getCount() / 3; before += c0;
      weldPrimitive(p, {});
      const pos = p.getAttribute("POSITION");  
      const err = /wheel|roller|track/.test(n.getName()) ? 0.008 : 0.016; // metres
      if (c0 > 60) {
        const n = pos.getCount(), P = new Float32Array(pos.getArray()), N = p.getAttribute("NORMAL"), T = p.getAttribute("TEXCOORD_0"), A = new Float32Array(n * 5), v = [], twins = new Map(), lock = new Uint8Array(n);
        for (let i = 0; i < n; i++) {
          A.set(N.getElement(i, v), i * 5); if (T) A.set(T.getElement(i, []), i * 5 + 3);
          const key = pos.getElement(i, []).map((x) => Math.round(x * 1e5)).join(); if (!twins.has(key)) twins.set(key, []); twins.get(key).push(i);
        }
        // Permissive: may join across the edge between two smooth areas. But where the picture itself is cut (a seam) that smears it
        // over the armour in long streaks, so those points are protected (2). Prune: drops loose bits smaller than the allowed error
        for (const t of twins.values()) if (t.some((i) => Math.hypot(A[i * 5 + 3] - A[t[0] * 5 + 3], A[i * 5 + 4] - A[t[0] * 5 + 4]) > 1e-4)) for (const i of t) lock[i] = 2;
        const [idx] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(p.getIndices().getArray()), P, 3, A, 5, [err, err, err, UV, UV], lock, 0, err, ["ErrorAbsolute", "Permissive", "Prune"]);
        p.getIndices().setArray(idx);
      }
      compactPrimitive(p); after += p.getIndices().getCount() / 3;
    }
    // the road wheels are all alike: one shape a side, which the game then draws in one go
    const share = (re) => { const same = root.listNodes().filter((n) => re.test(n.getName())); for (const n of same.slice(1)) n.setMesh(same[0].getMesh()); };
    for (const side of ["left", "right"]) { share(new RegExp(`^wheel_${side}_\\d`)); share(new RegExp(`^roller_${side}_\\d`)); }
  }
  await doc.transform(dedup(), prune({ keepExtras: true }), draco({ method: "edgebreaker", quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14 }));
  const bytes = await io.writeBinary(doc); (await import("node:fs")).writeFileSync(out, bytes);
  console.log(out, (bytes.length / 1e6).toFixed(2), "MB", lite ? `${before} -> ${after} triangles` : "");
}
await Promise.all([outWeb !== "-" && make(outWeb, false), make(outLite, true)]);
