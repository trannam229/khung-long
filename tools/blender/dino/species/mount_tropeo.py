"""Flying mount: Tropeognathus, an ornithocheirid sea flyer. Long toothed jaws with a rounded keel on the tip of snout and lower jaw, no head crest, long narrow wings. Tack: mount_gear.glb."""
import _soar as so
from _soar import *
from mount import META, VOXEL, VOXEL1, SHADOW_LOD1, TEXEL_PUSH, AO, DETAIL, MASK, GLOW

AN = Flyer((.30, .43, .50, .75, .60, .40, .19), 1.30, .03, 1., .55, -2.)
AN.EYE = V3(.047, .028, .085)
META = dict(META, span=round(2 * AN.P4[0] * AN.k, 1), headSize=1.05); TRIS = (17000, 3000)
KEEL = [(.36, .026), (.42, .046), (.49, .072), (.56, .084), (.63, .078), (.690, .054), (.730, .016), (.735, -.02), (.55, -.030), (.36, -.010)]
CHIN = [(.33, -.006), (.39, -.028), (.46, -.052), (.53, -.066), (.60, -.060), (.66, -.036), (.695, -.006), (.68, .006), (.50, .008), (.33, .008)]
top = lambda z: np.interp(z, [.0, .10, .2, .36, .5, .72], [.056, .056, .046, .030, .022, .018])
def head(S, a):
    with S.at(a.HEAD, a.PITCH):
        S.tube('skull', [(0, 0, -.035, .036, .040, .046), (0, .002, .03, .049, .054, .050, 2.2), (0, .002, .10, .050, .056, .046, 2.3, .15), (0, 0, .19, .042, .046, .040, 2.4, .2), (0, -.004, .32, .031, .032, .031, 2.4, .2), (0, -.008, .46, .0255, .026, .025, 2.3), (0, -.010, .60, .0255, .025, .024, 2.3), (0, -.012, .70, .021, .021, .020), (0, -.013, .738, .012, .014, .013)], 'head', .045)
        S.plate('keel', smooth(KEEL), (0, 0, 0), 'head', rim=.0085, mid=.018, soft=.045, k=.030)
        S.tube('knob', [(0, .040, .02, .018, .014), (0, .052, -.04, .016, .013), (0, .056, -.085, .011, .010)], 'head', .03)            # short blunt spur at the back of the skull
        S.blob('brow', (.038, .047, .085), (.011, .007, .034), 'head', .024, yaw=-8); S.blob('cheek', (.040, -.020, .045), (.014, .024, .045), 'head', .03)
        S.blob('fenestra', (.050, .006, .225), (.017, .018, .070), None, .018, 'sub', yaw=-6); S.blob('nostril', (.036, .010, .335), (.010, .007, .028), None, .010, 'sub', yaw=-4)
        with S.at(a.JAW, a.OPEN):
            S.tube('jaw', [(0, -.002, -.030, .027, .016, .020), (0, -.008, .04, .043, .017, .030, 2.3), (0, -.015, .16, .037, .015, .028, 2.4), (0, -.017, .32, .026, .013, .023, 2.3), (0, -.018, .48, .0225, .013, .020), (0, -.020, .62, .0205, .012, .018), (0, -.020, .692, .010, .009, .011)], 'jaw', .012)
            S.plate('chin', smooth([(z, y - .024) for z, y in CHIN]), (0, 0, 0), 'jaw', rim=.0075, mid=.015, soft=.04, k=.026)
        S.muscle('adductor', [(.041, .010, .02), (.044, -.030, .035), (.036, -.068, .040)], .017, 'head', .02, tendon=.6)
        S.tube('mouth', [(0, -.050, .045, .026, .016), (0, -.045, .16, .027, .014), (0, -.037, .32, .019, .010), (0, -.034, .52, .015, .008), (0, -.034, .66, .010, .005)], None, .004, 'sub')
        with S.at(a.JAW, a.OPEN):
            S.tube('mouth', [(0, .016, .035, .028, .018), (0, .005, .16, .028, .013), (0, -.001, .32, .018, .011), (0, -.004, .50, .013, .009), (0, -.007, .62, .010, .005)], None, .004, 'sub')
            S.tube('tongue', [(0, .000, .05, .014, .008), (0, -.007, .14, .012, .007), (0, -.010, .22, .004, .004)], 'jaw', .006)
        # conical fangs, longest near the tip, upper and lower ones side by side when shut
        half = lambda z: float(np.interp(z, [.1, .32, .46, .60, .70, .735], [.046, .029, .0235, .0235, .0185, .009]))
        for i, z in enumerate(np.linspace(.722, .20, 14)):
            l = float(np.interp(i, [0, 2, 5, 13], [.030, .044, .030, .014])); x = half(z); r = .0022 + .075 * l; y = float(np.interp(z, [.2, .46, .73], [-.032, -.029, -.024]))
            S.horn([(x * .86, y + .006, z, r), (x + .006, y - l * .5, z + .006, r * .78), (x + .005, y - l, z + .004, .0008)], TOOTH, 'head', seg=6, rings=5)
        with S.at(a.JAW, a.OPEN):
            for i, z in enumerate(np.linspace(.682, .18, 13)):
                l = float(np.interp(i, [0, 2, 5, 12], [.028, .040, .026, .012])); x = float(np.interp(z, [.04, .16, .32, .48, .62, .69], [.043, .037, .026, .0225, .0205, .010])); r = .0022 + .075 * l
                S.horn([(x * .84, -.012, z, r), (x + .005, -.006 + l * .5, z + .006, r * .78), (x + .003, -.006 + l, z + .004, .0008)], TOOTH, 'jaw', seg=6, rings=5)
        eye(S, a.EYE, .0170, unit(V3(.90, .12, .32)))

