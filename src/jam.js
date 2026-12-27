// The picture breaks up when a sniper hits the tank (Gal 2026-12-27): he shoots at what the tank sees through, so it is the
// player's own view that goes wrong, outside and in the gunner's view alike.
//
// Built after:
//  - an Army field manual: snipers are told to damage a vehicle's optics to slow it down (FM 71-2, appendix F)
//  - the newest Merkava: cameras all round and a helmet that shows the crew the outside. A hit camera is a broken picture
//  - how a digital video link fails: squares that freeze or land in the wrong place, torn lines, green patches, and the
//    red, green and blue parted (drone video support pages; three.js' DigitalGlitch, for the order of the steps)
//
// It is short and it moves the picture instead of flashing it: a strobing screen is unpleasant, and dangerous to some.
import { Constants, Effect, PostProcess, Texture } from "@babylonjs/core";

const HOLD = 0.22;           // s at full strength
const FADE = 0.3;            // s, how slowly it settles after that
const AFTER = [0.62, 1.0];   // s after the hit: the picture catches, and slips again
const STEPS = 15;            // times a second the damage changes: a stuck picture, not a shimmer
const LIMP = [null, null, [1.8, 3.4], [0.8, 1.7]]; // s between small slips in the gunner's view, by how badly its sight is damaged (hull.js)
const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.35 : 1;
const rnd = (a, b) => a + Math.random() * (b - a);

Effect.ShadersStore.jamFragmentShader = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform float amount, seed, aspect;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 uv = vUV;
  // torn lines: a few tall bands slide a long way, thin ones a little
  float tall = floor(uv.y * 9.0 + hash(vec2(seed, 1.0)) * 5.0), thin = floor(uv.y * 70.0);
  uv.x += (hash(vec2(tall, seed)) - 0.5) * 0.34 * amount * step(1.0 - 0.5 * amount, hash(vec2(seed, tall + 40.0)));
  uv.x += (hash(vec2(thin, seed + 9.0)) - 0.5) * 0.07 * amount * step(1.0 - 0.45 * amount, hash(vec2(seed + 5.0, thin)));
  // strips of a row, of any length, and small squares, that come from somewhere else in the picture
  float line = floor(vUV.y * 15.0);
  vec2 big = vec2(floor(vUV.x * (1.5 + 3.5 * hash(vec2(line, seed + 3.0))) * aspect + hash(vec2(seed, line)) * 4.0), line), small = floor(vUV * vec2(20.0 * aspect, 20.0));
  float bad = step(1.0 - 0.24 * amount, hash(big + seed * 3.0)), bit = step(1.0 - 0.2 * amount, hash(small + seed * 7.0));
  uv += (vec2(hash(big + seed), hash(big + seed + 17.0)) - 0.5) * vec2(0.3, 0.16) * bad;
  uv += (vec2(hash(small + seed), hash(small + seed + 31.0)) - 0.5) * vec2(0.12, 0.05) * bit;
  float coarse = step(0.45, hash(big + seed + 50.0)) * bad;                  // some of them lose their detail
  vec2 dots = vec2(56.0 * aspect, 56.0);
  uv = mix(uv, (floor(uv * dots) + 0.5) / dots, coarse);
  uv = abs(mod(uv + 1.0, 2.0) - 1.0);                                        // off one side: mirrored, never an empty edge
  vec2 part = vec2((0.004 + 0.02 * hash(vec2(seed, 77.0))) * amount, 0.0);
  vec3 c = vec3(texture2D(textureSampler, uv + part).r, texture2D(textureSampler, uv).g, texture2D(textureSampler, uv - part).b);
  float grey = dot(c, vec3(0.299, 0.587, 0.114)), tint = hash(big + seed + 90.0);
  vec3 lost = tint > 0.6 ? vec3(grey * 0.62, grey * 1.02, grey * 0.68) : tint > 0.35 ? vec3(grey * 0.98, grey * 0.68, grey * 0.92) : vec3(grey);
  c = mix(c, lost, bad * 0.75 * step(0.4, hash(big + seed + 63.0)));
  // a strip or two with no picture at all, only noise
  float strip = floor(vUV.y * 26.0), gone = step(1.0 - 0.13 * amount, hash(vec2(strip, seed + 23.0)));
  float snow = hash(floor(gl_FragCoord.xy / vec2(5.0, 2.0)) + seed * 13.0);
  c = mix(c, vec3(0.12 + 0.55 * snow), gone * 0.75);
  c += (hash(floor(gl_FragCoord.xy / 2.0) + seed * 29.0) - 0.5) * 0.16 * amount;
  gl_FragColor = vec4(c, 1.0);
}`;

export class Jam {
  constructor(scene, camera, game) {
    Object.assign(this, { scene, camera, game }); this.clear();
    const engine = scene.getEngine();
    const pp = this.pp = new PostProcess("jam", "jam", ["amount", "seed", "aspect"], null, 1, null, Texture.BILINEAR_SAMPLINGMODE, engine, false, null, Constants.TEXTURETYPE_UNSIGNED_BYTE);
    pp.samples = Math.min(4, engine.getCaps().maxMSAASamples || 1);
    pp.onApply = (fx) => { fx.setFloat("amount", this.amount); fx.setFloat("seed", this.seed); fx.setFloat("aspect", engine.getRenderWidth() / engine.getRenderHeight()); };
    this.sights = [document.getElementById("aimRing"), document.getElementById("gunMark")];
  }
  clear() { this.t = 99; this.power = 0; this.amount = 0; this.limp = 1.5; this.slip = 0; this.tick = -1; this.seed = 1; this.time = 0; }

  hit() { this.t = 0; this.power = 1; this.limp = 1.5; }

  update(dt, off) {
    this.time += dt; this.t += dt;
    if (off) this.clear();
    const fade = (s, k) => (s < 0 ? 0 : k * Math.exp(-Math.max(0, s) / 0.09));
    let a = this.power * (this.t < HOLD ? 1 : Math.exp(-(this.t - HOLD) / FADE));
    for (const s of AFTER) a = Math.max(a, fade(this.t - s, 0.6 * this.power));
    const every = this.game.sight.inside && LIMP[this.game.hull.sights]; // the outside view stays whole between hits
    if (!off && every && this.t > 1.5 && (this.limp -= dt) <= 0) { this.limp = rnd(...every); this.slip = rnd(0.3, 0.45); }
    this.slip *= Math.exp(-dt / 0.12); a = Math.max(a, this.slip) * CALM;
    this.amount = a < 0.05 ? 0 : a;
    const tick = Math.floor(this.time * STEPS);
    if (tick !== this.tick) { this.tick = tick; this.seed = 1 + Math.floor(Math.random() * 400); this._sights(); }
    const on = this.amount > 0; if (on === !!this.on) return; this.on = on;
    if (on) this.camera.attachPostProcess(this.pp); else { this.camera.detachPostProcess(this.pp); this._sights(); } // a whole picture costs nothing
  }
  // the sights are part of the picture, so they slip with it. The buttons never do: the player has to find them
  _sights() {
    const x = this.amount ? `${((Math.random() - 0.5) * 46 * this.amount).toFixed(0)}px` : ""; if (x === this.x) return; this.x = x;
    for (const s of this.sights) s.style.translate = x;
  }
}
