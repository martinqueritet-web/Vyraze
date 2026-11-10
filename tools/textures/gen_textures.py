#!/usr/bin/env python3
"""Textures de matériaux de bâtiments pour Asphalte — création originale, entièrement procédurale.

Chaque matériau est une image carrée raccordable (bords qui se répètent sans couture) :
  RGB = albédo (sRGB), A = hauteur (0..1, 0,5 = plan du mur).
Les normales, la rugosité et l'occlusion sont déduites de la hauteur au chargement du jeu.
Aucune photo ni texture externe : tout vient de bruits périodiques (FFT), de cellules de Voronoï
périodiques et de motifs d'appareillage (briques, pierres, tuiles...).

Sortie : vendor/bld_textures.js (WebP en base64) + aperçu tools/textures/preview.png
"""
import numpy as np, io, base64, json, sys, os
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates

N = int(os.environ.get('TEX_N', 1024))
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'vendor', 'bld_textures.js')

# ------------------------------------------------------------------ bruits périodiques
def _k(n):
    f = np.fft.fftfreq(n) * n
    kx, ky = np.meshgrid(f, f)
    return kx, ky

def fbm(seed, beta=2.0, kmin=1.0, kmax=None, aniso=None, n=N):
    """Bruit fractal raccordable : spectre en 1/k^beta, bande [kmin, kmax] (en cycles par tuile)."""
    r = np.random.default_rng(seed)
    w = r.standard_normal((n, n))
    kx, ky = _k(n)
    if aniso is not None:   # (angle, rapport) : étirement le long de l'angle
        a, s = aniso
        u = kx * np.cos(a) + ky * np.sin(a); v = -kx * np.sin(a) + ky * np.cos(a)
        k = np.sqrt((u * s) ** 2 + v ** 2)
    else:
        k = np.sqrt(kx ** 2 + ky ** 2)
    filt = np.where(k < 1e-6, 0.0, 1.0 / np.maximum(k, 1e-6) ** (beta / 1.0))
    filt *= (k >= kmin)
    if kmax is not None: filt *= np.exp(-np.maximum(0, k - kmax) ** 2 / (0.25 * kmax ** 2 + 1e-6))
    out = np.real(np.fft.ifft2(np.fft.fft2(w) * filt))
    out -= out.mean(); out /= (out.std() + 1e-9)
    return out

def wrap_blur(a, s):
    return gaussian_filter(a, s, mode='wrap')

def voronoi(seed, npts, n=N, jitter=1.0):
    """Cellules périodiques : F1, F2 (en fraction de tuile), indice de cellule."""
    r = np.random.default_rng(seed)
    g = int(np.ceil(np.sqrt(npts)))
    gx, gy = np.meshgrid(np.arange(g), np.arange(g))
    pts = (np.stack([gx.ravel(), gy.ravel()], 1) + 0.5 + (r.random((g * g, 2)) - 0.5) * jitter) / g
    pts %= 1.0
    tree = cKDTree(pts, boxsize=1.0)
    yy, xx = np.mgrid[0:n, 0:n] / n
    d, i = tree.query(np.stack([xx.ravel(), yy.ravel()], 1), k=2)
    return d[:, 0].reshape(n, n), d[:, 1].reshape(n, n), i[:, 0].reshape(n, n), len(pts)

def norm01(a):
    a = a - a.min(); return a / (a.max() + 1e-9)

def srgb(c):  # couleurs données en sRGB 0..255
    return np.array(c, np.float32) / 255.0

def lerp(a, b, t):
    return a + (b - a) * t

def col_field(base, var, t):
    """base (3,) + var (3,) * t (n,n) -> (n,n,3)"""
    return base[None, None, :] + var[None, None, :] * t[..., None]

# ------------------------------------------------------------------ appareillages
def brick_layout(n, courses, per_row, mortar, seed, half_offset=0.5, header_every=0):
    """Renvoie : masque brique (0..1 avec biseau), id de brique, coordonnées locales, distance au joint."""
    r = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    ch = n / courses
    row = np.floor(yy / ch).astype(int)
    fy = (yy - row * ch)
    off = (row % 2) * half_offset
    bw = n / per_row
    xs = xx / bw + off
    colb = np.floor(xs).astype(int) % per_row
    fx = (xs - np.floor(xs)) * bw
    # petites irrégularités de pose : décalage aléatoire de chaque joint vertical
    jit = r.normal(0, 0.035, (courses, per_row)) * bw
    # distance au bord de la brique (en pixels)
    mpx = mortar
    dx = np.minimum(fx, bw - fx)
    dy = np.minimum(fy, ch - fy)
    d = np.minimum(dx, dy) - mpx / 2
    bid = row * per_row + colb
    return d, bid, fx, fy, bw, ch, row, colb

