#!/usr/bin/env python3
"""
single-source-inventory.py — count the facts brik-bds holds in more than one place (#3802)

THE RULE IT MEASURES. Each fact has one owner. Code owns data (tables, enums,
bridges). One docs page owns the model and its rules. Docs render data from code
and never hand-copy it. A standalone markdown file that repeats a docs page is
folded in and deleted.

WHAT A FACT IS HERE. One markdown table with two or more body rows. A table is
where hand-copied data lives, and it is the only unit this script can compare
without a reader. Prose that restates a rule is NOT measured: a section this
script reports clean can still repeat a rule in sentences.

WHAT COUNTS AS HELD TWICE. A table is counted when either holds:

  code   its first-column keys are a set that code owns: an exported array,
         object, string-literal union or enum in `content-system/**/*.ts`, a
         `*Props` interface or union in `components/ui/**/*.tsx`, or custom
         properties that `tokens/*.css` declares or a component's CSS reads.
         Three or more shared keys, and the table covers 60% of the set or the
         set covers 80% of the table.
  prose  another file holds a table with the same rows: key plus second cell,
         three or more, and half of the smaller table.

THREE THINGS IT REPORTS BUT DOES NOT COUNT, because each is a likeness and not
one fact held twice:

  same keys   two tables share their key column and word the rest differently.
  template    two pages in one folder carry the same heading over the same rows:
              one page layout filled in twice (every blueprint page has a
              `Content` table). The rows are identical and are repeated on
              purpose, so they are counted in their own column, never as copies.
  size scale  a set made only of scale words (`sm`, `md`, `lg`) matches every
              size table in the repo, so it pairs with nothing.

Two component pages are paired only when they describe the same component: every
prop table shares `className` and `size`.

CHECKED COPIES. A table held twice is split by whether a required check already
compares it to its owner on every PR:

  props   the table sits under a `props-check:` marker, so
          `scripts/lint-component-props.mjs` fails a prop name, type or default
          that differs from the component's source.
  source  the table sits under a `values-check:`, `const-check:` or `css-check:`
          marker, so the same script fails a row that is not in the exported
          type, the exported constant or the component's CSS.
  vocab   a docs-site table whose key column is a Brik Content System vocabulary
          (`VOCAB_HEADERS`, mirrored from `scripts/bcs-vocab-check.mjs` VOCABS),
          so that script fails a value the enum does not hold.

A checked copy is still held twice, and cannot drift. An unchecked one can.
Token tables are not split here: `scripts/lint-mdx-tokens.mjs` checks that each
token NAME exists and nothing checks a copied VALUE (`values copied`).

SURFACES. `docs:<section>` is `docs-site/content/docs/<section>/`. `storybook` is
`components/ui/**/*.mdx` and `stories/*.mdx`. `claude` is `.claude/standards`,
`.claude/references`, `.claude/skills`, `CLAUDE.md` and `BDS-CONSUMER.md`.
`standalone` is every other tracked `.md`. `adr` is `docs/adrs/` and is reported
but never counted: an ADR is a dated record of a decision, not a second home.

THE COUNT IS A FLOOR. "N of M" is tables this script could prove are held twice.
Run `--pairs` and `--code` to read the evidence behind every one.

READ-ONLY. It reads blobs with `git cat-file` at `--ref` (default `HEAD`), so it
runs against any commit without a checkout and never touches the working tree.
It is a report, wired into no hook, gate or workflow.

Usage:
  scripts/audit/single-source-inventory.py                    # summary at HEAD
  scripts/audit/single-source-inventory.py --ref 468b4bb7     # at another commit
  scripts/audit/single-source-inventory.py --pairs            # list every prose pair
  scripts/audit/single-source-inventory.py --code             # list every code match
  scripts/audit/single-source-inventory.py --json             # everything, as JSON
  scripts/audit/single-source-inventory.py --unchecked        # list the tables held
                                                              # twice with no check
  scripts/audit/single-source-inventory.py --unchecked docs:foundation   # one surface
  scripts/audit/single-source-inventory.py --pair-control A B # exit 0 only if files
                                                              # A and B hold a table
                                                              # with the same rows
  scripts/audit/single-source-inventory.py --repo ../other --ref origin/main \
      --prose-only content/docs/ .claude/references/          # another repo: prose
                                                              # tables only

`--prose-only` is for a repo this script holds no code rules for. It reads `.md`
and `.mdx` under the folders given and reports the prose half of the count.

Exit codes
  0   report written · the control pair was found · `--unchecked` listed nothing
  1   the control pair was not found · `--unchecked` listed one table or more
  2   bad usage, an unreadable ref, an unknown or empty surface, a ref with no
      code-owned set, a `--prose-only` folder with no file, or a `--pair-control`
      path that was never in the tree (a misspelt path must not pass as "gone")
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from collections import defaultdict
from dataclasses import dataclass, field

DOCS_ROOT = "docs-site/content/docs/"
MIN_ROWS = 2          # a table with fewer body rows is not an enumeration
MIN_SHARED = 3        # fewer shared keys than this is coincidence
COMPONENT_SURFACES = {"docs:components", "storybook"}
# Scale and position words: a set made only of these names no particular fact.
# Key-column headers `scripts/bcs-vocab-check.mjs` validates against a locked enum.
VOCAB_HEADERS = frozenset({
    "mood", "personality", "visualstyle", "voice", "atmosphere",
    "navarchetype", "footerarchetype",
})
_PROPS_MARKER = re.compile(r"props-check:\s*[A-Za-z_]\w*\s*@")
# The three kinds `scripts/lint-component-props.mjs` added in #3808: union members,
# an exported constant's rows, and custom property names.
_SOURCE_MARKER = re.compile(r"(values|const|css)-check:\s*[A-Za-z_]\w*\s*@")

GENERIC_KEYS = frozenset(
    "xs sm md lg xl xxl 2xl 3xl 4xl tiny huge none default auto small medium large "
    "true false left right center top bottom start end".split()
)


def specific(keys: set[str]) -> set[str]:
    return {k for k in keys if k not in GENERIC_KEYS}

# ---------------------------------------------------------------- git access


_GIT = ["git"]        # `--repo PATH` turns this into `git -C PATH`


def git(*args: str) -> str:
    return subprocess.run(
        [*_GIT, *args], check=True, capture_output=True, text=True
    ).stdout


def list_files(ref: str) -> list[str]:
    return git("ls-tree", "-r", "--name-only", ref).splitlines()


def read_blobs(ref: str, paths: list[str]) -> dict[str, str]:
    """Read many blobs through one `git cat-file --batch` process."""
    if not paths:
        return {}
    request = "".join(f"{ref}:{p}\n" for p in paths).encode()
    raw = subprocess.run(
        [*_GIT, "cat-file", "--batch"], input=request, check=True, capture_output=True
    ).stdout
    out: dict[str, str] = {}
    pos = 0
    for path in paths:
        end = raw.index(b"\n", pos)
        header = raw[pos:end].decode()
        pos = end + 1
        if header.endswith("missing"):
            continue
        size = int(header.rsplit(" ", 1)[1])
        out[path] = raw[pos:pos + size].decode("utf-8", errors="replace")
        pos += size + 1
    return out


# ------------------------------------------------------------------ surfaces


def surface_of(path: str) -> str | None:
    """Name the surface a prose file belongs to, or None when it is not prose."""
    if path.startswith(DOCS_ROOT) and path.endswith(".mdx"):
        rest = path[len(DOCS_ROOT):]
        return "docs:" + (rest.split("/", 1)[0] if "/" in rest else "root")
    if path.endswith(".mdx"):
        if path.startswith(("components/ui/", "stories/")):
            return "storybook"
        return None
    if not path.endswith(".md"):
        return None
    if path.startswith("docs/adrs/"):
        return "adr"
    if path.startswith(".claude/") or path in ("CLAUDE.md", "BDS-CONSUMER.md"):
        return "claude"
    if path == "CHANGELOG.md" or path.startswith(("node_modules/", "docs-site/")):
        return None
    return "standalone"


def subject_of(path: str) -> str:
    """The component a page describes: `button.mdx` and `Button/Button.mdx` agree."""
    stem = path.rsplit("/", 1)[-1].rsplit(".", 1)[0]
    if stem == "index":
        stem = path.rsplit("/", 2)[-2]
    return re.sub(r"[^a-z0-9]", "", stem.lower())


# -------------------------------------------------------------------- tables

_FENCE = re.compile(r"^\s*(`{3,}|~{3,})(.*)$")
_SEPARATOR = re.compile(r"^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$")
_HEADING = re.compile(r"^#{1,6}\s+(.*)")
_CELL_SPLIT = re.compile(r"(?<!\\)\|")
_LINK = re.compile(r"\[([^\]]*)\]\([^)]*\)")
_PAREN_TAIL = re.compile(r"\s*\((default|required|optional|deprecated)[^)]*\)\s*$")


def fence_step(line: str, fence: str) -> tuple[bool, str]:
    """Follow one line through a code fence: (the line is fence or fenced, open fence).

    A fence closes only on its own character, at its own length or longer, with
    nothing after it. So a four-backtick block can hold a three-backtick one.
    """
    match = _FENCE.match(line)
    if fence:
        closes = (
            match is not None
            and match.group(1)[0] == fence[0]
            and len(match.group(1)) >= len(fence)
            and not match.group(2).strip()
        )
        return True, "" if closes else fence
    if match:
        return True, match.group(1)
    return False, ""


def norm(cell: str) -> str:
    """Reduce a cell to the value it states, without its markdown."""
    text = _LINK.sub(r"\1", cell.replace("\\|", "|"))
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"[`*_]", "", text)
    text = _PAREN_TAIL.sub("", text.strip())
    return re.sub(r"\s+", " ", text).strip().strip("'\"").lower()


def key_of(cell: str) -> str:
    """A row's key: its first code span when the cell leads with one, else the cell."""
    stripped = cell.strip()
    if stripped.startswith("`"):
        end = stripped.find("`", 1)
        if end > 1:
            stripped = stripped[1:end]
    key = norm(stripped)
    if key.startswith("--bds-"):          # ADR-043: the system prefix is not the name
        key = "--" + key[len("--bds-"):]
    return key


