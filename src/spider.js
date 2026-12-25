// Giant camel spider (Solifugae): the enemy. About 15 m from jaw tip to tail, twice the tank.
//
// Real-animal references (Gal's photos + the animated Sketchfab "CamelSpider" model in Gal's screen recording,
// used as a visual reference only):
// - Ten "legs" are visible but only six walk: legs II-IV. The front pair (leg I) is thin and held up as feelers,
//   and the pedipalps in front of them are long, thick, leg-like arms with pale sticky pads at the tips.
//   It reaches out, grabs with the pedipalps, then works the two huge jaws (chelicerae) like scissors.
// - Jaws: two swollen pale bases with dark stripes, each ending in a red-brown to black pincer with teeth.
//   The lower finger opens downward; the two jaws saw forward and back alternately when it bites.
// - Head plate (propeltidium) orange-tan and hairy, with two shiny black eyes on a small bump on top.
// - Abdomen grey-brown, soft, in ring segments, paler on the sides and belly. Legs pale sand with darker joints,
//   long sparse bristles everywhere.
// - Moves in fast straight bursts (one of the fastest arthropods for its size), stops dead, feels around, runs again.
//   Threat pose: rears up, lifts the pedipalps high and opens the jaws.
//
// Built here in code (no model file) so the walk can plant every foot on the sand in real time,
// and so it stays light on phones: every part is a bone of ONE mesh (one draw call), coloured by vertex colours.
import { inYard, inCompound, YARD } from "./berms.js";
const COMPOUND_C = { x: (YARD.x0 + YARD.x1) / 2, z: (YARD.z0 + YARD.z1) / 2 };
import {
  Vector3, Color3, Color4, Matrix, Quaternion, Mesh, VertexData, StandardMaterial, TransformNode,
  ParticleSystem, Texture, MeshBuilder, DynamicTexture, Skeleton, Bone,
} from "@babylonjs/core";
import { Q } from "./quality.js";
import { Weave, Nerve, turned } from "./evade.js";

const S = 15 / 16; // the whole animal scaled so jaw tip to tail is ~15 m

// The tank as a solid box (hull + turret): nothing of the spider may pass through it (Gal 2026-12-21).
const TANK_HW = 1.95, TANK_HL = 4.9, TANK_TOP = 3.0; // half width, half length (m), top above the tank's base
function outOfTank(p, state, margin, minHeight = -1) {
  const th = state.heading, c = Math.cos(th), s = Math.sin(th);
  const dx = p.x - state.pos.x, dz = p.z - state.pos.z;
  const lx = dx * c - dz * s, lz = dx * s + dz * c; // into the tank's own frame (x = side, z = forward)
  const hw = TANK_HW + margin, hl = TANK_HL + margin;
  if (Math.abs(lx) >= hw || Math.abs(lz) >= hl) return false;
  if (minHeight >= 0 && p.y > state.y + TANK_TOP + margin) return false; // above the roof is fine
  const px = hw - Math.abs(lx), pz = hl - Math.abs(lz); // shortest way out
  let nx = lx, nz = lz;
  if (px < pz) nx = Math.sign(lx || 1) * hw; else nz = Math.sign(lz || 1) * hl;
  p.x = state.pos.x + nx * c + nz * s; p.z = state.pos.z - nx * s + nz * c;
  return true;
}
// is there a white smoke cloud between these two points? (also used by the brood)
export function smokeBetween(w, from, to) {
  if (!w?.smokeClouds?.length) return false;
  const now = performance.now() / 1000;
  w.smokeClouds = w.smokeClouds.filter((c) => now - c.born < 42);
  const dx = to.x - from.x, dz = to.z - from.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
  for (const c of w.smokeClouds) {
    const a = now - c.born;
    const r = a < 3 ? 14 * a / 3 : a < 25 ? 14 : 14 * (1 - (a - 25) / 17); // grows, hangs, then scatters
    if (r <= 1) continue;
    const cx = c.p.x + 1.6 * 0.35 * a, cz = c.p.z + 0.55 * 0.35 * a; // drifts with the breeze
    const t = clamp((cx - from.x) * ux + (cz - from.z) * uz, 0, L);
    const px = from.x + ux * t - cx, pz = from.z + uz * t - cz;
    if (px * px + pz * pz < r * r * 0.7) return true;
  }
  return false;
}
const BURIED = 6.5; // m the body lies under the sand before it bursts out
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function hash(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }

// colours (sRGB-ish, from the photos)
const SAND = [0.86, 0.72, 0.50], SAND_LIGHT = [0.95, 0.85, 0.66], JOINT = [0.62, 0.47, 0.30];
const HEAD = [0.80, 0.57, 0.32], HEAD_DARK = [0.55, 0.36, 0.20];
const ABD_TOP = [0.40, 0.36, 0.33], ABD_GROOVE = [0.24, 0.21, 0.19], ABD_SIDE = [0.78, 0.68, 0.52];
const FANG = [0.45, 0.13, 0.07], FANG_TIP = [0.08, 0.04, 0.03], PAD = [0.95, 0.66, 0.25];
const HAIR = [0.93, 0.84, 0.66];

// ---------------------------------------------------------------- small geometry builder
class Geo {
  constructor() { this.p = []; this.c = []; this.i = []; }
  v(x, y, z, col) { this.p.push(x, y, z); this.c.push(col[0], col[1], col[2], 1); return this.p.length / 3 - 1; }
  // a surface from a (u, v) function; u wraps around
  grid(nu, nv, f) {
    const base = this.p.length / 3, row = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [x, y, z, col] = f(i / nu, j / nv); this.v(x, y, z, col); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * row + i, b = a + 1, c = a + row, d = c + 1;
      this.i.push(a, c, b, b, c, d);
    }
  }
  // ellipsoid around c with radii r; deform(u, v, n) may return [scale, colour]
  ellipsoid(c, r, nu, nv, paint) {
    this.grid(nu, nv, (u, v) => {
      const th = u * Math.PI * 2, ph = v * Math.PI;
      const n = new Vector3(Math.cos(th) * Math.sin(ph), Math.sin(th) * Math.sin(ph), -Math.cos(ph));
      const [k, col] = paint(u, v, n);
      return [c.x + n.x * r.x * k, c.y + n.y * r.y * k, c.z + n.z * r.z * k, col];
    });
  }
  // tube along a path P(t) (t 0..1), radius R(t); side = a fixed direction across the path
  tube(P, R, col, nu, nv, side = new Vector3(1, 0, 0)) {
    this.grid(nu, nv, (u, t) => {
      const p = P(t), q = P(Math.min(1, t + 0.01)), o = P(Math.max(0, t - 0.01));
      const tan = q.subtract(o).normalize();
      const nrm = Vector3.Cross(tan, side).normalize(), bi = Vector3.Cross(nrm, tan);
      const th = u * Math.PI * 2, r = R(t);
      const d = bi.scale(Math.cos(th)).add(nrm.scale(Math.sin(th)));
      return [p.x + d.x * r, p.y + d.y * r, p.z + d.z * r, col(t, u)];
    });
  }
  // one bristle: a thin three-sided spike
  hair(b, d, len, w, col = HAIR) {
    const a = Math.abs(d.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
    const x = Vector3.Cross(d, a).normalize(), y = Vector3.Cross(d, x);
    const base = this.p.length / 3;
    for (let k = 0; k < 3; k++) { const t = (k / 3) * Math.PI * 2; const o = x.scale(Math.cos(t) * w).add(y.scale(Math.sin(t) * w)); this.v(b.x + o.x, b.y + o.y, b.z + o.z, col); }
    const tip = b.add(d.scale(len)); this.v(tip.x, tip.y, tip.z, col);
    this.i.push(base, base + 1, base + 3, base + 1, base + 2, base + 3, base + 2, base, base + 3);
  }
  normals() { const n = []; VertexData.ComputeNormals(this.p, this.i, n); return n; }
}

