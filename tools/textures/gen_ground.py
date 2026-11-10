#!/usr/bin/env python3
"""Textures de sol pour Asphalte (v29) — création originale, entièrement procédurale (aucune photo).

Même format que gen_textures.py : image carrée raccordable, RGB = albédo (sRGB), A = hauteur.
Couches : herbe, terre, roche, éboulis, asphalte, dalles de trottoir, sable.
Sortie : vendor/ground_textures.js (WebP en base64) + aperçu tools/textures/preview_ground.png
"""
import numpy as np, io, base64, json, os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from gen_textures import fbm, wrap_blur, voronoi, norm01, srgb, lerp, bevel, chips, N
from scipy.spatial import cKDTree

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'vendor', 'ground_textures.js')

def strokes(seed, count, length, width, n=N, angle=None, spread=np.pi):
    """Traits fins orientés (brins d'herbe vus de dessus) : impulsions étirées le long d'une direction aléatoire."""
    r = np.random.default_rng(seed)
    out = np.zeros((n, n), np.float32)
    ys, xs = r.random(count) * n, r.random(count) * n
    ang = (r.random(count) - 0.5) * spread + (angle if angle is not None else 0)
    L = length * (0.6 + 0.8 * r.random(count))
    steps = int(np.ceil(length * 1.4))
    for k in range(steps):
        t = k / max(1, steps - 1)
        px = (xs + np.cos(ang) * L * t).astype(int) % n; py = (ys + np.sin(ang) * L * t).astype(int) % n
        np.add.at(out, (py, px), (1 - t * 0.6) * r.uniform(0.5, 1.0, count))
    return wrap_blur(out, width)

def mat_grass(seed):
    n = N
    big = fbm(seed, 2.6, kmin=1); mid = fbm(seed + 1, 2.0, kmin=5); fine = fbm(seed + 2, 1.0, kmin=90)
    bl = sum(strokes(seed + 10 + k, 26000, 9, 0.6) for k in range(3))
    bl = norm01(np.minimum(bl, np.percentile(bl, 99.5)))
    gaps = np.clip(0.55 - bl, 0, 1)
    dry = np.clip(fbm(seed + 3, 2.2, kmin=2) - 0.6, 0, 1.5) / 1.5
    clover = np.clip(fbm(seed + 4, 1.4, kmin=14) - 1.7, 0, 1)
    soil = np.clip(fbm(seed + 5, 1.8, kmin=6) - 2.1, 0, 1)
    g1, g2, g3 = srgb([86, 116, 52]), srgb([120, 142, 62]), srgb([150, 146, 84])
    c = lerp(g1[None, None], g2[None, None], np.clip(0.5 + 0.3 * mid + 0.4 * (bl - 0.5), 0, 1)[..., None])
    c = lerp(c, g3[None, None] * np.ones_like(c), (dry * 0.7)[..., None])
    c = lerp(c, srgb([70, 104, 48])[None, None] * np.ones_like(c), (clover * 0.6)[..., None])
    c = lerp(c, srgb([104, 86, 60])[None, None] * np.ones_like(c), np.clip(soil * 1.2 + gaps * 0.35, 0, 0.8)[..., None])
    c *= (0.86 + 0.06 * big + 0.05 * fine + 0.18 * bl)[..., None]
    h = 0.4 + 0.35 * bl + 0.02 * mid - 0.1 * soil
    return c, h

