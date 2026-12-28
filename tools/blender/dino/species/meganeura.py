"""Meganeura monyi, wingspan 0.70 m. Griffinfly of the Late Carboniferous, an early relative of the dragonflies: huge compound eyes, strong mandibles, bristly legs held forward as a catching basket,
segmented abdomen, four stiff glassy wings (no dark spot near the tip and no notch in the leading edge: those came later). Sculpted ten times larger, see SCALE.
The wings are sheets with holes: the veins are solid, the cells between them are cut out by the alpha channel, so sky and ground show through. Origin = middle of the body."""
from lib import *

SCALE = .1
META = dict(length=.43, height=.17, span=.70, gait='flyer', origin='center', headSize=.08)
VOXEL, VOXEL1, DETAIL = .0075, .012, .16
WF, WH = 7, 8                                                                           # material ids of the fore and hind wing. Not MEMBRANE: the game folds that into pleats while the animal sits
HEAD, JAW = V3(0, .03, 1.56), V3(0, -.13, 1.76)
FACE = ((0, .0, 1.80), .42)
SEG = [.50, .37, .16, -.20, -.58, -.96, -1.32, -1.64, -1.88, -2.03, -2.13]                 # borders of the ten abdominal rings
ab_y = lambda z: np.interp(z, [-2.2, -1.6, -.9, -.2, .5], [.035, .085, .110, .095, .060]); ab_r = lambda z: np.interp(z, [-2.16, -2.05, -1.90, -1.68, -1.40, -.90, -.30, .05, .28, .50], [.095, .135, .165, .168, .146, .140, .136, .142, .170, .195])
LEG = [[(.13, -.27, 1.40), (.40, -.43, 1.66), (.23, -.72, 2.02), (.12, -.74, 2.24)], [(.15, -.31, 1.20), (.52, -.55, 1.36), (.28, -.95, 1.74), (.16, -1.00, 1.98)], [(.16, -.31, .98), (.60, -.60, .96), (.36, -1.12, 1.36), (.22, -1.20, 1.62)]]
LEG = [[V3(*p) for p in q] for q in LEG]
# wings: hinge, sweep of the span (degrees, + = forwards), chord at shares of the span
LEN = 3.34
CHORD = {WF: ([0, .04, .10, .20, .38, .58, .76, .88, .95, .985, 1], [.17, .24, .40, .55, .665, .645, .53, .385, .245, .135, .03]), WH: ([0, .03, .08, .17, .30, .48, .68, .84, .94, .985, 1], [.20, .42, .72, .92, .93, .81, .62, .42, .24, .13, .03])}
HINGE = {WF: (V3(.16, .345, 1.27), 5.5), WH: (V3(.16, .325, .66), -5.0)}
def chord(w, u): x, y = CHORD[w]; return pchip(np.array(x, float), np.array(y, float)[:, None], np.atleast_1d(np.asarray(u, float)))[:, 0]
def wing_point(w, u, v):
    o, sweep = HINGE[w]; s = u * LEN; z = .075 * math.sin(math.pi * min(1, u * 1.05)) - .30 * max(0, u - .80) ** 2 / .04 * .55 - v * chord(w, u)[0]; y = .030 * math.sin(math.pi * v) * (1 - u) + .05 * u * u; return o + ry(-sweep) @ V3(s, y, z)

