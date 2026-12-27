// Dust kicked up by the tracks, drifting dust in the air, and track marks left in the sand.
import { Q } from "./quality.js";
import {
  ParticleSystem, DynamicTexture, Texture, Vector3, Color4, Color3, Mesh, MeshBuilder,
  StandardMaterial, Matrix, Quaternion, TransformNode,
} from "@babylonjs/core";

export function softPuffTexture(scene) {
  const S = 128;
  const tex = new DynamicTexture("puff", { width: S, height: S }, scene, false);
  const ctx = tex.getContext();
  // a few overlapping soft blobs, so puffs look cloudy rather than perfectly round
  ctx.clearRect(0, 0, S, S);
  const blobs = [[64, 64, 60, 0.55], [48, 58, 34, 0.35], [80, 70, 30, 0.35], [62, 82, 28, 0.3], [70, 46, 26, 0.3]];
  for (const [x, y, r, a] of blobs) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  }
  tex.update();
  tex.hasAlpha = true;
  return tex;
}

// Based on Gal's photos of Merkavas driving on powder: the dust boils out from the rear sprockets and is
// thrown back and up into tall, billowing clouds that trail behind and drift wide; at speed the front of
// the tracks sprays it forward and out as well. Uses the animated smoke sprite sheet (Babylon assets, CC BY)
// so it churns like real dust rather than flat puffs.
export class TrackDust {
  constructor(scene, tank) {
    this.tank = tank;
    const sheet = new Texture("fx/Smoke_SpriteSheet_8x8.png", scene);
    this.systems = [];
    const make = (name, cap, local, front, side = false) => {
      const em = new TransformNode(name, scene);
      em.parent = tank.root; em.position.copyFrom(local);
      const ps = new ParticleSystem(name, cap, scene, null, true);
      ps.particleTexture = sheet;
      ps.spriteCellWidth = ps.spriteCellHeight = 128;
      ps.startSpriteCellID = 0; ps.endSpriteCellID = 63; ps.spriteRandomStartCell = true;
      ps.spriteCellChangeSpeed = 0.35; ps.spriteCellLoop = true;
      ps.emitter = Vector3.Zero(); // set every frame from em
      ps.minEmitBox = new Vector3(-0.35, 0, -0.3);
      ps.maxEmitBox = new Vector3(0.35, 0.3, 0.3);
      // the sprite sheet is shaded grey, so the colour is pushed above 1 to come out pale sand
      // powder dust: thick and pale, billows up and hangs in the air for a long time
      ps.addColorGradient(0, new Color4(1.40, 1.27, 1.04, 0.0));
      ps.addColorGradient(0.05, new Color4(1.40, 1.27, 1.04, front ? 0.36 : 0.54));
      ps.addColorGradient(0.4, new Color4(1.46, 1.34, 1.12, 0.24));
      ps.addColorGradient(1, new Color4(1.50, 1.40, 1.20, 0.0));
      if (side) { ps.addSizeGradient(0, 1.2); ps.addSizeGradient(0.3, 3.6); ps.addSizeGradient(1, 7); }
      else if (front) { ps.addSizeGradient(0, 0.6); ps.addSizeGradient(0.3, 2.2); ps.addSizeGradient(1, 4); }
      else { ps.addSizeGradient(0, 1.0); ps.addSizeGradient(0.25, 3.6); ps.addSizeGradient(1, 8); }
      // video: the cloud stays low and wide and hangs for 5-10 s. Less here, in time and in amount: at full strength it
      // got in the way of the game (Gal 2026-12-27)
      ps.minLifeTime = front ? 1.2 : 3; ps.maxLifeTime = front ? 2.4 : 6.5;
      ps.addDragGradient(0, 0.0); ps.addDragGradient(0.3, 0.6); ps.addDragGradient(1, 0.9); // thrown hard, then hangs
      ps.gravity = new Vector3(1.6, 0.25, 0.55); // breeze carries it off; warm, fine dust even rises a little
      ps.minAngularSpeed = -0.5; ps.maxAngularSpeed = 0.5;
      ps.minInitialRotation = 0; ps.maxInitialRotation = Math.PI * 2;
      ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
      ps.emitRate = 0;
      ps.updateSpeed = 1 / 60;
      ps.start();
      this.systems.push({ ps, em, left: local.x > 0, front, side });
    };
    for (const sx of [1, -1]) {
      make(sx > 0 ? "dustL" : "dustR", 2600, new Vector3(sx * 1.5, 0.35, -3.6), false); // rear sprocket
      make(sx > 0 ? "dustFL" : "dustFR", 500, new Vector3(sx * 1.55, 0.2, 3.7), true);  // front of the track
      // Gal's driving video: powder also boils out sideways from under the skirts along the whole track
      make(sx > 0 ? "dustSL" : "dustSR", 900, new Vector3(sx * 2.1, 0.25, -0.6), false, true);
    }
    this._f = new Vector3(); this._r = new Vector3();
  }

