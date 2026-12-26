// The sound catalog (Gal 2026-12-24): a page in the lobby with every sound in the game. Press one to hear it alone,
// played by the same code the game uses, or play them all one after the other. The list itself is in soundlist.js.
import { allSounds } from "./soundlist.js";

const AWAY = 25; // m in front of the tank: where a hit, a spider or a falling pole is heard from
const GAP = 0.6; // s of quiet between two sounds when playing them all
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function setupCatalog(game, page) {
  let items = [], cur = -1, all = false, timers = [], poll = 0, opened = false;
  const later = (f, s) => timers.push(setTimeout(f, s * 1000));

  const draw = () => {
    const groups = allSounds(game.sound); items = groups.flatMap((g) => g.list);
    let i = 0;
    page.innerHTML = `<div class="bar"><h2>קטלוג סאונד</h2><button class="all snd-all">השמע הכל</button><button data-go="main">חזרה</button></div>
      <p class="muted">הסאונד כבוי. מדליקים אותו בהגדרות.</p>
      <div class="list">${groups.map((g) => `<h3>${esc(g.group)}</h3>` + g.list.map((x) => `<button class="snd" data-i="${i++}">
        <svg viewBox="0 0 20 20" aria-hidden="true"><path class="go" d="M4 2l14 8-14 8z"/><path class="stop" d="M4 4h12v12H4z"/></svg>
        <span><b>${esc(x.name)}</b><small>${esc(x.what)}</small></span>${x.fresh ? "<i>חדש</i>" : ""}</button>`).join("")).join("")}</div>`;
  };
  const mark = () => {
    for (const b of page.querySelectorAll(".snd")) b.classList.toggle("on", +b.dataset.i === cur);
    const a = page.querySelector(".snd-all"); a.classList.toggle("on", all); a.textContent = all ? "עצור" : "השמע הכל";
  };
  const hush = () => { timers.forEach(clearTimeout); timers = []; clearInterval(poll); game.sound?.stopPreview?.(); cur = -1; };
  const stop = () => { hush(); all = false; mark(); };

  const play = (i) => {
    hush(); const x = items[i], s = game.sound; cur = i; mark();
    if (all) page.querySelector(`[data-i="${i}"]`).scrollIntoView({ block: "center", behavior: "smooth" });
    const p = game.state.pos, h = game.state.heading, at = { x: p.x + Math.sin(h) * AWAY, y: 0, z: p.z + Math.cos(h) * AWAY };
    const n = x.times || 1, last = (n - 1) * (x.every || 0);
    const once = () => { try { x.play(s, at, game); } catch (e) { console.warn("sound catalog:", x.id, e); } };
    once(); for (let k = 1; k < n; k++) later(once, k * x.every);
    const began = performance.now(), least = Math.max(0.35, x.secs || 0, last + 0.1);
    poll = setInterval(() => { // over when its last piece has ended
      const past = (performance.now() - began) / 1000;
      if (!s.preview?.end && !x.secs && past < 5) { once(); return; } // just opened: the recordings may still be unpacking
      if (past < least || s.previewLeft() > 0) return;
      const next = i + 1 < items.length ? i + 1 : -1, go = all && next >= 0;
      if (!go) return stop();
      clearInterval(poll); cur = -1; mark(); later(() => play(next), GAP);
    }, 100);
  };

  page.addEventListener("click", (e) => {
    const b = e.target.closest(".snd");
    if (b) { const i = +b.dataset.i, same = i === cur; all = false; if (same) stop(); else play(i); return; }
    if (e.target.closest(".snd-all")) { if (all) stop(); else { all = true; play(0); } }
  });
  return {
    open(on) {
      if (on === opened) return; opened = on;
      if (on) { game.sound?.catalog?.(true); draw(); mark(); page.querySelector(".muted").style.display = game.sound?.muted ? "" : "none"; }
      else { stop(); game.sound?.catalog?.(false); }
    },
  };
}
