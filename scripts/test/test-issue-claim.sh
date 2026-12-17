#!/usr/bin/env bash
# Locks the claim gate's decision logic — brik-llm#2676, porting brik-bds#1541
# (the claim slice of brik-llm#1485). brik-llm is canon for the lib; this suite is
# the same one that shipped with it, at brik-llm's `scripts/test/` path.
#
# Only the pure half is exercised: parse / staleness / identity. That is where
# the gate can be wrong in a way nobody notices, and new-task.sh refuses to run
# outside the primary worktree so anything inline there is untestable.
#
# No network, no git. The unset below is belt-and-braces per brik-bds#1539: a
# test invoked from a git hook inherits GIT_DIR, and that is how the sibling
# overlap-filters test rewrote refs in a live repo.
#
# Run: bash scripts/test/test-issue-claim.sh

set -u
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_COMMON_DIR GIT_NAMESPACE \
      GIT_OBJECT_DIRECTORY GIT_ALTERNATE_OBJECT_DIRECTORIES

LIB="$(cd "$(dirname "$0")/.." && pwd)/lib/issue-claim.sh"
[ -f "$LIB" ] || { echo "lib not found at $LIB"; exit 1; }
# shellcheck source=/dev/null
source "$LIB"

PASS=0; FAIL=0; FAILED_CASES=()

assert_eq() {
  local label="$1" want="$2" got="$3"
  if [ "$want" = "$got" ]; then PASS=$((PASS+1)); echo "  ✓ $label";
  else FAIL=$((FAIL+1)); FAILED_CASES+=("$label"); echo "  ✗ $label"; echo "      want: [$want]"; echo "      got:  [$got]"; fi
}
assert_ok()  { local label="$1"; shift; if "$@"; then PASS=$((PASS+1)); echo "  ✓ $label"; else FAIL=$((FAIL+1)); FAILED_CASES+=("$label"); echo "  ✗ $label (expected success)"; fi; }
assert_not() { local label="$1"; shift; if "$@"; then FAIL=$((FAIL+1)); FAILED_CASES+=("$label"); echo "  ✗ $label (expected failure)"; else PASS=$((PASS+1)); echo "  ✓ $label"; fi; }

NOW=1900000000   # fixed clock: a real `date` call would make staleness untestable

echo "── parse_claim ──"
BODY="$(claim_marker_body brik-mini task/foo-1 2026-07-29T18:00:00Z)"
assert_eq "round-trips host/branch/stamp through the rendered marker" \
  "brik-mini	task/foo-1	2026-07-29T18:00:00Z" "$(parse_claim "$BODY")"
assert_not "rejects a body that is not a claim" parse_claim "just a normal comment"
assert_not "rejects a marker with the rows stripped" parse_claim "$CLAIM_MARKER only"
assert_eq "a branch containing a slash survives" \
  "task/scope-name-1541" "$(parse_claim "$(claim_marker_body h task/scope-name-1541 2026-01-01T00:00:00Z)" | cut -f2)"

echo "── claim_stamp_to_epoch (BSD + GNU date) ──"
assert_eq "parses an ISO-8601 Zulu stamp" "1769904000" "$(claim_stamp_to_epoch 2026-02-01T00:00:00Z)"
assert_not "rejects garbage" claim_stamp_to_epoch "not-a-date"
assert_not "rejects empty" claim_stamp_to_epoch ""

echo "── claim_is_stale ──"
FRESH="$(date -u -j -f %s "$(( NOW - 600 ))" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -d "@$(( NOW - 600 ))" +%Y-%m-%dT%H:%M:%SZ)"
OLD="$(date -u -j -f %s "$(( NOW - 90000 ))" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -d "@$(( NOW - 90000 ))" +%Y-%m-%dT%H:%M:%SZ)"
FUTURE="$(date -u -j -f %s "$(( NOW + 90000 ))" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -d "@$(( NOW + 90000 ))" +%Y-%m-%dT%H:%M:%SZ)"
assert_not "a 10-minute-old claim is NOT stale (it blocks)" claim_is_stale "$FRESH" "$NOW" 43200
assert_ok  "a 25-hour-old claim IS stale" claim_is_stale "$OLD" "$NOW" 43200
assert_ok  "an unparseable stamp reads as stale — a malformed claim must never wedge a ticket" \
  claim_is_stale "garbage" "$NOW" 43200
SKEWED="$(date -u -j -f %s "$(( NOW + 2 ))" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -d "@$(( NOW + 2 ))" +%Y-%m-%dT%H:%M:%SZ)"
assert_not "a stamp 2s AHEAD of the clock is still LIVE — the machines are not NTP-locked, and treating any future stamp as stale meant 1s of drift silently voided a live claim (age was -1 in testing)" \
  claim_is_stale "$SKEWED" "$NOW" 43200
assert_ok  "a stamp 25h in the future is bogus data, not skew → stale" \
  claim_is_stale "$FUTURE" "$NOW" 43200
assert_ok  "exactly at the window is stale" claim_is_stale "$OLD" "$NOW" 90000

echo "── claim_is_foreign ──"
assert_not "same host AND branch is my own claim — silent re-entry" \
  claim_is_foreign brik-mini task/a brik-mini task/a
assert_ok "same host, different branch is a second session on this machine" \
  claim_is_foreign brik-mini task/a brik-mini task/b
assert_ok "different host is a second machine" \
  claim_is_foreign nicks-macbook-pro-m1 task/a brik-mini task/a

# ── Claim IDENTITY: one session, two branches, two repos (brik-llm#2792) ──────
#
# The twin-sync case is routine, not exotic: issue-claim.sh and issue-overlap.sh
# are canon in brik-llm and `overlap-twin-drift` fails on an unsynced consumer
# copy, so ONE session working ONE ticket needs TWO branches in TWO repos. Under
# host+branch alone the second was a rival, and the only exit — STEAL_CLAIM —
# rewrote the marker onto the consumer branch, dropping the canon branch's claim
# while it was still mid-build.
#
# The widening these lock against is the dangerous half: "same host is always
# mine" would switch the gate off for the collision it was built for (two
# worktrees on brik-mini, #2645).
echo "── claim_is_foreign — session identity (#2792) ──"
assert_not "same session id is one session, even on a different branch in a different repo" \
  claim_is_foreign brik-mini brikdesigns/brik-llm:task/a brik-mini task/twin sess-1 sess-1
assert_ok "same host, DIFFERENT session id is still a rival — this must not widen to 'same host is mine'" \
  claim_is_foreign brik-mini task/a brik-mini task/b sess-1 sess-2
assert_ok "two empty session ids are not 'the same session' — CI and a hand-run pickup both have none" \
  claim_is_foreign brik-mini task/a brik-mini task/b "" ""
assert_ok "an empty id on one side alone falls back to host+branch" \
  claim_is_foreign brik-mini task/a brik-mini task/b sess-1 ""
assert_not "with no session ids at all, host+branch still reads as my own claim" \
  claim_is_foreign brik-mini task/a brik-mini task/a "" ""
assert_ok "same host, SAME branch, different session id is a rival — a second session continuing the branch (#4260)" \
  claim_is_foreign brik-mini o/r:task/a brik-mini task/a sess-1 sess-2
assert_ok "two sessions' pickups on one host do not match through claim-write's shared placeholder (#4260)" \
  claim_is_foreign brik-mini "$CLAIM_PENDING_BRANCH" brik-mini "$CLAIM_PENDING_BRANCH" sess-1 sess-2
assert_not "an id missing on one side still falls back to host+branch, so a hand-run re-entry stays mine" \
  claim_is_foreign brik-mini task/a brik-mini task/a sess-1 ""

echo "── claim_is_foreign — branch SETS ──"
assert_not "my branch anywhere in the claim's set is my own claim" \
  claim_is_foreign brik-mini "a/b:task/x, c/d:task/y" brik-mini task/y
assert_ok "a branch absent from the set is a rival" \
  claim_is_foreign brik-mini "a/b:task/x, c/d:task/y" brik-mini task/z
assert_not "a repo-qualified entry matches the bare branch it names — a rewritten marker still reads as mine on re-entry" \
  claim_is_foreign brik-mini brikdesigns/brik-llm:task/x brik-mini task/x

echo "── claim_branch_union ──"
assert_eq "a second repo's branch JOINS the claim instead of replacing it (#2792's silent side effect)" \
  "brikdesigns/brik-llm:task/x, brikdesigns/brik-bds:task/y" \
  "$(claim_branch_union "brikdesigns/brik-llm:task/x" "brikdesigns/brik-bds:task/y")"
assert_eq "re-entry on the same branch does not list it twice" \
  "a/b:task/x" "$(claim_branch_union "a/b:task/x" "a/b:task/x")"
assert_eq "a legacy bare entry is upgraded in place, not duplicated" \
  "a/b:task/x" "$(claim_branch_union "task/x" "a/b:task/x")"
assert_eq "an empty existing cell yields just my entry" \
  "a/b:task/x" "$(claim_branch_union "" "a/b:task/x")"
assert_eq "the union survives a round-trip through the rendered marker" \
  "a/b:task/x, c/d:task/y" \
  "$(parse_claim "$(claim_marker_body h "$(claim_branch_union 'a/b:task/x' 'c/d:task/y')" 2026-01-01T00:00:00Z s1)" | cut -f2)"

echo "── parse_claim_session ──"
assert_eq "reads the session row back" "sess-1" \
  "$(parse_claim_session "$(claim_marker_body h task/x 2026-01-01T00:00:00Z sess-1)")"
assert_eq "a marker written with no session id has no Session row and reads empty" "" \
  "$(parse_claim_session "$(claim_marker_body h task/x 2026-01-01T00:00:00Z)")"
assert_not "rejects a body that is not a claim" parse_claim_session "just a normal comment"

