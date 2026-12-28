"""Makes src/ui/fonts/hewn.woff2, the display letters of the game: strokes hewn out of stone, capitals only, all Vietnamese marks.
python3 tools/font.py   (needs fonttools, brotli, shapely)"""
import random, unicodedata
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

CAP, W = 700, 136
T, M, B = CAP - W / 2, 350, W / 2
# name: (advance without side bearings, strokes); a stroke is a line through its points
G = {
    'A': (500, [[(62, 0), (225, 690)], [(275, 690), (438, 0)], [(130, 215), (370, 215)]]),
    'B': (470, [[(68, 0), (68, 700)], [(68, T), (290, T), (385, 545), (385, 440), (285, 365), (68, 365)], [(285, 365), (402, 275), (402, 160), (300, B), (68, B)]]),
    'C': (460, [[(425, 510), (330, T), (175, T), (68, 505), (68, 195), (175, B), (330, B), (425, 190)]]),
    'D': (500, [[(68, 0), (68, 700)], [(68, T), (280, T), (432, 480), (432, 220), (280, B), (68, B)]]),
    'E': (410, [[(68, 0), (68, 700)], [(68, T), (410, T)], [(68, M), (360, M)], [(68, B), (410, B)]]),
    'F': (400, [[(68, 0), (68, 700)], [(68, T), (400, T)], [(68, 340), (345, 340)]]),
    'G': (490, [[(430, 530), (330, T), (175, T), (68, 505), (68, 195), (175, B), (330, B), (422, 170), (422, 330)], [(270, 325), (490, 325)]]),
    'H': (500, [[(68, 0), (68, 700)], [(432, 0), (432, 700)], [(68, M), (432, M)]]),
    'I': (136, [[(68, 0), (68, 700)]]),
    'J': (360, [[(292, 700), (292, 180), (200, B), (110, B), (30, 160)]]),
    'K': (490, [[(68, 0), (68, 700)], [(425, 700), (150, 345)], [(200, 400), (440, 0)]]),
    'L': (390, [[(68, 0), (68, 700)], [(68, B), (390, B)]]),
    'M': (620, [[(68, 0), (78, 700)], [(552, 0), (542, 700)], [(90, 650), (310, 250)], [(530, 650), (310, 250)]]),
    'N': (510, [[(68, 0), (68, 700)], [(442, 0), (442, 700)], [(85, 660), (425, 40)]]),
    'O': (520, [[(180, T), (340, T), (452, 500), (452, 200), (340, B), (180, B), (68, 200), (68, 500), (180, T)]]),
    'P': (460, [[(68, 0), (68, 700)], [(68, T), (290, T), (392, 530), (392, 400), (290, 300), (68, 300)]]),
    'Q': (520, [[(180, T), (340, T), (452, 500), (452, 200), (340, B), (180, B), (68, 200), (68, 500), (180, T)], [(300, 220), (490, -40)]]),
    'R': (480, [[(68, 0), (68, 700)], [(68, T), (290, T), (392, 535), (392, 415), (290, 320), (68, 320)], [(250, 330), (425, 0)]]),
    'S': (440, [[(400, 540), (310, T), (150, T), (68, 540), (68, 445), (150, 375), (290, 330), (372, 260), (372, 160), (290, B), (130, B), (40, 160)]]),
    'T': (440, [[(220, 0), (220, 700)], [(0, T), (440, T)]]),
    'U': (500, [[(68, 700), (68, 190), (175, B), (325, B), (432, 190), (432, 700)]]),
    'V': (490, [[(62, 700), (230, 20)], [(428, 700), (260, 20)]]),
    'W': (700, [[(62, 700), (190, 20)], [(350, 560), (215, 20)], [(350, 560), (485, 20)], [(638, 700), (510, 20)]]),
    'X': (480, [[(65, 700), (415, 0)], [(415, 700), (65, 0)]]),
    'Y': (470, [[(62, 700), (235, 320)], [(408, 700), (235, 320)], [(235, 0), (235, 360)]]),
    'Z': (430, [[(10, T), (400, T)], [(365, 620), (65, 80)], [(20, B), (430, B)]]),
    'zero': (460, [[(165, T), (295, T), (392, 510), (392, 190), (295, B), (165, B), (68, 190), (68, 510), (165, T)]]),
    'one': (270, [[(195, 0), (195, 700)], [(20, 560), (190, 650)]]),
    'two': (420, [[(45, 530), (130, T), (270, T), (350, 545), (350, 430), (75, 120)], [(20, B), (420, B)]]),
    'three': (420, [[(30, T), (365, T), (210, 410), (300, 390), (352, 300), (352, 170), (260, B), (130, B), (30, 150)]]),
    'four': (470, [[(270, 700), (60, 220)], [(20, 200), (470, 200)], [(340, 0), (340, 470)]]),
    'five': (430, [[(400, T), (85, T)], [(80, 660), (80, 400), (260, 415), (362, 330), (362, 165), (260, B), (130, B), (30, 140)]]),
    'six': (450, [[(370, 640), (220, T), (68, 440), (68, 180), (165, B), (285, B), (382, 170), (382, 290), (285, 385), (90, 370)]]),
    'seven': (410, [[(10, T), (400, T)], [(350, 620), (150, 0)]]),
    'eight': (450, [[(225, 370), (80, 460), (80, 560), (165, T), (285, T), (370, 560), (370, 460), (225, 370), (68, 270), (68, 160), (165, B), (285, B), (382, 160), (382, 270), (225, 370)]]),
    'nine': (450, [[(80, 60), (230, B), (382, 260), (382, 520), (285, T), (165, T), (68, 530), (68, 410), (165, 315), (360, 330)]]),
    'period': (140, [[(70, 0), (70, 140)]]), 'comma': (150, [[(85, 140), (55, -90)]]), 'colon': (140, [[(70, 60), (70, 200)], [(70, 380), (70, 520)]]),
    'exclam': (140, [[(70, 250), (70, 700)], [(70, 0), (70, 140)]]), 'hyphen': (270, [[(0, 300), (270, 300)]]), 'slash': (330, [[(40, -40), (290, 740)]]),
    'question': (400, [[(40, 540), (120, T), (260, T), (335, 550), (335, 450), (200, 350), (200, 230)], [(200, 0), (200, 140)]]), 'quoteright': (140, [[(90, 700), (50, 500)]]),
    'plus': (380, [[(190, 160), (190, 540)], [(0, 350), (380, 350)]]),
}
CHAR = dict(zip('0123456789.,:!-/?\u2019+', 'zero one two three four five six seven eight nine period comma colon exclam hyphen slash question quoteright plus'.split()))
# marks: strokes around x = 0 (the middle of the letter), width of the stroke
MARK = {
    '\u0301': ([[(-45, 760), (65, 900)]], 84), '\u0300': ([[(45, 760), (-65, 900)]], 84), '\u0309': ([[(-60, 900), (30, 910), (45, 850), (-5, 810), (-5, 755)]], 62),
    '\u0303': ([[(-130, 780), (-55, 855), (45, 795), (125, 870)]], 74), '\u0323': ([[(0, -170), (0, -60)]], 110), '\u0302': ([[(-125, 755), (0, 865), (125, 755)]], 74), '\u0306': ([[(-120, 870), (-60, 780), (60, 780), (120, 870)]], 74),
}
ABOVE = {'\u0302': (165, 65), '\u0306': (0, 125)}  # a second mark goes beside a circumflex and over a breve


