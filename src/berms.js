// Shape of the start compound ("magnan", Gal 2026-12-22): a rectangle of bulldozed sand berms around a
// tank laager, with one exit gap facing the way the tank looks (+Z). The berms are part of the ground:
// Terrain.heightAt adds them, so shells hit them and enemies walk over them. The tank can NOT get over these (Gal 2027-01-02, unlike every
// other bank and heap in the game, climb.js): it noses up against the foot of one and slides along it (stopAtBerm).
//
// Sizes (research): a Merkava 4 is ~9 m long with the gun, 3.7 m wide and ~2.7 m to the turret roof.
// Gal: the berms are a bit higher than the tank, so they really shield it from direct fire -> 3.3 m, and since 2027-01-02 a bit
// more, with sharper sides: no longer loose sand at its angle of repose (~35 deg) but pushed up damp and packed by the dozer, ~50 deg at the steepest.
// Inside: room for 4 tanks parked side by side (10 m apart) with room to drive and reverse, and for
// tents and a command tent: ~50 x 44 m.

export const BERM_H = 4;       // crest height, m (the tank is ~2.7 m)
export const HALF_BASE = 5.2;    // centre of the crest to the foot, m
// inner foot of the berms (the usable yard inside)
export const YARD = { x0: -30, x1: 20, z0: -14, z1: 30 };
export const GAP = 6.5;          // half-width of the exit at ground level, m
const cx0 = YARD.x0 - HALF_BASE, cx1 = YARD.x1 + HALF_BASE, cz0 = YARD.z0 - HALF_BASE, cz1 = YARD.z1 + HALF_BASE;
// crest lines (each berm is a straight pile pushed up by a dozer, rounded at its ends)
export const SEGMENTS = [
  [cx0, cz0, cx1, cz0],                 // back
  [cx1, cz0, cx1, cz1],                 // left (+X is the tank's left)
  [cx0, cz0, cx0, cz1],                 // right
  [cx1, cz1, GAP + HALF_BASE, cz1],     // front, left of the exit
  [cx0, cz1, -GAP - HALF_BASE, cz1],    // front, right of the exit
];
export const BOUNDS = { x0: cx0 - HALF_BASE - 1, x1: cx1 + HALF_BASE + 1, z0: cz0 - HALF_BASE - 1, z1: cz1 + HALF_BASE + 1 };

// ---------- the arm (Gal 2027-01-01): the berm left of the exit runs on forward and bends over to the right, across the way out, like the
// letter resh. Whoever drives out is turned gently toward the firing positions. Low enough to see over the whole way, and far enough out
// that the tank has room to turn. Not part of the safe ground: that still ends at the front berm (BOUNDS).
export const ARM_H = 2.5;        // m, along most of it
const ARM_HALF = 3.3;            // crest to foot where it is low, m
const ARM_X = GAP + HALF_BASE, ARM_Z = 76, ARM_END = -26, ARM_BEND = 17; // where it leaves the front berm, how far out it crosses, where it ends, the radius of its corner
export const ARM = [[ARM_X, cz1]];
for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; ARM.push([ARM_X - ARM_BEND + Math.cos(a) * ARM_BEND, ARM_Z - ARM_BEND + Math.sin(a) * ARM_BEND]); }
ARM.push([ARM_END, ARM_Z]);
// what is drawn as one piece: the compound and its arm
export const BERM_BOUNDS = { ...BOUNDS, z1: ARM_Z + ARM_HALF + 1 };

let on = true; // the compound is taken away for good once the dust has swallowed it (see Magnan)
export function removeBerms() { on = false; }
export function restoreBerms() { on = true; } // the practice starts over

// lumpy like a real dozer pile: the crest rises and dips, the sides bulge in and out
const lump = (u) => 0.5 * Math.sin(u * 0.21) + 0.3 * Math.sin(u * 0.53 + 1.7) + 0.2 * Math.sin(u * 1.31 + 0.4);

// the same pile everywhere: s = 0 at the foot, 1 on the crest line. Flattish top (the dozer blade), steep sides, a soft foot where loose sand has slid down
const pile = (s) => { const sm = s < 0.88 ? s / 0.88 : 1; return sm * sm * (3 - 2 * sm); };

// its pieces, measured once: the tank, the dust and the camera ask for this height hundreds of times in a picture
const ARM_PIECES = []; for (let i = 1, run = 0; i < ARM.length; i++) { const [x, z] = ARM[i - 1], dx = ARM[i][0] - x, dz = ARM[i][1] - z, L = Math.sqrt(dx * dx + dz * dz); ARM_PIECES.push({ x, z, dx, dz, L, L2: L * L, run }); run += L; }
export function armHeight(x, z) {
  if (x < ARM_END - ARM_HALF - 1 || x > ARM_X + HALF_BASE + 1 || z < cz1 || z > BERM_BOUNDS.z1) return 0;
  let near = Infinity, u = 0;
  for (let i = 0; i < ARM_PIECES.length; i++) {
    const p = ARM_PIECES[i], t = Math.max(0, Math.min(1, ((x - p.x) * p.dx + (z - p.z) * p.dz) / p.L2)), px = p.x + p.dx * t - x, pz = p.z + p.dz * t - z, d = px * px + pz * pz;
    if (d < near) { near = d; u = p.run + t * p.L; }
  }
  near = Math.sqrt(near); if (near > HALF_BASE * 1.03) return 0; // wider than the pile is anywhere
  const k = 1 - sstep(u / 16); // it comes down from the height of the front berm over its first 16 m
  const d = near / ((ARM_HALF + (HALF_BASE - ARM_HALF) * k) * (1 + 0.025 * lump(u + 50)));
  return d >= 1 ? 0 : (ARM_H + (BERM_H - ARM_H) * k) * (1 + 0.06 * lump(u + 20)) * pile(1 - d);
}