def bevel(d, w):
    """Profil arrondi du bord : 0 dans le joint, 1 au cœur de l'élément."""
    t = np.clip(d / w, 0, 1)
    return np.sin(t * np.pi / 2) ** 0.8

def chips(d, seed, scale, amount, w):
    """Épaufrures sur les arêtes : on ronge le bord là où un bruit dépasse un seuil."""
    nz = fbm(seed, 1.6, kmin=scale)
    edge = np.clip(1 - d / w, 0, 1)
    return np.clip((nz - (1.6 - amount)) * 2, 0, 1) * edge

# ------------------------------------------------------------------ matériaux
def mat_plaster_smooth(seed):
    n = N
    big = fbm(seed, 2.4, kmin=1); mid = fbm(seed + 1, 1.8, kmin=6); fine = fbm(seed + 2, 1.0, kmin=60)
    trowel = fbm(seed + 3, 2.2, kmin=4, aniso=(0.5, 4.0)) * 0.6 + fbm(seed + 4, 2.2, kmin=4, aniso=(-0.7, 4.0)) * 0.4
    f1, f2, ci, _ = voronoi(seed + 5, 46)
    crack = np.clip(1 - (f2 - f1) * n / 1.1, 0, 1) * np.clip((fbm(seed + 6, 2.0, kmin=2) - 1.5) * 2, 0, 1)
    h = 0.5 + 0.035 * big + 0.03 * trowel + 0.012 * mid + 0.008 * fine - 0.08 * crack
    lum = 0.84 + 0.018 * big + 0.012 * trowel + 0.012 * fine
    stain = np.clip(fbm(seed + 7, 2.6, kmin=1) - 0.7, 0, 2) * 0.06
    a = col_field(srgb([224, 220, 212]), np.array([0.0, 0.0, 0.0]), big)
    a = a * (lum / 0.84)[..., None] * (1 - stain)[..., None] * (1 - 0.22 * crack)[..., None]
    return a, h

def mat_roughcast(seed):
    n = N
    r = np.random.default_rng(seed)
    base = fbm(seed, 2.2, kmin=2)
    h = np.zeros((n, n), np.float32)
    for rad, cnt in ((3.2, 9000), (2.0, 26000), (1.2, 60000)):
        imp = np.zeros((n, n), np.float32)
        ys, xs = r.integers(0, n, cnt), r.integers(0, n, cnt)
        np.add.at(imp, (ys, xs), r.uniform(0.6, 1.0, cnt))
        h += np.minimum(wrap_blur(imp, rad) * rad * rad * 6.0, 1.0) * (rad / 3.2)
    h = norm01(h)
    shade = wrap_blur(h, 3.0)
    hh = 0.44 + 0.14 * h + 0.01 * base
    lum = 0.86 + 0.5 * (h - shade) + 0.015 * base
    a = np.repeat(np.clip(lum, 0, 1)[..., None], 3, 2) * srgb([230, 225, 214])[None, None, :]
    return a, hh