  // speed of each track in m/s (signed)
  update(speedLeft, speedRight) {
    const wm = this.tank.root.getWorldMatrix();
    const fwd = Vector3.TransformNormalToRef(new Vector3(0, 0, 1), wm, this._f).normalize();
    const right = Vector3.TransformNormalToRef(new Vector3(1, 0, 0), wm, this._r).normalize();
    for (const s of this.systems) {
      const sv = s.left ? speedLeft : speedRight, v = Math.abs(sv);
      s.em.computeWorldMatrix(true);
      s.ps.emitter = s.em.getAbsolutePosition().clone();
      // dust comes off the end of the track that is moving away: the rear going forward, the front in reverse
      const lead = s.front ? (sv < 0 ? 1 : 0.35) : (sv > 0 ? 1 : 0.35);
      const minV = s.front ? 2.5 : s.side ? 1.5 : 0.15;
      s.ps.emitRate = v < minV ? 0 : (s.side ? (v - minV) * 2.4 : s.front ? (v - minV) * 6 : 5 + v * 6.4) * (s.side ? 1 : lead) * Q.particles;
      if (s.side) {
        // rolls out low from the skirt, mostly sideways, trailing a little behind
        const out = right.scale(s.left ? 1 : -1);
        s.ps.minEmitBox.set(-0.9, 0, -0.9); s.ps.maxEmitBox.set(0.9, 0.2, 0.9);
        s.ps.direction1 = out.scale(0.6).add(fwd.scale(-0.6)).add(new Vector3(0, 0.15, 0));
        s.ps.direction2 = out.scale(1.6).add(fwd.scale(-0.1)).add(new Vector3(0, 0.6, 0));
        s.ps.minEmitPower = 0.8 + v * 0.08; s.ps.maxEmitPower = 1.4 + v * 0.14;
        continue;
      }
      // thrown away from the tank along its length, up, and out to the side
      const away = fwd.scale(s.front ? 1 : -1), out = right.scale(s.left ? 1 : -1);
      const k = Math.min(1, v / 12);
      s.ps.direction1 = away.scale(0.6 + k * 1.2).add(out.scale(-0.2)).add(new Vector3(0, 0.5, 0));
      s.ps.direction2 = away.scale(1.2 + k * 2.2).add(out.scale(1.2)).add(new Vector3(0, 1.1 + k * 1.0, 0)); // wide and low, as in the video
      s.ps.minEmitPower = 0.6 + v * 0.12;
      s.ps.maxEmitPower = 1.2 + v * 0.22;
    }
  }
}

// Fine dust hanging in the air around the camera, drifting with the wind.
export function airDust(scene, camera) {
  const ps = new ParticleSystem("airDust", 600, scene);
  ps.particleTexture = softPuffTexture(scene);
  ps.emitter = camera.position;
  ps.minEmitBox = new Vector3(-40, -4, -40);
  ps.maxEmitBox = new Vector3(40, 10, 40);
  ps.color1 = new Color4(0.9, 0.84, 0.74, 0.10);
  ps.color2 = new Color4(0.85, 0.78, 0.66, 0.07);
  ps.colorDead = new Color4(0.9, 0.84, 0.74, 0);
  ps.minSize = 3; ps.maxSize = 7;
  ps.minLifeTime = 6; ps.maxLifeTime = 12;
  ps.emitRate = 50;
  const set = (q) => { ps.emitRate = q.airDust ? 50 * q.particles : 0; };
  set(Q); ps.onBeforeDrawParticlesObservable.add(() => { if (ps._q !== Q.name) { ps._q = Q.name; set(Q); } });
  ps.direction1 = new Vector3(1.2, -0.05, 0.4);
  ps.direction2 = new Vector3(2.0, 0.15, 0.8);
  ps.minEmitPower = 0.6; ps.maxEmitPower = 1.2;
  ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
  ps.preWarmCycles = 200;
  ps.start();
  return ps;
}

