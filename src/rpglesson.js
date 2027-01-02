// The first rocket (Gal 1.1.2027). In tests players were overwhelmed in the ambush, and did not grasp how the Trophy works. So the
// first time a rocket is fired at them there, time slows down and it all happens once in parts, with nothing else going on:
//   fly    קרני calls it out. The camera leaves the tube with the rocket and follows it to the tank. The button comes up, and the
//          rocket all but stops in the air until the player has pressed it
//   stop   seen from the side: the launcher swings round and the rocket is broken up in the air
//   turn   the gun swings to where it came from, while the camera goes back to the player's own place
//   shoot  only the cannon's button works, and it glows. The world waits for the shot
// Then time runs as always, and the next time the same things come at full speed.
// The man who fired is never shown (Gal 1.1.2027): he is nobody in the story, and a look at him would say that he is. The camera starts
// in front of him and looks away from him; afterwards he is as far off as any other.
import { Vector3, Color3, Color4, Mesh, MeshBuilder, StandardMaterial, VertexBuffer, Quaternion } from "./babylon.js";
import { pace } from "./pace.js";
import { lock, cue } from "./cue.js";

const ROCKET = 80;            // m/s (squad.js)
const AHEAD = 5;              // m in front of the tube when the picture starts: the man is behind the camera
const FAR = 95;               // m from the tank: fired from further off, the picture starts here, or it would fly for ever
const ALERT = 1.7;            // s until the button comes up: קרני's first word, and a look at what is coming
const WAIT = 23;              // m from the tank: here it hangs until the button is pressed
const NEAR = 27;              // m: this close, and with the button pressed, the picture goes over to the side
const FAST = 21, EASE = 2;    // m/s the rocket is seen to fly at most; s over which it slows down towards WAIT
const STOP = 0.1;             // pace while the Trophy works
const LOOK = 1.5;             // s to look at what is left of the rocket
const TURN = 0.55, BACK = 2;  // pace while the gun turns; s the camera takes to get back
const AIM = 0.3, SHOT = 0.55; // pace while the player has the shot, and once it is fired
const STILL = 0.02;           // what is left of the enemy's time meanwhile
const NEARLY = 16;            // m from the man: a shell that lands this close gets him
const AFTER = 1.1, WAKE = 0.9; // s to see it hit; s until time runs as always
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), mix = (a, b, k) => a + (b - a) * k;

export class RpgLesson {
  constructor(scene, game) { Object.assign(this, { scene, game }); this.phase = null; this.t = 0; this.wake = 0; this._model(); }
  get on() { return !!this.phase; }
  get film() { return this.on && this.phase !== "shoot"; }       // the camera is not the player's
  get holdsGun() { return this.phase === "fly" || this.phase === "stop"; } // the gun turns only once the rocket is gone
  get quiet() { return this.phase === "fly" && this.t < ALERT; } // no alert yet
  // the next rocket fired at the tank is the one
  get due() { const G = this.game, S = G.story; return !this.on && !!S?.on && S.stage === 2 && !S.kept.rpg && !G.hull.lost && !document.body.classList.contains("lobby"); }

  // one rocket alone is enough here: whoever stands at a good distance to watch it come
  pick(list, E) { const off = (m) => Math.abs(Math.hypot(m.u.x - E.x, m.u.z - E.z) - 70); return [...list].sort((a, b) => off(a) - off(b)).slice(0, 1); }

