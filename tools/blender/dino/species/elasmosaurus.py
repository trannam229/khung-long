"""Elasmosaurus platyurus, 10.2 m. A marine reptile: tiny flat head with interlocking needle teeth, very long stiff neck, barrel body, four hydrofoil flippers.
Origin = point of the WATER LINE above the middle of the body (y = 0 is the surface, about 85 % of the body lies below it)."""
from lib import *
import mount_sea as ms
from mount_sea import JAW, JAW_SHUT, OPEN

META = dict(length=10.2, height=1.4, gait='swim', origin='waterline', swimSpeed=1.6, wet=.55, headSize=.55)
VOXEL, VOXEL1, DETAIL = .0048, .010, .16
FACE = ((0, 1.02, 6.66), .36)
HEAD, PITCH, HS = ms.HEAD, ms.PITCH, ms.HS = V3(0, 1.08, 6.40), 5, .80
BODY = [(0, -.52, -3.30, .010, .012, .012), (0, -.51, -2.80, .04, .06, .06), (0, -.50, -2.25, .085, .11, .12), (0, -.48, -1.75, .16, .18, .19), (0, -.46, -1.25, .33, .30, .31, 2.1), (0, -.44, -.65, .60, .43, .43, 2.2), (0, -.42, .0, .73, .50, .50, 2.2), (0, -.40, .55, .69, .48, .49, 2.2), (0, -.37, 1.05, .48, .39, .42, 2.1),
        (0, -.31, 1.50, .28, .285, .31), (0, -.20, 2.05, .195, .215, .23), (0, .03, 2.95, .160, .175, .185), (0, .32, 3.95, .132, .145, .150), (0, .64, 4.95, .108, .118, .124), (0, .93, 5.85, .088, .094, .100), (0, 1.07, 6.30, .070, .068, .074), (0, 1.08, 6.48, .066, .060, .066)]
FF = [(.46, -.62, .92), (.95, -.76, .84), (1.50, -.95, .56), (2.02, -1.12, .10)]        # front flipper: shoulder, elbow region, mid blade, tip
RF = [(.42, -.62, -.92), (.86, -.76, -1.06), (1.34, -.93, -1.36), (1.76, -1.06, -1.82)]
mid_y = lambda z: np.interp(z, [r[2] for r in BODY], [r[1] for r in BODY])

