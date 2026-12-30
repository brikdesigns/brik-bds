#!/usr/bin/env bash
# issue-claim.sh — refuse a pickup when another session already claimed the ticket.
#
# Sourced by new-task.sh after the overlap gate, and callable standalone by
# /resume. Closes brik-bds#1541 (the claim slice of brik-llm#1485).
#
# Why a marker comment and not the assignee: every session on this fleet
# authenticates as the SAME login (`gh api user -q .login` → nstaner on both),
# so `--add-assignee @me` is byte-identical for two colliding sessions and
# cannot discriminate. The claim therefore carries host + branch + timestamp.
# The assignee is still set by new-task.sh, but only for board visibility.
#
# Why staleness instead of an explicit release: nothing reliably runs a release
# step — a session dies, a worktree is abandoned, a laptop sleeps. A claim that
# needed releasing would wedge the ticket permanently. Ageing out is the failure
# mode that self-heals.
#
# But a timer is not the only alternative to an explicit release (brik-llm#2204).
# Two signals are authoritative for "that work is over" and neither needs the
# dead session's cooperation: the ISSUE is closed, and every branch the claim
# names has a PR that is MERGED or CLOSED. They are consulted only when the gate
# is about to refuse — see _ic_claim_release_reason — so the common path (no
# claim, my own claim, an already-timed-out claim) still costs exactly the one
# comments read it always did. The 12h timer stays as the fallback for the case
# it is genuinely good at: a session that died leaving no PR.
#
# A third signal costs nothing at all (brik-llm#4414): a `<!-- brik-handoff`
# comment on the same issue, posted AFTER the claim's Since. A hand-off is
# session close (rag:handoff-discipline), so its claim is over. It is read from
# the comments the gate already fetched, and it is the rule
# resume-supersede-check.sh:250-256 already applied — before it, that gate said
# "handed off from — proceed" and this one refused the same pickup over the same
# marker. The write half is release_issue_claim, which /hand-off runs through
# `claim-write.sh --release`; this rule is the backstop for a session that
# handed off without it.
#
# BRANCH-GONE IS DELIBERATELY NOT A SIGNAL ON ITS OWN, and #2204 asked for it.
# `git ls-remote` cannot tell "merged and reaped" from "created by new-task.sh
# and never pushed" — and the never-pushed window is the entire reason this gate
# exists. CLAUDE.md: the claim is "the ONLY gate that sees a session which has
# not pushed", because the overlap gate keys on the issue number in a branch name
# and new-task.sh names branches task/<slug> without it (#2514). On 2026-08-27
# #2645 was built twice inside exactly that window — the winner's branch was not
# pushed until its PR opened, 11 minutes after the loser's branch existed.
# Releasing on an absent remote branch would have un-gated that collision.
# The PR lookup covers every case #2204 actually evidenced: its brik-bds example
# had the branch deleted AND PR #1784 merged. Branch gone with no PR at all reads
# as UNKNOWN and keeps blocking, with the timer as the ceiling.
#
# Why this matters more than the lost time: `NEW_TASK_STEAL_CLAIM=1` is the
# override for "the other session is genuinely gone", and a gate that cries wolf
# teaches the reflex. One brik-bds session used it three times in an hour, every
# refusal naming work that was already merged. A safety gate an agent learns to
# bypass by reflex is worse than no gate.
#
# WHAT IDENTIFIES A CLAIMANT (the decision brik-llm#2792 asked to be recorded):
# host + SESSION ID + a SET of branches, in that precedence.
#
#   1. Same session id → same session, whatever repo or branch it is standing in.
#      Both ids known and DIFFERENT → foreign, whatever host or branch (#4260).
#   2. Else (an id missing on either side) same host AND the branch is in the
#      claim's branch set → my own claim.
#   3. Else foreign.
#
# Rule 1's second half closes the case rule 2 could not see: on 2026-09-22 two
# sessions on brik-mini both wrote to task/hybrid-rpc-query-len-cap
# (brik-client-portal#4164) — same host, a branch in the claim's set, so the
# second read the first's claim as its own. It also stops two sessions' pickups
# matching each other through claim-write.sh's shared placeholder branch.
#
# Host+branch alone was wrong for a case that is routine, not exotic: this lib
# and issue-overlap.sh are canon in brik-llm and twin-synced to consumers, so ONE
# session working ONE ticket legitimately needs TWO branches in TWO repos, and
# the gate read the second as a rival. The only exit was STEAL_CLAIM, which is
# semantically wrong twice — nothing is being stolen, and the steal REWRITES the
# marker onto the consumer branch, silently dropping the canon branch's claim
# while it is still mid-build. Rule 1 removes that path entirely; the claim now
# accumulates branches instead of replacing them.
#
# Session id is CLAUDE_CODE_SESSION_ID, the same variable session-cost.py keys
# the spend ledger on (scripts/claude-tools/session-cost.py:115). It is absent
# for a hand-run `new-task.sh` and in CI, so rule 1 is skipped when either side
# is empty and the gate falls back to rule 2 — the pre-#2792 behaviour. Two
# genuinely distinct sessions on one host carry distinct ids, so this never
# widens into "same host always allowed".
#
# The pure decision functions live at the top so a test can exercise them
# without touching the network. new-task.sh refuses to run outside the primary
# worktree, so anything inline there is untestable — the same reason
# overlap-filters.sh exists.
#
# It also carries the COMMENT DIGEST (brik-llm#2755), because the two read the
# same endpoint. Nothing in the pickup path read a queued issue's own comments:
# /resume reads handoff comments on the UMBRELLA, and new-task.sh --issue read
# the issue's state and size:* label and never its comments. So a session built
# against the body — the brief as FILED — while the comments held what had
# happened since. On 2026-08-27 that cost a full duplicate build of #2645, whose
# 18-hour-old comment already held three completed AC runs and an explicit
# refutation of the issue's own prediction. The claim gate closes the race; this
# closes the half that made the duplication certain regardless of who won it.
#
# Usage (sourced):
#   source scripts/lib/issue-claim.sh
#   check_issue_claim "1541" "task/tooling-issue-claim-gate"   # refuses or claims
#   check_issue_claim "1541" "$branch" --fail-closed           # same, but refuses
#                                                              # when it cannot read
#   report_issue_comments "1541"                               # digest + prompt
#   report_issue_comments "1541" --report                      # digest, no prompt
#   release_issue_claim "brikdesigns/brik-llm#1541"            # drop MY claim
#
# Call check_issue_claim FIRST when you want both: it primes the comment cache,
# so the digest costs zero additional API calls.
#
# Exit / return codes (sourced mode):
#   0  clear to proceed (no claim, my own claim, or a stale one)
#   1  a live claim from another session — caller should abort
#   2  --fail-closed only: the claim could NOT be read — caller should abort
#
# FAIL-OPEN IS THE DEFAULT, AND IT IS DELIBERATE (brik-llm#4306). A pickup that
# cannot read the claim — gh missing, a bad ref, a failed comments read — warns
# and proceeds, because a flaky network must not block work. An ENFORCING caller
# (a prod apply, a promotion lane) needs the opposite: an unreadable claim is not
# a clear one. `--fail-closed` gives it that without a wrapper of its own — before
# it, brik-client-portal#4630 had to re-read the comments itself to get there.

# shellcheck disable=SC2148  # sourced

CLAIM_MARKER='<!-- claim -->'
# 12h: longer than any real task sitting idle mid-session, short enough that an
# abandoned worktree does not wedge the ticket until someone notices.
#
# Per-caller override, same shape as CLAIM_RELEASE_ON_MERGE below: a prod lane
# is not a dev session, and 12h idle on a write lock is not "abandoned
# eventually", it is "blocking everyone for half a day" (brik-llm#4606). The
# promotion lane (brik-client-portal#4435, `promote.sh`) sets this to 3600 —
# one go's writes, not a session's lifetime — immediately before sourcing this
# file, same place it sets CLAIM_RELEASE_ON_MERGE=1. Set it per-caller, never
# globally: the 43200s default below still governs every ordinary ticket claim.
CLAIM_STALE_SECONDS="${CLAIM_STALE_SECONDS:-43200}"
# The branch cell claim-write.sh writes before new-task.sh has cut a branch. It
# lives here, not in claim-write.sh, because the PR lookup below must recognise
# it: interpolated raw into a gh api path, its spaces hang gh forever, and every
# later read of that issue hung with it (brik-llm#4194).
CLAIM_PENDING_BRANCH='(pending — not yet branched)'

# Opt-in: does a MERGED PR end the claim? Default 0 — see claim_is_released's
# header for why a merged PR normally means "still building", not "done".
#
# The one shape that genuinely differs is a lane where the claim is scoped to a
# SINGLE PR and that PR's merge IS the completion — `promote.sh`'s staging→main
# promotion in brik-client-portal (#4434 AC4), where the lane must free the
# moment the promotion lands. A dev session is multi-PR (`Part of #N`); a
# promotion is one-PR-per-promotion. Set it per-caller, never globally.
CLAIM_RELEASE_ON_MERGE="${CLAIM_RELEASE_ON_MERGE:-0}"

# How long a renewal is good for (brik-llm#4550). 600s against the 43200s TTL is
# a 72x margin, so the lease cannot lapse even if seventy consecutive renewals
# fail. The window is not about freshness — it is about cost: the renewal runs
# from the UserPromptSubmit hook, on every turn of every session, and this fleet
# runs eight at once. Inside the window renew_issue_claim reads nothing and
# writes nothing.
CLAIM_RENEW_THROTTLE_SECONDS="${CLAIM_RENEW_THROTTLE_SECONDS:-600}"

# Opt-in, empty by default: what is this go FOR? A blocked session reading a
# ticket claim can safely wait out the 12h timer; a blocked session reading the
# PROMOTION lane cannot, because that lane gates every other session's prod
# write (brik-llm#4606). Set by the caller before claiming — `promote.sh`
# writes the payload it is about to prepare — and rendered into the marker as
# a `Scope` row plus the computed `Expected release` (Since + CLAIM_STALE_SECONDS),
# so the reader sees what is being written and roughly when the lane frees,
# without needing to read the holder's own session. Unset, the marker carries
# neither row — the pre-#4606 shape, unchanged for an ordinary ticket claim.
CLAIM_SCOPE="${CLAIM_SCOPE:-}"

# Opt-in, empty by default: work the claim still owes after its PR merges
# (brik-client-portal#7826). Under CLAIM_RELEASE_ON_MERGE=1 a merged PR frees the
# lane, but a promotion that carries a migration stem or a data-op is not done at
# its merge — each `migrate.yml only=` / `data-ops.yml` dispatch runs after it,
# and those are the prod writes the lane exists to serialise. Set by the caller
# (`promote.sh`, on an operator-go body) and rendered as a `Pending dispatch`
# row; a reader then keeps the claim on a MERGED PR. Everything else still
# releases it: a CLOSED PR, the holder's hand-off, an explicit
# `claim-write.sh --release`, and the lease running out.
CLAIM_PENDING_DISPATCH="${CLAIM_PENDING_DISPATCH:-}"

# A hold is the claim /hand-off leaves on its `Next:` item (brik-llm#5832). A
# posted hand-off releases its claims, so the item looks free until the operator
# runs /resume, and a session pulling from the NOW lane in that gap takes it. The
# hold is a claim marker with a `Hold for` row naming the hand-off, so every
# reader that already refuses on a claim (check_issue_claim, claim-probe.sh,
# claim-write.sh) refuses it too. Only the /resume of THAT hand-off passes
# (BRIK_RESUME_HANDOFF, set by claim-write.sh --resume-handoff), or, when the
# hold has a `Hold project` row, any /resume of that Project (BRIK_RESUME_PROJECT,
# --resume-project; brik-llm#6293: two hand-offs 8 s apart on one Project left
# the first one's Next held for a stamp no pickup would ever carry). It ages out at
# 4 h, not 12h: a hold is a bridge to the next /resume, not a lease on work. It
# was 30 min until #5877: 18 of 50 measured pickups arrived inside that, 37 of 50
# inside 4 h (brik-mini, 2026-11-15 → 2026-11-29).
CLAIM_HOLD_SECONDS="${CLAIM_HOLD_SECONDS:-14400}"

# ── Pure helpers (no network, no git) ──────────────────────────────

