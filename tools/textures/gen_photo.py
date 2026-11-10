#!/usr/bin/env python3
"""v38 : textures photographiques CC0 (Poly Haven, https://polyhaven.com, licence CC0 1.0) pour Asphalte.

Pour chaque matériau : couleur (Diffuse 1k) et relief (Displacement 1k) téléchargés via l'API publique de Poly Haven,
corrigés (balance des blancs neutre pour les matériaux teintés par le jeu, désaturation de l'asphalte), puis
réencodés au format attendu par le jeu (WebP 1024 px : couleur sRGB + hauteur normalisée h0..h1).
Les matériaux sans équivalent photo convaincant gardent leur version générée (tools/textures/gen_*.py).

Usage : python3 gen_photo.py <dossier_cache>   (réécrit vendor/bld_textures.js et vendor/ground_textures.js)
"""
import sys, os, io, json, base64, urllib.request
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

UA = {'User-Agent': 'Asphalte-texture-build/1.0 (CC0 game textures)'}
CACHE = sys.argv[1] if len(sys.argv) > 1 else 'cache'
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
N = 1024

def J(u): return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60))
def get(asset, kind):
    os.makedirs(CACHE, exist_ok=True)
    files = J(f'https://api.polyhaven.com/files/{asset}')
    node = files[kind]['1k']; fmt = 'jpg' if 'jpg' in node else 'png'
    p = os.path.join(CACHE, f'{asset}_{kind}.{fmt}')
    if not os.path.exists(p):
        open(p, 'wb').write(urllib.request.urlopen(urllib.request.Request(node[fmt]['url'], headers=UA), timeout=180).read())
    return p

def srgb2lin(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def lin2srgb(c): return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 0), 1 / 2.4) - 0.055)

def build(spec):
    name, asset = spec['name'], spec['asset']
    col = np.asarray(Image.open(get(asset, 'Diffuse')).convert('RGB').resize((N, N), Image.LANCZOS), np.float32) / 255
    lin = srgb2lin(col)
    if spec.get('neutral'):      # balance des blancs neutre (le jeu teinte ce matériau avec la couleur du mur)
        m = lin.reshape(-1, 3).mean(0); lin = lin * (m.mean() / np.maximum(m, 1e-4))
    if spec.get('desat'):
        l = (lin * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True); lin = l + (lin - l) * (1 - spec['desat'])
    if spec.get('gain'): lin = lin * spec['gain']
    if spec.get('flatten'):     # atténue les grandes taches (évite la répétition visible d'une tuile à l'autre)
        L = (lin * [0.2126, 0.7152, 0.0722]).sum(-1); big = gaussian_filter(L, N / 10, mode='wrap'); lin = lin * ((L.mean() + (big - L.mean()) * (1 - spec['flatten'])) / np.maximum(big, 1e-4))[..., None]
    col = np.clip(lin2srgb(np.clip(lin, 0, 1)), 0, 1)
    try:
        h = np.asarray(Image.open(get(asset, 'Displacement')).convert('L').resize((N, N), Image.LANCZOS), np.float32) / 255
    except Exception:
        L = (col * [0.3, 0.59, 0.11]).sum(-1); h = L - gaussian_filter(L, 24, mode='wrap') + 0.5
    h = h - gaussian_filter(h, N / 8, mode='wrap') + 0.5   # relief local seulement (pas de pente d'ensemble)
    h0, h1 = 0.5 - spec.get('hr', 0.2), 0.5 + spec.get('hr', 0.2)
    hn = np.clip((h - h.min()) / max(1e-6, h.max() - h.min()), 0, 1)
    b = io.BytesIO(); Image.fromarray((col * 255).round().astype(np.uint8), 'RGB').save(b, 'WEBP', quality=88, method=6)
    b2 = io.BytesIO(); Image.fromarray((hn * 255).round().astype(np.uint8), 'L').convert('RGB').save(b2, 'WEBP', quality=90, method=6)
    print(f'{name:10s} {asset:28s} couleur {len(b.getvalue()) / 1024:6.0f} Ko  relief {len(b2.getvalue()) / 1024:6.0f} Ko', flush=True)
    e = {'name': name, 'h0': h0, 'h1': h1, 'size': spec['size'], 'tint': spec['tint'], 'rough': spec['rough'], 'relief': spec['relief'],
         'data': 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode(), 'hgt': 'data:image/webp;base64,' + base64.b64encode(b2.getvalue()).decode(), 'src': 'Poly Haven ' + asset + ' (CC0)'}
    return e, Image.fromarray((col * 255).astype(np.uint8)).resize((192, 192))

