# Télécharge (cache) les kits glTF de Poly Haven (CC0) avec toutes leurs textures (couleur, normales, arm) à la résolution demandée.
import urllib.request, json, os, sys
UA = {'User-Agent': 'Mozilla/5.0 (asphalte-build)'}
RES = os.environ.get('RES', '1k')
os.makedirs('cache', exist_ok=True)
def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0: return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA)) as r, open(path, 'wb') as f: f.write(r.read())
for a in sys.argv[1:]:
    d = json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/' + a, headers=UA)))
    g = d['gltf'][RES]['gltf']; base = 'cache/' + a + '/'
    get(g['url'], base + a + '.gltf')
    for k, v in g.get('include', {}).items(): get(v['url'], base + k)
    print(a, 'ok', len(g.get('include', {})))
