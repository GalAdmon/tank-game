// Lobby: the first screen. "Start playing" and "Practice", and behind the menu button in the top left corner (Gal 2026-12-27)
// the sound catalog, Credits (attribution) and Settings.
// The live game runs behind it, with the camera slowly circling the tank.
// The menu button (top left) during play comes back here.
import { CREDITS } from "./credits.js";
import { setupCatalog } from "./catalog.js";
import { TITLES } from "./story.js";

const KEY = "tankSettings";
const isTouch = matchMedia("(pointer: coarse)").matches;
// iPhone/iPad Safari can't go full screen from a web page; opened from the home screen it runs like an app
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = navigator.standalone === true || matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches;
const iosBrowser = isIOS && !standalone;

// keep the screen from dimming or locking while playing (no web page can set the brightness itself)
let wakeLock = null;
const keepAwake = async () => {
  try { if ("wakeLock" in navigator && !wakeLock && !document.hidden) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => (wakeLock = null)); } } catch { /* not allowed here */ }
};
document.addEventListener("visibilitychange", () => { if (!document.hidden && !document.body.classList.contains("lobby")) keepAwake(); });

export function setupLobby(game, { quality, touch }) {
  const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
  const set = { graphics: "auto", fps: true, volume: 0.7, abilities: "learn", ...saved };
  const save = () => localStorage.setItem(KEY, JSON.stringify(set));

  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const link = (u) => /^https?:\/\//.test(u.split(" ")[0]) ? `<a href="${esc(u.split(" ")[0])}" target="_blank" rel="noopener">${esc(u)}</a>` : esc(u);
  const seg = (name, opts, cur) => `<div class="seg" data-name="${name}">${opts.map(([v, l]) =>
    `<button data-v="${v}" class="${v === cur ? "on" : ""}">${l}</button>`).join("")}</div>`;

  const el = document.createElement("div");
  el.id = "lobby";
  el.innerHTML = `
    <div class="page main" dir="rtl">
      <h1 lang="he" class="glitch" aria-label="מרכבה"><svg class="gR" viewBox="0 0 1120 173" aria-hidden="true"><path d="M1062 0h58v173h-58zM136 0h58v173h-58zM838 0h58v173h-58zM614 0h58v173h-58zM360 0h58v173h-58zM1014 115h101v58h-101zM926 0h141v58h-141zM0 0h141v58h-141zM702 0h141v58h-141zM478 0h141v58h-141zM224 0h141v58h-141zM478 115h141v58h-141zM224 115h224v58h-224zM926 0h58v173h-58zM0 88h58v85h-58z" fill="currentColor"/></svg><svg class="gC" viewBox="0 0 1120 173" aria-hidden="true"><path d="M1062 0h58v173h-58zM136 0h58v173h-58zM838 0h58v173h-58zM614 0h58v173h-58zM360 0h58v173h-58zM1014 115h101v58h-101zM926 0h141v58h-141zM0 0h141v58h-141zM702 0h141v58h-141zM478 0h141v58h-141zM224 0h141v58h-141zM478 115h141v58h-141zM224 115h224v58h-224zM926 0h58v173h-58zM0 88h58v85h-58z" fill="currentColor"/></svg><svg class="gM" viewBox="0 0 1120 173" aria-hidden="true"><path d="M1062 0h58v173h-58zM136 0h58v173h-58zM838 0h58v173h-58zM614 0h58v173h-58zM360 0h58v173h-58zM1014 115h101v58h-101zM926 0h141v58h-141zM0 0h141v58h-141zM702 0h141v58h-141zM478 0h141v58h-141zM224 0h141v58h-141zM478 115h141v58h-141zM224 115h224v58h-224zM926 0h58v173h-58zM0 88h58v85h-58z" fill="currentColor"/></svg><i class="noise" aria-hidden="true"></i></h1><p class="sub">מדבר אינסופי. טנק אחד.</p>
      <button class="primary" data-go="play"></button>
      <button class="played" data-go="ask">התחל מההתחלה</button>
      <button class="played" data-go="train">אימון</button>
      ${iosBrowser ? `<p class="tip">מסך מלא באייפון: לחץ על שיתוף, בחר <b>הוספה למסך הבית</b> ופתח משם. הגבר בהירות במרכז הבקרה.</p>` : ""}
    </div>
    <div class="ask" dir="rtl" role="dialog" aria-modal="true" aria-labelledby="askTitle"><div>
      <b id="askTitle">להתחיל מההתחלה?</b><p>כל ההתקדמות במשחק תימחק.</p>
      <button data-go="unask">ביטול</button><button class="wipe" data-go="restart">מחק והתחל</button>
    </div></div>
    <div class="page settings" dir="rtl">
      <h2>הגדרות</h2>
      <label>סאונד</label>${seg("sound", [["on", "פועל"], ["off", "כבוי"]], game.sound?.muted ? "off" : "on")}
      <label>עוצמה</label><input type="range" min="0" max="1" step="0.05" value="${set.volume}" id="setVol">
      <label>גרפיקה</label>${seg("graphics", [["auto", "אוטומטי"], ["low", "נמוכה"], ["medium", "בינונית"], ["high", "גבוהה"]], set.graphics)}
      <label>מד FPS</label>${seg("fps", [["on", "הצג"], ["off", "הסתר"]], set.fps ? "on" : "off")}
      <label>יכולות</label>${seg("abilities", [["learn", "נפתחות בהדרגה"], ["all", "הכל פתוח"]], set.abilities)}
      <label>עלילה</label><div class="seg">${TITLES.slice(1).map((t, i) => `<button data-stage="${i + 1}">${i + 1}. ${t}</button>`).join("")}</div>
      <label>תרגול</label><div class="seg"><button data-try="range">מטווח</button><button data-try="spider">עכביש</button><button data-try="ambush">מארב עכביש</button><button data-try="brood">עכבישונים</button><button data-try="thief">טנדר</button><button data-try="atambush">מארב נ״ט</button><button data-try="squad">חוליית RPG</button><button data-try="soldiers">חיילים</button></div>
      <label>רמזים</label><div class="seg"><button data-hints="reset">הצג שוב מההתחלה</button></div>
      <button class="back" data-go="main">חזרה</button>
    </div>
    <div class="page sounds" dir="rtl"></div>
    <div class="page credits" dir="ltr" lang="en">
      <h2>Credits</h2>
      <p class="why">Made with things other people shared for free. Their licences ask us to name them:</p>
      <div class="list">${CREDITS.map((c) => `<div class="item"><b>${esc(c.what)}</b> by ${esc(c.by)}<br>
        ${link(c.source)}<br>Licence: <a href="${esc(c.licenseUrl)}" target="_blank" rel="noopener">${esc(c.license)}</a>${c.changes ? `<br>Changes: ${esc(c.changes)}` : ""}</div>`).join("")}
        <div class="item">Everything else (the other sounds, sand, dust and sky) is made by the game itself.</div></div>
      <button class="back" data-go="main">Back</button>
    </div>`;
  const BARS = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14"/></svg>`;
  el.insertAdjacentHTML("beforeend", `<button id="burger" aria-label="תפריט" aria-expanded="false" aria-controls="burgerList">${BARS}</button>
    <div id="burgerList" dir="rtl"><button data-go="sounds">קטלוג סאונד</button><button data-go="credits">קרדיטים</button><button data-go="settings">הגדרות</button></div>`);
  document.body.appendChild(el);
  const burger = el.querySelector("#burger");
  const unfold = (on) => { el.classList.toggle("unfolded", on); burger.setAttribute("aria-expanded", on); };
  // title glitch bursts (Gal 2026-12-21): calm most of the time; every few seconds a short TV-style tear
  {
    const h = el.querySelector("h1.glitch"), main = h.querySelector(".gM"), R = h.querySelector(".gR"), C = h.querySelector(".gC");
    const NS = 7, slices = [];
    for (let i = 0; i < NS; i++) { // each band is an HTML box holding a copy (clip-path on the svg itself is unreliable)
      const box = document.createElement("i"); box.className = "slice";
      const c = main.cloneNode(true); c.removeAttribute("class"); box.appendChild(c); h.appendChild(box); slices.push(box);
    }
    const scan = document.createElement("i"); scan.className = "scan"; h.appendChild(scan);
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frame = () => {
      // random band edges top to bottom; most bands stay put, a few jump sideways
      const cuts = [0, ...Array.from({ length: NS - 1 }, () => Math.random() * 100).sort((a, b) => a - b), 100];
      const w = h.offsetWidth;
      slices.forEach((sl, i) => {
        const jump = Math.random() < 0.35 ? (Math.random() < 0.5 ? -1 : 1) * w * (0.012 + Math.random() * 0.035) : 0;
        sl.style.clipPath = `inset(${cuts[i]}% -10% ${100 - cuts[i + 1]}% -10%)`;
        sl.style.transform = `translateX(${jump.toFixed(1)}px)`;
      });
      const tear = (Math.random() * 3 + 2).toFixed(1);
      R.style.transform = `translate(-${tear}px, ${(Math.random() - 0.5) * 2}px)`;
      C.style.transform = `translate(${tear}px, ${(Math.random() - 0.5) * 2}px)`;
      h.style.transform = `translateX(${((Math.random() - 0.5) * 4).toFixed(1)}px)`;
    };
    const burst = () => {
      if (!calm && el.style.display !== "none" && !document.hidden) {
        h.classList.add("burst");
        const n = 3 + Math.floor(Math.random() * 4);
        for (let k = 0; k < n; k++) setTimeout(frame, k * 55);
        setTimeout(() => { if (h._hold) return; h.classList.remove("burst"); R.style.transform = C.style.transform = h.style.transform = ""; }, n * 55 + 30);
      }
      setTimeout(burst, 2500 + Math.random() * 4500);
    };
    setTimeout(burst, 1800);
    h._glitchFrame = frame; // for tests
  }
  const menuBtn = document.createElement("button");
  menuBtn.id = "menuBtn"; menuBtn.title = "תפריט"; menuBtn.setAttribute("aria-label", "תפריט");
  menuBtn.innerHTML = BARS;
  document.body.appendChild(menuBtn);

  // apply saved settings
  const applySettings = () => {
    quality.setForced(set.graphics === "auto" ? null : set.graphics);
    quality.showMeter(set.fps);
    game.sound?.setVolume?.(set.volume);
    game.everything = new URLSearchParams(location.search).has("all") || set.abilities === "all";
    if (game.everything && !game.training) game.unlockAll = true; // the practice shows its lessons all the same
  };
  applySettings();

  const catalog = setupCatalog(game, el.querySelector(".page.sounds"));
  const show = (page) => {
    unfold(false); el.classList.toggle("home", page === "main");
    catalog.open(page === "sounds");
    for (const p of el.querySelectorAll(".page")) p.style.display = p.classList.contains(page) ? "flex" : "none";
  };
  const ask = (on) => { el.classList.toggle("asking", on); if (on) el.querySelector("[data-go=unask]").focus({ preventScroll: true }); };
  const first = () => play(game.story.played ? game.enter : game.restart); // the green button
  const open = () => {
    document.body.classList.add("lobby"); el.style.display = "flex"; show("main"); ask(false);
    // the first time there is only one thing to do. After that the game goes on from where the player got to (story.js)
    const played = game.story.played; el.classList.toggle("fresh", !played); el.querySelector("[data-go=play]").textContent = played ? "המשך" : "התחל";
    game.sound?.lobbySong?.(true);
    game.freezeTurret = true; // the turret holds still while the camera circles
    document.exitPointerLock?.();
  };
  const play = (begin = game.enter) => {
    begin?.(); // where the tank stands and what is going on (main.js)
    catalog.open(false);
    document.body.classList.remove("lobby"); el.style.display = "none";
    game.view.yaw = game.state.heading + game.state.turretYaw; // camera back behind the gun
    game.freezeTurret = false;
    keepAwake();
    game.sound?.lobbySong?.(false);
    if (!game.cut.on) game.sound?.engineStart?.(); // the engine starts when you start playing (in the opening scene: a little later, where it is seen)
    if (!game.cut.on) game.antennas?.release?.(); // and the crew unties the antennas so they stand up
    if (isTouch && touch?.startPlay) touch.startPlay(false); // tilt steering removed (Gal: confusing); the left thumb steers
    else game.canvas?.focus();
    if (isTouch && !isIOS && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {}); // Android etc.
  };

  el.addEventListener("click", (e) => {
    if (e.target.closest("button:not(.snd)")) game.sound?.menu?.();
    const go = e.target.closest("[data-go]")?.dataset.go;
    if (e.target.closest("#burger")) { unfold(!el.classList.contains("unfolded")); return; }
    if (!go) unfold(false);
    if (go === "ask" || go === "unask") { ask(go === "ask"); return; } if (go === "restart") { ask(false); play(game.restart); return; }
    if (go === "play") first(); else if (go === "train") play(game.train); else if (go) show(go);
    const drill = e.target.closest("[data-try]")?.dataset.try;
    if (drill) { play(() => game.practice?.(drill)); return; }
    const stage = e.target.closest("[data-stage]")?.dataset.stage;
    if (stage) { play(() => { if (+stage === 2) game.story.again(); game.playStage?.(+stage); }); return; }
    const again = e.target.closest("[data-hints]");
    if (again) { game.learn?.reset(); again.textContent = "הרמזים יופיעו שוב"; return; }
    const b = e.target.closest(".seg button");
    if (b) {
      const name = b.parentElement.dataset.name, v = b.dataset.v;
      for (const x of b.parentElement.children) x.classList.toggle("on", x === b);
      if (name === "sound") game.sound?.setMuted?.(v === "off");
      if (name === "graphics") set.graphics = v;
      if (name === "abilities") set.abilities = v;
      if (name === "fps") set.fps = v === "on";
      save(); applySettings();
    }
  });
  el.querySelector("#setVol").addEventListener("input", (e) => { set.volume = +e.target.value; save(); applySettings(); });
  menuBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
  menuBtn.addEventListener("click", (e) => { e.stopPropagation(); open(); });

  // while the lobby is open the keyboard doesn't drive, and the camera slowly circles the tank
  addEventListener("keydown", (e) => {
    if (!document.body.classList.contains("lobby")) return;
    e.stopImmediatePropagation();
    if (e.code === "Escape") { unfold(false); ask(false); }
    if (e.code === "Enter" && !e.target.closest?.("button") && el.querySelector(".main").style.display !== "none" && !el.classList.contains("asking")) first();
  }, true);
  game.scene.onBeforeRenderObservable.add(() => {
    if (document.body.classList.contains("lobby")) game.view.yaw += game.scene.getEngine().getDeltaTime() * 0.00012;
  });

  open();
  return { open };
}