@dataclass
class Table:
    path: str
    surface: str
    line: int
    heading: str
    header: list[str]
    rows: list[list[str]]
    keys: list[str] = field(default_factory=list)
    code: dict | None = None
    pairs: list[dict] = field(default_factory=list)
    check: str = ""                 # props | source | vocab | "" (no required check compares it)

    @property
    def ref(self) -> str:
        return f"{self.path}:{self.line}"

    def key_set(self) -> set[str]:
        return {k for k in self.keys if len(k) > 1 and not k.replace(".", "").isdigit()}

    def row_set(self) -> set[tuple[str, str]]:
        return {
            (k, norm(r[1]))
            for k, r in zip(self.keys, self.rows)
            if len(r) > 1 and len(k) > 1 and norm(r[1])
        }


def split_row(line: str) -> list[str]:
    body = line.strip()
    if body.startswith("|"):
        body = body[1:]
    if body.endswith("|") and not body.endswith("\\|"):
        body = body[:-1]
    return [c.strip() for c in _CELL_SPLIT.split(body)]


def check_of(surface: str, header: list[str], lines: list[str], at: int) -> str:
    """Name the required check that already compares this table to its owner."""
    before = at - 1
    while before >= 0 and not lines[before].strip():
        before -= 1
    if before >= 0 and _PROPS_MARKER.search(lines[before]):
        return "props"
    if before >= 0 and _SOURCE_MARKER.search(lines[before]):
        return "source"
    first = re.sub(r"[^a-z]", "", header[0].lower()) if header else ""
    if surface.startswith("docs:") and first in VOCAB_HEADERS:
        return "vocab"
    return ""


