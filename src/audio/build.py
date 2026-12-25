# Builds public/audio from earshot renders (new takes of public-domain recordings).
#   python3 src/audio/stems.py 1 && earshot make --spec assets-src/work/audio/spec0.json -o assets-src/work/audio/stems
#   ~/.local/share/uv/tools/earshot/bin/python3 src/audio/build.py [name ...]
# Loops are mixed on a circular buffer and written with PAD seconds of themselves on both sides, so codec padding
# never reaches the loop points (src/audio/index.js loops PAD .. PAD + length).
import json, os, subprocess, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve, resample

SR, PAD = 48000, 0.25
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
WORK, OUT = ROOT + '/assets-src/work/audio', ROOT + '/public/audio'
os.makedirs(WORK + '/wav', exist_ok=True)
rng = np.random.default_rng(7)
db = lambda g: 10 ** (g / 20)

# ---------- material ----------
def S(name, pitch=0, cut=None):
    x, sr = sf.read(f'{WORK}/stems/{name}.wav', always_2d=True); assert sr == SR, (name, sr)
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    if cut: x = fade(x[int(cut[0] * SR):int(cut[1] * SR)].copy(), 0.01, 0.08)
    if pitch: x = resample(x, int(len(x) / 2 ** (pitch / 12)))
    return x / (np.abs(x).max() + 1e-9)
def filt(x, lo=None, hi=None, order=2):   # keep lo..hi Hz
    if lo: x = sosfilt(butter(order, lo, 'hp', fs=SR, output='sos'), x, axis=0)
    if hi: x = sosfilt(butter(order, hi, 'lp', fs=SR, output='sos'), x, axis=0)
    return x
def fade(x, a, b):
    n, m = min(len(x), int(a * SR)), min(len(x), int(b * SR))
    if n: x[:n] *= np.sin(np.linspace(0, np.pi / 2, n))[:, None] ** 2
    if m: x[-m:] *= np.cos(np.linspace(0, np.pi / 2, m))[:, None] ** 2
    return x
def noise(dur, lo, hi): return (lambda y: y / np.abs(y).max())(filt(rng.standard_normal((int(dur * SR), 2)), lo, hi, 3))
def follow(x, hz=12):       # loudness envelope 0..1
    e = np.sqrt(np.maximum(sosfilt(butter(2, hz, fs=SR, output='sos'), (x ** 2).mean(1)), 0)); return (e / e.max())[:, None]
def shape(n, pts):          # level drawn over time [[s, 0..1], ...]
    t, v = zip(*pts); return np.interp(np.arange(n) / SR, t, v)[:, None]
def grit(x, drive): return np.tanh(x * drive) / np.tanh(drive)
def rough(x, hz, depth):    # vocal-fold flutter of a very large animal
    t = np.arange(len(x)) / SR; ph = 2 * np.pi * np.cumsum(hz * (1 + 0.12 * np.sin(2 * np.pi * 0.9 * t) + 0.05 * np.sin(2 * np.pi * 3.7 * t))) / SR
    return x * (1 - depth + depth * (0.5 + 0.5 * np.sin(ph)) ** 0.7)[:, None]
def far(x, d):              # d 0 near .. 1 distant: air takes the top, level drops
    return filt(x, 60 + 60 * d, 9000 * (1 - d) ** 1.6 + 700) * db(-14 * d)
def pan(x, p):
    m = x.mean(1); a = (p + 1) * np.pi / 4; w = 0.35
    return np.stack([m * np.cos(a), m * np.sin(a)], 1) * (1 - w) * 1.3 + x * w
def ir(dur, bright, pre=0.02, echoes=()):
    n = int(dur * SR); t = np.arange(n) / SR
    y = sum(filt(rng.standard_normal((n, 2)), lo, hi) * np.exp(-6.9 * t / (dur * k))[:, None] * g for lo, hi, k, g in
            [(80, 500, 1, 0.8), (500, 2200, 0.75, 1), (2200, 8000, 0.4 * bright, 0.8 * bright)])
    y[:int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))[:, None]; y = np.concatenate([np.zeros((int(pre * SR), 2)), y])[:n]
    for at, g, p in echoes:
        k = int(at * SR); y[k:k + 900] += pan(rng.standard_normal((900, 2)) * np.exp(-np.arange(900) / 200)[:, None], p)[:len(y) - k] * g * 4
    return y / np.sqrt((y ** 2).sum() / 2)
