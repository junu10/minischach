#!/bin/bash
# Bilder der Startseite neu rechnen (Python mit bpy, OpenEXR, numpy, opencv-python, pillow): mach.sh <Zwischenordner>
cd "$(dirname "$0")"; Z=${1:?Zwischenordner fehlt}; mkdir -p "$Z"
for a in w b leer; do O="$(cat hoch.json)" python brett.py $a 1200 64 "$Z/hoch_$a.exr"; O="$(cat quer.json)" python brett.py $a 1800 56 "$Z/quer_$a.exr"; done
python linien.py "$Z/hoch_{}.exr" ../../3d/start; F='{"hx":0.66,"hy":0.24,"hs":0.6}' python linien.py "$Z/quer_{}.exr" ../../3d/start _q 1.33333
