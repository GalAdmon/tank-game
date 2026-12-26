// Things that make the tank look like a real IDF Merkava 4 in service:
// Sinai-grey paint with desert dust, the "ball and chain" curtain under the turret bustle,
// rubber mud flaps with the tank's Hebrew marking, chevrons and tank numbers,
// heavy chains on the nose and side skirts and antennas bent over and tied down with rope.
// Coordinates are the model's (front = +Z, left = +X, up = +Y), in metres.
import {
  Vector3, Color3, Color4, Quaternion, Matrix, Axis, MeshBuilder, StandardMaterial, PBRMaterial,
  DynamicTexture, RawTexture, Texture, TransformNode, VertexBuffer, Ray, Mesh,
} from "@babylonjs/core";

const SINAI = [126, 124, 106];  // IDF "Sinai grey": a grey with a khaki-green cast
const SAND = [224, 211, 186];

// ---------------------------------------------------------------- paint and dust
// Repaint the model's olive green as Sinai grey, keeping all of its detail, and dust it with powder.
export async function repaint(tank, scene) {
  const done = new Map();
  const mats = new Set(tank.allMeshes.map((m) => m.material).filter((m) => m && m.albedoTexture));
  for (const mat of mats) {
    if (/track/.test(mat.name)) continue; // tracks keep their own scrolling textures
    const tex = mat.albedoTexture;
    if (!done.has(tex)) done.set(tex, recolour(tex, scene));
    const out = await done.get(tex);
    if (out) mat.albedoTexture = out;
  }
}

async function recolour(tex, scene) {
  await new Promise((r) => (tex.isReady() ? r() : tex.onLoadObservable.addOnce(r)));
  const { width: w, height: h } = tex.getSize();
  let px;
  try { px = new Uint8Array((await tex.readPixels()).buffer); } catch { return null; }
  if (!px || px.length < w * h * 4) return null;
  // how bright the model's green paint is, so Sinai grey ends up as bright as the real thing
  const lums = [];
  for (let i = 0; i < px.length; i += 4 * 7) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    if (g >= r * 0.92 && g > b * 1.05) lums.push(0.3 * r + 0.59 * g + 0.11 * b);
  }
  if (lums.length < 50) return null; // not a painted part
  lums.sort((a, b) => a - b);
  const ref = lums[lums.length >> 1] || 80;
  const out = new Uint8Array(px.length);
  for (let i = 0, p = 0; i < px.length; i += 4, p++) {
    let r = px[i], g = px[i + 1], b = px[i + 2];
    const lum = 0.3 * r + 0.59 * g + 0.11 * b;
    const green = g >= r * 0.92 && g > b * 1.05;
    if (green) {
      const k = Math.min(1.6, lum / ref);
      r = SINAI[0] * k; g = SINAI[1] * k; b = SINAI[2] * k;
    }
    // a film of fine powder everywhere, heavier in patches
    const x = p % w, y = (p / w) | 0;
    const n = (Math.sin(x * 0.045 + y * 0.013) + Math.sin(y * 0.052 - x * 0.021) + Math.sin((x + y) * 0.11)) / 3;
    const dust = 0.03 + 0.03 * n; // the main dust layer is added in the material (lighting.js)
    out[i] = r + (SAND[0] - r) * dust; out[i + 1] = g + (SAND[1] - g) * dust; out[i + 2] = b + (SAND[2] - b) * dust;
    out[i + 3] = px[i + 3];
  }
  const t = RawTexture.CreateRGBATexture(out, w, h, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  t.wrapU = tex.wrapU; t.wrapV = tex.wrapV;
  t.coordinatesIndex = tex.coordinatesIndex;
  t.uScale = tex.uScale; t.vScale = tex.vScale; t.uOffset = tex.uOffset; t.vOffset = tex.vOffset;
  return t;
}

