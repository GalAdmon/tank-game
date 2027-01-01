// Anti-tank teams (Gal 2026-12-26): militia soldiers, one or two of them with an RPG, instead of the giant spider's spit.
// They give the player something to use the Trophy ("Meil Ruach") on.
//
// They are there before the tank is (Gal 2026-12-27): a team lies in wait at a group of low sand heaps (mounds.js), far off in
// the haze, one man behind each heap. Every so often one puts his head up to look, so whoever scans ahead through the sights
// can find them first. They hold their fire until the tank is close, or until they are found out.
//
// How a team fights: The man with the launcher stands up, aims for a few seconds (that is the alarm with the Trophy button),
// fires, drops back behind the sand to reload and often changes place. The riflemen pop up for short bursts. Their bullets
// do nothing to a tank, but they give the team away.
//
// When the tank shoots at one of them the others open fire at once, so that he can get behind another heap. A man who is hit
// is dragged behind the next heap by the others (evac.js), also when they are about to leave.
//
// They never just run (Gal 2026-12-29): a man goes from one heap to the next, a short rush at a time, drops behind it, and only
// then on to the one after, while another is down. So also when the tank drives at them and when they give up.
//
// One of the riflemen is the lookout (Gal 2026-12-27): he watches the tank nearly all the time and calls it out to the others,
// who keep their heads down. Kill him first and they are slower to open fire, and their rockets are aimed worse.
// They pick a place where men have been at work: heaps across the wind, or with a bush on top (mounds.js).
//
// The real thing: an RPG-7 grenade leaves the tube on a small charge at about 115 m/s, a rocket motor lights some 10 m on,
// and the blue-grey smoke and the dust kicked up behind the man show at once where he is. Ours is a little slower, so there
// is time to see it come.
import { Vector3, Color3, Color4, Matrix, Quaternion, Mesh, MeshBuilder, StandardMaterial, ParticleSystem, VertexBuffer } from "./babylon.js";
import { groupsNear } from "./mounds.js";
import { sunDirection } from "./lighting.js";
import { inCompound } from "./berms.js";
import { smokeBetween } from "./spider.js";
import { smokePS } from "./weapons.js";
import { PACE, RPG_LOOKS, RIFLE_LOOKS } from "./soldiers.js";
import { Evac } from "./evac.js";
import { Q } from "./quality.js";

// ---- numbers to play with ----
const NEAR = 165, FAR = 262, WANT = 190; // m: how far from the tank they lie in wait. The haze hides them there, so nobody is seen to appear
const OPEN = 88;                     // m: this close they open fire by themselves
const LOOK = [2.2, 4.2], HIDE = [3, 6.5]; // s a waiting man looks out for the tank, s his head is down again
const WATCH = [7, 11], BLINK = [1.5, 2.6]; // s the lookout watches, s his head is down
const RUN = 5.4;                     // m/s, running for cover
const ROCKET = 80;                   // m/s
const AIM = [3.2, 1.8];              // s of aiming before a shot: until the player has used the Trophy once, and after
const POTS = 2;                       // smoke pots a small team carries
const LOAD = [4.5, 7];                 // s behind cover between two rockets
const STARTLE = 0.7;                 // s from the first machine gun round until they drop: a round outruns its own noise, so nobody ducks before it is there
const REACH = 125;                   // m: further than this nobody shoots
const PAIR = 8;                       // s a launcher that is ready waits for the others, so that they fire together
const APART = [28, 80];              // m between the two halves of a team: rockets from two sides
const LOST = 290;                    // m: the tank has left them behind, and cannot see them go
const CALM = 165;                    // m: the tank has pulled back this far, so they lie in wait again
const TEAMS = [[2, 2], [2, 2], [3, 2], [3, 3]]; // [launchers, rifles] in the first team, the second, and so on

const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const deal = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

// where a trained gunner aims, from where he stands: at the rear door from behind, at the tracks while the tank can still
// drive, and otherwise under the turret from the side. In the tank's own directions: l along it, w across (+: its left), y up
export function weakSpot(u, st, stopped) {
  const a = wrap(Math.atan2(u.x - st.pos.x, u.z - st.pos.z) - st.heading), side = a > 0 ? 1 : -1; if (Math.abs(a) > 2.45) return { l: -3.6, w: 0, y: 1.25 };
  return stopped ? { l: -0.6, w: side, y: 1.65 } : { l: rnd(-1.6, 1.8), w: side * 1.6, y: 0.8 };
}

export class Squad {
  constructor(scene, terrain, weapons, game) {
    Object.assign(this, { scene, terrain, weapons, game });
    this.men = []; this.rockets = []; this.count = 0; this.due = false; this.wait = 0; this.tried = 0; this.drill = false; this.on = false; this.covered = 0;
    this.evac = new Evac(game.soldiers, { place: (m) => this._shelter(m), path: (a, b) => [b], done: (h) => { const free = this.gone ? null : this._free(h); if (free !== null && free !== undefined) h.heap = free; this._go(h, this.gone ? "flee" : "cover", rnd(1, 3)); } });
    this._build();
  }
  // the next giant spider waits while a team is fighting, or about to come
  get busy() { return this.on || (this.due && this.tried < 20); }
  get eye() { return this.men.some((m) => m.eye && !m.u.down); }
  get gunner() { return this.men.find((m) => m.u.rpg && !m.u.down) || null; }
  clear() { for (const m of this.men) this.game.soldiers.remove(m.u); this.men.length = 0; this.evac.clear(); this.rockets.length = 0; this.on = this.due = this.drill = this.waiting = false; this._point(false); this._mark(null); }
  // a giant spider has died: once its young are dealt with, a team comes
  next() { if (!this.on) { this.due = true; this.wait = 6; this.tried = 0; } }