def sculpt(S):
    S.tube('body', BODY, 'body')
    S.tube('epaxial', [(.0, -.40, -2.6, .02), (.05, -.26, -1.6, .09), (.13, -.10, -.7, .15), (.15, -.05, .1, .16), (.12, -.04, .8, .14), (.06, -.04, 1.5, .10), (.03, .0, 2.2, .07), (.01, .10, 3.2, .03)], 'body', .12)
    S.blob('pectoral', (.26, -.66, .78), (.36, .17, .58), 'body', .3, yaw=-14); S.blob('pelvis', (.28, -.70, -.88), (.30, .17, .40), 'body', .2, yaw=14); S.blob('gut', (0, -.66, .05), (.50, .28, .75), 'body', .22)
    S.muscle('neck_side', [(.34, -.42, 1.15), (.15, -.22, 2.0), (.10, .04, 3.0), (.03, .33, 4.2)], .10, 'body', .08, flat=.7, belly=.2, tendon=.12); S.muscle('throat', [(.02, -.42, 1.5), (.03, -.12, 2.7), (.025, .32, 4.2), (.01, .90, 5.9)], .055, 'body', .06, tendon=.15)
    zt = np.linspace(-1.95, -3.36, 18); t = (zt + 1.95) / -1.41; S.plate('fin', [*zip(zt, mid_y(zt) + .27 * np.sin(np.clip(t, 0, 1) * math.pi) ** .8 * (.55 + .45 * t) + .01), *list(zip(zt, mid_y(zt) - .15 * np.sin(np.clip(t, 0, 1) * math.pi) ** .8 - .01))[::-1]], (0, 0, 0), 'body', rim=.011, mid=.028, soft=.18, k=.06)
    for n, q, c in (('front', FF, 1.), ('rear', RF, .88)):
        a, b, m, e = map(np.array, q); S.tube(n, [(*(a - (.10, 0, 0)), .24 * c, .16, .16), (*mix(a, b, .5), .225 * c, .115, .115), (*b, .235 * c, .080, .080), (*mix(b, m, .5), .225 * c, .060, .060), (*m, .185 * c, .045, .045), (*mix(m, e, .55), .125 * c, .033, .033), (*e, .040 * c, .018, .018)], n, .14, cap=(.10, .06))
        d = unit(e - b); s = np.cross((0, 1, 0), d)
        for i, o in enumerate((-.13, -.065, .0, .065, .13)):                                       # finger rays under the skin, scapula-like muscle at the root
            S.line('ray', [p + s * o * k * c * -1 + (0, .05, 0) for p, k in ((mix(a, b, .75), .9), (b, 1.05), (mix(b, m, .6), 1.0), (m, .82), (mix(m, e, .6), .45))], .0075, .026)
        S.muscle(n + '_m', [a + (-.12, .20, .02), mix(a, b, .35) + (0, .08, 0), mix(a, b, .95) + (0, .03, 0)], .15, n, .10, flat=1.2, tendon=.4, belly=.3)
    head(S)
    for i in range(9): z = 1.35 + .30 * i + .03 * math.sin(i * 2.1); r = float(np.interp(z, [b[2] for b in BODY], [b[3] for b in BODY])); y = float(mid_y(z)); S.line('fold', [(r * 1.05 * math.sin(a), y - r * 1.1 * math.cos(a), z + .05 * math.cos(a)) for a in np.linspace(-.3, 1.7, 7)], -.0028, .034)
    for i, z in enumerate(np.linspace(-.62, .72, 7)): S.line('rib', [(.50, -.10, z + .05), (.70, -.34, z), (.68, -.60, z + .02), (.46, -.80, z + .08)], .0055, .05)

def head(S): ms.head(S)                                                                  # one species, one head: that of the player's sea mount

NZ = [1.35, 1.80, 2.30, 2.80, 3.30, 3.80, 4.30, 4.80, 5.30, 5.85]
def rig(K):
    b = K.bone; b('root', None, (0, 0, 0)); b('hips', 'root', (0, -.44, -.35)); b('spine1', 'hips', (0, -.42, .20)); b('spine2', 'spine1', (0, -.40, .80)); b('ribs', 'spine1', (0, -.45, .15)); p = 'spine2'
    for i, z in enumerate(NZ, 1): b(f'neck{i}', p, (0, float(mid_y(z)), z)); p = f'neck{i}'
    b('head', p, HEAD); R = rot(PITCH); b('jaw', 'head', np.array(HEAD) + R @ np.array(JAW) * HS); p = 'hips'
    for i, z in enumerate((-1.25, -1.75, -2.25, -2.75), 1): b(f'tail{i}', p, (0, float(mid_y(z)), z)); p = f'tail{i}'
    for n, q, par in (('front', FF, 'spine2'), ('rear', RF, 'hips')):
        for i in range(3): b(f'{n}{i + 1}_l', par, q[i]); par = f'{n}{i + 1}_l'
        K.chain(n, [f'{n}{i}_l' for i in (1, 2, 3)], q[0], q[3], .09, .5)
    K.chain('body', [f'tail{i}' for i in range(4, 0, -1)] + ['hips', 'spine1', 'spine2'] + [f'neck{i}' for i in range(1, 11)], BODY[0][:3], HEAD, .09, .5); K.chain('head', ['head'], HEAD, (0, 1.04, 7), .022); K.chain('jaw', ['jaw'], K.pos['jaw'], (0, .85, 6.9), .010)
    K.soft('ribs', (.4, -.45, .1), (.7, .6, .9), .6, ['hips', 'spine1', 'spine2'])

