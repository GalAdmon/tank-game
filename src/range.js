// Firing positions and a target range (Gal 2026-12-22). Four sand ramps to the right of the compound,
// in view from its exit (shape in berms.js), and in front of them, out toward the horizon, plywood
// tank silhouettes on posts: the kind set up on IDF tank ranges. A shell knocks a target flat (it is
// set back up after a while); a machine-gun burst makes it shudder. Everything here is removed for good
// once the tank has driven far enough that the dust hides it, like the compound.
import { MeshBuilder, Mesh, Vector3, StandardMaterial, DynamicTexture, Color3, TransformNode } from "@babylonjs/core";
import { rampHeight, RAMP_BOUNDS, RAMPS, removeRamps } from "./berms.js";
import { drape } from "./magnan.js";
import { projectShadow } from "./camp.js";
import { sunDirection } from "./lighting.js";
import { Breakables } from "./breakable.js";

const HIDE_AT = 320; // m from the nearest part of the range
const TW = 6, TH = 2.6; // a full-size tank seen from the front, roughly

export class FiringRange {
  constructor(scene, terrain, game) {
    this.scene = scene; this.terrain = terrain; this.game = game; this.parts = []; this.t = 0;
    // the tank can run the targets and flags down (Gal 2026-12-22): posts snap, the board goes flat and stays down
    this.breakables = new Breakables(() => this._shadows(), terrain);
    for (const m of drape(scene, terrain, rampHeight, RAMP_BOUNDS, "ramps", 1.55)) this.parts.push(m);
    this.centre = new Vector3((RAMPS[0].x + RAMPS[3].x) / 2, 0, RAMPS[0].z + 8);
    // targets 110-200 m out in front of the ramps, spread across the arc of fire (any further and the dust hides them)
    const spots = [[-112, 190], [-94, 215], [-80, 175], [-64, 240], [-50, 200], [-34, 260]];
    const tex = silhouette(scene);
    const board = new StandardMaterial("targetBoard", scene);
    board.diffuseTexture = tex; board.diffuseTexture.hasAlpha = true; board.useAlphaFromDiffuseTexture = false;
    board.transparencyMode = 1; board.backFaceCulling = false; board.specularColor = new Color3(0, 0, 0); // alpha test: solid, never sorted behind dust
    // posts, range-flag poles and the red flags: one static mesh, colours on the vertices (draw calls are tight on a phone)
    const props = new StandardMaterial("rangeProps", scene);
    props.diffuseColor = new Color3(1, 1, 1); props.specularColor = new Color3(0, 0, 0); props.backFaceCulling = false;
    props.emissiveColor = new Color3(0.08, 0.07, 0.05);
    const tint = (m, c) => { const n = m.getTotalVertices(), col = []; for (let i = 0; i < n; i++) col.push(c[0], c[1], c[2], 1); m.setVerticesData("color", col); return m; };
    const WOOD = [0.5, 0.42, 0.3], POLE = [0.55, 0.5, 0.42], RED = [0.62, 0.16, 0.1];
    const propList = [];
    this.shadeMat = new StandardMaterial("rangeShadow", scene);
    const shadeMat = this.shadeMat;
    shadeMat.diffuseColor = new Color3(0, 0, 0); shadeMat.specularColor = new Color3(0, 0, 0);
    shadeMat.emissiveColor = new Color3(0.2, 0.17, 0.12); shadeMat.disableLighting = true;
    shadeMat.alpha = 0.5; shadeMat.backFaceCulling = false; shadeMat.zOffset = -2;
    this.sun = sunDirection();
    const proto = MeshBuilder.CreatePlane("targetBoard", { width: TW, height: TH }, scene);
    proto.material = board; proto.isVisible = false; this.parts.push(proto);
    this.targets = spots.map(([x, z], i) => {
      const y = terrain.heightAt(x, z);
      const root = new TransformNode("target", scene); root.position.set(x, y, z);
      root.rotation.y = (i % 2 ? 0.08 : -0.06); // set up by hand: not quite square
      const pivot = new TransformNode("targetPivot", scene); pivot.parent = root; // it falls over backwards about its foot
      const b = proto.createInstance("targetBoard" + i); // all six boards in one draw call
      b.position.set(0, 0.5 + TH / 2, 0); b.parent = pivot;
      for (const px of [-1.8, 1.8]) {
        const p = tint(MeshBuilder.CreateBox("targetPost", { width: 0.12, height: 1.4, depth: 0.12 }, scene), WOOD);
        p.position.set(px, 0.6, 0.08); p.parent = root; propList.push(p);
      }
      this.parts.push(b, pivot, root);
      const t = { root, pivot, board: b, x, y, z, fall: 0, down: 0, shake: 0 };
      const item = this.breakables.add({ name: "target", kind: "topple", foot: new Vector3(x, y, z), radius: 2.2, height: 1.4, maxTilt: 1.45,
        onBreak: () => { t.fall = 1; t.down = Math.max(t.down, 0.001); t.upAt = Infinity; } });
      item.target = true; // shells are judged on the board itself (hitTest below), not on this
      propList.slice(-2).forEach((m) => { m.metadata = { breakable: item }; });
      return t;
    });
    // a red range flag at each firing position (red = live firing), so the row stands out from the compound exit
    for (const r of RAMPS) {
      const x = r.x - 4.6, z = r.z + 11, y = terrain.heightAt(x, z);
      const p = tint(MeshBuilder.CreateCylinder("rangePole", { height: 4, diameter: 0.06, tessellation: 6 }, scene), POLE);
      p.position.set(x, y + 1.9, z); propList.push(p);
      const f = tint(MeshBuilder.CreatePlane("rangeFlag", { width: 1.1, height: 0.7 }, scene), RED);
      f.position.set(x + 0.55 * 0.94, y + 3.5, z - 0.55 * 0.34); f.rotation.y = Math.PI / 2 + 0.35; // streaming downwind
      propList.push(f);
      const item = this.breakables.add({ name: "rangeFlag", kind: "topple", foot: new Vector3(x, y, z), radius: 0.25, height: 4, maxTilt: 1.53 });
      p.metadata = { breakable: item }; f.metadata = { breakable: item };
    }
    for (const m of propList) m.computeWorldMatrix(true);
    const counts = propList.map((m) => m.getTotalVertices()), tags = propList.map((m) => ({ metadata: m.metadata }));
    this.props = Mesh.MergeMeshes(propList, true, true);
    this.breakables.claim(this.props, tags, counts); this.props.material = props; this.props.isPickable = false; this.parts.push(this.props);
    this._shadows();
  }

