#!/usr/bin/env python3
"""report-meta.py — The metadata contract for docs/reports, and its gate.

ADR-046 Decision 1 makes a portal table the index of every infra report, and
names the prerequisite: reports must carry metadata the index can read. Before
brik-llm#4101 none did. 11 of 47 brik-llm reports had any `<meta name=…>`, and
the only name among them was `viewport`. So nothing could answer "what is
stale", "what supersedes this" or "who owns it".

This one file defines the contract, stamps it onto a report, checks it, and
writes the manifest the index reads. The contract itself, with field meanings,
is documented in docs/reports/README.md § Metadata contract.

Every committed report under docs/reports/ carries these nine tags:

    report-status      active | archived
    report-type        audit | assessment | plan | retro | reference
    report-themes      a comma-separated list of the theme vocabulary below, or none
    report-subject     brik | bds | portal | llm
    report-owner       a GitHub login
    report-generated   YYYY-MM-DD — the date the content describes
    report-supersedes  repo-relative path of the report this replaces, an
                       https:// URL for a predecessor outside the store, or none
    report-cadence     once | on-demand | daily | weekly | monthly
    report-source      repo-relative path of the generator, or manual

plus, from FOLLOWUPS_FROM on, one or more `report-follow-up` rows (see below).

Themes reuse the GitHub `theme:*` labels so a report and a ticket filter the
same way: accessibility, agent-ops, backlog, design-system, documentation,
observability, performance, release, security-hardening, tech-debt, ui-cleanup.
A report may carry none.

Status is binary, like `engagements.status`. A replaced report is `archived`,
and the report that replaced it names it in `report-supersedes`; "superseded" is
that pointer, not a third state. The title carries no status.

The filename carries no data: `<kebab-slug>.html`. The date is read from
`report-generated`, never parsed from the name, so the three repos' existing
names (undated, date-suffixed, date-prefixed) all conform with no rename.

This file is a WATCHED TWIN (scripts/audit/overlap-twin-drift.py::TWINS). The
canonical copy is brik-llm's. Edit it there, then re-sync the consumers.

Usage (global flags go before the subcommand):
    report-meta.py [--json] check [--offline]  # exit 1 on any violation
    report-meta.py [--dry-run] manifest [--write]
    report-meta.py parse FILE...               # JSON {path: meta}
    report-meta.py [--dry-run] [--json] stamp FILE --status S --type T --themes L --subject S
                   [--owner O] [--generated D] [--supersedes P] [--cadence C] [--source P]
                   [--follow-up ROW]...     # repeat; a first stamp needs at least one
    Every subcommand takes --root DIR (default: the repo containing the cwd).

`check` fails on: a missing, duplicated or invalid tag; a theme outside the
vocabulary or repeated; a subject that disagrees with the report's folder; a
title that starts with `[ARCHIVED]` (status carries it); a supersedes PATH
pointing at a missing report, or one that is not `archived`; a source path that
does not exist; a non-kebab filename; a stale manifest.

Reports dated on or after FOLLOWUPS_FROM also carry a Follow-ups block (brik-llm#5972):
one `<meta name="report-follow-up" content="…">` per ask the report makes, inside the
same marked block. A row is `<repo>#N` or `<owner>/<repo>#N` (an issue that exists),
`digest:<repo>#N` (an issue labelled `meta:digest`), or `dropped: <reason>`. A report
with no asks carries the single row `none`. A report dated before FOLLOWUPS_FROM is
grandfathered: it may omit the block, but a row it does carry is still checked.
From ALL_DROPPED_FROM on, an audit, assessment or plan whose rows are all `dropped:`
fails: its backlog is filed, and at least one row names an issue (brik-llm#6317).
Existence is looked up with `gh api`; `--offline` skips the lookup and says so.

A supersedes URL names a predecessor this repo does not hold — a claude.ai
artifact, a Notion page, another repo's store — so nothing here can mark it
`archived` and nothing here can resolve it. It is recorded, not enforced: it
trips no reciprocity rule.

Exit codes: 0 clean · 1 violations · 2 usage or unreadable input.

Requirements: Python 3.9+ (stdlib only), git. No network.
"""