TRIS, KEEP_DENSE = (22000, 4400), True
DENSE = [((0, 1.0, 6.65), (.16, .22, .38), .95), ((.080, 1.085, 6.589), (.06, .06, .06), 1), ((1.2, -.85, .6), (1.1, .5, .7), .3), ((1.1, -.85, -1.3), (.9, .5, .7), .3)]
UV = [('tail', [f'tail{i}' for i in range(1, 5)], None), ('trunk', ['hips', 'spine1', 'spine2', 'ribs'], None), ('neck', [f'neck{i}' for i in range(1, 11)], None, 1.15), ('head', ['head'], None, 2.6), ('jaw', ['jaw'], None, 2.2),
      ('front', ['front1_l', 'front2_l', 'front3_l'], (0, 0, -1), 1., FF), ('rear', ['rear1_l', 'rear2_l', 'rear3_l'], (0, 0, -1), 1., RF)]
TEXEL_PUSH, AO = .02, (.08, .8)

def paint(T):
    # the colours of mount_sea.py: grey-green back, pale flank, cream belly, soft saddles across the neck, pale dapples where the back colour ends
    P = T.P; z = P[:, 2]; up = T.up; n, n2 = T.noise(1.5, 4), T.noise(6, 4, seed=2); flip = T.region('front*', 'rear*'); head_ = T.region('head', 'jaw'); tile = lambda h: np.tile(rgb(h), (len(z), 1))
    q = (P - F32(HEAD)) @ F32(rot(PITCH)) / HS; q[:, 0] = np.abs(q[:, 0]); rel = (P[:, 1] - mid_y(z)) / np.interp(z, [r[2] for r in BODY], [r[4] for r in BODY])
    line = mix(mix(rel, (q[:, 1] + .012 + np.interp(q[:, 2], [.15, .69], [0, .034])) * 14, head_) + .16 * n + .05 * n2 + .22 * up, .70 + .45 * up, np.maximum(flip, step(-2.1, -2.5, z))); own = mix(mix(tile('#d3c89f'), tile('#a89560'), step(-.70, -.15, line)), tile('#675a3a'), step(-.05, .65, line))
    bars = step(-.1, .95, np.sin(2 * math.pi * (z * 1.15 + .35 * n)) + .25 * n2) * step(-.35, .30, line) * (1 - .85 * flip) * (1 - .8 * head_); f1, _, i1 = T.cells(.090, 1., 1.3); dap = step(.40, .95, f1 + .25 * n2) * (i1 > .5) * step(-.55, -.2, line) * step(.75, .1, line) * (1 - flip) * (1 - .7 * head_)
    own = mix(own, tile('#cfc08c'), dap * .40) * (1 + .07 * n + .05 * n2)[:, None]
    d = skin(T, own, own, own, bars * .60, '#443b28', scale=.018, amp=.16, wrinkle=.25, feature=0, crack=0, grain=.12, mud_height=0, mouth_color='#a8655e', tooth=('#f1ead8', '#c0a57a'), iris=('#c49a3c', '#4a3410'), pupil=.34, rough=.44, mouth_edge=.007, form=.20); c, h = d['color'], d['height']
    fine = T.noise(32, 4, stretch=(1, 1, .4), seed=6); c[:] = c * (1 + .06 * fine)[:, None]; h += .0004 * fine; scr = step(.70, .86, T.noise(4, 3, ridged=True, stretch=(.6, 1.6, .5), seed=12)) * step(.2, .5, T.noise(2, 3, seed=13)); c[:] = mix(c, rgb('#cfc6a4'), scr * .22 * T.skin)
    c[:] = mix(c, rgb('#bfb184'), step(.10, .6, T.curv(.045)) * flip * .35); w = (1 - T.mouth) * T.skin; c[:] = mix(c, rgb('#433a27'), step(.075, .046, np.linalg.norm((q - F32([.102, .026, .235])) * F32([1, 1, .7]), axis=1)) * head_ * w * .88)
    c[:] = c * (1 - .85 * step(.004, -.002, T.dist('nostril', False)) * T.skin)[:, None]; h *= step(-.003, .010, T.dist('almond', False)); d['thin'] = np.clip(step(.45, .95, T.region('front3', 'rear3')) * .40 + step(-2.55, -2.8, z) * step(.05, .12, np.abs(P[:, 1] - mid_y(z))) * .4, 0, 1) * T.skin; return d