  // it has left the tube (squad.js)
  start(rocket, man) {
    const G = this.game, W = G.weapons, A = G.ambush; this.rocket = rocket; this.man = man; this.phase = "fly"; this.t = 0; this.wake = 0; this.pressed = false;
    G.sight.toggle(false); G.sight.t = 0; G.mortar.cancel();
    for (const L of G.trophy.launchers) L.charges = Math.max(L.charges, 1);
    if (!W.shellsLeft) W.addShells(1); if (!W.ready) { W.ready = 1; W.stowed--; W.refill = 0; } W.reload = 0; // a shell in the barrel, whatever went on before
    A.holdFire(); G.squad.rockets = G.squad.rockets.filter((r) => r === rocket); G.learn.clear(); G.learn.knows("trophy");
    G.calmDust(); G.state.speed *= 0.3; // the cut to the rocket hides it: a fast tank stands in a cloud of its own dust, and nothing would be seen of what this is all about
    rocket.film = true; const d = this._way(rocket.p); rocket.p.addInPlace(d.scale(Math.max(AHEAD, Vector3.Distance(rocket.p, this._centre()) - FAR))); rocket.last.copyFrom(rocket.p);
    this.side = this._clearer(rocket.p, d); lock([]); G.cut.bars(true); G.sound?.slow?.(true); G.story.comms.say("kar_rpg", { now: true });
  }
  _centre() { const st = this.game.state; return new Vector3(st.pos.x, st.y + 1.7, st.pos.z); }
  _way(p) { return this._centre().subtract(p).normalize(); }
  // the side on which fewer walls and banks stand between the camera and the tank
  _clearer(p, d) {
    const X = this.game.site, T = this._centre(), n = (s) => { let c = 0; for (const [back, out] of [[10, 16], [14, 16], [6, 15]]) { const q = this._beside(T, d, s, back, out); if (X.los(q.x, q.y, q.z, T.x, T.y + 0.6, T.z)) c++; if (X.los(q.x, q.y, q.z, T.x - d.x * 20, T.y, T.z - d.z * 20)) c++; } return c; };
    return n(1) >= n(-1) ? 1 : -1;
  }
  _beside(T, d, side, back, out, h = 2.4) { // `back` m from the tank towards the rocket, `out` m to the side of its way
    const l = Math.hypot(d.x, d.z), x = T.x - (d.x / l) * back + (d.z / l) * out * side, z = T.z - (d.z / l) * back - (d.x / l) * out * side; return new Vector3(x, Math.max(this.game.site.ground(x, z), this.game.state.y) + h, z);
  }

  // everything as it was before. done: it has run to its end
  stop(done = false) {
    if (this.on) { const G = this.game; this.phase = null; lock(null); cue(null); G.cut.bars(false); G.sound?.slow?.(false); if (this.rocket) this.rocket.film = false; this.hero.setEnabled(false); if (done) G.ambush.resume(); }
    if (done) { this.wake = WAKE; pace.foe = 1; } else { this.wake = 0; pace.world = pace.foe = 1; }
  }
  _next(phase) { this.phase = phase; this.t = 0; }

  // real: s on the player's own clock. Before anything else in the frame: it sets the pace of all the rest
  update(real) {
    if (!this.on) { if (this.wake > 0) { this.wake = Math.max(0, this.wake - real); pace.world = mix(1, SHOT, ease(this.wake / WAKE)); } return; }
    const G = this.game, say = (id) => G.story.comms.say(id, { now: true }); if (document.body.classList.contains("lobby") || G.hull.lost) { this.stop(); return; }
    this.t += real; const r = this.rocket, left = Vector3.Distance(r.p, this._centre());
    if (this.phase === "fly") {
      if (!G.squad.rockets.includes(r)) { this.stop(); return; }
      const v = Math.min(FAST, Math.max(0, left - WAIT + 0.3) / EASE); pace.world = this.pressed ? Math.max(STOP, v / ROCKET) : v / ROCKET; pace.foe = 0.1;
      if (this.t >= ALERT && !this.told && (this.t > 4.5 || G.story.comms.now?.id !== "kar_rpg")) { this.told = true; say("kar_press"); }
      if (this.pressed && left < NEAR) { this.dir = this._way(r.p); this._next("stop"); }
    } else if (this.phase === "stop") {
      pace.world = STOP; pace.foe = STILL; const gone = !G.squad.rockets.includes(r); if (!gone) { this.t = 0; this.last = r.p.clone(); }
      if (this.t > LOOK) { this._next("turn"); say("kar_slew"); G.sound?.slow?.(false); }
    } else if (this.phase === "turn") {
      pace.world = TURN; pace.foe = STILL;
      if (this.t > BACK && (G.slew.there || this.t > BACK + 2.5)) { this._next("shoot"); G.cut.bars(false); lock(["btnFire"]); cue("btnFire", true); say("kar_shell"); this.fired = false; }
    } else {
      const W = G.weapons; if (!this.fired) { pace.world = W.charge ? SHOT : AIM; pace.foe = STILL; this.t = 0; if (this.was && !W.charge) { this.fired = true; cue(null); } this.was = !!W.charge; }
      else { pace.world = SHOT; pace.foe = this.man.down ? 1 : STILL; if (this.t > AFTER) this.stop(true); }
      if (!this.fired && G.slew.there) G.slew.held = 0; // the gun stays on him for as long as the player needs
      if (!this.fired && !G.slew.on && !W.charge && this.man.down) this.stop(true); // nobody left to shoot at
    }
    if (this.phase !== "fly") this.told = false;
  }
  // the Trophy's button
  press() { if (this.phase !== "fly" || this.quiet || this.pressed) return; this.pressed = true; const S = this.game.story; S.kept.rpg = true; S._keep(); S.spoken.add("kar_trophy"); }

