// The militia soldiers (Gal 2026-12-26): what they look like and how they move. How they fight is in squad.js.
//
// They do not all look the same (Gal's second sheet): one model holds every piece of clothing and both weapons, and each
// man is told which pieces to show and in which colours (LOOKS). It costs nothing extra: still one draw for all of them.
//
// Made for a phone: the player sees him small, from behind the tank, and there may be many at once. So
//  - all of them together are drawn in one go per level of detail (thin instances): at most 3 draws, plus 1 for all shadows
//  - the skeleton is not worked out every frame for each man: every movement is written once, while the game loads, into
//    a small picture that the graphics chip reads (a "baked vertex animation"). A soldier costs one number per frame: which moment
//  - close by the full model, further off lighter ones without a picture, in plain, bolder colours and with a taller headband
// The model is built offline: see model-tools/soldier/.
import { Mesh, VertexData, VertexBuffer, StandardMaterial, Texture, RawTexture, Color3, Matrix, Vector3, Quaternion, Skeleton, Bone, BakedVertexAnimationManager, MaterialPluginBase, Constants } from "./babylon.js";
import { sunDirection } from "./lighting.js";
import { openModel } from "./files.js";
import glb from "./assets/soldier.glb?url";
import pic from "./assets/soldier.webp?url";

const MAX = 32;                 // how many can be on the field together
const FAR = [26, 62];           // m from the camera: up to here the full model, up to here the middle one
const FPS = 30;
const LOOPS = { idle: true, aim: true, walk: true, run: true, shoot: true, crouch: true, hit: false, death: false, rise: false, duck: false, drag: true };
// the man with the launcher moves differently; the names stay the same for whoever gives the orders
const RPG = { idle: "rpgaim", aim: "rpgaim", walk: "rpgrun", run: "rpgrun", shoot: "rpgfire", hit: "rpgcrouch", crouch: "rpgcrouch", rise: "rpgrise", duck: "rpgduck", death: "rpgdeath" };

// the pieces, numbered as in model-tools/soldier/rig.py. 0-3 (skin and mask, shirt, trousers, boots) are always there
const P = { vest: 4, knees: 5, pockets: 6, band: 7, scarf: 9, helmet: 10, hem: 11, rifle: 12, launcher: 13, rocket: 14, bag: 15, redScarf: 16, scarfHead: 17 };
const bits = (...k) => k.reduce((n, x) => n | (1 << P[x]), 15);
// colours: shirt 0 dark 1 brown; trousers 0 dark 1 jeans 2 brown; vest 0 olive 1 tan; boots 0 black 1 tan
const look = (pieces, shirt = 0, trousers = 0, vest = 0, boots = 0) => ({ pieces: bits(...pieces), colour: [shirt, trousers, vest + 2 * boots] });
export const LOOKS = [ // in the order of the sheet
  look(["band", "vest", "knees", "pockets"]),
  look(["band", "scarf", "hem"], 1, 1, 0, 1),
  look(["band", "scarf", "hem", "knees", "pockets"]),
  look(["helmet", "vest", "knees", "pockets"]),
  look(["helmet", "scarf", "vest", "knees", "pockets"]),
  look(["band", "vest", "knees", "pockets"]),          // with the RPG
  look(["redScarf", "hem"], 1, 1, 0, 1),               // with the RPG
  look(["band", "vest", "pockets"], 0, 2, 1),
  look(["helmet", "vest"], 0, 1),
  look(["scarf", "scarfHead", "hem"], 0, 1, 0, 1),
];
export const RPG_LOOKS = [5, 6], RIFLE_LOOKS = [0, 1, 2, 3, 4, 7, 8, 9];