def mat_soil(seed):
    n = N
    big = fbm(seed, 2.4, kmin=1); mid = fbm(seed + 1, 1.8, kmin=8); fine = fbm(seed + 2, 0.8, kmin=120)
    f1, f2, ci, k = voronoi(seed + 3, 220)
    clod = wrap_blur(np.clip((f2 - f1) * n / 10.0, 0, 1) ** 0.5, 2.5)
    r = np.random.default_rng(seed)
    tone = wrap_blur(r.normal(1, 0.05, k)[ci], 4.0)
    peb = voronoi(seed + 4, 2600)
    pebm = np.clip(1 - peb[0] * n / 3.2, 0, 1) * (np.random.default_rng(seed + 5).random(peb[3])[peb[2]] < 0.35)
    crack = np.clip(1 - (f2 - f1) * n / 1.3, 0, 1) * np.clip(fbm(seed + 6, 2.0, kmin=2) - 0.8, 0, 1)
    wet = np.clip(fbm(seed + 7, 2.4, kmin=2) * 0.5 + 0.5, 0, 1)
    c = col_soil = lerp(srgb([118, 92, 64])[None, None] * np.ones((n, n, 3)), srgb([88, 68, 48])[None, None] * np.ones((n, n, 3)), wet[..., None])
    c = c * (tone * (0.85 + 0.15 * clod) * (0.95 + 0.05 * mid + 0.04 * fine))[..., None]
    c = lerp(c, srgb([150, 140, 124])[None, None] * np.ones_like(c), (pebm * 0.85)[..., None])
    c *= (1 - 0.45 * crack)[..., None]
    h = 0.45 + 0.08 * clod + 0.02 * mid + 0.012 * fine + 0.18 * pebm - 0.15 * crack
    return c, h

def mat_rock(seed):
    """Roche naturelle de falaise : bruit « crêté » multi-échelles, strates ondulées, fines fissures, ocres et lichens."""
    n = N
    yy, xx = np.mgrid[0:n, 0:n] / n
    def ridged(sd, kmin, beta=2.0):
        return 1 - np.abs(np.tanh(fbm(sd, beta, kmin=kmin) * 0.8))
    warp = fbm(seed, 2.4, kmin=1) * 0.06 + fbm(seed + 1, 2.0, kmin=5) * 0.01
    strata = np.sin((yy + warp) * np.pi * 2 * 7) * 0.5 + 0.5
    r1 = ridged(seed + 2, 2); r2 = ridged(seed + 3, 6); r3 = ridged(seed + 4, 18, 1.6)
    relief = 0.5 * r1 + 0.32 * r2 + 0.18 * r3
    f1, f2, ci, k = voronoi(seed + 5, 40, jitter=1.0)
    crack = np.clip(1 - (f2 - f1) * n / 1.1, 0, 1) * np.clip(fbm(seed + 6, 2.0, kmin=3) + 0.3, 0, 1)
    fine = fbm(seed + 7, 1.0, kmin=90); pores = fbm(seed + 8, 0.4, kmin=220)
    ox = np.clip(fbm(seed + 9, 2.4, kmin=2) - 0.5, 0, 1.4) / 1.4
    lich = np.clip(fbm(seed + 10, 1.6, kmin=10) - 1.6, 0, 1)
    dark = np.clip(fbm(seed + 11, 2.2, kmin=3, aniso=(np.pi / 2, 5.0)) - 0.8, 0, 1)   # coulures sombres verticales
    lum = 0.62 + 0.28 * relief + 0.06 * strata + 0.04 * fine
    c = np.repeat(lum[..., None], 3, 2) * srgb([150, 144, 134])[None, None]
    c = lerp(c, c * srgb([255, 214, 168])[None, None] * 1.05, (ox * 0.55)[..., None])
    c = lerp(c, srgb([150, 156, 118])[None, None] * np.ones_like(c), (lich * 0.45)[..., None])
    c *= (1 - 0.5 * crack - 0.25 * dark - 0.15 * (pores > 2.6))[..., None]
    h = 0.3 + 0.45 * relief + 0.04 * strata + 0.01 * fine - 0.18 * crack
    return c, h