// ---------------------------------------------------------------- small helpers
function mat(scene, name, rgb, rough = 0.85, metal = 0) {
  const m = new PBRMaterial(name, scene);
  m.albedoColor = new Color3(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
  m.roughness = rough; m.metallic = metal;
  return m;
}
const spring = (s, target, dt, k = 40, damp = 6) => {
  const n = Math.ceil(dt / 0.01), h = dt / n; // small steps keep it stable on slow frames
  for (let i = 0; i < n; i++) { s.v += ((target - s.x) * k - s.v * damp) * h; s.x += s.v * h; }
};

// ---------------------------------------------------------------- ball-and-chain curtain
// Chains with steel balls hanging all round the turret bustle; they swing as the tank moves.
const CHAIN_TOP_Y = 2.0, LINKS = 4, LINK = 0.048;

export class Chains {
  constructor(scene, tank) {
    this.turret = tank.turret;
    // find the lower edge of the turret's rear basket by feeling for it with rays from outside,
    // all the way round the back, then hang a chain every few centimetres just outside it
    const turretMeshes = tank.turret.getChildMeshes().filter((m) => m.getTotalVertices() > 0);
    tank.turret.computeWorldMatrix(true);
    const toLocal = tank.turret.getWorldMatrix().clone().invert();
    const centre = new Vector3(0, CHAIN_TOP_Y, -2.7);
    const ring = [];
    for (let a = -110; a <= 110; a += 1.5) {
      const r = (a * Math.PI) / 180;
      const dir = new Vector3(Math.sin(r), 0, -Math.cos(r)); // pointing out from the centre, round the back
      const hit = scene.pickWithRay(new Ray(centre.add(dir.scale(4)), dir.scale(-1), 4), (m) => turretMeshes.includes(m));
      if (hit?.hit) ring.push(hit.pickedPoint.add(dir.scale(0.035)));
    }
    const pts = [];
    let last = null;
    for (const p of ring) {
      if (last && Vector3.Distance(last, p) < 0.075) continue;
      pts.push(Vector3.TransformCoordinates(p, toLocal));
      last = p;
    }
    const steel = mat(scene, "chainSteel", [70, 66, 58], 0.55, 0.7);
    const ballMat = mat(scene, "ballSteel", [92, 86, 72], 0.6, 0.6);
    this.link = MeshBuilder.CreateTorus("chainLink", { diameter: LINK, thickness: 0.011, tessellation: 8 }, scene);
    this.link.scaling.set(0.75, 1, 1.4);
    this.link.bakeCurrentTransformIntoVertices();
    this.link.material = steel;
    this.ball = MeshBuilder.CreateSphere("chainBall", { diameter: 0.075, segments: 6 }, scene);
    this.ball.material = ballMat;
    for (const m of [this.link, this.ball]) { m.parent = this.turret; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; }
    this.chains = pts.map((p, i) => ({
      top: p, len: LINKS + (i % 2), // slightly different lengths, like the real thing
      ax: { x: 0, v: 0 }, az: { x: 0, v: 0 },
    }));
    const nLinks = this.chains.reduce((s, c) => s + c.len, 0);
    this.linkBuf = new Float32Array(nLinks * 16);
    this.ballBuf = new Float32Array(this.chains.length * 16);
    this.link.thinInstanceSetBuffer("matrix", this.linkBuf, 16, false);
    this.ball.thinInstanceSetBuffer("matrix", this.ballBuf, 16, false);
    this._m = new Matrix(); this._q = new Quaternion();
    this.driven = { ax: { x: 0, v: 0 }, az: { x: 0, v: 0 } };
    this.update(1 / 60, 0, 0, 0);
  }

  // accel: tank's forward acceleration (m/s²), side: sideways (m/s²), spin: turret turn speed (rad/s)
  update(dt, accel, side, spin, turretYaw = 0) {
    // forces in turret coordinates: the chains lag behind what the tank does
    const c = Math.cos(turretYaw), s = Math.sin(turretYaw);
    const fz = -(accel * c + side * s), fx = -(-accel * s + side * c);
    // the same swing without the turret's part in it, for the sound
    spring(this.driven.ax, Math.max(-0.9, Math.min(0.9, fz * 0.06)), dt, 30, 3);
    spring(this.driven.az, Math.max(-0.9, Math.min(0.9, -fx * 0.06)), dt, 30, 3);
    let li = 0;
    this.chains.forEach((ch, idx) => {
      const out = Math.atan2(ch.top.x, ch.top.z + 1.5); // swinging out from turret spin
      const jig = Math.sin(performance.now() * 0.011 + idx * 1.7) * 0.02; // rattle on the move
      spring(ch.ax, Math.max(-0.9, Math.min(0.9, fz * 0.06 + spin * 0.25 * Math.cos(out))) + jig * Math.min(1, Math.abs(accel) + 0.3), dt, 30, 3);
      spring(ch.az, Math.max(-0.9, Math.min(0.9, -fx * 0.06 - spin * 0.25 * Math.sin(out))), dt, 30, 3);
      Quaternion.RotationYawPitchRollToRef(0, ch.ax.x, ch.az.x, this._q);
      const down = Vector3.TransformNormal(new Vector3(0, -1, 0), Matrix.FromQuaternionToRef(this._q, this._m));
      for (let k = 0; k < ch.len; k++) {
        const p = ch.top.add(down.scale((k + 0.5) * LINK * 0.82));
        const twist = Quaternion.RotationAxis(Axis.Y, (k % 2) * Math.PI / 2);
        Matrix.ComposeToRef(Vector3.OneReadOnly, this._q.multiply(twist), p, this._m);
        this._m.copyToArray(this.linkBuf, li++ * 16);
      }
      const end = ch.top.add(down.scale(ch.len * LINK * 0.82 + 0.04));
      Matrix.ComposeToRef(Vector3.OneReadOnly, Quaternion.Identity(), end, this._m);
      this._m.copyToArray(this.ballBuf, idx * 16);
    });
    this.link.thinInstanceBufferUpdated("matrix");
    this.ball.thinInstanceBufferUpdated("matrix");
    // how hard driving swings the chains (rad/s): the sound plays the rattle only while they really swing.
    // The turret's own starts and stops don't count: Gal heard them as an odd metallic knock.
    this.swing = Math.abs(this.driven.ax.v) + Math.abs(this.driven.az.v);
  }
}

// ---------------------------------------------------------------- mud flaps with the tank's marking
// The tank's marking (number + Hebrew letter) shows the commander's rank. In the game it is the player's level:
// start at 3ד (Gal, 2026-12-21; was 3ב), then 2ד, 1ד, ד and up. Same marking on the turret and the mud flaps.
export const RANKS = ["3ד", "2ד", "1ד", "ד"];
let MARK = RANKS[0];
const markTextures = []; // every texture that shows the marking, redrawn when the rank changes
// Hand-painted marking (Gal 2026-12-21): white brushed frame, white letters with a thinner black outline,
// uneven paint edges and streaks, then a poodra dust film over it all, but still readable.
function paintMark(c, mark, box, font, cx, cy) {
  const [x0, y0, w, h] = box, fs = parseFloat(font.match(/(\d+)px/)[1]);
  const wob = () => (Math.random() - 0.5) * fs * 0.025;
  // brushed frame: a few slightly wobbly passes, not a ruler-straight line
  c.save(); c.lineCap = "round"; c.lineJoin = "round";
  for (let pass = 0; pass < 3; pass++) {
    c.strokeStyle = `rgba(238,234,222,${pass ? 0.35 : 0.85})`;
    c.lineWidth = fs * (pass ? 0.035 : 0.06);
    c.beginPath();
    const pts = [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h], [x0, y0]];
    pts.forEach(([px, py], i) => {
      if (!i) { c.moveTo(px + wob(), py + wob()); return; }
      const [qx, qy] = pts[i - 1];
      for (let k = 1; k <= 6; k++) c.lineTo(qx + (px - qx) * k / 6 + wob(), qy + (py - qy) * k / 6 + wob());
    });
    c.stroke();
  }
  c.restore();
  // letters on their own layer, so brush streaks only thin the paint and never the plate.
  // Each glyph is drawn alone and scaled to ONE height (Arial digits stand taller than Hebrew letters),
  // then sliced into strips nudged sideways and slightly softened: a hand-painted, not printed, look.
  const L = document.createElement("canvas"); L.width = c.canvas.width; L.height = c.canvas.height;
  const l = L.getContext("2d");
  const chars = [...mark].reverse(); // Hebrew reads right to left: first character sits rightmost
  const capH = fs * 0.62, gap = fs * 0.1;
  const glyphs = chars.map((ch) => {
    const G = document.createElement("canvas"), pad = Math.ceil(fs * 0.25);
    const g = G.getContext("2d"); g.font = font;
    const m = g.measureText(ch), gh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const gw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    const k = capH / Math.max(1, gh);
    G.width = Math.ceil(gw * k + pad * 2); G.height = Math.ceil(capH + pad * 2);
    g.font = font; g.lineJoin = "round"; g.lineCap = "round";
    g.setTransform(k, 0, 0, k, pad + m.actualBoundingBoxLeft * k, pad + m.actualBoundingBoxAscent * k);
    g.strokeStyle = "rgba(14,13,11,0.9)"; g.lineWidth = fs * 0.07 / k; // thin black outline, thinner than the frame
    g.strokeText(ch, 0, 0);
    for (let n = 0; n < 4; n++) { // uneven brushed edge: a few slightly shifted coats
      g.fillStyle = `rgba(240,236,224,${n ? 0.35 : 1})`;
      g.fillText(ch, wob() * 1.5 / k, wob() * 1.5 / k);
    }
    return { G, w: gw * k, pad };
  });
  const total = glyphs.reduce((t, q) => t + q.w, 0) + gap * (glyphs.length - 1);
  let x = cx - total / 2;
  l.filter = `blur(${Math.max(0.6, fs * 0.006)}px)`; // softer, less razor-sharp edges
  for (const q of glyphs) {
    const tilt = (Math.random() - 0.5) * 0.05, gy = cy - capH / 2 + wob();
    l.save(); l.translate(x + q.w / 2, cy); l.rotate(tilt); l.translate(-(x + q.w / 2), -cy);
    // the hand wavers a little down each stroke: thin strips on a smooth wave, no steps
    const amp = fs * 0.014, f1 = 6 + Math.random() * 4, f2 = 15 + Math.random() * 8, ph = Math.random() * 6.3;
    for (let sy = 0; sy < q.G.height; sy += 2) {
      const v = sy / q.G.height, dx = amp * (Math.sin(v * f1 + ph) + 0.4 * Math.sin(v * f2 + ph * 2));
      l.drawImage(q.G, 0, sy, q.G.width, 2, Math.round((x - q.pad + dx) * 2) / 2, Math.round(gy - q.pad) + sy, q.G.width, 2);
    }
    l.restore();
    x += q.w + gap;
  }
  l.filter = "none";
  l.globalCompositeOperation = "destination-out"; // dry-brush streaks across the strokes
  for (let k = 0; k < 18; k++) {
    l.fillStyle = `rgba(0,0,0,${0.08 + Math.random() * 0.15})`;
    l.fillRect(cx - fs * 1.4 + Math.random() * fs * 2.8, cy - fs * 0.6 + Math.random() * fs * 1.2, fs * (0.2 + Math.random() * 0.6), Math.max(1, fs * 0.012));
  }
  c.drawImage(L, 0, 0);
}
function dustOver(c, W, H) {
  c.fillStyle = "rgba(214,200,172,0.16)"; c.fillRect(0, 0, W, H); // fine powder film
  const g = c.createLinearGradient(0, H * 0.45, 0, H);
  g.addColorStop(0, "rgba(214,200,172,0)"); g.addColorStop(1, "rgba(214,200,172,0.42)");
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let k = 0; k < 7; k++) { // soft blotches
    const x = Math.random() * W, y = Math.random() * H, r = (0.1 + Math.random() * 0.2) * Math.min(W, H);
    const b = c.createRadialGradient(x, y, 0, x, y, r);
    b.addColorStop(0, "rgba(214,200,172,0.22)"); b.addColorStop(1, "rgba(214,200,172,0)");
    c.fillStyle = b; c.fillRect(0, 0, W, H);
  }
  for (let k = 0; k < W * H / 260; k++) { // specks
    c.fillStyle = `rgba(${Math.random() < 0.7 ? "220,206,178" : "70,62,50"},${0.15 + Math.random() * 0.3})`;
    c.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random(), 1 + Math.random());
  }
}

