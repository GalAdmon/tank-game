import { initRadio } from "./radio.js";
import { initHaptics } from "./haptics.js";
import {
  Engine, Scene, Vector3, Color3, Color4, HemisphericLight, DirectionalLight,
  UniversalCamera, Quaternion, Scalar, Ray, Matrix, ImageProcessingConfiguration, MeshBuilder, Mesh, StandardMaterial, DynamicTexture,
} from "./babylon.js";
import { Terrain } from "./terrain.js";
import { Camp } from "./camp.js";
import { may } from "./cue.js";
import { RAMPS, FIRST_RAMP, restoreRamps, restoreBerms, stopAtBerm } from "./berms.js";
import { FiringRange } from "./range.js";
import { Slalom } from "./slalom.js";
import { Funnel } from "./funnel.js";
import { Markers } from "./markers.js";
import { Tank } from "./tank.js";
import { TrackDust, TrackMarks, PowderSpill, windWisps, makeBlobShadow, Exhaust } from "./effects.js";
import { AirDust } from "./airdust.js";
import { Chains, MudFlaps, turretMarkings, towCables, Antennas } from "./details.js";
import { Weapons, START } from "./weapons.js";
import { tankShadows, castSimply, dustyTank, dustShadows, sunDirection } from "./lighting.js";
import { initSound, SOUND_FILES } from "./sound.js";
import { fetchAhead } from "./files.js";
import { VOICES } from "./comms.js";
import { setupMobile } from "./mobile.js";
import { Hud } from "./hud.js";
import { setupLobby } from "./lobby.js";
import { CamelSpider } from "./spider.js";
import { Quality, Q, applyShadowQuality } from "./quality.js";
import { calmParticles, prepare, settleMaterials } from "./thrift.js";
import { cutLaunchers, Trophy } from "./trophy.js";
import { Slew } from "./slew.js";
import { Squad } from "./squad.js";
import { Ambush } from "./ambush.js";
import { Hull } from "./hull.js";
import { Campaign } from "./campaign.js";
import { Route } from "./route.js";
import { Wilds } from "./wilds.js";
import { Bushes } from "./mounds.js";
import { Mortar } from "./mortar.js";
import { watchFingers } from "./fingers.js";
import { Brood } from "./brood.js";
import { Ram } from "./ram.js";
import { Spin } from "./spin.js";
import { Kit } from "./kit.js";
import { Reward } from "./reward.js";
import { Intro } from "./intro.js";
import { Pointer } from "./pointer.js";
import { SpinLesson } from "./spinlesson.js";
import { Focus } from "./focus.js";
import { Learn } from "./learn.js";
import { Supply } from "./supply.js";
import { Thief } from "./thief.js";
import { Soldiers } from "./soldiers.js";
import { SoldierDrill } from "./soldierdrill.js";
import { Halo } from "./halo.js";
import { Site } from "./site.js";
import { restOn, uphill, sideslip } from "./climb.js";
import { DriveMarks } from "./drivemarks.js";
import { HitFrom } from "./hitfrom.js";
import { Foe } from "./foe.js";
import { GunSight } from "./gunsight.js";
import { Jam } from "./jam.js";
import { MiniMap } from "./minimap.js";
import { canvasSize } from "./canvassize.js";
import { trained, setTrained } from "./progress.js";
import { Story, LAST } from "./story.js";
import { Cutscene } from "./cutscene.js";
import { opening } from "./opening.js";
import { RpgLesson } from "./rpglesson.js";
import { pace } from "./pace.js";

const canvas = document.getElementById("game");
const engine = new Engine(canvas, true, { stencil: true, powerPreference: "high-performance" }, true);
const scene = new Scene(engine);
// Dust and smoke are drawn last, after everything see-through (track marks, decals), keeping the depth so the
// tank still hides them correctly. Before this, track marks showed through the dust and smoke (Gal's screenshots).
scene.setRenderingAutoClearDepthStencil(1, false, false, false);
scene.setRenderingAutoClearDepthStencil(2, false, false, false); // the halo round the hidden tank (halo.js), over the smoke
scene.onBeforeRenderObservable.add(() => { for (const ps of scene.particleSystems) if (ps.renderingGroupId !== 1) ps.renderingGroupId = 1; }); // new effects are created all the time
scene.useRightHandedSystem = true;
scene.skipPointerMovePicking = true; // nothing in the game is picked with the pointer
const quality = new Quality(engine, scene);
calmParticles(scene);

// ---------- the dusty air ----------
const DUST = new Color3(0.80, 0.74, 0.63);
scene.clearColor = new Color4(DUST.r, DUST.g, DUST.b, 1);
scene.fogMode = Scene.FOGMODE_EXP2;
scene.fogColor = DUST;
scene.fogDensity = 0.0065; // thinner even haze: the floating dust banks (airdust.js) add the rest, in layers
scene.ambientColor = new Color3(0.3, 0.28, 0.25);
const ip = scene.imageProcessingConfiguration;
ip.toneMappingEnabled = true;
ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
ip.exposure = 1.1;
ip.contrast = 1.05;

// summer light: strong sun, a bright sky that fills the shadows, warm bounce from the sand
const sky = new HemisphericLight("sky", new Vector3(0, 1, 0), scene);
sky.intensity = 0.38;
sky.diffuse = new Color3(0.93, 0.95, 1.0);
sky.groundColor = new Color3(0.66, 0.58, 0.47);
const sun = new DirectionalLight("sun", sunDirection(), scene); // summer afternoon at Shizafon, see lighting.js
sun.intensity = 2.6;
sun.diffuse = new Color3(1.0, 0.96, 0.88);

// Sky: clear Middle East summer blue overhead, paling to a dusty band low down. The band has exactly
// the colour of the haze, so far ground and sky melt together and there is no horizon line.
// The dome moves with the camera, so the band always sits at eye level.
const skyTex = new DynamicTexture("skyGradient", { width: 4, height: 256 }, scene, false);
{
  const ctx = skyTex.getContext(), img = ctx.createImageData(4, 256);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const dust = [DUST.r, DUST.g, DUST.b], haze = [0.70, 0.76, 0.82], blue = [0.36, 0.55, 0.82], deep = [0.26, 0.45, 0.77];
  for (let y = 0; y < 256; y++) {
    const e = Math.sin((0.5 - y / 255) * Math.PI); // row 0 = straight up
    let c;
    if (e < 0.05) c = dust;                                                       // dust hides the horizon
    else if (e < 0.30) c = mix(dust, haze, Math.pow((e - 0.05) / 0.25, 0.8));     // thinning with height
    else if (e < 0.60) c = mix(haze, blue, (e - 0.30) / 0.30);
    else c = mix(blue, deep, (e - 0.60) / 0.40);
    for (let x = 0; x < 4; x++) { const i = (y * 4 + x) * 4; img.data[i] = c[0] * 255; img.data[i + 1] = c[1] * 255; img.data[i + 2] = c[2] * 255; img.data[i + 3] = 255; }
  }
  ctx.putImageData(img, 0, 0); skyTex.update(false);
}
const skyDome = MeshBuilder.CreateSphere("skyDome", { diameter: 700, segments: 24, sideOrientation: Mesh.BACKSIDE }, scene);
const skyMat = new StandardMaterial("skyMat", scene);
skyMat.disableLighting = true;
skyMat.emissiveTexture = skyTex;
skyMat.fogEnabled = false;
skyMat.backFaceCulling = false;
skyDome.material = skyMat;
skyDome.isPickable = false;
skyDome.infiniteDistance = true;
skyDome.applyFog = false;
// What is near is drawn first, then the ground, and the sky last: whatever is hidden is then skipped instead of painted over.
const drawnLast = (sub) => { const m = sub.getMesh(); return m === skyDome ? 2 : m.name === "ground" ? 1 : 0; };
scene.setRenderingOrder(0, (a, b) => drawnLast(a) - drawnLast(b));