# This session's identity. Host discriminates the two machines; branch
# discriminates two sessions on the same machine, which is the case that
# actually collided (both worktrees on brik-mini).
claim_identity() {
  printf '%s\t%s' "$(hostname -s 2>/dev/null || echo unknown-host)" "${1:-unknown-branch}"
}

# The running session's id, or empty. CLAIM_SESSION_ID exists so the contract
# test can drive both sides without a real Claude session in the environment.
claim_session_id() {
  printf '%s' "${CLAIM_SESSION_ID:-${CLAUDE_CODE_SESSION_ID:-}}"
}

# The running session's harness peer name — what ListAgents shows and what
# SendMessage accepts (brik-llm#4607). A claim carries the session UUID, which no
# peer can address; the name is in the harness's own record,
# ~/.claude/sessions/<CLAUDE_PID>.json `.name`. Empty when unreadable (no jq, not
# a Claude session, record gone), and the marker then omits the row. Restricted to
# the characters a name is made of, so a hostile or odd record cannot put markup
# or a table break into a comment. CLAIM_PEER_NAME exists for the same reason as
# CLAIM_SESSION_ID: the contract test has no real harness record to read.
claim_peer_name() {
  local name="${CLAIM_PEER_NAME:-}" rec
  if [ -z "$name" ] && [ -n "${CLAUDE_PID:-}" ] && command -v jq >/dev/null 2>&1; then
    rec="${CLAUDE_SESSIONS_DIR:-$HOME/.claude/sessions}/${CLAUDE_PID}.json"
    [ -r "$rec" ] && name="$(jq -r '.name // empty' "$rec" 2>/dev/null || true)"
  fi
  case "$name" in
    ''|*[!A-Za-z0-9._-]*) return 0 ;;
  esac
  printf '%s' "$name"
}

# Strip leading and trailing spaces. Parameter expansion only — `read -a` and
# `[[ =~ ]]` both behave differently under zsh, which is $SHELL on both machines
# and the shell /resume sources this lib from (brik-llm#2798).
_ic_trim() {
  local s="${1:-}"
  while [ "${s# }" != "$s" ]; do s="${s# }"; done
  while [ "${s% }" != "$s" ]; do s="${s% }"; done
  printf '%s' "$s"
}

# A branch entry is `owner/repo:branch`, or a bare `branch` for a marker written
# before brik-llm#2792. Git refnames cannot contain a colon, so the split is
# unambiguous. The repo qualifier is what lets the lifetime checks look the
# branch up at all when the claimant was standing in a different repo.
_ic_entry_branch() { printf '%s' "${1#*:}"; }
_ic_entry_repo()   { case "${1:-}" in *:*) printf '%s' "${1%%:*}" ;; *) printf '' ;; esac; }

claim_marker_body() {
  local host="${1:?}" branches="${2:?}" stamp="${3:?}" session="${4:-}" peer="${5:-}" hold_for="${6:-}"
  local resumed_from="${7:-}" hold_project="${8:-}"
  local BT='`' cell="" rest="$branches" entry session_row="" peer_row="" resumed_row=""
  while [ -n "$rest" ]; do
    case "$rest" in
      *,*) entry="${rest%%,*}"; rest="${rest#*,}" ;;
      *)   entry="$rest";       rest="" ;;
    esac
    entry="$(_ic_trim "$entry")"
    [ -n "$entry" ] || continue
    cell="${cell:+$cell, }${BT}${entry}${BT}"
  done
  # Omitted rather than rendered empty when there is no session id, so a
  # hand-run pickup writes exactly the marker it wrote before brik-llm#2792.
  [ -n "$session" ] && session_row="| Session | ${BT}${session}${BT} |"
  # The harness peer name (brik-llm#4607): the address SendMessage takes, which
  # the session id is not. Omitted when unknown, same as the Session row.
  [ -n "$peer" ] && peer_row="| Peer | ${BT}${peer}${BT} |"
  # The hand-off a /resume pickup came from (brik-llm#6116): a second pickup of
  # the same hand-off reads it and stops, instead of building beside the first.
  [ -n "$resumed_from" ] && resumed_row="| Resumed from | ${BT}${resumed_from}${BT} |"
  # The marker states the release rule the reader will actually be judged by,
  # so it tracks CLAIM_RELEASE_ON_MERGE rather than hard-coding the default.
  local release_rule merged_note
  local pending_row=""
  if [ "${CLAIM_RELEASE_ON_MERGE:-0}" = "1" ] && [ -n "${CLAIM_PENDING_DISPATCH:-}" ]; then
    release_rule="every branch above has its PR closed without merging, the holder releases it"
    merged_note="This lane runs with ${BT}CLAIM_RELEASE_ON_MERGE=1${BT}, but its merge is not its completion: the ${BT}Pending dispatch${BT} row runs after it."
    pending_row="| Pending dispatch | ${CLAIM_PENDING_DISPATCH} |"
  elif [ "${CLAIM_RELEASE_ON_MERGE:-0}" = "1" ]; then
    release_rule="every branch above has its PR merged or closed"
    merged_note="This lane runs with ${BT}CLAIM_RELEASE_ON_MERGE=1${BT}: the claim is scoped to one PR, and that PR's merge IS its completion."
  else
    release_rule="every branch above has its PR closed without merging"
    merged_note="A **merged** PR does not end this claim — ${BT}Part of #N${BT} is the normal shape of a session that lands one PR and keeps building."
  fi
  # Scope + Expected release (brik-llm#4606): opt-in via CLAIM_SCOPE, so an
  # ordinary ticket claim renders exactly as before. A blocked session should
  # not have to guess what a prod-lane holder is writing or when it frees —
  # the scope names the go, the expected release is Since + CLAIM_STALE_SECONDS,
  # best-effort (an unparseable stamp just omits the row, never blocks on it).
  local scope_row="" expect_row=""
  if [ -n "${CLAIM_SCOPE:-}" ]; then
    scope_row="| Scope | ${CLAIM_SCOPE} |"
    local since_epoch expect_stamp
    if since_epoch="$(claim_stamp_to_epoch "$stamp" 2>/dev/null)" \
         && expect_stamp="$(claim_epoch_to_stamp $(( since_epoch + CLAIM_STALE_SECONDS )) 2>/dev/null)"; then
      expect_row="| Expected release | ${expect_stamp} (unless renewed) |"
    fi
  fi
  if [ -n "$hold_for" ]; then
    local hold_expiry="" hold_epoch
    if hold_epoch="$(claim_stamp_to_epoch "$stamp" 2>/dev/null)"; then
      hold_expiry="$(claim_epoch_to_stamp $(( hold_epoch + CLAIM_HOLD_SECONDS )) 2>/dev/null)" || hold_expiry=""
    fi
    # The Project the hand-off was posted on (brik-llm#6293): any /resume of
    # that Project may take the hold, so two hand-offs seconds apart on one
    # Project never strand each other's Next item behind an unreachable stamp.
    local project_row="" taker="the /resume of the hand-off posted at ${BT}${hold_for}${BT}"
    if [ -n "$hold_project" ]; then
      project_row="| Hold project | ${BT}${hold_project}${BT} |"
      taker="any /resume of ${BT}${hold_project}${BT}"
    fi
    cat <<EOF
${CLAIM_MARKER}
🤖 **Held for /resume** — a hand-off named this ticket as its ${BT}Next:${BT} item.

| | |
| --- | --- |
| Host | ${BT}${host}${BT} |
| Branch | ${cell} |
${session_row:+${session_row}
}${peer_row:+${peer_row}
}| Since | ${stamp} |
| Hold for | ${BT}${hold_for}${BT} |
${project_row:+${project_row}
}${hold_expiry:+| Expected release | ${hold_expiry} (hold) |
}
Another session's pickup of this ticket is refused until ${taker} takes it, or the hold ages out (${CLAIM_HOLD_SECONDS}s). Never renewed.
EOF
    return 0
  fi
  cat <<EOF
${CLAIM_MARKER}
🤖 **Claimed** — a session is working this ticket.

| | |
| --- | --- |
| Host | \`${host}\` |
| Branch | ${cell} |
${session_row:+${session_row}
}${peer_row:+${peer_row}
}| Since | ${stamp} |
${resumed_row:+${resumed_row}
}${scope_row:+${scope_row}
}${expect_row:+${expect_row}
}${pending_row:+${pending_row}
}
Another session's \`new-task.sh\` will refuse this ticket until this issue closes, ${release_rule}, or the claim ages out (${CLAIM_STALE_SECONDS}s). Rewritten in place on each pickup — never a second comment. ${merged_note}

One session working two repos (a canon lib plus its twin) adds its second branch to the row above; it is not a second claimant.

Still refused by a session that is genuinely gone? \`NEW_TASK_STEAL_CLAIM=1\` overrides, loudly, and names the branches it displaces.
EOF
}

# Echo "host<TAB>branch-cell<TAB>stamp" from a marker comment body. Silent +
# non-zero when the body is not a claim, so a caller can test the return.
#
# The branch cell may hold several comma-separated entries since brik-llm#2792;
# backticks are stripped here so callers never have to know how it is rendered.
parse_claim() {
  local body="${1:-}" host branch stamp
  case "$body" in
    *"$CLAIM_MARKER"*) : ;;
    *) return 1 ;;
  esac
  # Pull the table cells. Anchored on the row label so column order changes in
  # the rendered table cannot silently shift what is parsed.
  host="$(printf '%s\n' "$body"   | sed -n 's/^| Host | `\(.*\)` |$/\1/p'   | head -1)"
  branch="$(printf '%s\n' "$body" | sed -n 's/^| Branch | \(.*\) |$/\1/p'   | head -1 | tr -d '`')"
  stamp="$(printf '%s\n' "$body"  | sed -n 's/^| Since | \(.*\) |$/\1/p'    | head -1)"
  [ -n "$host" ] && [ -n "$branch" ] && [ -n "$stamp" ] || return 1
  printf '%s\t%s\t%s' "$host" "$branch" "$stamp"
}

# The claimant's session id, or empty for a pre-#2792 marker. Separate from
# parse_claim so the three-field contract every caller already peels stays put.
parse_claim_session() {
  local body="${1:-}"
  case "$body" in
    *"$CLAIM_MARKER"*) : ;;
    *) return 1 ;;
  esac
  printf '%s\n' "$body" | sed -n 's/^| Session | `\(.*\)` |$/\1/p' | head -1
}

# The claimant's harness peer name, or empty for a marker written before
# brik-llm#4607 or by a session whose name was unreadable.
parse_claim_peer() {
  local body="${1:-}"
  case "$body" in
    *"$CLAIM_MARKER"*) : ;;
    *) return 1 ;;
  esac
  printf '%s\n' "$body" | sed -n 's/^| Peer | `\(.*\)` |$/\1/p' | head -1
}

# The go's scope, or empty when the claimant did not set CLAIM_SCOPE (an
# ordinary ticket claim). Same shape as parse_claim_session.
# Echo the hand-off created_at a hold was placed for; empty for an ordinary claim.
parse_claim_hold() {
  local body="${1:-}"
  case "$body" in
    *"$CLAIM_MARKER"*) : ;;
    *) return 1 ;;
  esac
  printf '%s\n' "$body" | sed -n 's/^| Hold for | `\(.*\)` |$/\1/p' | head -1
}

# Echo the Project ref a hold names (brik-llm#6293); empty for a hold written
# before it, which only the exact hand-off stamp can take.
parse_claim_hold_project() {
  local body="${1:-}"
  case "$body" in
    *"$CLAIM_MARKER"*) : ;;
    *) return 1 ;;
  esac
  printf '%s\n' "$body" | sed -n 's/^| Hold project | `\(.*\)` |$/\1/p' | head -1
}

# Is a hold this pickup's to take? (brik-llm#6293) hold_matches <hold_for> <hold_project>
# True when BRIK_RESUME_HANDOFF is the hold's own stamp, or BRIK_RESUME_PROJECT
# names the Project the hold was placed for. Refs compare case-folded.
hold_matches() {
  local hold="${1:-}" project="${2:-}"
  [ -n "$hold" ] || return 1
  [ -n "${BRIK_RESUME_HANDOFF:-}" ] && [ "$BRIK_RESUME_HANDOFF" = "$hold" ] && return 0
  [ -n "$project" ] && [ -n "${BRIK_RESUME_PROJECT:-}" ] || return 1
  [ "$(printf '%s' "$project" | tr '[:upper:]' '[:lower:]')" = \
    "$(printf '%s' "$BRIK_RESUME_PROJECT" | tr '[:upper:]' '[:lower:]')" ]
}