def stroke(points, w, rnd):  # a line hewn with a chisel: its thickness changes, its ends are cut at an angle
    parts, n = [], len(points) - 1
    for i in range(n):
        (x0, y0), (x1, y1) = points[i], points[i + 1]; L = ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** .5; dx, dy = (x1 - x0) / L, (y1 - y0) / L
        a, b, c, d = (w / 2 * rnd.uniform(.9, 1.1) for _ in range(4)); e = [rnd.uniform(-.07, .07) * w if end else 0 for end in (i == 0, i == 0, i == n - 1, i == n - 1)]
        parts.append(Polygon([(x0 - dy * a + dx * e[0], y0 + dx * a + dy * e[0]), (x1 - dy * b + dx * e[2], y1 + dx * b + dy * e[2]), (x1 + dy * c + dx * e[3], y1 - dx * c + dy * e[3]), (x0 + dy * d + dx * e[1], y0 - dx * d + dy * e[1])]))
        if i: parts.append(Point(x0, y0).buffer(w / 2, quad_segs=1).buffer(0))
    if points[0] == points[-1]: parts.append(Point(points[0]).buffer(w / 2, quad_segs=1))
    return unary_union(parts)


def hew(name, strokes, w=W, chips=3):
    rnd = random.Random('hewn' + name); shape = unary_union([stroke(s, w, rnd) for s in strokes])
    for _ in range(chips):  # splinters that broke off the outer edge
        ring = max(getattr(shape, 'geoms', [shape]), key=lambda g: g.area).exterior; at = rnd.uniform(0, ring.length); size = w * rnd.uniform(.1, .2); p, q, r = (ring.interpolate((at + k) % ring.length) for k in (-size, size * rnd.uniform(-.4, .4), size * 1.3))
        cx, cy = shape.centroid.coords[0]; L = ((cx - q.x) ** 2 + (cy - q.y) ** 2) ** .5 or 1; shape = shape.difference(Polygon([(p.x, p.y), (q.x + (cx - q.x) / L * size * .8, q.y + (cy - q.y) / L * size * .8), (r.x, r.y)]).buffer(1))
    return shape.simplify(3)


