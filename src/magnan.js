// The start compound ("magnan", Gal 2026-12-22): bulldozed sand berms around a tank laager, old track
// marks leading out through the exit, and the wind lifting sand off the berm tops like off a dune crest.
// Shape and sizes live in berms.js. Removed for good (with the camp) once the dust has swallowed it.
import { Mesh, VertexData, MeshBuilder, ParticleSystem, DynamicTexture, Texture, StandardMaterial, Color3, Color4, Vector3, Matrix, Quaternion } from "./babylon.js";
import { bermHeight, armHeight, SEGMENTS, ARM, ARM_H, BERM_BOUNDS, BERM_H, removeBerms, RAMPS } from "./berms.js";
import { sunDirection } from "./lighting.js";
import { treadMaterial } from "./effects.js";

const SHADY = 0.11;  // the least sunlight a side of the compound is drawn with
const SPACING = 0.6; // mesh spacing, m: fine enough for a crisp crest
const WIND = new Vector3(1.6, 0, 0.55); // the same breeze as the dust and smoke

// The arm outside the exit was pushed up later than the rest: freshly turned sand is darker than what the wind has bleached, most of all
// down its sides. Pale sand on pale sand, nobody saw that it was there.
const FRESH = (x, z) => { const s = Math.min(1, armHeight(x, z) / ARM_H); return s <= 0 || bermHeight(x, z) > ARM_H * 1.15 ? 1 : 1 - 0.2 * Math.min(1, s * 4) * (1 - 0.55 * s * s); };

export class Magnan {
  constructor(scene, terrain) {
    this.scene = scene; this.terrain = terrain; this.parts = [];
    this._berms();
    this._oldTracks();
    this._crestSand();
  }

  _berms() { for (const m of drape(this.scene, this.terrain, bermHeight, BERM_BOUNDS, "berms", BERM_H, SPACING, FRESH)) this.parts.push(m); }

