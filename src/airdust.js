// Dust hanging in the air, as many separate grains and wisps instead of one even curtain.
//
// What real desert haze looks like: countless specks floating in loose layers, moving with the wind.
// From far away they add up to a soft wall; up close they come apart into single drifting specks.
// Specks are bright: looking towards the sun they light up (light scatters mostly forwards), and the
// ones near the tank flash when the gun or machine gun fires.
//
// How it's built (cheap enough for phones): two layers, each one mesh of many tiny camera-facing
// squares moved entirely on the graphics chip. Each speck has a fixed spot in a box that travels
// with the camera and wraps round, so the air is always full without creating or deleting anything.
//   - motes: small sharp specks close to the camera (within ~35 m), glinting in the light
//   - veils: large, faint, ragged puffs from ~20 m to ~260 m; overlapping in the distance they read
//     as the dust wall, and they fade away as you get near, so it seems to thin out around you
// The wind blows in gusts, and every speck also swirls a little on its own.
import { Mesh, VertexData, ShaderMaterial, Effect, Vector2, Vector3, Vector4, Color3, Texture } from "@babylonjs/core";
import { Q } from "./quality.js";

const WIND = new Vector3(1.6, 0, 0.55); // same breeze as the smoke and track dust

Effect.ShadersStore.airDustVertexShader = `
precision highp float;
attribute vec4 seed;
attribute vec2 corner;
uniform mat4 view, projection;
uniform vec3 camPos, windOffset, box;
uniform vec2 sizeRange;
uniform float time, yBase;
uniform vec4 fade;
uniform vec3 shotStart, shotDir;
uniform vec4 shot;
uniform float stretch;
varying vec2 vUv;
varying float vAlpha, vSeed;
varying vec3 vPos;
void main() {
  float r = seed.w;
  vec3 p = seed.xyz * box + windOffset * (0.75 + 0.5 * r);
  p += vec3(sin(time * (0.3 + r * 0.4) + r * 40.0) * 1.2,
            sin(time * (0.2 + r * 0.3) + seed.x * 30.0) * 0.5,
            cos(time * (0.25 + r * 0.35) + seed.z * 35.0) * 1.2) * (box.x / 80.0);
  vec2 origin = camPos.xz - box.xz * 0.5;
  p.xz = origin + mod(p.xz - origin, box.xz);
  p.y = yBase + mod(p.y, box.y);
  vec3 rel = p - shotStart;
  float along = dot(rel, shotDir);
  if (shot.y > 0.0 && along > 0.0 && along < shot.x) {
    vec3 c = shotStart + shotDir * along;
    vec3 rr = p - c;
    float dd = length(rr);
    float passAge = shot.y - along / shot.z;
    float open = smoothstep(0.0, 0.06, passAge) * (1.0 - smoothstep(0.5, 3.5, passAge));
    if (dd < shot.w && open > 0.0) {
      float k = 1.0 - dd / shot.w;
      float ang = k * 2.8 * open;
      vec3 n = shotDir;
      rr = rr * cos(ang) + cross(n, rr) * sin(ang) + n * dot(n, rr) * (1.0 - cos(ang));
      rr = normalize(rr + vec3(1e-4)) * (dd + k * shot.w * 0.9 * open);
      p = c + rr;
    }
  }
  float d = length(p - camPos);
  vAlpha = smoothstep(fade.x, fade.y, d) * (1.0 - smoothstep(fade.z, fade.w, d));
  float h = clamp((p.y - yBase) / box.y, 0.0, 1.0);
  vAlpha *= (1.0 - h) * (1.0 - h);

  vec4 vp = view * vec4(p, 1.0);
  float size = mix(sizeRange.x, sizeRange.y, fract(r * 7.13));

  float minSize = abs(vp.z) * 0.0016;
  if (size < minSize) { vAlpha *= max(0.3, size / minSize); size = minSize; }
  vp.xy += corner * size * vec2(stretch, 1.0);
  gl_Position = projection * vp;
  vUv = corner * 0.5 + 0.5;
  vSeed = r;
  vPos = p;
}`;