def sculpt(S):
    # abdomen: every ring widens to its rear edge and overlaps the next one
    rows = []
    for a, b in zip(SEG, SEG[1:]):
        for z, f in ((a - .012, .90), (mix(a, b, .45), .97), (b + .040, 1.04), (b + .010, 1.02)): r = float(ab_r(z)) * f; rows.append((0, float(ab_y(z)), z, r * .96, r * 1.02, r * .92, 2.1, .16))
    S.tube('abdomen', rows[::-1], 'body', seg=190, cap=(.05, .05)); S.line('ridge', [(0, .4, z) for z in np.linspace(.35, -1.95, 24)], .010, .020, False, snap=20)
    S.tube('thorax', [(0, .06, .34, .13, .13, .13), (0, .06, .50, .225, .225, .22), (0, .055, .70, .305, .300, .30), (0, .045, .95, .345, .345, .355, 2.2), (0, .035, 1.20, .315, .330, .345, 2.2), (0, .03, 1.38, .225, .235, .255), (0, .03, 1.50, .130, .140, .150), (0, .03, 1.62, .085, .09, .09)], 'body', .05)
    S.blob('hump', (0, .245, 1.14), (.185, .150, .235), 'body', .07); S.blob('hump', (0, .275, .72), (.130, .090, .160), 'body', .05); S.blob('collar', (0, .06, 1.435), (.205, .200, .050), 'body', .025, pitch=-14)
    for w, k in ((WF, 1.), (WH, 1.15)):                                                     # wing roots with their hard plates
        o = HINGE[w][0]; S.muscle('wing_root', [o + (-.05, -.10, -.10), o + (-.02, -.050, -.08), o + (.03, -.030, -.06)], .050 * k, 'body', .08, flat=2.2, tendon=.75, belly=.45, up=(0, 1, 0)); S.blob('plate', o + (-.01, .012, -.06), (.055, .026, .085 * k), 'body', .03, yaw=8)
    for a, b in (((.30, .27, 1.02), (.22, -.27, 1.33)), ((.32, .28, .86), (.24, -.29, 1.12)), ((.28, .26, .62), (.24, -.27, .86))): S.line('suture', [mix(V3(*a), V3(*b), t) + (.06 * math.sin(math.pi * t), 0, .035 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 8)], -.012, .016, snap=16)
    S.line('suture', [(.0, .5, z) for z in np.linspace(1.36, .96, 6)], -.012, .016, snap=22)
    for i, (h, k, a, t) in enumerate(LEG):
        n = f'leg{i + 1}'; q = 1 + .10 * i; S.blob('coxa', h + (.0, .02, 0), (.080, .10, .080), 'body', .05); S.tube(n, [(*(h + (-.03, .05, 0)), .050 * q), (*mix(h, k, .25), .050 * q), (*mix(h, k, .75), .036 * q), (*k, .031 * q)], n, .03); S.blob('knee', k, .036 * q, n, .02)
        S.tube(n, [(*k, .028 * q), (*mix(k, a, .3), .025 * q), (*mix(k, a, .9), .019 * q), (*a, .021 * q)], n, .012); S.tube(n, [(*a, .019 * q), (*mix(a, t, .5), .015 * q), (*t, .014 * q)], n, .010, cap=(.02, .012))
        for j in (1, 2): S.line('joint', [mix(a, t, j / 3) + (math.cos(g) * .02, math.sin(g) * .02, 0) for g in np.linspace(0, 6.28, 7)], -.004, .008, False)
        d = unit(t - a)
        for m in (-1, 1): S.horn([(*(t - d * .01 + (m * .006, 0, 0)), .008), (*(t + d * .035 + (m * .016, -.004, 0)), .006), (*(t + d * .060 + (m * .022, -.030, 0)), .001)], CLAW, n + 'c_l', seg=4, rings=2)
        for p, q_, c, b, l in ((h, k, 3, 'a_l', .085), (k, a, 7, 'b_l', .125)):               # two rows of stiff bristles on the catching side
            g = unit(q_ - p); s_ = unit(np.cross(g, (1, .3, 0))); inn = unit(np.cross(s_, g)); inn = inn if inn[2] - inn[0] > 0 else -inn
            for x in np.linspace(.30, .95, c):
                for m in (-1, 1): r = mix(p, q_, x); e = unit(inn + s_ * .75 * m + g * .55); S.horn([(*(r + e * .012), .0065), (*(r + e * l + g * .02), .0008)], CLAW, n + b, seg=3, rings=1); S.extra[-1]['lod'] = 0
    head(S)
    # down on thorax and head: short fine hairs, only close up
    q = np.random.default_rng(4); a, e, t = q.uniform(-1.25, 1.45, 110), q.uniform(.12, .35, 110), q.random(110); C = np.c_[0 * t, .03 + 0 * t, np.where(t < .8, .55 + t * 1.1, 1.74)]; D = np.c_[np.cos(a), np.sin(a), q.normal(0, .25, 110)]; X = S.snap(C + D * np.where(t < .8, .33, .24)[:, None], .16)
    for p, d, l in zip(X, D, e):
        if p[0] < .02 or (p[2] > 1.6 and p[0] > .08): continue
        d = unit(d + V3(0, 0, .5)); S.horn([(*(p - d * .012), .0050), (*(p + d * l * .30), .0006)], CLAW, 'head' if p[2] > 1.6 else 'hips', seg=3, rings=1); S.extra[-1]['lod'] = 0
    for x in (.030,): S.horn([(x, .045, -2.11, .030, .020), (x + .030, .055, -2.20, .036, .014), (x + .040, .060, -2.28, .024, .010), (x + .030, .060, -2.34, .003, .003)], CLAW, 'tail5', seg=7, rings=4)                          # claspers
    for w, b in ((WF, 'wing_f'), (WH, 'wing_h')): wing(S, w, b)

