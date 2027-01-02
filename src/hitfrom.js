// Where a hit came from (Gal 2026-12-27): a small red crescent beside the tank, on the side the fire came from. Like the green
// chevrons it is a projection on the scene and not a thing in it: see-through, with a glow, no dust film and no shadow.
//
// Seen in other games: shooters and tank games put a curved red mark around the middle of the screen, up = ahead. Marks that are
// objects in the world are hard to read (J. Stephenson's review of damage indicators), so this one lies flat round the tank,
// turned to the true direction. The ring it sits on is stretched away from the camera, where the tank would hide it, and
// raised a little near the camera, where it would slip under the bottom of the screen.
// In the gunner's view, and when aiming so high that the tank is out of the picture, there is no tank to put it beside: there it is drawn round the sight, up = where the gun looks.
import { Constants, Effect, Mesh, ShaderMaterial, VertexBuffer, VertexData } from "./babylon.js";

const LIGHT = 0.7;                       // size of the mark for rifle fire, which rings off the armour (1 = a solid hit)
const MARKS = 4, COLS = 29, ROWS = 6;     // at most this many at once, and the grid of each, enough to lie on the bumps
const HOLD = 1.7, FADE = 0.9, POP = 0.14; // s
const SAME = 0.45;                        // rad: another hit from about the same side renews the mark instead of adding one
const RISE = 2.7;                         // m: how far the ring is raised on the side of the camera
const WIDE = 4.4;                         // m: no further out to the side than this, or it slips under the buttons on a phone
const LOW = -0.76;                        // when that side is lower than this on the screen (-1 = bottom), the tank is out of the picture
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

Effect.ShadersStore.hitFromVertexShader = `
precision highp float;
attribute vec3 position;
attribute vec3 mark; // along -1..1 between the tips, 0..1 from the inner edge to the outer, strength
uniform mat4 viewProjection;
varying vec3 vMark;
void main() { vMark = mark; gl_Position = viewProjection * vec4(position, 1.0); }`;
Effect.ShadersStore.hitFromFragmentShader = `
#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec3 vMark;
void main() {
  float d = min(1.0 - vMark.y, vMark.y - vMark.x * vMark.x);  // inside the crescent: above 0
  float w = max(fwidth(d), 0.001);
  float fill = smoothstep(-w * 0.5, w * 0.5, d), line = fill * (1.0 - smoothstep(w * 1.2, w * 2.2, d));
  float glow = exp(min(d, 0.0) * 7.0) * (1.0 - fill) * 0.34 * smoothstep(1.3, 1.0, abs(vMark.x)) * smoothstep(-0.5, -0.2, vMark.y) * smoothstep(1.5, 1.2, vMark.y);
  float a = (fill * 0.42 + line * 0.4 + glow) * vMark.z;
  if (a < 0.004) discard;
  gl_FragColor = vec4(1.0, 0.416, 0.239, a);                  // the red of the Trophy alert, as see-through as its fill
}`;

export class HitFrom {
  constructor(scene, terrain) {
    this.terrain = terrain; this.warm = 1;
    this.marks = Array.from({ length: MARKS }, () => ({ a: 0, t: 99, size: 1 }));
    const V = MARKS * COLS * ROWS; this.pos = new Float32Array(V * 3); this.mark = new Float32Array(V * 3);
    const idx = [];
    for (let m = 0; m < MARKS; m++) for (let c = 0; c < COLS - 1; c++) for (let r = 0; r < ROWS - 1; r++) { const i = (m * COLS + c) * ROWS + r; idx.push(i, i + 1, i + ROWS, i + 1, i + ROWS + 1, i + ROWS); }
    const mesh = this.mesh = new Mesh("hitFrom", scene), vd = new VertexData();
    vd.positions = this.pos; vd.indices = idx; vd.applyToMesh(mesh, true); mesh.setVerticesData("mark", this.mark, true, 3);
    const mat = new ShaderMaterial("hitFrom", scene, "hitFrom", { attributes: ["position", "mark"], uniforms: ["viewProjection"], needAlphaBlending: true });
    mat.backFaceCulling = false; mat.disableDepthWrite = true; mat.alphaMode = Constants.ALPHA_COMBINE;
    mat.depthFunction = Constants.ALWAYS; // a hit raises smoke and dust, and the enemy may be behind a wall: the mark shows over all of it
    mesh.material = mat; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.renderingGroupId = 2; // after the smoke
    const svg = document.createElement("div"); svg.id = "hitFrom";
    svg.innerHTML = `<svg viewBox="-100 -100 200 200">${'<path d="M-43 -78A89 89 0 0 1 43 -78A170 170 0 0 0 -43 -78Z"/>'.repeat(MARKS)}</svg>`;
    document.body.appendChild(svg); this.paths = [...svg.querySelectorAll("path")];
  }

