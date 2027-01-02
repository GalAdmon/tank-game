// The gun turns by itself to whoever fired at the tank (Gal 2026-12-27). Men with an RPG are small, and they duck and run the
// moment they have fired. So the Trophy button does two things: it arms the Trophy, and it swings the gun fast onto the LAST
// man who fired in this attack, which need not be the one whose rocket is shot down. All the player has to do is fire.
//
// The real Trophy's radar works out where a rocket came from and tells the crew at once, who then attack the source of the
// fire. Turning the gun there by itself, and this fast, is ours.
//
// How it behaves:
//  - before anyone has fired: onto the man who is taking aim. Whoever fires after that, while the Trophy is still armed, gets the gun
//  - it stays on him while he can be seen, ducks or runs. Once he is out of sight it waits where he was last seen
//  - "fire" pressed on the way: the shot leaves as soon as the gun is there
//  - the player's own aiming takes the gun back at any time after it has arrived; a shot, his death or HOLD seconds end it too
import { Vector3 } from "./babylon.js";
import { smokeBetween } from "./spider.js";

const TOP = 4.2, PUSH = 24;  // rad/s, rad/s2: half a turn in a little over a second. By hand the turret does 0.9 rad/s
const ON = 0.25;             // m beside him that counts as there
const LONGEST = 5;           // s: a slowed turret may take longer, but by then the player has the aim back
const HOLD = 8;              // s on the target at most: longer than loading a shell
const GRIP = 0.02;           // rad the hand must move before it counts as aiming, so a resting finger does not let go
const LIFT = 0.17;           // rad the gun is raised on its way in the slow motion of the first rocket (rpglesson.js), so that it is seen being laid
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Slew {
  constructor(tank, weapons, game) { Object.assign(this, { tank, weapons, game }); this.at = new Vector3(); this.button = document.getElementById("btnFire"); this.stop(); }
  get on() { return !!this.unit; }
  get turning() { return this.on && !this.there; } // on its way
  get speed() { return this.on ? TOP * 1.25 : 0; } // what the turret may do meanwhile: a little more than the view, to keep up with it

  // the button: the aim is the gun's again, even if the player had taken it over
  press(u) { this.taken = false; this.next = u; }
  // somebody else has fired while the Trophy is armed
  also(u) { if (!this.taken) this.next = u; }
  stop() { this.unit = this.next = null; this.there = this.shoot = this.charging = false; this.v = this.hand = this.fixYaw = this.fixElev = 0; this._glow(false); }
  // "fire" pressed: true = not yet, it goes off by itself when the gun is there
  wait() { if (!this.turning && !this.next || !this.weapons.canFire()) return false; this.shoot = true; return true; }
  // the player's hand moves the aim: true = the gun keeps it
  steer(yaw, elev) {
    if (!this.on) return false;
    if (this.turning) return true;
    if ((this.hand += Math.abs(yaw) + Math.abs(elev)) < GRIP) return true;
    this.taken = true; this.stop(); return false;
  }

  _begin(u) {
    this.next = null; if (u === this.unit) return;
    this.unit = u; this.there = this.lowered = false; this.t = this.held = this.hand = 0; this._where(this.tank.gun.getAbsolutePosition()); this._glow(false); this.game.sound?.latch?.(0.6);
  }
  // the lowest part of him that a shell reaches over the sand in front of him, from the belt up
  _where(from) {
    const u = this.unit, [a, b] = this.game.soldiers.low(u) ? [0.7, 1.12] : [1, 1.7]; let h = a; while (h < b && !this._clear(from, u, u.y + h * u.tall, 1.5, 0.06)) h += 0.07;
    this.at.set(u.x, u.y + Math.min(h, b) * u.tall, u.z);
  }
  _clear(from, u, y, step, gap = 0) { // no sand between the gun and that height above him
    const d = Math.hypot(u.x - from.x, u.z - from.z); for (let m = d - 1; m > 5; m -= m > d - 16 ? step : 4) { const f = m / d; if (this.game.terrain.heightAt(from.x + (u.x - from.x) * f, from.z + (u.z - from.z) * f) + gap > from.y + (y - from.y) * f) return false; }
    return true;
  }
  _seen(from) {
    const u = this.unit, S = this.game.site, y = u.y + 1.4; if (this.game.soldiers.low(u) && Math.hypot(u.x - this.at.x, u.z - this.at.z) < 1.5) return true; // he has only ducked
    if (smokeBetween(this.weapons, this.game.state.pos, u)) return false;
    if (S.on) return S.los(from.x, from.y, from.z, u.x, y, u.z);
    return this._clear(from, u, y, 3);
  }
  _glow(on) { if (on !== this.glows) { this.glows = on; this.button.classList.toggle("onTarget", on); } } // the cannon's button: now

  // before the turret moves. rate: how much of its speed the turret has now (damage). away: the player is busy with something else (the mortar, a turret spin)
  update(dt, state, view, rate, away) {
    const W = this.weapons, G = this.game, fired = this.charging && !W.charge; this.charging = !!W.charge;
    if (G.hull.lost || document.body.classList.contains("lobby")) { if (this.on || this.next) this.stop(); return; }
    if (fired && this.on) { const n = this.next; this.stop(); this.next = n; } // the shell is on its way: the aim is the player's
    if (away) return;
    if (this.next && !W.charge) this._begin(this.next); // never pulled away from under a shot
    const u = this.unit; if (!u) return;
    if (u.down || !G.soldiers.list.includes(u)) { const n = this.next; this.stop(); this.next = n; return; }
    const from = this.tank.gun.getAbsolutePosition(); this.t += dt; if (this._seen(from)) this._where(from);
    const dx = this.at.x - from.x, dz = this.at.z - from.z, yaw = Math.atan2(dx, dz), elev = Math.atan2(this.at.y - from.y, Math.hypot(dx, dz));
    // what is left between the gun itself and him; the hull's tilt puts the gun a little beside where it is told to point, and that is made up for
    const d = W._gunDir(), offYaw = wrap(yaw - Math.atan2(d.x, d.z)), offElev = elev - Math.asin(d.y);
    const left = wrap(yaw + this.fixYaw - view.yaw), top = TOP * rate, on = ON / Math.hypot(dx, dz);
    if (Math.abs(left) < 0.03 && Math.abs(offYaw) < 0.12) { const k = Math.min(1, dt * 8); this.fixYaw = clamp(this.fixYaw + offYaw * k, -0.12, 0.12); this.fixElev = clamp(this.fixElev + offElev * k, -0.12, 0.12); }
    if (!this.there) {
      // drift: how fast he slips out of the sight by the tank's own driving and turning, and his running
      const drift = this.t > dt * 1.5 ? clamp((wrap(yaw - this.lastYaw) - wrap(view.yaw - this.lastView)) / dt, -2, 2) : 0, want = clamp(Math.sign(left) * Math.max(Math.abs(left) * 8, 0.5) + drift, -top, top), step = PUSH * dt; this.v += clamp(want - this.v, -step, step);
      view.yaw += Math.abs(this.v * dt) > Math.abs(left) && this.v * left > 0 ? left : this.v * dt;
      if ((Math.abs(offYaw) < on && Math.abs(offElev) < on) || this.t > LONGEST) { this.there = true; this.held = 0; if (this.shoot) { this.shoot = false; W.fire(); } }
    } else { view.yaw += clamp(left, -top * dt, top * dt); if ((this.held += dt) > HOLD && !W.charge) { this.stop(); return; } }
    this.lastYaw = yaw; this.lastView = view.yaw;
    const show = G.rpgLesson?.phase === "turn" && !this.lowered ? LIFT : 0; if (Math.abs(offYaw) < 0.12) this.lowered = true; // where it is shown: first round, with the gun raised, then down onto him
    view.elev = clamp(view.elev + (elev + show + this.fixElev - view.elev) * (1 - Math.exp(-dt * 8)), view.lo, view.hi);
    this._glow(this.there && W.canFire() && !W.charge);
  }
}
