// CREDITS AND ATTRIBUTION — the one place that records everything the game uses that someone else made.
// The in-game Credits page is drawn from this list. Add an entry here THE MOMENT a new outside asset,
// library or effect goes into the game, with its licence and why it needs credit. It is very hard to
// work out afterwards where a file came from.
//
// Why credit is needed at all:
//  - CC BY (Creative Commons Attribution) lets anyone use and change a work, free, on one condition:
//    name the author, link the licence, say where it came from, and say if it was changed.
//  - Apache 2.0 and MIT (open-source code licences) let anyone use the code, on condition that
//    its copyright notice and licence text travel with it when the game is handed out.
// Things the game makes itself (most sound, the sand, the dust, the sky) need no credit.

export const CREDITS = [
  {
    what: "Merkava Mk.4M 3D model",
    by: "Jeyhun1985",
    source: "https://sketchfab.com/3d-models/merkava-mk4m-ea822e5723ce49148bcf2d2ea60936f2",
    license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    why: "CC BY: the author must be named, with links to the model and the licence, and changes must be stated.",
    changes: "Compressed; wheels, tracks and turret split so they move; repainted Sinai grey with dust; added chains, mud flaps with markings, chevron, tow cables and tied antennas.",
  },
  {
    what: "Driving tank engine sound",
    by: "freesound_community, via Pixabay",
    source: "https://pixabay.com/sound-effects/ (driving tank engine, #88503)",
    license: "Pixabay Content License", licenseUrl: "https://pixabay.com/service/license-summary/",
    why: "The Pixabay licence doesn't require credit, but we give it anyway (Gal's choice, and good practice).",
    changes: "Volume evened out; end blended into start so it loops; sped up and slowed down with the engine rpm and mixed with the engine sound made in code.",
  },
  {
    what: "Tank track rattling sound",
    by: "u_3rdmeaw7un, via Pixabay",
    source: "https://pixabay.com/sound-effects/ (tank track ratteling, #197409)",
    license: "Pixabay Content License", licenseUrl: "https://pixabay.com/service/license-summary/",
    why: "The Pixabay licence doesn't require credit, but we give it anyway (Gal's choice, and good practice).",
    changes: "Cut to an even 2.3 s stretch; volume evened out; end blended into start so it loops; speed follows the tracks.",
  },
  {
    what: "Tank turret rotate sound",
    by: "freesound_community, via Pixabay",
    source: "https://pixabay.com/sound-effects/ (tank turret rotate, #14879)",
    license: "Pixabay Content License", licenseUrl: "https://pixabay.com/service/license-summary/",
    why: "The Pixabay licence doesn't require credit, but we give it anyway (Gal's choice, and good practice).",
    changes: "Silence trimmed; volume evened out; loops while the turret turns, faster when it turns faster.",
  },
  {
    what: "Babylon.js 3D engine and model loader",
    by: "Babylon.js contributors (Microsoft)",
    source: "https://github.com/BabylonJS/Babylon.js",
    license: "Apache 2.0", licenseUrl: "https://www.apache.org/licenses/LICENSE-2.0",
    why: "Apache 2.0: the game ships the engine's code, so its copyright and licence must be shown.",
  },
  {
    what: "Draco model decoder",
    by: "Google",
    source: "https://github.com/google/draco",
    license: "Apache 2.0", licenseUrl: "https://www.apache.org/licenses/LICENSE-2.0",
    why: "Apache 2.0: shipped with the game to unpack the compressed tank model (licence file in /draco).",
  },
  {
    what: "Smoke, flash and flare effect textures",
    by: "Babylon.js contributors",
    source: "https://github.com/BabylonJS/Assets (particles/textures/explosion)",
    license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    why: "CC BY: used for cannon smoke, dust and flashes; the authors must be named.",
    changes: "Used unchanged.",
  },
  {
    what: "Button icons (cannon shell, bullet, smoke, tilt, re-centre)",
    by: "Lorc, Delapouite and contributors, game-icons.net",
    source: "https://game-icons.net (via the npm package @iconify-json/game-icons)",
    license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0/",
    why: "CC BY: the icon authors must be named.",
    changes: "Recoloured; the machine-gun icon is one round cropped from \"heavy bullets\".",
  },
  {
    what: "Vite build tool",
    by: "Evan You and Vite contributors",
    source: "https://github.com/vitejs/vite",
    license: "MIT", licenseUrl: "https://opensource.org/license/mit",
    why: "MIT: a small piece of its loading code ends up in the game, so its notice is kept.",
  },
];

// Research and inspiration (no licence needs this, kept so we remember where looks came from):
// Merkava photos and specs, Shizafon base photos, Gal's screenshots of mobile tank games. See the project journal.
