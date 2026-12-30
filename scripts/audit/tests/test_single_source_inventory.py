#!/usr/bin/env python3
"""test_single_source_inventory.py — behaviour of the single-source inventory.

The inventory (scripts/audit/single-source-inventory.py) reports a count that
planning tickets quote, so the two ways it can lie are pinned here in pairs:

    counts a duplicate that is not one   — size scales, one layout filled in
                                           twice, a reworded key column
    calls a copy checked when it is not  — the `props-check:` marker, and a
                                           vocabulary key column off the docs site
    misses a duplicate that is one       — the same rows on two surfaces, a
                                           table whose keys a code set owns

Each group asserts both directions on fixture strings. `Totals` then runs the
whole script against a small git repo it builds, so the printed "N of M" and the
exit codes are pinned too. The last group runs it against real history: the
ARCHITECTURE.md pair it was built to find, at the commit before that file was
folded into the docs page.

No package form here — scripts/ is not a Python package in this repo.

Run from the repo root:
    python3 scripts/audit/tests/test_single_source_inventory.py
"""

import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = os.path.join(HERE, "..", "single-source-inventory.py")

_spec = importlib.util.spec_from_file_location("single_source_inventory", SCRIPT)
inv = importlib.util.module_from_spec(_spec)
sys.modules["single_source_inventory"] = inv   # dataclasses resolve the module by name
_spec.loader.exec_module(inv)

DOCS = "docs-site/content/docs/"

MOODS = """\
## Moods

| Mood | Personality | Notes |
|---|---|---|
| `calm` | steady | quiet pages |
| `bold` | loud | launch pages |
| `warm` | friendly | local trades |
| `crisp` | exact | clinics |
"""


def tables(path, text):
    return inv.extract_tables(path, inv.surface_of(path), text)


class Surfaces(unittest.TestCase):
    def test_each_surface_is_named(self):
        self.assertEqual(inv.surface_of(DOCS + "theming/blueprints/index.mdx"), "docs:theming")
        self.assertEqual(inv.surface_of("components/ui/Button/Button.mdx"), "storybook")
        self.assertEqual(inv.surface_of("docs/RELEASE.md"), "standalone")
        self.assertEqual(inv.surface_of("docs/adrs/ADR-051-x.md"), "adr")
        self.assertEqual(inv.surface_of(".claude/standards/component-build.md"), "claude")

    def test_code_is_not_a_prose_surface(self):
        self.assertIsNone(inv.surface_of("components/ui/Button/Button.tsx"))

    def test_a_docs_page_and_its_storybook_page_share_a_subject(self):
        self.assertEqual(
            inv.subject_of(DOCS + "components/button.mdx"),
            inv.subject_of("components/ui/Button/Button.mdx"),
        )
        self.assertNotEqual(
            inv.subject_of(DOCS + "components/button.mdx"),
            inv.subject_of("components/ui/Badge/Badge.mdx"),
        )


class TableExtraction(unittest.TestCase):
    def test_reads_heading_line_and_keys(self):
        (table,) = tables(DOCS + "theming/moods.mdx", MOODS)
        self.assertEqual(table.heading, "Moods")
        self.assertEqual(table.line, 3)
        self.assertEqual(table.key_set(), {"calm", "bold", "warm", "crisp"})

    def test_a_table_inside_a_code_fence_is_not_a_fact(self):
        fenced = "```md\n" + MOODS + "```\n"
        self.assertEqual(tables(DOCS + "theming/moods.mdx", fenced), [])

    def test_a_longer_fence_holds_a_shorter_one(self):
        nested = "````md\n```md\n" + MOODS + "```\n````\n"
        self.assertEqual(tables(DOCS + "theming/moods.mdx", nested), [])
        (after,) = tables(DOCS + "theming/moods.mdx", nested + "\n" + MOODS)
        self.assertEqual(after.line, 16)      # the copy after the fence, not the one inside

    def test_one_body_row_is_not_an_enumeration(self):
        single = "| Mood | Personality |\n|---|---|\n| `calm` | steady |\n"
        self.assertEqual(tables(DOCS + "theming/moods.mdx", single), [])

    def test_the_bds_prefix_does_not_split_one_token_into_two(self):
        self.assertEqual(inv.key_of("`--bds-space-400`"), inv.key_of("`--space-400`"))


