"""Flying mount: Quetzalcoatlus, a giant azhdarchid. Very long stiff neck, long slim toothless beak, small crest over the eyes, broad wings, fur collar on the shoulders. Tack: mount_gear.glb."""
import _soar as so
from _soar import *
from mount import META, VOXEL, VOXEL1, SHADOW_LOD1, TEXEL_PUSH, AO, DETAIL, MASK, GLOW

AN = Flyer((.31, .46, .78, .88, .56, .36, .17), 2.35, .10, 1.08, .8, 5.)
AN.EYE, AN.JAW = V3(.060, .034, .150), V3(0, -.052, .010); AN.OPEN = 16.
META = dict(META, span=round(2 * AN.P4[0] * AN.k, 1), length=5.6, headSize=1.7); TRIS = (17000, 3000)
CREST = [(.40, .040), (.33, .082), (.24, .124), (.13, .150), (.02, .146), (-.06, .112), (-.10, .066), (-.06, .02), (.10, .01), (.30, .01)]
def head(S, a):
    with S.at(a.HEAD, a.PITCH):
        S.tube('skull', [(0, 0, -.045, .046, .046, .052), (0, .004, .05, .064, .066, .062, 2.2), (0, .006, .16, .066, .076, .060, 2.3, .15), (0, .002, .30, .055, .068, .052, 2.4, .22), (0, -.008, .50, .040, .050, .040, 2.4, .25), (0, -.020, .75, .029, .035, .029, 2.2, .25), (0, -.031, 1.02, .0195, .022, .0185), (0, -.039, 1.26, .0125, .0135, .012), (0, -.043, 1.38, .0085, .009, .0085)], 'head', .05)
        S.plate('crest', smooth(CREST), (0, 0, 0), 'head', rim=.010, mid=.024, soft=.05, k=.045)
        S.blob('brow', (.050, .062, .148), (.012, .008, .044), 'head', .028, yaw=-8); S.blob('cheek', (.052, -.024, .07), (.017, .030, .058), 'head', .04)
        S.blob('fenestra', (.064, .008, .40), (.021, .024, .135), None, .022, 'sub', yaw=-5); S.tube('culmen', [(0, .066, .36, .012), (0, .034, .60, .010), (0, .008, .85, .008), (0, -.018, 1.15, .005)], 'head', .02)
        with S.at(a.JAW, a.OPEN):
            S.tube('jaw', [(0, -.002, -.040, .036, .020, .026), (0, -.007, .06, .056, .021, .037, 2.3), (0, -.015, .24, .047, .018, .035, 2.4), (0, -.020, .50, .033, .015, .027, 2.3), (0, -.029, .80, .0215, .012, .019), (0, -.038, 1.08, .0135, .0100, .0125), (0, -.045, 1.30, .0085, .0082, .0085)], 'jaw', .014)
        S.muscle('adductor', [(.053, .012, .035), (.057, -.038, .055), (.046, -.086, .060)], .021, 'head', .025, tendon=.6)
        S.tube('mouth', [(0, -.067, .07, .034, .020), (0, -.061, .26, .034, .017), (0, -.052, .52, .023, .012), (0, -.050, .85, .013, .008), (0, -.052, 1.05, .006, .005)], None, .005, 'sub')
        with S.at(a.JAW, a.OPEN):
            S.tube('mouth', [(0, .022, .06, .036, .022), (0, .011, .24, .036, .016), (0, .000, .52, .023, .013), (0, -.012, .82, .013, .009), (0, -.026, 1.02, .006, .006)], None, .005, 'sub'); S.tube('tongue', [(0, .003, .07, .018, .010), (0, -.004, .20, .015, .008), (0, -.010, .34, .005, .005)], 'jaw', .008)
        eye(S, a.EYE, .0200, unit(V3(.90, .10, .32)))

globals().update(so.setup(AN, dict(membrane='#8b765a', arm='#2c2825', edge='#3a322b', vein='#5a3020', back='#39332d', flank='#a08a69', belly='#d3c19c', pattern='#241f1b', crest='#96431f', crest2='#4e2414', beak='#a8926f', beak_tip='#38312b', fuzz='#5b4a37', fuzz_tip='#c9b48c'), head, lambda u: 1 + .14 * float(step(.10, .40, u))))
FACE = (AN.s(AN.HEAD) + (0, .05, .55), 1.1)
rig, clips = mt.rig, so.clips
def sculpt(S):
    so.sculpt(S, AN, 1000); a = AN
    hair(S, a, 700, seed=11, length=(.050, .085), width=.0021, zone=lambda P, N: step(a.nz(.18), a.nz(.26), P[:, 2]) * step(a.nz(.48), a.nz(.38), P[:, 2]) * step(.95, .6, N[:, 1]))                # collar in front of the tack
def paint(T):
    a = AN; d, P, q, qj, H, J, tint = so.base_paint(T, a); n = T.noise(7, 4); neck = T.region('neck2', 'neck3', 'neck4', 'throat'); t = P[:, 2]
    tint('#b59f79', neck * step(a.nz(.36), a.nz(.46), t) * .85); bars = step(.35, .75, np.sin(t * 19 + 2.0 * n) * .8 + .2 * n + .25 * T.up); tint('#3a322b', neck * bars * step(a.nz(.38), a.nz(.5), t) * .75)          # sand with charcoal bars
    rust = np.clip(H * step(.62, .30, q[:, 2] + .05 * n) + J * step(.42, .16, qj[:, 2] + .05 * n) * .8 + neck * step(a.nz(.80), a.nz(.93), t + .05 * n), 0, 1); tint('#66301c', rust * .92)
    crest = H * step(.075, .100, q[:, 1] + .008 * n) * step(.42, .34, q[:, 2]); gl = T.noise(26, 4); tint(rgb('#7d3214') * (1 + .35 * gl)[:, None], crest * .9, .4)
    r = np.linalg.norm((q - F32(a.EYE)) / F32([.06, .034, .072]), axis=1) + .3 * n; tint('#2a201b', H * step(1.2, .6, r) * .85); return d
