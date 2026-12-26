// The militia soldier (Gal 2026-12-26): green headband, covered face, dark uniform, olive vest, rifle. This file is only
// what he looks like and how he moves; what he does in the game (when he comes, how he fights) is not decided yet.
//
// Made for a phone: the player sees him small, from behind the tank, and there may be many at once. So
//  - all of them together are drawn in one go per level of detail (thin instances): at most 3 draws, plus 1 for all shadows
//  - the skeleton is not worked out every frame for each man: every movement is written once, while the game loads, into
//    a small picture that the graphics chip reads (a "baked vertex animation"). A soldier costs one number per frame: which moment
//  - close by the full model, further off lighter ones without a picture, in plain, bolder colours and with a taller headband
// The model is built offline: see model-tools/soldier/.
import { SceneLoader, Mesh, VertexData, VertexBuffer, StandardMaterial, Texture, RawTexture, Color3, Matrix, Vector3, Skeleton, Bone, BakedVertexAnimationManager, Constants } from "@babylonjs/core";
import { sunDirection } from "./lighting.js";
import glb from "./assets/soldier.glb?inline";
import pic from "./assets/soldier.webp?inline";

const MAX = 32;                 // how many can be on the field together
const FAR = [26, 62];           // m from the camera: up to here the full model, up to here the middle one
const FPS = 30;
const LOOPS = { idle: true, aim: true, walk: true, run: true, shoot: true, hit: false, death: false };
export const PACE = { walk: 1.35, run: 3.6 }; // m/s at which the feet do not slide

const IN = new Float32Array(16), S = "bakedVertexAnimationSettingsInstanced";

export class Soldiers {
  constructor(scene, terrain, game) {
    Object.assign(this, { scene, terrain, game }); this.list = []; this.t = 0;
    this.ready = this._load().catch((e) => console.error("the soldier did not load", e));
  }

  // ---------- putting them on the field
  // clip: idle, aim, shoot, walk, run, hit, death. The others are for the game's own use -> the soldier, to be told play(...) later
  add(x, z, yaw = 0, clip = "idle") {
    if (this.list.length >= MAX) return null;
    const u = { x, y: 0, z, yaw, clip, t: Math.random() * 3, speed: 0.94 + Math.random() * 0.12, tall: 0.96 + Math.random() * 0.07, down: false, then: null };
    if (!LOOPS[clip]) u.t = 0;
    this.list.push(u); return u;
  }
  clear() { this.list.length = 0; }
  play(u, clip, then = null) { if (u.clip !== clip || !LOOPS[clip]) { u.clip = clip; u.t = 0; } u.then = then; }
  kill(u) { if (u.down) return; u.down = true; this.play(u, "death"); }
  flinch(u) { if (!u.down && u.clip !== "hit") this.play(u, "hit", u.clip); }

  // ---------- being shot at
  hitTest(a, b) { // an upright capsule, a hand's breadth generous
    this._hit = null; let best = 2, at = null; const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, l = dx * dx + dz * dz || 1e-6;
    for (const u of this.list) {
      if (u.down) continue;
      const t = Math.max(0, Math.min(1, ((u.x - a.x) * dx + (u.z - a.z) * dz) / l)), px = a.x + dx * t - u.x, pz = a.z + dz * t - u.z, h = a.y + dy * t - u.y;
      if (px * px + pz * pz < 0.17 && h > -0.1 && h < 1.9 && t < best) { best = t; this._hit = u; at = new Vector3(a.x + dx * t, a.y + dy * t, a.z + dz * t); }
    }
    return at;
  }
  onHit(p, big) { const u = this._hit; this._hit = null; if (u) { this.game.hitMark?.(big); this.kill(u); } if (big) this._blast(p, 5); return { quiet: true }; }
  onBlast(p, v, o) { this._blast(p, o?.radius ?? 5); }
  _blast(p, r) {
    let n = 0;
    for (const u of this.list) { if (u.down) continue; const d = Math.hypot(u.x - p.x, u.z - p.z); if (d < r) { this.kill(u); n++; } else if (d < r * 2.5) this.flinch(u); }
    if (n) this.game.hitMark?.(true);
  }
  // the tank drives over whoever stands in its way
  bump(st) {
    const s = Math.sin(st.heading), c = Math.cos(st.heading);
    for (const u of this.list) { if (u.down) continue; const dx = u.x - st.pos.x, dz = u.z - st.pos.z; if (Math.abs(dx * s + dz * c) < 4.6 && Math.abs(dx * c - dz * s) < 2.1) this.kill(u); }
    return 0;
  }

