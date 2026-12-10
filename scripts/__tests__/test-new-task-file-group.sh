#!/usr/bin/env bash
# Locks new-task.sh's file-group claim (brik-llm#6120, ported by brik-llm#6138).
#
# On 2026-12-09 #8017 and #8022 both edited one file, each under its own clean
# issue claim. new-task.sh now refuses an item whose file group another session
# holds, before the issue claim, and names the holder's host and branch.
#
# The lib is brik-llm's; a stub at the sibling path stands in for it, so this
# checks new-task.sh's wiring only. The block is extracted from the shipped
# script and run, not grepped. Positive control: against a new-task.sh without
# the block the marker is not found and the test fails.
#
# Hermetic: no network, no gh. Models portal
# scripts/__tests__/test-staging-migrate-lease.sh § 6, as brikdesigns'
# scripts/__tests__/test-new-task-file-group.sh does.
#
# Run: bash scripts/__tests__/test-new-task-file-group.sh

set -u
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_COMMON_DIR \
      GIT_NAMESPACE GIT_OBJECT_DIRECTORY GIT_ALTERNATE_OBJECT_DIRECTORIES

SCRIPTS="$(cd "$(dirname "$0")/.." && pwd)"
NT="${NEW_TASK_UNDER_TEST:-$SCRIPTS/new-task.sh}"
[ -f "$NT" ] || { echo "new-task.sh not found at $NT"; exit 1; }

PASS=0; FAIL=0; FAILED_CASES=()
check() {
  local label="$1" want="$2" got="$3"
  if [ "$want" = "$got" ]; then PASS=$((PASS+1)); echo "  ✓ $label";
  else FAIL=$((FAIL+1)); FAILED_CASES+=("$label"); echo "  ✗ $label"; echo "      want: [$want]"; echo "      got:  [$got]"; fi
}
has() { printf '%s' "$1" | grep -qF -- "$2" && echo yes || echo no; }

TMPROOT="$(mktemp -d)"; trap 'rm -rf "$TMPROOT"' EXIT

gl="$(grep -n '# File-group claim (brik-llm#6120)' "$NT" | head -1 | cut -d: -f1)"
il="$(grep -n 'if ! check_issue_claim "\$ISSUE_REF"' "$NT" | head -1 | cut -d: -f1)"
check "the group check exists and runs before the issue claim" "yes" \
  "$([ -n "$gl" ] && [ -n "$il" ] && [ "$gl" -lt "$il" ] && echo yes || echo no)"
if [ -z "$gl" ] || [ -z "$il" ]; then
  echo "  block not found in $NT"; exit 1
fi
sed -n "${gl},$((il-1))p" "$NT" >"$TMPROOT/group-block.sh"

mkdir -p "$TMPROOT/nt/brik/brik-bds/scripts" "$TMPROOT/nt/brik/brik-llm/scripts/lib" "$TMPROOT/nohome"
cat >"$TMPROOT/nt/brik/brik-llm/scripts/lib/claim-group.sh" <<'STUB'
claim_group_conflicts() {
  [ "${STUB_GROUP_HELD:-0}" = "1" ] || return 0
  printf 'brikdesigns/brik-bds#9001\tcomponents/ui/Button/Button.tsx\thost-a\ttask/a\n'
  return 1
}
STUB
group_run() {
  env HOME="$TMPROOT/nohome" "$@" bash -c '
    RED=""; YELLOW=""; NC=""; ISSUE_REF="brikdesigns/brik-bds#9002"; BRANCH_NAME="task/b"
    SCRIPT_DIR="$1"; . "$2"; echo REACHED-CLAIM' _ "$TMPROOT/nt/brik/brik-bds/scripts" "$TMPROOT/group-block.sh" 2>&1
}

OUT="$(group_run STUB_GROUP_HELD=1)"; RC=$?
check "a held file group refuses" "1" "$RC"
check "…before the issue claim" "no" "$(has "$OUT" 'REACHED-CLAIM')"
check "…naming the holder's item, path, host and branch" "yesyesyes" \
  "$(has "$OUT" 'shares components/ui/Button/Button.tsx with brikdesigns/brik-bds#9001')$(has "$OUT" 'host-a')$(has "$OUT" 'task/a')"
OUT="$(group_run STUB_GROUP_HELD=0)"
check "a clear group goes on to the claim" "yes" "$(has "$OUT" 'REACHED-CLAIM')"
OUT="$(group_run STUB_GROUP_HELD=1 CLAIM_ALLOW_SHARED_GROUP=1)"
check "CLAIM_ALLOW_SHARED_GROUP=1 goes on, and says so" "yesyes" \
  "$(has "$OUT" 'REACHED-CLAIM')$(has "$OUT" 'CLAIM_ALLOW_SHARED_GROUP=1')"
mv "$TMPROOT/nt/brik/brik-llm" "$TMPROOT/nt/brik/brik-llm.off"
OUT="$(group_run STUB_GROUP_HELD=1)"
check "no brik-llm checkout: says the check did NOT run" "yesyes" \
  "$(has "$OUT" 'file-group claim check did NOT run')$(has "$OUT" 'REACHED-CLAIM')"

echo ""
echo "  $PASS passed, $FAIL failed"
if [ "$FAIL" -gt 0 ]; then
  printf '  failed: %s\n' "${FAILED_CASES[@]}"
  exit 1
fi
