#!/bin/bash
# Play the songs: band/make.sh KIT_FOLDER [SONG ...]     Each ends up in out/band/SONG.wav; the golden sky and your own sounds are then cut for Unreal (cloud/make.sh sound brings them in). About three minutes for everything.
# KIT_FOLDER is the unpacked CrocellKit_Stereo_MIX; README.md says where it comes from. PY is a Python with numpy and scipy. AT_ONCE is how many songs to play side by side.
cd "$(dirname "$0")/.." || exit 1; export PY=${PY:-python3} W=out/band KIT=$1; shift; mkdir -p $W; export KEEP=${KEEP:-$W/kit.pickle} OMP_NUM_THREADS=2
cc -O3 -march=native -ffast-math -fopenmp -o $W/band band/band.c -lm || exit 1
play() { $W/band $W/$1.f32 $2 < $W/$1.events && $PY band/drums.py $W/$1.events "$KIT" $W/$1.drums $2 && $PY band/desk.py $W/$1.f32 $W/$1.drums $W/$1.events $W/$1.wav; code=$?; rm -f $W/$1.f32 $W/$1.drums; [ $code = 0 ] || { echo "$1 failed"; return 1; }; }; export -f play
$PY band/score.py $W "$@" > $W/list || exit 1; [ -f "$KEEP" ] || $PY band/drums.py /dev/null "$KIT" /dev/null 1 || exit 1
xargs -P ${AT_ONCE:-3} -L 1 bash -c 'play $0 $1' < $W/list || exit 1
[ ! -f art/sound.py ] || [ ! -f $W/flight.wav ] || [ ! -f $W/sfx.wav ] || $PY art/sound.py $W out/sound > $W/cut.log