  // ---------- old track marks: the other tanks already left, out through the exit (Gal)
  _oldTracks() {
    const { scene, terrain } = this;
    // where they were parked (side by side, the player's tank is the fourth at x = 0): forward out of the bay,
    // over to the exit, then off to the firing positions and up three of the ramps (Gal: all tracks lead there)
    const bez = (p0, p1, p2, p3, t) => { const u = 1 - t; return p0 * u * u * u + 3 * p1 * u * u * t + 3 * p2 * u * t * t + p3 * t * t * t; };
    const paths = [-20, -10, 10].map((sx, n) => {
      const pts = [], exitX = (n - 1) * 1.2, ramp = RAMPS[[1, 2, 0][n]];
      for (let z = 4; z < 40; z += 1) {
        const k = Math.min(1, Math.max(0, (z - 6) / 26)), ease = k * k * (3 - 2 * k);
        pts.push(new Vector3(sx + (exitX - sx) * ease, 0, z));
      }
      // a smooth sweeping curve from the exit to the foot of the ramp
      const x0 = exitX, z0 = 40, x3 = ramp.x, z3 = ramp.z - 1;
      const L = Math.hypot(x3 - x0, z3 - z0), steps = Math.ceil(L * 1.1);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        pts.push(new Vector3(bez(x0, x0, x3, x3, t), 0, bez(z0, z0 + 22, z3 - 16, z3, t)));
      }
      for (let z = ramp.z; z < ramp.z + 11; z += 1) pts.push(new Vector3(ramp.x, 0, z)); // up the ramp
      return pts;
    });
    { // and one that went on past the ramps: the way to the ambush (story.js), whose own road takes over from it
      const pts = []; for (let i = 0; i <= 70; i++) { const t = i / 70; pts.push(new Vector3(bez(0, 0, -28, -62, t), 0, bez(40, 51, 51, 51, t))); } for (let x = -63; x > -185; x -= 1) pts.push(new Vector3(x, 0, 51 + 0.5 * Math.sin(x / 17))); paths.push(pts);
    }
    const mat = treadMaterial(scene, "oldTreadMat");
    const strip = MeshBuilder.CreateGround("oldTreads", { width: 0.62, height: 0.62 }, scene);
    strip.material = mat; strip.isPickable = false; strip.alwaysSelectAsActiveMesh = true;
    const mats = [], cols = [], M = new Matrix();
    for (const pts of paths) for (const side of [1.52, -1.52]) for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dir = b.subtract(a), len = dir.length(), head = Math.atan2(dir.x, dir.z);
      const ox = Math.cos(head) * side, oz = -Math.sin(head) * side;
      const x = (a.x + b.x) / 2 + ox, z = (a.z + b.z) / 2 + oz;
      const pitch = -Math.atan2(terrain.heightAt(b.x + ox, b.z + oz) - terrain.heightAt(a.x + ox, a.z + oz), len); // lie along a ramp
      Matrix.ComposeToRef(new Vector3(1, 1, (len + 0.05) / 0.62), Quaternion.RotationYawPitchRoll(head, pitch, 0),
        new Vector3(x, terrain.heightAt(x, z) + 0.02, z), M);
      M.copyToArray(mats, mats.length);
      // older than the player's own marks: half filled in already, fainter the further they run
      cols.push(1, 1, 1, 0.5 - 0.2 * Math.min(1, i / pts.length));
    }
    strip.thinInstanceSetBuffer("matrix", new Float32Array(mats), 16, true);
    strip.thinInstanceSetBuffer("color", new Float32Array(cols), 4, true);
    this.parts.push(strip);
  }

  // ---------- wind takes grains and fine dust off the berm tops, like spindrift off a dune crest (Gal)
  _crestSand() {
    const { scene, terrain } = this;
    // points along the crests that face the wind
    const crest = [];
    for (const [ax, az, bx, bz] of [...SEGMENTS, ...ARM.slice(1).map((p, i) => [...ARM[i], ...p])]) {
      const L = Math.hypot(bx - ax, bz - az);
      for (let d = 0; d < L; d += 1.5) {
        const x = ax + ((bx - ax) * d) / L, z = az + ((bz - az) * d) / L;
        crest.push(new Vector3(x, terrain.heightAt(x, z), z));
      }
    }
    const tex = new DynamicTexture("crestGrain", { width: 32, height: 32 }, scene, false), c = tex.getContext();
    const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.6, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g; c.fillRect(0, 0, 32, 32); tex.hasAlpha = true; tex.update();
    const start = (ps) => {
      ps.startPositionFunction = (wm, out) => {
        const p = crest[(Math.random() * crest.length) | 0];
        out.set(p.x + (Math.random() - 0.5) * 1.2, p.y - 0.05, p.z + (Math.random() - 0.5) * 1.2);
      };
      ps.emitter = Vector3.Zero(); ps.particleTexture = tex; ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
      ps.isLocal = false; ps.start(); this.parts.push(ps);
    };
    // grains: skip off the top, carried downwind, fall back onto the lee side
    const grains = new ParticleSystem("crestGrains", 110, scene);
    grains.direction1 = new Vector3(0.8, 0.4, 0.2); grains.direction2 = new Vector3(1.6, 1.2, 0.6);
    grains.minEmitPower = 1; grains.maxEmitPower = 2.2; grains.gravity = new Vector3(WIND.x, -2.5, WIND.z);
    grains.minSize = 0.03; grains.maxSize = 0.07; grains.minLifeTime = 0.9; grains.maxLifeTime = 1.8;
    grains.color1 = new Color4(0.95, 0.9, 0.78, 0.9); grains.color2 = new Color4(0.85, 0.78, 0.64, 0.8); grains.colorDead = new Color4(0.9, 0.85, 0.72, 0);
    grains.emitRate = 55; start(grains); this.grains = grains;
    // fine powder: a thin veil streaming off the crest and thinning out downwind
    const veil = new ParticleSystem("crestVeil", 45, scene, null, true);
    veil.direction1 = new Vector3(1, 0.15, 0.3); veil.direction2 = new Vector3(1.8, 0.5, 0.7);
    veil.minEmitPower = 0.8; veil.maxEmitPower = 1.6; veil.gravity = new Vector3(WIND.x * 0.5, 0.05, WIND.z * 0.5);
    veil.minSize = 0.8; veil.maxSize = 2.2; veil.minLifeTime = 2.5; veil.maxLifeTime = 4.5;
    veil.addSizeGradient(0, 0.5); veil.addSizeGradient(1, 1.8);
    veil.color1 = new Color4(0.92, 0.87, 0.76, 0.12); veil.color2 = new Color4(0.88, 0.82, 0.7, 0.07); veil.colorDead = new Color4(0.9, 0.85, 0.72, 0);
    veil.emitRate = 12; start(veil); this.veil = veil;
    // real drifting-dust frames (the smoke sheet the other dust uses) instead of a drawn dot, which left dark fringes
    veil.particleTexture = new Texture("fx/Smoke_SpriteSheet_8x8.webp", scene);
    veil.spriteCellWidth = veil.spriteCellHeight = 128; veil.startSpriteCellID = 0; veil.endSpriteCellID = 63;
    veil.spriteRandomStartCell = true; veil.spriteCellChangeSpeed = 0.25; veil.spriteCellLoop = true;
    this.t = 0;
  }

  update(dt) {
    // gusts: the spindrift comes and goes with the wind
    this.t += dt;
    const gust = 0.35 + 0.65 * Math.max(0, Math.sin(this.t * 0.45) * 0.6 + Math.sin(this.t * 1.13 + 1) * 0.4);
    this.grains.emitRate = 55 * gust; this.veil.emitRate = 12 * gust;
  }

  dispose() {
    removeBerms();
    for (const p of this.parts) p.dispose();
    this.parts = [];
  }
}