def extract_tables(path: str, surface: str, text: str) -> list[Table]:
    tables: list[Table] = []
    lines = text.splitlines()
    fence = ""
    heading = ""
    i = 0
    while i < len(lines):
        line = lines[i]
        fenced, fence = fence_step(line, fence)
        if fenced:
            i += 1
            continue
        match = _HEADING.match(line)
        if match:
            heading = match.group(1).strip()
        if (
            "|" in line
            and i + 1 < len(lines)
            and _SEPARATOR.match(lines[i + 1])
            and "-" in lines[i + 1]
        ):
            header = split_row(line)
            rows: list[list[str]] = []
            j = i + 2
            while j < len(lines) and "|" in lines[j] and lines[j].strip():
                rows.append(split_row(lines[j]))
                j += 1
            if len(rows) >= MIN_ROWS:
                table = Table(path, surface, i + 1, heading, header, rows)
                table.keys = [key_of(r[0]) if r else "" for r in rows]
                table.check = check_of(surface, header, lines, i)
                tables.append(table)
            i = j
            continue
        i += 1
    return tables


# ------------------------------------------------------------- code-owned sets

_STRING = re.compile(r"""(['"])((?:(?!\1).)+)\1""")
_EXPORT_CONST = re.compile(r"export\s+const\s+([A-Za-z_]\w*)\b[^=;{(]*=\s*(?=[\[{])")
_EXPORT_UNION = re.compile(
    r"export\s+type\s+([A-Za-z_]\w*)\s*=\s*((?:\s*\|?\s*(['\"])[^'\"\n]+\3)+)\s*;"
)
_EXPORT_ENUM = re.compile(r"export\s+(?:const\s+)?enum\s+([A-Za-z_]\w*)\s*\{")
_EXPORT_IFACE = re.compile(r"export\s+interface\s+([A-Za-z_]\w*Props)\b[^{]*\{")
_OBJECT_KEY = re.compile(r"""^\s*(?:(['"])([^'"]+)\1|([A-Za-z_$][\w$]*))\??\s*:(.*)$""")
_TOKEN_DECL = re.compile(r"^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);", re.MULTILINE)
_TOKEN_READ = re.compile(r"var\(\s*(--[a-z0-9-]+)")


