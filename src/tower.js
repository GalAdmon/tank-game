// An empty old guard tower (Gal 2026-12-22, from Gal's photos of IDF towers): four splayed steel legs
// braced with rings and X struts, a boxy cabin with a band of windows, an overhanging roof with sun
// flaps, a little beacon on top and a caged ladder up one face. Sand-yellow paint, sun-faded, rust
// streaks, and powder caked on everything (heaviest low down). Built under the camp, which merges it
// per material and bakes its sun shadow.
import { MeshBuilder, Vector3, Quaternion, StandardMaterial, DynamicTexture, Color3 } from "@babylonjs/core";

export const TOWER_BREAK = 1.3, TOWER_FOOT = 2.3, TOWER_TOP = 1.15, TOWER_H = 7.2;
export function buildTower(scene, parent) {
  // one material for all the bare steel, rust and glass (colours ride on the vertices): fewer draw calls on a phone
  const metal = new StandardMaterial("towerSteel", scene);
  // Painted structural steel (Gal: it read as plastic): a worn-paint texture over the vertex colours (chipped
  // paint showing grey bare metal, scratches, rust pits, a film of poodra) and a dull metallic sheen that
  // catches the sun on the edges, kept low because dust takes the gloss off
  metal.diffuseColor = new Color3(1, 1, 1); metal.diffuseTexture = steelTexture(scene);
  metal.specularColor = new Color3(0.32, 0.3, 0.26); metal.specularPower = 28;
  metal.emissiveColor = new Color3(0.2, 0.17, 0.13); // light bounced off the pale sand all around fills the shade
  const tint = (m, c) => { const n = m.getTotalVertices(), col = []; for (let i = 0; i < n; i++) col.push(c[0], c[1], c[2], 1); m.setVerticesData("color", col); m.material = metal; return m; };
  const STEEL = [0.78, 0.7, 0.52], RUST = [0.45, 0.29, 0.17], GLASS = [0.16, 0.16, 0.14]; // faded sand paint; rust; dirty dark glass
  const steel = STEEL, rust = RUST, glass = GLASS;
  const panel = new StandardMaterial("towerPanel", scene);
  panel.diffuseTexture = paintTexture(scene); panel.specularColor = new Color3(0.26, 0.24, 0.2); panel.specularPower = 22; panel.backFaceCulling = false; // seen from inside through the open windows panel.emissiveColor = new Color3(0.2, 0.18, 0.14);

  const beam = (a, b, t, m = steel) => {
    const d = b.subtract(a), L = d.length();
    const box = MeshBuilder.CreateBox("towerBeam", { width: t, depth: t, height: L }, scene);
    box.position = Vector3.Center(a, b);
    const up = new Vector3(0, 1, 0), dir = d.normalize(), axis = Vector3.Cross(up, dir);
    const ang = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(up, dir))));
    box.rotationQuaternion = axis.lengthSquared() < 1e-8 ? Quaternion.Identity() : Quaternion.RotationAxis(axis.normalize(), ang);
    tint(box, m); box.parent = parent;
    return box;
  };
  const box = (name, w, h, d, x, y, z, m) => {
    const b = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    b.position.set(x, y, z); if (m === panel) b.material = panel; else tint(b, m); b.parent = parent; return b;
  };

  // ---------- legs: 4.6 m apart at the foot, 2.3 m under the cabin, 7.2 m tall
  const FOOT = 2.3, TOP = 1.15, H = 7.2;
  const corner = (sx, sz, y) => { const k = y / H, w = FOOT + (TOP - FOOT) * k; return new Vector3(sx * w, y, sz * w); };
  const C = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  // Each leg has a weak point at the height of a tank's hull (Gal 2026-12-22): rammed there, the leg snaps,
  // the stubs below stay in the sand and the tower comes down like a felled tree. So each leg is two
  // pieces, and the bracing starts at the break line.
  const BREAK = 1.3;
  C.forEach(([sx, sz], k) => {
    beam(corner(sx, sz, 0), corner(sx, sz, BREAK), 0.16).metadata = { stub: k };
    beam(corner(sx, sz, BREAK), corner(sx, sz, H), 0.16);
  });
  const rings = [BREAK, 2.9, 4.4, 5.8, H];
  for (let r = 0; r < rings.length; r++) for (let i = 0; i < 4; i++) {
    const [ax, az] = C[i], [bx, bz] = C[(i + 1) % 4];
    beam(corner(ax, az, rings[r]), corner(bx, bz, rings[r]), 0.09);
    if (r > 0) { // X braces in every bay of every face
      beam(corner(ax, az, rings[r - 1]), corner(bx, bz, rings[r]), 0.06);
      beam(corner(bx, bz, rings[r - 1]), corner(ax, az, rings[r]), 0.06);
    }
  }
  C.forEach(([sx, sz], k) => { box("towerFoot", 0.5, 0.12, 0.5, sx * FOOT, 0.06, sz * FOOT, rust).metadata = { stub: k }; }); // rusty base plates half in the sand

  // ---------- cabin
  const W = 2.5, y0 = H + 0.1;
  box("towerFloor", W + 0.4, 0.14, W + 0.4, 0, H + 0.03, 0, steel);
  box("towerLow", W, 1.1, W, 0, y0 + 0.55, 0, panel);                        // solid lower walls
  // window band: open (the glass long gone), so you see through the cabin to the sky behind
  for (const [sx, sz] of C) box("towerPost", 0.1, 0.85, 0.1, sx * (W / 2 - 0.05), y0 + 1.525, sz * (W / 2 - 0.05), steel);
  for (const x of [-0.42, 0.42]) { box("towerMull", 0.07, 0.85, W + 0.01, x, y0 + 1.525, 0, steel); box("towerMull", W + 0.01, 0.85, 0.07, 0, y0 + 1.525, x, steel); }
  box("towerHigh", W, 0.35, W, 0, y0 + 1.95 + 0.175, 0, panel);
  box("towerRoof", W + 0.5, 0.12, W + 0.5, 0, y0 + 2.36, 0, steel);
  // sun flaps propped open over the windows, one a bit bent
  for (let i = 0; i < 4; i++) {
    const f = MeshBuilder.CreateBox("towerFlap", { width: W, height: 0.04, depth: 0.7 }, scene);
    const a = (i * Math.PI) / 2;
    f.position.set(Math.sin(a) * (W / 2 + 0.3), y0 + 1.98, Math.cos(a) * (W / 2 + 0.3));
    f.rotation.y = a; f.rotation.x = 0.55 + (i === 2 ? 0.25 : 0);
    tint(f, steel); f.parent = parent;
  }
  const beacon = MeshBuilder.CreateCylinder("towerBeacon", { height: 0.22, diameter: 0.16, tessellation: 8 }, scene);
  beacon.position.set(0.5, y0 + 2.53, -0.4); tint(beacon, rust); beacon.parent = parent; // faded red, gone dull
  // rust streaks bleeding down the panels
  for (const [x, z, h] of [[0.6, W / 2 + 0.005, 0.7], [-0.9, W / 2 + 0.005, 0.5], [W / 2 + 0.005, 0.3, 0.8], [-W / 2 - 0.005, -0.7, 0.6]])
    box("towerStreak", Math.abs(z) > 1 ? 0.06 : 0.01, h, Math.abs(z) > 1 ? 0.01 : 0.06, x, y0 + 1.1 - h / 2, z, rust);

  // ---------- caged ladder up the front face, from the sand to a hatch in the floor
  const lb = new Vector3(0, 0, FOOT + 0.25), lt = new Vector3(0, H, TOP + 0.2);
  // the ladder breaks at the same line as the legs: its foot stays standing in the sand with the leg stubs
  const lbk = lb.add(lt.subtract(lb).scale(BREAK / H));
  for (const sx of [-0.3, 0.3]) {
    beam(lb.add(new Vector3(sx, 0, 0)), lbk.add(new Vector3(sx, 0, 0)), 0.05).metadata = { stub: 4 };
    beam(lbk.add(new Vector3(sx, 0, 0)), lt.add(new Vector3(sx, 0, 0)), 0.05);
  }
  for (let y = 0.3; y < H; y += 0.33) {
    const k = y / H, z = lb.z + (lt.z - lb.z) * k;
    const r = beam(new Vector3(-0.3, y, z), new Vector3(0.3, y, z), 0.03);
    if (y < BREAK) r.metadata = { stub: 4 };
  }
  for (let y = 2.2; y < H; y += 0.9) { // cage hoops behind the climber
    const k = y / H, z = lb.z + (lt.z - lb.z) * k;
    const pts = [new Vector3(-0.38, y, z), new Vector3(-0.38, y, z + 0.6), new Vector3(0.38, y, z + 0.6), new Vector3(0.38, y, z)];
    for (let i = 0; i < 3; i++) beam(pts[i], pts[i + 1], 0.03);
  }
  for (const x of [-0.38, 0.38]) for (const dz of [0.6]) {
    const k0 = 2.2 / H, z0 = lb.z + (lt.z - lb.z) * k0;
    beam(new Vector3(x, 2.2, z0 + dz), new Vector3(x, H, lt.z + dz), 0.03); // cage uprights
  }
}

