// The life of a smoke screen: it closes, stands thick while it is needed, and then a breath of wind slowly takes it apart
// (Gal 2026-12-27: after its first seconds it only got in the way, and stood there for over a minute).
// A real screen closes in 2-6 s and lasts 1-3 minutes, depending on the wind (US Army FM 7-7); War Thunder keeps it 20 s.
// What the player sees and what hides the tank from the enemy both come from here, so they end together.
import { Vector3 } from "./babylon.js";

const CLOSED = 3, HOLD = 12, GONE = 30;         // s: closed, the wind starts, nothing left
const R = 14;                                   // m, how wide one cloud hides
const WIND = new Vector3(0.946, 0, 0.325);      // which way it blows, as everywhere in the game
const EASY = 0.6, GUST = 2.6, RISE = 10;        // m/s before the wind and at its height; s it takes to rise
const THIN = 9;                                 // s one puff takes to thin away once its turn comes

const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const gust = (a) => GUST * step(HOLD - 1, HOLD - 1 + RISE, a);

// a new cloud; age: s it has already been burning
export function addCloud(w, p, age = 0) { const c = { p: p.clone(), age, blown: 0, moved: 0 }; (w.smokeClouds ||= []).push(c); return c; }

export function ageClouds(w, dt) {
  if (!w.smokeClouds?.length) return;
  for (const c of w.smokeClouds) { c.age += dt; c.blown += gust(c.age) * dt; c.moved += (EASY + gust(c.age)) * dt; }
  w.smokeClouds = w.smokeClouds.filter((c) => c.age < GONE);
}

// how far a cloud hides whoever is behind it (k: a hand grenade makes less of it than the tank's launchers), and where it is now
export function smokeSize(c) {
  const a = c.age;
  return { r: (c.k || 1) * (a < CLOSED ? R * a / CLOSED : R * (1 - step(HOLD + 3, GONE - 2, a))), x: c.p.x + WIND.x * c.moved, z: c.p.z + WIND.z * c.moved };
}

// the puffs of a cloud: carried off by the wind, the side it blows from first, each in its own time, so gaps open instead of
// the whole cloud fading at once. A puff that is gone is taken away, so nothing unseen is drawn.
export function blowAway(ps, c) {
  const update = ps.updateFunction; let last = c.blown; // the puffs do not move in every frame (thrift.js)
  ps.updateFunction = (list) => {
    update(list); const v = c.blown - last; last = c.blown; if (c.age < HOLD - 1) return;
    for (const q of list) {
      const own = (q.id * 0.618) % 1, k = v * (0.6 + 0.8 * own), p = q.position;
      p.x += WIND.x * k; p.z += WIND.z * k; p.y += k * 0.12;
      const along = ((p.x - c.p.x) * WIND.x + (p.z - c.p.z) * WIND.z - c.moved) / 18, from = HOLD + 4 + (own - 0.5) * 8 + Math.max(-1, Math.min(1, along));
      const left = 1 - step(from, from + THIN, c.age); q.color.a *= left; q.size *= 1.25 - 0.25 * left; // spreads as it thins
      if (left <= 0 || c.age >= GONE) q.age = q.lifeTime;
    }
  };
}