// ---------- camera ----------
const camera = new UniversalCamera("cam", new Vector3(0, 6, -14), scene);
camera.minZ = 0.2;
camera.maxZ = 600;
const FOV = camera.fov = 0.9;
camera.inputs.clear();

// ---------- ground ----------
const terrain = new Terrain(scene);
quality.onChange((q) => terrain.sharpness(q.sandSharp));

// ---------- input ----------
const keys = new Set();
addEventListener("keydown", (e) => { keys.add(e.code); if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault(); });
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => { keys.clear(); const m = window.__game?.mortar; if (m?.aiming) m.cancel(); }); // (the key that holds the mortar is let go too, without a word)
const down = (...c) => c.some((k) => keys.has(k));

// Where the player aims: heading and elevation in the world (0 = level, up = positive). The gun follows it one to one and
// the camera tilts with it, from a fixed height behind the tank. It used to climb when aiming low and sink behind the
// turret when aiming high, so high and low targets could not be reached (Gal 2026-12-26).
const AIM_REST = -0.038, LIFT = 0.28;    // aim at the start (a little below level); how high the camera sits behind the tank, as an angle
const GUN_LOW = -0.12, GUN_HIGH = 0.35;  // Merkava 4: about -7 to +20 deg, measured from the hull
const HELD_MAX = 0.14; // rad: how far the camera follows a gun that the hull's tilt has pushed off its aim
const view = { yaw: 0, elev: AIM_REST, dist: 13, lo: GUN_LOW, hi: GUN_HIGH, held: 0 }; // lo..hi: what the gun reaches as the hull stands now
// The aim stops where the gun stops, and moves again the moment the hand turns back
const tiltAim = (d) => {
  const from = Scalar.Clamp(view.elev, view.lo, view.hi);
  view.held += view.elev - from; // the picture carries on from where it is
  view.elev = Scalar.Clamp(from + d, view.lo, view.hi);
};
const turnAim = (yaw, up) => { if ((G.cut?.on && !G.cut.leaving) || G.reward?.on || G.rpgLesson?.on || G.slew?.steer(yaw, up)) return; view.yaw += yaw; tiltAim(up); G.intro?.swept(yaw, up); }; // the hand aims, unless the gun is turning to a shooter by itself
const fineness = () => (G.focus?.steady(view.yaw) ?? 1) * (G.sight?.hand ?? 1);
const hint = document.getElementById("hint");
canvas.addEventListener("click", () => canvas.requestPointerLock?.());
document.addEventListener("pointerlockchange", () => { hint.style.opacity = document.pointerLockElement ? 0 : 1; });
addEventListener("mousemove", (e) => {
  if (document.pointerLockElement !== canvas) return;
  if (G.mortar?.aiming) { G.mortar.drag(e.movementX * 0.6, e.movementY * 0.6); return; } // R held: the mouse moves the circle
  const f = fineness(); // near a far or small target, and in the gunner's view, the aim gets finer
  turnAim(-e.movementX * 0.0025 * f, -e.movementY * 0.001 * f);
});
addEventListener("wheel", (e) => { view.dist = Scalar.Clamp(view.dist + e.deltaY * 0.01, 7, 30); }, { passive: true });

// ---------- touch (phone): left thumb drives, right thumb looks ----------
if (matchMedia("(pointer: coarse)").matches) document.body.classList.add("touch");
watchFingers(); // before every other touch listener
const touch = { throttle: 0, steer: 0, joyId: null, jx: 0, jy: 0, lookId: null, lx: 0, ly: 0 };
const joyBase = document.getElementById("joy"), joyKnob = document.getElementById("joyKnob");
const JOY_R = 55, JOY_DEAD = 0.15;
// Pulling back has less room than pushing forward: the screen ends below the thumb, and full reverse was out of reach
// (Gal 2026-12-28). So full reverse comes after a shorter pull, shorter still when the thumb landed low. It starts
// at the same distance and just as gently as before, so a thumb that sags while turning doesn't send the tank backwards.
const BACK_R = 42, BACK_MIN = 30, EDGE = 30; // px: the usual pull, the shortest one, and the strip at the bottom a thumb can't use
const backPull = (dy) => {
  const full = Scalar.Clamp(innerHeight - touch.jy - EDGE, BACK_MIN, BACK_R), start = JOY_DEAD * JOY_R;
  return dy < start ? 0 : Math.min(1, JOY_DEAD + (1 - JOY_DEAD) * (dy - start) / (full - start));
};
// The ring has one fixed place, where the left thumb naturally rests. It never follows the finger: it used to, and an
// aiming thumb that strayed just left of the middle dragged the ring onto the gun sight (Gal 2026-12-24).
const joyHome = () => ({ x: Math.max(90, innerWidth * 0.13), y: innerHeight - Math.max(90, innerHeight * 0.3) });
const inDriveZone = (x, y) => { if (/\b(sight|turnOnly)\b/.test(document.body.className)) return false; const h = joyHome(); return x < Math.min(h.x + 120, innerWidth * 0.4) && y > h.y - 120; }; // the ring and a generous margin; anywhere else aims
const joyPlace = () => {
  const h = joyHome(); joyBase.style.left = `${h.x}px`; joyBase.style.top = `${h.y}px`;
  document.body.style.setProperty("--joyX", `${h.x}px`); document.body.style.setProperty("--joyY", `${h.y}px`); // the turret spin button sits beside the ring
  document.body.style.setProperty("--fireX", `${innerWidth * 0.763}px`); document.body.style.setProperty("--fireY", `${Math.min(h.y, innerHeight - 118)}px`); // the cannon button, under the right thumb; on a low screen a little higher, clear of the bottom row
};
const joyRest = () => { joyBase.classList.add("rest"); joyKnob.style.transform = "translate(-50%,-50%)"; };
joyPlace(); joyRest(); addEventListener("resize", joyPlace);
setTimeout(() => document.getElementById("touchHelp")?.classList.add("gone"), 9000);
if (document.body.classList.contains("touch")) setupMobile(touch);
const tiltSteering = () => touch.tilt?.on && touch.tilt.live;
canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "touch") return;
  document.body.classList.add("touch");
  if (touch.joyId === null && inDriveZone(e.clientX, e.clientY)) {
    touch.joyId = e.pointerId; touch.jx = e.clientX; touch.jy = e.clientY; // steering is measured from where the thumb landed, so touching off-centre causes no jerk
    joyBase.classList.remove("rest");
  } else if (touch.lookId === null) {
    touch.lookId = e.pointerId; touch.lx = e.clientX; touch.ly = e.clientY; touch.slop = 0;
  }
});
addEventListener("pointermove", (e) => {
  if (e.pointerId === touch.joyId) {
    let dx = e.clientX - touch.jx, dy = e.clientY - touch.jy;
    const d = Math.hypot(dx, dy);
    if (d > JOY_R) { dx *= JOY_R / d; dy *= JOY_R / d; }
    joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    const dead = (v) => (Math.abs(v) < JOY_DEAD ? 0 : v);
    touch.throttle = dy > 0 ? -backPull(dy) : dead(-dy / JOY_R); touch.steer = tiltSteering() ? 0 : dead(-dx / JOY_R); // with tilt on, the thumb is gas only
  } else if (e.pointerId === touch.lookId) {
    if (touch.slop) { if (Math.hypot(e.clientX - touch.lx, e.clientY - touch.ly) < touch.slop) return; touch.slop = 0; touch.lx = e.clientX; touch.ly = e.clientY; return; }
    const f = fineness();
    turnAim(-(e.clientX - touch.lx) * 0.006 * f, -(e.clientY - touch.ly) * 0.002 * f);
    touch.lx = e.clientX; touch.ly = e.clientY;
  }
});
const touchEnd = (e) => {
  if (e.pointerId === touch.joyId) { touch.joyId = null; touch.throttle = touch.steer = 0; joyRest(); }
  if (e.pointerId === touch.lookId) touch.lookId = null;
};
addEventListener("pointerup", touchEnd);
addEventListener("pointercancel", touchEnd);