Effect.ShadersStore.airDustFragmentShader = `
precision highp float;
varying vec2 vUv;
varying float vAlpha, vSeed;
varying vec3 vPos;
uniform sampler2D tex;
uniform vec3 camPos, toSun, baseColor, sunColor;
uniform vec4 flash1, flash2;
uniform vec3 flashColor;
uniform float opacity, glint, fogDensity, sheet;
uniform vec3 fogColor;
uniform float time;
void main() {
  vec2 uv = vUv;
  float a;
  if (sheet > 0.5) {

    float cell = floor(fract(vSeed * 13.7) * 64.0);
    vec2 cuv = (vec2(mod(cell, 8.0), floor(cell / 8.0)) + uv) / 8.0;
    a = texture2D(tex, cuv).a;
  } else {
    float d = length(uv - 0.5) * 2.0;
    a = smoothstep(1.0, 0.0, d); a *= a;
  }
  a *= vAlpha * opacity;
  if (a < 0.003) discard;
  vec3 v = normalize(vPos - camPos);

  float g = 0.65, c = dot(v, toSun);
  float phase = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5) * 0.25;
  float twinkle = 0.75 + 0.25 * sin(time * (2.0 + vSeed * 5.0) + vSeed * 50.0);
  vec3 col = baseColor * (0.9 + 0.18 * fract(vSeed * 3.1)) + sunColor * phase * glint * twinkle;

  float f1 = flash1.w / (1.0 + dot(vPos - flash1.xyz, vPos - flash1.xyz) * 0.02);
  float f2 = flash2.w / (1.0 + dot(vPos - flash2.xyz, vPos - flash2.xyz) * 0.01);
  col += flashColor * (f1 + f2);
  a = min(1.0, a * (1.0 + (f1 + f2) * 0.6 + phase * glint * 0.3));

  float dist = length(vPos - camPos);
  float fog = clamp(exp(-pow(dist * fogDensity, 2.0)), 0.0, 1.0);
  col = mix(fogColor, col, fog);
  gl_FragColor = vec4(col, a);
}`;

function layer(scene, name, count, opts) {
  const seeds = new Float32Array(count * 16), corners = new Float32Array(count * 8), idx = new Uint32Array(count * 6);
  const C = [-1, -1, 1, -1, 1, 1, -1, 1];
  for (let i = 0; i < count; i++) {
    const s = [Math.random(), Math.pow(Math.random(), opts.lowBias || 1), Math.random(), Math.random()];
    for (let k = 0; k < 4; k++) {
      seeds.set(s, (i * 4 + k) * 4);
      corners[(i * 4 + k) * 2] = C[k * 2]; corners[(i * 4 + k) * 2 + 1] = C[k * 2 + 1];
    }
    idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  }
  const mesh = new Mesh(name, scene);
  const vd = new VertexData();
  vd.positions = new Float32Array(count * 12); // unused: the shader places everything
  vd.indices = idx;
  vd.applyToMesh(mesh);
  mesh.setVerticesData("seed", seeds, false, 4);
  mesh.setVerticesData("corner", corners, false, 2);
  mesh.alwaysSelectAsActiveMesh = true; mesh.isPickable = false; mesh.receiveShadows = false;
  const mat = new ShaderMaterial(name + "Mat", scene, { vertex: "airDust", fragment: "airDust" }, {
    attributes: ["seed", "corner"],
    uniforms: ["view", "projection", "camPos", "windOffset", "box", "sizeRange", "time", "yBase", "fade", "toSun", "baseColor",
      "sunColor", "flash1", "flash2", "flashColor", "opacity", "glint", "fogDensity", "fogColor", "sheet", "stretch", "shotStart", "shotDir", "shot"],
    samplers: ["tex"], needAlphaBlending: true,
  });
  mat.backFaceCulling = false; mat.disableDepthWrite = true;
  mat.alphaMode = 2; // ordinary blending
  mesh.material = mat;
  mesh.renderingGroupId = 0;
  return { mesh, mat, count };
}

