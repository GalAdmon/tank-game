cd /tmp/w/build; [ "$1" = quick ] || { python3 assemble.py 2>&1 | grep -E "Trace|Error|total"; python3 spread.py; }
python3 rig.py 2>&1 | grep -E "tris|Trace|Error:"; cd /tmp/w/pack; node pack.mjs /tmp/w/soldier-raw.glb /tmp/w/soldier-full.png 1024 | grep KB; cp soldier.glb soldier.webp /home/user/tank-game/src/assets/
