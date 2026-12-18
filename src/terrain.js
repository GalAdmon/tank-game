// Endless desert floor: one grid of ground that quietly re-centres itself under the tank.
// Heights come from a fixed noise function of world position, so the ground is always the same
// at the same place, and the tank can ask for the exact height anywhere (heightAt).
import { Mesh, VertexData, VertexBuffer, StandardMaterial, DynamicTexture, Texture, Color3 } from "@babylonjs/core";

const CELL = 2;          // metres between grid points
const CELLS = 170;       // grid points per side -> 340 m of ground, far past the dust wall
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

// The shape of the land: wide, soft swells and small ripples, no dunes.
export function rawHeight(x, z) {
  return 1.4 * vnoise(x / 80, z / 80, 1) + 0.5 * vnoise(x / 26, z / 26, 2) + 0.12 * vnoise(x / 7, z / 7, 3);
}

// ---------- sand texture (tileable) ----------
function makeSandTexture(scene) {
  const S = 1024;
  const tex = new DynamicTexture("sand", { width: S, height: S }, scene, true);
  const ctx = tex.getContext();
  const img = ctx.createImageData(S, S);
  const P = 16; // tile period for the soft blotches
  const tnoise = (u, v, period, seed) => {
    const x = u * period, z = v * period;
    const xi = Math.floor(x), zi = Math.floor(z);
    const fx = smooth(x - xi), fz = smooth(z - zi);
    const w = (k) => ((k % period) + period) % period;
    const a = hash(w(xi), w(zi), seed), b = hash(w(xi + 1), w(zi), seed), c = hash(w(xi), w(zi + 1), seed), d = hash(w(xi + 1), w(zi + 1), seed);
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  };
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const blot = tnoise(u, v, P, 7) * 0.6 + tnoise(u, v, P * 4, 8) * 0.4;
      const grain = hash(x, y, 9);
      const k = 0.86 + blot * 0.12 + (grain - 0.5) * 0.10;
      const i = (y * S + x) * 4;
      img.data[i] = 214 * k; img.data[i + 1] = 196 * k; img.data[i + 2] = 166 * k; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  tex.update();
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 8;
  return tex;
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
    mat.specularColor = new Color3(0, 0, 0);
    mat.backFaceCulling = false;
    this.mesh.material = mat;
    this.mesh.receiveShadows = true;

    this.update(0, 0, true);
  }

  // Exact height of the drawn ground at any world point (matches the triangles).
  heightAt(x, z) {
    const gx = x / CELL, gz = z / CELL;
    const i = Math.floor(gx), j = Math.floor(gz);
    const fx = gx - i, fz = gz - j;
    const h = (ii, jj) => rawHeight(ii * CELL, jj * CELL);
    const ha = h(i, j), hd = h(i + 1, j + 1);
    if (fx >= fz) { const hb = h(i + 1, j); return ha + (hb - ha) * fx + (hd - hb) * fz; }
    const hc = h(i, j + 1); return ha + (hc - ha) * fz + (hd - hc) * fx;
  }

  update(cx, cz, force = false) {
    if (!force && Math.abs(cx - this.centerX) < RECENTER && Math.abs(cz - this.centerZ) < RECENTER) return;
    this.centerX = cx; this.centerZ = cz;
    const half = (CELLS * CELL) / 2;
    const ox = Math.round((cx - half) / CELL) * CELL;
    const oz = Math.round((cz - half) / CELL) * CELL;
    const n = this.n, P = this.positions, N = this.normals, U = this.uvs, C = this.colors;
    const e = 0.5;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = ox + i * CELL, z = oz + j * CELL;
        const v = j * n + i;
        const y = rawHeight(x, z);
        P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z;
        const dx = (rawHeight(x + e, z) - rawHeight(x - e, z)) / (2 * e);
        const dz = (rawHeight(x, z + e) - rawHeight(x, z - e)) / (2 * e);
        const inv = 1 / Math.hypot(dx, 1, dz);
        N[v * 3] = -dx * inv; N[v * 3 + 1] = inv; N[v * 3 + 2] = -dz * inv;
        U[v * 2] = x / 7; U[v * 2 + 1] = z / 7;
        // gentle tone patches over the land; hollows a touch darker
        const tone = 0.95 + 0.05 * vnoise(x / 45, z / 45, 11) + 0.02 * y;
        C[v * 4] = tone; C[v * 4 + 1] = tone * 0.995; C[v * 4 + 2] = tone * 0.985; C[v * 4 + 3] = 1;
      }
    }
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, P);
    this.mesh.updateVerticesData(VertexBuffer.NormalKind, N);
    this.mesh.updateVerticesData(VertexBuffer.UVKind, U);
    this.mesh.updateVerticesData(VertexBuffer.ColorKind, C);
    this.mesh.refreshBoundingInfo();
  }
}
