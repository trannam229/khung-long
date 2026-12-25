"""Mechanical test of every toolkit feature on a crude quadruped with plates, horn, membrane."""
from lib import *
META = dict(length=2.6, gait='quad'); VOXEL, VOXEL1 = .012, .02; TRIS = (8000, 2500); DETAIL = .1
F, H = dict(a=(.22, .95, .7), b=(.24, .60, .58), c=(.22, .22, .66), d=(.22, .06, .70)), dict(a=(.2, 1.0, -.4), b=(.24, .62, -.22), c=(.22, .25, -.42), d=(.22, .06, -.36))
def sculpt(S):
    S.tube('body', [(0, 1.0, -1.6, .03), (0, 1.0, -.9, .12, .14), (0, 1.0, -.3, .25, .30), (0, .98, .4, .28, .32), (0, 1.1, .9, .14, .16), (0, 1.3, 1.2, .09, .1)], 'body')
    S.tube('head', [(0, 1.32, 1.2, .1, .1), (0, 1.3, 1.5, .06, .06)], 'head', .05)
    for q, n in ((F, 'arm'), (H, 'leg')): S.tube(n, [(*q['a'], .11, .15), (*q['b'], .07, .08), (*q['c'], .05, .05), (*q['d'], .06, .07), (q['d'][0], .04, q['d'][2] + .1, .05, .04)], n, .06, up=(0, 0, 1))
    for z in (-.4, -.1, .2): S.plate('plate', [(-.12, -.05), (.12, -.05), (.04, .25), (-.03, .27)], (.05, 1.33, z), 'body', rim=.006, mid=.02, soft=.08, k=.02, roll=-10)
    S.horn([(.05, 1.4, 1.3, .025), (.07, 1.5, 1.36, .015), (.08, 1.6, 1.38, .002)], CLAW, 'head'); S.ball((.085, 1.34, 1.33), .02, (.9, .1, .4), 'head')
    G = [[(.25 + .25 * i, 1.05 + .02 * math.sin(j), .5 - .12 * j * (1 - i * .15)) for j in range(6)] for i in range(5)]
    S.sheet(G, lambda u, v: {'spine': 1 - u, 'wing_l': u}, mask=None)
def rig(K):
    K.bone('root', None, (0, 0, 0)); K.bone('hips', 'root', (0, 1, -.4)); K.bone('spine', 'hips', (0, 1, .3)); K.bone('neck1', 'spine', (0, 1.1, .85)); K.bone('head', 'neck1', (0, 1.3, 1.2)); K.bone('tail1', 'hips', (0, 1, -.7)); K.bone('wing_l', 'spine', (.25, 1.05, .3)); K.bone('POV', 'spine', (0, 1.9, .2))
    for q, n, p in ((F, 'arm', 'spine'), (H, 'leg', 'hips')): K.bone(n + '1_l', p, q['a']); K.bone(n + '2_l', n + '1_l', q['b']); K.bone(n + '3_l', n + '2_l', q['c']); K.bone(n + 't_l', n + '3_l', q['d']); K.chain(n, [n + x + '_l' for x in '123t'], q['a'], (q['d'][0], .04, q['d'][2] + .1), .04)
    K.chain('body', ['tail1', 'hips', 'spine', 'neck1'], (0, 1, -1.6), (0, 1.3, 1.2), .05); K.chain('head', ['head'], (0, 1.3, 1.2), (0, 1.3, 1.5), .04)
UV = [('body', ['tail1', 'hips', 'spine', 'neck1'], None), ('head', ['head'], None), ('arm', ['arm1_l', 'arm2_l', 'arm3_l', 'armt_l'], (-1, 0, 0), 1, list(F.values())), ('leg', ['leg1_l', 'leg2_l', 'leg3_l', 'legt_l'], (-1, 0, 0), 1, list(H.values()))]
def paint(T):
    d = skin(T, '#33402c', '#5d6a40', '#b0a878', scale=.012, mud_height=.15); m = T.mat == MEMBRANE; d['color'][m] = rgb('#a86a58') * (.8 + .4 * T.noise(8, 4)[m])[:, None]; d['rough'][m] = .5; return d
def clips(A):
    A.leg('arm', ['arm1', 'arm2', 'arm3'], ['armt'], F['d'], (.22, .03, .80)); A.leg('leg', ['leg1', 'leg2', 'leg3'], ['legt'], H['d'], (.22, .03, -.26))
    walk, A.meta['walkSpeed'] = gait(A, 1.0, .65, .5, .1, dict(leg_l=0, leg_r=.5, arm_l=.25, arm_r=.75), ['spine'], ['neck1'], ['tail1'], lambda p: None, per_leg=dict(arm=dict(lift=.08)), bob=.01, sway=.02, drop=.04)
    def idle(p, t): p.both('wing', 0, 0, 30 * wave(t)); A.stand(p)
    return dict(walk=(1.0, 16, walk), idle=(2., 16, idle), call=(1., 8, idle))
