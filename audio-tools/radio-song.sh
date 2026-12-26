#!/bin/sh
# Makes a clean song sound as if an ordinary music radio is playing it (home screen score, Gal 26.12).
# usage: audio-tools/radio-song.sh song.mp3 src/assets/lobby-song.mp3
# In order: one speaker (mono), no deep bass, treble gone above 4.5 kHz (what AM stations cut), the station's
# compression, a little warm overdrive, the wooden case, a hair of pitch drift, then faint static and crackle.
# The last 1.5 s fade out, in case the song stops short. Ends with 2.5 s of static alone, so the loop sounds like the pause between two songs.
set -e
ffmpeg -hide_banner -loglevel error -y -i "$1" \
  -f lavfi -i "anoisesrc=color=pink:amplitude=0.5:sample_rate=48000:seed=7" \
  -f lavfi -i "aevalsrc='if(gt(random(0),0.99996),random(1)*2-1,0)':s=48000" \
  -filter_complex "
  [0:a]aresample=48000,pan=mono|c0=0.5*c0+0.5*c1,silenceremove=start_periods=1:start_threshold=-50dB,areverse,afade=d=1.5,areverse,
    highpass=f=130,highpass=f=90,lowpass=f=4500,lowpass=f=5200,
    acompressor=threshold=-24dB:ratio=2:attack=20:release=300:makeup=2,
    volume=3dB,asoftclip=type=tanh,
    equalizer=f=280:t=q:w=1.1:g=3,equalizer=f=1700:t=q:w=0.9:g=3,
    vibrato=f=0.6:d=0.1,aecho=0.9:0.9:11|23:0.14|0.08,lowpass=f=5500,
    volume=-2dB,apad=pad_dur=2.5[song];
  [1:a]highpass=f=300,lowpass=f=4500,tremolo=f=0.13:d=0.45,volume=-21dB[hiss];
  [2:a]highpass=f=500,lowpass=f=3500,volume=-5dB[crackle];
  [song][hiss][crackle]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.7:level=0[out]" \
  -map "[out]" -map_metadata -1 -ac 1 -ar 32000 -c:a libmp3lame -b:a 64k "$2"
