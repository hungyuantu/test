"""Builds the two fonts kjoin.js and finds.js use to test joiners K placed before a break space.

out/kernt.ttf, family KernT: A and B 600 units wide, a 250-unit space, and one kerning pair,
A followed by space, pushed out by 500 units, so any kern that survives K shows up as half an em.
out/kzero.ttf, family GoldiK: every K candidate as an empty glyph 0 units wide, as the Goldilocks
font would carry K."""

import os

from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

KS = [0x034F, 0x200C, 0x200D, 0x2007, 0x2060, 0xFEFF]
os.makedirs("out", exist_ok=True)


def box():
    pen = TTGlyphPen(None)
    pen.moveTo((50, 0))
    pen.lineTo((50, 700))
    pen.lineTo((550, 700))
    pen.lineTo((550, 0))
    pen.closePath()
    return pen.glyph()


def build(family, glyphs, cmap, metrics, path, features=None):
    builder = FontBuilder(1000, isTTF=True)
    builder.setupGlyphOrder(list(glyphs))
    builder.setupCharacterMap(cmap)
    builder.setupGlyf(glyphs)
    builder.setupHorizontalMetrics(metrics)
    builder.setupHorizontalHeader(ascent=800, descent=-200)
    builder.setupOS2(sTypoAscender=800, sTypoDescender=-200, usWinAscent=800, usWinDescent=200)
    builder.setupNameTable({"familyName": family, "styleName": "Regular"})
    builder.setupPost()
    if features:
        addOpenTypeFeaturesFromString(builder.font, features)
    builder.save(path)


blank = TTGlyphPen(None).glyph()
build("KernT", {".notdef": blank, "space": blank, "A": box(), "B": box()},
      {0x20: "space", 0x41: "A", 0x42: "B"},
      {".notdef": (0, 0), "space": (250, 0), "A": (600, 0), "B": (600, 0)},
      "out/kernt.ttf", "feature kern { pos A space 500; } kern;")
build("GoldiK", {".notdef": blank, "zero": blank}, {code: "zero" for code in KS},
      {".notdef": (0, 0), "zero": (0, 0)}, "out/kzero.ttf")
