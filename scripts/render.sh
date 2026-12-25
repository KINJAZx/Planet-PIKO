#!/bin/bash
# Build, light and photograph every model on the rented GPU, then pack them for the game.
# MODELS="car tower" limits the run. PIKO_SSH is a host alias, PIKO_SSH_OPTS holds extra ssh options.
set -eu
: "${PIKO_SSH:?Set PIKO_SSH to host alias}"
read -r -a opts <<<"${PIKO_SSH_OPTS:-}"
remote() { ssh "${opts[@]}" "$PIKO_SSH" "$@"; }
remote 'mkdir -p ~/piko/src ~/piko/renders/kit'
for f in sculpt atelier; do remote "cat > ~/piko/src/$f.py" <"art/$f.py"; done
remote "MODELS='${MODELS:-car garage market arcade carousel tower toys}' bash -s" <<'R'
cd ~/piko; export PIKO_OUT=renders/kit
touch renders/kit/.start
pids=()
for k in $MODELS; do
  ./blender -b -t 3 --factory-startup --python-exit-code 1 -P src/atelier.py -- --only $k --render --samples 256 >renders/kit/$k.log 2>&1 || { echo "$k failed"; tail -12 renders/kit/$k.log; exit 1; } &
  pids+=($!)
done
for p in "${pids[@]}"; do wait "$p"; done
grep -hE '^(faced|exported|rendered)' renders/kit/*.log
R
mkdir -p art/renders public/models
remote 'cd ~/piko/renders/kit && find . -newer .start -name "*.*" ! -name "*.log" ! -name ".start" ! -name . -type f -print0 | tar czf - --null -T -' | tar xzf - -C art/renders
node scripts/pack-models.mjs art/renders car garage market arcade carousel tower duck tips bear balloon
node -e 'for (const [from,to] of [["garage","garage"],["arcade","arcade"],["piko","piko"],["market","market"],["carousel","wheel"]]) require("sharp")("art/renders/"+from+".png").trim().resize(640,560,{fit:"contain",background:{r:0,g:0,b:0,alpha:0}}).webp({quality:91}).toFile("public/"+to+".webp")'