  // the tank was destroyed: the same fight again, from the start
  reset() { if (!this.on) return; const drill = this.drill; this.clear(); this.drill = drill; if (this.count) this.count--; this.next(); }

  // ---------- arriving
  _start() {
    const st = this.game.state, S = this.game.soldiers; if (!S.lods) return false;
    const back = this.game.route?.back() ?? null, dir = back ?? st.heading + (st.speed < -1 ? Math.PI : 0); // strayed from the story's way: back on it, never further out
    const place = groupsNear(st.pos.x, st.pos.z, FAR).map((g) => {
      const dx = g.x - st.pos.x, dz = g.z - st.pos.z, d = Math.hypot(dx, dz), off = Math.abs(wrap(Math.atan2(dx, dz) - dir));
      return { g, d, cost: off * 45 + Math.abs(d - WANT) - (g.worked ? 110 : 0) }; // ahead of the tank if possible
    }).filter((o) => o.d > NEAR && !inCompound(o.g.x, o.g.z, 30) && (back === null || this.game.route.off(o.g.x, o.g.z) < 0)).sort((a, b) => a.cost - b.cost)[0];
    if (!place) return false;
    for (const m of this.men) S.remove(m.u); this.men.length = 0; this.evac.clear();
    const { g } = place, [rpg, rifles] = TEAMS[Math.min(this.count, TEAMS.length - 1)];
    const far = groupsNear(g.x, g.z, APART[1]).filter((o) => o !== g && Math.hypot(o.x - g.x, o.z - g.z) > APART[0] && Math.hypot(o.x - st.pos.x, o.z - st.pos.z) > NEAR * 0.9 && !inCompound(o.x, o.z, 30)).sort((a, b) => { const side = (o) => Math.abs(wrap(Math.atan2(o.x - st.pos.x, o.z - st.pos.z) - Math.atan2(g.x - st.pos.x, g.z - st.pos.z))); return side(b) - side(a); })[0] || g;
    const looks = [...Array.from({ length: rpg }, (_, i) => RPG_LOOKS[i % RPG_LOOKS.length]), ...deal(RIFLE_LOOKS).slice(0, rifles)], heaps = deal([0, 1, 2, 3]).sort((a, b) => !!g.list[b].made - !!g.list[a].made); { const i = looks.length - 1, b = heaps.findIndex((h) => g.list[h].bush); if (b > 0 && i < 4) [heaps[b], heaps[i]] = [heaps[i], heaps[b]]; } // the made ones first, and the lookout under a bush if there is one
    looks.forEach((look, i) => {
      const m = { g: i < rpg && i % 2 || i === rpg && looks.length > rpg + 1 ? far : g, heap: heaps[i % 4], aside: i > 3 ? 1.3 : 0, mode: "wait", eye: i === looks.length - 1, t: 0, left: i * 1.6 + rnd(0, 1.5) }, p = this._spot(m); // not all looking out at the same moment
      m.u = S.add(p.x, p.z, Math.atan2(st.pos.x - p.x, st.pos.z - p.z), "crouch", { look, rpg: i < rpg }); if (m.u) this.men.push(m);
    });
    this.on = this.waiting = true; this.startled = 0; this.due = false; this.left = 0; this.pots = POTS; this.hot = -9; this.time = 0; this.count++; this.mg = this.weapons.mgCount;
    this.game.route?.to(g.x, g.z); this._mark(g); this.game.learn?.say("חוליית נ״ט בגזרה. סרוק בכוונת", 5, 3);
    return true;
  }
  // roughly where they are: the area, not the men
  _mark(g) { const M = this.game.markers; if (this.mark) { M?.remove(this.mark); this.mark = null; } if (g) this.mark = M?.add("ג", g.x + rnd(-14, 14), g.z + rnd(-14, 14), 105); }
  // the fight starts: the tank is close, or it has found them
  _open(found) {
    if (!this.waiting) return; this.waiting = false; this.startled = 0; this._mark(null); const L = this.game.learn, told = this.eye; let i = 0;
    for (const m of this.men) if (!m.u.down) { if (!this.game.soldiers.low(m.u)) this.game.soldiers.play(m.u, "duck", "crouch"); this._go(m, "cover", (found ? 2.2 : 0.8) + (told ? 0 : 6) + i++ * rnd(0.6, 1.4)); }
    if (found) { L?.knows?.("squad"); L?.say(told ? "זיהוי! חוליית נ״ט" : "תצפיתן חוסל", 3.2, 3); } else L?.on("squad");
    this._point(!found && (this.count === 1 || this.drill));
  }
  // a shell or a bomb has landed
  onBlast(p) { if (this.on && this.men.some((m) => !m.u.down && Math.hypot(m.u.x - p.x, m.u.z - p.z) < 18)) this.hot = this.time; if (this.waiting && this.men.some((m) => Math.hypot(m.u.x - p.x, m.u.z - p.z) < 25)) this._open(true); }
  hitTest() { return null; } onHit() {}
  // the machine gun is being fired their way
  _shotAt() {
    const W = this.weapons, n = W.mgCount - this.mg; this.mg = W.mgCount; if (n <= 0) return false; const o = W._gunWorld(W.coax), d = W._gunDir();
    return this.men.some((m) => { const dx = m.u.x - o.x, dz = m.u.z - o.z, t = dx * d.x + dz * d.z; return t > 4 && t < 230 && Math.hypot(dx - d.x * t, dz - d.z * t) < 4; });
  }
  _point(on) { // the green arrow shows the first launcher there is
    if (on === !!this.pointing) return; this.pointing = on;
    const at = new Vector3(); this.game.pointer?.aim(on ? () => { const u = this.gunner?.u; if (u) at.set(u.x, u.y + 2.1, u.z); return at; } : null);
  }

