#!/bin/bash
# Sync canonical devbar widgets from BDS to all known consumers.
#
# Source of truth: components/ui/BrikDevBar/widgets/
# Run after editing any vanilla widget in BDS.
#
# Destinations (per #466 sync map):
#   - brik-client-portal/public/                  (browser-served)
#   - brik-client-portal/scripts/mockup-shared/   (mockup pipeline)
#   - brikdesigns/public/                          (browser-served, staging dev-tools)
#   - brik-bds/.storybook/public/                  (Storybook iframe)
#   - brik-llm/scripts/brik-dev-tool/widgets/     (Astro mockup pipeline cache)
#
# Divergence guard (#1538): this sync used to `cp` unconditionally, which assumes
# every consumer is a pure mirror. When one is not, the copy is a silent feature
# deletion — brik-client-portal carried `dom_path` support in its inspect widget
# that BDS lacked, and only the portal's own pre-commit tests caught the loss.
#
# So the sync now runs in two phases. Phase 1 checks every destination against
# every version of its canonical widget ever committed to brik-bds (git history)
# plus the current source; phase 2 copies only if nothing diverged. A copy that
# matches some committed version is merely stale and safe to overwrite; one that
# matches none carries a hand-edit, fails the whole run by name and copies
# nothing, so divergence surfaces as a decision instead of a loss.
#
# History, not a recorded last-synced hash (#2398): the cross-repo copies land
# on their own schedule (the portal mirror only at its next bds bump, via
# propagate.sh), so a recorded hash claimed content no consumer held yet and the
# next run read that gap as divergence. A merge can no longer arm the guard.
#
# Editing a widget — the whole sequence:
#   1. Edit components/ui/BrikDevBar/widgets/<widget>.js.
#   2. Run this sync and commit the .storybook/public/ copy in the same PR
#      (scripts/__tests__/devbar-widget-sync.test.mjs fails until you do).
#   3. Nothing else in that PR. The cross-repo copies catch up later: the portal
#      mockup-shared/ mirror via propagate.sh at its next bds bump (its parity
#      test pins it to the INSTALLED package, so never PR it ahead of a bump);
#      portal public/, brikdesigns public/ and the brik-llm cache on the next
#      run of this sync, PR'd in each repo.
#
# Usage:
#   ./scripts/sync-devbar-widgets.sh            # guarded sync
#   ./scripts/sync-devbar-widgets.sh --force    # overwrite divergent copies
#   ./scripts/sync-devbar-widgets.sh --list-portal-mirror
#       Print the widget filenames mirrored into brik-client-portal's
#       scripts/mockup-shared/, one per line, and exit. propagate.sh reads this
#       when bumping the portal so the mirror is re-synced in the same commit as
#       the version bump — the portal's #1583 parity gate asserts the committed
#       mirror is byte-identical to the INSTALLED package, so a bump alone lands
#       a red PR (brikdesigns/brik-client-portal#2585 fixed one by hand).
#       A list rather than a sync: propagate must write into its own PR worktree
#       and source from that worktree's node_modules, while the registrations
#       below target the primary checkout. Sharing the list keeps one place to
#       add a widget; sharing the copy would need the destinations to move.

set -e

FORCE=0
LIST_PORTAL_MIRROR=0
for arg in "$@"; do
  case "$arg" in
    --force) FORCE=1 ;;
    --list-portal-mirror) LIST_PORTAL_MIRROR=1 ;;
    # Print the header comment and stop at the first non-comment line, so the
    # range cannot drift out of date when the header grows (#1561).
    -h|--help) sed -n '2,${/^#/!q;p;}' "$0"; exit 0 ;;
    *) echo "sync-devbar-widgets: unknown arg: $arg" >&2; exit 2 ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# Resolve the BDS primary checkout regardless of whether we run from primary
# or a worktree. --git-common-dir returns the primary's .git directory.
# --path-format=absolute is required: the bare form returns a path relative to
# the -C dir, which a later `cd` would resolve against the caller's CWD instead
# of SCRIPT_DIR — that silently no-op'd the whole sync when run from any other
# repo's root (e.g. brik-llm's sync-downstream.sh wrapper).
COMMON_DIR="$(git -C "$SCRIPT_DIR" rev-parse --path-format=absolute --git-common-dir 2>/dev/null)"
if [[ -z "$COMMON_DIR" || ! -d "$COMMON_DIR" ]]; then
  echo "Error: could not resolve the brik-bds git dir from $SCRIPT_DIR" >&2
  echo "       (run from inside brik-bds or a brik-bds worktree)" >&2
  exit 1
