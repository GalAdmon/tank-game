// Steel hedgehogs and coils of barbed wire, out on the sand on both sides of the tall walls (Gal 2027-01-02): not a fence, only enough of them to say that
// this is not the way. Strewn as if by chance, and yet together a funnel: far apart where the tank comes from, closing in on the road toward the ambush.
import { Barriers } from "./barriers.js";
import { Wire } from "./wire.js";
import { Shade } from "./range.js";
import { sunDirection } from "./lighting.js";

// x, z, which way it is turned. Each side from the wide end to the narrow one
const HOGS = [
  [-106, 9, 0.4], [-121, 21, 2.1], [-129, 15, 1.2], [-141, 27, 0.1], [-158, 31, 2.7], [-163, 24, 0.8], [-184, 33, 1.6], [-207, 34, 0.3], [-233, 38, 2.4],
  [-127, 90, 1.9], [-140, 79, 0.6], [-151, 84, 2.9], [-160, 72, 1.1], [-181, 69, 0.2], [-188, 76, 2.2], [-211, 66, 1.4], [-238, 66, 0.9],
];
const COILS = [ // x, z, turned, m long
  [-114, 15, 0.9, 4.6], [-149, 29, 0.35, 5.2], [-172, 29, 0.1, 4.2], [-219, 36, -0.25, 4.8], [-133, 85, -0.8, 5], [-170, 71, -0.3, 4.6], [-199, 67, 0.15, 5.2],
];
export class Funnel {
  constructor(scene, terrain, game, kind = "hedgehog") {
    const shade = this.shade = new Shade(scene, sunDirection()), ground = (x, z) => terrain.heightAt(x, z);
    this.hogs = new Barriers(scene, terrain, game, HOGS.map(([x, z, yaw]) => ({ x, z, yaw })), kind); this.wire = new Wire(scene, terrain, game, COILS.map(([x, z, yaw, long]) => ({ x, z, yaw, long })));
    this.wire.shade = shade.add(this.wire.mesh, () => this.wire.pos, ground); shade.mesh.alwaysSelectAsActiveMesh = false;
    this.ready = this.hogs.ready.then(() => { const h = this.hogs; if (!h.mesh || h.gone) return; h.shade = shade.add(h.mesh, () => h.mesh.getVerticesData("position"), ground); shade.mesh.alwaysSelectAsActiveMesh = false; });
  }
  stop(st, dt) { this.hogs.stop(st, dt); }
  update(st) { const h = this.hogs; if (h.shade && h.settle()) this.shade.update(h.shade); if (this.wire.update(st)) this.shade.update(this.wire.shade); }
  dispose() { this.hogs.dispose(); this.wire.dispose(); this.shade.dispose(); }
}