def base(p): p.rot('jaw', JAW_SHUT)
def clips(A):
    neck = [f'neck{i}' for i in range(1, 11)]; tail = [f'tail{i}' for i in range(1, 5)]
    def stroke(p, t, amp=1.):
        """Underwater flight: powerful down-stroke, feathered recovery, blade bends against the water; the hind pair follows a quarter beat later."""
        for n, ph, a in (('front', 0., 30.), ('rear', .28, 23.)):
            u = t - ph + .06 * math.sin(2 * math.pi * (t - ph)); f, v = math.cos(2 * math.pi * u), -math.sin(2 * math.pi * u); p.both(n + '1', 15 * v * amp, 9 * v * amp, (a * f + 5) * amp); p.both(n + '2', 9 * v * amp, 0, -10 * v * amp); p.both(n + '3', 7 * v * amp, 0, -15 * v * amp)
    def swim(p, t):
        base(p); s = wave(t, .10); c = wave(t, .35); p.move('hips', 0, .035 * c, .05 * wave(t, .2)); p.rot('hips', 1.5 * s, 0, .8 * wave(t, .15)); p.scale('ribs', 1 + .015 * c, 1 + .012 * c); stroke(p, t); p.steady([*neck, 'head'], .9)
        for i, b in enumerate(neck): p.rot(b, .35 * wave(t, .2 + .05 * i), .85 * wave(t, .06 * i))
        p.rot('head', 0, -4 * wave(t, .5), 0); p.rot('jaw', .5)
        for i, b in enumerate(tail): p.rot(b, 1.2 * wave(t, .25 + .08 * i), 3.2 * wave(t, .1 + .09 * i))
    def idle(p, t):
        base(p); s = wave(t, .1); look = 1. * (pulse(t, .1, .25, .4, .55) - pulse(t, .55, .7, .8, .95)); p.move('hips', 0, .05 * s, 0); p.rot('hips', 1.2 * wave(t, .3), 0, 1.5 * wave(t, .2)); stroke(p, t * 2, .35); p.steady([*neck, 'head'], .9)
        for b in neck[2:]: p.rot(b, -1.1 + .3 * s, 2.0 * look)
        p.rot('head', 9, 12 * look, 5 * look); p.rot('jaw', .5 + 3 * pulse(t, .42, .46, .5, .56))
        for i, b in enumerate(tail): p.rot(b, 0, 3 * wave(t, .1 + .1 * i))
    def call(p, t):
        """The neck breaks the surface in one stiff sweep, the head tips up and calls, then everything settles back."""
        base(p); up = pulse(t, .02, .34, .72, .99); out = pulse(t, .30, .42, .70, .80); v = math.sin(2 * math.pi * 7 * t) * pulse(t, .38, .46, .62, .70); p.move('hips', 0, .10 * up, 0); p.rot('hips', -7 * up); p.rot('spine2', -5 * up); stroke(p, t * 2, .7)
        w = np.array([4.5, 4.5, 4, 3, 2.2, 1.5, .7, 0, -1.2, -2]); [p.rot(b, -k * up + .12 * v, 1.0 * math.sin(2 * math.pi * t) * up) for b, k in zip(neck, w)]; p.rot('head', 14 * up - 22 * out, 0, 2 * v); p.rot('jaw', .5 + 34 * out + 2 * v)
        for i, b in enumerate(tail): p.rot(b, 2 * up, 3 * wave(t, .1 * i))
    return dict(swim=(3.2, 40, swim), idle=(8.0, 64, idle), call=(3.6, 54, call))