from __future__ import annotations

import argparse
import datetime as dt
import html
import html.parser
import json
import re
import subprocess
import sys
from pathlib import Path

REPORTS_REL = "docs/reports"
MANIFEST_REL = f"{REPORTS_REL}/manifest.json"
CANONICAL = "brikdesigns/brik-llm:scripts/reports/report-meta.py"

FIELDS = (
    "report-status",
    "report-type",
    "report-themes",
    "report-subject",
    "report-owner",
    "report-generated",
    "report-supersedes",
    "report-cadence",
    "report-source",
)
STATUSES = ("active", "archived")
TYPES = ("audit", "assessment", "plan", "retro", "reference")
# Mirrors the repo's `theme:*` GitHub labels; keep in step with the portal's
# ops_reports.themes check (src/lib/ops-reports/manifest.ts REPORT_THEMES).
THEMES = ("accessibility", "agent-ops", "backlog", "design-system", "documentation",
          "observability", "performance", "release", "security-hardening", "tech-debt",
          "ui-cleanup")
NO_THEMES = "none"
SUBJECTS = ("brik", "bds", "portal", "llm")
CADENCES = ("once", "on-demand", "daily", "weekly", "monthly")
OWNER_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
NAME_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*\.html$")
# `https://` only: a predecessor worth recording is reachable, and `http://` left
# open would swallow a typo'd path into the unchecked branch (brik-llm#4422).
SUPERSEDES_URL_RE = re.compile(r"^https://[^\s\"'<>]+$")
ARCHIVED_PREFIX = "[ARCHIVED]"

# The Follow-ups block (brik-llm#5972). A report dated before the day it landed
# is grandfathered by `report-generated`, so no existing report is rewritten.
FOLLOWUP_TAG = "report-follow-up"
FOLLOWUPS_FROM = "2026-12-04"
FOLLOWUP_NONE = "none"
DEFAULT_ORG = "brikdesigns"
ISSUE_REF = r"(?:(?P<owner>[A-Za-z0-9][A-Za-z0-9-]{0,38})/)?(?P<repo>[A-Za-z0-9._-]+)#(?P<num>\d+)"
ISSUE_RE = re.compile(rf"^{ISSUE_REF}$")
DIGEST_RE = re.compile(rf"^digest:\s*{ISSUE_REF}$")
DROPPED_RE = re.compile(r"^dropped:\s*(?P<why>\S.*)$")
DIGEST_LABEL = "meta:digest"
# brik-llm#6317: an audit, assessment or plan lists work, so a block of only
# `dropped:` rows is a backlog left unfiled. Dated from the day the rule landed,
# so no merged report is re-judged.
ALL_DROPPED_FROM = "2026-12-18"
BACKLOG_TYPES = ("audit", "assessment", "plan")

BLOCK_OPEN = "<!-- report-meta: contract in docs/reports/README.md (ADR-046) -->"
BLOCK_CLOSE = "<!-- /report-meta -->"
BLOCK_RE = re.compile(re.escape(BLOCK_OPEN) + r".*?" + re.escape(BLOCK_CLOSE) + r"\n?", re.S)


