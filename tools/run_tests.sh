#!/usr/bin/env bash
# Lance la suite de tests principale (Node). Usage : bash tools/run_tests.sh [tests...]
# Écrit un résumé dans test-results.log. Tests connus comme instables (aléatoire) : full « D tourne à droite »,
# people « entrées dans les bâtiments », towers « fuite », physics, crowd « panique autour ».
cd "$(dirname "$0")/.." || exit 1
[ -d node_modules/three ] || npm install --no-audit --no-fund >/dev/null 2>&1
[ -f game.js ] || ASPHALTE_SINGLE= python3 build.py >/dev/null
LIST=${*:-"full saves online mycars life showroom wardrobe furni mailsave account growth coop coop2 monuments shoot police zfight save heists wanted crash places interior coast beach minds kit physics traffic people gangjobs regions route scenic visuals gta_police gps houses sound gun gait humans crowd towers"}
: > test-results.log; total=0
for t in $LIST; do
  [ -f tests/$t.js ] || continue
  n=$(timeout 1500 node tests/$t.js 2>&1 | tee /tmp/t_$t.log | grep -c '^FAIL'); code=${PIPESTATUS[0]}
  echo "$t : $n échec(s), sortie $code" | tee -a test-results.log; total=$((total+n))
done
echo "TOTAL : $total échec(s)" | tee -a test-results.log