def balanced(text: str, start: int) -> str:
    """Return the bracketed block that opens at `start`, brackets included."""
    opener = text[start]
    closer = {"[": "]", "{": "}"}[opener]
    depth = 0
    quote = ""
    i = start
    while i < len(text):
        ch = text[i]
        if quote:
            if ch == "\\":
                i += 1
            elif ch == quote:
                quote = ""
        elif ch in "'\"`":
            quote = ch
        elif ch == "/" and text[i:i + 2] == "//":
            i = text.find("\n", i)
            if i < 0:
                break
        elif ch == "/" and text[i:i + 2] == "/*":
            i = text.find("*/", i) + 1
            if i <= 0:
                break
        elif ch == opener:
            depth += 1
        elif ch == closer:
            depth -= 1
            if depth == 0:
                return text[start:i + 1]
        i += 1
    return text[start:]


def top_level_entries(block: str) -> dict[str, str]:
    """Keys of an object or interface block at depth 1, each with its value text."""
    entries: dict[str, str] = {}
    depth = 0
    current: str | None = None
    for line in block[1:-1].splitlines():
        if depth == 0:
            match = _OBJECT_KEY.match(line)
            if match and not line.lstrip().startswith(("//", "*", "/*")):
                current = match.group(2) or match.group(3)
                entries[current] = match.group(4)
            elif current is not None:
                entries[current] += " " + line
        elif current is not None:
            entries[current] += " " + line
        code = re.sub(r"(['\"`]).*?\1", "", line)
        depth += sum(code.count(c) for c in "[{(") - sum(code.count(c) for c in "]})")
        depth = max(depth, 0)
    return entries


@dataclass
class CodeSet:
    name: str
    path: str
    kind: str                       # array | object | union | enum | props | tokens
    values: dict[str, str]          # key -> the value text code holds for it

    @property
    def subject(self) -> str:
        return re.sub(r"[^a-z0-9]", "", self.path.rsplit("/", 2)[-2].lower())


def extract_code_sets(path: str, text: str) -> list[CodeSet]:
    sets: list[CodeSet] = []
    for match in _EXPORT_CONST.finditer(text):
        block = balanced(text, match.end())
        if block.startswith("["):
            inner = block[1:-1]
            depth_one = re.sub(r"[\[{][\s\S]*?[\]}]", "", inner)
            keys = {m.group(2): "" for m in _STRING.finditer(depth_one)}
            kind = "array"
        else:
            keys = top_level_entries(block)
            kind = "object"
        if len(keys) >= MIN_SHARED:
            sets.append(CodeSet(match.group(1), path, kind, keys))
    for match in _EXPORT_UNION.finditer(text):
        keys = {m.group(2): "" for m in _STRING.finditer(match.group(2))}
        if len(keys) >= MIN_SHARED:
            sets.append(CodeSet(match.group(1), path, "union", keys))
    for match in _EXPORT_ENUM.finditer(text):
        block = balanced(text, match.end() - 1)
        keys = {}
        for line in block[1:-1].splitlines():
            member = re.match(r"\s*([A-Za-z_]\w*)\s*(?:=\s*(.+?))?,?\s*$", line)
            if member:
                literal = _STRING.search(member.group(2) or "")
                keys[literal.group(2) if literal else member.group(1)] = ""
        if len(keys) >= MIN_SHARED:
            sets.append(CodeSet(match.group(1), path, "enum", keys))
    if path.endswith(".tsx"):
        for match in _EXPORT_IFACE.finditer(text):
            keys = top_level_entries(balanced(text, match.end() - 1))
            if len(keys) >= MIN_SHARED:
                sets.append(CodeSet(match.group(1), path, "props", keys))
    return sets


def is_code_source(path: str) -> bool:
    if ".test." in path or "/__tests__/" in path or path.endswith(".stories.tsx"):
        return False
    if path.startswith("content-system/") and path.endswith(".ts"):
        return True
    return path.startswith("components/ui/") and path.endswith((".ts", ".tsx"))


def is_token_source(path: str) -> bool:
    return path.startswith("tokens/") and path.count("/") == 1 and path.endswith(".css")


def is_component_css(path: str) -> bool:
    return path.startswith("components/ui/") and path.endswith(".css")


def token_key(name: str) -> str:
    return "--" + name[len("--bds-"):] if name.startswith("--bds-") else name


# ------------------------------------------------------------------ matching


def value_copied(row: list[str], value: str) -> bool:
    """True when the row's other cells restate the value code holds for its key."""
    literals = [m.group(2).lower() for m in _STRING.finditer(value)]
    if not literals:
        bare = value.strip().rstrip(",").strip().lower()
        literals = [bare] if bare and re.fullmatch(r"[#\w.%-]+", bare) else []
    if not literals:
        return False
    rest = " ".join(norm(c) for c in row[1:])
    return all(lit in rest for lit in literals)