# Echo the hand-off created_at a /resume pickup claimed from; empty for any
# other claim (brik-llm#6116).
parse_claim_resumed() {
  local body="${1:-}"
  case "$body" in
    *"$CLAIM_MARKER"*) : ;;
    *) return 1 ;;
  esac
  printf '%s\n' "$body" | sed -n 's/^| Resumed from | `\(.*\)` |$/\1/p' | head -1
}

parse_claim_scope() {
  local body="${1:-}"
  case "$body" in
    *"$CLAIM_MARKER"*) : ;;
    *) return 1 ;;
  esac
  printf '%s\n' "$body" | sed -n 's/^| Scope | \(.*\) |$/\1/p' | head -1
}

# The computed Expected release stamp, or empty when there is no Scope row to
# have derived it from.
parse_claim_expected_release() {
  local body="${1:-}"
  case "$body" in
    *"$CLAIM_MARKER"*) : ;;
    *) return 1 ;;
  esac
  printf '%s\n' "$body" | sed -n 's/^| Expected release | \(.*\) |$/\1/p' | head -1
}

# What the claim still owes after its PR merges, or empty (#7826).
parse_claim_pending_dispatch() {
  local body="${1:-}"
  case "$body" in
    *"$CLAIM_MARKER"*) : ;;
    *) return 1 ;;
  esac
  printf '%s\n' "$body" | sed -n 's/^| Pending dispatch | \(.*\) |$/\1/p' | head -1
}

# ISO-8601 Zulu → epoch seconds. BSD date (macOS, both operator machines) and
# GNU date (ubuntu CI) take incompatible flags, so try BSD then fall back.
# Echoes nothing and returns non-zero on an unparseable stamp — a claim we
# cannot date is treated as stale by the caller rather than blocking forever.
claim_stamp_to_epoch() {
  local stamp="${1:-}" out
  [ -n "$stamp" ] || return 1
  out="$(date -u -j -f '%Y-%m-%dT%H:%M:%SZ' "$stamp" +%s 2>/dev/null)" \
    || out="$(date -u -d "$stamp" +%s 2>/dev/null)" \
    || return 1
  [ -n "$out" ] || return 1
  printf '%s' "$out"
}

# The inverse of claim_stamp_to_epoch — needed to render a claim's computed
# `Expected release` (Since + CLAIM_STALE_SECONDS) as an ISO-8601 Zulu stamp,
# same BSD-then-GNU fallback.
claim_epoch_to_stamp() {
  local epoch="${1:-}" out
  [ -n "$epoch" ] || return 1
  out="$(date -u -r "$epoch" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null)" \
    || out="$(date -u -d "@${epoch}" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null)" \
    || return 1
  [ -n "$out" ] || return 1
  printf '%s' "$out"
}

# Clock-skew tolerance. A claim stamped slightly AHEAD of the reader's clock is
# still live — the two machines are not NTP-locked to the second, and treating
# any future stamp as stale meant a 1-second drift silently voided a live claim,
# i.e. the gate stopped gating. Caught in testing on 2026-07-29: age was -1.
# Beyond this, a future stamp is bogus data rather than skew, and a claim we
# cannot date must never wedge a ticket.
CLAIM_SKEW_SECONDS="${CLAIM_SKEW_SECONDS:-300}"

# 0 = stale (does not block).
claim_is_stale() {
  # `then_epoch`, not `then`: shellcheck reads `then=` as the shell keyword and
  # raises SC1010, and brik-llm's pre-commit runs at --severity=warning. Renamed
  # here (canon) and re-synced to brik-bds in the same change — brik-llm#2676.
  local stamp="${1:-}" now="${2:?}" window="${3:?}" then_epoch age
  then_epoch="$(claim_stamp_to_epoch "$stamp")" || return 0
  age=$(( now - then_epoch ))
  # Wildly future → unusable stamp → stale.
  [ "$age" -lt $(( -1 * CLAIM_SKEW_SECONDS )) ] && return 0
  # Within skew tolerance (age between -SKEW and 0) → fresh, so it still blocks.
  [ "$age" -lt 0 ] && return 1
  [ "$age" -ge "$window" ]
}

# The window a claim was written with, read off its own marker (brik-client-portal#9074):
# `Expected release` − `Since` when the claimant wrote a Scope row, else the
# default given. A reader's CLAIM_STALE_SECONDS is the reader's, not the
# claimant's: the promotion lane writes a 1h lease (promote.sh sets 3600),
# claim-probe.sh and lane-line.sh read it from a 12h shell, and the lane sat
# refused for 10h behind a dead session whose marker said `Ends:` 1h. A hold's
# `Expected release | … (hold)` is not a lease; its window stays
# CLAIM_HOLD_SECONDS, chosen by the caller. Same arithmetic as the renewal's
# Expected release in renew_issue_claim.
claim_window_of_body() {
  local body="${1:-}" default="${2:?}" since expect since_epoch expect_epoch
  expect="$(parse_claim_expected_release "$body" 2>/dev/null)"
  case "$expect" in
    *"(unless renewed)") expect="${expect%% *}" ;;
    *) printf '%s' "$default"; return 0 ;;
  esac
  since="$(parse_claim "$body" 2>/dev/null | cut -f3)"
  if since_epoch="$(claim_stamp_to_epoch "$since" 2>/dev/null)" \
     && expect_epoch="$(claim_stamp_to_epoch "$expect" 2>/dev/null)" \
     && [ "$expect_epoch" -gt "$since_epoch" ]; then
    printf '%s' "$(( expect_epoch - since_epoch ))"
  else
    printf '%s' "$default"
  fi
}

# 0 = this claim belongs to another session and should block.
#
# $2 is the claim's whole branch CELL — one entry, or several comma-separated
# ones, each optionally `owner/repo:`-qualified (brik-llm#2792). Matching is on
# the bare branch name, so a marker rewritten with repo qualifiers still reads as
# my own claim on re-entry.
#
# The session-id arms are last-two so every existing four-argument call keeps its
# exact pre-#2792 meaning. An empty id on either side skips rule 1 entirely — CI
# and a hand-run pickup have none, and "" = "" must never mean "same session".
claim_is_foreign() {
  local their_host="${1:-}" their_branches="${2:-}" my_host="${3:-}" my_branch="${4:-}" \
        their_session="${5:-}" my_session="${6:-}"

  # 1. Same session, whatever repo or branch it is standing in.
  # 1b. Two known ids that differ are two sessions, whatever host or branch
  #     (brik-llm#4260). Without this, a second session continuing a branch the
  #     claim names read as "mine" under rule 2 and the gate went silent.
  if [ -n "$their_session" ] && [ -n "$my_session" ]; then
    [ "$their_session" = "$my_session" ] && return 1
    return 0
  fi

  # 2. Same host and my branch is in the claim's set.
  [ "$their_host" = "$my_host" ] || return 0
  local rest="$their_branches" entry
  while [ -n "$rest" ]; do
    case "$rest" in
      *,*) entry="${rest%%,*}"; rest="${rest#*,}" ;;
      *)   entry="$rest";       rest="" ;;
    esac
    entry="$(_ic_trim "$entry")"
    [ -n "$entry" ] || continue
    [ "$(_ic_entry_branch "$entry")" = "$my_branch" ] && return 1
  done
  return 0
}

# Add my branch entry to a claim's branch cell, replacing any entry for the same
# bare branch so a re-entry upgrades `task/x` to `owner/repo:task/x` in place
# rather than listing it twice. Echoes the new cell.
#
# This is what makes the twin-sync case additive: the second repo's branch joins
# the claim instead of overwriting it, which is the silent side effect
# NEW_TASK_STEAL_CLAIM had (brik-llm#2792).
claim_branch_union() {
  local existing="${1:-}" mine="${2:-}" out="" rest="${1:-}" entry seen=0 mine_bare
  [ -n "$mine" ] || { printf '%s' "$existing"; return 0; }
  mine_bare="$(_ic_entry_branch "$mine")"
  while [ -n "$rest" ]; do
    case "$rest" in
      *,*) entry="${rest%%,*}"; rest="${rest#*,}" ;;
      *)   entry="$rest";       rest="" ;;
    esac
    entry="$(_ic_trim "$entry")"
    [ -n "$entry" ] || continue
    if [ "$(_ic_entry_branch "$entry")" = "$mine_bare" ]; then entry="$mine"; seen=1; fi
    out="${out:+$out, }$entry"
  done
  [ "$seen" -eq 1 ] || out="${out:+$out, }$mine"
  printf '%s' "$out"
}

# 0 = the claimant's work is demonstrably over, so the claim must not block
# (brik-llm#2204). Pure: the signals are passed in as strings so the network half
# can short-circuit, and so an UNKNOWN one can be stated rather than guessed.
#
#   issue_state : OPEN | CLOSED | unknown
#   pr_state    : OPEN | MERGED | CLOSED | none | unknown
#
# Fail-CLOSED on every unknown. A probe that could not answer must leave the
# claim standing — the expensive mistake is letting two sessions build one
# ticket, not making one session wait out a timer.
#
# `none` (no PR for that branch) is deliberately not a release. It is the state
# of every session between `new-task.sh` and `pr-task.sh` — the window #2645 was
# lost in — and it is also what a deleted-but-never-pushed branch looks like. See
# the header on why branch absence is not a signal in its own right.
#
# MERGED is NOT a release either. A merged PR ends a PR, not a
# session: brik-llm's own convention is `Part of #N` / `Refs #N` for a PR that
# does not complete its ticket (CLAUDE.md § github-closing-keyword-parser), so
# "landed one PR and kept building" is the NORMAL shape of a multi-PR session,
# not an edge case. When a PR does complete the ticket it carries a closing
# keyword, the issue goes CLOSED, and the issue_state arm above releases the
# claim — so the MERGED arm never added reach on the case it was written for
# (#2204) and only ever fired on the `Part of` case, where it is wrong.
#
# Measured 2026-10-10 on brik-llm#4554: session bc8b91f8 renewed its lease at
# 13:14:14Z, merged #4601 (`Part of #4554`) at 13:20:01Z, and was still running
# (pid 7237) when a pickup probed at ~13:24Z and was told the claim was dead.
# `resume-supersede-check.sh:29-32` already rules this the other way — "an open
# item with a merged PR is NOT counted toward superseded" (#4103) — so the two
# gates disagreed, and the canonical one held the permissive rule.
#
# CLOSED (unmerged) still releases: an abandoned PR on an open ticket is the
# signal #2204 was actually reaching for, and nothing measured contradicts it.
#
# CLAIM_RELEASE_ON_MERGE=1 restores the MERGED arm for the one caller whose
# claim is scoped to a single PR whose merge IS the completion (see the knob's
# declaration above). Opt-in per-caller; the default stays fail-closed.
claim_is_released() {
  local issue_state="${1:-unknown}" pr_state="${2:-unknown}"
  [ "$issue_state" = "CLOSED" ] && return 0
  case "$pr_state" in
    CLOSED) return 0 ;;
    MERGED) [ "${CLAIM_RELEASE_ON_MERGE:-0}" = "1" ] && return 0 ;;
  esac
  return 1
}

# The session ids a hand-off body names, as lowercase 8-hex prefixes, one per
# line. `/hand-off` writes `session `<8hex>`` into its closing line and prose;
# every agent posts as the operator's GitHub login (#4303), so the body is the
# only place a hand-off says WHICH session wrote it. One regex, shared with the
# jq filter below, so the two readers cannot drift (brik-llm#5072).
# The AUTHOR is named on a `Session: \`<id8>\`` line or the closing `Session spend:`
# line (hand-off.md). Prose that mentions another session ("claimed by live
# session `1cf4f135`") is not authorship, so only those two line shapes count.
HANDOFF_SESSION_LINE_RE='^[[:space:]]*Session( spend)?:'
HANDOFF_SESSION_RE='session:? *`?([0-9a-f]{8})'
handoff_session_ids() {
  printf '%s\n' "${1:-}" | grep -iE "$HANDOFF_SESSION_LINE_RE" | grep -oiE "$HANDOFF_SESSION_RE" \
    | sed -E 's/.*([0-9a-fA-F]{8})$/\1/' | tr 'A-F' 'a-f' | sort -u
}

