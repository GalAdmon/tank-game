// Held buttons must let go even when the phone never reports that the finger left: node perf/touch-test.mjs
// The browser's release events are swallowed on purpose, then another finger touches the screen.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = 4175, server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], { stdio: "ignore" });
process.on("exit", () => server.kill()); await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }), page = await ctx.newPage(), errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => { for (const ev of ["pointerup", "pointercancel", "pointerleave", "touchend", "touchcancel"]) addEventListener(ev, (e) => { if (window.__swallow && e.isTrusted) e.stopImmediatePropagation(); }, true); });
await page.goto(`http://127.0.0.1:${PORT}/?quality=low&spider=0`);
await page.waitForFunction(() => window.__game?.lobby, null, { timeout: 180000 });
await page.evaluate(() => { document.querySelector("#lobby .primary").click(); __game.cut.skip(); __game.intro.skip(); __game.practice("soldiers"); __game.scene.activeCamera.layerMask = 0; }); // nothing drawn: a test machine without a graphics chip is then quick enough
await page.waitForTimeout(1500);
const cdp = await ctx.newCDPSession(page), on = new Map();
const send = (type) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: [...on].map(([id, p]) => ({ id, x: p[0], y: p[1] })) });
const put = (id, x, y) => { on.set(id, [x, y]); return send(on.size > 1 ? "touchMove" : "touchStart"); }, move = (id, x, y) => { on.set(id, [x, y]); return send("touchMove"); }, lift = (id) => { on.delete(id); return send(on.size ? "touchMove" : "touchEnd"); }; // (Chrome works out who was added or lifted by itself)
const swallow = (v) => page.evaluate((v) => { window.__swallow = v; }, v), wait = (ms) => page.waitForTimeout(ms);
const at = (id) => page.evaluate((id) => { const r = document.getElementById(id).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id);
const look = () => page.evaluate(() => ({ aiming: __game.mortar.aiming, lit: btnMortar.classList.contains("on"), ring: getComputedStyle(mortarRing).display, bombs: __game.mortar.bombs, flying: __game.mortar.shots.length, mg: __game.weapons.mgHeat }));
const till = async (f) => { let s; for (let i = 0; i < 80; i++) { s = await look(); if (f(s)) return s; await wait(100); } return s; }; // up to 8 s
let bad = 0; const ok = (what, pass, seen) => { if (!pass) bad++; console.log(pass ? "ok  " : "FAIL", what, pass ? "" : JSON.stringify(seen)); };
const M = await at("btnMortar"), C = await at("btnFire"), MG = await at("btnMg"), J = await at("joy");

await put(1, ...M); await wait(400); let s = await look(); ok("hold aims", s.aiming && s.lit, s);
await move(1, M[0] - 60, M[1] - 30); await wait(200); await lift(1); await wait(1200); s = await look(); ok("release fires", !s.aiming && !s.lit && s.bombs === 9, s);
await till((s) => !s.flying);
await put(1, ...M); await wait(400); await swallow(true); await lift(1); await swallow(false); await wait(200); s = await look(); ok("(the release was really lost)", s.aiming, s);
await put(2, ...J); await wait(300); s = await look(); ok("lost release: driving ends it, nothing fired", !s.aiming && !s.lit && s.bombs === 9 && s.ring === "none", s);
await put(1, ...M); await wait(400); s = await look(); ok("the button works again while driving", s.aiming, s);
await move(2, J[0], J[1] - 40); await wait(200); s = await look(); ok("driving does not disturb a finger that is there", s.aiming, s);
// (the test tool cannot lift one finger of two, so the list an iPhone would send, with the thumb alone in it, is made here)
await page.evaluate(() => { const c = document.querySelector("canvas"), t = new Touch({ identifier: 2, target: c, clientX: 100, clientY: 250 }); c.dispatchEvent(new TouchEvent("touchmove", { touches: [t], changedTouches: [t], bubbles: true })); });
await wait(200); s = await look(); ok("lost while driving: the next move of the thumb ends it", !s.aiming && !s.lit, s);
on.clear(); await send("touchEnd"); await wait(200);
await put(1, ...M); await wait(400); await swallow(true); await lift(1); await swallow(false); await put(1, ...C); await wait(100); await lift(1); await wait(200); s = await look(); ok("lost release: the cannon button ends it", !s.aiming, s);
await put(1, ...M); await wait(400); await swallow(true); await lift(1); await swallow(false); await put(1, ...M); await wait(400); await lift(1); s = await till((s) => s.bombs === 8); ok("lost release: pressing the mortar again aims and fires", !s.aiming && s.bombs === 8, s);
await put(1, ...M); await wait(300); await page.evaluate(() => { btnMortar.style.display = "none"; }); await lift(1); await wait(300); s = await look(); await page.evaluate(() => { btnMortar.style.display = ""; }); ok("button taken off the screen while held", !s.aiming, s);
await put(1, ...MG); await wait(300); await swallow(true); await lift(1); await swallow(false); await put(2, ...J); await lift(2); await wait(300); const a = (await look()).mg; await wait(500); const b = (await look()).mg; ok("machine gun stops too", b < a || b === 0, { a, b });
ok("no errors", !errors.length, errors);
await browser.close(); server.kill(); process.exit(bad ? 1 : 0);