def match_code(
    table: Table, sets: list[CodeSet], tokens: dict[str, str], component_css: dict[str, str]
) -> dict | None:
    keys = table.key_set()
    if len(keys) < MIN_SHARED:
        return None
    token_like = {k for k in keys if k.startswith("--")}
    if len(token_like) >= MIN_SHARED and len(token_like) >= 0.6 * len(keys):
        in_tokens = token_like & tokens.keys()
        in_css = (token_like & component_css.keys()) - in_tokens
        known = in_tokens | in_css
        if len(known) < MIN_SHARED:
            return None
        values = {**component_css, **tokens}
        copied = sum(
            1 for k, r in zip(table.keys, table.rows)
            if k in known and value_copied(r, values[k])
        )
        from_tokens = len(in_tokens) >= len(in_css)
        literal = {k for k in token_like if "{" not in k and not k.endswith("-")}
        return {
            "owner": "tokens/*.css" if from_tokens else "components/ui/**/*.css",
            "kind": "tokens" if from_tokens else "component-css",
            "shared": len(known),
            "set_size": len(tokens) if from_tokens else len(component_css),
            "values_copied": copied,
            "not_in_code": sorted(literal - known),
            "missing_from_table": [],
        }
    best: dict | None = None
    for code in sets:
        if not specific({k.lower() for k in code.values}) and not (
            code.path.startswith("components/ui/")
            and code.subject == subject_of(table.path)
        ):
            continue
        if code.kind in ("props", "union") and code.path.startswith("components/ui/"):
            if table.surface not in COMPONENT_SURFACES:
                continue
            if code.subject != subject_of(table.path):
                continue
        owned = {k.lower() for k in code.values}
        shared = keys & owned
        if len(shared) < MIN_SHARED:
            continue
        of_set = len(shared) / len(owned)
        of_table = len(shared) / len(keys)
        if of_set < 0.6 and of_table < 0.8:
            continue
        score = of_set + of_table
        if best and best["_score"] >= score:
            continue
        lowered = {k.lower(): v for k, v in code.values.items()}
        copied = sum(
            1 for k, r in zip(table.keys, table.rows)
            if k in shared and value_copied(r, lowered[k])
        )
        enumerates = of_set >= 0.6 and of_table >= 0.6
        best = {
            "_score": score,
            "owner": f"{code.path} {code.name}", "kind": code.kind,
            "shared": len(shared), "set_size": len(owned),
            "values_copied": copied,
            "not_in_code": sorted(keys - owned) if enumerates else [],
            "missing_from_table": sorted(owned - keys) if enumerates else [],
        }
    if best:
        best.pop("_score")
    return best


def match_prose(tables: list[Table]) -> None:
    by_key: dict[str, set[int]] = defaultdict(set)
    key_sets = [t.key_set() for t in tables]
    row_sets = [t.row_set() for t in tables]
    for index, keys in enumerate(key_sets):
        for key in keys:
            by_key[key].add(index)
    for a, keys in enumerate(key_sets):
        if len(keys) < MIN_SHARED:
            continue
        candidates: dict[int, int] = defaultdict(int)
        for key in keys:
            for b in by_key[key]:
                if b > a:
                    candidates[b] += 1
        for b, shared_keys in candidates.items():
            if shared_keys < MIN_SHARED:
                continue
            ta, tb = tables[a], tables[b]
            if ta.path == tb.path:
                continue
            if (
                ta.surface in COMPONENT_SURFACES
                and tb.surface in COMPONENT_SURFACES
                and subject_of(ta.path) != subject_of(tb.path)
            ):
                continue
            if len(specific(keys & key_sets[b])) < MIN_SHARED:
                continue
            smaller = min(len(keys), len(key_sets[b]))
            shared_rows = len(row_sets[a] & row_sets[b])
            if shared_rows >= MIN_SHARED and shared_rows >= 0.5 * smaller:
                kind = "same-rows"
            elif shared_keys >= 0.6 * smaller:
                kind = "same-keys"
            else:
                continue
            if (
                ta.path.rsplit("/", 1)[0] == tb.path.rsplit("/", 1)[0]
                and ta.heading == tb.heading
            ):
                kind = "template"
            for one, other in ((ta, tb), (tb, ta)):
                one.pairs.append({
                    "kind": kind, "with": other.ref, "with_surface": other.surface,
                    "shared_keys": shared_keys, "shared_rows": shared_rows,
                })


# ---------------------------------------------------------- component census

_LOCAL_COMPONENT = re.compile(r"^export\s+(?:const|function)\s+([A-Z]\w*)", re.MULTILINE)
_FLOW_TAG = re.compile(r"^<([A-Z][A-Za-z]*)", re.MULTILINE)