globals().update(so.setup(AN, dict(membrane='#565b5e', arm='#1f2428', edge='#33393e', vein='#3a2a2c', back='#2b3238', flank='#6d7478', belly='#d8d4c8', pattern='#171c20', crest='#38424a', crest2='#20272c', beak='#857a66', beak_tip='#5c5447', fuzz='#2d343a', fuzz_tip='#7d868b'), head, lambda u: 1 - .36 * float(step(.06, .34, u))))
FACE = (AN.s(AN.HEAD) + (0, .02, .45), .85)
sculpt, rig, clips = lambda S: so.sculpt(S, AN), mt.rig, so.clips
def paint(T):
    a = AN; d, P, q, qj, H, J, tint = so.base_paint(T, a); n = T.noise(9, 4)
    neck = T.region('neck1', 'neck2', 'neck3', 'neck4', 'throat')
    pale = np.clip(neck + H * step(.10, -.02, q[:, 2]), 0, 1) * step(a.nz(.30), a.nz(.44), P[:, 2] + .05 * n - .05 * T.up); tint('#b5ad9a', pale * .93)
    cap = H * step(-.03, .03, q[:, 1] + .010 * n) * step(.36, .22, q[:, 2]); tint('#252c32', cap * .9)                                 # dark cap over the eyes, like a tern
    k1 = H * step(.0, .016, q[:, 1] - top(q[:, 2]) + .006 * n) * step(.34, .40, q[:, 2]); k2 = J * step(-.036, -.050, qj[:, 1] + .005 * n) * step(.32, .38, qj[:, 2]); k = np.clip(k1 + k2, 0, 1)
    gl = T.noise(38, 4); rim = np.clip(step(.055, .10, q[:, 1]) * k1 + step(-.066, -.090, qj[:, 1]) * k2, 0, 1); col = mix(np.tile(rgb('#a84a14'), (len(P), 1)), rgb('#6d2409'), np.clip(rim * .7 + step(.15, .6, gl) * .4, 0, 1)); tint(col * (1 + .25 * gl)[:, None], k * .95, .35); d['rough'][:] = mix(d['rough'], .48, k * T.skin)
    m = T.mat == FUZZ; w = m * step(a.nz(.28), a.nz(.40), P[:, 2]); d['color'][:] = mix(d['color'], rgb('#a59d8b'), w * .85); return d
