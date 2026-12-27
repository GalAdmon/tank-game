// Endless desert floor: one grid of ground that quietly re-centres itself under the tank.
// Heights come from a fixed noise function of world position, so the ground is always the same
// at the same place, and the tank can ask for the exact height anywhere (heightAt).
import { extraHeight } from "./berms.js";
import { moundHeight, moundShade } from "./mounds.js";
import { landHeight, landShade } from "./ambushland.js";
import { Mesh, VertexData, VertexBuffer, StandardMaterial, DynamicTexture, Texture, Color3 } from "@babylonjs/core";

const CELL = 2;          // metres between grid points
const CELLS = 240;       // grid points per side -> 480 m of ground, far past the dust wall
const RECENTER = 16;     // re-centre after the tank moves this far

// ---------- noise ----------
function hash(i, j, seed = 0) {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(seed, 144269);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
const smooth = (t) => t * t * (3 - 2 * t);
function vnoise(x, z, seed = 0) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const fx = smooth(x - xi), fz = smooth(z - zi);
  const a = hash(xi, zi, seed), b = hash(xi + 1, zi, seed), c = hash(xi, zi + 1, seed), d = hash(xi + 1, zi + 1, seed);
  return (a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz) * 2 - 1;
}

// The shape of the land: wide, soft swells and small ripples, no dunes; here and there a few low heaps (mounds.js).
export function rawHeight(x, z) {
  return 1.4 * vnoise(x / 80, z / 80, 1) + 0.5 * vnoise(x / 26, z / 26, 2) + 0.12 * vnoise(x / 7, z / 7, 3) + moundHeight(x, z) + landHeight(x, z);
}

// ---------- "poodra": fine powder sand (tileable textures) ----------
// tileable value noise on a 0..1 square
function tnoise(u, v, period, seed) {
  const x = u * period, z = v * period;
  const xi = Math.floor(x), zi = Math.floor(z);
  const fx = smooth(x - xi), fz = smooth(z - zi);
  const w = (k) => ((k % period) + period) % period;
  const a = hash(w(xi), w(zi), seed), b = hash(w(xi + 1), w(zi), seed), c = hash(w(xi), w(zi + 1), seed), d = hash(w(xi + 1), w(zi + 1), seed);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

const SAND = [224, 211, 186]; // pale beige-grey, like the powder at Shizafon

// Close-up colour: almost flat, powdery. Only very soft, low-contrast variation, no grainy speckle.
function makeSandTexture(scene) {
  const S = 512;
  const tex = new DynamicTexture("sand", { width: S, height: S }, scene, true);
  const ctx = tex.getContext();
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const soft = tnoise(u, v, 6, 7) * 0.5 + tnoise(u, v, 24, 8) * 0.3 + tnoise(u, v, 96, 9) * 0.2;
      const k = 0.955 + soft * 0.06;
      const i = (y * S + x) * 4;
      img.data[i] = SAND[0] * k; img.data[i + 1] = SAND[1] * k; img.data[i + 2] = SAND[2] * k; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  tex.update();
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 8;
  return tex;
}

// Big-scale relief: old tank ruts criss-crossing the training ground (soft troughs with
// pushed-up powder on both sides), plus soft lumps. Returns a shade map and a bump (normal) map.
const RUT_TILE = 72; // metres covered by one tile
function makeRutMaps(scene) {
  const S = 1024, px = S / RUT_TILE;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const c = cv.getContext("2d");
  c.fillStyle = "rgb(128,128,128)";
  c.fillRect(0, 0, S, S);
  let seed = 3;
  const rnd = () => hash(seed++, 77, 5);
  // each old path: two parallel ruts, 3 m apart, gently curving; drawn 9 times so the tile wraps
  const paths = [];
  for (let n = 0; n < 9; n++) {
    const x0 = rnd() * S, y0 = rnd() * S, ang = rnd() * Math.PI, len = (0.5 + rnd()) * S;
    const bend = (rnd() - 0.5) * 0.9;
    const pts = [];
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const a = ang + bend * (t - 0.5) * 2;
      const prev = pts.length ? pts[pts.length - 1] : [x0, y0, a];
      pts.push(pts.length ? [prev[0] + Math.cos(a) * len * 0.05, prev[1] + Math.sin(a) * len * 0.05, a] : [x0, y0, a]);
    }
    paths.push({ pts, age: 0.35 + rnd() * 0.65 }); // older paths are softer
  }
  const strokeAll = (width, color, blur, off) => {
    c.filter = `blur(${blur}px)`;
    c.lineCap = "round"; c.lineJoin = "round";
    for (const { pts, age } of paths) {
      c.strokeStyle = color(age); c.lineWidth = width;
      for (let ox = -S; ox <= S; ox += S) for (let oy = -S; oy <= S; oy += S) {
        for (const side of [-1, 1]) {
          c.beginPath();
          pts.forEach(([x, y, a], i) => {
            const sx = x + ox - Math.sin(a) * side * off * px, sy = y + oy + Math.cos(a) * side * off * px;
            i ? c.lineTo(sx, sy) : c.moveTo(sx, sy);
          });
          c.stroke();
        }
      }
    }
  };
  strokeAll(1.4 * px, (a) => `rgba(170,170,170,${0.5 * a})`, 0.35 * px, 1.5); // pushed-up powder (berms)
  strokeAll(0.75 * px, (a) => `rgba(70,70,70,${0.55 * a})`, 0.3 * px, 1.5);  // the troughs
  c.filter = "none";
  const data = c.getImageData(0, 0, S, S).data;
  const H = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    const lumps = tnoise(u, v, 18, 21) * 0.6 + tnoise(u, v, 60, 22) * 0.4; // soft wind-shaped lumps
    H[y * S + x] = (data[(y * S + x) * 4] - 128) / 128 + (lumps - 0.5) * 0.5;
  }
  const at = (x, y) => H[((y + S) % S) * S + ((x + S) % S)];

  const shade = new DynamicTexture("sandShade", { width: S, height: S }, scene, true);
  const normal = new DynamicTexture("sandBump", { width: S, height: S }, scene, true);
  const si = shade.getContext().createImageData(S, S), ni = normal.getContext().createImageData(S, S);
  const strength = 3.2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, h = at(x, y);
    // troughs are packed and a bit darker; berms a bit lighter
    const k = Math.max(0, Math.min(255, 238 + h * 42));
    si.data[i] = si.data[i + 1] = si.data[i + 2] = k; si.data[i + 3] = 255;
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const inv = 1 / Math.hypot(dx, dy, 1);
    ni.data[i] = (-dx * inv * 0.5 + 0.5) * 255; ni.data[i + 1] = (-dy * inv * 0.5 + 0.5) * 255; ni.data[i + 2] = (inv * 0.5 + 0.5) * 255; ni.data[i + 3] = 255;
  }
  shade.getContext().putImageData(si, 0, 0); shade.update();
  normal.getContext().putImageData(ni, 0, 0); normal.update();
  for (const t of [shade, normal]) {
    t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
    t.uScale = t.vScale = 7 / RUT_TILE; // ground uvs are in units of 7 m
    t.anisotropicFilteringLevel = 8;
  }
  return { shade, normal };
}

