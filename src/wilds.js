// The desert away from the story's way belongs to the spiders (Gal 2026-12-31). The further the tank strays, the more of them:
//   just outside the corridor (route.js)   a few small ones, now and then: the first sign
//   further out                            the giant one comes to see who is there
//   further still                          many: a giant that is soon followed by another, and one swarm after the next
// The first one the player ever meets is a giant. Killing it earns the turret spin (reward.js), and a swarm of its young comes at once,
// to use it on (Gal 2026-12-31). Until then there are no small ones.
// Back in the corridor they give up and go. They also keep away while men are fighting the tank, and from a destroyed one.
const GIANT = 130, MANY = 260;       // m outside the corridor
const CALM = -40;                    // m: this far back inside it, they have given up
const FEW = 3, YOUNG = 4, SWARM = 10; // small ones: at first, after a giant has died, far out
const LESSON = 6, LESSON_MAX = 75;     // small ones that come right after the reward, and s after which the desert is as usual again
const REST = { few: 25, giant: 45, many: 5, swarm: 12 }; // s before the next
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

export class Wilds {
  constructor(game) { this.game = game; this.reset(); }
  reset() { this.prize = 0; this.few = 0; this.giant = 0; if (this.game.spider) this.game.spider.left = 0; this.after = null; this.off = -1; this.lesson = 0; this.due = false; }
  // the story is being played, and not a practice scenario
  get on() { const G = this.game; return !G.campaign.off && !!G.supply.sent; }
  get fight() { const G = this.game; return G.ambush.fighting || (G.squad.on && !G.squad.waiting); }
  // the tank is left alone here
  get safe() { if (this.lesson > 0 && !this.fight && !this.game.hull.lost) return false; return !!this.game.hull.lost || (this.on && (this.off < CALM || this.fight)); }
  // so far out that the giant is faster than the tank (spider.js)
  get swift() { return this.on && this.off > MANY; }
  // m: it has been outrun. Far out sooner, if nobody is looking: it comes up again out of the sand ahead
  get lost() { const G = this.game, p = G.spider.pos; return this.off > MANY && !G.supply._seen(p.x, p.z) ? 160 : 260; }
  // a giant has died here. true: what comes next is decided here
  died() {
    if (!this.on) return false; if (!this.game.kit.has("spin")) { this.prize = 2.2; return true; }
    this.after = 9; this.giant = this.off > MANY ? REST.many : REST.giant; return true;
  }
  // nothing left of them: the tank was destroyed and starts again
  clear() { const G = this.game, S = G.spider; S.setVisible(false); S.mode = "wait"; S.wait = 5; S.aggro = false; S.left = 0; G.brood.list.length = 0; G.brood.wait = null; this.reset(); }
  // away from the way, or straight ahead if that is where the tank is going anyway
  _ahead() {
    const st = this.game.state, p = this.game.route.nearest(st.pos.x, st.pos.z), out = Math.atan2(st.pos.x - p.x, st.pos.z - p.z), go = st.heading + (st.speed < -1 ? Math.PI : 0);
    return Math.cos(go - out) > 0.3 ? go : out;
  }
  update(dt) {
    const G = this.game, p = G.state.pos; if (document.body.classList.contains("lobby") || !this.on) return;
    if (this.prize > 0 && (this.prize -= dt) <= 0) G.reward.give("spin", () => { this.due = true; });
    if (this.due && !this.fight && G.brood.spawn(LESSON, 42)) { this.due = false; this.lesson = LESSON_MAX; this.few = REST.few; this.giant = REST.giant; this.after = null; }
    if (this.lesson > 0 && ((this.lesson -= dt) <= 0 || (this.lesson < LESSON_MAX - 4 && !G.brood.alive.length))) this.lesson = 0;
    this.off = G.route.off(p.x, p.z); this.few -= dt; this.giant -= dt; if (this.after !== null) this.after -= dt;
    if (this.off < 0) { if (this.off < CALM) { this.few = Math.min(this.few, 0); this.after = null; } return; }
    // (a goal that is still due does not hold them back: it used to, and whoever drove straight on met nobody, Gal 1.1.2027)
    if (this.safe || G.noSpider) return;
    if (!G.kit.has("spin")) { if (this.off > 0 && G.spider.mode === "wait" && this.giant <= 0 && !(this.prize > 0) && !G.reward.busy) { G.reward.ready("spin"); G.spider._spawn(p, 0, 0, { yaw: this._ahead(), burst: false }); this.giant = 20; } return; }
    if (this.due || this.lesson > 0) return;
    const S = G.spider, B = G.brood, many = this.off > MANY, n = B.alive.length; if (many) this.few = Math.min(this.few, REST.swarm);
    if (this.after !== null && this.after <= 0) { B.spawn(many ? SWARM : YOUNG, undefined, this._ahead() + rnd(-0.5, 0.5)); this.after = null; this.few = REST.few; }
    else if (this.few <= 0 && this.after === null && (many ? n < 5 : n === 0 && S.mode === "wait")) { if (B.spawn(many ? SWARM : FEW, undefined, this._ahead() + rnd(-0.5, 0.5))) this.few = many ? REST.swarm : REST.few; }
    if (this.off > GIANT && S.mode === "wait" && this.giant <= 0) S._spawn(p, 0, 0, { yaw: this._ahead(), burst: many });
  }
}