function flapTexture(scene, text, short = false) {
  const W = 128, H = short ? 96 : 192;
  const t = new DynamicTexture("flapTex", { width: W, height: H }, scene, true);
  t.draw = (mark) => {
    const c = t.getContext();
    c.fillStyle = "#26231f"; c.fillRect(0, 0, W, H);
    // rubber texture: faint ribs and dust settled at the bottom
    for (let y = 0; y < H; y += 6) { c.fillStyle = `rgba(255,255,255,${0.025 + (y % 12 ? 0 : 0.02)})`; c.fillRect(0, y, W, 2); }
    const cy = short ? H * 0.52 : H * 0.42;
    if (mark) paintMark(c, mark, [10, cy - 38, W - 20, 76], "bold 56px 'Arial Hebrew', 'Noto Sans Hebrew', 'FreeSans', 'DejaVu Sans', sans-serif", W / 2, cy + 2);
    dustOver(c, W, H);
    t.update(true);
  };
  t.draw(text);
  if (text) markTextures.push(t);
  return t;
}

// change the marking everywhere (called when the player goes up a level)
export function setRank(i) {
  MARK = RANKS[Math.max(0, Math.min(RANKS.length - 1, i))];
  for (const t of markTextures) t.draw(MARK);
}

export class MudFlaps {
  constructor(scene, tank) {
    const mat = (name, short) => {
      const m = new StandardMaterial(name, scene);
      m.diffuseTexture = flapTexture(scene, MARK, short);
      m.specularColor = new Color3(0.05, 0.05, 0.05);
      m.backFaceCulling = false;
      return m;
    };
    const rearMat = mat("flapMat", true), frontMat = mat("flapFront", true);
    // the front ones read mirrored otherwise. Flipping the texture, not the mesh: a mirrored mesh lit from behind went black
    frontMat.diffuseTexture.wrapU = 1; frontMat.diffuseTexture.uScale = -1; // wrap, or the flip shows only the edge pixels (DynamicTexture clamps by default)
    this.flaps = [];
    // [x, top y, z, facing]: in front of and behind each track, hanging from the track guards
    const spots = [
      [1.52, 1.36, 4.0, 1], [-1.52, 1.36, 4.0, 1],
      [1.52, 1.38, -3.75, -1], [-1.52, 1.38, -3.75, -1],
    ];
    for (const [x, y, z, face] of spots) {
      const hinge = new TransformNode("flapHinge", scene);
      hinge.parent = tank.root;
      hinge.position.set(x, y, z);
      // Gal's photos: the front flaps are short, only big enough to carry the marking
      const h = 0.34; // short, only for the marking (Gal's photos), front and back
      const p = MeshBuilder.CreatePlane("flap", { width: 0.5, height: h, sideOrientation: Mesh.DOUBLESIDE }, scene);
      p.parent = hinge;
      p.position.y = -h / 2;
      // the plane faces -Z; front flaps face forward, rear flaps backward. Text reads from outside.
      p.rotation.y = face > 0 ? Math.PI : 0;
      p.material = face > 0 ? frontMat : rearMat; // every flap carries the marking
      p.isPickable = false;
      this.flaps.push({ hinge, face, s: { x: 0, v: 0 } });
    }
  }