class _MetaParser(html.parser.HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.meta: dict[str, list[str]] = {}
        self.title: str | None = None
        self._in_title = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta" and (a.get("name") or "").startswith("report-"):
            self.meta.setdefault(a["name"], []).append((a.get("content") or "").strip())
        elif tag == "title" and self.title is None:
            self._in_title = True
            self.title = ""

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False

    def handle_data(self, data):
        if self._in_title:
            self.title += data


def git_root(start: Path) -> Path:
    out = subprocess.run(["git", "-C", str(start), "rev-parse", "--show-toplevel"],
                         capture_output=True, text=True)
    if out.returncode != 0:
        sys.exit(f"report-meta: not a git checkout: {start}")
    return Path(out.stdout.strip())


def tracked_reports(root: Path) -> list[str]:
    """Report paths in git's index — tracked or staged — sorted.

    The index, not the filesystem: an untracked draft is not a committed report,
    and pre-commit sees exactly what is about to land.
    """
    out = subprocess.run(["git", "-C", str(root), "ls-files", "--", f"{REPORTS_REL}/*.html"],
                         capture_output=True, text=True, check=True)
    return sorted(p for p in out.stdout.splitlines()
                  if Path(p).name != "index.html" and (root / p).is_file())


def parse_file(path: Path) -> tuple[dict[str, list[str]], str]:
    p = _MetaParser()
    p.feed(path.read_text(encoding="utf-8", errors="replace"))
    return p.meta, (p.title or "").strip()


def flat(meta: dict[str, list[str]]) -> dict[str, str]:
    return {k: v[0] for k, v in meta.items() if k in FIELDS and v}


def themes_of(value: str) -> list[str]:
    """The theme list a `report-themes` value names; `none` is the empty list."""
    parts = [t.strip() for t in value.split(",") if t.strip()]
    return [] if parts == [NO_THEMES] else parts


def folder_subject(rel: str) -> str | None:
    """The subject a report's folder implies, when it sits in a subject folder."""
    parts = Path(rel).relative_to(REPORTS_REL).parts
    return parts[0] if len(parts) > 1 and parts[0] in SUBJECTS else None


def issue_lookup(owner: str, repo: str, num: str) -> tuple[bool, set[str]] | None:
    """(exists, labels) for an issue, or None when `gh` cannot answer.

    Only a 404 means "no such issue"; a timeout, a missing `gh` or a 403 is
    "unverified", never a failure — a gate must not go red on its own blindness.
    """
    try:
        out = subprocess.run(["gh", "api", f"repos/{owner}/{repo}/issues/{num}",
                              "--jq", "[.labels[].name] | join(\",\")"],
                             capture_output=True, text=True, timeout=20)
    except (OSError, subprocess.TimeoutExpired):
        return None
    if out.returncode == 0:
        return True, {x for x in out.stdout.strip().split(",") if x}
    return (False, set()) if "404" in out.stderr else None


def followup_errors(meta: dict[str, list[str]], generated: str | None,
                    lookup=issue_lookup, unverified: list[str] | None = None) -> list[str]:
    rows = meta.get(FOLLOWUP_TAG, [])
    required = bool(generated) and DATE_RE.match(generated) is not None and generated >= FOLLOWUPS_FROM
    if not rows:
        return [f"missing <meta name=\"{FOLLOWUP_TAG}\"> — a report dated {FOLLOWUPS_FROM} or later lists every ask as a "
                f"row (<repo>#N | digest:<repo>#N | dropped: <reason>), or the single row `{FOLLOWUP_NONE}`"] if required else []
    errs: list[str] = []
    if FOLLOWUP_NONE in rows and len(rows) > 1:
        errs.append(f"{FOLLOWUP_TAG} `{FOLLOWUP_NONE}` stands alone; the report also lists {len(rows) - 1} other row(s)")
    for row in rows:
        if row == FOLLOWUP_NONE:
            continue
        if DROPPED_RE.match(row):
            continue
        digest = DIGEST_RE.match(row)
        m = digest or ISSUE_RE.match(row)
        if not m:
            errs.append(f"{FOLLOWUP_TAG}=\"{row}\" — expected <repo>#N, digest:<repo>#N, dropped: <reason>, or {FOLLOWUP_NONE}")
            continue
        found = lookup(m["owner"] or DEFAULT_ORG, m["repo"], m["num"])
        if found is None:
            if unverified is not None:
                unverified.append(row)
        elif not found[0]:
            errs.append(f"{FOLLOWUP_TAG}=\"{row}\" — no such issue")
        elif digest and DIGEST_LABEL not in found[1]:
            errs.append(f"{FOLLOWUP_TAG}=\"{row}\" — a digest row must name a {DIGEST_LABEL} issue")
    kind = (meta.get("report-type") or [""])[0]
    dated = bool(generated) and DATE_RE.match(generated) is not None and generated >= ALL_DROPPED_FROM
    if dated and kind in BACKLOG_TYPES and all(DROPPED_RE.match(r) for r in rows):
        errs.append(f"every {FOLLOWUP_TAG} row is `dropped:` — a report of type {kind} dated {ALL_DROPPED_FROM} or later "
                    f"files its backlog and lists at least one <repo>#N row "
                    f"(session-contract.md § During, Commissioned backlog)")
    return errs


def validate(root: Path, rel: str, meta: dict[str, list[str]], title: str,
             lookup=issue_lookup, unverified: list[str] | None = None) -> list[str]:
    errs: list[str] = []
    name = Path(rel).name
    if not NAME_RE.match(name):
        errs.append(f"filename is not <kebab-slug>.html: {name}")
    for f in FIELDS:
        vals = meta.get(f, [])
        if not vals:
            errs.append(f"missing <meta name=\"{f}\">")
        elif len(vals) > 1:
            errs.append(f"{f} appears {len(vals)} times")
    for extra in sorted(set(meta) - set(FIELDS) - {FOLLOWUP_TAG}):
        errs.append(f"unknown tag {extra} (the contract has {len(FIELDS)} fields)")
    m = flat(meta)
    errs.extend(followup_errors(meta, m.get("report-generated"), lookup, unverified))

    def bad(field, ok, expect):
        if field in m and not ok(m[field]):
            errs.append(f"{field}=\"{m[field]}\" — expected {expect}")

    bad("report-status", lambda v: v in STATUSES, " | ".join(STATUSES))
    bad("report-type", lambda v: v in TYPES, " | ".join(TYPES))
    if "report-themes" in m:
        picked = themes_of(m["report-themes"])
        unknown = [t for t in picked if t not in THEMES]
        if not m["report-themes"].strip() or unknown or len(set(picked)) != len(picked):
            errs.append(f"report-themes=\"{m['report-themes']}\" — expected a comma-separated list of "
                        f"{' | '.join(THEMES)}, no repeats, or {NO_THEMES}")
    bad("report-subject", lambda v: v in SUBJECTS, " | ".join(SUBJECTS))
    bad("report-owner", OWNER_RE.match, "a GitHub login")
    bad("report-cadence", lambda v: v in CADENCES, " | ".join(CADENCES))
    if "report-generated" in m:
        v = m["report-generated"]
        try:
            ok = bool(DATE_RE.match(v)) and dt.date.fromisoformat(v) <= dt.date.today()
        except ValueError:
            ok = False
        if not ok:
            errs.append(f"report-generated=\"{v}\" — expected a real YYYY-MM-DD, not in the future")
    if "report-source" in m and m["report-source"] != "manual" and not (root / m["report-source"]).is_file():
        errs.append(f"report-source=\"{m['report-source']}\" — no such file in this repo (or use: manual)")
    if "report-supersedes" in m and m["report-supersedes"] != "none":
        tgt = m["report-supersedes"]
        if SUPERSEDES_URL_RE.match(tgt):
            pass  # outside the store: unresolvable here, so recorded unchecked
        elif tgt == rel:
            errs.append("report-supersedes points at itself")
        elif not (root / tgt).is_file():
            errs.append(f"report-supersedes=\"{tgt}\" — no such report "
                        "(or an https:// URL for a predecessor outside the store, or use: none)")
    want = folder_subject(rel)
    if want and m.get("report-subject") not in (None, want):
        errs.append(f"report-subject=\"{m['report-subject']}\" but the report sits in {want}/")
    if title.startswith(ARCHIVED_PREFIX):
        errs.append(f"title starts {ARCHIVED_PREFIX} — drop it; report-status carries the archive")
    return errs


def collect(root: Path) -> list[dict]:
    rows = []
    for rel in tracked_reports(root):
        meta, title = parse_file(root / rel)
        rows.append({"path": rel, "title": title, "meta": meta})
    return rows


def manifest_doc(rows: list[dict]) -> str:
    reports = []
    for r in rows:
        m = flat(r["meta"])
        row = {f.removeprefix("report-"): m.get(f) for f in FIELDS}
        if row["themes"] is not None:
            row["themes"] = themes_of(row["themes"])
        # The rows in document order; an empty list is a report with no
        # Follow-ups block, which the portal index shows as "Not tracked"
        # (brik-client-portal#8322).
        row["followups"] = list(r["meta"].get(FOLLOWUP_TAG, []))
        reports.append({"path": r["path"], "title": r["title"], **row})
    doc = {
        "schema": 1,
        "generated_by": CANONICAL,
        "contract": f"{REPORTS_REL}/README.md#metadata-contract",
        "count": len(reports),
        "reports": reports,
    }
    return json.dumps(doc, indent=2, ensure_ascii=False) + "\n"


def _offline_lookup(owner: str, repo: str, num: str) -> None:
    return None


def cmd_check(root: Path, as_json: bool = False, offline: bool = False) -> int:
    rows = collect(root)
    problems: list[tuple[str, str]] = []
    unverified: list[str] = []
    lookup = _offline_lookup if offline else issue_lookup
    by_path = {r["path"]: flat(r["meta"]) for r in rows}
    for r in rows:
        for e in validate(root, r["path"], r["meta"], r["title"], lookup, unverified):
            problems.append((r["path"], e))
        tgt = by_path[r["path"]].get("report-supersedes", "none")
        # `tgt in by_path` is also what exempts the URL form: a predecessor
        # outside the store is in no row, so the reciprocity rule cannot fire.
        if tgt != "none" and tgt in by_path and by_path[tgt].get("report-status") != "archived":
            problems.append((r["path"], f"supersedes {tgt}, which is not marked report-status=\"archived\""))
    mf = root / MANIFEST_REL
    expected = manifest_doc(rows)
    if not mf.is_file():
        problems.append((MANIFEST_REL, "missing — run: scripts/reports/report-meta.py manifest --write"))
    elif mf.read_text(encoding="utf-8") != expected:
        problems.append((MANIFEST_REL, "stale — run: scripts/reports/report-meta.py manifest --write"))
    if unverified:
        print(f"report-meta: UNVERIFIED — {len(unverified)} follow-up row(s) not looked up "
              f"({'--offline' if offline else '`gh` could not answer'}): {', '.join(sorted(set(unverified)))}",
              file=sys.stderr)
    if as_json:
        print(json.dumps({"ok": not problems, "count": len(rows), "unverified_followups": sorted(set(unverified)),
                          "problems": [{"path": p, "error": e} for p, e in problems]},
                         ensure_ascii=False))
        return 1 if problems else 0
    if not problems:
        print(f"report-meta: {len(rows)} report(s) carry the contract; manifest current.")
        return 0
    print(f"report-meta: {len(problems)} violation(s) across {len({p for p, _ in problems})} file(s):", file=sys.stderr)
    for path, e in problems:
        print(f"  {path}: {e}", file=sys.stderr)
    print("\nFix: stamp the contract with `scripts/reports/report-meta.py stamp <file> --status … --subject …`,\n"
          "then `scripts/reports/report-meta.py manifest --write`. Contract: docs/reports/README.md § Metadata contract.",
          file=sys.stderr)
    return 1


def render_block(values: dict[str, str], followups: tuple[str, ...] = (FOLLOWUP_NONE,)) -> str:
    """The marked block. The default `none` is for the generated dashboards that
    make no asks; `stamp` never defaults it, so a human report must name its rows."""
    lines = [BLOCK_OPEN]
    for f in FIELDS:
        lines.append(f'<meta name="{f}" content="{html.escape(values[f], quote=True)}">')
    for row in followups:
        lines.append(f'<meta name="{FOLLOWUP_TAG}" content="{html.escape(row, quote=True)}">')
    lines.append(BLOCK_CLOSE)
    return "\n".join(lines) + "\n"


def insert_block(text: str, block: str) -> str:
    """Replace an existing block, or insert one at the head of the document."""
    if BLOCK_RE.search(text):
        return BLOCK_RE.sub(lambda _m: block, text, count=1)
    # Only the document head is searched: a `<meta charset>` quoted in the body
    # must not attract the block, and `<head` must not match `<header`.
    head_end = re.search(r"</head\s*>|<body[\s>]", text, re.I)
    region = text[:head_end.start()] if head_end else ""
    for pat in (r"<meta\s+charset[^>]*>\s*\n?", r"<head(?:\s[^>]*)?>\s*\n?"):
        mt = re.search(pat, region, re.I)
        if mt:
            end = mt.end()
            sep = "" if text[mt.start():end].endswith("\n") else "\n"
            return text[:end] + sep + block + text[end:]
    mt = re.search(r"<title[^>]*>", text, re.I)
    if mt:
        return text[:mt.start()] + block + text[mt.start():]
    return block + text


def _gh_login() -> str | None:
    """The authenticated GitHub login, or None if `gh` can't answer."""
    try:
        out = subprocess.run(["gh", "api", "user", "-q", ".login"],
                              capture_output=True, text=True, timeout=10)
    except (OSError, subprocess.TimeoutExpired):
        return None
    login = out.stdout.strip()
    return login if out.returncode == 0 and login else None


def cmd_stamp(root: Path, args) -> int:
    path = Path(args.file).resolve()
    if not path.is_file():
        print(f"report-meta: no such file: {args.file}", file=sys.stderr)
        return 2
    existing = flat(parse_file(path)[0])
    values = {
        "report-status": args.status,
        "report-type": args.type,
        "report-themes": args.themes,
        "report-subject": args.subject,
        "report-owner": args.owner,
        "report-generated": args.generated,
        "report-supersedes": args.supersedes,
        "report-cadence": args.cadence,
        "report-source": args.source,
    }
    values = {k: (v if v is not None else existing.get(k)) for k, v in values.items()}
    # Today is the LAST resort, not the first (brik-llm#4427). Defaulting before
    # the merge above made `report-generated` the one field that ignored the
    # partial-update contract every other field obeys: the merge saw a non-None
    # value and never fell back to the file's own. Re-stamping any other field —
    # a typo fix, an added --supersedes — silently rewrote the date the content
    # describes to the date of the edit, and `report-freshness-check.py` keys on
    # that field, so a stale report read as fresh. A first stamp still has
    # nothing to preserve and still gets today.
    if not values["report-generated"]:
        values["report-generated"] = dt.date.today().isoformat()
    # The GitHub login is the last resort, not the first, for the same reason
    # as report-generated above: a re-stamp that supplies neither --owner nor
    # a flag must keep the file's own existing value, not overwrite it with
    # whoever happens to run the command. Only a first stamp with no --owner
    # falls through to `gh api user` — local `git config user.name` is never
    # consulted (portal#5029: it was leaking in as the owner at write time).
    if not values["report-owner"]:
        values["report-owner"] = _gh_login()
    missing = [k for k, v in values.items() if not v]
    if missing:
        print(f"report-meta: stamp needs a value for {', '.join(missing)}", file=sys.stderr)
        return 2
    text = path.read_text(encoding="utf-8")
    if not BLOCK_RE.search(text) and existing:
        print(f"report-meta: {args.file} has report-* tags outside a stamped block; remove them first", file=sys.stderr)
        return 2
    followups = tuple(args.follow_up) if args.follow_up else tuple(parse_file(path)[0].get(FOLLOWUP_TAG, []))
    if not followups:
        print(f"report-meta: stamp needs --follow-up ROW (repeat per ask): <repo>#N, digest:<repo>#N, "
              f"dropped: <reason>, or `{FOLLOWUP_NONE}` when the report makes no asks", file=sys.stderr)
        return 2
    new_text = insert_block(text, render_block(values, followups))
    rel = str(path.relative_to(root)) if path.is_relative_to(root) else str(path)
    p = _MetaParser()
    p.feed(new_text)
    errs = validate(root, rel, p.meta, (p.title or "").strip(), _offline_lookup)
    if not args.dry_run:
        path.write_text(new_text, encoding="utf-8")
    if args.json:
        print(json.dumps({"path": rel, "values": values, "changed": new_text != text,
                          "written": not args.dry_run, "errors": errs}, ensure_ascii=False))
    else:
        if args.dry_run:
            print(f"report-meta: dry-run, would {'stamp' if new_text != text else 'leave unchanged'} {rel}",
                  file=sys.stderr)
        for e in errs:
            print(f"  {rel}: {e}", file=sys.stderr)
    return 1 if errs else 0


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--root", help="checkout to operate on (default: the repo containing the cwd)")
    ap.add_argument("--dry-run", action="store_true",
                    help="stamp and manifest --write report what they would change, and write nothing")
    ap.add_argument("--json", action="store_true",
                    help="machine-readable output for check and stamp (manifest and parse are always JSON)")
    sub = ap.add_subparsers(dest="cmd", required=True)
    cp = sub.add_parser("check", help="exit 1 when any committed report breaks the contract")
    cp.add_argument("--offline", action="store_true",
                    help="skip the `gh` lookup of follow-up issue rows (reported UNVERIFIED, not passed)")
    mp = sub.add_parser("manifest", help="print, or --write, docs/reports/manifest.json")
    mp.add_argument("--write", action="store_true")
    pp = sub.add_parser("parse", help="JSON {path: {field: value}} for the given files")
    pp.add_argument("files", nargs="+")
    sp = sub.add_parser("stamp", help="write or replace the contract block in one report")
    sp.add_argument("file")
    sp.add_argument("--status", choices=STATUSES)
    sp.add_argument("--type", choices=TYPES)
    sp.add_argument("--themes", help=f"comma-separated subset of {', '.join(THEMES)}, or {NO_THEMES}")
    sp.add_argument("--subject", choices=SUBJECTS)
    sp.add_argument("--owner")
    sp.add_argument("--generated", help="YYYY-MM-DD (default: today, for a new report)")
    sp.add_argument("--supersedes",
                    help="repo-relative report path, an https:// URL for a predecessor "
                         "outside the store, or none")
    sp.add_argument("--cadence", choices=CADENCES)
    sp.add_argument("--source", help="repo-relative generator path, or manual")
    sp.add_argument("--follow-up", action="append", metavar="ROW",
                    help="an ask the report makes: <repo>#N, digest:<repo>#N, or dropped: <reason>; "
                         f"`{FOLLOWUP_NONE}` when there are none. Repeat per row; replaces the existing rows")
    args = ap.parse_args(argv)

    root = git_root(Path(args.root) if args.root else Path.cwd())
    if args.cmd == "check":
        return cmd_check(root, args.json, args.offline)
    if args.cmd == "manifest":
        doc = manifest_doc(collect(root))
        if args.write and args.dry_run:
            mf = root / MANIFEST_REL
            same = mf.is_file() and mf.read_text(encoding="utf-8") == doc
            print(f"report-meta: dry-run, {MANIFEST_REL} is {'current' if same else 'stale; would rewrite it'}",
                  file=sys.stderr)
        elif args.write:
            (root / MANIFEST_REL).write_text(doc, encoding="utf-8")
            print(f"report-meta: wrote {MANIFEST_REL}", file=sys.stderr)
        else:
            sys.stdout.write(doc)
        return 0
    if args.cmd == "parse":
        out = {}
        for f in args.files:
            p = Path(f) if Path(f).is_absolute() else root / f
            out[f] = flat(parse_file(p)[0]) if p.is_file() else None
        print(json.dumps(out, ensure_ascii=False))
        return 0
    return cmd_stamp(root, args)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