def head(S):
    S.blob('skull', (0, .02, 1.74), (.215, .205, .175), 'head', .05); S.blob('brow', (0, .015, 1.905), (.115, .100, .085), 'head', .05); S.blob('lip', (0, -.095, 1.885), (.120, .085, .085), 'head', .035); S.blob('lip2', (0, -.170, 1.865), (.085, .045, .065), 'head', .025)
    S.blob('eye', (.190, .085, 1.775), (.158, .212, .200), 'head', .010, yaw=24, roll=-14); S.line('seam', [(.10 * math.sin(a), -.055 + .03 * math.cos(a), 2.0) for a in np.linspace(-1.5, 1.5, 7)], -.008, .012, snap=12)
    for x, y in ((0, .125), (.045, .090)): S.blob('ocellus', (x, y, 1.950 - .02 * (y > .1)), .019, 'head', .010)
    S.blob('labium', (0, -.205, 1.800), (.095, .040, .090), 'jaw', .012, pitch=-8)
    # mandibles: strong hooked blades that cross in front of the mouth; antennae: two short bristles
    S.horn([(.088, -.145, 1.850, .040, .036), (.090, -.160, 1.925, .034, .028), (.064, -.172, 1.985, .025, .020), (.022, -.180, 2.010, .013, .012), (-.014, -.184, 2.008, .002, .002)], CLAW, 'mand_l', seg=8, rings=7); S.horn([(.080, -.175, 1.900, .022, .018), (.050, -.185, 1.935, .015, .013), (.022, -.192, 1.945, .002, .002)], CLAW, 'mand_l', seg=6, rings=3)
    S.horn([(.066, .030, 1.93, .010), (.088, .105, 2.02, .007), (.120, .185, 2.10, .0035), (.150, .245, 2.17, .001)], CLAW, 'head', seg=5, rings=4)

def wing(S, w, bone):
    """Both sides of one wing as a single piece with shared texture coordinates."""
    for lod, (nu, nv) in enumerate(((25, 6), (11, 4))):
        us = np.linspace(0, 1, nu); us = us - .10 * np.sin(2 * math.pi * us); G = np.array([[wing_point(w, u, v) for v in np.linspace(0, 1, nv)] for u in us]); N = unit(np.cross(np.gradient(G, axis=0), np.gradient(G, axis=1))); N = N * np.sign(N[..., 1:2]); c = chord(w, us); V01 = np.linspace(0, 1, nv)
        uv = np.stack([np.repeat(us[:, None] * LEN, nv, 1), c[:, None] * V01], -1).reshape(-1, 2); aux = np.stack([np.repeat(us[:, None], nv, 1), np.repeat(V01[None], nu, 0)], -1).reshape(-1, 2); f = np.array([t for i in range(nu - 1) for j in range(nv - 1) for a in [i * nv + j] for t in ((a, a + nv, a + nv + 1), (a, a + nv + 1, a + 1))])
        if np.cross(G[1, 0] - G[0, 0], G[1, 1] - G[0, 0]) @ N[0, 0] < 0: f = f[:, ::-1]
        G, N = G.reshape(-1, 3), N.reshape(-1, 3); k = step(.25, .85, aux[:, 0]); b = [{bone + '_l': 1 - x, bone + '2_l': x} for x in k]; n = len(G)
        S._piece(np.r_[G + N * .004, G - N * .004], np.r_[f, f[:, ::-1] + n], np.r_[uv, uv], np.r_[aux, aux], w, b + b, 1., N=np.r_[N, -N]); S.extra[-1]['lod'] = lod