  // behind his heap, seen from the tank
  _spot(m) {
    const h = m.g.list[m.heap], st = this.game.state, dx = h.x - st.pos.x, dz = h.z - st.pos.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    const a = (ux * h.c + uz * h.s) / h.a, b = (uz * h.c - ux * h.s) / h.b, r = 0.86 / Math.hypot(a, b); // to just inside its far foot
    return { x: h.x + ux * r - uz * m.aside, z: h.z + uz * r + ux * m.aside };
  }
  _taken(g, i, m = null) { return this.men.some((o) => o !== m && !o.u.down && (o.g === g && o.heap === i || o.hop?.g === g && o.hop.heap === i)); }
  // the nearest heap of his group with nobody behind it
  _free(m) { const d = (i) => { const p = this._spot({ g: m.g, heap: i, aside: 0 }); return Math.hypot(p.x - m.u.x, p.z - m.u.z); }; return [...m.g.list.keys()].filter((i) => !this._taken(m.g, i)).sort((a, b) => d(a) - d(b))[0]; }
  // the next heap on the way out: close to him, further from the tank, and not past it
  _hop(m, st) {
    const u = m.u, now = Math.hypot(u.x - st.pos.x, u.z - st.pos.z); let best = null, least = Infinity;
    for (const g of groupsNear(u.x, u.z, 80, true)) for (let heap = 0; heap < g.list.length; heap++) {
      if (g === m.g && heap === m.heap || this._taken(g, heap, m)) continue; const p = this._spot({ g, heap, aside: 0 }), dx = p.x - u.x, dz = p.z - u.z, run = Math.hypot(dx, dz), gain = Math.hypot(p.x - st.pos.x, p.z - st.pos.z) - now; if (run < 4 || gain < 3 || g === m.was?.g && heap === m.was.heap) continue;
      const k = Math.max(0, Math.min(1, ((st.pos.x - u.x) * dx + (st.pos.z - u.z) * dz) / (run * run))), pass = Math.hypot(u.x + dx * k - st.pos.x, u.z + dz * k - st.pos.z), cost = run + run * run * 0.02 - gain * 0.4 + Math.max(0, Math.min(now, 26) - pass) * 3; if (cost < least) { least = cost; best = { g, heap, run, at: p }; }
    }
    return best;
  }
  // behind another heap, as near as there is
  _shelter(m) {
    const d = (p) => Math.hypot(p.x - m.u.x, p.z - m.u.z); return [...m.g.list.keys()].filter((i) => i !== m.heap).map((heap) => this._spot({ g: m.g, heap, aside: 1.1 })).filter((p) => d(p) > 4).sort((a, b) => d(a) - d(b))[0] || null;
  }
  // one of them is under fire: the others shoot, he gets away
  _cover(m, st) {
    this.hot = this.time; if (this.covered > 0) return; const list = this.men.filter((o) => o !== m && !o.u.down && o.mode === "cover"); if (!list.length) return; this.covered = 6;
    for (const o of list) o.left = Math.min(o.left, rnd(0.1, 0.6)); if (!m.u.down && m.mode === "cover") { m.move = true; m.t = 0; }
  }
  // across the open under fire: smoke first, and he runs a moment later
  _screen(m, to, st) {
    if (this.pots <= 0 || !to || this.time - this.hot > 6 || this.time - (this.screened ?? -9) < 7 && this.pots < POTS) return; const run = Math.hypot(to.x - m.u.x, to.z - m.u.z), d = Math.hypot(st.pos.x - m.u.x, st.pos.z - m.u.z); if (run < 8 || d < 30 || !this.game.ambush) return;
    this.pots--; this.screened = this.time; m.wait = 1.2; this.game.ambush.smoke({ x: (m.u.x + to.x) / 2, z: (m.u.z + to.z) / 2 }, st.pos);
  }
  // the others go and get whoever was hit. The last man with a launcher keeps fighting
  _rescue(st) {
    if (this.evac.jobs.length) return; const far = (o) => Math.hypot(o.u.x - st.pos.x, o.u.z - st.pos.z) > 26, able = this.men.filter((o) => !o.u.down && far(o) && (this.gone ? o.mode === "flee" || o.mode === "hide" : o.mode === "cover" && !o.u.rpg)); if (!able.length) return;
    const m = this.men.find((o) => o.u.down && !o.saved && o.fell > (this.gone ? 0.6 : 2) && (o.tries || 0) < 2 && far(o)); if (!m) return;
    able.sort((a, b) => Math.hypot(a.u.x - m.u.x, a.u.z - m.u.z) - Math.hypot(b.u.x - m.u.x, b.u.z - m.u.z)); this.evac.start(m, able);
  }
  _go(m, mode, left = 0) { m.dest = null; m.mode = mode; m.t = 0; m.left = left; }
  _clip(m, want) { // on the way up, on the way down or flinching: let him finish
    const u = m.u; if (u.clip === want || (["rise", "duck", "hit"].includes(u.clip) && u.then)) return;
    this.game.soldiers.play(u, want);
  }

