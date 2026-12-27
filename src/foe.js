// A thin, faint red outline round an enemy while the gun really points at it (Gal 2026-12-26): it says both "this is an
// enemy" and "a shot fired now would hit it". Wrecks and the camp never get one, and a range
// vehicle only while it is the one being taught (Gal 2026-12-27).
//
// Seen in other games: World of Tanks outlines the vehicle under the sight (its hull and turret), and War Thunder's outline
// is red; Gal's own reference is such a game on a phone: one hairline round the tank under the sight, none round the
// enemy beside it. Here it is just as thin and see-through, and the sight itself does not change.
//
// Works like the halo round the hidden tank (halo.js): the enemy's shape is drawn in one flat colour into a separate
// picture, and the edge of that shape is painted on the screen. Nothing is drawn while the gun points at no enemy.
import { Constants, Mesh, RenderTargetTexture, ShaderMaterial, StandardMaterial, Effect, Vector2, Vector3, Vector4, VertexData, Color3, Color4 } from "@babylonjs/core";
import { smokeBetween } from "./spider.js";
import { canvasSize } from "./canvassize.js";

const STRENGTH = 0.55;  // how strong the line is, 0..1
const TAUGHT = 0.95;    // and on a range target: the player is told to look for it, and the gunner's screen washes colours out
const HOLD = 0.25;      // s: it stays on this long after the gun slips off, or it would flicker on something that zigzags

Effect.ShadersStore.foeVertexShader = `
precision highp float;
attribute vec3 position;
uniform vec4 rect;
uniform float depth;
varying vec2 vUv;
void main() {
  vec2 p = mix(rect.xy, rect.zw, position.xy);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, depth, 1.0);
}`;
Effect.ShadersStore.foeFragmentShader = `
precision highp float;
varying vec2 vUv;
uniform sampler2D mask;
uniform vec2 px;
uniform float strength;
void main() {
  if (texture2D(mask, vUv).a > 0.5) discard;
  float line = 0.0, near = 0.0;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 0.5235988;
    vec2 d = vec2(cos(a), sin(a)) * px;
    line = max(line, texture2D(mask, vUv + d).a);
    near += texture2D(mask, vUv + d * 3.0).a / 12.0;
  }
  float a = line * smoothstep(0.08, 0.17, near) * (1.0 - smoothstep(0.55, 0.8, near)) * strength; // only the outer edge: no rings round single hairs, and small gaps stay clean
  if (a < 0.004) discard;
  gl_FragColor = vec4(0.93, 0.13, 0.08, a);
}`;