# Does a hand-off body release <session>'s claim? Echo one word:
#   named         the body names this session — it handed off, claim released
#   other         the body names only OTHER sessions — this claim is still live
#   unattributed  the body names no session — released, as before #5072, but
#                 flagged so the reader can tell it is a guess
# <session> may be a full UUID; only its first 8 hex digits are compared.
handoff_release_verdict() {
  local body="${1:-}" session="${2:-}" prefix ids
  prefix="$(printf '%s' "$session" | cut -c1-8 | tr 'A-F' 'a-f')"
  ids="$(handoff_session_ids "$body")"
  if [ -z "$ids" ] || [ -z "$prefix" ]; then printf 'unattributed'; return 0; fi
  if printf '%s\n' "$ids" | grep -qx "$prefix"; then printf 'named'; else printf 'other'; fi
}

# Echo the newest hand-off stamp that postdates <since>, and return 0; rc 1 when
# none does. Reads the comments NDJSON on stdin (brik-llm#4414).
#
# ISO-8601 Zulu stamps compare correctly as strings, which is how
# resume-supersede-check.sh compares the same two values. Only the HTML marker
# counts — the legacy `## Handoff` heading predates claims, and a heading match
# would read any comment quoting one.
#
# With <session> (the claim holder's id), a hand-off counts only if its author
# line names that session or it names none; a hand-off that names only other sessions
# is another session's wrap and does not release this claim (brik-llm#5072:
# 2026-10-22 a refresh posted by session 1cf4f135 released a live claim held by
# a84db305, and a third session took the ticket). A hand-off that names no
# session still releases, and the stamp is suffixed " (unattributed hand-off)".
claim_handoff_after() {
  local since="${1:-}" session="${2:-}" at prefix
  [ -n "$since" ] || return 1
  command -v jq >/dev/null 2>&1 || return 1
  prefix="$(printf '%s' "$session" | cut -c1-8 | tr 'A-F' 'a-f')"
  at="$(jq -rs --arg s "$since" --arg p "$prefix" --arg re "$HANDOFF_SESSION_RE" --arg ln '^\s*Session( spend)?:' '
      [ .[] | select((.body // "") | test("<!--\\s*brik-handoff"; "i"))
            | select((.created_at // "") > $s)
            | { at: .created_at,
                ids: [ (.body // "") | split("\n")[] | select(test($ln; "i"))
                       | match($re; "gi").captures[0].string | ascii_downcase ] }
            | select($p == "" or (.ids | length) == 0 or any(.ids[]; . == $p))
            | { at, un: ($p != "" and (.ids | length) == 0) } ]
      | max_by(.at) // empty
      | if .un then .at + " (unattributed hand-off)" else .at end' 2>/dev/null)" || return 1
  [ -n "$at" ] || return 1
  printf '%s' "$at"
}

# ── Comment digest, pure half (brik-llm#2755) ──────────────────────
#
# First meaningful line of a comment body, for a one-line digest. Skips HTML
# markers and blank lines, strips leading markdown punctuation, collapses runs of
# whitespace, truncates.
#
# sed-only on purpose. The obvious `grep -v '^[[:space:]]*$' | head -1` returns 1
# on an all-blank body, and this lib is sourced into new-task.sh under
# `set -euo pipefail`, so pipefail would turn a whitespace-only comment into an
# aborted pickup — the #2423 class.
COMMENT_HEADLINE_MAX="${COMMENT_HEADLINE_MAX:-88}"

comment_headline() {
  local body="${1:-}" line
  line="$(printf '%s\n' "$body" \
    | sed -e 's/<!--[^>]*-->//g' \
    | sed -n '/[^[:space:]]/{
        s/^[[:space:]]*[#>*_[:space:]-]*//
        s/[[:space:]][[:space:]]*/ /g
        s/[[:space:]]*$//
        p
        q
      }')"
  if [ "${#line}" -gt "$COMMENT_HEADLINE_MAX" ]; then
    printf '%s…' "${line:0:$COMMENT_HEADLINE_MAX}"
  else
    printf '%s' "$line"
  fi
}

# Reduce a comment stream to the one thing a builder has to know.
#
# Reads NDJSON on stdin — one {id, login, created_at, body} object per line, as
# _ic_fetch_comments produces — and emits, on success:
#
#   <count><TAB><login><TAB><created_at><TAB><body-of-newest>
#
# The BODY is last because it carries newlines; the caller peels the first three
# fields with parameter expansion rather than cut, same as parse_claim's caller.
#
# Claim markers are excluded from both the count and the "newest" pick. They are
# this lib's own machine noise, and counting them would mean an issue is never
# silent once claimed — every re-pickup would report "1 comment" about itself,
# and AC "zero comments is silent" would be dead on arrival.
#
# rc 1 with no output when there is nothing a builder needs to read.
comment_digest() {
  local out
  out="$(jq -rs --arg m "$CLAIM_MARKER" '
    [ .[] | select(((.body // "") | contains($m)) | not) ] as $c
    | if ($c | length) == 0 then empty
      else ($c | last) as $n
        | "\($c | length)\t\($n.login // "unknown")\t\($n.created_at // "")\t\($n.body // "")"
      end' 2>/dev/null)" || out=""
  [ -n "$out" ] || return 1
  printf '%s' "$out"
}

# Human-readable age for the refusal message.
claim_age_human() {
  local secs="${1:-0}"
  if [ "$secs" -lt 3600 ]; then printf '%dm' $(( secs / 60 ));
  else printf '%dh%dm' $(( secs / 3600 )) $(( (secs % 3600) / 60 )); fi
}

# ── Network-touching orchestration ─────────────────────────────────

_IC_YELLOW='\033[1;33m'
_IC_GREEN='\033[0;32m'
_IC_RED='\033[0;31m'
_IC_NC='\033[0m'

# gh_repo_slug / gh_explain_failure (brik-llm#1590). Guarded because a twin repo
# may not carry the file yet — _ic_repo_slug degrades to the old API call then.
_IC_LIB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -r "${_IC_LIB_DIR}/gh-error-classify.sh" ]; then
  # shellcheck source=scripts/lib/gh-error-classify.sh
  source "${_IC_LIB_DIR}/gh-error-classify.sh"
fi

# _ic_warn_if_bot_identity — name the active gh account when a claim write fails
# and that account is an App (brik-llm#4063).
#
# `recover-git-auth.sh` logs gh in as brik-ci-bot[bot] with a contents:read
# installation token, and that becomes the ACTIVE account. Reads keep working,
# so the gate looks healthy right up to the comment POST, which 403s. On
# brik-mini on 2026-10-02 the warning below was the only trace: "Could not post
# the claim comment — proceeding unclaimed", with nothing to separate a wrong
# identity from a quota blip or a network stumble. The claim gate had silently
# degraded to no gate at all, which is the brik-llm#1485 duplicate-work class.
#
# Only on the failure path, and `gh auth status` is a local read with no API
# cost. The `--json hosts` form is the one with no token field — the text form
# prints most of an App token unmasked and bash-leak-guard.sh Rule 18b denies
# it (#4533), so no credential value is read here or printed.
_ic_warn_if_bot_identity() {
  local active
  active="$(gh auth status --json hosts 2>/dev/null \
    | jq -r '(.hosts["github.com"] // [])[] | select(.active) | .login')" || return 0
  case "$active" in
    *'[bot]')
      echo -e "${_IC_YELLOW}   Active gh account is ${active} — an App token cannot write issue comments.${_IC_NC}" >&2
      echo -e "${_IC_YELLOW}   Switch back: gh auth switch --hostname github.com --user <your-account>${_IC_NC}" >&2
      ;;
  esac
  return 0
}

# owner/name for the current repo, for zero GraphQL points (brik-llm#1754).
#
# `gh repo view --json nameWithOwner` costs 1 point and this lib is on the
# /resume path. Worse, an exhausted bucket makes it echo nothing, so the caller
# returned 2 ("unresolvable reference") for what is a quota problem.
# `gh_repo_slug` reads `origin` locally and costs nothing; the API is the
# fallback for a checkout with no usable remote, and its failure is named by
# class instead of swallowed.
_ic_repo_slug() {
  local slug err
  if declare -F gh_repo_slug >/dev/null 2>&1 && slug="$(gh_repo_slug)"; then
    printf '%s\n' "$slug"
    return 0
  fi
  err="$(mktemp "${TMPDIR:-/tmp}/ic-slug-err.XXXXXXXX")"
  if slug="$(gh repo view --json nameWithOwner --jq .nameWithOwner 2>"$err")" \
    && [ -n "$slug" ]; then
    rm -f "$err"
    printf '%s\n' "$slug"
    return 0
  fi
  if declare -F gh_explain_failure >/dev/null 2>&1; then
    gh_explain_failure "$(cat "$err" 2>/dev/null)" >/dev/null
  fi
  rm -f "$err"
  return 1
}

# "1541" or "owner/repo#1541" → OWNER REPO NUMBER. Reference parsing stays
# self-contained (issue-overlap.sh's resolver is not reused) so /resume can
# source this lib alone; only the slug lookup is shared, via the leaf
# gh-error-classify.sh sourced above.
#
# Matched with `case` + parameter expansion, NOT `[[ =~ ]]`: /resume step 4.2
# tells the operator to `source` this lib, $SHELL is /bin/zsh on both machines,
# and zsh fills $match rather than $BASH_REMATCH. The regex form therefore
# assigned three empty strings and returned 0, so the caller guard below could
# not fire, `gh api repos///issues//comments` failed into `|| true`, and
# check_issue_claim reported a claimed ticket as clean (brik-llm#2798).
#
# `owner/repo#N` now REQUIRES the `#`. The old regex let `[0-9]+` backtrack into
# the repo segment, so `a/b12` resolved as repo `b1` issue `2` — a silent
# misroute to a ticket nobody asked about. Every caller passes the `#` form.
_ic_is_digits() { case "${1-}" in ''|*[!0-9]*) return 1 ;; *) return 0 ;; esac; }
_ic_is_slug()   { case "${1-}" in ''|*[!A-Za-z0-9._-]*) return 1 ;; *) return 0 ;; esac; }

_ic_resolve_ref() {
  local ref="${1-}" owner repo num nwo left
  case "$ref" in
    *'#'*)
      left="${ref%%'#'*}"
      num="${ref#*'#'}"
      _ic_is_digits "$num" || return 2
      case "$left" in
        */*)
          owner="${left%%/*}"
          repo="${left#*/}"
          _ic_is_slug "$owner" || return 2
          _ic_is_slug "$repo"  || return 2
          ;;
        '')
          nwo="$(_ic_repo_slug)" || return 2
          [ -z "$nwo" ] && return 2
          owner="${nwo%%/*}"; repo="${nwo##*/}"
          ;;
        *) return 2 ;;
      esac
      ;;
    *)
      _ic_is_digits "$ref" || return 2
      num="$ref"
      nwo="$(_ic_repo_slug)" || return 2
      [ -z "$nwo" ] && return 2
      owner="${nwo%%/*}"; repo="${nwo##*/}"
      ;;
  esac
  # Belt-and-braces: never emit a partial triple with rc 0. That combination is
  # what made the zsh failure silent instead of loud.
  [ -n "$owner" ] && [ -n "$repo" ] && [ -n "$num" ] || return 2
  printf '%s %s %s' "$owner" "$repo" "$num"
}

# ── The one comments read, shared by both gates (brik-llm#2755) ────
#
# The claim lookup and the comment digest want the same endpoint, so they make
# ONE call between them. The fleet shares an hourly GitHub bucket
# (rag:github-api-quota-is-shared-across-the-fleet) and this lib is on the hot
# path — new-task.sh sources it on every task branch, /resume on every pickup.
# #1754 went to the trouble of removing a single point from this path; adding one
# straight back for a second read of the same comments would undo it.
#
# Cached in globals keyed by the resolved ref, so a second caller in the same
# process is free. MUST be invoked OUTSIDE a command substitution to prime it —
# a subshell's assignment is lost, which is the trap already documented at
# _io_issue_state's $4 and cost that fix its first cut.
_IC_COMMENTS_KEY=""
_IC_COMMENTS_NDJSON=""
# The key whose last read FAILED (brik-llm#4306). A failed read still caches an
# empty stream — the default mode reads that as "no claim", unchanged — and this
# is how --fail-closed tells the two apart. Keyed rather than a bare flag because
# callers prime the cache themselves (resume-supersede-check.sh, the portal's
# db-migrate-api.sh) and set only the two globals above.
_IC_COMMENTS_FAILED_KEY=""