  // ---------- one man
  _man(m, dt, st, safe) {
    const u = m.u, S = this.game.soldiers; m.t += dt; m.left -= dt;
    const dx = st.pos.x - u.x, dz = st.pos.z - u.z, dist = Math.hypot(dx, dz), face = Math.atan2(dx, dz);
    const turn = (to, rate) => { const e = wrap(to - u.yaw); u.yaw += Math.sign(e) * Math.min(Math.abs(e), rate * dt); };
    const away = (o) => Math.hypot(o.u.x - st.pos.x, o.u.z - st.pos.z);
    const run = (to) => { turn(to, 5); u.rush = RUN / (PACE.run * u.speed * u.tall); u.x += Math.sin(u.yaw) * RUN * dt; u.z += Math.cos(u.yaw) * RUN * dt; this._clip(m, "run"); };
    if (m.mode === "help" && dist >= 22) return; // evac.js moves him
    if (m.mode !== "go" && m.mode !== "flee") u.rush = 1;
    if (dist < 32 && dist >= 22 && m.mode === "cover" && !m.move && m.t > 0.5) { const h = this._hop(m, st); if (h && h.run < 30) { m.hop = h; this._go(m, "flee"); this._screen(m, h.at, st); } } // out before it gets here, while there is a heap close by
    if (dist < 22 && m.mode !== "flee") { if (m.mode === "aim") this.game.trophy.unlock(m); m.hop = null; this._go(m, "flee"); }
    switch (m.mode) {
      case "wait": { // lying in wait: mostly behind the heap, now and then a look over it. The launcher stays down longer than the others
        turn(face, 1.5); const up = !S.low(u), s = this._spot(m);
        if (Math.hypot(s.x - u.x, s.z - u.z) > 0.5 && !up) { const e = Math.hypot(s.x - u.x, s.z - u.z), k = Math.min(1, 0.7 * dt / e); u.x += (s.x - u.x) * k; u.z += (s.z - u.z) * k; } // keeps the heap between them as the tank moves round
        if (m.left > 0) break;
        if (up) { S.play(u, "duck", "crouch"); m.left = m.eye ? rnd(...BLINK) : rnd(...HIDE) * (u.rpg ? 1.3 : 1) * (this.eye ? 1.6 : 1); } else { S.play(u, "rise", m.eye ? "idle" : "aim"); m.left = m.eye ? rnd(...WATCH) : rnd(...LOOK); if (m.eye) this._glass(u, st); }
        break;
      }
      case "go": {
        if (m.wait > 0) { m.wait -= dt; this._clip(m, "crouch"); break; } // till the smoke has spread
        const s = m.dest ||= this._spot(m), ex = s.x - u.x, ez = s.z - u.z, d = Math.hypot(ex, ez);
        if (d < 0.35 || (d < 0.9 && m.near !== undefined && d > m.near)) { m.near = undefined; S.play(u, "duck", "crouch"); this._go(m, "cover", u.rpg ? rnd(2.5, 5) : rnd(1, 4)); if (u.rpg && !u.loaded) m.left = Math.max(m.left, 4); break; }
        m.near = d; run(Math.atan2(ex, ez)); break;
      }
      case "cover": {
        turn(face, 3); this._clip(m, "crouch");
        if (u.rpg && !u.loaded && m.t > 3.5) { u.loaded = true; }
        const s = this._spot(m); if (Math.hypot(s.x - u.x, s.z - u.z) > 2.2) { this._go(m, "go"); break; } // the tank has come round: so does he
        if (m.left > 0 || safe || dist > REACH || smokeBetween(this.weapons, u, st.pos)) break;
        const drilled = this.game.learn?.has("trophy"); if (u.rpg && (!u.loaded || !drilled && this.game.trophy.lock)) break; // until the player knows the Trophy, one launcher at a time
        if (u.rpg && drilled) { // from then on together, from both sides, so that the rockets arrive in the same moment
          const all = this.men.filter((o) => o.u.rpg && !o.u.down && (o.mode === "cover" || o.mode === "go" || o.mode === "hide")), ready = all.filter((o) => o.mode === "cover" && o.u.loaded && o.left <= 0 && away(o) < REACH && !smokeBetween(this.weapons, o.u, st.pos));
          if (ready.length < all.length && m.left > -PAIR || !ready.includes(m)) break; const last = Math.max(...ready.map(away));
          for (const o of ready) { S.play(o.u, "rise", "aim"); this._go(o, "aim", AIM[1] + (last - away(o)) / ROCKET); this.game.trophy.lockOn(new Vector3(o.u.x, o.u.y + 1.4, o.u.z), o.left + 0.3, o); } break;
        }
        S.play(u, "rise", "aim"); this._go(m, "aim");
        if (u.rpg) { m.left = AIM[0]; this.game.trophy.lockOn(new Vector3(u.x, u.y + 1.4, u.z), m.left + 0.3, m); } else { m.left = rnd(0.7, 1.6); m.bursts = 1 + (Math.random() * 3 | 0); }
        break;
      }
      case "aim": {
        turn(face, 2.5);
        if (u.clip === "hit" || safe || smokeBetween(this.weapons, u, st.pos)) { this.game.trophy.unlock(m); this._down(m, rnd(2, 4)); break; } // shaken by something landing close, or he cannot see the tank
        this._clip(m, "aim");
        if (m.left > 0) break;
        S.play(u, "shoot"); this._go(m, "shoot", u.rpg ? 0.65 : 0.72); m.shots = 0; if (u.rpg) this._launch(m, st, this.eye ? { lead: 0.88, miss: 0.3 + dist * 0.007, at: weakSpot(u, st, Math.abs(st.speed) < 2) } : { lead: 0.4, miss: 1.4 });
        break;
      }
      case "shoot":
        if (!u.rpg) { while (m.shots < 3 && m.t > 0.034 + m.shots * 0.1) { m.shots++; this._bullet(u, st); } }
        if (m.left > 0) break;
        if (!u.rpg && --m.bursts > 0) { S.play(u, "aim"); this._go(m, "aim", rnd(0.3, 0.9)); break; }
        this._down(m, u.rpg ? rnd(...LOAD) : rnd(3, 7)); if (u.rpg || Math.random() < 0.3) m.move = true; // he has shown himself: another heap
        break;
      case "flee": { // the tank is on top of him, or the fight is lost: away, but from one heap to the next
        if (m.wait > 0 && dist > 26) { m.wait -= dt; this._clip(m, "crouch"); break; }
        let s = m.hop?.at; if (!s || Math.hypot(s.x - st.pos.x, s.z - st.pos.z) < Math.min(18, Math.hypot(s.x - u.x, s.z - u.z) + 11)) /* the tank would be there first */ { m.hop = this._hop(m, st); s = m.hop?.at; this._screen(m, s, st); }
        if (!s) { run(face + Math.PI); break; } // nothing to hide behind out here
        const ex = s.x - u.x, ez = s.z - u.z; if (Math.hypot(ex, ez) > 0.5) { run(Math.atan2(ex, ez)); break; }
        m.was = { g: m.g, heap: m.heap }; m.g = m.hop.g; m.heap = m.hop.heap; m.aside = 0; m.hop = null; S.play(u, "duck", "crouch"); this._go(m, "hide", rnd(1.4, 2.8)); break;
      }
      case "hide": { // down behind it for a breath, then on, one at a time. With the tank far enough away he stays and fights
        turn(face, 3); this._clip(m, "crouch"); if (m.left > 0) break; if (!this.gone && dist > 40) { this._go(m, "cover", rnd(1, 3)); break; }
        if (m.t < 6 && this.men.some((o) => o !== m && !o.u.down && o.mode === "flee")) break; this._go(m, "flee"); break;
      }
    }
    if (m.mode === "cover" && m.move && m.t > 0.8 && !this.men.some((o) => o !== m && !o.u.down && o.mode === "go")) { // to another heap, if there is a free one. One at a time, the others cover him
      m.move = false; const free = this._free(m); if (free !== undefined) { m.heap = free; m.aside = 0; this._go(m, "go"); this._screen(m, this._spot(m), st); for (const o of this.men) if (o !== m && !o.u.down && !o.u.rpg && o.mode === "cover") o.left = Math.min(o.left, rnd(0.1, 0.8)); }
    }
  }
  // the sun on the lookout's field glasses: only when it stands in front of him
  _glass(u, st) {
    const d = this.sun ||= sunDirection().scale(-1), x = st.pos.x - u.x, z = st.pos.z - u.z, n = Math.hypot(x, z) || 1; if ((d.x * x + d.z * z) / n < 0.25 * Math.hypot(d.x, d.z)) return;
    this.weapons._pooledFlash(new Vector3(u.x + (x / n) * 0.3, u.y + 1.6 * u.tall, u.z + (z / n) * 0.3), 0.8, 0.3);
  }
  _down(m, left) { this.game.soldiers.play(m.u, "duck", "crouch"); this._go(m, "cover", left); }