export class Terrain {
  constructor(scene) {
    this.scene = scene;
    const n = CELLS + 1;
    this.n = n;
    this.positions = new Float32Array(n * n * 3);
    this.normals = new Float32Array(n * n * 3);
    this.uvs = new Float32Array(n * n * 2);
    this.colors = new Float32Array(n * n * 4);
    const indices = new Uint32Array(CELLS * CELLS * 6);
    let k = 0;
    for (let j = 0; j < CELLS; j++) {
      for (let i = 0; i < CELLS; i++) {
        const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
        // diagonal a-d, same split heightAt() uses
        indices[k++] = a; indices[k++] = d; indices[k++] = b;
        indices[k++] = a; indices[k++] = c; indices[k++] = d;
      }
    }
    this.mesh = new Mesh("ground", scene);
    const vd = new VertexData();
    vd.positions = this.positions; vd.normals = this.normals; vd.uvs = this.uvs; vd.colors = this.colors; vd.indices = indices;
    vd.applyToMesh(this.mesh, true);
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;

    const mat = new StandardMaterial("sandMat", scene);
    mat.diffuseTexture = makeSandTexture(scene);
    const ruts = makeRutMaps(scene);
    mat.ambientTexture = ruts.shade; // darkens the ruts
    mat.bumpTexture = ruts.normal;   // soft relief that catches the low sun
    mat.bumpTexture.level = 1.0;
    mat.specularColor = new Color3(0, 0, 0);
    mat.backFaceCulling = false;
    this.mesh.material = mat;
    this.mesh.receiveShadows = true;

    this.update(0, 0, true);
  }

  // The ground fills half the screen and has three pictures on it; how carefully they are read at a low angle is a large part of its cost.
  sharpness(n) { const m = this.mesh.material; for (const t of [m.diffuseTexture, m.ambientTexture, m.bumpTexture]) t.anisotropicFilteringLevel = n; }

