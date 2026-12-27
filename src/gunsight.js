// The gunner's view (Gal 2026-12-26): the crosshair button above the drive ring sends the camera forward over the turret and
// in, until the tank is out of the picture and the player looks through the tank's fire control screen.
//
// Built after:
//  - two stills from a real Merkava gunner's sight that Gal found: a soft, washed-out, slightly grey picture, with the sight's
//    lines spread across most of it
//  - Elbit's TIFCS gunner sight data sheet: a stabilised day TV camera, 20 deg wide. Ours is 4 times the outside view
//  - mobile tank games: the round crosshair button that swaps between the two views
//
// The world is drawn as always, and then once more as a picture on a screen: bent a little like a wide panoramic lens, with
// a fine pixel grid, a trace of colour fringing and noise, a slow refresh band, and slightly darker square-cornered edges.
// The camera sits on the line of the gun itself: what the player sees in the middle is what a shell can reach.
import { Constants, Effect, PostProcess, Texture, Vector3 } from "@babylonjs/core";
import { ICONS } from "./icons.js";
import { canvasSize } from "./canvassize.js";
import { Thermal } from "./thermal.js";

const MAG = 4;               // times closer than the outside view
const HAND = 0.3;            // how fast the aim follows the hand in here (1 = as outside): about one to one with the picture
const IN = 0.75, OUT = 0.5;  // s to fly in, and back out
const GONE = 0.78;           // from this point of the way the tank is no longer drawn
const EYE = 1.2;             // m ahead of the turret's middle
const BEND = 0.16;           // how strongly the picture is bent
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