  // speed m/s, accel m/s²
  update(dt, speed, accel) {
    for (const f of this.flaps) {
      // wind pushes flaps back at speed; braking swings them forward
      const target = (-speed * 0.022 - accel * 0.03) * (f.face > 0 ? 1 : 1);
      spring(f.s, Math.max(-0.7, Math.min(0.6, target)) + Math.sin(performance.now() * 0.013 + f.hinge.position.x * 3) * 0.015 * Math.min(1, Math.abs(speed) / 3), dt, 25, 4);
      f.hinge.rotation.x = f.s.x;
    }
  }
}

// ---------------------------------------------------------------- chevron and markings on the turret sides
// Painted with decals so they follow the slopes of the armour.
export function turretMarkings(scene, tank) {
  const t = new DynamicTexture("chevron", { width: 256, height: 256 }, scene, true);
  const c = t.getContext();
  c.clearRect(0, 0, 256, 256);
  c.strokeStyle = "rgba(236,232,220,0.92)";
  c.lineWidth = 26; c.lineJoin = "miter";
  c.beginPath(); c.moveTo(40, 190); c.lineTo(128, 70); c.lineTo(216, 190); c.stroke(); // inverted V
  t.hasAlpha = true; t.update(true);
  const m = new StandardMaterial("chevronMat", scene);
  m.diffuseTexture = t; m.useAlphaFromDiffuseTexture = true;
  m.zOffset = -4; m.specularColor = new Color3(0, 0, 0); m.backFaceCulling = false;

  // big white tank number, as IDF tanks carry it on the turret sides and the back of the basket
  const num = new DynamicTexture("turretNumber", { width: 512, height: 256 }, scene, true);
  num.draw = (mark) => {
    const lc = num.getContext();
    // Gal's photos: a green plate with the marking in white
    lc.fillStyle = "#64724b"; lc.fillRect(0, 0, 512, 256);
    paintMark(lc, mark, [20, 20, 472, 216], "bold 170px 'Arial Hebrew', 'Noto Sans Hebrew', 'FreeSans', 'DejaVu Sans', sans-serif", 256, 136);
    dustOver(lc, 512, 256);
    num.update(true);
  };
  num.wrapU = 1; num.uScale = -1; num.draw(MARK); markTextures.push(num);
  const nm = m.clone("numberMat"); nm.diffuseTexture = num;
  // cut-out instead of see-through: drawn with the solid parts, so it never flickers or vanishes behind dust
  nm.emissiveColor = new Color3(0.12, 0.12, 0.1); // painted plate stays readable in the turret shadow
  nm.transparencyMode = 0; nm.useAlphaFromDiffuseTexture = false; nm.zOffset = 0; nm.backFaceCulling = true; // no mirrored text from behind // a solid plate: always visible, never sorted behind dust

  const fromModel = (x) => x.getTotalVertices() > 0 && /^Object_/.test(x.name); // not the chains or other added parts
  const turretMeshes = tank.turret.getChildMeshes().filter(fromModel);
  const hullMeshes = tank.root.getChildMeshes().filter((x) => fromModel(x) && !turretMeshes.includes(x));
  tank.root.computeWorldMatrix(true);
  const wm = tank.root.getWorldMatrix();
  // The turret side slopes and has bolt-on boxes, so a plate set on the surface at its middle got covered at one end
  // (Gal). Stand the plate just in front of the nearest thing anywhere across its face, so nothing can hide it.
  const anyMesh = (mm) => mm.isEnabled() && mm.getTotalVertices() > 0 && mm.name !== "marking";
  const nearest = (local, dirLocal, along, size) => {
    let best = Infinity;
    for (const u of [-0.95, -0.5, 0, 0.5, 0.95]) for (const v of [-0.45, 0, 0.45]) {
      const o = local.add(along.scale(u * size)).add(new Vector3(0, v * size, 0));
      const h = scene.pickWithRay(new Ray(Vector3.TransformCoordinates(o, wm), Vector3.TransformNormal(dirLocal, wm).normalize(), 4), anyMesh);
      if (h?.hit) best = Math.min(best, h.distance);
    }
    return best;
  };
  const place = (local, dirLocal, size, material, meshes, parent, flat = false, fallback = null, along = null) => {
    const origin = Vector3.TransformCoordinates(local, wm);
    const dir = Vector3.TransformNormal(dirLocal, wm).normalize();
    const hit = scene.pickWithRay(new Ray(origin, dir, 4), (mm) => meshes.includes(mm));
    if (flat && along) { // in front of whatever sticks out furthest across the plate
      const d = nearest(local, dirLocal, along, size);
      if (isFinite(d) && (!hit?.hit || d < hit.distance)) { hit.hit = true; hit.pickedPoint = origin.add(dir.scale(d - 0.01)); }
    }
    if (flat) { // a flat plate: the basket side is open mesh, too thin for a decal
      // if the ray misses (it slipped through the open basket), use the known outer face of the bustle
      const at = hit?.hit ? hit.pickedPoint : Vector3.TransformCoordinates(fallback, wm);
      const q = MeshBuilder.CreatePlane("marking", { width: size * 2, height: size }, scene);
      q.position.copyFrom(at.subtract(dir.scale(0.04)));
      q.lookAt(q.position.add(dir)); // face out (the plane's front looks down -z)
      // seen from outside, not mirrored: the texture is flipped (num.uScale) rather than the plate, so its lighting stays right
      q.material = material; q.isPickable = false; q.setParent(parent);
      return;
    }
    if (!hit?.hit) return;
    const d = MeshBuilder.CreateDecal("marking", hit.pickedMesh, {
      position: hit.pickedPoint, normal: hit.getNormal(true), size: new Vector3(size, size, 0.6), angle: 0,
    });
    d.material = material;
    d.isPickable = false;
    d.setParent(parent);
  };
  for (const sx of [1, -1]) {
    place(new Vector3(sx * 3.5, 2.33, -2.25), new Vector3(-sx, 0, 0), 0.5, nm, turretMeshes, tank.turret, true, new Vector3(sx * 1.47, 2.33, -2.25), new Vector3(0, 0, 1)); // number on the bustle side
    place(new Vector3(sx * 3.5, 1.0, 2.35), new Vector3(-sx, 0, 0), 0.55, m, hullMeshes, tank.root);        // chevron at the front of the skirt
  }
  place(new Vector3(0, 2.32, -6), new Vector3(0, 0, 1), 0.45, nm, turretMeshes, tank.turret, true, new Vector3(0, 2.32, -3.82), new Vector3(1, 0, 0));               // number on the back
}

