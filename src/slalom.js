// Three long concrete barriers standing by turns to the one side and the other of the road to the first ambush (Gal 2027-01-02): after the two square
// blocks (range.js) and before the side charge. Driving round them slows the tank down, so קרני has time to speak, and the player comes to the charge
// slowly enough to stop and search with the sights. Not tight: a tank is hard to steer with a thumb (Gal).
import { Barriers } from "./barriers.js";
import { Shade } from "./range.js";
import { land, roadU } from "./ambushland.js";
import { sunDirection } from "./lighting.js";

export const ROW = { x: -192, apart: 22, off: 2.8 }; // where the first stands; m from one to the next along the road; m to the side, to the one and to the other in turn
// 22 m apart: measured with a driver who is half a second late. At 8 to 10 m/s it is easy, flat out (16) he hits one. With 27 m he went through flat out.
const AT = { x: -475, z: 51 };                       // the ambush (story.js), whose road this is
const WORN = [0.03, 0.16, 0.13];                      // m: the road is worn into the sand only once the ambush is set up. Each stands deeper from the start by what the road takes from under it, or it would hang in the air
const spots = () => [0, 1, 2].map((i) => {
  const x = ROW.x - i * ROW.apart, v = AT.x - x, mid = AT.z + roadU(v) / 2, bend = Math.atan((roadU(v + 1) - roadU(v - 1)) / 4); // (half the road's own bend: with all of it, its slant here lines the three up so that one straight line passes them all)
  return { x, z: mid + (i % 2 ? -1 : 1) * ROW.off, yaw: Math.PI / 2 + bend + [0.07, -0.1, 0.05][i], sink: WORN[i] };
});

export class Slalom {
  constructor(scene, terrain, game) {
    const row = this.row = new Barriers(scene, terrain, game, spots()), shade = this.shade = new Shade(scene, sunDirection());
    this.ready = row.ready.then(() => { const m = row.mesh; if (!m || row.gone) return; const p = m.getVerticesData("position"); this.item = shade.add(m, () => p, (x, z) => terrain.heightAt(x, z)); shade.mesh.alwaysSelectAsActiveMesh = false; });
  }
  update() { if (this.item && this.on !== land.on) { this.on = land.on; this.shade.update(this.item); } } // the road has changed the ground under its shadow
  dispose() { this.row.dispose(); this.shade.dispose(); }
}
