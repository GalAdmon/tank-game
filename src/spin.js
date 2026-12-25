// The turret spin (Gal 2026-12-23): one button, and the turret whips right round once with the gun held level, so the
// barrel clubs everything within its reach. Ordinary traverse only aims; this is the blow.
// A real Merkava turret needs several seconds for a full turn. This one takes under a second: dramatised, like the shots.
// The aim itself never moves: the spin is an angle added on top of it, so the gun ends exactly where it pointed.
import { Vector3, Color3, Mesh, VertexData, DynamicTexture, StandardMaterial } from "@babylonjs/core";

const TIME = 0.95, COOL = 4; // s for the full turn, s until the next one
const REACH = 0.6;           // m the barrel's blow carries past its tip
const TRAIL = Math.PI * 1.15; // how far back the streaks trail behind the barrel
const SEG = 40, R0 = 2.2;
const TAU = Math.PI * 2;
// gathers speed over the first third, holds it nearly all the way round, then stops dead: what stands in front, struck last, gets it at full speed
const UP = 0.35, STOP = 0.08, TOP = 1 / (1 - UP / 2 - STOP / 2);
const ease = (k) => (k < UP ? (TOP * k * k) / (2 * UP) : k < 1 - STOP ? TOP * (k - UP / 2) : 1 - (TOP * (1 - k) ** 2) / (2 * STOP));

export class Spin {
  constructor(scene, tank, weapons, spider, wreckables, game) {
    Object.assign(this, { scene, tank, weapons, spider, wreckables, game });
    this.unlocked = false; // no button until the first small spiders come (Gal 2026-12-25)
    this.t = -1; this.cool = 0; this.angle = 0; this.level = 0; this.hit = new Set();
    this._streaks();
  }
  get active() { return this.t >= 0; }
  get ready() { return !this.active && this.cool <= 0; }
  get loading() { return this.active ? 0 : 1 - this.cool / COOL; }