  // ---------- every frame
  update(dt) {
    if (!this.lods) return; this.t += dt;
    const n = [0, 0, 0], cam = this.scene.activeCamera.globalPosition, sun = this.sun, zoom = Math.tan(0.4) / Math.tan(this.scene.activeCamera.fov / 2); let k = 0;
    for (const u of this.list) {
      const c = this.clips[u.clip]; u.t += dt * u.speed * FPS;
      if (LOOPS[u.clip]) u.t %= c.count - 1; // the last picture is the first one again
      else if (u.t >= c.count - 1) { if (u.then) this.play(u, u.then); else u.t = c.count - 1; }
      const now = this.clips[u.clip], f = now.start + Math.floor(u.t), h = (x, z) => this.terrain.heightAt(x, z);
      u.y = h(u.x, u.z) - 0.02;
      const s = Math.sin(u.yaw) * u.tall, q = Math.cos(u.yaw) * u.tall, m = IN;
      m.fill(0); m[0] = q; m[2] = -s; m[5] = u.tall; m[8] = s; m[10] = q; m[12] = u.x; m[13] = u.y; m[14] = u.z; m[15] = 1;
      const d = Math.hypot(u.x - cam.x, u.z - cam.z) / zoom, L = d < FAR[0] ? 0 : d < FAR[1] ? 1 : 2, i = n[L]++;
      u.lod = L; u.i = i; this.mats[L].set(m, i * 16); this.sets[L].set([f, f, 0, 0], i * 4);
      // his shadow: the same shape pressed flat along the sunlight onto the sand he stands on
      const gx = h(u.x - 0.6, u.z) - h(u.x + 0.6, u.z), gz = h(u.x, u.z - 0.6) - h(u.x, u.z + 0.6), nx = gx / 1.2, nz = gz / 1.2, e = 1 / (nx * sun.x + sun.y + nz * sun.z), o = this.shadeM, w = k++ * 16;
      for (let r = 0; r < 4; r++) { const x = m[r * 4], y = m[r * 4 + 1], z = m[r * 4 + 2], a = (nx * x + y + nz * z - (r === 3 ? nx * u.x + u.y + nz * u.z : 0)) * e; o[w + r * 4] = x - a * sun.x; o[w + r * 4 + 1] = y - a * sun.y + (r === 3 ? 0.05 : 0); o[w + r * 4 + 2] = z - a * sun.z; o[w + r * 4 + 3] = r === 3 ? 1 : 0; }
      this.shadeS.set([f, f, 0, 0], (k - 1) * 4);
    }
    this.lods.forEach((m, i) => this._count(m, n[i])); this._count(this.shade, k);
  }
  _count(m, n) { m.setEnabled(n > 0); if (!n) return; m.thinInstanceCount = n; m.thinInstanceBufferUpdated("matrix"); m.thinInstanceBufferUpdated(S); }

  // one of them alone, exactly as he is drawn now: for the red outline (foe.js)
  outline(u) {
    this.oneM.set(this.mats[u.lod].subarray(u.i * 16, u.i * 16 + 16)); this.oneS.set(this.sets[u.lod].subarray(u.i * 4, u.i * 4 + 4));
    this.one.thinInstanceBufferUpdated("matrix"); this.one.thinInstanceBufferUpdated(S); return this.one;
  }