// ---------------------------------------------------------------- heavy chains
// From Gal's reference photos: a towing chain hangs in a U between the two front tow hooks, and heavy
// chain is draped in swags along the top of both side skirts.
function chainLinks(scene, name, paths, material, parent) {
  const LINK = 0.095; // link pitch, m: heavy towing chain
  const link = MeshBuilder.CreateTorus(name, { diameter: 0.085, thickness: 0.022, tessellation: 8 }, scene);
  link.scaling.set(1, 1, 1.45); link.bakeCurrentTransformIntoVertices(); // oval links
  link.material = material; link.parent = parent; link.isPickable = false; link.alwaysSelectAsActiveMesh = true;
  const mats = [];
  for (const pts of paths) {
    // walk the path at even steps
    let acc = 0, n = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], seg = Vector3.Distance(a, b), dir = b.subtract(a).normalize();
      while (acc <= seg) {
        const p = a.add(dir.scale(acc));
        // link lies along the chain, every other one turned 90 degrees round it
        const q = Quaternion.FromLookDirectionLH(dir, Vector3.Up());
        const roll = Quaternion.RotationAxis(Axis.Z, n % 2 ? Math.PI / 2 : 0);
        mats.push(Matrix.Compose(Vector3.One(), q.multiply(roll), p));
        acc += LINK; n++;
      }
      acc -= seg;
    }
  }
  const buf = new Float32Array(mats.length * 16);
  mats.forEach((mm, i) => mm.copyToArray(buf, i * 16));
  link.thinInstanceSetBuffer("matrix", buf, 16, true);
  return link;
}
const sag = (a, b, depth, steps = 16) => Array.from({ length: steps + 1 }, (_, k) => {
  const t = k / steps;
  return Vector3.Lerp(a, b, t).add(new Vector3(0, -depth * 4 * t * (1 - t), 0));
});

