// Performance test: plays a short scripted session on an emulated phone with a slowed-down CPU
// and checks the game stays within budget. Run with: npm run perf
//
// Test machines have no phone graphics chip, so drawing is checked through what drives its cost
// on a phone: pixels drawn, triangles, draw calls and live particles. Game logic (driving, effects,
// weapons) is timed with the browser's profiler on a CPU slowed down to phone speed, so time spent
// waiting for the (software) graphics chip is not counted: average per frame, and the worst frame.
// Results go to perf/results/latest.json; the run fails if any budget is broken.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch {
  console.error("Playwright is needed: npm i -D playwright && npx playwright install chromium");
  process.exit(2);
}

const CPU_SLOWDOWN = 4; // a mid-range phone is roughly 4x slower than a laptop
const BUDGET = {
  avgLogicMs: 6,    // game logic at phone speed: about a third of a 16.7 ms (60 FPS) frame, the rest is for drawing
  worstLogicMs: 25, // no visible hitches (firing, ground re-centring)
  drawCalls: 260,
  kTriangles: 1300, // tank is ~500k; drawn again for its shadow
  particles: 5000,  // a full smoke screen is ~4000
  megapixels: 1.6,  // a phone at 1.5x sharpness instead of 3x (3.0 MP)
};
const PORT = 4174;

const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort", "--bypass-lock", "--host", "127.0.0.1"], { stdio: "ignore" });
server.on("exit", (code) => { if (code) { console.error("could not start the game server (port in use?)"); process.exit(2); } });
const stop = () => server.kill();
process.on("exit", stop);
await new Promise((r) => setTimeout(r, 2500));

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const cdp = await ctx.newCDPSession(page);

await page.goto(`http://127.0.0.1:${PORT}/?quality=medium`);
await page.waitForFunction(() => window.__game, null, { timeout: 180000 });
await page.evaluate(() => document.querySelector("#lobby .primary")?.click()); // past the lobby
await page.evaluate(() => { __game.cut.skip(); __game.intro.skip(); }); // and past the opening scene and the turret check: nobody can drive before them
await page.waitForTimeout(1500);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });
await cdp.send("Profiler.enable");
await cdp.send("Profiler.setSamplingInterval", { interval: 200 });

// record CPU time of every frame
await page.evaluate(() => {
  const g = window.__game, inst = g.quality.inst;
  window.__rec = { cpu: [], draws: 0, particles: 0, on: true };
  g.scene.onAfterRenderObservable.add(() => {
    if (!window.__rec.on) return;
    window.__rec.cpu.push(1);
    window.__rec.frame = (window.__rec.frame || 0) + inst.frameTimeCounter.current;
    window.__rec.tris = Math.max(window.__rec.tris || 0, g.scene.getActiveIndices() / 3);
    window.__rec.draws = Math.max(window.__rec.draws, inst.drawCallsCounter.current);
    window.__rec.particles = Math.max(window.__rec.particles, g.scene.particleSystems.reduce((n, p) => n + p.getActiveCount(), 0));
  });
});

// The session, played frame by frame at a steady 60 FPS game clock so the result doesn't depend on
// how fast this machine draws: stand, drive and turn (the ground re-centres), fire everything.
const SCRIPT = { 60: "keys.add('KeyW')", 300: "keys.add('KeyA')", 420: "keys.delete('KeyA'); weapons.fire()",
  480: "keys.add('KeyF')", 570: "keys.delete('KeyF'); weapons.fireSmoke()", 800: "keys.clear()" };
const FRAMES = 840;
const g = (js) => page.evaluate(js);
// pixels are checked above; from here draw tiny so this machine's software drawing doesn't take all day
const pixels = await g("__game.scene.getEngine().getRenderWidth() * __game.scene.getEngine().getRenderHeight()");
await g("__game.scene.getEngine().stopRenderLoop(); __game.fixedDt = 1 / 60; __game.scene.getEngine().setHardwareScalingLevel(8)");
await cdp.send("Profiler.start");
for (let f = 0; f < FRAMES; f += 20) {
  const steps = Object.entries(SCRIPT).filter(([k]) => k >= f && k < f + 20);
  await g(`(() => { const G = __game, keys = G.keys, weapons = G.weapons;
    for (let i = ${f}; i < ${f + 20}; i++) { ${steps.map(([k, js]) => `if (i === ${k}) { ${js}; }`).join(" ")} G.scene.render(); } })()`);
}
const { profile } = await cdp.send("Profiler.stop");
const rec = { ...(await g("window.__rec")), pixels };
await browser.close();
stop();