  _bullet(u, st) {
    const s = Math.sin(u.yaw), c = Math.cos(u.yaw), k = u.tall, at = new Vector3(u.x + s * 0.85 - c * 0.12, u.y + 1.45 * k, u.z + c * 0.85 + s * 0.12);
    this.weapons._pooledFlash(at, 0.7, 0.05, 4); this.game.sound?.rifle?.(at);
    if (Math.random() < 0.35) { // the armour does not mind a rifle, so they go for the glass on the roof: the gunner's sight (Gal 2026-12-29)
      const y = st.heading + st.turretYaw, l = rnd(0.2, 1.3), w = rnd(-0.9, 0.9), p = new Vector3(st.pos.x + Math.sin(y) * l + Math.cos(y) * w, st.y + rnd(2.3, 2.8), st.pos.z + Math.cos(y) * l - Math.sin(y) * w);
      if (!this.game.sight?.on) this.weapons.sparks(p, new Vector3(-s, 0.4, -c), 0.12); // (right before the zoomed lens a spark would fill the screen)
      this.game.sound?.plink?.(p); this.game.hitFrom?.graze(u.x - st.pos.x, u.z - st.pos.z);
      this.game.hull?.hit("rifle", p, { from: { x: u.x - st.pos.x, z: u.z - st.pos.z } });
    }
  }

