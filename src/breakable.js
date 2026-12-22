// Things in the world the tank can wreck (Gal 2026-12-22): it doesn't drive through or over them, it breaks
// them, each the way it is built. The tent is run flat into the sand, a flag pole snaps at the picket and falls
// whole to the ground, the guard tower's legs buckle when the hull rams them and it topples over. Shells do
// the same.
//
// The props are merged into a few meshes to save draw calls on a phone, so an object is a list of vertex ranges
// inside those meshes. Breaking it moves those vertices (one rigid swing or squash about its foot) and keeps
// the rest of the mesh as it is.
import { Matrix, Vector3, Quaternion } from "@babylonjs/core";

const G = 9.81;

export class Breakables {
  constructor(onSettled) {
    this.items = [];
    this.onSettled = onSettled; // called once a falling thing comes to rest (to re-cast the baked shadows)
  }

  // kind: "crush" (tent), "topple" (flag, tower). foot: world point it pivots on. radius: footprint for the tank.
  // height: how tall (sets how fast it falls). minY/maxY: what a shell must pass through to hit it.
  add({ name, kind, foot, radius, height, maxTilt = 1.5, nodes = [], onBreak }) {
    const it = { name, kind, foot: foot.clone(), radius, height, maxTilt, nodes, onBreak, ranges: [], state: "up", a: 0, w: 0, k: 0 };
    this.items.push(it);
    return it;
  }

  // after Mesh.MergeMeshes(list): hand over the list in the same order, with each source mesh's
  // metadata.breakable set to its item (or nothing), so every item learns where its vertices went
  claim(merged, list, counts) {
    let start = 0, claimed = false;
    list.forEach((m, i) => {
      const n = counts[i], it = m.metadata?.breakable;
      if (it && n) {
        const last = it.ranges[it.ranges.length - 1];
        if (last && last.mesh === merged && last.start + last.count === start) last.count += n; // runs of the same object
        else it.ranges.push({ mesh: merged, start, count: n });
        claimed = true;
      }
      start += n;
    });
    if (!claimed) return;
    // keep a copy of the untouched shape, and make the buffers rewritable
    const pos = merged.getVerticesData("position"), nor = merged.getVerticesData("normal");
    merged.setVerticesData("position", pos, true);
    if (nor) merged.setVerticesData("normal", nor, true);
    merged._breakBase = { pos: Float32Array.from(pos), nor: nor ? Float32Array.from(nor) : null, livePos: Float32Array.from(pos), liveNor: nor ? Float32Array.from(nor) : null };
  }

  // does the tank's hull (a box) touch this item's footprint?
  _touches(it, st, hw, hl) {
    const c = Math.cos(st.heading), s = Math.sin(st.heading);
    const dx = it.foot.x - st.pos.x, dz = it.foot.z - st.pos.z;
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    return Math.abs(lx) < hw + it.radius && Math.abs(lz) < hl + it.radius;
  }

  // the tank drives into things. Returns how much it was slowed (0 = nothing hit)
  bump(st, hw = 1.95, hl = 4.9) {
    let drag = 0;
    for (const it of this.items) {
      if (it.state !== "up" || !this._touches(it, st, hw, hl)) continue;
      const fwd = new Vector3(Math.sin(st.heading), 0, Math.cos(st.heading)).scale(st.speed >= 0 ? 1 : -1);
      // pushed away from the hull's middle, mostly along the way the tank is going
      const away = it.foot.subtract(st.pos); away.y = 0;
      const dir = fwd.scale(2).add(away.normalize()); dir.y = 0; dir.normalize();
      this.break(it, dir, Math.abs(st.speed));
      drag = Math.max(drag, it.kind === "topple" && it.height > 6 ? 0.55 : it.kind === "topple" ? 0.05 : 0.15);
    }
    return drag;
  }

  // the weapons ask: did this round (a to b) hit one of you? Checked against a simple upright cylinder.
  hitTest(a, b) {
    let best = null, bt = Infinity;
    for (const it of this.items) {
      if (it.state !== "up") continue;
      const d = b.subtract(a); d.y = 0;
      const L2 = d.lengthSquared(); if (L2 < 1e-9) continue;
      const t = Math.max(0, Math.min(1, ((it.foot.x - a.x) * d.x + (it.foot.z - a.z) * d.z) / L2));
      const px = a.x + (b.x - a.x) * t, pz = a.z + (b.z - a.z) * t, py = a.y + (b.y - a.y) * t;
      const r = it.kind === "crush" ? it.radius : Math.max(0.35, it.radius * 0.6);
      if (Math.hypot(px - it.foot.x, pz - it.foot.z) > r) continue;
      if (py < it.foot.y - 0.5 || py > it.foot.y + it.height) continue;
      if (t < bt) { bt = t; best = { it, p: new Vector3(px, py, pz) }; }
    }
    if (!best) return null;
    this._last = best.it;
    return best.p;
  }
  onHit(p, big, v) {
    const it = this._last; this._last = null;
    if (!it || it.state !== "up" || !big) return; // a machine-gun round doesn't bring a pole down
    const dir = v ? new Vector3(v.x, 0, v.z).normalize() : new Vector3(0, 0, 1);
    this.break(it, dir, 6);
  }
  onBlast(p, v) {
    for (const it of this.items) {
      if (it.state !== "up" || it.height > 6 || it.target) continue; // the tower stands a near miss; range targets have their own rules
      const d = Math.hypot(p.x - it.foot.x, p.z - it.foot.z);
      if (d > 4) continue;
      const dir = new Vector3(it.foot.x - p.x, 0, it.foot.z - p.z); if (dir.lengthSquared() < 0.01) dir.set(0, 0, 1);
      this.break(it, dir.normalize(), 5);
    }
  }