VALLEY = ir(2.6, 0.5, 0.05, [(0.31, 0.5, -0.7), (0.52, 0.35, 0.8), (0.86, 0.2, -0.3)])
FOREST = ir(0.9, 0.35, 0.01, [(0.05, 0.3, 0.6), (0.08, 0.3, -0.6)])
CAVE = ir(3.6, 0.6, 0.03, [(0.11, 0.6, -0.5), (0.19, 0.5, 0.6)])
HALL = ir(3.2, 0.7, 0.03)

def lay(*parts, tail=0.0):  # (clip, at seconds, dB)
    n = max(int(at * SR) + len(c) for c, at, _ in parts) + int(tail * SR); y = np.zeros((n, 2))
    for c, at, g in parts: k = int(at * SR); y[k:k + len(c)] += c * db(g)
    return y
def wet(x, room, g):        # one-shot reverb
    w = fftconvolve(np.concatenate([x, np.zeros_like(room)]), room, axes=0)[:len(x) + len(room)]
    y = w * db(g); y[:len(x)] += x; return y

# ---------- circular loops ----------
class Loop:
    def __init__(s, L): s.n = int(L * SR); s.dry = np.zeros((s.n, 2)); s.send = np.zeros((s.n, 2))
    def add(s, x, at, g=0, p=None, d=0, wet=None):
        if p is not None: x = pan(x, p)
        if d: x = far(x, d)
        i = (int(at * SR) + np.arange(len(x))) % s.n
        np.add.at(s.dry, i, x * db(g))
        if wet is not None: np.add.at(s.send, i, x * db(wet))
    def tile(s, names, g, pitch=0, lo=None, hi=None, xf=2.5):   # equal-power overlapping copies all the way round
        takes = [filt(S(n, pitch), lo, hi) for n in names]
        takes = [t / np.sqrt((t ** 2).mean()) * 0.1 for t in takes]
        step = min(len(t) for t in takes) / SR - xf; k = max(1, int(np.ceil(s.n / SR / step))); step = s.n / SR / k
        for j in range(k):
            t = takes[j % len(takes)]; r = rng.integers(0, len(t)); t = np.roll(t, r, 0)[:int((step + xf) * SR)].copy()  # stems are loops: any start is fine
            s.add(fade(t, xf, xf), j * step + rng.uniform(0, 0.2), g)
        return s
    def every(s, names, times, g, pitch=(0, 0), d=(0, 0), wet=-6, spread=0.9, cut=None):
        for t in times:
            x = S(names[rng.integers(len(names))], rng.uniform(*pitch), cut)
            s.add(x, t + rng.uniform(-0.6, 0.6), g + rng.uniform(-3, 1), rng.uniform(-spread, spread), rng.uniform(*d), wet)
        return s
    def swell(s, cycles, depth):   # slow breathing that closes on itself
        t = np.arange(s.n) / s.n * 2 * np.pi; m = 1 - depth * (0.5 + 0.5 * np.sin(cycles * t + 1.1) * np.cos((cycles + 1) * t)); s.dry *= m[:, None]; return s
    def out(s, room=None):
        if room is None: return s.dry
        H = np.fft.rfft(np.concatenate([room, np.zeros((max(0, s.n - len(room)), 2))])[:s.n], axis=0)
        return s.dry + np.fft.irfft(np.fft.rfft(s.send, axis=0) * H, s.n, axis=0)

L = 32
def two(n): return [n + '_0', n + '_1']
def jungle_river():
    b = Loop(L).tile(two('river'), -3, -2, 60).tile(two('brook'), -7).tile(two('jungle'), -4, -2, 300).tile(two('birds'), -9, -5, 400)
    b.every(['crow_0', 'crow_1'], [3, 19], -20, (-9, -6), (.4, .7), -8); b.every(['frog_0', 'frog_1'], [1.5, 6, 12, 14.5, 23, 28], -22, (-7, -3), (.1, .4), -12)
    b.every(['geese_0'], [10], -22, (-10, -8), (.6, .8), -10); b.every(two('elephant'), [25], -20, (-12, -10), (.8, .9), -9); b.every(['monkey_0'], [16], -27, (-6, -4), (.6, .8), -14, cut=(0, 3))
    return b.out(FOREST)