  // ---------- the rocket
  // o: lead (how well he aims ahead of a moving tank, 1 = perfectly), miss (m)
  _launch(m, st, { lead: ahead = 0.6, miss = 0.8, at = null } = {}) { // at: the weak place he picks out (weakSpot below)
    const u = m.u, s = Math.sin(u.yaw), c = Math.cos(u.yaw), k = u.tall, from = new Vector3(u.x + s * 0.8, u.y + 1.55 * k, u.z + c * 0.8);
    const T = Math.hypot(st.pos.x - u.x, st.pos.z - u.z) / ROCKET, lead = ahead * T * st.speed + (at?.l || 0), w = at?.w || 0, hs = Math.sin(st.heading), hc = Math.cos(st.heading), y = at ? at.y + rnd(-0.18, 0.18) * (1 + miss) : rnd(1.1, 2.1); // he aims a little ahead, not enough for a fast tank
    const to = new Vector3(st.pos.x + hs * lead + hc * w + rnd(-miss, miss), st.y + y, st.pos.z + hc * lead - hs * w + rnd(-miss, miss));
    const dir = to.subtract(from).normalize();
    this.rockets.push({ p: from, last: from.clone(), v: dir.scale(ROCKET), t: 0, spin: 0 }); u.loaded = false; this.game.trophy.fired(u); this.game.ambush?.launched(u); const L = this.game.rpgLesson, film = L?.due; if (film) L.start(this.rockets[this.rockets.length - 1], u); // the first one ever: in slow motion
    this.weapons._pooledFlash(from, 1.8, 0.1, 9); this.game.sound?.rpg?.(from);
    // the backblast: a grey-blue jet out of the rear of the tube, and the sand it lifts behind him
    const puff = (name, at, n, d1, d2, s0, s1, life, c0) => {
      const p = smokePS(name, n, this.scene); p.emitter = at; p.minEmitBox = new Vector3(-0.2, -0.1, -0.2); p.maxEmitBox = new Vector3(0.2, 0.2, 0.2); p.direction1 = d1; p.direction2 = d2; p.minEmitPower = 0.5; p.maxEmitPower = 1;
      p.addColorGradient(0, c0); p.addColorGradient(1, new Color4(1.05, 1, 0.92, 0)); p.addSizeGradient(0, s0); p.addSizeGradient(1, s1); p.minLifeTime = life * 0.5; p.maxLifeTime = life; p.addDragGradient(0, 0.5); p.addDragGradient(1, 0.96);
      p.gravity = new Vector3(0.7, 0.15, 0.3); p.manualEmitCount = Math.round(n * Math.max(0.5, Q.particles)); p.targetStopDuration = 0.1; p.disposeOnStop = true; p.blendMode = ParticleSystem.BLENDMODE_STANDARD; p.start();
    };
    const b = dir.scale(-1), r = (a, w) => new Vector3(b.x * a - w, -0.6, b.z * a - w), q = (a, w) => new Vector3(b.x * a + w, 1.6, b.z * a + w);
    { // and for an instant fire behind the tube, longer than the man is tall (seen in every photo of one being fired)
      const f = smokePS("rpgFire", 14, this.scene); f.emitter = from.add(b.scale(1.3)); f.minEmitBox = new Vector3(-0.08, -0.08, -0.08); f.maxEmitBox = new Vector3(0.08, 0.08, 0.08); f.direction1 = b.scale(5).add(new Vector3(-1.4, -1, -1.4)); f.direction2 = b.scale(24).add(new Vector3(1.4, 0.8, 1.4)); f.minEmitPower = 0.6; f.maxEmitPower = 1;
      f.addColorGradient(0, new Color4(2.6, 2.1, 0.9, 0.95)); f.addColorGradient(0.45, new Color4(2.1, 0.95, 0.28, 0.85)); f.addColorGradient(1, new Color4(0.8, 0.5, 0.35, 0)); f.addSizeGradient(0, 0.5); f.addSizeGradient(1, 2.1); f.minLifeTime = 0.12; f.maxLifeTime = 0.26; f.manualEmitCount = 14; f.targetStopDuration = 0.1; f.disposeOnStop = true; f.blendMode = ParticleSystem.BLENDMODE_STANDARD; f.start();
    }
    puff("rpgJet", from.add(b.scale(1.7)), 22, r(9, 1.2), q(20, 1.2), 0.8, 5, 3.6, new Color4(1.36, 1.36, 1.38, 0.8));
    puff("rpgDust", new Vector3(u.x - s * 2.6, u.y + 0.2, u.z - c * 2.6), 26, r(4, 4), q(10, 4), 1.2, 7, 5, new Color4(1.38, 1.27, 1.06, 0.75));
  }
  remove(r) { const i = this.rockets.indexOf(r); if (i >= 0) this.rockets.splice(i, 1); }
  _inTank(p, st) {
    const c = Math.cos(st.heading), s = Math.sin(st.heading), dx = p.x - st.pos.x, dz = p.z - st.pos.z;
    return Math.abs(dx * c - dz * s) < 1.95 && Math.abs(dx * s + dz * c) < 4.1 && p.y < st.y + 2.7 && p.y > st.y - 0.5;
  }
  _fly(dt, st, rock, view) {
    for (const r of this.rockets.slice()) {
      r.t += dt; r.spin += dt * 9; r.last.copyFrom(r.p); if (r.film) this.game.rpgLesson.steer(r);
      for (let i = 0, n = Math.max(1, Math.ceil(dt * ROCKET / 0.8)); i < n; i++) { // short steps, so it can't pass through the tank between two frames
        r.p.addInPlaceFromFloats(r.v.x * dt / n, r.v.y * dt / n, r.v.z * dt / n);
        if (this._inTank(r.p, st)) { this.remove(r); this._struck(r, st, rock, view); break; }
        if (!r.film && r.t > 0.12 && r.p.y <= this.terrain.heightAt(r.p.x, r.p.z)) { this.remove(r); this.weapons._explode(r.p, true, 0.35); break; }
      }
      if (r.t > 4.5) { this.remove(r); this.weapons._pooledFlash(r.p, 3, 0.12, 12); } // the real one blows itself up too
      this._smoke(r);
    }
  }
  _smoke(r) { // the trail: one cloud of puffs for all rockets, laid along the stretch flown in this frame
    if (r.t < 0.09 && !r.film) return; const ps = this.trail, a = r.last.clone(), b = r.p.clone(); if (r.film) { const back = r.v.scale(-3.2 / ROCKET); a.addInPlace(back); b.addInPlace(back); } // not into the camera beside it
    ps.emitter = b; // (only so it is not thinned out as if it were far away)
    ps.startPositionFunction = (wm, pos) => { const k = Math.random(); pos.set(a.x + (b.x - a.x) * k + rnd(-0.1, 0.1), a.y + (b.y - a.y) * k + rnd(-0.1, 0.1), a.z + (b.z - a.z) * k + rnd(-0.1, 0.1)); };
    ps.manualEmitCount = Math.max(1, Math.round(Vector3.Distance(a, b) * 1.7 * Math.max(0.6, Q.particles)));
  }
  // a hollow charge on thick armour: a hard bang, a jolt, and whatever it breaks (hull.js)
  _struck(r, st, rock, view) {
    const W = this.weapons, p = r.p, back = r.v.scale(-1 / ROCKET);
    if (!this.game.hull.hit("rpg", p, { from: back })) { // it slid off: a flash and a howl, and the tank drives on
      W._pooledFlash(p, 2.6, 0.12, 12); W.sparks(p, back.add(new Vector3(rnd(-1, 1), 0.9, rnd(-1, 1))).normalize(), 0.8); W.shake = Math.max(W.shake, 0.4); this.game.sound?.ricochet?.(p); this.game.haptic?.(0.5); return;
    }
    W._pooledFlash(p, 5.5, 0.16, 24); W.sparks(p, back, 1); W.dustPuff(new Vector3(st.pos.x, st.y + 0.8, st.pos.z), 1.1);
    const s = smokePS("rpgBurst", 34, this.scene); s.emitter = p.clone(); s.minEmitBox = new Vector3(-0.3, -0.2, -0.3); s.maxEmitBox = new Vector3(0.3, 0.4, 0.3);
    s.direction1 = back.scale(3).add(new Vector3(-3, 0.5, -3)); s.direction2 = back.scale(9).add(new Vector3(3, 5, 3)); s.minEmitPower = 0.5; s.maxEmitPower = 1;
    s.addColorGradient(0, new Color4(0.3, 0.27, 0.24, 0.9)); s.addColorGradient(0.4, new Color4(0.5, 0.46, 0.4, 0.55)); s.addColorGradient(1, new Color4(0.9, 0.85, 0.75, 0)); s.addSizeGradient(0, 0.9); s.addSizeGradient(1, 4.6);
    s.minLifeTime = 1.2; s.maxLifeTime = 3; s.addDragGradient(0, 0.5); s.addDragGradient(1, 0.95); s.gravity = new Vector3(0.8, 0.9, 0.3); s.manualEmitCount = Math.round(34 * Math.max(0.5, Q.particles)); s.targetStopDuration = 0.1; s.disposeOnStop = true; s.blendMode = ParticleSystem.BLENDMODE_STANDARD; s.start();
    st.speed *= 0.45; const twist = rnd(0.02, 0.05) * (Math.random() < 0.5 ? -1 : 1); st.heading += twist; view.yaw += twist; rock.v += rnd(0.35, 0.6) * (Math.random() < 0.5 ? -1 : 1);
    W.shake = Math.max(W.shake, 0.8);
    this.game.sound?.rpgHit?.(p); this.game.haptic?.(1); this.game.ambush?.scored?.();
  }

