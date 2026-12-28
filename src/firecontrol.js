// The tank's fire control computer, against men (Gal 2026-12-28: "the sight is on them and I don't hit").
//
// A man at 150 m is a metre of target. One point of finger travel turns the gun by half a metre there, a shell that went by a
// hand's breadth from him did nothing, and one who ran had left the spot before the round arrived. So while the sight touches
// a man who can be seen, both the cannon and the machine gun are laid on him exactly: range, drop, and the lead if he moves.
// The real tank does this too: the gunner lases the target, a tracker holds it, and the computer lays the gun.
//
// It is a correction of about half a degree, never a turn of the turret. The red outline (foe.js) shows when it holds.
import { Vector3 } from "./babylon.js";
import { smokeBetween } from "./spider.js";

const TOUCH = 0.01;          // rad beside him that still counts as on him: a few points on a phone, seen from outside. Less in the gunner's view, by as much as that is closer
const BODY = 0.4;            // m, half his width
const G = 9.81;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// from: the cannon's muzzle, dir: where it points, speed: of the round (m/s), own: where the round itself starts (the machine gun
// sits beside the cannon) -> the direction to fire in, or null: nobody there, fire straight on
export function layOn(game, from, dir, speed, own = from) {
  const S = game?.soldiers; if (!S?.list.length) return null;
  const yaw = Math.atan2(dir.x, dir.z), rise = dir.y / Math.hypot(dir.x, dir.z), touch = TOUCH / (game.sight?.mag ?? 1);
  let best = null, least = 1; // least: how far off he is, as a share of what is allowed
  for (const u of S.list) {
    if (u.down) continue; const dx = u.x - from.x, dz = u.z - from.z, d = Math.hypot(dx, dz); if (d < 4 || d > 400) continue;
    const side = Math.abs(wrap(Math.atan2(dx, dz) - yaw)) * d; if (side > BODY + touch * d) continue;
    const drop = 0.5 * G * (d / speed) ** 2, y = from.y + rise * d - drop - u.y; // how high above his feet the round would pass him
    const top = (S.low(u) ? 1.12 : 1.7) * u.tall, over = Math.max(0, -y, y - top), off = Math.hypot(side / (BODY + touch * d), over / (touch * d));
    if (off >= least || smokeBetween(game.weapons, from, u)) continue;
    const h = reachable(game, from, u, Math.max(Math.min(y, top - 0.15), 0.45), top); if (h === null) continue;
    least = off; best = { u, h };
  }
  if (!best) return null;
  const { u, h } = best, t = Math.hypot(u.x - own.x, u.z - own.z) / speed;
  return new Vector3(u.x + (u.vx || 0) * t - own.x, u.y + h + 0.5 * G * t * t - own.y, u.z + (u.vz || 0) * t - own.z).normalize();
}

// the lowest height on him, from the one aimed at upwards, that a round reaches past the sand and the walls. null: he is all hidden
function reachable(game, from, u, h, top) {
  const site = game.site;
  for (; ; h = Math.min(top, h + 0.1)) {
    if (game.slew._clear(from, u, u.y + h, 1.5, 0.06) && (!site?.on || site.los(from.x, from.y, from.z, u.x, u.y + h, u.z))) return h;
    if (h >= top) return null;
  }
}