def banyan():
    b = Loop(L).tile(two('trees'), -2, -3).tile(two('birds'), -6, -8, 250).tile(two('jungle'), -14, -4, 500, 6000)
    b.every(two('owl'), [4, 5.6, 21], -19, (-8, -6), (.3, .5), -7); b.every(['twigs_0', 'twigs_1', 'twigs_2'], [2, 9, 13, 24, 29], -24, (-5, 0), (.1, .4), -14)
    b.every(['sleaf_0', 'sleaf_1', 'sleaf_2', 'sleaf_3'], [7, 7.7, 8.4, 17, 17.8, 27], -25, (-6, -3), (.2, .4), -16); b.every(['floor_0', 'floor_1', 'door_0'], [11, 26], -24, (-12, -9), (.3, .5), -10)
    b.every(two('moo'), [15], -22, (-12, -10), (.8, .9), -9); return b.out(FOREST)
def karst_lagoon():
    b = Loop(L).tile(two('rocks'), -2, -2).tile(two('sand'), -5, -1).tile(two('open'), -14, 0, 150)
    b.every(['crow_0', 'crow_1', 'crow_2'], [2, 2.7, 11, 18, 18.6, 27], -21, (-5, -1), (.4, .7), -7); b.every(['geese_0', 'geese_1'], [7, 23], -23, (-6, -4), (.6, .8), -8)
    b.every(['plunge_0', 'plunge_1'], [5, 15, 29], -20, (-6, -2), (.2, .5), -10); return b.out(VALLEY)
def red_canyon():
    b = Loop(L).tile(two('open'), -1, 0, 90).tile(two('window'), -7, -4, 150, 2500)
    b.every(['pebbles_0', 'pebbles_1', 'gravel_0', 'gravel_1'], [3, 3.4, 12, 20, 20.5, 29], -24, (-4, 2), (.2, .5), -7); b.every(['rock_0', 'rock_1', 'rock_2'], [8, 24], -22, (-8, -5), (.5, .7), -8)
    b.every(['crow_0', 'crow_2'], [6, 17, 17.9], -23, (-8, -5), (.5, .8), -4); return b.swell(3, .4).out(VALLEY)
def savanna():
    b = Loop(L).tile(two('crickets'), -7, -4, 200, 7000).tile(two('open'), -3).tile(two('trees'), -9, 1, 500).tile(two('birds'), -15, -3, 700)
    b.every(two('moo'), [4, 14, 26], -20, (-11, -8), (.7, .85), -9); b.every(two('elephant'), [20], -20, (-9, -7), (.8, .9), -7); b.every(['donkey_0'], [9], -27, (-12, -11), (.8, .9), -12, cut=(0, 3))
    b.every(['snore_0', 'purr_0'], [17, 30], -26, (-9, -7), (.4, .6), -16); return b.swell(2, .25).out(VALLEY)
def cliff_caves():
    b = Loop(L).tile(two('open'), -6, -2, 200).tile(two('rocks'), -4, -4, 60, 3000).tile(two('trees'), -10, -7, 250)
    b.every(['drop_0', 'drop_1', 'drop_2', 'drop_3'], [1, 3.2, 6, 9.4, 12, 13.1, 17, 20.5, 24, 28, 30.2], -20, (-5, 0), (0, .2), -9)
    b.every(['geese_0', 'geese_1', 'crow_0', 'crow_1', 'crow_2'], [2, 3.1, 5, 8, 8.7, 11, 13, 15, 15.8, 19, 20.2, 22, 25.5, 27, 29], -14, (-6, -2), (.4, .7), -6); return b.out(CAVE)
def cloud_valley():
    b = Loop(L).tile(two('open'), -2, -1, 120).tile(two('trees'), -9, -4, 200, 5000).tile(two('window'), -5, -3, 150, 2500)
    b.every(two('moo'), [3, 18], -19, (-13, -10), (.75, .9), -4); b.every(two('elephant'), [12, 27], -21, (-13, -10), (.8, .9), -4); b.every(['geese_0', 'crow_1'], [8, 23], -23, (-7, -4), (.6, .8), -5)
    b.every(two('birds'), [15], -30, (-7, -6), (.5, .6), -16); return b.swell(3, .35).out(VALLEY)
def volcano():
    b = Loop(L).tile(two('fire'), -6, -6, 40, 4000).tile(two('open'), -9, -5).tile(two('camp'), -14, -5)
    q = [S('quake_0', -5), S('quake_1', -7)]
    for i in range(14): x = q[i % 2]; b.add(fade(x[:int(2.6 * SR)].copy(), .9, .9), i * L / 14, -15 + 3 * np.sin(i * 1.7))
    b.every(['thunder_0', 'thunder_1', 'explf_0'], [2, 13, 23], -12, (-9, -6), (.5, .7), -8); b.every(two('boil'), [5, 9, 16, 20, 27], -18, (-15, -11), (.1, .4), -14)
    b.every(['rock_0', 'rock_1', 'rock_3'], [7, 18, 29], -21, (-9, -5), (.4, .6), -8); return b.out(VALLEY)
