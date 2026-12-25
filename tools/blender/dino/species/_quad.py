"""Shared parts of the big quadruped herbivores: pillar feet with nails, lidded eye, skeleton, keratin paint, four-legged gaits and clips."""
from lib import *
HORN = 6                                              # material id of thick keratin (horns, spikes, club)
UP = (0, 0, 1)                                        # limb tubes: "up" = front

def horn(S, pts, mat, bone, seg, rings, **kw):
    """S.horn in two resolutions, one per LOD."""
    S.horn(pts, mat, bone, seg=seg, rings=rings, **kw); S.extra[-1]['lod'] = 0; S.horn(pts, mat, bone, seg=max(4, seg // 2), rings=max(3, rings // 3), **kw); S.extra[-1]['lod'] = 1
def foot(S, n, c, d, w, front, back, nails, size, knuckle=1., h=.0, claw=.55):
    """Padded column foot. c wrist / ankle, d ball, w half width, front / back = pad reach from d.z, nails = [degrees outward from straight ahead]."""
    c, d = np.array(c), np.array(d); zc = d[2] + (front - back) * .5; l = (front + back) * .5
    S.tube(n + '_pad', [(c[0], c[1], c[2], w * .56, l * .52), (d[0], mix(d[1], c[1], .5), mix(d[2], c[2], .5), w * .78, l * .72), (d[0], d[1] * .9, zc, w * .98, l * .96, l * .96, 2.3), (d[0], d[1] * .35, zc, w * 1.04, l * 1.03, l * 1.03, 2.4), (d[0], d[1] * .22, zc, w * .96, l * .96, l * .96, 2.4)], n, w * .8, up=UP, cap=(.05, d[1] * .20))
    for a in nails:
        a, z = a if isinstance(a, tuple) else (a, 1.); t = math.radians(a); o = V3(math.sin(t) * w * .92, 0, math.cos(t) * l * .92); p = V3(d[0], 0, zc) + o; u = unit(V3(math.sin(t) * .8, 0, math.cos(t))); s = size * z
        S.blob('toe', p + (0, s * .95, 0) - u * s * .55, (s * .85, s * 1.0, s * .85), n, s * .8, yaw=a)
        horn(S, [(*(p - u * s * .45 + (0, s * 1.05, 0)), s * .84, s * .34, s * .42), (*(p + u * s * .30 + (0, s * .86, 0)), s * .90, s * .36, s * .55), (*(p + u * s * (.30 + claw * .7) + (0, s * .46, 0)), s * .82, s * .30, s * .42), (*(p + u * s * (.34 + claw) + (0, s * .16, 0)), s * .60, s * .14, s * .14), (*(p + u * s * (.34 + claw) + (0, s * .08, 0)), .002, .002, .002)], CLAW, n + 't_l', 8, 6, up=unit(u + (0, 1, 0)), boost=.8)

def eye(S, E, e, L, brow=1., open_=(.34, .30), tilt=-8):
    """Eyeball under a modelled pair of lids: a clean ring of skin with a thick lip and one crease, so the opening never shows the voxel mesh. open_ = upper / lower half opening (rad)."""
    E = V3(*E); L = unit(V3(*L)); yaw = math.degrees(math.atan2(L[0], L[2])); k = e / .056
    S.blob('orbit', E + L * e, (e * 1.45, e * 1.3, e * .55), None, e * .9, 'sub', yaw=yaw); S.blob('lids', E, e * 1.02, 'head', e * .55)
    if brow: S.blob('brow', E + V3(-.012, .066, .012) * k, V3(.050, .022, .090) * k * brow, 'head', .035 * k, yaw=yaw - 90, roll=6)
    S.blob('almond', E + L * e * 1.15, (e * .98, e * .62, e * .75), None, .006 * k, 'sub', yaw=yaw, roll=-6); S.blob('almond', E, e * 1.015, None, .003 * k, 'sub'); S.ball(E, e, L, 'head', bulge=.05)
    R, o, sc = S.frames[-1]; c = S.pt(E); d = unit(R @ L); x = unit(np.cross((0, 1, 0), d)); y = np.cross(d, x); q = math.radians(tilt)
    for lod, seg, rows in ((0, 24, [(0, 1.055), (.05, 1.15), (.22, 1.215), (.38, 1.165), (.55, 1.20), (.78, 1.14), (1, .98)]), (1, 10, [(0, 1.07), (.25, 1.20), (1, .98)])):
        V, uv, aux = [], [], []
        for t, r in rows:
            for a in np.linspace(0, 2 * math.pi, seg + 1):
                u, v = math.cos(a), math.sin(a); p = mix(V3(.86 * u, (open_[0] if v > 0 else open_[1]) * np.sign(v) * abs(v) ** 1.15, 0), V3(1.22 * u, 1.16 * v, 0), t); u, v = p[0] * math.cos(q) - p[1] * math.sin(q), p[0] * math.sin(q) + p[1] * math.cos(q)
                g = math.hypot(u, v) + 1e-9; V.append(c + (d * math.cos(g) + (x * u + y * v) / g * math.sin(g)) * r * e * sc); uv.append((u * e * sc, v * e * sc)); aux.append((t, a / 2 / math.pi))
        n = seg + 1; S._piece(V, [f for i in range(len(rows) - 1) for j in range(seg) for b in [i * n + j] for f in ((b, b + n + 1, b + 1), (b, b + n, b + n + 1))], uv, aux, SKIN, 'head', 1.6); S.extra[-1]['lod'] = lod
def lids(T, d, e, dark=.5):
    """Paint the lid rings (after everything else): dark wet lip, fine concentric wrinkles."""
    m = (T.mat == SKIN) & (T.M['eid'][T.tri] >= 0); a, b = T.aux[m, 0], T.aux[m, 1]; w = fbm(T.P[m] * .55 / e, 3); r = np.sin((a + .05 * w) * 46) * step(.02, .15, a) * step(1, .8, a)
    c = d['color'][m]; c = c * (mix(dark, .95, step(.05, .9, a + .15 * w)) * (1 + .22 * r + .3 * w))[:, None]; d['color'][m] = mix(c, rgb('#17100d'), step(.09, .02, a) * .9); d['rough'][m] = mix(.62, .22, step(.10, .02, a)); d['height'][m] = .018 * e * r + .02 * e * w
def lipline(T, d, w, amount=.75):
    """Dark seam where the closed lips meet."""
    k = step(w, w * .15, T.dist('mouth', False)) * T.skin * (1 - T.mouth) * amount; d['color'][:] = mix(d['color'], d['color'] * .22, k)

def rig_quad(K, hips, spine, neck, head, jaw, tail, tail_tip, F, H, tips, ribs, throat=None, soft=.10, blend=.5, limb_blend=.30, head_soft=None):
    """hips / spine / neck / tail: joint positions (y, z). F, H: shoulder, elbow, wrist, ball | hip, knee, ankle, ball; tips = front of the fore / hind foot."""
    b = K.bone; b('root', None, (0, 0, 0)); b('hips', 'root', (0, *hips)); p = 'hips'; names = lambda n, q: [f'{n}{i}' for i in range(1, len(q) + 1)]
    for n, q in zip(names('spine', spine), spine): b(n, p, (0, *q)); p = n
    chest = p
    if ribs: b('ribs', f'spine{len(spine) - 1}', ribs[0])
    for n, q in zip(names('neck', neck), neck): b(n, p, (0, *q)); p = n
    b('head', p, head); b('jaw', 'head', jaw[0]); p = 'hips'
    for n, q in zip(names('tail', tail), tail): b(n, p, (0, *q)); p = n
    for n, J, par, tip in (('arm', F, chest, tips[0]), ('leg', H, 'hips', tips[1])):
        for i, q in zip('123t', J): b(f'{n}{i}_l', par, q); par = f'{n}{i}_l'
        K.chain(n, [f'{n}{i}_l' for i in '123t'], J[0], tip, soft, limb_blend)
    K.chain('body', names('tail', tail)[::-1] + ['hips'] + names('spine', spine) + names('neck', neck), tail_tip, head, soft, blend)
    K.chain('head', ['head'], head, V3(*head) + (0, 0, 1), head_soft or soft * .6); K.chain('jaw', ['jaw'], jaw[0], jaw[1], (head_soft or soft * .6) * .5)
    if ribs: K.soft('ribs', ribs[0], ribs[1], .75, names('spine', spine))
    if throat: b('throat', throat[0], throat[1]); K.soft('throat', throat[1], throat[2], .7, names('neck', neck))
def quad_uv(nt, ns, nn, F, H, throat=False, head=1.5):
    r = lambda n, k: [f'{n}{i}' for i in range(1, k + 1)]
    return [('tail', r('tail', nt), None), ('trunk', ['hips', 'ribs'] + r('spine', ns), None), ('neck', r('neck', nn) + ['throat'] * throat, None), ('head', ['head'], None, head), ('jaw', ['jaw'], None, head),
            ('leg', [f'leg{i}_l' for i in '123t'], (-1, 0, 0), 1., list(H)), ('arm', [f'arm{i}_l' for i in '123t'], (-1, 0, 0), 1., list(F))]

def local(T, o, pitch, scale): return (T.P - F32(o)) @ F32(rot(pitch)) / scale      # texel positions in the skull frame
def keratin(T, d, m, base, tip, dark='#1d1712', blend=(.25, .95), rings=22, polish=.34, wear=1., ring=.05):
    """Horn sheath: long fibres, growth rings near the root, chipped worn tip."""
    a, b = T.aux[m, 0], T.aux[m, 1]; g = np.stack([np.cos(b * 2 * math.pi), np.sin(b * 2 * math.pi)], 1); P = T.P[m]; fib = fbm(np.c_[g * 9, a * 2.2], 4); lines = fbm(np.c_[g * 26, a * 3], 3); blot = fbm(P * 7, 4)
    r = np.sin((a + .012 * fib) * rings * 2 * math.pi + 2 * fib) * step(.75, .05, a); root = step(.16, .0, a + .06 * fib); chip = step(.30, .55, fbm(P * 22, 3) + .25 * step(.6, 1, a)) * wear
    c = mix(np.tile(rgb(base), (len(a), 1)), rgb(tip), step(*blend, a + .18 * blot)); c = c * (1 + .45 * fib + .30 * lines + ring * r + .25 * blot)[:, None]; c = mix(c, rgb(dark), np.clip(root * .7 + .5 * step(.15, .5, -lines - .3 * fib), 0, 1) * .75); c = mix(c, rgb('#c9b592'), chip * .35)
    d['color'][m] = np.clip(c, 0, 1); d['rough'][m] = np.clip(polish + .22 * root + .16 * np.abs(lines) + .15 * chip - .08 * step(.5, 1, a), .12, 1); d['height'][m] = .0035 * lines + .0035 * fib + .022 * ring * r - .004 * chip

# ---------------------------------------------------------------- clips
def quad_gait(A, T, duty, L, lift, phases, spine, neck, tail, base, bob=.02, sway=.05, roll=2., yaw=3., nod=2., drop=.05, bound=0., rock=0., rock_at=.68, tail_yaw=12, tail_up=0, tail_lag=.06, narrow=.05, scap=.05, jaw=0., low=0., per_leg={}, **ff):
    """Walk, trot or gallop. phases = touch-down phase per leg. bob at twice the stride frequency; bound (m) and rock (deg) once per stride: the gallop. low = head carried lower (deg)."""
    ph = phases['leg_l']; f_ = {**dict(heel=(-5, 20), roll=14, fold=42, tuck=.04), **ff}
    def fn(p, t):
        base(p); m = t - ph - duty / 2; c1, c2 = math.cos(2 * math.pi * m), math.cos(4 * math.pi * m); k = 2 * math.pi * (t - rock_at); g = rock * math.cos(k); y = -yaw * math.cos(2 * math.pi * (t - ph - .02))
        p.move('hips', sway * c1, bob * c2 - drop + bound * math.cos(2 * math.pi * (t - .97)) + math.sin(math.radians(g)) * A.half, .015 * L * math.sin(4 * math.pi * m)); p.rot('hips', g + .5 * math.sin(4 * math.pi * m), y, roll * c1); p.spread(spine, -.35 * g, -1.7 * y, -1.6 * roll * c1)
        if 'ribs' in p.K.names: q = math.sin(4 * math.pi * m) if not rock else -math.cos(k); p.scale('ribs', 1 + .016 * q, 1 + .012 * q, 1); p.move('ribs', 0, -.45 * bound * math.cos(2 * math.pi * (t - 1.07)))
        p.steady([*neck, 'head'], .75); h = nod * math.cos(4 * math.pi * (m - .12)) + (.9 * rock * math.cos(k - .9) if rock else 0); p.spread(neck, low + h, 1.4 * nod * math.sin(2 * math.pi * (m - .1)) * .6); p.rot('head', -h * .55 - low * .4, 0, .5 * nod * c1)
        p.rot('jaw', jaw + jaw * .5 * math.cos(k)); n = len(tail)
        for i, b in enumerate(tail): w = (.6 + .8 * i / n) / n; p.rot(b, tail_up * w - .4 * g / n + (1.2 * bob * 40 * math.sin(4 * math.pi * (m - .05 * i)) + rock * 1.1 * math.cos(k - .5 - .35 * i)) * w, (-y if i == 0 else 0) + tail_yaw * w * math.cos(2 * math.pi * (t - ph - .16 - tail_lag * i)), -roll * c1 / n)
        for l, a in phases.items():
            o = {**f_, **per_leg.get(l[:-2], {})}; q = (t - a) % 1; f = footfall(t - a, L, duty, o.pop('lift', lift), A.legs[l], **{x: v for x, v in o.items() if x != 'narrow'}); f['dx'] = f.get('dx', 0) - o.get('narrow', narrow) * np.sign(A.legs[l].ball[0])
            s = scap * L * (.5 - q / duty if q < duty else -.5 + float(step(0, 1, (q - duty) / (1 - duty)))); p.move(l[:3] + '1' + l[3:], 0, .25 * abs(s) * (0 if q < duty else 1), s if l[:3] == 'arm' else .4 * s); plant(p, A.legs[l], **f)
    return fn, round(L / duty / T, 3)
def quad_clips(A, F, H, tips, spine, neck, tail, base, walk, run, idle=dict(), call=None, idle_t=8., call_t=2.8, run_t=None):
    n = lambda s, k: [f'{s}{i}' for i in range(1, k + 1)]; spine, neck, tail = n('spine', spine), n('neck', neck), n('tail', tail); body = dict(spine=spine, neck=neck, tail=tail, base=base); A.half = (F[0][2] - H[0][2]) * .5
    A.leg('leg', ['leg1', 'leg2', 'leg3'], ['legt'], H[3], tips[1]); A.leg('arm', ['arm1', 'arm2', 'arm3'], ['armt'], F[3], tips[0]); i_ = {**dict(sway=.04, breath=.022, look=14, graze=0, tail=14, flick=0), **idle}
    def idle_fn(p, t):
        base(p); s = wave(t, .1); b = wave(t, 0, 3); p.move('hips', i_['sway'] * s, -.02 + .006 * b, .3 * i_['sway'] * wave(t, .35)); p.rot('hips', .3 * b, .8 * wave(t, .2), 1.1 * s); p.spread(spine, 0, 0, -1. * s); p.scale('ribs', 1 + i_['breath'] * b, 1 + .7 * i_['breath'] * b, 1)
        p.steady([*neck, 'head'], .8); look = i_['look'] * (pulse(t, .06, .16, .30, .42) - .8 * pulse(t, .52, .62, .74, .86)); down = i_['graze'] * pulse(t, .40, .52, .84, .97); p.spread(neck, down + 1.2 * wave(t, .1, 2), look, 0); p.rot('head', -.25 * down + .8 * wave(t, .2, 2), look * .45, look * .15)
        chew = pulse(t, .10, .14, .34, .40) + pulse(t, .56, .6, .84, .90); p.rot('jaw', chew * (3.2 + 3.2 * math.sin(2 * math.pi * 12 * t)), chew * 1.6 * math.cos(2 * math.pi * 12 * t)); m = len(tail)
        for i, x in enumerate(tail): w = (.5 + i / m) / m; p.rot(x, 2.5 * w * wave(t, .1 + .05 * i, 2), i_['tail'] * w * (wave(t, .07 * i) + .55 * wave(t, .09 * i + .3, 3) * pulse(t, .1, .25, .7, .95)))
        A.stand(p)
    a, A.meta['walkSpeed'] = quad_gait(A, **{**body, **walk}); b, A.meta['runSpeed'] = quad_gait(A, **{**body, **run})
    return dict(idle=(idle_t, int(idle_t * 11), idle_fn), walk=(walk['T'], 28, a), run=(run['T'], 24, b), call=(call_t, int(call_t * 17), lambda p, t: call(p, t, spine, neck, tail)))