echo "── parse_claim_peer / claim_peer_name (brik-llm#4607) ──"
assert_eq "reads the Peer row back" "brik-llm-1a" \
  "$(parse_claim_peer "$(claim_marker_body h task/x 2026-01-01T00:00:00Z sess-1 brik-llm-1a)")"
assert_eq "a marker written with no peer name has no Peer row and reads empty" "" \
  "$(parse_claim_peer "$(claim_marker_body h task/x 2026-01-01T00:00:00Z sess-1)")"
assert_eq "the Peer row does not disturb the three-field parse_claim contract" \
  "h	task/x	2026-01-01T00:00:00Z" \
  "$(parse_claim "$(claim_marker_body h task/x 2026-01-01T00:00:00Z sess-1 brik-llm-1a)")"
assert_not "parse_claim_peer rejects a body that is not a claim" parse_claim_peer "just a normal comment"
PEERDIR="$(mktemp -d "${TMPDIR:-/tmp}/ic-peer.XXXXXXXX")"
printf '{"pid":4242,"name":"brik-llm-1a","nameSource":"derived"}' >"$PEERDIR/4242.json"
printf '{"pid":4243,"name":"x | `y`\n## injected"}'              >"$PEERDIR/4243.json"
printf '{"pid":4244}'                                             >"$PEERDIR/4244.json"
assert_eq "claim_peer_name reads .name from the harness record for CLAUDE_PID" "brik-llm-1a" \
  "$(CLAUDE_PID=4242 CLAUDE_SESSIONS_DIR="$PEERDIR" CLAIM_PEER_NAME='' claim_peer_name)"
assert_eq "a name carrying markup or a table break is refused, not written" "" \
  "$(CLAUDE_PID=4243 CLAUDE_SESSIONS_DIR="$PEERDIR" CLAIM_PEER_NAME='' claim_peer_name)"
assert_eq "a record with no name reads empty" "" \
  "$(CLAUDE_PID=4244 CLAUDE_SESSIONS_DIR="$PEERDIR" CLAIM_PEER_NAME='' claim_peer_name)"
assert_eq "no record for the pid reads empty" "" \
  "$(CLAUDE_PID=9999 CLAUDE_SESSIONS_DIR="$PEERDIR" CLAIM_PEER_NAME='' claim_peer_name)"
assert_eq "no CLAUDE_PID reads empty" "" \
  "$(unset CLAUDE_PID; CLAUDE_SESSIONS_DIR="$PEERDIR" CLAIM_PEER_NAME='' claim_peer_name)"
rm -rf "$PEERDIR"

# ── Claim LIFETIME: three signals that outrank the timer (brik-llm#2204) ──────
#
# The timer alone refused work that was already merged — three times in one
# brik-bds session, each refusal answered with NEW_TASK_STEAL_CLAIM=1. The
# damage is not the lost minutes: STEAL_CLAIM is the override for "that session
# is genuinely gone", and a gate that cries wolf teaches the reflex that will
# also be applied to the next refusal that is real.
#
# Fail-CLOSED on unknown is the half worth locking hardest. A probe that could
# not answer must leave the claim standing — un-gating on an unreadable signal
# is the #2422 fail-open shape, and it costs a duplicate build.
echo "── claim_is_released (#2204) ──"
assert_ok  "a CLOSED issue releases the claim — the marker has always printed that promise" \
  claim_is_released CLOSED unknown
# The second fail-open, measured 2026-10-10 on brik-llm#4554. The MERGED arm was
# written for "the claimant's work is demonstrably over", but a PR that completes
# a ticket carries a closing keyword and the ISSUE goes CLOSED — so the issue
# arm below already covers that case, and the PR arm only ever fired on the
# `Part of #N` shape, where the session is still running. Session bc8b91f8
# renewed its lease at 13:14:14Z, merged #4601 (`Part of #4554`) at 13:20:01Z,
# and was still running (pid 7237) when a pickup probed four minutes later and
# was told the claim was dead. `resume-supersede-check.sh:29-32` had ruled the
# same question the other way since #4103 — two gates, opposite verdicts, and
# the canonical one held the permissive rule.
assert_not "a MERGED PR on an OPEN issue does NOT release the claim — \`Part of #N\` is the normal shape of a session that lands one PR and keeps building" \
  claim_is_released OPEN MERGED
assert_ok  "a MERGED PR that CLOSED the ticket still releases, via the issue-state arm — the case #2204 was written for" \
  claim_is_released CLOSED MERGED
assert_ok  "a CLOSED PR releases it — closed-not-merged on an open ticket still means that work ended" \
  claim_is_released OPEN CLOSED
assert_not "an open issue with an OPEN PR is a real session — it must still block" \
  claim_is_released OPEN OPEN
assert_not "both unknown leaves the 12h timer as the only judge" \
  claim_is_released unknown unknown
assert_not "an unreadable issue state does not un-gate on its own" \
  claim_is_released unknown OPEN
assert_not "an unreadable PR probe does not un-gate on its own" \
  claim_is_released OPEN unknown
assert_not "a lowercase state is not silently accepted — _ic_issue_state upcases, and a bypass here would fail open" \
  claim_is_released closed unknown

# The fail-open this fix deliberately does NOT take, and the reason #2204's
# literal AC ("a claim whose branch has been deleted does not block") is not met
# as written. An absent remote branch is indistinguishable from a branch
# new-task.sh created and has not pushed — and that window is the ONLY thing
# this gate can see that the overlap gate cannot. #2645 was built twice inside
# it on 2026-08-27: the winner's branch was never pushed until its PR opened, 11
# minutes after the loser's branch existed. `none` therefore blocks.
assert_not "NO PR for the branch reads as unknown and keeps blocking — a deleted branch and an unpushed one look identical, and un-gating there re-opens #2645" \
  claim_is_released OPEN none

# The opt-in restoration of the MERGED arm, for a lane whose claim is scoped to
# ONE PR whose merge IS the completion — brik-client-portal's `promote.sh`
# staging→main lane (#4434 AC4). The default above stays fail-closed; what is
# locked here is that the knob reaches ONLY the MERGED arm.
#
# Set in this shell, not a subshell: PASS/FAIL are plain variables, so a
# subshell would swallow every count and a failure inside it would exit 0.
CLAIM_RELEASE_ON_MERGE=1
assert_ok  "CLAIM_RELEASE_ON_MERGE=1 releases on a MERGED PR — a promotion lane is one-PR-per-promotion, and that merge IS its completion (#4434 AC4)" \
  claim_is_released OPEN MERGED
assert_not "the knob does not reach an OPEN PR — a promotion still building must block" \
  claim_is_released OPEN OPEN
assert_not "the knob does not reach \`none\` — an unpushed branch still blocks (#2645)" \
  claim_is_released OPEN none
assert_eq "the knob rewords the marker's release promise, so the claim states the rule its reader is judged by" \
  "yes" "$(case "$(claim_marker_body h task/promote-1 2026-10-10T00:00:00Z)" in
            *"its PR merged or closed"*) echo yes ;; *) echo no ;; esac)"
# shellcheck disable=SC2034  # read by the sourced lib, not by this file
CLAIM_RELEASE_ON_MERGE=true
assert_not "a knob set to anything but 1 is off — only the exact string opts in" \
  claim_is_released OPEN MERGED
unset CLAIM_RELEASE_ON_MERGE
assert_not "unsetting the knob restores the default — it is read per call, never latched" \
  claim_is_released OPEN MERGED
assert_eq "and the marker's default wording comes back with it" \
  "yes" "$(case "$(claim_marker_body h task/dev-1 2026-10-10T00:00:00Z)" in
            *"A **merged** PR does not end this claim"*) echo yes ;; *) echo no ;; esac)"

echo "── CLAIM_SCOPE + CLAIM_STALE_SECONDS override (brik-llm#4606) ──"
assert_eq "an ordinary claim (no CLAIM_SCOPE) renders no Scope row" \
  "" "$(parse_claim_scope "$(claim_marker_body h task/dev-1 2026-10-10T00:00:00Z)")"
assert_eq "…and no Expected release row either" \
  "" "$(parse_claim_expected_release "$(claim_marker_body h task/dev-1 2026-10-10T00:00:00Z)")"
# shellcheck disable=SC2034  # read by the sourced lib, not by this file
CLAIM_SCOPE="Vale edit-setup, one row"
assert_eq "CLAIM_SCOPE round-trips through the rendered marker" \
  "Vale edit-setup, one row" \
  "$(parse_claim_scope "$(claim_marker_body h task/promote-1 2026-10-10T00:00:00Z)")"
# shellcheck disable=SC2034  # read by the sourced lib, not by this file
CLAIM_STALE_SECONDS=3600
assert_eq "Expected release is Since + CLAIM_STALE_SECONDS, not the 12h default" \
  "2026-10-10T01:00:00Z (unless renewed)" \
  "$(parse_claim_expected_release "$(claim_marker_body h task/promote-1 2026-10-10T00:00:00Z)")"
# shellcheck disable=SC2034  # read by the sourced lib, not by this file
CLAIM_STALE_SECONDS=43200
unset CLAIM_SCOPE
assert_eq "unsetting CLAIM_SCOPE restores the default (no Scope row) — read per call, never latched" \
  "" "$(parse_claim_scope "$(claim_marker_body h task/promote-1 2026-10-10T00:00:00Z)")"
assert_not "parse_claim_scope rejects a body that is not a claim" parse_claim_scope "just a normal comment"
assert_not "parse_claim_expected_release rejects a body that is not a claim" parse_claim_expected_release "just a normal comment"

echo "── Resumed from (brik-llm#6116) ──"
assert_eq "an ordinary claim renders no Resumed from row" \
  "" "$(parse_claim_resumed "$(claim_marker_body h task/dev-1 2026-10-10T00:00:00Z s)")"
assert_eq "a pickup's hand-off stamp round-trips through the rendered marker" \
  "2026-12-09T03:32:00Z" \
  "$(parse_claim_resumed "$(claim_marker_body h task/dev-1 2026-10-10T00:00:00Z s p "" 2026-12-09T03:32:00Z)")"