// game logic = profiler samples inside the game's own code (src/), except the render-loop wrapper and
// src/thrift.js, which only decides when the engine moves its particles: that work is reported apart
const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
const parent = new Map();
for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
const isLogic = new Map();
const inLogic = (id) => {
  if (isLogic.has(id)) return isLogic.get(id);
  const f = nodes.get(id).callFrame;
  const own = f.url.includes("/src/") && !f.url.includes("/src/thrift.js") && !(f.url.includes("/src/main.js") && f.functionName === "" && f.lineNumber > 280);
  const v = own || (parent.has(id) && inLogic(parent.get(id)));
  isLogic.set(id, v); return v;
};
let t = profile.startTime, logicTotal = 0, frameLogic = 0, worstLogic = 0, burst = [], worstBurst = [];
profile.samples.forEach((id, i) => {
  const d = profile.timeDeltas[i] / 1000; t += d;
  if (inLogic(id)) { logicTotal += d; frameLogic += d; burst.push(id); }
  else if (frameLogic) { if (frameLogic > worstLogic) { worstLogic = frameLogic; worstBurst = burst; } frameLogic = 0; burst = []; }
});
const cpu = [logicTotal / rec.cpu.length];
// the engine moving smoke, dust and sparks (its "animate" and everything under it)
const isParticles = (id) => { for (let c = id; c !== undefined; c = parent.get(c)) if (nodes.get(c).callFrame.functionName === "animate") return true; return false; };
const particleNodes = new Set(profile.nodes.filter((n) => isParticles(n.id)).map((n) => n.id));
const particlesMs = profile.samples.reduce((sum, id, i) => sum + (particleNodes.has(id) ? profile.timeDeltas[i] / 1000 : 0), 0) / rec.cpu.length;
// where the worst frame's time went, to make a failure easy to chase
const where = {};
for (const id of worstBurst) {
  const seen = new Set();
  for (let c = id; c !== undefined; c = parent.get(c)) {
    const f = nodes.get(c).callFrame, k = `${f.functionName || "(anonymous)"} ${f.url.split("/").pop().split("?")[0]}:${f.lineNumber + 1}`;
    if (!seen.has(k)) { seen.add(k); where[k] = (where[k] || 0) + 1; }
  }
}
const worstWhere = Object.entries(where).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${k} ${Math.round((n / worstBurst.length) * 100)}%`);
const result = {
  date: new Date().toISOString(), cpuSlowdown: CPU_SLOWDOWN, frames: rec.cpu.length,
  avgLogicMs: +cpu[0].toFixed(2), worstLogicMs: +worstLogic.toFixed(1), particlesMs: +particlesMs.toFixed(2),
  softwareFrameMs: +(rec.frame / rec.cpu.length).toFixed(1), // for reference only: drawing done by the CPU here
  worstWhere, kTriangles: Math.round(rec.tris / 1000), drawCalls: rec.draws, particles: rec.particles, megapixels: +(rec.pixels / 1e6).toFixed(2), errors,
};
const fails = Object.entries(BUDGET).filter(([k, v]) => result[k] > v).map(([k, v]) => `${k} ${result[k]} > ${v}`);
if (errors.length) fails.push(`page errors: ${errors.join("; ")}`);
result.budget = BUDGET; result.pass = fails.length === 0; result.fails = fails;
mkdirSync(new URL("./results/", import.meta.url), { recursive: true });
writeFileSync(new URL("./results/latest.json", import.meta.url), JSON.stringify(result, null, 2));
console.table(Object.fromEntries(Object.keys(BUDGET).map((k) => [k, { value: result[k], budget: BUDGET[k], ok: result[k] <= BUDGET[k] }])));
console.log(`moving particles (engine): ${result.particlesMs} ms a frame`);
console.log(result.pass ? "PASS" : "FAIL:\n  " + fails.join("\n  "));
if (result.worstLogicMs > BUDGET.worstLogicMs) console.log("worst frame spent its time in:\n  " + worstWhere.join("\n  "));
process.exit(result.pass ? 0 : 1);