def mat_brick(seed, palette, mortar_col, joint=1.0, courses=24, per_row=8, glazed=0.0):
    n = N
    r = np.random.default_rng(seed)
    mpx = joint * n / 180.0                    # joint de ~1 cm (tuile de 1,8 m)
    d, bid, fx, fy, bw, ch, row, colb = brick_layout(n, courses, per_row, mpx, seed)
    nb = courses * per_row
    # couleur par brique : palette + variation, quelques briques plus cuites
    pal = np.array([srgb(c) for c in palette])
    pick = r.integers(0, len(pal), nb)
    tone = r.normal(1.0, 0.07, nb)
    burnt = (r.random(nb) < 0.07)
    bc = pal[pick] * tone[:, None]
    bc[burnt] *= np.array([0.62, 0.58, 0.58])
    bcol = bc[bid]
    # surface : grain, petites inclusions, nuances internes
    grain = fbm(seed + 1, 1.2, kmin=40); speck = (fbm(seed + 2, 0.4, kmin=200) > 2.0).astype(np.float32)
    inner = fbm(seed + 3, 2.0, kmin=8)
    face = r.normal(0, 0.012, nb)[bid]         # chaque brique légèrement en saillie ou en retrait
    bv = bevel(d, 0.008 * n / 1.8 * 1.8 + 2.0)
    ch_ = chips(d, seed + 4, 30, 0.55, 6.0)
    inside = (d > 0).astype(np.float32)
    hb = 0.62 + face + 0.012 * grain + 0.01 * inner
    hm = 0.38 + 0.03 * fbm(seed + 5, 0.8, kmin=120)
    hb = lerp(hm, hb, bv) - ch_ * 0.12
    h = np.where(d > 0, hb, hm)
    mcol = srgb(mortar_col)[None, None, :] * (0.9 + 0.12 * fbm(seed + 6, 0.8, kmin=120))[..., None]
    shade = (0.93 + 0.05 * grain + 0.05 * inner)[..., None]
    br = bcol * shade * (1 - 0.35 * speck)[..., None] * (1 - 0.25 * ch_)[..., None]
    a = np.where(inside[..., None] > 0, lerp(mcol, br, np.clip(bv * 3, 0, 1)[..., None]), mcol)
    # salissure douce (pas de gradient global : la tuile se répète)
    dirt = np.clip(fbm(seed + 7, 2.4, kmin=1) - 0.4, 0, None) * 0.06
    a *= (1 - dirt)[..., None]
    return a, h

def mat_stone_blocks(seed):
    n = N
    r = np.random.default_rng(seed)
    # assises de hauteurs variées (tuile 3 m)
    heights = []
    tot = 0
    while tot < n:
        hh = int(r.choice([0.11, 0.13, 0.15]) * n)
        heights.append(hh); tot += hh
    heights[-1] -= (tot - n)
    yy, xx = np.mgrid[0:n, 0:n]
    d = np.full((n, n), 1e9, np.float32); bid = np.zeros((n, n), int)
    y0 = 0; k = 0
    joint = n / 3.0 * 0.008
    for hh in heights:
        x0 = r.integers(0, n)
        xs = [x0]
        while xs[-1] < x0 + n:
            xs.append(xs[-1] + int(r.uniform(0.13, 0.36) * n))
        xs[-1] = x0 + n
        for a_, b_ in zip(xs[:-1], xs[1:]):
            m = (yy >= y0) & (yy < y0 + hh)
            xr = (xx - a_) % n
            inb = m & (xr < (b_ - a_))
            dd = np.minimum.reduce([xr, (b_ - a_) - xr, yy - y0, (y0 + hh) - yy]).astype(np.float32) - joint / 2
            d = np.where(inb, dd, d); bid = np.where(inb, k, bid); k += 1
        y0 += hh
    tone = r.normal(1.0, 0.05, k); warm = r.normal(0, 0.025, k)
    base = srgb([214, 203, 180])
    c = base[None, None, :] * tone[bid][..., None] + np.stack([warm[bid], warm[bid] * 0.4, -warm[bid]], -1)
    pit = fbm(seed + 1, 0.5, kmin=150); vein = fbm(seed + 2, 2.2, kmin=3, aniso=(0.2, 3.0))
    bv = bevel(d, 5.0); ch_ = chips(d, seed + 3, 20, 0.35, 6.0)
    face = r.normal(0, 0.01, k)[bid]
    h = np.where(d > 0, lerp(0.42, 0.6 + face + 0.006 * pit + 0.01 * vein, bv) - 0.1 * ch_, 0.4)
    c = c * (0.95 + 0.03 * vein + 0.015 * pit)[..., None] * (1 - 0.15 * (pit > 2.7))[..., None]
    mort = srgb([196, 188, 172])[None, None, :] * np.ones((n, n, 1))
    a = np.where((d > 0)[..., None], lerp(mort, c, np.clip(bv * 2, 0, 1)[..., None]), mort)
    a = a * (1 + 0.06 * ch_)[..., None]
    return a, h