def component_census(pages: dict[str, str]) -> dict[str, dict]:
    """Per docs section: pages that define their own component, and tags used."""
    census: dict[str, dict] = defaultdict(
        lambda: {"pages": 0, "pages_with_local": 0, "local_tags": 0, "shared_tags": defaultdict(int)}
    )
    for path, text in pages.items():
        entry = census[surface_of(path)]
        entry["pages"] += 1
        local = set(_LOCAL_COMPONENT.findall(text))
        if local:
            entry["pages_with_local"] += 1
        fence = ""
        for line in text.splitlines():
            fenced, fence = fence_step(line, fence)
            if fenced:
                continue
            match = _FLOW_TAG.match(line)
            if not match:
                continue
            if match.group(1) in local:
                entry["local_tags"] += 1
            else:
                entry["shared_tags"][match.group(1)] += 1
    return census


# -------------------------------------------------------------------- report


def counted_rows(table: Table) -> list[dict]:
    """The same-rows pairs that count: an ADR is a dated record, not a second home."""
    return [p for p in table.pairs if p["kind"] == "same-rows" and p["with_surface"] != "adr"]


def held_twice(table: Table) -> bool:
    """One rule for the totals, the JSON and `--unchecked`."""
    if table.surface == "adr":
        return False
    return bool(table.code or counted_rows(table))


def build(ref: str) -> dict:
    files = list_files(ref)
    prose_paths = [p for p in files if surface_of(p)]
    code_paths = [p for p in files if is_code_source(p)]
    token_paths = [p for p in files if is_token_source(p)]
    css_paths = [p for p in files if is_component_css(p)]
    blobs = read_blobs(ref, prose_paths + code_paths + token_paths + css_paths)

    tokens: dict[str, str] = {}
    for path in token_paths:
        for name, value in _TOKEN_DECL.findall(blobs.get(path, "")):
            tokens.setdefault(token_key(name), value.strip())
    component_css: dict[str, str] = {}
    for path in css_paths:
        text = blobs.get(path, "")
        for name, value in _TOKEN_DECL.findall(text):
            component_css.setdefault(token_key(name), value.strip())
        for name in _TOKEN_READ.findall(text):
            component_css.setdefault(token_key(name), "")

    code_sets: list[CodeSet] = []
    for path in code_paths:
        code_sets.extend(extract_code_sets(path, blobs.get(path, "")))

    tables: list[Table] = []
    for path in prose_paths:
        tables.extend(extract_tables(path, surface_of(path), blobs.get(path, "")))
    for table in tables:
        table.code = match_code(table, code_sets, tokens, component_css)
    match_prose(tables)

    surfaces: dict[str, dict] = {}
    file_counts: dict[str, int] = defaultdict(int)
    for path in prose_paths:
        file_counts[surface_of(path)] += 1
    for name in sorted(file_counts):
        mine = [t for t in tables if t.surface == name]
        counted = name != "adr"
        of_kind = lambda t, kind: [p for p in t.pairs if p["kind"] == kind]
        with_code = [t for t in mine if t.code]
        with_rows = [t for t in mine if counted_rows(t)]
        twice = [t for t in mine if held_twice(t)]
        surfaces[name] = {
            "files": file_counts[name],
            "tables": len(mine),
            "held_twice": len(twice),
            "checked": sum(1 for t in twice if t.check),
            "in_code": len(with_code),
            "values_copied": sum(1 for t in with_code if t.code["values_copied"]),
            "names_code_lacks": sum(1 for t in with_code if t.code["not_in_code"]),
            "same_rows_elsewhere": len(with_rows),
            "same_keys": sum(1 for t in mine if of_kind(t, "same-keys")),
            "template": sum(1 for t in mine if of_kind(t, "template")),
            "counted": counted,
        }

    docs_pages = {p: blobs[p] for p in prose_paths if p.startswith(DOCS_ROOT) and p in blobs}
    census = {
        name: {**entry, "shared_tags": dict(sorted(entry["shared_tags"].items(), key=lambda kv: -kv[1]))}
        for name, entry in sorted(component_census(docs_pages).items())
    }
    docs_subjects = {
        subject_of(p) for p in prose_paths if p.startswith(DOCS_ROOT + "components/")
    }
    story_subjects = {
        subject_of(p) for p in prose_paths
        if p.startswith("components/ui/") and p.endswith(".mdx")
    }

    return {
        "ref": ref,
        "commit": git("rev-parse", "--short=8", ref).strip(),
        "code_sets": len(code_sets),
        "token_names": len(tokens),
        "component_css_names": len(component_css),
        "component_pages": {
            "docs_site": len(docs_subjects),
            "storybook": len(story_subjects),
            "both": len(docs_subjects & story_subjects),
        },
        "surfaces": surfaces,
        "components": census,
        "tables": [
            {
                "ref": t.ref, "surface": t.surface, "heading": t.heading,
                "rows": len(t.rows), "code": t.code, "pairs": t.pairs, "check": t.check,
                "held_twice": held_twice(t),
            }
            for t in tables if t.code or t.pairs
        ],
    }


