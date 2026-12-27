// A thin white halo round the tank while smoke or dust hides it, so the player never loses it (Gal 2026-12-24).
//
// Seen in other games: World of Tanks draws an outline round a vehicle's hull and turret and leaves the thin fittings
// out of it, so the shape reads at a glance. Here it shows only while the tank is really hidden and fades away when
// the air clears.
//
// How it works: a simplified copy of the tank (hull, turret, gun, in one flat colour) is drawn into a separate picture,
// and the edge of that shape is painted on the screen after the smoke. Nothing extra is drawn while the tank is in view.
import { Constants, Matrix, Mesh, ParticleSystem, RenderTargetTexture, ShaderMaterial, Effect, Vector2, Vector3, Vector4, VertexBuffer, VertexData, Color4 } from "@babylonjs/core";
import { canvasSize } from "./canvassize.js";

const GRID = 0.05;                 // m: details smaller than this are left out of the simplified copy
const THIN = /whip|rope|pennant|^Object_44/; // antennas, their feet and cords would only clutter the outline
const SHOW = 0.62, HIDE = 0.48;    // how much of the tank must be covered to bring the halo up, and to let it go
const PUFF = 0.75;                 // how solid the middle of one smoke picture is
const POINTS = [[0, 1.2, 2.8], [0, 1.2, -2.8], [1.6, 1.2, 0], [-1.6, 1.2, 0], [0, 2.4, -0.6], [0, 2.3, 4]].map((p) => new Vector3(...p));
const REACH = [-6.5, 6.5].flatMap((x) => [-0.2, 5].flatMap((y) => [-6.5, 8].map((z) => new Vector3(x, y, z)))); // all the tank can fill, gun turned any way

Effect.ShadersStore.haloMaskVertexShader = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
void main() { gl_Position = worldViewProjection * vec4(position, 1.0); }`;
Effect.ShadersStore.haloMaskFragmentShader = `
precision highp float;
void main() { gl_FragColor = vec4(1.0); }`;
Effect.ShadersStore.haloVertexShader = `
precision highp float;
attribute vec3 position;
uniform vec4 rect;
varying vec2 vUv;
void main() {
  vec2 p = mix(rect.xy, rect.zw, position.xy);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;
Effect.ShadersStore.haloFragmentShader = `
precision highp float;
varying vec2 vUv;
uniform sampler2D mask;
uniform vec2 px;
uniform float strength;
void main() {
  float inside = texture2D(mask, vUv).r, line = 0.0, near = 0.0, far = 0.0;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 0.5235988;
    vec2 d = vec2(cos(a), sin(a)) * px;
    line = max(line, texture2D(mask, vUv + d * 1.3).r);
    near += texture2D(mask, vUv + d * 3.0).r / 12.0;
    far += texture2D(mask, vUv + d * 6.0).r / 12.0;
  }
  float white = max(line, min(1.0, near + far) * 0.45) * (1.0 - inside);
  white *= smoothstep(0.0, 0.08, far) * (1.0 - smoothstep(0.7, 0.85, far)); // no loose specks, and a small gap inside the tank is not its edge
  float shade = inside * (1.0 - min(near, far)) * 0.4 * smoothstep(0.1, 0.3, far); // a soft shade just inside, or the white would be lost on white smoke
  float a = max(white, shade) * strength;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vec3(white > shade ? 1.0 : 0.3), a);
}`;

// one light mesh out of many: corners closer together than GRID are merged, and triangles that vanish are dropped
function simplify(name, parent, meshes, scene) {
  const toLocal = parent.computeWorldMatrix(true).clone().invert();
  const cells = new Map(), pos = [], idx = [], m = new Matrix(), v = new Vector3();
  for (const mesh of meshes) {
    const p = mesh.getVerticesData(VertexBuffer.PositionKind), t = mesh.getIndices();
    if (!p || !t) continue;
    mesh.computeWorldMatrix(true).multiplyToRef(toLocal, m);
    const map = new Uint32Array(p.length / 3);
    for (let i = 0; i < map.length; i++) {
      Vector3.TransformCoordinatesFromFloatsToRef(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], m, v);
      const key = (Math.round(v.x / GRID) + 512) * 1048576 + (Math.round(v.y / GRID) + 512) * 1024 + Math.round(v.z / GRID) + 512;
      let n = cells.get(key);
      if (n === undefined) { cells.set(key, (n = pos.length / 3)); pos.push(v.x, v.y, v.z); }
      map[i] = n;
    }
    for (let i = 0; i < t.length; i += 3) {
      const a = map[t[i]], b = map[t[i + 1]], c = map[t[i + 2]];
      if (a !== b && b !== c && a !== c) idx.push(a, b, c);
    }
  }
  const out = new Mesh(name, scene), data = new VertexData();
  data.positions = pos; data.indices = idx; data.applyToMesh(out);
  out.parent = parent; out.isPickable = false;
  out.layerMask = 0; // never on the screen itself, only in the mask picture
  return out;
}