# One JSON object per line. NDJSON rather than a single array because
# `gh api --paginate` concatenates one array PER PAGE, which is not valid JSON as
# a whole — the field selection also keeps a 200-comment thread out of memory.
#
# Needs the external `jq`, because `gh api --jq` takes one program per call and
# both consumers want a different slice of the same payload. Eleven other libs in
# scripts/lib already depend on it; this gate family did not, so a machine without
# it must lose only the NEW surface — see _ic_find_claim's fallback. A missing jq
# silently un-gating the claim check would be the #2422 fail-open all over again.
_ic_fetch_comments() {
  local owner="$1" repo="$2" num="$3"
  # A second `local`, not a fourth assignment above: SC2318, and brik-llm's
  # pre-commit lints shell at --severity=warning.
  local key="$owner/$repo#$num"
  [ "$_IC_COMMENTS_KEY" = "$key" ] && return 0
  command -v jq >/dev/null 2>&1 || { _IC_COMMENTS_KEY=""; return 1; }
  local rc=0
  _IC_COMMENTS_NDJSON="$(gh api "repos/$owner/$repo/issues/$num/comments" --paginate \
    --jq '.[] | {id, login: .user.login, created_at, body} | @json' 2>/dev/null)" || rc=$?
  _IC_COMMENTS_KEY="$key"
  if [ "$rc" -ne 0 ]; then _IC_COMMENTS_FAILED_KEY="$key"; else _IC_COMMENTS_FAILED_KEY=""; fi
  return 0
}

# Echo "id<TAB>body" for the existing marker comment.
#
# Reads the shared cache; primes it first when it is cold, so a standalone caller
# still works and a primed caller pays nothing. Safe inside a command
# substitution either way — only the priming is subshell-sensitive.
#
# With no jq, falls back to the pre-#2755 form: same endpoint, same one call,
# gh's internal jq. The claim gate keeps working exactly as it shipped; only the
# comment digest goes quiet.
#
# A 4th arg of `strict` (brik-llm#4306, --fail-closed only) returns 2 when the
# comments could not be read, on either branch. Without it the rc is always 0,
# because three callers run this bare under `set -e` and must not change.
_ic_find_claim() {
  local owner="$1" repo="$2" num="$3" strict="${4:-}"
  if ! _ic_fetch_comments "$owner" "$repo" "$num"; then
    if [ "$strict" = "strict" ]; then
      gh api "repos/$owner/$repo/issues/$num/comments" --paginate \
        --jq "[.[] | select(.body | startswith(\"$CLAIM_MARKER\"))] | last | select(.) | \"\(.id)\t\(.body)\"" \
        2>/dev/null || return 2
      return 0
    fi
    gh api "repos/$owner/$repo/issues/$num/comments" --paginate \
      --jq "[.[] | select(.body | startswith(\"$CLAIM_MARKER\"))] | last | select(.) | \"\(.id)\t\(.body)\"" \
      2>/dev/null || true
    return 0
  fi
  if [ "$strict" = "strict" ] && [ "$_IC_COMMENTS_FAILED_KEY" = "$owner/$repo#$num" ]; then
    return 2
  fi
  [ -n "$_IC_COMMENTS_NDJSON" ] || return 0
  printf '%s\n' "$_IC_COMMENTS_NDJSON" \
    | jq -rs --arg m "$CLAIM_MARKER" \
        '[ .[] | select((.body // "") | startswith($m)) ] | last | select(.) | "\(.id)\t\(.body)"' \
        2>/dev/null || true
}

# ── Lifetime probes (brik-llm#2204) ────────────────────────────────
#
# Every one of these runs ONLY on the refusal path — a foreign claim that the 12h
# timer has not yet expired. The common path is untouched, so #1754's work to get
# this lib off GraphQL and down to a single comments read still holds.
#
# REST throughout, never GraphQL: the fleet shares one hourly GraphQL bucket
# (rag:github-api-quota-is-shared-across-the-fleet) and `gh pr list` spends from
# it. `gh api repos/.../pulls` does not.

# OPEN | CLOSED, or rc 1 when it could not be read.
_ic_issue_state() {
  local owner="${1:?}" repo="${2:?}" num="${3:?}" st
  st="$(gh api "repos/${owner}/${repo}/issues/${num}" --jq '.state' 2>/dev/null)" || return 1
  [ -n "$st" ] || return 1
  printf '%s' "$st" | tr '[:lower:]' '[:upper:]'
}

# OPEN | MERGED | CLOSED | none, or rc 1 when it could not be read.
#
# The `?head=` query string is QUOTED and must stay that way: zsh glob-expands a
# bare `?` in a gh api path, `no matches found` kills the first stage of a
# pipeline, and the failure then looks like a valid empty answer.
#
# The branch is URL-encoded before it reaches that string. A space in a gh api
# path does not error — gh never returns — so a raw `(pending — not yet
# branched)` cell wedged every pickup of the issue it sat on (brik-llm#4194).
# The placeholder itself skips the call: no branch means no PR, and `none`
# keeps the claim standing, which is right for a session that has not branched
# yet. Without jq, a name outside the plain ref charset is answered the same
# way rather than sent unencoded.
_ic_pr_state() {
  local repo="${1:?}" br="${2:?}" out
  # A second `local`, not a fourth assignment above: SC2318, same as
  # _ic_fetch_comments' key.
  local owner="${repo%%/*}"
  local enc
  if [ "$br" = "$CLAIM_PENDING_BRANCH" ]; then
    printf 'none'
    return 0
  fi
  if command -v jq >/dev/null 2>&1; then
    enc="$(jq -rn --arg s "$br" '$s | @uri')" || return 1
  else
    case "$br" in
      *[!A-Za-z0-9._/-]*) printf 'none'; return 0 ;;
    esac
    enc="$br"
  fi
  out="$(gh api "repos/${repo}/pulls?head=${owner}:${enc}&state=all" \
    --jq '[.[] | if .merged_at then "MERGED" else (.state | ascii_upcase) end] | join(" ")' \
    2>/dev/null)" || return 1
  case " $out " in
    *" OPEN "*)   printf 'OPEN' ;;
    *" MERGED "*) printf 'MERGED' ;;
    *" CLOSED "*) printf 'CLOSED' ;;
    *)            printf 'none' ;;
  esac
}

# Echo why the claim is over and return 0; silent rc 1 when it still stands.
#
# A hand-off after the claim's <since> goes first because it is free: it reads
# the comments check_issue_claim already cached, and only when that cache holds
# this issue (brik-llm#4414).
#
# Issue state next: it is one call regardless of how many branches the claim
# names, and it is the only signal that covers a ticket closed as `not planned`,
# closed by a PR that closed rather than merged, or closed by hand.
_ic_claim_release_reason() {
  local owner="${1:?}" repo="${2:?}" num="${3:?}" branches="${4:-}" since="${5:-}"
  local session="${6:-}" pending="${7:-}" handoff_at=""
  if [ -n "$since" ] && [ "$_IC_COMMENTS_KEY" = "$owner/$repo#$num" ] \
     && handoff_at="$(printf '%s\n' "$_IC_COMMENTS_NDJSON" | claim_handoff_after "$since" "$session")"; then
    printf 'that session handed off at %s, after claiming' "$handoff_at"
    return 0
  fi

  local state=""
  state="$(_ic_issue_state "$owner" "$repo" "$num")" || state="unknown"
  if claim_is_released "$state" unknown; then
    printf 'the issue is closed'
    return 0
  fi

  # Then the PR behind every branch the claim names. ALL of them must be over —
  # one live branch in a two-repo claim means that session is still building.
  #
  # Peeled with parameter expansion, not `for entry in $branches`: zsh does not
  # word-split an unquoted expansion, so that form would treat a two-branch cell
  # as one opaque entry. Same class as #2798, different construct.
  local rest="$branches" entry brepo br pr n=0
  while [ -n "$rest" ]; do
    case "$rest" in
      *,*) entry="${rest%%,*}"; rest="${rest#*,}" ;;
      *)   entry="$rest";       rest="" ;;
    esac
    entry="$(_ic_trim "$entry")"
    [ -n "$entry" ] || continue
    brepo="$(_ic_entry_repo "$entry")"
    br="$(_ic_entry_branch "$entry")"
    # A pre-#2792 marker names no repo. Fall back to the issue's own repo, which
    # is safe in this direction only: guessing wrong yields `none`, and `none`
    # keeps the claim standing.
    [ -n "$brepo" ] || brepo="${owner}/${repo}"
    pr="$(_ic_pr_state "$brepo" "$br")" || return 1
    # A merged promotion that still owes its post-merge dispatches holds the
    # lane (#7826): CLAIM_RELEASE_ON_MERGE reaches only a claim with none.
    [ -n "$pending" ] && [ "$pr" = "MERGED" ] && return 1
    claim_is_released unknown "$pr" || return 1
    n=$(( n + 1 ))
  done
  [ "$n" -gt 0 ] || return 1

  # The wording has to track the knob, not the default: under
  # CLAIM_RELEASE_ON_MERGE=1 a merged PR reaches here too, and
  # "closed without merging" would then be a false statement of fact.
  if [ "${CLAIM_RELEASE_ON_MERGE:-0}" = "1" ]; then
    printf 'its PR is merged or closed'
  else
    printf 'its PR was closed without merging'
  fi
  return 0
}

# --fail-closed's refusal, one wording for every unread path (brik-llm#4306).
_ic_refuse_unread() {
  echo -e "${_IC_RED}✗ $1 — the claim was NOT read. Refusing (--fail-closed).${_IC_NC}" >&2
  echo -e "${_IC_RED}  An unreadable claim is not a clear one. Check \`gh auth status --json hosts\`, then re-run.${_IC_NC}" >&2
}

# ── Read-back after the write (brik-llm#5260) ──────────────────────
#
# check_issue_claim reads, decides, then writes — so two sessions whose reads
# both land before either write both see a clear ticket and both claim it. On
# 2026-10-29 two pickups of one /resume prompt ran 61s apart and the gate caught
# the second; a few seconds apart, both would have built #5875.
#
# The rule: after posting, re-read. The EARLIEST foreign marker posted after the
# claim I read (or after nothing) wins — comment ids are assigned in write order,
# so every racer reaches the same verdict without talking to the others. The
# loser deletes its own comment. A later racer is not my problem: its own
# read-back sees me and backs off.
#
# Fail-OPEN on everything it cannot read — no id back from the POST, no jq, a
# failed re-read. That is the behaviour before this existed, never worse.

# _ic_claim_readback <owner> <repo> <num> <my_id> <read_id> <host> <branch> <session>
# 0 = I hold it (or could not tell) · 1 = an earlier racer holds it, mine deleted.
_ic_claim_readback() {
  local owner="$1" repo="$2" num="$3" my_id="$4" read_id="${5:-0}"
  local my_host="$6" my_branch="$7" my_session="$8"
  _ic_is_digits "$my_id" || return 0
  _ic_is_digits "$read_id" || read_id=0
  command -v jq >/dev/null 2>&1 || return 0

  # Read-after-write lag on GitHub's list endpoint is the one way an earlier
  # racer's comment could be missing here. Knob is read at CALL time.
  local delay="${CLAIM_READBACK_DELAY_SECONDS:-1}"
  [ "$delay" != "0" ] && sleep "$delay"

  # Fresh read, and the cache follows it so report_issue_comments in this
  # shell sees the thread as it now is.
  _IC_COMMENTS_KEY=""
  _ic_fetch_comments "$owner" "$repo" "$num" || return 0
  [ "$_IC_COMMENTS_FAILED_KEY" = "$owner/$repo#$num" ] && return 0

  local rival_ids rid rbody parsed their_session
  rival_ids="$(printf '%s\n' "$_IC_COMMENTS_NDJSON" \
    | jq -r --arg m "$CLAIM_MARKER" --argjson lo "$read_id" --argjson me "$my_id" \
        'select((.body // "") | startswith($m)) | select(.id > $lo and .id < $me) | .id' \
        2>/dev/null)" || return 0

  # A here-string, not `for rid in $rival_ids`: zsh does not word-split an
  # unquoted expansion (same class as #2798).
  while IFS= read -r rid; do
    [ -n "$rid" ] || continue
    rbody="$(printf '%s\n' "$_IC_COMMENTS_NDJSON" \
      | jq -r --argjson id "$rid" 'select(.id == $id) | .body' 2>/dev/null)"
    parsed="$(parse_claim "$rbody")" || continue
    claim_is_foreign "$(printf '%s' "$parsed" | cut -f1)" "$(printf '%s' "$parsed" | cut -f2)" \
      "$my_host" "$my_branch" "$(parse_claim_session "$rbody")" "$my_session" || continue

    gh api -X DELETE "repos/$owner/$repo/issues/comments/$my_id" >/dev/null 2>&1 \
      || echo -e "${_IC_YELLOW}⚠  Could not delete my losing claim comment ${my_id} — delete it by hand.${_IC_NC}" >&2
    echo ""
    echo -e "${_IC_RED}✗ ${owner}/${repo}#${num} was claimed by another session in the same seconds.${_IC_NC}"
    echo ""
    echo "    Host:    $(printf '%s' "$parsed" | cut -f1)"
    echo "    Branch:  $(printf '%s' "$parsed" | cut -f2)"
    their_session="$(parse_claim_session "$rbody")"
    [ -n "$their_session" ] && echo "    Session: ${their_session}"
    echo ""
    echo -e "${_IC_RED}  Its claim was posted first, so it holds the ticket and this session's${_IC_NC}"
    echo -e "${_IC_RED}  claim was withdrawn (brik-llm#5260). Pick another item.${_IC_NC}"
    return 1
  done <<<"$rival_ids"
  return 0
}