export function towCables(scene, tank) {
  const chainMat = mat(scene, "chainMat", [74, 70, 60], 0.55, 0.55);
  const hookMat = mat(scene, "hookMat", [60, 58, 50], 0.7, 0.4);
  const paths = [];
  // front: between the tow hooks on the nose plate
  const hooks = [new Vector3(0.95, 1.12, 3.97), new Vector3(-0.95, 1.12, 3.97)];
  paths.push(sag(hooks[0], hooks[1], 0.42, 24));
  // (the model already has the hooks on its nose plate)
  // sides: swags hooked on every ~1.2 m along the top of the skirt
  const hookBoxes = [];
  for (const sx of [1, -1]) {
    const x = sx * 2.06, zs = [-2.85, -1.65, -0.45, 0.75, 1.95, 3.0];
    for (let i = 1; i < zs.length; i++) paths.push(sag(new Vector3(x, 1.46, zs[i - 1]), new Vector3(x, 1.46, zs[i]), 0.17));
    for (const z of zs) {
      const b = MeshBuilder.CreateBox("chainHook", { width: 0.05, height: 0.09, depth: 0.06 }, scene);
      b.position.set(x, 1.47, z); hookBoxes.push(b);
    }
  }
  const hooksMesh = Mesh.MergeMeshes(hookBoxes, true); // one draw for all of them
  hooksMesh.parent = tank.root; hooksMesh.material = hookMat; hooksMesh.isPickable = false;
  chainLinks(scene, "heavyChain", paths, chainMat, tank.root);
}