def print_summary(report: dict) -> None:
    print(f"single-source inventory at {report['ref']} ({report['commit']})")
    print(
        f"code-owned sets read: {report['code_sets']} · "
        f"token names: {report['token_names']} · "
        f"component CSS names: {report['component_css_names']}"
    )
    print()
    line = "{:<22}{:>6}{:>8}{:>13}{:>9}{:>9}{:>8}{:>12}{:>11} |{:>10}{:>10}"
    print(line.format("", "", "", "", "", "", "values", "names code", "same rows",
                      "not counted", ""))
    print(line.format("surface", "files", "tables", "held twice", "checked", "in code", "copied",
                      "lacks", "elsewhere", "same keys", "template"))
    total_tables = total_twice = total_checked = 0
    for name, row in report["surfaces"].items():
        twice = f"{row['held_twice']} of {row['tables']}" if row["counted"] else "not counted"
        print(line.format(
            name, row["files"], row["tables"], twice, row["checked"], row["in_code"],
            row["values_copied"],
            row["names_code_lacks"], row["same_rows_elsewhere"], row["same_keys"],
            row["template"],
        ))
        if row["counted"]:
            total_tables += row["tables"]
            total_twice += row["held_twice"]
            total_checked += row["checked"]
    print(f"\ntotal: {total_twice} of {total_tables} tables are held in more than one place")
    print(
        f"       {total_checked} of those {total_twice} are checked copies (a required check "
        f"compares them to the owner); {total_twice - total_checked} have no check"
    )
    print("(a fact is one table with 2+ rows; prose that restates a rule is not measured;")
    print(" the count is a floor: `--pairs` and `--code` list the evidence for each)")
    pages = report["component_pages"]
    print(
        f"\ncomponent pages: {pages['docs_site']} on the docs site, {pages['storybook']} in "
        f"Storybook, {pages['both']} components have both"
    )
    print("\ndata components in docs pages (a tag reaches the Markdown twin only if rendered):")
    for name, entry in report["components"].items():
        tags = ", ".join(f"{k} {v}" for k, v in list(entry["shared_tags"].items())[:8])
        print(
            f"  {name:<22} {entry['pages_with_local']} of {entry['pages']} pages define "
            f"their own ({entry['local_tags']} uses) · shared: {tags or 'none'}"
        )


def print_pairs(report: dict) -> None:
    seen: set[tuple[str, str]] = set()
    for table in report["tables"]:
        for pair in table["pairs"]:
            edge = tuple(sorted((table["ref"], pair["with"])))
            if edge in seen:
                continue
            seen.add(edge)
            print(
                f"{pair['kind']:<10} {pair['shared_rows']:>3} rows {pair['shared_keys']:>3} keys  "
                f"{edge[0]}  <->  {edge[1]}"
            )
    print(f"\n{len(seen)} pairs")


def print_code(report: dict) -> None:
    count = 0
    for table in report["tables"]:
        code = table["code"]
        if not code:
            continue
        count += 1
        extra = f" · not in code: {', '.join(code['not_in_code'][:6])}" if code["not_in_code"] else ""
        print(
            f"{table['check'] or 'none':<6}{table['ref']}  [{table['heading']}]  -> {code['owner']} "
            f"({code['shared']} of {code['set_size']} keys, {code['values_copied']} values copied){extra}"
        )
    print(f"\n{count} tables enumerate a code-owned set")


def print_unchecked(report: dict, surface: str) -> int:
    """List the tables held twice that no required check compares to their owner."""
    names = [name for name, row in report["surfaces"].items() if row["counted"]]
    if surface != "all" and surface not in names:
        print(f"unknown surface {surface!r}; one of: all, {', '.join(names)}", file=sys.stderr)
        return 2
    found = [
        t for t in report["tables"]
        if t["held_twice"] and not t["check"] and surface in ("all", t["surface"])
    ]
    for table in found:
        if table["code"]:
            why = f"-> {table['code']['owner']}"
        else:
            why = "<-> " + next(
                p["with"] for p in table["pairs"]
                if p["kind"] == "same-rows" and p["with_surface"] != "adr"
            )
        print(f"{table['ref']}  [{table['heading']}]  {why}")
    where = "every counted surface" if surface == "all" else surface
    print(f"\n{len(found)} tables held twice with no check in {where} at {report['ref']}")
    return 1 if found else 0


def path_state(ref: str, path: str) -> str:
    """`present`, `gone` (in the history of `ref`, not in its tree) or `never`."""
    if path in set(list_files(ref)):
        return "present"
    if git("log", "-1", "--format=%h", ref, "--", path).strip():
        return "gone"
    # A shallow clone has no history to ask: it cannot tell gone from misspelt.
    return "gone" if git("rev-parse", "--is-shallow-repository").strip() == "true" else "never"