// One mesh draped over the ground for a shape added to the desert (berms, firing ramps): the same powder
// as the sand around it, normals straight from the shape, plus its baked sun shadow if it throws one.
export function drape(scene, terrain, heightFn, B, name, maxH, STEP = SPACING, tone = null) {
  const out = [], BOUNDS = B, bermHeight = heightFn, BERM_H = maxH;
  const nx = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / STEP) + 1, nz = Math.ceil((BOUNDS.z1 - BOUNDS.z0) / STEP) + 1;
    const H = new Float32Array(nx * nz), G = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = BOUNDS.x0 + i * STEP, z = BOUNDS.z0 + j * STEP, k = j * nx + i;
      H[k] = bermHeight(x, z); G[k] = terrain.groundAt(x, z);
    }
    // sun shadow: march from each point toward the sun; a berm in the way shades it
    const toSun = sunDirection().scale(-1), sh = new Float32Array(nx * nz);
    const lenXZ = Math.hypot(toSun.x, toSun.z), rise = toSun.y / lenXZ; // metres up per metre toward the sun
    for (let k = 0; k < nx * nz; k++) {
      const i = k % nx, j = (k - i) / nx, x = BOUNDS.x0 + i * STEP, z = BOUNDS.z0 + j * STEP;
      for (let t = 0.4; t < BERM_H / rise + 1; t += 0.4) {
        const qx = x + (toSun.x / lenXZ) * t, qz = z + (toSun.z / lenXZ) * t;
        if (bermHeight(qx, qz) > H[k] + rise * t + 0.05) { sh[k] = 1; break; }
      }
    }
    const pos = [], col = [], uv = [], nrm = [], idx = [], shPos = [], shCol = [], shIdx = [];
    const map = new Int32Array(nx * nz).fill(-1), smap = new Int32Array(nx * nz).fill(-1);
    const vert = (k) => {
      if (map[k] >= 0) return map[k];
      const i = k % nx, j = (k - i) / nx, x = BOUNDS.x0 + i * STEP, z = BOUNDS.z0 + j * STEP;
      const h = H[k];
      pos.push(x, G[k] + (h > 0.01 ? h : -0.05), z); uv.push(x / 7, z / 7);
      // normal straight from the shape (smooth, always up-facing)
      const e = 0.3, hx = (bermHeight(x + e, z) - bermHeight(x - e, z)) / (2 * e), hz = (bermHeight(x, z + e) - bermHeight(x, z - e)) / (2 * e);
      let inv = 1 / Math.hypot(hx, 1, hz), n = [-hx * inv, inv, -hz * inv];
      // the steep sides of the compound, turned away from the sun: bright sand and sky all round light them, they are never black
      if (tone) { const lit = n[0] * toSun.x + n[1] * toSun.y + n[2] * toSun.z; if (lit < SHADY) { const k = (SHADY - lit) / (toSun.y - lit); n = [n[0] * (1 - k), n[1] * (1 - k) + k, n[2] * (1 - k)]; inv = 1 / Math.hypot(...n); n = n.map((v) => v * inv); } }
      nrm.push(...n);
      // tone: wind-sorted pale powder on the crest, dozer-blade streaks down the sides, a darker damp-ish foot
      const s = h / BERM_H, streak = 0.5 + 0.5 * Math.sin(x * 2.3 + z * 1.7) * Math.sin(x * 0.7 - z * 2.9);
      const t = 0.96 + 0.06 * s * s - 0.035 * streak * Math.sin(Math.PI * Math.min(1, s * 1.2)) - 0.02 * (1 - s) * (s > 0 ? 1 : 0);
      const f = tone ? tone(x, z) : 1;
      col.push(t * f, t * f * (0.97 + 0.03 * f), t * f * (0.9 + 0.1 * f), 1);
      return (map[k] = pos.length / 3 - 1);
    };
    const svert = (k) => {
      if (smap[k] >= 0) return smap[k];
      const i = k % nx, j = (k - i) / nx;
      shPos.push(BOUNDS.x0 + i * STEP, G[k] + H[k] + 0.03, BOUNDS.z0 + j * STEP);
      // the same shade as the camp's baked shadows. A steep side turned away from the sun is dark already: shaded twice it came out black
      const x = BOUNDS.x0 + i * STEP, z = BOUNDS.z0 + j * STEP, hx = (bermHeight(x + 0.3, z) - bermHeight(x - 0.3, z)) / 0.6, hz = (bermHeight(x, z + 0.3) - bermHeight(x, z - 0.3)) / 0.6;
      shCol.push(0.2, 0.17, 0.12, sh[k] * 0.5 * Math.max(0, Math.min(1, (toSun.y - toSun.x * hx - toSun.z * hz) / Math.hypot(hx, 1, hz) * 2)));
      return (smap[k] = shPos.length / 3 - 1);
    };
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      if (H[a] > 0.01 || H[b] > 0.01 || H[c] > 0.01 || H[d] > 0.01) idx.push(vert(a), vert(b), vert(c), vert(b), vert(d), vert(c));
      if (sh[a] || sh[b] || sh[c] || sh[d]) shIdx.push(svert(a), svert(c), svert(b), svert(b), svert(c), svert(d));
    }
    const m = new Mesh(name, scene), vd = new VertexData();
    vd.positions = pos; vd.indices = idx; vd.uvs = uv; vd.colors = col; vd.normals = nrm; vd.applyToMesh(m);
    // the desert's own powder texture, without the old ruts pressed into it
    const sand = terrain.mesh.material, mat = new StandardMaterial(name + "Mat", scene);
    mat.diffuseTexture = sand.diffuseTexture; mat.specularColor = new Color3(0, 0, 0); mat.backFaceCulling = false;
    m.material = mat; m.isPickable = false; // no live shadow map here: outside its small area it sampled as dark smudges along the crests
    out.push(m);

    if (!shIdx.length) return out; // the high summer sun leaves almost no shade beside a 3 m berm
    const s = new Mesh(name + "Shadow", scene), sd = new VertexData();
    sd.positions = shPos; sd.indices = shIdx; sd.colors = shCol; sd.applyToMesh(s);
    const smat = new StandardMaterial(name + "ShadowMat", scene);
    smat.diffuseColor = new Color3(0, 0, 0); smat.specularColor = new Color3(0, 0, 0); smat.emissiveColor = new Color3(1, 1, 1);
    smat.disableLighting = true; smat.backFaceCulling = false; smat.zOffset = -2; smat.alpha = 0.999; // vertex alpha does the rest
    s.hasVertexAlpha = true; s.useVertexColors = true;
    s.material = smat; s.isPickable = false;
    out.push(s);
    return out;
}