  // the shell has burst: close to him is close enough this once, also if he has a bank of sand before him
  landed(p) { const m = this.man; if (this.phase === "shoot" && this.fired && !m.down && Math.hypot(m.x - p.x, m.z - p.z) < NEARLY) this.game.soldiers.kill(m); }

  // it flies straight at the middle of the tank, whatever the tank does
  steer(r) { const v = this._way(r.p).scale(ROCKET); r.v.copyFrom(v); }

  // moves the camera, which already stands where the player's own would be and looks at `ahead`
  place(camera, ahead) {
    this._show(); if (!this.film) return; const T = this._centre(), r = this.rocket, X = this.game.site, eye = camera.position; let at, to, fov;
    if (this.phase === "fly") { // beside its tail, a little above it: the rocket large in front, the tank growing behind it
      const d = this._way(r.p), l = Math.hypot(d.x, d.z), sx = (d.z / l) * this.side, sz = (-d.x / l) * this.side, k = ease(this.t / 5), back = mix(1.5, 2.3, k), out = mix(0.55, 1.15, k), drift = Math.sin(this.t * 0.5) * 0.08;
      at = r.p.subtract(d.scale(back)).add(new Vector3(sx * (out + drift), mix(0.3, 0.55, k), sz * (out + drift))); at.y = Math.max(at.y, X.ground(at.x, at.z) + 0.35);
      to = r.p.add(d.scale(9)).add(new Vector3(0, mix(-0.1, -0.5, k), 0)); fov = 0.82;
    } else {
      const d = this.dir, q = this._beside(T, d, this.side, 9, 15); at = q; to = T.subtract(d.scale(8)).add(new Vector3(0, 0.3, 0)); fov = 0.86; // the tank at one side of the picture, the rocket at the other
      if (this.phase === "turn") { // round the tank to the player's place, never through it
        const k = ease(this.t / BACK), pol = (p) => [Math.atan2(p.x - T.x, p.z - T.z), Math.hypot(p.x - T.x, p.z - T.z), p.y], a = pol(at), b = pol(eye), g = a[0] + wrap(b[0] - a[0]) * k, R = mix(a[1], b[1], k);
        at = new Vector3(T.x + Math.sin(g) * R, mix(a[2], b[2], k) + Math.sin(k * Math.PI) * 1.2, T.z + Math.cos(g) * R); at.y = Math.max(at.y, X.ground(at.x, at.z) + 0.8);
        // what it looks at goes by direction, so that the last step is exactly the player's own view
        const from = Vector3.Lerp(to, T, ease(k * 2.5)).subtract(at).normalize(), own = ahead.subtract(eye).normalize(); to = at.add(Vector3.Lerp(from, own, ease(k * 1.6 - 0.6)).normalize().scale(16)); fov = mix(fov, camera.fov, k);
      }
    }
    eye.copyFrom(at); ahead.copyFrom(to); camera.fov = fov;
  }