def mat_concrete(seed):
    n = N
    big = fbm(seed, 2.4, kmin=1); mid = fbm(seed + 1, 1.6, kmin=10); pores = fbm(seed + 2, 0.3, kmin=220)
    yy, xx = np.mgrid[0:n, 0:n] / n
    # tuile 3 m : panneaux de 1,5 m × 1,5 m, joints creux, trous de banches
    jx = np.minimum((xx * 2) % 1, 1 - (xx * 2) % 1) * 1.5
    jy = np.minimum((yy * 2) % 1, 1 - (yy * 2) % 1) * 1.5
    jd = np.minimum(jx, jy)
    joint = np.clip(1 - jd / 0.012, 0, 1)
    tx = ((xx * 4) % 1 - 0.5) * 0.75; ty = ((yy * 4) % 1 - 0.5) * 0.75
    tie = np.clip(1 - np.sqrt(tx ** 2 + ty ** 2) / 0.016, 0, 1)
    board = 0.5 + 0.5 * np.sin(yy * np.pi * 2 * 20) * 0.3 + 0.02 * fbm(seed + 3, 1.0, kmin=20, aniso=(0, 6))
    holes = (pores > 2.4).astype(np.float32)
    h = 0.55 + 0.01 * big + 0.006 * mid + 0.004 * board - 0.12 * joint - 0.1 * tie - 0.03 * holes
    lum = 0.74 + 0.04 * big + 0.02 * mid - 0.3 * holes - 0.25 * tie
    streak = np.clip(fbm(seed + 4, 2.0, kmin=2, aniso=(np.pi / 2, 8)) - 0.6, 0, None) * 0.06
    a = np.repeat(lum[..., None], 3, 2) * srgb([210, 208, 202])[None, None, :] * (1 - streak - 0.15 * joint)[..., None] / 0.82
    return a, h

def mat_wood_boards(seed):
    n = N
    r = np.random.default_rng(seed)
    nbd = 10                                     # tuile 1,4 m : planches de 14 cm
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    bwid = n / nbd
    bi = np.floor(xx / bwid).astype(int); fx = xx - bi * bwid
    # fibres : bruit très étiré verticalement + cernes
    g1 = fbm(seed, 1.8, kmin=2, aniso=(np.pi / 2, 14.0))
    g2 = fbm(seed + 1, 1.0, kmin=30, aniso=(np.pi / 2, 18.0))
    off = r.random(nbd)[bi] * 7
    rings = np.sin((fx / bwid * 5 + off + g1 * 1.2) * np.pi * 2) * 0.5 + 0.5
    knots = np.zeros((n, n), np.float32)
    for _ in range(9):
        cx, cy, rr = r.random() * n, r.random() * n, r.uniform(6, 14)
        dx = (xx - cx + n / 2) % n - n / 2; dy = (yy - cy + n / 2) % n - n / 2
        knots = np.maximum(knots, np.clip(1 - np.sqrt(dx ** 2 + (dy * 0.6) ** 2) / rr, 0, 1))
    groove = np.clip(1 - np.minimum(fx, bwid - fx) / 3.0, 0, 1)
    tone = r.normal(1, 0.06, nbd)[bi]
    h = 0.58 + 0.01 * g2 + 0.008 * rings - 0.22 * groove ** 1.5 + r.normal(0, 0.01, nbd)[bi]
    base = srgb([170, 132, 96])
    lum = (0.85 + 0.12 * rings + 0.05 * g2) * tone * (1 - 0.45 * knots) * (1 - 0.5 * groove)
    a = base[None, None, :] * lum[..., None]
    return a, h

def mat_corrugated(seed):
    n = N
    yy, xx = np.mgrid[0:n, 0:n] / n
    waves = 20                                    # tuile 1,52 m : ondes de 7,6 cm
    prof = 0.5 + 0.5 * np.sin(xx * np.pi * 2 * waves)
    dent = fbm(seed, 2.4, kmin=2) * 0.01
    streak = np.clip(fbm(seed + 1, 2.0, kmin=2, aniso=(np.pi / 2, 10)) - 0.5, 0, None)
    rust = np.clip(fbm(seed + 2, 1.6, kmin=6) - 2.6, 0, None) * 0.6
    seam = np.clip(1 - np.abs(((yy * 1.0) % 1) - 0.0) / 0.006, 0, 1)
    h = 0.42 + 0.2 * prof + dent - 0.04 * seam
    lum = 0.82 + 0.06 * (prof - 0.5) - 0.06 * streak
    a = np.repeat(lum[..., None], 3, 2) * srgb([214, 216, 218])[None, None, :] / 0.82
    a = lerp(a, srgb([120, 70, 40])[None, None, :] * np.ones_like(a), np.clip(rust, 0, 1)[..., None] * 0.7)
    return a, h