// ---------------------------------------------------------------- antennas bent over and tied down
// [base, where the tip is tied down to] in hull coordinates. Bases come from the model.
// Only two, on the outer sides of the turret (Gal 2026-12-26: the model's seven were too many).
const ANTENNAS = [
  [[-1.68, 2.76, -2.20], [-1.45, 2.74, -0.55]],
  [[1.72, 2.73, -1.91], [1.45, 2.74, -0.40]],
];

export class Antennas {
  constructor(scene, tank) {
    this.scene = scene;
    const model = scene.getMeshByName("Object_44");
    if (model) keepBases(model, ANTENNAS.map(([b]) => b)); // drop the model's straight whips and the unused feet
    const pivot = tank.turret.position;
    this.parent = tank.turret;
    this.whipMat = mat(scene, "whipMat", [40, 40, 38], 0.6, 0.3);
    this.ropeMat = mat(scene, "ropeMat", [96, 92, 64], 0.95, 0);
    this.items = ANTENNAS.map(([b, a], i) => {
      const base = new Vector3(...b).subtract(pivot), anchor = new Vector3(...a).subtract(pivot);
      const it = { base, anchor, sx: { x: 0, v: 0 }, sz: { x: 0, v: 0 }, phase: i * 1.3, r: { x: 0, v: 0 }, at: Infinity };
      it.path = this._whip(it); it.rope = this._rope(it);
      it.whip = MeshBuilder.CreateTube("whip", { path: it.path, radius: 0.008, tessellation: 5, updatable: true }, scene);
      it.cord = MeshBuilder.CreateTube("rope", { path: it.rope, radius: 0.01, tessellation: 4, updatable: true }, scene);
      for (const [mm, mt] of [[it.whip, this.whipMat], [it.cord, this.ropeMat]]) {
        mm.parent = this.parent; mm.material = mt; mm.isPickable = false; mm.alwaysSelectAsActiveMesh = true;
      }
      return it;
    });
    // a green pennant tied on one whip, as in Gal's reference photo
    const pm = new StandardMaterial("pennantMat", scene);
    pm.diffuseColor = new Color3(0.12, 0.62, 0.32); pm.specularColor = new Color3(0, 0, 0); pm.backFaceCulling = false;
    this.pennant = MeshBuilder.CreatePlane("pennant", { width: 0.22, height: 0.06 }, scene);
    this.pennant.material = pm; this.pennant.parent = this.parent; this.pennant.isPickable = false;
    this.pennant.setPivotPoint(new Vector3(-0.11, 0, 0));
    this.flagOn = this.items[0];
  }

  // the crew unties them when the game starts (Gal): one after another the ropes come off and each whip
  // springs up straight, overshoots and wobbles before it settles, swaying with the tank from then on
  release() {
    if (this.released) return;
    this.released = true;
    const now = performance.now() / 1000;
    this.items.forEach((it, i) => (it.at = now + 0.5 + i * 0.22 + Math.random() * 0.12));
  }

