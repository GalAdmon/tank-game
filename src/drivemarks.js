// Where the tank is heading (Gal 2026-12-26, after War Thunder Mobile): a trail of green chevrons on the sand in front of
// each track, bending with the turn and melting away at the far end. It is a projection, not a thing in the world: the
// green of the gun sight, a little see-through, no dust film and no shadow. Real dust and smoke still pass in front of it.
// Each track goes by its own speed, so when the tank turns on the spot one trail runs forward and the other back.
// The camera sits behind the tank and sees almost no sand behind it, so a backward trail runs along the side of the hull.
import { Constants, Effect, Mesh, ShaderMaterial, VertexBuffer, VertexData } from "@babylonjs/core";

const SIDE = 1.52, HALF = 0.46;     // m: middle of a track from the middle of the hull, and half the width of a chevron
const FRONT = 4.3;                  // m from the middle of the hull to where the forward trail starts
const BACK = -3.2, BESIDE = 2.55;   // the backward one: starts this far ahead of the middle, this far out to the side
const ROWS = 28;                    // cross-lines per trail, enough to lie on the bumps
const LIFT = 0.07;                  // m above the sand
const TIGHTEST = 1 / 13, SWEEP = 1.35; // the sharpest bend drawn, and the most a trail turns (rad): on the spot the real one would curl up under the hull
const MIN_SPEED = 0.25;             // m/s of a track before its trail shows

Effect.ShadersStore.driveMarksVertexShader = `
precision highp float;
attribute vec3 position;
attribute vec4 mark; // across -1..1, metres along, strength, share of the length
uniform mat4 viewProjection;
varying vec4 vMark;
void main() { vMark = mark; gl_Position = viewProjection * vec4(position, 1.0); }`;
Effect.ShadersStore.driveMarksFragmentShader = `
#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec4 vMark;
void main() {
  const float STEP = 1.5, THICK = 0.62;
  float q = (vMark.y + abs(vMark.x) * 0.6) / STEP;   // the middle of each bar is ahead of its ends: a chevron
  float w = max(fwidth(q), 0.001), t = THICK / STEP;
  float d = abs(fract(q) - 0.5);
  float bar = mix(1.0 - smoothstep(t * 0.5 - w * 0.5, t * 0.5 + w * 0.5, d), t, smoothstep(0.5, 1.0, w)); // too far to tell apart: an even tint, no flicker
  float e = max(fwidth(vMark.x), 0.001);
  float edge = 1.0 - smoothstep(1.0 - e, 1.0, abs(vMark.x));
  float a = bar * edge * vMark.z * smoothstep(0.0, 0.05, vMark.w) * (1.0 - smoothstep(0.45, 1.0, vMark.w));
  if (a < 0.004) discard;
  gl_FragColor = vec4(0.490, 1.0, 0.604, a * 0.72); // #7dff9a, as the sight
}`;

export class DriveMarks {
  constructor(scene, terrain) {
    this.terrain = terrain; this.bend = 0;
    this.trails = [{ x: SIDE, dir: 1, level: 0 }, { x: -SIDE, dir: 1, level: 0 }]; // left, right
    this.pos = new Float32Array(2 * ROWS * 2 * 3); this.mark = new Float32Array(2 * ROWS * 2 * 4);
    const idx = [];
    for (let t = 0; t < 2; t++) for (let r = 0; r < ROWS - 1; r++) { const a = (t * ROWS + r) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const mesh = this.mesh = new Mesh("driveMarks", scene), vd = new VertexData();
    vd.positions = this.pos; vd.indices = idx; vd.applyToMesh(mesh, true);
    mesh.setVerticesData("mark", this.mark, true, 4);
    const mat = new ShaderMaterial("driveMarks", scene, "driveMarks", { attributes: ["position", "mark"], uniforms: ["viewProjection"], needAlphaBlending: true });
    mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.alphaMode = Constants.ALPHA_COMBINE;
    mat.zOffset = -2; // wins over the sand it lies on, still hidden by the tank and anything standing
    mesh.material = mat; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true;
    mesh.alphaIndex = 0; // before the dust in the air (airdust.js); track dust and smoke come later still
  }

  // vL, vR: speed of each track, m/s
  update(dt, state, vL, vR) {
    const speed = Math.abs(state.speed), ease = 1 - Math.exp(-dt * 9);
    const want = Math.max(-TIGHTEST, Math.min(TIGHTEST, state.turn / Math.max(speed, 0.5)));
    this.bend += (want - this.bend) * ease;
    const k = Math.abs(this.bend) < 1e-4 ? 1e-4 : this.bend;
    const sinH = Math.sin(state.heading), cosH = Math.cos(state.heading), P = this.pos, M = this.mark;
    let any = false;
    this.trails.forEach((t, n) => {
      const v = n ? vR : vL, moving = Math.abs(v) > MIN_SPEED, flip = moving && Math.sign(v) !== t.dir;
      t.level += ((moving && !flip ? 1 : 0) - t.level) * ease;
      if (flip && t.level < 0.08) t.dir = -t.dir; // fades out on one end before it comes up on the other
      if (t.level < 0.01) t.level = 0; else any = true;
      const ahead = t.dir > 0, start = ahead ? FRONT : BACK, mid = ahead ? t.x : Math.sign(t.x) * BESIDE;
      const len = Math.min(ahead ? 20 + speed * 0.6 : 11, SWEEP / Math.abs(k) - start);
      for (let r = 0; r < ROWS; r++) {
        const f = r / (ROWS - 1), s = start + f * len, a = k * s;
        // the path of the hull's middle, moved out to the track; the first metres ease in from straight ahead of the track
        const e = Math.min(1, (f * len) / 4), w = e * e * (3 - 2 * e);
        for (let c = 0; c < 2; c++) {
          const u = c ? 1 : -1, x0 = mid + u * HALF;
          const x = x0 + (t.dir * (1 - Math.cos(a)) / k + x0 * Math.cos(a) - x0) * w;
          const z = t.dir * s + (t.dir * Math.sin(a) / k - x0 * Math.sin(a) - t.dir * s) * w;
          const i = (n * ROWS + r) * 2 + c, wx = state.pos.x + x * cosH + z * sinH, wz = state.pos.z - x * sinH + z * cosH;
          if (t.level) { P[i * 3] = wx; P[i * 3 + 1] = this.terrain.heightAt(wx, wz) + LIFT; P[i * 3 + 2] = wz; }
          M[i * 4] = u; M[i * 4 + 1] = f * len; M[i * 4 + 2] = t.level; M[i * 4 + 3] = f;
        }
      }
    });
    this.mesh.setEnabled(any);
    if (!any) return;
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, P);
    this.mesh.updateVerticesData("mark", M);
  }
}