assert_eq "…and the row leaves the three-field parse untouched" \
  "h	task/dev-1	2026-10-10T00:00:00Z" \
  "$(parse_claim "$(claim_marker_body h task/dev-1 2026-10-10T00:00:00Z s p "" 2026-12-09T03:32:00Z)")"
assert_not "parse_claim_resumed rejects a body that is not a claim" parse_claim_resumed "just a normal comment"

echo "── Hold project (brik-llm#6293) ──"
assert_eq "a hold with no Project renders no Hold project row" \
  "" "$(parse_claim_hold_project "$(claim_marker_body h hold-for-resume 2026-10-10T00:00:00Z s "" 2026-12-09T05:00:00Z)")"
assert_eq "a hold's Project round-trips through the rendered marker" \
  "o/r#100" "$(parse_claim_hold_project "$(claim_marker_body h hold-for-resume 2026-10-10T00:00:00Z s "" 2026-12-09T05:00:00Z "" o/r#100)")"
assert_eq "…beside its hand-off stamp" \
  "2026-12-09T05:00:00Z" "$(parse_claim_hold "$(claim_marker_body h hold-for-resume 2026-10-10T00:00:00Z s "" 2026-12-09T05:00:00Z "" o/r#100)")"
assert_ok "…and the body says any /resume of the Project takes it" \
  grep -qF 'until any /resume of `o/r#100` takes it' <<<"$(claim_marker_body h hold-for-resume 2026-10-10T00:00:00Z s "" 2026-12-09T05:00:00Z "" o/r#100)"
assert_eq "a Project with no hold renders no row — the Project scopes a hold only" \
  "" "$(parse_claim_hold_project "$(claim_marker_body h task/dev-1 2026-10-10T00:00:00Z s "" "" "" o/r#100)")"
assert_not "parse_claim_hold_project rejects a body that is not a claim" parse_claim_hold_project "just a normal comment"
assert_ok  "hold_matches: the hand-off's own stamp" env BRIK_RESUME_HANDOFF=T1 "$BASH" -c 'source "$1"; hold_matches T1 ""' _ "$LIB"
assert_ok  "hold_matches: the hold's Project, from another hand-off" env BRIK_RESUME_HANDOFF=T2 BRIK_RESUME_PROJECT=o/r#1 "$BASH" -c 'source "$1"; hold_matches T1 o/r#1' _ "$LIB"
assert_not "hold_matches: another stamp, no Project on the hold" env BRIK_RESUME_HANDOFF=T2 BRIK_RESUME_PROJECT=o/r#1 "$BASH" -c 'source "$1"; hold_matches T1 ""' _ "$LIB"
assert_not "hold_matches: another Project" env BRIK_RESUME_PROJECT=o/r#2 "$BASH" -c 'source "$1"; hold_matches T1 o/r#1' _ "$LIB"
assert_not "hold_matches: no hold at all" env BRIK_RESUME_HANDOFF=T1 BRIK_RESUME_PROJECT=o/r#1 "$BASH" -c 'source "$1"; hold_matches "" o/r#1' _ "$LIB"

echo "── CLAIM_PENDING_DISPATCH — a merged promotion that still owes dispatches (brik-client-portal#7826) ──"
assert_eq "an ordinary claim renders no Pending dispatch row" \
  "" "$(parse_claim_pending_dispatch "$(claim_marker_body h task/dev-1 2026-10-10T00:00:00Z)")"
# shellcheck disable=SC2034  # read by the sourced lib, not by this file
CLAIM_PENDING_DISPATCH="2 migration stem(s), 1 data-op"
assert_eq "without CLAIM_RELEASE_ON_MERGE=1 the knob renders nothing — a merged PR never released that claim anyway" \
  "" "$(parse_claim_pending_dispatch "$(claim_marker_body h task/dev-1 2026-10-10T00:00:00Z)")"
# shellcheck disable=SC2034  # read by the sourced lib, not by this file
CLAIM_RELEASE_ON_MERGE=1
PENDING_BODY="$(claim_marker_body h task/release-promote-1 2026-10-10T00:00:00Z)"
assert_eq "under CLAIM_RELEASE_ON_MERGE=1 it round-trips as a Pending dispatch row" \
  "2 migration stem(s), 1 data-op" "$(parse_claim_pending_dispatch "$PENDING_BODY")"
assert_eq "…and the marker no longer promises release on merge" \
  "no" "$(case "$PENDING_BODY" in *"its PR merged or closed"*) echo yes ;; *) echo no ;; esac)"
assert_eq "…the Pending dispatch row does not disturb the three-field parse_claim contract" \
  "$(printf 'h\ttask/release-promote-1\t2026-10-10T00:00:00Z')" "$(parse_claim "$PENDING_BODY")"
unset CLAIM_PENDING_DISPATCH CLAIM_RELEASE_ON_MERGE
assert_not "parse_claim_pending_dispatch rejects a body that is not a claim" \
  parse_claim_pending_dispatch "just a normal comment"

echo "── claim_handoff_after (#4414) ──"
HO_NDJSON="$(printf '%s\n' \
  '{"id":1,"login":"x","created_at":"2026-10-06T17:49:00Z","body":"<!-- claim -->\n| Since | 2026-10-06T17:49:00Z |"}' \
  '{"id":2,"login":"x","created_at":"2026-10-06T18:29:00Z","body":"<!-- brik-handoff:v1 -->\n## Handoff"}' \
  '{"id":3,"login":"x","created_at":"2026-10-06T19:00:00Z","body":"quoting an old ## Handoff heading is not one"}')"
assert_eq "a hand-off after the claim's Since releases it, and names when" \
  "2026-10-06T18:29:00Z" "$(printf '%s\n' "$HO_NDJSON" | claim_handoff_after 2026-10-06T17:49:00Z)"
assert_not "a hand-off BEFORE the claim does not — the claimant picked up after it" \
  sh -c 'printf "%s\n" "$1" | { . "$2"; claim_handoff_after 2026-10-06T18:30:00Z; }' _ "$HO_NDJSON" "$LIB"
assert_not "a legacy heading in prose is not a hand-off marker" \
  sh -c 'printf "%s\n" "$1" | { . "$2"; claim_handoff_after 2026-10-06T18:45:00Z; }' _ "$HO_NDJSON" "$LIB"
assert_not "an empty Since releases nothing — a malformed claim is the timer's job" \
  sh -c 'printf "%s\n" "$1" | { . "$2"; claim_handoff_after ""; }' _ "$HO_NDJSON" "$LIB"
assert_not "no comments at all releases nothing" \
  sh -c 'printf "" | { . "$1"; claim_handoff_after 2026-10-06T17:49:00Z; }' _ "$LIB"

# ── attribution: only the holder's own hand-off releases its claim (#5072) ──
# All agents post as the operator's login, so the body's session id is the
# only evidence of whose hand-off it is.
ATT_NDJSON="$(printf '%s\n' \
  '{"id":1,"login":"x","created_at":"2026-10-22T14:00:00Z","body":"<!-- claim -->\n| Since | 2026-10-22T14:00:00Z |"}' \
  '{"id":2,"login":"x","created_at":"2026-10-22T14:30:00Z","body":"<!-- brik-handoff:v1 -->\n## Handoff\nSession: `1cf4f135`"}')"
assert_not "a hand-off naming ONLY another session leaves the claim live" \
  sh -c 'printf "%s\n" "$1" | { . "$2"; claim_handoff_after 2026-10-22T14:00:00Z a84db305-1111-2222-3333-444444444444; }' _ "$ATT_NDJSON" "$LIB"
assert_eq "a hand-off naming the holder's session releases it, bare stamp" \
  "2026-10-22T14:30:00Z" "$(printf '%s\n' "$ATT_NDJSON" | claim_handoff_after 2026-10-22T14:00:00Z 1cf4f135-aaaa-bbbb-cccc-dddddddddddd)"
UNATT_NDJSON="$(printf '%s\n' \
  '{"id":2,"login":"x","created_at":"2026-10-22T14:30:00Z","body":"<!-- brik-handoff:v1 -->\n## Handoff\nno session line"}')"
assert_eq "a hand-off naming no session still releases, flagged unattributed" \
  "2026-10-22T14:30:00Z (unattributed hand-off)" "$(printf '%s\n' "$UNATT_NDJSON" | claim_handoff_after 2026-10-22T14:00:00Z a84db305-1111)"
assert_eq "…and stays a bare stamp when no session is supplied (legacy callers)" \
  "2026-10-22T14:30:00Z" "$(printf '%s\n' "$UNATT_NDJSON" | claim_handoff_after 2026-10-22T14:00:00Z)"
PROSE_NDJSON="$(printf '%s\n' \
  '{"id":2,"login":"x","created_at":"2026-10-22T14:30:00Z","body":"<!-- brik-handoff:v1 -->\n## Handoff\n- #5448 claimed by live session `1cf4f135` (brik-mini)\nSession spend: $1 (m; session f4d27093)"}')"
assert_not "prose naming the holder's session is not authorship — it does not release the claim" \
  sh -c 'printf "%s\n" "$1" | { . "$2"; claim_handoff_after 2026-10-22T14:00:00Z 1cf4f135-aaaa; }' _ "$PROSE_NDJSON" "$LIB"
assert_eq "…the Session spend line names the author, who is released" \
  "2026-10-22T14:30:00Z" "$(printf '%s\n' "$PROSE_NDJSON" | claim_handoff_after 2026-10-22T14:00:00Z f4d27093-bbbb)"
assert_eq "handoff_release_verdict: named" "named" "$(handoff_release_verdict 'Session: `1cf4f135`' 1cf4f135-aaaa)"
assert_eq "handoff_release_verdict: other" "other" "$(handoff_release_verdict 'Session: `1cf4f135`' a84db305-aaaa)"
assert_eq "handoff_release_verdict: unattributed" "unattributed" "$(handoff_release_verdict 'no id here' a84db305-aaaa)"

echo "── _ic_entry_repo / _ic_entry_branch ──"
assert_eq "splits a repo-qualified entry" "brikdesigns/brik-llm" "$(_ic_entry_repo brikdesigns/brik-llm:task/x)"
assert_eq "…and its branch, slashes intact" "task/x" "$(_ic_entry_branch brikdesigns/brik-llm:task/x)"
assert_eq "a legacy bare entry has no repo, so the branch probe stays UNKNOWN rather than guessing" \
  "" "$(_ic_entry_repo task/x)"
assert_eq "a legacy bare entry is all branch" "task/x" "$(_ic_entry_branch task/x)"

echo "── claim_age_human ──"
assert_eq "under an hour renders minutes" "42m" "$(claim_age_human 2520)"
assert_eq "over an hour renders hours + minutes" "3h30m" "$(claim_age_human 12600)"

# ── _ic_resolve_ref, in EVERY shell that sources this lib (brik-llm#2798) ─────
#
# /resume step 4.2 tells the operator to `source scripts/lib/issue-claim.sh` and
# $SHELL is /bin/zsh on both machines, so the resolver runs under zsh on the
# gate's primary call path. It used to read captures from $BASH_REMATCH, which
# zsh does not populate — three empty strings, rc 0 — and check_issue_claim then
# reported a claimed ticket as clean. Asserting under bash alone cannot see that,
# so each case runs once per shell.
#
# _ic_repo_slug is stubbed: the bare-number forms would otherwise call
# `gh repo view`, and this suite is contractually network-free (see header).
echo "── _ic_resolve_ref (cross-shell) ──"
RESOLVE_CASES='
a/b#12|0|a b 12
#12|0|stub-owner stub-repo 12
12|0|stub-owner stub-repo 12
a.b/c-d#7|0|a.b c-d 7
a/b|2|
a/b/12|2|
a/b#|2|
a/b#12x|2|
b#12|2|
|2|
a/b12|2|
'

resolve_in_shell() {   # <shell> <ref> → "<rc>|<stdout>"
  "$1" -c '
    source "'"$LIB"'"
    _ic_repo_slug() { printf "stub-owner/stub-repo\n"; }
    out="$(_ic_resolve_ref "$1" 2>/dev/null)"; rc=$?
    printf "%s|%s" "$rc" "$out"
  ' "$1" "$2"
}

# A missing zsh is a loud SKIP, not a failure. This suite is also executed by
# generic runners that own no shell dependency — repro-before-fix runs whatever
# a PR names as its Repro command — and making them all install zsh to stay green
# is a wider tax than the arm is worth. contract-tests.yml (job issue-claim-gate-contract) installs
# zsh explicitly, so CI never actually skips it; the capture-array assertion at
# the end of this section is shell-independent and always runs either way.
SHELLS=(bash)
if command -v zsh >/dev/null 2>&1; then
  SHELLS+=(zsh)
else
  echo "  ⚠ SKIP: zsh not on PATH — the cross-shell arm did NOT run (brik-llm#2798)."
  echo "         contract-tests.yml (job issue-claim-gate-contract) installs zsh; if you are seeing this"
  echo "         line in THAT workflow's log, the install step regressed."
fi

for _sh in "${SHELLS[@]}"; do
  while IFS='|' read -r _ref _want_rc _want_out; do
    [ -n "${_ref}${_want_rc}" ] || continue
    assert_eq "[$_sh] '$_ref' → rc $_want_rc, '$_want_out'" \
      "${_want_rc}|${_want_out}" "$(resolve_in_shell "$_sh" "$_ref")"
  done <<<"$(printf '%s\n' "$RESOLVE_CASES" | sed '/^[[:space:]]*$/d')"
done

# The guard that made the zsh failure loud instead of silent. A resolver that
# emits a partial triple must return non-zero, or check_issue_claim's caller
# guard cannot fire and `gh api repos///issues//comments` gets made.
assert_not "a lone owner with no repo is rc 2, never rc 0 with a partial triple" \
  bash -c "source '$LIB'; _ic_resolve_ref 'a/#12'"
assert_eq "and it prints nothing when it fails" "" \
  "$(bash -c "source '$LIB'; _ic_resolve_ref 'a/#12'" 2>/dev/null || true)"

# Locks the fix's mechanism, not just its output: a reintroduced capture-array
# read would pass every case above under bash and silently break zsh again.
# Matches the USE form only — the prose above the resolver names the array as the
# thing it avoids, and a comment must not fail this.
assert_eq "the lib reads no bash capture array" "0" \
  "$(grep -c '\${BASH_REMATCH\[' "$LIB" || true)"

# The branch-set walkers run on the same zsh call path as the resolver, and the
# obvious ways to split a list are both shell-dependent: zsh does not word-split
# an unquoted expansion in `for x in $list`, and its `read -a` is not bash's. Either
# would pass every bash case above and silently treat a two-branch claim as one
# opaque string under zsh — a rival's branch would then never match, and the gate
# would refuse its own session exactly as #2792 describes.
echo "── branch-set walkers (cross-shell) ──"
for _sh in "${SHELLS[@]}"; do
  assert_eq "[$_sh] claim_is_foreign finds my branch as the SECOND entry in the set" "1" \
    "$("$_sh" -c 'source "$1"; claim_is_foreign brik-mini "a/b:task/x, c/d:task/y" brik-mini task/y; echo $?' _ "$LIB")"
  assert_eq "[$_sh] claim_branch_union appends rather than collapsing the list" \
    "a/b:task/x, c/d:task/y" \
    "$("$_sh" -c 'source "$1"; claim_branch_union "a/b:task/x" "c/d:task/y"' _ "$LIB")"
done

# ── Comment digest (brik-llm#2755) ────────────────────────────────────────────
#
# The digest is the half that would have prevented #2645's duplicate build. Its
# two failure modes are silent, which is why they are locked here:
#
#   - reporting nothing when a comment exists  → the #2645 case, unchanged
#   - reporting something when only a claim exists → fires on every pickup, and a
#     gate that always fires is one nobody reads (the #1485 lesson about the
#     merged-branch warning that was 100% false positives)
#
# comment_digest takes NDJSON on stdin, so these run with no network: the fixture
# IS the payload _ic_fetch_comments produces.
echo "── comment_headline ──"
assert_eq "takes the first meaningful line and strips markdown heading marks" \
  "Context this body predates" \
  "$(comment_headline '## Context this body predates

Rest of the comment.')"
assert_eq "skips a leading HTML marker and the blank line after it" \
  "Handoff — the claim gate is live" \
  "$(comment_headline '<!-- brik-handoff:v1 -->
## Handoff — the claim gate is live')"
assert_eq "collapses internal whitespace runs" "a b c" "$(comment_headline 'a    b  c')"
assert_eq "an all-whitespace body yields empty, and does NOT abort under pipefail" \
  "" "$(comment_headline '

   ')"
assert_eq "truncates with an ellipsis at the cap" "aaaa…" \
  "$(COMMENT_HEADLINE_MAX=4 comment_headline 'aaaaaaaaaa')"

echo "── comment_digest ──"
# A body newer than the issue body — the case AC 2 is about. Every comment
# postdates the brief as FILED, so any non-claim comment qualifies.
NEWER='{"id":1,"login":"nstaner","created_at":"2026-08-26T20:38:46Z","body":"First."}
{"id":2,"login":"someone","created_at":"2026-08-27T16:59:38Z","body":"## Newest\nbody text"}'
# `cut -f1-3` would be wrong here and is the reason report_issue_comments does not
# use it either: cut is line-oriented, so a multi-line body leaks its second line
# into the result. Peel with parameter expansion, exactly as the lib does.
digest_meta() {
  local d count rest login stamp
  d="$(comment_digest)" || return 1
  count="${d%%$'\t'*}"; rest="${d#*$'\t'}"
  login="${rest%%$'\t'*}"; rest="${rest#*$'\t'}"
  stamp="${rest%%$'\t'*}"
  printf '%s\t%s\t%s' "$count" "$login" "$stamp"
}
assert_eq "counts every non-claim comment and picks the NEWEST as the one to read" \
  "2	someone	2026-08-27T16:59:38Z" \
  "$(printf '%s\n' "$NEWER" | digest_meta)"
# Peel the body the way report_issue_comments does — parameter expansion, not
# cut, because the body field carries newlines.
digest_body() {
  local d rest
  d="$(comment_digest)" || return 1
  rest="${d#*$'\t'}"; rest="${rest#*$'\t'}"
  printf '%s' "${rest#*$'\t'}"
}
assert_eq "carries the newest body through with its newlines intact" \
  "Newest" \
  "$(comment_headline "$(printf '%s\n' "$NEWER" | digest_body)")"

# Zero comments — AC 4. Silence is the contract, and rc 1 is how the caller knows
# to stay silent rather than print an empty warning block.
assert_not "an empty comment stream returns non-zero" \
  bash -c "source '$LIB'; printf '' | comment_digest"
assert_eq "an empty comment stream prints nothing at all" "" \
  "$(printf '' | comment_digest || true)"

# A ticket carrying ONLY this lib's own claim marker must read as zero. Otherwise
# every re-pickup reports one comment about itself and the silent case never fires.
CLAIM_ONLY='{"id":3,"login":"nstaner","created_at":"2026-08-27T10:00:00Z","body":"<!-- claim -->\nClaimed"}'
assert_not "a lone claim marker is not a comment a builder needs to read" \
  bash -c "source '$LIB'; printf '%s\n' '$CLAIM_ONLY' | comment_digest"
assert_eq "a claim marker is excluded from the count alongside a real comment" \
  "1	someone	2026-08-27T16:59:38Z" \
  "$(printf '%s\n%s\n' "$CLAIM_ONLY" '{"id":4,"login":"someone","created_at":"2026-08-27T16:59:38Z","body":"real"}' \
     | digest_meta)"
assert_eq "the fixture's marker matches the lib's own constant — a renamed marker must fail here, not silently stop excluding claims" \
  "<!-- claim -->" "$CLAIM_MARKER"

# ── PR lookup never sends a raw branch name (brik-llm#4194) ───────────────────
#
# A space in a `gh api` path does not error — gh never returns. claim-write.sh's
# `(pending — not yet branched)` cell reached that path raw, so every later read
# of the issue hung: promote.sh --prepare for 23 minutes, a manual prod apply
# (brik-client-portal#4619), new-task.sh and claim-probe.sh. The fake gh below
# hangs the same way on any argument carrying a space, and every call runs under
# a kill timer, so a regression FAILS here instead of wedging the suite.
echo "── _ic_pr_state / check_issue_claim — pending-branch claim (#4194) ──"
FAKE="$(mktemp -d "${TMPDIR:-/tmp}/ic-fakegh.XXXXXXXX")"
GH_LOG="$FAKE/calls.log"; : >"$GH_LOG"
cat >"$FAKE/gh" <<'EOF'
#!/usr/bin/env bash
printf '%s\n' "$*" >>"$GH_LOG"
# The PATH argument only: a --jq program legitimately carries spaces.
case "${2:-}" in *" "*) sleep 30; exit 1 ;; esac
case "$1 $2" in
  "api repos/o/r/issues/7/comments") cat "$GH_COMMENTS" ;;
  "api repos/o/r/issues/7")          echo open ;;
  "api repos/o/r/pulls"*)            : ;;
  "repo view")                       echo o/r ;;
