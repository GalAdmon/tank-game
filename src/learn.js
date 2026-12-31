// How the player meets the new abilities, one at a time (learning curve):
//  1. the first giant spider: driving, cannon, machine gun, smoke, as before
//  2. after it dies, its brood comes: run them over, shake them off; the mortar button appears
//  3. then an anti-tank team: a man takes aim with an RPG and the alert with the Trophy button comes up, only then
// A hint is one short line, shown once ever, at the moment it is useful, and never two together.
const KEY = "tankLearned";
const HINTS = { // event -> [text, seconds, how urgent]
  mortar: ["מרגמה: החזק, כוון, שחרר", 5, 3],
  squad: ["היתקלות! חוליית נ״ט", 3.2, 3],
  trophy: [(g) => (g.story?.on ? "על היורה, אש!" : g.slew?.on ? "יורט. על היורה, אש!" : "יורט"), 3, 2],
  grab: [(g) => (g.spin?.unlocked ? "נתפסנו! הפעל מכת צריח" : "נתפסנו! צודד צריח"), 4, 4], // the button only comes with the brood
  retreat: ["נגח במלוא המהירות", 3.5, 1],
  brood: ["עכבישונים! רסס או דרוס", 4, 3],
  riders: [(g) => (g.spin?.unlocked ? "אויב על הטנק! הפעל מכת צריח" : "אויב על הטנק! צודד צריח"), 4, 4],
};

export class Learn {
  constructor(game) {
    this.game = game; this.queue = []; this.gap = 0; this.left = 0;
    try { this.seen = new Set(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch { this.seen = new Set(); }
    const el = this.el = document.createElement("div"); el.id = "hintLine"; el.dir = "rtl"; document.body.appendChild(el);
  }
  _save() { try { localStorage.setItem(KEY, JSON.stringify([...this.seen])); } catch { /* private mode: hints just repeat next time */ } }
  reset() { this.seen.clear(); this._save(); }
  done(e) { if (this.showing === e && this.left > 0) this.left = 0.01; } // the player has just done it
  again(e) { if (this.left <= 0) { this.seen.delete(e); this.on(e); } } // say it once more
  knows(e) { this.seen.add(e); this._save(); } // learned some other way: no need to say it
  has(e) { return this.seen.has(e); }
  on(e) {
    if ((e === "brood" || e === "riders") && this.game.spin.unlocked && this.game.spinLesson?.done === false) return; // the turret spin's own lesson speaks first (spinlesson.js)
    if (!HINTS[e] || this.seen.has(e) || this.queue.some((q) => q.e === e) || document.body.classList.contains("lobby")) return;
    this.queue.push({ e, age: 0 });
  }
  // a line that is not once-ever (the target range): cuts in over anything less urgent
  say(text, secs, level = 2) {
    const other = this.game.story?.takes(text); if (other === null) return; if (other) text = other; // the story's voices say it, or it is said more briefly
    if (this.left > 0 && this.level > level) return;
    if (this.left <= 0) this.game.sound?.hint?.();
    this.showing = null; this.level = level; this.el.textContent = text; this.el.classList.add("on"); this.left = secs;
  }
  // the line has done its work: take it away, unless something else has cut in since
  hush(text) { if (this.left > 0 && !this.showing && this.el.textContent === text) { this.left = 0; this.gap = 0.4; this.el.classList.remove("on"); } }
  clear() { this.queue.length = 0; this.left = this.gap = 0; this.showing = null; this.el.classList.remove("on"); } // a new start: nothing left over on the screen
  update(dt) {
    if (document.body.classList.contains("lobby")) { this.el.classList.remove("on"); this.left = 0; return; }
    for (const q of this.queue) q.age += dt;
    this.queue = this.queue.filter((q) => q.age < (q.e === "mortar" ? 60 : 7)); // its moment has passed: it gets another chance next time
    // something is on the tank right now: that can't wait for a calmer hint to finish
    if (this.left > 0 && this.queue.some((q) => HINTS[q.e][2] === 4) && this.level < 4) { this.el.classList.remove("on"); this.left = 0; this.gap = 0.35; }
    if (this.left > 0) { if ((this.left -= dt) <= 0) { this.el.classList.remove("on"); this.gap = 1.2; } return; }
    if ((this.gap -= dt) > 0 || !this.queue.length) return;
    this.queue.sort((a, b) => HINTS[b.e][2] - HINTS[a.e][2]);
    const { e } = this.queue.shift();
    this.seen.add(e); this._save(); this.showing = e; this.level = HINTS[e][2];
    const text = HINTS[e][0]; this.el.textContent = typeof text === "function" ? text(this.game) : text; this.el.classList.add("on"); this.game.sound?.hint?.(); this.left = HINTS[e][1];
  }
}