// Powder blown low over the ground by the wind, in thin drifting sheets.
export function windWisps(scene, centre) {
  const ps = new ParticleSystem("windWisps", 500, scene);
  ps.particleTexture = softPuffTexture(scene);
  ps.emitter = centre; // a point on the ground near the tank, kept up to date by the game
  ps.minEmitBox = new Vector3(-45, 0, -45);
  ps.maxEmitBox = new Vector3(45, 0.6, 45);
  ps.addColorGradient(0, new Color4(0.93, 0.89, 0.80, 0));
  ps.addColorGradient(0.3, new Color4(0.93, 0.89, 0.80, 0.16));
  ps.addColorGradient(1, new Color4(0.93, 0.89, 0.80, 0));
  ps.minScaleX = 2.5; ps.maxScaleX = 4; ps.minScaleY = 0.5; ps.maxScaleY = 0.8; // long and low
  ps.minSize = 1.5; ps.maxSize = 3.5;
  ps.minLifeTime = 3; ps.maxLifeTime = 6;
  ps.emitRate = 45;
  ps.onBeforeDrawParticlesObservable.add(() => { ps.emitRate = 45 * Q.particles; });
  ps.direction1 = new Vector3(4, 0, 1.4);
  ps.direction2 = new Vector3(6, 0.15, 2.2);
  ps.minEmitPower = 1; ps.maxEmitPower = 1.6;
  ps.billboardMode = ParticleSystem.BILLBOARDMODE_Y;
  ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
  ps.preWarmCycles = 150;
  ps.start();
  return ps;
}

// Marks pressed into the sand behind each track. A fixed pool of flat strips that get reused.
// The tread print texture + material, shared with the old track marks at the start compound (magnan.js).
export function treadMaterial(scene, name = "treadMat") {
    const tex = new DynamicTexture("treads", { width: 64, height: 64 }, scene, false);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 64, 64);
    const g = ctx.createLinearGradient(0, 0, 64, 0); // soft edges across the track
    g.addColorStop(0, "rgba(255,250,235,0)");
    g.addColorStop(0.06, "rgba(255,250,235,0.35)"); // powder pushed up at the edges
    g.addColorStop(0.16, "rgba(120,100,72,0.30)");  // the pressed-down track
    g.addColorStop(0.84, "rgba(120,100,72,0.30)");
    g.addColorStop(0.94, "rgba(255,250,235,0.35)");
    g.addColorStop(1, "rgba(255,250,235,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = "rgba(85,68,45,0.30)";
    for (let y = 0; y < 64; y += 16) ctx.fillRect(9, y, 46, 6); // tread bars printed in the powder
    tex.update();
    tex.hasAlpha = true;
    tex.wrapV = Texture.WRAP_ADDRESSMODE;

    const mat = new StandardMaterial(name, scene);
    mat.diffuseTexture = tex;
    mat.useAlphaFromDiffuseTexture = true;
    mat.specularColor = new Color3(0, 0, 0);
    mat.zOffset = -2;
    mat.backFaceCulling = false;
    mat.disableLighting = false;
    return mat;
}

export class TrackMarks {
  // the tank's tracks unless told otherwise; the pickup's tyres use the same marks (wheeldust.js)
  constructor(scene, terrain, { name = "treadMark", max = 1400, width = 0.62, side = 1.52, back = -0.2, every = 0.5, gap = 2, along = false, mat = treadMaterial(scene) } = {}) {
    this.terrain = terrain;
    this.max = max;
    this.sides = [side, -side]; this.back = back; this.every = every; this.gap = gap; this.along = along; // along: lie the way the wheel went, not the way the vehicle points

    this.mesh = MeshBuilder.CreateGround(name, { width, height: 0.62 }, scene);
    this.mesh.material = mat;
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.buf = new Float32Array(16 * this.max);
    // start all far below the ground
    const hidden = Matrix.Translation(0, -1000, 0);
    for (let i = 0; i < this.max; i++) hidden.copyToArray(this.buf, i * 16);
    this.mesh.thinInstanceSetBuffer("matrix", this.buf, 16, false);
    // per-mark colour; its alpha fades as wind-blown powder fills the mark back in (see _fade)
    this.col = new Float32Array(4 * this.max).fill(1);
    this.mesh.thinInstanceSetBuffer("color", this.col, 4, false);
    this.born = new Float32Array(this.max).fill(-1e9);
    this.clock = 0; this.fadeTimer = 0;
    this.next = 0;
    this.last = [null, null];
    this._m = new Matrix();
  }