export function bermHeight(x, z) {
  if (!on || x < BOUNDS.x0 || x > BOUNDS.x1 || z < BOUNDS.z0 || z > BERM_BOUNDS.z1) return 0;
  let best = armHeight(x, z);
  if (z > BOUNDS.z1) return best;
  for (let i = 0; i < SEGMENTS.length; i++) {
    const [ax, az, bx, bz] = SEGMENTS[i];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    const px = ax + dx * t - x, pz = az + dz * t - z;
    const d = Math.sqrt(px * px + pz * pz);
    const u = t * Math.sqrt(L2) + i * 37; // metres along the berm
    const hb = HALF_BASE * (1 + 0.025 * lump(u + 11)); // (a wobbling slope made the shady side blotchy)
    if (d >= hb) continue;
    const h = BERM_H * (1 + 0.06 * lump(u)) * pile(1 - d / hb);
    if (h > best) best = h;
  }
  return best;
}

// ---------- what keeps the tank off the berms. Its tracks are felt at ten points; where the sand under one is higher than BITE it is set back
// down the slope, so the nose comes up a little, the sand gives way under it, and it slides along instead of sticking (losses.md, 2.1.2027).
const BITE = 0.85, LONG = [-3.5, -1.8, 0, 1.8, 3.5], SIDE = 1.75;
export function stopAtBerm(st, was, dt) {
  if (!on || st.pos.x < BOUNDS.x0 - 5 || st.pos.x > BOUNDS.x1 + 5 || st.pos.z < BOUNDS.z0 - 5 || st.pos.z > BERM_BOUNDS.z1 + 5) return;
  const s = Math.sin(st.heading), c = Math.cos(st.heading); let hit = false;
  for (let turn = 0; turn < 5; turn++) {
    let worst = BITE, wx = 0, wz = 0;
    for (const l of LONG) for (const w of [-SIDE, SIDE]) { const x = st.pos.x + s * l - c * w, z = st.pos.z + c * l + s * w, h = bermHeight(x, z); if (h > worst) { worst = h; wx = x; wz = z; } }
    if (worst === BITE) break;
    const e = 0.15, gx = (bermHeight(wx + e, wz) - bermHeight(wx - e, wz)) / (2 * e), gz = (bermHeight(wx, wz + e) - bermHeight(wx, wz - e)) / (2 * e), g = Math.max(0.5, Math.hypot(gx, gz)), back = Math.min(0.6, (worst - BITE) / g + 0.005);
    st.pos.x -= (gx / g) * back; st.pos.z -= (gz / g) * back; hit = true;
  }
  if (!hit) return;
  const went = ((st.pos.x - was.x) * s + (st.pos.z - was.z) * c) / Math.max(dt, 1e-4); // what is left of its way ahead
  if (Math.abs(went) < Math.abs(st.speed)) st.speed += (Math.sign(st.speed) * Math.max(0, went * Math.sign(st.speed)) - st.speed) * (1 - Math.exp(-dt * 9));
}

// inside the compound yard (plus a little margin): enemies never attack here (Gal: compounds are always safe)
export function inYard(x, z, margin = 0) {
  return on && x > YARD.x0 - margin && x < YARD.x1 + margin && z > YARD.z0 - margin && z < YARD.z1 + margin;
}
// the whole compound, berms included: enemies keep out of it
export function inCompound(x, z, margin = 0) {
  return on && x > BOUNDS.x0 - margin && x < BOUNDS.x1 + margin && z > BOUNDS.z0 - margin && z < BOUNDS.z1 + margin;
}

