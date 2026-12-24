// Dug-in infantry on the target range (Gal 2026-12-24): cardboard soldiers of the kind the IDF shoots at, standing in a
// position dug into the sand, under a camouflage net on poles so the player can tell from afar what it is. The sand heaped
// in front stops anything fired flat. A mortar bomb drops in from above: the figures are thrown into the air with a
// column of sand and dust, the poles go over and the net is ripped loose and comes down over the hole.
// Everything here is one mesh with one drawn texture: one draw call for both positions.
import { Mesh, VertexData, Vector3, StandardMaterial, DynamicTexture, Texture, Color3, Matrix } from "@babylonjs/core";
import { DUGOUTS, DUG } from "./berms.js";
import { Posed, Chunk, Patch } from "./debris.js";

const NX = 11, NZ = 8, NW = 9.2, ND = 6.6; // net: grid points and size, m
const FW = 0.62, FH = 1.75;                // a cardboard soldier
// where things are in the drawn texture (u0, v0, u1, v1; v runs up)
const UV = { net: [0, 0, 0.5, 1], men: [[0.5, 0, 0.6875, 1], [0.6875, 0, 0.875, 1]], wood: [0.89, 0.52, 0.99, 0.98], card: [0.89, 0.02, 0.99, 0.48] };

class Builder {
  constructor() { this.p = []; this.u = []; this.c = []; this.i = []; }
  get n() { return this.p.length / 3; }
  quad(a, b, c, d, uv, tone = 1) { // a b c d round the edge, a = bottom left
    const k = this.n; for (const q of [a, b, c, d]) this.p.push(q.x, q.y, q.z);
    this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    for (let j = 0; j < 4; j++) this.c.push(tone, tone, tone, 1);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  bar(a, b, t, uv, tone = 1) { // a thin four-sided stick from a to b
    const s = b.subtract(a), x = Vector3.Cross(s, Math.abs(s.y) > 0.9 * s.length() ? Vector3.Right() : Vector3.Up()).normalize().scale(t / 2), y = Vector3.Cross(s, x).normalize().scale(t / 2);
    const e = [x.add(y), x.subtract(y), x.add(y).scale(-1), y.subtract(x)];
    for (let k = 0; k < 4; k++) { const m = e[k], n = e[(k + 1) % 4]; this.quad(a.add(m), a.add(n), b.add(n), b.add(m), uv, tone * (0.8 + 0.1 * k)); }
  }
}

export class Dugouts {
  constructor(scene, terrain, game) {
    this.game = game; this.terrain = terrain;
    const b = new Builder();
    this.posts = DUGOUTS.map((d, k) => this._build(b, d, k));
    const mesh = this.mesh = new Mesh("dugouts", scene), vd = new VertexData();
    vd.positions = b.p; vd.uvs = b.u; vd.colors = b.c; vd.indices = b.i; vd.normals = []; VertexData.ComputeNormals(b.p, b.i, vd.normals);
    vd.applyToMesh(mesh, true); mesh.isPickable = false;
    const mat = new StandardMaterial("dugoutMat", scene);
    mat.diffuseTexture = drawAtlas(scene); mat.diffuseTexture.hasAlpha = true; mat.useAlphaFromDiffuseTexture = true; mat.transparencyMode = 1; mat.alphaCutOff = 0.4;
    mat.specularColor = new Color3(0, 0, 0); mat.backFaceCulling = false; mat.twoSidedLighting = true; mat.emissiveColor = new Color3(0.2, 0.18, 0.14);
    mesh.material = mat;
    this.posed = new Posed(mesh);
    for (const p of this.posts) this._net(p);
    this.posed.commit();
  }

