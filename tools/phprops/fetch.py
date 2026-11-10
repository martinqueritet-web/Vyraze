# Télécharge (cache) les modèles glTF 1k de Poly Haven (CC0) : géométrie + textures de couleur seulement.
import urllib.request, json, os, sys
UA = {'User-Agent': 'Mozilla/5.0 (asphalte-build)'}
ASSETS = sys.argv[1:]
os.makedirs('cache', exist_ok=True)
def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0: return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA)) as r, open(path, 'wb') as f: f.write(r.read())
for a in ASSETS:
    d = json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/' + a, headers=UA)))
    g = d['gltf']['1k']['gltf']; base = 'cache/' + a + '/'
    get(g['url'], base + a + '.gltf')
    gl = json.load(open(base + a + '.gltf'))
    need = set()
    for m in gl.get('materials', []):
        pb = m.get('pbrMetallicRoughness', {})
        if 'baseColorTexture' in pb: need.add(gl['images'][gl['textures'][pb['baseColorTexture']['index']]['source']]['uri'])
    for k, v in g.get('include', {}).items():
        if k.endswith('.bin') or k in need: get(v['url'], base + k)
    print(a, 'ok', sorted(need))
