import { ICONS } from "./icons.js";
// Phone play: held sideways in both hands like a handheld game console.
//   - Held upright, the game asks the player to turn the phone sideways.
//   - Steering: turn the phone like a steering wheel (gyro). The left thumb works gas and reverse,
//     the right thumb looks and aims, and the fire buttons sit under the right thumb.
//   - Tilt can be switched off; then the left thumb steers too.
// Notes from research: iPhone (Safari) only gives motion data after the player taps a button and
// allows it (DeviceOrientationEvent.requestPermission). Android lets a page lock the screen sideways
// only in full screen; iPhone can't lock it, so there we just ask. Tilt steering feels best with a
// small dead zone in the middle, a soft curve so small turns are fine, and an easy way to re-centre.

const DEAD = 4;   // degrees of wheel turn that do nothing (hands are never perfectly still)
const FULL = 28;  // degrees of wheel turn for full steering lock
const CURVE = 1.35;

export function setupMobile(touch) {
  const body = document.body;
  const ui = document.createElement("div");
  ui.innerHTML = `
    <div id="rotate"><div class="phone"></div><p>Turn your phone sideways</p></div>
    <div id="start">
      <h2>Hold the phone sideways, in both hands</h2>
      <p>Turn it like a steering wheel to steer.<br>Left thumb: gas and reverse · Right thumb: look, aim and fire</p>
      <button id="startTilt">Start</button>
      <button id="startThumb" class="plain">Steer with my thumb instead</button>
    </div>
    <div id="tiltBar"><i></i></div>
    <div id="tiltCtl"><button id="tiltToggle" title="Tilt steering on / off" aria-label="Tilt steering on / off"></button><button id="tiltCenter" title="Re-centre steering" aria-label="Re-centre steering"></button></div>
    <div id="toast"></div>`;
  body.append(...ui.children);
  const $ = (id) => document.getElementById(id);
  const bar = $("tiltBar").firstElementChild, toast = $("toast");

  const tilt = { on: false, live: false, neutral: null, raw: 0, value: 0, lastEvent: 0 };
  touch.tilt = tilt;

  const say = (text) => {
    toast.textContent = text; toast.style.opacity = 1;
    clearTimeout(say.t); say.t = setTimeout(() => (toast.style.opacity = 0), 3500);
  };

  // wheel angle from the phone's orientation: which way "up" points across the screen
  const onOrient = (e) => {
    if (e.beta == null || e.gamma == null) return;
    const b = (e.beta * Math.PI) / 180, g = (e.gamma * Math.PI) / 180;
    const ux = -Math.cos(b) * Math.sin(g), uy = Math.sin(b); // world-up in the phone's own axes
    const a = (((screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI) / 180);
    const sx = ux * Math.cos(a) - uy * Math.sin(a), sy = ux * Math.sin(a) + uy * Math.cos(a); // ...across the screen (angle 90 = top of phone to the left)
    if (Math.hypot(sx, sy) < 0.15) return; // phone lying flat: no clear wheel angle, keep the last one
    const angle = (Math.atan2(sx, sy) * 180) / Math.PI;
    if (tilt.neutral === null) tilt.neutral = angle;
    let d = angle - tilt.neutral;
    if (d > 180) d -= 360; if (d < -180) d += 360;
    tilt.raw = d;
    tilt.live = true; tilt.lastEvent = performance.now();
  };

  // every frame: dead zone, soft curve, light smoothing
  touch.updateTilt = (dt) => {
    if (!tilt.on || !tilt.live) { tilt.value = 0; bar.style.transform = "translateX(0)"; return 0; }
    const m = Math.max(0, Math.min(1, (Math.abs(tilt.raw) - DEAD) / (FULL - DEAD)));
    const target = Math.sign(tilt.raw) * Math.pow(m, CURVE); // clockwise turn = negative angle = steer right
    tilt.value += (target - tilt.value) * Math.min(1, dt / 0.06);
    bar.style.transform = `translateX(${-tilt.value * 60}px)`;
    return tilt.value;
  };

  const setOn = (on) => {
    tilt.on = on;
    body.classList.toggle("tilt", on);
    $("tiltToggle").classList.toggle("off", !on);
    const help = $("touchHelp");
    if (help) help.textContent = on ? "Tilt: steer · Left thumb: gas / reverse · Right thumb: look · Buttons: fire"
      : "Left thumb: drive · Right thumb: look and aim · Buttons: fire";
  };

  const enableTilt = async () => {
    clearTimeout(enableTilt.t);
    enableTilt.t = setTimeout(() => { // nothing arrived: fall back to the thumb
      if (!tilt.live) { say("This phone or page doesn't share tilt, so you steer with your left thumb"); setOn(false); }
    }, 4000);
    try {
      if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
        const r = await DeviceOrientationEvent.requestPermission();
        if (r !== "granted") { clearTimeout(enableTilt.t); say("Tilt wasn't allowed, so you steer with your left thumb"); setOn(false); return; }
      }
    } catch { /* not allowed here (e.g. inside another page): fall back below */ }
    addEventListener("deviceorientation", onOrient);
    tilt.neutral = null; setOn(true);
  };

  const goFullscreen = async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen({ navigationUI: "hide" });
      await screen.orientation?.lock?.("landscape");
    } catch { /* iPhone, or inside another page: the "turn your phone" notice does the job */ }
  };

  const start = async (withTilt) => {
    $("start").style.display = "none";
    body.classList.add("started");
    // ask for motion access first, while the tap still counts (iPhone needs that); full screen is Android only
    if (withTilt) enableTilt(); else setOn(false);
    goFullscreen();
  };
  $("startTilt").addEventListener("click", () => start(true));
  $("startThumb").addEventListener("click", () => start(false));
  $("tiltToggle").innerHTML = ICONS.tilt; $("tiltCenter").innerHTML = ICONS.recentre;
  $("tiltToggle").addEventListener("click", (e) => { e.stopPropagation(); if (tilt.on) setOn(false); else enableTilt(); });
  $("tiltCenter").addEventListener("click", (e) => { e.stopPropagation(); tilt.neutral = null; say("Steering re-centred"); });
  for (const id of ["tiltToggle", "tiltCenter"]) $(id).addEventListener("pointerdown", (e) => e.stopPropagation());

  // turning the phone round resets the centre
  screen.orientation?.addEventListener?.("change", () => (tilt.neutral = null));
  addEventListener("orientationchange", () => (tilt.neutral = null));
  return tilt;
}