Effect.ShadersStore.gunScreenFragmentShader = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler, heat;
uniform float aspect, level, bend, time, grid, blip, flash, thermal;
uniform vec2 px;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// white is hot: the grey ground, a cold dark sky, and over it whatever gives off heat, with a soft glow (thermal.js)
float seen(vec2 uv) {
  vec3 c = texture2D(textureSampler, uv).rgb * 0.4;
  c += (texture2D(textureSampler, uv + px * vec2(1.2, 0.5)).rgb + texture2D(textureSampler, uv - px * vec2(1.2, 0.5)).rgb + texture2D(textureSampler, uv + px * vec2(-0.5, 1.2)).rgb + texture2D(textureSampler, uv - px * vec2(-0.5, 1.2)).rgb) * 0.15; // coarser than the day camera
  float grey = dot(c, vec3(0.299, 0.587, 0.114));
  vec2 h = texture2D(heat, uv).rg;
  float glow = 0.0;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.399963, r = 2.0 + float(i) * 0.9;
    float n = texture2D(heat, uv + vec2(cos(a), sin(a)) * px * r).r; glow += n * n * n / 12.0; // the hotter, the wider it shines
  }
  float tone = mix(0.07 + 0.5 * max(0.0, 0.72 - grey), 0.3 + (grey - 0.6) * 0.62, h.g);
  float fire = smoothstep(0.34, 0.6, c.r - c.b) * smoothstep(0.6, 0.85, c.r) * (1.0 - step(0.02, h.r) * step(h.r, 0.5)); // flames, tracers, a shot, but not the orange of a cold spider
  float hot = max(h.r + (grey - 0.55) * 0.12 * step(0.02, h.r), fire);
  return mix(tone, max(tone, hot), smoothstep(0.02, 0.2, hot)) + glow * 0.42;
}
void main() {
  vec2 p = vUV * 2.0 - 1.0, q = p * vec2(aspect, 1.0) / sqrt(aspect * aspect + 1.0);
  float r2 = dot(q, q);
  vec2 s = p * (1.0 + bend * r2) / (1.0 + bend);
  float row = floor(gl_FragCoord.y / (grid * 4.0));
  s.x += (hash(vec2(row, floor(time * 30.0))) - 0.5) * 0.05 * blip;          // the lines tear for a moment as the screen comes on
  vec2 uv = s * 0.5 + 0.5, fringe = p * (0.0006 + 0.0022 * r2) * level;      // colours part a little towards the edges
  vec3 c = vec3(texture2D(textureSampler, uv + fringe).r, texture2D(textureSampler, uv).g, texture2D(textureSampler, uv - fringe).b);
  float grey = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 d = mix(vec3(grey), c, 0.62);                                         // a camera's picture: paler, blacks lifted
  if (thermal > 0.5) {
    d = vec3(seen(uv));
    d += (hash(floor(gl_FragCoord.xy / grid) + floor(time * 25.0) * 7.0) - 0.5) * 0.075;    // the grain of a heat sensor, pixel by pixel
    d += (hash(vec2(floor(gl_FragCoord.x / grid), 3.0)) - 0.5) * 0.022;                      // and its faint fixed stripes
  }
  d = d * 0.9 + 0.045;
  vec2 cell = mod(gl_FragCoord.xy, grid) / grid;                             // the pixels of the screen: red, green and blue side by side, dark lines between rows
  vec3 dots = vec3(step(cell.x, 0.333), step(0.333, cell.x) * step(cell.x, 0.666), step(0.666, cell.x));
  d *= 0.967 + 0.10 * dots;
  d *= 1.02 - 0.07 * step(cell.y, 0.34);
  float band = fract(vUV.y + time * 0.11);
  d *= 1.0 + 0.035 * smoothstep(0.0, 0.22, band) * smoothstep(0.34, 0.22, band); // the refresh, slowly rolling
  d += (hash(gl_FragCoord.xy + fract(time) * 917.0) - 0.5) * (0.04 + 0.25 * blip);
  d += blip * 0.12 + flash;
  vec2 edge = (1.0 - abs(p)) * vec2(aspect, 1.0);                            // square corners: each side darkens by itself
  d *= mix(0.76, 1.0, smoothstep(0.0, 0.24, edge.x) * smoothstep(0.0, 0.24, edge.y));
  gl_FragColor = vec4(mix(c, d, level), 1.0);
}`;

export class GunSight {
  constructor(scene, camera, tank, game) {
    Object.assign(this, { scene, camera, tank, game });
    this.on = false; this.t = 0; this.k = 0; this.time = 0; this.blip = 0; this.flash = 0; this.hidden = null; this.aspect = 1; this.bend = 0;
    this.eye = new Vector3(); this.dir = new Vector3();
    const engine = scene.getEngine();
    const pp = this.pp = new PostProcess("gunScreen", "gunScreen", ["aspect", "level", "bend", "time", "grid", "blip", "flash", "thermal", "px"], ["heat"], 1, null, Texture.BILINEAR_SAMPLINGMODE, engine, false, null, Constants.TEXTURETYPE_UNSIGNED_BYTE);
    this.heat = new Thermal(scene, camera, game); this.thermal = false;
    pp.samples = Math.min(4, engine.getCaps().maxMSAASamples || 1); // edges as smooth as outside
    pp.onApply = (fx) => {
      const k = engine.getRenderWidth() / (canvasSize(engine.getRenderingCanvas()).w || engine.getRenderWidth());
      fx.setFloat("aspect", this.aspect); fx.setFloat("level", this.level); fx.setFloat("bend", this.bend); fx.setFloat("time", this.time % 600);
      fx.setFloat("grid", Math.max(3, Math.round(2 * k))); fx.setFloat("blip", this.blip); fx.setFloat("flash", this.flash);
      fx.setFloat("thermal", this.thermal ? 1 : 0); fx.setFloat2("px", k / engine.getRenderWidth(), k / engine.getRenderHeight()); fx.setTexture("heat", this.heat.rtt);
    };
    const b = this.button = document.getElementById("btnSight"); b.innerHTML = ICONS.sight;
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); this.toggle(); });
    const h = this.heatButton = document.getElementById("btnThermal"); h.innerHTML = ICONS.thermal;
    h.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); this.toggleThermal(); });
  }
  get level() { return smooth(0.5, 0.9, this.k); }                // how much of a screen the picture is
  get mag() { return Math.pow(MAG, this.k); }
  get hand() { return 1 + (HAND - 1) * this.k; }
  get inside() { return this.k > 0; }

  toggle(on = !this.on) {
    if (on === this.on || (on && !this.game.armed())) return;
    this.on = on; this.button.classList.toggle("on", on); this.game.sound?.menu?.();
    if (!on) this._thermal(false); // a mode of this view: it goes out with it
    if (on && !this.told && !document.body.classList.contains("touch")) { this.told = true; this.game.learn?.say("Z: חזרה למבט מבחוץ", 3.5, 1); }
  }

  // the thermal sight, only in here. Turning it off stays in the gunner's view
  toggleThermal() { if (!this.on) return; this._thermal(!this.thermal); this.blip = 0.7; this.game.sound?.menu?.(); }
  _thermal(on) { this.thermal = on; this.heatButton.classList.toggle("on", on); }

  // away: something is going on that has to be seen from outside. The view steps out and comes back by itself afterwards
  update(dt, away) {
    const want = this.on && !away;
    this.t = Math.max(0, Math.min(1, this.t + (want ? dt / IN : -dt / OUT)));
    const before = this.k; this.k = smooth(0, 1, this.t); this.time += dt;
    if (before < GONE && this.k >= GONE) this.blip = 1;
    this.blip *= Math.exp(-dt * 9); if (this.blip < 0.01) this.blip = 0;
    const w = this.game.weapons, fired = this.charging && !w.charge; this.charging = !!w.charge;
    this.flash = fired ? 0.26 : this.flash * Math.exp(-dt * 7);      // the shot blinds the camera for a blink
    if (want !== this.want) { this.want = want; document.body.classList.toggle("sight", want); }
    this.heat.update(dt, this.thermal && this.level > 0);
    this._show(this.level > 0); this._hide(this.k >= GONE);
    const e = this.scene.getEngine(); this.aspect = e.getRenderWidth() / e.getRenderHeight(); this.bend = BEND * this.level;
  }

  _show(on) {
    if (on === this.shown) return;
    this.shown = on;
    if (on) this.camera.attachPostProcess(this.pp); else this.camera.detachPostProcess(this.pp); // outside, it costs nothing
  }
  // the tank is only left out of the picture: its shadow stays on the sand
  _hide(on) {
    if (on === !!this.hidden) return;
    if (on) { this.hidden = new Map(); for (const m of this.tank.root.getChildMeshes()) { this.hidden.set(m, m.layerMask); m.layerMask = 0; } }
    else { for (const [m, mask] of this.hidden) m.layerMask = mask; this.hidden = null; }
  }

  // moves the outside camera (at `from`, looking at `ahead`) this far along the way in. gun: the middle of the turret, at the gun's height
  place(from, ahead, gun, yaw, elev) {
    if (!this.k) return;
    const c = Math.cos(elev), d = this.dir.set(Math.sin(yaw) * c, Math.sin(elev), Math.cos(yaw) * c), eye = d.scaleToRef(EYE, this.eye).addInPlace(gun);
    const drop = this.k * this.k * this.k;                           // stays high until it is past the turret
    const look = ahead.subtract(from).normalize(); Vector3.LerpToRef(look, d, this.k, look);
    from.set(from.x + (eye.x - from.x) * this.k, from.y + (eye.y - from.y) * drop, from.z + (eye.z - from.z) * this.k);
    ahead.copyFrom(from).addInPlace(look.scaleInPlace(60));
  }

  // a point of the flat picture -> where the bent screen shows it, so the sights and arrows sit on the right spot
  bent(p) {
    if (!p || !this.bend) return p;
    const size = canvasSize(this.scene.getEngine().getRenderingCanvas()), w = size.w / 2, h = size.h / 2, a = this.aspect, n = a * a + 1;
    const sx = (p.x / w - 1) * (1 + this.bend), sy = (p.y / h - 1) * (1 + this.bend);
    let f = 1; for (let i = 0; i < 8; i++) f = 1 / (1 + this.bend * f * f * (sx * sx * a * a + sy * sy) / n);
    return { x: (sx * f + 1) * w, y: (sy * f + 1) * h };
  }
}
