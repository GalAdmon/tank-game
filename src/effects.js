// Dust kicked up by the tracks, drifting dust in the air, and track marks left in the sand.
import {
  ParticleSystem, DynamicTexture, Texture, Vector3, Color4, Color3, Mesh, MeshBuilder,
  StandardMaterial, Matrix, Quaternion, TransformNode,
} from "@babylonjs/core";

function softPuffTexture(scene) {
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

export class TrackDust {
  constructor(scene, tank) {
    const tex = softPuffTexture(scene);
    this.systems = [];
    for (const left of [true, false]) {
      const em = new TransformNode(left ? "dustL" : "dustR", scene);
      em.parent = tank.root;
      em.position.set(left ? 1.5 : -1.5, 0.25, -3.6);
      const ps = new ParticleSystem(left ? "dustL" : "dustR", 1500, scene);
      ps.particleTexture = tex;
      ps.emitter = Vector3.Zero(); // set every frame from em
      ps.minEmitBox = new Vector3(-0.35, 0, -0.3);
      ps.maxEmitBox = new Vector3(0.35, 0.15, 0.3);
      ps.color1 = new Color4(0.86, 0.79, 0.66, 0.55);
      ps.color2 = new Color4(0.78, 0.70, 0.57, 0.45);
      ps.colorDead = new Color4(0.85, 0.79, 0.68, 0);
      ps.addColorGradient(0, new Color4(0.84, 0.77, 0.64, 0.0));
      ps.addColorGradient(0.08, new Color4(0.84, 0.77, 0.64, 0.5));
      ps.addColorGradient(0.5, new Color4(0.86, 0.80, 0.68, 0.28));
      ps.addColorGradient(1, new Color4(0.88, 0.82, 0.72, 0.0));
      ps.addSizeGradient(0, 0.6);
      ps.addSizeGradient(1, 4.2);
      ps.minLifeTime = 1.6; ps.maxLifeTime = 3.6;
      ps.minEmitPower = 0.3; ps.maxEmitPower = 1.2;
      ps.direction1 = new Vector3(-0.6, 0.7, -0.4);
      ps.direction2 = new Vector3(0.6, 1.4, 0.4);
      ps.gravity = new Vector3(0.25, -0.15, 0.1); // light breeze, dust slowly settles
      ps.minAngularSpeed = -0.6; ps.maxAngularSpeed = 0.6;
      ps.minInitialRotation = 0; ps.maxInitialRotation = Math.PI * 2;
      ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
      ps.emitRate = 0;
      ps.updateSpeed = 1 / 60;
      ps.start();
      this.systems.push({ ps, em, left });
    }
  }

  // speed of each track in m/s
  update(speedLeft, speedRight) {
    for (const s of this.systems) {
      const v = Math.abs(s.left ? speedLeft : speedRight);
      s.em.computeWorldMatrix(true);
      s.ps.emitter = s.em.getAbsolutePosition().clone();
      s.ps.emitRate = v < 0.15 ? 0 : 10 + v * 16;
      s.ps.minEmitPower = 0.3 + v * 0.05;
      s.ps.maxEmitPower = 1.0 + v * 0.12;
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
  ps.minSize = 3; ps.maxSize = 9;
  ps.minLifeTime = 6; ps.maxLifeTime = 12;
  ps.emitRate = 50;
  ps.direction1 = new Vector3(1.2, -0.05, 0.4);
  ps.direction2 = new Vector3(2.0, 0.15, 0.8);
  ps.minEmitPower = 0.6; ps.maxEmitPower = 1.2;
  ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
  ps.preWarmCycles = 200;
  ps.start();
  return ps;
}

// Marks pressed into the sand behind each track. A fixed pool of flat strips that get reused.
export class TrackMarks {
  constructor(scene, terrain) {
    this.terrain = terrain;
    this.max = 1400;
    const tex = new DynamicTexture("treads", { width: 64, height: 64 }, scene, false);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 64, 64);
    const g = ctx.createLinearGradient(0, 0, 64, 0); // soft edges across the track
    g.addColorStop(0, "rgba(110,90,62,0)");
    g.addColorStop(0.15, "rgba(110,90,62,0.22)");
    g.addColorStop(0.85, "rgba(110,90,62,0.22)");
    g.addColorStop(1, "rgba(110,90,62,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = "rgba(80,64,42,0.18)";
    for (let y = 0; y < 64; y += 32) ctx.fillRect(8, y, 48, 12); // tread bars
    tex.update();
    tex.hasAlpha = true;
    tex.wrapV = Texture.WRAP_ADDRESSMODE;

    const mat = new StandardMaterial("treadMat", scene);
    mat.diffuseTexture = tex;
    mat.useAlphaFromDiffuseTexture = true;
    mat.specularColor = new Color3(0, 0, 0);
    mat.zOffset = -2;
    mat.backFaceCulling = false;
    mat.disableLighting = false;

    this.mesh = MeshBuilder.CreateGround("treadMark", { width: 0.62, height: 0.62 }, scene);
    this.mesh.material = mat;
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.buf = new Float32Array(16 * this.max);
    // start all far below the ground
    const hidden = Matrix.Translation(0, -1000, 0);
    for (let i = 0; i < this.max; i++) hidden.copyToArray(this.buf, i * 16);
    this.mesh.thinInstanceSetBuffer("matrix", this.buf, 16, false);
    this.next = 0;
    this.last = [null, null];
    this._m = new Matrix();
  }

  // pos of each track's middle-bottom in world, heading in radians
  update(tank, heading) {
    const sides = [1.52, -1.52];
    let changed = false;
    for (let s = 0; s < 2; s++) {
      const local = new Vector3(sides[s], 0, -0.2);
      const p = Vector3.TransformCoordinates(local, tank.root.getWorldMatrix());
      const last = this.last[s];
      if (last && Vector3.DistanceSquared(last, p) < 0.5 * 0.5) continue;
      this.last[s] = p;
      if (!last || Vector3.DistanceSquared(last, p) > 4) continue;
      this._place(last, p, heading);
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
    Matrix.ComposeToRef(new Vector3(1, 1, len / 0.62), rot, new Vector3(p.x, y + 0.02, p.z), this._m);
    this._m.copyToArray(this.buf, this.next * 16);
    this.next = (this.next + 1) % this.max;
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
