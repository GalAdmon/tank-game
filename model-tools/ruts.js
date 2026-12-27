// Paints the relief of the sand that src/terrain.js uses. Run it in a desktop Chrome page (it needs the canvas blur): paintRuts() gives two
// canvases; saved as src/assets/sand-shade.webp (quality 90) and src/assets/sand-relief.webp (quality 92).
function hash(i, j, seed = 0) {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(seed, 144269);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
const smooth = (t) => t * t * (3 - 2 * t);
// tileable value noise on a 0..1 square
function tnoise(u, v, period, seed) {
  const x = u * period, z = v * period;
  const xi = Math.floor(x), zi = Math.floor(z);
  const fx = smooth(x - xi), fz = smooth(z - zi);
  const w = (k) => ((k % period) + period) % period;
  const a = hash(w(xi), w(zi), seed), b = hash(w(xi + 1), w(zi), seed), c = hash(w(xi), w(zi + 1), seed), d = hash(w(xi + 1), w(zi + 1), seed);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

const page = (S) => { const cv = document.createElement("canvas"); cv.width = cv.height = S; return { cv, getContext: () => cv.getContext("2d") }; };

const RUT_TILE = 72; // metres covered by one tile
export function paintRuts() {
  const S = 1024, px = S / RUT_TILE;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const c = cv.getContext("2d");
  c.fillStyle = "rgb(128,128,128)";
  c.fillRect(0, 0, S, S);
  let seed = 3;
  const rnd = () => hash(seed++, 77, 5);
  // each old path: two parallel ruts, 3 m apart, gently curving; drawn 9 times so the tile wraps
  const paths = [];
  for (let n = 0; n < 9; n++) {
    const x0 = rnd() * S, y0 = rnd() * S, ang = rnd() * Math.PI, len = (0.5 + rnd()) * S;
    const bend = (rnd() - 0.5) * 0.9;
    const pts = [];
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const a = ang + bend * (t - 0.5) * 2;
      const prev = pts.length ? pts[pts.length - 1] : [x0, y0, a];
      pts.push(pts.length ? [prev[0] + Math.cos(a) * len * 0.05, prev[1] + Math.sin(a) * len * 0.05, a] : [x0, y0, a]);
    }
    paths.push({ pts, age: 0.35 + rnd() * 0.65 }); // older paths are softer
  }
  const strokeAll = (width, color, blur, off) => {
    c.filter = `blur(${blur}px)`;
    c.lineCap = "round"; c.lineJoin = "round";
    for (const { pts, age } of paths) {
      c.strokeStyle = color(age); c.lineWidth = width;
      for (let ox = -S; ox <= S; ox += S) for (let oy = -S; oy <= S; oy += S) {
        for (const side of [-1, 1]) {
          c.beginPath();
          pts.forEach(([x, y, a], i) => {
            const sx = x + ox - Math.sin(a) * side * off * px, sy = y + oy + Math.cos(a) * side * off * px;
            i ? c.lineTo(sx, sy) : c.moveTo(sx, sy);
          });
          c.stroke();
        }
      }
    }
  };
  strokeAll(1.4 * px, (a) => `rgba(170,170,170,${0.5 * a})`, 0.35 * px, 1.5); // pushed-up powder (berms)
  strokeAll(0.75 * px, (a) => `rgba(70,70,70,${0.55 * a})`, 0.3 * px, 1.5);  // the troughs
  c.filter = "none";
  const data = c.getImageData(0, 0, S, S).data;
  const H = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    const lumps = tnoise(u, v, 18, 21) * 0.6 + tnoise(u, v, 60, 22) * 0.4; // soft wind-shaped lumps
    H[y * S + x] = (data[(y * S + x) * 4] - 128) / 128 + (lumps - 0.5) * 0.5;
  }
  const at = (x, y) => H[((y + S) % S) * S + ((x + S) % S)];

  const shade = page(S);
  const normal = page(S);
  const si = shade.getContext().createImageData(S, S), ni = normal.getContext().createImageData(S, S);
  const strength = 3.2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, h = at(x, y);
    // troughs are packed and a bit darker; berms a bit lighter
    const k = Math.max(0, Math.min(255, 238 + h * 42));
    si.data[i] = si.data[i + 1] = si.data[i + 2] = k; si.data[i + 3] = 255;
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const inv = 1 / Math.hypot(dx, dy, 1);
    ni.data[i] = (-dx * inv * 0.5 + 0.5) * 255; ni.data[i + 1] = (-dy * inv * 0.5 + 0.5) * 255; ni.data[i + 2] = (inv * 0.5 + 0.5) * 255; ni.data[i + 3] = 255;
  }
  shade.getContext().putImageData(si, 0, 0);
  normal.getContext().putImageData(ni, 0, 0);
  return { shade: shade.cv, normal: normal.cv };
}

