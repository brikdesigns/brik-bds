#!/usr/bin/env bash
# Locks check_held_ticket in scripts/lib/session-budget.sh — brik-llm#6206.
# One contracted ticket per session: a DIFFERENT ref in the ledger refuses (open
# or closed); the same ref again (a twin-sync branch) passes; --pivot lets it by.
# Port of brik-llm's scripts/test/test-held-ticket.sh (no network: refs are qualified).
# Run: bash scripts/test/test-held-ticket.sh
set -u
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_COMMON_DIR GIT_NAMESPACE \
      GIT_OBJECT_DIRECTORY GIT_ALTERNATE_OBJECT_DIRECTORIES
LIB="$(cd "$(dirname "$0")/.." && pwd)/lib/session-budget.sh"
T="$(mktemp -d "${TMPDIR:-/tmp}/brik-held-XXXXXXXX")"; trap 'rm -rf "$T"' EXIT
PASS=0; FAIL=0
ok() { if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "  ✓ $1"; else FAIL=$((FAIL+1)); echo "  ✗ $1 (want $2 got $3)"; fi; }
has() { case "$3" in *"$2"*) PASS=$((PASS+1)); echo "  ✓ $1";; *) FAIL=$((FAIL+1)); echo "  ✗ $1 (missing '$2')";; esac; }
run() { BRIK_SESSION_BUDGET_DIR="$T/ledger" CLAUDE_CODE_SESSION_ID=held-test "$@" 2>"$T/err" >/dev/null; echo $?; }
mkdir -p "$T/ledger"
printf 'o/r#1\t3\ts\n' >"$T/ledger/held-test.tsv"
echo "── one ticket per session (brik-llm#6206) ──"
rc="$(run bash "$LIB" --check-held 'o/r#2')"
ok "a second ticket refuses" 1 "$rc"
has "...naming the rule" "One held ticket at a time" "$(cat "$T/err")"
has "...and the pivot remedy" "--pivot" "$(cat "$T/err")"
rc="$(run bash "$LIB" --check-held 'o/r#1')"
ok "the same ticket again (twin-sync branch) passes" 0 "$rc"
rc="$(run env BRIK_PIVOT=1 bash "$LIB" --check-held 'o/r#2')"
ok "BRIK_PIVOT=1 lets the pivot through" 0 "$rc"
has "...loudly" "pivot allowed" "$(cat "$T/err")"
rm -f "$T/ledger/held-test.tsv"
rc="$(run bash "$LIB" --check-held 'o/r#2')"
ok "an empty ledger never refuses (positive control)" 0 "$rc"
echo; echo "  $PASS passed, $FAIL failed"; [ "$FAIL" -eq 0 ]