TZ = [.40, -.02, -.58, -1.14, -1.64]
def rig(K):
    b = K.bone; b('root', None, (0, 0, 0)); b('hips', 'root', (0, .05, .95)); b('head', 'hips', HEAD); b('jaw', 'head', JAW); b('mand_l', 'head', (.115, -.15, 1.84)); p = 'hips'
    for i, z in enumerate(TZ, 1): b(f'tail{i}', p, (0, float(ab_y(z)), z)); p = f'tail{i}'
    for w, n in ((WF, 'wing_f'), (WH, 'wing_h')): b(n + '_l', 'hips', HINGE[w][0]); b(n + '2_l', n + '_l', wing_point(w, .5, .2))
    for i, q in enumerate(LEG, 1):
        p = 'hips'
        for x, h in zip('abc', q): b(f'leg{i}{x}_l', p, h); p = f'leg{i}{x}_l'
        K.chain(f'leg{i}', [f'leg{i}{x}_l' for x in 'abc'], q[0], q[3], .012, .22)
    K.chain('body', [f'tail{i}' for i in range(5, 0, -1)] + ['hips'], (0, .03, -2.2), (0, .03, 1.6), .03, .18); K.chain('head', ['head'], HEAD, (0, 0, 2.1), .02); K.chain('jaw', ['jaw'], JAW, (0, -.2, 2), .006)

TRIS, KEEP_DENSE = (9000, 2000), True
DENSE = [((0, .0, 1.80), (.40, .36, .30), .8), ((.36, -.75, 1.5), (.40, .55, .85), .75), ((0, .1, .95), (.45, .45, .5), .45)]
UV = [('abdomen', [f'tail{i}' for i in range(1, 6)], None), ('thorax', ['hips'], None, 1.1), ('head', ['head'], None, 1.9), ('jaw', ['jaw'], None, 1.2)] + [(f'leg{i + 1}', [f'leg{i + 1}{x}_l' for x in 'abc'], (-1, 0, 0), .8, [tuple(p) for p in q]) for i, q in enumerate(LEG)]
TEXEL_PUSH, AO, MASK = .020, (.05, .45), [.10, 0, 0, 0, 0, 0]

# ---------------------------------------------------------------- paint
# Main veins as curves (share of the span, share of the chord), then half width (m). They fan out from the root to the rear edge.
VEINS = [([(0, .02), (.5, .012), (.96, .02), (1, .5)], .0105), ([(0, .12), (.10, .085), (.35, .070), (.70, .045), (.80, .012)], .0045), ([(0, .22), (.06, .17), (.20, .135), (.50, .120), (.80, .115), (.95, .16), (1, .5)], .0090), ([(.10, .160), (.22, .205), (.45, .240), (.75, .270), (.97, .52)], .0055),
         ([(.20, .200), (.32, .320), (.55, .420), (.78, .520), (.945, .97)], .0040), ([(.30, .300), (.45, .480), (.65, .640), (.84, 1.)], .0040), ([(0, .32), (.06, .30), (.16, .335), (.34, .520), (.52, .720), (.72, 1.)], .0055), ([(.14, .340), (.26, .560), (.42, .800), (.56, 1.)], .0036),
         ([(0, .45), (.05, .44), (.13, .520), (.24, .740), (.36, 1.)], .0050), ([(0, .60), (.05, .62), (.11, .760), (.19, 1.)], .0036), ([(0, .78), (.04, .84), (.08, 1.)], .0036)]
