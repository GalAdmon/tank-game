import engineRecUrl from "./assets/tank-engine.mp3?url";
import cannonRecUrl from "./assets/cannon-shot.mp3?url"; // Gal's Epidemic Sound cannon shot
import startRecUrl from "./assets/engine-start.mp3?url"; // Gal's Epidemic Sound engine start
// PROTOTYPE ONLY (Gal 19.12): cut from YouTube videos under the standard YouTube licence. Must be licensed or
// replaced before the game is shared. Listed in src/credits.js and the project journal.
import reloadRecUrl from "./assets/cannon-reload.mp3?url";
import mgRecUrl from "./assets/mg-shot.mp3?url";
import tracksRecUrl from "./assets/tank-tracks.mp3?url";
import turretRecUrl from "./assets/tank-turret.mp3?url";
import bendRecUrl from "./assets/tower-bend.mp3?url"; // Gal's freesound "Bending Metal" (NachtmahrTV, CC0): steel structure collapsing
import sandRecUrl from "./assets/sand-hit.mp3?url"; // Gal's Pixabay "sand walk" (freesound_community): small things hitting the sand
import metalRecUrl from "./assets/metal-hit.mp3?url"; // Gal's Pixabay "bullet metal impact" (dragon-studio): MG rounds ringing off a range target
import chainRecUrl from "./assets/tank-chains.mp3?url"; // Gal's heavy chain rattle (freesound, lepainmaudit), trimmed and evened out
import spiderDeathUrl from "./assets/spider-death.mp3?url"; // Gal's Pixabay spider death (Yodguard)
import spiderHurtUrl from "./assets/spider-hurt.mp3?url"; // Gal's Pixabay giant insect monster (Yodguard), when hit
import spiderBiteUrl from "./assets/spider-bite.mp3?url"; // Gal's Pixabay swing whoosh metal hit (floraphonic), spider striking the tank
// Abilities (23.12): from the SFX Kit by Wyzowl (CC0), trimmed
import ramRecUrl from "./assets/ram-hit.mp3?url";
import thumpRecUrl from "./assets/mortar-thump.mp3?url";
import mortar1Url from "./assets/mortar-shot-1.mp3?url"; // Gal's Pixabay mortar shots (24.12): four real shots from one recording
import mortar2Url from "./assets/mortar-shot-2.mp3?url";
import mortar3Url from "./assets/mortar-shot-3.mp3?url";
import mortar4Url from "./assets/mortar-shot-4.mp3?url";
import boomRecUrl from "./assets/trophy-boom.mp3?url";
import latchRecUrl from "./assets/mortar-latch.mp3?url";
import launcherRecUrl from "./assets/launcher-turn.mp3?url";
import swingRecUrl from "./assets/barrel-swing.mp3?url";
import punchRecUrl from "./assets/barrel-punch.mp3?url"; // Gal's Pixabay punch (Universfield, 24.12): the barrel hitting flesh
import spinRecUrl from "./assets/spin-whoosh.mp3?url"; // turret spin: rush of air
import whirrRecUrl from "./assets/spin-whirr.mp3?url"; // turret spin: whirring up and down
import lockRecUrl from "./assets/lock-buzz.mp3?url"; // two short low buzzes: something has locked on
// Target range (24.12): Freesound recordings (all CC0, see credits.js) and earshot sounds by Leon Lin (MIT, made from CC0 recordings), trimmed
import pierceRecUrl from "./assets/armor-pierce.mp3?url"; // shell going into an APC
import ringRecUrl from "./assets/armor-ring.mp3?url"; // the whole hull ringing after it
import carHitUrl from "./assets/car-hit.mp3?url"; // tin caving in
import scrapRecUrl from "./assets/scrap-drop.mp3?url"; // a door or bonnet coming down
import glassRecUrl from "./assets/car-glass.mp3?url";
import ricFarUrl from "./assets/ricochet-far.mp3?url"; // real ricochets, whining away
import ricNearUrl from "./assets/ricochet-near.mp3?url";
import hoodRecUrl from "./assets/hood-hit.mp3?url"; // a knock on a car bonnet
import netRecUrl from "./assets/net-tear.mp3?url";
import cardHitUrl from "./assets/cardboard-hit.mp3?url";
import cardTearUrl from "./assets/cardboard-tear.mp3?url";
// 24.12, filling the gaps: from earshot by Leon Lin (MIT, made from CC0 recordings) and the SFX Kit by Wyzowl (CC0)
import windupRecUrl from "./assets/gun-windup.mp3?url";
import dryRecUrl from "./assets/dry-click.mp3?url";
import rackRecUrl from "./assets/rack-refill.mp3?url";
import breechRecUrl from "./assets/breech-shut.mp3?url";
import sizzleRecUrl from "./assets/barrel-sizzle.mp3?url";
import boltRecUrl from "./assets/bolt-click.mp3?url";
import blastRecUrl from "./assets/mortar-blast.mp3?url"; // Gal's Pixabay explosion (Universfield, 24.12)
import fallRecUrl from "./assets/mortar-fall.mp3?url"; // Gal's Pixabay incoming mortar (24.12)
import burnRecUrl from "./assets/smoke-burn.mp3?url";
import woodRecUrl from "./assets/wood-snap.mp3?url";
import canvasRecUrl from "./assets/canvas-tear.mp3?url";
import clangRecUrl from "./assets/pole-clang.mp3?url";
import quakeRecUrl from "./assets/sand-quake.mp3?url";
import lobbySongUrl from "./assets/lobby-song.mp3?url"; // Gal's song, through audio-tools/radio-song.sh. A file of its own, so the game itself loads no slower
import menuRecUrl from "./assets/menu-click.mp3?url";
import rewardUrl from "./assets/reward.mp3?url"; // a new tool is given (reward.js): it turns in, lands and is named
import rewardGoUrl from "./assets/reward-go.mp3?url";
import rewardSetUrl from "./assets/reward-set.mp3?url";
import ammoBoxUrl from "./assets/ammo-box.mp3?url"; // a full steel ammunition box set down
import ammoRattleUrl from "./assets/ammo-rattle.mp3?url"; // rounds rattling in their box
// The ammunition thief's pickup (25.12): Freesound recordings, all CC0, trimmed. The first two are a real Hilux
import pickupEngineUrl from "./assets/pickup-engine.mp3?url";
import pickupRoadUrl from "./assets/pickup-road.mp3?url";
import rpgShotUrl from "./assets/rpg-shot.mp3?url"; // a real RPG launcher
import rpgRushUrl from "./assets/rpg-rush.mp3?url"; // the rocket motor
// The anti-tank ambush (27.12): Freesound, all CC0
import sniperShotUrl from "./assets/sniper-shot.mp3?url";
import sideChargeUrl from "./assets/side-charge.mp3?url"; // the charge at the roadside, with the debris coming down
import wallFallUrl from "./assets/wall-fall.mp3?url";
import tankLostUrl from "./assets/tank-lost.mp3?url";
import pickupEscapeUrl from "./assets/pickup-escape.mp3?url"; // flooring it
import pickupSkidUrl from "./assets/pickup-skid.mp3?url";
import fuelBlastUrl from "./assets/fuel-blast.mp3?url"; // the fuel going up
import spiderRecUrl from "./assets/spider-attack.mp3?url"; // Gal's Pixabay spider attack (Yodguard)
import { sound } from "./files.js";

// in the order they are likely to be needed
export const SOUND_FILES = [startRecUrl, engineRecUrl, tracksRecUrl, cannonRecUrl, turretRecUrl, mgRecUrl, reloadRecUrl, bendRecUrl, sandRecUrl, metalRecUrl, chainRecUrl, spiderDeathUrl, spiderHurtUrl, spiderBiteUrl, ramRecUrl, thumpRecUrl, mortar1Url, mortar2Url, mortar3Url, mortar4Url, boomRecUrl, latchRecUrl, launcherRecUrl, swingRecUrl, punchRecUrl, spinRecUrl, whirrRecUrl, lockRecUrl, pierceRecUrl, ringRecUrl, carHitUrl, scrapRecUrl, glassRecUrl, ricFarUrl, ricNearUrl, hoodRecUrl, netRecUrl, cardHitUrl, cardTearUrl, windupRecUrl, dryRecUrl, rackRecUrl, breechRecUrl, sizzleRecUrl, boltRecUrl, blastRecUrl, fallRecUrl, burnRecUrl, woodRecUrl, canvasRecUrl, clangRecUrl, quakeRecUrl, menuRecUrl, rewardUrl, rewardGoUrl, rewardSetUrl, ammoBoxUrl, ammoRattleUrl, pickupEngineUrl, pickupRoadUrl, rpgShotUrl, rpgRushUrl, sniperShotUrl, sideChargeUrl, wallFallUrl, tankLostUrl, pickupEscapeUrl, pickupSkidUrl, fuelBlastUrl, spiderRecUrl];
// Tank sound, made live in code (Web Audio) so every sound follows what the tank is doing.
//
// Real-world numbers it leans on:
// - Merkava 4 engine: 1,500 hp V12 diesel (MTU MT883), idles ~750 rpm, tops out ~2,600 rpm.
//   A 4-stroke V12 fires 6 times per turn, so its basic note is rpm/10 Hz: ~75 Hz idle, ~260 Hz flat out.
// - Automatic 4-speed gearbox: the engine climbs, shifts, drops, climbs again.
// - Steel tracks: every link (about 18 cm) slaps the sprocket and wheels, so clanks per second = speed / 0.18.
//   Slow = separate clanks, fast = one steel rattle.
// - Electric turret drive: a motor whine that rises with turning speed, fading in and out smoothly.
// - 120 mm gun: a huge low thump, a blast, and the echo rolling off the desert for seconds.
// - Coax MG (7.62 mm): a sharp crack per round.
//
// - A real recording of a driving tank engine (Pixabay, see src/credits.js) is blended in while driving,
//   sped up and slowed down with the rpm, over the engine made in code (which still does idle and start-up).
//   Likewise real recordings lead the track rattle once the tank rolls, and the turret drive while it turns.
//
// Loudness: everything goes through one "safety ceiling" (a limiter), so even the main gun stays comfortable
// in a room. M mutes; Settings has sound on/off and volume.

const ENGINE_IDLE = 750, ENGINE_MAX = 2600, BASE_RPM = 1000;
const LINK_PITCH = 0.18; // m between track links
const GEARS = [4.5, 8.5, 12.5, 17]; // top speed of each gear, m/s
const MAX_SPEED = 16, TURRET_MAX = 0.9, GUN_MAX = 0.35;

