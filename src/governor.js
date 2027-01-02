// Decides, from the time between pictures alone, how sharp the game can be drawn on this device right now.
//
// Learnt from: World of Tanks Blitz, which lowers the resolution of the 3D world while the buttons stay sharp; and the three.js
// forum's adaptive pixel ratio (steps, a pause after each change, never at once back to a step that has just failed).
//  - Judged by the slow quarter of the last pictures, not by the average: a few slow ones are what the player feels.
//  - Down quickly (about a second), up slowly (six), and a step that proved too heavy is left alone for longer every time.
//  - A phone in battery saving mode shows 30 pictures a second whatever is drawn. If drawing a lot less changes nothing, it isn't
//    the drawing: the sharpness is given back and left alone for a while.
const WINDOW = 45, SETTLE = 20;      // pictures looked at; pictures ignored after a change
const ENOUGH = 1500, FEWEST = 6;     // ms: on a game this slow, so much time tells enough, even in few pictures (45 of them took 15 seconds)
const SLOW = 20, VERY_SLOW = 30;     // ms: under 50, under 33 pictures a second
const FAST = 17.8, UP_AFTER = 6000;  // ms: 56 a second or more, held for this long

export class Governor {
  constructor(steps, start) { this.last = steps - 1; this.step = Math.min(start, this.last); this.t = 0; this.banned = new Map(); this.free = 0; this._clear(); }
  _clear() { this.w = []; this.skip = SETTLE; this.settled = 0; this.fastFor = 0; }
  _go(step) { this.step = Math.max(0, Math.min(this.last, step)); this._clear(); return this.step; }

  // one more picture took dt ms; returns the step to draw at (0 is the best)
  feed(dt) {
    const jam = dt > 250; // one: the page was hidden, or something was loading. One after the other: the game is stuck, and needs help most of all
    if (!(dt > 0) || (jam && !this.jam)) { this.jam = jam; return this.step; }
    this.jam = jam;
    this.t += dt;
    if (this.skip > 0) { this.skip--; if ((this.settled += dt) > 700) this.skip = 0; return this.step; }
    this.w.push(dt); if (this.w.length > WINDOW) this.w.shift();
    const n = this.w.length; if (n < WINDOW && (n < FEWEST || this.w.reduce((a, b) => a + b, 0) < ENOUGH)) return this.step;
    const sorted = [...this.w].sort((a, b) => a - b), slow = sorted[Math.floor(n * 0.75)], quick = sorted[Math.floor(n * 0.1)];

    if (slow > SLOW) {
      this.fastFor = 0;
      if (this.t < this.free) return this.step;
      const tr = this.trial ||= { from: this.step, quick, slow, downs: 0 };
      if (tr.downs >= 2 && slow > tr.slow * 0.92 && (tr.downs >= 4 || this.step === this.last || (slow < 35 && quick > 31.5))) { // much less to draw, and no quicker
        this.trial = null; this.free = this.t + 60000;
        return this._go(tr.from);
      }
      if (this.step === this.last) return this.step;
      const b = this.banned.get(this.step), wait = b ? Math.min(b.wait * 2, 600000) : 45000;
      this.banned.set(this.step, { wait, until: this.t + wait });
      tr.downs++;
      return this._go(this.step + (slow > VERY_SLOW ? 2 : 1));
    }
    this.trial = null;
    if (slow < FAST) {
      this.fastFor += dt;
      const b = this.banned.get(this.step - 1);
      if (this.fastFor > UP_AFTER && this.step > 0 && !(b && this.t < b.until)) return this._go(this.step - 1);
    } else this.fastFor = 0;
    return this.step;
  }
}
