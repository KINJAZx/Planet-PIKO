#!/bin/bash
# Render the nature kit on the rented GPU. PIKO_SSH is a host alias, PIKO_SSH_OPTS holds extra ssh options.
set -eu
: "${PIKO_SSH:?Set PIKO_SSH to host alias}"
read -r -a opts <<<"${PIKO_SSH_OPTS:-}"
remote() { ssh "${opts[@]}" "$PIKO_SSH" "$@"; }
remote 'mkdir -p ~/piko/src ~/piko/renders'
remote 'cat > ~/piko/src/flora.py' <art/flora.py
remote 'cat > ~/piko/src/clouds.py' <art/clouds.py
remote 'bash -s' <<'R'
cd ~/piko; export PIKO_OUT=renders
run() { ./blender -b -t 3 --factory-startup --python-exit-code 1 -P src/flora.py -- --samples "${SAMPLES:-160}" --only "$1" >"renders/log-$2.txt" 2>&1 || { tail -15 "renders/log-$2.txt"; return 1; }; }
pids=()
run frond,leafA,leafB,taro a & pids+=($!)
run frangipani,hibiscus,pampas,cordyline b & pids+=($!)
run daisies,wildflowers,grassA,grassB,fern c & pids+=($!)
run turf d & pids+=($!)
run pavers e & pids+=($!)
run maps f & pids+=($!)
for p in "${pids[@]}"; do wait "$p"; done
./blender -b --factory-startup --python-exit-code 1 -P src/clouds.py -- --width 4096 --samples 96 >renders/log-h.txt 2>&1 || { tail -15 renders/log-h.txt; exit 1; }
./blender -b --factory-startup --python-exit-code 1 -P src/flora.py -- --assemble >renders/log-g.txt 2>&1
grep -h 'Nature kit on' renders/log-a.txt; ls renders/nature | wc -l
R
mkdir -p art/renders/nature public/nature
remote 'cd ~/piko/renders/nature && tar cf - *.png' | tar xf - -C art/renders/nature
node scripts/pack-nature.mjs
