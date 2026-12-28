#!/usr/bin/env bash
set -uo pipefail
tests() {
  rm -rf android/app/build/test-results/testDebugUnitTest
  local args=(); for t in $2; do args+=(--tests "com.getinfinitary.app.$t"); done
  (cd android && ./gradlew --quiet :app:testDebugUnitTest --rerun "${args[@]}" > "../diag/$1.log" 2>&1); local code=$?
  [ -d android/app/build/test-results/testDebugUnitTest ] || tail -60 "diag/$1.log"
  python3 diag/results.py "$1" | tee -a diag/summary.txt
  echo "$1 exit $code" | tee -a diag/summary.txt
}
for b in today body-only saved-place-only status-line-only limit-in-dp limit-one-pixel-over limit-too-low; do
  python3 diag/break.py "$b"
  tests "$b" "PageHeightTest TallCardBodyTest"
  git checkout -q -- android
done
bad=0
for n in 1 2 3; do tests "fixed-$n" "PageHeightTest TallCardBodyTest TappedCardLeavesTest PanelPageEndTest"; grep -q "fixed-$n exit 0" diag/summary.txt || bad=1; done
echo ==== SUMMARY; cat diag/summary.txt
exit $bad
