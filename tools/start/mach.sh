#!/bin/bash
# Bilder der Startseite neu rechnen (Python mit bpy, OpenEXR, numpy, opencv-python, pillow): mach.sh <Zwischenordner>. Vorher einmal modell.py laufen lassen
cd "$(dirname "$0")"; Z=${1:?Zwischenordner fehlt}; mkdir -p "$Z"
for a in w leer b; do O="$(cat hoch.json)" python szene.py $a 1200 110 "$Z/hoch_$a.exr"; O="$(cat quer.json)" python szene.py $a 1800 90 "$Z/quer_$a.exr"; done
python fuers_web.py "$Z"/hoch_{w,b,leer}.exr ../../3d/start 1200; python fuers_web.py "$Z"/quer_{w,b,leer}.exr ../../3d/start 2400 _q 1.33333