export class Halo {
  constructor(scene, tank, camera) {
    this.scene = scene; this.tank = tank; this.camera = camera;
    this.cover = POINTS.map(() => 0); this.turn = 0; this.on = false; this.level = 0; this.warm = 0;
    const parts = { hull: [], turret: [], gun: [] };
    for (const m of tank.root.getChildMeshes()) {
      if (THIN.test(m.name) || !m.isEnabled() || !m.getTotalVertices()) continue;
      parts[m.isDescendantOf(tank.gun) ? "gun" : m.isDescendantOf(tank.turret) ? "turret" : "hull"].push(m);
    }
    const flat = new ShaderMaterial("haloMask", scene, "haloMask", { attributes: ["position"], uniforms: ["worldViewProjection"] });
    flat.backFaceCulling = false;
    const shape = [["hull", tank.root], ["turret", tank.turret], ["gun", tank.gun]].map(([k, node]) => simplify("halo_" + k, node, parts[k], scene));
    for (const s of shape) s.material = flat;
    this.shape = shape;

    const rtt = this.rtt = new RenderTargetTexture("haloMask", { ratio: 1 }, scene, { generateMipMaps: false, type: Constants.TEXTURETYPE_UNSIGNED_BYTE, generateDepthBuffer: false });
    rtt.renderList = shape; rtt.activeCamera = camera; rtt.clearColor = new Color4(0, 0, 0, 0);
    rtt.renderParticles = false; rtt.renderSprites = false;
    rtt.wrapU = rtt.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;

    const mat = this.mat = new ShaderMaterial("halo", scene, "halo", { attributes: ["position"], uniforms: ["rect", "px", "strength"], samplers: ["mask"], needAlphaBlending: true });
    mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.depthFunction = Constants.ALWAYS;
    mat.setTexture("mask", rtt);
    const quad = this.quad = new Mesh("halo", scene), q = new VertexData();
    q.positions = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]; q.indices = [0, 1, 2, 0, 2, 3]; q.applyToMesh(quad);
    quad.material = mat; quad.isPickable = false; quad.alwaysSelectAsActiveMesh = true;
    quad.renderingGroupId = 2; // after the dust and smoke
    this._rect = new Vector4(-1, -1, 1, 1); this._px = new Vector2(); this._p = new Vector3();
    this._show(true); // drawn invisibly for the first moments, so it causes no hitch when first needed
  }

  _show(on) {
    if (on === this.shown) return;
    this.shown = on; this.quad.setEnabled(on);
    const list = this.scene.customRenderTargets, i = list.indexOf(this.rtt);
    if (on && i < 0) list.push(this.rtt); else if (!on && i >= 0) list.splice(i, 1);
  }

  // how much smoke and dust hangs between the camera and one point of the tank: 0 clear, 1 nothing seen through it
  _covered(point) {
    const p = Vector3.TransformCoordinatesToRef(point, this.tank.root.getWorldMatrix(), this._p), c = this.camera.position;
    let dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z;
    const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
    let through = 1;
    for (const ps of this.scene.particleSystems) {
      if (ps.blendMode !== ParticleSystem.BLENDMODE_STANDARD || !ps.particles) continue; // flashes and sparks hide nothing
      const P = ps.particles, each = P.length > 90 ? 3 : 1; // in a big cloud every third puff stands for its neighbours too: the same answer for a third of the work
      for (let i = this.turn % each; i < P.length; i += each) {
        const q = P[i];
        const x = q.position.x - c.x, y = q.position.y - c.y, z = q.position.z - c.z, t = x * dx + y * dy + z * dz;
        if (t < 0.2 || t > L) continue;
        const r = q.size * 0.5, off = x * x + y * y + z * z - t * t;
        if (off < r * r) { const clear = 1 - Math.min(1, Math.max(0, q.color.a) * PUFF * (1 - off / (r * r))); through *= each > 1 ? clear * clear * clear : clear; }
      }
    }
    return 1 - through;
  }

  // off: the tank is not in the picture at all (gunner's view)
  update(dt, off) {
    if (off) { this.on = false; this.level = 0; this._show(this.warm < 1); return; }
    // one point every other frame, in turn: renewed five times a second, and spread out so no frame feels it
    if ((this.odd = !this.odd)) { this.cover[this.turn] = this._covered(POINTS[this.turn]); this.turn = (this.turn + 1) % POINTS.length; }
    this.hidden = this.cover.reduce((a, b) => a + b, 0) / POINTS.length;
    this.on = this.hidden > (this.on ? HIDE : SHOW);
    this.level += ((this.on ? 1 : 0) - this.level) * (1 - Math.exp(-dt * (this.on ? 7 : 3.5)));
    if (!this.on && this.level < 0.01) this.level = 0;
    if (this.warm < 1) this.warm += dt;
    this._show(this.level > 0 || this.warm < 1);
    if (!this.shown) return;

    const engine = this.scene.getEngine(), w = engine.getRenderWidth(), h = engine.getRenderHeight();
    const k = w / (canvasSize(engine.getRenderingCanvas()).w || w); // screen points to drawn pixels, so the line is equally thin on every device
    this.mat.setVector2("px", this._px.set(k / w, k / h));
    this.mat.setFloat("strength", this.level);
    // only the part of the screen the tank can be in
    this.camera.computeWorldMatrix(); const vp = this.camera.getTransformationMatrix(), e = vp.m, tm = this.tank.root.getWorldMatrix(), r = this._rect;
    r.set(1, 1, -1, -1);
    for (const corner of REACH) {
      const p = Vector3.TransformCoordinatesToRef(corner, tm, this._p);
      if (p.x * e[3] + p.y * e[7] + p.z * e[11] + e[15] < 0.3) { r.set(-1, -1, 1, 1); break; } // beside or behind the camera
      Vector3.TransformCoordinatesToRef(p, vp, p);
      r.x = Math.min(r.x, p.x); r.y = Math.min(r.y, p.y); r.z = Math.max(r.z, p.x); r.w = Math.max(r.w, p.y);
    }
    r.x = Math.max(-1, r.x - 0.03); r.y = Math.max(-1, r.y - 0.03); r.z = Math.min(1, r.z + 0.03); r.w = Math.min(1, r.w + 0.03);
    this.mat.setVector4("rect", r);
  }
}