def mat_roof_tiles(seed):
    """Tuiles romanes en terre cuite : 8 colonnes × 5 rangs (tuile 1,76 m). Haut de l'image = faîtage."""
    n = N
    r = np.random.default_rng(seed)
    cols, rows = 8, 5
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    rh = n / rows; cw = n / cols
    ri = np.floor(yy / rh).astype(int); fy = (yy - ri * rh) / rh        # 0 = haut du rang (recouvert), 1 = bord bas visible
    jit = r.normal(0, 0.03, rows)[ri]
    xs = xx / cw + jit; ci = np.floor(xs).astype(int) % cols; fx = xs % 1
    tid = ri * cols + ci
    # profil roman : un large creux puis un bourrelet arrondi qui recouvre la tuile voisine
    hump = np.clip(np.sin(np.clip((fx - 0.62) / 0.38, 0, 1) * np.pi), 0, 1) ** 0.6
    pan = 0.25 * (1 - np.cos(np.clip(fx / 0.62, 0, 1) * np.pi * 2)) * 0.5
    prof = 0.15 + 0.55 * hump + 0.1 * pan
    lip = np.clip((fy - 0.93) / 0.07, 0, 1)
    h = 0.25 + 0.3 * prof + 0.22 * fy - 0.35 * lip ** 2 + r.normal(0, 0.015, rows * cols)[tid]
    shadow = np.clip(1 - fy / 0.16, 0, 1) ** 1.5                        # ombre du rang du dessus
    side = np.clip(1 - np.abs(fx - 0.62) / 0.05, 0, 1) * (1 - hump) * 0.5
    pal = np.array([srgb([182, 88, 54]), srgb([164, 74, 46]), srgb([196, 108, 66]), srgb([146, 66, 44]), srgb([176, 98, 64]), srgb([190, 120, 82])])
    tc = pal[r.integers(0, len(pal), rows * cols)] * r.normal(1, 0.06, rows * cols)[:, None]
    c = tc[tid]
    grain = fbm(seed + 1, 1.0, kmin=60); patina = fbm(seed + 3, 1.8, kmin=3)
    moss = np.clip(fbm(seed + 2, 1.4, kmin=10) - 2.0, 0, None) * (1 - hump) * fy
    lit = 0.82 + 0.25 * hump - 0.1 * side
    c = c * (lit * (0.94 + 0.05 * grain + 0.04 * patina))[..., None] * (1 - 0.6 * shadow)[..., None]
    c = lerp(c, srgb([96, 102, 58])[None, None, :] * np.ones_like(c), np.clip(moss * 1.5, 0, 0.75)[..., None])
    return c, np.clip(h + 0.006 * grain, 0, 1)

def mat_slate(seed):
    n = N
    r = np.random.default_rng(seed)
    cols, rows = 6, 8                                                   # tuile 1,5 m
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    rh = n / rows; cw = n / cols
    ri = np.floor(yy / rh).astype(int); fy = (yy - ri * rh) / rh
    off = (ri % 2) * 0.5 + r.normal(0, 0.04, rows)[ri]
    xs = xx / cw + off; ci = np.floor(xs).astype(int) % cols; fx = xs % 1
    tid = ri * cols + ci
    gap = np.clip(1 - np.minimum(fx, 1 - fx) * cw / 1.6, 0, 1)
    lip = np.clip((fy - 0.94) / 0.06, 0, 1)
    h = 0.42 + fy * 0.14 - 0.3 * lip - 0.15 * gap + r.normal(0, 0.012, rows * cols)[tid]
    lam = fbm(seed + 1, 1.4, kmin=8, aniso=(0.1, 5.0))
    base = srgb([72, 78, 88]) * 1.0
    tone = r.normal(1, 0.08, rows * cols)[tid]
    c = base[None, None, :] * (tone * (0.92 + 0.07 * lam))[..., None] * (1 - 0.45 * np.clip(1 - fy / 0.15, 0, 1))[..., None] * (1 - 0.6 * gap)[..., None]
    return c, np.clip(h + 0.008 * lam, 0, 1)