esac
EOF
chmod +x "$FAKE/gh"
export GH_LOG

# Kill-timer, not `timeout`: macOS ships none. 10s is ~20x the fake's real cost.
capped() {
  perl -e 'my $t=shift; my $pid=fork; if(!$pid){exec @ARGV} my $end=time+$t;
    while(time<$end){ if(waitpid($pid,1)==$pid){exit($?>>8)} select(undef,undef,undef,0.1) }
    kill "KILL",$pid; exit 124' 10 "$@"
}

assert_eq "the placeholder is the lib's constant — claim-write.sh writes it, the lookup recognises it" \
  "(pending — not yet branched)" "$CLAIM_PENDING_BRANCH"
assert_eq "the placeholder answers none without a network call — no branch means no PR, and none keeps the claim standing" \
  "none" "$(PATH="$FAKE:$PATH" capped bash -c "source '$LIB'; _ic_pr_state o/r \"\$CLAIM_PENDING_BRANCH\"")"
assert_eq "…and gh was never asked" "" "$(cat "$GH_LOG")"

: >"$GH_LOG"
assert_eq "a branch with a space is answered, not hung" \
  "none" "$(PATH="$FAKE:$PATH" capped bash -c "source '$LIB'; _ic_pr_state o/r 'a b'")"
assert_eq "…because it reached gh URL-encoded" \
  "api repos/o/r/pulls?head=o:a%20b&state=all" "$(cut -d' ' -f1-2 "$GH_LOG")"