def deep_sea():      # under water: everything above 1 kHz is gone, calls travel far and come back low
    b = Loop(L).tile(two('river'), -5, -9, 40, 420).tile(two('sand'), -8, -10, 40, 500).tile(two('boil'), -17, -4, 200, 1800)
    b.every(two('owl'), [3, 12.5, 24], -17, (-17, -14), (.5, .7), -3); b.every(two('moo'), [8, 20], -19, (-19, -16), (.6, .8), -3); b.every(two('elephant'), [16, 29], -21, (-20, -17), (.7, .85), -2)
    b.every(['plunge_0', 'plunge_1', 'plunge_2'], [1, 6.5, 10, 18, 22.5, 27], -22, (-10, -6), (.4, .6), -8); b.every(two('boil'), [5, 14, 26], -21, (-2, 2), (.2, .4), -12, cut=(0, 1.6)); return b.swell(2, .3).out(CAVE)
def ice_slide():   # claws and belly over polished ice: strokes laid over each other until no gap is left, wind on top
    x = Loop(6)
    for _ in range(5): x.tile(['ice_glide'], 0, rng.uniform(-4, 1), 260, xf=0.4)
    return x.tile(two('gale'), 0, 2, 900, 7000).out()
def polar_night():
    b = Loop(L).tile(two('mountain'), -3, -3, 120).tile(two('window'), -7, -6, 150, 2200).tile(two('open'), -10, 2, 300)
    b.every(two('moo'), [6, 22], -21, (-12, -9), (.75, .9), -5); b.every(['geese_0', 'geese_1'], [12, 28], -25, (-7, -5), (.7, .85), -6)
    b.every(['twigs_0', 'twigs_2', 'floor_1'], [3, 9.5, 17, 25], -28, (-3, 3), (.2, .5), -8); return b.swell(3, .25).out(VALLEY)
def meteor_day():
    b = Loop(L).tile(two('fire'), -5, -5, 40, 5000).tile(two('gale'), -9, -5, 80, 3000).tile(two('camp'), -13, -3)
    q = [S('quake_0', -5), S('quake_1', -7)]
    for i in range(14): x = q[i % 2]; b.add(fade(x[:int(2.6 * SR)].copy(), .9, .9), i * L / 14, -14 + 3 * np.sin(i * 1.7))
    b.every(['explf_0', 'explf_1', 'thunder_0', 'thunder_1'], [1, 4.5, 7, 11, 13.2, 17, 20, 23.5, 26, 30], -10, (-8, -4), (.45, .75), -7)
    b.every([*two('moo'), *two('elephant'), 'donkey_0'], [2.5, 6, 9.5, 15, 18.5, 22, 28], -18, (-9, -5), (.5, .8), -7, cut=(0, 3)); return b.out(VALLEY)
def wind_rush(): return Loop(12).tile(two('gale'), -4, 1, 180, 5000).tile(two('mountain'), -3, 3, 150).swell(2, .3).out()
def water(): return Loop(16).tile(two('river'), 0, 1, 90).tile(two('brook'), -3).out()

# Quiet D dorian piece: felt piano, harp, distant toms. 16 bars of 4 s.
def music():
    b = Loop(64)
    def n(inst, note, t, g, p=0, w=-4): b.add(S(f'{inst}_{note}'), t + rng.uniform(-.012, .012), g, p, 0, g + w - 2)
    chords = [['D3', 'A3', 'E4'], ['D3', 'A3', 'F4'], ['F3', 'C4', 'A4'], ['F3', 'C4', 'E4'], ['G3', 'D4', 'A4'], ['G3', 'D4', 'F4'], ['A3', 'E4', 'A4'], ['A3', 'D4', 'E4']]
    for rep in range(2):
        for i, c in enumerate(chords):
            t = rep * 32 + i * 4
            for j, x in enumerate(c): n('felt_piano', x, t + j * (.0 if rep else .06), -15 - 2 * j, -.15 + .12 * j)
            if i % 2 == 0: b.add(filt(S('tom_0', -5), hi=300), t, -17, -.2, .2, -19)
            if rep and i % 4 == 3:
                for k, dt in enumerate([2.0, 2.5, 3.0, 3.5]): b.add(filt(S('tom_1', -3), hi=500), t + dt, -23 + k, .25, .3, -21 + k)
    mel = [(0, 1, 'A4'), (0, 2, 'D5'), (1, 0, 'C5'), (1, 2, 'A4'), (2, 1, 'F4'), (2, 2, 'A4'), (3, 0, 'G4'), (4, 1, 'D5'), (4, 2, 'E5'), (5, 0, 'D5'), (5, 2, 'C5'), (6, 1, 'E4'), (6, 2, 'A4'), (7, 0, 'E5'),
           (8, 1, 'D5'), (8, 2, 'E5'), (8, 3, 'A5'), (9, 1, 'E5'), (10, 0, 'C5'), (10, 2, 'A4'), (11, 0, 'E5'), (12, 1, 'D5'), (12, 3, 'C5'), (13, 1, 'A4'), (14, 0, 'E5'), (14, 2, 'D5'), (15, 1, 'A4')]
    for bar, beat, x in mel: n('harp', x, bar * 4 + beat, -14, .3, -2)
    for bar in range(0, 16, 4): b.add(filt(S('tamtam_0', -3), hi=900), bar * 4, -31, 0, 0, -30)
    return b.out(HALL)
