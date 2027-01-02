// What stands on an ambush site (its ground is in ambushland.js): two ruined mud-and-stone houses with a yard wall, low stone
// breastworks on the ridge, a road block of concrete, a burnt-out car and tyres, boulders, and the side charges.
// It also answers what the men there need to know: can this spot be seen from that one, where is there cover, and how do I
// get to it without walking through a wall.
//
// Drawn as three meshes and one shadow. A wall falls to a shell or to the tank driving into it: then its part of the mesh is
// pressed down to a stump and a heap of rubble comes up in its place.
import { Mesh, VertexData, StandardMaterial, Texture, DynamicTexture, Color3, Vector3, Matrix, Quaternion } from "./babylon.js";
import { land, setLand, clearLand, toWorld, toLocal, landArea, landHump, wadi, DUG_HEAPS, BOX, ROAD, roadU, ditches, ditchNear, ditchHeight, landShade, DITCH, DITCH_SIDE } from "./ambushland.js";
import { forgetMounds } from "./mounds.js";
import { Posed } from "./debris.js";
import { sunDirection } from "./lighting.js";
import { open } from "./vehicles.js";
import wallPic from "./assets/ruin-wall.webp?url";

const CELL = 2, STEP = 1.5;           // m: the ground's grid, and the grid men find their way on
const NU = Math.ceil((BOX.u * 2) / STEP), NV = Math.ceil((BOX.v1 - BOX.v0) / STEP);
const TILE = 2.3;                     // m of wall per picture
const THICK = 0.46;
const ESCAPE = 5;                     // s of steady pulling before the tracks bite and the tank climbs out of a ditch
const SILL = 1.12, LINTEL = 1.86;      // m: a window, in the middle fifth of a piece of house wall

// a wall from [u, v] to [u, v], height, and the gaps in it (from, to, in metres along it)
const WALLS = [
  // the near house: open to the road through its door and a breach
  { a: [-27, 7], b: [-27, 18], h: 2.7, gaps: [[4.5, 6.4]] }, { a: [-27, 18], b: [-36, 18], h: 2.9, gaps: [[6.5, 8.2]] }, { a: [-36, 18], b: [-36, 7], h: 2.5, gaps: [[3, 5.4]] }, { a: [-36, 7], b: [-27, 7], h: 2.2 },
  // the far house
  { a: [-35, 26], b: [-35, 37], h: 2.9, gaps: [[3.4, 5.2]] }, { a: [-35, 37], b: [-46, 37], h: 2.4 }, { a: [-46, 37], b: [-46, 26], h: 2.8, gaps: [[6, 8.4]] }, { a: [-46, 26], b: [-35, 26], h: 2.1, gaps: [[2, 4]] },
  // the yard wall along the road, chest high, broken in places
  { a: [-20.5, -2], b: [-21.5, 42], h: 1.2, gaps: [[8, 11], [22, 24.5], [35, 38]] }, { a: [-21.5, 42], b: [-33, 44], h: 1.1, gaps: [[5, 8]] }, { a: [-20.5, -2], b: [-32, -4], h: 1.15, gaps: [[6, 9]] },
  // breastworks of piled stones just behind the ridge, and on the knoll
  { a: [36.4, -24], b: [37.2, -19.5], h: 0.95, dry: true }, { a: [39.6, -4], b: [40, 1], h: 0.95, dry: true }, { a: [39.6, 15], b: [39, 20], h: 0.95, dry: true }, { a: [38, 32], b: [37.4, 36.5], h: 0.95, dry: true },
  { a: [-13, 106.5], b: [-8, 105.5], h: 0.9, dry: true }, { a: [4, 103], b: [9, 102.6], h: 0.9, dry: true },
];
// [what, u, v, turned, size, sunk]
const THINGS = [
  ...[-5.6, -3, -0.4, 2.2, 4.8].map((u, i) => ["barrier", u + 0.2, 53 + [0.1, 0.7, -0.3, 0.5, -0.1][i], [-0.22, 0.12, -0.1, 0.27, -0.16][i], 1.62, 0.05]),
  ["boulder3", 27, 53, 0.4, 1.5, 0.5], ["boulder2", 12.6, 52.6, 1.1, 1.45, 0.3], ["boulder3", 31.5, 60, 2.2, 1.7, 0.6], ["boulder5", 26, 59.5, 0.7, 1.9, 0.2],
  ["boulder3", -56, 44, 1.2, 2.1, 0.7], ["boulder2", -52, 49, 2.6, 2, 0.4], ["boulder3", -62, 35, 3.9, 1.7, 0.5], ["boulder2", 52, 22, 0.3, 1.8, 0.4], ["boulder3", 56, -8, 1.9, 1.9, 0.6], ["boulder3", 50, 44, 5, 1.8, 0.5],
  ["boulder3", 30, 84, 0.8, 1.9, 0.5], ["boulder2", -28, 80, 2.1, 2, 0.4], ["boulder3", -34, 100, 4, 1.8, 0.5], ["boulder2", 36, 112, 5.2, 1.9, 0.4], ["boulder3", 14, 126, 1.5, 1.6, 0.5], ["boulder3", -60, -10, 0.2, 1.9, 0.6], ["boulder2", 47, -48, 1.4, 1.8, 0.4], ["boulder3", -54, -86, 2.8, 1.7, 0.5],
  ["boulder5", 20, -34, 1, 1.5, 0.15], ["boulder5", -14, -58, 2.4, 1.6, 0.2], ["boulder5", 24, 6, 4.1, 1.4, 0.15], ["boulder5", -15, 24, 0.3, 1.3, 0.15],
  ["tyre", -7.6, 50.6, 0, 1.15, 0, "flat"], ["tyre", -7.5, 50.7, 1, 1.15, -0.18, "flat"], ["tyre", -8.7, 51.4, 2, 1.15, 0, "flat"], ["tyre", 7.4, 51.2, 0.5, 1.15, 0, "flat"], ["tyre", 7.4, 51.1, 0.9, 1.15, -0.18, "flat"], ["tyre", -29.4, 16, 0.4, 1.1, 0, "flat"],
  ["barrel", 6.2, 50.4, 0, 1, 0.05], ["barrel", 8.4, 52.6, 1, 1, 0.05], ["barrel", -33.6, 9.2, 2, 1, 0.02], ["barrel", -43.4, 34.8, 0.6, 1, 0.04],
];
const CAR = { u: -3.4, v: 46.5, yaw: 1.15 };
export const ROCK = { v: [-193, -122], size: 0.36, along: 3, side: 8 }; // the charge in a false rock at the very edge of the road, on the way in: a lone one, as big as a road wheel. It goes off by itself as the tank passes within `side` m. Well before the ambush (Gal 1.1.2027): the blast and the first rockets must never come together. The first one lies just past the way out of the tall walls (slalom.js; Gal 2.1.2027), so that it is in sight while the tank is slow in between them
export const CHARGES = [{ u: 11, v: 46.5, reach: 9 }, { u: 26.8, v: 64, reach: 11 }]; // the first where the road is blocked and the tank has to turn, the second past the way round
const RADIUS = { barrier: 0, boulder2: 1.05, boulder3: 1.25, boulder5: 0.55, tyre: 0.35, barrel: 0.33 }, TOP = { boulder2: 0.8, boulder3: 1.4, boulder5: 0.5, tyre: 0.2, barrel: 0.93 };