: >"$GH_LOG"
GH_COMMENTS="$FAKE/comments.ndjson"; export GH_COMMENTS
FRESH_STAMP="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
jq -cn --arg b "$(claim_marker_body rival-host "$CLAIM_PENDING_BRANCH" "$FRESH_STAMP" rival-session)" \
  '{id: 41, login: "nstaner", created_at: "2026-10-05T15:23:37Z", body: $b}' >"$GH_COMMENTS"
( cd "$FAKE" && PATH="$FAKE:$PATH" CLAIM_SESSION_ID=me capped bash -c \
    "source '$LIB'; check_issue_claim o/r#7 task/mine" >/dev/null 2>&1 )
RC=$?
assert_eq "a fresh pending-branch claim by another session REFUSES (rc 1) — it neither hangs (124) nor reads as released (0)" \
  "1" "$RC"
assert_not "…and no gh call carried a raw space" grep -q ' — not' "$GH_LOG"

# ── the release reader: a pending dispatch outlives the merge (#7826) ──
# The pure half above proves the row renders; this proves the reader that
# decides a rival's lane honours it, through the same PR lookup a real run makes.
cat >"$FAKE/gh" <<'EOF'
#!/usr/bin/env bash
case "$1 $2" in
  "api repos/o/r/issues/7")  echo open ;;
  "api repos/o/r/pulls"*)    echo "${GH_PR_STATE:-MERGED}" ;;
esac
EOF
chmod +x "$FAKE/gh"
release_reason_run() {  # <pending> → reason, or "held"
  PATH="$FAKE:$PATH" CLAIM_RELEASE_ON_MERGE=1 capped bash -c \
    "source '$LIB'; _ic_claim_release_reason o r 7 'o/r:task/release-promote-1' '' '' \"\$1\" || echo held" _ "$1"
}
assert_eq "control — a merged promotion with nothing pending frees the lane (the #4434 AC4 rule, unchanged)" \
  "its PR is merged or closed" "$(release_reason_run '')"
assert_eq "a merged promotion with a Pending dispatch keeps the lane — its prod writes run after the merge" \
  "held" "$(release_reason_run '1 migration stem(s)')"
assert_eq "…a CLOSED promotion still frees it — an unmerged promotion dispatches nothing" \
  "its PR is merged or closed" "$(GH_PR_STATE=CLOSED release_reason_run '1 migration stem(s)')"
unset -f release_reason_run
rm -rf "$FAKE"

# ── a second session continuing a claimed branch (brik-llm#4260) ──────────────
#
# Same host, my branch in the claim's set: rule 2 alone read that as my own
# claim, so /resume step 4.2 stayed silent while two sessions wrote to one
# branch (brik-client-portal#4164). --report must warn and still return 0 —
# stacked or follow-up work on the branch is legitimate.
echo "── check_issue_claim --report — same-branch resume by another session (#4260) ──"
FAKE="$(mktemp -d "${TMPDIR:-/tmp}/ic-resume.XXXXXXXX")"
GH_LOG="$FAKE/calls.log"; : >"$GH_LOG"
GH_COMMENTS="$FAKE/comments.ndjson"
cat >"$FAKE/gh" <<'EOF'
#!/usr/bin/env bash
printf '%s\n' "$*" >>"$GH_LOG"
case "$1 $2" in
  "api repos/o/r/issues/7/comments") cat "$GH_COMMENTS" ;;
  "api repos/o/r/issues/7")          echo open ;;
  "repo view")                       echo o/r ;;
esac
EOF
chmod +x "$FAKE/gh"
export GH_LOG GH_COMMENTS
MY_HOST="$(hostname -s 2>/dev/null || echo unknown-host)"
jq -cn --arg b "$(claim_marker_body "$MY_HOST" "o/r:task/shared" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" first-session first-peer)" \
  '{id: 42, login: "nstaner", created_at: "2026-10-05T15:23:37Z", body: $b}' >"$GH_COMMENTS"

resume_as() {
  ( cd "$FAKE" && PATH="$FAKE:$PATH" CLAIM_SESSION_ID="$1" capped bash -c \
      "source '$LIB'; check_issue_claim o/r#7 task/shared --report" >"$FAKE/out" 2>&1 )
  echo $?
}

assert_eq "different-session resume of a claimed branch returns 0 — warn, not block" \
  "0" "$(resume_as second-session)"
assert_ok "…and warns that the ticket is claimed" grep -q 'already claimed by another session' "$FAKE/out"
assert_ok "…naming the claimant's session" grep -q 'Session: first-session' "$FAKE/out"
assert_ok "…and the peer name SendMessage accepts (#4607)" grep -q 'SendMessage to: first-peer' "$FAKE/out"
assert_ok "…and saying my branch is one the claim names" grep -q 'a branch this claim names' "$FAKE/out"

assert_eq "same-session resume returns 0" "0" "$(resume_as first-session)"
assert_not "…and prints no warning" grep -q 'already claimed' "$FAKE/out"

# ── a comment that only QUOTES the marker is not the claim (brik-llm#5673) ────
#
# _ic_find_claim picked "the claim" with a substring match, newest wins, so a
# later /hand-off that quoted the marker shadowed the real claim — and every
# reader read the ticket as unclaimed. The real claim is first in $GH_COMMENTS;
# the quoting comment is newer.
REAL_CLAIM="$(claim_marker_body "$MY_HOST" "o/r:task/shared" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" first-session)"
{
  jq -cn --arg b "$REAL_CLAIM" '{id: 42, login: "nstaner", created_at: "2026-10-05T15:23:37Z", body: $b}'
  jq -cn --arg b "Hand-off: the claim comment starts with ${CLAIM_MARKER} so readers find it." \
    '{id: 43, login: "nstaner", created_at: "2026-10-05T16:00:00Z", body: $b}'
} >"$GH_COMMENTS"
assert_eq "a later comment quoting the marker mid-body does not shadow the real claim" "42" \
  "$( cd "$FAKE" && PATH="$FAKE:$PATH" bash -c "source '$LIB'; _ic_find_claim o r 7" | head -n1 | cut -f1 )"
assert_eq "…and the same on the strict read" "42" \
  "$( cd "$FAKE" && PATH="$FAKE:$PATH" bash -c "source '$LIB'; _ic_find_claim o r 7 strict" | head -n1 | cut -f1 )"
rm -rf "$FAKE"