// ---------- tank ----------
const loadbar = document.getElementById("loadbar");
const tank = await Tank.load(scene, (p) => (loadbar.style.width = `${Math.round(p * 100)}%`));


// the details that make it a real IDF Merkava 4
const chains = new Chains(scene, tank);
const flaps = new MudFlaps(scene, tank);
turretMarkings(scene, tank);
// Babylon draws see-through meshes after the dust and smoke, so any tank part whose material blended its alpha
// was painted on top of the clouds (Gal: parts sticking out of the smoke). Make them solid or cut-out instead.
for (const m of tank.root.getChildMeshes()) {
  const mat = m.material;
  if (!mat || mat.transparencyMode === undefined || !(mat.needAlphaBlendingForMesh ? mat.needAlphaBlendingForMesh(m) : mat.needAlphaBlending())) continue;
  mat.transparencyMode = 1; // alpha test
  mat.alphaCutOff = 0.4;
  if ("alpha" in mat && mat.alpha < 1) mat.alpha = 1;
}
towCables(scene, tank);
const antennas = new Antennas(scene, tank);
const launchers = cutLaunchers(scene, tank); // the two Trophy launchers, cut free so they can turn

// ---------- light, shadows and dust on the tank ----------
const shadowGen = tankShadows(scene, sun, tank, terrain.mesh);
quality.onChange(applyShadowQuality(shadowGen));
const dusty = dustyTank(scene, tank);
dustShadows(scene, terrain, sun);

// ---------- weapons ----------
const rock = { x: 0, v: 0 }; // the whole tank rocks back when the main gun fires
const weapons = new Weapons(scene, tank, terrain, (k) => { rock.v -= 0.32 * k; });
const fireBtn = document.getElementById("btnFire"), mgBtn = document.getElementById("btnMg"), smokeBtn = document.getElementById("btnSmoke");
let mouseMg = false, touchMg = false;
// pressed with nothing ready to fire: a dry click (a held key repeats itself: only the first press counts)
const fireGun = (again) => { if (!intro.armed || !may("btnFire") || (!again && slew.wait())) return; if (!weapons.fire() && !again && !weapons.charge && !spin.active) window.__game?.sound?.dry?.(); };
const fireSmoke = (again) => { if (!intro.armed || !may("btnSmoke") || !G.kit.has("smoke")) return; if (!weapons.fireSmoke() && !again) window.__game?.sound?.dry?.(); };
addEventListener("keydown", (e) => {
  if (e.code === "Space") fireGun(e.repeat);
  if (!sight.want) { // in the gunner's view only the cannon and the machine gun work, like the buttons there
    if (e.code === "KeyG") fireSmoke(e.repeat);
    if (e.code === "KeyR" && !e.repeat && may("btnMortar")) mortar.hold();
    if (e.code === "KeyQ" && !e.repeat && may("btnSpin")) spin.start();
  }
  if (e.code === "KeyT" && !e.repeat) trophy.arm();
  if (e.code === "KeyZ" && !e.repeat && may("btnSight")) sight.toggle();
  if (e.code === "KeyX" && !e.repeat) sight.toggleThermal();
});
canvas.addEventListener("mousedown", (e) => {
  if (document.pointerLockElement !== canvas) return; // the first click only grabs the mouse
  if (e.button === 0) fireGun();
  if (e.button === 2) mouseMg = true;
});
addEventListener("mouseup", (e) => { if (e.button === 2) mouseMg = false; });
addEventListener("keyup", (e) => { if (e.code === "KeyR") mortar.release(); });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
// iPhone Safari ignores user-scalable=no, so block its pinch and double-tap zoom, long-press menus and text selection by hand
for (const ev of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
document.addEventListener("dblclick", (e) => e.preventDefault(), { passive: false });
document.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("selectstart", (e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); });
// Holding a finger down on iPhone (or tapping and then holding) opens Safari's round text magnifier, even where text can't be
// selected (WebKit bug 231161). Only cancelling the touch itself stops it. The controls use pointer events, which still arrive;
// whatever needs a real click (lobby, menu button, graphics chip) is left alone.
document.addEventListener("touchstart", (e) => { if (e.cancelable && !e.target.closest?.("#lobby, #menuBtn, #perfChip, a, input, label")) e.preventDefault(); }, { passive: false });
let lastTouchEnd = 0;
document.addEventListener("touchend", (e) => { // a second tap within 300 ms would zoom on older iOS
  const now = performance.now();
  if (now - lastTouchEnd < 300 && !(e.target.closest && e.target.closest("button, input, #btns, #joy"))) e.preventDefault();
  lastTouchEnd = now;
}, { passive: false });
document.addEventListener("touchmove", (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false }); // no pinch
// desktop too (Gal): no right-click menu (above), no ctrl+wheel / ctrl +/- zoom, no dragging pictures, no middle-click autoscroll
addEventListener("wheel", (e) => { if (e.ctrlKey || e.metaKey) e.preventDefault(); }, { passive: false });
addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && ["+", "=", "-", "_", "0"].includes(e.key)) e.preventDefault(); });
document.addEventListener("dragstart", (e) => e.preventDefault());
document.addEventListener("mousedown", (e) => { if (e.button === 1) e.preventDefault(); });
const press = (el, down, up) => {
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); el.classList.add("on"); down(); });
  const end = () => { el.classList.remove("on"); up?.(); };
  el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); el.addEventListener("pointerleave", end);
};
// The cannon and machine gun buttons lie where the right thumb aims (Gal 2026-12-28), so a finger that lands on one and then slides
// aims as anywhere else. The first few pixels don't count: a plain press must not nudge the gun.
for (const el of [fireBtn, mgBtn]) el.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "touch" && touch.lookId === null) { touch.lookId = e.pointerId; touch.lx = e.clientX; touch.ly = e.clientY; touch.slop = 8; }
});
press(fireBtn, () => fireGun());
press(mgBtn, () => (touchMg = true), () => (touchMg = false));
press(smokeBtn, () => fireSmoke());
press(document.getElementById("btnSpin"), () => spin.start());
{ // mortar: hold, slide the finger anywhere to move the circle, let go to fire
  const el = document.getElementById("btnMortar"); let id = null, x = 0, y = 0, t0 = 0;
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault(); e.stopPropagation(); mortar.cancel(); // a new press always starts afresh, whatever became of the one before
    id = e.pointerId; x = e.clientX; y = e.clientY; t0 = performance.now(); try { el.setPointerCapture(id); } catch { /* finger already gone */ } el.classList.add("on"); mortar.hold();
  });
  addEventListener("pointermove", (e) => { if (e.pointerId !== id) return; mortar.drag(e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY; });
  const end = (e) => {
    if (e.pointerId !== id) return; id = null; el.classList.remove("on");
    if (e.type === "pointercancel") mortar.cancel();
    else if (performance.now() - t0 < 180) { mortar.cancel(); learn.again("mortar"); } // a mere tap fires nothing: say how it works
    else mortar.release();
  };
  addEventListener("pointerup", end); addEventListener("pointercancel", end); // on the whole page: the release may land off the button
  // the right thumb holds the mortar, so when it is on one of these it is no longer there
  for (const o of [fireBtn, mgBtn, document.getElementById("btnSight")]) o.addEventListener("pointerdown", () => { if (id === null) return; id = null; el.classList.remove("on"); mortar.cancel(); }, true);
}
const aimMark = document.getElementById("aim"), gunStatus = document.getElementById("gunStatus");