  _build(b, d, k) {
    const T = this.terrain, y0 = T.groundAt(d.x, d.z), at = (x, y, z) => new Vector3(d.x + x, y0 + y, d.z + z);
    const post = { x: d.x, y: y0, z: d.z, k, patch: new Patch(T, d.x, d.z, 24), men: [], poles: [], hit: false, label: "dugout" };
    // the men, shoulder to shoulder along the front of the hole: chest and head show over the heap
    [-2.35, -0.85, 0.75, 2.2].forEach((x, i) => {
      const z = -0.75 + 0.22 * Math.abs(x) + (i % 2) * 0.25, yaw = (i - 1.5) * -0.12 + (k ? 0.08 : -0.08), lean = [0.05, -0.04, 0.02, -0.06][i], s = b.n;
      const rx = Math.cos(yaw) * FW * 0.5, rz = Math.sin(yaw) * FW * 0.5, y = 0.12;
      const q = (sx, h) => at(x + sx * rx + lean * h, y + h, z + sx * rz);
      // printed side toward the ramps (they look along +Z, so left on screen is +X); plain board behind
      b.quad(q(1, 0), q(-1, 0), q(-1, FH), q(1, FH), UV.men[(i + k) % 2], 0.95 + 0.05 * (i % 2));
      b.bar(at(x, 0, z + 0.05), at(x + lean * 1.2, 1.3, z + 0.05), 0.05, UV.wood); // the stake it is stapled to
      post.men.push({ start: s, count: b.n - s, up: true, shot: 0, shake: 0, x: d.x + x, z: d.z + z });
    });
    // poles for the net: tall in front so the men show under it, lower behind; and pegs with cords
    post.pins = [];
    for (const [i, j, h] of [[1, 0, 2.95], [5, 0, 3.1], [9, 0, 2.9], [1, 6, 2.2], [5, 6, 2.4], [9, 6, 2.25]]) {
      const x = (i / (NX - 1) - 0.5) * NW, z = (j / (NZ - 1) - 0.5) * ND, s = b.n, g = T.heightAt(d.x + x, d.z + z) - y0;
      b.bar(at(x, g - 0.1, z), at(x, h, z), 0.07, UV.wood);
      post.poles.push({ start: s, count: b.n - s, up: true }); post.pins.push([i, j, h]);
    }
    post.net = { start: b.n, count: NX * NZ };
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      b.p.push(d.x, y0, d.z); b.u.push(UV.net[0] + 0.004 + (UV.net[2] - 0.008) * (i / (NX - 1)), 0.004 + 0.992 * (j / (NZ - 1))); b.c.push(1, 1, 1, 1);
    }
    for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = post.net.start + j * NX + i; b.i.push(a, a + 1, a + NX + 1, a, a + NX + 1, a + NX); }
    return post;
  }

  // the net is a real hanging cloth: points joined by cords, held up by the poles, its rim pegged out low
  _net(post) {
    const c = post.cloth = { p: new Float32Array(NX * NZ * 3), o: null, pin: new Uint8Array(NX * NZ), awake: 0 }, P = c.p;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i, rim = i === 0 || i === NX - 1 || j === 0 || j === NZ - 1;
      P[k * 3] = post.x + (i / (NX - 1) - 0.5) * NW; P[k * 3 + 2] = post.z + (j / (NZ - 1) - 0.5) * ND;
      P[k * 3 + 1] = post.y + (rim ? (j === 0 ? 2.3 : 1.1) : 2.4);
      // pulled out and down at the sides and back; the front edge is only tied up at the poles
      if (rim && (j === NZ - 1 || ((i === 0 || i === NX - 1) && j > 0)) && (i + j) % 2 === 0) c.pin[k] = 1;
    }
    for (const [i, j, h] of post.pins) { const k = j * NX + i; c.pin[k] = 2; P[k * 3 + 1] = post.y + h; }
    c.o = Float32Array.from(P); c.sx = (NW / (NX - 1)) * 1.008; c.sz = (ND / (NZ - 1)) * 1.008;
    for (let n = 0; n < 160; n++) this._clothStep(post, 1 / 60, 0.9);
    c.o.set(P); this._clothPose(post);
  }
  _clothStep(post, dt, keep = 0.985) {
    const c = post.cloth, P = c.p, O = c.o, g = 9.81 * dt * dt;
    for (let k = 0; k < NX * NZ; k++) {
      if (c.pin[k]) continue;
      const a = k * 3;
      for (let d = 0; d < 3; d++) { const v = (P[a + d] - O[a + d]) * keep; O[a + d] = P[a + d]; P[a + d] += v; }
      P[a + 1] -= g;
    }
    const pull = (a, b, L) => {
      const x = P[b * 3] - P[a * 3], y = P[b * 3 + 1] - P[a * 3 + 1], z = P[b * 3 + 2] - P[a * 3 + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6;
      if (l <= L) return; // cords pull, they don't push
      const wa = c.pin[a] ? 0 : 1, wb = c.pin[b] ? 0 : 1; if (!(wa + wb)) return;
      const f = (l - L) / l / (wa + wb);
      P[a * 3] += x * f * wa; P[a * 3 + 1] += y * f * wa; P[a * 3 + 2] += z * f * wa; P[b * 3] -= x * f * wb; P[b * 3 + 1] -= y * f * wb; P[b * 3 + 2] -= z * f * wb;
    };
    for (let n = 0; n < 4; n++) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i; if (i < NX - 1) pull(k, k + 1, c.sx); if (j < NZ - 1) pull(k, k + NX, c.sz);
    }
    let move = 0;
    if (c.awake) for (let k = 0; k < NX * NZ; k++) {
      const a = k * 3, y = post.patch.at(P[a], P[a + 2]) + 0.05;
      if (P[a + 1] < y) { P[a + 1] = y; O[a] += (P[a] - O[a]) * 0.7; O[a + 2] += (P[a + 2] - O[a + 2]) * 0.7; O[a + 1] = y; }
      move = Math.max(move, Math.abs(P[a] - O[a]) + Math.abs(P[a + 1] - O[a + 1]) + Math.abs(P[a + 2] - O[a + 2]));
    }
    return move;
  }
  _clothPose(post) {
    const { start } = post.net, P = post.cloth.p, L = this.posed.livePos, N = this.posed.liveNor;
    L.set(P, start * 3);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = (j * NX + Math.max(0, i - 1)) * 3, b = (j * NX + Math.min(NX - 1, i + 1)) * 3, c = (Math.max(0, j - 1) * NX + i) * 3, d = (Math.min(NZ - 1, j + 1) * NX + i) * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2];
      let x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux; const l = (Math.hypot(x, y, z) || 1) * (y < 0 ? -1 : 1), k = (start + j * NX + i) * 3;
      N[k] = x / l; N[k + 1] = y / l; N[k + 2] = z / l;
    }
    this.posed.dirty = true;
  }

  // a round from a to b: does it go through one of the cardboard men? (it doesn't stop there)
  hitTest(a, b) {
    let best = null, bt = 1;
    for (const post of this.posts) {
      if (Math.min(a.z, b.z) > post.z + 3 || Math.max(a.z, b.z) < post.z - 3) continue;
      for (const m of post.men) {
        if (!m.up || Math.abs(b.z - a.z) < 1e-6) continue;
        const t = (m.z - a.z) / (b.z - a.z); if (t < 0 || t > bt) continue;
        const x = a.x + (b.x - a.x) * t - m.x, y = a.y + (b.y - a.y) * t - post.y - 0.12;
        if (y < 0 || y > FH || Math.abs(x) > (y > FH * 0.82 ? 0.14 : 0.27)) continue; // head, then shoulders
        const p = new Vector3(m.x + x, post.y + 0.12 + y, m.z); if (p.y < this.terrain.heightAt(p.x, p.z)) continue;
        bt = t; best = { post, m, p };
      }
    }
    return best;
  }
  shot(h, big, v) {
    const { m, post } = h; m.shake = 1; m.shot += big ? 9 : 1;
    this.game.sound?.cardboard?.(h.p, big ? 1 : 0.5);
    if (m.shot >= 4) this._throw(post, m, new Vector3(v.x, 0, v.z).normalize().scale(big ? 7 : 1.6).add(new Vector3(0, big ? 3 : 0.8, 0)), big ? 5 : 1.5);
    if (post.men.every((q) => !q.up)) post.hit = true;
  }
  _throw(post, m, v, spin) {
    if (!m.up) return;
    const b = this.posed.box(m.start, m.count); m.up = false;
    m.chunk = new Chunk(b.c, b.h, { drag: 0.035, bounce: 0.15, grip: 0.8, flutter: 30 }); // light board: the air slows and flips it
    m.chunk.v.copyFrom(v); m.chunk.w.set((Math.random() - 0.5) * 2 * spin, (Math.random() - 0.5) * spin, (Math.random() - 0.5) * 2 * spin);
  }

  // a bomb bursts at p. Inside the position it throws everything up; anything else is stopped by the heap of sand
  blast(p, mortar) {
    let done = null;
    for (const post of this.posts) {
      const d = Math.hypot((p.x - post.x) / (DUG.a + 1.6), (p.z - post.z) / (DUG.b + 1.9));
      if (!mortar || d > 1) { if (Math.hypot(p.x - post.x, p.z - post.z) < 9) for (const m of post.men) m.shake = 1; continue; }
      if (!post.hit) done = post; post.hit = true;
      const S = this.game.sound; S?.cardboard?.(p, 1); S?.netTear?.(p);
      this.game.weapons?.sandHeave(new Vector3(post.x, post.y, post.z), 0.55);
      for (const m of post.men) {
        const x = m.x - p.x, z = m.z - p.z, l = Math.hypot(x, z) || 1, k = 1.15 - 0.09 * l;
        if (m.up) this._throw(post, m, new Vector3((x / l) * (1.5 + Math.random() * 2.5), (10 + Math.random() * 5) * k, (z / l) * (1.5 + Math.random() * 2.5)), 9);
        else if (m.chunk) { m.chunk.still = false; m.chunk.rest = 0; m.chunk.v.y += 6; m.chunk.w.x += 5; }
      }
      for (const q of post.poles) {
        const b = this.posed.box(q.start, q.count), x = b.c.x - p.x, z = b.c.z - p.z, l = Math.hypot(x, z) || 1;
        if (!q.chunk) q.chunk = new Chunk(b.c, b.h, { bounce: 0.2 }); q.up = false;
        q.chunk.still = false; q.chunk.rest = 0; q.chunk.v.set((x / l) * 2.5, 3 + Math.random() * 4, (z / l) * 2.5); q.chunk.w.set((z / l) * 3, Math.random() - 0.5, (-x / l) * 3);
      }
      const c = post.cloth; c.pin.fill(0); c.awake = 9; c.idle = 0;
      for (let k = 0; k < NX * NZ; k++) {
        const a = k * 3, x = c.p[a] - p.x, z = c.p[a + 2] - p.z, l = Math.hypot(x, z), f = Math.max(0, 1 - l / 6) / 60;
        c.o[a] = c.p[a] - (x / (l + 0.5)) * 3 * f; c.o[a + 1] = c.p[a + 1] - (11 + Math.random() * 4) * f; c.o[a + 2] = c.p[a + 2] - (z / (l + 0.5)) * 3 * f;
      }
    }
    return done;
  }

  // the tank drives through: figures and poles go down in front of it
  bump(st) {
    const c = Math.cos(st.heading), s = Math.sin(st.heading), under = (x, z) => { const dx = x - st.pos.x, dz = z - st.pos.z; return Math.abs(dx * c - dz * s) < 2 && Math.abs(dx * s + dz * c) < 5; };
    const push = new Vector3(s, 0, c).scale(st.speed);
    for (const post of this.posts) {
      if (Math.hypot(st.pos.x - post.x, st.pos.z - post.z) > 14) continue;
      for (const m of post.men) if (m.up && under(m.x, m.z)) { this._throw(post, m, push.scale(0.8), 2); this.game.sound?.cardboard?.(st.pos, 0.6); if (post.men.every((q) => !q.up)) post.hit = true; }
      post.poles.forEach((q, i) => {
        if (!q.up) return; const b = this.posed.box(q.start, q.count); if (!under(b.c.x, b.c.z)) return;
        q.up = false; q.chunk = new Chunk(b.c, b.h); q.chunk.v.copyFrom(push.scale(0.7)); q.chunk.w.set(c * 1.5, 0, -s * 1.5);
        const [pi, pj] = post.pins[i], cl = post.cloth; cl.pin[pj * NX + pi] = 0; if (!cl.awake) cl.o.set(cl.p); cl.awake = 6; cl.idle = 0;
      });
    }
  }

  update(dt) {
    this.t = (this.t || 0) + dt;
    for (const post of this.posts) {
      for (const m of post.men) {
        if (m.chunk) { if (!m.chunk.still) { if (m.chunk.step(dt, post.patch.at) > 2.5 && !m.thud) { m.thud = true; this.game.sound?.cardboard?.(m.chunk.p, 0.35); } this.posed.pose(m.start, m.count, m.chunk.matrix()); } continue; }
        if (m.shake <= 0) continue;
        m.shake = Math.max(0, m.shake - dt * 1.6); // rattled by a near miss
        const a = Math.sin(this.t * 38 + m.x) * 0.12 * m.shake;
        this.posed.pose(m.start, m.count, Matrix.Translation(-m.x, -post.y, -m.z).multiply(Matrix.RotationX(a)).multiply(Matrix.Translation(m.x, post.y, m.z)));
      }
      for (const q of post.poles) if (q.chunk && !q.chunk.still) { q.chunk.step(dt, post.patch.at); this.posed.pose(q.start, q.count, q.chunk.matrix()); }
      const c = post.cloth;
      if (c.awake > 0) {
        c.awake = Math.max(0, c.awake - dt); c.acc = Math.min(0.05, (c.acc || 0) + dt);
        while (c.acc >= 1 / 60) { c.acc -= 1 / 60; c.idle = this._clothStep(post, 1 / 60) < 0.004 ? (c.idle || 0) + 1 : 0; }
        if (c.idle > 20) c.awake = 0;
        this._clothPose(post);
      }
    }
    return this.posed.commit();
  }
  // still falling or fluttering: its shadow has to follow
  get busy() { return this.posts.some((p) => p.cloth.awake > 0 || p.men.some((m) => m.chunk && !m.chunk.still)); }
  dispose() { this.mesh.dispose(false, true); }
}