# ── --fail-closed: an unread claim is not a clear one (brik-llm#4306) ─────────
#
# Every path that cannot read the claim returns 0 by default — right for a
# pickup, wrong for a prod apply, which is why brik-client-portal#4630 had to
# wrap the lib itself. Each path runs in BOTH modes: the default must stay 0
# (pickups fail open, unchanged) and --fail-closed must be 2 — distinct from 1,
# which still means "claimed by a rival".
echo "── check_issue_claim --fail-closed — every unread path, both modes (#4306) ──"
FAKE="$(mktemp -d "${TMPDIR:-/tmp}/ic-failclosed.XXXXXXXX")"
GH_LOG="$FAKE/calls.log"; : >"$GH_LOG"
GH_COMMENTS="$FAKE/comments.ndjson"; : >"$GH_COMMENTS"   # a clear ticket
mkdir -p "$FAKE/bin" "$FAKE/empty"
cat >"$FAKE/bin/gh" <<'EOF'
#!/usr/bin/env bash
printf '%s\n' "$*" >>"$GH_LOG"
case "$1 $2" in
  "api repos/o/r/issues/7/comments")
    [ "${GH_COMMENTS_FAIL:-0}" = "1" ] && exit 1
    cat "$GH_COMMENTS" ;;
  "api repos/o/r/issues/7")          echo open ;;
  "repo view")                       echo o/r ;;
esac
EOF
chmod +x "$FAKE/bin/gh"
export GH_LOG GH_COMMENTS

# <PATH> <prelude> <ref> <mode> → rc; stderr kept in $FAKE/stderr. The prelude
# runs after the lib is sourced, so it can stub a function or empty PATH.
claim_rc() {
  ( cd "$FAKE" && PATH="$1" CLAIM_SESSION_ID=me capped "$BASH" -c \
      'source "$1"; eval "$2"; check_issue_claim "$3" task/mine "$4"' _ "$LIB" "$2" "$3" "$4" \
      >/dev/null 2>"$FAKE/stderr" )
  echo $?
}
said_unread() { grep -q 'the claim was NOT read' "$FAKE/stderr"; }
GHP="$FAKE/bin:$PATH"

# Path 0 — no reference at all. Not one of the issue's four, but the same hole:
# a fail-closed mode that passed an empty ref would fail open on a caller bug.
assert_eq "empty ref, default → 0 (unchanged)" "0" "$(claim_rc "$GHP" ':' '' '')"
assert_eq "empty ref, --fail-closed → 2" "2" "$(claim_rc "$GHP" ':' '' --fail-closed)"
assert_ok "…and says the claim was not read" said_unread

# Path 1 — gh not on PATH (issue-claim.sh, the `command -v gh` guard).
assert_eq "gh missing, default → 0 (unchanged)" "0" \
  "$(claim_rc "$GHP" "PATH='$FAKE/empty'" o/r#7 '')"
assert_eq "gh missing, --fail-closed → 2" "2" \
  "$(claim_rc "$GHP" "PATH='$FAKE/empty'" o/r#7 --fail-closed)"
assert_ok "…and says the claim was not read" said_unread

# Path 2 — the ref does not parse.
: >"$GH_LOG"
assert_eq "unparseable ref, default → 0 (unchanged)" "0" "$(claim_rc "$GHP" ':' 'a/b#12x' '')"
assert_eq "unparseable ref, --fail-closed → 2" "2" "$(claim_rc "$GHP" ':' 'a/b#12x' --fail-closed)"
assert_ok "…and says the claim was not read" said_unread
assert_eq "…and no comments read was attempted for it" "" "$(grep 'comments' "$GH_LOG" || true)"

# Path 3 — a resolver that returns rc 0 with a partial triple. The real resolver
# refuses to (locked above, #2798), so it is stubbed: this guard is the second
# line of defence and has to hold on its own.
PARTIAL="_ic_resolve_ref() { printf ' r 7'; }"
assert_eq "partial triple, default → 0 (unchanged)" "0" "$(claim_rc "$GHP" "$PARTIAL" o/r#7 '')"
assert_eq "partial triple, --fail-closed → 2" "2" "$(claim_rc "$GHP" "$PARTIAL" o/r#7 --fail-closed)"
assert_ok "…and says the claim was not read" said_unread

# Path 4 — the comments read fails. A failed read caches an empty stream, which
# the default reads as "no claim" and then claims over.
export GH_COMMENTS_FAIL=1
: >"$GH_LOG"
assert_eq "comments read fails, default → 0 (unchanged)" "0" "$(claim_rc "$GHP" ':' o/r#7 '')"
assert_ok "…and the default still goes on to claim, as it always did" grep -q -- '-X POST' "$GH_LOG"
: >"$GH_LOG"
assert_eq "comments read fails, --fail-closed → 2" "2" "$(claim_rc "$GHP" ':' o/r#7 --fail-closed)"
assert_ok "…and says the claim was not read" said_unread
assert_not "…and posts no claim over a ticket it could not read" grep -q -- '-X POST' "$GH_LOG"

# Path 4, no-jq arm — _ic_find_claim's fallback read swallows a failure the same
# way. A farm of every system binary EXCEPT jq and gh stands in for a machine
# without jq; the fake gh goes first.
NOJQ="$FAKE/nojq"; mkdir -p "$NOJQ"
for _f in /usr/bin/* /bin/*; do
  case "${_f##*/}" in jq|gh) continue ;; esac
  ln -sf "$_f" "$NOJQ/${_f##*/}" 2>/dev/null || true
done
NOJQP="$FAKE/bin:$NOJQ"
assert_not "precondition: the no-jq farm really has no jq" \
  env PATH="$NOJQP" "$BASH" -c 'command -v jq'
assert_eq "no jq + comments read fails, default → 0 (unchanged)" "0" "$(claim_rc "$NOJQP" ':' o/r#7 '')"
assert_eq "no jq + comments read fails, --fail-closed → 2" "2" "$(claim_rc "$NOJQP" ':' o/r#7 --fail-closed)"
assert_ok "…and says the claim was not read" said_unread
unset GH_COMMENTS_FAIL
assert_eq "no jq + a clear read, --fail-closed → 0 — the fallback does not over-refuse" "0" \
  "$(claim_rc "$NOJQP" ':' o/r#7 --fail-closed)"

# Controls: --fail-closed refuses ONLY what it could not read.
: >"$GH_LOG"
assert_eq "a clear, readable ticket under --fail-closed → 0" "0" "$(claim_rc "$GHP" ':' o/r#7 --fail-closed)"
assert_ok "…and it claims the ticket, as the default mode does" grep -q -- '-X POST' "$GH_LOG"
assert_eq "a cache the CALLER primed (db-migrate-api.sh's pattern) is read, not refused → 0" "0" \
  "$(GH_COMMENTS_FAIL=1 claim_rc "$GHP" "_IC_COMMENTS_KEY='o/r#7'; _IC_COMMENTS_NDJSON=''" o/r#7 --fail-closed)"
jq -cn --arg b "$(claim_marker_body rival-host task/theirs "$(date -u +%Y-%m-%dT%H:%M:%SZ)" rival-session)" \
  '{id: 42, login: "nstaner", created_at: "2026-10-05T15:23:37Z", body: $b}' >"$GH_COMMENTS"
assert_eq "a live rival claim under --fail-closed is still rc 1, not 2 — claimed and unread stay distinct" "1" \
  "$(claim_rc "$GHP" ':' o/r#7 --fail-closed)"

echo "── check_issue_claim — one hand-off, one pickup (brik-llm#6116) ──"
# stdout is the refusal; claim_rc drops it, so this twin keeps it.
claim_out() {  # <prelude> → refusal text, then "rc=<n>"
  ( cd "$FAKE" && PATH="$GHP" CLAIM_SESSION_ID=me capped "$BASH" -c \
      'source "$1"; eval "$2"; check_issue_claim o/r#7 task/mine; echo "rc=$?"' _ "$LIB" "$1" 2>/dev/null )
}
DUP_AT="2026-12-09T03:32:00Z"
jq -cn --arg b "$(claim_marker_body rival-host task/theirs "$(date -u +%Y-%m-%dT%H:%M:%SZ)" rival-session rival-peer "" "$DUP_AT")" \
  '{id: 42, login: "nstaner", created_at: "2026-12-09T12:46:00Z", body: $b}' >"$GH_COMMENTS"
OUT="$(claim_out "export BRIK_RESUME_HANDOFF='$DUP_AT'")"
assert_ok "a rival resumed from the SAME hand-off is named a duplicate pickup" grep -q 'DUPLICATE PICKUP' <<<"$OUT"
assert_ok "…and still refused, rc 1" grep -q '^rc=1$' <<<"$OUT"
OUT="$(claim_out "export BRIK_RESUME_HANDOFF='2026-12-09T09:00:00Z'")"
assert_not "a rival resumed from a DIFFERENT hand-off is an ordinary rival, not a duplicate" grep -q 'DUPLICATE PICKUP' <<<"$OUT"
assert_ok "…and refused all the same, rc 1" grep -q '^rc=1$' <<<"$OUT"
OUT="$(claim_out ':')"
assert_not "new-task.sh (no BRIK_RESUME_HANDOFF) never reads a resumed claim as a duplicate" grep -q 'DUPLICATE PICKUP' <<<"$OUT"

# A hand-off's hold yields only to the /resume of THAT hand-off (brik-llm#5909).
HOLD_AT="2026-12-09T05:00:00Z"
jq -cn --arg b "$(claim_marker_body rival-host task/theirs "$(date -u +%Y-%m-%dT%H:%M:%SZ)" rival-session "" "$HOLD_AT")" \
  '{id: 42, login: "nstaner", created_at: "2026-12-09T12:46:00Z", body: $b}' >"$GH_COMMENTS"
OUT="$(claim_out "export BRIK_RESUME_HANDOFF='$HOLD_AT'")"
assert_ok "the /resume of the hand-off that placed the hold takes it, rc 0" grep -q '^rc=0$' <<<"$OUT"
OUT="$(claim_out "export BRIK_RESUME_HANDOFF='2026-12-09T09:00:00Z'")"
assert_ok "a hold placed by a DIFFERENT hand-off still refuses, rc 1" grep -q '^rc=1$' <<<"$OUT"
assert_ok "…and names the hold it refused on" grep -qF "Held for the /resume of the hand-off posted $HOLD_AT" <<<"$OUT"
OUT="$(claim_out ':')"
assert_ok "a hold refuses new-task.sh (no BRIK_RESUME_HANDOFF), rc 1" grep -q '^rc=1$' <<<"$OUT"

