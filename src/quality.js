// Performance: quality levels that adjust themselves to the device, and an on-screen meter.
//
// Phones have screens with 3x more pixels per inch than a computer, so drawing at full sharpness costs
// 9x the work. The biggest win is drawing at a lower resolution; after that come shadows and particles.
// The game starts at a level that suits the device, then watches the frame rate and steps down
// or back up on its own, a little at a time (steps.js, governor.js). Where it settled is remembered for next time. Add ?quality=low|medium|high to the address to force a level,
// and ?perf to open the detailed meter. Tap the FPS chip (or press P) to open or close it.
import { SceneInstrumentation, ShadowGenerator } from "./babylon.js";
import { Governor } from "./governor.js";
import { STEPS } from "./steps.js";

const params = new URLSearchParams(location.search);
const isTouch = matchMedia("(pointer: coarse)").matches;

export const LEVELS = {
  // renderScale = pixels drawn per screen pixel (capped by the device's own ratio)
  // sandSharp = how many readings of the sand's pictures each point far away may take, to stay sharp at a low angle
  low:    { name: "low",    renderScale: 1.0, shadowSize: 512,  shadowSoft: false, particles: 0.45, airDust: false, dustShadows: false, detailEvery: 3, sandSharp: 2 },
  medium: { name: "medium", renderScale: 1.5, shadowSize: 1024, shadowSoft: false, particles: 0.7,  airDust: true,  dustShadows: false, detailEvery: 1, sandSharp: 4 },
  high:   { name: "high",   renderScale: 2.0, shadowSize: 2048, shadowSoft: true,  particles: 1.0,  airDust: true,  dustShadows: true,  detailEvery: 1, sandSharp: 8 },
};
// the steps that make a difference on this screen (an ordinary computer screen has nothing to gain from drawing 1.5 points for each)
const sharp = (s) => Math.min(window.devicePixelRatio || 1, s.scale);
const steps = STEPS.filter((s, i) => !i || s.level !== STEPS[i - 1].level || sharp(s) !== sharp(STEPS[i - 1]));
const firstStep = isTouch ? Math.max(0, steps.findIndex((s) => s.level === "medium" && s.scale <= 1.5)) : 0;
const KEEP = "tankGraphicsStep";
const remembered = () => { try { const v = localStorage.getItem(KEEP); return v !== null && steps[+v] ? +v : null; } catch { return null; } };

// shared settings other parts of the game read every frame
// A phone keeps one kind of shadow edge at every level: another kind means building the ground's, the rocks' and the soldiers' shaders anew,
// and that froze the picture just when the game was already too slow and stepped down, in the middle of a fight.
if (isTouch) LEVELS.high.shadowSoft = false;

export const Q = { ...LEVELS[isTouch ? "medium" : "high"], frame: 0 };

export class Quality {
  constructor(engine, scene) {
    this.engine = engine; this.scene = scene;
    this.forced = LEVELS[params.get("quality")] ? params.get("quality") : null;
    this.governor = new Governor(steps.length, remembered() ?? firstStep);
    this.level = this.forced || steps[this.governor.step].level;
    this.listeners = [];
    this.inst = new SceneInstrumentation(scene);
    this.inst.captureFrameTime = true;
    this.inst.captureRenderTime = true;
    this.fpsWindow = []; this.sinceChange = 0;
    this.worstFrame = 0; this.stats = {};
    this._hud();
    this._draws();
    if (isTouch) setTimeout(() => this._evenPace(), 5000); // once the loading is over
    // time spent on game logic each frame (driving, effects, weapons), apart from drawing
    this.logicMs = 0; let t0 = 0;
    scene.onBeforeRenderObservable.add(() => { t0 = performance.now(); }, undefined, true);
    this._logicEnd = () => { this.logicMs = performance.now() - t0; };
    scene.onAfterRenderObservable.addOnce(() => scene.onBeforeRenderObservable.add(this._logicEnd)); // last, after all setup
    scene.onAfterRenderObservable.add(() => this._tick());
  }

  // from the settings page: a level name, or null for automatic
  setForced(level) {
    if (LEVELS[params.get("quality")]) return; // a level in the address wins (tests, debugging)
    this.forced = LEVELS[level] ? level : null;
    this._draws();
  }
  // the level that was asked for, or the step the governor is on
  _draws() { const s = steps[this.governor.step]; if (this.forced) this.apply(this.forced); else this.apply(s.level, s.scale); }

  // Some phones show 120 pictures a second. Drawing them all only heats the phone until it slows itself down: every second one is enough.
  _evenPace() {
    const gaps = []; let last = 0;
    const tick = (t) => {
      if (last) gaps.push(t - last); last = t;
      if (gaps.length < 60) return requestAnimationFrame(tick);
      gaps.sort((a, b) => a - b); if (gaps[15] < 9.5) this.engine.maxFPS = 60;
    };
    requestAnimationFrame(tick);
  }
  showMeter(on) { this.chip.style.display = on ? "" : "none"; }