const dust = new TrackDust(scene, tank);
const exhaust = new Exhaust(scene, tank);
const marks = new TrackMarks(scene, terrain);
(window.__game = window.__game || {}).calmDust = () => { for (const { ps } of dust.systems) ps.reset(); };
const spill = new PowderSpill(scene, tank);
const driveMarks = new DriveMarks(scene, terrain); // green chevrons ahead of the tracks
const bushes = new Bushes(scene, terrain); // on the low sand heaps, see mounds.js
const airDust = new AirDust(scene, camera, sunDirection().scale(-1), weapons); // floating specks and veils of dust, see airdust.js
const wispCentre = new Vector3(0, 0, 0);
windWisps(scene, wispCentre);

// ---------- the enemy: a giant camel spider (spider.js). ?spider=0 turns it off ----------
const spider = new CamelSpider(scene, terrain, window.__game = window.__game || {});
spider.addShadows(shadowGen);
let camp = new Camp(scene, terrain, shadowGen); // start point: tent + Armored Corps flag, gone once lost in the dust
window.__game.camp = camp;
window.__game.antennas = antennas;
const markers = new Markers(scene, camera, engine, canvas, terrain); window.__game.markers = markers;
// first objective: the firing positions to the right of the compound, where all the old tracks lead (Gal 2026-12-22)
const markRange = () => markers.add("א", (RAMPS[0].x + RAMPS[3].x) / 2, RAMPS[0].z + 8, 40);
let rangeMark = null; // set when the opening gets to driving (intro.js)
let range = window.__game.range = new FiringRange(scene, terrain, window.__game);
let slalom = window.__game.slalom = new Slalom(scene, terrain, window.__game); // on the way to the first ambush
const funnel = window.__game.funnel = new Funnel(scene, terrain, window.__game); // and out on the sand on both sides of it
weapons.targets.push(range, camp);
weapons.targets.push(spider);
// ---------- the tank's other abilities, and the enemies that call for them ----------
const G = window.__game;
const halo = (G.halo = new Halo(scene, tank, camera));
const learn = (G.learn = new Learn(G));
const trophy = (G.trophy = new Trophy(scene, launchers, weapons, G));   // shoots down what is fired at the tank
const slew = (G.slew = new Slew(tank, weapons, G));                      // and the gun, onto whoever fired
const mortar = (G.mortar = new Mortar(scene, tank, terrain, weapons, G));
shadowGen.addShadowCaster(mortar.tube, false);
let brood = null; // made below, once the tank stands in its place
const wreckables = () => [camp.breakables, range.gone ? null : range.breakables].filter(Boolean);
const ram = new Ram(weapons, spider, wreckables, G);
const spin = (G.spin = new Spin(scene, tank, weapons, spider, wreckables, G)); // one fast full turn of the turret, as a blow
weapons.held = () => spin.active || G.hull?.lost;
const focus = (G.focus = new Focus(G, terrain)); // the view closes in a little on far and small targets
G.terrain = terrain;
const sight = (G.sight = new GunSight(scene, camera, tank, G)); // the gunner's view, through the tank's screen
let drilled = false; // a practice scenario from the settings was chosen: enemies are free to come
const supply = (G.supply = new Supply(scene, terrain, G)); // ammunition lying in the desert: packed stacks and abandoned crates
const thief = (G.thief = new Thief(scene, terrain, G)); // a pickup that races the player to it
supply.onSent.push((site) => thief.sent(site)); weapons.targets.push(thief);
const soldiers = (G.soldiers = new Soldiers(scene, terrain, G)); weapons.targets.push(soldiers); // the militia soldiers
const squad = (G.squad = new Squad(scene, terrain, weapons, G)); // their anti-tank teams
const site = (G.site = new Site(scene, terrain, G)); weapons.targets.push(site); G.bushes = bushes; bushes.taken = (u, v) => site.on && site._shut(u, v); // the place of the anti-tank ambush
weapons.ridges = () => site.on;
const hull = (G.hull = new Hull(scene, G)); // what being hit does to the tank
const hitFrom = (G.hitFrom = new HitFrom(scene, terrain)); // a red crescent on the side a hit came from
const ambush = (G.ambush = new Ambush(scene, terrain, site, G)); weapons.targets.push(ambush);
weapons.targets.push(squad); // (it only listens for shells landing)
trophy.addSource(() => squad.rockets, (r) => squad.remove(r));
const soldierDrill = new SoldierDrill(soldiers);
const kit = (G.kit = new Kit(G)), reward = (G.reward = new Reward(G)); // what the tank has been given so far, and how it is given
const cut = (G.cut = new Cutscene()); // scenes played by the game itself
const rpgLesson = (G.rpgLesson = new RpgLesson(scene, G)); // the first rocket fired at the tank, in slow motion
let asleep = false, shiver = 0; // in the opening scene: the gun hangs until the tank has woken up; the powder that shakes off when the engine catches
const openingFilm = opening({
  engine: () => G.sound?.engineStart?.(),
  catch: () => { rock.v -= 0.16; cut.shake = 1; shiver = 1; },
  gun: () => { asleep = false; },
  antennas: () => antennas.release(),
  call: () => G.comms.say("kod_call", { keep: true }),
});
G.opening = (wait, done) => { asleep = true; shiver = 0; state.gunPitch = GUN_LOW; antennas.tie(); G.sound?.engineStop?.(); cut.play(openingFilm, { wait, done: () => { asleep = false; done(); } }); };
let spiders = false; G.holdEnemies = () => !spiders; // by themselves the spiders come only in their practice scenarios; in the story wilds.js brings them, away from its way
const unmarkRange = () => { markers.remove(rangeMark); rangeMark = null; };
// the opening (Gal 2026-12-25): aim, then drive, and only outside the compound the weapon buttons. From there the range's own arrow leads
const intro = (G.intro = new Intro(G, { onDrive: () => { rangeMark ||= markRange(); G.story?.aimed(); }, onArmed: () => { unmarkRange(); mortar.unlocked = true; } }));
G.armed = () => intro.armed;
G.rangeDone = () => {
  if (!drilled) { setTrained(); G.training = false; if (G.everything) G.unlockAll = true; }
  if (!drilled && !range.fired.has("btnMortar")) learn.on("mortar"); if (!drilled && !G.story?.ranged()) supply.first();
};
G.route = new Route(G); // the way from goal to goal, and round it the spiders' desert
const wilds = (G.wilds = new Wilds(G));
const campaign = (G.campaign = new Campaign(G)); // practice, ammunition, then the ambush, and what follows it
G.unlockAll = G.everything = new URLSearchParams(location.search).has("all"); // everything: what the player asked for, unlockAll: what holds right now
if (new URLSearchParams(location.search).get("spider") === "0") spider.game.noSpider = true;