export class Foe {
  constructor(scene, camera, game) {
    this.scene = scene; this.camera = camera; this.game = game;
    this.level = 0; this.left = 0; this.warm = 0; this.target = null; this.unit = null;
    const flat = this.flat = this._flat();

    const rtt = this.rtt = new RenderTargetTexture("foeMask", { ratio: 1 }, scene, { generateMipMaps: false, type: Constants.TEXTURETYPE_UNSIGNED_BYTE, generateDepthBuffer: false });
    rtt.renderList = []; rtt.activeCamera = camera; rtt.clearColor = new Color4(0, 0, 0, 0);
    rtt.renderParticles = false; rtt.renderSprites = false;
    rtt.wrapU = rtt.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;

    const mat = this.mat = new ShaderMaterial("foe", scene, "foe", { attributes: ["position"], uniforms: ["rect", "depth", "px", "strength"], samplers: ["mask"], needAlphaBlending: true });
    mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.setTexture("mask", rtt);
    const quad = this.quad = new Mesh("foe", scene), q = new VertexData();
    q.positions = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]; q.indices = [0, 1, 2, 0, 2, 3]; q.applyToMesh(quad);
    quad.material = mat; quad.isPickable = false; quad.alwaysSelectAsActiveMesh = true;
    quad.renderingGroupId = 2; // after the dust and smoke
    this._rect = new Vector4(); this._px = new Vector2(); this._p = new Vector3(); this._c = new Vector3();
    for (const m of game.spider.meshes) this._ready(m);
    game.thief.ready.then(() => { for (const m of [game.thief.mesh, game.thief.wheels]) if (m) this._ready(m); });
    this._show(true); // drawn invisibly for the first moments, so it causes no hitch when first needed
  }

  // one flat colour; the shape is read from the alpha, so the enemy's own colours do not matter
  _flat() {
    const m = new StandardMaterial("foeMask", this.scene);
    m.disableLighting = true; m.emissiveColor = Color3.White(); m.fogEnabled = false; m.backFaceCulling = false;
    return m;
  }
  _ready(mesh) { this.rtt.setMaterialForRendering(mesh, this.flat); this.flat.forceCompilation(mesh, undefined, { useInstances: mesh.hasThinInstances }); }

  _show(on) {
    if (on === this.shown) return;
    this.shown = on; this.quad.setEnabled(on);
    const list = this.camera.customRenderTargets, i = list.indexOf(this.rtt); // the camera's own list: drawn once this frame's bones are in place
    if (on && i < 0) list.push(this.rtt); else if (!on && i >= 0) list.splice(i, 1);
  }

  // the enemy under the gun: what it is made of, its middle, and how far it reaches (m). null: gone, dead, or no enemy at all
  _shape(target, unit) {
    const G = this.game, c = this._c;
    if (target === G.spider) {
      if (!target.visible || ["dying", "dead", "wait"].includes(target.mode)) return null;
      return { meshes: target.meshes, c: c.set(target.pos.x, target.root.position.y, target.pos.z), r: 10, near: 7 };
    }
    if (target === G.thief) return target.alive ? { meshes: [target.mesh, target.wheels], c: c.set(target.pos.x, target.pos.y + 0.9, target.pos.z), r: 3, near: 2.2 } : null;
    if (target === G.brood && unit) {
      if (["dead", "flat", "on"].includes(unit.mode) || !target.list.includes(unit)) return null;
      return { meshes: [target.outline(unit)], c: c.set(unit.p.x, unit.p.y + 0.4 * unit.size, unit.p.z), r: 1.8 * unit.size, near: 1.2 * unit.size };
    }
    if (target === G.soldiers && unit) return unit.down || !target.list.includes(unit) ? null : { meshes: [target.outline(unit)], c: c.set(unit.x, unit.y + 0.95, unit.z), r: 1.1, near: 0.8 };
    if (target === G.range && unit) { const p = target.marks(unit) && unit.pos; return p ? { meshes: [unit.mesh], c: c.copyFrom(p), r: unit.R, near: unit.R * 0.6 } : null; } // the one being taught, during the practice
    return null;
  }

  // hit: where a shell fired now would land (weapons.predictImpact); off: the gun is not what is being aimed
  update(dt, hit, off) {
    if (this.warm < 1) this.warm += dt;
    const G = this.game;
    if (!off && hit?.target && this._shape(hit.target, hit.unit) && !smokeBetween(G.weapons, G.state.pos, hit)) {
      this.target = hit.target; this.unit = hit.unit; this.left = HOLD;
    } else this.left = off ? 0 : Math.max(0, this.left - dt);
    const shape = this.target && this._shape(this.target, this.unit);
    if (!shape) { this.target = this.unit = null; this.level = 0; }
    else {
      const on = this.left > 0;
      this.level += ((on ? 1 : 0) - this.level) * (1 - Math.exp(-dt * (on ? 14 : 8)));
      if (!on && this.level < 0.02) { this.level = 0; this.target = this.unit = null; }
    }
    this._show(this.level > 0 || this.warm < 1);
    if (!this.shown) return;

    const list = this.rtt.renderList; list.length = 0;
    this.mat.setFloat("strength", this.level * (this.target === G.range ? TAUGHT : STRENGTH));
    const engine = this.scene.getEngine(), w = engine.getRenderWidth(), h = engine.getRenderHeight();
    const k = w / (canvasSize(engine.getRenderingCanvas()).w || w); // screen points to drawn pixels, so the line is equally thin on every device
    this.mat.setVector2("px", this._px.set(k / w, k / h));
    const r = this._rect; r.set(-1, -1, 1, 1);
    let depth = -1;
    if (this.level > 0) {
      list.push(...shape.meshes);
      this.camera.computeWorldMatrix(); const vp = this.camera.getTransformationMatrix(), e = vp.m, p = this._p, c = shape.c, eye = this.camera.position;
      // only the part of the screen it can be in
      r.set(1, 1, -1, -1);
      for (let i = 0; i < 8; i++) {
        p.set(c.x + (i & 1 ? shape.r : -shape.r), c.y + (i & 2 ? shape.r : -shape.r), c.z + (i & 4 ? shape.r : -shape.r));
        if (p.x * e[3] + p.y * e[7] + p.z * e[11] + e[15] < 0.3) { r.set(-1, -1, 1, 1); break; } // beside or behind the camera
        Vector3.TransformCoordinatesToRef(p, vp, p);
        r.x = Math.min(r.x, p.x); r.y = Math.min(r.y, p.y); r.z = Math.max(r.z, p.x); r.w = Math.max(r.w, p.y);
      }
      r.x = Math.max(-1, r.x - 0.03); r.y = Math.max(-1, r.y - 0.03); r.z = Math.min(1, r.z + 0.03); r.w = Math.min(1, r.w + 0.03);
      // it stands at the enemy's near side, so the tank and the berms in front of the enemy cover it as they cover the enemy
      const d = Vector3.Distance(c, eye);
      if (d > shape.near + 1) depth = Vector3.TransformCoordinatesToRef(Vector3.LerpToRef(c, eye, shape.near / d, p), vp, p).z;
    }
    this.mat.setVector4("rect", r); this.mat.setFloat("depth", depth);
  }
}