LOOPS = {k: globals()[k] for k in ['jungle_river', 'banyan', 'karst_lagoon', 'red_canyon', 'savanna', 'cliff_caves', 'cloud_valley', 'volcano', 'deep_sea', 'polar_night', 'meteor_day', 'wind_rush', 'ice_slide', 'water', 'music']}

# ---------- one-shots: name -> (LUFS-ish target, [takes]) ----------
def voice(parts, sub, flutter, drive, room=-9, tail=.3, dur=3.6):   # layered animal call + chest rumble that follows it
    x = fade(lay(*parts, tail=tail)[:int(dur * SR)], .01, min(.9, dur * .3)); x = rough(x, *flutter); e = follow(x, 10)
    x = x + noise(len(x) / SR + .01, 28, sub)[:len(x)] * e * .5
    return fade(wet(filt(grit(x / np.abs(x).max(), drive), 30), VALLEY, room), .01, 1.6)
roar_big = lambda: [
    voice([(S('lion_0', -6), 0, 0), (filt(S('bear_0', -8), hi=3500), .05, -5), (filt(S('elephant_0', -12), hi=1600), .3, -10)], 95, (24, .3), 2.2, -17, dur=4),
    voice([(S('bear_1', -5, (0, 3.2)), 0, 0), (filt(S('lion_0', -9), hi=4000), .1, -1), (filt(S('oink_0', -13), hi=2500), 0, -8)], 90, (19, .3), 2.5, -17, dur=3.6)]
roar_small = lambda: [
    voice([(S('oink_0', -9), 0, 0), (S('oink_2', -6), .3, -1), (S('lion_0', 3, (.2, 1.4)), 0, -5), (S('hiss_0', -4), .1, -13)], 180, (34, .25), 1.8, -20, dur=1.3),
    voice([(S('lion_0', 5, (.2, 1.7)), 0, 0), (S('hiss_1', -2), .1, -8), (S('crow_1', -7), 0, -8)], 180, (38, .25), 1.8, -20, dur=1.4),
    voice([(S('oink_2', -8), 0, 0), (S('oink_1', -10), .35, -2), (S('bear_1', 1, (0, 1)), 0, -4)], 160, (30, .25), 1.8, -20, dur=1.3)]
bellow = lambda: [
    voice([(filt(S('moo_0', -12), hi=3000), 0, 0), (filt(S('elephant_1', -9), hi=2600), .25, -3), (filt(S('bear_0', -9), hi=900), 0, -9)], 85, (16, .15), 1.5, -15, dur=4),
    voice([(filt(S('elephant_0', -7), 60, 3500), 0, 0), (filt(S('moo_1', -6), hi=2500), 0, -5)], 90, (21, .12), 1.5, -15, dur=3.6),
    voice([(filt(S('moo_1', -11), hi=2500), 0, 0), (filt(S('donkey_0', -9, (0, 2)), hi=2200), .15, -5)], 80, (14, .15), 1.5, -15, dur=4)]
screech = lambda: [
    voice([(S('elephant_0', 5, (0, 1)), 0, 0), (S('crow_0', -6), .02, -3), (S('goat_0', -3, (0, .7)), .05, -9)], 200, (42, .12), 1.6, -17, dur=1.3),
    voice([(S('elephant_1', 6, (0, .7)), 0, -1), (S('crow_1', -6), .0, -2), (S('elephant_1', 4, (.1, .9)), .55, 0), (S('crow_2', -7), .6, -3)], 200, (47, .12), 1.6, -17, dur=1.6),
    voice([(S('scream_0', -3, (0, .9)), 0, -4), (S('elephant_1', 7, (0, .9)), .02, 0), (S('crow_2', -7), .05, -4)], 200, (39, .15), 1.6, -17, dur=1.4)]