fi
BDS_PRIMARY="$(dirname "$COMMON_DIR")"

# WIDGETS reads from the *current* worktree (so edits in this worktree
# propagate without committing first). Falls back to BDS primary.
WORKTREE_ROOT="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel)"
WIDGETS="$WORKTREE_ROOT/components/ui/BrikDevBar/widgets"
[[ -d "$WIDGETS" ]] || WIDGETS="$BDS_PRIMARY/components/ui/BrikDevBar/widgets"

GH_ROOT="$(cd "$BDS_PRIMARY/../.." && pwd)"

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'

# Every blob the canonical widget has been committed as, one per line. --follow
# keeps versions from before a rename. A shallow clone lists fewer — the guard
# then flags more, never less.
committed_blobs() {
  git -C "$(dirname "$1")" log --raw --no-abbrev --follow --format= -- "$(basename "$1")" \
    | awk '{print $4}'
}

# Destination path for messages, relative to the GitHub root.
display_path() {
  printf '%s' "${1#"$GH_ROOT"/}"
}

# Registered (src, dest, label) triples. Parallel indexed arrays rather than an
# associative array: /bin/bash on macOS is 3.2, which has no `declare -A`.
SRCS=(); DESTS=(); LABELS=()
register() {
  SRCS+=("$1"); DESTS+=("$2"); LABELS+=("$3")
}

# Silent under --list-portal-mirror: that output is parsed by propagate.sh, so a
# banner on stdout would be read as a filename.
if [ "$LIST_PORTAL_MIRROR" != "1" ]; then
  echo "Syncing canonical devbar widgets from $WIDGETS"
  echo ""
fi

# brik-client-portal mirror (mockup pipeline)
PORTAL_MIRROR="$GH_ROOT/product/brik-client-portal/scripts/mockup-shared"
register "$WIDGETS/devbar.js"          "$PORTAL_MIRROR/devbar.js"          "portal mirror     devbar.js"
register "$WIDGETS/feedback-widget.js" "$PORTAL_MIRROR/feedback-widget.js" "portal mirror     feedback-widget.js"
register "$WIDGETS/inspect-widget.js"  "$PORTAL_MIRROR/inspect-widget.js"  "portal mirror     inspect-widget.js"
register "$WIDGETS/events-widget.js"   "$PORTAL_MIRROR/events-widget.js"   "portal mirror     events-widget.js"

