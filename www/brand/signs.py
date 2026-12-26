#!/usr/bin/env python3
"""Cut apps/web/fonts/signs.woff2: the signs iOS draws as colored pictures.

    uv run --no-project --with fonttools --with brotli python www/brand/signs.py

An iPhone has no plain form of ⚡ or ◼ in the faces our font lists name, so it
draws them as emoji, in colors of its own (#790). This font holds the two, each
the shape its button is drawn with (`.sign` in parts.css), read off index.html.
Run it when one of those is redrawn, or to add a sign.
"""

import re
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.misc.transform import Transform
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path

APP = Path(__file__).resolve().parents[2] / "apps/web"
# Each sign, and the button of index.html whose drawing it is.
SIGNS = {"⚡": ("bolt", "rack-evolve"), "◼": ("square", "panic-btn")}
EM = 1000
SCALE = EM / 24  # the drawings' box is 24 across
MIDDLE = 350  # half the height of Jost's capitals: a sign is centered on them
BEARING = 60  # the room at either side


def drawing(page: str, button: str) -> str:
    found = re.search(rf'<button[^>]*\bid="{button}"[^>]*>\s*<svg class="sign"[^>]*><path d="([^"]+)"', page)
    if not found:
        raise SystemExit(f"index.html's #{button} has no drawn sign")
    return found[1]


def main() -> None:
    page = (APP / "index.html").read_text(encoding="utf-8")
    glyphs, widths = {".notdef": TTGlyphPen(None).glyph()}, {".notdef": (EM // 2, 0)}
    for name, button in SIGNS.values():
        path = drawing(page, button)
        flat = TTGlyphPen(None)
        parse_path(path, flat)
        left, right = min(x for x, _ in flat.points), max(x for x, _ in flat.points)
        pen = TTGlyphPen(None)
        # The drawing's y runs down, a font's runs up.
        turned = Transform(SCALE, 0, 0, -SCALE, BEARING - left * SCALE, MIDDLE + 12 * SCALE)
        parse_path(path, TransformPen(Cu2QuPen(pen, 1.0), turned))
        glyphs[name] = pen.glyph()
        widths[name] = (round((right - left) * SCALE) + 2 * BEARING, BEARING)
    font = FontBuilder(EM, isTTF=True)
    font.setupGlyphOrder(list(glyphs))
    font.setupCharacterMap({ord(sign): name for sign, (name, _) in SIGNS.items()})
    font.setupGlyf(glyphs)
    font.setupHorizontalMetrics(widths)
    font.setupHorizontalHeader(ascent=800, descent=-200)
    font.setupNameTable({"familyName": "Auracle Signs", "styleName": "Regular"})
    font.setupOS2(sTypoAscender=800, sTypoDescender=-200, sTypoLineGap=0, usWinAscent=800, usWinDescent=200)
    font.setupPost()
    # The same file every time: its dates are fixed.
    font.font["head"].created = font.font["head"].modified = 0
    font.font.recalcTimestamp = False
    font.font.flavor = "woff2"
    out = APP / "fonts/signs.woff2"
    font.save(out)
    print(f"{out.relative_to(APP.parents[1])}: {out.stat().st_size} bytes, {' '.join(SIGNS)}")


if __name__ == "__main__":
    main()