const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- small sound-making helpers (we write the samples ourselves) ----------
function buffer(ctx, seconds, fill, channels = 1) {
  const len = Math.max(1, Math.floor(seconds * ctx.sampleRate));
  const b = ctx.createBuffer(channels, len, ctx.sampleRate);
  for (let c = 0; c < channels; c++) fill(b.getChannelData(c), ctx.sampleRate, c);
  return b;
}
function normalize(d, peak = 0.95) {
  let m = 0;
  for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i]));
  if (m > 0) for (let i = 0; i < d.length; i++) d[i] *= peak / m;
}
// one-pole low-pass coefficient for a cutoff in Hz
const lpK = (fc, sr) => 1 - Math.exp((-2 * Math.PI * fc) / sr);

// a struck piece of steel: a few ringing tones that die away, plus the hit itself
function metalHit(d, sr, { freqs, decays, noise = 0.6, noiseDecay = 0.004, start = 0, gain = 1 }) {
  const s0 = Math.floor(start * sr);
  const ph = freqs.map(() => rnd(0, 6.28));
  let lp = 0;
  for (let i = s0; i < d.length; i++) {
    const t = (i - s0) / sr;
    let v = 0;
    for (let k = 0; k < freqs.length; k++) v += Math.sin(ph[k] + 2 * Math.PI * freqs[k] * t) * Math.exp(-t / decays[k]) / (k + 1);
    const n = Math.random() * 2 - 1;
    lp += (n - lp) * 0.5;
    v += lp * noise * Math.exp(-t / noiseDecay);
    d[i] += v * gain;
    if (t > Math.max(...decays) * 6) break;
  }
}