  // pos of each track's middle-bottom in world, heading in radians, turn rate in rad/s
  update(tank, heading, turn = 0, dt = 1 / 60) {
    this.age(tank.root.position, dt);
    this.press(tank.root.getWorldMatrix(), heading, turn);
  }
  // time passes: the marks fill back in (centre: where the player is)
  age(centre, dt) {
    this.clock += dt;
    if ((this.fadeTimer += dt) > 0.25) { this.fadeTimer = 0; this._fade(centre); }
  }
  // whatever stands at this matrix has moved: mark the sand it covered
  press(world, heading, turn = 0) {
    this.turn = turn;
    let changed = false;
    for (let s = 0; s < 2; s++) {
      const local = new Vector3(this.sides[s], 0, this.back);
      const p = Vector3.TransformCoordinates(local, world);
      const last = this.last[s];
      if (last && Vector3.DistanceSquared(last, p) < this.every * this.every) continue;
      this.last[s] = p;
      if (!last || Vector3.DistanceSquared(last, p) > this.gap * this.gap) continue;
      this._place(last, p, this.along ? Math.atan2(p.x - last.x, p.z - last.z) : heading);
      changed = true;
    }
    if (changed) this.mesh.thinInstanceBufferUpdated("matrix");
  }

  // one strip from point a to point b, lying on the sand
  _place(a, b, heading) {
    const t = this.terrain;
    const p = Vector3.Center(a, b);
    const len = Vector3.Distance(a, b);
    const y = t.heightAt(p.x, p.z);
    const e = 0.4;
    const dx = (t.heightAt(p.x + e, p.z) - t.heightAt(p.x - e, p.z)) / (2 * e);
    const dz = (t.heightAt(p.x, p.z + e) - t.heightAt(p.x, p.z - e)) / (2 * e);
    const up = new Vector3(-dx, 1, -dz).normalize();
    const fwd = new Vector3(Math.sin(heading), 0, Math.cos(heading));
    const right = Vector3.Cross(up, fwd).normalize();
    const f2 = Vector3.Cross(right, up).normalize();
    const rot = Quaternion.RotationQuaternionFromAxis(right, up, f2);
    // turning on the spot scrubs the track sideways: a wider, messier mark
    const wide = 1 + Math.min(0.6, Math.abs(this.turn || 0) * 0.9);
    Matrix.ComposeToRef(new Vector3(wide, 1, (len + (this.along ? 0.05 : 0)) / 0.62), rot, new Vector3(p.x, y + 0.02, p.z), this._m);
    this._m.copyToArray(this.buf, this.next * 16);
    this.born[this.next] = this.clock;
    this.col[this.next * 4 + 3] = 1;
    this.next = (this.next + 1) % this.max;
  }

  // The breeze keeps carrying powder, so marks fill back in: they fade over about a minute and a
  // half (in reality it can take longer; shortened so the desert keeps feeling untouched and endless),
  // and the further they are from the tank the fainter they get.
  _fade(centre) {
    const AGE = 90, NEAR = 25, FAR = 110;
    for (let i = 0; i < this.max; i++) {
      const age = this.clock - this.born[i];
      if (age > AGE + 1) { this.col[i * 4 + 3] = 0; continue; }
      const x = this.buf[i * 16 + 12] - centre.x, z = this.buf[i * 16 + 14] - centre.z;
      const d = Math.sqrt(x * x + z * z);
      const byAge = 1 - Math.min(1, age / AGE);
      const byDist = 1 - Math.min(1, Math.max(0, (d - NEAR) / (FAR - NEAR)));
      this.col[i * 4 + 3] = byAge * byAge * byDist; // fills in fast at first, the deepest part lingers
    }
    this.mesh.thinInstanceBufferUpdated("color");
  }
}