# _ic_delete_taken_over <owner> <repo> <num> <old_id> <old_body>
# Remove the stale / released marker a takeover replaced, so a ticket never
# accretes one marker per pickup. Re-read by id first: if its owner renewed it
# since my read, it is live again and stays.
_ic_delete_taken_over() {
  local owner="$1" repo="$2" num="$3" old_id="$4" old_body="$5" current
  current="$(gh api "repos/$owner/$repo/issues/comments/$old_id" --jq '.body' 2>/dev/null)" || return 0
  if [ "$current" != "$old_body" ]; then
    echo -e "${_IC_YELLOW}⚠  The claim I took over on ${owner}/${repo}#${num} changed since my read — left in place.${_IC_NC}" >&2
    return 0
  fi
  gh api -X DELETE "repos/$owner/$repo/issues/comments/$old_id" >/dev/null 2>&1 || true
}

# check_issue_claim <issue-ref> <branch> [--report|--fail-closed]
# --report prints and always returns 0 (for /resume, which must not abort).
# --fail-closed enforces as the default does, and returns 2 instead of 0 on every
# path that could not read the claim (brik-llm#4306 — header § FAIL-OPEN).
check_issue_claim() {
  local ref="${1:-}" branch="${2:-}" mode="${3:-enforce}"
  if [ -z "$ref" ]; then
    [ "$mode" = "--fail-closed" ] && { _ic_refuse_unread "No issue reference given"; return 2; }
    return 0
  fi

  if ! command -v gh >/dev/null 2>&1; then
    [ "$mode" = "--fail-closed" ] && { _ic_refuse_unread "gh not on PATH"; return 2; }
    echo -e "${_IC_YELLOW}⚠  gh not on PATH — skipping the claim check.${_IC_NC}" >&2
    return 0
  fi

  local resolved owner repo num
  resolved="$(_ic_resolve_ref "$ref")" || {
    [ "$mode" = "--fail-closed" ] && { _ic_refuse_unread "Could not parse issue reference '${ref}'"; return 2; }
    echo -e "${_IC_YELLOW}⚠  Could not parse issue reference '${ref}' — skipping the claim check.${_IC_NC}" >&2
    return 0
  }
  read -r owner repo num <<<"$resolved"
  # A resolver that emits fewer than three fields must never reach the API call:
  # `gh api repos///issues//comments` fails into _ic_find_claim's `|| true`, and
  # the gate then reports clean on a claimed ticket (brik-llm#2798).
  if [ -z "$owner" ] || [ -z "$repo" ] || [ -z "$num" ]; then
    [ "$mode" = "--fail-closed" ] && { _ic_refuse_unread "Could not resolve '${ref}' to owner/repo/number"; return 2; }
    echo -e "${_IC_YELLOW}⚠  Could not resolve '${ref}' to owner/repo/number — claim check NOT run.${_IC_NC}" >&2
    return 0
  fi

  local ident my_host my_branch my_session my_repo my_entry
  ident="$(claim_identity "$branch")"
  my_host="${ident%%$'\t'*}"; my_branch="${ident#*$'\t'}"
  my_session="$(claim_session_id)"
  # Free — reads `origin` locally (#1754). Empty for a checkout with no usable
  # remote, which just means my entry stays unqualified, exactly as before.
  my_repo="$(_ic_repo_slug 2>/dev/null || true)"
  my_entry="${my_repo:+${my_repo}:}${my_branch}"

  local found id body parsed their_host their_branch their_session their_hold="" their_hold_project="" their_resumed="" stamp now age
  local mine=0 release_reason=""
  # Primed HERE, not inside the substitution below: a subshell's assignment to
  # _IC_COMMENTS_NDJSON is lost, and then report_issue_comments would pay for a
  # second read of the same endpoint. `|| true` because a missing jq is handled
  # by _ic_find_claim's fallback, not by aborting the claim check.
  _ic_fetch_comments "$owner" "$repo" "$num" || true
  if [ "$mode" = "--fail-closed" ]; then
    # A failed read caches an empty stream, which reads as "no claim" — the
    # fail-open half of #4306. Strict mode asks the cache which one it was.
    found="$(_ic_find_claim "$owner" "$repo" "$num" strict)" || {
      _ic_refuse_unread "Could not read the comments on ${owner}/${repo}#${num}"
      return 2
    }
  else
    found="$(_ic_find_claim "$owner" "$repo" "$num")"
  fi
  id="${found%%$'\t'*}"
  body="${found#*$'\t'}"

  if [ -n "$found" ] && parsed="$(parse_claim "$body")"; then
    their_host="$(printf '%s' "$parsed" | cut -f1)"
    their_branch="$(printf '%s' "$parsed" | cut -f2)"
    stamp="$(printf '%s' "$parsed" | cut -f3)"
    their_session="$(parse_claim_session "$body")"
    their_hold="$(parse_claim_hold "$body")"
    their_hold_project="$(parse_claim_hold_project "$body")"
    their_resumed="$(parse_claim_resumed "$body")"
    now="$(date -u +%s)"

    if claim_is_foreign "$their_host" "$their_branch" "$my_host" "$my_branch" \
         "$their_session" "$my_session"; then
      : # a rival until proven otherwise
    else
      mine=1
    fi

    # A hold is taken over by the /resume of the hand-off it was placed for, or
    # by any /resume of the Project it names (brik-llm#6293), and never merged
    # into a branch set: it names no branch.
    if [ -n "$their_hold" ]; then
      [ "$mine" -eq 0 ] && hold_matches "$their_hold" "$their_hold_project" && mine=1
      [ "$mine" -eq 1 ] && their_branch=""
    fi

    local claim_window
    claim_window="$(claim_window_of_body "$body" "$CLAIM_STALE_SECONDS")"
    [ -n "$their_hold" ] && claim_window="$CLAIM_HOLD_SECONDS"
    if [ "$mine" -eq 0 ] && ! claim_is_stale "$stamp" "$now" "$claim_window"; then
      # Within the timer, so ask the three authoritative signals whether that
      # work is actually still in flight (brik-llm#2204). Only reached here —
      # a clear ticket, my own claim, or an already-expired one costs nothing.
      # A hold is released by its own timer and by nothing else, including the
      # hand-off that placed it.
      if [ -z "$their_hold" ] \
         && release_reason="$(_ic_claim_release_reason "$owner" "$repo" "$num" \
                            "$their_branch" "$stamp" "$their_session" \
                            "$(parse_claim_pending_dispatch "$body")")"; then
        echo -e "${_IC_YELLOW}⚠  A claim by ${their_host} / ${their_branch} is no longer live — ${release_reason}.${_IC_NC}" >&2
        echo -e "${_IC_YELLOW}   Taking the ticket; no NEW_TASK_STEAL_CLAIM needed.${_IC_NC}" >&2
      else
        age=$(( now - $(claim_stamp_to_epoch "$stamp") ))
        echo ""
        echo -e "${_IC_RED}✗ ${owner}/${repo}#${num} is already claimed by another session.${_IC_NC}"
        echo ""
        echo "    Host:   ${their_host}"
        echo "    Branch: ${their_branch}"
        [ -n "$their_session" ] && echo "    Session: ${their_session}"
        [ -n "$their_hold" ] && echo "    Held for the /resume of the hand-off posted ${their_hold}${their_hold_project:+ on ${their_hold_project}} (hold, ${CLAIM_HOLD_SECONDS}s)"
        # One hand-off, one pickup (brik-llm#6116): the same hand-off resumed
        # twice is a duplicate window, never a rival to route around.
        if [ -n "$their_resumed" ] && [ "${BRIK_RESUME_HANDOFF:-}" = "$their_resumed" ]; then
          echo "    DUPLICATE PICKUP: resumed from the same hand-off (${their_resumed}). Close this session; do not re-run /resume."
        fi
        # SendMessage addresses a peer by name, not by session id (brik-llm#4607).
        local their_peer
        their_peer="$(parse_claim_peer "$body")"
        [ -n "$their_peer" ] && echo "    Peer:   ${their_peer}  (SendMessage to: ${their_peer})"
        echo "    Age:    $(claim_age_human "$age")"
        # Scope + Expected release (brik-llm#4606): only present when the
        # claimant set CLAIM_SCOPE, which is the promotion lane's case, not an
        # ordinary ticket claim — so a blocked session reads what the holder is
        # writing and roughly when the lane frees, instead of just that it is held.
        local their_scope their_expected
        their_scope="$(parse_claim_scope "$body")"
        their_expected="$(parse_claim_expected_release "$body")"
        [ -n "$their_scope" ] && echo "    Scope:  ${their_scope}"
        [ -n "$their_expected" ] && echo "    Ends:   ${their_expected} (unless renewed)"
        local their_pending
        their_pending="$(parse_claim_pending_dispatch "$body")"
        [ -n "$their_pending" ] && echo "    Owes:   ${their_pending} (held past its merge, #7826)"
        echo ""
        # Same host and my branch in their set: rule 2 alone would have called
        # this mine. It is another session CONTINUING that branch (#4260).
        if [ "$their_host" = "$my_host" ] \
           && ! claim_is_foreign "$their_host" "$their_branch" "$my_host" "$my_branch"; then
          echo -e "${_IC_YELLOW}  You are on ${my_branch}, a branch this claim names — that session may${_IC_NC}"
          echo -e "${_IC_YELLOW}  still be writing to it. Stacked or follow-up work is fine; check first.${_IC_NC}"
          echo ""
        fi
        echo -e "${_IC_RED}  This issue is open and its work is not merged — checked, not assumed.${_IC_NC}"
        echo -e "${_IC_RED}  Two sessions on one ticket is the failure this exists to stop —${_IC_NC}"
        echo -e "${_IC_RED}  brik-llm#1485 is four collisions in 95 minutes, including two with${_IC_NC}"
        echo -e "${_IC_RED}  no branch or PR for the overlap gate to catch.${_IC_NC}"
        echo ""
        echo "  Check that session first. If it is genuinely gone:"
        echo "    NEW_TASK_STEAL_CLAIM=1 <your command>"
        [ "$mode" = "--report" ] && return 0
        if [ "${NEW_TASK_STEAL_CLAIM:-0}" = "1" ]; then
          echo ""
          echo -e "${_IC_YELLOW}⚠  NEW_TASK_STEAL_CLAIM=1 — taking the ticket anyway.${_IC_NC}"
          # Never silently: the steal replaces the branch set, and a displaced
          # branch that is still mid-build is exactly what brik-llm#2792 lost.
          echo -e "${_IC_YELLOW}   Displacing this claim's branches: ${their_branch}${_IC_NC}"
        else
          return 1
        fi
      fi
    fi
  fi

  [ "$mode" = "--report" ] && return 0

  # Claim it. Rewrite the existing marker in place so a ticket never accretes
  # one comment per pickup.
  #
  # My own claim ADDS this branch to the set rather than replacing it, so one
  # session working a canon lib and its twin holds one claim over two branches
  # (brik-llm#2792). A steal or a released claim replaces, which is what those
  # two mean.
  local new_body new_branches="$my_entry"
  if [ "$mine" -eq 1 ] && [ -n "${their_branch:-}" ]; then
    new_branches="$(claim_branch_union "$their_branch" "$my_entry")"
  fi
  # The pickup's hand-off stamp survives the holder's own refresh (new-task.sh
  # passes none), or a second pickup could no longer see it (brik-llm#6116).
  local new_resumed="${BRIK_RESUME_HANDOFF:-}"
  [ -z "$new_resumed" ] && [ "$mine" -eq 1 ] && [ -z "$their_hold" ] && new_resumed="$their_resumed"
  # So does its Scope: claim-write.sh records the item's files there, and the
  # new-task.sh that follows sets no CLAIM_SCOPE (brik-llm#6120).
  local new_scope="${CLAIM_SCOPE:-}"
  [ -z "$new_scope" ] && [ "$mine" -eq 1 ] && [ -z "$their_hold" ] \
    && new_scope="$(parse_claim_scope "$body" 2>/dev/null)"
  new_body="$(CLAIM_SCOPE="$new_scope" claim_marker_body "$my_host" "$new_branches" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$my_session" "$(claim_peer_name)" "" "$new_resumed")"
  local has_old=0
  [ -n "$id" ] && [ "$id" != "$found" ] && has_old=1
  if [ "$has_old" -eq 1 ] && [ "$mine" -eq 1 ]; then
    gh api -X PATCH "repos/$owner/$repo/issues/comments/$id" -f body="$new_body" >/dev/null 2>&1 \
      && echo -e "${_IC_GREEN}✓ Claim refreshed on ${owner}/${repo}#${num} (${my_host} / ${new_branches}).${_IC_NC}" \
      || { echo -e "${_IC_YELLOW}⚠  Could not refresh the claim comment — proceeding unclaimed.${_IC_NC}" >&2
           _ic_warn_if_bot_identity; }
  else
    # A new claim, or a takeover of a stale / released / stolen one, is always a
    # NEW comment, never a PATCH of the old: comment ids are the only ordering two
    # racing writers share, and a PATCH has none (brik-llm#5260).
    local my_id=""
    if my_id="$(gh api -X POST "repos/$owner/$repo/issues/$num/comments" -f body="$new_body" --jq '.id' 2>/dev/null)"; then
      _ic_claim_readback "$owner" "$repo" "$num" "$my_id" "$( [ "$has_old" -eq 1 ] && printf '%s' "$id" )" \
        "$my_host" "$my_branch" "$my_session" || return 1
      if [ "$has_old" -eq 1 ]; then
        _ic_delete_taken_over "$owner" "$repo" "$num" "$id" "$body"
      fi
      echo -e "${_IC_GREEN}✓ Claimed ${owner}/${repo}#${num} (${my_host} / ${new_branches}).${_IC_NC}"
    else
      echo -e "${_IC_YELLOW}⚠  Could not post the claim comment — proceeding unclaimed.${_IC_NC}" >&2
      _ic_warn_if_bot_identity
    fi
  fi

  # Assignee is board visibility only — it cannot discriminate sessions.
  gh issue edit "$num" --repo "$owner/$repo" --add-assignee @me >/dev/null 2>&1 || true
  return 0
}

