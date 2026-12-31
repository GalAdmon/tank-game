// What the tank has been given so far. Three tools are not there at the start, and nothing on the screen hints at them. Each
// comes as a reward (reward.js), just before it is needed (Gal 31.12.2026):
//   thermal   the range is done
//   smoke     the first ambush is over
//   spin      the first giant spider is dead, and its young are on their way
const TOOLS = ["thermal", "smoke", "spin"];

export class Kit {
  constructor(game) { this.game = game; this.own = new Set(); this._shown = ""; }
  has(id) { return !!this.game.unlockAll || this.own.has(id); }
  add(id) { this.own.add(id); if (id === "spin") this.game.story?.earned(id); this.update(); }
  // what a player who begins at this stage of the story has already
  from(stage) { this.own = new Set([stage > 1 && "thermal", stage > 2 && "smoke", stage > 1 && this.game.story.kept.spin && "spin"].filter(Boolean)); this.update(); }
  update() {
    this.game.spin.unlocked = this.game.armed() && this.has("spin");
    const has = TOOLS.map((id) => (this.has(id) ? 1 : 0)).join(""); if (has === this._shown) return; this._shown = has;
    document.body.classList.toggle("noThermal", !this.has("thermal")); document.body.classList.toggle("noSmoke", !this.has("smoke"));
  }
}