// worn paint on steel members: the faded sand paint is tinted by the vertex colour; here, chips through to grey
// metal, rust pits with runs, long scratches along the member and fine dust specks
function steelTexture(scene) {
  const S = 128, t = new DynamicTexture("towerSteelTex", { width: S, height: S * 2 }, scene, true), c = t.getContext();
  c.fillStyle = "#ffffff"; c.fillRect(0, 0, S, S * 2);
  let seed = 11; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(${150 + r() * 40 | 0},${150 + r() * 35 | 0},${145 + r() * 30 | 0},${(0.25 + r() * 0.35).toFixed(2)})`; c.beginPath(); c.ellipse(r() * S, r() * S * 2, 1 + r() * 7, 1 + r() * 4, r() * 3, 0, 7); c.fill(); } // paint chips: bare steel
  for (let i = 0; i < 25; i++) { const x = r() * S, y = r() * S * 2, L = 6 + r() * 30; c.fillStyle = `rgba(120,62,30,${(0.35 + r() * 0.4).toFixed(2)})`; c.beginPath(); c.arc(x, y, 0.8 + r() * 2.2, 0, 7); c.fill(); const g = c.createLinearGradient(0, y, 0, y + L); g.addColorStop(0, "rgba(120,62,30,0.4)"); g.addColorStop(1, "rgba(120,62,30,0)"); c.fillStyle = g; c.fillRect(x - 0.5, y, 1 + r(), L); } // rust pits and runs
  c.lineWidth = 0.7; for (let i = 0; i < 30; i++) { const x = r() * S, y = r() * S * 2; c.strokeStyle = `rgba(${r() < 0.5 ? "90,85,78" : "235,228,210"},${(0.3 + r() * 0.4).toFixed(2)})`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 8, y + 10 + r() * 40); c.stroke(); } // scratches
  for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${r() < 0.6 ? "238,226,198" : "120,108,90"},${(0.2 + 0.4 * r()).toFixed(2)})`; c.fillRect(r() * S, r() * S * 2, 1, 1); } // grit
  t.update();
  return t;
}

