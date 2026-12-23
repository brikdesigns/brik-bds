#!/usr/bin/env bash
# Version arithmetic for the publish-on-merge path (brik-bds#3667).
#
# Three workflows need the same answer to "what version comes next" and "may
# this queue entry land", so the rules live here once:
#
#   release-bump.yml        `next`         writes the version onto a labelled PR
#   base-freshness-check    `check-queue`  ejects a merge-queue entry whose bump
#                                          another entry already took
#   release-on-merge.yml    `level`        decides whether a merged commit is tagged
#
# The label is the release gesture: `release:minor` or `release:patch` (minor
# wins when both are on). There is no `release:major` while BDS is 0.x — the
# pre-1.0 policy puts a breaking change in the minor slot (docs/RELEASE.md).
#
# Pure functions, no network, no git: the callers read tags and package.json
# and pass the values in, so scripts/test/test-release-version.sh covers every
# branch without a fixture repo.
#
# Usage:
#   release-version.sh level <label> [<label>...]          → minor | patch | (empty)
#   release-version.sh max <ver> [<ver>...]                 → highest stable x.y.z
#   release-version.sh next <minor|patch> <ver> [<ver>...]  → bump of the highest <ver>
#   release-version.sh check-queue <level> <parent_ver> <head_ver> <latest_tag_ver>
#                                                           → exit 0 ok, 1 refused

set -u

# Highest stable x.y.z among the arguments. A prerelease (anything with a `-`,
# e.g. a canary 0.287.1-canary.pr3716.1) never counts as "the latest version".
rv_max() {
  local v
  for v in "$@"; do
    v="${v#v}"
    [[ "$v" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] && printf '%s\n' "$v"
  done | sort -t. -k1,1n -k2,2n -k3,3n | tail -n1
}

rv_bump() {
  local level="$1" v="${2#v}" major minor patch
  IFS=. read -r major minor patch <<<"$v"
  case "$level" in
    minor) printf '%s.%s.0\n' "$major" "$((minor + 1))" ;;
    patch) printf '%s.%s.%s\n' "$major" "$minor" "$((patch + 1))" ;;
    *) echo "release-version: unknown level '$level'" >&2; return 2 ;;
  esac
}

# 0 when $1 is strictly greater than $2 (both x.y.z).
rv_gt() {
  [ "$1" != "$2" ] && [ "$(rv_max "$1" "$2")" = "${1#v}" ]
}

rv_level() {
  local l level=""
  for l in "$@"; do
    case "$l" in
      release:minor) level="minor" ;;
      release:patch) [ -z "$level" ] && level="patch" ;;
    esac
  done
  printf '%s\n' "$level"
}

rv_next() {
  local level="$1"; shift
  local base
  base="$(rv_max "$@")"
  [ -n "$base" ] || { echo "release-version: no x.y.z version among: $*" >&2; return 2; }
  rv_bump "$level" "$base"
}

# A release-labelled entry lands only when its squash moves the version past
# both the entry it sits on and the newest tag. Two PRs that each bumped
# 0.287.2 → 0.287.3 apply cleanly on top of each other (identical hunks), so
# without this the second would land with no version change and AC2's "two
# merges, two versions" would quietly fail. Ejected, release-bump.yml re-bumps
# it on `dequeued`.
rv_check_queue() {
  local level="$1" parent="$2" head="$3" tag="$4"
  [ -n "$level" ] || { echo "not a release entry — nothing to check"; return 0; }
  if ! rv_gt "$head" "$parent"; then
    echo "REFUSED — release entry leaves the version at $head (entry below it: $parent)."
    echo "Another queued release took this number; the PR is re-bumped when it leaves the queue."
    return 1
  fi
  if [ -n "$tag" ] && ! rv_gt "$head" "$tag"; then
    echo "REFUSED — release entry version $head is not above the newest tag v$tag."
    return 1
  fi
  echo "OK — release entry moves $parent → $head (newest tag ${tag:-none})."
}

if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  cmd="${1:-}"; shift || true
  case "$cmd" in
    level) rv_level "$@" ;;
    max) rv_max "$@" ;;
    next) rv_next "$@" ;;
    check-queue) rv_check_queue "$@" ;;
    *) grep -E '^#   (release-version\.sh|  )' "$0" >&2; exit 2 ;;
  esac
fi
