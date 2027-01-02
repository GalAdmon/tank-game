// The automatic sharpness on pretend phones: npm run test:governor
import { Governor } from "../src/governor.js";
import { STEPS } from "../src/steps.js";
import assert from "node:assert";

// a phone with a 60 Hz screen: a picture waits for the next tick of the screen. gpu = ms per million pixels, cpu = ms per picture
const PX = (s) => (844 * 390 * s.scale * s.scale) / 1e6;
function play(phone, seconds, start = 2) {
  const g = new Governor(STEPS.length, start), log = [];
  let t = 0, seed = 1, changes = 0, owed = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  while (t < seconds * 1000) {
    const s = STEPS[g.step], tick = 1000 / (phone.cap?.(t) || 60);
    const work = Math.max(phone.cpu, phone.gpu(t) * PX(s) * (s.level === "high" ? 1.25 : 1)) * (0.93 + rnd() * 0.14);
    owed += work; const n = Math.max(1, Math.ceil((owed - 0.5) / tick)); owed = Math.max(0, owed - n * tick);
    const dt = n * tick, was = g.step; g.feed(dt); t += dt;
    if (g.step !== was) changes++;
    log.push({ t, dt, step: g.step });
  }
  const end = log.filter((l) => l.t > (seconds - 20) * 1000);
  return { step: g.step, changes, fps: 1000 / (end.reduce((a, l) => a + l.dt, 0) / end.length), log };
}
const show = (name, r) => console.log(`${name.padEnd(34)} step ${r.step} (${STEPS[r.step].level} ${STEPS[r.step].scale})  ${r.fps.toFixed(0)} fps  ${r.changes} changes`);

let r = play({ cpu: 6, gpu: () => 5 }, 120); show("strong phone", r);
assert(r.step === 0 && r.fps > 58);
r = play({ cpu: 9, gpu: () => 26 }, 120); show("middling phone", r);
assert(r.fps > 54 && r.step > 2);
r = play({ cpu: 9, gpu: () => 45 }, 120); show("weak phone", r);
assert(r.fps > 55 && r.step >= 4);
r = play({ cpu: 10, gpu: () => 75 }, 120); show("very weak phone", r);
assert(r.fps > 50 && r.step >= 7);
r = play({ cpu: 27, gpu: () => 15 }, 120); show("slow processor, not the drawing", r);
assert(r.step <= 3, "sharpness must not be lost for nothing");
r = play({ cpu: 9, gpu: () => 15, cap: () => 30 }, 90); show("battery saving, locked to 30", r);
assert(r.step <= 2, "sharpness must not be lost for nothing"); assert(r.changes <= 12);
r = play({ cpu: 9, gpu: (t) => (t > 60e3 && t < 75e3 ? 40 : 17) }, 180); show("15 seconds of heavy smoke", r);
const mid = r.log.filter((l) => l.t > 64e3 && l.t < 75e3), fps = 1000 / (mid.reduce((a, l) => a + l.dt, 0) / mid.length);
console.log("  during the smoke:", fps.toFixed(0), "fps"); assert(fps > 45); assert(r.step <= 3);
r = play({ cpu: 9, gpu: (t) => 15 + (t / 300e3) * 20 }, 300); show("phone that slowly heats up", r);
assert(r.fps > 52); assert(r.changes < 25, "no constant switching");
r = play({ cpu: 9, gpu: (t) => (t > 20e3 ? 420 : 15) }, 60); show("suddenly stuck: 3 pictures a second", r);
assert(r.step >= 7, "a stuck game must get help");
{ const g = new Governor(STEPS.length, 2); for (let i = 0; i < 200; i++) g.feed(i % 40 === 39 ? 900 : 16.7); assert(g.step <= 2, "a single long pause says nothing"); }
console.log("ok");
