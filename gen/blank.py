"""Builds out/xchar.ttf, one blank glyph 0.25 em wide for NBSP and every candidate break character
that xchar.js and finds.js test, as the Goldilocks font would draw them."""
import os

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

CANDS = [0xA0, 0x1680, *range(0x2000, 0x200C), 0x205F, 0x3000]
os.makedirs("out", exist_ok=True)
builder = FontBuilder(1000, isTTF=True)
builder.setupGlyphOrder([".notdef", "space"])
builder.setupCharacterMap({code: "space" for code in CANDS})
blank = TTGlyphPen(None).glyph()
builder.setupGlyf({".notdef": blank, "space": blank})
builder.setupHorizontalMetrics({".notdef": (0, 0), "space": (250, 0)})
builder.setupHorizontalHeader(ascent=700, descent=-200)
builder.setupOS2(sTypoAscender=700, sTypoDescender=-200, usWinAscent=700, usWinDescent=200)
builder.setupNameTable({"familyName": "Goldi", "styleName": "Regular"})
builder.setupPost()
builder.save("out/xchar.ttf")
