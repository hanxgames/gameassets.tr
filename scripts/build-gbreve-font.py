# Golos Text (Google Fonts, OFL) ships ğ/Ğ (U+011F/U+011E) without the breve, so Turkish text reads "Bagımsız".
# This builds a tiny two-glyph font from the same family: g/G plus the breve taken from ă/Ă.
# Usage: python scripts/build-gbreve-font.py   (needs: pip install fonttools brotli, and npm ci)
from fontTools.ttLib import TTFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.boundsPen import BoundsPen
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'node_modules/@fontsource/golos-text/files'

def contours(gs, name):
    pen = DecomposingRecordingPen(gs); gs[name].draw(pen)
    out, cur = [], []
    for op in pen.value:
        cur.append(op)
        if op[0] in ('closePath', 'endPath'): out.append(cur); cur = []
    return out

def bounds(cs):
    b = BoundsPen(None)
    for c in cs:
        for n, a in c: getattr(b, n)(*a)
    return b.bounds

for w in (400, 500):
    f = TTFont(SRC / f'golos-text-latin-ext-{w}-normal.woff2')
    gs, cmap, hmtx = f.getGlyphSet(), f.getBestCmap(), f['hmtx']
    glyphs, metrics = {'.notdef': TTGlyphPen(None).glyph()}, {'.notdef': (500, 0)}
    for cp, donor, name in ((0x11F, 0x103, 'gbreve'), (0x11E, 0x102, 'Gbreve')):
        base = contours(gs, cmap[cp])
        r = bounds(base)
        breve = [c for c in contours(gs, cmap[donor]) if bounds([c])[1] > r[3]]  # the part above the letter
        assert len(breve) == 1, (w, name, len(breve))
        bb = bounds(breve)
        dx = round((r[0] + r[2]) / 2 - (bb[0] + bb[2]) / 2)
        pen = TTGlyphPen(None)
        for c in base:
            for n, a in c: getattr(pen, n)(*a)
        for c in breve:
            for n, a in c: getattr(pen, n)(*[(p[0] + dx, p[1]) if p else p for p in a])
        glyphs[name] = pen.glyph(); metrics[name] = hmtx[cmap[cp]]
    fb = FontBuilder(f['head'].unitsPerEm, isTTF=True)
    fb.setupGlyphOrder(list(glyphs)); fb.setupCharacterMap({0x11F: 'gbreve', 0x11E: 'Gbreve'})
    fb.setupGlyf(glyphs); fb.setupHorizontalMetrics({k: (v[0], fb.font['glyf'][k].xMin if fb.font['glyf'][k].numberOfContours else 0) for k, v in metrics.items()})
    h, o = f['hhea'], f['OS/2']
    fb.setupHorizontalHeader(ascent=h.ascent, descent=h.descent, lineGap=h.lineGap)
    fb.setupOS2(sTypoAscender=o.sTypoAscender, sTypoDescender=o.sTypoDescender, sTypoLineGap=o.sTypoLineGap, usWinAscent=o.usWinAscent, usWinDescent=o.usWinDescent, usWeightClass=w, sxHeight=o.sxHeight, sCapHeight=o.sCapHeight, fsSelection=o.fsSelection)
    fb.setupNameTable({'familyName': 'GA Breve', 'styleName': 'Regular' if w == 400 else 'Medium', 'licenseDescription': 'SIL Open Font License 1.1. Derived from Golos Text.'})
    fb.setupPost()
    fb.font.flavor = 'woff2'; out = ROOT / f'public/fonts/ga-breve-{w}.woff2'; fb.save(out); print(out.name, out.stat().st_size, 'bytes')