  // speed lines: thin arcs at different distances along the barrel, solid at the barrel and fading out behind it.
  // One flat ring sector with one picture, made once: a single draw call, and only while the turret spins.
  _streaks() {
    const tex = new DynamicTexture("spinTex", { width: 256, height: 128 }, this.scene, true), c = tex.getContext();
    c.clearRect(0, 0, 256, 128);
    for (let i = 0; i < 24; i++) {
      const y = 4 + ((i + Math.random()) / 24) ** 0.7 * 114, len = 256 * (0.35 + 0.65 * Math.random()), a = 0.55 + 0.45 * Math.random();
      const g = c.createLinearGradient(0, 0, len, 0); g.addColorStop(0, `rgba(255,252,244,${a})`); g.addColorStop(0.45, `rgba(255,252,244,${a * 0.6})`); g.addColorStop(1, "rgba(255,250,236,0)");
      c.fillStyle = g; c.fillRect(0, y, len, 1 + 4 * Math.random() ** 2);
    }
    const veil = c.createLinearGradient(0, 0, 150, 0); veil.addColorStop(0, "rgba(255,248,232,.5)"); veil.addColorStop(1, "rgba(255,244,220,0)");
    c.fillStyle = veil; c.fillRect(0, 0, 150, 128);
    tex.update(true); tex.hasAlpha = true; tex.wrapU = tex.wrapV = 0;
    const mat = new StandardMaterial("spinMat", this.scene);
    mat.disableLighting = true; mat.emissiveColor = Color3.White(); mat.emissiveTexture = tex; mat.opacityTexture = tex; mat.backFaceCulling = false; mat.fogEnabled = false; mat.disableDepthWrite = true;
    const m = this.mesh = new Mesh("spinStreaks", this.scene);
    m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.setEnabled(false);
    const pos = new Float32Array((SEG + 1) * 6), uv = [], idx = [];
    for (let i = 0; i <= SEG; i++) { uv.push(i / SEG, 0, i / SEG, 1); if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const vd = new VertexData(); vd.positions = pos; vd.uvs = uv; vd.indices = idx; vd.applyToMesh(m, true);
    this._pos = pos;
  }

  start() {
    if (!this.unlocked || !this.ready || this.weapons.charge) return false;
    this.t = 0; this.angle = 0; this.hit.clear();
    this.game.sound?.spin?.(); this.game.haptic?.(0.4);
    this.game.learn?.done("riders"); this.game.learn?.done("grab");
    return true;
  }

  // before the turret is posed: how far round it is now
  advance(dt) {
    this.cool = Math.max(0, this.cool - dt); this.step = 0;
    if (!this.active) { this.level = 0; return; }
    this.t += dt;
    const k = Math.min(1, this.t / TIME), a = ease(k) * TAU;
    this.step = a - this.angle; this.angle = a;
    this.level = Math.min(1, k * 6, (1 - k) * 6); // the gun comes level, and back to its aim at the end
    if (k >= 1) { this.t = -1; this.angle = 0; this.level = 0; this.cool = COOL; this.weapons.shake = Math.max(this.weapons.shake, 0.15); }
  }

  // after it is posed: what the barrel swept over since the last frame, and the streaks behind it
  update(dt) {
    const show = this.step > 0.004;
    if (show !== this.mesh.isEnabled()) this.mesh.setEnabled(show);
    if (!this.step) return;
    const w = this.weapons, st = this.game.state, c = this.tank.turret.getAbsolutePosition(), tip = w._gunWorld(w.muzzle);
    const R = Math.hypot(tip.x - c.x, tip.z - c.z), now = Math.atan2(tip.x - c.x, tip.z - c.z), y = tip.y;
    // swept since last frame? (+ a little for the width of the thing itself)
    const swept = (x, z, r) => { const d = Math.hypot(x - c.x, z - c.z); if (d > R + REACH + r) return false; const b = (((now - Math.atan2(x - c.x, z - c.z)) % TAU) + TAU) % TAU; return b <= this.step + Math.min(1, r / Math.max(d, 1)); };
    const along = (x, z) => { const d = Math.hypot(x - c.x, z - c.z) || 1; return new Vector3((z - c.z) / d, 0, -(x - c.x) / d); }; // the way the barrel moves there
    const out = (x, z) => { const d = Math.hypot(x - c.x, z - c.z) || 1; return new Vector3((x - c.x) / d, 0, (z - c.z) / d); };
    let hits = 0, hard = 0, soft = 0; // soft = how hard it landed on flesh, which sounds different

    const sp = this.spider;
    if (!this.hit.has(sp) && sp.visible && !["wait", "dying", "dead"].includes(sp.mode)) {
      for (const s of sp._spheres().slice(1)) if (swept(s.c.x, s.c.z, s.r)) {
        this.hit.add(sp); hits += 2; soft = 1;
        sp.shove(14, along(s.c.x, s.c.z).add(out(s.c.x, s.c.z).scale(1.2)).normalize(), 10, new Vector3(s.c.x, y, s.c.z).add(out(s.c.x, s.c.z).scale(-s.r)));
        this.game.learn?.on("swung"); break;
      }
    }
    for (const x of this.game.brood?.list || []) {
      if (this.hit.has(x) || ["dead", "flat", "dig"].includes(x.mode) || !swept(x.p.x, x.p.z, 0.5)) continue;
      this.hit.add(x); hits++; soft = Math.max(soft, 0.55);
      const push = along(x.p.x, x.p.z).scale(8).add(out(x.p.x, x.p.z).scale(6)).add(new Vector3(0, 4.5, 0));
      this.game.brood._kill(x, push); this.game.hitMark?.(false);
    }
    for (const br of this.wreckables()) for (const it of br.items) {
      if (it.state !== "up" || it.solid || it.kind !== "topple" || !swept(it.foot.x, it.foot.z, it.radius || 0.1)) continue;
      if (y > it.foot.y + (it.target ? 3.1 : it.height)) continue;
      br.break(it, along(it.foot.x, it.foot.z), 8); hits++; hard++;
    }
    if (hits) { w.shake = Math.max(w.shake, 0.45); this.game.haptic?.(0.8); if (soft) this.game.sound?.softHit?.(soft); if (hard) this.game.sound?.spinHit?.(Math.min(1, 0.5 + hard * 0.25)); }

    // streaks: laid out behind the barrel in the world, no longer than the way it has already come
    const m = this.mesh; if (!show) return;
    const len = Math.min(TRAIL, this.angle || TAU), p = this._pos;
    for (let i = 0; i <= SEG; i++) {
      const a = now - (i / SEG) * len, s = Math.sin(a), q = Math.cos(a);
      p[i * 6] = s * R0; p[i * 6 + 1] = 0; p[i * 6 + 2] = q * R0; p[i * 6 + 3] = s * (R + 0.2); p[i * 6 + 4] = 0; p[i * 6 + 5] = q * (R + 0.2);
    }
    m.updateVerticesData("position", p);
    m.position.set(c.x, y, c.z);
    m.visibility = Math.min(1, this.step / dt / 7); // fastest = brightest
  }
}
