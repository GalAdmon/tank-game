// Thermal sight, a mode of the gunner's view (Gal 2026-12-27): it helps the player scan the ground ahead and spot an
// ambush before driving into it. What has an engine glows most, people less, spiders hardly at all: they are big, but their
// blood is cold. Nothing is seen through walls, banks or hills, as in reality (Gal, the same evening).
//
// Built after:
//  - a U.S. Coast Guard infrared still (DVIDS 8429914): grainy grey background, the hot thing burnt out to white with a soft
//    glow round it; and an Army thermal camera (DVIDS 6250886): a man's face is hotter than his clothes
//  - Army field manuals: a warm engine is the hot spot of a vehicle (FM 34-81-1); a phosphorus smoke screen blocks thermal
//    sights too, while dry dust bothers them less than it does the eye (FM 3-50)
//
// How: the heat is drawn into a small picture of its own. Red is how hot, green is "something solid is here". The ground and
// the walls are drawn into it cold, so they cover what is behind them. gunsight.js lays it over the grey picture. It is
// drawn only while the thermal sight is on.
import { Color3, Color4, Constants, MaterialPluginBase, MeshBuilder, RenderTargetTexture, StandardMaterial } from "./babylon.js";
import { smokeSize } from "./smokewind.js";

// ---- how hot, 0..1. The ground itself shows as about 0.3 ----
const ENGINE = 1, PERSON = 0.74, ROCKET = 1, TUBE = 0.6, SPIDER = 0.4, SMALL_SPIDER = 0.37, FIRE = 1;
const COLD = 0, SMOKE = -1; // cold and solid; cold and thin
const CLOUDS = 14; // smoke clouds that can stand in the way at once

// kind 0: the same all over. 1: a soldier, warmest at the face. 2: the pickup, hottest over its engine. 3: as hot as its corners say (firedrum.js)
class HeatPlugin extends MaterialPluginBase {
  constructor(m, kind = 0) { super(m, "Heat", 220, { HEAT: false, HEATMAN: false, HEATCAR: false, HEATOWN: false }); this.kind = kind; this._enable(true); }
  prepareDefines(d) { d.HEAT = true; d.HEATMAN = this.kind === 1; d.HEATCAR = this.kind === 2; d.HEATOWN = this.kind === 3; }
  getClassName() { return "HeatPlugin"; }
  getCustomCode(type) {
    if (type === "vertex") return {
      CUSTOM_VERTEX_DEFINITIONS: "varying float vHeat;\n",
      CUSTOM_VERTEX_MAIN_END: `
        vHeat = 1.0;
        #ifdef HEATMAN
        vHeat = piece < 0.5 ? 1.25 : 1.0;
        #endif
        #ifdef HEATCAR
        vHeat = mix(0.66, 1.0, smoothstep(0.2, 1.3, position.z));
        #endif
        #if defined(HEATOWN) && defined(VERTEXCOLOR)
        vHeat = color.a;
        #endif`,
    };
    return { CUSTOM_FRAGMENT_DEFINITIONS: "varying float vHeat;\n", CUSTOM_FRAGMENT_MAIN_END: "gl_FragColor = vec4(min(1.0, vEmissiveColor.r * vHeat), vEmissiveColor.g, 0.0, 1.0);" };
  }
}

export class Thermal {
  constructor(scene, camera, game) {
    Object.assign(this, { scene, camera, game }); this.on = false; this.warm = 0; this.known = new Set();
    const rtt = this.rtt = new RenderTargetTexture("heat", { ratio: 0.5 }, scene, { generateMipMaps: true, samplingMode: Constants.TEXTURE_TRILINEAR_SAMPLINGMODE, type: Constants.TEXTURETYPE_UNSIGNED_BYTE, generateDepthBuffer: true });
    rtt.samples = Math.min(4, scene.getEngine().getCaps().maxMSAASamples || 1); // without it men far away turn into blocks
    rtt.renderList = []; rtt.activeCamera = camera; rtt.clearColor = new Color4(0, 0, 0, 1); rtt.renderParticles = rtt.renderSprites = false;
    rtt.wrapU = rtt.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
    // the engine draws everything in such a list, also what is behind the camera: from the ambush it drew all the wrecks of the range in every picture
    const inView = []; rtt.getCustomRenderList = (pass, list, n) => {
      inView.length = 0; for (let i = 0; i < n; i++) { const m = list[i]; if (m.alwaysSelectAsActiveMesh || m.hasThinInstances || m.skeleton || m.isInFrustum(scene.frustumPlanes)) inView.push(m); }
      return inView;
    };
    this.clouds = MeshBuilder.CreateSphere("heatSmoke", { diameter: 2, segments: 8 }, scene); // smoke hides the heat behind it, and whoever is inside
    this.clouds.isPickable = false; this.clouds.layerMask = 0; this.clouds.alwaysSelectAsActiveMesh = true;
    this.buf = new Float32Array(16 * CLOUDS); this.clouds.thinInstanceSetBuffer("matrix", this.buf, 16, false); this.clouds.thinInstanceCount = 0;
    this._add(this.clouds, SMOKE);
  }

