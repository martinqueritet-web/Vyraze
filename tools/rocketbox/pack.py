# Atlas des textures (WebP, 4096², 16 avatars par atlas : corps, tête, opacité des cheveux) + maillages quantifiés
# → vendor/rb_people.js
import json, base64, io, os, glob
import numpy as np
from PIL import Image
M = json.load(open('cache/meshes.json'))
A, C, PAD = 4096, 1024, 4          # atlas, case d'un avatar, marge anti-bavure
S = C // 2                          # sous-case (512)
def tex_for(name, mat):
    d = 'cache/' + name + '/'
    f = d + mat + '_color.tga'
    if os.path.exists(f): return f
    L = sorted(glob.glob(d + '*.tga'))
    for t in L:
        b = os.path.basename(t).lower()
        if ('opacity' in mat.lower()) == ('opacity' in b) and (('head' in mat.lower()) == ('head' in b)): return t
    return L[0] if L else None
def slot_of(mat, extras):
    m = mat.lower()
    if 'opacity' in m: return 2
    if 'head' in m: return 1
    if 'body' in m or '_' not in m: return 0
    if mat not in extras: extras.append(mat)
    return 3 + min(extras.index(mat), 3)
def cell(sl):   # coin et taille d'une sous-case : 0 corps, 1 tête, 2 opacité (512) ; 3 à 6 : textures supplémentaires (256)
    if sl < 3: return (sl % 2) * S, (sl // 2) * S, S
    e = sl - 3; return S + (e % 2) * (S // 2), S + (e // 2) * (S // 2), S // 2
atl, out = [], []
for k, av in enumerate(M):
    ai, ci = k // 16, k % 16
    if ai >= len(atl): atl.append(Image.new('RGBA', (A, A), (128, 128, 128, 255)))
    cx, cy = (ci % 4) * C, (ci // 4) * C
    extras = []
    for mat in av['mats']:
        sl = slot_of(mat, extras); f = tex_for(av['name'], mat)
        if not f: print('texture manquante', av['name'], mat); continue
        x0, y0, sz = cell(sl)
        im = Image.open(f).convert('RGBA').resize((sz - 2 * PAD, sz - 2 * PAD), Image.LANCZOS)
        big = im.resize((sz, sz), Image.LANCZOS); big.paste(im, (PAD, PAD))
        atl[ai].paste(big, (cx + x0, cy + y0))
    # UV → atlas (convention three : v vers le haut, image retournée au chargement)
    uv = np.array(av['uv'], dtype=np.float64).reshape(-1, 2); sl = np.array(av['slot'])
    C3 = np.array([cell(k) for k in range(7)])
    ox = cx + C3[sl, 0] + PAD; oy = cy + C3[sl, 1] + PAD; ss = C3[sl, 2] - 2 * PAD
    U = (ox + uv[:, 0] * ss) / A; V = 1 - (oy + (1 - uv[:, 1]) * ss) / A
    t = np.clip(np.round(np.stack([U, V], 1) * 65535), 0, 65535).astype(np.uint16)
    P = np.array(av['pos']).reshape(-1, 3); mn, mx = P.min(0), P.max(0)
    q = np.round((P - mn) / np.maximum(mx - mn, 1e-6) * 65534 - 32767).astype(np.int16)
    n = np.clip(np.round(np.array(av['nrm']).reshape(-1, 3) * 127), -127, 127).astype(np.int8)
    s = np.concatenate([np.array(av['si'], np.uint8).reshape(-1, 4), np.array(av['sw'], np.uint8).reshape(-1, 4)], 1)
    b64 = lambda a: base64.b64encode(a.tobytes()).decode()
    kind = av['name'].rsplit('_', 1)[0]
    out.append({'n': av['name'], 'k': kind, 'f': 1 if av['female'] else 0, 'g': av['g'], 'a': ai, 'mn': [round(float(v), 5) for v in mn], 'mx': [round(float(v), 5) for v in mx],
                'p': b64(q), 'q': b64(n), 't': b64(t), 's': b64(s), 'l': [b64(np.array(l, np.uint16)) for l in av['lods']]})
atl_uri = []
for i, im in enumerate(atl):
    buf = io.BytesIO(); im.save(buf, 'WEBP', quality=84, method=6); atl_uri.append('data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode())
    print('atlas', i, len(buf.getvalue()) // 1024, 'Ko'); im.convert('RGB').resize((1024, 1024)).save('atlas%d_preview.jpg' % i, quality=80)
js = '/* Personnages Microsoft Rocketbox (github.com/microsoft/Microsoft-Rocketbox), licence MIT — Copyright (c) Microsoft Corporation.\n   Maillages repliés sur le squelette du jeu et textures regroupées en atlas WebP par tools/rocketbox (build.mjs, pack.py). */\nconst RB_PEOPLE = ' + json.dumps({'atlases': atl_uri, 'av': out}, separators=(',', ':')) + ';\n'
open('../../vendor/rb_people.js', 'w').write(js)
print('vendor/rb_people.js', len(js) // 1024, 'Ko', len(out), 'avatars')
