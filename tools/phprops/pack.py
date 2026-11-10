# Atlas des textures (WebP) + géométrie quantifiée → vendor/ph_props.js (format proche de PROP_DATA)
import json, base64, io, math, struct, os
from PIL import Image, ImageFilter
import numpy as np
P = json.load(open('cache/parts.json'))
NAMES = {'Barrel_01': 'ph_barrel', 'wooden_crate_01': 'ph_crate', 'plastic_crate_01': 'ph_crate_plastic', 'concrete_road_barrier': 'ph_barrier', 'ocean_buoy': 'ph_buoy', 'lifebuoy': 'ph_lifebuoy',
  'utility_box_01': 'ph_utility_box', 'exterior_aircon_unit': 'ph_aircon', 'modular_street_seating': 'ph_bench', 'metal_trash_can': 'ph_trash', 'WetFloorSign_01': 'ph_wet_sign', 'CoffeeCart_01': 'ph_coffee_cart',
  'security_camera_01': 'ph_camera', 'hand_truck': 'ph_hand_truck', 'cardboard_box_01': 'ph_cardboard', 'steel_frame_shelves_01': 'ph_shelves', 'modern_arm_chair_01': 'ph_armchair', 'CashRegister_01': 'ph_register',
  'anthurium_botany_01': 'ph_plant_anthurium', 'calathea_orbifolia_01': 'ph_plant_calathea'}
LEAF = {'anthurium_botany_01', 'calathea_orbifolia_01'}
# textures utilisées (et étendue d'UV pour les textures répétées)
tex = {}
for a, parts in P.items():
    for p in parts:
        k = (a, p['tex']) if p['tex'] else (a, 'solid:%.3f,%.3f,%.3f' % tuple(p['fac'][:3]))
        r = tex.setdefault(k, [0, 0, 1, 1])
        r[2] = max(r[2], math.ceil(p['uvr'][2] - 1e-3)); r[3] = max(r[3], math.ceil(p['uvr'][3] - 1e-3))
keys = sorted(tex.keys(), key=lambda k: (k[0], k[1]))
G = math.ceil(math.sqrt(len(keys))); A = 2048; S = A // G; PAD = 6
atlas = Image.new('RGBA', (A, A), (128, 128, 128, 255)); slot = {}
for i, k in enumerate(keys):
    gx, gy = i % G, i // G; x0, y0 = gx * S, gy * S
    nu, nv = tex[k][2], tex[k][3]
    if k[1].startswith('solid:'):
        c = [int(min(1, max(0, float(v))) ** (1 / 2.2) * 255) for v in k[1][6:].split(',')]; img = Image.new('RGB', (S, S), tuple(c))
    else:
        src = Image.open('cache/%s/%s' % k).convert('RGB')
        # opacité (grille de climatiseur) : canal alpha
        op = 'cache/%s/%s' % (k[0], k[1].replace('_diff_', '_opacity_'))
        tile = src.resize(((S - 2 * PAD) // max(nu, 1) + 1, (S - 2 * PAD) // max(nv, 1) + 1), Image.LANCZOS)
        img = Image.new('RGB', ((S - 2 * PAD), (S - 2 * PAD)))
        for u in range(nu):
            for v in range(nv): img.paste(tile, (u * (S - 2 * PAD) // nu, v * (S - 2 * PAD) // nv))
        if os.path.exists(op) and not os.path.exists(op + '.placeholder'):
            a = Image.open(op).convert('L').resize(img.size, Image.LANCZOS); img = img.convert('RGBA'); img.putalpha(a)
        big = Image.new(img.mode, (S, S)); big.paste(img.resize((S, S), Image.LANCZOS), (0, 0)); big.paste(img, (PAD, PAD)); img = big
    atlas.paste(img.convert('RGBA'), (x0, y0))
    slot[k] = (x0 + PAD, y0 + PAD, S - 2 * PAD, nu, nv)
buf = io.BytesIO(); atlas.save(buf, 'WEBP', quality=86, method=6); webp = base64.b64encode(buf.getvalue()).decode()
print('atlas', G, 'x', G, 'slots', len(keys), 'size KB', len(buf.getvalue()) // 1024)
atlas.convert('RGB').resize((1024, 1024)).save('atlas_preview.jpg', quality=80)
props = {}
for a, parts in P.items():
    pos, nrm, uv, idx = [], [], [], []
    for p in parts:
        k = (a, p['tex']) if p['tex'] else (a, 'solid:%.3f,%.3f,%.3f' % tuple(p['fac'][:3]))
        sx, sy, ss, nu, nv = slot[k]; base = len(pos) // 3
        pos += p['pos']; nrm += p['nrm']
        for i in range(0, len(p['uv']), 2):
            u, v = p['uv'][i] / nu, p['uv'][i + 1] / nv
            u = min(max(u, 0), 1); v = min(max(v, 0), 1)
            uv += [(sx + u * ss) / A, 1 - (sy + v * ss) / A]   # glTF : v vers le bas ; texture three flipY
        idx += [base + j for j in p['idx']]
    P3 = np.array(pos, dtype=np.float64).reshape(-1, 3)
    mn, mx = P3.min(0), P3.max(0); rng_ = np.maximum(mx - mn, 1e-6)
    q = np.round((P3 - mn) / rng_ * 65534 - 32767).astype(np.int16)
    n = np.clip(np.round(np.array(nrm).reshape(-1, 3) * 127), -127, 127).astype(np.int8)
    t = np.clip(np.round(np.array(uv).reshape(-1, 2) * 65535), 0, 65535).astype(np.uint16)
    w = 4 if len(pos) // 3 > 65535 else 2
    ii = np.array(idx, dtype=np.uint32 if w == 4 else np.uint16)
    props[NAMES[a]] = {'mn': [round(float(v), 4) for v in mn], 'mx': [round(float(v), 4) for v in mx], 'p': base64.b64encode(q.tobytes()).decode(), 'n': base64.b64encode(n.tobytes()).decode(), 't': base64.b64encode(t.tobytes()).decode(), 'i': base64.b64encode(ii.tobytes()).decode(), 'w': w, 'leaf': a in LEAF, 'src': 'Poly Haven ' + a + ' (CC0)'}
js = '/* Objets 3D photoréalistes de Poly Haven (polyhaven.com), licence CC0 : simplifiés (meshoptimizer), textures regroupées en un atlas WebP.\n   Convertis par tools/phprops (fetch.py, build.mjs, pack.py). */\nconst PH_PROPS = ' + json.dumps({'atlas': 'data:image/webp;base64,' + webp, 'props': props}, separators=(',', ':')) + ';\n'
open('../../vendor/ph_props.js', 'w').write(js)
print('vendor/ph_props.js KB', len(js) // 1024, 'tris', sum(len(base64.b64decode(v['i'])) // (v['w'] * 3) for v in props.values()))