BLD = [
    dict(name='enduit', asset='painted_plaster_wall', size=2.0, tint=1.0, rough=0.9, relief=1.4, neutral=True, flatten=0.6),
    dict(name='crepi', asset='white_stucco_02', size=1.2, tint=1.0, rough=0.95, relief=1.6, neutral=True, flatten=0.5),
    dict(name='brique', asset='brick_wall_001', size=3.0, tint=0.1, rough=0.88, relief=1.0, flatten=0.4),
    dict(name='brique_cl', asset='brick_wall_02', size=2.0, tint=0.12, rough=0.88, relief=1.0, flatten=0.4),
    dict(name='pierre', asset='white_sandstone_blocks_02', size=2.0, tint=0.45, rough=0.85, relief=1.0, flatten=0.5),
    dict(name='beton', asset='concrete_slab_wall', size=2.0, tint=0.8, rough=0.9, relief=0.8, neutral=True, flatten=0.5),
    dict(name='bardage', asset='weathered_plank_siding', size=1.2, tint=0.35, rough=0.75, relief=1.0),
    dict(name='bac_acier', asset='corrugated_iron_02', size=2.0, tint=1.0, rough=0.45, relief=1.0, neutral=True, flatten=0.6),
    dict(name='tuiles', asset='clay_roof_tiles', size=3.0, tint=0.55, rough=0.8, relief=1.3, flatten=0.4),
    dict(name='ardoise', asset='roof_slates_02', size=3.0, tint=0.35, rough=0.65, relief=1.0, flatten=0.4),
    dict(name='gravier', asset='gravel_stones', size=2.0, tint=0.6, rough=0.95, relief=1.0),
    dict(name='moellons', asset='stone_wall', size=2.0, tint=0.35, rough=0.92, relief=1.3, flatten=0.3),
    # v43 : maisons américaines (clins de bois peints, bardeaux) et toits parisiens en zinc
    dict(name='clin', asset='blue_painted_planks', size=1.6, tint=1.0, rough=0.8, relief=1.4, neutral=True, desat=0.6, flatten=0.5),
    dict(name='bardeaux', asset='grey_roof_01', size=2.4, tint=0.5, rough=0.85, relief=1.3, neutral=True, flatten=0.5),
    dict(name='zinc', asset='blue_metal_plate', size=2.4, tint=1.0, rough=0.45, relief=0.8, neutral=True, desat=0.8, flatten=0.6),
]
GND = [
    dict(name='terre', asset='dirt', size=2.5, tint=0.5, rough=0.95, relief=1.2, flatten=0.5),
    dict(name='roche', asset='rock_boulder_dry', size=4.0, tint=0.25, rough=0.9, relief=1.6),
    dict(name='eboulis', asset='rock_ground', size=1.6, tint=0.2, rough=0.95, relief=1.4),
    dict(name='asphalte', asset='worn_asphalt', size=2.5, tint=0.0, rough=0.9, relief=0.7, desat=0.85, gain=1.25, flatten=0.6),
    dict(name='dalles', asset='concrete_pavement', size=1.6, tint=0.3, rough=0.85, relief=1.0, flatten=0.5),
    dict(name='sable', asset='sand_01', size=1.6, tint=0.4, rough=0.95, relief=0.8, flatten=0.5),
]

def rewrite(path, var, specs, keep, header):
    s = open(path).read(); o = json.loads(s[s.index('{'):s.rindex('}') + 1])
    by = {m['name']: m for m in o['mats']}; prev = []
    for sp in specs:
        if sp['name'] in keep: continue
        e, im = build(sp); by[sp['name']] = e; prev.append(im)
    names = [m['name'] for m in o['mats']] + [sp['name'] for sp in specs if sp['name'] not in [m['name'] for m in o['mats']]]
    o['mats'] = [by[n] for n in names]   # v43 : nouveaux matériaux ajoutés à la fin
    open(path, 'w').write(header + '\nconst ' + var + ' = ' + json.dumps(o, separators=(',', ':')) + ';\n')
    return prev

if __name__ == '__main__':
    keep = set(os.environ.get('KEEP', '').split(','))
    p1 = rewrite(os.path.join(ROOT, 'vendor', 'bld_textures.js'), 'BLD_TEX', BLD, keep, '/* Textures des bâtiments : photos CC0 de Poly Haven (polyhaven.com) converties par tools/textures/gen_photo.py ; « alu » reste une création originale (gen_textures.py). */')
    p2 = rewrite(os.path.join(ROOT, 'vendor', 'ground_textures.js'), 'GND_TEX', GND, keep, '/* Textures de sol : photos CC0 de Poly Haven (polyhaven.com) converties par tools/textures/gen_photo.py ; « herbe » reste une création originale (gen_ground.py). */')
    prev = p1 + p2; sheet = Image.new('RGB', (192 * 6, 192 * ((len(prev) + 5) // 6)))
    for k, im in enumerate(prev): sheet.paste(im, ((k % 6) * 192, (k // 6) * 192))
    sheet.save(os.path.join(os.path.dirname(__file__), 'preview_photo.png'))
