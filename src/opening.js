// The opening scene (Gal 1.1.2027, the first trial of scenes inside the game): the tank stands dusty and dead in its compound. Low beside
// the tracks, the engine turns over and catches: the hull shudders, powder runs off it, the gun comes up. Then the camera rises round to its
// place behind the tank while קודקוד calls, and his words are already the player's first task.
// No smoke from the engine: Gal had it taken out of the game (29.12.2026). The powder that shakes loose does its work here.
const START = 2.2;             // s: the starter motor. In the recording the engine catches 1.7 s later
const CATCH = START + 1.7;

// does: what the scene can do with the tank (main.js). { engine, catch, gun, antennas, call }
export const opening = (does) => ({
  end: 11.4,
  keys: [
    { t: -0.7, a: 16, r: 9.4, h: 0.55, look: [-0.5, 1.35, 2.6], fov: 0.62 },  // in front, low in the sand, the gun hanging over it
    { t: 2.4, a: 37, r: 7.2, h: 0.6, look: [-1.1, 1.1, 2.2], fov: 0.6 },      // closing in on the front of the track
    { t: 4.6, a: 60, r: 6.1, h: 0.95, look: [-1.2, 1.15, 1.2], fov: 0.66 },   // it wakes up
    { t: 7.0, a: 104, r: 8.4, h: 2.3, look: [-0.4, 1.6, 0.4], fov: 0.74 },    // along the side, rising
  ],
  events: [
    [START, does.engine],
    [CATCH, does.catch],
    [CATCH + 0.9, does.gun],
    [CATCH + 1.1, does.antennas],
    [7.5, does.call],
  ],
});