// ---------- the one texture: net, two printed soldiers, wood, bare board
function drawAtlas(scene) {
  const W = 1024, H = 512, t = new DynamicTexture("dugoutTex", { width: W, height: H }, scene, true, Texture.TRILINEAR_SAMPLINGMODE), c = t.getContext();
  let seed = 9; const r = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
  c.clearRect(0, 0, W, H);
  // desert camouflage net: a string mesh with torn strips of cloth tied all over it, sand, tan and dull olive
  c.save(); c.beginPath(); c.rect(0, 0, 508, H); c.clip();
  c.strokeStyle = "#85775a"; c.lineWidth = 1.6; for (let k = -512; k < 1024; k += 15) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + 512, 512); c.moveTo(k + 512, 0); c.lineTo(k, 512); c.stroke(); }
  const cloth = ["#c9b48a", "#b8a176", "#a3925f", "#8b8455", "#d6c39b", "#988a5f"];
  for (let i = 0; i < 1500; i++) {
    const x = r(0, 508), y = r(0, 512), patch = Math.sin(x * 0.021 + 1) + Math.sin(y * 0.027 + x * 0.009);
    c.fillStyle = cloth[Math.max(0, Math.min(5, Math.floor(2.6 + patch * 1.3 + r(-1, 1))))];
    c.save(); c.translate(x, y); c.rotate(r(0, 6.3)); c.beginPath(); c.moveTo(-11, -3); c.quadraticCurveTo(-4, -9, 3, -4); c.quadraticCurveTo(10, -7, 13, 0); c.quadraticCurveTo(6, 3, 4, 7); c.quadraticCurveTo(-3, 3, -11, -3); c.fill(); c.restore();
  }
  c.restore();
  soldier(c, 512, 192, H, r, 0); soldier(c, 704, 192, H, r, 1);
  // stakes and poles: grey, dried-out wood
  c.fillStyle = "#8d7a58"; c.fillRect(900, 0, 124, 250); for (let i = 0; i < 60; i++) { c.fillStyle = r() < 0.5 ? "rgba(70,55,35,.25)" : "rgba(225,210,180,.25)"; c.fillRect(r(900, 1020), 0, r(1, 4), 250); }
  c.fillStyle = "#b08d5c"; c.fillRect(900, 256, 124, 256);
  t.update(); return t;
}