# A hold names its Project: any /resume of that Project takes it, so a
# sibling hand-off posted seconds later cannot strand it (brik-llm#6293).
jq -cn --arg b "$(claim_marker_body rival-host task/theirs "$(date -u +%Y-%m-%dT%H:%M:%SZ)" rival-session "" "$HOLD_AT" "" o/r#100)" \
  '{id: 42, login: "nstaner", created_at: "2026-12-09T12:46:00Z", body: $b}' >"$GH_COMMENTS"
OUT="$(claim_out "export BRIK_RESUME_HANDOFF='2026-12-09T09:00:00Z' BRIK_RESUME_PROJECT='o/r#100'")"
assert_ok "a /resume of the hold's Project takes it from ANOTHER hand-off, rc 0" grep -q '^rc=0$' <<<"$OUT"
OUT="$(claim_out "export BRIK_RESUME_PROJECT='O/R#100'")"
assert_ok "…matched case-folded, as GitHub reads owner/repo" grep -q '^rc=0$' <<<"$OUT"
OUT="$(claim_out "export BRIK_RESUME_HANDOFF='2026-12-09T09:00:00Z' BRIK_RESUME_PROJECT='o/r#101'")"
assert_ok "a /resume of a DIFFERENT Project is refused, rc 1" grep -q '^rc=1$' <<<"$OUT"
assert_ok "…and the refusal names the hold's Project" grep -qF "posted $HOLD_AT on o/r#100" <<<"$OUT"
OUT="$(claim_out ':')"
assert_ok "a Project hold still refuses new-task.sh, rc 1" grep -q '^rc=1$' <<<"$OUT"

# The holder's own refresh — new-task.sh after the /resume claim — carries no
# stamp. Dropping the row there would blind every later pickup.
jq -cn --arg b "$(claim_marker_body "$(hostname -s)" task/mine "$(date -u +%Y-%m-%dT%H:%M:%SZ)" me "" "" "$DUP_AT")" \
  '{id: 42, login: "nstaner", created_at: "2026-12-09T12:46:00Z", body: $b}' >"$GH_COMMENTS"
: >"$GH_LOG"
OUT="$(claim_out ':')"
assert_ok "the holder's own refresh succeeds, rc 0" grep -q '^rc=0$' <<<"$OUT"
assert_ok "…PATCHes in place" grep -q -- '-X PATCH repos/o/r/issues/comments/42' "$GH_LOG"
assert_ok "…and keeps the Resumed from row it had" grep -qF "| Resumed from | \`$DUP_AT\` |" "$GH_LOG"

# Its Scope survives the same refresh: claim-write.sh records the item's files
# there, and the new-task.sh after it sets no CLAIM_SCOPE (brik-llm#6120).
jq -cn --arg b "$(CLAIM_SCOPE='files: `src/a.ts`' claim_marker_body "$(hostname -s)" task/mine "$(date -u +%Y-%m-%dT%H:%M:%SZ)" me)" \
  '{id: 42, login: "nstaner", created_at: "2026-12-09T12:46:00Z", body: $b}' >"$GH_COMMENTS"
: >"$GH_LOG"
OUT="$(claim_out ':')"
assert_ok "the holder's refresh with no CLAIM_SCOPE succeeds, rc 0" grep -q '^rc=0$' <<<"$OUT"
assert_ok "…and keeps the Scope row it had" grep -qF '| Scope | files: `src/a.ts` |' "$GH_LOG"
: >"$GH_LOG"
OUT="$(claim_out "export CLAIM_SCOPE='files: \`src/b.ts\`'")"
assert_ok "…while a CLAIM_SCOPE the caller sets replaces it" grep -qF '| Scope | files: `src/b.ts` |' "$GH_LOG"
rm -rf "$FAKE"

echo "── _ic_warn_if_bot_identity (brik-llm#4063) ──"
# `gh` as a shell function, so this stays inside the suite's no-network rule:
# the only input the helper reads is `gh auth status --json hosts`, so the
# fixture IS the machine state. Key names and values read on the MacBook
# (gh 2.86.0) and brik-mini (2.90.0), 2026-10-08.
#
# The stub refuses a TEXT-mode `auth status` rather than serving it: that form
# prints most of an App token unmasked (#4533), so a revert to it has to fail a
# case here instead of passing off a fixture that holds no token either way.
# The text-mode tally goes to a FILE, not a variable: every call below is made
# inside `$(…)`, and a subshell's increment would never reach this scope — the
# assertion would read 0 forever and pass against the very revert it guards.
_ic_gh_status_fixture=""
_ic_gh_text_mode_log="$(mktemp -t ic-gh-text-mode.XXXXXX)"
gh() {
  if [ "${1:-}" = "auth" ] && [ "${2:-}" = "status" ]; then
    case " $* " in
      *" --json "*) printf '%s\n' "$_ic_gh_status_fixture"; return 0 ;;
      *) echo text-mode >> "$_ic_gh_text_mode_log"; return 1 ;;
    esac
  fi
  return 0
}

_ic_gh_status_fixture='{"hosts":{"github.com":[
  {"active":false,"login":"nstaner","state":"error","tokenSource":"keyring"},
  {"active":true,"login":"brik-ci-bot[bot]","state":"success","tokenSource":"hosts.yml"}
]}}'
WARN="$(_ic_warn_if_bot_identity 2>&1)"
assert_ok "names the active account when it is an App" \
  grep -q 'Active gh account is brik-ci-bot\[bot\]' <<<"$WARN"
assert_ok "…and prints the switch-back command" \
  grep -q 'gh auth switch --hostname github.com --user' <<<"$WARN"

# Control: a human active account must stay silent, or the hint is noise on
# every quota blip and stops meaning "wrong identity".
_ic_gh_status_fixture='{"hosts":{"github.com":[
  {"active":true,"login":"nstaner","state":"success","tokenSource":"keyring"},
  {"active":false,"login":"brik-ci-bot[bot]","state":"error","tokenSource":"hosts.yml"}
]}}'
assert_eq "says nothing when the active account is a human login" "" \
  "$(_ic_warn_if_bot_identity 2>&1)"

# Control: the bot being merely PRESENT is not the fault — only ACTIVE is. A
# live bot sitting inactive beside a live human is the sharpest version of
# that: everything about it is healthy except which one gh would write as.
_ic_gh_status_fixture='{"hosts":{"github.com":[
  {"active":true,"login":"nstaner","state":"success","tokenSource":"keyring"},
  {"active":false,"login":"brik-ci-bot[bot]","state":"success","tokenSource":"hosts.yml"}
]}}'
assert_eq "a present but inactive bot account is not flagged" "" \
  "$(_ic_warn_if_bot_identity 2>&1)"

# #4533: no call above may have used the text form.
assert_eq "the identity probe uses --json, never text-mode gh auth status" "0" \
  "$(wc -l < "$_ic_gh_text_mode_log" | tr -d ' ')"
rm -f "$_ic_gh_text_mode_log"
unset -f gh

# ── renew_issue_claim — the lease is renewed, not merely timed (brik-llm#4550) ──
#
# A claim marker was ALREADY a lease — Host, Session, Since and a TTL
# (CLAIM_STALE_SECONDS, issue-claim.sh:131) — that nothing ever renewed, so it
# decayed into a 12h timer and was wrong in BOTH directions. These cases lock the
# half that makes a per-turn hook safe to run at all:
#
#   · promote-only BY CONSTRUCTION — a session can rewrite only a marker whose
#     Session row is its own id, so there is no path to shortening a rival's lease
#   · only `Since` moves — Host, Branch and Session come back byte-identical,
#     because the row is edited in place rather than re-rendered through
#     claim_marker_body, which would reformat a marker written by another version
#   · the throttle reads and writes NOTHING inside its window — the one property
#     that makes this affordable on every turn of eight concurrent sessions
#
# The call log is the instrument, and it is controlled on both sides: the same
# `$RLOG`, reset the same way, is asserted NON-empty on the renewing path and
# EMPTY on the throttled one. An empty log therefore means "gh was not called",
# never "logging broke".
#
# Offline throughout: a fake `gh` on PATH, a scratch stamp dir, no git.
echo "── renew_issue_claim — lease renewal (brik-llm#4550) ──"
if ! command -v jq >/dev/null 2>&1; then
  FAIL=$((FAIL+1)); FAILED_CASES+=("renew_issue_claim needs jq to build its fixtures")
  echo "  ✗ renew_issue_claim: jq not on PATH — the claim lib needs it too (issue-claim.sh:609)"
else

RFAKE="$(mktemp -d "${TMPDIR:-/tmp}/ic-renew.XXXXXXXX")"
mkdir -p "$RFAKE/bin"
RLOG="$RFAKE/calls.log";       : >"$RLOG"
RBODY="$RFAKE/comments.ndjson"; : >"$RBODY"
RPATCH="$RFAKE/patched.body";   : >"$RPATCH"
RSTAMPS="$RFAKE/stamps"
cat >"$RFAKE/bin/gh" <<'EOF'
#!/usr/bin/env bash
printf '%s\n' "$*" >>"$RLOG"
case "${1:-} ${2:-}" in
  "api -X")
    # gh api -X PATCH repos/o/r/issues/comments/<id> -f body=<body>
    for a in "$@"; do
      case "$a" in body=*) printf '%s' "${a#body=}" >"$RPATCH" ;; esac
    done
    [ "${GH_PATCH_FAIL:-0}" = "1" ] && exit 1
    echo '{}' ;;
  "api repos/o/r/issues/"*"/comments") cat "$RBODY" ;;