def mat_gravel_roof(seed):
    n = N
    f1, f2, ci, np_ = voronoi(seed, 5200, jitter=1.0)
    r = np.random.default_rng(seed)
    pebble = np.clip(1 - f1 * np.sqrt(np_) * 1.15, 0, 1) ** 0.6
    edge = np.clip((f2 - f1) * n / 2.5, 0, 1)
    tone = r.normal(1, 0.12, np_)[ci]
    h = 0.4 + 0.25 * pebble * edge
    c = srgb([150, 146, 138])[None, None, :] * (tone * (0.55 + 0.5 * pebble * edge))[..., None]
    return c, h

def mat_rubble(seed):
    """Moellons (murs de pierre des fermes et des églises) : pierres arrondies, plus larges que hautes."""
    n = N
    r = np.random.default_rng(seed)
    # coordonnées déformées (pierres irrégulières), cellules aplaties
    wx = fbm(seed + 1, 2.2, kmin=3) * 0.012; wy = fbm(seed + 4, 2.2, kmin=3) * 0.012
    npts = 90
    g = int(np.ceil(np.sqrt(npts)))
    gx, gy = np.meshgrid(np.arange(g), np.arange(g))
    pts = (np.stack([gx.ravel(), gy.ravel()], 1) + 0.5 + (r.random((g * g, 2)) - 0.5) * 0.8) / g
    tree = cKDTree(pts % 1.0, boxsize=1.0)
    yy, xx = np.mgrid[0:n, 0:n] / n
    q = np.stack([((xx + wx) % 1).ravel(), ((yy + wy) % 1).ravel()], 1)
    d, i = tree.query(q, k=2)
    f1 = d[:, 0].reshape(n, n); f2 = d[:, 1].reshape(n, n); ci = i[:, 0].reshape(n, n)
    edge = (f2 - f1) * n
    dd = wrap_blur(edge, 3.0) - 5.0
    dome = np.clip(dd / (n * 0.035), 0, 1) ** 0.45
    pal = np.array([srgb([168, 150, 122]), srgb([140, 128, 110]), srgb([186, 170, 142]), srgb([124, 112, 98]), srgb([158, 136, 104]), srgb([196, 184, 160])])
    k = len(pts)
    sc = pal[r.integers(0, len(pal), k)] * r.normal(1, 0.06, k)[:, None]
    rough = fbm(seed + 2, 1.2, kmin=30); lich = np.clip(fbm(seed + 5, 1.6, kmin=8) - 1.8, 0, None)
    inside = dd > 0
    h = np.where(inside, 0.45 + 0.22 * dome + 0.02 * rough, 0.28 + 0.02 * fbm(seed + 3, 0.8, kmin=100))
    mort = srgb([186, 178, 160])[None, None, :] * (0.9 + 0.1 * fbm(seed + 6, 0.8, kmin=120))[..., None]
    sto = sc[ci] * (0.8 + 0.22 * dome + 0.05 * rough)[..., None]
    sto = lerp(sto, srgb([200, 196, 150])[None, None, :] * np.ones_like(sto), np.clip(lich, 0, 0.5)[..., None])
    c = np.where(inside[..., None], sto, mort * (1 - 0.25 * np.clip(1 + dd / 6, 0, 1))[..., None])
    return c, h

def mat_glass_curtain(seed):
    """Panneaux de façade métallique (immeubles de bureaux) : allèges en aluminium brossé."""
    n = N
    yy, xx = np.mgrid[0:n, 0:n] / n
    brush = fbm(seed, 1.0, kmin=40, aniso=(0, 20.0))
    jx = np.minimum((xx * 4) % 1, 1 - (xx * 4) % 1); jy = np.minimum((yy * 4) % 1, 1 - (yy * 4) % 1)
    joint = np.clip(1 - np.minimum(jx, jy) / 0.008, 0, 1)
    h = 0.55 + 0.004 * brush - 0.15 * joint
    lum = 0.78 + 0.03 * brush - 0.35 * joint
    a = np.repeat(lum[..., None], 3, 2) * srgb([200, 204, 208])[None, None, :] / 0.78
    return a, h

