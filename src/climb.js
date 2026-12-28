// How the tank goes over banks and heaps of sand (Gal 2026-12-28: it must climb nearly anything that is not close to upright).
//
// In reality: a Merkava is given a 70% slope (35 deg) straight up and 38% (21 deg) sideways. The banks here are up to ~39 deg, but only
// for two or three metres, and the tracks are longer than that: they bridge the steep part, and the hull itself never leans more
// than about 30 deg. So it does get over them, slowly, nose to the sky, tips over the crest and comes down the other side.

// Where the ground is felt along a track, from the middle: [metres ahead, how far the track is off the ground there]. The ends curve up to the sprocket and the idler.
const FEEL = [[-3.5, 0.55], [-2.4, 0], [-1.4, 0], [-0.45, 0], [0.45, 0], [1.4, 0], [2.4, 0], [3.5, 0.55]], N = FEEL.length;
const HALF = 1.5, SQUASH = 0.35, GIVE = 0.16; // m between the middle and a track; how much of an uneven spot the springs and the sand take up, and at most how many m
const hs = new Float64Array(N), rest = { y: 0, pitch: 0, roll: 0 };

// A track is stiff from end to end: it lies on the two highest points on either side of the tank's middle, it does not sink into a crest.
function lay(heightAt, x, z, s, c) {
  let mean = 0, y = -Infinity, slope = 0;
  for (let i = 0; i < N; i++) { const [f, up] = FEEL[i]; hs[i] = heightAt(x + s * f, z + c * f) - up; if (!up) mean += hs[i] / (N - 2); }
  for (let a = 0; a < N / 2; a++) for (let b = N / 2; b < N; b++) {
    const k = (hs[b] - hs[a]) / (FEEL[b][0] - FEEL[a][0]), at = hs[a] - k * FEEL[a][0];
    if (at > y) { y = at; slope = k; }
  }
  lay.slope = slope;
  return y - Math.min(GIVE, Math.max(0, y - mean) * SQUASH);
}
export function restOn(heightAt, x, z, heading) {
  const s = Math.sin(heading), c = Math.cos(heading); // the tank's right is (-c, s)
  const r = lay(heightAt, x - c * HALF, z + s * HALF, s, c), sr = lay.slope, l = lay(heightAt, x + c * HALF, z - s * HALF, s, c), sl = lay.slope;
  rest.y = (r + l) / 2; rest.pitch = -Math.atan((sr + sl) / 2); rest.roll = Math.atan2(l - r, HALF * 2);
  return rest;
}

// how much of its top speed is left on a climb: all of it up to 4 deg, two thirds at 10, under a third at 30 (up: the hull's angle, rad)
export const uphill = (up) => 1 / (1 + 5.5 * Math.max(0, Math.sin(up) - 0.07));
// leaning sideways further than the tracks can hold in loose sand, it slides down: m/s to its right
export const sideslip = (roll) => Math.sign(roll) * Math.max(0, Math.abs(roll) - 0.37) * 9;
