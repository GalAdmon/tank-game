// The first rocket (Gal 1.1.2027). In tests players were overwhelmed in the ambush, and did not grasp how the Trophy works. So the
// first time a rocket is fired at them there, time slows down and it all happens once in parts, with nothing else going on:
//   fly    קרני calls it out. The camera leaves the tube with the rocket and follows it to the tank. The button comes up, and the
//          rocket all but stops in the air until the player has pressed it
//   stop   seen from the side: the launcher swings round and the rocket is broken up in the air
//   turn   seen from in front of the gun (Gal 2.1.2027): the turret swings round to where the rocket came from, and then the gun is laid
//   shoot  only the cannon's button works, and it glows. Time all but stands still for a while; not pressed by then, the game goes on
//   shell  (Gal 2.1.2027) the shell leaves the gun, and the camera goes with it for a part of the way. The man is not seen from close by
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
const TURN = 0.4, SEEN = 2, REST = 0.7; // pace while the gun turns; s this is seen at least, and how long once the gun is on him
const AIM = 0.3, SHOT = 0.55; // pace while the player has the shot, and once it is fired
const PATIENT = 12;           // s the player has to fire
const BLAST = 0.15;           // pace of the world while the shell is followed; the flash itself goes by faster, or it would blind for a second
const FLY = 2.6;              // s the camera stays with the shell
const SHARE = 0.4, ALONG = 20;  // of its way, and m at most: as far as the camera goes along
const AWAY = 75;              // m/s it is seen to fly after that
const SHELL = 1150;           // m/s (weapons.js)
const STILL = 0.02;           // what is left of the enemy's time meanwhile
const NEARLY = 16;            // m from the man: a shell that lands this close gets him
const AFTER = 1.3, WAKE = 0.9; // s to see it hit; s until time runs as always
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
    G.hitFrom.clear(); G.calmDust(); G.state.speed *= 0.3; // the cut to the rocket hides it: a fast tank stands in a cloud of its own dust, and nothing would be seen of what this is all about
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

  // where the camera stands while the gun turns: in front of the tank, a little beside the line to the man, who is behind it and out of
  // the picture. Better on the side the gun does not come from, but first of all where nothing stands in between
  _front() {
    const G = this.game, X = G.site, T = this._centre(), m = this.man, a = Math.atan2(m.x - T.x, m.z - T.z), from = wrap(G.state.heading + G.state.turretYaw - a), s = from > 0 ? -1 : 1; let best = null;
    for (const [side, far] of [[s, 10.5], [-s, 10.5], [s, 9], [-s, 9]]) {
      const b = a + side * 0.36, x = T.x + Math.sin(b) * far, z = T.z + Math.cos(b) * far, p = new Vector3(x, Math.max(X.ground(x, z) + 1.2, G.state.y + 2.5), z), rise = p.y - G.state.y, n = (X.los(p.x, p.y, p.z, T.x, T.y + 0.3, T.z) ? 2 : 0) + (rise < 3.5 ? 1 : 0);
      if (!best || n > best.n) best = { n, p };
    }
    this.front = best.p;
  }

  // everything as it was before. done: it has run to its end
  stop(done = false) {
    if (this.on) { const G = this.game; this.phase = null; lock(null); cue(null); G.cut.bars(false); G.sound?.slow?.(false); if (this.rocket) this.rocket.film = false; if (this.shell?.film) { this.shell.film = false; this.shell.v.copyFrom(this.shell.dir).scaleInPlace(SHELL); } this.shell = null; this.hero.setEnabled(false); this.round.setEnabled(false); if (done) G.ambush.resume(); }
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
      if (this.t > LOOK) { this._front(); G.trophy.clearSmoke(); this.laid = 0; this._next("turn"); say("kar_slew"); G.sound?.slow?.(false); }
    } else if (this.phase === "turn") {
      pace.world = TURN; pace.foe = STILL;
      if (G.slew.there) this.laid += real;
      if (this.t > SEEN && (this.laid > REST || this.t > 7)) {
        if (!G.slew.there) { this.stop(true); return; } // on a steep slope the gun may not reach him: no shot at the sky
        this._next("shoot"); G.cut.bars(false); lock(["btnFire"]); cue("btnFire", true); say("kar_shell"); this.pulled = false; }
    } else if (this.phase === "shell") {
      const s = this.shell; pace.foe = STILL;
      if (G.weapons.projectiles.includes(s) && this.t < 6) { pace.world = this.t < 0.35 ? 0.6 : BLAST; s.v.copyFrom(s.dir).scaleInPlace((this.t < FLY ? this.go / FLY : AWAY) / pace.world); }
      else { if (!this.hit) G.sound?.slow?.(false); pace.world = SHOT; if (this.man.down) pace.foe = 1; if ((this.hit += real) > AFTER) this.stop(true); }
    } else {
      const W = G.weapons; pace.world = W.charge ? SHOT : AIM; pace.foe = STILL;
      if (W.charge) { if (!this.pulled) { this.pulled = true; cue(null); G.sound?.slow?.(true); } } // the shot itself: shot(), below
      else if (this.t > PATIENT || (!G.slew.on && this.man.down)) this.stop(true); // not pressed, or nobody left to shoot at
      else if (G.slew.there) G.slew.held = 0; // the gun stays on him for as long as that
    }
    if (this.phase !== "fly") this.told = false;
  }
  // the Trophy's button
  press() { if (this.phase !== "fly" || this.quiet || this.pressed) return; this.pressed = true; const S = this.game.story; S.kept.rpg = true; S._keep(); S.spoken.add("kar_trophy"); }

  // the shell leaves the gun (weapons.js). Its own speed is slowed down far more than the rest, or nobody would see it
  shot(s) {
    if (this.phase !== "shoot") return; const G = this.game, X = G.site, m = this.man, d = s.dir = s.v.normalizeToNew(), way = Math.hypot(m.x - s.p.x, m.z - s.p.z);
    this.shell = s; s.film = true; this.go = Math.min(ALONG, way * SHARE); this.hit = 0; this.eye = null; s.v.copyFrom(d).scaleInPlace(this.go / FLY / BLAST);
    const free = (k) => { const e = s.p.add(d.scale(this.go)), x = d.z * 2 * k, z = -d.x * 2 * k; return X.los(s.p.x + x, s.p.y + 0.3, s.p.z + z, e.x + x, e.y + 0.3, e.z + z); }; this.side = free(1) || !free(-1) ? 1 : -1;
    G.cut.bars(true); this._next("shell");
  }
  // the shell has burst: close to him is close enough this once, also if he has a bank of sand before him
  landed(p) { const m = this.man; if (this.phase === "shell" && !m.down && Math.hypot(m.x - p.x, m.z - p.z) < NEARLY) this.game.soldiers.kill(m); }

  // it flies straight at the middle of the tank, whatever the tank does
  steer(r) { const v = this._way(r.p).scale(ROCKET); r.v.copyFrom(v); }

  // moves the camera, which already stands where the player's own would be and looks at `ahead`
  place(camera, ahead) {
    this._show(); if (!this.film) return; const T = this._centre(), r = this.rocket, X = this.game.site, eye = camera.position; let at, to, fov;
    if (this.phase === "fly") { // beside its tail, a little above it: the rocket large in front, the tank growing behind it
      const d = this._way(r.p), l = Math.hypot(d.x, d.z), sx = (d.z / l) * this.side, sz = (-d.x / l) * this.side, k = ease(this.t / 5), back = mix(1.5, 2.3, k), out = mix(0.55, 1.15, k), drift = Math.sin(this.t * 0.5) * 0.08;
      at = r.p.subtract(d.scale(back)).add(new Vector3(sx * (out + drift), mix(0.3, 0.55, k), sz * (out + drift))); at.y = Math.max(at.y, X.ground(at.x, at.z) + 0.35);
      to = r.p.add(d.scale(9)).add(new Vector3(0, mix(-0.1, -0.5, k), 0)); fov = 0.82;
    } else if (this.phase === "stop") {
      const d = this.dir; at = this._beside(T, d, this.side, 9, 15); to = T.subtract(d.scale(8)).add(new Vector3(0, 0.3, 0)); fov = 0.86; // the tank at one side of the picture, the rocket at the other
    } else if (this.phase === "shell") { // from ahead of it, with the fire of the gun behind it, round to its tail; then it is let go
      const s = this.shell, d = s.dir, k = ease(this.t / FLY), a = mix(0.5, 2.7, k), l = Math.hypot(d.x, d.z), q = Math.sin(a) * mix(2.1, 1.9, k) * this.side;
      if (this.t < FLY || !this.eye) { this.eye = s.p.add(d.scale(Math.cos(a) * 2.3)).add(new Vector3(d.z / l * q, mix(0.15, 0.5, k), -d.x / l * q)); this.eye.y = Math.max(this.eye.y, X.ground(this.eye.x, this.eye.z) + 0.4); this.look = s.p.add(d.scale(mix(-0.3, 8, ease((k - 0.6) / 0.4)))); }
      at = this.eye; to = this.look; fov = 0.84;
    } else { at = Vector3.Lerp(this.front, T, 0.02 * this.t); to = T.add(new Vector3(0, 0.15, 0)); fov = 0.74; } // creeping in on the gun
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
    // and the shell, after the fin-stabilised 120 mm HEAT rounds: a thick body, a thin spike for a nose, a slim boom with fins that fold out, and the tracer's fire at the end
    const black = [0.2, 0.2, 0.18], shell = [lathe([[0, 0.5], [0.012, 0.495], [0.014, 0.27], [0.03, 0.25], [0.035, 0.2], [0.058, 0.17], [0.06, 0.12]], steel), lathe([[0.06, 0.12], [0.06, -0.12], [0.05, -0.16], [0.022, -0.2]], black), lathe([[0.0605, 0.09], [0.0615, 0.085], [0.0615, 0.06], [0.0605, 0.055]], [0.75, 0.62, 0.2]), lathe([[0.022, -0.2], [0.02, -0.44], [0.026, -0.45], [0.026, -0.5], [0, -0.5]], steel)];
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, f = MeshBuilder.CreateBox("h", { width: 0.075, height: 0.06, depth: 0.004 }, s); f.position.set(Math.cos(a) * 0.055, -0.45, Math.sin(a) * 0.055); f.rotation.set(0, -a, -0.35); shell.push(tint(f, steel)); }
    const R = this.round = Mesh.MergeMeshes(shell, true, true); R.name = "heroShell"; R.material = k; R.isPickable = false; R.rotationQuaternion = new Quaternion(); R.setEnabled(false); R.scaling.setAll(1.4);
    const T = this.trace = j.clone("heroTrace", R); T.position.set(0, -0.42, 0); T.scaling.set(0.8, 0.5, 0.8);
    m.rotationQuaternion = new Quaternion(); m.setEnabled(false); this.up = new Vector3();
  }
  _show() {
    const s = this.shell, out = this.phase === "shell" && this.game.weapons.projectiles.includes(s), R = this.round; if (out !== R.isEnabled()) R.setEnabled(out);
    if (out) { R.position.copyFrom(s.p); Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, s.dir, R.rotationQuaternion); R.rotationQuaternion.multiplyInPlace(Quaternion.RotationAxis(Vector3.UpReadOnly, this.t * 1.6)); this.trace.scaling.y = 0.45 + 0.2 * Math.random(); }
    const r = this.rocket, on = this.on && (this.phase === "fly" || this.phase === "stop") && this.game.squad.rockets.includes(r); if (on !== this.hero.isEnabled()) this.hero.setEnabled(on); if (!on) return;
    const m = this.hero; m.position.copyFrom(r.p); Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, this.up.copyFrom(r.v).normalize(), m.rotationQuaternion); m.rotationQuaternion.multiplyInPlace(Quaternion.RotationAxis(Vector3.UpReadOnly, r.spin * 0.6 + this.t * 0.35));
    m.scaling.setAll(this.phase === "fly" ? 1 : 2.2); this.jet.scaling.set(1, 0.85 + 0.25 * Math.random(), 1); // larger from the side, or it would be a dot on a phone
  }
}
