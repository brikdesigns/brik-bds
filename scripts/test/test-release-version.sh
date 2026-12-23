#!/usr/bin/env bash
# Contract test for scripts/lib/release-version.sh (brik-bds#3667).
#
# The case that matters most is the duplicate bump: two release PRs that both
# picked 0.287.3 apply cleanly on top of each other, so `check-queue` must
# refuse the second. A predicate swapped for "head differs from main" would
# pass it, and the second merge would publish nothing.
#
# No network, no git. Run: bash scripts/test/test-release-version.sh

set -u
# No git here, but a test run from a hook inherits GIT_DIR (brik-bds#1539).
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_COMMON_DIR GIT_NAMESPACE \
      GIT_OBJECT_DIRECTORY GIT_ALTERNATE_OBJECT_DIRECTORIES
LIB="$(cd "$(dirname "$0")/.." && pwd)/lib/release-version.sh"
[ -f "$LIB" ] || { echo "lib not found at $LIB"; exit 1; }

PASS=0; FAIL=0
check() {
  local label="$1" want="$2" got="$3"
  if [ "$want" = "$got" ]; then PASS=$((PASS + 1))
  else FAIL=$((FAIL + 1)); echo "FAIL: $label — want '$want', got '$got'"; fi
}
rc() { bash "$LIB" "$@" >/dev/null 2>&1; echo $?; }

# level — minor wins, unrelated labels ignored, canary is not a release
check "level minor+patch" minor "$(bash "$LIB" level release:patch area:tooling release:minor)"
check "level patch"       patch "$(bash "$LIB" level area:tooling release:patch)"
check "level canary only" ""    "$(bash "$LIB" level release:canary)"
check "level none"        ""    "$(bash "$LIB" level)"

# max — newest stable tag, prereleases skipped
check "max skips canary" 0.287.2 "$(bash "$LIB" max v0.287.1 v0.287.2 v0.287.3-canary.pr9.1 bds-2026-12-23)"
check "max empty"        ""      "$(bash "$LIB" max)"
check "usage exits 2"    2       "$(rc nope)"

# next — from the highest of tag and main, prereleases and junk skipped
check "next patch"            0.287.3 "$(bash "$LIB" next patch v0.287.2 0.287.1)"
check "next minor"            0.288.0 "$(bash "$LIB" next minor v0.287.2 0.287.2)"
check "next numeric not lex"  0.10.1  "$(bash "$LIB" next patch 0.9.9 v0.10.0)"
check "next skips canary"     0.287.2 "$(bash "$LIB" next patch 0.287.1 0.287.2-canary.pr1.5)"
check "next main ahead of tag" 0.287.4 "$(bash "$LIB" next patch v0.287.2 0.287.3)"
check "next no version"       2       "$(rc next patch not-a-version)"
check "next bad level"        2       "$(rc next major 0.1.0)"

# check-queue — the duplicate bump is refused
check "queue: non-release entry passes"   0 "$(rc check-queue '' 0.287.2 0.287.2 0.287.2)"
check "queue: real bump passes"           0 "$(rc check-queue patch 0.287.2 0.287.3 0.287.2)"
check "queue: duplicate bump refused"     1 "$(rc check-queue patch 0.287.3 0.287.3 0.287.2)"
check "queue: below parent refused"       1 "$(rc check-queue minor 0.288.0 0.287.3 0.287.2)"
check "queue: not above tag refused"      1 "$(rc check-queue patch 0.287.1 0.287.2 0.287.2)"
check "queue: no tag yet passes"          0 "$(rc check-queue patch 0.1.0 0.1.1 '')"

echo "release-version: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