  // baked sun shadows of everything standing (one mesh); re-made when a target is knocked down or set back up
  _shadows() {
    if (this.shadow) this.shadow.dispose();
    const list = [this.props, ...this.targets.filter((t) => t.down < 0.05).map((t) => t.board)];
    const shades = list.map((m) => { m.computeWorldMatrix(true); return projectShadow(this.scene, m, this.sun, this.terrain); }).filter(Boolean);
    this.shadow = shades.length > 1 ? Mesh.MergeMeshes(shades, true, true) : shades[0];
    if (this.shadow) { this.shadow.material = this.shadeMat; this.shadow.isPickable = false; }
  }

  // the weapons ask every target: did this round (from a to b) hit you? -> the point, or null
  hitTest(a, b) {
    let best = null, bt = Infinity;
    for (const t of this.targets) {
      if (t.down > 0.5) continue; // lying flat
      // the board's plane faces the ramps (-Z); use its world matrix so the slight hand-set twist counts
      if (!t.inv || t.invDown !== t.down || t.invShake !== t.pivot.rotation.x) { // only rebuilt while the board moves
        t.board.computeWorldMatrix(true);
        t.inv = t.board.getWorldMatrix().clone().invert(); t.invDown = t.down; t.invShake = t.pivot.rotation.x;
      }
      const inv = t.inv;
      const la = Vector3.TransformCoordinates(a, inv), lb = Vector3.TransformCoordinates(b, inv);
      if ((la.z > 0) === (lb.z > 0)) continue;
      const k = la.z / (la.z - lb.z);
      const px = la.x + (lb.x - la.x) * k, py = la.y + (lb.y - la.y) * k;
      if (Math.abs(px) > TW * 0.45 || Math.abs(py) > TH * 0.45) continue;
      if (py > TH * 0.05 && Math.abs(px) > TW * 0.25) continue; // above the hull only the turret is solid
      if (k < bt) { bt = k; best = { t, p: a.add(b.subtract(a).scale(k)) }; }
    }
    if (!best) { // or a range flag
      this._last = null;
      return this._flagHit(a, b);
    }
    this._last = best.t;
    return best.p;
  }
  _flagHit(a, b) {
    const keep = this.breakables.items; // targets' posts aren't shot down on their own
    this.breakables.items = keep.filter((it) => !it.target);
    const p = this.breakables.hitTest(a, b);
    this.breakables.items = keep;
    this._flag = !!p;
    return p;
  }
  onBlast(p, v, o) {
    if (this.gone) return;
    this.breakables.onBlast(p, v);
    if (o) for (const t of this.targets) if (t.down < 0.5 && Math.hypot(p.x - t.x, p.z - t.z) < o.radius) { t.fall = 1; t.down = Math.max(t.down, 0.001); t.upAt = t.upAt === Infinity ? Infinity : 8; this.game.hitMark?.(true); } // a mortar bomb close by blows them flat
  }
  bump(state) { return this.gone ? 0 : this.breakables.bump(state); }
  onHit(p, big, v) {
    if (this._flag) { this._flag = false; this.breakables.onHit(p, big, v); return; }
    const t = this._last; if (!t) return;
    this.game.hitMark?.(big);
    if (big) { t.fall = 1; t.down = 0.001; t.upAt = 8; } else { t.shake = Math.min(1, t.shake + 0.35); this.game.sound?.ping?.(p); }
  }