let seed = 1; const srnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
const cross = (ax, az, bx, bz, cx, cz, dx, dz) => { // where the line a-b crosses c-d, as a share of a-b, or -1
  const rx = bx - ax, rz = bz - az, sx = dx - cx, sz = dz - cz, k = rx * sz - rz * sx; if (Math.abs(k) < 1e-9) return -1;
  const t = ((cx - ax) * sz - (cz - az) * sx) / k, q = ((cx - ax) * rz - (cz - az) * rx) / k; return t >= 0 && t <= 1 && q >= 0 && q <= 1 ? t : -1;
};

// does a line go through the window of this piece of wall? (at height y, crossing the wall at x, z)
const through = (p, x, y, z) => { if (!p.win || !p.up) return false; const s = ((x - p.ax) * p.dx + (z - p.az) * p.dz) / p.L; return s > 0.41 && s < 0.59 && y > p.g + SILL + 0.05 && y < p.g + LINTEL - 0.05; };

export class Site {
  constructor(scene, terrain, game) {
    Object.assign(this, { scene, terrain, game }); this.on = false; this.panels = []; this.things = []; this.charges = []; this.spots = []; this.falling = [];
    const wall = this.wallMat = new StandardMaterial("ruinWall", scene), t = new Texture(wallPic, scene); t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 4;
    wall.diffuseTexture = t; wall.specularColor = Color3.Black(); wall.emissiveColor = new Color3(0.4, 0.37, 0.31); wall.backFaceCulling = false; wall.twoSidedLighting = true;
    const s = this.shadeMat = new StandardMaterial("siteShade", scene);
    s.diffuseColor = s.specularColor = new Color3(0, 0, 0); s.emissiveColor = new Color3(0.2, 0.17, 0.12); s.disableLighting = true; s.alpha = 0.5; s.zOffset = -2; s.backFaceCulling = false;
    s.stencil.enabled = true; s.stencil.func = 517; s.stencil.funcRef = 4; s.stencil.opStencilDepthPass = 7681; // overlapping parts of a shadow draw once
    this.roadMat = this._roadPic();
    this.ready = Promise.all([open(scene, "ambush"), open(scene, "uno")]).then(([a, c]) => {
      this.files = {}; for (const p of a.parts) this.files[p.name] = p; this.car = c.parts;
      const m = this.thingMat = new StandardMaterial("siteThings", scene); m.diffuseTexture = a.texture; m.specularColor = new Color3(0.04, 0.038, 0.034); m.emissiveColor = new Color3(0.17, 0.155, 0.13); m.backFaceCulling = false; m.twoSidedLighting = true;
      const b = this.carMat = new StandardMaterial("burntCar", scene); b.diffuseTexture = c.texture; b.diffuseColor = new Color3(0.2, 0.26, 0.27); b.specularColor = new Color3(0.03, 0.03, 0.03); b.emissiveColor = new Color3(0.05, 0.075, 0.075); b.backFaceCulling = false; b.twoSidedLighting = true;
      this._warm();
    }).catch((e) => { console.error("the ambush site did not load", e); this.failed = true; });
  }
  // a track worn by years of pickups and carts: two pale ruts, a soft ridge between them, stones pushed to the sides
  _roadPic() {
    const W = 128, H = 512, t = new DynamicTexture("siteRoad", { width: W, height: H }, this.scene, true), c = t.getContext(), I = c.createImageData(W, H), low = (y, k) => Math.sin((y / H) * Math.PI * 2 * k), g = (x, m, w) => Math.exp(-(((x - m) / w) ** 2));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = (x / W) * 2 - 1, sway = 0.03 * low(y, 1) + 0.02 * low(y, 3), rut = Math.max(g(u, -0.36 + sway, 0.11), g(u, 0.36 + sway, 0.11)), edge = g(Math.abs(u), 0.62 + 0.04 * low(y, 5), 0.09), mid = g(u, sway, 0.12), n = Math.random(), i = (y * W + x) * 4, dark = rut * (0.8 + 0.2 * low(y, 9)) + edge * 0.45 * n;
      I.data[i] = 128 + 60 * mid; I.data[i + 1] = 105 + 58 * mid; I.data[i + 2] = 76 + 52 * mid; I.data[i + 3] = 255 * Math.min(0.62, 0.56 * dark + 0.16 * (1 - Math.min(1, Math.abs(u) * 1.25)) + (n > 0.985 && Math.abs(u) < 0.75 ? 0.35 : 0)) * Math.min(1, (1 - Math.abs(u)) * 4);
    }
    c.putImageData(I, 0, 0); t.hasAlpha = true; t.update(); t.anisotropicFilteringLevel = 8; t.wrapV = Texture.WRAP_ADDRESSMODE; t.wrapU = Texture.CLAMP_ADDRESSMODE;
    const m = new StandardMaterial("siteRoad", this.scene); m.diffuseTexture = t; m.useAlphaFromDiffuseTexture = true; m.specularColor = Color3.Black(); m.emissiveColor = new Color3(0.12, 0.11, 0.09); m.zOffset = -1.5; m.backFaceCulling = false; return m;
  }
  _road() {
    const pos = [], nor = [], uv = [], col = [], idx = [], X = [-1, -0.5, 0, 0.5, 1]; let n = 0;
    for (let v = ROAD.v0; v <= ROAD.v1; v += 2) { const a = Math.max(0, Math.min(1, (v - ROAD.v0) / 50, (ROAD.v1 - v) / 40)) * (ditchNear(...Object.values(toWorld(roadU(v), v)), 5) ? 0 : 1); for (const e of X) { const p = toWorld(roadU(v) + e * (ROAD.half + 0.9), v); pos.push(p.x, this.ground(p.x, p.z) + 0.04, p.z); nor.push(0, 1, 0); uv.push((e + 1) / 2, v / 18); col.push(1, 1, 1, a); } if (n++) for (let i = 0; i < 4; i++) { const q = (n - 2) * 5 + i; idx.push(q, q + 1, q + 5, q + 1, q + 6, q + 5); } }
    const m = this.road = new Mesh("siteRoad", this.scene), d = new VertexData(); d.positions = pos; d.normals = nor; d.uvs = uv; d.colors = col; d.indices = idx; d.applyToMesh(m); m.hasVertexAlpha = true; m.material = this.roadMat; m.isPickable = false; m.receiveShadows = true;
  }
  // the ditches are drawn by themselves: the ground's own grid is too coarse for them (terrain.js sinks it out of the way there)
  _ditch() {
    const X = [-DITCH_SIDE, -6, -5, -4, -3.1, -DITCH - 0.06, -DITCH + 0.06, -1.2, -0.06, 0.06, 1.2, DITCH - 0.06, DITCH + 0.06, 3.1, 4.6, DITCH_SIDE], pos = [], nor = [], uv = [], col = [], idx = [], H = (x, z) => this.terrain.heightAt(x, z), sun = sunDirection().scale(-1);
    for (const d of ditches) {
      const n = Math.ceil((d.L + DITCH_SIDE * 2) / 1.2), first = pos.length / 3;
      for (let i = 0; i <= n; i++) for (let j = 0; j < X.length; j++) {
        const t = -DITCH_SIDE + ((d.L + DITCH_SIDE * 2) * i) / n, s = X[j], x = d.x + d.dx * t + d.nx * s, z = d.z + d.dz * t + d.nz * s, y = H(x, z), e = 0.05, N = new Vector3((H(x - e, z) - H(x + e, z)) / (2 * e), 1, (H(x, z - e) - H(x, z + e)) / (2 * e)).normalize(), rim = j === 0 || j === X.length - 1 || i === 0 || i === n;
        const k = Math.max(0, Math.min(1, t / 2.4, (d.L - t) / 2.4)), a = Math.abs(s), fresh = a <= DITCH ? 0.36 + 0.14 * (1 - a / DITCH) : s < 0 && a < 5.6 ? 0.17 : a < 3.2 ? 0.1 : 0, lit = Math.max(-0.4, Math.min(0.1, (Vector3.Dot(N, sun) / sun.y - 1) * 0.7)), tone = (0.985 + 0.012 * y) * (fresh ? (1 + lit * k) * (1 - fresh * k * (0.85 + 0.3 * Math.abs(Math.sin(t * 2.3 + j)))) : landShade(x, z, N.x, N.y, N.z)); // damp, freshly turned earth
        pos.push(x, y + (rim ? 0.01 : 0.03), z); nor.push(N.x, N.y, N.z); uv.push(x / 7, z / 7); col.push(tone, tone * 0.99, tone * 0.97, 1);
        if (i && j) { const q = first + i * X.length + j; idx.push(q, q - 1, q - X.length, q - 1, q - X.length - 1, q - X.length); }
      }
    }
    if (!pos.length) return; const m = this.dug = new Mesh("ditches", this.scene), v = new VertexData(); v.positions = pos; v.normals = nor; v.uvs = uv; v.colors = col; v.indices = idx; v.applyToMesh(m); m.material = this.terrain.mesh.material; m.isPickable = false; m.receiveShadows = true;
  }
  // The tank in a ditch: once its middle is over the edge the nose falls in and digs into the other side. It cannot go on, and has to work its
  // way back out over the edge it came from. -> how much the tracks slip (0: not stuck). fwd: where the hull points
  trap(st, dt, throttle, drive) {
    const q = this.on && ditches.length ? ditchNear(st.pos.x, st.pos.z, DITCH - 0.1) : null; if (!q || q.k < 0.6) { this.stuck = null; return 0; }
    const d = q.d, f = Math.sin(st.heading) * d.nx + Math.cos(st.heading) * d.nz, G = this.game;
    if (!this.stuck) {
      this.stuck = { side: q.s < 0 ? -1 : 1, grip: 0, free: false }; const v = Math.abs(st.speed); G.weapons.shake = Math.max(G.weapons.shake, Math.min(0.9, 0.2 + v * 0.06)); G.sound?.ram?.(Math.min(1, 0.3 + v * 0.06)); G.haptic?.(0.8);
      G.learn?.say(f * this.stuck.side > 0 ? "הטנק נתקע. נוע קדימה" : "הטנק נתקע. נוע לאחור", 4, 4);
    }
    const S = this.stuck, deep = (DITCH - 0.75) - q.s * S.side; if (deep > 0) { st.pos.x += d.nx * S.side * deep; st.pos.z += d.nz * S.side * deep; }
    const out = throttle * f * S.side; S.grip = Math.max(0, S.grip + (out > 0.15 ? (dt * Math.max(0.5, drive)) / ESCAPE : -dt * 0.25)); if (S.grip >= 1) S.free = true;
    if (S.free && out > 0.15) return 0; st.speed = 0; return throttle * 0.7;
  }
  _warm() { // the drawing programs are made ready now, not at the moment the site comes out of the haze
    for (const m of [this.wallMat, this.thingMat, this.carMat, this.shadeMat, this.roadMat]) {
      const b = new Mesh("warm", this.scene), v = new VertexData(); v.positions = [0, 0, 0, 1, 0, 0, 0, 0, 1]; v.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0]; v.uvs = [0, 0, 1, 0, 0, 1]; v.indices = [0, 1, 2]; if (m === this.wallMat || m === this.roadMat) v.colors = new Array(12).fill(1); b.hasVertexAlpha = m === this.roadMat; v.applyToMesh(b); b.material = m; b.receiveShadows = m !== this.shadeMat;
      m.forceCompilationAsync(b).catch(() => {}).then(() => b.dispose());
    }
  }

  // ---------- putting it down and taking it away
  place(x, z, yaw, m = 1, level = 0, rock = true) { // rock: with the side charge on the way in
    if (!this.files) return false; this.remove(); seed = 7;
    setLand(x, z, yaw, m, level); this.stuck = null; this.area = landArea(); this._changed(); this.on = true;
    this.grid = new Map(); this.sun ||= sunDirection();
    this._road(); this._ditch(); this._walls(rock); this._things(); this._shade(); this._net(); this._spots();
    return true;
  }
  remove() {
    if (!this.on) return; this.on = false; clearLand(); this._changed();
    this.stuck = null; this.dug?.dispose(false, false); this.dug = null; for (const m of this.marks || []) m.dispose(false, false); this.marks = []; for (const k of ["road", "walls", "stuff", "wreck", "shade"]) { this[k]?.dispose(false, false); this[k] = null; } // (the pictures and materials stay for the next one)
    this.panels.length = this.things.length = this.charges.length = this.spots.length = this.falling.length = 0;
  }
  _changed() { forgetMounds(); this.terrain.refresh(this.area); if (this.game.bushes) this.game.bushes.at = null; }
  // the ground, remembered point by point: the men ask for it thousands of times
  _node(i, j) { const k = i * 65536 + j; let h = this.grid.get(k); if (h === undefined) { h = this.terrain.heightAt(i * CELL, j * CELL); this.grid.set(k, h); } return h; }
  ground = (x, z) => {
    const gx = x / CELL, gz = z / CELL, i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j, a = this._node(i, j), d = this._node(i + 1, j + 1);
    if (u >= v) { const b = this._node(i + 1, j); return a + (b - a) * u + (d - b) * v; } const c = this._node(i, j + 1); return a + (c - a) * v + (d - c) * u;
  };
  at(u, v) { return toWorld(u, v); }
  local(x, z) { return toLocal(x, z); }

  // ---------- building
  _walls(rock) {
    const pos = [], nor = [], uv = [], col = [], idx = [];
    const quad = (p, n, t, c) => { const s = pos.length / 3; for (let i = 0; i < 4; i++) { pos.push(...p[i]); nor.push(...n); uv.push(...t[i]); col.push(c[i], c[i] * 0.985, c[i] * 0.95, 1); } idx.push(s, s + 1, s + 2, s, s + 2, s + 3); };
    const block = (cx, cy, cz, a, b, h, yaw, tip, k) => { // one lump of rubble
      const q = Quaternion.RotationYawPitchRoll(yaw, tip, tip * 0.7), M = Matrix.Compose(new Vector3(a, h, b), q, new Vector3(cx, cy, cz)), t0 = srnd(), v = (x, y, z) => { const o = Vector3.TransformCoordinates(new Vector3(x, y, z), M); return [o.x, o.y, o.z]; };
      for (const [n, e, f] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [1, 0, 0], [0, 1, 0]]]) {
        const w = Vector3.TransformNormalFromFloatsToRef(n[0], n[1], n[2], Matrix.FromQuaternionToRef(q, new Matrix()), new Vector3()), p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => v(...[0, 1, 2].map((r) => (n[r] + e[r] * i + f[r] * j) * 0.5)));
        quad(p, [w.x, w.y, w.z], [[t0, t0], [t0 + a / TILE, t0], [t0 + a / TILE, t0 + h / TILE], [t0, t0 + h / TILE]], n[1] ? [k * 1.12, k * 1.12, k * 1.12, k * 1.12] : [k * 0.8, k * 0.8, k, k]);
      }
    };
    for (const w of WALLS) {
      const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), du = (w.b[0] - w.a[0]) / len, dv = (w.b[1] - w.a[1]) / len;
      let runs = [[0, len]]; for (const [g0, g1] of w.gaps || []) runs = runs.flatMap(([p, q]) => (g0 >= q || g1 <= p ? [[p, q]] : [[p, g0], [g1, q]].filter(([x, y]) => y - x > 0.4)));
      for (const [p, q] of runs) { // in pieces of about three metres: each falls on its own
        const n = Math.max(1, Math.round((q - p) / 3));
        for (let i = 0; i < n; i++) {
          const s0 = p + ((q - p) * i) / n, s1 = p + ((q - p) * (i + 1)) / n, A = toWorld(w.a[0] + du * s0, w.a[1] + dv * s0), B = toWorld(w.a[0] + du * s1, w.a[1] + dv * s1), start = pos.length / 3;
          const L = s1 - s0, dx = (B.x - A.x) / L, dz = (B.z - A.z) / L, nx = dz, nz = -dx, half = (w.dry ? 0.36 : THICK / 2), M = 5, tops = [], feet = [];
          const free0 = i === 0 && p > 0, free1 = i === n - 1 && q < len; // an end standing free is broken off lower
          const win = !w.dry && w.h > 2.3 && L > 2.1 && srnd() < 0.55; let lv = 0.88; // a window in the middle of the piece
          for (let k = 0; k <= M; k++) { const x = A.x + dx * L * (k / M), z = A.z + dz * L * (k / M); feet.push(this.ground(x, z) - 0.35); lv = Math.max(win ? 0.86 : k === 1 || k === M - 1 ? 0.8 : 0.72, Math.min(1.02, lv + (srnd() < 0.2 ? -0.14 : srnd(-0.05, 0.06)))); // worn down along the top, with a bite out of it here and there, not a row of teeth
            tops.push(feet[k] + 0.35 + w.h * (k % M ? lv : 0.88) * ((k === 0 && free0) || (k === M && free1) ? (win ? 0.74 : 0.68) : 1)); }
          for (let k = 0; k < M; k++) {
            const x0 = A.x + dx * L * (k / M), z0 = A.z + dz * L * (k / M), x1 = A.x + dx * L * ((k + 1) / M), z1 = A.z + dz * L * ((k + 1) / M), a0 = (s0 + L * k / M) / TILE, a1 = (s0 + L * (k + 1) / M) / TILE;
            const hole = win && k === 2, bat = w.dry ? 0.55 : 0.88; // a little narrower at the top
            for (const e of [1, -1]) {
              const face = (l0, l1, h0, h1, c0, c1) => { const at = (x, z, y, j) => { const f = (y - feet[j]) / (tops[j] - feet[j]), o = half * e * (1 + (bat - 1) * f); return [x + nx * o, y, z + nz * o]; }; quad([at(x0, z0, l0, k), at(x1, z1, l1, k + 1), at(x1, z1, h1, k + 1), at(x0, z0, h0, k)], [nx * e, 0.06, nz * e], [[a0, (l0 - feet[k]) / TILE], [a1, (l1 - feet[k + 1]) / TILE], [a1, (h1 - feet[k + 1]) / TILE], [a0, (h0 - feet[k]) / TILE]], [c0, c0, c1, c1]); };
              if (!hole) face(feet[k], feet[k + 1], tops[k], tops[k + 1], 0.74, 1.04); else { face(feet[k], feet[k + 1], feet[k] + 0.35 + SILL, feet[k + 1] + 0.35 + SILL, 0.74, 0.9); face(feet[k] + 0.35 + LINTEL, feet[k + 1] + 0.35 + LINTEL, tops[k], tops[k + 1], 0.98, 1.04); }
            }
            if (hole) { // its sides, sill and lintel
              const y = (j, h) => feet[j] + 0.35 + h, ox = nx * half * 0.94, oz = nz * half * 0.94;
              quad([[x0 + ox, y(k, SILL), z0 + oz], [x1 + ox, y(k + 1, SILL), z1 + oz], [x1 - ox, y(k + 1, SILL), z1 - oz], [x0 - ox, y(k, SILL), z0 - oz]], [0, 1, 0], [[a0, 0], [a1, 0], [a1, 0.2], [a0, 0.2]], [1.15, 1.15, 1.15, 1.15]);
              quad([[x0 + ox, y(k, LINTEL), z0 + oz], [x1 + ox, y(k + 1, LINTEL), z1 + oz], [x1 - ox, y(k + 1, LINTEL), z1 - oz], [x0 - ox, y(k, LINTEL), z0 - oz]], [0, -1, 0], [[a0, 0], [a1, 0], [a1, 0.2], [a0, 0.2]], [0.5, 0.5, 0.5, 0.5]);
              for (const [x, z, j, s] of [[x0, z0, k, 1], [x1, z1, k + 1, -1]]) quad([[x + ox, y(j, SILL), z + oz], [x - ox, y(j, SILL), z - oz], [x - ox, y(j, LINTEL), z - oz], [x + ox, y(j, LINTEL), z + oz]], [dx * s, 0, dz * s], [[0, 0], [0.2, 0], [0.2, 0.35], [0, 0.35]], [0.7, 0.7, 0.62, 0.62]);
            }
            const ox = nx * half * 0.9, oz = nz * half * 0.9; quad([[x0 + ox, tops[k], z0 + oz], [x1 + ox, tops[k + 1], z1 + oz], [x1 - ox, tops[k + 1], z1 - oz], [x0 - ox, tops[k], z0 - oz]], [0, 1, 0], [[a0, 0], [a1, 0], [a1, 0.2], [a0, 0.2]], [1.22, 1.22, 1.22, 1.22]);
          }
          for (const [k, e] of [[0, -1], [M, 1]]) { const x = A.x + dx * L * (k / M), z = A.z + dz * L * (k / M), ox = nx * half * 0.94, oz = nz * half * 0.94; quad([[x + ox, feet[k], z + oz], [x - ox, feet[k], z - oz], [x - ox, tops[k], z - oz], [x + ox, tops[k], z + oz]], [dx * e, 0, dz * e], [[0, 0], [0.2, 0], [0.2, 1], [0, 1]], [0.7, 0.7, 1, 1]); }
          if (!w.dry) for (let k = 0; k < (w.h > 2 ? 4 : 2); k++) { // what has crumbled off it lies along its foot
            const s = srnd(0.06, 0.94) * L, o = (srnd() < 0.5 ? -1 : 1) * (half + srnd(0.08, 0.5)), z = srnd(0.18, 0.42), x = A.x + dx * s + nx * o, y = A.z + dz * s + nz * o; block(x, this.ground(x, y) + z * 0.12, y, z * srnd(1, 1.6), z * srnd(0.8, 1.2), z * srnd(0.6, 0.9), srnd(0, 6), srnd(-0.4, 0.4), srnd(0.85, 1.05));
          }
          const count = pos.length / 3 - start, cx = (A.x + B.x) / 2, cz = (A.z + B.z) / 2, g = this.ground(cx, cz);
          // its rubble waits under the sand
          const rub = pos.length / 3, big = w.h / 2.6; for (let k = 0; k < 9; k++) { const s = srnd(-L * 0.52, L * 0.52), o = srnd(-1, 1) * (0.5 + 0.8 * big), z = srnd(0.25, 0.62) * (0.7 + 0.4 * big); block(cx + dx * s + nx * o, this.ground(cx + dx * s + nx * o, cz + dz * s + nz * o) + z * 0.22 + (k % 3 === 0 ? 0.25 * big : 0), cz + dz * s + nz * o, z * srnd(1, 1.7), z * srnd(0.8, 1.2), z * srnd(0.6, 0.9), srnd(0, 6), srnd(-0.4, 0.4), srnd(0.85, 1.08)); }
          this.panels.push({ ax: A.x, az: A.z, bx: B.x, bz: B.z, cx, cz, g, top: Math.min(...tops.slice(1, M)) - 0.06, full: w.h, h: w.h, nx, nz, dx, dz, L, start, count, rub, rubN: pos.length / 3 - rub, up: true, dry: w.dry, win });
        }
      }
    }
    // the side charges, hidden under a few stones: small, but there to be found
    if (rock) { // the false rock: a hollow plaster shell, painted. Too round, too smooth and one flat colour, with a cast seam round it, and alone
      const v = ROCK.v[land.level % 2 || 0], p = toWorld(roadU(v) + ROAD.half + 0.5, v), g = this.ground(p.x, p.z), start = pos.length / 3, A = 18, B = 10, R = ROCK.size;
      for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
        const a = (i / A) * Math.PI * 2, b = (j / B) * Math.PI * 0.8, r = R * (1 + 0.07 * Math.sin(a * 2 + 1) * Math.sin(b) + 0.05 * Math.sin(a * 3 + b * 4)), x = Math.sin(b) * Math.cos(a), y = Math.cos(b), z = Math.sin(b) * Math.sin(a), seam = Math.abs(j / B - 0.5) < 0.06 ? 1.025 : 1;
        pos.push(p.x + x * r * 1.12 * seam, g + R * 0.72 + y * r * 0.95, p.z + z * r * 0.95 * seam); nor.push(x, y, z); uv.push(0.1 + i * 0.006, 0.1 + j * 0.006); const k = 0.8 + 0.12 * Math.max(0, y) + (j > B - 2 ? 0.2 : 0) - (seam > 1 ? 0.14 : 0); col.push(k * 0.9, k, k * 1.12, 1);
        if (i && j) { const q = start + j * (A + 1) + i; idx.push(q, q - A - 1, q - 1, q - 1, q - A - 1, q - A - 2); }
      }
      this.charges.push({ rock: true, reach: ROCK.side, x: p.x, z: p.z, y: g + R * 0.75, live: true, start, count: pos.length / 3 - start });
    }
    const m = this.walls = new Mesh("ruins", this.scene), d = new VertexData(); d.positions = pos; d.normals = nor; d.uvs = uv; d.colors = col; d.indices = idx; d.applyToMesh(m, true);
    m.material = this.wallMat; m.isPickable = false; m.receiveShadows = true; this.wallPose = new Posed(m);
    for (const p of this.panels) this.wallPose.pose(p.rub, p.rubN, Matrix.Translation(0, -60, 0)); this.wallPose.commit(); m.alwaysSelectAsActiveMesh = true;
  }

  _things() {
    const pos = [], nor = [], uv = [], idx = [], v = new Vector3();
    const put = (name, M) => { const f = this.files[name], start = pos.length / 3; for (let i = 0; i < f.pos.length; i += 3) { Vector3.TransformCoordinatesFromFloatsToRef(f.pos[i], f.pos[i + 1], f.pos[i + 2], M, v); pos.push(v.x, v.y, v.z); Vector3.TransformNormalFromFloatsToRef(f.nor[i], f.nor[i + 1], f.nor[i + 2], M, v); v.normalize(); nor.push(v.x, v.y, v.z); } for (const q of f.uv) uv.push(q); for (const q of f.idx) idx.push(q + start); return { start, count: pos.length / 3 - start }; };
    const down = (what, u, w, yaw, size, sink, flat) => {
      const p = toWorld(u, w), g = this.ground(p.x, p.z), turn = land.yaw + yaw * land.m, q = Quaternion.RotationYawPitchRoll(turn, flat ? Math.PI / 2 : 0, 0), n = new Vector3((this.ground(p.x - 1, p.z) - this.ground(p.x + 1, p.z)) / 2, 1, (this.ground(p.x, p.z - 1) - this.ground(p.x, p.z + 1)) / 2).normalize(), lean = Quaternion.Identity(); Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, n, lean);
      return { p, g, turn, r: put(what, Matrix.Compose(new Vector3(size, size, size), lean.multiply(q), new Vector3(p.x, g - sink + (flat ? 0.09 : 0), p.z))) };
    };
    for (const [what, u, w, yaw, size, sink, flat] of THINGS) {
      const { p, g, turn, r } = down(what, u, w, yaw, size, sink, flat), o = { what, x: p.x, z: p.z, g, up: true, ...r, r: RADIUS[what] * size, top: g + (TOP[what] || 0) * size - sink }; this.things.push(o);
      if (what === "barrier") { const c = Math.cos(turn), s = Math.sin(turn), h = 0.77 * size; Object.assign(o, { ax: p.x - c * h, az: p.z + s * h, bx: p.x + c * h, bz: p.z - s * h, cx: p.x, cz: p.z, top: g + 0.8 * size - 0.05, L: h * 2 }); }
    }
    for (const c of CHARGES) { // stones piled over it: something a sharp eye can pick out
      const p = toWorld(c.u, c.v), g = this.ground(p.x, p.z), start = pos.length / 3;
      for (let k = 0; k < 9; k++) { const a = k * 2.1, r = k ? 0.34 + 0.12 * (k % 3) : 0, z = k ? srnd(1.6, 2.6) : 3.2; put("rock" + (k % 4), Matrix.Compose(new Vector3(z, z, z), Quaternion.RotationYawPitchRoll(srnd(0, 6), srnd(-0.3, 0.3), 0), new Vector3(p.x + Math.cos(a) * r, g + (k ? 0 : 0.16), p.z + Math.sin(a) * r))); }
      this.charges.push({ ...c, x: p.x, z: p.z, y: g + 0.3, live: true, start, count: pos.length / 3 - start });
    }
    for (const [cu, cv, w] of [[-8.4, 53.4, 1.5], [8.6, 54.2, 1.6], [12.2, 50.6, 1.2]]) for (let k = 0; k < 13; k++) { // earth and stones a bulldozer has pushed up at the ends of the block
      const a = srnd(0, 6.28), r = w * Math.sqrt(srnd()), p = toWorld(cu + Math.cos(a) * r * 1.5, cv + Math.sin(a) * r), z = srnd(2.2, 5) * (1.25 - 0.5 * r / w), up = 0.5 * (1 - r / w); put("rock" + (k % 4), Matrix.Compose(new Vector3(z, z, z), Quaternion.RotationYawPitchRoll(srnd(0, 6), srnd(-0.5, 0.5), srnd(-0.4, 0.4)), new Vector3(p.x, this.ground(p.x, p.z) - 0.08 + up, p.z)));
    }
    for (let k = 0; k < 46; k++) { const u = srnd(-60, 60), w = srnd(-60, 120), p = toWorld(u, w); const z = srnd(1.2, 3.4), rock = this.charges.find((c) => c.rock); if (Math.abs(u - roadU(w)) < 3.4 || rock && Math.hypot(p.x - rock.x, p.z - rock.z) < 13) continue; put("rock" + (k % 4), Matrix.Compose(new Vector3(z, z, z), Quaternion.RotationYawPitchRoll(srnd(0, 6), 0, 0), new Vector3(p.x, this.ground(p.x, p.z) - 0.04, p.z))); } // loose stones lying about, so the charges are not the only ones
    const m = this.stuff = new Mesh("siteThings", this.scene), d = new VertexData(); d.positions = pos; d.normals = nor; d.uvs = uv; d.indices = idx; d.applyToMesh(m, true); m.material = this.thingMat; m.isPickable = false; m.receiveShadows = true; this.stuffPose = new Posed(m); m.alwaysSelectAsActiveMesh = true;
    { // the burnt car, slewed across the road
      const p = toWorld(CAR.u, CAR.v), g = this.ground(p.x, p.z), M = Matrix.RotationYawPitchRoll(land.yaw + CAR.yaw * land.m, 0.02, 0.05).multiply(Matrix.Translation(p.x, g - 0.12, p.z)), P = [], N = [], U = [], I = [];
      for (const f of this.car) { const s = P.length / 3; for (let i = 0; i < f.pos.length; i += 3) { Vector3.TransformCoordinatesFromFloatsToRef(f.pos[i], f.pos[i + 1], f.pos[i + 2], M, v); P.push(v.x, v.y, v.z); Vector3.TransformNormalFromFloatsToRef(f.nor[i], f.nor[i + 1], f.nor[i + 2], M, v); N.push(v.x, v.y, v.z); } for (const q of f.uv) U.push(q); for (const q of f.idx) I.push(q + s); }
      const w = this.wreck = new Mesh("burntCar", this.scene), e = new VertexData(); e.positions = P; e.normals = N; e.uvs = U; e.indices = I; e.applyToMesh(w); w.material = this.carMat; w.isPickable = false; w.receiveShadows = true; w.alwaysSelectAsActiveMesh = true;
      this.things.push({ what: "car", x: p.x, z: p.z, g, r: 1.35, top: g + 1.25, up: true });
    }
  }

  // every shadow on the site, laid on the sand once
  _shade() {
    const list = [[this.wallPose.livePos, this.walls.getIndices()], [this.stuffPose.livePos, this.stuff.getIndices()], [this.wreck.getVerticesData("position"), this.wreck.getIndices()]], out = [], idx = [];
    this.shadeAt = []; for (const [P, I] of list) { const s = out.length / 3; this.shadeAt.push(s); for (let i = 0; i < P.length; i += 3) out.push(...this._drop(P[i], P[i + 1], P[i + 2])); for (const q of I) idx.push(q + s); }
    this.shadeOut = Float32Array.from(out); const m = this.shade = new Mesh("siteShade", this.scene), d = new VertexData(); d.positions = this.shadeOut; d.indices = idx; d.applyToMesh(m, true); m.material = this.shadeMat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true;
  }
  _drop(x, y, z) { const s = this.sun, t = Math.max(0, (y - this.ground(x, z)) / -s.y), u = x + s.x * t, w = z + s.z * t; return [u, y < -30 ? -60 : this.ground(u, w) + 0.05, w]; }
  _reshade(which, P, start, count) { const o = this.shadeAt[which]; for (let i = start; i < start + count; i++) this.shadeOut.set(this._drop(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), (o + i) * 3); this.shadeDirty = true; }

  // ---------- what can be seen from where
  // from a to b, heights above sea level: is the way clear?
  los(ax, ay, az, bx, by, bz, own = null) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 1.8);
    for (let i = 1; i < n; i++) { const t = i / n; if (ay + (by - ay) * t < this.ground(ax + (bx - ax) * t, az + (bz - az) * t) - 0.02) return false; }
    for (const p of this.panels) { const t = cross(ax, az, bx, bz, p.ax, p.az, p.bx, p.bz); if (t >= 0 && ay + (by - ay) * t < (p.up ? p.top : p.g + 0.45) && !through(p, ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t)) return false; }
    for (const o of this.things) {
      if (!o.up || o.r < 0.5 && o.what !== "barrier" || o === own) continue;
      if (o.what === "barrier") { const t = cross(ax, az, bx, bz, o.ax, o.az, o.bx, o.bz); if (t >= 0 && ay + (by - ay) * t < o.top) return false; continue; }
      const t = Math.max(0, Math.min(1, ((o.x - ax) * (bx - ax) + (o.z - az) * (bz - az)) / (d * d || 1))); if (Math.hypot(ax + (bx - ax) * t - o.x, az + (bz - az) * t - o.z) < o.r * 0.85 && ay + (by - ay) * t < o.top) return false;
    }
    return true;
  }
  // a man at (x, z): hidden from the eye when he keeps low, and able to fire at it when he stands up
  hides(x, z, e, h = 0.95) { const g = this.ground(x, z); return !this.los(e.x, e.y, e.z, x, g + h, z); }
  shows(x, z, e) { const g = this.ground(x, z); return this.los(x, g + 1.5, z, e.x, e.y, e.z); }

  // every place worth taking cover at: behind walls, over the crest of the ridges, beside boulders
  _spots() {
    const add = (x, z, kind) => { const l = toLocal(x, z); if (Math.abs(l.u) < BOX.u - 4 && l.v > BOX.v0 + 4 && l.v < BOX.v1 - 4 && !ditchNear(x, z, 3.4)) this.spots.push({ x, z, u: l.u, v: l.v, kind }); };
    for (const p of this.panels) for (const e of [1, -1]) add(p.cx + p.nx * e * 1.05, p.cz + p.nz * e * 1.05, "wall");
    for (const o of this.things) if (o.r > 1) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; add(o.x + Math.cos(a) * (o.r + 0.55), o.z + Math.sin(a) * (o.r + 0.55), o.what === "car" ? "car" : "rock"); }
    for (let u = -80; u <= 80; u += 2) for (let v = -76; v <= 146; v += 3.5) { const p = toWorld(u + (Math.round(v / 3.5) % 2), v), h = landHump(u, v); if (h > 0.7 && h < 3) add(p.x, p.z, "slope"); }
    for (let u = -90; u <= -20; u += 2) for (let v = -100; v <= 0; v += 2) if (wadi(u, v) > 1.2) { const p = toWorld(u, v); add(p.x, p.z, "wadi"); }
    for (const [u, v] of DUG_HEAPS) for (let k = 0; k < 14; k++) { const a = k * Math.PI / 7; let r = 1; while (landHump(u + Math.cos(a) * r, v + Math.sin(a) * r) > 0.35 && r < 9) r += 0.25; const p = toWorld(u + Math.cos(a) * r, v + Math.sin(a) * r); add(p.x, p.z, "heap"); } // at the foot of the ones they made, all round
  }

  // ---------- finding the way
  _cell(u, v) { const i = Math.floor((u + BOX.u) / STEP), j = Math.floor((v - BOX.v0) / STEP); return i < 0 || j < 0 || i >= NU || j >= NV ? -1 : j * NU + i; }
  _shut(u, v) { const c = this._cell(u, v); return c >= 0 && !!this.net[c]; }
  _net() {
    const n = this.net = new Uint8Array(NU * NV), mark = (x, z) => { const l = toLocal(x, z), c = this._cell(l.u, l.v); if (c >= 0) n[c] = 1; };
    for (const p of this.panels) if (p.up) for (let t = 0; t <= 1; t += 0.25) mark(p.ax + (p.bx - p.ax) * t, p.az + (p.bz - p.az) * t);
    for (const o of this.things) if (o.up && (o.r > 1 || o.what === "barrier")) mark(o.x, o.z);
    for (const d of ditches) for (let t = 0.5; t < d.L; t += 0.7) for (let s = -1.8; s <= 1.8; s += 0.6) mark(d.x + d.dx * t + d.nx * s, d.z + d.dz * t + d.nz * s); // nobody climbs through the ditches
  }
  // from here to there round the walls, keeping out of the tank's sight where that costs little. -> points in the world
  path(ax, az, bx, bz, eye = null) {
    const A = toLocal(ax, az), B = toLocal(bx, bz), from = this._cell(A.u, A.v), to = this._cell(B.u, B.v), end = { x: bx, z: bz }; if (from < 0 || to < 0 || from === to) return [end];
    const cost = new Map([[from, 0]]), prev = new Map(), heap = [[0, from]], seen = new Map(), ti = to % NU, tj = (to / NU) | 0, done = new Set();
    const push = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
    const open = (c) => { if (!eye) return 0; const key = ((c / NU / 3) | 0) * 1000 + (((c % NU) / 3) | 0); let s = seen.get(key); if (s === undefined) { const p = toWorld(((c % NU) + 0.5) * STEP - BOX.u, (((c / NU) | 0) + 0.5) * STEP + BOX.v0); s = this.los(eye.x, eye.y, eye.z, p.x, this.ground(p.x, p.z) + 1.2, p.z) ? 2.6 : 0; seen.set(key, s); } return s; };
    let k = 0;
    while (heap.length && k++ < 4000) {
      const [, c] = pop(); if (c === to) break; if (done.has(c)) continue; done.add(c); const i = c % NU, j = (c / NU) | 0, g = cost.get(c);
      for (let q = 0; q < 8; q++) {
        const di = [1, -1, 0, 0, 1, 1, -1, -1][q], dj = [0, 0, 1, -1, 1, -1, 1, -1][q], x = i + di, y = j + dj; if (x < 0 || y < 0 || x >= NU || y >= NV) continue; const e = y * NU + x;
        if (this.net[e] && e !== to || q > 3 && (this.net[j * NU + x] || this.net[y * NU + i])) continue;
        const w = g + (q > 3 ? 1.41 : 1) * (1 + open(e)); if (w >= (cost.get(e) ?? Infinity)) continue; cost.set(e, w); prev.set(e, c); push([w + Math.hypot(x - ti, y - tj) * 1.6, e]);
      }
    }
    if (!prev.has(to)) return [end];
    const cells = []; for (let c = prev.get(to); c !== undefined && c !== from; c = prev.get(c)) cells.unshift(c);
    const pts = cells.map((c) => toWorld(((c % NU) + 0.5) * STEP - BOX.u, (((c / NU) | 0) + 0.5) * STEP + BOX.v0)); pts.push(end);
    // straighten it out: a man does not walk along a grid
    const out = []; let at = { x: ax, z: az }, i = 0; while (i < pts.length) { let j = Math.min(pts.length - 1, i + 9); while (j > i && !this._clear(at, pts[j])) j--; out.push(at = pts[j]); i = j + 1; } return out;
  }
  _clear(a, b) { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 1.1); for (let i = 1; i < n; i++) { const l = toLocal(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n); if (this._shut(l.u, l.v)) return false; } return true; }

  // ---------- being hit (a target for the weapons)
  hitTest(a, b) {
    this._hit = null; if (!this.on) return null; let best = 2; const h = (t) => a.y + (b.y - a.y) * t, dx0 = b.x - a.x, dz0 = b.z - a.z;
    for (const p of this.panels) { if (!p.up) continue; const t = cross(a.x, a.z, b.x, b.z, p.ax, p.az, p.bx, p.bz); if (t >= 0 && t < best && h(t) < p.top && h(t) > p.g - 1 && !through(p, a.x + dx0 * t, h(t), a.z + dz0 * t)) { best = t; this._hit = p; } }
    const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz || 1e-6;
    for (const o of this.things) {
      if (!o.up) continue; if (o.what === "barrier") { const t = cross(a.x, a.z, b.x, b.z, o.ax, o.az, o.bx, o.bz); if (t >= 0 && t < best && h(t) < o.top) { best = t; this._hit = o; } continue; }
      if (o.r < 0.4) continue; const t = Math.max(0, Math.min(1, ((o.x - a.x) * dx + (o.z - a.z) * dz) / L)), e = Math.hypot(a.x + dx * t - o.x, a.z + dz * t - o.z); if (e < o.r * 0.85 && h(t) < o.top && h(t) > o.g - 1) { const s = Math.max(0, t - Math.sqrt(o.r * o.r * 0.72 - e * e) / Math.sqrt(L)); if (s < best) { best = s; this._hit = o; } }
    }
    for (const c of this.charges) { if (!c.live) continue; const t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.z - a.z) * dz) / L)); if (t < best && Math.hypot(a.x + dx * t - c.x, a.z + dz * t - c.z) < 0.7 && Math.abs(h(t) - c.y) < 0.75) { best = t; this._hit = c; } }
    return this._hit ? new Vector3(a.x + dx * best, h(best), a.z + dz * best) : null;
  }
  onHit(p, big, v) {
    const o = this._hit, W = this.game.weapons; this._hit = null; if (!o) return { quiet: true };
    if (o.reach) { this.game.ambush?.blow(o); return { quiet: true }; }
    if (!big) { W._explode(p, false); if (o.what && Math.random() < 0.4) this.game.sound?.plink?.(p); return { quiet: true }; }
    const dir = new Vector3(v.x, 0, v.z).normalize();
    if (o.what === "barrier") this.breakBarrier(o); else if (!o.what) this.collapse(o, dir);
    this.game.soldiers._blast(p.add(dir.scale(1.2)), 4.2); this.game.ambush?.heard?.(p, 1);
  }
  onBlast(p, v, o) {
    if (!this.on) return; const r = o?.radius ? 2.6 : 3;
    for (const q of this.panels) if (q.up && Math.hypot(q.cx - p.x, q.cz - p.z) < r) this.collapse(q, new Vector3(q.cx - p.x, 0, q.cz - p.z).normalize());
    for (const c of this.charges) if (c.live && Math.hypot(c.x - p.x, c.z - p.z) < 3) this.game.ambush?.blow(c);
  }
  collapse(q, dir) {
    if (!q.up) return; q.up = false; q.h = 0.45; const W = this.game.weapons, k = q.full / 2.6;
    this.falling.push({ q, t: 0, dir: new Vector3(q.nx, 0, q.nz).scale(q.nx * dir.x + q.nz * dir.z >= 0 ? 1 : -1) });
    this.wallPose.pose(q.rub, q.rubN, Matrix.IdentityReadOnly); this._reshade(0, this.wallPose.livePos, q.rub, q.rubN);
    W.dustPuff(new Vector3(q.cx, q.g + 0.5, q.cz), 0.45 + 0.45 * k); this.game.sound?.wallFall?.(new Vector3(q.cx, q.g, q.cz), 0.5 + 0.5 * k); this._net();
    for (const u of this.game.soldiers.list) if (!u.down && Math.hypot(u.x - q.cx, u.z - q.cz) < 1.2 + 0.6 * k && q.full > 1.6) this.game.soldiers.kill(u); // it comes down on whoever is behind it
  }
  breakBarrier(o) { // a shell takes the concrete apart: the road is open there
    o.up = false; this.stuffPose.pose(o.start, o.count, Matrix.Translation(-o.x, -o.g, -o.z).multiply(Matrix.Scaling(1.2, 0.22, 1.5)).multiply(Matrix.Translation(o.x, o.g, o.z))); this._reshade(1, this.stuffPose.livePos, o.start, o.count);
    this.game.weapons.sparks(new Vector3(o.x, o.g + 0.7, o.z), new Vector3(0, 1, 0), 0.6); this.game.sound?.wallFall?.(new Vector3(o.x, o.g, o.z), 0.7); this._net();
  }
  // What a side charge leaves (Gal 1.1.2027: smoke came out of nothing, over a flat black disc): a shallow hole with a crumbled rim of
  // dug-up sand, soot thrown over the ground the way it blew, and burnt pieces of its shell in the hole and around it
  scorch(p, dir) {
    const pos = [], col = [], idx = [], R = [0, 0.3, 0.55, 0.8, 1.05, 1.5, 2.3, 3.4], UP = [0.03, 0.035, 0.07, 0.17, 0.13, 0.05, 0.03, 0.03], N = 30, a0 = Math.atan2(dir.x, dir.z), sun = sunDirection().scale(-1), sa = Math.atan2(sun.x, sun.z), rnd = (a, b) => a + Math.random() * (b - a), rough = Array.from({ length: N }, () => rnd(0.82, 1.2)), high = Array.from({ length: N }, () => rnd(0.55, 1.3));
    const put = (x, y, z, r, g, b, a) => { pos.push(x, y, z); col.push(r, g, b, a); return pos.length / 3 - 1; };
    for (let j = 0; j < R.length; j++) for (let i = 0; i <= N; i++) {
      const k = i % N, a = (k / N) * Math.PI * 2, way = Math.max(0, Math.cos(a - a0)), far = j > 4 ? 0.75 + 0.9 * way * way : 1, r = R[j] * (j > 1 ? rough[k] : 1) * far, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, lit = Math.cos(a - sa);
      const sand = j < 3 ? 0.3 + 0.1 * j - 0.16 * lit : j < 5 ? 0.78 + (j === 3 ? -0.12 : 0.14) * lit : 0.42, soot = j < 3 ? 0.97 : j === 3 ? 0.9 : j === 4 ? 0.72 : j === 5 ? 0.2 + 0.38 * way : j === 6 ? 0.28 * way * rough[(k * 7) % N] : 0;
      put(x, this.ground(x, z) + UP[j] * (j > 1 && j < 5 ? high[k] : 1), z, sand * 0.78, sand * 0.69, sand * 0.56, soot); if (j && i) { const q = pos.length / 3 - 1, w = N + 1; idx.push(q, q - 1, q - w, q - 1, q - w - 1, q - w); }
    }
    // curved pieces of the plaster shell, pale outside and burnt black inside
    for (let n = 0; n < 17; n++) {
      const inside = n < 6, a = inside ? n * 1.05 + rnd(-0.3, 0.3) : a0 + (Math.random() + Math.random() - 1) * 1.5, d = inside ? rnd(0.12, 0.5) : rnd(0.9, 3.6), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d, size = inside ? rnd(0.2, 0.34) : rnd(0.07, 0.17), y = this.ground(x, z) + (inside ? 0.04 : size * 0.2);
      const turn = Quaternion.RotationYawPitchRoll(rnd(0, 6.3), inside ? rnd(-0.5, 0.5) : rnd(-1.5, 1.5), inside ? rnd(-0.5, 0.5) : rnd(-1.5, 1.5)).toRotationMatrix(new Matrix()), at = (u, v, w) => Vector3.TransformCoordinates(new Vector3(u * size, v * size, w * size), turn).addInPlaceFromFloats(x, y, z), first = pos.length / 3, tone = rnd(0.16, inside ? 0.3 : 0.5);
      const edge = [[-0.8, 0, 0.1], [-0.55, 0.9, -0.1], [0.05, rnd(1, 1.5), -0.22], [0.5, 0.7, -0.1], [0.85, 0.05, 0.12]]; for (const back of [0, 1]) for (const [u, v, w] of edge) { const q = at(u, v, w - back * 0.2), t = back ? 0.09 : tone * (0.8 + 0.3 * v); put(q.x, q.y, q.z, t, t * 0.97, t * 0.92, 1); }
      for (let i = 1; i < 4; i++) { idx.push(first, first + i, first + i + 1, first + 5, first + 5 + i + 1, first + 5 + i); } for (let i = 0; i < 4; i++) idx.push(first + i, first + i + 1, first + i + 5, first + i + 1, first + i + 6, first + i + 5);
    }
    if (!this.scorchMat) { const m = this.scorchMat = new StandardMaterial("scorch", this.scene); m.disableLighting = true; m.emissiveColor = new Color3(1, 1, 1); m.diffuseColor = m.specularColor = Color3.Black(); m.backFaceCulling = false; m.zOffset = -1; m.needDepthPrePass = true; }
    const m = new Mesh("scorch", this.scene), v = new VertexData(); v.positions = pos; v.colors = col; v.indices = idx; v.applyToMesh(m); m.hasVertexAlpha = true; m.material = this.scorchMat; m.isPickable = false; (this.marks ||= []).push(m);
  }
  hideCharge(c) {
    if (c.rock) { // the shell bursts: what is left of it lies in the hole (scorch)
      this.wallPose.pose(c.start, c.count, Matrix.Translation(0, -60, 0)); this._reshade(0, this.wallPose.livePos, c.start, c.count); return;
    }
    this.stuffPose.pose(c.start, c.count, Matrix.Translation(0, -60, 0)); this._reshade(1, this.stuffPose.livePos, c.start, c.count); }

  // ---------- the tank against it
  _in(st, x, z, r, hw = 1.9, hl = 4) { const dx = x - st.pos.x, dz = z - st.pos.z, c = Math.cos(st.heading), s = Math.sin(st.heading); return Math.abs(dx * s + dz * c) < hl + r && Math.abs(dx * c - dz * s) < hw + r; }
  blocks(st) {
    if (!this.on) return false;
    for (const o of this.things) if (o.up && (o.r > 1 || o.what === "barrier")) { if (o.what === "barrier" ? [0.1, 0.5, 0.9].some((t) => this._in(st, o.ax + (o.bx - o.ax) * t, o.az + (o.bz - o.az) * t, 0.25)) : o.what !== "car" && this._in(st, o.x, o.z, o.r * 0.7)) return true; }
    return false;
  }
  bump(st) { // mud walls do not stop 65 tonnes, but they cost speed
    if (!this.on) return 0; let lose = 0; const f = new Vector3(Math.sin(st.heading), 0, Math.cos(st.heading)).scale(st.speed < 0 ? -1 : 1);
    for (const q of this.panels) if (q.up) for (const t of [0.1, 0.5, 0.9]) if (this._in(st, q.ax + (q.bx - q.ax) * t, q.az + (q.bz - q.az) * t, 0.15)) { this.collapse(q, f); lose = Math.max(lose, 0.18 + 0.12 * (q.full / 2.6)); break; }
    if (lose) { this.game.sound?.ram?.(0.45); this.game.weapons.shake = Math.max(this.game.weapons.shake, 0.3); this.game.ambush?.heard?.(st.pos, 0.6); }
    for (const c of this.charges) if (c.live && this._in(st, c.x, c.z, 0.2)) this.game.ambush?.blow(c);
    const car = this.things.find((o) => o.what === "car"); if (car && this._in(st, car.x, car.z, 0.9)) lose = Math.max(lose, Math.abs(st.speed) > 4 ? 0.2 : 0.05);
    return lose;
  }

  update(dt) {
    if (!this.on) return;
    for (const f of this.falling.slice()) { // it leans, breaks up and drops, all in half a second
      f.t = Math.min(1, f.t + dt / 0.5); const q = f.q, e = f.t * f.t, k = 1 - 0.84 * e;
      this.wallPose.pose(q.start, q.count, Matrix.Translation(-q.cx, -q.g + 0.35, -q.cz).multiply(Matrix.Scaling(1, k, 1)).multiply(Matrix.RotationAxis(new Vector3(f.dir.z, 0, -f.dir.x), 0.5 * e)).multiply(Matrix.Translation(q.cx, q.g - 0.35, q.cz)));
      if (f.t >= 1) { this.falling.splice(this.falling.indexOf(f), 1); this._reshade(0, this.wallPose.livePos, q.start, q.count); }
    }
    this.wallPose.commit(); this.stuffPose.commit(); if (this.shadeDirty) { this.shadeDirty = false; this.shade.updateVerticesData("position", this.shadeOut); }
  }
}
