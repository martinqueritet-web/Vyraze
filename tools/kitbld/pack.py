# v43 : pièces de façade réelles → vendor/kit_bld.js (géométrie en binaire base64, textures webp : couleur + normales/rugosité/occlusion)
import json, base64, io, os, struct, sys
from PIL import Image
import numpy as np
SZ = int(os.environ.get('KSZ', '1024'))
K = json.load(open('cache/kit.json'))
def b64(a): return base64.b64encode(a.tobytes()).decode()
def webp(im, q=80):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
layers = []
for L in K['layers']:
    base = 'cache/' + L['file'] + '/'; d = base + L['mat']
    nf = d.replace('_diff_', '_nor_gl_'); af = d.replace('_diff_', '_arm_')
    D = Image.open(d).convert('RGB').resize((SZ, SZ), Image.LANCZOS)
    A = np.asarray(Image.open(af).convert('RGB').resize((SZ, SZ), Image.LANCZOS)).astype(np.float32) / 255 if os.path.exists(af) else None
    if A is not None:   # occlusion légère dans la couleur
        dd = np.asarray(D).astype(np.float32) * (0.55 + 0.45 * A[:, :, 0:1]); D = Image.fromarray(np.clip(dd, 0, 255).astype(np.uint8))
    NS = SZ // 2
    N = np.asarray(Image.open(nf).convert('RGB').resize((NS, NS), Image.LANCZOS)) if os.path.exists(nf) else np.full((NS, NS, 3), [128, 128, 255], np.uint8)
    A2 = np.asarray(Image.open(af).convert('RGB').resize((NS, NS), Image.LANCZOS)).astype(np.float32) / 255 if os.path.exists(af) else None
    rough = (A2[:, :, 1] * 255).astype(np.uint8) if A2 is not None else np.full((NS, NS), 200, np.uint8)
    metal = (A2[:, :, 2] * 255).astype(np.uint8) if A2 is not None else np.zeros((NS, NS), np.uint8)
    # normales (xy) + rugosité ; le métal remplace le canal bleu (z se reconstruit)
    NR = np.dstack([N[:, :, 0], N[:, :, 1], rough, 255 - metal]).astype(np.uint8)
    layers.append({'name': os.path.basename(d).replace('_diff_1k.jpg', ''), 'd': webp(D, 82), 'n': webp(Image.fromarray(NR, 'RGBA'), 72)})
    print(layers[-1]['name'], len(layers[-1]['d']) // 1024, len(layers[-1]['n']) // 1024, 'Ko')
def pack(parts):
    P, N, U, Ly, I = [], [], [], [], []
    for p in parts:
        b = len(P) // 3; P += p['P']; N += p['N']; U += p['U'] if p['U'] else [0] * (len(p['P']) // 3 * 2); Ly += [p['lay']] * (len(p['P']) // 3); I += [b + i for i in p['I']]
    n = len(P) // 3; assert n < 65536
    return {'n': n, 'p': b64(np.array(P, np.float32)), 'nm': b64(np.clip(np.round(np.array(N) * 127), -127, 127).astype(np.int8)), 'uv': b64(np.array(U, np.float32)), 'l': b64(np.array(Ly, np.uint8)), 'i': b64(np.array(I, np.uint16))}
mods = {}
for k, m in K['mods'].items():
    e = {kk: m[kk] for kk in ('w', 'h', 'zmin', 'zmax') if kk in m}
    e['g'] = [pack(m['parts']), pack(m['lo'])]
    if m['glass']:
        g = m['glass']; e['gl'] = {'n': len(g['P']) // 3, 'p': b64(np.array(g['P'], np.float32)), 'nm': b64(np.clip(np.round(np.array(g['N']) * 127), -127, 127).astype(np.int8)), 'i': b64(np.array(g['I'], np.uint16))}
    mods[k] = e
src = '/* v43 : pièces de façade réelles de Poly Haven (polyhaven.com, CC0) : « Modular Urban Apartments Facade » et « Modular Factory Facade » (James Ray Cock), escalier de secours, gouttières et rideau métallique ; simplifiées par tools/kitbld. */\nconst KIT_BLD = ' + json.dumps({'size': SZ, 'layers': layers, 'mods': mods}, separators=(',', ':')) + ';\n'
open('../../vendor/kit_bld.js', 'w').write(src)
print('kit_bld.js', len(src) // 1024, 'Ko')
