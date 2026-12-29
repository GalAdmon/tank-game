// An old oil drum with a small fire in it, the kind people warm their hands at, out in the middle of the target range
// (Gal 2026-12-29). Nothing in the practice mentions it: whoever is curious and switches to the thermal sight sees it
// blaze among the cold wrecks, and understands by himself what that sight is for.
//
// Built after photos: a fire in a ribbed steel drum by day (flickr 27794163340: scorched dark at the top, flames a hand or
// two over the rim) and a picket line's rusty one with a plank sticking out (flickr 3044477034). Air holes low in the side.
// The rust is Poly Haven's "Barrel Stove" (CC0), sooted and dusted offline -> fire-drum.webp.
import { Mesh, VertexData, Vector3, StandardMaterial, Texture, DynamicTexture, ParticleSystem, Color3, Color4 } from "./babylon.js";
import { smokePS } from "./weapons.js";
import { Q } from "./quality.js";
import picUrl from "./assets/fire-drum.webp?url";

const AT = { x: -73, z: 128 };     // among the targets, clear of the lines from the ramps to the APCs
const R = 0.29, H = 0.88, N = 20;  // a 200 litre drum
const BED = 0.6;                   // m: how high the embers lie in it

export class FireDrum {
  constructor(scene, terrain, breakables) {
    const y = terrain.heightAt(AT.x, AT.z) - 0.05; this.foot = new Vector3(AT.x, y, AT.z); this.lit = true;
    const P = [], U = [], C = [], I = [], heat = (h) => 0.5 + 0.5 * Math.min(1, Math.max(0, h / BED)); // the steel is hottest beside the fire
    const vert = (x, h, z, u, v, hot = heat(h)) => { P.push(AT.x + x, y + h, AT.z + z); U.push(u, 1 - v / 512); C.push(1, 1, 1, hot); return P.length / 3 - 1; };
    const ring = (r, h, v) => { const s = P.length / 3; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; vert(Math.cos(a) * r, h, Math.sin(a) * r, i / N, v); } return s; };
    const wall = (a, b) => { for (let i = 0; i < N; i++) I.push(a + i, b + i, a + i + 1, a + i + 1, b + i, b + i + 1); };
    let last = null; // outside, bottom to top: the rolled edge and the two ribs stand out a little
    for (const [r, h] of [[R + 0.008, 0], [R, 0.03], [R, 0.27], [R + 0.014, 0.295], [R, 0.32], [R, 0.56], [R + 0.014, 0.585], [R, 0.61], [R, H - 0.03], [R + 0.01, H - 0.012], [R + 0.004, H]]) { const s = ring(r, h, 382 - 380 * (h / H)); if (last !== null) wall(last, s); last = s; }
    const rim = ring(R - 0.012, H - 0.004, 386), low = ring(R - 0.014, BED, 444); wall(rim, low);
    { // the bottom, seen once it lies on its side
      const c = vert(0, 0.02, 0, 0.5, 350), s = P.length / 3;
      for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; vert(Math.cos(a) * R, 0.02, Math.sin(a) * R, 0.5 + 0.1 * Math.cos(a), 350 + 30 * Math.sin(a)); }
      for (let i = 0; i < N; i++) I.push(c, s + i + 1, s + i);
    }
    { // the embers
      const c = vert(0, BED + 0.05, 0, 0.25, 480, 1), s = P.length / 3;
      for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; vert(Math.cos(a) * R * 0.96, BED, Math.sin(a) * R * 0.96, 0.25 + 0.22 * Math.cos(a), 480 + 28 * Math.sin(a), 1); }
      for (let i = 0; i < N; i++) I.push(c, s + i, s + i + 1);
    }
    for (const [x0, z0, x1, z1, top] of [[0.12, 0.08, -0.3, -0.08, 1.2], [-0.1, 0.14, 0.27, -0.06, 1.05]]) { // two bits of scrap wood, charred at the lower end
      const a = new Vector3(x0, BED - 0.1, z0), b = new Vector3(x1, top, z1), d = b.subtract(a), s = Vector3.Cross(d, Vector3.Up()).normalize().scale(0.045), t = Vector3.Cross(d, s).normalize().scale(0.014);
      const e = [s.add(t), s.subtract(t), s.add(t).scale(-1), t.subtract(s)];
      for (let k = 0; k < 4; k++) { const m = e[k], n = e[(k + 1) % 4], v = 452 + 13 * k, i = vert(a.x + m.x, a.y + m.y, a.z + m.z, 0.99, v, 1); vert(a.x + n.x, a.y + n.y, a.z + n.z, 0.99, v + 12, 1); vert(b.x + n.x, b.y + n.y, b.z + n.z, 0.51, v + 12, 0.45); vert(b.x + m.x, b.y + m.y, b.z + m.z, 0.51, v, 0.45); I.push(i, i + 1, i + 2, i, i + 2, i + 3); }
    }
    const mesh = this.mesh = new Mesh("fireDrum", scene), vd = new VertexData(); vd.positions = P; vd.uvs = U; vd.colors = C; vd.indices = I; vd.normals = []; VertexData.ComputeNormals(P, I, vd.normals);
    for (let i = 0; i <= P.length / 3 - 1; i++) { // facing out of the steel, whichever way the triangles run
      const x = P[i * 3] - AT.x, z = P[i * 3 + 2] - AT.z, out = i < rim ? 1 : i < low + N + 1 ? -1 : 0; if (out && (vd.normals[i * 3] * x + vd.normals[i * 3 + 2] * z) * out < 0) for (let k = 0; k < 3; k++) vd.normals[i * 3 + k] *= -1;
    }
    vd.applyToMesh(mesh, true); mesh.hasVertexAlpha = false; mesh.isPickable = false; mesh.receiveShadows = true; // a vertex's alpha is how hot it is (thermal.js)
    const m = mesh.material = new StandardMaterial("fireDrumMat", scene); m.diffuseTexture = new Texture(picUrl, scene, false, true);
    m.specularColor = new Color3(0.09, 0.085, 0.075); m.specularPower = 22; m.emissiveColor = new Color3(0.2, 0.185, 0.155); m.backFaceCulling = false;

    // knocked over by a shell, a bomb or the tank, like the flags; the fire goes out
    const item = this.item = breakables.add({ name: "fireDrum", steel: true, kind: "topple", foot: this.foot, radius: 0.5, height: 1, maxTilt: 1.55, hinge: { y: 0 }, onBreak: () => this.out() });
    breakables.claim(mesh, [{ metadata: { breakable: item } }], [P.length / 3]);
    this._fire(scene); this._hot(scene);
  }

  _fire(scene) {
    const t = this.tex = new DynamicTexture("flameTongues", { width: 256, height: 128 }, scene, true), c = t.getContext(); c.clearRect(0, 0, 256, 128);
    for (let k = 0; k < 4; k++) { // four tongues, each leaning its own way: orange outside, nearly white low down inside
      const x = 32 + k * 64, bend = [9, -7, 3, -11][k];
      for (const [w, top, col] of [[21, 6, "rgba(255,120,28,.55)"], [16, 24, "rgba(255,168,44,.8)"], [10, 52, "rgba(255,232,150,.95)"]]) {
        c.filter = "blur(2px)"; c.fillStyle = col; c.beginPath(); c.moveTo(x + bend, top); c.bezierCurveTo(x - w * 0.2, top + 34, x - w, 84, x - w * 0.8, 104); c.quadraticCurveTo(x, 130, x + w * 0.8, 104); c.bezierCurveTo(x + w, 78, x + w * 0.4 + bend, top + 40, x + bend, top); c.fill();
      }
    }
    t.update(); t.hasAlpha = true;
    const f = this.flame = new ParticleSystem("drumFlame", 40, scene, null, true); f.particleTexture = t; f.spriteCellWidth = 64; f.spriteCellHeight = 128; f.startSpriteCellID = 0; f.endSpriteCellID = 3; f.spriteRandomStartCell = true; f.spriteCellChangeSpeed = 0;
    f.emitter = this.foot.add(new Vector3(0, BED + 0.18, 0)); f.minEmitBox = new Vector3(-0.17, 0, -0.17); f.maxEmitBox = new Vector3(0.17, 0.06, 0.17);
    f.direction1 = new Vector3(-0.1, 0.7, -0.08); f.direction2 = new Vector3(0.28, 1.25, 0.16); f.minEmitPower = f.maxEmitPower = 1; f.gravity = new Vector3(0.5, 0.3, 0.2);
    f.addColorGradient(0, new Color4(1, 0.95, 0.85, 0)); f.addColorGradient(0.15, new Color4(1, 0.95, 0.85, 0.95)); f.addColorGradient(0.6, new Color4(1, 0.8, 0.6, 0.75)); f.addColorGradient(1, new Color4(0.9, 0.45, 0.25, 0));
    f.addSizeGradient(0, 0.24); f.addSizeGradient(0.35, 0.42); f.addSizeGradient(1, 0.16); f.minScaleX = 0.5; f.maxScaleX = 0.8; f.minScaleY = 1; f.maxScaleY = 1.5;
    f.minLifeTime = 0.28; f.maxLifeTime = 0.6; f.blendMode = ParticleSystem.BLENDMODE_STANDARD; f.updateSpeed = 1 / 60; f.emitRate = 42; f.start();
    const s = this.smoke = smokePS("drumSmoke", 24, scene); s.emitter = this.foot.add(new Vector3(0, H + 0.45, 0)); s.minEmitBox = new Vector3(-0.1, 0, -0.1); s.maxEmitBox = new Vector3(0.1, 0.1, 0.1); // a thin wisp
    s.direction1 = new Vector3(0.1, 0.8, 0); s.direction2 = new Vector3(0.5, 1.3, 0.25); s.minEmitPower = s.maxEmitPower = 1; s.gravity = new Vector3(0.45, 0.1, 0.18);
    s.addColorGradient(0, new Color4(0.55, 0.52, 0.48, 0)); s.addColorGradient(0.2, new Color4(0.58, 0.55, 0.5, 0.15)); s.addColorGradient(1, new Color4(0.7, 0.66, 0.6, 0));
    s.addSizeGradient(0, 0.3); s.addSizeGradient(1, 1.7); s.minLifeTime = 1.6; s.maxLifeTime = 3; s.blendMode = ParticleSystem.BLENDMODE_STANDARD; s.emitRate = 6 * Q.particles; s.start();
  }

  // the flames as the thermal sight has them: drawn only into its heat picture, flickering
  _hot(scene) {
    const m = this.hot = new Mesh("drumHeat", scene), P = [], I = [], n = 8, rows = [[0.2, 0], [0.24, 0.16], [0.15, 0.4], [0.02, 0.66]];
    for (const [r, h] of rows) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; P.push(Math.cos(a) * r, h, Math.sin(a) * r); }
    for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; I.push(a, a + n, b, b, a + n, b + n); }
    const vd = new VertexData(); vd.positions = P; vd.indices = I; vd.normals = []; VertexData.ComputeNormals(P, I, vd.normals); vd.applyToMesh(m);
    m.position.copyFrom(this.foot); m.position.y += BED + 0.14; m.layerMask = 0; m.isPickable = false; m.alwaysSelectAsActiveMesh = true;
  }

  // the tank does not tip it over, it flattens it
  bump(state, breakables) { if (this.lit && breakables._touches(this.item, state, 1.95, 4.9)) { this.item.kind = "crush"; this.item.hinge = null; } }
  out() { if (!this.lit) return; this.lit = false; this.flame.stop(); this.smoke.stop(); this.hot.setEnabled(false); }
  update(t) { if (this.lit) { this.hot.scaling.set(1 + 0.14 * Math.sin(t * 13), 0.85 + 0.2 * Math.sin(t * 9.1) + 0.14 * Math.sin(t * 17.3), 1 + 0.14 * Math.cos(t * 11)); this.hot.rotation.z = -0.12 + 0.1 * Math.sin(t * 6.7); } }
  dispose() { this.flame.dispose(true); this.smoke.dispose(false); this.hot.dispose(); this.mesh.dispose(false, true); }
}
