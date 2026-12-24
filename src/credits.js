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
    what: "Heavy chain rattle (chains hanging on the turret)",
    by: "lepainmaudit, via Freesound",
    source: "https://freesound.org/s/791907/",
    license: "CC0 1.0 (public domain)", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    why: "CC0 doesn't require credit, but we give it anyway (good practice).",
    changes: "Trimmed, low rumble cut, volume evened out; short random pieces play quietly only while the chains swing.",
  },
  {
    what: "Bending metal (guard tower collapsing)",
    by: "NachtmahrTV, via Freesound",
    source: "https://freesound.org/s/556714/",
    license: "CC0 1.0 (public domain)", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    why: "CC0 doesn't require credit, but we give it anyway (good practice).",
    changes: "Silence trimmed, faded out, made mono and volume evened out; plays once when the tower's legs snap.",
  },
  {
    what: "Sand walk (small things hitting the sand)",
    by: "freesound_community, via Pixabay",
    source: "https://pixabay.com/sound-effects/ (sand walk, #106366)",
    license: "Pixabay Content License", licenseUrl: "https://pixabay.com/service/license-summary/",
    why: "The Pixabay licence doesn't require credit, but we give it anyway (Gal's choice, and good practice).",
    changes: "Made mono, volume evened out; single short steps play when the tent is crushed, poles or the tower land, and machine-gun rounds hit the sand.",
  },
  {
    what: "Bullet metal impact (machine-gun rounds hitting a range target)",
    by: "dragon-studio, via Pixabay",
    source: "https://pixabay.com/sound-effects/ (bullet metal impact, #653001)",
    license: "Pixabay Content License", licenseUrl: "https://pixabay.com/service/license-summary/",
    why: "The Pixabay licence doesn't require credit, but we give it anyway (Gal's choice, and good practice).",
    changes: "Trimmed to one hit, faded out, made mono, volume evened out; plays quietly, lower with distance.",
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
    what: "Spider attack sound",
    by: "Yodguard, via Pixabay",
    source: "https://pixabay.com/sound-effects/ (spider attack 1, #482542)",
    license: "Pixabay Content License", licenseUrl: "https://pixabay.com/service/license-summary/",
    why: "The Pixabay licence doesn't require credit, but we give it anyway (Gal's choice, and good practice).",
    changes: "Made mono; played when the camel spider rears up to attack, quieter and lower for its pauses, higher when hit, slower when it dies; muffled with distance.",
  },
  {
    what: "Spider death sound (giant insect death 3)",
    by: "Yodguard, via Pixabay",
    source: "https://pixabay.com/sound-effects/ (giant insect death 3, #580990)",
    license: "Pixabay Content License", licenseUrl: "https://pixabay.com/service/license-summary/",
    why: "The Pixabay licence doesn't require credit, but we give it anyway (Gal's choice, and good practice).",
    changes: "Made mono; played when the camel spider dies; muffled with distance.",
  },
  {
    what: "Spider hit sound (giant insect monster)",
    by: "Yodguard, via Pixabay",
    source: "https://pixabay.com/sound-effects/ (giant insect monster, #580962)",
    license: "Pixabay Content License", licenseUrl: "https://pixabay.com/service/license-summary/",
    why: "The Pixabay licence doesn't require credit, but we give it anyway (Gal's choice, and good practice).",
    changes: "Made mono; played when a cannon shell hits the camel spider; muffled with distance.",
  },
  {
    what: "Spider striking the tank (swing whoosh metal hit 10)",
    by: "floraphonic, via Pixabay",
    source: "https://pixabay.com/sound-effects/ (swing whoosh metal hit 10, #234626)",
    license: "Pixabay Content License", licenseUrl: "https://pixabay.com/service/license-summary/",
    why: "The Pixabay licence doesn't require credit, but we give it anyway (Gal's choice, and good practice).",
    changes: "Made mono; played each time the camel spider's jaws strike the tank, pitch varied slightly, with a low thump added under it.",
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
    what: "Tank cannon shot sound (T-72 Cannon Shot, Mechanical, Close 05)",
    by: "Epidemic Sound",
    source: "https://www.epidemicsound.com/sound-effects/",
    license: "Epidemic Sound licence, through Gal's subscription", licenseUrl: "https://www.epidemicsound.com/licensing/",
    why: "From Gal's Epidemic Sound subscription. A normal subscription may not cover use inside a game: check or get a game licence before sharing.",
    changes: "Cut to start right before the bang, faded out at the end, converted to MP3; a quiet low thump made in code plays under it.",
  },
  {
    what: "Tank engine start sound (T-72 Exterior, Engine Start, Close)",
    by: "Epidemic Sound",
    source: "https://www.epidemicsound.com/sound-effects/",
    license: "Epidemic Sound licence, through Gal's subscription", licenseUrl: "https://www.epidemicsound.com/licensing/",
    why: "From Gal's Epidemic Sound subscription. A normal subscription may not cover use inside a game: check or get a game licence before sharing.",
    changes: "Silence at the start cut, faded out at the end, converted to MP3; plays when you press Start playing, and the running engine fades in after it.",
  },
  {
    what: "Cannon reload sound (TEMPORARY, prototype only)",
    by: "Kimi, YouTube video \"T 80 Autoloader\" (2015)",
    source: "https://youtu.be/qh_I71FBLE4",
    license: "Standard YouTube licence (all rights reserved)", licenseUrl: "https://www.youtube.com/static?template=terms",
    why: "No permission to reuse. Used only while the game is a private prototype (Gal's decision, 19.12). Must be licensed or replaced before sharing.",
    changes: "Cut to 3.8 s of the loading mechanism, low rumble removed, volume evened out, faded out.",
  },
  {
    what: "Machine gun shot sound (TEMPORARY, prototype only)",
    by: "FUNKER530, YouTube video \"50 CAL FIRING TRACERS\" (2011)",
    source: "https://youtu.be/PzlvF--6bPI",
    license: "Standard YouTube licence (all rights reserved)", licenseUrl: "https://www.youtube.com/static?template=terms",
    why: "No permission to reuse. Used only while the game is a private prototype (Gal's decision, 19.12). Must be licensed or replaced before sharing.",
    changes: "One single shot cut out (no voice in it), repeated for every round.",
  },
  {
    what: "Ability sounds: ramming, mortar tube, mortar hatch, Trophy burst, launcher turning, barrel swing, turret spin (two), lock-on warning, cannon wind-up, falling mortar bomb, menu click",
    by: "Wyzowl (SFX Kit 1.0.0)",
    source: "https://github.com/wyzowl/sfx-kit (via the npm package @fastmotion/sfx 0.7.0)",
    license: "CC0 1.0", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    why: "CC0: free for any use, no credit needed. Named here so we know where they came from.",
    changes: "Twelve sounds picked, some cut short, made mono, converted to MP3; layered with sounds made by the game.",
  },
  {
    what: "Ammo rack, breech, trigger click, hot barrel, machine-gun bolt, burning smoke pellets, wood and canvas breaking, steel pole, ground tremor",
    by: "Leon Lin (earshot 1.0.0), some made from CC0 recordings by BigSoundBank",
    source: "https://github.com/Leonxlnx/earshot (via the npm package @storytype/sounds-earshot 1.6.1)",
    license: "MIT, Copyright (c) 2026 Leon Lin", licenseUrl: "https://opensource.org/license/mit",
    why: "MIT: the author's copyright notice and the licence must travel with the sounds (licenses/earshot-LICENSE.txt).",
    changes: "Ten sounds picked, some cut short, made mono; pitch, volume and muffling set by the game.",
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
    what: "Button icons (smoke, tilt, re-centre)",
    by: "Lorc, Delapouite and contributors, game-icons.net",
    source: "https://game-icons.net (via the npm package @iconify-json/game-icons)",
    license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0/",
    why: "CC BY: the icon authors must be named.",
    changes: "Recoloured. (The cannon-shell and machine-gun icons are our own drawings, so they need no credit. The mortar icon is ours too, traced from a public-domain U.S. Army National Guard photo by Sgt. Ana-Grace Catoe: flickr.com/photos/scguard/54671502714.)",
  },
  
  {
    what: "Menu and in-game text font: Handjet",
    by: "The Handjet Project Authors (Rosetta Type, David Březina)",
    source: "https://github.com/rosettatype/Handjet (Google Fonts)",
    license: "SIL Open Font License 1.1", licenseUrl: "https://openfontlicense.org",
    why: "OFL: free to use in a game; the copyright and licence must travel with the font (public/fonts/Handjet-OFL.txt).",
    changes: "Fixed the two decorative style settings at their defaults, cut down to Latin and Hebrew letters and converted to WOFF2 so it loads fast.",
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
