// The two voices in the player's ear: one line at a time, spoken if there is a recording, and always written for whoever plays
// without sound. A line that has waited too long is dropped: in a fight an old report is worse than none.
// Lines that ask for an answer stay until the player presses "רות" (Enter on a computer). Nobody gets stuck: after two
// reminders the story goes on by itself.
import { LINES } from "./lines.js";
import { spoken } from "./files.js";

const FILES = import.meta.glob("./assets/voice/*.mp3", { eager: true, query: "?url", import: "default" });
const voice = (id) => FILES[`./assets/voice/${id}.mp3`];
export const VOICES = Object.keys(LINES).map(voice).filter(Boolean); // in the order they are needed
const STALE = 6;          // s a line may wait for its turn
const REMIND = 8, REMINDERS = 2; // s without an answer until he asks again, and how often
const OPEN = 10;          // s without קודקוד until his next line is a new transmission, with two breaths into the microphone first
const URGENT = new Set(["kod_trophy", "kod_move", "kod_miss"]); // an order that cannot wait: no breaths
const LATE = 4;           // s a line waits, written on the screen, for a recording that is still on its way
const GAP = 0.35;         // s of quiet between two lines
const TURN = 1.3;         // s between one voice and the other: they do not hear each other, and it must not sound like a conversation
const reading = (t) => 1.3 + t.length * 0.062; // s a line stays up when nobody speaks it

export class Comms {
  constructor(game) {
    this.game = game; this.queue = []; this.now = null; this.gap = 0; this.away = OPEN; this.since = 0; this.last = null; // who spoke last, and how long ago
    const el = this.el = document.createElement("div"); el.id = "comms"; el.dir = "rtl";
    el.innerHTML = `<p><b></b><span></span></p><button>רות</button>`; document.body.appendChild(el);
    [this.who, this.text, this.btn] = ["b", "span", "button"].map((q) => el.querySelector(q));
    this.btn.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); this.answer(); });
    addEventListener("keydown", (e) => { if (e.code === "Enter" && !e.repeat) this.answer(); });
  }
  // o.ask: wait for "רות". o.then: what happens when it has been said (and answered). o.keep: never goes stale. o.now: cuts in
  say(id, o = {}) {
    if (this.now?.id === id || this.queue.some((q) => q.id === id)) return;
    const q = { id, age: 0, ...o }; if (o.now) { this.queue = this.queue.filter((x) => x.keep || x.ask); this.queue.unshift(q); if (this.now && !this.now.ask) this._done(); this.gap = 0; } else this.queue.push(q);
  }
  get asking() { return !!this.now?.ask || this.queue.some((q) => q.ask); }
  get busy() { return !!this.now || this.queue.length > 0; }
  clear() { this.queue.length = 0; this.now = null; this.gap = 0; this._stop(); this._hide(); }
  answer() {
    const n = this.now; if (!n?.ask || document.body.classList.contains("lobby")) return;
    this.game.sound?.menu?.(); this.now = null; this._stop(); this._hide(); this.gap = GAP; n.then?.();
  }
  _hide() { this.el.classList.remove("on", "ask"); }
  _stop() { try { this.src?.stop(); } catch { /* it has ended by itself */ } this.src = null; this.game.radio?.stop?.(); }
  _done() { const n = this.now; this.now = null; this.gap = GAP; this._stop(); this._hide(); if (n) n.then?.(); }
  _show(id) {
    this.last = id.slice(0, 3); this.since = 0;
    const kod = id.startsWith("kod_"); this.el.classList.toggle("kod", kod); this.who.textContent = kod ? "קודקוד" : "קרני"; this.text.textContent = LINES[id]; this.el.classList.add("on");
    const n = this.now, url = voice(id), S = this.game.sound; n.left = reading(LINES[id]);
    // the clock of the line starts with the voice, not before it: on a slow connection it used to run out first, and the line stayed silent
    const length = (sec) => { if (this.now !== n || n.turn !== turn) return; n.late = 0; if (sec > 0) n.left = Math.max(n.left, sec + 0.4); }; n.up = 0; const turn = n.turn = (n.turn || 0) + 1, lost = () => length(0);
    n.late = url && S?.ready ? LATE : 0;
    if (kod) { if (url) this.game.radio?.play(url, this.away >= OPEN && !URGENT.has(id)).then(length, lost); else this.game.radio?.demo(0.45); } // no recording yet: only the click and breath of the radio
    else if (url) this._clean(url, n).then(length, lost); else S?.hint?.();
  }
  // she is inside the tank: straight to the ear, nothing done to the voice
  async _clean(url, n) {
    const S = this.game.sound, ctx = S?.ready && S.ctx; if (!ctx || !S._parts) return 0;
    const b = await spoken(url, ctx); if (this.now !== n) return 0;
    const s = this.src = ctx.createBufferSource(); s.buffer = b; s.connect(S._parts.master); s.start(); return b.duration;
  }
  update(dt) {
    if (document.body.classList.contains("lobby")) return;
    for (const q of this.queue) q.age += dt; this.queue = this.queue.filter((q) => q.keep || q.ask || q.then || q.age < STALE);
    const n = this.now; this.away = n?.id.startsWith("kod_") ? 0 : this.away + dt;
    if (!n) { this.gap -= dt; this.since += dt; const q = this.queue[0]; if (this.gap > 0 || !q || (!q.now && this.last && this.last !== q.id.slice(0, 3) && this.since < TURN)) return; this.now = this.queue.shift(); this._show(this.now.id); return; }
    if (n.late > 0) { n.late -= dt; return; } n.left -= dt; n.up += dt; if (n.ask && !n.open && n.up > 0.8) { n.open = true; this.el.classList.add("ask"); }
    if (n.left > 0) return; if (!n.ask) return this._done();
    n.quiet = (n.quiet || 0) + dt; if (n.quiet < REMIND) return;
    if ((n.told = (n.told || 0) + 1) > REMINDERS) return this._done(); n.quiet = 0; this._show("kod_nag");
  }
}