// shows, hides and tints the pieces on the graphics chip
class LookPlugin extends MaterialPluginBase {
  constructor(m) { super(m, "SoldierLook", 210, { SOLDIERLOOK: false }); this._enable(true); }
  prepareDefines(d) { d.SOLDIERLOOK = true; }
  getClassName() { return "LookPlugin"; }
  getAttributes(a) { a.push("piece", "look"); }
  getCustomCode(type) {
    if (type !== "vertex") return null;
    return {
      CUSTOM_VERTEX_DEFINITIONS: "attribute float piece;\nattribute vec4 look;\n",
      CUSTOM_VERTEX_MAIN_END: `
        int pc = int(piece + 0.5);
        if (((int(look.x + 0.5) >> pc) & 1) == 0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        #ifdef VERTEXCOLOR
        if ((pc == 1 || pc == 11) && look.y > 0.5) vColor.rgb *= vec3(1.62, 1.28, 0.92);
        if (pc == 2 && look.z > 1.5) vColor.rgb *= vec3(1.28, 1.06, 0.84);
        else if (pc == 2 && look.z > 0.5) vColor.rgb *= vec3(1.25, 1.62, 2.15);
        if (pc == 4 && mod(look.w, 2.0) > 0.5) vColor.rgb *= vec3(1.42, 1.1, 1.12);
        if (pc == 3 && look.w > 1.5) vColor.rgb *= vec3(2.3, 1.8, 1.25);
        #endif`,
    };
  }
}
const SHELL = 6.5; // m: a tank shell this close kills. 5 until 2026-12-27: a man ducked behind a low sand heap is up to 6 m from where the shell strikes it
export const PACE = { walk: 1.35, run: 3.6 }; // m/s at which the feet do not slide

const IN = new Float32Array(16), S = "bakedVertexAnimationSettingsInstanced";

export class Soldiers {
  constructor(scene, terrain, game) {
    Object.assign(this, { scene, terrain, game }); this.list = []; this.t = 0;
    this.ready = this._load().catch((e) => console.error("the soldier did not load", e));
  }

  // ---------- putting them on the field
  // clip: idle, aim, shoot, walk, run, crouch, rise, duck, hit, death, drag (evac.js). The others are for the game's own use -> the soldier, to be told play(...) later
  // o: look (a number in LOOKS), rpg (carries the launcher)
  add(x, z, yaw = 0, clip = "idle", o = {}) {
    if (this.list.length >= MAX) return null;
    const u = { x, y: 0, z, yaw, clip, t: Math.random() * 3, speed: 0.94 + Math.random() * 0.12, tall: 0.96 + Math.random() * 0.07, down: false, then: null, rpg: !!o.rpg, loaded: true, look: LOOKS[o.look ?? 0] };
    if (!LOOPS[clip]) u.t = 0;
    this.list.push(u); return u;
  }
  clear() { this.list.length = 0; }
  remove(u) { const i = this.list.indexOf(u); if (i >= 0) this.list.splice(i, 1); }
  _clip(u) { return this.clips[(u.rpg && RPG[u.clip]) || u.clip]; }
  low(u) { return u.clip === "crouch" || u.clip === "duck" || (u.rpg && u.clip === "hit"); } // behind cover, head down
  play(u, clip, then = null) { if (u.clip !== clip || !LOOPS[clip]) { u.clip = clip; u.t = 0; } u.then = then; }
  kill(u) { if (u.down) return; u.down = true; this.play(u, "death"); }
  flinch(u) { if (!u.down && u.clip !== "hit") this.play(u, "hit", u.clip); }

