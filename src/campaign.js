// What comes after what, once the practice on the range is over (Gal 2026-12-26: the anti-tank ambush in place of the spiders):
//   ammunition -> the ambush -> ammunition with spare parts -> two small RPG teams -> another ambush, harder, and so on
// And what happens when the tank is destroyed: a short look at the wreck, one button, and the same fight again.
// The spiders wait further out, for whoever strays from the way (Gal 2026-12-31: route.js, wilds.js).

const TEAMS = 2; // small teams between two ambushes

export class Campaign {
  constructor(game) {
    this.game = game; this.teams = 0; this.stage = "ambush"; this.off = false; this.wait = 0;
    const G = game, el = this.el = document.createElement("div"); el.id = "lostBox"; el.dir = "rtl";
    el.innerHTML = `<b>הטנק הושמד</b><p></p><button class="primary">חזור לקרב</button>`; document.body.appendChild(el);
    // on the press, like every button in the game: a phone sends no click here (main.js stops it, against the magnifier)
    el.querySelector("button").addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); if (performance.now() - this.shown > 400) this.retry(); }); // (not a finger that was still firing)
    addEventListener("keydown", (e) => { if (e.code === "Enter" && el.classList.contains("on")) this.retry(); });
    G.hull.onLost.push(() => { this.wait = 2.6; document.body.classList.add("lost"); G.sight.toggle(false); });
    G.ambush.onEnd = (how, r) => this._after(how, r); // (the story, story.js, goes before all of this: its three stages are the range, the first ambush and the ammunition after it)
    G.supplied = () => { if (this.off || G.story?.supplied()) return; if (this.stage === "ambush") G.ambush.next(0.3); else G.squad.next(); };
    G.teamGone = () => { if (this.off) return; if (++this.teams < TEAMS) G.squad.next(); else { this.stage = "ambush"; G.ambush.next(25); } };
  }
  // the whole order of play from its beginning
  reset() {
    this.teams = 0; this.stage = "ambush"; this.off = false; this.wait = this.later = 0; this.game.ambush.level = 0;
    this.el.classList.remove("on"); document.body.classList.remove("lost");
  }
  _after(how, r) {
    const G = this.game, won = how === "won"; this.teams = 0;
    G.learn?.say(won ? `מארב נהדף. נפגעי אויב: ${r.dead}` : "נותק מגע", 5, 4);
    if (won) G.ambush.level++;
    if (G.story?.fought()) return;
    this.stage = "teams"; this.later = 7;
  }
  // the ammunition after a fight: nobody else goes for this one
  _drop() { const S = this.game.supply; S.pending = true; S.wasRobbed = true; S.sent ||= 1; if (!S.reveal("תחמושת בהמשך. נוע לסימון")) S.again("תחמושת בשטח. נוע לסימון"); }

  retry() {
    const G = this.game, A = G.ambush, st = G.state; if (!G.hull.lost) return; this.el.classList.remove("on"); document.body.classList.remove("lost"); this.wait = 0;
    let at = null; const bitten = G.hull.last === "spider", W = G.wilds; if (bitten && W.on && W.off > 0) at = this._back(); W.clear(); if (A.phase !== "off" && A.phase !== "over") { if (!bitten) A.tries++; at = A.again(); } else G.squad.reset();
    G.hull.reset(); G.hitFrom.clear(); G.squad.rockets.length = 0; G.weapons.rearm(); G.weapons.addShells?.(8); G.weapons.addMg?.(400); G.mortar.reload = 0; G.mortar.bombs = 10; for (const L of G.trophy.launchers) L.charges = 3; G.trophy.locks = [];
    if (at) { st.pos.set(at.x, 0, at.z); st.heading = G.view.yaw = at.yaw; }
    st.speed = st.turn = st.turretYaw = 0; st.y = G.terrain.heightAt(st.pos.x, st.pos.z);
    if (at && !at.back) G.learn?.say(A.tries > 1 ? "פרוס עשן. אל תעצור" : "אויב בגזרה. נוע לנקודה ב׳", 5, 4);
  }
  // lost to the spiders out in the desert: back on the way, a little to the side of it, facing the next goal
  _back() {
    const { route: R, state: st } = this.game, p = R.nearest(st.pos.x, st.pos.z), k = 30 / (p.d || 1), x = p.x + (st.pos.x - p.x) * k, z = p.z + (st.pos.z - p.z) * k;
    return { x, z, yaw: Math.atan2(R.goal.x - x, R.goal.z - z), back: true };
  }
  update(dt) {
    if (this.wait > 0 && (this.wait -= dt) <= 0) {
      this.el.querySelector("p").textContent = this.game.hull.last === "spider" ? this.game.wilds.on ? "אל תסטה מהציר" : "הפעל מכת צריח" : this.game.ambush.busy ? "הפנה חזית לאויב. אל תעצור" : "הפנה חזית לאויב. הפעל מעיל רוח"; this.el.classList.add("on"); this.shown = performance.now();
    }
    if (this.later > 0 && (this.later -= dt) <= 0 && !this.off) this._drop();
  }
}