export class AirDust {
  constructor(scene, camera, toSun, weapons) {
    this.scene = scene; this.camera = camera; this.weapons = weapons;
    this.wind = new Vector3(); this.time = 0;
    const sheetTex = new Texture("fx/Smoke_SpriteSheet_8x8.png", scene);
    this.motes = layer(scene, "airMotes", 2600, {});
    this.veils = layer(scene, "airVeils", 520, { lowBias: 2.2 }); // more of them low down, thinning with height
    const common = (m) => {
      m.setVector3("toSun", toSun);
      m.setColor3("fogColor", scene.fogColor);
      m.setFloat("fogDensity", scene.fogDensity);
      m.setColor3("flashColor", new Color3(1.0, 0.7, 0.35));
      m.setTexture("tex", sheetTex);
    };
    // motes: specks of 2-6 cm, within 36 m, bright in the light
    const mm = this.motes.mat;
    common(mm);
    mm.setVector3("box", new Vector3(72, 14, 72));
    mm.setVector2("sizeRange", new Vector2(0.01, 0.03));
    mm.setFloat("yBase", -2); mm.setVector4("fade", new Vector4(0.6, 2.5, 22, 34));
    mm.setColor3("baseColor", new Color3(0.93, 0.88, 0.78)); mm.setColor3("sunColor", new Color3(1.0, 0.92, 0.75));
    mm.setFloat("opacity", 0.55); mm.setFloat("glint", 1.5); mm.setFloat("sheet", 0); mm.setFloat("stretch", 1);
    // veils: big faint puffs from 20 m out
    const vm = this.veils.mat;
    common(vm);
    vm.setFloat("fogDensity", scene.fogDensity * 0.6); // the banks are the haze: they only half fade into it
    vm.setVector3("box", new Vector3(600, 14, 600)); // dust thickest at the ground, thinning out upwards
    vm.setVector2("sizeRange", new Vector2(12, 26));
    vm.setFloat("yBase", -3); vm.setVector4("fade", new Vector4(18, 60, 225, 298)); // the far ones hide where the ground ends
    vm.setColor3("baseColor", new Color3(0.84, 0.78, 0.67)); vm.setColor3("sunColor", new Color3(0.35, 0.3, 0.22));
    vm.setFloat("opacity", 0.34); vm.setFloat("glint", 1); vm.setFloat("sheet", 1); vm.setFloat("stretch", 1.9); // wide, low banks rather than round clouds
    // the near specks are drawn after the veils
    this.veils.mesh.alphaIndex = 1; this.motes.mesh.alphaIndex = 2;
    this.applyQuality(Q);
    scene.onBeforeRenderObservable.add(() => this.update(scene.getEngine().getDeltaTime() / 1000));
  }

  applyQuality(q) {
    // fewer specks on slower phones: draw only the first part of each list
    const n = (l, f) => { l.mesh.subMeshes[0].indexCount = Math.max(6, Math.round(l.count * f) * 6); };
    n(this.motes, q.particles >= 1 ? 1 : q.particles >= 0.7 ? 0.55 : 0.3);
    n(this.veils, q.particles >= 1 ? 1 : q.particles >= 0.7 ? 0.7 : 0.45);
  }

  update(dt) {
    dt = Math.min(Math.max(dt, 0), 0.1);
    this.time += dt;
    const t = this.time;
    // gusts: the breeze rises and falls
    const gust = 1 + 0.45 * Math.sin(t * 0.21) + 0.25 * Math.sin(t * 0.57 + 1.3) + 0.12 * Math.sin(t * 1.7);
    this.wind.addInPlace(WIND.scale(gust * dt));
    this.wind.y = 0.08 * Math.sin(t * 0.09) * 6; // slow rise and fall of the layers
    const cam = this.camera.globalPosition;
    const w = this.weapons;
    const gl = w?.light, il = w?.impactLight;
    const f1 = gl ? new Vector4(gl.position.x, gl.position.y, gl.position.z, Math.min(3, gl.intensity / 12)) : new Vector4(0, -999, 0, 0);
    const f2 = il ? new Vector4(il.position.x, il.position.y, il.position.z, Math.min(3, il.intensity / 10)) : new Vector4(0, -999, 0, 0);
    for (const l of [this.motes, this.veils]) {
      const m = l.mat;
      m.setVector3("camPos", cam);
      m.setVector3("windOffset", this.wind);
      m.setFloat("time", t);
      m.setVector4("flash1", f1); m.setVector4("flash2", f2);
      // the tunnel the last shell bored through the dust: x length so far, y age, z speed, w radius
      const sh = w?.lastShot;
      if (sh && sh.t < 5) {
        m.setVector3("shotStart", sh.start); m.setVector3("shotDir", sh.dir);
        m.setVector4("shot", new Vector4(Math.min(sh.len ?? 1e9, sh.t * 1150, 600), sh.t, 1150, l === this.veils ? 16 : 5));
      } else m.setVector4("shot", new Vector4(0, 0, 1, 1));
    }
    if (this._q !== Q.name) { this._q = Q.name; this.applyQuality(Q); }
  }
}