  _mat(heat, kind, extra) {
    const m = new StandardMaterial("heat", this.scene); m.disableLighting = true; m.emissiveColor = new Color3(Math.max(0, heat), heat === SMOKE ? 0.5 : 1, 0); m.specularColor = Color3.Black(); m.fogEnabled = false; m.backFaceCulling = false;
    extra?.(m); new HeatPlugin(m, kind); return m;
  }
  _add(mesh, heat, kind = 0, extra) {
    if (!mesh || this.known.has(mesh)) return;
    const mat = extra ? this._mat(heat, kind, extra) : ((this.mats ||= {})[heat + "/" + kind] ||= this._mat(heat, kind));
    this.known.add(mesh); this.rtt.setMaterialForRendering(mesh, mat); this.rtt.renderList.push(mesh);
    mesh.onDisposeObservable.addOnce(() => { this.known.delete(mesh); const i = this.rtt.renderList.indexOf(mesh); if (i >= 0) this.rtt.renderList.splice(i, 1); });
    mat.forceCompilation(mesh, undefined, { useInstances: mesh.hasThinInstances });
  }
  // some of them are built late, or built again: look for new ones
  _gather() {
    const G = this.game;
    for (const m of [G.terrain?.mesh, G.site?.walls, G.site?.stuff, G.site?.wreck, G.range?.dug?.mesh]) this._add(m, COLD);
    for (const h of G.range?.hulks || []) this._add(h.mesh, COLD); // stripped long ago: no engine
    for (const m of G.soldiers?.lods || []) this._add(m, PERSON, 1, G.soldiers.dress);
    for (const m of [G.thief?.mesh, G.thief?.wheels]) this._add(m, ENGINE, m === G.thief?.mesh ? 2 : 0);
    for (const m of G.spider?.meshes || []) this._add(m, SPIDER);
    this._add(G.brood?.mesh, SMALL_SPIDER, 0, G.brood?.dress);
    this._add(G.range?.drum?.mesh, FIRE, 3); this._add(G.range?.drum?.hot, FIRE);
    this._add(G.squad?.mesh, ROCKET); this._add(G.ambush?.tube, TUBE);
  }

  // showing: the gunner's screen is on and in thermal mode
  update(dt, showing) {
    const draw = showing || this.warm++ < 5, // drawn unseen for the first few frames, so the first press causes no hitch
      list = this.camera.customRenderTargets, i = list.indexOf(this.rtt);
    if (draw && i < 0) list.push(this.rtt); else if (!draw && i >= 0) list.splice(i, 1);
    this._gather(); if (!draw) return;
    const T = this.game.terrain; let n = 0; this.buf.fill(0);
    for (const c of this.game.weapons.smokeClouds || []) {
      const s = smokeSize(c); if (s.r <= 1 || n >= CLOUDS) continue;
      const o = 16 * n++, r = s.r * 0.84; this.buf[o] = this.buf[o + 10] = r; this.buf[o + 5] = r * 0.7; this.buf[o + 12] = s.x; this.buf[o + 13] = T.heightAt(s.x, s.z) + 1; this.buf[o + 14] = s.z; this.buf[o + 15] = 1;
    }
    this.clouds.thinInstanceCount = n; this.clouds.setEnabled(n > 0); if (n) this.clouds.thinInstanceBufferUpdated("matrix");
  }
}
