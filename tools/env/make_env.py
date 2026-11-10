#!/usr/bin/env python3
"""Panorama de reflets (v29) : HDRI « Potsdamer Platz » (Poly Haven, CC0) du paquet npm @pmndrs/assets (CC0).

1) node tools/env/decode_exr.mjs <node_modules/@pmndrs/assets/hdri/city.exr.js> city.f32
2) python3 tools/env/make_env.py city.f32
→ vendor/env_city.js : WebP sans perte 512×256, RGB = couleurs (exposition ramenée : façades ≈ 0,35),
  alpha = 1 sur les immeubles et le sol, 0 sur le ciel (le jeu garde son propre ciel au-dessus).
"""
import sys, io, base64, os
import numpy as np
from PIL import Image, ImageFilter

src = sys.argv[1]
b = open(src, 'rb').read(); w, h = np.frombuffer(b[:8], np.uint32)
a = np.frombuffer(b[8:], np.float32).reshape(h, w, 4)[..., :3].copy()[::-1]   # rangée 0 = zénith
a = np.nan_to_num(a, nan=0, posinf=10)
el = (0.5 - (np.arange(h) + 0.5) / h) * np.pi
lum = a @ np.array([0.2126, 0.7152, 0.0722])
skyL = np.clip((lum - 0.9) / 0.6, 0, 1)
above = el[:, None] > 0.0
mask = np.where(above, 1 - skyL, 1.0)
mask = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))) / 255.0
mask[el > 1.2] = 0
k = 0.38 / np.median(lum[(mask > 0.8) & above])
c = np.clip(a * k, 0, 4)
srgb = np.clip((c / (1 + c * 0.25)) ** (1 / 2.2), 0, 1)
out = np.dstack([srgb * 255, mask * 255]).astype(np.uint8)
bio = io.BytesIO(); Image.fromarray(out, 'RGBA').save(bio, 'WEBP', lossless=True)
dst = os.path.join(os.path.dirname(__file__), '..', '..', 'vendor', 'env_city.js')
open(dst, 'w').write('/* Panorama de ville (HDRI « Potsdamer Platz », Poly Haven, CC0 — via le paquet npm @pmndrs/assets, CC0),\n   réduit à 512×256, ciel rendu transparent (canal alpha) : sert aux reflets des vitres, carrosseries et sols mouillés. */\nconst ENV_CITY = "data:image/webp;base64,' + base64.b64encode(bio.getvalue()).decode() + '";\n')
print('ok', w, h, len(bio.getvalue()), 'octets')