# release_issue_claim <issue-ref> — delete THIS session's claim marker
# (brik-llm#4414). /hand-off runs it through `claim-write.sh --release`.
#
# The header's "why staleness instead of an explicit release" still holds: a
# session that dies runs nothing, so the timer and the release signals stay. A
# hand-off is the one moment a session reliably closes ON PURPOSE, and its
# claims outlived it by the full 12h — 1546fc53's claims on #4359 and
# brik-client-portal#4788 were still refusing pickups five hours after it handed
# off on #4303.
#
# Session id ONLY, never host+branch: at hand-off the branch is usually merged
# and reaped, and two sessions on one host share it through claim-write.sh's
# placeholder branch. No session id means no way to tell mine from a rival's,
# so nothing is released.
#
# The marker is re-read by id just before the delete. Between the comments read
# and the delete a rival pickup may legitimately rewrite it — the hand-off it
# reads releases mine — and deleting that would drop a live claim.
#
# Returns: 0 released · 3 nothing of mine here (no marker, or another
# session's, left in place) · 1 could not read or delete · 2 bad ref or no
# session id.
# _ic_sweep_my_markers <owner> <repo> <num> <my_session>
# Delete every OTHER claim marker this session wrote on the issue (brik-llm#4554
# 2026-10-10 §2: session bc8b91f8 held two markers, release deleted only the
# newest — `_ic_find_claim` takes `last`). Each is re-read before its delete, as
# release_issue_claim does, so a marker a rival rewrote in place is left alone.
# Best-effort: an unreadable thread or a failed delete sweeps nothing more and
# never changes release_issue_claim's verdict.
_ic_sweep_my_markers() {
  local owner="$1" repo="$2" num="$3" my_session="$4" ids sid sbody swept=0
  command -v jq >/dev/null 2>&1 || return 0
  _IC_COMMENTS_KEY=""
  _ic_fetch_comments "$owner" "$repo" "$num" || return 0
  [ "$_IC_COMMENTS_FAILED_KEY" = "$owner/$repo#$num" ] && return 0
  ids="$(printf '%s\n' "$_IC_COMMENTS_NDJSON" \
    | jq -r --arg m "$CLAIM_MARKER" 'select((.body // "") | startswith($m)) | .id' 2>/dev/null)" || return 0
  # A here-string, not `for sid in $ids`: zsh does not word-split (same as #2798).
  while IFS= read -r sid; do
    _ic_is_digits "$sid" || continue
    sbody="$(gh api "repos/$owner/$repo/issues/comments/$sid" --jq '.body' 2>/dev/null)" || continue
    [ "$(parse_claim_session "$sbody")" = "$my_session" ] || continue
    gh api -X DELETE "repos/$owner/$repo/issues/comments/$sid" >/dev/null 2>&1 || continue
    swept=$((swept + 1))
  done <<<"$ids"
  _IC_COMMENTS_KEY=""
  [ "$swept" -gt 0 ] && echo "  · ${owner}/${repo}#${num}: also deleted ${swept} older claim marker(s) this session left"
  return 0
}

release_issue_claim() {
  local ref="${1:-}" my_session resolved owner repo num
  my_session="$(claim_session_id)"
  if [ -z "$my_session" ]; then
    echo -e "${_IC_YELLOW}⚠  No session id (CLAUDE_CODE_SESSION_ID) — cannot tell this session's claim from a rival's. Releasing nothing.${_IC_NC}" >&2
    return 2
  fi
  command -v gh >/dev/null 2>&1 || { echo -e "${_IC_YELLOW}⚠  gh not on PATH — no claim released.${_IC_NC}" >&2; return 1; }
  resolved="$(_ic_resolve_ref "$ref")" || { echo "  · '${ref}' is not an issue reference — skipped" >&2; return 2; }
  read -r owner repo num <<<"$resolved"
  { [ -n "$owner" ] && [ -n "$repo" ] && [ -n "$num" ]; } || return 2

  local found id body their_session current
  found="$(_ic_find_claim "$owner" "$repo" "$num" strict)" || {
    echo -e "${_IC_YELLOW}⚠  ${owner}/${repo}#${num}: could not read the comments — claim NOT released.${_IC_NC}" >&2
    return 1
  }
  [ -n "$found" ] || return 3
  id="${found%%$'\t'*}"
  body="${found#*$'\t'}"
  their_session="$(parse_claim_session "$body")"
  if [ "$their_session" != "$my_session" ]; then
    echo "  · ${owner}/${repo}#${num}: claimed by session ${their_session:-unknown} — left in place"
    _ic_sweep_my_markers "$owner" "$repo" "$num" "$my_session"
    return 3
  fi

  current="$(gh api "repos/$owner/$repo/issues/comments/$id" --jq '.body' 2>/dev/null)" || {
    echo -e "${_IC_YELLOW}⚠  ${owner}/${repo}#${num}: could not re-read the claim — NOT released.${_IC_NC}" >&2
    return 1
  }
  if [ "$(parse_claim_session "$current")" != "$my_session" ]; then
    echo "  · ${owner}/${repo}#${num}: re-claimed by another session since the read — left in place"
    _ic_sweep_my_markers "$owner" "$repo" "$num" "$my_session"
    return 3
  fi
  gh api -X DELETE "repos/$owner/$repo/issues/comments/$id" >/dev/null 2>&1 || {
    echo -e "${_IC_YELLOW}⚠  ${owner}/${repo}#${num}: could not delete the claim — NOT released.${_IC_NC}" >&2
    return 1
  }
  echo -e "${_IC_GREEN}✓ Released the claim on ${owner}/${repo}#${num}.${_IC_NC}"
  _ic_sweep_my_markers "$owner" "$repo" "$num" "$my_session"
  return 0
}

# hold_issue_claim <issue-ref> <handoff-created-at> [<project-ref>] — leave a hold on the
# `Next:` item of a hand-off that has just posted (brik-llm#5832). Run AFTER the
# release (/hand-off step 7), which would otherwise delete it: same session id.
#
# Returns 0 held · 1 write failed · 2 bad ref, bad stamp or no session id ·
# 3 left alone, a live claim by another session. The one-claim-per-session rule
# is not applied: a hold is not a pickup, and session-budget.sh never sees it.
# <project-ref> is the issue the hand-off was posted on (brik-llm#6293): any
# /resume of it may take the hold, not only the /resume of this one hand-off.
hold_issue_claim() {
  local ref="${1:-}" hold_for="${2:-}" hold_project="${3:-}" my_session resolved owner repo num
  my_session="$(claim_session_id)"
  if [ -z "$my_session" ]; then
    echo -e "${_IC_YELLOW}⚠  No session id (CLAUDE_CODE_SESSION_ID) — a hold needs one. Holding nothing.${_IC_NC}" >&2
    return 2
  fi
  claim_stamp_to_epoch "$hold_for" >/dev/null 2>&1 || {
    echo "  · '${hold_for}' is not a hand-off timestamp (YYYY-MM-DDTHH:MM:SSZ) — nothing held" >&2
    return 2
  }
  command -v gh >/dev/null 2>&1 || { echo -e "${_IC_YELLOW}⚠  gh not on PATH — nothing held.${_IC_NC}" >&2; return 1; }
  resolved="$(_ic_resolve_ref "$ref")" || { echo "  · '${ref}' is not an issue reference — skipped" >&2; return 2; }
  read -r owner repo num <<<"$resolved"
  { [ -n "$owner" ] && [ -n "$repo" ] && [ -n "$num" ]; } || return 2

  local found id="" body their_session ident my_host stamp new_body
  found="$(_ic_find_claim "$owner" "$repo" "$num" strict)" || {
    echo -e "${_IC_YELLOW}⚠  ${owner}/${repo}#${num}: could not read the comments — nothing held.${_IC_NC}" >&2
    return 1
  }
  if [ -n "$found" ]; then
    id="${found%%$'\t'*}"
    body="${found#*$'\t'}"
    their_session="$(parse_claim_session "$body")"
    if [ "$their_session" != "$my_session" ]; then
      parsed="$(parse_claim "$body")" && stamp="$(printf '%s' "$parsed" | cut -f3)" \
        && ! claim_is_stale "$stamp" "$(date -u +%s)" "$(claim_window_of_body "$body" "$CLAIM_STALE_SECONDS")" && {
        echo "  · ${owner}/${repo}#${num}: claimed by session ${their_session:-unknown} — left in place"
        return 3
      }
      id=""
    fi
  fi

  ident="$(claim_identity "")"
  my_host="${ident%%$'\t'*}"
  new_body="$(claim_marker_body "$my_host" "hold-for-resume" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$my_session" "$(claim_peer_name)" "$hold_for" "" "$hold_project")"
  if [ -n "$id" ]; then
    gh api -X PATCH "repos/$owner/$repo/issues/comments/$id" -f body="$new_body" >/dev/null 2>&1 || return 1
  else
    gh api -X POST "repos/$owner/$repo/issues/$num/comments" -f body="$new_body" >/dev/null 2>&1 || return 1
  fi
  echo -e "${_IC_GREEN}✓ Held ${owner}/${repo}#${num} for the /resume of the hand-off posted ${hold_for}${hold_project:+ on ${hold_project}} (${CLAIM_HOLD_SECONDS}s).${_IC_NC}"
  return 0
}