// a leg segment lying along +Z from 0 to len: tapered, slightly swollen, rounded ends, bristles pointing outward-forward
function limbGeo(len, r0, r1, colA, colB, hairs, hairLen, seed) {
  const g = new Geo();
  const R = (t) => lerp(r0, r1, t) * (1 + 0.12 * Math.sin(Math.PI * t)) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 12)), 0.5);
  const z0 = -r0 * 0.6, L = len - z0 + r1 * 0.3;
  g.tube((t) => new Vector3(0, 0, z0 + t * L), R,
    (t) => { const j = Math.min(1, Math.min(t, 1 - t) * 9); return mix3(JOINT, mix3(colA, colB, t), j); }, 10, 14, new Vector3(1, 0, 0));
  for (let k = 0; k < hairs; k++) {
    const t = 0.08 + 0.88 * hash(seed, k, 1), th = hash(seed, k, 2) * Math.PI * 2;
    const out = new Vector3(Math.cos(th), Math.sin(th), 0);
    const b = new Vector3(out.x * R(t) * 0.9, out.y * R(t) * 0.9, z0 + t * L);
    const d = out.scale(0.75).add(new Vector3(0, 0, 0.65)).normalize();
    g.hair(b, d, hairLen * (0.4 + 0.8 * hash(seed, k, 3)), Math.max(0.012, r1 * 0.045), mix3(colA, HAIR, 0.6));
  }
  return g;
}

// ---------------------------------------------------------------- the legs
// lengths in metres (before S), from a solifuge's proportions: leg IV longest, leg I thin feeler, pedipalps thick
const LEGS = [
  { name: "palp", root: [1.0, -0.25, 3.5], seg: [4.6, 4.0, 3.2], r: [0.44, 0.34, 0.3], walk: false, pad: true },
  { name: "leg1", root: [1.45, 0.0, 2.6], seg: [3.6, 3.4, 2.8], r: [0.24, 0.18, 0.13], walk: false },
  { name: "leg2", root: [1.55, -0.2, 1.3], seg: [4.4, 4.0, 3.2], r: [0.34, 0.26, 0.18], walk: true, rest: [7.2, 4.8] },
  { name: "leg3", root: [1.5, -0.25, 0.3], seg: [4.8, 4.4, 3.4], r: [0.36, 0.27, 0.19], walk: true, rest: [8.4, -0.4] },
  { name: "leg4", root: [1.3, -0.3, -0.8], seg: [5.8, 5.4, 4.2], r: [0.38, 0.29, 0.2], walk: true, rest: [7.6, -7.4] },
];

function ik2(root, target, a, b, pole) {
  const d = target.subtract(root);
  let L = d.length();
  const dir = L > 1e-4 ? d.scale(1 / L) : new Vector3(0, -1, 0);
  L = clamp(L, Math.abs(a - b) + 0.05, (a + b) * 0.995);
  const cosA = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  let bend = pole.subtract(dir.scale(Vector3.Dot(pole, dir)));
  if (bend.lengthSquared() < 1e-6) bend = new Vector3(0, 1, 0);
  bend.normalize();
  const knee = root.add(dir.scale(a * cosA)).add(bend.scale(a * sinA));
  return { knee, end: root.add(dir.scale(L)) };
}

const _x = new Vector3(), _y = new Vector3();
function placeSeg(mesh, from, to, up) {
  const z = to.subtract(from).normalize();
  const y = up.subtract(z.scale(Vector3.Dot(up, z)));
  if (y.lengthSquared() < 1e-6) y.set(0, 1, 0);
  y.normalize();
  Vector3.CrossToRef(y, z, _x);
  mesh.position.copyFrom(from);
  mesh.rotationQuaternion = Quaternion.RotationQuaternionFromAxis(_x, y, z, mesh.rotationQuaternion || new Quaternion());
}