export function initSound(game) {
  const api = {
    ready: false, muted: localStorage.getItem("tankSoundMuted") === "1", volume: 0.7,
    cannon() {}, mg() {}, smoke() {}, impact() {}, spider() {}, bend() {}, sand() {}, ping() {}, catalog() {}, stopPreview() {},
  };
  game.sound = api;
  let ctx = null, S = null;

  // ---------- speaker button + M key ----------
  const btn = document.createElement("button");
  btn.id = "soundBtn";
  btn.title = "Sound on / off (M)";
  Object.assign(btn.style, {
    position: "fixed", top: "12px", left: "12px", width: "40px", height: "40px", borderRadius: "50%",
    border: "2px solid rgba(61,52,39,.45)", background: "rgba(235,225,205,.6)", color: "#3d3427",
    fontSize: "18px", lineHeight: "1", cursor: "pointer", zIndex: 20, padding: 0,
  });
  const showBtn = () => (btn.textContent = api.muted ? "🔇" : "🔊");
  showBtn();
  // no on-screen speaker button: phones have their own volume keys (Gal). Sound on/off lives in Settings, and M still mutes.
  const setMuted = (m) => {
    api.muted = m;
    localStorage.setItem("tankSoundMuted", m ? "1" : "0");
    showBtn();
    if (S) S.master.gain.setTargetAtTime(m ? 0 : api.volume, ctx.currentTime, 0.05);
  };
  api.setMuted = (m) => { unlock(); setMuted(m); };
  api.setVolume = (v) => { api.volume = v; if (S && !api.muted) S.master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); };
  btn.addEventListener("pointerdown", (e) => { e.stopPropagation(); unlock(); setMuted(!api.muted); });
  addEventListener("keydown", (e) => { if (e.code === "KeyM") setMuted(!api.muted); });

  // browsers only allow sound after the player touches or clicks something
  function unlock() {
    if (!ctx) {
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
      ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" });
      ctx.onstatechange = () => wake();
      S = build(ctx);
      api.ready = true;
      api.ctx = ctx;
      api._parts = S; // for testing the mix
      startSong();
      setTimeout(() => { try { spiderBufs(); } catch { /* made on first use instead */ } }, 1200); // spider sounds made now, not mid-fight
    }
    if (ctx.state !== "running") ctx.resume();
  }
  for (const ev of ["pointerdown", "keydown", "touchend", "touchstart"]) addEventListener(ev, unlock, { capture: true });
  // iPhone pauses ("interrupts") web audio now and then: a call, a notification, the app switcher, the screen
  // dimming. Wake it again as soon as possible, and also while a thumb is simply held on the joystick.
  let lastTry = 0;
  const wake = () => {
    if (!ctx || ctx.state === "running" || ctx.state === "closed") return;
    const t = performance.now(); if (t - lastTry < 500) return; lastTry = t;
    ctx.resume().catch(() => {});
  };
  addEventListener("touchmove", wake, { capture: true, passive: true });
  addEventListener("pointermove", wake, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
  addEventListener("pageshow", wake); addEventListener("focus", wake);
  setInterval(wake, 1000);
  // A broken number anywhere in the mix can silence everything for good (the shared limiter gets stuck).
  // Check once a second, and if the output is broken, rebuild the whole sound system.
  const probe = new Float32Array(256);
  setInterval(() => {
    if (!ctx || !S || ctx.state !== "running") return;
    S.analyser.getFloatTimeDomainData(probe);
    if (probe.some((x) => !Number.isFinite(x))) {
      const old = ctx; ctx = null; S = null; api.ready = false;
      old.close().catch(() => {});
      unlock();
    }
  }, 1000);
  // ---------- home screen score: Gal's song on an ordinary music radio (26.12) ----------
  // Plays while the lobby is open and loops; falls silent (without losing its place) in the sound catalog and
  // when the page is hidden, and is switched off when the game starts.
  const SONG = 0.8;
  let songWanted = false, songBytes = null;
  const songLevel = () => { if (S?.song) S.song.g.gain.setTargetAtTime(api.preview || document.hidden ? 0 : SONG, ctx.currentTime, 0.15); };
  async function startSong() {
    const parts = S, c = ctx;
    if (!parts || !songWanted || parts.song || parts.songLoading) return;
    parts.songLoading = true;
    try {
      const buf = await c.decodeAudioData((await songBytes).slice(0));
      if (S !== parts || !songWanted) return;
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = buf; src.loop = true; g.gain.value = 0;
      src.connect(g).connect(parts.master); src.start();
      parts.song = { src, g, buf }; songLevel();
    } catch { /* no song: the home screen is just quiet */ } finally { parts.songLoading = false; }
  }
  api.lobbySong = (on) => {
    songWanted = on;
    if (on) {
      songBytes ||= fetch(lobbySongUrl).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
      songBytes.catch(() => { songBytes = null; });
      if (ctx) startSong();
      else try { // some browsers let a returning player hear sound before the first touch: ask with a throwaway context
        const ask = new (window.AudioContext || window.webkitAudioContext)();
        const over = setTimeout(() => ask.close(), 1500);
        ask.onstatechange = () => { if (ask.state === "running") { clearTimeout(over); ask.close(); if (songWanted) unlock(); } };
      } catch { /* starts at the first touch */ }
    } else if (S?.song) {
      const { src, g } = S.song; S.song = null;
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.25); src.stop(ctx.currentTime + 1.5);
    }
  };
  api.songDemo = () => { if (S?.song) play(S.song.buf, { dest: S.preview, gain: SONG }); }; // for the catalog
  document.addEventListener("visibilitychange", songLevel);

  if (api.autostart) unlock();
  api.unlock = unlock;

  // ---------- build all the sound parts once ----------
  function build(ctx) {
    const sr = ctx.sampleRate, now = ctx.currentTime;
    const S = {};

    // safety ceiling: nothing can get painfully loud
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10; limiter.knee.value = 6; limiter.ratio.value = 12;
    limiter.attack.value = 0.002; limiter.release.value = 0.3;
    S.master = ctx.createGain();
    S.master.gain.value = api.muted ? 0 : api.volume;
    S.master.connect(limiter).connect(ctx.destination);
    S.analyser = ctx.createAnalyser(); S.analyser.fftSize = 2048;
    limiter.connect(S.analyser);
    api.analyser = S.analyser;

    // the tank's own noises dip for a moment after the main gun fires (your ears do the same)
    S.duck = ctx.createGain(); S.duck.connect(S.master);
    S.vehicle = ctx.createGain(); S.vehicle.connect(S.duck);
    for (const k of ["engBus", "trackBus", "turBus", "chainBus"]) { S[k] = ctx.createGain(); S[k].connect(S.vehicle); } // so the catalog can play one group alone
    S.preview = ctx.createGain(); S.preview.connect(S.master); // the catalog's own way out: works with the engine off
    S.weapons = ctx.createGain(); S.weapons.connect(S.master);

    // open-desert echo: a short slap off nearby dunes, then a long low roll
    S.reverb = ctx.createConvolver();
    S.reverb.buffer = buffer(ctx, 3.8, (d, sr, ch) => {
      let lp = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        const k = lpK(5000 * Math.exp(-t / 0.5) + 200, sr);
        lp += ((Math.random() * 2 - 1) - lp) * k;
        d[i] = lp * Math.exp(-t / 1.0) * (t < 0.02 ? t / 0.02 : 1);
      }
      for (const [at, g] of [[0.26 + ch * 0.03, 0.6], [0.7 + ch * 0.05, 0.4], [1.35, 0.28], [2.1 - ch * 0.07, 0.18]]) {
        const s = Math.floor(at * sr);
        for (let i = 0; i < sr * 0.25 && s + i < d.length; i++) d[s + i] += (Math.random() * 2 - 1) * g * Math.exp(-i / sr / 0.06) * 0.5;
      }
      normalize(d, 0.5);
    }, 2);
    S.reverbOut = ctx.createGain(); S.reverbOut.gain.value = 0.55;
    S.reverb.connect(S.reverbOut).connect(S.master);

    const noiseBuf = buffer(ctx, 2, (d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    const loop = (buf, dest, rate = 1) => {
      const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate;
      s.loopStart = 0; s.start(now, rnd(0, buf.duration)); s.connect(dest); return s;
    };
    const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const gain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    S.gain = gain; S.filt = filt;

    // ===== ENGINE =====
    // 8 engine cycles at 1000 rpm, each with 12 firing pulses that are never quite the same (real diesels are lumpy).
    // Played faster or slower to follow the rpm.
    const cylAmp = Array.from({ length: 12 }, (_, c) => 1 + rnd(-0.12, 0.12) + (c % 2 ? 0.06 : -0.06));
    const makeEngine = (knock, tau, bright) => buffer(ctx, (8 * 120) / BASE_RPM, (d, sr) => {
      const cycle = d.length / 8, pulse = Math.floor(0.016 * sr);
      for (let cy = 0; cy < 8; cy++) for (let c = 0; c < 12; c++) {
        const t0 = Math.floor(cy * cycle + (c / 12) * cycle + rnd(-0.0003, 0.0003) * sr);
        const a = cylAmp[c] * rnd(0.9, 1.1);
        for (let i = 0; i < pulse; i++) {
          const t = i / sr;
          const env = (1 - Math.exp(-t / 0.0005)) * Math.exp(-t / tau);
          d[(t0 + i) % d.length] += a * env * (1 + knock * (Math.random() * 2 - 1) * Math.exp(-t / 0.0025));
        }
      }
      // smooth (around the loop, so the seam is clean), remove the steady offset
      const k = lpK(bright, sr);
      let lp = 0, mean = 0;
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < d.length; i++) { lp += (d[i] - lp) * k; if (pass) d[i] = lp; }
      for (let i = 0; i < d.length; i++) mean += d[i];
      mean /= d.length;
      for (let i = 0; i < d.length; i++) d[i] -= mean;
      normalize(d);
    });
    const engIdleBuf = makeEngine(0.6, 0.0045, 1800);
    const engLoadBuf = makeEngine(2.2, 0.0032, 4200);
    S.engIn = gain(1);
    S.engShape = ctx.createWaveShaper(); // a touch of grit, like a big exhaust being pushed
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; curve[i] = Math.tanh(x * 1.6) / Math.tanh(1.6); }
    S.engShape.curve = curve;
    S.engLP = filt("lowpass", 900, 0.8);
    S.engBody = filt("peaking", 110, 1); S.engBody.gain.value = 5;
    S.engOut = gain(0);
    S.engIn.connect(S.engShape).connect(S.engLP).connect(S.engBody).connect(S.engOut).connect(S.engBus);
    // real recordings: decoded once, the end cross-faded into the start so each loops without a seam
    const recLoop = (url, xfade, dest, onReady) => sound(url).then((b) => ctx.decodeAudioData(b)).then((buf) => {
      const X = Math.floor(xfade * buf.sampleRate), L = buf.length - X;
      const out = ctx.createBuffer(buf.numberOfChannels, L, buf.sampleRate);
      for (let c = 0; c < buf.numberOfChannels; c++) {
        const a = buf.getChannelData(c), o = out.getChannelData(c);
        for (let i = 0; i < L; i++) o[i] = a[i];
        for (let i = 0; i < X; i++) { const t = i / X; o[i] = a[i] * Math.sqrt(t) + a[L + i] * Math.sqrt(1 - t); }
      }
      onReady(loop(out, dest));
    }).catch(() => { /* no recording: the sound made in code carries on alone */ });
    const oneShot = (url, key) => sound(url).then((b) => ctx.decodeAudioData(b)).then((buf) => (S[key] = buf)).catch(() => {});
    oneShot(reloadRecUrl, "reloadRec"); oneShot(mgRecUrl, "mgRec"); oneShot(spiderRecUrl, "spiderRec"); oneShot(spiderDeathUrl, "spiderDeath"); oneShot(spiderHurtUrl, "spiderHurt"); oneShot(spiderBiteUrl, "spiderBite"); oneShot(chainRecUrl, "chainRec"); oneShot(bendRecUrl, "bendRec"); oneShot(sandRecUrl, "sandRec"); oneShot(metalRecUrl, "metalRec");
    oneShot(pierceRecUrl, "pierceRec"); oneShot(ringRecUrl, "ringRec"); oneShot(carHitUrl, "carHitRec"); oneShot(scrapRecUrl, "scrapRec"); oneShot(glassRecUrl, "glassRec"); oneShot(ricFarUrl, "ricFarRec"); oneShot(ricNearUrl, "ricNearRec"); oneShot(hoodRecUrl, "hoodRec"); oneShot(netRecUrl, "netRec"); oneShot(cardHitUrl, "cardHitRec"); oneShot(cardTearUrl, "cardTearRec");
    [mortar1Url, mortar2Url, mortar3Url, mortar4Url].forEach((url, i) => oneShot(url, "mortarRec" + i));
    oneShot(ramRecUrl, "ramRec"); oneShot(thumpRecUrl, "thumpRec"); oneShot(boomRecUrl, "boomRec"); oneShot(latchRecUrl, "latchRec"); oneShot(launcherRecUrl, "launcherRec"); oneShot(swingRecUrl, "swingRec"); oneShot(punchRecUrl, "punchRec"); oneShot(spinRecUrl, "spinRec"); oneShot(whirrRecUrl, "whirrRec"); oneShot(lockRecUrl, "lockRec");
    for (const [url, key] of [[windupRecUrl, "windupRec"], [dryRecUrl, "dryRec"], [rackRecUrl, "rackRec"], [breechRecUrl, "breechRec"], [sizzleRecUrl, "sizzleRec"], [boltRecUrl, "boltRec"], [fallRecUrl, "fallRec"], [blastRecUrl, "blastRec"],
      [burnRecUrl, "burnRec"], [woodRecUrl, "woodRec"], [canvasRecUrl, "canvasRec"], [clangRecUrl, "clangRec"], [quakeRecUrl, "quakeRec"], [menuRecUrl, "menuRec"], [rewardUrl, "rewardRec"], [rewardGoUrl, "rewardGoRec"], [rewardSetUrl, "rewardSetRec"], [ammoBoxUrl, "ammoBox"], [ammoRattleUrl, "ammoRattle"], [pickupEscapeUrl, "pickupEscape"], [pickupSkidUrl, "pickupSkid"], [fuelBlastUrl, "fuelBlast"], [rpgShotUrl, "rpgShot"], [rpgRushUrl, "rpgRush"], [sniperShotUrl, "sniperRec"], [sideChargeUrl, "sideChargeRec"], [wallFallUrl, "wallFallRec"], [tankLostUrl, "tankLostRec"]]) oneShot(url, key);
    sound(startRecUrl).then((b) => ctx.decodeAudioData(b)).then((buf) => (S.startRec = buf)).catch(() => {});
    // the real cannon shot recording (one-shot, not a loop)
    sound(cannonRecUrl).then((b) => ctx.decodeAudioData(b)).then((buf) => (S.cannonRec = buf)).catch(() => {});
    S.recG = gain(0); S.recG.connect(S.engBus);
    recLoop(engineRecUrl, 0.5, S.recG, (src) => (S.rec = src));
    S.trackRecG = gain(0); S.trackRecG.connect(S.trackBus);
    recLoop(tracksRecUrl, 0.25, S.trackRecG, (src) => (S.trackRec = src));
    S.turRecG = gain(0); S.turRecG.connect(S.turBus);
    S.pickLP = S.filt("lowpass", 6000); S.pickLP.connect(S.vehicle);
    S.pickEngG = gain(0); S.pickRoadG = gain(0); S.pickEngG.connect(S.pickLP); S.pickRoadG.connect(S.pickLP);
    recLoop(pickupEngineUrl, 0.6, S.pickEngG, (src) => (S.pickEng = src)); recLoop(pickupRoadUrl, 0.6, S.pickRoadG, () => {});
    recLoop(turretRecUrl, 0.15, S.turRecG, (src) => (S.turRec = src));
    S.engIdleG = gain(1); S.engLoadG = gain(0);
    S.engIdle = loop(engIdleBuf, S.engIdleG); S.engIdleG.connect(S.engIn);
    S.engLoad = loop(engLoadBuf, S.engLoadG); S.engLoadG.connect(S.engIn);
    // the deep air roar of the intake and exhaust
    S.roarBP = filt("bandpass", 260, 0.8); S.roarG = gain(0);
    loop(noiseBuf, S.roarBP); S.roarBP.connect(S.roarG).connect(S.engBus);
    // turbo whistle (quiet, lags behind the throttle)
    S.turbo = ctx.createOscillator(); S.turbo.type = "sine"; S.turbo.frequency.value = 2500;
    S.turboG = gain(0); S.turbo.connect(S.turboG).connect(S.engBus); S.turbo.start();
    S.turboAirBP = filt("bandpass", 3000, 3); S.turboAirG = gain(0);
    loop(noiseBuf, S.turboAirBP, 0.9); S.turboAirBP.connect(S.turboAirG).connect(S.engBus);
    // gearbox and final drive whine, follows road speed
    S.gearOsc = ctx.createOscillator(); S.gearOsc.type = "triangle"; S.gearOsc.frequency.value = 100;
    S.gearG = gain(0); S.gearOsc.connect(S.gearG).connect(S.engBus); S.gearOsc.start();
    // starter motor (only at the start)
    S.starter = ctx.createOscillator(); S.starter.type = "sawtooth"; S.starter.frequency.value = 40;
    S.starterLP = filt("lowpass", 900); S.starterG = gain(0);
    S.starter.connect(S.starterLP).connect(S.starterG).connect(S.engBus); S.starter.start();

    // ===== TRACKS =====
    S.clanks = Array.from({ length: 8 }, () => buffer(ctx, 0.12, (d, sr) => {
      const f0 = rnd(260, 360);
      metalHit(d, sr, { freqs: [f0, f0 * rnd(2.3, 2.7), f0 * rnd(4.6, 5.4), f0 * rnd(8.5, 10)], decays: [0.03, 0.02, 0.012, 0.007], noise: 2.5, noiseDecay: 0.003 });
      normalize(d, 0.9);
    }));
    S.clunk = buffer(ctx, 0.25, (d, sr) => { metalHit(d, sr, { freqs: [120, 310, 760, 1500], decays: [0.06, 0.04, 0.02, 0.01], noise: 1.5, noiseDecay: 0.006 }); normalize(d, 0.9); });
    S.trackHits = gain(1); S.trackHits.connect(S.trackBus);
    // dense steel rattle for higher speeds: 2 s of clanks from both tracks, looped
    const rattleBuf = buffer(ctx, 2, (d, sr) => {
      for (let t = 0; t < 2; t += 1 / rnd(70, 110)) {
        const c = S.clanks[Math.floor(rnd(0, 8))].getChannelData(0), s = Math.floor(t * sr), a = rnd(0.4, 1);
        for (let i = 0; i < c.length; i++) d[(s + i) % d.length] += c[i] * a;
      }
      normalize(d, 0.9);
    });
    S.rattleLP = filt("lowpass", 3500); S.rattleG = gain(0);
    S.rattle = loop(rattleBuf, S.rattleLP); S.rattleLP.connect(S.rattleG).connect(S.trackBus);
    // road wheels and steel rolling: a low rumble
    S.rumbleLP = filt("lowpass", 140); S.rumbleG = gain(0);
    loop(noiseBuf, S.rumbleLP, 0.7); S.rumbleLP.connect(S.rumbleG).connect(S.trackBus);
    // tracks churning the powder sand: a soft hiss and crunch, more when skidding round a turn
    S.sandBP = filt("bandpass", 1100, 0.6); S.sandG = gain(0);
    loop(noiseBuf, S.sandBP, 1.3); S.sandBP.connect(S.sandG).connect(S.trackBus);
    // steel-on-steel squeal of the tracks and idlers, mostly in turns
    S.squealBP = filt("bandpass", 2900, 9); S.squealG = gain(0);
    loop(noiseBuf, S.squealBP); S.squealBP.connect(S.squealG).connect(S.trackBus);

    // ===== TURRET + GUN DRIVES (electric) =====
    S.turOsc = ctx.createOscillator(); S.turOsc.type = "sawtooth";
    S.turOsc2 = ctx.createOscillator(); S.turOsc2.type = "square";
    S.turBP = filt("bandpass", 700, 1.4); S.turG = gain(0);
    S.turOsc.connect(S.turBP); S.turOsc2.connect(gain(0.25)).connect(S.turBP);
    S.turGrindBP = filt("bandpass", 380, 2); loop(noiseBuf, S.turGrindBP, 0.8); S.turGrindBP.connect(S.turG);
    S.turBP.connect(S.turG).connect(S.turBus); S.turOsc.start(); S.turOsc2.start();
    S.gunOsc = ctx.createOscillator(); S.gunOsc.type = "triangle";
    S.gunBP = filt("bandpass", 900, 1.2); S.gunG = gain(0);
    S.gunOsc.connect(S.gunBP).connect(S.gunG).connect(S.turBus); S.gunOsc.start();

    // ===== CHAINS hanging under the turret basket =====
    S.jingles = Array.from({ length: 6 }, () => buffer(ctx, 0.4, (d, sr) => {
      const n = Math.floor(rnd(3, 7));
      for (let j = 0; j < n; j++) {
        const f = rnd(2200, 4200);
        metalHit(d, sr, { freqs: [f, f * rnd(1.4, 1.6), f * rnd(2.1, 2.5)], decays: [0.05, 0.03, 0.02], noise: 0.3, noiseDecay: 0.001, start: rnd(0, 0.18), gain: rnd(0.4, 1) });
      }
      normalize(d, 0.8);
    }));

    // ===== DESERT WIND =====
    // (switched off with the chain jingle: Gal heard "bamboo wind chimes". Kept here in case it comes back.)
    // S.windBP = filt("bandpass", 450, 0.5); S.windG = gain(0.035);
    // loop(noiseBuf, S.windBP, 0.5); S.windBP.connect(S.windG).connect(S.master);

    // ===== WEAPONS (made once, played many times) =====
    S.cannonBuf = buffer(ctx, 2.4, (d, sr) => {
      let lp = 0, lp2 = 0, ph = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        ph += (2 * Math.PI * (26 + 55 * Math.exp(-t / 0.07))) / sr;
        const sub = Math.sin(ph) * Math.exp(-t / 0.35) * 1.2;
        const n = Math.random() * 2 - 1;
        lp += (n - lp) * lpK(250 + 5000 * Math.exp(-t / 0.04), sr);
        const blast = lp * (Math.exp(-t / 0.22) * 1.3 + 0.25 * Math.exp(-t / 1.1));
        lp2 += (n - lp2) * 0.3;
        const crack = (n - lp2) * Math.exp(-t / 0.005) * 1.4;
        d[i] = Math.tanh((sub + blast + crack) * 1.6);
      }
      normalize(d, 0.95);
    });
    S.breech = buffer(ctx, 0.6, (d, sr) => {
      metalHit(d, sr, { freqs: [210, 520, 1240, 2650], decays: [0.12, 0.08, 0.05, 0.03], noise: 1.8, noiseDecay: 0.005 });
      metalHit(d, sr, { freqs: [330, 880, 1900], decays: [0.08, 0.05, 0.03], noise: 1, start: 0.07, gain: 0.6 });
      normalize(d, 0.9);
    });
    S.mgBufs = Array.from({ length: 5 }, () => buffer(ctx, 0.3, (d, sr) => {
      let lp = 0, lp2 = 0;
      const f = rnd(95, 130);
      for (let i = 0; i < d.length; i++) {
        const t = i / sr, n = Math.random() * 2 - 1;
        lp += (n - lp) * lpK(1400, sr);
        lp2 += (n - lp2) * 0.4;
        d[i] = (n - lp2) * Math.exp(-t / 0.0025) * 1.2 + lp * Math.exp(-t / 0.035) * 0.9 + Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.03) * 0.6;
      }
      normalize(d, 0.9);
    }));
    S.popBuf = buffer(ctx, 0.5, (d, sr) => { // smoke grenade launch: a hollow "thoomp"
      let lp = 0, ph = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr, n = Math.random() * 2 - 1;
        ph += (2 * Math.PI * (55 + 90 * Math.exp(-t / 0.03))) / sr;
        lp += (n - lp) * lpK(900, sr);
        d[i] = Math.sin(ph) * Math.exp(-t / 0.09) + lp * Math.exp(-t / 0.05) * 0.8;
      }
      normalize(d, 0.9);
    });
    // something soft and wet bursting: low noise that closes down, broken up by a few bubbles. No tone in it
    S.wetBufs = Array.from({ length: 3 }, () => buffer(ctx, 0.4, (d, sr) => {
      let lp = 0, lp2 = 0; const w = rnd(24, 38), ph = rnd(0, 6);
      for (let i = 0; i < d.length; i++) {
        const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * lpK(300 + 2200 * Math.exp(-t / 0.05), sr); lp2 += (lp - lp2) * lpK(1500, sr);
        d[i] = lp2 * Math.min(1, t / 0.004) * Math.exp(-t / 0.09) * (0.6 + 0.4 * Math.sin(2 * Math.PI * w * t * (1 - t) + ph));
      }
      normalize(d, 0.9);
    }));
    return S;
  }

  // play a ready-made sound once
  // in the catalog every sound that starts is noted, so it can be stopped, and so the page knows when it ends
  const note = (s, at, secs) => { if (api.preview) { api.preview.nodes.push(s); api.preview.end = Math.max(api.preview.end, at + secs); } return s; };
  function play(buf, { at = ctx.currentTime, gain = 1, pan = 0, rate = 1, dest = S.vehicle, send = 0, lowpass = 0 } = {}) {
    const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = gain;
    let node = s;
    if (lowpass) { const f = S.filt("lowpass", lowpass); node.connect(f); node = f; }
    node.connect(g);
    if (api.preview && (dest === S.vehicle || dest === S.turBus)) dest = S.preview;
    let out = g;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    out.connect(dest);
    if (send) { const sg = ctx.createGain(); sg.gain.value = send; out.connect(sg).connect(S.reverb); }
    s.start(at);
    return note(s, at, buf.duration / rate);
  }
  const set = (param, v, tc = 0.06) => param.setTargetAtTime(v, ctx.currentTime, tc);

  // ---------- weapons ----------
  api.reload = (t = ctx?.currentTime) => { // the next round going in; t = when the gun fired
    if (!S) return;
    const reload = api.preview ? 0 : game.weapons?.reload || 5; // the game has just started the reload clock
    if (S.reloadRec) {
      // the loading mechanism, timed so it ends as the gun is ready again
      play(S.reloadRec, { at: t + Math.max(api.preview ? 0 : 0.6, reload - S.reloadRec.duration), dest: S.weapons, gain: 0.55, lowpass: 5000 });
    } else {
      play(S.breech, { at: t + 0.75, gain: 0.25, rate: 0.75, lowpass: 1800 }); // spent stub drops inside the turret
      play(S.breech, { at: t + Math.max(1, reload - 0.3), gain: 0.45 }); // loader rams the next round, breech slams shut
    }
  };
  api.cannon = () => {
    if (!S) return;
    const t = ctx.currentTime;
    if (S.cannonRec) {
      // Gal's recording: the real bang, recoil and echo. A little low thump under it for weight on small speakers.
      play(S.cannonRec, { dest: S.weapons, gain: 1.0, send: 0.35, rate: slowed ? 0.6 : 1 });
      play(S.cannonBuf, { dest: S.weapons, gain: 0.25, rate: 0.6, lowpass: 300 });
    } else { // recording not loaded yet: the sound made in code
      play(S.cannonBuf, { dest: S.weapons, gain: 1.0, send: 0.9 });
      play(S.cannonBuf, { dest: S.weapons, gain: 0.5, rate: 0.6, lowpass: 400 }); // extra chest thump
      play(S.clunk, { at: t + 0.12, gain: 0.5, rate: 0.7 }); // recoil and run-out
    }
    if (!api.preview) api.reload(t);
    S.duck.gain.cancelScheduledValues(t);
    S.duck.gain.setValueAtTime(0.35, t + 0.01);
    S.duck.gain.setTargetAtTime(1, t + 0.25, 0.5);
    jolt += 3;
  };
  api.mg = () => {
    if (!S) return;
    if (S.mgRec) play(S.mgRec, { dest: S.weapons, gain: rnd(0.5, 0.6), rate: rnd(0.96, 1.04), send: 0.2, pan: 0.1 }); // one real shot, repeated
    else play(S.mgBufs[Math.floor(rnd(0, S.mgBufs.length))], { dest: S.weapons, gain: rnd(0.28, 0.36), rate: rnd(0.95, 1.05), send: 0.25, pan: 0.1 });
    jolt += 0.15;
  };
  api.smoke = () => {
    if (!S) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const pan = i < 3 ? -0.5 : 0.5;
      play(S.popBuf, { at: t + i * 0.08 + rnd(0, 0.02), dest: S.weapons, gain: 0.45, pan, send: 0.3 });
      // air-burst about 35 m out: the grenade flies ~1 s, then the bang takes ~0.1 s to reach us
      play(S.cannonBuf, { at: t + 1.1 + i * 0.08 + rnd(0, 0.05), dest: S.weapons, gain: 0.16, rate: 1.6, pan, send: 0.5, lowpass: 2500 });
    }
    if (!api.preview) api.smokeBurn(t + 1.15);
    jolt += 1;
  };
  api.impact = (p, big = true) => {
    if (!S) return;
    const tp = game.state?.pos;
    const dist = tp && p ? Math.hypot(p.x - tp.x, p.z - tp.z) : 500;
    const at = ctx.currentTime + dist / 343; // sound travels 343 m per second, so far hits are heard late
    const muffle = clamp(9000 * 80 / (dist + 80), 500, 9000); // distance eats the high sounds first
    if (big) play(S.cannonBuf, { at, dest: S.weapons, gain: clamp(60 / (dist + 30), 0.05, 0.8), rate: 0.8, send: 0.7, lowpass: muffle });
    else if (api.preview || Math.random() < 0.5) play(S.mgBufs[0], { at, dest: S.weapons, gain: clamp(4 / (dist + 10), 0.005, 0.08), rate: 0.6, lowpass: Math.min(muffle, 1500) });
  };

  // ---------- the camel spider (spider.js) ----------
  // Real solifuges make a rasping hiss by rubbing their jaws together (stridulation). Scaled up to a 15 m animal:
  // a deep, slow rasp. Feet: soft heavy thumps in the powder. Bite: steel crunching under huge pincers.
  let SP = null;
  const spiderBufs = () => {
    if (SP) return SP;
    SP = {
      // a soft, deep thud into powder: no click or ring (Gal: no wooden-chime sounds)
      step: buffer(ctx, 0.5, (d, sr) => { let lp = 0, lp2 = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * lpK(120, sr); lp2 += (lp - lp2) * lpK(120, sr); const env = Math.min(1, t / 0.02) * Math.exp(-t / 0.12); d[i] = (lp2 * 6 + Math.sin(2 * Math.PI * 34 * t) * 0.5) * env; } normalize(d, 0.9); }),
      hiss: buffer(ctx, 1.6, (d, sr) => {
        let lp = 0, bp = 0;
        for (let i = 0; i < d.length; i++) {
          const t = i / sr, n = Math.random() * 2 - 1;
          lp += (n - lp) * lpK(2600, sr); bp += (lp - bp) * lpK(500, sr);
          const pulses = Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * (16 + 6 * t) * t), 3); // the rasp: ridges rubbing
          const env = Math.min(1, t / 0.08) * Math.exp(-Math.max(0, t - 0.9) / 0.25);
          d[i] = (lp - bp) * pulses * env;
        }
        normalize(d, 0.9);
      }),
      bite: buffer(ctx, 1.2, (d, sr) => {
        metalHit(d, sr, { freqs: [180, 410, 960, 1730], decays: [0.25, 0.14, 0.07, 0.04], noise: 1.2, noiseDecay: 0.03, gain: 1 });
        metalHit(d, sr, { freqs: [95, 260, 640], decays: [0.3, 0.12, 0.06], noise: 0.9, noiseDecay: 0.05, start: 0.07, gain: 0.8 });
        let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * lpK(900, sr); d[i] += lp * 1.5 * Math.exp(-t / 0.18) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 35 * t)); }
        normalize(d, 0.95);
      }),
      tick: buffer(ctx, 0.1, (d, sr) => { let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * lpK(700, sr); d[i] = lp * Math.exp(-t / 0.02); } normalize(d, 0.8); }), // dull thwack, no ringing tone
    };
    return SP;
  };
  // steel giving way (the guard tower's legs snapping and the frame bending as it goes over)
  api.bend = (p) => {
    if (!S || !S.bendRec) return;
    const tp = game.state?.pos, dist = tp && p ? Math.hypot(p.x - tp.x, p.z - tp.z) : 20;
    play(S.bendRec, { at: ctx.currentTime + dist / 343, dest: S.weapons, gain: 0.75 * clamp(30 / (dist + 20), 0.05, 1), rate: rnd(0.95, 1.03), send: 0.35, lowpass: clamp(9000 * 60 / (dist + 60), 400, 9000) });
  };
  // a soft crunch of poodra: one footstep-sized grain of Gal's sand recording (tent crushed, a pole or the
  // tower's legs hitting the sand, machine-gun rounds landing in it). size 0..1 = how much sand moves
  const SAND_HITS = [0.19, 0.99, 1.15, 1.74, 2.45, 3.04, 3.75, 4.49, 5.11];
  let sandNext = 0;
  api.sand = (p, size = 0.5) => {
    if (!S || !S.sandRec || ctx.currentTime < sandNext) return;
    sandNext = ctx.currentTime + 0.05; // a long MG burst doesn't pile up into a roar
    const tp = game.state?.pos, dist = tp && p ? Math.hypot(p.x - tp.x, p.z - tp.z) : 20;
    if (dist > 160) return;
    const off = SAND_HITS[Math.floor(Math.random() * SAND_HITS.length)], len = 0.3;
    const src = ctx.createBufferSource(); src.buffer = S.sandRec; src.playbackRate.value = rnd(0.75, 1.05) - size * 0.2; // bigger = lower
    const g = ctx.createGain(), at = ctx.currentTime + dist / 343, v = (0.25 + 0.6 * size) * clamp(30 / (dist + 20), 0.04, 1);
    g.gain.setValueAtTime(v, at); g.gain.setTargetAtTime(0, at + len * 0.6, 0.06);
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = clamp(9000 * 60 / (dist + 60), 500, 9000);
    src.connect(lp); lp.connect(g); g.connect(S.weapons); src.start(at, off, len + 0.3); note(src, at, len + 0.3);
  };
  // a machine-gun round ringing off a steel target. Gal: many hits in a row must not drown everything else,
  // so it stays well under the cannon even up close, fades with distance and never stacks more than ~12 a second
  let pingNext = 0;
  api.ping = (p) => {
    if (!S || !S.metalRec || ctx.currentTime < pingNext) return;
    pingNext = ctx.currentTime + 0.08;
    const tp = game.state?.pos, dist = tp && p ? Math.hypot(p.x - tp.x, p.z - tp.z) : 50;
    play(S.metalRec, { at: ctx.currentTime + dist / 343, dest: S.weapons, gain: 0.32 * clamp(40 / (dist + 30), 0.05, 1), rate: rnd(0.9, 1.12), send: 0.25, lowpass: clamp(9000 * 80 / (dist + 80), 600, 9000) });
  };
  // ---------- the tank's other abilities ----------
  // how a sound at p reaches the tank: later, quieter and duller with distance
  const far = (p, ref = 30) => {
    const tp = game.state?.pos, dist = tp && p ? Math.hypot(p.x - tp.x, p.z - tp.z) : 0;
    return { at: ctx.currentTime + dist / 343, k: clamp(ref / (dist + ref * 0.7), 0.03, 1), lp: clamp(9000 * 60 / (dist + 60), 500, 9000), dist };
  };
  // ---------- hits on the range's targets (range.js). Heard from where they happen, never louder than the cannon
  const hitAt = (key, p, gain, o = {}, ref = 55) => { if (!S?.[key]) return; const f = far(p, ref); play(S[key], { at: f.at + (o.after || 0), dest: S.weapons, gain: gain * f.k, rate: (o.rate || 1) * rnd(0.95, 1.05), send: o.send ?? 0.3, lowpass: Math.min(f.lp, o.lp || 9000) }); };
  api.pierce = (p) => { hitAt("pierceRec", p, 1.5, { rate: 0.62 }); hitAt("ringRec", p, 0.8, { rate: 0.7, after: 0.03, send: 0.5 }); hitAt("thumpRec", p, 0.9, { rate: 0.8, lp: 900 }); };
  api.ricochet = (p) => { // a hard clang, then the shell howls away, tumbling (slowed down: a shell is a lot heavier than a bullet)
    hitAt("pierceRec", p, 1.1, { rate: 1.05 }); hitAt("ringRec", p, 0.35, { rate: 1.15 });
    if (Math.random() < 0.6) hitAt("ricFarRec", p, 1.2, { rate: 0.72, after: 0.03, send: 0.5 }); else hitAt("ricNearRec", p, 1.2, { rate: 0.6, after: 0.03, send: 0.5 });
  };
  api.carHit = (p) => { hitAt("carHitRec", p, 1.4, { rate: 0.85 }); hitAt("hoodRec", p, 0.8, { rate: 0.7 }); hitAt("thumpRec", p, 0.6, { rate: 1.1, lp: 1200 }); };
  api.scrap = (p, v = 1) => hitAt("scrapRec", p, 0.8 * v, { rate: v > 0.7 ? 0.75 : 1.1 });
  api.glass = (p) => hitAt("glassRec", p, 0.8);
  let tinNext = 0;
  api.tin = (p) => { if (!S || ctx.currentTime < tinNext) return; tinNext = ctx.currentTime + 0.07; hitAt("hoodRec", p, 0.5, { rate: rnd(1.3, 1.9), send: 0.15 }); };
  // the pickup, heard from where it is: p = null when there is none
  api.pickupDrive = (p, v = 0, hard = false) => {
    if (!S?.pickEngG) return;
    if (!p) { if (S.pickOn) { S.pickOn = false; set(S.pickEngG.gain, 0, 0.15); set(S.pickRoadG.gain, 0, 0.15); } return; }
    const f = far(p, 45); S.pickOn = true; set(S.pickLP.frequency, f.lp, 0.2);
    set(S.pickEngG.gain, (0.35 + Math.min(1, v / 14) * 0.4 + (hard ? 0.2 : 0)) * f.k, 0.15); set(S.pickRoadG.gain, Math.min(1, v / 14) * 0.6 * f.k, 0.2);
    const gear = v < 1 ? 0 : 0.35 + ((v * 0.16) % 1) * 0.4; if (S.pickEng) set(S.pickEng.playbackRate, 0.75 + gear + (hard ? 0.12 : 0), 0.12); // up through the gears
  };
  api.pickupEscape = (p) => hitAt("pickupEscape", p, 0.8, { send: 0.1 });
  api.pickupSkid = (p) => hitAt("pickupSkid", p, 0.6, { send: 0.1 });
  api.rpg = (p) => { hitAt("rpgShot", p, 1.3, { send: 0.5 }, 70); hitAt("rpgRush", p, 0.7, { after: 0.08, send: 0.2 }, 70); };
  api.rpgHit = (p) => { hitAt("pierceRec", p, 1.4, { rate: 0.75, send: 0.4 }); hitAt("boomRec", p, 1, { rate: 1.05, send: 0.5 }); hitAt("ringRec", p, 0.5, { rate: 0.6, after: 0.03, send: 0.5 }); jolt += 3; };
  api.rifle = (p) => hitAt("mgRec", p, 0.55, { rate: 1.45, send: 0.35 });
  api.sniper = (p) => hitAt("sniperRec", p, 1, { send: 0.6 }, 80);
  api.sideCharge = (p) => { hitAt("sideChargeRec", p, 1.5, { send: 0.5 }, 70); jolt += 3; };
  api.wallFall = (p, v = 1) => hitAt("wallFallRec", p, 0.9 * v, { send: 0.25 });
  api.tankLost = (p) => { hitAt("tankLostRec", p, 1.6, { send: 0.6 }, 90); jolt += 4; };
  api.theirMortar = (p) => hitAt("mortarRec0", p, 0.7, { rate: 1.15, send: 0.5 }, 60); // our own mortar's shot, a lighter tube, far off
  let plinkNext = 0;
  api.plink = (p) => { if (!S || ctx.currentTime < plinkNext) return; plinkNext = ctx.currentTime + 0.09; hitAt(Math.random() < 0.5 ? "ricNearRec" : "ringRec", p, 0.35, { rate: rnd(1.3, 1.8), send: 0.15 }); };
  api.fuelBlast = (p) => hitAt("fuelBlast", p, 1.3, { send: 0.6 }, 70);
  let cardNext = 0;
  api.cardboard = (p, v = 1) => { if (!S || ctx.currentTime < cardNext) return; cardNext = ctx.currentTime + 0.05; hitAt("cardHitRec", p, 0.7 * v, { rate: 0.8, lp: 3500 }); if (v > 0.8) hitAt("cardTearRec", p, 0.6, { after: 0.04, rate: 0.8 }); };
  api.netTear = (p) => { hitAt("netRec", p, 0.9, { after: 0.08, rate: 0.75 }); hitAt("sandRec", p, 0.5, { after: 0.9 }); };
  const wet = () => S.wetBufs[Math.floor(rnd(0, 3))];
  let mortarShot = 0;
  api.mortar = () => { // Gal's recording: four real shots, taken in turn so no two in a row sound the same
    if (!S) return;
    const rec = S["mortarRec" + mortarShot];
    mortarShot = (mortarShot + 1) % 4;
    if (rec) play(rec, { dest: S.weapons, gain: 0.5, send: 0.2 }); // about half the cannon: the cannon stays the loudest
    else play(S.popBuf, { dest: S.weapons, gain: 0.6, rate: 0.72, send: 0.35 }); // recording not loaded yet: the sound made in code
    jolt += 0.6;
  };
  api.mortarHit = (p) => { // Gal's recording: the bomb going off in the sand, quieter and duller with distance
    if (!S) return;
    const f = far(p, 45);
    if (S.blastRec) play(S.blastRec, { at: f.at, dest: S.weapons, gain: 0.62 * f.k, send: 0.35, lowpass: f.lp });
    else play(S.cannonBuf, { at: f.at, dest: S.weapons, gain: 0.36 * f.k, rate: 1.15, send: 0.6, lowpass: f.lp }); // not loaded yet: the sound made in code
  };
  api.latch = (v = 1) => { if (S?.latchRec) play(S.latchRec, { gain: 0.5 * v, rate: 0.7, lowpass: 1600 }); };
  api.launcherTurn = (side) => { if (S?.launcherRec) play(S.launcherRec, { gain: 0.7, rate: 1.6, pan: -0.35 * side, lowpass: 4000 }); };
  // slow motion (rpglesson.js): the engine and the tracks sink away, and what is heard is the rocket's own rush, deep and drawn out
  let slowed = false;
  api.slow = (on) => {
    if (!S) return; const t = ctx.currentTime, was = slowed; slowed = on; if (on === was) return;
    S.duck.gain.cancelScheduledValues(t); S.duck.gain.setTargetAtTime(on ? 0.16 : 1, t, on ? 0.08 : 0.5);
    if (on && S.rpgRush) play(S.rpgRush, { at: t, dest: S.weapons, gain: 0.45, rate: 0.28, send: 0.5, lowpass: 1500 });
  };
  // the world goes quiet behind a reward, whose own sounds are not touched by it
  api.hush = (on) => { if (!S) return; const t = ctx.currentTime; S.duck.gain.cancelScheduledValues(t); S.duck.gain.setTargetAtTime(on ? 0.12 : 1, t, on ? 0.08 : 0.3); };
  // a hard double bang: the charge on the roof, the burst a few metres out (in slow motion they come apart)
  api.trophy = (side) => {
    if (!S) return;
    play(S.cannonBuf, { dest: S.weapons, gain: 0.5, rate: slowed ? 0.7 : 1.9, pan: -0.3 * side, send: 0.4 }); jolt += 0.5;
  };
  api.trophyBurst = (p) => {
    if (!S) return; const f = far(p, 40);
    if (S.boomRec) play(S.boomRec, { at: f.at + 0.03, dest: S.weapons, gain: 0.5, rate: slowed ? 0.45 : 1.15, send: 0.3 });
    jolt += 1;
  };
  api.ram = (v = 1) => {
    if (!S) return;
    if (S.ramRec) play(S.ramRec, { dest: S.weapons, gain: 1.1 * v, send: 0.25, lowpass: 5000 });
    if (S.thumpRec) play(S.thumpRec, { dest: S.weapons, gain: 0.6 * v, rate: 0.8, lowpass: 700 });
    play(wet(), { dest: S.weapons, gain: 0.5 * v, rate: 0.6 }); jolt += 3;
  };
  api.swing = (v = 1) => { // the barrel (or a thrown-off rider): a rush of air, then a dull knock
    if (!S) return;
    if (S.swingRec) play(S.swingRec, { dest: S.weapons, gain: 0.35 * v, rate: 0.8 });
    if (S.thumpRec) play(S.thumpRec, { at: ctx.currentTime + 0.05, dest: S.weapons, gain: 0.5 * v, rate: 1.25, lowpass: 1400 });
    jolt += v;
  };
  api.spin = () => { // the turret whipping right round (spin.js): the motor whirrs up, a big rush of air at mid-turn, then it stops dead
    if (!S) return; const t = ctx.currentTime;
    if (S.whirrRec) play(S.whirrRec, { at: t, dest: S.weapons, gain: 0.45, rate: 1.1, lowpass: 3500 });
    if (S.spinRec) play(S.spinRec, { at: t + 0.08, dest: S.weapons, gain: 0.95, rate: 1.05, send: 0.15 });
    if (S.latchRec) play(S.latchRec, { at: t + 0.92, dest: S.weapons, gain: 0.55, rate: 0.55, lowpass: 1400 });
    jolt += 1;
  };
  api.spinHit = (v = 1) => { // six metres of steel barrel landing on something hard
    if (!S) return;
    if (S.thumpRec) play(S.thumpRec, { dest: S.weapons, gain: 0.85 * v, rate: 1.1, lowpass: 1600 });
    if (S.ramRec) play(S.ramRec, { dest: S.weapons, gain: 0.5 * v, rate: 1.25, lowpass: 3500 });
    jolt += 2 * v;
  };
  let softNext = 0;
  api.softHit = (v = 1) => { // the barrel landing on something soft (Gal's recording): a spider, big or small. No metal in it
    if (!S || ctx.currentTime < softNext) return; softNext = ctx.currentTime + 0.07; // a spin through the brood: separate blows, not one roar
    if (S.punchRec) play(S.punchRec, { dest: S.weapons, gain: 0.9 * v, rate: rnd(0.92, 1.04) * (v < 0.7 ? 1.2 : 1), send: 0.12 });
    if (S.thumpRec) play(S.thumpRec, { dest: S.weapons, gain: 0.45 * v, rate: 0.9, lowpass: 700 }); // the barrel's weight under it
    jolt += 2 * v;
  };
  api.locked = () => { if (S?.lockRec) for (const d of [0, 0.42]) play(S.lockRec, { at: ctx.currentTime + d, dest: S.weapons, gain: 0.5, lowpass: 2600 }); };
  api.splat = (p, v = 1) => { if (!S) return; const f = far(p); play(wet(), { at: f.at, dest: S.weapons, gain: 0.6 * v * f.k, rate: rnd(0.75, 1.1), lowpass: f.lp }); };
  let cryNext = 0;
  api.broodCry = (p, v = 1) => { // the giant's own voice, pitched up for the small ones; never a chorus
    if (!S || !S.spiderHurt || ctx.currentTime < cryNext) return; cryNext = ctx.currentTime + 0.35;
    const f = far(p); play(S.spiderHurt, { at: f.at, dest: S.weapons, gain: 0.3 * v * f.k, rate: rnd(1.75, 2.1), lowpass: f.lp });
  };
  api.broodDie = (p) => { api.splat(p, 0.6); api.broodCry(p, 0.7); };
  api.patter = (p) => { // many light feet in the powder: scraps of Gal's sand recording
    if (!S || !S.sandRec) return; const f = far(p, 14), src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = S.sandRec; src.playbackRate.value = rnd(1.5, 1.9); g.gain.setValueAtTime(0.16 * f.k, f.at); g.gain.setTargetAtTime(0, f.at + 0.07, 0.03);
    src.connect(g); g.connect(S.weapons); src.start(f.at, SAND_HITS[Math.floor(Math.random() * SAND_HITS.length)], 0.25); note(src, f.at, 0.2);
  };
  // ---------- things that could be seen but not heard until 24.12 ----------
  api.charge = () => { if (S?.windupRec) play(S.windupRec, { dest: S.weapons, gain: 0.5, rate: 1.03 }); }; // the air sucked in before the shot (weapons.js CHARGE)
  let dryNext = 0;
  api.dry = () => { if (!S?.dryRec || ctx.currentTime < dryNext) return; dryNext = ctx.currentTime + 0.2; play(S.dryRec, { dest: S.weapons, gain: 0.3, rate: 0.9, lowpass: 4500 }); }; // trigger pressed, nothing ready to fire
  api.rack = () => { if (S?.rackRec) play(S.rackRec, { gain: 0.3, rate: rnd(0.8, 0.92), lowpass: 2600, pan: rnd(-0.25, 0.25) }); }; // a round carried from the hull into the ready rack
  // ammunition coming aboard (supply.js): the box lands on the deck and its rounds rattle; heavier kinds sound lower
  api.supply = (kind = "mg") => {
    if (!S) return; const t = ctx.currentTime, r = { mg: 1.15, smoke: 1.3, mortar: 0.9, shells: 0.65 }[kind] || 1;
    if (S.ammoBox) for (const d of kind === "shells" ? [0, 0.75, 1.45] : [0, 0.6]) play(S.ammoBox, { at: t + d, gain: 0.5, rate: r * rnd(0.95, 1.05), lowpass: 5500, pan: rnd(-0.25, 0.25) });
    if (S.ammoRattle && kind !== "shells") play(S.ammoRattle, { at: t + 0.12, gain: 0.45, rate: r, lowpass: 7000 });
  };
  api.rackDone = () => { if (S?.breechRec) play(S.breechRec, { gain: 0.4, rate: 0.8, lowpass: 3500 }); };
  api.mgHot = () => { // the barrel too hot to go on: it ticks and sizzles
    if (!S?.sizzleRec) return; const t = ctx.currentTime;
    for (const [d, g, r] of [[0, 0.4, 0.9], [0.95, 0.24, 0.75], [2.2, 0.12, 0.65]]) play(S.sizzleRec, { at: t + d, dest: S.weapons, gain: g, rate: r, lowpass: 6000, pan: 0.1 });
  };
  api.mgReady = () => { if (S?.boltRec) play(S.boltRec, { dest: S.weapons, gain: 0.35, rate: 0.85, lowpass: 5000, pan: 0.1 }); };
  api.mortarLoad = () => { // the bomb slid in, the breech shut behind it
    if (!S?.rackRec) return; const t = ctx.currentTime;
    play(S.rackRec, { at: t, gain: 0.4, rate: 1.25, lowpass: 3200, pan: -0.2 });
    if (S.breechRec) play(S.breechRec, { at: t + 0.5, gain: 0.35, rate: 1.35, lowpass: 3800, pan: -0.2 });
  };
  // the bomb coming down: Gal's recording, a howl that swells and drops in pitch. It starts FALL seconds before the
  // hit so its fading tail runs into the bang. Real sound loses strength in step with distance, and so does this:
  // full at the nearest shot (22 m), under half at 60 m, about a sixth at the longest (180 m)
  api.FALL = 1.45;
  api.bombFall = (p) => {
    if (!S?.fallRec) return; const f = far(p);
    play(S.fallRec, { at: f.at, dest: S.weapons, gain: 0.6 * Math.min(1, 30 / (f.dist + 8)), send: 0.15, lowpass: Math.max(1500, f.lp) });
  };
  api.smokeBurn = (at = ctx?.currentTime) => { // the phosphorus pellets catching and burning down
    if (!S?.burnRec) return;
    for (let i = 0; i < 5; i++) play(S.burnRec, { at: at + i * 0.16, dest: S.weapons, gain: 0.2 - i * 0.02, rate: rnd(0.55, 0.85), pan: i % 2 ? 0.45 : -0.45, send: 0.15, lowpass: 5000 });
  };
  api.woodSnap = (p) => { if (!S?.woodRec) return; const f = far(p); play(S.woodRec, { at: f.at, dest: S.weapons, gain: 0.7 * f.k, rate: rnd(0.95, 1.15), send: 0.1, lowpass: f.lp }); };
  api.poleClang = (p) => { if (!S?.clangRec) return; const f = far(p); play(S.clangRec, { at: f.at, dest: S.weapons, gain: 0.45 * f.k, rate: rnd(0.75, 0.9), send: 0.1, lowpass: Math.min(5000, f.lp) }); };
  api.canvas = (p) => { if (!S?.canvasRec) return; const f = far(p); play(S.canvasRec, { at: f.at, dest: S.weapons, gain: 0.5 * f.k, rate: 0.72, lowpass: Math.min(4500, f.lp) }); };
  api.heave = (p, v = 1) => { if (!S?.quakeRec) return; const f = far(p, 50); play(S.quakeRec, { at: f.at, dest: S.weapons, gain: 0.8 * v * f.k, rate: v < 1 ? 1.35 : 1, send: 0.1 }); }; // the ground giving way as something big comes up
  api.cough = () => { if (!S) return; const t = ctx.currentTime; for (const [d, g] of [[0, 0.3], [0.13, 0.2]]) play(S.popBuf, { at: t + d, gain: g, rate: rnd(0.55, 0.65), lowpass: 500, pan: 0.25 }); }; // the exhaust, as the tank stops
  api.menu = () => { if (S?.menuRec) play(S.menuRec, { dest: S.master, gain: 0.45 }); };
  api.reward = () => { if (S?.rewardRec) play(S.rewardRec, { dest: S.master, gain: 0.6 }); };
  api.rewardGo = () => { if (S?.rewardGoRec) play(S.rewardGoRec, { dest: S.master, gain: 0.3 }); };
  api.rewardSet = () => { if (S?.rewardSetRec) play(S.rewardSetRec, { dest: S.master, gain: 0.5 }); };
  api.hint = () => { // a hint comes up: the click and breath of a radio opening, like the crew talking to you
    if (!S) return;
    S.squelch ||= buffer(ctx, 0.12, (d) => { let lp = 0; for (let i = 0; i < d.length; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.3; d[i] = lp * Math.pow(1 - i / d.length, 0.7) + (i < 60 ? (1 - i / 60) * 0.6 : 0); } normalize(d, 0.8); });
    play(S.squelch, { dest: S.master, gain: 0.14, lowpass: 3000 });
  };
  api.gnaw = () => { if (!S) return; const g = ctx.currentTime; if (S.spiderBite) play(S.spiderBite, { at: g, dest: S.weapons, gain: 0.09, rate: rnd(1.5, 1.9), lowpass: 1800 }); };

  api.spider = (kind, p, amount = 1) => {
    if (!S) return;
    const B = spiderBufs();
    const tp = game.state?.pos;
    const dist = tp && p ? Math.hypot(p.x - tp.x, p.z - tp.z) : 50;
    const at = ctx.currentTime + dist / 343;
    const near = clamp(30 / (dist + 20), 0.03, 1);
    const muffle = clamp(9000 * 60 / (dist + 60), 400, 9000);
    if (kind === "step") play(B.step, { at, dest: S.weapons, gain: 0.3 * amount * near, rate: rnd(0.9, 1.1), lowpass: Math.min(muffle, 300) });
    // Gal's recording for its voice (attack, hurt, death); the code-made rasp only if it hasn't loaded
    else if (kind === "attack" || kind === "hiss") {
      const rec = S.spiderRec;
      const g = (kind === "attack" ? 0.9 : 0.4) * amount * near;
      if (rec) play(rec, { at, dest: S.weapons, gain: g, rate: kind === "attack" ? rnd(0.95, 1.02) : rnd(0.85, 1.0), send: 0.3, lowpass: muffle });
      else play(B.hiss, { at, dest: S.weapons, gain: g * 0.6, rate: rnd(0.85, 1.05), send: 0.3, lowpass: muffle });
    }
    else if (kind === "hurt") play(S.spiderHurt || S.spiderRec || B.hiss, { at, dest: S.weapons, gain: 0.7 * near, rate: S.spiderHurt ? rnd(0.95, 1.05) : 1.3, send: 0.3, lowpass: muffle });
    else if (kind === "die") { play(S.spiderDeath || S.spiderRec || B.hiss, { at, dest: S.weapons, gain: 0.8 * near, rate: S.spiderDeath ? 1 : 0.7, send: 0.4, lowpass: muffle }); play(B.step, { at: at + 1.2, dest: S.weapons, gain: 0.6 * near, rate: 0.6 }); }
    else if (kind === "bite") {
      if (S.spiderBite) { play(S.spiderBite, { dest: S.weapons, gain: 0.8, rate: rnd(0.93, 1.05), send: 0.3 }); play(B.step, { dest: S.weapons, gain: 0.35, rate: 0.7 }); } // + a low thump through the hull
      else play(B.bite, { dest: S.weapons, gain: 0.7, rate: rnd(0.9, 1.05), send: 0.3 });
      jolt += 2;
    }
    else if (kind === "tick") play(B.tick, { at, dest: S.weapons, gain: 0.12 * near, rate: rnd(0.8, 1.2), lowpass: muffle });
  };

  // ---------- the sound catalog (soundlist.js): one sound alone ----------
  // sounds that run all the time (engine, tracks, turret) are played by the game's own mixer, fed a made-up drive
  const SIMS = { // t = seconds since the start; [group heard, seconds, what the tank does]
    idle: ["engBus", 4, () => ({ speed: 0 })],
    drive: ["engBus", 9, (t) => ({ speed: Math.min(15, t * 1.9), throttle: 1 })],
    tracks: ["trackBus", 6, (t) => ({ speed: Math.min(11, t * 3), throttle: 1 })],
    squeal: ["trackBus", 5, () => ({ speed: 4, turn: 0.9, steer: 1 })],
    turret: ["turBus", 4, (t) => ({ turret: t < 3.3 ? TURRET_MAX : 0 })],
    gun: ["turBus", 3, (t) => ({ gun: t < 1.3 ? GUN_MAX : t < 2.6 ? -GUN_MAX : 0 })],
    chains: ["chainBus", 4, () => ({ swing: 2 })],
  };
  let sim = null;
  const BUSES = ["engBus", "trackBus", "turBus", "chainBus"];
  const endSim = () => { sim = null; if (S) for (const k of BUSES) set(S[k].gain, 1, 0.05); };
  api.simulate = (kind) => {
    const [bus, secs, f] = SIMS[kind]; if (!S || !api.preview) return;
    sim = { t: 0, secs, f, st: { speed: 0, turn: 0, turretYaw: 0, gunPitch: 0, pitch: 0, roll: 0 }, swing: 0, fresh: true };
    for (const k of BUSES) set(S[k].gain, k === bus ? 1 : 0, 0.02);
    api.preview.end = Math.max(api.preview.end, ctx.currentTime + secs);
  };
  api.stopPreview = () => {
    endSim(); if (!api.preview) return;
    for (const s of api.preview.nodes) try { s.stop(); } catch { /* already over */ }
    api.preview.nodes = []; api.preview.end = 0;
  };
  // the catalog page opened or closed: while it is open the tank itself keeps quiet
  api.catalog = (on) => { if (on) unlock(); api.stopPreview(); api.preview = on ? { nodes: [], end: 0 } : null; songLevel(); };
  api.previewLeft = () => (S && api.preview ? api.preview.end - ctx.currentTime : 0);

  // ---------- live mixing, every frame ----------
  let rpm = 0, load = 0, turbo = 0, gear = 0, shiftT = 0;
  let startT = 0; // engine start sequence clock
  // The engine stays off in the lobby; "Start playing" starts it with Gal's recording, and the running engine
  // fades in under the end of the recording.
  let engineOn = false, startRecT = 0, usingRec = false;
  api.engineStart = () => {
    unlock();
    if (!S || engineOn) return;
    engineOn = true; startRecT = 0; startT = 0;
    usingRec = !!S.startRec;
    if (usingRec) play(S.startRec, { dest: S.master, gain: 0.9, send: 0.15 });
  };
  api.engineStop = () => { engineOn = false; }; // for the opening scene: it starts again in front of the player
  api.startDemo = () => { if (S?.startRec) play(S.startRec, { dest: S.preview, gain: 0.9, send: 0.15 }); }; // the same start-up, for the catalog: the engine itself stays off
  let prevSpeed = 0, prevTurret = 0, prevGun = 0, prevPitch = 0, prevRoll = 0, turFrac = 0;
  let jolt = 0; let chainWait = 0;
  const nextHit = [null, null]; let mixed = game.state; // whose driving the mixer last followed
  const keyDown = (...c) => c.some((k) => game.keys?.has(k));

  game.scene.onBeforeRenderObservable.add(() => {
    if (!S || ctx.state !== "running") return;
    const dt = clamp(game.scene.getEngine().getDeltaTime() / 1000, 1e-3, 1 / 20); // same step as the driving code
    let st = game.state; const now = ctx.currentTime;
    let does = null;
    if (sim) {
      if ((sim.t += dt) > sim.secs) endSim();
      else {
        does = sim.f(sim.t); st = sim.st;
        st.speed = does.speed || 0; st.turn = does.turn || 0; st.turretYaw += (does.turret || 0) * dt; st.gunPitch += (does.gun || 0) * dt;
        if (sim.fresh) { sim.fresh = false; prevSpeed = st.speed; prevTurret = prevGun = prevPitch = prevRoll = 0; }
      }
    }
    if (st === game.state && mixed !== st) { prevSpeed = st.speed; prevTurret = st.turretYaw; prevGun = st.gunPitch; prevPitch = st.pitch; prevRoll = st.roll; }
    mixed = st;
    const v = st.speed, av = Math.abs(v), sp = av / MAX_SPEED;
    const turn = Math.abs(st.turn);
    const throttle = does ? does.throttle || 0 : clamp((keyDown("KeyW", "ArrowUp") ? 1 : 0) - (keyDown("KeyS", "ArrowDown") ? 1 : 0) + (game.touch?.throttle || 0), -1, 1);
    const steer = does ? does.steer || 0 : clamp(Math.abs((keyDown("KeyA", "ArrowLeft") ? 1 : 0) - (keyDown("KeyD", "ArrowRight") ? 1 : 0) + (game.touch?.steer || 0)), 0, 1);
    const acc = (av - Math.abs(prevSpeed)) / dt; prevSpeed = v;

    // --- engine start: starter whirs, engine catches, revs up, settles to idle ---
    startRecT += dt;
    const on = !engineOn ? 0 : usingRec ? clamp((startRecT - 2.6) / 1.4, 0, 1) : 1;
    set(S.vehicle.gain, sim ? 1 : api.preview ? 0 : on, 0.15);
    if (usingRec && startRecT < 2.6) startT = 1.3; // the recording does the cranking; the made-in-code engine just idles in after it
    startT += dt;
    let starting = 0;
    if (startT < 1.3) { starting = 1; rpm = 120 + startT * 150; }
    set(S.starterG.gain, startT < 1.3 ? 0.045 : 0, 0.05);
    S.starter.frequency.value = 35 + Math.min(startT, 1.3) * 20;

    // --- gearbox: pick the gear from road speed, with shifts ---
    if (!starting) {
      const top = GEARS[gear];
      if (av > top * 0.92 && gear < GEARS.length - 1 && throttle > 0) { gear++; shiftT = 0.35; }
      else if (gear > 0 && av < GEARS[gear - 1] * 0.55) { gear--; shiftT = 0.2; }
      shiftT = Math.max(0, shiftT - dt);
      const lo = gear ? GEARS[gear - 1] * 0.5 : 0;
      const inGear = clamp((av - lo) / (GEARS[gear] - lo), 0, 1);
      const demand = Math.max(Math.abs(throttle), steer);
      let target = demand > 0 ? 1050 + inGear * 1450 : ENGINE_IDLE + inGear * 500;
      if (demand > 0 && av < 3) target = Math.max(target, 1500 + 400 * demand); // pulling away: revs flare under strain
      if (steer > 0 && av < 2) target = Math.max(target, 1600); // pivot turn takes a lot of power
      if (startT < 3) target = Math.max(target, 1250 - (startT - 1.3) * 300); // first revs after it catches
      if (shiftT > 0) target *= 0.75;
      target = clamp(target, ENGINE_IDLE, ENGINE_MAX);
      rpm += (target - rpm) * (1 - Math.exp(-dt * (target > rpm ? 3 : 2.2)));

      // effort: big when pulling away / speeding up, medium cruising, low when coasting
      let wantLoad = 0.08;
      if (demand > 0) wantLoad = 0.35 + 0.25 * sp + 0.5 * clamp(acc / 5, 0, 1) + 0.25 * steer * (1 - sp);
      if (throttle > 0 && av < 4) wantLoad = Math.max(wantLoad, 0.9);
      if (shiftT > 0) wantLoad *= 0.4;
      load += (clamp(wantLoad, 0, 1) - load) * (1 - Math.exp(-dt * 5));
    }
    turbo += (load * (rpm / ENGINE_MAX) - turbo) * (1 - Math.exp(-dt * 1.2)); // turbo lags

    const rate = Math.max(rpm, 1) / BASE_RPM;
    S.engIdle.playbackRate.setTargetAtTime(rate, now, 0.03);
    S.engLoad.playbackRate.setTargetAtTime(rate, now, 0.03);
    const rf = clamp((rpm - ENGINE_IDLE) / (ENGINE_MAX - ENGINE_IDLE), 0, 1);
    set(S.engIdleG.gain, 1 - load * 0.8);
    set(S.engLoadG.gain, load);
    set(S.engLP.frequency, starting ? 300 : 500 + 1600 * load + 900 * rf);
    // distance to the camera changes loudness a little
    const near = clamp(1.25 - (game.view?.dist ?? 13) / 40, 0.5, 1.1);
    // blend: the recording takes over as the tank works and moves; the made-in-code engine stays under it
    const rec = S.rec && !starting ? clamp(0.25 + 0.75 * Math.max(load, clamp(av / 6, 0, 1)), 0, 1) : 0;
    if (S.rec) S.rec.playbackRate.setTargetAtTime(0.82 + 0.38 * rf, now, 0.08);
    set(S.recG.gain, rec * (0.1 + 0.16 * load + 0.08 * rf) * near);
    set(S.engOut.gain, (starting ? 0.05 : 0.07 + 0.11 * load + 0.06 * rf) * near * (1 - 0.45 * rec));
    set(S.roarG.gain, (0.012 + 0.06 * load * (0.4 + rf)) * near);
    S.roarBP.frequency.setTargetAtTime(180 + 260 * rf, now, 0.1);
    S.turbo.frequency.setTargetAtTime(2200 + 4200 * turbo, now, 0.1);
    set(S.turboG.gain, 0.012 * turbo * near, 0.2);
    S.turboAirBP.frequency.setTargetAtTime(1800 + 2500 * turbo, now, 0.1);
    set(S.turboAirG.gain, 0.05 * turbo * near, 0.2);
    S.gearOsc.frequency.setTargetAtTime(60 + av * 38, now, 0.05);
    set(S.gearG.gain, 0.012 * clamp(av / 3, 0, 1) * near);

    // --- tracks ---
    const vL = Math.abs(v - st.turn * 1.52), vR = Math.abs(v + st.turn * 1.52);
    const fastest = Math.max(vL, vR);
    // separate clanks at low speed, fading into the continuous rattle as speed builds
    const discrete = 1 - clamp((fastest - 3) / 4, 0, 1);
    // (made-in-code link clanks and rattle switched off: Gal heard a "wooden jingle". Gal's real track recording does the tracks.)
    if (false) [vL, vR].forEach((sv, side) => {
      const hz = sv / LINK_PITCH;
      if (hz < 0.8 || discrete <= 0.01) { nextHit[side] = null; return; }
      if (nextHit[side] === null || nextHit[side] < now) nextHit[side] = now + rnd(0, 1 / hz);
      while (nextHit[side] < now + 0.12) {
        const heavy = Math.random() < 0.12;
        play(S.clanks[Math.floor(rnd(0, S.clanks.length))], {
          at: nextHit[side], gain: (heavy ? 0.5 : rnd(0.15, 0.32)) * discrete * near, rate: rnd(0.85, 1.1) * (heavy ? 0.8 : 1),
          pan: side ? 0.35 : -0.35, dest: S.trackHits,
        });
        nextHit[side] += (1 / hz) * rnd(0.85, 1.15);
      }
    });
    const rattleOn = clamp((fastest - 2) / 5, 0, 1);
    S.rattle.playbackRate.setTargetAtTime(clamp(fastest / LINK_PITCH / 90, 0.5, 1.15), now, 0.1);
    // the real track recording leads the rattle once it has loaded; the made-in-code clanks stay for slow speeds
    if (S.trackRec) {
      S.trackRec.playbackRate.setTargetAtTime(clamp(0.6 + 0.6 * clamp(fastest / 12, 0, 1), 0.6, 1.2), now, 0.1);
      set(S.trackRecG.gain, clamp((fastest - 0.3) / 2.5, 0, 1) * (0.16 + 0.14 * sp) * near, 0.12);
    }
    set(S.rattleG.gain, 0, 0.12);
    set(S.rumbleG.gain, clamp(fastest / 4, 0, 1) * (0.25 + 0.25 * sp) * near, 0.12);
    set(S.sandG.gain, (0.1 * clamp(fastest / 3, 0, 1) + 0.12 * sp + 0.12 * turn) * near, 0.12);
    S.sandBP.frequency.setTargetAtTime(800 + 900 * sp, now, 0.2);
    const squeal = clamp(turn * 1.2, 0, 1) * clamp(fastest / 2, 0, 1);
    set(S.squealG.gain, (0.05 * squeal + 0.008 * sp) * (0.6 + 0.4 * Math.sin(now * 3.1) * Math.sin(now * 1.7)) * near, 0.1);
    S.squealBP.frequency.setTargetAtTime(2600 + 500 * Math.sin(now * 0.9), now, 0.2);

    // --- turret + gun drives ---
    let dYaw = st.turretYaw - prevTurret; prevTurret = st.turretYaw;
    dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
    const want = clamp(Math.abs(dYaw / dt) / TURRET_MAX, 0, 1);
    turFrac += (want - turFrac) * (1 - Math.exp(-dt * 12));
    // (no clunk when it starts or stops: Gal heard it as an odd metallic knock)
    S.turOsc.frequency.setTargetAtTime(70 + 230 * turFrac, now, 0.05);
    S.turOsc2.frequency.setTargetAtTime((70 + 230 * turFrac) * 6.5, now, 0.05);
    if (S.turRec) {
      S.turRec.playbackRate.setTargetAtTime(0.8 + 0.35 * turFrac, now, 0.05);
      set(S.turRecG.gain, 0.3 * turFrac * near, 0.04);
    }
    set(S.turG.gain, 0.16 * turFrac * near * (S.turRec ? 0.5 : 1), 0.04);
    const gunRate = clamp(Math.abs((st.gunPitch - prevGun) / dt) / GUN_MAX, 0, 1); prevGun = st.gunPitch;
    S.gunOsc.frequency.setTargetAtTime(160 + 260 * gunRate, now, 0.05);
    set(S.gunG.gain, 0.07 * gunRate * near, 0.04);

    // --- chains: they swing and tap the hull on bumps, starts, stops and turret moves ---
    const bump = Math.abs(st.pitch - prevPitch) / dt + Math.abs(st.roll - prevRoll) / dt; prevPitch = st.pitch; prevRoll = st.roll;
    jolt += (bump * 0.6 + Math.abs(acc) * 0.04 + sp * 0.25) * dt * 4;
    jolt *= Math.exp(-dt * 2);
    // Gal's chain recording (2026-12-22): only while the chains really swing, short pieces of the rattle,
    // kept well under the engine and tracks so it never turns into a constant jingle
    const swing = does ? does.swing || 0 : window.__game?.chains?.swing || 0;
    chainWait -= dt;
    if (S.chainRec && chainWait <= 0 && swing > 0.6) { // steady cruising sways them ~0.5: no sound then
      const len = rnd(0.35, 0.8), off = rnd(0, S.chainRec.duration - len), at = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = S.chainRec; src.playbackRate.value = rnd(0.92, 1.08);
      const g = ctx.createGain(), pn = ctx.createStereoPanner(); pn.pan.value = rnd(-0.35, 0.35);
      const vol = clamp((swing - 0.6) * 0.06, 0.015, 0.07) * near;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.04); g.gain.setValueAtTime(vol, at + len - 0.12); g.gain.linearRampToValueAtTime(0, at + len);
      src.connect(g).connect(pn).connect(S.chainBus); src.start(at, off, len + 0.05);
      chainWait = len * rnd(0.7, 1.3);
    }
    // (the old synthesized chain jingle stays off: Gal found it sounded like bamboo wind chimes)
    if (false && Math.random() < clamp(jolt * 0.06, 0, 0.5)) {
      play(S.jingles[Math.floor(rnd(0, S.jingles.length))], { gain: clamp(0.05 + jolt * 0.02, 0.05, 0.14) * near, pan: rnd(-0.4, 0.4), rate: rnd(0.9, 1.1) });
      jolt *= 0.6;
    }

    api.debug = { cannonRec: !!S.cannonRec, rec: !!S.rec, trackRec: !!S.trackRec, turRec: !!S.turRec, rpm: Math.round(rpm), load: +load.toFixed(2), gear: gear + 1, turbo: +turbo.toFixed(2), turret: +turFrac.toFixed(2) };
  });

  return api;
}
