"""Builds the Goldilocks space font: one blank glyph for U+0020 and U+00A0, 0.25 em wide."""
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

blank = TTGlyphPen(None).glyph()
fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(['.notdef', 'space'])
fb.setupCharacterMap({0x20: 'space', 0xA0: 'space'})
fb.setupGlyf({'.notdef': blank, 'space': blank})
fb.setupHorizontalMetrics({'.notdef': (0, 0), 'space': (250, 0)})
# Vertical metrics sit inside any text font's, so a space never makes a line taller.
fb.setupHorizontalHeader(ascent=700, descent=-200)
fb.setupOS2(sTypoAscender=700, sTypoDescender=-200, sTypoLineGap=0, usWinAscent=700, usWinDescent=200)
fb.setupNameTable({'familyName': 'Goldilocks', 'styleName': 'Regular'})
fb.setupPost()
fb.save('data/fonts/goldilocks-space.ttf')