class CheckedCopies(unittest.TestCase):
    PROPS = "| Prop | Type |\n|---|---|\n| `title` | string |\n| `tone` | Tone |\n"

    def test_a_table_under_a_props_check_marker_is_a_checked_copy(self):
        marked = "{/* props-check: CardProps @ components/ui/Card/Card.tsx */}\n\n" + self.PROPS
        (table,) = tables(DOCS + "components/card.mdx", marked)
        self.assertEqual(table.check, "props")

    def test_each_source_marker_kind_is_a_checked_copy(self):
        for marker in (
            "values-check: CardTone @ components/ui/Card/Card.tsx",
            "const-check: CARD_TONES @ components/ui/Card/tones.ts",
            "css-check: Card @ components/ui/Card/Card.css",
        ):
            with self.subTest(marker=marker):
                (table,) = tables(DOCS + "components/card.mdx", "{/* " + marker + " */}\n\n" + self.PROPS)
                self.assertEqual(table.check, "source")

    def test_a_check_marker_with_no_source_path_is_not_a_check(self):
        (table,) = tables(DOCS + "components/card.mdx", "{/* css-check: Card */}\n\n" + self.PROPS)
        self.assertEqual(table.check, "")

    def test_the_same_table_without_the_marker_has_no_check(self):
        (table,) = tables(DOCS + "components/card.mdx", "Some prose.\n\n" + self.PROPS)
        self.assertEqual(table.check, "")

    def test_a_vocabulary_key_column_is_checked_on_the_docs_site_only(self):
        (docs_table,) = tables(DOCS + "theming/moods.mdx", MOODS)
        (standalone,) = tables("blueprints/ARCHITECTURE.md", MOODS)
        self.assertEqual((docs_table.check, standalone.check), ("vocab", ""))


class CodeSets(unittest.TestCase):
    def test_array_object_union_and_props_are_read(self):
        source = (
            "export const MOOD_VALUES = ['calm', 'bold', 'warm', 'crisp'] as const;\n"
            "export const MOOD_TO_PERSONALITY = {\n"
            "  calm: 'steady',\n  bold: 'loud',\n  warm: 'friendly',\n} as const;\n"
            "export type Mood = 'calm' | 'bold' | 'warm';\n"
        )
        found = {s.name: s for s in inv.extract_code_sets("content-system/moods.ts", source)}
        self.assertEqual(found["MOOD_VALUES"].kind, "array")
        self.assertEqual(set(found["MOOD_VALUES"].values), {"calm", "bold", "warm", "crisp"})
        self.assertEqual(found["MOOD_TO_PERSONALITY"].kind, "object")
        self.assertIn("steady", found["MOOD_TO_PERSONALITY"].values["calm"])
        self.assertEqual(found["Mood"].kind, "union")

        props = "export interface CardProps {\n  title: string;\n  tone?: Tone;\n  footer?: ReactNode;\n}\n"
        (card,) = inv.extract_code_sets("components/ui/Card/Card.tsx", props)
        self.assertEqual((card.kind, set(card.values)), ("props", {"title", "tone", "footer"}))

    def test_a_two_member_set_is_too_small_to_own_a_table(self):
        source = "export const PAIR = ['on', 'off'] as const;\n"
        self.assertEqual(inv.extract_code_sets("content-system/pair.ts", source), [])


