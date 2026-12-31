#!/bin/bash
# tools/game/shots.sh OUT quality w h from '<json>' ['<json>' ...] : one bot run per list, in parallel, one contact sheet each
o=$1; q=$2; w=$3; h=$4; f=$5; shift 5; i=0
for j in "$@"; do timeout 110 node tools/game/play.mjs "$o$i.png" "$j" $q $w $h $f > "$o$i.log" 2>&1 & i=$((i+1)); done; wait; for ((k=0;k<i;k++)); do grep -v '^[0-9.]* z' "$o$k.log" | cut -c1-230; done
