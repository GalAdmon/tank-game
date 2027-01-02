// Three long concrete barriers standing by turns to the one side and the other of the road to the first ambush (Gal 2027-01-02): after the two square
// blocks (range.js) and before the side charge. Driving round them slows the tank down, so קרני has time to speak, and the player comes to the charge
// slowly enough to stop and search with the sights. Not tight: a tank is hard to steer with a thumb (Gal).
import { Barriers } from "./barriers.js";
import { Shade } from "./range.js";
import { roadU } from "./ambushland.js";
import { sunDirection } from "./lighting.js";

export const ROW = { x: -192, apart: 22, off: 2.8 }; // where the first stands; m from one to the next along the road; m to the side, to the one and to the other in turn
// 22 m apart: measured with a driver who is half a second late. At 8 to 10 m/s it is easy, flat out (16) he hits one. With 27 m he went through flat out.
const AT = { x: -475, z: 51 };                       // the ambush (story.js), whose road this is
const spots = () => [0, 1, 2].map((i) => {
  const x = ROW.x - i * ROW.apart, v = AT.x - x, mid = AT.z + roadU(v) / 2, bend = Math.atan((roadU(v + 1) - roadU(v - 1)) / 4); // (half the road's own bend: with all of it, its slant here lines the three up so that one straight line passes them all)
  return { x, z: mid + (i % 2 ? -1 : 1) * ROW.off, yaw: Math.PI / 2 + bend + [0.07, -0.1, 0.05][i] };
});

// The tall walls on both sides (Bremer walls, Gal 2027-01-02), higher than the tank: they begin right after the two square blocks, lead it through the
// three barriers so that it cannot go round them over the sand, and go on a little past the last, so that it comes out straight onto the ground of the
// ambush. Standing apart like sentinels, with less between them than the tank is wide. Each lane past a barrier is about 7.5 m, twice the tank, and what
// is left on a barrier's other side is too narrow for it.
const PITCH = 4.4; // m from one wall to the next: 2.6 m clear, and the tank is 3.8 m wide
const SIDES = [[[-122.5, 43.9], [-150, 42.4], [-212, 41.9], [-236, 43.6], [-264, 46.6]], [[-122.5, 58.1], [-150, 57.6], [-190, 56.9], [-214, 56.6], [-236, 58.2], [-264, 61.2]]]; // x, z along the one side and the other
function walls() {
  const list = [];
  for (const line of SIDES) { let left = 0; for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az, L = Math.hypot(dx, dz);
    for (; left <= L; left += PITCH) { const n = list.length, t = left / L; list.push({ x: ax + dx * t, z: az + dz * t, yaw: Math.atan2(-dz, dx) + 0.06 * Math.sin(n * 2.3) }); } left -= L;
  } }
  return list;
}

// for the tank each side is one smooth wall: it slides along, and does not catch its nose on one piece after another
const rails = () => SIDES.flatMap((line) => line.slice(1).map(([bx, bz], i) => { const [ax, az] = line[i], dx = bx - ax, dz = bz - az; return { x: (ax + bx) / 2, z: (az + bz) / 2, yaw: Math.atan2(-dz, dx), half: Math.hypot(dx, dz) / 2 + 0.9 }; }));

export class Slalom {
  constructor(scene, terrain, game) {
    const shade = this.shade = new Shade(scene, sunDirection()); this.rows = [new Barriers(scene, terrain, game, spots()), new Barriers(scene, terrain, game, walls(), "wall", rails())]; this.row = this.rows[0];
    this.ready = Promise.all(this.rows.map((row) => row.ready.then(() => { if (!row.mesh || row.gone) return; row.shade = shade.add(row.mesh, () => row.mesh.getVerticesData("position"), (x, z) => terrain.heightAt(x, z)); shade.mesh.alwaysSelectAsActiveMesh = false; })));
  }
  stop(st, dt) { for (const row of this.rows) row.stop(st, dt); }
  update() { for (const row of this.rows) if (row.shade && row.settle()) this.shade.update(row.shade); }
  dispose() { for (const row of this.rows) row.dispose(); this.shade.dispose(); }
}