class CodeMatch(unittest.TestCase):
    def setUp(self):
        self.sets = inv.extract_code_sets(
            "content-system/moods.ts",
            "export const MOOD_TO_PERSONALITY = {\n"
            "  calm: 'steady',\n  bold: 'loud',\n  warm: 'friendly',\n  crisp: 'exact',\n} as const;\n",
        )

    def test_a_table_that_restates_a_code_set_is_found_with_its_copied_values(self):
        (table,) = tables(DOCS + "theming/moods.mdx", MOODS)
        match = inv.match_code(table, self.sets, {}, {})
        self.assertEqual(match["owner"], "content-system/moods.ts MOOD_TO_PERSONALITY")
        self.assertEqual((match["shared"], match["set_size"], match["values_copied"]), (4, 4, 4))

    def test_an_unrelated_table_is_not_matched(self):
        other = MOODS.replace("calm", "north").replace("bold", "south").replace("warm", "east")
        (table,) = tables(DOCS + "theming/compass.mdx", other)
        self.assertIsNone(inv.match_code(table, self.sets, {}, {}))

    def test_a_size_scale_is_not_evidence_of_a_copy(self):
        sizes = inv.extract_code_sets(
            "components/ui/Cta/Cta.tsx", "export type CtaSize = 'sm' | 'md' | 'lg';\n"
        )
        text = "| Size | Height |\n|---|---|\n| `sm` | 32 |\n| `md` | 40 |\n| `lg` | 48 |\n"
        (table,) = tables(DOCS + "components/badge.mdx", text)
        self.assertIsNone(inv.match_code(table, sizes, {}, {}))

    def test_a_props_table_pairs_only_with_its_own_component(self):
        props = inv.extract_code_sets(
            "components/ui/Card/Card.tsx",
            "export interface CardProps {\n  title: string;\n  tone?: Tone;\n  footer?: ReactNode;\n}\n",
        )
        text = "| Prop | Type |\n|---|---|\n| `title` | string |\n| `tone` | Tone |\n| `footer` | node |\n"
        (own,) = tables(DOCS + "components/card.mdx", text)
        (stranger,) = tables(DOCS + "components/panel.mdx", text)
        self.assertEqual(inv.match_code(own, props, {}, {})["kind"], "props")
        self.assertIsNone(inv.match_code(stranger, props, {}, {}))

    def test_a_token_table_needs_names_the_token_files_declare(self):
        text = (
            "| Token | Value |\n|---|---|\n"
            "| `--bds-space-100` | 4px |\n| `--bds-space-200` | 8px |\n| `--bds-space-300` | 12px |\n"
        )
        (table,) = tables(DOCS + "foundation/spacing.mdx", text)
        declared = {"--space-100": "4px", "--space-200": "8px", "--space-300": "12px"}
        match = inv.match_code(table, [], declared, {})
        self.assertEqual((match["kind"], match["shared"], match["values_copied"]), ("tokens", 3, 3))
        self.assertIsNone(inv.match_code(table, [], {}, {}))


class ProseMatch(unittest.TestCase):
    def kinds(self, first_path, first_text, second_path, second_text):
        found = tables(first_path, first_text) + tables(second_path, second_text)
        inv.match_prose(found)
        return [pair["kind"] for pair in found[0].pairs]

    def test_the_same_rows_on_two_surfaces_are_a_duplicate(self):
        self.assertEqual(
            self.kinds("blueprints/ARCHITECTURE.md", MOODS, DOCS + "theming/moods.mdx", MOODS),
            ["same-rows"],
        )

    def test_a_reworded_table_shares_keys_only(self):
        reworded = MOODS.replace("steady", "even").replace("loud", "strong").replace(
            "friendly", "kind").replace("exact", "precise")
        self.assertEqual(
            self.kinds("blueprints/ARCHITECTURE.md", MOODS, DOCS + "theming/moods.mdx", reworded),
            ["same-keys"],
        )

    def test_one_layout_filled_in_twice_in_a_folder_is_a_template(self):
        self.assertEqual(
            self.kinds(DOCS + "theming/blueprints/hero.mdx", MOODS,
                       DOCS + "theming/blueprints/footer.mdx", MOODS),
            ["template"],
        )

    def test_two_tables_in_one_file_are_not_a_pair(self):
        found = tables(DOCS + "theming/moods.mdx", MOODS + "\n" + MOODS)
        inv.match_prose(found)
        self.assertEqual([t.pairs for t in found], [[], []])