// a point in the world -> where it is on the page (null: behind the camera)
const toScreen = (p) => {
  if (!p) return null;
  const sp = Vector3.Project(p, Matrix.IdentityReadOnly, camera.getTransformationMatrix(), camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()));
  const k = canvasSize(canvas).w / engine.getRenderWidth(); // render pixels to page pixels
  // far shots land past the far clipping plane, so judge "in front of the camera" by direction, not depth
  const fwd = camera.getForwardRay(1).direction;
  return Vector3.Dot(p.subtract(camera.position), fwd) > 0 ? sight.bent({ x: sp.x * k, y: sp.y * k }) : null;
};
const pointer = (G.pointer = new Pointer(camera, toScreen)); // the green arrow: "this one"
const spinLesson = (G.spinLesson = new SpinLesson(G)); // the turret spin, taught when the first small spiders come

// ---------- driving ----------
const MAX_FWD = 16;     // m/s (~58 km/h)
const MAX_REV = 6;
const ACCEL = 5.5;
const BRAKE = 12;
const DRAG = 4;
const TURN_RATE = 0.85; // rad/s at a standstill
const HALF_TRACK = 1.52;
const TURRET_SPEED = 0.9;  // rad/s
const GUN_SPEED = 0.35;

const state = {
  pos: new Vector3(0, 0, 0), heading: 0, speed: 0, turn: 0,
  y: terrain.heightAt(0, 0), pitch: 0, roll: 0, lean: 0,
  turretYaw: 0, gunPitch: 0,
};