  // ---------- every frame
  update(dt, st, rock, view) {
    if (document.body.classList.contains("lobby")) { if (this.on || this.rockets.length) this.clear(); return; }
    this.time = (this.time || 0) + dt; const safe = inCompound(st.pos.x, st.pos.z), G = this.game;
    if (this.due && !this.on && !this.evac.jobs.length && !safe && !G.ambush?.busy && (G.route?.back() != null || G.spider.mode === "wait" && G.brood.wait === null && !G.brood.alive.length) && !G.supply?.pending) {
      if ((this.wait -= dt) <= 0 && !this._start()) { this.wait = 1; this.tried++; } // no heaps near here: look again as the tank drives on
    }
    if (this.men.length) {
      let near = Infinity; const up = this.men.filter((m) => !m.u.down);
      for (const m of this.men) if (m.u.down) { if (!m.fell) { m.fell = 0.01; G.trophy.unlock(m); if (this.on && !this.waiting) this._cover(m, st); } else m.fell += dt; }
      this.covered -= dt; if (this.on && !this.waiting) for (const m of up) if (m.u.clip === "hit") this._cover(m, st);
      if (!this.waiting) this._rescue(st); this.evac.update(dt);
      for (const m of up) { this._man(m, dt, st, safe); near = Math.min(near, Math.hypot(m.u.x - st.pos.x, m.u.z - st.pos.z)); }
      const armed = !!this.gunner; if (this.on && !armed) { // without a launcher they have nothing against a tank: the rest run for it
        this._point(false); this._mark(null); this.on = this.waiting = false; if (this.drill) this.next(); else G.teamGone?.();
        this.gone = true; let i = 0; for (const m of up) if (m.mode !== "flee" && m.mode !== "help") { G.soldiers.low(m.u) || G.soldiers.play(m.u, "duck", "crouch"); this._go(m, "hide", 0.4 + 1.3 * i++); }
      }
      if (this.on) this.gone = false;
      if (this.on && !this.waiting && this._shotAt()) this.hot = this.time;
      if (this.on && this.waiting) { const hurt = this.men.some((m) => m.u.down || m.u.clip === "hit"); if (this._shotAt() || this.startled > 0) this.startled = (this.startled || 0) + dt; if (hurt || this.startled > STARTLE) this._open(true); else if (!safe && near < (this.eye ? OPEN : OPEN * 0.7) && !up.every((m) => smokeBetween(this.weapons, m.u, st.pos))) this._open(false); }
      else if (this.on && near > CALM && up.every((m) => m.mode === "cover")) { this.waiting = true; this.mg = this.weapons.mgCount; this._point(false); this._mark(up[0].g); for (const m of up) this._go(m, "wait", rnd(1, 5)); }
      if (this.on && near > LOST && !G.wilds?.on) { this._away(); if (this.count) this.count--; this.next(); } // the tank drove off: they turn up again somewhere else. In the story they wait where they are
      else for (const m of this.men.slice()) if (!this.on && Math.hypot(m.u.x - st.pos.x, m.u.z - st.pos.z) > 200) { G.soldiers.remove(m.u); this.men.splice(this.men.indexOf(m), 1); }
    }
    this._fly(dt, st, rock, view);
    this._draw();
  }
  _away() { for (const m of this.men) this.game.soldiers.remove(m.u); this.men.length = 0; this.evac.clear(); this.on = this.waiting = false; this._point(false); this._mark(null); }