  update(dt, tankPos) {
    if (this.gone) return;
    const dRamps = Math.hypot(tankPos.x - this.centre.x, tankPos.z - this.centre.z);
    const dTargets = Math.hypot(tankPos.x + 72, tankPos.z - 215);
    if (Math.min(dRamps, dTargets) > HIDE_AT) { this.dispose(); return; }
    this.t += dt;
    this.breakables.update(dt);
    for (const t of this.targets) {
      if (t.fall > 0) { // knocked flat: tips over backwards and lies there
        t.down = Math.min(1, t.down + dt * 3.2);
        t.upAt -= dt;
        if (t.upAt <= 0) t.fall = 0;
      } else if (t.down > 0) t.down = Math.max(0, t.down - dt * 0.6); // set back up (slowly, by the range crew)
      const ease = t.down < 1 ? t.down * t.down : 1;
      t.shake = Math.max(0, t.shake - dt * 2.5);
      t.pivot.rotation.x = (Math.PI / 2) * ease * 0.97 + Math.sin(this.t * 40) * 0.03 * t.shake;
      const standing = t.down < 0.05;
      if (standing !== (t.standing ?? true)) { t.standing = standing; this._dirty = true; }
    }
    if (this._dirty) { this._dirty = false; this._shadows(); }
  }

  dispose() {
    this.gone = true; removeRamps(); this.shadow?.dispose();
    const i = this.game.weapons?.targets.indexOf(this); if (i >= 0) this.game.weapons.targets.splice(i, 1);
    // the ramps wear the desert's own sand texture: let go of it first, or the whole desert turns black with them
    const sand = this.terrain.mesh.material.diffuseTexture;
    for (const p of this.parts) { if (p.material?.diffuseTexture === sand) p.material.diffuseTexture = null; p.dispose(false, true); }
    this.parts = [];
  }
}

// plywood cut to a tank seen head-on, painted dark olive, sun-bleached, dusty and shot through
function silhouette(scene) {
  const W = 256, H = 112, t = new DynamicTexture("targetTex", { width: W, height: H }, scene, true), c = t.getContext();
  c.clearRect(0, 0, W, H);
  c.fillStyle = "#4a4632";
  c.beginPath(); // hull and tracks
  c.moveTo(6, H - 4); c.lineTo(W - 6, H - 4); c.lineTo(W - 12, H * 0.5); c.lineTo(12, H * 0.5); c.closePath(); c.fill();
  c.beginPath(); // turret
  c.moveTo(W * 0.27, H * 0.52); c.lineTo(W * 0.73, H * 0.52); c.lineTo(W * 0.66, H * 0.14); c.lineTo(W * 0.34, H * 0.14); c.closePath(); c.fill();
  c.fillRect(W * 0.48, H * 0.02, W * 0.04, H * 0.16); // the gun, end-on
  c.globalCompositeOperation = "source-atop";
  let seed = 5; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(200,188,155,${(0.06 + 0.12 * r()).toFixed(2)})`; c.beginPath(); c.ellipse(r() * W, r() * H, 8 + r() * 30, 4 + r() * 12, r() * 3, 0, 7); c.fill(); }
  const g = c.createLinearGradient(0, H * 0.4, 0, H); g.addColorStop(0, "rgba(215,200,168,0)"); g.addColorStop(1, "rgba(215,200,168,0.55)");
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = "rgba(60,50,35,0.4)"; c.lineWidth = 1; // plywood sheet joins
  for (const x of [W / 3, (2 * W) / 3]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
  for (let i = 0; i < 6; i++) { c.fillStyle = "rgba(25,20,15,0.8)"; c.beginPath(); c.arc(W * 0.3 + r() * W * 0.4, H * 0.3 + r() * H * 0.6, 1.5 + r(), 0, 7); c.fill(); } // old holes
  c.globalCompositeOperation = "source-over";
  t.hasAlpha = true; t.update();
  return t;
}