const SINK = 0.07;
function wrapAngle(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
function approach(v, target, rate) { return v < target ? Math.min(target, v + rate) : Math.max(target, v - rate); }

scene.onBeforeRenderObservable.add(() => {
  const real = G.realDt = window.__game?.fixedDt || Math.max(1e-3, Math.min(engine.getDeltaTime() / 1000, 1 / 20));
  rpgLesson.update(real); reward.update(real); const dt = real * pace.world;

  // throttle and steering
  const still = hull.lost || G.story?.dark || intro.aiming || rpgLesson.on; // (nor before the turret check is done: Gal 2027-01-01) nobody drives in the dark, while a stage is being set up
  const throttle = still ? 0 : Scalar.Clamp((down("KeyW", "ArrowUp") ? 1 : 0) - (down("KeyS", "ArrowDown") ? 1 : 0) + touch.throttle, -1, 1);
  const drive = hull.drive, steer = still ? 0 : Scalar.Clamp((down("KeyA", "ArrowLeft") ? 1 : 0) - (down("KeyD", "ArrowRight") ? 1 : 0) + touch.steer + (touch.updateTilt?.(dt) ?? 0), -1, 1);
  const prevSpeed = state.speed;
  const top = MAX_FWD * drive * uphill(-state.pitch), topRev = MAX_REV * Math.max(drive, 0.5) * uphill(state.pitch); // slower on a climb; speed carries it part of the way
  if (throttle > 0) state.speed = state.speed < 0 ? approach(state.speed, 0, BRAKE * dt) : approach(state.speed, top * throttle, (state.speed > top ? BRAKE * 0.6 : ACCEL) * dt);
  else if (throttle < 0) state.speed = state.speed > 0 ? approach(state.speed, 0, BRAKE * dt) : approach(state.speed, topRev * throttle, ACCEL * 0.7 * dt);
  else state.speed = approach(state.speed, 0, DRAG * dt);
  // turning is slower at high speed; steering reverses naturally when backing up like a real tank's hull
  const turnTarget = steer * TURN_RATE * (1 - 0.45 * Math.min(1, Math.abs(state.speed) / MAX_FWD));
  state.turn = approach(state.turn, turnTarget * (0.4 + 0.6 * drive) + hull.pull * 0.05 * Math.min(1, Math.abs(state.speed) / 3), 2.5 * dt); // a broken track pulls to its side
  state.heading += state.turn * dt;
  view.yaw += state.turn * dt; // the view turns with the hull; the mouse adds to it

  const fwd = new Vector3(Math.sin(state.heading), 0, Math.cos(state.heading));
  const right = new Vector3(-fwd.z, 0, fwd.x); // points to the tank's right (-X local)
  { // over any bank or heap (climb.js): on a slope part of the way goes into height, and leaning too far sideways it slides down
    const step = fwd.scale(state.speed * Math.cos(state.pitch) * dt).addInPlace(right.scale(sideslip(state.roll) * dt));
    const was = { x: state.pos.x, z: state.pos.z }; state.pos.addInPlace(step);
    { const lose = camp.bump(state) + range.bump(state) + thief.bump(state) + soldiers.bump(state) + site.bump(state); if (lose) state.speed *= 1 - Math.min(1, lose); }
    const solid = () => camp.blocks(state) || supply.blocks(state) || site.blocks(state);
    if (solid()) { // the tower (standing or wrecked) and piles of ammunition are solid; backing away out of it always works
      state.pos.subtractInPlace(step);
      if (solid()) state.pos.addInPlace(step); else state.speed = 0;
    } // runs things down (Gal 2026-12-22)
    stopAtBerm(state, was, dt); range.barriers.stop(state); range.gate.stop(state); slalom.stop(state, dt); funnel.stop(state, dt); // the concrete: between the ramps and the targets, and on the way to the ambush
  }

  const slip = site.trap(state, dt, throttle, drive); if (slip) state.turn *= Math.exp(-dt * 12); // nose down in an anti-tank ditch: the tracks turn and it stays where it is

  // sit on the sand
  const lie = restOn((x, z) => terrain.heightAt(x, z), state.pos.x, state.pos.z, state.heading);
  const ease = (err, more) => err * (1 - Math.exp(-dt * (8 + more * Math.max(0, Math.abs(err) - 0.05)))); // soft over ripples, quick where the ground really rises, or it would drive through it
  state.y += ease(lie.y - state.y, 60);
  const bite = (state.pitch - lie.pitch) * Math.sign(state.speed); // the leading end is still lower than the bank in front of it: it ploughs in, and that costs speed
  if (bite > 0.05) state.speed *= Math.exp(-dt * 14 * (bite - 0.05));
  state.pitch += ease(lie.pitch - state.pitch, (state.pitch - lie.pitch) * state.speed > 0 ? 30 : 0); // the leading end goes up at once, but it tips over a crest with all its weight
  state.roll += ease(lie.roll - state.roll, 10);
  // body rocks back when speeding up and dips when braking
  const acc = (state.speed - prevSpeed) / Math.max(dt, 1e-4);
  state.lean += (Scalar.Clamp(-acc * 0.006, -0.04, 0.04) - state.lean) * (1 - Math.exp(-dt * 4));

  // 65 tonnes on fine powder: the tracks sink in a few centimetres
  tank.root.position.set(state.pos.x, state.y - SINK, state.pos.z);
  { // the hull lurches along the gun when it fires (see Weapons: wind-up, then recoil)
    const g = weapons._gunDir(), l = Math.hypot(g.x, g.z) || 1;
    tank.root.position.x += (g.x / l) * weapons.hull.x; tank.root.position.z += (g.z / l) * weapons.hull.x;
  }
  tank.root.rotationQuaternion = Quaternion.RotationYawPitchRoll(state.heading, state.pitch + state.lean + rock.x * Math.cos(state.turretYaw), state.roll - rock.x * Math.sin(state.turretYaw));

  // wheels and tracks
  const vL = state.speed + slip * 3 - state.turn * HALF_TRACK; // left track is on the inside of a left turn
  const vR = state.speed + slip * 3 + state.turn * HALF_TRACK;
  tank.animate(vL * dt, vR * dt);
  shiver = Math.max(0, shiver - dt * 0.7); if (shiver > 0.02) rock.v += Math.sin(shiver * 90) * shiver * dt * 1.6;
  dust.update(vL + shiver * 7, vR + shiver * 7);
  exhaust.update(state.speed, Math.max(Math.abs(throttle), Math.abs(state.turn) > 0.05 ? 0.5 : 0));
  spill.update(vL + shiver * 26, vR + shiver * 26, state.turn);
  tank.root.computeWorldMatrix(true);
  marks.update(tank, state.heading, state.turn, dt);
  driveMarks.update(dt, state, sight.inside || rpgLesson.film ? 0 : vL, sight.inside || rpgLesson.film ? 0 : vR); // not on the gunner's screen
  driveMarks.mesh.isVisible = !rpgLesson.film;

  if (slew.on) refreshGun(); // it measures from where the gun is now
  if (!rpgLesson.holdsGun) slew.update(dt, state, view, hull.turretRate * (brood?.turretDrag ?? 1), mortar.aiming || spin.active);
  // turret follows where the camera looks, at a real turret's speed
  const wantYaw = wrapAngle(view.yaw - state.heading);
  const aimed = wrapAngle(state.turretYaw - spin.angle); // where it is aimed, leaving out a spin in progress: that is added on top
  const diff = window.__game?.freezeTurret || hull.lost ? 0 : wrapAngle(wantYaw - aimed);
  // a rocket hit slows the turret for a while, and small spiders clinging to it make it heavy
  const turretSpeed = Math.max(TURRET_SPEED, slew.speed) * hull.turretRate * (brood?.turretDrag ?? 1);
  spin.advance(dt);
  state.turretYaw = wrapAngle(aimed + Scalar.Clamp(diff, -turretSpeed * dt, turretSpeed * dt) + spin.angle);
  // the gun is stabilised: it holds its aim in the world while the hull pitches and rolls under it
  const hullTilt = state.pitch * Math.cos(state.turretYaw) - state.roll * Math.sin(state.turretYaw);
  const wantGun = Scalar.Clamp(view.elev + hullTilt, GUN_LOW, GUN_HIGH);
  view.lo = GUN_LOW - hullTilt; view.hi = GUN_HIGH - hullTilt;
  view.held += (wantGun - hullTilt - view.elev - view.held) * (1 - Math.exp(-dt * 6)); // the hull tips past what the gun can make up for: the camera eases after the gun
  state.gunPitch = approach(state.gunPitch, asleep ? GUN_LOW : wantGun, (cut.on ? 0.18 : GUN_SPEED) * (slew.on ? 4 : 2) * dt);
  const prevTurret = tank.turretYaw;
  const gunPose = state.gunPitch * (1 - spin.level); // level while it spins
  tank.setAim(state.turretYaw, gunPose);

  // chains, flaps and antennas swing with what the tank does
  const sideAcc = state.speed * state.turn;
  const turning = dt > 0 ? Scalar.Clamp(wrapAngle(state.turretYaw - prevTurret) / dt, -3, 3) : 0;
  chains.update(dt, acc, sideAcc, turning, state.turretYaw);
  flaps.update(dt, state.speed, acc);
  if (Q.frame % Q.detailEvery === 0) antennas.update(dt * Q.detailEvery, Scalar.Clamp(acc, -8, 8), sideAcc); // rebuilt less often on slower levels

  // the gunner's view: steps outside by itself for what cannot be seen from in there
  const lobby = document.body.classList.contains("lobby");
  if (lobby && sight.on) sight.toggle(false);
  sight.update(reward.on ? real : dt, lobby || mortar.aiming || spin.active || spider.mode === "grab");

  // follow camera
  const target = new Vector3(state.pos.x, state.y + 2.6, state.pos.z);
  const lift = LIFT + (0.42 - LIFT) * mortar.view; // aiming the mortar: a little higher and further back, so circle and arc are seen
  const back = new Vector3(-Math.sin(view.yaw) * Math.cos(lift), Math.sin(lift), -Math.cos(view.yaw) * Math.cos(lift));
  const camPos = target.add(back.scale(view.dist + 7 * mortar.view));
  const aside = new Vector3(-Math.cos(view.yaw), 0, Math.sin(view.yaw)).scale(4 * mortar.view); // and to the right of the tank: seen from straight behind, the arc is only a line
  camPos.addInPlace(aside); target.addInPlace(aside);
  camPos.y = Math.max(camPos.y, terrain.heightAt(camPos.x, camPos.z) + 0.8);
  const eye = camPos.clone(); // before the shake: the shake turns the picture too
  if (weapons.shake > 0) camPos.addInPlace(new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).scale(weapons.shake * 0.6));
  camera.position.copyFrom(camPos);
  // Near a far or small target the view closes in a little (focus.js). It closes in on the sight, not on the middle of
  // the picture: the camera tips just enough that the sight stays where it was on the screen.
  // The camera looks where the gun is aimed, tipped down by a fixed angle, so the sight keeps its place on the screen and
  // the tank stays below it. While the mortar is aimed the circle leads, not the gun: then the view stays level.
  // On a steep climb the gun points at the sky whatever the player does: from outside the camera goes only part of the way with it, or the tank would drop out of the picture.
  const held = sight.on ? view.held : Scalar.Clamp(view.held, -HELD_MAX, HELD_MAX), elev = view.elev + held, gunY = state.y + 2.2, reach = view.dist + 7 * mortar.view;
  const look = -Math.atan2(reach * Math.sin(lift), reach * Math.cos(lift) + 4) + (elev - AIM_REST) * (1 - mortar.view);
  const ahead = eye.add(new Vector3(Math.sin(view.yaw), Math.tan(look), Math.cos(view.yaw)).scale(16));
  focus.update(dt, state.pos, gunY, { yaw: view.yaw, elev }, state.speed, sight.on || mortar.aiming || spin.active || lobby);
  if (focus.z > 0.001) {
    const flat = Math.hypot(ahead.x - camPos.x, ahead.z - camPos.z), axis = Math.atan2(ahead.y - camPos.y, flat);
    const sight = Math.atan2(gunY + focus.dist * Math.tan(elev) - camPos.y, focus.dist + view.dist * Math.cos(lift));
    const tip = sight - Math.atan(Math.tan(sight - axis) / focus.mag);
    ahead.y = camPos.y + flat * Math.tan(tip);
  }
  sight.place(camera.position, ahead, target.set(state.pos.x, gunY, state.pos.z), view.yaw, elev);
  camera.fov = 2 * Math.atan(Math.tan(FOV / 2) / (focus.mag * sight.mag));
  cut.update(dt); cut.place(camera, ahead, state); rpgLesson.place(camera, ahead);
  camera.setTarget(ahead);

  hitFrom.update(dt, state, view.yaw, sight.inside, camera);
  halo.update(dt, sight.inside || cut.on || rpgLesson.film); // finds the tank for the player when smoke or dust hides it

  // keep the ground under the tank
  terrain.update(state.pos.x, state.pos.z); bushes.update(state.pos.x, state.pos.z);
  // the sky dome follows the camera by itself (infiniteDistance). Also copying the camera position here moved it twice as far,
  // so ~350 m from the start the camera left the dome and its far side showed as a solid half-sphere on the horizon.
  wispCentre.set(state.pos.x - 20, state.y - 0.3, state.pos.z - 8); // upwind of the tank


  dusty.update(dt, state.speed);

  // weapons and the rocking they cause
  for (let i = 0, n = Math.ceil(dt / 0.01); i < n; i++) { rock.v += (-rock.x * 60 - rock.v * 7) * dt / n; rock.x += rock.v * dt / n; }
  weapons.update(dt, (down("KeyF") || mouseMg || touchMg) && !spin.active && intro.armed && may("btnMg") && !hull.lost);
  if (brood) wilds.update(dt); spider.update(dt, tank, state, view, rock);
  hull.update(dt); jam.update(dt, lobby); campaign.update(dt); squad.update(dt, state, rock, view); trophy.update(dt);
  if (spin.step) refreshGun(); // the blow lands where the barrel is now, not a frame ago
  spin.update(dt); ram.update(dt); brood?.update(dt); learn.update(dt);
  kit.update();
  spinLesson.update(dt);
  G.story?.update(dt); intro.update(dt, state, view);
  camp.update(dt, state.pos);
  range.update(dt, state.pos); slalom.update(); funnel.update(state);
  supply.update(dt, state.pos); thief.update(dt, state.pos); soldierDrill.update(dt); ambush.update(dt * pace.foe); soldiers.update(dt * pace.foe); site.update(dt);
  markers.update(state.pos);
  pointer.update(dt);
  // two reticles: where the gun points now, and where it is ordered to point (where you are looking)
  refreshGun();
  const hit = weapons.predictImpact();
  tank.setAim(wantYaw, wantGun); refreshGun();
  const want = weapons.predictImpact();
  tank.setAim(state.turretYaw, gunPose); refreshGun();
  foe.update(dt, hit, mortar.aiming || spin.active || lobby || rpgLesson.film);
  miniMap.update(dt, view.yaw, lobby || sight.on, !intro.armed); // not on the gunner's screen: only the sight and the fire buttons there (Gal 2026-12-27)
  mortar.update(dt, want, wantYaw, wantGun, toScreen);
  const w = weapons;
  hud.update({
    smoke: kit.has("smoke"), view: toScreen(want), gun: toScreen(hit), weapons: w, mortar, trophy, spin,
    threat: trophy.threat === null ? null : wrapAngle(view.yaw - trophy.threat), slowed: turretSpeed < TURRET_SPEED * 0.95,
    inside: sight.inside, hull, range: want && !want.far ? Math.round(Vector3.Distance(want, tank.root.position)) : 0,
    hullRel: wrapAngle(view.yaw - state.heading), turretRel: wrapAngle(view.yaw - state.heading - state.turretYaw),
    // where each sight points in the world, for the sweep blur: the view (where you look), the gun (where it points)
    aimAngles: { view: { yaw: view.yaw, pitch: view.elev * 2 }, gun: { yaw: state.heading + state.turretYaw, pitch: state.gunPitch } },
  });
});