def flap():
    return [fade(lay((filt(S(f'cape_{i % 3}', -3 - i * .6, (0, .62)), hi=3500), 0, 0), (filt(S(f'cloth_{i}', -7), 90, 4500), .05, -5), (filt(S(f'flag_{i % 3}', -8, (0, .28)), 120, 3000), .1, -9),
                     (noise(.34, 35, 130) * shape(int(.34 * SR), [(0, 0), (.09, 1), (.34, 0)]), .06, -4)), .02, .15) for i in range(4)]
def creak():
    return [filt(fade(lay((filt(S(n, k, c), 180, 4500), .04, 0), (S(f'leather_{i}', -4), 0, -8)), .02, .15), 110, 5500) for i, (n, k, c) in enumerate(
        [('floor_2', -5, (0, .55)), ('floor_2', 1, (.1, .6)), ('door_2', 1, (.2, .8)), ('door_2', -3, (.8, 1.3))])]
def footstep():
    return [fade(lay((filt(S(f'sdirt_{i % 4}', -5 + i * .4, (0, .42)), 40, 5000), 0, 0), (filt(S(f'heavy_{i % 3}', -4, (0, .3)), 30, 260), 0, -3), (filt(S(f'sleaf_{i}', -4, (0, .3)), 200), .02, -9), (filt(S(f'smud_{i}', -5, (0, .25)), 100, 2500), .01, -10)), .002, .12) for i in range(6)]
def jump(): return [fade(lay((filt(S(f'cape_{i}', 1, (0, .6)), hi=6000), .05, 0), (S(f'rustle_{i}', -4), 0, -8), (S(f'leather_{i}', -3), 0, -8), (filt(S(f'sdirt_{i}', -4, (0, .3)), 60), 0, -5), (filt(S(f'oink_{i}', -9), hi=1500), .06, -15)), .005, .15) for i in range(2)]
def land(): return [fade(lay((filt(S(f'sack_{i}', -5), hi=3500), 0, 0), (filt(S(f'heavy_{i}', -6), 28, 300), 0, -2), (S(f'sdirt_{i + 1}', -3), .01, -5), (S(f'leather_{i}', -4), .08, -12), (S(f'pebbles_{i}', -2, (0, .5)), .06, -19)), .002, .2) for i in range(2)]
def hit(): return [wet(fade(lay((S(f'body_{i}', -5), 0, 0), (S(f'hollow_{i}', -9), 0, -4), (filt(S(f'landh_{i % 2}', -3), hi=900), 0, -3), (S(f'twigs_{i}', -5, (0, .5)), .03, -10), (filt(S(f'oink_{i}', -8), hi=2500), .1, -9)), .001, .2), FOREST, -14) for i in range(3)]
def splash(): return [fade(lay((S(f'splash_{i}', -1), 0, 0), (noise(1.2, 900, 9000) * shape(int(1.2 * SR), [(0, 0), (.03, 1), (.25, .3), (1.2, 0)]) ** 1.5, .01, -9), (S(f'plunge_{i}', -4), 0, -8), (filt(S(f'landh_{i % 2}', -5), hi=250), 0, -9)), .002, .4) for i in range(3)]
def rockfall():
    p = [(filt(S(f'rock_{rng.integers(5)}', rng.uniform(-9, 0)), 70), t, -2 - 9 * t / 3 + rng.uniform(-4, 2)) for t in np.sort(rng.beta(1.3, 2.0, 30) * 3)]
    p = [(pan(x, rng.uniform(-.6, .6)), t, g) for x, t, g in p]
    return [fade(wet(lay(*p, (filt(S('roll_0', -4, (0, 4)), hi=200), 0, -15), (S('pebbles_0', -3), .4, -6), (S('pebbles_1', -1), 1.5, -7), (S('pebbles_2', -4), 2.3, -9), (S('gravel_0', -3), 3.1, -12)), VALLEY, -19), .005, 1)]
def blast():         # a rock from the sky: crack, body, rubble
    return [fade(wet(lay((filt(S(f'rock_{i}', -3), 500), 0, -7), (S(f'explf_{i}', -3 - i), 0, 0), (filt(S(f'thunder_{i}', -7), hi=600), .02, -5), (filt(S('kick_0', -9), hi=160), 0, -2), (S(f'pebbles_{i}', -3), .45, -13))[:int(3 * SR)], VALLEY, -17), .001, 1.2) for i in range(2)]