// ---------------------------------------------------------------- the spider
export class CamelSpider {
  constructor(scene, terrain, game) {
    this.scene = scene; this.terrain = terrain; this.game = game;
    const mat = new StandardMaterial("spiderMat", scene);
    mat.diffuseColor = new Color3(1, 1, 1);
    mat.specularColor = new Color3(0.12, 0.11, 0.1); mat.specularPower = 24;
    mat.backFaceCulling = false;
    this.mat = mat;
    this.flash = 0; this.knock = new Vector3(); // hit feedback (Gal): white flash on any hit, a small shove back from a shell
    const eyeMat = new StandardMaterial("spiderEye", scene);
    eyeMat.diffuseColor = new Color3(0.02, 0.02, 0.025); eyeMat.specularColor = new Color3(1, 1, 1); eyeMat.specularPower = 180;

    this.root = new TransformNode("spider", scene);
    this.root.rotationQuaternion = new Quaternion();
    // every part is a node; at the end all parts become bones of one skinned mesh
    this.parts = [];
    const part = (geo, name, parent = null) => { const n = new TransformNode(name, scene); if (parent) n.parent = parent; this.parts.push({ geo, node: n }); return n; };
    const add = (n, parent = this.root) => { n.parent = parent; return n; };

    // --- body: thorax + head plate, one mesh
    const body = new Geo();
    body.ellipsoid(new Vector3(0, -0.1, 0.2).scale(S), new Vector3(1.55, 1.0, 1.6).scale(S), 16, 12, (u, v, n) => [1, mix3(HEAD_DARK, HEAD, 0.4 + 0.4 * n.y)]);
    body.ellipsoid(new Vector3(0, 0.1, 2.2).scale(S), new Vector3(1.8, 1.3, 1.55).scale(S), 22, 16, (u, v, n) => {
      const mott = hash(Math.floor(u * 22), Math.floor(v * 16), 7);
      return [1 + 0.03 * mott, mix3(HEAD_DARK, HEAD, clamp(0.5 + 0.5 * n.y + 0.25 * (mott - 0.5), 0, 1))];
    });
    // eye bump
    body.ellipsoid(new Vector3(0, 1.32, 3.25).scale(S), new Vector3(0.55, 0.32, 0.45).scale(S), 10, 8, () => [1, HEAD_DARK]);
    // bristles over the head plate and thorax
    for (let k = 0; k < 140; k++) {
      const th = hash(k, 1, 9) * Math.PI * 2, ph = 0.15 + hash(k, 2, 9) * 0.6 * Math.PI;
      const n = new Vector3(Math.cos(th) * Math.sin(ph), Math.abs(Math.sin(th)) * Math.sin(ph) * 0.9 + 0.1, -Math.cos(ph));
      const c = k < 100 ? new Vector3(0, 0.1, 2.2) : new Vector3(0, -0.1, 0.2), r = k < 100 ? new Vector3(1.8, 1.3, 1.55) : new Vector3(1.55, 1.0, 1.6);
      const b = new Vector3(c.x + n.x * r.x * 0.97, c.y + n.y * r.y * 0.97, c.z + n.z * r.z * 0.97).scale(S);
      body.hair(b, n.add(new Vector3(0, 0.3, -0.5)).normalize(), rnd(0.4, 1.0) * S, 0.018 * S, mix3(HEAD, HAIR, 0.5));
    }
    this.body = part(body, "spiderBody", this.root);
    const eyes = [-1, 1].map((sx) => { const e = MeshBuilder.CreateSphere("spiderEye", { diameter: 0.42 * S, segments: 10 }, scene); e.position.set(sx * 0.22 * S, 1.5 * S, 3.42 * S); return e; });
    this.eyes = Mesh.MergeMeshes(eyes, true); this.eyes.material = eyeMat; this.eyes.parent = this.root; this.eyes.isPickable = false;

    // --- abdomen: soft, in ring segments, grey-brown on top, pale on the sides
    const abd = new Geo();
    const ar = new Vector3(2.05, 1.65, 3.9).scale(S);
    abd.ellipsoid(new Vector3(0, 0, 0), ar, 26, 30, (u, v, n) => {
      const ring = 0.5 - 0.5 * Math.cos(v * Math.PI * 2 * 9.5);
      const groove = Math.pow(ring, 8);
      const top = clamp(n.y * 1.6 + 0.25, 0, 1);
      let col = mix3(ABD_SIDE, ABD_TOP, top);
      col = mix3(col, ABD_GROOVE, groove * (0.4 + 0.6 * top));
      const shape = (1 - 0.07 * groove) * (v < 0.15 ? 0.92 + v * 0.5 : 1);
      return [shape, col];
    });
    for (let k = 0; k < 160; k++) {
      const th = hash(k, 3, 4) * Math.PI * 2, ph = 0.1 + hash(k, 5, 4) * 0.85 * Math.PI;
      const n = new Vector3(Math.cos(th) * Math.sin(ph), Math.sin(th) * Math.sin(ph), -Math.cos(ph));
      const b = new Vector3(n.x * ar.x, n.y * ar.y, n.z * ar.z).scale(0.98);
      abd.hair(b, n.add(new Vector3(0, 0, -0.7)).normalize(), rnd(0.3, 0.8) * S, 0.018 * S, [0.72, 0.66, 0.56]);
    }
    this.abdomenNode = new TransformNode("spiderAbdomenPivot", scene); this.abdomenNode.parent = this.root;
    this.abdomenNode.position.set(0, -0.1 * S, -0.9 * S);
    this.abdomen = part(abd, "spiderAbdomen", this.abdomenNode);
    this.abdomen.position.set(0, 0.15 * S, -3.7 * S);

    // --- jaws (chelicerae): swollen base + fixed upper finger, and a lower finger on a hinge
    this.jaws = [];
    for (const sx of [-1, 1]) {
      const node = new TransformNode("spiderJaw", scene); node.parent = this.root;
      node.position.set(sx * 0.78 * S, 0.05 * S, 3.0 * S);
      const g = new Geo();
      g.ellipsoid(new Vector3(0, 0.05, 1.6).scale(S), new Vector3(0.72, 0.95, 2.0).scale(S), 18, 18, (u, v, n) => {
        // pale, swollen at the back, narrowing to the pincer; long dark stripes along the top and sides (photos)
        const stripe = Math.pow(0.5 + 0.5 * Math.cos(u * Math.PI * 2 * 3 + 0.4), 8) * clamp(v * 2 - 0.4, 0, 1);
        const tip = clamp((v - 0.85) / 0.15, 0, 1);
        const k = 1 - 0.3 * clamp((v - 0.55) / 0.45, 0, 1);
        return [k, mix3(mix3(SAND_LIGHT, [0.55, 0.33, 0.18], stripe * 0.85), FANG, tip * 0.5)];
      });
      // upper finger: from the front of the base, forward then curving down, red-brown to black, teeth underneath
      const P = (t) => new Vector3(0, (0.3 - 1.0 * t * t) * S, (3.1 + 2.3 * t) * S);
      g.tube(P, (t) => (0.42 - 0.38 * t) * S, (t) => mix3(FANG, FANG_TIP, Math.pow(t, 1.5)), 10, 12);
      for (let k = 0; k < 5; k++) {
        const t = 0.15 + k * 0.15, b = P(t);
        g.hair(b.add(new Vector3(0, -0.2 * S, 0)), new Vector3(0, -1, 0.15).normalize(), 0.32 * S, 0.09 * S, FANG_TIP);
      }
      for (let k = 0; k < 40; k++) {
        const th = hash(k, sx, 11) * Math.PI * 2, ph = 0.2 + hash(k, sx, 12) * 0.6 * Math.PI;
        const n = new Vector3(Math.cos(th) * Math.sin(ph), Math.sin(th) * Math.sin(ph), -Math.cos(ph));
        g.hair(new Vector3(n.x * 0.78, n.y * 0.88, 1.6 / S * S + n.z * 1.95).scale(S), n.add(new Vector3(0, 0, 0.8)).normalize(), rnd(0.3, 0.7) * S, 0.015 * S, mix3(SAND, HAIR, 0.5));
      }
      part(g, "spiderJawBase", node);
      const hinge = new TransformNode("spiderJawHinge", scene); hinge.parent = node;
      hinge.position.set(0, -0.35 * S, 3.0 * S);
      const f = new Geo();
      const PF = (t) => new Vector3(0, (-0.1 + 0.7 * t * t) * S, (0.1 + 1.9 * t) * S);
      f.tube(PF, (t) => (0.36 - 0.32 * t) * S, (t) => mix3(FANG, FANG_TIP, Math.pow(t, 1.3)), 10, 12);
      for (let k = 0; k < 4; k++) {
        const b = PF(0.2 + k * 0.18);
        f.hair(b.add(new Vector3(0, 0.18 * S, 0)), new Vector3(0, 1, 0.2).normalize(), 0.28 * S, 0.08 * S, FANG_TIP);
      }
      part(f, "spiderJawFinger", hinge);
      this.jaws.push({ node, hinge, sx, baseZ: node.position.z });
    }

    // --- legs: three world-space segments each, posed by IK every frame
    this.legs = [];
    let seed = 1;
    for (const def of LEGS) for (const sx of [-1, 1]) {
      const segs = def.seg.map((l) => l * S), rs = def.r.map((r) => r * S);
      const meshes = segs.map((len, i) => {
        const r1 = i < 2 ? rs[i + 1] : rs[2] * 0.55;
        const colB = i === 2 && def.pad ? PAD : SAND_LIGHT;
        const g = limbGeo(len, rs[i], r1, SAND, colB, Math.round(len * 11), (def.walk ? 0.7 : 0.9) * S, seed++);
        if (i === 2 && def.pad) g.ellipsoid(new Vector3(0, 0, len), new Vector3(0.3, 0.3, 0.42).scale(S), 10, 8, () => [1, PAD]);
        const n = part(g, `spider_${def.name}_${i}`);
        n.rotationQuaternion = new Quaternion();
        return n;
      });
      const rest = def.rest ? new Vector3(sx * def.rest[0] * S, 0, def.rest[1] * S) : null;
      this.legs.push({
        def, sx, segs, meshes, rootL: new Vector3(sx * def.root[0] * S, def.root[1] * S, def.root[2] * S), rest,
        foot: new Vector3(), from: new Vector3(), stepT: 1, group: def.walk ? ((["leg2", "leg4"].includes(def.name) ? 0 : 1) ^ (sx > 0 ? 1 : 0)) : -1,
        tip: new Vector3(), curl: 0,
      });
    }

    // one mesh for the whole animal: each part's vertices ride on that part's bone
    const P = [], C = [], I = [], N = [], MI = [], MW = [];
    this.skel = new Skeleton("spiderSkeleton", "spiderSkeleton", scene);
    this.bones = this.parts.map(({ geo, node }, bi) => {
      const base = P.length / 3;
      P.push(...geo.p); C.push(...geo.c); N.push(...geo.normals());
      for (const ix of geo.i) I.push(ix + base);
      for (let k = 0; k < geo.p.length / 3; k++) { MI.push(bi, 0, 0, 0); MW.push(1, 0, 0, 0); }
      return new Bone(node.name, this.skel, null, Matrix.Identity());
    });
    const vd = new VertexData();
    vd.positions = P; vd.indices = I; vd.colors = C; vd.normals = N; vd.matricesIndices = MI; vd.matricesWeights = MW;
    this.mesh = new Mesh("spiderMesh", scene); vd.applyToMesh(this.mesh);
    this.mesh.material = mat; this.mesh.skeleton = this.skel; this.mesh.numBoneInfluencers = 1;
    this.mesh.isPickable = false; this.mesh.alwaysSelectAsActiveMesh = true; // its parts move far from where they were built
    this.meshes = [this.mesh, this.eyes];

    // dust kicked up by the feet
    const sheet = new Texture("fx/Smoke_SpriteSheet_8x8.png", scene);
    const ps = new ParticleSystem("spiderDust", 900, scene, null, true);
    ps.particleTexture = sheet; ps.spriteCellWidth = ps.spriteCellHeight = 128;
    ps.startSpriteCellID = 0; ps.endSpriteCellID = 63; ps.spriteRandomStartCell = true; ps.spriteCellChangeSpeed = 0.3; ps.spriteCellLoop = true;
    ps.emitter = new Vector3(0, -100, 0); ps.minEmitBox = new Vector3(-0.5, 0, -0.5); ps.maxEmitBox = new Vector3(0.5, 0.3, 0.5);
    ps.addColorGradient(0, new Color4(1.4, 1.27, 1.04, 0)); ps.addColorGradient(0.06, new Color4(1.4, 1.27, 1.04, 0.5));
    ps.addColorGradient(1, new Color4(1.5, 1.4, 1.2, 0));
    ps.addSizeGradient(0, 0.8); ps.addSizeGradient(0.3, 2.6); ps.addSizeGradient(1, 5);
    ps.minLifeTime = 1.5; ps.maxLifeTime = 3.5;
    ps.direction1 = new Vector3(-1.5, 0.5, -1.5); ps.direction2 = new Vector3(1.5, 2, 1.5);
    ps.minEmitPower = 0.6; ps.maxEmitPower = 1.4;
    ps.addDragGradient(0, 0); ps.addDragGradient(1, 0.8);
    ps.gravity = new Vector3(1.2, 0.2, 0.4);
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    ps.emitRate = 0; ps.start();
    this.dust = ps;

    // pale body fluid / chitin bits when hit
    const splatTex = new DynamicTexture("spiderSplat", { width: 32, height: 32 }, scene, false);
    { const c = splatTex.getContext(), gr = c.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = gr; c.fillRect(0, 0, 32, 32); splatTex.update(); splatTex.hasAlpha = true; }
    const sp = new ParticleSystem("spiderSplat", 300, scene);
    sp.particleTexture = splatTex; sp.emitter = new Vector3(0, -100, 0);
    sp.color1 = new Color4(0.75, 0.72, 0.42, 1); sp.color2 = new Color4(0.55, 0.5, 0.3, 1); sp.colorDead = new Color4(0.5, 0.45, 0.3, 0);
    sp.minSize = 0.15; sp.maxSize = 0.5; sp.minLifeTime = 0.5; sp.maxLifeTime = 1.2;
    sp.direction1 = new Vector3(-4, 2, -4); sp.direction2 = new Vector3(4, 7, 4); sp.minEmitPower = 1; sp.maxEmitPower = 2.5;
    sp.gravity = new Vector3(0, -9.8, 0); sp.blendMode = ParticleSystem.BLENDMODE_STANDARD; sp.emitRate = 0; sp.start();
    this.splat = sp;

    // blob shadow under the body (the real shadow only covers the area right around the tank)
    const blobTex = new DynamicTexture("spiderBlob", { width: 64, height: 64 }, scene, false);
    { const c = blobTex.getContext(), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(0,0,0,0.5)"); gr.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); blobTex.update(); blobTex.hasAlpha = true; }
    const bm = new StandardMaterial("spiderBlobMat", scene);
    bm.diffuseTexture = blobTex; bm.opacityTexture = blobTex; bm.disableLighting = true; bm.emissiveColor = new Color3(0.25, 0.22, 0.18); bm.zOffset = -2;
    this.blob = MeshBuilder.CreateGround("spiderBlob", { width: 9 * S, height: 17 * S }, scene);
    this.blob.material = bm; this.blob.isPickable = false;

    // state
    this.pos = new Vector3(0, 0, 0); this.vel = new Vector3(); this.yaw = 0; this.y = 0;
    this.pitch = 0; this.roll = 0; this.bodyH = 3.0;
    this.count = 0; this.spitWait = 1e9; this.hp = 100; this.mode = "wait"; this.t = 0; this.wait = 6; this.flinch = 0; this.run = 0; this.pause = 0;
    this.pose = { rear: 0, palpUp: 0, jawOpen: 0, bite: 0, crouch: 0 };
    this.weave = new Weave(); this.nerve = new Nerve([0.35, 0.8], [1.8, 4.2]); this.dash = 0; this.dashSide = 1; this.stalk = 0; this.arc = 0; this.veer = 0; // evasion (evade.js)
    this.bitesDone = 0; this.stepSound = 0; this.hissT = 0;
    this.aggro = false; this.known = 0; this.lastSeen = new Vector3(); this.searchGoal = new Vector3();
    // health bar, shown only while it is fighting
    const bar = document.createElement("div");
    bar.id = "spiderHp";
    Object.assign(bar.style, { position: "fixed", top: "calc(env(safe-area-inset-top, 0px) + 14px)", left: "50%", transform: "translateX(-50%)", width: "min(260px, 40vw)", height: "8px",
      background: "rgba(40,32,24,.45)", border: "1px solid rgba(255,240,220,.55)", borderRadius: "5px", overflow: "hidden", zIndex: 15, opacity: 0, transition: "opacity .4s", pointerEvents: "none" });
    const fill = document.createElement("div");
    Object.assign(fill.style, { height: "100%", width: "100%", background: "linear-gradient(#d9583b,#a8311c)", transition: "width .25s" });
    bar.appendChild(fill); document.body.appendChild(bar);
    this.hpBar = bar; this.hpFill = fill;
    this.setVisible(false);
  }

  setVisible(on) { this.visible = on; for (const m of this.meshes) m.setEnabled(on); this.blob.setEnabled(on); }
  addShadows(sg) { this.sg = sg; sg.addShadowCaster(this.mesh, false); this.mesh.receiveShadows = true; }
  _syncBones() {
    for (let i = 0; i < this.parts.length; i++) {
      const n = this.parts[i].node; n.computeWorldMatrix(true);
      this.bones[i].getLocalMatrix().copyFrom(n.getWorldMatrix()); this.bones[i].markAsDirty();
    }
  }

  // world-space spheres that bullets and shells can hit
  _spheres() {
    const wm = this.root.getWorldMatrix(), am = this.abdomen.getWorldMatrix();
    return [
      { c: Vector3.TransformCoordinates(new Vector3(0, 0, 0), am), r: 2.6 * S },
      { c: Vector3.TransformCoordinates(new Vector3(0, 0, 1.8 * S), wm), r: 2.1 * S },
      { c: Vector3.TransformCoordinates(new Vector3(0, 0, 4.6 * S), wm), r: 1.8 * S },
    ];
  }
  hitTest(a, b) {
    if (!this.visible || this.mode === "dead" || this.mode === "wait") return null;
    const d = b.subtract(a), L = d.length();
    if (L < 1e-6) return null;
    const dir = d.scale(1 / L);
    let best = null, bt = Infinity;
    for (const s of this._spheres()) {
      const oc = s.c.subtract(a), tc = Vector3.Dot(oc, dir);
      const d2 = oc.lengthSquared() - tc * tc;
      if (d2 > s.r * s.r) continue;
      const t = tc - Math.sqrt(s.r * s.r - d2);
      if (t >= 0 && t <= L && t < bt) { bt = t; best = a.add(dir.scale(t)); }
    }
    return best;
  }
  // Damage (Gal): 100 hp, no healing. Shell direct hit 50, shell landing close 25, machine-gun round 1.
  onHit(p, big, v) {
    if (this.mode === "dying" || this.mode === "dead") return;
    this.splat.emitter = p.clone(); this.splat.manualEmitCount = big ? 120 : 4;
    this._damage(big ? 50 : 1, big, p, v);
  }
  onBlast(p, v, o) { // o: a mortar bomb's own reach and damage
    if (!this.visible || this.mode === "dying" || this.mode === "dead" || this.mode === "wait") return;
    const near = this._spheres().some((s) => Vector3.Distance(s.c, p) - s.r < (o?.radius ?? 7) - (o ? 3 : 0));
    if (near) this._damage(o?.damage ?? 25, true, p, v || new Vector3(this.pos.x - p.x, 0, this.pos.z - p.z));
    else if (["hunt", "retreat"].includes(this.mode) && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 22) { const t = this.game.state.pos; this._dodge(new Vector3(t.x - this.pos.x, 0, t.z - this.pos.z).normalize()); } // a miss close by: it never waits for the next one
    if (near && o && this.hp > 0) this._go("reel"); // a bomb from above stuns it
  }
  // hit by the tank itself: rammed by the hull or clubbed by the barrel (ram.js)
  shove(n, dir, push, p) {
    this.splat.emitter = p.clone(); this.splat.manualEmitCount = 30;
    this._damage(n, true, p, dir);
    if (this.hp <= 0) return;
    this.knock.copyFrom(dir.scale(push * 1.5)); this.knock.y = 0; this.vel.copyFrom(dir.scale(push)); this.vel.y = 0;
    this._go("reel");
  }
  _damage(n, big, p, v) {
    this.game.hitMark?.(big); // hit marker on the sight (Gal)
    this.flash = big ? 1 : Math.max(this.flash, 0.5);
    if (big && v) { const k = new Vector3(v.x, 0, v.z); if (k.lengthSquared() > 1e-6) this.knock.copyFrom(k.normalize().scale(7)); } // under 1 m shove along the shell's path
    this.hp = Math.max(0, this.hp - n);
    this.flinch = Math.min(1, this.flinch + (big ? 1 : 0.06));
    // a shot gives the tank away: it knows where the shot came from, even through smoke
    this.aggro = true; this.known = 4; this.lastSeen.copyFrom(this.game.state.pos);
    if (n >= 5 && this.spitWait > 1.5) this.spitWait = 1.5; // once hurt it turns to spitting from a distance
    if (this.hp <= 0) { this._go("dying"); if (this.game.brood) this.game.brood.wait = 9; this.game.sound?.spider?.("die", p); return; }
    if (big) {
      const push = new Vector3(v.x, 0, v.z).normalize();
      this.vel.addInPlace(push.scale(7));
      this.game.sound?.spider?.("hurt", p);
      this._go("retreat");
    } else {
      if (Math.random() < 0.3) this.game.sound?.spider?.("tick", p);
      if (["approach", "examine", "wander", "search"].includes(this.mode)) this._go("hunt");
    }
  }

  // can it see the tank? White smoke blinds it until the cloud thins out
  _canSee(tp, dist) {
    if (this.known > 0) return true;
    if (dist > 220) return false;
    return !smokeBetween(this.game.weapons, this.pos, tp);
  }

  _go(mode) { this.mode = mode; this.t = 0; if (mode === "grab") this.bitesDone = 0; if (mode === "wander") this.wanderYaw = null;
    // nobody can tell when it will attack, nor from where: sometimes at once, sometimes only after circling
    if (mode === "hunt") { this.stalk = Math.random() < 0.3 ? 0 : rnd(0.8, 3.4); this.weave.cut(); }
    if (mode === "retreat") this.arc = rnd(-1, 1); // backs off along a curve
    if (mode === "lunge") this.veer = rnd(-0.55, 0.55); // and comes in along one
    if (mode !== "hunt" && mode !== "retreat") this.dash = 0;
  }

  // a sideways dash, still facing the tank
  _dodge(dirTank, side = Math.random() < 0.5 ? 1 : -1) {
    const free = (k) => { const d = turned(dirTank, k * Math.PI / 2); return !inCompound(this.pos.x + d.x * 16, this.pos.z + d.z * 16, 4); };
    this.dashSide = free(side) ? side : -side; this.dash = rnd(0.45, 0.85); this.pause = 0; this.run = Math.max(this.run, this.dash + rnd(0.3, 0.9)); this.weave.cut(); this.nerve.startle();
  }

  _spawn(tankPos, viewYaw, near = 0) {
    let a = viewYaw + (near ? 0 : rnd(-1.1, 1.1)), d = near || rnd(150, 180);
    // The first two walk in from the haze. After that every other one has dug itself in, as real camel spiders do
    // by day, and heaves itself out of the sand ahead of the tank: the same fight, but it starts at once and close.
    let ambush = !near && this.count >= 2 && this.count % 2 === 0;
    if (ambush) {
      const st = this.game.state, b = st.heading + (st.speed < -1 ? Math.PI : 0) + rnd(-0.35, 0.35), r = 52 + Math.abs(st.speed) * 1.7;
      if (inCompound(tankPos.x + Math.sin(b) * r, tankPos.z + Math.cos(b) * r)) ambush = false; else { a = b; d = r; }
    }
    this.pos.set(tankPos.x + Math.sin(a) * d, 0, tankPos.z + Math.cos(a) * d);
    this.yaw = Math.atan2(tankPos.x - this.pos.x, tankPos.z - this.pos.z);
    this.y = this.terrain.heightAt(this.pos.x, this.pos.z) + this.bodyH;
    this.spitWait = this.count++ ? rnd(3, 6) : 1e9; // the first one only spits after it has been hurt
    this.vel.set(0, 0, 0); this.hp = 100; this.flinch = 0; this.sink = 0;
    this.run = rnd(2.5, 4); this.pause = 0; this.aggro = false; this.known = 0; this.lastSeen.copyFrom(tankPos);
    this.weave.reset(); this.nerve.reset(); this.dash = 0;
    for (const L of this.legs) L.curl = 0;
    if (ambush) { this.sink = BURIED; this.setVisible(false); this.puffT = 0; this._go("burst"); return; }
    this._pose(0, true);
    this.setVisible(true);
    this._go("approach");
  }

  update(dt, tank, state, view, rock) {
    if (document.body.classList.contains("lobby") || this.game.noSpider) { if (this.visible) this.setVisible(false); this.mode = "wait"; this.wait = 5; return; }
    this.t += dt;
    const tp = state.pos;
    const toTank = new Vector3(tp.x - this.pos.x, 0, tp.z - this.pos.z), dist = toTank.length();
    const dirTank = dist > 0.01 ? toTank.scale(1 / dist) : new Vector3(0, 0, 1);
    const fwd = new Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const P = this.pose;
    let wantSpeed = 0, wantDir = dirTank, face = true;
    const goal = { rear: 0, palpUp: 0, jawOpen: 0.1, crouch: 0 };
    // what it knows: it sees the tank unless smoke is in the way; it notices the tank only if it moves or shoots
    this.known = Math.max(0, this.known - dt);
    const alive = this.mode !== "dying" && this.mode !== "dead" && this.mode !== "wait";
    const seen = alive && this._canSee(tp, dist);
    if (seen) this.lastSeen.copyFrom(tp);
    const moving = Math.abs(state.speed) > 0.6 || Math.abs(state.turn) > 0.06;
    if (alive && seen && moving && dist < 90 && !this.aggro) { this.aggro = true; if (["approach", "examine", "wander"].includes(this.mode)) this._go("hunt"); }
    const toLast = new Vector3(this.lastSeen.x - this.pos.x, 0, this.lastSeen.z - this.pos.z), lastDist = toLast.length();
    const dirLast = lastDist > 0.01 ? toLast.scale(1 / lastDist) : dirTank;
    this.hpBar.style.opacity = alive && this.aggro && this.visible ? 1 : 0;
    this.hpFill.style.width = `${this.hp}%`;

    // the tank is in a compound: enemies never attack there. It loses interest and walks off.
    if (alive && inYard(tp.x, tp.z, 6) && !["wander", "retreat", "dying", "dead", "burst"].includes(this.mode)) { this.aggro = false; this._go("wander"); }
    switch (this.mode) {
      case "wait":
        // compounds are safe ground (Gal 2026-12-22): no new enemy is born while the tank is inside one,
        // so nothing piles up waiting outside; the first spider comes only after the tank has driven out
        if (inCompound(tp.x, tp.z)) return;
        // nor before the range tutorial is over or the player has driven away from it (range.js, Gal 2026-12-25)
        if (this.game.holdEnemies?.()) return;
        this.wait -= dt;
        if (this.wait <= 0) this._spawn(tp, view.yaw);
        return;
      case "burst": { // buried: the sand trembles, the legs break through, then the body heaves itself out
        face = false; goal.rear = 0.7; goal.palpUp = 0.8; goal.jawOpen = 1;
        if (this.t < dt * 1.5) this.game.sound?.heave?.(this.pos, 1);
        if (this.t < 0.9 && (this.puffT -= dt) <= 0) { // the warning: small spurts of sand over the spot
          this.puffT = 0.28;
          const x = this.pos.x + rnd(-3, 3), z = this.pos.z + rnd(-3, 3);
          this.game.weapons?.dustPuff(new Vector3(x, this.terrain.heightAt(x, z) + 0.3, z), 0.7);
        }
        if (this.t > 0.9 && !this.visible) {
          this._pose(0, true); this.setVisible(true); this.aggro = true;
          this.game.weapons?.sandHeave(new Vector3(this.pos.x, this.terrain.heightAt(this.pos.x, this.pos.z), this.pos.z));
          this.game.sound?.sand?.(this.pos, 1); this.game.sound?.spider?.("attack", this.pos);
        }
        const k = clamp((this.t - 0.9) / 1.1, 0, 1); this.sink = BURIED * (1 - k) * (1 - k);
        if (this.t > 2.6) { this.sink = 0; this.pause = 0; this._go("hunt"); }
        break;
      }
      case "approach": // curious, not hostile: walks up to the tank to look at it
        wantSpeed = dist > 60 ? 7 : 4; goal.palpUp = 0.15;
        if (dist < 28) this._go("examine");
        break;
      case "examine": // stands and feels towards the tank; a tank that stays still is left alone
        goal.palpUp = 0.35; goal.rear = 0.25; wantSpeed = dist < 22 ? -2 : 0;
        if (this.t > 3.5) this._go("wander");
        break;
      case "wander": { // loses interest and strolls off, then comes back for another look later
        if (this.wanderYaw == null) this.wanderYaw = Math.atan2(-dirTank.x, -dirTank.z) + rnd(-0.9, 0.9);
        this.wanderYaw += Math.sin(this.t * 0.4) * 0.3 * dt;
        wantDir = new Vector3(Math.sin(this.wanderYaw), 0, Math.cos(this.wanderYaw)); wantSpeed = 4;
        if (this.t > rnd(14, 20) || dist > 150) this._go("approach");
        break;
      }
      case "hunt": { // angry: fast straight bursts at where it last saw the tank, dead stops to feel around
        if (this.pause > 0) { this.pause -= dt; if (this.pause <= 0) { this.run = rnd(1, 4); this.weave.cut(); } goal.palpUp = 0.25; }
        else {
          this.run -= dt; if (this.run <= 0) this.pause = Math.random() < 0.6 ? rnd(0.2, 0.6) : rnd(0.7, 1.4);
          // far off it zigzags in, close by it circles until it chooses to attack
          const near = seen && dist < 40, wide = clamp((dist - 25) / 60, 0, 1);
          if (near) this.stalk -= dt;
          this.weave.step(dt, near ? { angle: [1.05, 1.7], time: [0.5, 1.5], pace: [0.85, 1.05] } : { angle: [0.12, 0.45 + 0.55 * wide], time: [0.5, 1.7], pace: [0.85, 1.15] });
          wantSpeed = 14 * this.weave.pace;
        }
        wantDir = turned(dirLast, seen ? this.weave.angle : clamp(this.weave.angle, -0.15, 0.15));
        this.spitWait -= dt;
        if (seen && this.dash <= 0 && this.spitWait <= 0 && dist > 20 && dist < 85) { this._go("spit"); break; }
        if (seen && dist < 34 && this.stalk <= 0 && this.dash <= 0) this._go("threat");
        else if (!seen && lastDist < 12) { this.searchGoal.copyFrom(this.lastSeen); this._go("search"); }
        break;
      }
      case "search": { // lost the tank in the smoke: casts about where it last saw it, feelers up
        goal.palpUp = 0.5; goal.rear = 0.3;
        const toGoal = new Vector3(this.searchGoal.x - this.pos.x, 0, this.searchGoal.z - this.pos.z);
        if (toGoal.length() < 4 || this.t % 4 < dt) { const a = rnd(0, 6.28), r = rnd(4, 16); this.searchGoal.set(this.lastSeen.x + Math.sin(a) * r, 0, this.lastSeen.z + Math.cos(a) * r); }
        wantDir = toGoal.normalize(); wantSpeed = (this.t % 3) < 2 ? 4 : 0;
        if (seen) this._go("hunt");
        else if (this.t > 30) { this.aggro = false; this._go("wander"); } // gives up
        break;
      }
      case "spit": { // stops, rears up, abdomen pumping, then throws: one gob, or three when badly hurt
        goal.rear = 0.8; goal.palpUp = 0.55; goal.jawOpen = 1;
        if (this.t < dt * 1.5) { this.shots = 0; this.game.sound?.spider?.("hiss", this.pos, 1.3); this.game.learn?.on("spit"); }
        const n = this.hp <= 50 ? 3 : 1;
        // takes aim first: long enough to see the alert and reach the button, longer still the very first times
        if (this.t < dt * 1.5) { this.windup = this.game.learn?.has("trophy") ? 1.9 : 3; this.game.trophy?.lockOn(this.pos, this.windup + n * 0.5); }
        if (this.shots < n && this.t > this.windup + this.shots * 0.5) {
          this.shots++; P.bite = 0.8; this.flinch = 0.5;
          const mouth = Vector3.TransformCoordinates(new Vector3(0, 0.1 * S, 5.6 * S), this.root.getWorldMatrix());
          const T = Vector3.Distance(mouth, this.lastSeen) / 30, lead = seen ? 0.6 * T * state.speed : 0; // aims a little ahead, not enough for a fast tank
          const h = state.heading;
          this.game.spit?.launch(mouth, new Vector3(this.lastSeen.x + Math.sin(h) * lead + rnd(-1, 1), state.y + 1.7, this.lastSeen.z + Math.cos(h) * lead + rnd(-1, 1)));
        }
        if (this.t > this.windup + 0.35 + n * 0.5) { this.spitWait = rnd(7, 11); this._go("hunt"); this.run = rnd(2, 3.5); this.pause = 0.3; }
        break;
      }
      case "reel": // knocked silly: staggers, head down, open to another hit
        face = false; goal.crouch = 0.7; goal.palpUp = 0.2 + 0.2 * Math.sin(this.t * 14); goal.jawOpen = 0.5;
        if (this.t > 1.5) { this._go("retreat"); }
        break;
      case "threat":
        if (!seen) { this.searchGoal.copyFrom(this.lastSeen); this._go("search"); break; }
        goal.rear = 1; goal.palpUp = 1; goal.jawOpen = 1;
        if (this.t < dt * 1.5) this.game.sound?.spider?.("attack", this.pos); // one 3 s cry covers threat, lunge and the grab
        if (this.t > (this.windUp ??= rnd(1.1, 1.9))) { this.windUp = null; this._go("lunge"); }
        break;
      case "lunge":
        wantSpeed = 19; goal.palpUp = 0.6; goal.jawOpen = 1; goal.rear = 0.2;
        wantDir = turned(dirLast, this.veer * clamp((lastDist - 13) / 14, 0, 1));
        if (seen && dist < 10.5 * S + 2.2) this._go("grab");
        if (!seen && lastDist < 12) { this.searchGoal.copyFrom(this.lastSeen); this._go("search"); }
        if (this.t > 4) this._go("hunt");
        break;
      case "grab": {
        goal.palpUp = -1; goal.crouch = 1; goal.jawOpen = 0.9;
        this.game.learn?.on("grab");
        // keep the jaws on the tank even if it drives
        const want = 10.5 * S + 1.8;
        wantSpeed = clamp((dist - want) * 3, -6, 14);
        const times = [0.55, 1.35, 2.15];
        if (this.bitesDone < times.length && this.t > times[this.bitesDone]) {
          this.bitesDone++; P.bite = 1;
          this.game.sound?.spider?.("bite", tp);
          // the bite shoves and twists the 65-tonne tank
          state.pos.addInPlace(dirTank.scale(0.5));
          state.speed *= 0.3;
          const side = Math.sign(Vector3.Cross(dirTank, new Vector3(Math.sin(state.heading), 0, Math.cos(state.heading))).y) || 1;
          const twist = rnd(0.04, 0.09) * side; state.heading += twist; view.yaw += twist;
          rock.v += rnd(-0.6, 0.6);
          if (this.game.weapons) this.game.weapons.shake = Math.max(this.game.weapons.shake || 0, 0.9);
          this.game.haptic?.(1); // the phone shakes with the tank (Android: vibration; iPhone: a few ticks)
          this.dust.emitter = tp.add(new Vector3(0, 0.3, 0)); this.dust.manualEmitCount = Math.round(40 * Q.particles);
        }
        if (this.t > 2.9) this._go("retreat");
        break;
      }
      case "retreat":
        wantSpeed = -10; goal.palpUp = 0.3; goal.jawOpen = 0.4;
        if (dist > 22) this.game.learn?.on("retreat");
        if (this.t > rnd(1.6, 2.2)) { this._go("hunt"); this.run = rnd(0.6, 1.2); this.pause = 0.6; }
        break;
      case "dying":
        face = false; wantSpeed = 0;
        for (const L of this.legs) L.curl = Math.min(1, L.curl + dt * 0.7);
        goal.crouch = 2; goal.jawOpen = 0.6;
        if (this.t > 3) this._go("dead");
        break;
      case "dead":
        face = false; goal.crouch = 2; goal.jawOpen = 0.6;
        if (this.t > 12) { this.sink = (this.sink || 0) + dt * 0.6; }
        if (this.t > 18) { this.setVisible(false); this.mode = "wait"; this.wait = rnd(10, 16); return; }
        break;
    }

    // the gun rests on it: it jumps aside. Rearing up, spitting, biting or stunned it cannot, and that is when to shoot
    const loose = this.mode === "hunt" || (this.mode === "retreat" && this.t > 0.5);
    if (loose && seen && this.dash <= 0 && this.nerve.feels(dt, this.game, this.pos, 3.5)) this._dodge(dirTank);
    this.dash = Math.max(0, this.dash - dt); if (this.dash > 0) wantDir = dirTank;
    // and it keeps out of the compound itself: turns away from it
    if (alive && inCompound(this.pos.x + this.vel.x, this.pos.z + this.vel.z, 4)) {
      wantDir = new Vector3(this.pos.x - COMPOUND_C.x, 0, this.pos.z - COMPOUND_C.z).normalize(); wantSpeed = Math.max(wantSpeed, 6); face = true; this.dash = 0;
    }
    // turning and moving
    if (face) {
      const wantYaw = Math.atan2(wantDir.x, wantDir.z);
      const turn = this.mode === "hunt" || this.mode === "grab" || this.mode === "threat" || this.mode === "retreat" ? 3 : 2.2;
      const dy = clamp(wrap(wantYaw - this.yaw), -turn * dt, turn * dt);
      this.yaw = wrap(this.yaw + dy);
    }
    const f = new Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const wantVel = this.dash > 0 ? turned(dirTank, this.dashSide * 1.45).scale(17) : (this.mode === "retreat" ? turned(dirTank, this.arc) : f).scale(wantSpeed);
    const k = 1 - Math.exp(-dt * (this.dash > 0 ? 8 : wantSpeed === 0 ? 6 : 3.5));
    this.vel.x += (wantVel.x - this.vel.x) * k; this.vel.z += (wantVel.z - this.vel.z) * k;
    this.pos.addInPlace(this.vel.scale(dt));
    { // body is solid against the tank: slide around it, never through
      const st = this.game.state, before = this.pos.clone();
      if (st && outOfTank(this.pos, st, 2.6 * S)) { const n = this.pos.subtract(before); n.y = 0; if (n.lengthSquared() > 0) { n.normalize(); const vn = Vector3.Dot(this.vel, n); if (vn < 0) this.vel.subtractInPlace(n.scale(vn)); } }
    }
    if (this.knock.lengthSquared() > 1e-4) { this.pos.addInPlace(this.knock.scale(dt)); this.knock.scaleInPlace(Math.exp(-dt * 9)); }
    if (this.flash > 0 || this._flashOn) { // brief white flash, gone in about a tenth of a second
      this.flash = Math.max(0, this.flash - dt * 8);
      const f = this.flash; this.mat.emissiveColor.set(f, f, f); this._flashOn = f > 0;
    }
    // never inside the tank
    const away = new Vector3(this.pos.x - tp.x, 0, this.pos.z - tp.z), ad = away.length(), minD = 9.2 * S;
    if (ad < minD && this.mode !== "dead") this.pos.addInPlace(away.scale((minD - ad) / Math.max(ad, 0.01)));

    // pose blending
    const pk = 1 - Math.exp(-dt * 5);
    for (const key of ["rear", "palpUp", "jawOpen", "crouch"]) P[key] += (goal[key] - P[key]) * pk;
    P.bite = Math.max(0, P.bite - dt * 3.2);
    this.flinch = Math.max(0, this.flinch - dt * 2.5);
    this._pose(dt, false);

    // sound of feet; only when close
    this.stepSound -= dt;
    this.hissT -= dt;
    if (this.mode === "hunt" && this.pause > 0 && this.hissT <= 0 && dist < 90) { this.hissT = rnd(3, 6); this.game.sound?.spider?.("hiss", this.pos, 0.5); }

    // real shadow while close to the tank: widen the shadow area to take it in
    if (this.sg) {
      const sun = this.sg.getLight();
      const ext = clamp(dist + 12, 14, 34);
      if (Math.abs(sun.orthoRight - ext) > 0.5) { sun.orthoLeft = -ext; sun.orthoRight = ext; sun.orthoTop = ext; sun.orthoBottom = -ext; }
    }
  }

  _pose(dt, snap) {
    const P = this.pose, T = this.terrain;
    const fwd = new Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const right = new Vector3(fwd.z, 0, -fwd.x);
    const speed = Math.hypot(this.vel.x, this.vel.z);
    // body height over the ground under it; crouch to bite, drop when dead
    const gF = T.heightAt(this.pos.x + fwd.x * 5, this.pos.z + fwd.z * 5), gB = T.heightAt(this.pos.x - fwd.x * 6, this.pos.z - fwd.z * 6);
    const gL = T.heightAt(this.pos.x - right.x * 5, this.pos.z - right.z * 5), gR = T.heightAt(this.pos.x + right.x * 5, this.pos.z + right.z * 5);
    const g = (gF + gB + gL + gR) / 4;
    const h = 3.0 * S + P.rear * 0.8 - Math.min(P.crouch, 1) * 0.9 - Math.max(0, P.crouch - 1) * 1.5 - (this.sink || 0) + Math.sin(performance.now() * 0.012) * 0.05 * Math.min(1, speed / 5);
    const yT = g + h;
    const k = snap ? 1 : 1 - Math.exp(-dt * 8);
    this.y += (yT - this.y) * k;
    const pitchT = Math.atan2(gB - gF, 11) - P.rear * 0.32 + Math.min(P.crouch, 1) * 0.12 - this.flinch * 0.25 + (this.mode === "dead" ? 0.06 : 0);
    const rollT = Math.atan2(gL - gR, 10) * 0.8 + (this.mode === "dying" || this.mode === "dead" ? 0.12 : 0);
    this.pitch += (pitchT - this.pitch) * k; this.roll += (rollT - this.roll) * k;
    this.root.position.set(this.pos.x, this.y, this.pos.z);
    Quaternion.RotationYawPitchRollToRef(this.yaw, this.pitch, this.roll, this.root.rotationQuaternion);
    this.root.computeWorldMatrix(true);
    const pump = this.mode === "spit" ? 1 + 0.07 * Math.sin(this.t * 16) * Math.min(1, this.t) : 1; // squeezing before it spits
    this.abdomen.scaling.set(pump, pump, 2 - pump);
    // abdomen sways and breathes behind
    this.abdomenNode.rotation.x = -0.05 + Math.sin(performance.now() * 0.002) * 0.02 + P.rear * 0.18;
    this.abdomenNode.rotation.y = Math.sin(performance.now() * 0.004) * 0.03 * Math.min(1, speed / 4);
    this.abdomenNode.computeWorldMatrix(true); this.abdomen.computeWorldMatrix(true);
    // jaws: open in threat; in a bite they slam shut and saw alternately back and forth
    const now = performance.now() * 0.001;
    for (const j of this.jaws) {
      const chew = this.mode === "grab" ? Math.sin(now * 14 + (j.sx > 0 ? 0 : Math.PI)) * 0.35 * S : 0;
      j.node.position.z = j.baseZ + chew + P.bite * 0.5 * S;
      j.node.rotation.x = -0.15 * P.jawOpen + 0.1 * P.bite;
      j.node.rotation.y = j.sx * 0.06 * P.jawOpen;
      const open = clamp(P.jawOpen * (1 - P.bite * 1.6) + (this.mode === "grab" ? 0.25 * Math.max(0, Math.sin(now * 14 + j.sx)) : 0), 0, 1);
      j.hinge.rotation.x = 0.85 * open;
    }

    // ---- legs
    const wm = this.root.getWorldMatrix();
    const up = Vector3.TransformNormal(new Vector3(0, 1, 0), wm).normalize();
    const stepDur = clamp(0.42 - speed * 0.017, 0.13, 0.42);
    const thresh = clamp(2.2 + speed * 0.22, 2.2, 6);
    const stepping = [0, 0];
    for (const L of this.legs) if (L.group >= 0 && L.stepT < 1) stepping[L.group]++;
    for (const L of this.legs) {
      const root = Vector3.TransformCoordinates(L.rootL, wm);
      const outward = Vector3.TransformNormal(new Vector3(L.sx, 0, 0), wm).normalize();
      let foot;
      if (L.def.walk) {
        // where this foot wants to be: its rest spot, a little ahead in the direction of travel
        const rx = L.rest.x, rz = L.rest.z;
        const want = new Vector3(this.pos.x + fwd.x * rz + right.x * rx, 0, this.pos.z + fwd.z * rz + right.z * rx); // "right" = the body's local +X
        want.addInPlace(this.vel.scale(stepDur * 0.9));
        if (L.curl > 0) { // dying: legs fold in under the body
          const c = L.curl;
          const tuck = Vector3.TransformCoordinates(new Vector3(L.rootL.x * 2.2, -1.2 * S, L.rootL.z * 0.6), wm);
          want.x = lerp(want.x, tuck.x, c); want.z = lerp(want.z, tuck.z, c);
        }
        if (this.game.state) outOfTank(want, this.game.state, 0.5); // feet step around the tank, not into it
        want.y = T.heightAt(want.x, want.z);
        if (L.curl > 0) want.y = lerp(want.y, Vector3.TransformCoordinates(new Vector3(L.rootL.x * 2.2, -0.6 * S, 0), wm).y, L.curl);
        if (snap) { L.foot.copyFrom(want); L.stepT = 1; }
        const off = Vector3.Distance(new Vector3(L.foot.x, 0, L.foot.z), new Vector3(want.x, 0, want.z));
        if (L.stepT >= 1) {
          const other = stepping[1 - L.group] > 0;
          if ((off > thresh && !other) || off > thresh * 1.9 || (L.curl > 0 && off > 0.3)) { L.stepT = 0; L.from.copyFrom(L.foot); stepping[L.group]++; }
          else if (L.curl <= 0) L.foot.y = T.heightAt(L.foot.x, L.foot.z);
        }
        if (L.stepT < 1) {
          L.stepT = Math.min(1, L.stepT + dt / stepDur);
          const e = L.stepT * L.stepT * (3 - 2 * L.stepT);
          L.foot.x = lerp(L.from.x, want.x, e); L.foot.z = lerp(L.from.z, want.z, e);
          L.foot.y = lerp(L.from.y, want.y, e) + Math.sin(Math.PI * L.stepT) * (1.0 + speed * 0.09) * (1 - L.curl);
          if (L.stepT >= 1) this._footDown(L.foot, speed);
        }
        foot = L.foot;
      } else {
        // feelers (leg I) and pedipalps: held forward, waving and tapping
        const isPalp = L.def.pad, t = now + (L.sx > 0 ? 0.9 : 0);
        let local;
        if (isPalp) {
          const up2 = P.palpUp;
          local = new Vector3(L.sx * (2.4 + Math.max(0, up2) * 2.2), lerp(-2.6, 4.5, Math.max(0, up2)) * S + Math.sin(t * 2.3) * 0.4, (8.4 - Math.max(0, up2) * 1.5) * S + Math.sin(t * 1.7) * 0.5);
          if (up2 < 0) { // grabbing: pads clamp onto the tank's sides
            const tp = this.game.state.pos, th = this.game.state.heading;
            const tr = new Vector3(Math.cos(th), 0, -Math.sin(th));
            const side = Vector3.Dot(outward, tr) > 0 ? 1 : -1;
            const grip = tp.add(tr.scale(side * 2.4)).add(new Vector3(0, 1.6 + this.game.state.y - tp.y, 0));
            const inv = wm.clone().invert();
            local = Vector3.Lerp(local, Vector3.TransformCoordinates(grip, inv), -up2);
          }
        } else {
          local = new Vector3(L.sx * (3.6 + Math.sin(t * 3.1) * 0.6), (1.6 + Math.sin(t * 2.1) * 0.9 + P.palpUp * 1.2) * S, (8.2 + Math.cos(t * 2.6) * 0.8) * S);
        }
        if (L.curl > 0 || this.mode === "dying" || this.mode === "dead") {
          const c = Math.max(L.curl, this.mode === "dead" ? 1 : 0);
          local = Vector3.Lerp(local, new Vector3(L.sx * 2.5, -1.4 * S, L.rootL.z + 1.5), c);
          L.curl = Math.min(1, L.curl + dt * 0.7);
        }
        foot = Vector3.TransformCoordinates(local, wm);
        if (this.game.state) outOfTank(foot, this.game.state, 0.25, 0); // tips touch the armour, never sink into it
        const gy = T.heightAt(foot.x, foot.z) + 0.2;
        if (foot.y < gy) foot.y = gy;
        if (snap) L.foot.copyFrom(foot);
        L.foot = Vector3.Lerp(L.foot, foot, snap ? 1 : 1 - Math.exp(-dt * 10));
        foot = L.foot;
      }
      // ankle above the foot, tarsus slanting down and out to the sand
      const [a, b, c] = L.segs;
      const ankle = foot.add(up.scale(c * 0.8)).add(outward.scale(c * (L.def.walk ? 0.45 : 0.0)));
      if (!L.def.walk) ankle.copyFrom(foot.subtract(Vector3.TransformNormal(new Vector3(0, -0.25, 1), wm).normalize().scale(c)));
      const pole = up.scale(1.6).add(outward).normalize();
      let { knee, end } = ik2(root, ankle, a, b, pole);
      const st = this.game.state;
      if (st && outOfTank(knee.clone(), st, 0.3, 0)) { // knee would be inside the hull: bend it up and out over the tank
        const r2 = ik2(root, ankle, a, b, up.scale(4).add(outward).normalize()); knee = r2.knee; end = r2.end;
        if (knee.y < st.y + TANK_TOP + 0.3 && outOfTank(knee.clone(), st, 0.3, 0)) outOfTank(knee, st, 0.3, 0);
      }
      placeSeg(L.meshes[0], root, knee, up);
      placeSeg(L.meshes[1], knee, end, up);
      placeSeg(L.meshes[2], end, end.add(foot.subtract(ankle)), up);
    }

    // blob shadow
    this.blob.position.set(this.pos.x, T.heightAt(this.pos.x, this.pos.z) + 0.06, this.pos.z);
    this.blob.rotation.y = this.yaw;
    this._syncBones();
  }

  _footDown(p, speed) {
    if (this.mode === "dying" || this.mode === "dead") return;
    this.dust.emitter = p.clone();
    this.dust.manualEmitCount = Math.round((4 + speed * 0.6) * Q.particles);
    if (this.stepSound <= 0) { this.stepSound = 0.3; this.game.sound?.spider?.("step", p, Math.min(1, 0.3 + speed / 15)); }
  }
}
