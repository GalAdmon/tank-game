// Objective markers (Gal, 2026-12-21): a flat hexagon drawn over the world with a Hebrew letter or an icon in it.
// Look (Gal, 2026-12-27): outline and icon in the green of the gun sight, glowing, as if projected onto the view like a
// head-up display and not standing in the world. This replaced the golden border and pink fill. They mark places on the
// horizon the player should head for. A marker that is off to the side or behind stays pinned to the
// screen edge on that side, so the player always knows which way to turn.
//   __game.markers.add("א", x, z)   ->  id      __game.markers.remove(id)
// It is an overlay, not a thing in the world: always the same size. It hides while the tank is inside the
// objective's area (radius, default 80 m: by then the objective itself is big enough to see on a phone) and shows again if the tank leaves; remove() ends it for good.
import { Vector3, Matrix } from "./babylon.js";
import { ICONS } from "./icons.js";
import { canvasSize } from "./canvassize.js";

const GREEN = "#7dff9a"; // the gun sight's green
const W = 46, H = 40, EDGE = 30;

export class Markers {
  constructor(scene, camera, engine, canvas, terrain) {
    Object.assign(this, { scene, camera, engine, canvas, terrain });
    this.list = new Map(); this.next = 1;
    const st = document.createElement("style");
    st.textContent = `.objMark { position: fixed; left: 0; top: 0; width: ${W}px; height: ${H}px; margin: ${-H / 2}px 0 0 ${-W / 2}px;
      pointer-events: none; z-index: 4; will-change: transform; color: ${GREEN}; filter: var(--hudGlow); }
      body.lobby .objMark { display: none; }`;
    document.head.appendChild(st);
  }

  // icon: a weapon's icon (icons.js) in place of the letter: "hit this one with that"
  add(letter, x, z, radius = 80, icon = null, lift = 0) {
    const el = document.createElement("div");
    el.className = "objMark";
    // flat hexagon: points left and right, like the reference
    el.innerHTML = `<svg viewBox="0 0 46 40" width="${W}" height="${H}"><polygon points="12,2 34,2 44,20 34,38 12,38 2,20"
      fill="none" stroke="${GREEN}" stroke-width="2" stroke-linejoin="round"/>
      <text x="23" y="21" text-anchor="middle" dominant-baseline="central" fill="${GREEN}"
      style="font: 700 24px 'Handjet', system-ui, sans-serif"></text></svg>`;
    if (icon) el.insertAdjacentHTML("beforeend", `<span style="position:absolute;left:10px;top:7px;width:26px;height:26px">${ICONS[icon]}</span>`);
    const t = el.querySelector("text");
    t.textContent = letter;
    document.body.appendChild(el);
    // centre the letter's ink (not its text box) in the hexagon, once the font is in (Gal: letter must sit in the middle)
    const centre = () => {
      const c = document.createElement("canvas").getContext("2d");
      c.font = "700 24px 'Handjet', system-ui, sans-serif";
      const m = c.measureText(letter);
      t.setAttribute("dominant-baseline", "alphabetic");
      t.setAttribute("y", (20 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2).toFixed(2));
      t.setAttribute("x", (23 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2 + m.width / 2).toFixed(2));
    };
    centre(); document.fonts?.ready.then(centre);
    const id = this.next++;
    this.list.set(id, { el, radius, lift, hidden: false, pos: new Vector3(x, this.terrain.heightAt(x, z) + 3, z) });
    return id;
  }

  // the thing it marks is still coming down from the sky (true) or has landed (false)
  falling(id, on) { const m = this.list.get(id); if (m) m.falling = on; }

  remove(id) { const m = this.list.get(id); if (m) { m.el.remove(); this.list.delete(id); } }

  update(tankPos) {
    if (!this.list.size) return;
    for (const m of this.list.values()) { // inside the objective's area: hide it; it comes back if you drive away again
      const inside = tankPos && Math.hypot(m.pos.x - tankPos.x, m.pos.z - tankPos.z) < m.radius;
      if (inside !== m.hidden) { m.hidden = inside; m.el.style.display = inside ? "none" : ""; }
    }
    const cam = this.camera, rw = this.engine.getRenderWidth(), rh = this.engine.getRenderHeight();
    const { w: vw, h: vh } = canvasSize(this.canvas), k = vw / rw;
    const vp = cam.viewport.toGlobal(rw, rh), tm = cam.getTransformationMatrix();
    const fwd = this._fwd || (this._fwd = new Vector3()); cam.getTarget().subtractToRef(cam.position, fwd); // works in this right-handed scene
    for (const m of this.list.values()) {
      if (m.hidden) continue;
      const to = m.pos.subtract(cam.position);
      const ahead = Vector3.Dot(to, fwd) > 0;
      // Gal: the marker sits in the sky just above the horizon line over the objective, never on the ground.
      // The horizon in that direction = a point very far away along the flat bearing, at eye height.
      const flat = this._flat || (this._flat = new Vector3());
      flat.set(to.x, 0, to.z).normalize().scaleInPlace(5000).addInPlace(cam.position);
      const sp = Vector3.Project(flat, Matrix.IdentityReadOnly, tm, vp); // project even when behind: mirrored there, so the side flips
      let x = sp.x * k, y = sp.y * k - H / 2 - 10; // its bottom just clears the horizon
      if (!ahead || x < EDGE || x > vw - EDGE) { // off to a side or behind: pin to the edge you should turn toward
        const right = ahead ? x > vw / 2 : x < vw / 2;
        x = right ? vw - 80 : EDGE; // right side: sits above the fire-button column instead of on it
        if (!ahead) { // behind: the mirrored picture gives no height, so use the horizon straight ahead
          flat.set(fwd.x, 0, fwd.z).normalize().scaleInPlace(5000).addInPlace(cam.position);
          y = Vector3.Project(flat, Matrix.IdentityReadOnly, tm, vp).y * k - H / 2 - 10;
        }
      } else if (m.falling) { // still coming down in plain sight: don't cover it, only point to it when it is off screen
        if (!m.off) { m.off = true; m.el.style.visibility = "hidden"; }
        continue;
      }
      if (m.off) { m.off = false; m.el.style.visibility = ""; }
      y = Math.min(Math.max(y, EDGE + 20 + m.lift), vh - EDGE - 60);
      y -= m.lift; // over a target standing on the horizon: leave it in plain sight
      // never on top of the phone's fire buttons: over that column it rises to sit just above it
      const now = performance.now();
      if (!this.btnRect || now - this.btnT > 1000) { this.btnT = now; const b = document.getElementById("btns"); this.btnRect = b ? b.getBoundingClientRect() : null; const q = document.getElementById("miniMap"); this.mapRect = q && q.style.visibility === "visible" ? q.getBoundingClientRect() : null; }
      const br = this.btnRect;
      const mr = this.mapRect; // nor on the map, where it would look like something on it: it drops to just below
      if (mr && mr.width && x + W / 2 > mr.left && x - W / 2 < mr.right && y - H / 2 < mr.bottom) y = mr.bottom + H / 2 + 6;
      if (br && br.width && x + W / 2 > br.left - 6 && x - W / 2 < br.right + 6 && y + H / 2 > br.top - 6) y = br.top - H / 2 - 10;
      if (Math.abs(x - (m.x ?? -1e9)) + Math.abs(y - (m.y ?? -1e9)) < 0.5) continue; // unchanged: no page work
      m.x = x; m.y = y;
      m.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }
}