// Soft shadow on the sand under the tank (the dusty air makes real shadows soft anyway).
export function makeBlobShadow(scene, tank) {
  const W = 128, H = 256;
  const tex = new DynamicTexture("blob", { width: W, height: H }, scene, false);
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, W, H);
  ctx.filter = "blur(14px)";
  ctx.fillStyle = "rgba(40,30,18,0.55)";
  ctx.beginPath();
  ctx.roundRect(22, 22, W - 44, H - 44, 18);
  ctx.fill();
  tex.update();
  tex.hasAlpha = true;
  const mat = new StandardMaterial("blobMat", scene);
  mat.diffuseTexture = tex;
  mat.useAlphaFromDiffuseTexture = true;
  mat.disableLighting = true;
  mat.zOffset = -3;
  mat.backFaceCulling = false;
  const m = MeshBuilder.CreateGround("blobShadow", { width: 5.4, height: 10.2 }, scene);
  m.material = mat;
  m.parent = tank.root;
  m.position.set(0, 0.05, -0.1);
  m.isPickable = false;
  return m;
}

// Powder pushed aside by the tracks. A heavy tank presses its tracks a few centimetres into the
// powder: the powder squeezes out sideways along the outer edge of each track as it rolls, and when
// the tank turns (above all on the spot) the tracks slide sideways and bulldoze it in front of them.
// Short, low, heavy spurts that fall back quickly, unlike the fine dust that floats away.
export class PowderSpill {
  constructor(scene, tank) {
    const tex = softPuffTexture(scene);
    this.sides = [];
    for (const left of [true, false]) {
      const sx = left ? 1 : -1;
      const em = new Mesh(left ? "spillL" : "spillR", scene); // invisible: only its position counts
      em.parent = tank.root;
      em.position.set(sx * 1.78, 0.05, 0);
      const ps = new ParticleSystem(em.name, 900, scene);
      ps.particleTexture = tex;
      ps.emitter = em; // box and directions follow the tank
      ps.minEmitBox = new Vector3(-0.05, 0, -3.2); ps.maxEmitBox = new Vector3(0.1, 0.05, 3.2);
      ps.direction1 = new Vector3(sx * 0.6, 0.5, -0.3); ps.direction2 = new Vector3(sx * 1.4, 1.1, 0.3);
      ps.minEmitPower = 0.5; ps.maxEmitPower = 1.4;
      ps.gravity = new Vector3(0, -6, 0);
      ps.addColorGradient(0, new Color4(0.86, 0.80, 0.68, 0.0));
      ps.addColorGradient(0.1, new Color4(0.86, 0.80, 0.68, 0.5));
      ps.addColorGradient(1, new Color4(0.90, 0.85, 0.75, 0.0));
      ps.addSizeGradient(0, 0.2); ps.addSizeGradient(1, 0.9);
      ps.minLifeTime = 0.4; ps.maxLifeTime = 0.9;
      ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
      ps.emitRate = 0;
      ps.start();
      this.sides.push({ ps, sx, left });
    }
  }

  // track speeds in m/s and the hull's turn rate in rad/s
  update(vL, vR, turn) {
    const slide = Math.abs(turn) * 3.5; // sideways scrubbing while turning
    for (const s of this.sides) {
      const v = Math.abs(s.left ? vL : vR);
      // when turning, the outer side of the turn shoves powder outwards
      const outer = Math.sign(turn) === (s.left ? -1 : 1) ? 1 : 0.4;
      s.ps.emitRate = (v < 0.2 && slide < 0.15 ? 0 : v * 6 + slide * 40 * outer) * Q.particles;
      s.ps.maxEmitPower = 1.2 + slide * 0.8;
    }
  }
}

