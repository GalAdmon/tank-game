# How the militia soldier was made

Everything is built by scripts, offline; the game only ships `src/assets/soldier.glb` (three levels of detail, one skeleton, fifteen movements) and `soldier.webp`.

- `parts.py`, `gear.py`: every component as its own mesh (Uniform, Body, Head, FaceCovering, Headband, TacticalVest, Belt, Gloves, KneePads, Boots, Weapon, WeaponSling, Keffiyeh in three versions, Helmet, JacketHem, Launcher, Rocket, RocketPack). To make another kind of enemy, change or swap a part here.
- `assemble.py`: lightens the meshes, lays out one 1024 picture and bakes the colours. **Colours and dust are the `COL` and `DUST` tables.**
- **Ten looks from one mesh:** the file holds every piece. `KIND` in `rig.py` numbers the pieces, and `LOOKS` in `src/soldiers.js` says which of them each man wears and in what colour. Optional pieces are baked one by one, so none leaves a shadow on the clothes under it.
- `sheet.py`: pictures of any movement and look, for checking.
- `anim.py`: movements. Legs and body from the animation library; the arms are solved so both hands stay on the rifle.
- `rig.py`: skeleton, levels of detail, export. `pack.mjs`: makes the file small. `build.sh` runs it all.

Needs Python 3.13 with `bpy`, `numpy`, `scipy`, `pillow`; Node with `@gltf-transform/*` and `sharp`. The paths at the top of the scripts point at the unpacked sources under `/tmp/w`:
`anny` 0.6.2 (PyPI) and `ara3d-data` 1.4.0 (npm, data only) for the CC0 MakeHuman body, rig and clothes, and Quaternius' Universal Animation Library (CC0, opengameart.org).

The editable model (`soldier-source.blend`) and the version with separate components (`soldier-parts.glb`) are in the project files, `soldier-model/`.
