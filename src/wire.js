// Coils of barbed wire on the sand (Gal 2027-01-02), for any place: new Wire(scene, terrain, game, [{ x, z, yaw, long }]). long: m, 3 to 6.
// Made here and not from a scan: the free ones have hundreds of thousands of triangles, and this has about 1,200 a coil. All of it is one mesh.
// It does not stop a tank. The tracks press it flat, and flat it stays.
import { Mesh, VertexData, StandardMaterial, Color3 } from "./babylon.js";

const R = 0.48, LOOP = 0.34, THICK = 0.013, STEPS = 14; // m: the coil, from one loop to the next, the wire (somewhat thicker than real, or it would be lost a few metres off). Pieces to a loop
const rnd = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

export class Wire {
  constructor(scene, terrain, game, spots) {
    Object.assign(this, { terrain, game }); this.pos = []; this.coils = []; const col = [], idx = [];
    spots.forEach((s, i) => {
      const c = { ...s, c: Math.cos(s.yaw), s: Math.sin(s.yaw), start: this.pos.length / 3, flat: false, seed: i * 50 }, n = Math.round(s.long / LOOP * STEPS);
      for (let k = 0; k <= n; k++) {
        const a = (k / STEPS) * Math.PI * 2, loop = k / STEPS, r = R * (0.9 + 0.2 * rnd(c.seed + Math.floor(loop)) * (1 - loop % 1) + 0.2 * rnd(c.seed + Math.floor(loop) + 1) * (loop % 1)), sag = Math.sin(loop * 0.9 + i) * 0.05;
        const u = loop * LOOP - s.long / 2 + Math.sin(a) * 0.1, w = Math.cos(a) * r + sag, h = Math.max(0.01, R * 0.95 + Math.sin(a) * r), first = this.pos.length / 3;
        for (let q = 0; q < 3; q++) { const b = a + 0, t = (q / 3) * Math.PI * 2, out = Math.cos(t) * THICK, side = Math.sin(t) * THICK; this.pos.push(u + side, h + Math.sin(b) * out, w + Math.cos(b) * out); const g = 0.75 + 0.35 * rnd(k + c.seed); col.push(g, g * 0.95, g * 0.86, 1); }
        if (k) for (let q = 0; q < 3; q++) { const e = first - 3, f = (q + 1) % 3; idx.push(e + q, first + q, e + f, e + f, first + q, first + f); }
      }
      for (let k = 2; k < n; k += 3) { // the barbs: a pair of thorns across the wire
        const o = (c.start + k * 3) * 3, x = this.pos[o], y = this.pos[o + 1], z = this.pos[o + 2], t = rnd(k + c.seed) * 3, L = 0.07, v = this.pos.length / 3;
        this.pos.push(x - L * Math.cos(t), y - L * Math.sin(t), z - 0.02, x + 0.008, y + 0.008, z, x + L * Math.cos(t), y + L * Math.sin(t), z + 0.02); for (let q = 0; q < 3; q++) col.push(0.8, 0.76, 0.7, 1); idx.push(v, v + 1, v + 2);
      }
      c.end = this.pos.length / 3; c.local = this.pos.slice(c.start * 3, c.end * 3); this.coils.push(c);
    });
    for (const c of this.coils) this._lay(c);
    const m = this.mesh = new Mesh("wire", scene), d = new VertexData(); d.positions = this.pos; d.indices = idx; d.colors = col; d.normals = new Array(this.pos.length).fill(0).map((_, k) => (k % 3 === 1 ? 1 : 0)); d.applyToMesh(m, true);
    const a = m.material = new StandardMaterial("wireMat", scene); a.diffuseColor = new Color3(0.19, 0.155, 0.125); a.specularColor = new Color3(0.12, 0.11, 0.1); a.emissiveColor = new Color3(0.02, 0.016, 0.012); a.backFaceCulling = false; m.isPickable = false;
  }
  _lay(c) { // onto the ground under it
    c.g = this.terrain.heightAt(c.x, c.z); for (let k = 0; k < c.local.length; k += 3) {
      const [u, h, w] = c.flat ? [c.local[k], 0.015 + c.local[k + 1] * 0.06, c.local[k + 2] * 1.35] : c.local.slice(k, k + 3), x = c.x + c.c * u + c.s * w, z = c.z - c.s * u + c.c * w, o = c.start * 3 + k;
      this.pos[o] = x; this.pos[o + 1] = this.terrain.heightAt(x, z) + h; this.pos[o + 2] = z;
    }
  }
  update(st) {
    const q = this.coils[this.look = ((this.look ?? -1) + 1) % this.coils.length]; let changed = false;
    if (Math.abs(this.terrain.heightAt(q.x, q.z) - q.g) > 0.02) { for (const c of this.coils) this._lay(c); changed = true; } // the ground is not what it was
    const s = Math.sin(st.heading), co = Math.cos(st.heading);
    for (const c of this.coils) { if (c.flat) continue; for (const t of [-0.4, 0, 0.4]) {
      const dx = c.x + c.c * c.long * t - st.pos.x, dz = c.z - c.s * c.long * t - st.pos.z; if (Math.abs(dx * s + dz * co) > 4.2 || Math.abs(dx * co - dz * s) > 2.2) continue;
      c.flat = changed = true; this._lay(c); this.game.sound?.ram?.(0.12); break;
    } }
    if (changed) { this.mesh.updateVerticesData("position", new Float32Array(this.pos)); this.mesh.refreshBoundingInfo(); } return changed;
  }
  dispose() { this.mesh.dispose(false, true); }
}
