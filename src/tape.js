// Red and white marking tape (Gal 2027-01-02) strung loosely between steel pickets along the foot of the arm outside the compound's exit:
// pale sand on pale sand was hard to see, and every soldier reads this tape as "not this way". Gal's picture: a roll of red and white
// tape with slanted stripes. It is never pulled tight, it would tear: it sags, twists, hangs down in loose ends and stirs in the wind.
// The pickets (Y-profile, "בזנט") can be run down and the tape goes down with them; driving through it between two pickets tears it.
import { MeshBuilder, Mesh, VertexData, VertexBuffer, StandardMaterial, DynamicTexture, Color3, Vector3, TransformNode } from "./babylon.js";
import { ARM, extraHeight } from "./berms.js";

const OFF = 2.85;            // m from the crest line toward the exit: low on the slope
const FROM = 15, STEP = 4.4; // m along the arm where the line begins; about how far apart the pickets are
const TALL = 1.45;           // m of a picket above the sand
const WIDE = 0.13;           // m, the tape (really 7 to 8 cm: a little more, so that it is still there on a phone)
const STRIPES = 0.56;        // m of tape for one red and one white stripe
const SEG = 14, LOOP = 6;    // pieces of ribbon in a span; round a picket
const WIND = { x: 0.95, z: 0.32 };
const T = new Vector3();

export class TapeLine {
  constructor(scene, terrain, breakables, root, shadeMat, sun) {
    Object.assign(this, { scene, terrain, breakables, sun }); this.t = 0; this.frame = 0;
    let seed = 11; const r = (this.r = () => (seed = (seed * 16807) % 2147483647) / 2147483647);
    this._posts(root, r); this._spans(r); this._ribbon(root); this._shade(root, shadeMat); this.draw(); this.cast();
  }

  _posts(root, r) {
    // along the arm, on the side of the exit, by eye and not by ruler
    const at = []; let run = 0, next = FROM;
    for (let i = 1; i < ARM.length; i++) {
      const [ax, az] = ARM[i - 1], dx = ARM[i][0] - ax, dz = ARM[i][1] - az, L = Math.hypot(dx, dz);
      while (next <= run + L) {
        const d = next - run, off = OFF + (r() - 0.5) * 0.5; at.push([ax + (dx / L) * d - (dz / L) * off, az + (dz / L) * d + (dx / L) * off]);
        next += STEP * (0.85 + 0.3 * r());
      }
      run += L;
    }
    const rust = new StandardMaterial("picketMat", this.scene); rust.specularColor = new Color3(0.05, 0.05, 0.05);
    const list = [], owners = [];
    this.posts = at.map(([x, z]) => {
      const up = extraHeight(x, z), y = this.terrain.heightAt(x, z), foot = new Vector3(x, y, z), node = new TransformNode("picketNode", this.scene);
      node.position.copyFrom(foot); node.rotation.set((r() - 0.5) * 0.24, r() * 6.3, (r() - 0.5) * 0.24); node.computeWorldMatrix(true); // hammered in by hand: none of them is quite upright
      const tall = TALL * (0.9 + 0.15 * r());
      const item = this.breakables.add({ name: "picket", kind: "topple", foot, radius: 0.1, height: tall, maxTilt: 1.5, steel: true, onSettled: () => this.cast() });
      for (let k = 0; k < 3; k++) { // the three fins of the Y
        const a = (k * Math.PI * 2) / 3, fin = MeshBuilder.CreateBox("picket", { width: 0.042, height: tall + 0.3, depth: 0.011 }, this.scene);
        fin.position.set(Math.cos(a) * 0.021, (tall - 0.3) / 2, -Math.sin(a) * 0.021); fin.rotation.y = a; fin.parent = node;
        const p = fin.getVerticesData("position"), col = [];
        for (let i = 0; i < p.length; i += 3) { const d = p[i + 1] > 0 ? 0.25 : 0.8; col.push(0.25 + 0.5 * d, 0.17 + 0.53 * d, 0.12 + 0.48 * d, 1); } // old dark paint and rust, poodra from the sand up
        fin.setVerticesData("color", col); fin.material = rust; list.push(fin); owners.push({ metadata: { breakable: item } });
      }
      const top = Vector3.TransformCoordinates(new Vector3(0, tall - 0.1 - 0.12 * r(), 0), node.getWorldMatrix());
      return { foot, top, item, node, bare: y - up, now: top.clone() };
    });
    const counts = list.map((m) => m.getTotalVertices()), mesh = (this.steel = Mesh.MergeMeshes(list, true, true));
    mesh.name = "pickets"; mesh.isPickable = false; mesh.parent = root; this.breakables.claim(mesh, owners, counts);
    for (const p of this.posts) p.node.dispose();
  }