// A printed cardboard infantryman, cut round his outline: helmet, webbing, rifle held across the chest. Sun-bleached,
// dusty from the bottom up, with a few old bullet holes.
function soldier(c, x0, w, H, r, kind) {
  c.save(); c.translate(x0, 0); c.beginPath(); c.rect(2, 0, w - 4, H); c.clip();
  const m = w / 2, body = new Path2D();
  // outline: head and helmet, shoulders, arms, straight down to the foot of the board
  body.moveTo(m - 30, 62); body.bezierCurveTo(m - 34, 14, m + 34, 14, m + 30, 62); body.lineTo(m + 26, 86); body.lineTo(m + 20, 104);
  body.bezierCurveTo(m + 62, 112, m + 80, 128, m + 84, 176); body.lineTo(m + 80, 268); body.lineTo(m + 62, 300); body.lineTo(m + 58, H); body.lineTo(m - 58, H); body.lineTo(m - 62, 300);
  body.lineTo(m - 80, 268); body.lineTo(m - 84, 176); body.bezierCurveTo(m - 80, 128, m - 62, 112, m - 20, 104); body.lineTo(m - 26, 86); body.closePath();
  c.fillStyle = "#b99a68"; c.fill(body); c.save(); c.clip(body);
  const olive = kind ? "#7d8159" : "#727a52", dark = "#535a3a";
  c.fillStyle = olive; c.fillRect(0, 100, w, H); // uniform
  c.fillStyle = "#a57c58"; c.fillRect(m - 20, 58, 40, 50); // face and neck
  c.fillStyle = "#3b2f22"; c.fillRect(m - 14, 68, 9, 4); c.fillRect(m + 5, 68, 9, 4); c.fillRect(m - 7, 90, 14, 3); c.fillStyle = "rgba(60,35,20,.35)"; c.fillRect(m - 20, 58, 40, 7); c.fillRect(m + 8, 62, 12, 40);
  c.fillStyle = dark; c.beginPath(); c.ellipse(m, 48, 32, 30, 0, Math.PI, 0); c.fill(); c.fillRect(m - 33, 46, 66, 9); // helmet
  c.fillStyle = "rgba(120,125,90,.6)"; c.beginPath(); c.ellipse(m - 9, 34, 13, 8, -0.4, 0, 7); c.fill();
  c.strokeStyle = "#2b2c1e"; c.lineWidth = 9; c.beginPath(); c.moveTo(m - 36, 108); c.lineTo(m - 30, 268); c.moveTo(m + 36, 108); c.lineTo(m + 30, 268); c.stroke(); // webbing
  c.fillStyle = "#3c402b"; for (const [x, y, a, b] of [[-46, 196, 28, 42], [-14, 200, 28, 40], [18, 196, 28, 42]]) { c.fillRect(m + x, y, a, b); }
  c.fillStyle = "#2b2c1e"; c.fillRect(m - 62, 268, 124, 12);
  c.strokeStyle = "rgba(25,28,16,.55)"; c.lineWidth = 4; c.beginPath(); c.moveTo(m - 60, 150); c.lineTo(m - 64, 262); c.moveTo(m + 60, 150); c.lineTo(m + 64, 262); c.moveTo(m, 282); c.lineTo(m, H); c.stroke(); // sleeves, trousers
  c.save(); c.translate(m, 178); c.rotate(kind ? 0.5 : -0.5); // rifle across the chest
  c.fillStyle = "#17160f"; c.fillRect(-78, -6, 150, 9); c.fillRect(-30, -10, 58, 17); c.fillRect(-4, 4, 13, 34); c.fillRect(-82, -9, 34, 18); c.restore();
  c.fillStyle = "#a57c58"; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(m + s * 27, 178 + s * (kind ? 15 : -15), 12, 10, 0, 0, 7); c.fill(); }
  c.fillStyle = "rgba(226,212,180,.26)"; c.fillRect(0, 0, w, H); // bleached by the sun
  const g = c.createLinearGradient(0, 200, 0, H); g.addColorStop(0, "rgba(219,204,172,0)"); g.addColorStop(1, "rgba(219,204,172,.75)"); c.fillStyle = g; c.fillRect(0, 200, w, H - 200);
  for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(224,210,180,${r(0.05, 0.2).toFixed(2)})`; c.beginPath(); c.ellipse(r(0, w), r(0, H), r(3, 16), r(2, 8), r(0, 3), 0, 7); c.fill(); }
  c.restore();
  c.strokeStyle = "#c4a878"; c.lineWidth = 5; c.stroke(body); // the raw cut edge of the board
  c.globalCompositeOperation = "destination-out"; for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(m + r(-46, 46), r(120, 300), r(2.2, 3.4), 0, 7); c.fill(); }
  c.restore();
}