def draw(shapes):
    pen = TTGlyphPen(None)
    for shape in shapes:
        for g in getattr(shape, 'geoms', [shape]):
            if g.is_empty or g.geom_type != 'Polygon': continue
            for ring, outer in [(g.exterior, True)] + [(r, False) for r in g.interiors]:
                pts = [(round(x), round(y)) for x, y in ring.coords[:-1]]
                if ring.is_ccw == outer: pts.reverse()
                pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
    return pen.glyph()


def shift(shape, dx, dy=0):
    from shapely.affinity import translate
    return translate(shape, dx, dy)


SIDE, glyphs, width, cmap = 34, {'.notdef': draw([]), 'space': draw([])}, {'.notdef': (300, 0), 'space': (250, 0)}, {32: 'space', 160: 'space'}
base = {n: hew(n, s) for n, (_, s) in G.items()}
def add(name, shapes, adv, codes):
    glyphs[name] = draw([shift(s, SIDE) for s in shapes]); width[name] = (round(adv + 2 * SIDE), 0)
    for c in codes: cmap[ord(c)] = name
for n, (adv, _) in G.items(): add(n, [base[n]], adv, [n, n.lower()] if len(n) == 1 else [c for c, k in CHAR.items() if k == n])
cmap[ord("'")] = 'quoteright'; cmap[0x2013] = 'hyphen'
add('Dcroat', [unary_union([base['D'], hew('bar', [[(-55, 350), (215, 350)]], 100, 1)])], 500, 'Đđ')
for code in [*range(0xC0, 0x1B1), *range(0x1EA0, 0x1EFA)]:
    ch = chr(code); parts = unicodedata.normalize('NFD', ch)
    if ch != ch.upper() or len(parts) < 2 or parts[0] not in G or not all(m in MARK or m == '\u031b' for m in parts[1:]): continue
    letter, marks = parts[0], parts[1:]; adv = G[letter][0]; shape = base[letter]; mid = adv / 2; out = []; top = None
    if '\u031b' in marks: shape = unary_union([shape, hew('horn', [[(adv - 70, 610), (adv + 40, 660), (adv + 62, 790)]], 78, 0)])
    for m in marks:
        if m == '\u031b': continue
        s, w = MARK[m]; dx, dy = ABOVE.get(top, (0, 0)) if m != '\u0323' else (0, 0); out.append(shift(hew(m, s, w, 0), mid + dx, dy)); top = m if m in ABOVE else top
    add('uni%04X' % code, [shape, *out], adv + (50 if '\u031b' in marks else 0), [ch, ch.lower()])

f = FontBuilder(1000, isTTF=True); f.setupGlyphOrder(list(glyphs)); f.setupCharacterMap(cmap); f.setupGlyf(glyphs)
f.setupHorizontalMetrics({n: (width[n][0], getattr(g, 'xMin', 0) or 0) for n, g in f.font['glyf'].glyphs.items()})
f.setupHorizontalHeader(ascent=960, descent=-240); f.setupNameTable({'familyName': 'Hewn', 'styleName': 'Regular'}); f.setupOS2(sTypoAscender=960, sTypoDescender=-240, usWinAscent=1100, usWinDescent=260, sCapHeight=700, sxHeight=700); f.setupPost()
f.font.flavor = 'woff2'; f.save('src/ui/fonts/hewn.woff2'); print(len(glyphs), 'glyphs')
missing = [c for c in 'ĂÂĐÊÔƠƯÁÀẢÃẠẮẰẲẴẶẤẦẨẪẬÉÈẺẼẸẾỀỂỄỆÍÌỈĨỊÓÒỎÕỌỐỒỔỖỘỚỜỞỠỢÚÙỦŨỤỨỪỬỮỰÝỲỶỸỴ' if ord(c) not in cmap or ord(c.lower()) not in cmap]; assert not missing, missing