def pair_control(report: dict, first: str, second: str) -> int:
    states = {path: path_state(report["ref"], path) for path in (first, second)}
    for path, state in states.items():
        if state == "never":
            print(
                f"{path} was never in the tree at {report['ref']}: check the spelling",
                file=sys.stderr,
            )
            return 2
    hits = [
        (t["ref"], p["with"], p["shared_rows"], p["shared_keys"])
        for t in report["tables"] if t["ref"].rsplit(":", 1)[0] == first
        for p in t["pairs"]
        if p["with"].rsplit(":", 1)[0] == second and p["kind"] == "same-rows"
    ]
    for ref, other, rows, keys in hits:
        print(f"DUPLICATE same-rows: {ref} <-> {other} ({rows} rows, {keys} keys)")
    if not hits:
        gone = [path for path, state in states.items() if state == "gone"]
        why = f" ({', '.join(gone)} is no longer in the tree)" if gone else ""
        print(f"NO DUPLICATE between {first} and {second} at {report['ref']}{why}")
        return 1
    return 0


def prose_only(ref: str, prefixes: list[str]) -> int:
    """Count tables that share their rows with another file, under the folders given."""
    paths = [
        p for p in list_files(ref)
        if p.endswith((".md", ".mdx")) and p.startswith(tuple(prefixes))
    ]
    blobs = read_blobs(ref, paths)
    tables: list[Table] = []
    files: dict[str, int] = defaultdict(int)
    for path in paths:
        surface = next(prefix for prefix in prefixes if path.startswith(prefix))
        files[surface] += 1
        tables.extend(extract_tables(path, surface, blobs.get(path, "")))
    empty = [prefix for prefix in prefixes if not files[prefix]]
    if empty:
        print(f"no .md or .mdx file under {', '.join(empty)} at {ref}; check the spelling",
              file=sys.stderr)
        return 2
    match_prose(tables)
    pairs: set[tuple[str, str]] = set()
    print(f"prose-only inventory at {ref} ({git('rev-parse', '--short=8', ref).strip()})")
    total = 0
    for prefix in prefixes:
        mine = [t for t in tables if t.surface == prefix]
        shared = [t for t in mine if any(p["kind"] == "same-rows" for p in t.pairs)]
        total += len(shared)
        for table in shared:
            for pair in table.pairs:
                if pair["kind"] == "same-rows":
                    pairs.add(tuple(sorted((table.ref, pair["with"]))))
        print(f"  {prefix:<28} files {files[prefix]:>4}  tables {len(mine):>4}  "
              f"same rows elsewhere {len(shared):>3}")
    print(f"total: {total} of {len(tables)} tables share their rows with a table in "
          f"another file ({len(pairs)} pairs)")
    for first, second in sorted(pairs):
        print(f"  {first}  <->  {second}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--ref", default="HEAD", help="commit to read (default HEAD)")
    parser.add_argument("--json", action="store_true", help="print the full report as JSON")
    parser.add_argument("--pairs", action="store_true", help="list every prose pair")
    parser.add_argument("--code", action="store_true", help="list every code match")
    parser.add_argument("--unchecked", nargs="?", const="all", metavar="SURFACE",
                        help="list tables held twice with no check; exit 1 if any")
    parser.add_argument("--pair-control", nargs=2, metavar=("A", "B"),
                        help="exit 0 only if files A and B hold a table with the same rows")
    parser.add_argument("--repo", metavar="PATH", help="read another git repo (default: this one)")
    parser.add_argument("--prose-only", nargs="+", metavar="FOLDER",
                        help="count prose tables only, under these folders")
    args = parser.parse_args()
    if args.prose_only and (
        args.unchecked is not None or args.pair_control or args.json or args.pairs or args.code
    ):
        parser.error("--prose-only reads prose tables only; it cannot be combined with "
                     "--unchecked, --pair-control, --json, --pairs or --code")
    if args.repo:
        _GIT[:] = ["git", "-C", args.repo]
    try:
        if args.prose_only:
            return prose_only(args.ref, args.prose_only)
        report = build(args.ref)
        if args.pair_control:
            return pair_control(report, *args.pair_control)
    except subprocess.CalledProcessError as error:
        stderr = error.stderr.decode() if isinstance(error.stderr, bytes) else error.stderr
        print(f"cannot read {args.ref}: {(stderr or '').strip()}", file=sys.stderr)
        return 2
    if report["code_sets"] == 0:
        print(f"no code-owned set was read at {args.ref}: every table would look "
              "unowned. Use --prose-only for a repo this script holds no code rules for.",
              file=sys.stderr)
        return 2
    if args.unchecked is not None:
        return print_unchecked(report, args.unchecked)
    if args.json:
        json.dump(report, sys.stdout, indent=2)
        print()
    elif args.pairs:
        print_pairs(report)
    elif args.code:
        print_code(report)
    else:
        print_summary(report)
    return 0


if __name__ == "__main__":
    sys.exit(main())
