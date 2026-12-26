// The tank itself as a weapon (Gal 2026-12-22): 65 tonnes that ram, and a six-metre steel barrel that swings.
// - Ramming: drive into the giant spider fast enough and it is hurt, shoved back and stunned; the tank loses speed.
// - Barrel: a turret swing knocks its head aside and breaks its grip, knocks over flags and range targets, and
//   throws off anything climbing on the turret (brood.js).
import { Vector3 } from "@babylonjs/core";

const RAM_MIN = 5; // m/s (18 km/h)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// nearest points: a segment a-b to a point c -> distance and how far along
function segDist(a, b, c) {
  const d = b.subtract(a), t = clamp(Vector3.Dot(c.subtract(a), d) / d.lengthSquared(), 0, 1), p = a.add(d.scale(t));
  return { d: Vector3.Distance(p, c), t, p };
}

export class Ram {
  constructor(weapons, spider, wreckables, game) {
    Object.assign(this, { weapons, spider, wreckables, game }); // wreckables: () => list of Breakables
    this.ramWait = 0; this.swingWait = 0; this.prevYaw = null; this.spin = 0;
  }

  update(dt) {
    const st = this.game.state, sp = this.spider, w = this.weapons;
    this.ramWait -= dt; this.swingWait -= dt;
    const aim = st.heading + st.turretYaw;
    const dy = this.prevYaw === null ? 0 : Math.atan2(Math.sin(aim - this.prevYaw), Math.cos(aim - this.prevYaw)); this.prevYaw = aim;
    this.spin += (dy / dt - this.spin) * Math.min(1, dt * 14); // the barrel's own turning, hull turn included (rad/s)

    // hull against the giant spider: contact within the front (or back) arc, along the way the tank is going
    const live = sp.visible && !["wait", "dying", "dead"].includes(sp.mode);
    if (live && this.ramWait <= 0 && Math.abs(st.speed) > RAM_MIN) {
      const dir = new Vector3(Math.sin(st.heading), 0, Math.cos(st.heading)).scale(Math.sign(st.speed));
      const nose = new Vector3(st.pos.x, 0, st.pos.z).add(dir.scale(4.3));
      for (const s of sp._spheres()) {
        const to = new Vector3(s.c.x - nose.x, 0, s.c.z - nose.z), d = to.length();
        if (d > s.r + 1.6 || Vector3.Dot(to, dir) < d * 0.35) continue;
        const v = Math.abs(st.speed);
        this.ramWait = 1.5;
        sp.shove(clamp(v * 1.8, 8, 28), dir, 6 + v * 0.9, s.c.add(dir.scale(-s.r)));
        st.speed *= 0.35;
        w.shake = Math.max(w.shake, 0.75); this.game.haptic?.(1); this.game.sound?.ram?.(1);
        w.dustPuff(new Vector3(nose.x, st.y + 0.2, nose.z), 0.9);
        this.game.learn?.on("rammed");
        break;
      }
    }

    // nothing for the barrel to hit unless it moves and something stands within its reach (saves work on phones)
    const moving = Math.abs(this.spin) > 0.15 || Math.abs(st.speed) > 1, close = (x, z, r) => (x - st.pos.x) ** 2 + (z - st.pos.z) ** 2 < r * r;
    const poles = this._near || (this._near = []); poles.length = 0;
    if (moving) for (const br of this.wreckables()) for (const it of br.items) if (it.state === "up" && !it.solid && it.kind === "topple" && close(it.foot.x, it.foot.z, 10)) poles.push([br, it]);
    if (!moving || (!poles.length && !(live && close(sp.pos.x, sp.pos.z, 22)))) return;

    // the barrel, breech to muzzle
    const a = w._gunWorld(new Vector3(0, 0.35, 0.6)), b = w._gunWorld(w.muzzle);
    const tipV = (t) => { // how fast that point of the barrel moves over the ground
      const p = a.add(b.subtract(a).scale(t)), rx = p.x - st.pos.x, rz = p.z - st.pos.z;
      return new Vector3(rz * this.spin + Math.sin(st.heading) * st.speed, 0, -rx * this.spin + Math.cos(st.heading) * st.speed);
    };
    if (this.game.spin?.step) return; // the full spin does its own hitting (spin.js)
    if (live && this.swingWait <= 0 && Math.abs(this.spin) > 0.55) {
      const reach = ["grab", "lunge", "threat"].includes(sp.mode) ? 0.9 : 0.3; // jaws and feelers reach out ahead of the head
      for (const s of sp._spheres().slice(1)) { // thorax and head
        const h = segDist(a, b, s.c);
        if (h.d > s.r + reach || h.t < 0.25) continue;
        const v = tipV(h.t); if (v.length() < 2) continue;
        this.swingWait = 1.3;
        const grabbed = sp.mode === "grab";
        sp.shove(grabbed ? 12 : 8, v.normalizeToNew(), grabbed ? 9 : 5, h.p);
        w.shake = Math.max(w.shake, 0.4); this.game.haptic?.(0.5); this.game.sound?.softHit?.(grabbed ? 1 : 0.8);
        this.game.learn?.on("swung");
        break;
      }
    }
    for (const [br, it] of poles) { // poles and boards the barrel can reach
      const top = it.foot.y + (it.target ? 3.1 : it.height), c = new Vector3(it.foot.x, 0, it.foot.z);
      const h = segDist(new Vector3(a.x, 0, a.z), new Vector3(b.x, 0, b.z), c), y = a.y + (b.y - a.y) * h.t;
      if (h.d > it.radius + 0.15 || y > top) continue;
      const v = tipV(h.t); if (v.length() < 1.2) continue;
      br.break(it, v.normalizeToNew(), v.length()); this.game.sound?.swing?.(0.5);
    }
  }
}