def paint_wing(T, d, w):
    """Net of veins with open cells. Far away the mip levels average the net to a veil, so its share of solid texels decides how much shows through; the 512 px map of LOD1 gets a coarser net."""
    m = T.mat == w; far = T.res < 1024; u, v = T.aux[m, 0], np.clip(T.aux[m, 1], 0, 1); s = u * LEN; c = chord(w, u).astype(np.float32); y = v * c; n = len(u); flat = lambda a, b, k=0.: np.c_[a, b, np.full(n, k)]; px = .0036 if far else .0010; fat = 1.35 if far else 1.25; sd = 11. * (w == WH)
    main = np.zeros(n, np.float32); rank = np.zeros(n, np.float32); g = np.linspace(0, 1, 401)
    for q, hw in VEINS:
        q = np.array(q, float); f = pchip(q[:, 0], q[:, 1:], np.clip(g, q[0, 0], q[-1, 0]))[:, 0] * chord(w, g); slope = np.interp(u, g, np.gradient(f, g * LEN)); D = np.abs(y - np.interp(u, g, f)) / np.sqrt(1 + slope ** 2); hw = np.maximum(hw * fat * (1.15 - .65 * u), .0068 if far else 0); a = step(hw + px, hw - px, D) * (u >= q[0, 0] - .002) * (u <= q[-1, 0] + .002); main = np.maximum(main, a); rank += (y > np.interp(u, g, f)) * (u >= q[0, 0])
    edge = np.minimum((1 - v) * c, y); main = np.maximum(main, step(.005 * fat + px, .005 * fat - px, edge))
    # front fields: straight cross veins like the rungs of a ladder; rear fields: polygons, smaller towards the rear edge
    size = (.115 if far else .070) * (1 - .22 * step(.4, 1, v)); hw = .0048 if far else .0020; pos = s / (.120 if far else .076) + rank * .37 + .18 * fbm(flat(s * 3, rank * 5.3, sd), 2); rung = (.5 - np.abs(pos - np.floor(pos) - .5)) * (.120 if far else .076)
    fd, e, idn = voronoi(flat((s + .20 * y) / size, y / size * 1.22, sd + .5), .62); ladder = rank < 4; net = np.where(ladder, step(hw * 1.2 + px, hw * 1.2 - px, rung), step(hw + px, hw - px, e * size))
    # panes: a film of amber as loose grain, thicker at the root and in the front fields. The game shows a mip level k as solid where its mean alpha passes .45 / (1 + .35 k),
    # so veins, net and grain together may fill about a third of the wing: more would close to an opaque sheet from a few metres away
    idc = np.where(ladder, np.modf(np.abs(np.sin(np.floor(pos) * 12.99 + rank * 78.2) * 43758.5))[0], idn); film = .055 + .12 * step(.28, .0, u) + .07 * step(.24, .05, v) + .03 * (idc - .5) + .06 * fbm(flat(s * 1.4, y * 2, sd + 3), 3) + step(.075, .035, u)
    pane = (np.random.default_rng(w).random(n) < film) * 1.; alpha = np.maximum(np.maximum(main, net), pane)
    glass = mix(np.tile(rgb('#7a5c32'), (n, 1)), rgb('#957a4c'), np.clip(.5 + 1.2 * fbm(flat(s * 2.2, y * 3, sd + 9), 3) + .4 * (idc - .5), 0, 1)); iri = fbm(flat(s * 1.1, y * 2.4, sd + 17), 2); glass = mix(glass, rgb('#7c8f72'), step(.05, .45, iri) * .40); glass = mix(glass, rgb('#94705f'), step(-.05, -.45, iri) * .35)
    vein = mix(np.tile(rgb('#33241a'), (n, 1)), rgb('#46331f'), step(.0, .5, u + .3 * iri)); solid = np.maximum(main, net); col = mix(mix(vein, glass, .25), glass, pane); col = mix(col, vein, net); col = mix(col, mix(np.tile(rgb('#291c13'), (n, 1)), rgb('#3f2b1a'), step(.1, .9, u)), main)
    d['color'][m] = col; d['alpha'][m] = alpha; d['rough'][m] = mix(.28 + .05 * iri, .45, solid); d['thin'][m] = mix(.40, .10, main); d['height'][m] = .0060 * main + .010 * np.cos(rank * math.pi) * step(5, 1, rank) * .3
    T.P[m] -= T.N[m] * .004                                                                 # both sides share the texels: use the middle of the sheet for the normal map