  // ---------- made once, while the game loads
  async _load() {
    const scene = this.scene, res = await SceneLoader.ImportMeshAsync("", "", "data:model/gltf-binary;base64," + glb.split(",")[1], scene, null, ".glb");
    const src = {}; for (const m of res.meshes) if (m.getTotalVertices()) src[m.name.slice(0, 4)] = m;
    this._bake(res, src.lod0);
    const sun = this.sun = sunDirection();
    const mat = (name, tex) => { const m = new StandardMaterial(name, scene); if (tex) m.diffuseTexture = tex; m.emissiveColor = new Color3(0.2, 0.185, 0.155); m.specularColor = new Color3(0.05, 0.048, 0.043); m.specularPower = 18; return m; };
    const tex = new Texture(pic, scene, false, false); tex.anisotropicFilteringLevel = 2;
    const near = mat("soldier", tex), far = mat("soldierFar"); far.emissiveColor = new Color3(0.27, 0.25, 0.21);
    this.mats = []; this.sets = [];
    this.lods = ["lod0", "lod1", "lod2"].map((k, i) => { const m = this._mesh("soldier-" + k, src[k], MAX); m.material = i ? far : near; this.mats.push(m.bufM); this.sets.push(m.bufS); return m; });
    const s = new StandardMaterial("soldierShade", scene); // as under the pickup (thief.js)
    s.diffuseColor = s.specularColor = new Color3(0, 0, 0); s.emissiveColor = new Color3(0.2, 0.17, 0.12); s.disableLighting = true; s.alpha = 0.5; s.zOffset = -2; s.backFaceCulling = false;
    s.stencil.enabled = true; s.stencil.func = Constants.NOTEQUAL; s.stencil.funcRef = 3; s.stencil.opStencilDepthPass = Constants.REPLACE;
    this.shade = this._mesh("soldierShade", src.lod2, MAX, false); this.shade.material = s; this.shadeM = this.shade.bufM; this.shadeS = this.shade.bufS;
    this.one = this._mesh("soldierOne", src.lod1, 1); this.one.layerMask = 0; this.oneM = this.one.bufM; this.oneS = this.one.bufS; this.one.thinInstanceCount = 1; // never on the screen itself
    for (const m of [...this.lods, this.shade]) { await m.material.forceCompilationAsync(m, { useInstances: true }).catch(() => {}); m.setEnabled(false); }
    for (const a of res.animationGroups) a.dispose(); for (const m of res.meshes) m.dispose(false, true); for (const k of res.skeletons) k.dispose(); for (const t of res.transformNodes) t.dispose();
  }
  // every moment of every movement, as the 25 bone positions the graphics chip needs. The file is right-handed and the game
  // left-handed, so everything is mirrored left to right here, once
  _bake(res, mesh) {
    const sk = mesh.skeleton, groups = [...res.animationGroups].sort((a, b) => a.name.localeCompare(b.name)), rows = []; this.clips = {};
    for (const a of groups) a.stop();
    for (const g of groups) {
      const step = 2, from = Math.round(g.from), count = Math.round((g.to - from) / step) + 1; // the engine counts 60 frames a second, the movements were made at 30
      this.clips[g.name] = { start: rows.length, count };
      g.start(false, 1, g.from, g.to); g.pause();
      for (let i = 0; i < count; i++) {
        g.goToFrame(from + i * step); for (const a of g.animatables) a._animate?.(0);
        sk.prepare(true); const M = Float32Array.from(sk.getTransformMatrices(mesh));
        for (let b = 0; b < M.length; b += 16) { for (const j of [1, 2, 3, 4, 8, 12]) M[b + j] = -M[b + j]; }
        rows.push(M);
      }
      g.stop();
    }
    const w = rows[0].length, all = new Float32Array(w * rows.length); rows.forEach((r, i) => all.set(r, i * w));
    const man = this.vat = new BakedVertexAnimationManager(this.scene);
    man.texture = RawTexture.CreateRGBATexture(all, w / 4, rows.length, this.scene, false, false, Texture.NEAREST_NEAREST, Constants.TEXTURETYPE_FLOAT); man.texture.name = "soldierMoves";
    const bare = this.bare = new Skeleton("soldier", "soldier", this.scene); for (let i = 0; i < sk.bones.length; i++) new Bone("b" + i, bare, i ? bare.bones[0] : null, Matrix.Identity()); // only tells the engine how many bones there are
  }
  _mesh(name, from, room, colour = true) {
    const get = (k) => from.getVerticesData(k), P = Float32Array.from(get(VertexBuffer.PositionKind)), N = Float32Array.from(get(VertexBuffer.NormalKind)), I = Array.from(from.getIndices());
    for (let i = 0; i < P.length; i += 3) { P[i] = -P[i]; N[i] = -N[i]; }
    const m = new Mesh(name, this.scene), v = new VertexData(); v.positions = P; v.normals = N; v.indices = I;
    const uv = get(VertexBuffer.UVKind), c = colour && get(VertexBuffer.ColorKind); if (uv) v.uvs = Float32Array.from(uv);
    if (c) { const n = P.length / 3, st = c.length / n; v.colors = new Float32Array(n * 4).fill(1); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) v.colors[i * 4 + j] = c[i * st + j]; }
    v.matricesIndices = Float32Array.from(get(VertexBuffer.MatricesIndicesKind)); v.matricesWeights = Float32Array.from(get(VertexBuffer.MatricesWeightsKind)); v.applyToMesh(m);
    m.skeleton = this.bare; m.numBoneInfluencers = 4; m.bakedVertexAnimationManager = this.vat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.hasVertexAlpha = false;
    m.bufM = new Float32Array(16 * room); m.bufS = new Float32Array(4 * room); m.thinInstanceSetBuffer("matrix", m.bufM, 16, false); m.thinInstanceSetBuffer(S, m.bufS, 4, false);
    return m;
  }
}
