// What comes after what, once the practice on the range is over (Gal 2026-12-26: the anti-tank ambush in place of the spiders):
//   an ammunition drop -> the ambush -> a drop with spare parts -> two small RPG teams -> another ambush, harder, and so on
// And what happens when the tank is destroyed: a short look at the wreck, one button, and the same fight again.
// The spiders stay in the game as practice scenarios only.

const TEAMS = 2; // small teams between two ambushes

export class Campaign {
  constructor(game) {
    this.game = game; this.teams = 0; this.stage = "ambush"; this.off = false; this.wait = 0;
    const G = game, el = this.el = document.createElement("div"); el.id = "lostBox"; el.dir = "rtl";
    el.innerHTML = `<b>הטנק הושמד</b><p></p><button class="primary">נסו שוב</button>`; document.body.appendChild(el);
    el.querySelector("button").addEventListener("click", (e) => { e.stopPropagation(); this.retry(); });
    addEventListener("keydown", (e) => { if (e.code === "Enter" && el.classList.contains("on")) this.retry(); });
    G.hull.onLost.push(() => { this.wait = 2.6; document.body.classList.add("lost"); G.sight.toggle(false); });
    G.ambush.onEnd = (how, r) => this._after(how, r);
    G.supplied = () => { if (this.off) return; if (this.stage === "ambush") G.ambush.next(0.3); else G.squad.next(); };
    G.teamGone = () => { if (this.off) return; if (++this.teams < TEAMS) G.squad.next(); else { this.stage = "ambush"; G.ambush.next(25); } };
  }
  // the whole order of play from its beginning
  reset() {
    this.teams = 0; this.stage = "ambush"; this.off = false; this.wait = this.later = 0; this.game.ambush.level = 0;
    this.el.classList.remove("on"); document.body.classList.remove("lost");
  }
  _after(how, r) {
    const G = this.game, won = how === "won"; this.teams = 0; G.hull.floor = 0;
    G.learn?.say(won ? `הדפתם את המארב! ${r.dead} מתוך ${r.total} נפגעו, השאר נסוגו` : "חמקתם מהמארב. הם עדיין שם בחוץ", 6, 4);
    if (won) G.ambush.level++;
    this.stage = "teams"; this.later = 7;
  }
  // the ammunition after a fight: nobody else goes for this one
  _drop() { const S = this.game.supply; S.pending = true; S.wasRobbed = true; S.sent ||= 1; S.again(); this.game.learn?.say("תחמושת וחלקי חילוף מוצנחים בדרך. סעו לסימון", 5, 4); }

  retry() {
    const G = this.game, A = G.ambush, st = G.state; if (!G.hull.lost) return; this.el.classList.remove("on"); document.body.classList.remove("lost"); this.wait = 0;
    let at = null; if (A.phase !== "off" && A.phase !== "over") { A.tries++; at = A.again(); } else G.squad.reset?.();
    G.hull.reset(); G.hitFrom.clear(); G.squad.rockets.length = 0; G.weapons.rearm(); G.weapons.addShells?.(8); G.weapons.addMg?.(400); G.mortar.reload = 0; G.mortar.bombs = 10; for (const L of G.trophy.launchers) L.charges = 3; G.trophy.locks = [];
    if (at) { st.pos.set(at.x, 0, at.z); st.heading = G.view.yaw = at.yaw; }
    st.speed = st.turn = st.turretYaw = 0; st.y = G.terrain.heightAt(st.pos.x, st.pos.z);
    if (at) G.learn?.say(A.tries > 1 ? "נסו להסתיר את הצדדים, לפרוס עשן ולא לעצור" : "חוזרים אל הדרך. הפעם אתם יודעים שהם שם", 5, 4);
  }
  update(dt) {
    if (this.wait > 0 && (this.wait -= dt) <= 0) {
      this.el.querySelector("p").textContent = this.game.ambush.busy ? "הם יורים לצדדים ומאחור. הפנו אליהם את החזית, ואל תעמדו במקום" : "הפנו את החזית אל מי שיורה, והפעילו מעיל רוח"; this.el.classList.add("on");
    }
    if (this.later > 0 && (this.later -= dt) <= 0 && !this.off) this._drop();
  }
}
