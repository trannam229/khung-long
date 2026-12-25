"""Last touches on exported GLBs, needed by the coats (src/skins.js) and the garden (light packs). Run again after a species was exported; safe to repeat.

    python3 tools/blender/dino/finish.py mark [<species> ...]                                    claws, teeth and mouth parts get _MASK.z = 8/255, so coats leave them alone (eyes have 255). gear.py does this too.
    Blender -b --factory-startup -P tools/blender/dino/finish.py -- light mount [mount_sea ...]  <mount>.light.glb: LOD1 with 512 px maps and clips (<mount>.lod1.glb is a bare shadow caster)."""
import sys, os, json, struct, glob
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(HERE + '/../../..'); OUT = ROOT + '/public/models/dino'
KEEP = 8

def mark(name):
    npz = f'{ROOT}/assets-src/work/dino/{name}/mesh.npz'
    if not os.path.exists(npz): return print(f'{name}: no cached mesh, not marked')
    z = np.load(npz)
    for lod, ext in ((0, ''), (1, '.lod1'), (1, '.light')):
        path = f'{OUT}/{name}{ext}.glb'
        if not os.path.exists(path): continue
        b = bytearray(open(path, 'rb').read()); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n])
        if 'images' not in g: continue                                                   # shadow caster
        a = g['accessors'][g['meshes'][0]['primitives'][0]['attributes']['_MASK']]; o = 28 + n + g['bufferViews'][a['bufferView']]['byteOffset']; F, mat = z[f'F{lod}'], z[f'mat{lod}']; half = len(z[f'V{lod}'])
        if a['count'] != 2 * half: print(f'{name}{ext}: GLB and cached mesh differ, not marked'); continue
        m = np.frombuffer(b, np.uint8, a['count'] * 4, o).reshape(-1, 4); keep = np.zeros(half, bool); keep[F[(mat == 1) | (mat == 2) | (mat == 4)]] = True; keep = np.r_[keep, keep] & (m[:, 2] < 128)
        if (m[keep, 2] == KEEP).all(): continue
        m[keep, 2] = KEEP; open(path, 'wb').write(b); print(f'{name}{ext}: {keep.sum()} vertices of claws, teeth and mouth marked')

def light(name):
    import importlib, lib
    sys.path.insert(0, HERE + '/species'); importlib.import_module(name).SHADOW_LOD1 = False
    write = lib.write_glb; lib.write_glb = lambda path, *a: path.endswith('.lod1.glb') and write(path.replace('.lod1.glb', '.light.glb'), *a)
    sys.argv = ['x', '--', name, 'export']; lib.main(); lib.write_glb = write; mark(name)

if __name__ == '__main__':
    sys.path.insert(0, HERE); what, *names = sys.argv[sys.argv.index('--') + 1 if '--' in sys.argv else 1:]
    for n in names or sorted(os.path.basename(f)[:-4] for f in glob.glob(OUT + '/*.glb') if '.' not in os.path.basename(f)[:-4] and 'gear' not in f): dict(mark=mark, light=light)[what](n)