def paint(T):
    P = T.P; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; up = T.up; N = len(z); n, n2 = T.noise(1.6, 4), T.noise(7, 4, seed=2); fine = T.noise(40, 3, seed=6); tile = lambda h: np.tile(rgb(h), (N, 1)); tail, head_, legs = T.region('tail*'), T.region('head', 'jaw'), T.region('leg*'); thx = T.region('hips') * (1 - legs)
    d = skin(T, '#4c4a2a', '#66562e', '#7d6a40', scale=.020, amp=0, wrinkle=0, feature=0, crack=0, grain=0, mud_height=0, claw=('#2e2014', '#7a5a34'), rough=.34, form=.10); c, h = d['color'], d['height']; w = T.mat == SKIN; d['alpha'] = np.ones(N, np.float32); d['thin'] = np.zeros(N, np.float32)
    # thorax: bronze green with two soft pale bands along the slanted sutures, warmer and paler below
    s = up + .30 * n; own = mix(mix(tile('#7c6840'), tile('#5c5532'), step(-.75, .0, s)), tile('#474b2e'), step(.0, .8, s)); sh = fbm(P * F32([2.2, 2.2, 3.0]) + 4, 3); own = mix(own, tile('#3a5a4c'), step(.05, .5, sh + .25 * up) * .50); own = mix(own, tile('#6e452a'), step(-.05, -.5, sh) * .40)
    q = z - .52 * (y + .30) - .85; band = np.maximum(step(.085, .045, np.abs(q - .36 + .02 * n2)), step(.080, .040, np.abs(q - .02 + .02 * n2))) * step(.15, .24, x) * step(.34, .24, y) * step(-.40, -.28, y); own = mix(own, tile('#9a8850'), band * .62 * thx); own = own * (1 - .42 * step(.018, .003, T.dist('suture')) * step(.34, .26, y) * thx)[:, None]
    # abdomen: dark amber, each ring with a pale front half on the side, a bronze sheen on top and a dark rear edge
    i = np.clip(np.searchsorted(-np.array(SEG), -z) - 1, 0, 9); a0, a1 = np.array(SEG)[i], np.array(SEG)[i + 1]; f = np.clip((a0 - z) / (a0 - a1), 0, 1); side = step(.75, .25, up) * step(-.75, -.2, up)
    ab = mix(mix(tile('#77522c'), tile('#5f3d20'), step(-.6, .2, s)), tile('#4b3f24'), step(.2, .95, s)); ab = mix(ab, tile('#9a7440'), step(.62, .30, f + .10 * n2) * step(.03, .12, f) * side * .62); ab = mix(ab, tile('#3f5646'), step(.0, .5, sh + .3 * up) * step(.2, .8, up) * .40); ab = mix(ab, tile('#301f12'), np.maximum(step(.86, .97, f), step(.045, .0, f)) * .75); own = mix(own, ab, tail)
    # head: ochre face, huge rust-brown eyes with a paler lower half and soft dark spots that seem to look at you
    fc = mix(tile('#77633a'), tile('#4c4227'), step(.02, .14, y + .03 * n2)); own = mix(own, fc, head_); ed = T.dist('eye', False); eye = step(.007, .001, ed) * head_ * step(.045, .07, x)
    ec = mix(tile('#6b4326'), tile('#432413'), step(-.10, .20, y + .03 * n2)); ec = mix(ec, tile('#5c3018'), step(.1, .5, sh) * .4); o = F32([.190, .085, 1.775]); r = unit(P * F32([1, 1, 1]) * F32([1, 1, 1]) - o * F32([1, 1, 1])); r[:, 0] = np.where(P[:, 0] < 0, -r[:, 0], r[:, 0])
    for a, k in ((V3(.80, .10, .60), .75), (V3(.45, .62, .64), .35), (V3(.55, -.55, .62), .35)): ec = mix(ec, tile('#24100a'), step(.955, .997, r @ F32(unit(a))) * k)
    own = mix(own, ec, eye); own = mix(own, tile('#33261a'), step(.030, .012, ed) * (1 - eye) * head_ * .55); fa, fe, _ = T.cells(.011, .55); h += eye * .0005 * step(0, .35, fe); c1, c2 = T.c1, T.c2
    lg = mix(tile('#523820'), tile('#33251a'), step(.35, .9, T.region('leg1b', 'leg2b', 'leg3b', 'leg1c', 'leg2c', 'leg3c'))); own = mix(own, lg, legs); own = own * (1 + .16 * n + .15 * n2 + .10 * fine - .25 * np.clip(-c1, 0, 1) - .20 * np.clip(-c2, 0, 1) + .16 * np.clip(c1, 0, 1) * (1 - eye))[:, None]
    c[w] = own[w]; rg = .43 + .10 * n2 + .08 * fine; d['rough'][w] = mix(mix(rg, .46, legs), .13, eye)[w]; pit = step(.62, .95, T.cells(.030, .9)[0]) * (1 - eye) * (1 - legs); h -= pit * .0003; h += .0006 * fine * (1 - eye); d['thin'][w] = (.12 * tail)[w]
    m = T.mat == CLAW; a = T.aux[m, 0]; c[m] = mix(np.tile(rgb('#4a3018'), (m.sum(), 1)), rgb('#1f150e'), step(.35, 1, a)); h[m] = 0; d['rough'][m] = .32          # mandibles, claws, hairs: smooth dark horn
    for k in (WF, WH): paint_wing(T, d, k)
    return d