def mat_scree(seed):
    """Éboulis / gravier de chemin : cailloux bombés de tailles variées."""
    n = N
    r = np.random.default_rng(seed)
    c = np.zeros((n, n, 3), np.float32); h = np.full((n, n), 0.25, np.float32)
    for cnt, sz in ((700, 1.0), (2400, 0.55), (7000, 0.3)):
        f1, f2, ci, k = voronoi(seed + int(cnt), cnt, jitter=1.0)
        edge = (f2 - f1) * n
        dome = np.clip(edge / (n / np.sqrt(cnt) * 0.45), 0, 1) ** 0.6
        keep = r.random(k)[ci] < 0.75
        tone = r.normal(1, 0.12, k)[ci]
        pal = np.array([srgb([150, 146, 138]), srgb([122, 116, 108]), srgb([170, 160, 140]), srgb([104, 100, 96])])
        pc = pal[r.integers(0, 4, k)][ci] * tone[..., None]
        hh = 0.3 + 0.4 * dome * sz
        m = keep & (hh > h)
        h = np.where(m, hh, h); c = np.where(m[..., None], pc * (0.7 + 0.35 * dome)[..., None], c)
    dirt = srgb([96, 84, 68])
    c = np.where((h <= 0.25)[..., None], dirt[None, None] * (0.8 + 0.2 * fbm(seed + 9, 1.0, kmin=60))[..., None], c)
    return c, h

def mat_asphalt(seed):
    """Enrobé : granulats clairs dans un liant sombre, usure, fissures, reprises."""
    n = N
    r = np.random.default_rng(seed)
    big = fbm(seed, 2.4, kmin=1); mid = fbm(seed + 1, 1.6, kmin=12)
    agg = np.zeros((n, n), np.float32)
    for cnt, rad in ((90000, 1.0), (30000, 1.6)):
        imp = np.zeros((n, n), np.float32); ys, xs = r.integers(0, n, cnt), r.integers(0, n, cnt)
        np.add.at(imp, (ys, xs), r.uniform(0.4, 1.0, cnt)); agg += np.minimum(wrap_blur(imp, rad) * rad * rad * 5, 1)
    agg = norm01(agg)
    f1, f2, ci, k = voronoi(seed + 3, 30)
    crack = np.clip(1 - (f2 - f1) * n / 1.4, 0, 1) * np.clip(fbm(seed + 4, 2.2, kmin=2) - 1.2, 0, 1)
    patch = np.clip(fbm(seed + 5, 2.8, kmin=1) - 1.1, 0, 1) > 0.05
    oil = np.clip(fbm(seed + 6, 2.0, kmin=4) - 1.9, 0, 1)
    lum = 0.28 + 0.16 * agg + 0.03 * big + 0.02 * mid
    lum = np.where(patch, lum * 0.9, lum) * (1 - 0.5 * crack) * (1 - 0.25 * oil)
    c = np.repeat(lum[..., None], 3, 2) * srgb([255, 250, 244])[None, None]
    h = 0.45 + 0.12 * agg + 0.01 * mid - 0.25 * crack - 0.02 * patch
    return c, h

def mat_pavers(seed):
    """Trottoir en dalles de béton 60 × 60 cm (tuile 3 m) : joints, dalles un peu différentes, taches, éclats."""
    n = N
    r = np.random.default_rng(seed)
    nd = 5
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    cs = n / nd
    ix, iy = np.floor(xx / cs).astype(int), np.floor(yy / cs).astype(int)
    fx, fy = xx - ix * cs, yy - iy * cs
    d = np.minimum(np.minimum(fx, cs - fx), np.minimum(fy, cs - fy)) - 1.6
    bid = iy * nd + ix
    tone = r.normal(1, 0.045, nd * nd)[bid]; tilt = r.normal(0, 0.006, nd * nd)[bid]
    big = fbm(seed, 2.2, kmin=1); fine = fbm(seed + 1, 0.8, kmin=150); mid = fbm(seed + 2, 1.6, kmin=12)
    gum = (fbm(seed + 3, 0.2, kmin=200) > 3.1).astype(np.float32)
    gum = np.clip(wrap_blur(gum, 1.6) * 6, 0, 1)
    stain = np.clip(fbm(seed + 4, 2.4, kmin=2) - 0.9, 0, 1)
    bv = bevel(d, 3.0); ch_ = chips(d, seed + 5, 24, 0.4, 5.0)
    lum = (0.7 + 0.035 * big + 0.02 * mid + 0.02 * fine) * tone * (1 - 0.12 * stain) * (1 - 0.35 * gum)
    c = np.repeat(lum[..., None], 3, 2) * srgb([214, 210, 202])[None, None]
    joint = srgb([96, 94, 90])[None, None] * np.ones_like(c)
    c = np.where((d > 0)[..., None], lerp(joint, c, np.clip(bv * 2, 0, 1)[..., None]), joint) * (1 - 0.15 * ch_)[..., None]
    h = np.where(d > 0, lerp(0.35, 0.6 + tilt + 0.006 * fine, bv) - 0.08 * ch_, 0.32)
    return c, h

