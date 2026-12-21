// Performance: quality levels that adjust themselves to the device, and an on-screen meter.
//
// Phones have screens with 3x more pixels per inch than a computer, so drawing at full sharpness costs
// 9x the work. The biggest win is drawing at a lower resolution; after that come shadows and particles.
// The game starts at a level that suits the device, then watches the frame rate and steps down
// (or back up) on its own. Add ?quality=low|medium|high to the address to force a level,
// and ?perf to open the detailed meter. Tap the FPS chip (or press P) to open or close it.
import { SceneInstrumentation, ShadowGenerator } from "@babylonjs/core";

export const LEVELS = {
  // renderScale = pixels drawn per screen pixel (capped by the device's own ratio)
  low:    { name: "low",    renderScale: 1.0, shadowSize: 512,  shadowSoft: false, particles: 0.45, airDust: false, dustShadows: false, detailEvery: 3 },
  medium: { name: "medium", renderScale: 1.5, shadowSize: 1024, shadowSoft: false, particles: 0.7,  airDust: true,  dustShadows: false, detailEvery: 1 },
  high:   { name: "high",   renderScale: 2.0, shadowSize: 2048, shadowSoft: true,  particles: 1.0,  airDust: true,  dustShadows: true,  detailEvery: 1 },
};
const ORDER = ["low", "medium", "high"];

const params = new URLSearchParams(location.search);
const isTouch = matchMedia("(pointer: coarse)").matches;

// shared settings other parts of the game read every frame
export const Q = { ...LEVELS[isTouch ? "medium" : "high"], frame: 0 };

export class Quality {
  constructor(engine, scene) {
    this.engine = engine; this.scene = scene;
    this.forced = LEVELS[params.get("quality")] ? params.get("quality") : null;
    this.level = this.forced || (isTouch ? "medium" : "high");
    this.listeners = [];
    this.inst = new SceneInstrumentation(scene);
    this.inst.captureFrameTime = true;
    this.inst.captureRenderTime = true;
    this.fpsWindow = []; this.sinceChange = 0; this.downgrades = 0;
    this.worstFrame = 0; this.stats = {};
    this._hud();
    this.apply(this.level);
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
    this.downgrades = 0;
    this.apply(this.forced || this.level);
  }
  showMeter(on) { this.chip.style.display = on ? "" : "none"; }

  onChange(fn) { this.listeners.push(fn); fn(Q); }

  apply(level) {
    this.level = level;
    Object.assign(Q, LEVELS[level]);
    const dpr = window.devicePixelRatio || 1;
    this.engine.setHardwareScalingLevel(1 / Math.min(dpr, Q.renderScale));
    for (const fn of this.listeners) fn(Q);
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
    if (!this.forced && this.fpsWindow.length >= 90 && this.sinceChange > 2500) {
      const i = ORDER.indexOf(this.level);
      if (fps < 40 && i > 0) { this.downgrades++; this.apply(ORDER[i - 1]); }
      // only try going back up when there's plenty of headroom, and not after bouncing down twice
      else if (fps > 58 && i < ORDER.length - 1 && this.downgrades < 2 && this.sinceChange > 8000) this.apply(ORDER[i + 1]);
    }
    if (Q.frame % 15 === 0) this._draw();
  }

  _hud() {
    const chip = document.createElement("div");
    chip.id = "perfChip";
    // small and quiet: the player rarely needs it (Gal: keep the phone screen clean)
    chip.style.cssText = "position:fixed;right:10px;top:6px;z-index:5;font:600 13px 'Handjet',system-ui,sans-serif;color:rgba(255,250,240,.85);" +
      "text-shadow:0 1px 2px rgba(0,0,0,.5);padding:4px 6px;border-radius:8px;cursor:pointer;user-select:none;-webkit-user-select:none;white-space:pre;text-align:right;line-height:1.45";
    document.body.appendChild(chip);
    this.chip = chip;
    this.open = params.has("perf");
    const toggle = (e) => { e?.stopPropagation(); this.open = !this.open; this._draw(); };
    chip.addEventListener("pointerdown", toggle);
    addEventListener("keydown", (e) => { if (e.code === "KeyP") toggle(); });
  }

  _draw() {
    const s = this.stats;
    if (!s.fps) return;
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
    sg.filteringQuality = q.shadowSoft ? ShadowGenerator.QUALITY_HIGH : q.shadowSize >= 1024 ? ShadowGenerator.QUALITY_MEDIUM : ShadowGenerator.QUALITY_LOW;
  };
}
