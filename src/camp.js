// The start point (Gal, 2026-12-20): a one-man IDF pup tent and a tall Armored Corps banner (green/black,
// split on the diagonal) whose pole is lashed to a steel picket driven into the sand. References: Gal's photos
// (olive A-frame "סיירים" tent with front pole and guy lines; a feather banner on a pole; the corps flag).
// Once the tank has driven far enough that the dust has swallowed them, they are removed for good,
// so the endless desert stays endless.
import { MeshBuilder, Mesh, VertexData, StandardMaterial, DynamicTexture, Color3, Vector3, TransformNode, Constants } from "@babylonjs/core";
import { sunDirection } from "./lighting.js";
import { Magnan } from "./magnan.js";
import { buildTower, TOWER_BREAK, TOWER_FOOT, TOWER_TOP, TOWER_H } from "./tower.js";
import { Breakables } from "./breakable.js";

const HIDE_AT = 300; // m from the tank: past this the haze has hidden them completely

export class Camp {
  constructor(scene, terrain, shadowGen) {
    this.scene = scene; this.terrain = terrain;
    // tent, flags and tower can be wrecked by the tank or a shell (Gal 2026-12-22); shadows are re-cast as they fall
    this.breakables = new Breakables(() => this._shadows(), terrain);
    this.root = new TransformNode("camp", scene);
    this.parts = [];
    this.t = 0;
    // the cloth colour lives in vertex colours: olive canvas under a coat of poodra, heavy near the sand (Gal)
    const cloth = mat(scene, "tentCloth", new Color3(1, 1, 1));
    const dark = mat(scene, "tentInside", new Color3(0.07, 0.07, 0.05));
    const metal = mat(scene, "campMetal", new Color3(0.36, 0.34, 0.3)); // dusty steel
    const rope = mat(scene, "campRope", new Color3(0.42, 0.38, 0.29));

    // ---------- pup tent: +X is the tank's left, so it shows on the left of the first view
    // (Gal 2026-12-22) in the front-left corner of the compound yard, near the exit, in view from the start
    const tx = 13.5, tz = 23, ty = terrain.heightAt(tx, tz);
    const tent = new TransformNode("tent", scene); tent.parent = this.root;
    tent.position.set(tx, ty - 0.02, tz); tent.rotation.y = -2.3; // opening turned toward the yard
    this._tent(scene, tent, cloth, dark, metal, rope);
    const tag = (node, item) => node.getChildMeshes().forEach((m) => { if (m.metadata?.stub === undefined) m.metadata = { breakable: item }; });
    tag(tent, this.breakables.add({ name: "tent", kind: "crush", foot: new Vector3(tx, ty, tz), radius: 1.2, height: 1.1 }));

    // ---------- banner on a pole, lashed to a steel picket
    // (Gal 2026-12-22) one on each side of the compound exit, as if welcoming you in
    this.banners = [];
    for (const fx of [8, -8]) {
      const fz = 31, fy = terrain.heightAt(fx, fz);
      const flag = new TransformNode("flagPost", scene); flag.parent = this.root;
      flag.position.set(fx, fy, fz);
      flag.rotation.y = 0.35; // banner streams toward the camera's right at an angle: its face shows and it throws a real shadow
      const banner = this._flag(scene, flag, metal, rope);
      this.banners.push(banner);
      const item = this.breakables.add({ name: "flag", kind: "topple", foot: new Vector3(fx, fy, fz), radius: 0.25, height: 4.2, maxTilt: 1.53, nodes: [flag] });
      item.banner = banner;
      tag(flag, item);
    }

    // ---------- empty old guard tower just outside the front-right corner of the compound berms (Gal)
    { const tw = new TransformNode("tower", scene); tw.parent = this.root;
      tw.position.set(-47, terrain.heightAt(-47, 47) - 0.05, 47); tw.rotation.y = Math.PI * 0.75; // ladder side toward the compound
      buildTower(scene, tw);
      // it pivots on its feet (legs splay 2.3 m out from the middle); falls about 10 m long onto the sand
      // Rammed at the legs' weak points it falls like a felled tree: the legs snap at hull height, it
      // hinges on its far side and comes down away from the tank, onto the sand
      const hingeOut = TOWER_FOOT + (TOWER_TOP - TOWER_FOOT) * (TOWER_BREAK / TOWER_H);
      tag(tw, this.breakables.add({ name: "tower", kind: "topple", foot: new Vector3(-47, terrain.heightAt(-47, 47), 47), radius: 2.4, height: 9.8, maxTilt: 1.9,
        hinge: { out: hingeOut, y: TOWER_BREAK }, solid: true, onSettled: (it) => this._landed(it) }));
      // the four leg stubs left in the sand; the tank can flatten those too as it drives through
      const stubs = [];
      for (const m of tw.getChildMeshes()) {
        const k = m.metadata?.stub; if (k === undefined) continue;
        if (!stubs[k]) {
          m.computeWorldMatrix(true); const c = m.getAbsolutePosition();
          stubs[k] = this.breakables.add({ name: "towerStub", kind: "topple", foot: new Vector3(c.x, terrain.heightAt(c.x, c.z), c.z), radius: 0.35, height: TOWER_BREAK, maxTilt: 1.4 });
        }
        m.metadata = { breakable: stubs[k] };
      } }

    // one mesh per material (except the waving banner): ~40 small parts would cost the phone ~30 extra draw calls
    const groups = new Map();
    for (const m of this.root.getChildMeshes()) {
      if (this.banners.includes(m)) continue;
      m.computeWorldMatrix(true);
      const k = m.material; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m);
    }
    const finals = [...this.banners];
    for (const list of groups.values()) {
      const counts = list.map((m) => m.getTotalVertices()), tags = list.map((m) => m.metadata);
      const merged = list.length > 1 ? Mesh.MergeMeshes(list, true, true) : list[0];
      merged.setParent(this.root); finals.push(merged);
      if (list.length === 1) merged.bakeCurrentTransformIntoVertices(); // its vertices must be in world space too
      this.breakables.claim(merged, tags.map((metadata) => ({ metadata })), counts);
    }
    this.finals = finals;
    // Shadows (Gal: every object casts a proper shadow). The live shadow map only covers ~14 m around the tank, so
    // the camp would lose its shadows the moment the tank drove off. The sun never moves and neither does the camp,
    // so each part's shadow is cast once: its shape projected along the sunlight onto the sand, crisp like real
    // desert sun. The tank's own shadow still falls on the tent (receiveShadows).
    const shadeMat = new StandardMaterial("campShadow", scene);
    shadeMat.diffuseColor = new Color3(0, 0, 0); shadeMat.specularColor = new Color3(0, 0, 0);
    shadeMat.emissiveColor = new Color3(0.2, 0.17, 0.12); shadeMat.disableLighting = true;
    shadeMat.alpha = 0.5; shadeMat.backFaceCulling = false; shadeMat.zOffset = -2;
    shadeMat.depthFunction = Constants.LESS; // overlapping parts of one shadow draw once, so it stays one even tone
    this.shadeMat = shadeMat; this.sun = sunDirection();
    for (const m of finals) { m.receiveShadows = true; this.parts.push(m); }
    this._shadows();
    this.magnan = new Magnan(scene, terrain); // the berms, old tracks out and the sand blowing off the tops
    this.gone = false;
  }

  _tent(scene, parent, cloth, dark, metal, rope) {
    const L = 2.1, W = 1.25, H = 1.0; // one man, low, long
    // two sagging roof panels: rows along the length, columns from ridge to ground
    const nx = 10, ny = 6, pos = [], idx = [];
    for (const side of [-1, 1]) {
      const base = pos.length / 3;
      for (let i = 0; i <= nx; i++) {
        const z = -L / 2 + (L * i) / nx;
        const ridgeSag = 0.08 * Math.sin((Math.PI * i) / nx); // the ridge droops between the poles
        for (let j = 0; j <= ny; j++) {
          const v = j / ny; // 0 ridge, 1 ground
          const x = side * (W / 2) * v;
          const y = (H - ridgeSag) * (1 - v) - 0.06 * Math.sin(Math.PI * v) * Math.sin((Math.PI * i) / nx);
          pos.push(x, y, z);
        }
      }
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const a = base + i * (ny + 1) + j, b = a + ny + 1;
        if (side < 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const roof = new Mesh("tentRoof", scene); const vd = new VertexData();
    vd.positions = pos; vd.indices = idx; vd.normals = []; VertexData.ComputeNormals(pos, idx, vd.normals);
    vd.colors = dusty(pos, H); vd.applyToMesh(roof); roof.material = cloth; roof.parent = parent;
    cloth.backFaceCulling = false;
    // closed back, front flaps tied open on both sides showing the dark inside
    const tri = (name, pts, m) => {
      const mesh = new Mesh(name, scene); const d = new VertexData();
      d.positions = pts.flat(); d.indices = [0, 1, 2]; d.normals = []; VertexData.ComputeNormals(d.positions, d.indices, d.normals);
      if (m === cloth) d.colors = dusty(d.positions, H);
      d.applyToMesh(mesh); mesh.material = m; mesh.parent = parent; return mesh;
    };
    tri("tentBack", [[-W / 2, 0, -L / 2], [W / 2, 0, -L / 2], [0, H, -L / 2]], cloth);
    tri("tentDoor", [[-W / 2 + 0.25, 0, L / 2 - 0.02], [W / 2 - 0.25, 0, L / 2 - 0.02], [0, H - 0.15, L / 2 - 0.02]], dark);
    tri("tentFlapL", [[-W / 2, 0, L / 2], [-W / 2 + 0.3, 0, L / 2 + 0.12], [0, H, L / 2]], cloth);
    tri("tentFlapR", [[W / 2, 0, L / 2], [W / 2 - 0.3, 0, L / 2 + 0.12], [0, H, L / 2]], cloth);
    // front and back poles poke above the ridge; guy lines to stakes
    for (const zs of [-1, 1]) {
      const p = MeshBuilder.CreateCylinder("tentPole", { height: H + 0.12, diameter: 0.025, tessellation: 6 }, scene);
      p.position.set(0, (H + 0.12) / 2, zs * (L / 2 + 0.01)); p.material = metal; p.parent = parent;
      line(scene, parent, new Vector3(0, H + 0.08, zs * (L / 2)), new Vector3(0, 0, zs * (L / 2 + 1.0)), rope);
      stake(scene, parent, new Vector3(0, 0, zs * (L / 2 + 1.0)), metal);
    }
    for (const xs of [-1, 1]) for (const zs of [-0.8, 0, 0.8]) stake(scene, parent, new Vector3(xs * (W / 2 + 0.05), 0, zs), metal);
  }

  // Shadows (Gal: every object casts a proper shadow). The live shadow map only covers ~14 m around the tank, so
  // the camp would lose its shadows the moment the tank drove off. The sun never moves and the camp only moves
  // when something is knocked down, so the shadow is cast then: every part's shape projected along the sunlight
  // onto the sand, crisp like real desert sun, as one mesh. The tank's own shadow still falls on the tent.
  _shadows() {
    if (this.gone) return;
    if (this.shadow) this.shadow.dispose();
    const shades = [];
    for (const m of this.finals) {
      if (m.material?.name === "campRope") continue;
      const sh = projectShadow(this.scene, m, this.sun, this.terrain, this.banners.includes(m) ? this.bannerBase : null);
      if (sh) shades.push(sh);
    }
    this.shadow = shades.length > 1 ? Mesh.MergeMeshes(shades, true, true) : shades[0] || null;
    if (this.shadow) { this.shadow.material = this.shadeMat; this.shadow.parent = this.root; this.shadow.isPickable = false; }
  }

  // the tower hits the sand: a low wave of poodra rolls out along it
  _landed(it) {
    const g = window.__game, len = it.height;
    for (const k of [0.35, 0.7, 1]) {
      const p = it.foot.add(it.dir.scale(len * k)); p.y = this.terrain.heightAt(p.x, p.z);
      g?.weapons?.dustPuff?.(p, 1.3);
    }
    g?.sound?.impact?.(it.foot.add(it.dir.scale(len * 0.7)), false);
    if (g?.weapons) g.weapons.shake = Math.max(g.weapons.shake, 0.25);
  }

  // shells: the weapons ask the camp like any other target
  hitTest(a, b) { return this.gone ? null : this.breakables.hitTest(a, b); }
  onHit(p, big, v) { if (!this.gone) this.breakables.onHit(p, big, v); }
  onBlast(p, v) { if (!this.gone) this.breakables.onBlast(p, v); }

  blocks(state) { return !this.gone && this.breakables.blocks(state); }

  // the tank runs into things. Returns how much of its speed it loses
  bump(state) {
    if (this.gone) return 0;
    const d = this.breakables.bump(state);
    if (d) window.__game?.sound?.impact?.(state.pos, false);
    return d;
  }

  _flag(scene, parent, metal, rope) {
    // steel picket (Y-profile "בזנט") driven into the sand, about 1.1 m showing
    const pk = MeshBuilder.CreateBox("picket", { width: 0.06, depth: 0.03, height: 1.1 }, scene);
    pk.position.set(0.07, 0.55, 0); pk.material = metal; pk.parent = parent;
    pk.metadata = { stub: "picket" }; // stays driven in the sand when the pole is knocked down
    const pk2 = MeshBuilder.CreateBox("picketWeb", { width: 0.03, depth: 0.06, height: 1.1 }, scene);
    pk2.position.set(0.07, 0.55, 0.01); pk2.material = metal; pk2.parent = parent;
    pk2.metadata = { stub: "picket" };
    // pole stood beside it, lashed with rope in two places
    const PH = 4.2;
    const pole = MeshBuilder.CreateCylinder("flagPole", { height: PH, diameter: 0.045, tessellation: 8 }, scene);
    pole.position.set(0, PH / 2 - 0.15, 0); pole.material = metal; pole.parent = parent;
    for (const y of [0.35, 0.95]) for (let k = 0; k < 3; k++) {
      const r = MeshBuilder.CreateTorus("campRope", { diameter: 0.13, thickness: 0.016, tessellation: 10 }, scene);
      r.position.set(0.035, y + k * 0.03, 0); r.rotation.z = 0.15; r.material = rope; r.parent = parent;
    }
    // tall vertical banner hanging from the pole top, green / black split on the diagonal
    const tex = new DynamicTexture("corpsFlag", { width: 128, height: 320 }, scene, true);
    const c = tex.getContext();
    c.fillStyle = "#0a0a0a"; c.fillRect(0, 0, 128, 320);
    c.fillStyle = "#127a1c"; c.beginPath(); c.moveTo(0, 0); c.lineTo(128, 320); c.lineTo(0, 320); c.closePath(); c.fill();
    // sun-faded and caked with poodra: a pale veil all over, heavier toward the bottom edge, blotches and specks
    c.fillStyle = "rgba(205,190,160,0.3)"; c.fillRect(0, 0, 128, 320);
    const g = c.createLinearGradient(0, 70, 0, 320);
    g.addColorStop(0, "rgba(214,200,170,0)"); g.addColorStop(1, "rgba(214,200,170,0.72)");
    c.fillStyle = g; c.fillRect(0, 70, 128, 250);
    let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) {
      const y = 320 * Math.sqrt(r()); // more toward the bottom
      c.fillStyle = `rgba(220,206,176,${(0.08 + 0.2 * r()).toFixed(2)})`;
      c.beginPath(); c.ellipse(r() * 128, y, 3 + r() * 14, 2 + r() * 8, r() * 3, 0, 7); c.fill();
    }
    for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(230,218,190,${(0.2 + 0.4 * r()).toFixed(2)})`; c.fillRect(r() * 128, r() * 320, 1, 1); }
    tex.update();
    const fm = new StandardMaterial("flagMat", scene);
    fm.diffuseTexture = tex; fm.specularColor = new Color3(0, 0, 0); fm.backFaceCulling = false;
    fm.emissiveColor = new Color3(0.08, 0.08, 0.08);
    const FW = 0.75, FH = 1.9, nx = 8, ny = 14;
    const banner = MeshBuilder.CreateGround("flagBanner", { width: FW, height: FH, subdivisionsX: nx, subdivisionsY: ny, updatable: true }, scene);
    banner.rotation.x = -Math.PI / 2; // stand it up: ground's z becomes up
    banner.position.set(FW / 2 + 0.03, PH - 0.15 - FH / 2 - 0.05, 0);
    banner.material = fm; banner.parent = parent;
    this.bannerBase = banner.getVerticesData("position").slice();
    this.FW = FW;
    return banner;
  }

  dispose() {
    if (this.gone) return;
    this.gone = true;
    this.root.getChildMeshes().forEach((m) => m.dispose(false, true));
    this.root.dispose();
    this.magnan.dispose();
  }

  update(dt, tankPos) {
    if (this.gone) return;
    this.t += dt;
    if (tankPos.length() > HIDE_AT) { this.dispose(); return; } // swallowed by the dust: take them away for good
    this.magnan.update(dt);
    this.breakables.update(dt);
    if (this.breakables.items.some((it) => it.state === "falling")) { // shadows follow a falling thing, a few times a second
      this.shadeT = (this.shadeT || 0) + dt;
      if (this.shadeT > 0.2) { this.shadeT = 0; this._shadows(); }
    }
    // banner stirs in the steady desert wind: more at the free edge
    if ((this.frame = (this.frame || 0) + 1) % 2) return; // every other frame is plenty for a slow flutter
    const p = this.bannerBase, out = this.bannerOut || (this.bannerOut = new Float32Array(p.length));
    for (let i = 0; i < p.length; i += 3) {
      const u = (p[i] + this.FW / 2) / this.FW; // 0 at the pole, 1 at the free edge
      out[i] = p[i];
      out[i + 1] = u * u * 0.12 * Math.sin(this.t * 3.1 - u * 4 + p[i + 2] * 1.5) + u * 0.04 * Math.sin(this.t * 7.3 + p[i + 2] * 3);
      out[i + 2] = p[i + 2];
    }
    if (this.breakables.items.find((it) => it.banner === this.banners[0])?.state === "up") this.banners[0].updateVerticesData("position", out);
    // the second flag flutters a beat behind the first
    const out2 = this.bannerOut2 || (this.bannerOut2 = new Float32Array(p.length));
    for (let i = 0; i < p.length; i += 3) {
      const u = (p[i] + this.FW / 2) / this.FW, t = this.t + 1.7;
      out2[i] = p[i]; out2[i + 2] = p[i + 2];
      out2[i + 1] = u * u * 0.12 * Math.sin(t * 3.1 - u * 4 + p[i + 2] * 1.5) + u * 0.04 * Math.sin(t * 7.3 + p[i + 2] * 3);
    }
    if (this.breakables.items.find((it) => it.banner === this.banners[1])?.state === "up") this.banners[1].updateVerticesData("position", out2);
  }
}

// olive canvas -> pale powder: dust settles thickest low down, where it blows up off the sand, with soft patches
export function dusty(pos, H) {
  const olive = [0.2, 0.22, 0.14], sand = [0.78, 0.72, 0.6], out = [];
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    const low = Math.pow(1 - Math.min(1, Math.max(0, y / H)), 1.6);
    const patch = 0.5 + 0.5 * Math.sin(x * 7.1 + z * 4.3) * Math.sin(z * 5.7 - x * 3.1);
    const d = Math.min(0.85, 0.22 + 0.5 * low + 0.15 * patch);
    out.push(olive[0] + (sand[0] - olive[0]) * d, olive[1] + (sand[1] - olive[1]) * d, olive[2] + (sand[2] - olive[2]) * d, 1);
  }
  return out;
}

// flatten a mesh onto the sand along the sunlight (world space), a few mm above the ground
export function projectShadow(scene, mesh, sun, terrain, basePositions) {
  const pos = basePositions || mesh.getVerticesData("position"), idx = mesh.getIndices();
  if (!pos || !idx) return null;
  const wm = mesh.computeWorldMatrix(true), out = new Float32Array(pos.length), v = new Vector3(), w = new Vector3();
  for (let i = 0; i < pos.length; i += 3) {
    Vector3.TransformCoordinatesFromFloatsToRef(pos[i], pos[i + 1], pos[i + 2], wm, w);
    const g = terrain.heightAt(w.x, w.z), t = Math.max(0, (w.y - g) / -sun.y);
    v.set(w.x + sun.x * t, 0, w.z + sun.z * t);
    out[i] = v.x; out[i + 1] = terrain.heightAt(v.x, v.z) + 0.02; out[i + 2] = v.z;
  }
  const sh = new Mesh(mesh.name + "Shadow", scene), d = new VertexData();
  d.positions = out; d.indices = idx; d.applyToMesh(sh);
  sh.isPickable = false;
  return sh;
}

export function mat(scene, name, color) {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = color; m.specularColor = new Color3(0.03, 0.03, 0.03);
  return m;
}
function line(scene, parent, a, b, m) {
  const c = MeshBuilder.CreateTube("campRope", { path: [a, b], radius: 0.006, tessellation: 4 }, scene);
  c.parent = parent; c.material = m;
}
function stake(scene, parent, at, m) {
  const s = MeshBuilder.CreateCylinder("tentStake", { height: 0.18, diameter: 0.018, tessellation: 5 }, scene);
  s.position.set(at.x, 0.06, at.z); s.rotation.x = 0.3; s.material = m; s.parent = parent;
}