  // ---------- the rocket from close by: the one in squad.js is made to be seen from afar
  // After a PG-7V: an olive 85 mm warhead with a thin nose, the ring of nozzles behind it, a slim pipe and the folding fins at its end
  _model() {
    const s = this.scene, lathe = (pts, col) => { const m = MeshBuilder.CreateLathe("h", { shape: pts.map(([r, y]) => new Vector3(r, y, 0)), tessellation: 20, sideOrientation: Mesh.DOUBLESIDE }, s); return tint(m, col); };
    const tint = (m, col) => { const p = m.getVerticesData("position"), c = new Float32Array(p.length / 3 * 4); for (let i = 0; i < c.length / 4; i++) { const k = 0.86 + 0.2 * Math.abs(Math.sin(p[i * 3] * 91 + p[i * 3 + 1] * 47)); c.set([col[0] * k, col[1] * k, col[2] * k, 1], i * 4); } m.setVerticesData(VertexBuffer.ColorKind, c); return m; }; // uneven: dust on old paint
    const olive = [0.62, 0.58, 0.36], steel = [0.55, 0.51, 0.43], dark = [0.17, 0.16, 0.14], parts = [
      lathe([[0, 0.5], [0.009, 0.495], [0.011, 0.44], [0.017, 0.435]], steel), lathe([[0.017, 0.435], [0.043, 0.2], [0.0435, 0.14], [0.03, 0.06], [0.021, 0.03]], olive),
      lathe([[0.021, 0.03], [0.027, 0.02], [0.027, -0.03], [0.02, -0.045]], dark), lathe([[0.02, -0.045], [0.02, -0.34], [0.012, -0.36], [0.012, -0.46], [0.02, -0.47], [0.02, -0.5], [0, -0.5]], steel)];
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, n = MeshBuilder.CreateCylinder("h", { height: 0.03, diameterTop: 0.008, diameterBottom: 0.015, tessellation: 8 }, s); n.position.set(Math.cos(a) * 0.027, -0.04, Math.sin(a) * 0.027); n.rotation.set(Math.sin(a) * -0.3, 0, Math.cos(a) * 0.3); parts.push(tint(n, dark)); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.4, f = MeshBuilder.CreateBox("h", { width: 0.12, height: 0.026, depth: 0.003 }, s); f.position.set(Math.cos(a) * 0.082, -0.4, Math.sin(a) * 0.082); f.rotation.set(0, -a, -0.5); parts.push(tint(f, steel)); }
    const m = this.hero = Mesh.MergeMeshes(parts, true, true); m.name = "heroRocket"; const k = m.material = new StandardMaterial("heroRocket", s); k.diffuseColor = Color3.White(); k.specularColor = new Color3(0.16, 0.15, 0.12); k.specularPower = 24; k.ambientColor = new Color3(0.5, 0.5, 0.5); k.backFaceCulling = false; m.isPickable = false;
    const jet = (len, r, col, a) => { const c = MeshBuilder.CreateCylinder("jet", { height: len, diameterTop: r * 2, diameterBottom: 0.002, tessellation: 14, cap: Mesh.NO_CAP }, s); c.position.y = -0.05 - len / 2; c.bakeCurrentTransformIntoVertices(); const n = c.getTotalVertices(), p = c.getVerticesData("position"), C = new Float32Array(n * 4); for (let i = 0; i < n; i++) C.set([...col, p[i * 3 + 1] > -0.1 ? a : 0], i * 4); c.setVerticesData(VertexBuffer.ColorKind, C); c.hasVertexAlpha = true; return c; };
    const j = this.jet = Mesh.MergeMeshes([jet(0.95, 0.042, [1, 0.5, 0.16], 0.3), jet(0.5, 0.03, [1, 0.86, 0.5], 0.45)], true); j.name = "heroJet"; j.hasVertexAlpha = true; const f = j.material = new StandardMaterial("heroJet", s); f.disableLighting = true; f.emissiveColor = Color3.White(); f.alphaMode = 1; f.backFaceCulling = false; f.fogEnabled = false; j.parent = m; j.isPickable = false;
    m.rotationQuaternion = new Quaternion(); m.setEnabled(false); this.up = new Vector3();
  }
  _show() {
    const r = this.rocket, on = this.on && (this.phase === "fly" || this.phase === "stop") && this.game.squad.rockets.includes(r); if (on !== this.hero.isEnabled()) this.hero.setEnabled(on); if (!on) return;
    const m = this.hero; m.position.copyFrom(r.p); Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, this.up.copyFrom(r.v).normalize(), m.rotationQuaternion); m.rotationQuaternion.multiplyInPlace(Quaternion.RotationAxis(Vector3.UpReadOnly, r.spin * 0.6 + this.t * 0.35));
    m.scaling.setAll(this.phase === "fly" ? 1 : 2.2); this.jet.scaling.set(1, 0.85 + 0.25 * Math.random(), 1); // larger from the side, or it would be a dot on a phone
  }
}