esac
EOF
chmod +x "$RFAKE/bin/gh"
export RLOG RBODY RPATCH
RPATH="$RFAKE/bin:$PATH"

# The fixture is the lib's OWN renderer, so a fixture cannot drift from the
# parser — the same reasoning as test-session-heartbeat.sh:24-27.
mk_comment() {  # <id> <body>
  jq -cn --argjson id "$1" --arg b "$2" \
    '{id:$id, login:"nstaner", created_at:"2026-10-08T00:00:00Z", body:$b}'
}

RSESSION=me
RWINDOW=600
# A fresh bash per call: the comment cache (_IC_COMMENTS_KEY) is process-global,
# and a warm cache would hide the very reads these cases count.
renew_run() {  # args… → rc on stdout
  # CLAUDE_CODE_SESSION_ID is cleared alongside it: claim_session_id falls back to
  # it (issue-claim.sh:157-159), and this suite runs INSIDE a Claude session, so an
  # inherited one makes the no-session-id case look like a live session.
  ( cd "$RFAKE" && PATH="$RPATH" \
      CLAIM_SESSION_ID="$RSESSION" \
      CLAUDE_CODE_SESSION_ID="" \
      BRIK_CLAIM_RENEW_DIR="$RSTAMPS" \
      CLAIM_RENEW_THROTTLE_SECONDS="$RWINDOW" \
      capped "$BASH" -c 'source "$1"; shift; renew_issue_claim "$@"' _ "$LIB" "$@" \
      >/dev/null 2>&1 )
  echo $?
}

MINE="$(claim_marker_body brik-mini task/mine "$OLD" me)"

# ── refuses before it reaches the network ────────────────────────────
: >"$RLOG"; RSESSION=""
assert_eq "no session id → 2 — nothing can tell my claim from a rival's" "2" "$(renew_run o/r#7)"
assert_eq "…and gh was never called" "" "$(cat "$RLOG")"
RSESSION=me

: >"$RLOG"
assert_eq "an unparseable ref → 2" "2" "$(renew_run 'a/b#12x')"
assert_eq "…and gh was never called" "" "$(cat "$RLOG")"

# ── renews my own claim, and ONLY the Since row ──────────────────────
rm -rf "$RSTAMPS"; : >"$RLOG"; : >"$RPATCH"
mk_comment 4242 "$MINE" >"$RBODY"
assert_eq "renews a claim this session holds → 0" "0" "$(renew_run o/r#7)"
RENEWED="$(cat "$RPATCH")"
assert_ok "…by PATCHing the marker comment, by id" \
  grep -q '^api -X PATCH repos/o/r/issues/comments/4242' "$RLOG"
assert_eq "…every row but Since comes back byte-identical — the marker is edited in place, never re-rendered" \
  "$(grep -v '^| Since | ' <<<"$MINE")" "$(grep -v '^| Since | ' <<<"$RENEWED")"
assert_eq "…Session survives, so the next renewal still recognises it as mine" \
  "me" "$(parse_claim_session "$RENEWED")"
assert_not "…and Since actually moved" \
  test "$OLD" = "$(parse_claim "$RENEWED" | cut -f3)"

# The whole point of #4550, stated as the before/after it fixes.
assert_ok "the unrenewed 25h-old claim WAS stale — a live session read as abandoned" \
  claim_is_stale "$OLD" "$NOW" 43200
assert_not "…and the renewed one reads LIVE against the real clock" \
  claim_is_stale "$(parse_claim "$RENEWED" | cut -f3)" "$(date +%s)" 43200

# ── Expected release moves with Since, by the claim's own window (#7826) ──
# Rendered with a 1h window; the renewal runs with the 12h default, as the
# heartbeat does, so the second assertion fails if the row is recomputed from
# the caller's CLAIM_STALE_SECONDS instead of the marker.
rm -rf "$RSTAMPS"; : >"$RPATCH"
LANE_MINE="$(CLAIM_SCOPE="1 commit(s)" CLAIM_STALE_SECONDS=3600 claim_marker_body brik-mini task/release-promote-1 "$OLD" me)"
mk_comment 4245 "$LANE_MINE" >"$RBODY"
assert_eq "renews a lane claim that carries Expected release → 0" "0" "$(renew_run o/r#7)"
LANE_RENEWED="$(cat "$RPATCH")"
LR_SINCE="$(claim_stamp_to_epoch "$(parse_claim "$LANE_RENEWED" | cut -f3)")"
LR_EXPECT="$(parse_claim_expected_release "$LANE_RENEWED")"
assert_eq "…Expected release is the NEW Since + the claim's 1h, not the caller's 12h" \
  "3600" "$(( $(claim_stamp_to_epoch "${LR_EXPECT%% *}") - LR_SINCE ))"
assert_eq "…and keeps its suffix" "(unless renewed)" "${LR_EXPECT#* }"
assert_eq "…every other row comes back byte-identical" \
  "$(grep -v -e '^| Since | ' -e '^| Expected release | ' <<<"$LANE_MINE")" \
  "$(grep -v -e '^| Since | ' -e '^| Expected release | ' <<<"$LANE_RENEWED")"
rm -rf "$RSTAMPS"; mk_comment 4242 "$MINE" >"$RBODY"; renew_run o/r#7 >/dev/null

# ── the throttle: zero reads, zero writes, inside the window ─────────
: >"$RLOG"
assert_eq "a second renewal inside the window → 4" "4" "$(renew_run o/r#7)"
assert_eq "…having made ZERO gh calls — this is what makes a per-turn hook affordable" \
  "" "$(cat "$RLOG")"

: >"$RLOG"
assert_eq "--force renews anyway → 0" "0" "$(renew_run --force o/r#7)"
assert_ok "…and the SAME log records it — so the empty log above means not-called, not broken" \
  grep -q 'PATCH' "$RLOG"

RWINDOW=0; : >"$RLOG"
assert_eq "a 0s window renews on the next call — the knob is read at CALL time, never bound at source time" \
  "0" "$(renew_run o/r#7)"
RWINDOW=600

# One stamp per session per ticket: a session holding two tickets must renew both.
: >"$RLOG"
assert_eq "a DIFFERENT ticket is not throttled by the first one's stamp" "0" "$(renew_run o/r#8)"
assert_eq "…two stamps on disk, one per ticket" "2" \
  "$(find "$RSTAMPS" -type f | wc -l | tr -d ' ')"

# ── a rival's claim is read and left exactly as it was ───────────────
rm -rf "$RSTAMPS"; : >"$RLOG"; : >"$RPATCH"
mk_comment 4243 "$(claim_marker_body brik-mini task/theirs "$OLD" rival)" >"$RBODY"
assert_eq "a rival's claim → 3" "3" "$(renew_run o/r#7)"
assert_eq "…and NOTHING was written — promote-only is structural here, not a convention to uphold" \
  "" "$(cat "$RPATCH")"
assert_eq "…no PATCH reached the log at all" "" "$(grep -F -- '-X PATCH' "$RLOG" || true)"

# A second session on the same ticket must still get its own read — the stamp is
# keyed on session AND ticket, so one session's throttle cannot silence another's.
rm -rf "$RSTAMPS"; : >"$RLOG"
mk_comment 4242 "$MINE" >"$RBODY"
renew_run o/r#7 >/dev/null
RSESSION=rival; : >"$RLOG"
assert_eq "another SESSION is not throttled by mine → 3" "3" "$(renew_run o/r#7)"
assert_ok "…it did read, and found nothing of its own" grep -q 'comments' "$RLOG"
RSESSION=me

# ── a marker this lib did not write is not rewritten ─────────────────
rm -rf "$RSTAMPS"; : >"$RPATCH"
mk_comment 4244 "$CLAIM_MARKER
| Session | \`me\` |" >"$RBODY"
assert_eq "a marker with no Since row → 3" "3" "$(renew_run o/r#7)"
assert_eq "…nothing PATCHed — a renewal renews a lease, it never invents one" "" "$(cat "$RPATCH")"

# ── an unclaimed ticket costs one read per WINDOW, not one per turn ──
rm -rf "$RSTAMPS"; : >"$RLOG"; : >"$RBODY"
assert_eq "no marker anywhere → 3" "3" "$(renew_run o/r#7)"
assert_ok "…and it did look" grep -q 'comments' "$RLOG"
: >"$RLOG"
assert_eq "…the miss is stamped too, so the next turn → 4" "4" "$(renew_run o/r#7)"
assert_eq "…with zero gh calls" "" "$(cat "$RLOG")"

# ── a failed write is a retry, not a silent success ──────────────────
rm -rf "$RSTAMPS"
mk_comment 4242 "$MINE" >"$RBODY"
export GH_PATCH_FAIL=1
assert_eq "a PATCH that fails → 1" "1" "$(renew_run o/r#7)"
assert_eq "…and no stamp was written, so the next turn retries rather than waiting out the window" \
  "0" "$(find "$RSTAMPS" -type f 2>/dev/null | wc -l | tr -d ' ')"
unset GH_PATCH_FAIL

# ── positive control ─────────────────────────────────────────────────
# Runs the suite's own assert machinery on a comparison known to be false, in a
# subshell so the counters do not escape. If this ever reports 0 failures, every
# ✓ above is decorative.
RCONTROL="$( FAIL=0; PASS=0; FAILED_CASES=(); assert_eq "control" "a" "b" >/dev/null 2>&1; echo "$FAIL" )"
assert_eq "positive control — assert_eq reports a false comparison as a failure" "1" "$RCONTROL"

rm -rf "$RFAKE"
unset -f renew_run mk_comment
fi

echo ""
if [ "$FAIL" -gt 0 ]; then
  echo "── issue-claim: $PASS passed, $FAIL failed"
  for c in "${FAILED_CASES[@]}"; do echo "    ✗ $c"; done
  exit 1
fi
echo "── issue-claim: $PASS passed, 0 failed"