def crack():         # the ground tears open
    return [fade(wet(lay((filt(S('treefall_0', -8, (0, 2.6)), 60), 0, -2), (filt(S('rock_1', -7), 60), 0, -3), (filt(S('rock_3', -8), 60), .35, -4), (filt(S('quake_0', -6, (0, 3)), hi=300), 0, 0), (S('gravel_1', -4), .7, -10))[:int(3.4 * SR)], VALLEY, -18), .002, 1.3)]
def tones(seq, room=-9, tail=.2): return wet(lay(*[(pan(S(f'{i}_{n}'), p), t, g) for i, n, t, g, p in seq], tail=tail), HALL, room)
def amber(): return [fade(tones([('marimba', a, 0, -2, 0), ('harp', b, .06, -5, .1)], -15)[:int(1.1 * SR)], 0, .6) for a, b in [('D5', 'A5')]]
def ring(): return [fade(lay((filt(S('wair_0', 0), 200), 0, -3), (tones([('harp', 'A4', .0, -6, -.3), ('harp', 'D5', .07, -5, 0), ('harp', 'E5', .14, -5, .2), ('harp', 'A5', .21, -4, .3)], -9), .08, 0))[:int(2 * SR)], .005, .9)]
def discover(): return [fade(lay((tones([('harp', 'D3', 0, -5, -.2), ('harp', 'A3', .12, -5, -.1), ('harp', 'E4', .24, -4, 0), ('harp', 'A4', .38, -4, .1), ('harp', 'D5', .56, -3, .2), ('felt_piano', 'D3', .0, -7, 0), ('felt_piano', 'A3', .0, -8, 0)], -6, 1), 0, 0), (filt(S('timp_0', -5), hi=350), 0, -9), (filt(S('tamtam_0', -2), hi=1500), 0, -20))[:int(4.5 * SR)], 0, 1.8)]
def fork(): return [fade(lay((filt(S('tom_0', -4), hi=900), 0, -1), (filt(S('tom_1', -2), hi=900), .32, -4), (tones([('harp', 'D3', 0, -6, -.4), ('harp', 'A3', .32, -5, .4)], -8), 0, 0))[:int(2.4 * SR)], 0, 1)]
def win(): return [fade(lay((tones([('felt_piano', 'D3', 0, -5, 0), ('felt_piano', 'A3', 0, -6, 0), ('harp', 'D4', .0, -4, -.2), ('harp', 'F4', .25, -4, -.1), ('harp', 'A4', .5, -4, 0), ('harp', 'C5', .75, -4, .1),
    ('felt_piano', 'F3', 1.1, -5, 0), ('felt_piano', 'C4', 1.1, -6, 0), ('harp', 'E5', 1.1, -3, .2), ('felt_piano', 'G3', 2.0, -5, 0), ('felt_piano', 'D4', 2.0, -5, 0), ('harp', 'D5', 2.0, -3, 0),
    ('felt_piano', 'D3', 2.9, -3, 0), ('felt_piano', 'A3', 2.9, -4, 0), ('felt_piano', 'E4', 2.9, -6, 0), ('harp', 'D5', 2.9, -3, -.1), ('harp', 'A5', 3.0, -2, .2)], -6, 1), 0, 0), (filt(S('timp_0', -5), hi=400), 0, -10), (filt(S('timp_0', -5), hi=400), 2.9, -7), (filt(S('tamtam_0', -2), hi=2500), 2.9, -17))[:int(7 * SR)], 0, 2.5)]