  _draw() {
    const list = this._list || (this._list = []); list.length = 0;
    for (const r of this.rockets) { if (r.film) continue; // (rpglesson.js draws its own, made to be seen from close by)
      Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, this._d.copyFrom(r.v).scaleInPlace(1 / ROCKET), this._q);
      const k = 1 + Math.min(1, r.t * 2) * 0.7; // drawn a little larger as it nears, or it would be a dot on a phone
      Matrix.ComposeToRef(this._s.set(k, k, k), this._q, r.p, this._m); list.push(...this._m.m);
    }
    this.mesh.setEnabled(list.length > 0); this.weapons._fill(this.mesh, "_rocketArr", list);
  }
  _build() {
    const s = this.scene, part = (o, y, col) => { // along +Y, nose up
      const m = MeshBuilder.CreateCylinder("r", { tessellation: 8, ...o }, s); m.position.y = y; m.bakeCurrentTransformIntoVertices();
      const n = m.getTotalVertices(), c = new Float32Array(n * 4); for (let i = 0; i < n; i++) c.set([...col, 1], i * 4); m.setVerticesData(VertexBuffer.ColorKind, c); return m;
    };
    const ochre = [0.46, 0.41, 0.2], dark = [0.2, 0.2, 0.19], fire = [1, 0.86, 0.55];
    const m = this.mesh = Mesh.MergeMeshes([
      part({ height: 0.3, diameterTop: 0.02, diameterBottom: 0.1 }, 0.4, ochre), part({ height: 0.16, diameterTop: 0.1, diameterBottom: 0.05 }, 0.17, ochre), part({ height: 0.5, diameter: 0.045 }, -0.15, dark),
      part({ height: 0.01, diameterTop: 0.2, diameterBottom: 0.2, tessellation: 4 }, -0.36, dark), part({ height: 0.01, diameterTop: 0.62, diameterBottom: 0.62, tessellation: 14 }, -0.42, fire), part({ height: 0.8, diameterTop: 0.34, diameterBottom: 0.01 }, -0.82, fire),
    ], true); m.name = "rocket";
    const mat = m.material = new StandardMaterial("rocket", s); mat.disableLighting = true; mat.emissiveColor = Color3.White(); mat.specularColor = Color3.Black(); mat.backFaceCulling = false;
    m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.thinInstanceSetBuffer("matrix", new Float32Array(16 * 64), 16, false); m.thinInstanceCount = 0; m.setEnabled(false);
    this._m = new Matrix(); this._q = new Quaternion(); this._s = new Vector3(); this._d = new Vector3();
    const ps = this.trail = smokePS("rpgTrail", 360, s); ps.emitter = Vector3.Zero(); ps.direction1 = new Vector3(-0.5, -0.2, -0.5); ps.direction2 = new Vector3(0.5, 0.5, 0.5); ps.minEmitPower = 0.3; ps.maxEmitPower = 1;
    ps.addColorGradient(0, new Color4(1.4, 1.38, 1.34, 0.85)); ps.addColorGradient(1, new Color4(1.02, 1, 0.95, 0)); ps.addSizeGradient(0, 0.6); ps.addSizeGradient(0.3, 1.3); ps.addSizeGradient(1, 2.6);
    ps.minLifeTime = 1.1; ps.maxLifeTime = 2.6; ps.gravity = new Vector3(0.6, 0.1, 0.25); ps.blendMode = ParticleSystem.BLENDMODE_STANDARD; ps.emitRate = 0; ps.manualEmitCount = 0; ps.start();
  }
}