  // x, z: from the tank towards where it came from. lost: strength it cost the tank; a heavier hit makes a slightly bigger mark
  show(x, z, lost = 0) {
    if (!x && !z || this.off) return;
    const a = Math.atan2(x, z), size = 0.85 + 0.3 * Math.min(1, lost / 25);
    const near = this.marks.find((m) => m.t < HOLD + FADE && Math.abs(wrap(m.a - a)) < SAME), m = near || this.marks.reduce((p, q) => (q.t > p.t ? q : p));
    m.a = a; m.t = near ? Math.min(m.t, POP) : 0; m.size = near ? Math.max(size, near.size) : size; // one already up stays up, without a blink
  }
  // rifle fire (Gal 2026-12-29): the same mark, smaller. Round after round keeps it up, and it never takes the place of a
  // heavier hit still showing
  graze(x, z) {
    if (this.off) return;
    const a = Math.atan2(x, z), up = (m) => m.t < HOLD + FADE, near = this.marks.find((m) => up(m) && Math.abs(wrap(m.a - a)) < SAME);
    if (near) {
      if (near.size > LIGHT) { if (near.t < HOLD) return; near.size = LIGHT; }
      near.a = wrap(near.a + wrap(a - near.a) * 0.5); near.t = Math.min(near.t, POP); return;
    }
    const m = this.marks.reduce((p, q) => (q.t > p.t ? q : p)); if (up(m) && m.size > LIGHT) return;
    m.a = a; m.t = 0; m.size = LIGHT;
  }
  get off() { return !!window.__game?.rpgLesson?.on; } // none in a picture that is not the player's own (Gal 2.1.2027)
  clear() { for (const m of this.marks) m.t = 99; }

  // yaw: where the camera looks. inside: the gunner's view
  update(dt, state, yaw, inside, camera) {
    if (!inside) { // aiming high tips the tank out of the picture: then round the sight as well
      const e = camera.getTransformationMatrix().m, x = state.pos.x - Math.sin(yaw) * 4, y = state.y + RISE, z = state.pos.z - Math.cos(yaw) * 4;
      inside = (x * e[1] + y * e[5] + z * e[9] + e[13]) / (x * e[3] + y * e[7] + z * e[11] + e[15]) < LOW;
    }
    let any = false;
    this.marks.forEach((m, n) => {
      m.t += dt;
      const level = m.t > HOLD + FADE ? 0 : Math.min(1, m.t / POP) * Math.min(1, (HOLD + FADE - m.t) / FADE);
      const el = this.paths[n], o = inside ? level.toFixed(2) : "0";
      if (el.o !== o) el.style.opacity = el.o = o;
      if (inside && level) el.setAttribute("transform", `rotate(${(wrap(yaw - m.a) * 180 / Math.PI).toFixed(1)}) scale(${m.size.toFixed(2)} 1)`);
      const world = inside ? 0 : level; if (world) any = true;
      if (!world && m.drawn === 0) return; m.drawn = world;
      // its middle on the ring, and how long, deep and thick it is there: about the same on the screen all the way round
      const ahead = Math.cos(m.a - yaw), far = Math.max(0, ahead) ** 2, close = Math.max(0, -ahead) ** 2, s = Math.sin(m.a), k = Math.cos(m.a);
      const R = Math.min(4.7 + 12 * far - 0.7 * close, WIDE / Math.max(0.01, Math.abs(Math.sin(m.a - yaw)))) * (1 + 0.25 * (1 - Math.min(1, m.t / POP)) ** 2); // lands from a little further out
      const long = (1.75 + 1.3 * far) * m.size, deep = (1 + 2.4 * far + 0.2 * close) * m.size;
      for (let c = 0; c < COLS; c++) {
        const u = (c / (COLS - 1) * 2 - 1) * 1.3, l = u * long;
        for (let r = 0; r < ROWS; r++) {
          const v = r / (ROWS - 1) * 2 - 0.5, i = ((n * COLS + c) * ROWS + r) * 3, d = R - (0.85 * u * u + 0.62 * (1 - v)) * deep, x = state.pos.x + s * d + k * l, z = state.pos.z + k * d - s * l;
          this.pos[i] = x; this.pos[i + 1] = this.terrain.heightAt(x, z) + 0.07 + RISE * Math.min(1, Math.max(0, 0.9 - ahead) / 1.4); this.pos[i + 2] = z;
          this.mark[i] = u; this.mark[i + 1] = v; this.mark[i + 2] = world;
        }
      }
    });
    if (this.warm > 0) { this.warm -= dt; any = true; } // drawn invisibly for the first moments, so the first hit causes no hitch
    this.mesh.setEnabled(any);
    if (!any) return;
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.pos); this.mesh.updateVerticesData("mark", this.mark);
  }
}