// Engine exhaust. The Merkava 4's engine is in the front; it breathes out through a grille on the right side of
// the hull, closed by steel louvres that face backwards, so the smoke always leaves backwards. From Gal: a puff of
// black smoke when the tank pulls away, and a little "cough" when it comes to a stop. Engine smoke is thin,
// much less dense than the powder dust or the white smoke screen.
export class Exhaust {
  constructor(scene, tank) {
    this.tank = tank;
    // grille on the right side (-X), upper hull, just behind the front
    const X = -1.80, Y = 1.62, Z0 = 1.85, Z1 = 2.5; // over the model's own grille (seen in Gal's screenshot)
    const steel = new StandardMaterial("louvreSteel", scene);
    steel.diffuseColor = new Color3(0.2, 0.2, 0.17); // painted steel, in the louvres' own shadow steel.specularColor = new Color3(0.08, 0.08, 0.08);
    const slat = MeshBuilder.CreateBox("louvre", { width: 0.12, height: 0.24, depth: 0.016 }, scene);
    slat.material = steel; slat.parent = tank.root; slat.isPickable = false;
    const n = 6, inv = [];
    for (let i = 0; i < n; i++) {
      const z = Z0 + 0.06 + i * ((Z1 - Z0 - 0.12) / (n - 1));
      // each slat sticks out from the hull and is angled to face backwards
      inv.push(Matrix.Compose(Vector3.One(), Quaternion.RotationAxis(Vector3.Up(), -Math.PI / 4), new Vector3(X - 0.04, Y, z)));
    }
    const buf = new Float32Array(16 * n); inv.forEach((m, i) => m.copyToArray(buf, i * 16));
    slat.thinInstanceSetBuffer("matrix", buf, 16, true);

    this.em = new TransformNode("exhaustEm", scene); this.em.parent = tank.root; this.em.position.set(X - 0.3, Y, Z0 + 0.1); // just outside the louvres, so the smoke doesn't smear the paint
    const ps = new ParticleSystem("exhaust", 300, scene, null, true);
    ps.particleTexture = new Texture("fx/Smoke_SpriteSheet_8x8.png", scene);
    ps.spriteCellWidth = ps.spriteCellHeight = 128;
    ps.startSpriteCellID = 0; ps.endSpriteCellID = 63; ps.spriteRandomStartCell = true; ps.spriteCellChangeSpeed = 0.5; ps.spriteCellLoop = true;
    ps.emitter = Vector3.Zero();
    ps.minEmitBox = new Vector3(-0.05, -0.08, -0.25); ps.maxEmitBox = new Vector3(0.05, 0.08, 0.25);
    ps.addColorGradient(0, new Color4(0.22, 0.21, 0.2, 0.0));
    ps.addColorGradient(0.08, new Color4(0.24, 0.23, 0.21, 0.32));
    ps.addColorGradient(0.5, new Color4(0.35, 0.33, 0.3, 0.2));
    ps.addColorGradient(1, new Color4(0.5, 0.47, 0.42, 0));
    ps.addSizeGradient(0, 0.4); ps.addSizeGradient(1, 3.2);
    ps.minLifeTime = 1.2; ps.maxLifeTime = 2.6;
    ps.addDragGradient(0, 0.3); ps.addDragGradient(1, 0.9);
    ps.gravity = new Vector3(1.6, 0.6, 0.55); // breeze, and hot gas rises
    ps.minAngularSpeed = -0.6; ps.maxAngularSpeed = 0.6;
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    ps.emitRate = 0; ps.updateSpeed = 1 / 60;
    ps.start();
    this.ps = ps; this.prev = 0; this.cough = 0; this.burst = 0; this._f = new Vector3(); this._r = new Vector3();
  }

  // speed m/s (signed), throttle 0..1 (how hard the driver is pushing)
  update(dt, speed, throttle) {
    const v = Math.abs(speed);
    if (this.prev < 0.3 && throttle > 0.3) this.burst = 1.2;         // pulling away: a black puff
    if (v > 1.5) this.moved = true;
    if (this.moved && v < 0.4 && throttle < 0.1) { this.moved = false; this.cough = 0.35; window.__game?.sound?.cough?.(); } // coming to a stop: a short cough
    this.prev = v;
    this.burst = Math.max(0, this.burst - dt); this.cough = Math.max(0, this.cough - dt);
    const rate = 3 + throttle * 6 + this.burst * 45 + this.cough * 90; // a thin trickle at idle
    this.ps.emitRate = rate * Q.particles;
    const wm = this.tank.root.getWorldMatrix();
    const back = Vector3.TransformNormalToRef(new Vector3(0, 0, -1), wm, this._f).normalize();
    const out = Vector3.TransformNormalToRef(new Vector3(-1, 0, 0), wm, this._r).normalize();
    this.em.computeWorldMatrix(true);
    this.ps.emitter = this.em.getAbsolutePosition().clone();
    // the louvres send it backwards and a little out
    this.ps.direction1 = back.scale(1.2).add(out.scale(0.5)).add(new Vector3(0, 0.2, 0));
    this.ps.direction2 = back.scale(2.6).add(out.scale(1.1)).add(new Vector3(0, 0.8, 0));
    this.ps.minEmitPower = 0.8 + this.burst; this.ps.maxEmitPower = 1.6 + this.burst * 1.5;
  }
}
