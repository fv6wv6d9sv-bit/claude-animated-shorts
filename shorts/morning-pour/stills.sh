#!/bin/bash
# usage: stills.sh outdir frame,frame,... [scale]
out=$1; frames=$2; sc=${3:-0.375}
npx remotion bundle src/index.ts --out-dir ${BUNDLE:-/tmp/brewbundle} >/dev/null 2>&1 || npx remotion bundle src/index.ts --out-dir ${BUNDLE:-/tmp/brewbundle}
for f in ${frames//,/ }; do
  npx remotion still ${BUNDLE:-/tmp/brewbundle} BrewShort $out/f$f.jpg --frame $f --scale $sc --image-format jpeg --log error &
  while [ $(jobs -r | wc -l) -ge 3 ]; do sleep 1; done
done
wait
