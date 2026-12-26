#!/usr/bin/env python3
"""Stamp the pages' own cache-busters into a built copy of the instrument.

    python3 www/stamppage.py <dir>     (run by `make site-play` and `make bundle`)

In the repo, `apps/web/index.html` names its stylesheets and `main.js`
plainly, and `parts.html`, the page of the shared controls, all it loads: the
dev server (`apps/web/serve.py`) sends `no-store`, so nothing there is served
stale, and no PR has a number to bump (two PRs that both bumped one used to
conflict on that line, #157). The copies the site and the bundle ship are
served by hosts that cache, so they carry `?v=` and the first 12 hex digits of
the file's SHA-256: the same bytes keep the same URL across deploys, and a
changed file gets a new one. The modules `main.js` imports, the worker and the
engine are stamped at run time from `pkg/build.json` (`make wasm-stamp`).

A module that hands its own stamp on to one it loads is stamped by both files'
bytes, or a change to the second would be asked for under the old URL:
`parts.js` asks for `taps.js` that way, and `blend.js` for `num.js`.

Each name must appear exactly once in its page, as written below, or this
stops the build: a page that lost a stamp would be cached across deploys.
Python 3 standard library only.
"""
import hashlib
import pathlib
import sys

# Each page: what it says in the repo, whose last quoted name is the one
# stamped, and the files whose bytes are the stamp.
PAGES = {
    "index.html": (
        ('href="style.css"', ("style.css",)),
        ('href="parts.css"', ("parts.css",)),
        ('main = "main.js"', ("main.js",)),
    ),
    "parts.html": (
        ('href="style.css"', ("style.css",)),
        ('href="parts.css"', ("parts.css",)),
        ('"./faces.js": "./faces.js"', ("faces.js",)),
        ('"./num.js": "./num.js"', ("num.js",)),
        ('"./parts.js": "./parts.js"', ("parts.js", "taps.js")),
        ('"./blend.js": "./blend.js"', ("blend.js", "num.js")),
        ('fetch("preset-faces.json"', ("preset-faces.json",)),
    ),
}


def digest(*paths: pathlib.Path) -> str:
    return hashlib.sha256(b"".join(p.read_bytes() for p in paths)).hexdigest()[:12]


def stamp(page: str, text: str, root: pathlib.Path) -> str:
    for ref, files in PAGES[page]:
        n = text.count(ref)
        if n != 1:
            raise SystemExit(f"stamppage: {page} has {n} of {ref!r}, not one; the page's stamp would be lost")
        text = text.replace(ref, f'{ref[:-1]}?v={digest(*(root / f for f in files))}"')
    return text


def main(argv: list[str]) -> None:
    if len(argv) != 2:
        raise SystemExit("usage: python3 www/stamppage.py <dir>")
    root = pathlib.Path(argv[1])
    for page, refs in PAGES.items():
        at = root / page
        at.write_text(stamp(page, at.read_text(encoding="utf-8"), root), encoding="utf-8")
        print(f"  {at}: {', '.join(' and '.join(files) for _, files in refs)} stamped")


if __name__ == "__main__":
    main(sys.argv)