  // Exact height of the drawn ground at any world point (matches the triangles).
  heightAt(x, z) {
    const gx = x / CELL, gz = z / CELL;
    const i = Math.floor(gx), j = Math.floor(gz);
    const fx = gx - i, fz = gz - j;
    const h = (ii, jj) => rawHeight(ii * CELL, jj * CELL);
    const ha = h(i, j), hd = h(i + 1, j + 1);
    if (fx >= fz) { const hb = h(i + 1, j); return ha + (hb - ha) * fx + (hd - hb) * fz + extraHeight(x, z); }
    const hc = h(i, j + 1); return ha + (hc - ha) * fz + (hd - hc) * fx + extraHeight(x, z);
  }
  // the bare ground, without the start compound's berms
  groundAt(x, z) { return this.heightAt(x, z) - extraHeight(x, z); }

  // The re-centre is spread over a few frames (the tank is still far from the edge), so it never
  // makes one frame slow enough to feel as a stutter on a phone.
  update(cx, cz, force = false) {
    if (this.job && !force) { if (this.job.next().done) this.job = null; return; }
    if (!force && !this.changed && Math.abs(cx - this.centerX) < RECENTER && Math.abs(cz - this.centerZ) < RECENTER) return;
    this.centerX = cx; this.centerZ = cz;
    const half = (CELLS * CELL) / 2;
    const ox = Math.round((cx - half) / CELL) * CELL;
    const oz = Math.round((cz - half) / CELL) * CELL;
    this.job = this._rebuild(ox, oz);
    if (force) { for (const _ of this.job); this.job = null; }
    else this.job.next();
  }

  // the shape of the land has changed inside this rectangle (an ambush site was put down or taken away): draw it again, over a few frames
  refresh(area) { const c = this.changed; this.changed = c ? { x0: Math.min(c.x0, area.x0), x1: Math.max(c.x1, area.x1), z0: Math.min(c.z0, area.z0), z1: Math.max(c.z1, area.z1) } : area; }

  *_rebuild(ox, oz) {
    const ch = this.changed; this.changed = null; let fresh = 0;
    const n = this.n, P = this.positions, N = this.normals, U = this.uvs, C = this.colors;
    // heights and tone once per point (plus a one-point border), then normals from the neighbours.
    // After a re-centre most points are the same as before, just shifted: copy those, and only
    // work out the new strip at the edge. This keeps the re-centre from causing a stutter on phones.
    const m = n + 2, H = new Float32Array(m * m), T = new Float32Array(m * m);
    const oldH = this.heights, oldT = this.tones;
    const si = this.ox === undefined ? null : (ox - this.ox) / CELL, sj = this.ox === undefined ? null : (oz - this.oz) / CELL;
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < m; i++) {
        const k = j * m + i, wx = ox + (i - 1) * CELL, wz = oz + (j - 1) * CELL;
        if (si !== null && !(ch && wx >= ch.x0 - 3 && wx <= ch.x1 + 3 && wz >= ch.z0 - 3 && wz <= ch.z1 + 3)) {
          const pi = i + si, pj = j + sj;
          if (pi >= 0 && pi < m && pj >= 0 && pj < m) { H[k] = oldH[pj * m + pi]; T[k] = oldT[pj * m + pi]; continue; }
        }
        const x = wx, z = wz; fresh++;
        H[k] = rawHeight(x, z);
        T[k] = 0.97 + 0.03 * vnoise(x / 60, z / 60, 11); // gentle tone patches over the land
      }
      if (fresh > 1800) { fresh = 0; yield; }
    }
    this.heights = H; this.tones = T; this.ox = ox; this.oz = oz;
    yield;
    for (let j = 0; j < n; j++) {
      if (j && j % 40 === 0) yield;
      for (let i = 0; i < n; i++) {
        const x = ox + i * CELL, z = oz + j * CELL;
        const v = j * n + i, k = (j + 1) * m + (i + 1);
        const y = H[k];
        P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z;
        const dx = (H[k + 1] - H[k - 1]) / (2 * CELL);
        const dz = (H[k + m] - H[k - m]) / (2 * CELL);
        const inv = 1 / Math.hypot(dx, 1, dz);
        N[v * 3] = -dx * inv; N[v * 3 + 1] = inv; N[v * 3 + 2] = -dz * inv;
        U[v * 2] = x / 7; U[v * 2 + 1] = z / 7;
        const tone = (T[k] + 0.012 * y) * moundShade(x, z, N[v * 3], inv, N[v * 3 + 2]) * landShade(x, z, N[v * 3], inv, N[v * 3 + 2]); // hollows a touch darker
        C[v * 4] = tone; C[v * 4 + 1] = tone * 0.995; C[v * 4 + 2] = tone * 0.985; C[v * 4 + 3] = 1;
      }
    }
    yield; // upload everything together in the last step, so the ground never shows half old, half new
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, P);
    this.mesh.updateVerticesData(VertexBuffer.NormalKind, N);
    this.mesh.updateVerticesData(VertexBuffer.UVKind, U);
    this.mesh.updateVerticesData(VertexBuffer.ColorKind, C);
    this.mesh.refreshBoundingInfo();
  }
}
