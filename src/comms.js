// The two voices in the player's ear: one line at a time, spoken if there is a recording, and always written for whoever plays
// without sound. A line that has waited too long is dropped: in a fight an old report is worse than none.
// Nothing is ever asked of the player here (Gal 31.12.2026): he has no choice but to do what he is told, so there is no button.
import { LINES } from "./lines.js";
import { spoken } from "./files.js";

const FILES = import.meta.glob("./assets/voice/*.mp3", { eager: true, query: "?url", import: "default" });
const voice = (id) => FILES[`./assets/voice/${id}.mp3`];
export const VOICES = Object.keys(LINES).map(voice).filter(Boolean); // in the order they are needed
const STALE = 6;          // s a line may wait for its turn
const OPEN = 10;          // s without קודקוד until his next line is a new transmission, with two breaths into the microphone first
const LATE = 4;           // s a line waits, written on the screen, for a recording that is still on its way
const GAP = 0.35;         // s of quiet between two lines
const TURN = 1.3;         // s between one voice and the other: they do not hear each other, and it must not sound like a conversation
const reading = (t) => 1.3 + t.length * 0.062; // s a line stays up when nobody speaks it

const WIDE = 24;          // letters on the screen at once: more than that and the line comes in pieces, one after the other
// a line cut into short pieces: by sentences, a long one at its commas and then into even parts, and small neighbours together
export function pieces(text) {
  const parts = text.match(/[^.!]+[.!]*/g).map((s) => s.trim()).filter(Boolean).flatMap((s) => s.length > WIDE ? s.match(/[^,]+,?/g).map((x) => x.trim()) : [s]).flatMap((s) => {
    const n = Math.ceil(s.length / WIDE), out = [""]; if (n < 2) return [s];
    for (const w of s.split(" ")) { const now = out[out.length - 1]; if (now && out.length < n && now.length + w.length / 2 > s.length / n) out.push(w); else out[out.length - 1] = now ? `${now} ${w}` : w; }
    return out;
  });
  return parts.reduce((a, p) => { const l = a[a.length - 1]; if (l && l.length + p.length < WIDE) a[a.length - 1] = `${l} ${p}`; else a.push(p); return a; }, []);
}

export class Comms {
  constructor(game) {
    this.game = game; this.queue = []; this.now = null; this.gap = 0; this.away = OPEN; this.since = 0; this.last = null; // who spoke last, and how long ago
    const el = this.el = document.createElement("div"); el.id = "comms"; el.dir = "rtl";
    el.innerHTML = `<p><b></b><span></span></p>`; document.body.appendChild(el);
    [this.who, this.text] = ["b", "span"].map((q) => el.querySelector(q));
  }
  // o.then: what happens when it has been said. o.keep: never goes stale. o.now: cuts in
  say(id, o = {}) {
    if (this.now?.id === id || this.queue.some((q) => q.id === id)) return;
    const q = { id, age: 0, ...o }; if (o.now) { this.queue = this.queue.filter((x) => x.keep || x.then); this.queue.unshift(q); if (this.now) this._done(); this.gap = 0; } else this.queue.push(q);
  }
  drop(id) { this.queue = this.queue.filter((q) => q.id !== id); if (this.now?.id === id) this._done(); } // no longer true
  get busy() { return !!this.now || this.queue.length > 0; }
  clear() { this.queue.length = 0; this.now = null; this.gap = 0; this._stop(); this._hide(); }
  _hide() { this.el.classList.remove("on"); document.body.classList.remove("saying"); }
  // the piece that is being said now: the time of the voice shared out by the length of the pieces
  _piece(n) {
    let at = Math.max(0, n.up - n.lead) / Math.max(0.1, n.span) * n.all, i = 0; while (i < n.parts.length - 1 && at >= n.parts[i].length) at -= n.parts[i++].length;
    if (i !== n.part) { n.part = i; this.text.textContent = n.parts[i]; }
  }
  _stop() { try { this.src?.stop(); } catch { /* it has ended by itself */ } this.src = null; this.game.radio?.stop?.(); }
  _done() { const n = this.now; this.now = null; this.gap = GAP; this._stop(); this._hide(); if (n) n.then?.(); }
  _show(id) {
    this.last = id.slice(0, 3); this.since = 0;
    const kod = id.startsWith("kod_"); this.el.classList.toggle("kod", kod); this.who.textContent = kod ? "קודקוד" : "קרני"; this.el.classList.add("on"); document.body.classList.add("saying");
    const n = this.now, url = voice(id), S = this.game.sound; n.left = n.span = reading(LINES[id]); n.lead = 0; n.part = -1; n.parts = pieces(LINES[id]); n.all = n.parts.join("").length;
    // the clock of the line starts with the voice, not before it: on a slow connection it used to run out first, and the line stayed silent
    const length = (sec) => { if (this.now !== n || n.turn !== turn) return; n.late = 0; if (sec > 0) { n.left = Math.max(n.left, sec + 0.4); n.lead = kod ? this.game.radio.lead || 0 : 0; n.span = sec - n.lead; } }; n.up = 0; this._piece(n); const turn = n.turn = (n.turn || 0) + 1, lost = () => length(0);
    n.late = url && S?.ready ? LATE : 0;
    if (kod) { if (url) this.game.radio?.play(url, this.away >= OPEN).then(length, lost); else this.game.radio?.demo(0.45); } // no recording yet: only the click and breath of the radio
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
    for (const q of this.queue) q.age += dt; this.queue = this.queue.filter((q) => q.keep || q.then || q.age < STALE);
    const n = this.now; this.away = n?.id.startsWith("kod_") ? 0 : this.away + dt;
    if (!n) { this.gap -= dt; this.since += dt; const q = this.queue[0]; if (this.gap > 0 || !q || (!q.now && this.game.rpgLesson?.on) || (!q.now && this.last && this.last !== q.id.slice(0, 3) && this.since < TURN)) return; this.now = this.queue.shift(); this._show(this.now.id); return; }
    if (n.late > 0) { n.late -= dt; return; } n.left -= dt; n.up += dt; this._piece(n); if (n.left <= 0) this._done();
  }
}