  onChange(fn) { this.listeners.push(fn); fn(Q); }

  apply(level, scale = LEVELS[level].renderScale) {
    const other = Q.applied !== level;
    this.level = level;
    Object.assign(Q, LEVELS[level], { renderScale: scale, applied: level });
    const dpr = window.devicePixelRatio || 1;
    this.engine.setHardwareScalingLevel(1 / Math.min(dpr, Q.renderScale));
    if (other) for (const fn of this.listeners) fn(Q); // sharpness alone changes nothing else
    this.sinceChange = 0; this.fpsWindow = [];
  }

  // every frame: measure, and step the level down or up when needed
  _tick() {
    Q.frame++;
    const dt = this.engine.getDeltaTime();
    if (!(dt > 0) || dt > 1000) return; // tab was hidden
    this.fpsWindow.push(dt);
    this.sinceChange += dt;
    if (this.sinceChange > 1500) this.worstFrame = Math.max(this.worstFrame, dt);
    if (this.fpsWindow.length > 120) this.fpsWindow.shift();
    if (!this.forced) {
      const was = this.governor.step;
      if (this.governor.feed(dt) !== was) this._draws();
      else if (this.sinceChange > 20000 && this.kept !== was) { this.kept = was; try { localStorage.setItem(KEEP, was); } catch { /* private window */ } }
    }
    if (Q.frame % 15 === 0) this._draw();
  }

  _hud() {
    const chip = document.createElement("div");
    chip.id = "perfChip";
    // small and quiet: the player rarely needs it (Gal: keep the phone screen clean)
    chip.style.cssText = "position:fixed;right:10px;top:6px;z-index:5;font:600 13px 'Handjet',system-ui,sans-serif;color:rgba(255,250,240,.85);" +
      "padding:4px 6px;border-radius:8px;cursor:pointer;user-select:none;-webkit-user-select:none;white-space:pre;text-align:right;line-height:1.45";
    document.body.appendChild(chip);
    this.chip = chip;
    this.open = params.has("perf");
    const toggle = (e) => { e?.stopPropagation(); this.open = !this.open; this._draw(); };
    chip.addEventListener("pointerdown", toggle);
    addEventListener("keydown", (e) => { if (e.code === "KeyP") toggle(); });
  }

  _measure() {
    const avg = this.fpsWindow.reduce((a, b) => a + b, 0) / this.fpsWindow.length;
    const fps = 1000 / avg;
    this.stats = {
      fps, ms: avg,
      cpu: this.inst.frameTimeCounter.lastSecAverage,
      logic: this.logicMs,
      tris: this.scene.getActiveIndices() / 3,
      draws: this.inst.drawCallsCounter.current,
      pixels: this.engine.getRenderWidth() * this.engine.getRenderHeight(),
      particles: this.scene.particleSystems.reduce((n, p) => n + p.getActiveCount(), 0),
    };
  }

  _draw() {
    if (!this.fpsWindow.length || this.chip.style.display === "none") return;
    this._measure();
    const s = this.stats;
    const colour = s.fps >= 50 ? "inherit" : s.fps >= 35 ? "#ffd27a" : "#ff8a70";
    let t = `<span style="color:${colour}">${Math.round(s.fps)} fps</span>`;
    this.chip.style.background = this.open ? "rgba(40,34,26,.6)" : "none";
    if (this.open) {
      t += ` · ${{ low: "נמוכה", medium: "בינונית", high: "גבוהה" }[this.level] || this.level}${this.forced ? " (קבועה)" : ""}\nפריים ${s.ms.toFixed(1)} ms · לוגיקה ${s.logic.toFixed(1)} ms\nהכי איטי ${Math.round(this.worstFrame)} ms` +
        `\nציורים ${s.draws} · משולשים ${(s.tris / 1e3).toFixed(0)}k\nחלקיקים ${s.particles}\nרזולוציה ${(s.pixels / 1e6).toFixed(2)} MP`;
    }
    this.chip.innerHTML = t;
  }
}

// Re-apply shadow settings when the level changes.
export function applyShadowQuality(sg) {
  return (q) => {
    const map = sg.getShadowMap();
    if (map && map.getSize().width !== q.shadowSize) map.resize(q.shadowSize);
    sg.useContactHardeningShadow = q.shadowSoft;
    sg.usePercentageCloserFiltering = !q.shadowSoft;
    sg.filteringQuality = q.shadowSoft ? ShadowGenerator.QUALITY_HIGH : ShadowGenerator.QUALITY_MEDIUM; // the same for low and medium: no shaders to build on the way down
  };
}
