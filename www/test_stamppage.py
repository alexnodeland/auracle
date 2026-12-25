#!/usr/bin/env python3
"""The page stamp's tests (`www/stamppage.py`).

    python3 www/test_stamppage.py      (run by `make dev-check`)

Each case builds a throwaway copy of the pages, so no test reads or writes the
real ones, except the last two, which check that the real pages are still
written the way the stamp expects and ask for nothing it doesn't stamp. Python
3 standard library only.
"""

import os
import pathlib
import re
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import stamppage as S  # noqa: E402

WEB = pathlib.Path(HERE).parent / "apps" / "web"
# A page is no more than what it asks for, a line each.
PAGES = {page: "".join(f"{ref}\n" for ref, _ in refs) for page, refs in S.PAGES.items()}
INDEX = PAGES["index.html"]


class Stamp(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = pathlib.Path(self.tmp.name)
        for refs in S.PAGES.values():
            for name in (f for _, files in refs for f in files):
                (self.root / name).write_text(f"what {name} holds")

    def tearDown(self):
        self.tmp.cleanup()

    def test_each_file_gets_its_own_content_hash(self):
        out = S.stamp("index.html", INDEX, self.root)
        for ref, name in (('href="', "style.css"), ('href="', "parts.css"), ('main = "', "main.js")):
            self.assertIn(f'{ref}{name}?v={S.digest(self.root / name)}"', out)
        self.assertEqual(len(set(re.findall(r"\?v=(\w+)", out))), 3)

    def test_same_bytes_same_url_and_a_change_a_new_one(self):
        first = S.stamp("index.html", INDEX, self.root)
        self.assertEqual(first, S.stamp("index.html", INDEX, self.root))
        (self.root / "main.js").write_text("console.log(2)")
        second = S.stamp("index.html", INDEX, self.root)
        # Only main.js's URL moved.
        moved = [a for a, b in zip(first.splitlines(), second.splitlines()) if a != b]
        self.assertEqual([m.split("?")[0] for m in moved], ['main = "main.js'])

    def test_a_module_that_hands_its_stamp_on_moves_with_the_one_it_loads(self):
        # parts.js asks for taps.js under its own stamp.
        first = S.stamp("parts.html", PAGES["parts.html"], self.root)
        (self.root / "taps.js").write_text("a change")
        second = S.stamp("parts.html", PAGES["parts.html"], self.root)
        moved = [a for a, b in zip(first.splitlines(), second.splitlines()) if a != b]
        self.assertEqual([m.split("?")[0] for m in moved], ['"./parts.js": "./parts.js'])

    def test_a_missing_or_doubled_name_stops_the_build(self):
        for page in (INDEX.replace('href="style.css"', 'href="style.css?b=1"'), INDEX + INDEX):
            with self.assertRaises(SystemExit):
                S.stamp("index.html", page, self.root)

    def test_main_stamps_every_page_in_place(self):
        for page, text in PAGES.items():
            (self.root / page).write_text(text)
        S.main(["stamppage.py", str(self.root)])
        for page, refs in S.PAGES.items():
            self.assertEqual((self.root / page).read_text().count("?v="), len(refs), page)

    def test_the_real_pages_are_written_the_way_the_stamp_expects(self):
        for page, refs in S.PAGES.items():
            text = (WEB / page).read_text(encoding="utf-8")
            for ref, _ in refs:
                self.assertEqual(text.count(ref), 1, f"{page}: {ref}")
            self.assertNotIn("?b=", text)

    def test_the_real_pages_ask_for_no_stylesheet_or_module_without_a_stamp(self):
        # The stylesheets by the page; on parts.html every module as well, and
        # what those import in turn (index.html's are main.js's to stamp).
        for page, refs in S.PAGES.items():
            text = S.stamp(page, (WEB / page).read_text(encoding="utf-8"), WEB)
            sheets = re.findall(r'<link rel="stylesheet" href="([^"]+)"', text)
            self.assertEqual([s for s in sheets if "?v=" not in s], [], page)
            if page == "index.html":
                continue
            stamped = {f for _, files in refs for f in files}
            asked = re.compile(r'(?:from|import)\s*\(?\s*["`]\./([\w-]+\.js)')
            seen, more = set(), asked.findall(text)
            while more:
                name = more.pop()
                if name not in seen:
                    seen.add(name)
                    more += asked.findall((WEB / name).read_text(encoding="utf-8"))
            self.assertIn("parts.js", seen)
            self.assertEqual(seen - stamped, set(), page)


if __name__ == "__main__":
    unittest.main(verbosity=1)