  _spans(r) {
    this.spans = [];
    for (let i = 1; i < this.posts.length; i++) {
      const a = this.posts[i - 1], b = this.posts[i];
      this.spans.push({ a, b, sag: 0.28 + 0.5 * r(), lean: 0.8 + 0.5 * r(), turn: r() < 0.55 ? Math.PI * (r() < 0.5 ? 1 : -1) : 0, where: 0.25 + 0.5 * r(), tilt: (r() - 0.5) * 0.9, ph: r() * 6.3, cut: 0.35 + 0.3 * r(), k: 0, torn: false });
    }
    this.spans[2].torn = true; this.spans[2].k = 1; // one has already given way
    this.tails = this.posts.filter((p, i) => i % 3 !== 1).map((p) => ({ p, len: 0.45 + 0.6 * r(), ph: r() * 6.3 })); // the loose ends of the knots
  }

  // the tape itself: one mesh of ribbons, three kinds of them (spans, loops round the pickets, loose ends)
  _ribbon(root) {
    const c = new DynamicTexture("markTape", { width: 128, height: 64 }, this.scene, true), g = c.getContext();
    g.fillStyle = "#f1ece6"; g.fillRect(0, 0, 128, 64); g.fillStyle = "#c81e1a";
    for (const x of [-128, 0, 128]) { g.beginPath(); g.moveTo(x + 40, 0); g.lineTo(x + 104, 0); g.lineTo(x + 64, 64); g.lineTo(x, 64); g.closePath(); g.fill(); }
    g.fillStyle = "rgba(214,198,166,0.16)"; g.fillRect(0, 0, 128, 64); // poodra, but it does not hold on smooth plastic as on cloth
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(222,208,178,${(0.1 + 0.25 * this.r()).toFixed(2)})`; g.beginPath(); g.ellipse(this.r() * 128, this.r() * 64, 1 + this.r() * 7, 1 + this.r() * 3, 0, 0, 7); g.fill(); }
    c.update(); c.anisotropicFilteringLevel = 8; c.wrapU = 1; // (a drawn texture does not repeat by itself)
    const m = new StandardMaterial("tapeMat", this.scene); m.diffuseTexture = c; m.backFaceCulling = false; m.twoSidedLighting = true;
    m.specularColor = new Color3(0.22, 0.22, 0.22); m.specularPower = 40; // thin plastic: it glints in the sun
    m.emissiveColor = new Color3(0.34, 0.34, 0.34); // and the light comes through it from behind
    const idx = [], uv = []; let n = 0;
    const strip = (segs, len) => { for (let i = 0; i <= segs; i++) { const u = (i / segs) * len / STRIPES; uv.push(u, 0, u, 1); if (i < segs) idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); n += 2; } };
    for (const s of this.spans) { s.at = n; s.long = Vector3.Distance(s.a.top, s.b.top) + s.sag * 0.5; strip(SEG, s.long); }
    for (const p of this.posts) { p.at = n; strip(LOOP, 0.36); }
    for (const t of this.tails) { t.at = n; strip(5, t.len); }
    this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3);
    const mesh = (this.mesh = new Mesh("markingTape", this.scene)), d = new VertexData();
    d.positions = this.pos; d.normals = this.nor; d.uvs = uv; d.indices = idx; d.applyToMesh(mesh, true);
    mesh.material = m; mesh.isPickable = false; mesh.parent = root;
  }

  // one cross-section: the middle (x, y, z), the way the tape runs (dx, dz) and how far it has turned over about it (0 = standing on edge)
  _put(v, x, y, z, dx, dz, a) {
    const c = Math.cos(a) * WIDE / 2, s = Math.sin(a) * WIDE / 2, P = this.pos, N = this.nor, j = v * 3, sx = -dz * s, sz = dx * s;
    P[j] = x - sx; P[j + 1] = y - c; P[j + 2] = z - sz; P[j + 3] = x + sx; P[j + 4] = y + c; P[j + 5] = z + sz;
    const nx = -dz * Math.cos(a), ny = -Math.sin(a), nz = dx * Math.cos(a), f = ny < 0 ? -1 : 1;
    N[j] = N[j + 3] = nx * f; N[j + 1] = N[j + 4] = ny * f; N[j + 2] = N[j + 5] = nz * f;
  }

  draw(force = true) {
    const gust = 0.55 + 0.45 * Math.sin(this.t * 0.7) * Math.sin(this.t * 0.31 + 1);
    for (const p of this.posts) { if (!p.item.M) continue; Vector3.TransformCoordinatesToRef(p.top, p.item.M, p.now); p.now.y = Math.max(p.now.y, p.bare + extraHeight(p.now.x, p.now.z) + 0.06); }
    for (const s of this.spans) {
      const high = !s.a.item.M && !s.b.item.M && !s.k; // between two standing pickets it never gets down to the sand: no need to ask how high that is
      if (s.k === 1 && s.still && !force) continue; // torn and lying there
      s.still = s.k === 1;
      const A = s.a.now, B = s.b.now, L = Math.max(0.01, Math.hypot(B.x - A.x, B.z - A.z)), dx = (B.x - A.x) / L, dz = (B.z - A.z) / L;
      for (let i = 0; i <= SEG; i++) {
        const q = i / SEG, bare = s.a.bare + (s.b.bare - s.a.bare) * q, w = 4 * q * (1 - q), sway = w * gust * (0.1 * Math.sin(this.t * 2.3 + s.ph + q * 5) + 0.1);
        let x = A.x + (B.x - A.x) * q + WIND.x * sway, z = A.z + (B.z - A.z) * q + WIND.z * sway;
        let y = A.y + (B.y - A.y) * q - s.sag * w * (1 + (q - 0.5) * (s.lean - 1)) + sway * 0.25;
        let a = s.tilt * w + s.turn / (1 + Math.exp((s.where - q) * 16)) + w * gust * 0.5 * Math.sin(this.t * 3.1 + s.ph + q * 9);
        if (s.k > 0) { // torn: each half hangs from its picket and lies where the sand stops it. The two ends of the tear share a place: cut at a cross-section
          const left = q < s.cut, P = left ? A : B, l = (left ? q : 1 - q) * s.long, way = left ? 1 : -1, high = Math.max(0, P.y - bare - extraHeight(P.x, P.z)), hang = Math.min(l, high * 1.06), lie = l - hang;
          const go = (hang * 0.3 + lie * 0.9) * way, bend = Math.sin(lie * 2.4 + s.ph) * 0.18 * Math.min(1, lie), e = s.k * s.k;
          x += (P.x + dx * go - dz * bend - x) * e; z += (P.z + dz * go + dx * bend - z) * e; y += (P.y - hang * 0.95 - y) * e; a += (Math.min(1, lie * 4) * 1.5 + 0.3 * Math.sin(l * 5) - a) * e;
        }
        const g = high ? -1e9 : bare + extraHeight(x, z); if (y < g + 0.07) { const flat = Math.min(1, (g + 0.07 - y) / 0.05); y = Math.max(y, g + 0.035); a += (1.45 - a) * flat * 0.9; }
        this._put(s.at + i * 2, x, y, z, dx, dz, a);
      }
      if (s.k > 0) for (const i of [Math.ceil(s.cut * SEG) - 1, Math.ceil(s.cut * SEG)]) { // both halves end in a point, and between two points nothing is drawn
        const v = (s.at + i * 2) * 3; for (let c = 0; c < 3; c++) this.pos[v + 3 + c] = this.pos[v + c];
      }
    }
    for (const p of this.posts) for (let i = 0; i <= LOOP; i++) { // wound round the picket
      const a = (i / LOOP) * Math.PI * 2; this._put(p.at + i * 2, p.now.x + Math.cos(a) * 0.045, p.now.y, p.now.z + Math.sin(a) * 0.045, -Math.sin(a), Math.cos(a), 0);
    }
    for (const t of this.tails) for (let i = 0; i <= 5; i++) {
      const l = (i / 5) * t.len, f = i / 5, P = t.p.now, out = l * (0.3 + 0.35 * gust) + 0.05, side = f * f * 0.1 * Math.sin(this.t * 5 + t.ph - f * 4);
      const x = P.x + WIND.x * out - WIND.z * side, z = P.z + WIND.z * out + WIND.x * side, g = t.p.item.M ? t.p.bare + extraHeight(x, z) : -1e9;
      this._put(t.at + i * 2, x, Math.max(g + 0.04, P.y - l * (0.85 - 0.25 * gust)), z, WIND.x, WIND.z, 0.9 + f * 1.2 + 0.4 * Math.sin(this.t * 4 + t.ph + f * 3));
    }
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.pos); this.mesh.updateVerticesData(VertexBuffer.NormalKind, this.nor);
  }

  // ---------- its shade on the sand: thin lines, worked out again only when something has come down
  _shade(root, mat) {
    const idx = []; let n = 0; const strip = (segs) => { for (let i = 0; i <= segs; i++) { if (i < segs) idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); n += 2; } };
    for (const s of this.spans) strip(SEG); for (const p of this.posts) strip(5);
    this.sh = new Float32Array(n * 3); const d = new VertexData(); d.positions = this.sh; d.indices = idx;
    this.shadow = new Mesh("tapeShadow", this.scene); d.applyToMesh(this.shadow, true); this.shadow.material = mat; this.shadow.isPickable = false; this.shadow.parent = root;
  }
  _fall(o, x, y, z, bare) { // down the sunlight onto the slope
    const S = this.sun; let t = 0; for (let k = 0; k < 7; k++) t = Math.max(0, t + 0.85 * (y + S.y * t - bare - extraHeight(x + S.x * t, z + S.z * t)) / -S.y);
    const X = x + S.x * t, Z = z + S.z * t; this.sh[o] = X; this.sh[o + 1] = bare + extraHeight(X, Z) + 0.03; this.sh[o + 2] = Z;
  }
  cast() {
    if (!this.sh) return; let o = 0;
    for (const s of this.spans) for (let i = 0; i <= SEG; i++) for (let e = 0; e < 2; e++, o += 3) { const j = (s.at + i * 2 + e) * 3; this._fall(o, this.pos[j], this.pos[j + 1], this.pos[j + 2], s.a.bare + (s.b.bare - s.a.bare) * (i / SEG)); }
    for (const p of this.posts) for (let i = 0; i <= 5; i++) for (const e of [-0.03, 0.03]) { Vector3.LerpToRef(p.foot, p.now, i / 5, T); this._fall(o, T.x + this.sun.z * e, T.y, T.z - this.sun.x * e, p.bare); o += 3; }
    this.shadow.updateVerticesData(VertexBuffer.PositionKind, this.sh); this.shadow.refreshBoundingInfo(); this.mesh.refreshBoundingInfo();
  }

  update(dt, st) {
    this.t += dt; let busy = false;
    const c = Math.cos(st.heading), s = Math.sin(st.heading);
    for (const p of this.spans) {
      if (!p.torn && Math.abs(p.a.foot.x - st.pos.x) + Math.abs(p.a.foot.z - st.pos.z) < 16) for (let q = 0.2; q < 0.85 && !p.torn; q += 0.2) { // the hull goes through it
        const dx = p.a.now.x + (p.b.now.x - p.a.now.x) * q - st.pos.x, dz = p.a.now.z + (p.b.now.z - p.a.now.z) * q - st.pos.z;
        if (Math.abs(dx * c - dz * s) < 1.9 && Math.abs(dx * s + dz * c) < 4.2) { p.torn = true; p.cut = Math.max(0.2, Math.min(0.8, q)); }
      }
      if (p.torn && p.k < 1) { p.k = Math.min(1, p.k + dt / 0.7); busy = true; if (p.k === 1) this.fresh = true; }
    }
    if (this.posts.some((p) => p.item.state === "falling")) busy = true;
    if (!busy && (++this.frame % 2 || Math.hypot(st.pos.x, st.pos.z - 60) > 130)) return; // it only stirs: every other frame is plenty, and far off nobody sees it
    this.draw(busy); if (this.fresh) { this.fresh = false; this.cast(); }
  }
}