  break(it, dir, speed) {
    it.state = "falling";
    it.dir = dir.clone();
    it.axis = new Vector3(dir.z, 0, -dir.x); // up x dir: tipping about it swings the top toward dir
    // a pole snapped by a moving hull starts with a kick; the tower starts slow (its legs give way first)
    it.w = it.height > 6 ? 0.25 : Math.min(3.5, 1 + speed * 0.4);
    it.a = 0; it.k = 0; it.t = 0;
    it.onBreak?.(it);
    if (it.kind === "crush") window.__game?.weapons?.dustPuff?.(it.foot, 0.5); // poodra squeezed out from under the canvas
  }

  update(dt) {
    const dirty = new Set();
    for (const it of this.items) {
      if (it.state !== "falling") continue;
      it.t += dt;
      let M;
      if (it.kind === "crush") {
        it.k = Math.min(1, it.k + dt / 0.28); // pressed flat under 60 t in about a quarter second
        const e = 1 - (1 - it.k) * (1 - it.k);
        M = Matrix.Translation(-it.foot.x, -it.foot.y, -it.foot.z)
          .multiply(Matrix.Scaling(1 + 0.25 * e, 1 - 0.9 * e, 1 + 0.25 * e))
          .multiply(Matrix.Translation(it.foot.x + it.dir.x * 0.4 * e, it.foot.y, it.foot.z + it.dir.z * 0.4 * e));
        if (it.k >= 1) this._settle(it);
      } else {
        // a stick hinged at its foot: a'' = (3g / 2h) sin a
        it.w += (3 * G / (2 * it.height)) * Math.sin(Math.max(0.04, it.a)) * dt;
        it.a = Math.min(it.maxTilt, it.a + it.w * dt);
        // the tower's legs crumple as it goes: it sinks a little and slides back off its feet
        const sink = it.height > 6 ? Math.min(1, it.a / 0.5) : 0;
        M = Matrix.Translation(-it.foot.x, -it.foot.y, -it.foot.z)
          .multiply(Matrix.RotationAxis(it.axis, it.a))
          .multiply(Matrix.Translation(it.foot.x - it.dir.x * 0.8 * sink, it.foot.y - 0.9 * sink, it.foot.z - it.dir.z * 0.8 * sink));
        if (it.a >= it.maxTilt) this._settle(it);
      }
      it.M = M;
      for (const r of it.ranges) { this._pose(r, M); dirty.add(r.mesh); }
      for (const n of it.nodes) this._poseNode(n, M);
    }
    for (const m of dirty) {
      const b = m._breakBase;
      m.updateVerticesData("position", b.livePos);
      if (b.liveNor) m.updateVerticesData("normal", b.liveNor);
      m.refreshBoundingInfo();
    }
  }

  _pose(r, M) {
    const b = r.mesh._breakBase, v = new Vector3(), n = new Vector3();
    for (let i = r.start; i < r.start + r.count; i++) {
      const j = i * 3;
      Vector3.TransformCoordinatesFromFloatsToRef(b.pos[j], b.pos[j + 1], b.pos[j + 2], M, v);
      b.livePos[j] = v.x; b.livePos[j + 1] = v.y; b.livePos[j + 2] = v.z;
      if (b.nor) {
        Vector3.TransformNormalFromFloatsToRef(b.nor[j], b.nor[j + 1], b.nor[j + 2], M, n); n.normalize();
        b.liveNor[j] = n.x; b.liveNor[j + 1] = n.y; b.liveNor[j + 2] = n.z;
      }
    }
  }

  // a node (e.g. the waving banner's post) moves with its object: M applied on top of where it stood
  _poseNode(node, M) {
    if (!node._breakBase) { node.computeWorldMatrix(true); node._breakBase = node.getWorldMatrix().clone(); node.parent = null; }
    if (!node.rotationQuaternion) node.rotationQuaternion = new Quaternion();
    node._breakBase.multiply(M).decompose(node.scaling, node.rotationQuaternion, node.position);
  }

  _settle(it) {
    it.state = "down";
    if (it.kind === "topple" && !it.onSettled && it.height > 2) { // a pole slapping the sand
      const tip = it.foot.add(it.dir.scale(it.height * 0.8));
      window.__game?.weapons?.dustPuff?.(tip, 0.35);
    }
    it.onSettled?.(it);
    this.onSettled?.(it);
  }
}