# ---------------------------------------------------------------- clips
def clips(A):
    tail = [f'tail{i}' for i in range(1, 6)]
    def flap(p, t, beats, amp=42., mean=7.):
        """Fore and hind pair half a beat apart. The wing turns about its own span at each reversal, the tip lags behind."""
        for n, ph, k in (('wing_f', 0., 1.), ('wing_h', .5, .94)):
            a = 2 * math.pi * (beats * t + ph); z = mean + amp * k * math.cos(a); tw = 24 * math.tanh(1.8 * math.sin(a + .35)) - 4; p.both(n, 0, 7 * math.cos(a), z); p.both(n, tw); p.both(n + '2', 7 * math.sin(a), 0, 9 * math.sin(a))
    def legs(p, t, tuck=0., k=2):
        for i in (1, 2, 3):
            for sd, m in (('_l', 1), ('_r', -1)): v = wave(t, .13 * i + (.2 if m < 0 else 0), k); p.rot(f'leg{i}a{sd}', -8 * tuck + 1.6 * v, 0, m * (-7 * tuck + 1.2 * v)); p.rot(f'leg{i}b{sd}', -10 * tuck + 2 * v)
    def body(p, t, beats, k=1):
        p.move('hips', 0, .035 * wave(t, 0, k) - .012 * wave(t, .1, 2 * beats), 0); p.rot('hips', -3 + 1.2 * wave(t, .2, k)); p.rot('head', 3 - 1.2 * wave(t, .2, k), 0, 0)
        for i, b in enumerate(tail): p.rot(b, (.9 + .25 * i) * wave(t, .25 + .07 * i, k) - .6, .5 * wave(t, .1 * i, k))
    def fly(p, t): flap(p, t, 9); body(p, t, 9); legs(p, t, 1.)
    def glide(p, t):
        for n, ph in (('wing_f', 0.), ('wing_h', .3)): p.both(n, .8 * wave(t, ph, 6), 0, 9 - 2 * (n == 'wing_h') + .9 * wave(t, ph, 5)); p.both(n + '2', .8 * wave(t, ph + .2, 7), 0, 2 + 1.3 * wave(t, ph + .15, 5))
        body(p, t, 0); legs(p, t, 1., 1)
    def idle(p, t):
        """Sitting: wings spread flat, legs down, the abdomen pumps, the head turns in quick jerks."""
        q = wave(t, 0, 6); look = 26 * (pulse(t, .10, .125, .27, .295) - pulse(t, .42, .45, .58, .61)) + 12 * pulse(t, .74, .76, .86, .88); nod = 14 * pulse(t, .60, .62, .70, .73); p.rot('head', nod * .5, look, .45 * look); p.move('hips', 0, .006 * q, 0); p.scale('tail1', 1 + .012 * q, 1 + .030 * q, 1 - .012 * q)
        for i, b in enumerate(tail): p.rot(b, -1.4 + .8 * q + .5 * wave(t, .1 * i))
        dip = pulse(t, .30, .33, .36, .42)
        for n, z in (('wing_f', -4), ('wing_h', -2)): p.both(n, 2 * dip, 0, z - 9 * dip + .4 * wave(t, .2, 5)); p.both(n + '2', 0, 0, -1.5 - 3 * dip)
        for i, (x, zz, k) in enumerate(((16, 12, 10), (24, 8, 20), (34, 4, 26)), 1): p.both(f'leg{i}a', x * .55, 0, zz); p.both(f'leg{i}b', k, 0, -4); p.both(f'leg{i}c', -k * .8)
        p.rot('jaw', 6 * pulse(t, .62, .64, .66, .69)); p.both('mand', 0, 8 * pulse(t, .62, .64, .66, .69))
    def call(p, t):
        """Snaps at prey in flight: the legs open, the mandibles gape once and close."""
        flap(p, t, 21); body(p, t, 21, 2); g = pulse(t, .22, .42, .58, .70); legs(p, t, 1 - 2.2 * g, 2); p.move('hips', 0, .05 * g, .20 * pulse(t, .35, .55, .65, .95)); p.rot('head', -12 * g); p.rot('jaw', 34 * g); p.both('mand', 0, 30 * g)
    return dict(fly=(.5, 72, fly), glide=(1.0, 40, glide), idle=(5.0, 90, idle), call=(1.2, 168, call))