  // ---------- being shot at
  hitTest(a, b) { // an upright capsule, a hand's breadth generous
    this._hit = null; let best = 2, at = null; const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, l = dx * dx + dz * dz || 1e-6;
    for (const u of this.list) {
      if (u.down) continue;
      const t = Math.max(0, Math.min(1, ((u.x - a.x) * dx + (u.z - a.z) * dz) / l)), px = a.x + dx * t - u.x, pz = a.z + dz * t - u.z, h = a.y + dy * t - u.y;
      if (px * px + pz * pz < 0.17 && h > -0.1 && h < (this.low(u) ? 1.2 : 1.9) && t < best) { best = t; this._hit = u; at = new Vector3(a.x + dx * t, a.y + dy * t, a.z + dz * t); }
    }
    return at;
  }
  onHit(p, big) { const u = this._hit; this._hit = null; if (u) { this.game.hitMark?.(big); this.kill(u); } if (big) this._blast(p, SHELL); return { quiet: !big }; } // a shell bursts on him, and is seen to
  onBlast(p, v, o) { this._blast(p, o?.radius ?? SHELL, !v); }
  // above: it came down on them (a mortar bomb). Otherwise a man with a wall or a bank between him and the burst is far safer
  _blast(p, r0, above = false) {
    let n = 0; 
    for (const u of this.list) { if (u.down) continue; const d = Math.hypot(u.x - p.x, u.z - p.z), r = !above && d < r0 && u.shield?.(p) ? r0 * 0.45 : r0; if (d < r) { this.kill(u); n++; } else if (d < r * 2.5) this.flinch(u); }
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
      if (u.lastX !== undefined && dt > 0) { const e = Math.min(1, dt * 12), vx = (u.x - u.lastX) / dt, vz = (u.z - u.lastZ) / dt; if (Math.hypot(vx, vz) < 9) { u.vx = (u.vx || 0) + (vx - (u.vx || 0)) * e; u.vz = (u.vz || 0) + (vz - (u.vz || 0)) * e; } } // how fast he moves: the lead (firecontrol.js)
      u.lastX = u.x; u.lastZ = u.z;
      const c = this._clip(u); u.t += (u.rush || 1) * dt * u.speed * FPS;
      if (LOOPS[u.clip]) u.t %= c.count - 1; // the last picture is the first one again
      else if (u.t >= c.count - 1) { if (u.then) this.play(u, u.then); else u.t = c.count - 1; }
      const now = this._clip(u), at = Math.min(now.count - 1, Math.floor(u.t)), f = now.start + (now.back ? now.count - 1 - at : at), h = (x, z) => this.terrain.heightAt(x, z);
      u.y = h(u.x, u.z) - 0.02;
      const s = Math.sin(u.yaw) * u.tall, q = Math.cos(u.yaw) * u.tall, m = IN;
      m.fill(0); m[0] = q; m[2] = -s; m[5] = u.tall; m[8] = s; m[10] = q; m[12] = u.x; m[13] = u.y; m[14] = u.z; m[15] = 1;
      const d = Math.hypot(u.x - cam.x, u.z - cam.z) / zoom, L = d < FAR[0] ? 0 : d < FAR[1] ? 1 : 2, i = n[L]++;
      u.lod = L; u.i = i; this.mats[L].set(m, i * 16); this.sets[L].set([f, f, 0, 0], i * 4);
      const pieces = u.look.pieces | (u.bare ? 0 : u.rpg ? (1 << P.launcher) | (1 << P.bag) | (u.loaded ? 1 << P.rocket : 0) : 1 << P.rifle), l = this._l; l[0] = pieces; l[1] = u.look.colour[0]; l[2] = u.look.colour[1]; l[3] = u.look.colour[2];
      this.looks[L].set(l, i * 4); this.shadeL.set(l, k * 4);
      // his shadow: the same shape pressed flat along the sunlight onto the sand he stands on
      const gx = h(u.x - 0.6, u.z) - h(u.x + 0.6, u.z), gz = h(u.x, u.z - 0.6) - h(u.x, u.z + 0.6), nx = gx / 1.2, nz = gz / 1.2, e = 1 / (nx * sun.x + sun.y + nz * sun.z), o = this.shadeM, w = k++ * 16;
      for (let r = 0; r < 4; r++) { const x = m[r * 4], y = m[r * 4 + 1], z = m[r * 4 + 2], a = (nx * x + y + nz * z - (r === 3 ? nx * u.x + u.y + nz * u.z : 0)) * e; o[w + r * 4] = x - a * sun.x; o[w + r * 4 + 1] = y - a * sun.y + (r === 3 ? 0.05 : 0); o[w + r * 4 + 2] = z - a * sun.z; o[w + r * 4 + 3] = r === 3 ? 1 : 0; }
      this.shadeS.set([f, f, 0, 0], (k - 1) * 4);
    }
    this.lods.forEach((m, i) => this._count(m, n[i])); this._count(this.shade, k);
  }
  _count(m, n) { m.setEnabled(n > 0); if (!n) return; m.thinInstanceCount = n; m.thinInstanceBufferUpdated("matrix"); m.thinInstanceBufferUpdated(S); m.thinInstanceBufferUpdated("look"); }

  // one of them alone, exactly as he is drawn now: for the red outline (foe.js)
  outline(u) {
    this.oneM.set(this.mats[u.lod].subarray(u.i * 16, u.i * 16 + 16)); this.oneS.set(this.sets[u.lod].subarray(u.i * 4, u.i * 4 + 4)); this.oneL.set(this.looks[u.lod].subarray(u.i * 4, u.i * 4 + 4));
    this.one.thinInstanceBufferUpdated("matrix"); this.one.thinInstanceBufferUpdated(S); this.one.thinInstanceBufferUpdated("look"); return this.one;
  }

  // ---------- made once, while the game loads
  async _load() {
    const scene = this.scene, res = await openModel(glb, scene);
    const src = {}; for (const m of res.meshes) if (m.getTotalVertices()) src[m.name.slice(0, 4)] = m;
    this._bake(res, src.lod0);
    const sun = this.sun = sunDirection();
    const mat = (name, tex) => { const m = new StandardMaterial(name, scene); if (tex) m.diffuseTexture = tex; m.emissiveColor = new Color3(0.2, 0.185, 0.155); m.specularColor = new Color3(0.05, 0.048, 0.043); m.specularPower = 18; new LookPlugin(m); return m; };
    const tex = new Texture(pic, scene, false, false); tex.anisotropicFilteringLevel = 2;
    const near = mat("soldier", tex), far = mat("soldierFar"); far.emissiveColor = new Color3(0.27, 0.25, 0.21);
    this.dress = (m) => new LookPlugin(m); // for whoever draws them in another material (thermal.js)
    this.mats = []; this.sets = []; this.looks = []; this._l = new Float32Array(4);
    this.lods = ["lod0", "lod1", "lod2"].map((k, i) => { const m = this._mesh("soldier-" + k, src[k], MAX); m.material = i ? far : near; this.mats.push(m.bufM); this.sets.push(m.bufS); this.looks.push(m.bufL); return m; });
    const s = new StandardMaterial("soldierShade", scene); // as under the pickup (thief.js)
    s.diffuseColor = s.specularColor = new Color3(0, 0, 0); s.emissiveColor = new Color3(0.2, 0.17, 0.12); s.disableLighting = true; s.alpha = 0.5; s.zOffset = -2; s.backFaceCulling = false;
    s.stencil.enabled = true; s.stencil.func = Constants.NOTEQUAL; s.stencil.funcRef = 3; s.stencil.opStencilDepthPass = Constants.REPLACE; new LookPlugin(s);
    this.shade = this._mesh("soldierShade", src.lod2, MAX, false); this.shade.material = s; this.shadeM = this.shade.bufM; this.shadeS = this.shade.bufS; this.shadeL = this.shade.bufL;
    this.one = this._mesh("soldierOne", src.lod1, 1); this.one.layerMask = 0; this.oneM = this.one.bufM; this.oneS = this.one.bufS; this.oneL = this.one.bufL; this.one.thinInstanceCount = 1; // never on the screen itself
    const flat = new StandardMaterial("soldierOutline", scene); flat.disableLighting = true; flat.emissiveColor = Color3.White(); flat.fogEnabled = false; flat.backFaceCulling = false; new LookPlugin(flat); this.one.material = flat;
    for (const m of [...this.lods, this.shade, this.one]) { await m.material.forceCompilationAsync(m, { useInstances: true }).catch(() => {}); if (m !== this.one) m.setEnabled(false); }
    for (const a of res.animationGroups) a.dispose(); for (const m of res.meshes) m.dispose(false, true); for (const k of res.skeletons) k.dispose(); for (const t of res.transformNodes) t.dispose();
  }
  // every moment of every movement, as the bone positions the graphics chip needs. The file is right-handed and the game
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
    this._drag(res, mesh, groups.find((g) => g.name === "walk"), rows);
    for (const [down, up] of [["duck", "rise"], ["rpgduck", "rpgrise"]]) this.clips[down] = { ...this.clips[up], back: true }; // the same, backwards
    const w = rows[0].length, all = new Float32Array(w * rows.length); rows.forEach((r, i) => all.set(r, i * w));
    const man = this.vat = new BakedVertexAnimationManager(this.scene);
    man.texture = RawTexture.CreateRGBATexture(all, w / 4, rows.length, this.scene, false, false, Texture.NEAREST_NEAREST, Constants.TEXTURETYPE_FLOAT); man.texture.name = "soldierMoves";
    const bare = this.bare = new Skeleton("soldier", "soldier", this.scene); for (let i = 0; i < sk.bones.length; i++) new Bone("b" + i, bare, i ? bare.bones[0] : null, Matrix.Identity()); // only tells the engine how many bones there are
  }
  // pulling a wounded man along: the walk played backwards, bent low over him, both arms straight down to his shoulders
  _drag(res, mesh, g, rows) {
    const sk = mesh.skeleton, node = (n) => sk.bones.find((b) => b.name === n)?.getTransformNode(), at = (n) => n.getAbsolutePosition().clone(), step = 2, from = Math.round(g.from), count = Math.round((g.to - from) / step) + 1;
    const bend = [["spine_01", 0.6], ["spine_02", 0.44], ["spine_03", 0.2], ["neck_01", -0.4], ["head", -0.45]].map(([n, a]) => [node(n), a]);
    this.clips.drag = { start: rows.length, count, back: true }; g.start(false, 1, g.from, g.to); g.pause();
    for (let i = 0; i < count; i++) {
      g.goToFrame(from + i * step); for (const a of g.animatables) a._animate?.(0);
      const fresh = () => { for (const b of sk.bones) b.getTransformNode()?.computeWorldMatrix(true); }; fresh();
      const l = at(node("upperarm_l")), r = at(node("upperarm_r")), across = l.subtract(r); across.y = 0; const axis = across.normalize(), ahead = Vector3.Cross(axis, Vector3.Up()); // his own left-right line
      if (Vector3.Dot(at(node("ball_l")).subtract(at(node("foot_l"))), ahead) < 0) ahead.scaleInPlace(-1);
      const fwd = Vector3.Dot(Vector3.Cross(axis, Vector3.Up()), ahead) > 0 ? 1 : -1; // which way round is "forward"
      for (const [n, a] of bend) { this._spin(n, axis, a * fwd); fresh(); }
      for (const s of ["l", "r"]) for (const [a, b] of [["upperarm_", "lowerarm_"], ["lowerarm_", "hand_"]]) { // each half of the arm turned to point down and a little ahead
        const n = node(a + s), d = at(node(b + s)).subtract(at(n)).normalize(), to = ahead.scale(0.22).add(Vector3.Down()).normalize(), x = Vector3.Cross(d, to), k = x.length(); if (k > 1e-4) this._spin(n, x.scale(1 / k), Math.atan2(k, Vector3.Dot(d, to))); fresh();
      }
      sk.prepare(true); const M = Float32Array.from(sk.getTransformMatrices(mesh)); for (let b = 0; b < M.length; b += 16) for (const j of [1, 2, 3, 4, 8, 12]) M[b + j] = -M[b + j];
      rows.push(M);
    }
    rows[rows.length - 1] = rows[this.clips.drag.start]; g.stop(); // the last one is the first again (the engine drops its hold on the movement at the very end)
  }
  _spin(n, axis, a) { // turns a bone about a line in the world, whatever its parents do
    const w = Matrix.RotationAxis(axis, a), p = n.parent.getWorldMatrix().clone(); p.setTranslation(Vector3.Zero()); const m = n.rotationQuaternion.toRotationMatrix(new Matrix()), l = m.multiply(p).multiply(w).multiply(p.clone().invert());
    const q = new Quaternion(); l.decompose(undefined, q); n.rotationQuaternion.copyFrom(q);
  }
  _mesh(name, from, room, colour = true) {
    const get = (k) => from.getVerticesData(k), P = Float32Array.from(get(VertexBuffer.PositionKind)), N = Float32Array.from(get(VertexBuffer.NormalKind)), I = Array.from(from.getIndices());
    for (let i = 0; i < P.length; i += 3) { P[i] = -P[i]; N[i] = -N[i]; }
    const m = new Mesh(name, this.scene), v = new VertexData(); v.positions = P; v.normals = N; v.indices = I;
    const uv2 = get(VertexBuffer.UV2Kind), uv = uv2 && get(VertexBuffer.UVKind), which = uv2 || get(VertexBuffer.UVKind), c = colour && get(VertexBuffer.ColorKind); if (uv) v.uvs = Float32Array.from(uv);
    if (colour && !c) v.colors = new Float32Array(P.length / 3 * 4).fill(1);
    if (c) { const n = P.length / 3, st = c.length / n; v.colors = new Float32Array(n * 4).fill(1); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) v.colors[i * 4 + j] = c[i * st + j]; }
    v.matricesIndices = Float32Array.from(get(VertexBuffer.MatricesIndicesKind)); v.matricesWeights = Float32Array.from(get(VertexBuffer.MatricesWeightsKind)); v.applyToMesh(m);
    { const n = P.length / 3, k = new Float32Array(n); for (let i = 0; i < n; i++) k[i] = Math.floor(which[i * 2] * 32); m.setVerticesData("piece", k, false, 1); }
    m.skeleton = this.bare; m.numBoneInfluencers = 4; m.bakedVertexAnimationManager = this.vat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.hasVertexAlpha = false;
    m.bufM = new Float32Array(16 * room); m.bufS = new Float32Array(4 * room); m.thinInstanceSetBuffer("matrix", m.bufM, 16, false); m.thinInstanceSetBuffer(S, m.bufS, 4, false);
    m.bufL = new Float32Array(4 * room); m.thinInstanceSetBuffer("look", m.bufL, 4, false);
    return m;
  }
}