# Emit just the mockup-shared mirror filenames, before the other consumers are
# registered — propagate.sh mirrors only this set. Exiting here keeps the list
# authoritative: a widget added above appears in propagate's next run for free.
if [ "$LIST_PORTAL_MIRROR" = "1" ]; then
  for i in "${!DESTS[@]}"; do
    case "${DESTS[$i]}" in
      "$PORTAL_MIRROR"/*) basename "${DESTS[$i]}" ;;
    esac
  done
  exit 0
fi

# brik-client-portal public/ (browser-served)
PORTAL_PUBLIC="$GH_ROOT/product/brik-client-portal/public"
register "$WIDGETS/devbar.js"         "$PORTAL_PUBLIC/brik-devbar.js"        "portal public/    brik-devbar.js"
register "$WIDGETS/inspect-widget.js" "$PORTAL_PUBLIC/brik-inspect.js"       "portal public/    brik-inspect.js"
register "$WIDGETS/events-widget.js"  "$PORTAL_PUBLIC/brik-events-widget.js" "portal public/    brik-events-widget.js"

# brikdesigns public/ (browser-served, staging dev-tools)
# brikdesigns is Brik's own Next.js marketing-site repo under brik/, NOT web/
# (web/brikdesigns was a stale build husk — no repo, no public/). #1047
# No feedback-widget.js here: brikdesigns DevTools uses the React
# DevFeedbackWidget from BDS, not the vanilla widget (brikdesigns#479 / #644).
BRIKDESIGNS_PUBLIC="$GH_ROOT/brik/brikdesigns/public"
register "$WIDGETS/devbar.js"          "$BRIKDESIGNS_PUBLIC/brik-devbar.js"           "brikdesigns public/ brik-devbar.js"
register "$WIDGETS/inspect-widget.js"  "$BRIKDESIGNS_PUBLIC/brik-inspect.js"          "brikdesigns public/ brik-inspect.js"

# BDS Storybook preview iframe — write to the *current* checkout (worktree or
# primary) so commits from a task worktree capture these files. Previously this
# wrote to BDS_PRIMARY, which left the worktree's tree clean and caused
# brik-bds#473 to miss tracking three of the four widget files.
BDS_STORYBOOK_PUBLIC="$WORKTREE_ROOT/.storybook/public"
register "$WIDGETS/devbar.js"         "$BDS_STORYBOOK_PUBLIC/brik-devbar.js"        "bds storybook     brik-devbar.js"
register "$WIDGETS/inspect-widget.js" "$BDS_STORYBOOK_PUBLIC/brik-inspect.js"       "bds storybook     brik-inspect.js"
register "$WIDGETS/feedback-widget.js" "$BDS_STORYBOOK_PUBLIC/brik-feedback-widget.js" "bds storybook     brik-feedback-widget.js"
register "$WIDGETS/events-widget.js"  "$BDS_STORYBOOK_PUBLIC/brik-events-widget.js" "bds storybook     brik-events-widget.js"

# brik-llm cache (Astro mockup pipeline reads from here via inject-widgets.sh)
LLM_WIDGETS="$GH_ROOT/brik/brik-llm/scripts/brik-dev-tool/widgets"
register "$WIDGETS/devbar.js"          "$LLM_WIDGETS/devbar.js"          "brik-llm cache    devbar.js"
register "$WIDGETS/inspect-widget.js"  "$LLM_WIDGETS/inspect-widget.js"  "brik-llm cache    inspect-widget.js"
register "$WIDGETS/feedback-widget.js" "$LLM_WIDGETS/feedback-widget.js" "brik-llm cache    feedback-widget.js"
register "$WIDGETS/events-widget.js"   "$LLM_WIDGETS/events-widget.js"   "brik-llm cache    events-widget.js"

# ── Phase 1: refuse to clobber a diverged consumer ──────────────────────────
#
# A destination is safe to overwrite when it holds the current source or any
# committed version of it — stale, but nothing of its own. Anything else means
# someone edited the consumer copy directly, and copying over it would delete
# that work — so name the file and stop before writing anything.
DIVERGED=()
for i in "${!DESTS[@]}"; do
  dest="${DESTS[$i]}"
  [[ -d "$(dirname "$dest")" ]] || continue   # consumer not checked out — phase 2 skips it
  [[ -f "$dest" ]] || continue                # new file at a known consumer — nothing to lose

  actual="$(git hash-object "$dest")"
  [[ "$actual" == "$(git hash-object "${SRCS[$i]}")" ]] && continue
  committed_blobs "${SRCS[$i]}" | grep -qx "$actual" && continue
  DIVERGED+=("${LABELS[$i]}  →  $(display_path "$dest")")
done

if (( FORCE == 0 )) && (( ${#DIVERGED[@]} > 0 )); then
  echo -e "${RED}✗ Refusing to sync — nothing was copied.${NC}" >&2
  echo "" >&2
  echo -e "${RED}  Matches no committed version of its canonical widget:${NC}" >&2
  for d in "${DIVERGED[@]}"; do echo "    $d" >&2; done
  echo "" >&2
  echo "  These consumer copies carry edits BDS does not have. Copying over them" >&2
  echo "  would delete that work (#1538). Upstream the change into" >&2
  echo "  components/ui/BrikDevBar/widgets/ first, then re-run this sync." >&2
  echo "" >&2
  echo "  Deliberate overwrite: ./scripts/sync-devbar-widgets.sh --force" >&2
  exit 1
fi

(( FORCE == 1 )) && echo -e "  ${YELLOW}!${NC} --force: divergence checks bypassed"

# ── Phase 2: copy ───────────────────────────────────────────────────────────
for i in "${!DESTS[@]}"; do
  src="${SRCS[$i]}"; dest="${DESTS[$i]}"
  if [[ -d "$(dirname "$dest")" ]]; then
    cp "$src" "$dest"
    echo -e "  ${GREEN}✓${NC} ${LABELS[$i]}"
  else
    echo -e "  ${YELLOW}-${NC} ${LABELS[$i]}  (skipped — destination dir missing)"
  fi
done

# The inspector manifest is deliberately NOT synced here (#1552). Copying it was
# the drift vector: this script only runs on a dev machine with brik-bds checked
# out, so each consumer's copy froze at whatever version last ran the sync —
# .storybook/public reached bds_version 0.41.0 against a 0.138.0 package, and
# the portal's committed copy sat at 0.10.0 for three months.
#
# Each consumer now generates it at build time instead, from the BDS version it
# actually has installed: brik-bds from its local dist/ via prestorybook, and
# the app consumers from node_modules/@brikdesigns/bds/dist/bds-manifest.json
# (kept fresh by BDS's prepublishOnly). A copy that is always regenerated from
# the installed package cannot drift.

echo ""
echo "Done. Commit the sync in each affected repo."
