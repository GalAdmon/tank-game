// How the player meets the new abilities, one at a time (learning curve):
//  1. the first giant spider: driving, cannon, machine gun, smoke, as before
//  2. once hurt, it spits from a distance: the Trophy answers by itself, and a line explains what just happened
//  3. after it dies, its brood comes: run them over, shake them off; the mortar button appears
// A hint is one short line, shown once ever, at the moment it is useful, and never two together.
const KEY = "tankLearned";
const HINTS = { // event -> [text, seconds, how urgent]
  mortar: ["מרגמה: החזיקו את הכפתור, כוונו את העיגול ושחררו", 6, 3],
  spit: ["היא יורקת! מעיל רוח מיירט לבד", 4, 3],
  trophy: ["יורט! 3 מטענים בכל צד. סובבו צריח להציג צד טעון", 5.5, 2],
  trophyEmpty: ["הצד הזה ריק. סובבו צריח, זוזו או הסתתרו בעשן", 5, 3],
  goo: ["רוק דביק! הצריח איטי לכמה שניות", 4, 2],
  grab: ["היא תפסה אתכם! הניפו עליה את הקנה", 4, 4],
  retreat: ["סעו עליה במלוא המהירות ונגחו בה", 4.5, 1],
  brood: ["עכבישונים! ירי מקלע מרחוק, דריסה מקרוב", 5, 3],
  riders: ["הם על הטנק! סיבוב צריח חד מעיף אותם", 5, 4],
};

export class Learn {
  constructor(game) {
    this.game = game; this.queue = []; this.gap = 0; this.left = 0;
    try { this.seen = new Set(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch { this.seen = new Set(); }
    const el = this.el = document.createElement("div"); el.id = "hintLine"; el.dir = "rtl"; document.body.appendChild(el);
  }
  _save() { try { localStorage.setItem(KEY, JSON.stringify([...this.seen])); } catch { /* private mode: hints just repeat next time */ } }
  reset() { this.seen.clear(); this._save(); }
  has(e) { return this.seen.has(e); }
  on(e) {
    if (!HINTS[e] || this.seen.has(e) || this.queue.some((q) => q.e === e) || document.body.classList.contains("lobby")) return;
    this.queue.push({ e, age: 0 });
  }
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
    this.seen.add(e); this._save(); this.level = HINTS[e][2];
    this.el.textContent = HINTS[e][0]; this.el.classList.add("on"); this.left = HINTS[e][1];
  }
}