# Coins, food, walls that break, steam. Stems: earshot coin/drop, coins/floor, apple/bite, ice/crack, break/crate, steam_engine/chuff, ice_skate/glide.
def coin(): return [fade(lay((filt(S(f'coin_drop_{i}', p), 500), 0, -2), (tones([('marimba', 'A5', 0, -9, 0)], -18)[:int(.5 * SR)], 0, -6))[:int(.42 * SR)], .001, .26) for i, p in [(0, 1), (1, 0), (2, 2)]]
def coins(): return [fade(S('coins_all'), .002, .4)]
def eat(): return [fade(lay((filt(S(f'bite_{i}', -5), 90, 7000), 0, 0), (filt(S('tock_0', -9), 60, 900), .02, -7)), .002, .15) for i in (1, 2)]
def icebreak(): return [fade(lay((S(f'icebreak_{i}', -5), 0, 0), (filt(S(f'icebreak_{3 - i}', -12), 40), .05, -3), (filt(S('rock_1', -6), 60, 2500), .02, -6)), .001, .5) for i in (1, 2)]
def timber(): return [fade(lay((S(f'timber_{i}', -6), 0, 0), (filt(S(f'timber_{3 - i}', -11), 40), .06, -2), (filt(S('treefall_0', -4, (0, 1.6)), 60), 0, -5)), .001, .5) for i in (1, 2)]
def steam(): return [fade(filt(S('steam_0', -3), 120), .02, .8)]
def ui_move(): return [fade(filt(S('tock_0', -2), 150, 5000), .001, .05)]
def ui_ok(): return [fade(lay((filt(S('hollow_0', -3), 100, 5000), 0, 0), (S('marimba_D4'), .01, -7), (S('marimba_A4'), .07, -9))[:int(.7 * SR)], .001, .4)]
SHOTS = dict(flap=(-23, flap), creak=(-32, creak), footstep=(-23, footstep), jump=(-22, jump), land=(-19, land), hit=(-17, hit), amber=(-23, amber), ring=(-21, ring), discover=(-19, discover), roar_big=(-14, roar_big), roar_small=(-18, roar_small),
             bellow=(-16, bellow), screech=(-18, screech), splash=(-19, splash), rockfall=(-17, rockfall), blast=(-15, blast), crack=(-16, crack), ui_move=(-28, ui_move), coin=(-25, coin), coins=(-18, coins), eat=(-19, eat), icebreak=(-15, icebreak), timber=(-16, timber), steam=(-18, steam), ui_ok=(-24, ui_ok), fork=(-20, fork), win=(-18, win))
BED_LUFS = dict(wind_rush=-24, ice_slide=-22, water=-24, music=-24)

# ---------- level + write ----------
def loud(x):   # K-weighted level: whole signal for loops, loudest 400 ms for one-shots
    y = sosfilt(butter(2, 60, 'hp', fs=SR, output='sos'), x, axis=0); hi = sosfilt(butter(1, 1800, 'hp', fs=SR, output='sos'), y, axis=0); p = ((y + hi * .58) ** 2).sum(1)
    w = int(.4 * SR); q = np.convolve(p, np.ones(w) / w, 'valid')[::480] if len(p) > w else np.array([p.sum() / w]); return q
lufs = lambda p: -.691 + 10 * np.log10(p + 1e-12)
def limit(x, top=.84):  # soft knee so bursts keep their punch without clipping
    a = np.abs(x); k = top * .7; return np.where(a > k, np.sign(x) * (k + (top - k) * np.tanh((a - k) / (top - k))), x)
def save(name, x, loop):
    y = np.concatenate([x[-int(PAD * SR):], x, x[:int(PAD * SR)]]) if loop else x
    sf.write(f'{WORK}/wav/{name}.wav', y, SR, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{WORK}/wav/{name}.wav', '-c:a', 'aac_at', '-b:a', '112k' if loop else '96k', '-movflags', '+faststart', f'{OUT}/{name}.m4a'], check=True)
if __name__ == '__main__':
    mf = OUT + '/manifest.json'; man = json.load(open(mf)) if os.path.exists(mf) else {}
    man.setdefault('loops', {}); man.setdefault('shots', {}); man['pad'] = PAD
    for k in sys.argv[1:] or [*LOOPS, *SHOTS]:
        rng = np.random.default_rng(sum(map(ord, k)))
        if k in LOOPS:
            x = LOOPS[k](); g = db(BED_LUFS.get(k, -23) - lufs(loud(x).mean())); x = limit(x * g); save(k, x, True); man['loops'][k] = len(x) / SR
            print(f'{k:13s} loop {len(x)/SR:5.1f} s  {lufs(loud(x).mean()):6.1f} LUFS  range {np.ptp(lufs(loud(x))):4.1f}  peak {np.abs(x).max():.2f}  seam step {np.abs(x[0]-x[-1]).max():.4f}')
        else:
            target, fn = SHOTS[k]; takes = fn(); man['shots'][k] = len(takes)
            for i, x in enumerate(takes):
                x = limit(x * db(target - lufs(loud(x).max())), .9); save(f'{k}_{i}', x, False)
                print(f'{k}_{i:<8d} {len(x)/SR:5.2f} s  max {lufs(loud(x).max()):6.1f}  peak {np.abs(x).max():.2f}')
    json.dump(man, open(mf, 'w'))