  // a whip 2 m long. Tied: rising from its base and arching over to the anchor. Free: standing up, leaning
  // back a little; r blends the two (and overshoots past upright while it springs up); sway bends it
  _whip(it) {
    const pts = [], r = it.r.x, sw = new Vector3(it.sx.x, 0, it.sz.x);
    const tiedTip = it.anchor.add(new Vector3(0, 0.35, 0)).add(sw.scale(0.6));
    const freeTip = it.base.add(new Vector3(0, 2.0, -0.12)).add(sw.scale(2.2));
    const tiedUp = it.base.add(new Vector3(0, 0.95, 0)).add(tiedTip.subtract(it.base).scale(0.2)).add(sw);
    const freeUp = it.base.add(new Vector3(0, 1.0, -0.02)).add(sw.scale(0.6));
    const tip = Vector3.Lerp(tiedTip, freeTip, r), up = Vector3.Lerp(tiedUp, freeUp, r);
    if (r > 0.02) { const L = tip.subtract(it.base), n = L.length(); if (n > 2.0) tip.copyFrom(it.base.add(L.scale(2.0 / n))); } // a whip can't stretch
    for (let k = 0; k <= 14; k++) {
      const t = k / 14, u = 1 - t;
      pts.push(it.base.scale(u * u).add(up.scale(2 * u * t)).add(tip.scale(t * t)));
    }
    return pts;
  }
  _rope(it) {
    // once untied, the cord stays knotted on the anchor and hangs down as a short loose end
    const a = it.at < Infinity ? it.anchor.add(new Vector3(0.02, -0.14, 0.03)) : it.path ? it.path[it.path.length - 1] : it.anchor.add(new Vector3(0, 0.35, 0));
    const b = it.anchor, pts = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      pts.push(Vector3.Lerp(a, b, t).add(new Vector3(0, -Math.sin(t * Math.PI) * 0.04, 0))); // slight sag
    }
    return pts;
  }

  update(dt, accel, side) {
    this.turn = (this.turn || 0) + 1;
    // pennant: rides the whip, streams back and flutters
    const fp = this.flagOn.path[9], tm = performance.now() / 1000;
    this.pennant.position.set(fp.x + 0.11, fp.y, fp.z);
    this.pennant.rotation.set(Math.sin(tm * 9) * 0.5, Math.PI / 2 + 0.4 + Math.sin(tm * 5.3) * 0.25, Math.sin(tm * 13) * 0.15);
    for (const [i, it] of this.items.entries()) {
      const shake = Math.sin(performance.now() * 0.009 + it.phase) * 0.03 * Math.min(1, Math.abs(accel) * 0.3 + 0.2);
      const free = tm >= it.at, springing = free && (Math.abs(1 - it.r.x) > 0.003 || Math.abs(it.r.v) > 0.01);
      if (free) spring(it.r, 1, dt, 55, 2.6); // whippy: overshoots and wobbles
      const lim = free ? 0.22 : 0.35, soft = free ? 9 : 18; // standing whips sway more slowly
      spring(it.sz, Math.max(-lim, Math.min(lim, -accel * 0.03 * (free ? 0.6 : 1))) + shake, dt, soft, free ? 1.4 : 2.2);
      spring(it.sx, Math.max(-lim, Math.min(lim, -side * 0.03 * (free ? 0.6 : 1))), dt, soft, free ? 1.4 : 2.2);
      // rebuilding the bent tubes is the costly part: skip it while the whip has barely moved
      const moved = Math.abs(it.sx.x - (it.lx ?? 9)) + Math.abs(it.sz.x - (it.lz ?? 9));
      // and spread the rebuilds: each whip is redrawn every third update at most
      if (!springing && !(free && !it.untied) && (moved < 0.006 || (this.turn + i) % 3)) continue;
      if (free) it.untied = true;
      it.lx = it.sx.x; it.lz = it.sz.x;
      it.path = this._whip(it);
      it.rope = this._rope(it);
      MeshBuilder.CreateTube("whip", { path: it.path, radius: 0.008, instance: it.whip });
      MeshBuilder.CreateTube("rope", { path: it.rope, radius: 0.01, instance: it.cord });
    }
  }
}

// keeps only the parts of the mesh that sit right at one of the given antenna bases, below the whip
function keepBases(mesh, bases) {
  const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
  const idx = mesh.getIndices();
  if (!pos || !idx) return;
  mesh.computeWorldMatrix(true);
  const wm = mesh.getWorldMatrix(), v = new Vector3();
  const near = new Uint8Array(pos.length / 3);
  for (let i = 0; i < near.length; i++) {
    Vector3.TransformCoordinatesFromFloatsToRef(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], wm, v);
    near[i] = v.y < 3.2 && bases.some(([x, , z]) => Math.hypot(v.x - x, v.z - z) < 0.2) ? 1 : 0;
  }
  const keep = [];
  for (let t = 0; t < idx.length; t += 3) {
    if (near[idx[t]] && near[idx[t + 1]] && near[idx[t + 2]]) keep.push(idx[t], idx[t + 1], idx[t + 2]);
  }
  mesh.setIndices(keep);
}
