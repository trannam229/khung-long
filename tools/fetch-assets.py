"""Downloads CC0 assets from polyhaven.com (+ the MediaPipe pose model). Usage: python3 -I tools/fetch-assets.py <project-dir>"""
import json, os, sys, urllib.request, concurrent.futures as cf, hashlib
ROOT = os.path.abspath(sys.argv[1])
UA = {'User-Agent': 'asset-fetch/1.0'}
MODELS = 'fern_02 boulder_01 rock_moss_set_01 rock_moss_set_02 dead_tree_trunk dead_tree_trunk_02 tree_stump_01 shrub_03 shrub_04 namaqualand_cliff_01 pachira_aquatica_01 grass_medium_01 anthurium_botany_01 calathea_orbifolia_01 rock_face_01 root_cluster_01 island_tree_02'.split()
TEX = 'forest_ground_04 brown_mud_leaves_01 mossy_rock rock_face burned_ground_01 river_small_rocks coast_sand_01 cliff_side palm_bark brown_leather aerial_grass_rock'.split()
HDRI = 'kloofendal_48d_partly_cloudy_puresky qwantani_sunset_puresky wasteland_clouds_puresky qwantani_dusk_2_puresky kloofendal_28d_misty_puresky'.split()
def api(a): return json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/' + a, headers=UA)))
def get(url, dst, md5=None):
    if os.path.exists(dst): return 0
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    b = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()
    if md5 and hashlib.md5(b).hexdigest() != md5: raise RuntimeError('md5 ' + url)
    open(dst + '.part', 'wb').write(b); os.replace(dst + '.part', dst); return len(b)
jobs = []
SRC = os.path.join(ROOT, 'assets-src/polyhaven')
def safe(base, rel):
    p = os.path.normpath(os.path.join(base, rel))
    assert p.startswith(base + os.sep), rel
    return p
for a in MODELS:
    g = api(a)['gltf']['1k']['gltf']; base = os.path.join(SRC, a)
    jobs.append((g['url'], os.path.join(base, a + '.gltf'), g['md5']))
    for rel, x in g['include'].items(): jobs.append((x['url'], safe(base, rel), x['md5']))
for a in TEX:
    d = api(a)
    for k, n in (('Diffuse', 'diff'), ('nor_gl', 'nor'), ('arm', 'arm')):
        x = d[k]['1k']['jpg']; jobs.append((x['url'], os.path.join(ROOT, 'public/tex', a, n + '.jpg'), x['md5']))
for a in HDRI:
    x = api(a)['hdri']['2k']['hdr']; jobs.append((x['url'], os.path.join(ROOT, 'public/hdri', a + '.hdr'), x['md5']))
jobs.append(('https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task', os.path.join(ROOT, 'public/pose/pose_landmarker_lite.task'), None))
with cf.ThreadPoolExecutor(8) as ex: n = sum(ex.map(lambda j: get(*j), jobs))
print(len(jobs), 'files', round(n / 1e6, 1), 'MB')