# ── Lease renewal (brik-llm#4550) ───────────────────────────────────
#
# A claim marker is ALREADY a lease — it carries Host, Session, Since and a TTL
# (CLAIM_STALE_SECONDS, :131). Nothing ever renewed `Since`, so the lease decayed
# into a 12h timer and was wrong in both directions: an ended session kept
# refusing a ticket for up to 12h, and a session still running at 12h+1s read
# `stale`, which is how a ticket gets built twice.
#
# brik-llm#4542 answered only the second half, and only for /resume: it probes
# the claimant's heartbeat over the SSH mesh from resume-supersede-check.sh.
# Renewal answers both halves at EVERY call site at once, because
# check_issue_claim, claim-probe.sh and resume-supersede-check.sh all read
# `Since` already — not one of them changes. It also works when the claimant's
# machine is asleep, which a mesh probe cannot.
#
# PROMOTE-ONLY BY CONSTRUCTION — the same one-way rule as session-heartbeat.sh
# :32-43, but here it is structural rather than a convention to uphold: a session
# can only rewrite a marker whose `Session` row is its own id, so a renewal can
# lengthen its own claim and has no path to shortening a rival's. A renewal that
# fails for any reason leaves the stamp exactly as it was, and the timer decides
# as it did before.
#
# Only the `Since` row is rewritten, plus the stamp in `Expected release` when the
# marker carries one (#7826). Host, Branch and Session are passed through
# untouched rather than re-rendered through claim_marker_body, so a renewal can
# never reformat a marker written by a different version of this lib.

_ic_renew_dir() { printf '%s' "${BRIK_CLAIM_RENEW_DIR:-$HOME/.brik/claim-renew}"; }

# Resolved at call time, never bound at source time — the exact false pass
# session-heartbeat.sh:64-68 documents, where a knob set after the lib is sourced
# is silently ignored and the test passes by reading the real directory.
_ic_renew_window() { printf '%s' "${CLAIM_RENEW_THROTTLE_SECONDS:-600}"; }

# One stamp per session per ticket: two sessions renewing two claims on the same
# issue must not share a throttle, and one session holding claims on several
# tickets must renew each.
_ic_renew_stamp_file() {  # <session> <owner> <repo> <num>
  printf '%s/%s' "$(_ic_renew_dir)" \
    "$(printf '%s--%s-%s-%s' "${1:-}" "${2:-}" "${3:-}" "${4:-}" \
       | tr -c 'A-Za-z0-9._-' '-' | cut -c1-180)"
}

# renew_issue_claim [--force] <issue-ref>
#
# Returns: 0 renewed · 1 a read or write failed · 2 bad ref or no session id ·
# 3 nothing of mine here (no marker, or another session's — left untouched) ·
# 4 throttled, and nothing was read or written.
renew_issue_claim() {
  local ref="" force=0
  while [ $# -gt 0 ]; do
    case "${1:-}" in
      --force) force=1; shift ;;
      *) ref="${1:-}"; shift ;;
    esac
  done

  local my_session resolved owner repo num
  my_session="$(claim_session_id)"
  # No session id means no way to tell my claim from a rival's — the same reason
  # release_issue_claim refuses. Renewing on host+branch would let two sessions
  # sharing claim-write.sh's placeholder branch renew each other's leases.
  [ -n "$my_session" ] || return 2
  resolved="$(_ic_resolve_ref "$ref")" || return 2
  read -r owner repo num <<<"$resolved"
  { [ -n "$owner" ] && [ -n "$repo" ] && [ -n "$num" ]; } || return 2

  # THROTTLE FIRST, before `gh` is looked up let alone called. Everything above
  # this point is string handling; this is the line that makes a per-turn hook
  # affordable.
  local stamp_file last now
  stamp_file="$(_ic_renew_stamp_file "$my_session" "$owner" "$repo" "$num")"
  now="$(date +%s)"
  if [ "$force" -eq 0 ] && [ -r "$stamp_file" ]; then
    last="$(cat "$stamp_file" 2>/dev/null)"
    case "$last" in
      ''|*[!0-9]*) : ;;  # unreadable stamp → renew now and rewrite it
      *) [ "$(( now - last ))" -lt "$(_ic_renew_window)" ] && return 4 ;;
    esac
  fi

  command -v gh >/dev/null 2>&1 || return 1

  local found id body their_session new_body stamp
  found="$(_ic_find_claim "$owner" "$repo" "$num" strict)" || return 1
  # No marker at all is not an error and not something to retry every turn —
  # stamp it so an unclaimed ticket costs one read per window, not one per turn.
  [ -n "$found" ] || { _ic_renew_touch "$stamp_file" "$now"; return 3; }
  id="${found%%$'\t'*}"
  body="${found#*$'\t'}"
  their_session="$(parse_claim_session "$body")"
  if [ "$their_session" != "$my_session" ]; then
    _ic_renew_touch "$stamp_file" "$now"
    return 3
  fi
  # A marker with no `Since` row is not one this lib wrote; rewriting it would
  # invent a lease rather than renew one.
  parse_claim "$body" >/dev/null 2>&1 || { _ic_renew_touch "$stamp_file" "$now"; return 3; }
  # A hold is a bridge to the next /resume; renewing it would make it a lease.
  [ -z "$(parse_claim_hold "$body")" ] || { _ic_renew_touch "$stamp_file" "$now"; return 3; }

  stamp="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  # Expected release moves with Since (#7826), by the window the claimant wrote
  # (old Expected release − old Since), never this caller's CLAIM_STALE_SECONDS:
  # the heartbeat renews the 1h lane from a shell that holds the 12h default.
  # Either stamp unparseable leaves the row as it was.
  local expect="" old_since old_expect since_epoch expect_epoch now_epoch
  old_since="$(parse_claim "$body" | cut -f3)"
  old_expect="$(parse_claim_expected_release "$body")"
  old_expect="${old_expect%% *}"
  if [ -n "$old_expect" ] \
     && since_epoch="$(claim_stamp_to_epoch "$old_since" 2>/dev/null)" \
     && expect_epoch="$(claim_stamp_to_epoch "$old_expect" 2>/dev/null)" \
     && now_epoch="$(claim_stamp_to_epoch "$stamp" 2>/dev/null)"; then
    expect="$(claim_epoch_to_stamp $(( now_epoch + expect_epoch - since_epoch )) 2>/dev/null)" || expect=""
  fi
  # awk, not sed: a claim body is arbitrary text from the API and a sed
  # replacement string would have to escape every & and backslash in it. Only the
  # FIRST Since row is touched, so a marker quoting another marker cannot be
  # rewritten twice; the same holds for Expected release, and only its stamp is
  # replaced, so the suffix after it survives.
  new_body="$(printf '%s\n' "$body" | awk -v stamp="$stamp" -v expect="$expect" '
    !done && /^\| Since \| .* \|$/ { print "| Since | " stamp " |"; done = 1; next }
    expect != "" && !edone && /^\| Expected release \| [^ ]+ .*\|$/ {
      sub(/^\| Expected release \| [^ ]+/, "| Expected release | " expect); edone = 1
    }
    { print }
  ')"
  [ -n "$new_body" ] || return 1

  gh api -X PATCH "repos/$owner/$repo/issues/comments/$id" -f body="$new_body" >/dev/null 2>&1 || return 1
  _ic_renew_touch "$stamp_file" "$now"
  return 0
}

# Best-effort: a throttle stamp that cannot be written costs an extra API read
# next turn, never a failed renewal.
_ic_renew_touch() {  # <file> <epoch>
  local f="${1:-}" now="${2:-}"
  [ -n "$f" ] || return 0
  mkdir -p "$(dirname "$f")" 2>/dev/null || return 0
  printf '%s\n' "$now" > "$f" 2>/dev/null || true
  return 0
}

# ── Comment digest, network half (brik-llm#2755) ───────────────────

# Acknowledgement without ever aborting the caller. Same contract as
# issue-overlap.sh's _io_confirm, and duplicated rather than reused for the same
# reason _ic_resolve_ref is: /resume sources this lib ALONE, so a cross-lib call
# would be an undefined function on that path.
#
# A bare `read -r` here would be the #1692 regression: read returns 1 on EOF,
# new-task.sh calls into this under `set -euo pipefail`, and a closed stdin would
# take the script down before the worktree was created.
_ic_confirm() {
  if [ "${NEW_TASK_YES:-0}" = "1" ] || [ ! -t 0 ]; then
    echo -e "${_IC_YELLOW}   → non-interactive: proceeding automatically.${_IC_NC}" >&2
    return 0
  fi
  echo -e "${_IC_YELLOW}   Press Enter to continue anyway, Ctrl+C to abort.${_IC_NC}" >&2
  read -r || true
}

# report_issue_comments <issue-ref> [--report]
#
# Surfaces what the issue BODY does not say. The body is the brief as filed; a
# comment is what has happened since, and nothing in the pickup path read one
# until this existed (brik-llm#2755).
#
# Zero comments is silent — no line, no prompt. That is deliberate: 60 of the 100
# newest open brik-llm issues had no comments when this shipped (measured
# 2026-08-27), so a gate that announced itself on every pickup would spend its
# credibility on the majority case where it has nothing to say.
#
# --report prints and returns 0 without prompting, for /resume — the same posture
# as check_issue_claim's --report, so a pickup does not grow a second
# differently-shaped warning block.
#
# Always returns 0. This is an advisory read, never a gate that can refuse: an
# unreadable comment list means no advice, and the claim gate above is what
# actually stops a second session.
report_issue_comments() {
  local ref="${1:-}" mode="${2:-prompt}"
  [ -z "$ref" ] && return 0
  command -v gh >/dev/null 2>&1 || return 0

  local resolved owner repo num
  resolved="$(_ic_resolve_ref "$ref")" || return 0
  read -r owner repo num <<<"$resolved"
  # Same partial-triple guard as check_issue_claim (brik-llm#2798). Silent here —
  # this half is advisory, and its own contract is never to abort a pickup.
  { [ -n "$owner" ] && [ -n "$repo" ] && [ -n "$num" ]; } || return 0

  if ! _ic_fetch_comments "$owner" "$repo" "$num"; then
    echo -e "${_IC_YELLOW}⚠  jq not on PATH — skipping the comment digest for ${owner}/${repo}#${num}.${_IC_NC}" >&2
    return 0
  fi

  local digest rest count login stamp body head now then_epoch age_str
  digest="$(printf '%s\n' "$_IC_COMMENTS_NDJSON" | comment_digest)" || return 0

  # Peel the three metadata fields; the body is last because it carries newlines,
  # so cut cannot be used on it.
  count="${digest%%$'\t'*}"; rest="${digest#*$'\t'}"
  login="${rest%%$'\t'*}";   rest="${rest#*$'\t'}"
  stamp="${rest%%$'\t'*}";   body="${rest#*$'\t'}"
  head="$(comment_headline "$body")"

  age_str=""
  now="$(date -u +%s)"
  if then_epoch="$(claim_stamp_to_epoch "$stamp")"; then
    age_str=" ($(claim_age_human "$(( now - then_epoch ))") ago)"
  fi

  echo "" >&2
  if [ "$count" -eq 1 ]; then
    echo -e "${_IC_YELLOW}⚠  ${owner}/${repo}#${num} has 1 comment the body does not include:${_IC_NC}" >&2
  else
    echo -e "${_IC_YELLOW}⚠  ${owner}/${repo}#${num} has ${count} comments the body does not include:${_IC_NC}" >&2
  fi
  echo "    newest — ${login}, ${stamp}${age_str}" >&2
  echo "    \"${head}\"" >&2
  echo "" >&2
  echo -e "${_IC_YELLOW}   A comment postdates the brief, so treat it as SUPERSEDING the body.${_IC_NC}" >&2
  echo -e "${_IC_YELLOW}   #2645 was built twice because an 18-hour-old comment holding three${_IC_NC}" >&2
  echo -e "${_IC_YELLOW}   finished acceptance runs went unread (brik-llm#2755).${_IC_NC}" >&2
  echo "     gh issue view ${num} --repo ${owner}/${repo} --comments" >&2

  [ "$mode" = "--report" ] && return 0
  _ic_confirm
  return 0
}