// ---------- firing positions (Gal 2026-12-22): to the right of the compound, in view from its exit.
// Each is a sand ramp a little wider than the tank and ~2 tanks long. The tank drives up it; at the top
// the last stretch is almost flat, so the hull levels out and the gun (Merkava: down to about -7 deg)
// can still aim a little below the horizon at the range ahead. After firing it backs down behind the mound.
// The level part is longer than the tracks, with room to spare: at 4 m the nose stayed up and the gun could not reach
// down to the targets except from one single spot (Gal 2026-12-26). park: where the tank should stand, from the back foot.
// Four in a row, about two tank-widths apart. The first one = the nearest to the compound.
export const RAMP = { len: 18, park: 12.5, top: 1.55, half: 2.9, fall: 2.6, drop: 2.6 };
export const RAMPS = [-95, -83, -71, -59].map((x) => ({ x, z: 60 })); // x of the centre line, z of the back foot (faces +Z)
export const FIRST_RAMP = RAMPS[3];
export const RAMP_BOUNDS = { x0: -95 - RAMP.half - RAMP.fall - 1, x1: -59 + RAMP.half + RAMP.fall + 1, z0: 59, z1: 60 + RAMP.len + RAMP.drop + 1 };
let rampsOn = true;
export function removeRamps() { rampsOn = false; }
const sstep = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export function rampHeight(x, z) {
  if (!rampsOn || x < RAMP_BOUNDS.x0 || x > RAMP_BOUNDS.x1 || z < RAMP_BOUNDS.z0 || z > RAMP_BOUNDS.z1) return 0;
  let best = 0;
  for (const r of RAMPS) {
    const a = z - r.z, b = Math.abs(x - r.x);
    if (a <= 0 || b > RAMP.half + RAMP.fall) continue;
    // ~9 deg up the first 9 m, nearly level for the last 9 m, then a short steep front face
    let h = a < 9 ? 1.45 * (a / 9) - 0.25 * Math.sin((Math.PI * a) / 9) * (a / 9) : 1.45 + 0.1 * Math.min(1, (a - 9) / 4);
    if (a > RAMP.len) h = RAMP.top * (1 - sstep((a - RAMP.len) / RAMP.drop));
    h *= 1 - sstep((b - RAMP.half) / RAMP.fall); // the sides slope away
    if (h > best) best = h;
  }
  return best;
}
export function restoreRamps() { rampsOn = true; } // the range is set up again (practice)

// ---------- dug-in infantry on the range (Gal 2026-12-24): the sand dug out of each position is heaped round it as a
// chest-high horseshoe, open at the back. Flat fire hits the heap; only the mortar drops in behind it.
export const DUGOUTS = [{ x: -113, z: 139 }, { x: -45, z: 143 }, { x: -131, z: 127 }, { x: -27, z: 130 }];
export const DUG = { a: 3.7, b: 2.3, h: 0.95, w: 1.5 }; // the crest line is an ellipse a x b, w = crest to foot
export const dugBounds = (d) => ({ x0: d.x - DUG.a - 3, x1: d.x + DUG.a + 3, z0: d.z - DUG.b - 3, z1: d.z + DUG.b + 3 });
export function dugoutHeight(x, z) {
  if (!rampsOn) return 0;
  for (const c of DUGOUTS) {
    const dx = x - c.x, dz = z - c.z;
    if (Math.abs(dx) > DUG.a + 2.5 || Math.abs(dz) > DUG.b + 2.5) continue;
    const e = Math.hypot(dx / DUG.a, dz / DUG.b), d = (e - 1) * (Math.hypot(dx, dz) / Math.max(0.3, e)); // about how far from the crest line
    const w = d < 0 ? DUG.w * 0.6 : DUG.w * (1 + 0.12 * lump(dx * 3 + dz)); // steeper on the inside, where the men stand
    let h = DUG.h * (1 + 0.1 * lump(dx * 2.2 + 5)) * sstep(1 - Math.abs(d) / w);
    if (dz > 0) h *= sstep((Math.abs(dx) - 0.7) / 1.3) * (1 - 0.35 * sstep(dz / DUG.b)); // the way in, at the back
    return h;
  }
  return 0;
}

// ---------- the backstop (Gal 2027-01-02): a high bank of earth across the far end of the range, its ends bent a little toward the ramps,
// that stops whatever flies past the targets. Higher than the line from the gun to the targets, low enough to leave the horizon
// and the haze over it in the picture.
export const STOP = [[-145, 173], [-134, 184], [-106, 190], [-78, 192], [-50, 190], [-24, 184], [-13, 173]], STOP_H = 6.8, STOP_HALF = 12; // crest line; m high; m from the crest to the foot
export const STOP_BOUNDS = { x0: -158, x1: 0, z0: 160, z1: 205 };
export function stopHeight(x, z) {
  if (!rampsOn || x < STOP_BOUNDS.x0 || x > STOP_BOUNDS.x1 || z < STOP_BOUNDS.z0 || z > STOP_BOUNDS.z1) return 0;
  let near = Infinity, u = 0, run = 0;
  for (let i = 1; i < STOP.length; i++) {
    const [ax, az] = STOP[i - 1], dx = STOP[i][0] - ax, dz = STOP[i][1] - az, L = Math.hypot(dx, dz), t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (L * L))), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (d < near) { near = d; u = run + t * L; } run += L;
  }
  const d = near / (STOP_HALF * (1 + 0.03 * lump(u + 23)));
  return d >= 1 ? 0 : STOP_H * (0.72 + 0.28 * sstep(Math.min(u, run - u) / 22)) * (1 + 0.09 * lump(u * 1.3 + 70)) * pile(1 - d); // lower toward its ends
}
// everything added to the bare desert (the ground height uses this)
export function extraHeight(x, z) { return Math.max(bermHeight(x, z), rampHeight(x, z), dugoutHeight(x, z), stopHeight(x, z)); }
