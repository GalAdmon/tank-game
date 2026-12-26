# Tank game

A Merkava driving through an endless, dusty desert. Built with Babylon.js.

## Play
Double-click **Play tank game.command** (first time: right-click > Open). It starts the game and opens
http://127.0.0.1:5173 in your browser. Close the Terminal window to stop it.

Controls: W/S drive, A/D turn, click the game and move the mouse to look and aim, scroll to zoom, Esc frees the mouse.

## Files
- `src/main.js` – scene, light, dusty air, driving and camera
- `src/tank.js` – loads `public/tank-web.glb`, spins wheels, scrolls tracks, turns the turret and gun
- `src/terrain.js` – endless ground that follows the tank
- `src/effects.js` – dust from the tracks, dust in the air, track marks, soft shadow
- `model-tools/` – how the web model was made from `merkava_mk.4m.glb`
- `docs/wins.md`, `docs/losses.md` – what worked and what did not, and the lessons (in Hebrew)
- `docs/specs/` – what the tank and each enemy can and cannot do, in plain Hebrew
