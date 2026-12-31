// Radio (קשר) bar (Gal 2026-12-21, from Gal's sketch): while a radio command plays, a long pill appears
// top-right, in the same see-through fill as the fire buttons, with sound bars that follow the voice.
// The voice goes through a tank-radio chain: narrow band (300-3000 Hz, like a military headset),
// a little crunch, a squelch click + short static at the start and end of every transmission.
// The voice of קודקוד is recorded clean (src/assets/voice) and gets all its dirt here: __game.radio.play(url). __game.radio.demo() plays static only, to see the bar.
import blowUrl from "./assets/kod-blow.mp3?url"; // two short breaths into the microphone
const N = 26; // bars
const HISS = 0.06, SINK = 0.4; // how loud the hiss under the voice is, and how much of the voice is left when the signal sinks

export function initRadio(game) {
  const bar = document.createElement("div");
  bar.id = "radioBar";
  const cv = document.createElement("canvas");
  bar.appendChild(cv);
  document.body.appendChild(bar);
  const g = cv.getContext("2d");
  let talking = null, noise = null, puffs = null, turn = 0, an = null, data = null, raf = 0, endAt = 0, level = new Float32Array(N);

  const sound = () => game.sound && game.sound.ready && game.sound.ctx && game.sound._parts ? game.sound : null;

  function chain(ctx, out) {
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 300;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3000;
    const mid = ctx.createBiquadFilter(); mid.type = "peaking"; mid.frequency.value = 1600; mid.gain.value = 5;
    const crunch = ctx.createWaveShaper(); const c = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); }
    crunch.curve = c;
    const gain = ctx.createGain(); gain.gain.value = 0.9;
    an = ctx.createAnalyser(); an.fftSize = 256; an.smoothingTimeConstant = 0.55;
    data = new Uint8Array(an.frequencyBinCount);
    hp.connect(lp).connect(mid).connect(crunch).connect(gain);
    gain.connect(an); gain.connect(out);
    return hp;
  }
  // squelch: a click and a short hiss burst, as the press-to-talk key opens or closes
  function squelch(ctx, dest, t, long) {
    const len = Math.floor(ctx.sampleRate * (long ? 0.22 : 0.12)), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.35 * Math.pow(1 - i / len, 0.6) + (i < 60 ? (1 - i / 60) * 0.8 : 0);
    const s = ctx.createBufferSource(); s.buffer = b; s.connect(dest); s.start(t);
  }

  // the dirt of a field radio net under the voice, for as long as the key is held (Gal 31.12.2026: a bit more of it): hiss that
  // breathes, crackles, and now and then the signal sinks for a moment while the hiss comes up. Short orders in a fight do not
  // sink, and it never goes silent, so no word is lost. Returns the gain the voice goes through
  function dirt(ctx, dest, t, sec, lead = 0) {
    const rate = ctx.sampleRate, len = Math.floor(rate * (sec + 0.15)), b = ctx.createBuffer(1, len, rate), d = b.getChannelData(0), voice = ctx.createGain(), sinks = [];
    if (sec - lead > 1.6) for (let x = lead + 0.5 + Math.random() * 0.8; x < sec - 0.4; x += 1.3 + Math.random() * 1.4) sinks.push(x);
    for (const x of sinks) { const g = voice.gain, a = t + x; g.setValueAtTime(1, a); g.linearRampToValueAtTime(SINK, a + 0.02); g.setValueAtTime(SINK, a + 0.07); g.linearRampToValueAtTime(1, a + 0.11); }
    const ph = Math.random() * 9; let pop = 0, next = 0;
    for (let i = 0; i < len; i++) {
      const x = i / rate, low = sinks.some((k) => x > k && x < k + 0.1) ? 2.4 : 1;
      if (i >= next) { pop = (0.25 + Math.random() * 0.5) * (Math.random() < 0.5 ? -1 : 1); next = i + rate * (Math.random() < 0.45 ? 0.006 + Math.random() * 0.02 : 0.08 + Math.random() * 0.35); } // crackles come in little groups
      pop *= 0.985; d[i] = (Math.random() * 2 - 1) * HISS * low * (0.75 + 0.25 * Math.sin(x * 7 + ph) * Math.sin(x * 2.3)) + pop * (Math.random() * 2 - 1);
    }
    const s = noise = ctx.createBufferSource(); s.buffer = b; s.connect(dest); s.start(t); voice.connect(dest);
    return voice;
  }

  function show(on) { bar.classList.toggle("on", on); if (on && !raf) raf = requestAnimationFrame(draw); }
  function draw() {
    raf = 0;
    const r = bar.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    g.clearRect(0, 0, W, H);
    if (an) an.getByteFrequencyData(data);
    const live = performance.now() < endAt;
    const padX = H * 0.6, step = (W - padX * 2) / N, bw = Math.max(2, step * 0.42);
    g.fillStyle = "rgba(255,250,235,.92)"; g.lineCap = "round";
    for (let i = 0; i < N; i++) {
      // voice energy sits low; spread the useful bins (~300-3000 Hz) over the bars, mirrored from the middle
      const k = Math.abs(i - (N - 1) / 2) / ((N - 1) / 2), bin = 2 + Math.floor((1 - k) * 22);
      const v = live && data ? Math.max(0, (data[bin] - 90) / 165) : 0; // quiet hiss stays low, the voice jumps
      level[i] += (v - level[i]) * 0.6;
      const h = Math.max(bw, level[i] * H * 0.72);
      const x = padX + i * step + (step - bw) / 2;
      g.beginPath(); g.roundRect(x, (H - h) / 2, bw, h, bw / 2); g.fill();
    }
    if (live || level.some((v) => v > 0.01)) raf = requestAnimationFrame(draw);
    else show(false);
  }

  const cache = new Map();
  const api = {
    // play one recorded command through the radio. open: he starts a new transmission, so first he blows twice into the microphone,
    // as people do to hear that the net works (Gal 31.12.2026). Returns how long it all takes, in s
    async play(url, open = false) {
      const s = sound(); if (!s) return false;
      const ctx = s.ctx;
      const load = async (u) => { if (!cache.has(u)) cache.set(u, await fetch(u).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))); return cache.get(u); };
      const mine = ++turn, [buf, blow] = await Promise.all([load(url), open ? load(blowUrl) : null]); if (mine !== turn) return 0; // cut off while it was loading
      const lead = blow ? blow.duration : 0, sec = lead + buf.duration;
      const inp = chain(ctx, s._parts.master), t = ctx.currentTime + 0.05;
      squelch(ctx, inp, t, false);
      const src = talking = ctx.createBufferSource(); src.buffer = buf; src.connect(dirt(ctx, inp, t + 0.05, sec, lead)); src.start(t + 0.1 + lead);
      if (blow) { const b = puffs = ctx.createBufferSource(); b.buffer = blow; b.connect(inp); b.start(t + 0.1); }
      squelch(ctx, inp, t + 0.12 + sec, true);
      endAt = performance.now() + (0.4 + sec) * 1000;
      show(true);
      return sec;
    },
    // cut off in the middle
    stop() { turn++; for (const s of [talking, noise, puffs]) try { s?.stop(); } catch { /* it has ended by itself */ } talking = noise = puffs = null; endAt = 0; },
    // placeholder until Gal's recordings: an open channel with static, to see the bar working
    demo(sec = 2.2) {
      const s = sound(); if (!s) return false;
      const ctx = s.ctx, inp = chain(ctx, s._parts.master), t = ctx.currentTime + 0.05;
      const len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) { const ts = i / ctx.sampleRate; d[i] = (Math.random() * 2 - 1) * 0.12 * (0.55 + 0.45 * Math.sin(ts * 9) * Math.sin(ts * 2.3)); }
      squelch(ctx, inp, t, false);
      const src = ctx.createBufferSource(); src.buffer = b; src.connect(inp); src.start(t + 0.1);
      squelch(ctx, inp, t + 0.12 + sec, true);
      endAt = performance.now() + (0.4 + sec) * 1000;
      show(true);
      return true;
    },
    get level() { return data ? Math.max(...data) : -1; }, // for tests
    get playing() { return performance.now() < endAt; },
  };
  game.radio = api;
  // ?radio in the address: show the bar with static every 8 s, to look at it before the recordings exist
  if (/[?&]radio\b/.test(location.search)) setInterval(() => { if (!document.body.classList.contains("lobby") && !api.playing) api.demo(); }, 8000);
  return api;
}