# nom, fonction, graine, taille réelle de la tuile (m), part de teinte par bâtiment, rugosité de base, intensité du relief
MATS = [
    ('enduit',      mat_plaster_smooth,  11, 2.6, 1.00, 0.90, 1.8),
    ('crepi',       mat_roughcast,       12, 1.2, 1.00, 0.95, 1.2),
    ('brique',      lambda s: mat_brick(s, [[150, 62, 44], [168, 76, 52], [132, 56, 42], [176, 88, 60], [146, 70, 54]], [190, 182, 168]), 13, 1.8, 0.10, 0.88, 1.0),
    ('brique_cl',   lambda s: mat_brick(s, [[214, 186, 140], [200, 170, 124], [222, 198, 156], [190, 160, 118]], [206, 198, 184]), 14, 1.8, 0.12, 0.88, 1.0),
    ('pierre',      mat_stone_blocks,    15, 3.0, 0.45, 0.85, 1.0),
    ('beton',       mat_concrete,        16, 3.0, 0.80, 0.90, 0.8),
    ('bardage',     mat_wood_boards,     17, 1.4, 0.35, 0.75, 1.0),
    ('bac_acier',   mat_corrugated,      18, 1.52, 1.00, 0.45, 1.0),
    ('tuiles',      mat_roof_tiles,      19, 1.76, 0.55, 0.80, 1.3),
    ('ardoise',     mat_slate,           20, 1.5, 0.35, 0.65, 1.0),
    ('gravier',     mat_gravel_roof,     21, 2.0, 0.60, 0.95, 1.0),
    ('moellons',    mat_rubble,          22, 2.4, 0.35, 0.92, 1.3),
    ('alu',         mat_glass_curtain,   23, 6.0, 0.90, 0.35, 0.6),
]

# résolution stockée (le jeu remet tout à la même taille) : les matériaux à grain très fin sont stockés plus petits
RES = {'gravier': 512, 'crepi': 640, 'moellons': 768, 'brique': 896, 'brique_cl': 896}

def main():
    entries, previews = [], []
    for name, fn, seed, size_m, tint, rough, relief in MATS:
        a, h = fn(seed)
        a = np.clip(a, 0, 1); h = np.clip(h, 0, 1)
        res = RES.get(name, N)
        im = Image.fromarray((a * 255).round().astype(np.uint8), 'RGB')
        h0, h1 = float(h.min()), float(h.max())
        hm = Image.fromarray(((h - h0) / max(1e-6, h1 - h0) * 255).round().astype(np.uint8), 'L').convert('RGB')
        if res != N: im = im.resize((res, res), Image.LANCZOS); hm = hm.resize((res, res), Image.LANCZOS)
        q = int(os.environ.get('TEX_Q', 82))
        buf = io.BytesIO(); im.save(buf, 'WEBP', quality=q, method=6); b = buf.getvalue()
        buf2 = io.BytesIO(); hm.save(buf2, 'WEBP', quality=int(os.environ.get('TEX_HQ', 74)), method=6); b2 = buf2.getvalue()
        entries.append({'name': name, 'h0': round(h0, 4), 'h1': round(h1, 4), 'size': size_m, 'tint': tint, 'rough': rough, 'relief': relief,
                        'data': 'data:image/webp;base64,' + base64.b64encode(b).decode(), 'hgt': 'data:image/webp;base64,' + base64.b64encode(b2).decode()})
        print(f'{name:10s} albédo {len(b) / 1024:6.1f} Ko  hauteur {len(b2) / 1024:6.1f} Ko', flush=True)
        previews.append(im.convert('RGB').resize((256, 256), Image.LANCZOS))
    js = '/* Textures de matériaux de bâtiments : création originale, générée par tools/textures/gen_textures.py (aucune source externe). */\n'
    js += 'const BLD_TEX = ' + json.dumps({'n': N, 'mats': entries}) + ';\n'
    open(OUT, 'w').write(js)
    sheet = Image.new('RGB', (256 * 7, 256 * 2), (0, 0, 0))
    for k, p in enumerate(previews): sheet.paste(p, ((k % 7) * 256, (k // 7) * 256))
    sheet.save(os.path.join(os.path.dirname(__file__), 'preview.png'))
    print('total', round(len(js) / 1024), 'Ko')

if __name__ == '__main__':
    main()