COMPASS = """\
## Compass

| Point | Meaning |
|---|---|
| `north` | up the page |
| `south` | down the page |
| `east` | toward the end |
| `west` | toward the start |
"""


class Totals(unittest.TestCase):
    """The whole script against a repo with one of each case, by exit code and count.

    First commit:
      theming/moods.mdx           restates a code set under a vocabulary header: checked
      build-standards/moods.mdx   restates the same set under a plain header: no check
      tokens/NOTES.md             shares its rows with an ADR only: not held twice
      getting-started/compass.mdx same keys as NOTES.md, reworded: not held twice
    Second commit deletes tokens/NOTES.md.
    Third commit deletes the code set, so nothing owns any table.
    """

    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.repo = cls.tmp.name
        reworded = COMPASS.replace("the page", "the sheet").replace("toward", "near")
        files = {
            "content-system/moods.ts":
                "export const MOOD_TO_PERSONALITY = {\n"
                "  calm: 'steady',\n  bold: 'loud',\n  warm: 'friendly',\n  crisp: 'exact',\n"
                "} as const;\n",
            DOCS + "theming/moods.mdx": MOODS,
            DOCS + "build-standards/moods.mdx": MOODS.replace("| Mood |", "| Name |"),
            "tokens/NOTES.md": COMPASS,
            "docs/adrs/ADR-001-compass.md": COMPASS,
            DOCS + "getting-started/compass.mdx": reworded,
        }
        for path, text in files.items():
            full = os.path.join(cls.repo, path)
            os.makedirs(os.path.dirname(full), exist_ok=True)
            with open(full, "w") as handle:
                handle.write(text)
        cls.git("init", "-q")
        cls.git("add", "-A")
        cls.commit("one of each case")
        cls.first = cls.git("rev-parse", "HEAD").strip()
        cls.git("rm", "-q", "tokens/NOTES.md")
        cls.commit("delete the standalone file")
        cls.git("rm", "-q", "content-system/moods.ts")
        cls.commit("delete the code set")

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    @classmethod
    def git(cls, *args):
        return subprocess.run(
            ["git", "-C", cls.repo, *args], check=True, capture_output=True, text=True
        ).stdout

    @classmethod
    def commit(cls, message):
        cls.git("-c", "user.name=test", "-c", "user.email=test@example.invalid",
                "-c", "commit.gpgsign=false", "commit", "-q", "--no-verify", "-m", message)

    def run_script(self, *args, ref=None):
        return subprocess.run(
            [sys.executable, SCRIPT, "--repo", self.repo, "--ref", ref or self.first, *args],
            capture_output=True, text=True,
        )

    def test_the_totals_count_each_case_once(self):
        result = self.run_script()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("total: 2 of 4 tables are held in more than one place", result.stdout)
        self.assertIn("1 of those 2 are checked copies", result.stdout)
        self.assertIn("1 have no check", result.stdout)

    def test_each_surface_carries_its_own_count(self):
        surfaces = json.loads(self.run_script("--json").stdout)["surfaces"]
        got = {name: (row["held_twice"], row["checked"]) for name, row in surfaces.items()}
        self.assertEqual(got, {
            "adr": (0, 0),                       # reported, never counted
            "docs:build-standards": (1, 0),
            "docs:getting-started": (0, 0),      # same keys is a likeness, not a copy
            "docs:theming": (1, 1),
            "standalone": (0, 0),                # its only twin is an ADR
        })
        self.assertFalse(surfaces["adr"]["counted"])

    def test_unchecked_lists_the_one_table_and_fails(self):
        result = self.run_script("--unchecked")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn(DOCS + "build-standards/moods.mdx:3", result.stdout)
        self.assertNotIn("theming/moods.mdx", result.stdout)

    def test_unchecked_passes_on_a_surface_with_nothing_to_list(self):
        self.assertEqual(self.run_script("--unchecked", "docs:theming").returncode, 0)

    def test_unchecked_refuses_a_surface_that_does_not_exist(self):
        self.assertEqual(self.run_script("--unchecked", "docs:nope").returncode, 2)

    def test_unchecked_refuses_an_empty_surface(self):
        # `--unchecked "$SURFACE"` with the variable unset must not pass as clean.
        self.assertEqual(self.run_script("--unchecked", "").returncode, 2)

    def test_a_ref_with_no_code_set_is_refused(self):
        # With no owner read, every table would look unowned and `--unchecked` would miss it.
        result = self.run_script("--unchecked", ref="HEAD")
        self.assertEqual(result.returncode, 2, result.stdout + result.stderr)
        self.assertIn("no code-owned set", result.stderr)

    def test_prose_only_refuses_to_be_combined_with_unchecked(self):
        result = self.run_script("--prose-only", "tokens/", "--unchecked")
        self.assertEqual(result.returncode, 2, result.stdout + result.stderr)

    def test_prose_only_refuses_a_folder_with_no_file(self):
        result = self.run_script("--prose-only", "tokens/", "no-such-folder/")
        self.assertEqual(result.returncode, 2, result.stdout + result.stderr)
        self.assertIn("check the spelling", result.stderr)

    def test_the_control_finds_the_same_rows(self):
        result = self.run_script("--pair-control", "tokens/NOTES.md", "docs/adrs/ADR-001-compass.md")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("DUPLICATE same-rows", result.stdout)

    def test_the_control_does_not_pass_on_shared_keys_alone(self):
        result = self.run_script(
            "--pair-control", "tokens/NOTES.md", DOCS + "getting-started/compass.mdx")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)

    def test_the_control_says_a_deleted_file_is_gone(self):
        result = self.run_script(
            "--pair-control", "tokens/NOTES.md", "docs/adrs/ADR-001-compass.md", ref="HEAD")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("no longer in the tree", result.stdout)

    def test_the_control_refuses_a_path_that_never_existed(self):
        result = self.run_script(
            "--pair-control", "tokens/NOTE.md", "docs/adrs/ADR-001-compass.md", ref="HEAD")
        self.assertEqual(result.returncode, 2, result.stdout + result.stderr)
        self.assertIn("check the spelling", result.stderr)

    def test_prose_only_counts_tables_under_the_folders_given(self):
        result = self.run_script("--prose-only", "tokens/", "docs/adrs/")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("total: 2 of 2 tables share their rows", result.stdout)


class AgainstHistory(unittest.TestCase):
    """The pair the script was built to find, before and after it was folded."""

    BEFORE = "468b4bb7"   # main with blueprints/ARCHITECTURE.md still in the tree
    PAIR = ["blueprints/ARCHITECTURE.md", DOCS + "theming/blueprints/index.mdx"]

    def run_control(self, ref):
        return subprocess.run(
            [sys.executable, SCRIPT, "--ref", ref, "--pair-control", *self.PAIR],
            capture_output=True, text=True,
        )

    def has_commit(self, ref):
        probe = subprocess.run(
            ["git", "cat-file", "-e", f"{ref}^{{commit}}"], capture_output=True
        )
        return probe.returncode == 0

    def test_the_known_duplicate_is_reported_where_it_existed(self):
        if not self.has_commit(self.BEFORE):
            self.skipTest(f"{self.BEFORE} is not in this clone (shallow checkout)")
        result = self.run_control(self.BEFORE)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("DUPLICATE same-rows", result.stdout)

    def test_nothing_is_reported_once_the_file_is_gone(self):
        result = self.run_control("HEAD")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("NO DUPLICATE", result.stdout)


if __name__ == "__main__":
    unittest.main(verbosity=2)
