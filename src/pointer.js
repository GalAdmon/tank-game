// The green arrow (Gal 2026-12-25): "this one". Drawn over the world in the green of the gun sight, its tip just above one
// particular thing: a firing ramp, then the target to shoot at. When that thing is out of the picture the arrow waits at
// the edge of the screen and points the way to turn. One arrow, one thing at a time.
import { Vector3 } from "@babylonjs/core";

export class Pointer {
  constructor(camera, toScreen) {
    this.camera = camera; this.toScreen = toScreen; this.at = null; this.t = 0; this.lift = 0;
    const el = this.el = document.createElement("div"); el.id = "pointer";
    // the dark line under the green one keeps it readable against pale sand and dust
    const d = "M13 3H27V25H37L20 45L3 25H13Z";
    el.innerHTML = `<svg viewBox="0 0 40 48"><path class="under" d="${d}"/><path d="${d}"/></svg>`;
    document.body.appendChild(el);
  }
  // at: a function giving the point (Vector3) the tip should touch, or null to put the arrow away
  aim(at) { this.at = at; if (!at) this.el.classList.remove("on"); }
  update(dt) {
    if (!this.at) return;
    this.t += dt;
    const p = this.at(), cam = this.camera, s = this.toScreen(p), vw = innerWidth, vh = innerHeight;
    const btns = document.body.classList.contains("touch") ? 190 : 40; // clear of the fire buttons
    const bob = 5 + 5 * Math.sin(this.t * 5);
    let x, y, turn = 0;
    if (s && s.x > 30 && s.x < vw - 30 && s.y > 0) { 
      // once the gun sight is on it, the arrow rises out of the way: the target and the sight stay in plain view
      this.lift += ((Math.abs(s.x - vw / 2) < 75 ? 38 : 0) - this.lift) * (1 - Math.exp(-dt * 7));
      x = s.x; y = Math.max(62, Math.min(vh - 20, s.y - this.lift)) - bob;
    }
    else {
      const f = cam.getForwardRay(1).direction, to = p.subtract(cam.position), right = to.z * f.x - to.x * f.z > 0; // the player's right (right-handed scene)
      x = right ? vw - btns + bob : 30 - bob; y = vh * 0.4; turn = right ? -90 : 90;
    }
    this.el.classList.add("on");
    this.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn}deg)`;
  }
}
export const above = (x, y, z) => { const p = new Vector3(x, y, z); return () => p; };