// faded sand-yellow sheet steel: sun-bleached, powder caked heaviest at the bottom, rust bleeding from seams
function paintTexture(scene) {
  const S = 256, t = new DynamicTexture("towerPaint", { width: S, height: S }, scene, true), c = t.getContext();
  c.fillStyle = "#b5a27a"; c.fillRect(0, 0, S, S);
  let seed = 3; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 60; i++) { // blotchy fading
    c.fillStyle = `rgba(${200 + r() * 30 | 0},${185 + r() * 25 | 0},${150 + r() * 20 | 0},${(0.08 + r() * 0.15).toFixed(2)})`;
    c.beginPath(); c.ellipse(r() * S, r() * S, 10 + r() * 40, 6 + r() * 25, r() * 3, 0, 7); c.fill();
  }
  c.strokeStyle = "rgba(90,70,50,0.35)"; c.lineWidth = 2; // panel seams
  for (const x of [S / 3, (2 * S) / 3]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, S); c.stroke(); }
  for (let i = 0; i < 26; i++) { // rust runs from the seams and rivets
    const x = (r() < 0.6 ? (r() < 0.5 ? S / 3 : (2 * S) / 3) : r() * S) + (r() - 0.5) * 6, y = r() * S * 0.5, L = 20 + r() * 90;
    const g = c.createLinearGradient(0, y, 0, y + L);
    g.addColorStop(0, "rgba(110,60,30,0.55)"); g.addColorStop(1, "rgba(110,60,30,0)");
    c.fillStyle = g; c.fillRect(x, y, 1 + r() * 3, L);
  }
  const d = c.createLinearGradient(0, S * 0.35, 0, S); // poodra
  d.addColorStop(0, "rgba(220,205,175,0)"); d.addColorStop(1, "rgba(220,205,175,0.6)");
  c.fillStyle = d; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(230,218,190,${(0.15 + 0.35 * r()).toFixed(2)})`; c.fillRect(r() * S, r() * S, 1, 1); }
  t.update();
  return t;
}