const hud = new Hud();
const miniMap = (G.miniMap = new MiniMap(G)); markers.map = miniMap; // the ground from above, top left
const jam = (G.jam = new Jam(scene, camera, G)); // the picture breaks up when a sniper hits
{ const b = document.getElementById("trophyAlert"); b.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); trophy.arm(); }); }
// recompute the turret and gun matrices now (the parents first), so a trial aim can be measured
const gunChain = []; for (let n = tank.gun; n && n !== tank.root; n = n.parent) gunChain.unshift(n);
function refreshGun() { for (const n of gunChain) n.computeWorldMatrix(true); }
const loading = document.getElementById("loading");
loading.style.opacity = 0;
setTimeout(() => loading.remove(), 700);
canvas.focus();

engine.runRenderLoop(() => scene.render());
addEventListener("resize", () => engine.resize());
window.__game = Object.assign(spider.game, { chains, scene, tank, state, terrain, view, keys, touch, freezeTurret: false, quality, BJS: { Ray, Vector3 }, weapons, spider,
  hitMark: (big) => hud.hitMark(big) }); // small white X on the sight when a shot hits
tank.root.computeWorldMatrix(true);
brood = G.brood = new Brood(scene, terrain, tank, weapons, G);
shadowGen.addShadowCaster(brood.mesh, false);
weapons.targets.push(brood);
const foe = (G.foe = new Foe(scene, camera, G)); // a faint red outline round the enemy the gun points at
tank.join(); // everything that looks for parts of the tank by name is made by now
castSimply(shadowGen, tank, halo.shape);
settleMaterials(scene, quality);
prepare(scene);
if (new URLSearchParams(location.search).get("brood") === "0") Object.defineProperty(brood, "wait", { get: () => null, set() {} });
// ---------- where a game begins: the first time in the compound, with the lessons; after that at the way out of the range ----------
const CHECKPOINT = [-95, 51, -Math.PI / 2]; // x, z, heading: on the track beside the firing ramps, which leads on to the ambush (story.js)
let begun = false; // something has been played since the page opened
const park = ([x, z, yaw]) => {
  state.pos.set(x, 0, z); state.heading = view.yaw = yaw; state.speed = state.turn = state.turretYaw = 0; state.y = terrain.heightAt(x, z);
  view.elev = AIM_REST; view.held = 0;
};
// nothing left of whatever was going on, and the tank as it came
const wipe = () => {
  cut.stop(); rpgLesson.stop(); asleep = false;
  G.story.clear();
  slew.stop(); sight.toggle(false); supply.clear(); thief.remove(); squad.clear(); ambush.clear(); hull.reset(); hitFrom.clear(); jam.clear(); miniMap.clear(); soldierDrill.stop();
  weapons.rearm(); mortar.cancel(); mortar.reload = 0; mortar.bombs = START.mortar; brood.list.length = 0; brood.wait = null;
  for (const L of trophy.launchers) L.charges = 3;
  spider.setVisible(false); spider.mode = "wait"; spider.wait = 60; G.route.reset(); wilds.reset();
};
const newRange = () => { // set up afresh, every target standing
  if (!range.gone) range.dispose(); restoreRamps();
  range = G.range = new FiringRange(scene, terrain, G); weapons.targets.unshift(range);
};
const newGame = () => { wipe(); learn.clear(); campaign.reset(); spiders = drilled = false; begun = true; };
// out of the range, everything cleared away: where the story's later stages begin (story.js)
const fresh = () => {
  newGame(); G.training = false; G.unlockAll = G.everything; // (a practice scenario has everything)
  intro.skip(); drilled = true; range.end(); drilled = false; // the range stands there, but teaches nothing
  park(CHECKPOINT);
};
const story = (G.story = new Story(G, { fresh }));
// past the end of the story so far: ammunition, an ambush, and on it goes (campaign.js)
const mission = () => { fresh(); story.stage = story.saved; kit.from(story.saved); supply.first("תחמושת בשטח. נוע לסימון", true); };
// the practice from its first step: aiming, driving, the range
G.train = (film) => { // film: with the opening scene first
  if (begun) { // the compound and the range may be wrecked, or gone in the dust
    newRange();
    camp.dispose(); restoreBerms(); weapons.targets.splice(weapons.targets.indexOf(camp), 1);
    camp = G.camp = new Camp(scene, terrain, shadowGen); weapons.targets.push(camp);
  }
  newGame(); G.training = true; G.unlockAll = false; mortar.unlocked = false;
  unmarkRange(); pointer.aim(null); intro.restart(); miniMap.restart(); park([0, 0, 0]); story.begin(1, film === true);
};
// "המשך": carries on with a game already going, or from the stage the player has reached. Whoever only went back to the practice goes on from there too
const stages = (n) => { if (n === 1) G.train(true); else if (n > LAST) mission(); else story.begin(n); begun = true; };
G.enter = () => { if (!begun || drilled || (G.training && story.saved > 1)) stages(story.saved); begun = true; };
G.playStage = stages;
G.restart = () => { story.forget(); G.train(true); begun = true; }; // "התחל", and "התחל מההתחלה" once the player has confirmed it
// Practice (Settings): straight into one situation, out in the open
G.practice = (kind) => {
  wipe(); begun = true; G.training = false; // wipe: a quiet minute for the drill, then the desert goes back to normal
  G.unlockAll = kind !== "range"; if (kind === "range") kit.from(1); intro.skip(); drilled = kind !== "range"; campaign.off = drilled; campaign.later = 0; spiders = ["spider", "ambush", "brood"].includes(kind); if (drilled) supply.sent = 1; // a drill skips the first drop, but running low still brings more
  if (drilled) range.end(); // straight to the enemy: no tutorial
  if (kind === "range") { newRange(); story.on = true; story.stage = 1; reward.ready("thermal"); }
  park(kind === "range" ? [FIRST_RAMP.x, 50, 0] : [70, 120, 0.3]);
  if (kind === "spider") { spider._spawn(state.pos, view.yaw, 75); spider.count = 2; spider.aggro = true; spider._go("hunt"); }
  if (kind === "ambush") { spider.count = 2; spider.wait = 2; } // the third one always comes up out of the sand
  if (kind === "brood") brood.wait = 1.5;
  if (kind === "soldiers") { soldierDrill.start(state.pos, view.yaw); spider.wait = 100000; } // only the soldiers, for as long as the player likes
  if (kind === "squad") { squad.count = 0; squad.next(); squad.wait = 0.5; squad.drill = true; spider.wait = 100000; } // one team after another
  if (kind === "atambush") { ambush.level = 0; ambush.next(0.3); campaign.off = false; campaign.stage = "ambush"; } // and then the game goes on from there
  if (kind === "thief") { thief.without = 9; supply._call("drop", 110, "תחמושת בשטח. נוע לסימון", 2); }
};
initSound(window.__game);
// the sounds are fetched once everything that is seen is here, so they are ready for the first touch or soon after
Promise.allSettled([range.ready, soldiers.ready, supply.ready, thief.ready, site.ready]).then(() => { fetchAhead(SOUND_FILES); fetchAhead(VOICES); }); // side by side: the first line is spoken as soon as the game starts
initRadio(window.__game);
initHaptics(window.__game);
window.__game.canvas = canvas;
window.__game.lobby = setupLobby(window.__game, { quality, touch });