def mat_sand(seed):
    n = N
    rip = fbm(seed, 2.6, kmin=6, aniso=(0.3, 6.0)); big = fbm(seed + 1, 2.4, kmin=1); fine = fbm(seed + 2, 0.4, kmin=200)
    shell = np.clip(fbm(seed + 3, 0.6, kmin=120) - 2.6, 0, 1)
    lum = 0.82 + 0.05 * rip + 0.04 * big + 0.04 * fine
    c = np.repeat(lum[..., None], 3, 2) * srgb([222, 204, 166])[None, None]
    c = lerp(c, srgb([240, 236, 226])[None, None] * np.ones_like(c), (shell * 0.6)[..., None])
    h = 0.5 + 0.06 * rip + 0.01 * fine
    return c, h

# nom, fonction, graine, taille de tuile (m), part de teinte (couleur du sol du jeu), rugosité, relief
MATS = [
    ('herbe',    mat_grass,  31, 3.0, 0.85, 0.95, 1.0),
    ('terre',    mat_soil,   32, 3.0, 0.5, 0.95, 1.2),
    ('roche',    mat_rock,   33, 7.0, 0.25, 0.9, 1.6),
    ('eboulis',  mat_scree,  34, 2.4, 0.2, 0.95, 1.4),
    ('asphalte', mat_asphalt, 35, 4.0, 0.0, 0.9, 0.7),
    ('dalles',   mat_pavers, 36, 3.0, 0.3, 0.85, 1.0),
    ('sable',    mat_sand,   37, 3.0, 0.4, 0.95, 0.8),
]

def main():
    entries, previews = [], []
    for name, fn, seed, size_m, tint, rough, relief in MATS:
        a, h = fn(seed)
        a = np.clip(a, 0, 1); h = np.clip(h, 0, 1)
        im = Image.fromarray((a * 255).round().astype(np.uint8), 'RGB')
        h0, h1 = float(h.min()), float(h.max())
        hm = Image.fromarray(((h - h0) / max(1e-6, h1 - h0) * 255).round().astype(np.uint8), 'L').convert('RGB')
        buf = io.BytesIO(); im.save(buf, 'WEBP', quality=84, method=6); b = buf.getvalue()
        buf2 = io.BytesIO(); hm.save(buf2, 'WEBP', quality=76, method=6); b2 = buf2.getvalue()
        entries.append({'name': name, 'h0': round(h0, 4), 'h1': round(h1, 4), 'size': size_m, 'tint': tint, 'rough': rough, 'relief': relief,
                        'data': 'data:image/webp;base64,' + base64.b64encode(b).decode(), 'hgt': 'data:image/webp;base64,' + base64.b64encode(b2).decode()})
        print(f'{name:10s} albédo {len(b) / 1024:6.1f} Ko  hauteur {len(b2) / 1024:6.1f} Ko', flush=True)
        previews.append(im.resize((256, 256), Image.LANCZOS))
    js = '/* Textures de sol (herbe, terre, roche, éboulis, asphalte, dalles, sable) : création originale, générée par tools/textures/gen_ground.py (aucune source externe). */\n'
    js += 'const GND_TEX = ' + json.dumps({'n': N, 'mats': entries}) + ';\n'
    open(OUT, 'w').write(js)
    sheet = Image.new('RGB', (256 * 4, 256 * 2))
    for k, p in enumerate(previews): sheet.paste(p, ((k % 4) * 256, (k // 4) * 256))
    sheet.save(os.path.join(os.path.dirname(__file__), 'preview_ground.png'))
    print('total', round(len(js) / 1024), 'Ko')

if __name__ == '__main__':
    main()
