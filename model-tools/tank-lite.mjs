// Makes the two tank models the game loads, out of the split one (tank-split.glb = the old public/tank-web.glb, see README.md):
//   tank-web.glb   full detail, for computers
//   tank-lite.glb  for phones: fewer triangles and smaller pictures. On a phone one screen point covers about 2 cm of the
//                  tank, so whatever is smaller than that cannot be seen, but it still costs memory and time.
// Both come already painted Sinai grey with a film of dust. The game used to do that itself at every start, on the phone,
// and kept both the old and the new pictures in memory.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, weldPrimitive, draco, compactPrimitive } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import draco3d from "draco3dgltf";
import sharp from "sharp";

const [src, outWeb, outLite] = process.argv.slice(2);
const SINAI = [126, 124, 106];  // IDF "Sinai grey": a grey with a khaki-green cast
const UV = 1;           // how much sliding of the picture counts as error (metres per whole picture)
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

async function make(out, lite) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "draco3d.decoder": await draco3d.createDecoderModule(), "draco3d.encoder": await draco3d.createEncoderModule() });
  const doc = await io.read(src), root = doc.getRoot();

  // ---- pictures. The glow under the paint (a faint copy of the original colour) stays unpainted, as it always was
  const painted = new Map(), shrink = async (t, size, q) => {
    const m = await sharp(Buffer.from(t.getImage())).metadata(), k = Math.min(1, size / Math.max(m.width, m.height));
    if (k < 1) t.setImage(await sharp(Buffer.from(t.getImage())).resize(Math.round(m.width * k), Math.round(m.height * k), { kernel: "lanczos3" }).webp({ quality: q, alphaQuality: 90 }).toBuffer());
  };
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
  await doc.transform(prune({ keepExtras: true }));
  const kind = new Map(); // what each picture is for decides how small it may be
  for (const m of root.listMaterials()) {
    const set = (t, k) => t && !kind.has(t) && kind.set(t, k);
    set(m.getBaseColorTexture(), "base"); set(m.getNormalTexture(), "normal"); set(m.getEmissiveTexture(), "glow"); set(m.getMetallicRoughnessTexture(), "rough"); set(m.getOcclusionTexture(), "rough");
  }
  const size = lite ? { base: 1024, normal: 1024, glow: 256, rough: 512 } : { base: 2048, normal: 2048, glow: 512, rough: 1024 };
  for (const [t, k] of kind) await shrink(t, size[k], k === "normal" ? 84 : 78);

  // ---- shape
  let before = 0, after = 0;
  if (lite) {
    await MeshoptSimplifier.ready;
    const seen = new Set();
    for (const n of root.listNodes()) for (const p of n.getMesh()?.listPrimitives() ?? []) {
      if (seen.has(p) || !p.getIndices()) continue; seen.add(p);
      const c0 = p.getIndices().getCount() / 3; before += c0;
      weldPrimitive(p, {});
      const pos = p.getAttribute("POSITION"); p.setAttribute("TANGENT", null); // worked out in the drawing itself, saves a third of the memory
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
  await doc.transform(dedup(), prune({ keepExtras: true }), draco({ method: "edgebreaker", quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
  const bytes = await io.writeBinary(doc); (await import("node:fs")).writeFileSync(out, bytes);
  console.log(out, (bytes.length / 1e6).toFixed(2), "MB", lite ? `${before} -> ${after} triangles` : "");
}
await Promise.all([outWeb !== "-" && make(outWeb, false), make(outLite, true)]);
