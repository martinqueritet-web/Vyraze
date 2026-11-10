/* =====================================================================
   Module 05c : intérieurs de maisons et d'appartements (version 36)
   Quatre styles (moderne, scandinave, industriel, classique), chacun avec
   plusieurs palettes ; meubles dessinés selon le style (canapé, table basse,
   meuble TV, cuisine, îlot, table et chaises, lit, chevets, armoire, salle
   de bain, lampes, cheminée, tapis, panneau décoratif) ; plans variés
   (proportions des pièces, séjour ouvert ou cloisonné, plan inversé
   gauche-droite, cuisine droite, en L ou avec îlot, lit contre le mur du fond
   ou le mur latéral). Maisons de plain-pied : un niveau ; maisons à étage :
   escalier et chambres en haut. Tout est original, en volumes simples.
   ===================================================================== */
const HOME_STYLE_NAMES = { moderne: 'moderne', scandinave: 'scandinave', industriel: 'industriel', classique: 'classique' };
const HomeStyle = {
  _c: new Map(), _t: null,
  mat(key, o) { let m = this._c.get(key); if (!m) { m = std(o); this._c.set(key, m); } return m; },
  /* couleur unie (mate par défaut) */
  c(hex, rough = 0.7, metal = 0) { return this.mat('c' + hex + '_' + rough + '_' + metal, { color: hex, roughness: rough, metalness: metal }); },
  /* textures neutres (teintées par la couleur du matériau) */
  tex() {
    if (this._t) return this._t;
    const T = this._t = {};
    if (HEADLESS) return T;
    T.planks = canvasTex(256, 256, (g, w, h) => {   // lames de parquet larges, teinte neutre claire
      noiseFill(g, w, h, [222, 214, 202], 10, 361, 0.5);
      const R = rng(362);
      for (let i = 0; i < 6; i++) { const y0 = Math.round(i * h / 6); g.fillStyle = `rgba(${R() < 0.5 ? 255 : 120},${R() < 0.5 ? 245 : 110},${R() < 0.5 ? 235 : 100},0.07)`; g.fillRect(0, y0, w, h / 6);
        for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(110,90,70,${0.05 + R() * 0.08})`; g.lineWidth = 1; g.beginPath(); const yy = y0 + R() * h / 6; g.moveTo(0, yy); g.bezierCurveTo(w * 0.3, yy + R() * 4 - 2, w * 0.6, yy + R() * 4 - 2, w, yy + R() * 3 - 1.5); g.stroke(); } }
      g.strokeStyle = 'rgba(80,65,50,0.55)'; g.lineWidth = 1.5;
      for (let i = 0; i <= 6; i++) { const y = Math.round(i * h / 6) + 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      for (let i = 0; i < 6; i++) { const x = (R() * w) | 0, y = Math.round(i * h / 6); g.beginPath(); g.moveTo(x + 0.5, y); g.lineTo(x + 0.5, y + h / 6); g.stroke(); }
    });
    T.brick = canvasTex(256, 256, (g, w, h) => {   // briques apparentes (mur industriel)
      g.fillStyle = '#b9b1a5'; g.fillRect(0, 0, w, h);
      const R = rng(363), rows = 24, bh = h / rows, bw = w / 7.5;
      for (let r = 0; r < rows; r++) for (let k = -1; k < 9; k++) {
        const x = k * bw + (r % 2 ? bw / 2 : 0), t = R();
        const c = t < 0.5 ? [150 + R() * 30, 70 + R() * 20, 50 + R() * 15] : t < 0.85 ? [120 + R() * 25, 58 + R() * 15, 42 + R() * 12] : [175 + R() * 20, 110 + R() * 20, 80 + R() * 15];
        g.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; g.fillRect(x + 1.2, r * bh + 1.2, bw - 2.4, bh - 2.4);
        g.fillStyle = `rgba(0,0,0,${R() * 0.12})`; g.fillRect(x + 1.2, r * bh + 1.2, bw - 2.4, bh - 2.4);
      }
    });
    T.paper = canvasTex(128, 256, (g, w, h) => {   // papier peint à rayures et petits motifs (classique)
      g.fillStyle = '#f2ece0'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(160,140,110,0.18)'; g.fillRect(x, 0, 14, h); g.fillStyle = 'rgba(160,140,110,0.3)'; g.fillRect(x + 15, 0, 2, h); }
      g.fillStyle = 'rgba(150,120,80,0.35)';
      for (let y = 8; y < h; y += 32) for (let x = 24; x < w; x += 32) { g.beginPath(); g.ellipse(x, y + ((x / 32) % 2) * 16, 2.5, 4, 0, 0, 7); g.fill(); }
    });
    T.tile = canvasTex(256, 256, (g, w, h) => {   // carreaux rectangulaires « métro »
      g.fillStyle = '#c8c6c0'; g.fillRect(0, 0, w, h);
      const R = rng(364); for (let r = 0; r < 16; r++) for (let k = -1; k < 9; k++) { const x = k * 32 + (r % 2 ? 16 : 0); const v = 236 + R() * 12; g.fillStyle = `rgb(${v | 0},${v | 0},${(v - 2) | 0})`; g.fillRect(x + 1, r * 16 + 1, 30, 14); }
    });
    return T;
  },
  /* matériau texturé (le même pour toutes les maisons qui partagent cette teinte) */
  tm(kind, hex, rough = 0.6) { const T = this.tex(); return this.mat('t' + kind + hex + rough, T[kind] ? { map: T[kind], color: hex, roughness: rough } : { color: hex, roughness: rough }); },
  pick(seed) {
    const R = rng(((seed || 1) ^ 0x2c1b3c6d) >>> 0), P = (a) => a[Math.floor(R() * a.length)];
    const key = P(['moderne', 'scandinave', 'industriel', 'classique']);
    const c = (h, r, m) => this.c(h, r, m), tm = (k, h, r) => this.tm(k, h, r), plaster = (h) => this.mat('pl' + h, { map: Tex.plaster, color: h, roughness: 0.92 });
    const S = { key, R, plants: 2, upper: true, island: false, open: R() < 0.5, H: 2.85 };
    if (key === 'moderne') {
      Object.assign(S, {
        wall: plaster(P([0xf3f3f0, 0xe9e7e2, 0xeceef0])), accent: plaster(P([0x3a3f45, 0x9aa592, 0xb8735a, 0x2f4a5a])),
        floor: R() < 0.55 ? tm('planks', P([0xf2e6d4, 0xe4d2b8])) : tm('tile', P([0xd6d4d0, 0xbfbdb8]), 0.3),
        tiles: tm('tile', P([0xd8d8d6, 0x9a9a98, 0x3a3c3e]), 0.25), carpet: c(P([0x9a9a98, 0xd8d0c4]), 0.95),
        furn: c(0xf4f4f2, 0.25), wood: c(P([0xc8a47a, 0x8a6a4c]), 0.55), frame: c(0x1c1c1e, 0.4, 0.4),
        sofa: c(P([0x8a8c90, 0xcfc6b8, 0x4a4c50, 0x6a7a6e]), 0.95), accents: [0xd0a03a, 0x2e6a6a, 0xb0582e, 0xeeeeea].map(h => c(h, 0.9)),
        cab: c(P([0xf2f2f0, 0x3a3c40, 0x5a6a5e]), 0.3), counter: c(P([0xf0efeb, 0x1e1f21, 0xbcb8b0]), 0.25), splash: null,
        linen: c(0xf4f4f2, 0.9), duvet: c(P([0x8a8c90, 0xd8d0c4, 0x2e3440]), 0.9), head: c(P([0x6a6c70, 0xb8ae9e]), 0.95),
        shade: this.mat('shm', { color: 0xf4f4f2, roughness: 0.6, emissive: 0xfff0d8, emissiveIntensity: 0.3 }), rug: c(P([0x9a9a98, 0xe0d8cc, 0x4a4c50]), 0.95),
        canvas: [0x1d1d20, 0xd0a03a, 0x2e6a6a, 0xeeeeea, 0xb0582e, 0x8a9aa8].map(h => c(h, 0.8)), artFrame: c(0x1c1c1e, 0.5), plants: 2, island: R() < 0.6, shower: true,
      });
    } else if (key === 'scandinave') {
      Object.assign(S, {
        wall: plaster(P([0xf5f2ec, 0xebe5da])), accent: plaster(P([0xb8c4b0, 0xe2c4bc, 0xa9b8c4, 0xd8cbb4])),
        floor: tm('planks', P([0xfaf2e6, 0xe8cfaa])), tiles: tm('tile', P([0xf2f0ec, 0xd8e0d8, 0xe8d8d0]), 0.3), carpet: c(P([0xeee6d8, 0xd8d0c4]), 0.95),
        furn: c(P([0xf0ede6, 0xe0c49a]), 0.6), wood: c(P([0xe0c49a, 0xd2a878]), 0.55), frame: c(0xd2b080, 0.55),
        sofa: c(P([0xc8c8c4, 0xd8ccb8, 0xa8b4a0, 0x9aa8b8]), 0.95), accents: [0xd8a840, 0xc87a5a, 0x8aa0b8, 0xf2ece0, 0x7a9a7a].map(h => c(h, 0.95)),
        cab: c(P([0xf2f0ea, 0x9aaa94, 0xe0c49a, 0xb8c4cc]), 0.55), counter: c(P([0xc89a64, 0xf0efeb]), 0.5), splash: tm('tile', 0xffffff, 0.3),
        linen: c(0xf4f2ec, 0.95), duvet: c(P([0xf2f0ea, 0xd8d8d4, 0xe8d8c8]), 0.95), head: c(0xe0c49a, 0.55),
        shade: this.mat('shs', { color: 0xf2ece0, roughness: 0.8, emissive: 0xffe6c0, emissiveIntensity: 0.35 }), rug: c(P([0xf2ece0, 0xd8d0c4]), 0.95),
        canvas: [0xd8a840, 0xc87a5a, 0x8aa0b8, 0xf2ece0, 0x7a9a7a, 0x2e3440].map(h => c(h, 0.8)), artFrame: c(0xd2b080, 0.55), plants: 5, upper: false,
      });
    } else if (key === 'industriel') {
      Object.assign(S, {
        wall: plaster(P([0xc8c6c2, 0xdcd8d0])), accent: tm('brick', 0xffffff, 0.9),
        floor: R() < 0.55 ? IM.concrete : tm('planks', P([0x8a6a50, 0x6a5040])), tiles: tm('tile', P([0xffffff, 0x6a6c70]), 0.3), carpet: c(0x3a3a3c, 0.95),
        furn: c(P([0x5a4030, 0x3a2a20]), 0.6), wood: c(P([0x8a6a4a, 0x9a7048]), 0.6), frame: c(0x1a1a1c, 0.45, 0.6),
        sofa: c(P([0x7a4a2a, 0x4a3020, 0x4a4c50]), 0.45), accents: [0x5a6a3a, 0xa04a2a, 0x8a8a88, 0xe8e0d0].map(h => c(h, 0.9)),
        cab: c(P([0x222326, 0x3a3c40, 0x4a5a4a]), 0.5), counter: c(P([0x9a9894, 0x9a7048]), 0.55), splash: tm('tile', 0xffffff, 0.3),
        linen: c(0xd8d6d2, 0.95), duvet: c(P([0x4a4c50, 0x6a6c70, 0x5a4a3a]), 0.95), head: c(0x1a1a1c, 0.45, 0.6),
        shade: this.mat('shi', { color: 0x1a1a1c, roughness: 0.5, metalness: 0.6, emissive: 0x2a1a08, emissiveIntensity: 0.2 }), rug: c(P([0x3a3a3c, 0x8a3a2a]), 0.95),
        canvas: [0x1d1d20, 0xe8e0d0, 0xa04a2a, 0x5a6a3a, 0x8a8a88].map(h => c(h, 0.8)), artFrame: c(0x1a1a1c, 0.5), plants: 2, upper: false, H: 3.2, island: R() < 0.5, ducts: true, shower: R() < 0.5,
      });
    } else {
      Object.assign(S, {
        wall: R() < 0.6 ? tm('paper', P([0xfff8ec, 0xe8f0e4, 0xe4ecf4, 0xf8e8e0]), 0.9) : plaster(P([0xe8dcc6, 0xe0d4be])), accent: null,
        floor: tm('planks', P([0xb08050, 0x8a5a3a, 0xc09060]), 0.45), tiles: tm('tile', P([0xf4ecdc, 0xe8e8e4]), 0.3), carpet: c(P([0x8a2a2a, 0x2a4a3a]), 0.95),
        furn: c(P([0x5a3a24, 0x6a2e20, 0x4a3020]), 0.45), wood: c(0x9a7048, 0.5), frame: c(0xb8964a, 0.35, 0.6),
        sofa: c(P([0x6a1e28, 0x2a4a34, 0xd8c8a8, 0x22304a]), 0.9), accents: [0xd8b04a, 0xf2ece0, 0x8a2a2a, 0x2a4a3a].map(h => c(h, 0.85)),
        cab: c(P([0xeee6d2, 0x9aaa94, 0x2a3a5a]), 0.45), counter: c(P([0x2a2826, 0xe8e6e0]), 0.3), splash: tm('tile', 0xf4ecdc, 0.3),
        linen: c(0xf8f4ec, 0.95), duvet: c(P([0x8a2a3a, 0xe8d8b8, 0x3a5a7a]), 0.9), head: c(P([0x5a3a24, 0x6a2e20]), 0.45),
        shade: this.mat('shc', { color: 0xf0e2c0, roughness: 0.9, emissive: 0xffd8a0, emissiveIntensity: 0.35 }), rug: c(0x8a2a2a, 0.95), rugB: c(0x22304a, 0.95),
        canvas: [0x5a6a3a, 0x8a5a3a, 0x2a3a5a, 0xc8a870, 0x6a2a2a, 0xd8c8a0].map(h => c(h, 0.8)), artFrame: IM.frameGold, plants: 2, fireplace: true, wainscot: true,
      });
    }
    S.title = { moderne: 'Maison moderne', scandinave: 'Maison scandinave', industriel: 'Loft industriel', classique: 'Maison de famille' }[key];
    return S;
  },
  /* habille les matériaux communs aux couleurs du style le temps de la génération ; renvoie la fonction de restauration */
  apply(S) {
    const keys = ['wood', 'woodDark', 'woodLight', 'fabric', 'walls', 'canvas', 'tiles', 'carpet', 'frameGold', 'shade'], save = {};
    for (const k of keys) save[k] = IM[k];
    IM.wood = S.floor; IM.woodDark = S.furn; IM.woodLight = S.wood; IM.fabric = S.accents.concat([S.sofa]); IM.canvas = S.canvas; IM.tiles = S.tiles; IM.carpet = S.carpet; IM.frameGold = S.artFrame; IM.shade = S.shade;
    IM.walls = [S.wall].concat(S.accent ? [S.accent] : []);
    return () => { for (const k of keys) IM[k] = save[k]; };
  },
};

Object.assign(Interior, {
  /* ---------- meubles selon le style ---------- */
  sofaS(k, x, z, ry, S, y0 = 0) {
    const p = k.obj(x, z, ry, y0), f = S.sofa, A = S.accents, R = S.R; let chaise = 0;
    if (S.key === 'moderne') {
      p(f, 2.3, 0.36, 0.95, 0, 0.18, 0, true); p(f, 2.3, 0.34, 0.2, 0, 0.53, -0.375); for (const e of [-1, 1]) p(f, 0.12, 0.5, 0.95, e * 1.09, 0.25, 0);
      for (const e of [-1, 1]) p(f, 1.02, 0.12, 0.72, e * 0.52, 0.42, 0.06);
      if (R() < 0.55) { const s = R() < 0.5 ? -1 : 1; chaise = s; p(f, 0.85, 0.36, 0.9, s * 0.72, 0.18, 0.9, true); p(f, 0.8, 0.12, 0.85, s * 0.72, 0.42, 0.9); }   // méridienne
      p(S.frame, 2.2, 0.03, 0.85, 0, 0.015, 0);
    } else if (S.key === 'scandinave') {
      for (const a of [-1, 1]) for (const b of [-1, 1]) p(S.wood, 0.045, 0.18, 0.045, a * 1.0, 0.09, b * 0.34);
      p(f, 2.1, 0.22, 0.85, 0, 0.29, 0, true); p(f, 2.1, 0.42, 0.16, 0, 0.6, -0.345); for (const e of [-1, 1]) p(f, 0.14, 0.34, 0.85, e * 0.98, 0.45, 0);
      for (const e of [-1, 1]) p(f, 0.92, 0.12, 0.66, e * 0.47, 0.46, 0.05);
      p(A[Math.floor(R() * A.length)], 0.9, 0.025, 0.55, 0.5, 0.53, 0.05);   // plaid
    } else if (S.key === 'industriel') {
      for (const a of [-1, 1]) for (const b of [-1, 1]) p(S.frame, 0.05, 0.1, 0.05, a * 1.0, 0.05, b * 0.36);
      p(f, 2.2, 0.32, 0.95, 0, 0.26, 0, true); p(f, 2.2, 0.46, 0.22, 0, 0.62, -0.365); for (const e of [-1, 1]) p(f, 0.24, 0.5, 0.95, e * 0.98, 0.37, 0);
      for (const e of [-1, 1]) p(f, 0.82, 0.1, 0.7, e * 0.43, 0.47, 0.05);
      for (let q = 0; q < 8; q++) p(IM.dark, 0.03, 0.03, 0.01, -0.9 + q * 0.26, 0.7, -0.252);   // capitons
    } else {
      p(S.furn, 2.2, 0.12, 0.92, 0, 0.1, 0); p(f, 2.2, 0.3, 0.92, 0, 0.31, 0, true); p(f, 2.2, 0.6, 0.22, 0, 0.72, -0.35);
      for (const e of [-1, 1]) { p(f, 0.24, 0.42, 0.92, e * 0.98, 0.58, 0); p(f, 0.26, 0.08, 0.94, e * 0.98, 0.8, 0); }
      for (const e of [-1, 1]) p(f, 0.86, 0.12, 0.66, e * 0.44, 0.52, 0.04);
      for (let r = 0; r < 2; r++) for (let q = 0; q < 7; q++) p(IM.dark, 0.025, 0.025, 0.01, -0.84 + q * 0.28 + (r ? 0.14 : 0), 0.66 + r * 0.17, -0.238);
    }
    for (const e of [-0.85, 0.85]) { const m = A[Math.floor(R() * A.length)]; p(m, 0.4, 0.38, 0.12, e, 0.68, -0.18); }   // coussins
    if (R() < 0.5) p(A[Math.floor(R() * A.length)], 0.36, 0.34, 0.11, 0.42, 0.66, -0.16);
    return chaise;
  },
  coffeeS(k, x, z, ry, S, y0 = 0) {
    const p = k.obj(x, z, ry, y0), R = S.R;
    if (S.key === 'moderne') { p(S.furn, 1.2, 0.3, 0.62, 0, 0.15, 0); p(S.frame, 1.22, 0.02, 0.64, 0, 0.31, 0); if (R() < 0.5) p(S.wood, 0.5, 0.36, 0.5, 0.9, 0.18, 0.1); }
    else if (S.key === 'scandinave') { k.geo(S.wood, cyl(0.48, 0.48, 0.04, 24, x, y0 + 0.42, z)); for (let q = 0; q < 3; q++) { const a = q * 2.094; k.geo(S.wood, cyl(0.022, 0.018, 0.4, 6, x + Math.cos(a) * 0.32, y0 + 0.2, z + Math.sin(a) * 0.32)); } }
    else if (S.key === 'industriel') { p(S.wood, 1.25, 0.05, 0.65, 0, 0.42, 0); p(S.wood, 1.15, 0.03, 0.55, 0, 0.12, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) p(S.frame, 0.04, 0.42, 0.04, a * 0.58, 0.21, b * 0.29); }
    else { p(S.furn, 1.15, 0.05, 0.62, 0, 0.44, 0); p(S.furn, 1.05, 0.03, 0.52, 0, 0.12, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) p(S.furn, 0.06, 0.42, 0.06, a * 0.52, 0.21, b * 0.25); }
    this.colBox(k, x, z, ry, 0, 0, 1.2, 0.62, 0, 0.45);
    // sur la table : livres, bougie ou plante
    const yt = y0 + (S.key === 'moderne' ? 0.32 : 0.445);
    if (R() < 0.7) this.item(k, 'kf_book_set', x + 0.2 * Math.cos(ry), yt, z - 0.2 * Math.sin(ry), ry + 0.3, 0.12);
    if (R() < 0.5) this.item(k, 'kf_cactus_small_' + (R() < 0.5 ? 'A' : 'B'), x - 0.25 * Math.cos(ry), yt, z + 0.25 * Math.sin(ry), 0, 0.2); else this.cup(k, x - 0.2 * Math.cos(ry), yt, z + 0.2 * Math.sin(ry));
    this.livingClutter(k, x, z, ry, S);
  },
  tvS(k, x, z, ry, S, y0 = 0) {
    const p = k.obj(x, z, ry, y0), R = S.R;
    if (S.key === 'moderne') { p(S.furn, 2.0, 0.36, 0.42, 0, 0.36, 0, true); p(IM.dark, 2.0, 0.01, 0.36, 0, 0.175, 0.02); p(IM.screen, 1.55, 0.88, 0.04, 0, 1.3, -0.17); }
    else if (S.key === 'scandinave') { for (const a of [-1, 1]) for (const b of [-1, 1]) p(S.wood, 0.04, 0.2, 0.04, a * 0.75, 0.1, b * 0.15); p(S.furn, 1.7, 0.36, 0.4, 0, 0.38, 0, true); p(S.wood, 1.7, 0.02, 0.4, 0, 0.57, 0); p(IM.dark, 0.3, 0.04, 0.2, 0, 0.6, -0.02); p(IM.dark, 0.05, 0.12, 0.05, 0, 0.66, -0.02); p(IM.screen, 1.25, 0.72, 0.04, 0, 1.08, -0.04); }
    else if (S.key === 'industriel') { p(S.wood, 1.9, 0.04, 0.42, 0, 0.55, 0, true); p(S.wood, 1.9, 0.04, 0.42, 0, 0.12, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) p(S.frame, 0.04, 0.57, 0.04, a * 0.93, 0.285, b * 0.19); p(IM.screen, 1.45, 0.82, 0.04, 0, 1.0, -0.06); p(IM.dark, 0.4, 0.04, 0.22, 0, 0.58, -0.05); }
    else { p(S.furn, 1.6, 0.75, 0.48, 0, 0.375, 0, true); for (const e of [-0.4, 0.4]) p(S.wood, 0.7, 0.6, 0.01, e, 0.4, 0.245); p(S.frame, 0.04, 0.04, 0.02, -0.06, 0.45, 0.255); p(S.frame, 0.04, 0.04, 0.02, 0.06, 0.45, 0.255); p(IM.screen, 1.05, 0.62, 0.04, 0, 1.1, -0.1); }
    // objets sur le meuble
    const yt = (S.key === 'classique' ? 0.75 : S.key === 'industriel' ? 0.57 : S.key === 'scandinave' ? 0.58 : 0.54) + y0, c = Math.cos(ry), s = Math.sin(ry);
    const at = (lx) => [x + lx * c, z - lx * s];
    { const [a, b] = at(0.8); if (R() < 0.6) this.item(k, 'kf_cactus_medium_' + (R() < 0.5 ? 'A' : 'B'), a, yt, b, 0, 0.3); else this.vase(k, a, yt, b, R); }
    { const [a, b] = at(-0.75); this.item(k, 'kf_book_set', a, yt, b, ry, 0.18); }
  },
  rugS(k, x, z, w, d, S, y0 = 0) {
    k.box(S.rug, w, 0.012, d, x, y0 + 0.006, z);
    if (S.key === 'classique') { k.box(S.rugB, w - 0.25, 0.014, d - 0.25, x, y0 + 0.007, z); k.box(S.rug, w - 0.45, 0.016, d - 0.45, x, y0 + 0.008, z); }
    else if (S.key === 'industriel' && S.R() < 0.5) { for (let q = 0; q < 5; q++) k.box(S.accents[q % S.accents.length], w - 0.2, 0.014, 0.08, x, y0 + 0.007, z - d / 2 + 0.25 + q * (d - 0.5) / 4); }
    else if (S.key === 'scandinave') { k.box(S.accents[3], w - 0.3, 0.014, 0.05, x, y0 + 0.007, z - d / 2 + 0.2); k.box(S.accents[3], w - 0.3, 0.014, 0.05, x, y0 + 0.007, z + d / 2 - 0.2); }
  },
  lampS(k, x, z, S, y0 = 0) {
    const yy = y0;
    if (S.key === 'moderne') {   // lampadaire arc
      k.box(IM.stone, 0.36, 0.06, 0.36, x, yy + 0.03, z); k.box(S.frame, 0.03, 1.7, 0.03, x, yy + 0.88, z);
      for (let q = 0; q < 5; q++) { const a = q * 0.32; k.box(S.frame, 0.03, 0.03, 0.32, x, yy + 1.72 + Math.sin(a) * 0.12, z - 0.16 - q * 0.28, 0); }
      k.geo(S.shade, cyl(0.06, 0.22, 0.2, 16, x, yy + 1.62, z - 1.45));   // l'arc s'avance au-dessus du canapé
    } else if (S.key === 'scandinave' || S.key === 'industriel') {   // trépied
      for (let q = 0; q < 3; q++) { const a = q * 2.094, g = cyl(0.015, 0.015, 1.5, 5, 0, 0, 0); g.rotateX(0.16); g.rotateY(a); g.translate(x + Math.sin(a) * 0.12, yy + 0.74, z + Math.cos(a) * 0.12); k.geo(S.key === 'industriel' ? S.frame : S.wood, g); }
      k.geo(S.shade, S.key === 'industriel' ? cyl(0.06, 0.24, 0.2, 16, x, yy + 1.5, z) : cyl(0.22, 0.22, 0.3, 18, x, yy + 1.55, z));
    } else {   // lampadaire laiton
      k.geo(S.frame, cyl(0.16, 0.18, 0.04, 16, x, yy + 0.02, z)); k.geo(S.frame, cyl(0.018, 0.018, 1.45, 8, x, yy + 0.74, z)); k.geo(S.shade, cyl(0.16, 0.24, 0.3, 18, x, yy + 1.55, z));
    }
  },
  tableLamp(k, x, y, z, S) { k.geo(S.key === 'classique' ? S.frame : S.key === 'scandinave' ? S.wood : IM.ceramic, cyl(0.07, 0.09, 0.26, 12, x, y + 0.13, z)); k.geo(S.shade, cyl(0.1, 0.15, 0.2, 14, x, y + 0.36, z)); },
  plantsS(k, n, spots, y0 = 0) { for (let q = 0; q < Math.min(n, spots.length); q++) this.plant2(k, spots[q][0], spots[q][1], y0); },
  /* panneau décoratif sur une cloison (peinture, briques, tasseaux de bois), interrompu aux portes */
  accentWall(k, ax, fixed, a0, a1, side, S, H, gaps = [], y0 = 0) {
    if (!S.accent && S.key !== 'scandinave') { if (S.wainscot) this.wainscot(k, ax, fixed, a0, a1, side, S, gaps, y0); return; }
    const segs = []; let u = a0; for (const g of gaps.slice().sort((p, q) => p[0] - q[0])) { if (g[0] > u + 0.05) segs.push([u, g[0]]); u = Math.max(u, g[1]); } if (a1 > u + 0.05) segs.push([u, a1]);
    const off = fixed + side * (0.075 + 0.011);
    for (const [s0, s1] of segs) {
      const L = s1 - s0, c = (s0 + s1) / 2;
      if (S.key === 'scandinave' && (!S.accent || S.R() < 0.5)) {   // tasseaux verticaux en bois
        const n = Math.floor(L / 0.09); for (let q = 0; q < n; q++) { const cc = s0 + (q + 0.5) * L / n; if (ax === 'x') k.box(S.wood, 0.045, H - 0.12, 0.025, cc, y0 + (H - 0.12) / 2 + 0.1, off + side * 0.012); else k.box(S.wood, 0.025, H - 0.12, 0.045, off + side * 0.012, y0 + (H - 0.12) / 2 + 0.1, cc); }
        if (ax === 'x') k.box(IM.dark, L, H - 0.12, 0.01, c, y0 + (H - 0.12) / 2 + 0.1, off); else k.box(IM.dark, 0.01, H - 0.12, L, off, y0 + (H - 0.12) / 2 + 0.1, c);
      } else if (ax === 'x') k.box(S.accent, L, H - 0.1, 0.02, c, y0 + (H - 0.1) / 2 + 0.09, off); else k.box(S.accent, 0.02, H - 0.1, L, off, y0 + (H - 0.1) / 2 + 0.09, c);
    }
  },
  /* lambris bas (style classique) */
  wainscot(k, ax, fixed, a0, a1, side, S, gaps = [], y0 = 0) {
    const segs = []; let u = a0; for (const g of gaps.slice().sort((p, q) => p[0] - q[0])) { if (g[0] > u + 0.05) segs.push([u, g[0]]); u = Math.max(u, g[1]); } if (a1 > u + 0.05) segs.push([u, a1]);
    const off = fixed + side * (0.075 + 0.012), wc = IM.white;
    for (const [s0, s1] of segs) {
      const L = s1 - s0, c = (s0 + s1) / 2;
      if (ax === 'x') { k.box(wc, L, 0.95, 0.02, c, y0 + 0.48, off); k.box(wc, L, 0.05, 0.05, c, y0 + 0.97, off + side * 0.015); } else { k.box(wc, 0.02, 0.95, L, off, y0 + 0.48, c); k.box(wc, 0.05, 0.05, L, off + side * 0.015, y0 + 0.97, c); }
      const n = Math.max(1, Math.round(L / 0.8)); for (let q = 0; q < n; q++) { const cc = s0 + (q + 0.5) * L / n, pw = L / n - 0.16; if (ax === 'x') k.box(IM.ceramic, pw, 0.6, 0.012, cc, y0 + 0.5, off + side * 0.016); else k.box(IM.ceramic, 0.012, 0.6, pw, off + side * 0.016, y0 + 0.5, cc); }
    }
  },
  fireplaceS(k, ax, fixed, c, side, S, y0 = 0) {
    const ry = ax === 'x' ? (side > 0 ? 0 : Math.PI) : (side > 0 ? Math.PI / 2 : -Math.PI / 2), off = fixed + side * 0.3;
    const x = ax === 'x' ? c : off, z = ax === 'x' ? off : c, p = k.obj(x, z, ry, y0), st = IM.stoneLight;
    p(st, 1.5, 1.1, 0.42, 0, 0.55, -0.05, true); p(IM.dark, 0.8, 0.62, 0.05, 0, 0.42, 0.17); p(st, 1.7, 0.08, 0.5, 0, 1.14, -0.03);
    p(IM.dark, 0.9, 0.03, 0.35, 0, 0.015, 0.4); for (let q = 0; q < 3; q++) p(IM.woodDark, 0.5, 0.08, 0.08, (q - 1) * 0.08, 0.16 + q * 0.07, 0.05, false);
    this.vase(k, x + (ax === 'x' ? 0.55 : 0), y0 + 1.18, z + (ax === 'x' ? 0 : 0.55), S.R);
    return { x, z, ry };
  },
  /* cuisine : meubles bas, plan de travail, crédence, évier, plaque, hotte, meubles hauts ou étagères, réfrigérateur */
  kitchenS(k, x, z, ry, L, S, y0 = 0, fridge = true, front = false) {
    const p = k.obj(x, z, ry, y0), cab = S.cab, R = S.R;
    p(IM.dark, L, 0.1, 0.55, 0, 0.05, -0.03); p(cab, L, 0.78, 0.6, 0, 0.49, 0, true); p(S.counter, L + 0.02, 0.04, 0.64, 0, 0.9, 0.01);
    const n = Math.max(2, Math.round(L / 0.6));
    for (let q = 1; q < n; q++) p(IM.dark, 0.006, 0.76, 0.01, -L / 2 + q * L / n, 0.5, 0.302);   // joints des portes
    if (S.key === 'moderne') p(IM.dark, L, 0.012, 0.01, 0, 0.82, 0.302); else for (let q = 0; q < n; q++) p(S.key === 'classique' ? S.frame : IM.metal, 0.14, 0.02, 0.03, -L / 2 + (q + 0.5) * L / n, 0.78, 0.31);   // poignées
    if (!front) { if (S.splash) p(S.splash, L, 0.56, 0.02, 0, 1.2, -0.3); else p(S.counter, L, 0.56, 0.02, 0, 1.2, -0.3); } else p(S.counter, L, 0.1, 0.02, 0, 0.97, -0.3);   // sous une fenêtre : simple remontée
    p(IM.metal, 0.55, 0.015, 0.42, -L / 4, 0.925, 0.02); p(IM.metal, 0.03, 0.3, 0.03, -L / 4, 1.07, -0.2); p(IM.metal, 0.03, 0.03, 0.18, -L / 4, 1.21, -0.12);   // évier, robinet
    p(IM.dark, 0.6, 0.012, 0.5, L / 4, 0.926, 0.02);
    for (const a of [-0.13, 0.13]) for (const b of [-0.1, 0.12]) k.geo(IM.stone, cyl(0.08, 0.08, 0.004, 14, x + (L / 4 + a) * Math.cos(ry) + (0.02 + b) * Math.sin(ry), y0 + 0.934, z - (L / 4 + a) * Math.sin(ry) + (0.02 + b) * Math.cos(ry)));
    if (front) { p(IM.metal, 0.62, 0.12, 0.5, L / 4, 1.75, -0.05); p(IM.dark, 0.6, 0.01, 0.48, L / 4, 1.69, -0.05); }   // hotte plate sous la fenêtre haute
    else if (S.upper) {
      const uL = L / 2 - 0.45; for (const e of [-1, 1]) p(cab, uL, 0.7, 0.35, e * (L / 4 + 0.225 - (e > 0 ? 0 : 0)) + (e > 0 ? 0.0 : 0), 1.85, -0.13);
      p(IM.metal, 0.62, 0.7, 0.3, L / 4, 1.85, -0.15);   // hotte
    } else {
      for (const yy of [1.55, 1.95]) { p(S.key === 'industriel' ? S.frame : S.wood, L * 0.55, 0.035, 0.26, -L / 5, yy, -0.18); }
      for (const yy of [1.57, 1.97]) for (let q = 0; q < 4; q++) { const lx = -L / 5 - L * 0.22 + q * L * 0.15; const nm = ['kr_jar_A_medium', 'kr_jar_B_medium', 'kn_cup-tea', 'kr_bowl'][q]; this.item(k, nm, x + lx * Math.cos(ry) - 0.18 * Math.sin(ry), yy + 0.02 + y0, z - lx * Math.sin(ry) - 0.18 * Math.cos(ry), ry, q === 3 ? 0.08 : 0.15); }
      p(S.key === 'industriel' ? S.frame : IM.metal, 0.62, 0.45, 0.32, L / 4, 1.9, -0.15); p(IM.dark, 0.18, 0.7, 0.18, L / 4, 2.45, -0.2);   // hotte
    }
    if (fridge) { const fm = S.key === 'moderne' || S.key === 'industriel' ? IM.metal : cab; p(fm, 0.75, 1.95, 0.64, L / 2 + 0.4, 0.975, 0, true); p(IM.dark, 0.74, 0.01, 0.01, L / 2 + 0.4, 1.25, 0.322); p(IM.metal, 0.03, 0.5, 0.04, L / 2 + 0.1, 1.4, 0.34); }
    this.counterStuff(k, x, z, ry, L, R);
    this.kitchenClutter(k, x, z, ry, L, S, front);
  },
  islandS(k, x, z, ry, S, y0 = 0, L = 2.0) {
    const p = k.obj(x, z, ry, y0);
    p(S.key === 'moderne' ? S.wood : S.cab, L, 0.88, 0.85, 0, 0.44, 0, true); p(S.counter, L + 0.1, 0.05, 1.05, 0, 0.905, 0.1);
    for (let q = 0; q < 3; q++) { const lx = -L / 2 + 0.4 + q * (L - 0.8) / 2; const sp = k.obj(x + lx * Math.cos(ry) + 0.85 * Math.sin(ry), z - lx * Math.sin(ry) + 0.85 * Math.cos(ry), ry, y0);
      sp(S.key === 'scandinave' ? S.wood : S.frame, 0.36, 0.05, 0.36, 0, 0.66, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) sp(S.key === 'scandinave' ? S.wood : S.frame, 0.03, 0.66, 0.03, a * 0.15, 0.33, b * 0.15); sp(S.frame, 0.3, 0.02, 0.02, 0, 0.25, 0.15); }
    { const c = Math.cos(ry), s = Math.sin(ry); const yt = y0 + 0.93; k.geo(IM.ceramic, cyl(0.17, 0.11, 0.08, 14, x - 0.3 * c, yt + 0.04, z + 0.3 * s)); for (let q = 0; q < 3; q++) this.item(k, ['kn_apple', 'kn_orange', 'kn_lemon'][q], x - 0.3 * c + (q - 1) * 0.06, yt + 0.06, z + 0.3 * s, 0, 0.07); }
  },
  diningS(it, k, x, z, ry, w, d, S, y0 = 0, pendant = true) {
    const p = k.obj(x, z, ry, y0), R = S.R;
    if (S.key === 'scandinave' && R() < 0.5) { k.geo(S.wood, cyl(0.6, 0.6, 0.04, 28, x, y0 + 0.75, z)); k.geo(S.wood, cyl(0.06, 0.08, 0.73, 10, x, y0 + 0.37, z)); k.geo(S.wood, cyl(0.3, 0.3, 0.03, 18, x, y0 + 0.015, z)); w = 1.1; d = 1.1; }
    else {
      const top = S.key === 'moderne' ? (R() < 0.5 ? S.furn : S.wood) : S.key === 'classique' ? S.furn : S.wood;
      p(top, w, 0.05, d, 0, 0.75, 0);
      if (S.key === 'industriel') { for (const a of [-1, 1]) { p(S.frame, 0.05, 0.73, d - 0.1, a * (w / 2 - 0.15), 0.365, 0); } }
      else for (const a of [-1, 1]) for (const b of [-1, 1]) p(S.key === 'moderne' ? S.frame : top, 0.06, 0.73, 0.06, a * (w / 2 - 0.1), 0.365, b * (d / 2 - 0.1));
    }
    this.colBox(k, x, z, ry, 0, 0, w, d, 0, 0.78);
    const n = Math.max(1, Math.floor(w / 0.7));
    for (let q = 0; q < n; q++) for (const sz of [-1, 1]) { const lx = -w / 2 + (q + 0.5) * w / n; this.chairS(k, x + lx * Math.cos(ry) + sz * (d / 2 + 0.3) * Math.sin(ry), z - lx * Math.sin(ry) + sz * (d / 2 + 0.3) * Math.cos(ry), ry + (sz > 0 ? Math.PI : 0), S, y0); }
    this.tableware(k, x, y0 + 0.775, z, ry, w, d);
    this.tableDecor(k, x, z, ry, S);
    if (pendant && it) { const top = (k.y0 || 0) + y0 + (it.H || 2.85); const m = n > 1 ? [-w / 4, w / 4] : [0]; for (const lx of m) this.pendant(it, x + lx * Math.cos(ry), z - lx * Math.sin(ry), top, S.shade); }
  },
  chairS(k, x, z, ry, S, y0 = 0) {
    const c = k.obj(x, z, ry, y0);
    if (S.key === 'moderne') { c(S.accents[3] === undefined ? IM.white : (S.R() < 0.5 ? IM.white : IM.dark), 0.44, 0.05, 0.44, 0, 0.46, 0); c(IM.white, 0.44, 0.38, 0.04, 0, 0.7, -0.2); for (const a of [-1, 1]) for (const b of [-1, 1]) c(S.frame, 0.025, 0.45, 0.025, a * 0.19, 0.225, b * 0.19); }
    else if (S.key === 'scandinave') { c(S.wood, 0.44, 0.04, 0.42, 0, 0.45, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) c(S.wood, 0.035, 0.45, 0.035, a * 0.18, 0.225, b * 0.17); c(S.wood, 0.42, 0.06, 0.04, 0, 0.78, -0.19); for (const a of [-1, 1]) c(S.wood, 0.03, 0.34, 0.03, a * 0.18, 0.62, -0.19); }
    else if (S.key === 'industriel') { c(S.frame, 0.42, 0.03, 0.42, 0, 0.46, 0); c(S.frame, 0.42, 0.3, 0.03, 0, 0.72, -0.2); for (const a of [-1, 1]) for (const b of [-1, 1]) c(S.frame, 0.03, 0.46, 0.03, a * 0.19, 0.23, b * 0.19); c(S.wood, 0.4, 0.02, 0.4, 0, 0.485, 0); }
    else { c(S.furn, 0.46, 0.06, 0.46, 0, 0.45, 0); c(S.sofa, 0.42, 0.06, 0.42, 0, 0.5, 0.01); c(S.furn, 0.44, 0.58, 0.05, 0, 0.78, -0.21); c(S.sofa, 0.36, 0.42, 0.02, 0, 0.8, -0.18); for (const a of [-1, 1]) for (const b of [-1, 1]) c(S.furn, 0.045, 0.45, 0.045, a * 0.19, 0.225, b * 0.19); }
  },
  /* lit : tête de lit vers -z local, pied vers +z */
  bedS(k, x, z, ry, S, dbl = true, y0 = 0) {
    if (!k._bed && !y0) k._bed = { x, z };   // v45 : premier lit (dormir chez soi)
    const p = k.obj(x, z, ry, y0), w = dbl ? 1.6 : 0.95, R = S.R, A = S.accents;
    if (S.key === 'moderne') { p(S.head, w + 0.25, 0.28, 2.15, 0, 0.14, 0, true); p(S.head, w + 0.7, 1.0, 0.12, 0, 0.62, -1.11); }
    else if (S.key === 'scandinave') { for (const a of [-1, 1]) for (const b of [-1, 1]) p(S.wood, 0.06, 0.25, 0.06, a * (w / 2 + 0.05), 0.125, b * 1.0); p(S.wood, w + 0.14, 0.12, 2.1, 0, 0.28, 0, true); for (let q = 0; q < 6; q++) p(S.wood, (w + 0.14) / 6 - 0.03, 0.85, 0.04, -w / 2 + (q + 0.5) * (w + 0.14) / 6 - 0.07, 0.62, -1.06); }
    else if (S.key === 'industriel') { p(S.frame, w + 0.1, 0.06, 2.1, 0, 0.3, 0, true); for (const a of [-1, 1]) { p(S.frame, 0.05, 1.05, 0.05, a * (w / 2 + 0.03), 0.52, -1.04); p(S.frame, 0.05, 0.55, 0.05, a * (w / 2 + 0.03), 0.27, 1.04); } p(S.frame, w + 0.1, 0.05, 0.05, 0, 1.02, -1.04); for (let q = 1; q < 6; q++) p(S.frame, 0.025, 0.55, 0.025, -w / 2 + q * w / 6, 0.72, -1.04); p(S.frame, w + 0.1, 0.05, 0.05, 0, 0.53, 1.04); }
    else { p(S.furn, w + 0.16, 0.3, 2.12, 0, 0.2, 0, true); p(S.furn, w + 0.24, 1.25, 0.08, 0, 0.7, -1.07); p(S.wood, w - 0.1, 0.7, 0.02, 0, 0.82, -1.03); p(S.furn, w + 0.24, 0.7, 0.08, 0, 0.4, 1.07); for (const a of [-1, 1]) p(S.furn, 0.1, 0.1, 0.1, a * (w / 2 + 0.1), 1.37, -1.07); }
    p(S.linen, w, 0.22, 1.98, 0, 0.44, 0.02);
    p(S.duvet, w + 0.06, 0.08, 1.35, 0, 0.58, 0.36); p(S.duvet, w + 0.07, 0.3, 0.02, 0, 0.45, 1.03);
    if (R() < 0.6) p(A[Math.floor(R() * A.length)], w + 0.08, 0.025, 0.42, 0, 0.635, 0.78);   // plaid au pied du lit
    for (const e of (dbl ? [-0.38, 0.38] : [0])) { p(S.linen, 0.6, 0.14, 0.38, e, 0.62, -0.8); if (S.key !== 'industriel') p(A[Math.floor(R() * A.length)], 0.42, 0.32, 0.1, e * 0.8, 0.72, -0.62); }
    // chevets et lampes
    for (const e of (dbl ? [-1, 1] : [1])) {
      const lx = e * (w / 2 + 0.38), lz = -0.82, nx = x + lx * Math.cos(ry) + lz * Math.sin(ry), nz = z - lx * Math.sin(ry) + lz * Math.cos(ry);
      if (S.key === 'moderne') p(S.furn, 0.48, 0.2, 0.38, lx, 0.5, lz); else if (S.key === 'industriel') { p(S.wood, 0.45, 0.04, 0.4, lx, 0.55, lz); for (const a of [-1, 1]) p(S.frame, 0.03, 0.55, 0.36, lx + a * 0.2, 0.275, lz); } else p(S.key === 'classique' ? S.furn : S.wood, 0.46, 0.55, 0.4, lx, 0.275, lz, true);
      this.tableLamp(k, nx, y0 + (S.key === 'moderne' ? 0.6 : 0.57), nz, S);
    }
    this.bedClutter(k, x, z, ry, S, dbl);
  },
  wardrobeS(k, x, z, ry, w, S, y0 = 0) {
    const p = k.obj(x, z, ry, y0), m = S.key === 'industriel' ? S.wood : S.furn;
    p(m, w, 2.1, 0.6, 0, 1.05, 0, true); const n = Math.max(2, Math.round(w / 0.55));
    for (let q = 1; q < n; q++) p(IM.dark, 0.008, 2.0, 0.01, -w / 2 + q * w / n, 1.05, 0.302);
    for (let q = 0; q < n; q++) if (S.key !== 'moderne') p(S.key === 'classique' ? S.frame : IM.metal, 0.02, 0.18, 0.03, -w / 2 + q * w / n + (q % 2 ? 0.06 : w / n - 0.06), 1.1, 0.315);
    if (S.key === 'industriel') for (const a of [-1, 1]) p(S.frame, 0.04, 2.12, 0.62, a * (w / 2 + 0.02), 1.06, 0);
  },
  dresserS(k, x, z, ry, S, y0 = 0) {
    const p = k.obj(x, z, ry, y0), m = S.key === 'industriel' ? S.wood : S.furn;
    p(m, 1.1, 0.82, 0.48, 0, 0.41, 0, true); for (let q = 1; q < 3; q++) p(IM.dark, 1.08, 0.008, 0.01, 0, q * 0.27, 0.242);
    for (let q = 0; q < 3; q++) p(S.key === 'classique' ? S.frame : IM.metal, 0.16, 0.02, 0.03, 0, 0.15 + q * 0.27, 0.255);
    const c = Math.cos(ry), s = Math.sin(ry); this.vase(k, x + 0.3 * c, y0 + 0.82, z - 0.3 * s, S.R); this.item(k, 'kf_pictureframe_standing_' + (S.R() < 0.5 ? 'A' : 'B'), x - 0.3 * c, y0 + 0.82, z + 0.3 * s, ry, 0.22);
  },
  /* salle de bain : douche à l'italienne ou baignoire, meuble vasque, miroir, WC, sèche-serviettes */
  bathS(k, x0, x1, z0, z1, S, y0 = 0) {
    const cx = (x0 + x1) / 2, R = S.R;
    if (S.shower) {
      const sx = x1 - 0.55, sz = z1 - 0.55; k.box(S.tiles, 1.0, 0.04, 1.0, sx, y0 + 0.02, sz); k.box(IM.glass, 0.02, 1.95, 0.95, sx - 0.5, y0 + 1.0, sz - 0.02); k.box(IM.metal, 0.03, 0.03, 0.3, x1 - 0.2, y0 + 2.05, sz);
      k.geo(IM.metal, cyl(0.12, 0.12, 0.01, 16, x1 - 0.2, y0 + 2.04, sz)); k.cols.push({ minX: sx - 0.52, maxX: sx - 0.48, minZ: sz - 0.5, maxZ: sz + 0.46, y0: y0 + (k.y0 || 0), y1: y0 + (k.y0 || 0) + 2, type: 'wall' });
    } else this.bath(k, cx, z1 - 0.45, 0);
    // carrelage mural (crédence de la douche ou de la baignoire)
    k.box(S.tiles, x1 - x0 - 0.2, 1.2, 0.012, cx, y0 + 0.6 + (S.shower ? 0.5 : 0), z1 - 0.082);
    const vw = Math.min(1.2, (z1 - z0) - 1.2), vz = z0 + 0.35 + vw / 2, vm = S.key === 'moderne' ? S.wood : S.key === 'industriel' ? S.wood : S.furn;
    const p = k.obj(x1 - 0.32, vz, -Math.PI / 2, y0);
    p(vm, vw, 0.45, 0.48, 0, 0.62, 0, true); p(IM.ceramic, Math.min(0.55, vw - 0.1), 0.12, 0.4, 0, 0.9, 0.02); p(IM.metal, 0.03, 0.2, 0.03, 0, 1.02, -0.18);
    p(S.key === 'classique' ? S.frame : IM.dark, vw - 0.05, 0.85, 0.03, 0, 1.6, -0.24); p(IM.mirror, vw - 0.12, 0.78, 0.02, 0, 1.6, -0.22);
    if (S.key === 'industriel') for (const a of [-1, 1]) p(S.frame, 0.03, 0.62, 0.03, a * (vw / 2 - 0.05), 0.31, 0.2);
    // WC suspendu
    { const tz = z0 + 0.4; k.box(IM.ceramic, 0.38, 0.38, 0.55, x0 + 0.5, y0 + 0.4, tz + 0.15, 0, true); k.box(IM.ceramic, 0.4, 0.04, 0.5, x0 + 0.5, y0 + 0.61, tz + 0.16); k.box(S.key === 'moderne' ? IM.white : S.wall, 0.5, 1.1, 0.18, x0 + 0.5, y0 + 0.55, tz - 0.2); }
    // sèche-serviettes et serviettes
    { const tx = x0 + 0.12, tz = (z0 + z1) / 2; for (let q = 0; q < 6; q++) k.box(S.key === 'industriel' ? S.frame : IM.white, 0.03, 0.025, 0.5, tx, y0 + 0.5 + q * 0.18, tz); k.box(S.accents[Math.floor(R() * S.accents.length)], 0.04, 0.55, 0.45, tx + 0.04, y0 + 1.0, tz); }
    if (S.plants > 2) this.plant2(k, x0 + 0.35, z1 - 0.35, y0);
    this.bathClutter(k, x0, x1, z0, z1, S);
  },
  /* tuyaux et poutres métalliques apparents sous le plafond (loft) */
  ducts(k, x0, x1, z, H, S) { k.geo(S.frame, cyl(0.16, 0.16, x1 - x0, 14, (x0 + x1) / 2, H - 0.3, z, 0, 0, Math.PI / 2)); for (let x = x0 + 0.6; x < x1; x += 1.6) k.box(S.frame, 0.04, 0.2, 0.36, x, H - 0.1, z); },
  beams(k, W, D, H, S) { for (let x = -W / 2 + 2; x < W / 2 - 1; x += 2.6) k.box(S.frame, 0.16, 0.26, D - 0.2, x, H - 0.13, 0); },

  /* ======================= maison de plain-pied ======================= */
  layHouse(it, R, wallMat) {
    const { W, D, H, kit } = it, S = it.style || HomeStyle.pick(it.b.acc.seed);
    const zc = -D / 2 + D * (0.52 + S.R() * 0.07), xs = -W / 2 + W * (0.56 + S.R() * 0.06), xb = W * (0.1 + S.R() * 0.12);
    const bedDoorC = (-W / 2 + xb) / 2, bathDoorC = (xb + W / 2) / 2;
    this.wall(it, wallMat, 'x', zc, -W / 2, W / 2, H, 0, [{ c: bedDoorC, w: 0.95, type: 'door' }, { c: bathDoorC, w: 0.85, type: 'door' }]);
    if (!S.open) this.wall(it, wallMat, 'z', xs, -D / 2, zc, H, 0, [{ c: (-D / 2 + zc) / 2, w: 1.8, type: 'gap' }]);
    this.wall(it, wallMat, 'z', xb, zc, D / 2, H, 0, []);
    if (!S.open) kit.box(IM.tiles, W / 2 - xs + 0.5, 0.012, zc + D / 2, (xs + W / 2) / 2, 0.006, (-D / 2 + zc) / 2);
    kit.box(IM.tiles, W / 2 - xb, 0.012, D / 2 - zc, (xb + W / 2) / 2, 0.006, (zc + D / 2) / 2);
    if (S.ducts) { this.beams(kit, W, D, H, S); this.ducts(kit, -W / 2 + 0.2, W / 2 - 0.2, zc - 0.5, H, S); }
    // ---- séjour : x de -W/2 à xs, z de -D/2 à zc
    const lz = (-D / 2 + zc) / 2, lw = xs + W / 2;
    this.accentWall(kit, 'x', zc, -W / 2 + 0.1, xs - 0.1, -1, S, H, [[bedDoorC - 0.6, bedDoorC + 0.6]]);
    this.tvS(kit, -W / 2 + 0.35, lz, Math.PI / 2, S);
    const sx = -W / 2 + Math.min(3.1, lw - 1.6);
    const ch1 = this.sofaS(kit, sx, lz, -Math.PI / 2, S);
    it.spots.sit.push(...this.sofaSeats(sx, lz, -Math.PI / 2, 0, 0.6));
    it.spots.stand.push({ x: W / 2 - 1.15, y: 0, z: lz + 0.3, yaw: Math.PI / 2 });
    this.rugS(kit, (-W / 2 + sx) / 2 + 0.2, lz, Math.min(2.6, sx + W / 2 - 0.3), 2.0, S);
    this.coffeeS(kit, (-W / 2 + 0.35 + sx) / 2 + 0.15, lz - ch1 * 0.75, Math.PI / 2, S);
    this.lampS(kit, sx + 0.2, lz + 1.45, S);
    if (S.fireplace) this.fireplaceS(kit, 'x', zc, (-W / 2 + bedDoorC - 0.6) / 2 + 0.1 > -W / 2 + 0.9 ? (-W / 2 + bedDoorC - 0.6) / 2 + 0.1 : -W / 2 + 1.0, -1, S);
    else if (S.key === 'industriel' || S.key === 'scandinave') this.bookcase(kit, Math.min(xs - 1.0, bedDoorC + 1.4), zc - 0.25, Math.PI, R);
    else kit.box(S.furn, 1.5, 0.75, 0.42, Math.min(xs - 1.0, bedDoorC + 1.5), 0.375, zc - 0.29, 0, true);   // buffet bas
    if (S.key === 'classique') { this.armchair(kit, -W / 2 + 1.0, -D / 2 + 0.75, Math.PI / 4, R); this.tableLamp(kit, sx, 0.55, lz - 1.5, S); kit.box(S.furn, 0.45, 0.55, 0.45, sx, 0.275, lz - 1.5, 0, true); }
    this.plantsS(kit, S.plants, [[xs - 0.45, -D / 2 + 0.45], [-W / 2 + 0.45, zc - 0.45], [-W / 2 + 0.45, -D / 2 + 0.45], [xs - 0.45, zc - 0.5], [sx + 0.6, lz - 1.6]]);
    this.light(it, (-W / 2 + xs) / 2, H, lz);
    // ---- cuisine et repas : x de xs à W/2
    const kL = Math.min(3.4, zc + D / 2 - 1.8), kx = W / 2 - 0.42, kz = lz + 0.2;
    const kl = S.R();
    if (kl < 0.4 || W / 2 - xs < 3.4) {   // linéaire contre le mur latéral, table au milieu
      this.kitchenS(kit, kx, kz, -Math.PI / 2, kL, S);
      if (S.island && S.open && W / 2 - xs > 4.2) { this.islandS(kit, kx - 2.0, kz, -Math.PI / 2, S, 0, Math.min(2.0, kL - 0.4)); this.diningS(it, kit, xs - 0.6, lz, Math.PI / 2, 1.6, 0.9, S); }
      else this.diningS(it, kit, (xs + W / 2) / 2 - 0.5, lz, Math.PI / 2, 1.4, 0.85, S);
    } else {   // contre le mur de façade (évier sous la fenêtre), table vers le séjour
      const fL = Math.min(3.2, W / 2 - xs - 1.2);
      this.kitchenS(kit, W / 2 - 0.2 - fL / 2 - 0.85, -D / 2 + 0.42, 0, fL, S, 0, true, true);
      const isl = S.island && W / 2 - xs > 3.8 && zc + D / 2 > 4.4;
      if (isl) this.islandS(kit, W / 2 - 0.4 - fL / 2 - 0.85, -D / 2 + 2.1, 0, S, 0, Math.min(2.0, fL));
      if (!isl || zc + D / 2 > 5.6) { let dx = (xs + W / 2) / 2; if (Math.abs(dx - bathDoorC) < 1.5) dx = bathDoorC + (bathDoorC - xs > W / 2 - bathDoorC ? -1.55 : 1.55); dx = clamp(dx, xs + 1.2, W / 2 - 1.2); this.diningS(it, kit, dx, zc - 1.45, 0, 1.4, 0.85, S); }
      kit.box(IM.metal, 0.3, 0.55, 0.3, xs + 0.35, 0.275, zc - 0.4, 0, true);
    }
    if (kl < 0.4 || W / 2 - xs < 3.4) { this.clock(kit, 'x', -D / 2, (xs + W / 2) / 2, 2.2); kit.box(IM.metal, 0.3, 0.55, 0.3, xs + 0.35, 0.275, -D / 2 + 0.4, 0, true); }
    this.light(it, (xs + W / 2) / 2, H, lz);
    // ---- chambre : x de -W/2 à xb, z de zc à D/2
    const bw = xb + W / 2, bd = D / 2 - zc, bz = (zc + D / 2) / 2;
    if (S.R() < 0.5 || bw < 3.2) { this.bedS(kit, (-W / 2 + xb) / 2, D / 2 - 1.15, Math.PI, S); this.wardrobeS(kit, -W / 2 + 0.38, zc + Math.min(1.4, bd / 2), Math.PI / 2, Math.min(1.6, bd - 2.6 > 1 ? 1.6 : 1.2), S); }
    else { this.bedS(kit, -W / 2 + 1.15, bz + 0.2, -Math.PI / 2 + Math.PI, S); this.wardrobeS(kit, (-W / 2 + xb) / 2 + 0.3, D / 2 - 0.38, Math.PI, Math.min(1.8, bw - 2.2), S); }
    this.dresserS(kit, xb - 0.38, zc + 1.0 + (bd > 3.6 ? 0.6 : 0), -Math.PI / 2, S);
    this.rugS(kit, (-W / 2 + xb) / 2, bz, Math.min(2.2, bw - 1.2), 1.4, S);
    this.art(kit, 'z', xb, bz, 1.6, -1, R, 0.7, 0.5);
    this.light(it, (-W / 2 + xb) / 2, H, bz);
    // ---- salle de bain : x de xb à W/2
    this.bathS(kit, xb + 0.08, W / 2 - 0.08, zc + 0.08, D / 2 - 0.08, S);
    this.light(it, (xb + W / 2) / 2, H, bz, 0.8);
    it._entryLim = [-W / 2 + 0.95, xs - 0.1]; this.entryS(it, kit, S);
    it.title = S.title;
  },

  /* ======================= maison à étage ======================= */
  /* rez-de-chaussée : séjour à gauche, cuisine et repas à droite, escalier le long du mur droit qui monte vers le fond ;
     étage : palier en haut de l'escalier, dégagement le long du mur du fond, chambre parentale (toute la moitié gauche,
     coin lecture), salle d'eau, seconde chambre ou bureau communicant avec la chambre parentale */
  layHouse2(it, R, wallMat) {
    const { W, D, kit } = it, S = it.style || HomeStyle.pick(it.b.acc.seed);
    const H = 2.85, F2 = 3.0, xm = -W / 2 + W * (0.46 + S.R() * 0.08);
    const sw = 1.1, run = 3.8, z1 = D / 2 - 1.6, zs0 = z1 - run, sx = W / 2 - 0.08 - sw / 2;
    for (let q = 0; q < 13; q++) { const h = (q + 1) * F2 / 13; kit.box(S.key === 'moderne' ? S.wood : S.key === 'industriel' ? S.frame : S.furn, sw, h, run / 13 + 0.01, sx, h / 2, zs0 + (q + 0.5) * run / 13); }
    kit.geo(S.key === 'scandinave' ? S.wood : S.frame, bx(0.04, 0.04, Math.hypot(run, F2), sx - sw / 2 + 0.03, 0, 0).rotateX(-Math.atan2(F2, run)).translate(0, F2 / 2 + 0.95, zs0 + run / 2));
    it.stairs = { x0: sx - sw / 2, x1: sx + sw / 2, z0: zs0, z1, h: F2 };
    const hx0 = sx - sw / 2 - 0.05, hole = { x0: hx0, x1: W / 2, z0: zs0 - 0.1, z1 };
    it.upper = { y: F2, hole };
    // dalle de l'étage autour de la trémie, plafonds
    kit.box(IM.wood, hx0 + W / 2, 0.2, D, (-W / 2 + hx0) / 2, F2 - 0.1, 0);
    kit.box(IM.wood, W / 2 - hx0, 0.2, hole.z0 + D / 2, (hx0 + W / 2) / 2, F2 - 0.1, (-D / 2 + hole.z0) / 2);
    kit.box(IM.wood, W / 2 - hx0, 0.2, D / 2 - z1, (hx0 + W / 2) / 2, F2 - 0.1, (z1 + D / 2) / 2);
    kit.box(IM.ceiling, W, 0.06, D, 0, F2 - 0.22, 0);
    kit.box(IM.ceiling, W, 0.1, D, 0, F2 + H + 0.05, 0);
    const up = { obj: (x, z, ry, y0 = 0) => kit.obj(x, z, ry, F2 + y0), box: (m, w, h, d, x, y, z, ry, c) => kit.box(m, w, h, d, x, y + F2, z, ry, c), geo: (m, g) => kit.geo(m, g.translate(0, F2, 0)), inst: (n, x, y, z, ...r) => kit.inst(n, x, y + F2, z, ...r), cols: kit.cols, y0: F2, relGeo: true };
    // garde-corps : bord avant de la trémie, et côté gauche là où il n'y a pas de cloison (avant z = 0)
    const gm = S.key === 'scandinave' ? S.wood : S.key === 'classique' ? S.furn : S.frame;
    const rail = (ax, a0, a1, fixed) => {
      if (a1 - a0 < 0.4) return;
      const L = a1 - a0, c = (a0 + a1) / 2;
      if (S.key === 'moderne') { if (ax === 'x') { up.box(IM.glass, L, 1.0, 0.03, c, 0.5, fixed, 0, true); up.box(S.frame, L, 0.04, 0.05, c, 1.0, fixed); } else { up.box(IM.glass, 0.03, 1.0, L, fixed, 0.5, c, 0, true); up.box(S.frame, 0.05, 0.04, L, fixed, 1.0, c); } return; }
      if (ax === 'x') up.box(gm, L, 0.05, 0.06, c, 1.0, fixed, 0, true); else up.box(gm, 0.06, 0.05, L, fixed, 1.0, c, 0, true);
      for (let u = a0 + 0.12; u < a1; u += 0.12) { if (ax === 'x') up.box(gm, 0.025, 1.0, 0.025, u, 0.5, fixed); else up.box(gm, 0.025, 1.0, 0.025, fixed, 0.5, u); }
      if (ax === 'x') kit.cols.push({ minX: a0, maxX: a1, minZ: fixed - 0.04, maxZ: fixed + 0.04, y0: F2, y1: F2 + 1.0, type: 'wall' }); else kit.cols.push({ minX: fixed - 0.04, maxX: fixed + 0.04, minZ: a0, maxZ: a1, y0: F2, y1: F2 + 1.0, type: 'wall' });
    };
    rail('x', hx0, W / 2 - 0.08, hole.z0);
    rail('z', hole.z0, Math.min(0, z1), hx0);
    // murs de l'étage
    const winSet = (len) => { const o = []; const n = Math.max(1, Math.floor(len / 3.4)); for (let q = 0; q < n; q++) o.push({ c: -len / 2 + (q + 0.5) * len / n, w: 1.2, type: 'window' }); return o; };
    this.wall(it, wallMat, 'x', -D / 2, -W / 2, W / 2, H, F2, winSet(W));
    this.wall(it, wallMat, 'x', D / 2, -W / 2, W / 2, H, F2, winSet(W));
    this.wall(it, wallMat, 'z', -W / 2, -D / 2, D / 2, H, F2, winSet(D));
    this.wall(it, wallMat, 'z', W / 2, -D / 2, D / 2, H, F2, winSet(D));
    const hallZ = z1 + 0.8;
    this.wall(it, wallMat, 'z', xm, -D / 2, D / 2, H, F2, [{ c: hallZ, w: 0.9, type: 'door' }, { c: -D / 2 + 1.4, w: 0.9, type: 'door' }]);
    this.wall(it, wallMat, 'x', 0, xm, hole.z0 >= 0 ? W / 2 : hx0, H, F2, []);
    this.wall(it, wallMat, 'x', z1, xm, hx0, H, F2, [{ c: xm + 0.83, w: 0.85, type: 'door' }]);
    this.wall(it, wallMat, 'z', hx0, Math.max(0, hole.z0), z1, H, F2, []);
    // ---- rez-de-chaussée : séjour à gauche, cuisine à droite
    if (!S.open) this.wall(it, wallMat, 'z', xm, -D / 2, -D / 2 + D * 0.45, H, 0, []);
    if (S.ducts) this.beams(kit, W, D, F2 - 0.22, S);
    { const n = Math.max(1, Math.floor(D / 3.4)), gaps = []; for (let q = 0; q < n; q++) { const c = -D / 2 + (q + 0.5) * D / n; gaps.push([c - 0.75, c + 0.75]); } this.accentWall(kit, 'z', -W / 2, -D / 2 + 0.2, D / 2 - 0.2, 1, S, H, gaps); }
    const lz = D * 0.1;
    this.tvS(kit, -W / 2 + 0.35, lz, Math.PI / 2, S);
    const sxx = -W / 2 + Math.min(3.3, (xm + W / 2) - 1.4);
    const ch2 = this.sofaS(kit, sxx, lz, -Math.PI / 2, S);
    it.spots.sit.push(...this.sofaSeats(sxx, lz, -Math.PI / 2, 0, 0.6));
    it.spots.stand.push({ x: (xm + W / 2) / 2 - 0.2, y: 0, z: -D / 2 + 1.15, yaw: Math.PI });
    this.rugS(kit, (-W / 2 + sxx) / 2 + 0.2, lz, Math.min(2.6, sxx + W / 2 - 0.3), 2.0, S);
    this.coffeeS(kit, (-W / 2 + 0.35 + sxx) / 2 + 0.15, lz - ch2 * 0.75, Math.PI / 2, S);
    this.lampS(kit, sxx + 0.2, lz + 1.45, S);
    if (S.fireplace) this.fireplaceS(kit, 'x', D / 2, (-W / 2 + xm) / 2, -1, S);
    else this.bookcase(kit, (-W / 2 + xm) / 2, D / 2 - 0.35, Math.PI, R);
    if (S.key === 'classique') this.armchair(kit, -W / 2 + 0.9, D / 2 - 0.9, Math.PI * 0.75, R);
    this.plantsS(kit, S.plants, [[-W / 2 + 0.5, -D / 2 + 0.5], [xm - 0.5, -D / 2 + 0.5], [-W / 2 + 0.5, D / 2 - 0.5], [xm - 0.5, D / 2 - 1.2]]);
    const kL = Math.min(3.0, W / 2 - 1.6);
    this.kitchenS(kit, (xm + W / 2) / 2 - 0.2, -D / 2 + 0.42, 0, kL, S, 0, true, true);
    if (S.island && S.open && W / 2 - xm > 4.0 && zs0 + D / 2 > 4.4) { this.islandS(kit, (xm + W / 2) / 2 - 0.4, -D / 2 + 2.1, 0, S, 0, Math.min(1.8, kL)); this.diningS(it, kit, xm - 0.2, zs0 - 0.6, 0, 1.4, 0.85, S); }
    else this.diningS(it, kit, Math.min((xm + W / 2) / 2 - 0.6, hx0 - 1.3), -D / 2 + 2.6, 0, 1.4, 0.8, S);
    this.light(it, (-W / 2 + xm) / 2, H, 0); this.light(it, (xm + W / 2) / 2 - 0.8, H, -D / 4);
    // ---- étage : chambre parentale (moitié gauche)
    this.bedS(up, (-W / 2 + xm) / 2, -D / 2 + 1.15, 0, S);
    this.rugS(up, (-W / 2 + xm) / 2, -D / 2 + 2.7, Math.min(2.2, xm + W / 2 - 1), 1.4, S);
    this.wardrobeS(up, -W / 2 + 0.38, Math.min(0.2, D / 2 - 2.6), Math.PI / 2, 1.6, S);
    this.dresserS(up, xm - 0.38, Math.min(0.0, hallZ - 1.6), -Math.PI / 2, S);
    { const ax = -W / 2 + 1.0, az = D / 2 - 1.0;   // coin lecture : fauteuil, lampadaire, bibliothèque, plante
      this.armchair(up, ax, az, Math.PI * 0.75, R); this.lampS(up, ax - 0.55, az + 0.45, S);
      this.bookcase(kit, Math.min((-W / 2 + xm) / 2 + 0.6, xm - 1.9), D / 2 - 0.35, Math.PI, R, F2);
      if (S.plants > 1) this.plant2(up, xm - 0.5, D / 2 - 0.5 - 1.6 > hallZ + 0.6 ? D / 2 - 0.5 : 0.9, 0); }
    this.art(up, 'z', -W / 2, -D / 2 + 1.15, 1.7, 1, R, 0.9, 0.6);
    // ---- seconde chambre ou bureau (devant à droite, porte vers la chambre parentale)
    const rx = (xm + hx0) / 2;
    if (S.R() < 0.55) {
      this.bedS(up, rx + 0.2, -D / 2 + 1.15, 0, S, false);
      const dz = Math.min(-0.9, -D / 2 + 2.7), dx = hx0 - 0.42; up.box(S.wood, 0.6, 0.04, 1.1, dx, 0.74, dz, 0, true); for (const e of [-1, 1]) up.box(S.key === 'scandinave' ? S.wood : S.frame, 0.56, 0.72, 0.03, dx, 0.36, dz + e * 0.52);
      this.chairS(up, dx - 0.55, dz, Math.PI / 2, S); this.item(up, 'kf_lamp_table', dx, 0.76, dz - 0.35, 0, 0.36);
      up.box(S.accents[0], 1.0, 0.012, 1.0, rx, 0.012, -D / 2 + 2.6); this.toys(up, rx, -D / 2 + 2.6, S);
      this.item(up, 'kf_pillow_A', rx - 0.6, 0.0, Math.min(-0.5, -D / 2 + 3.3), 0, 0.14);
      it.title2 = 'chambre d\'enfant';
    } else {
      const dz = -D / 2 + 0.75; up.box(S.key === 'industriel' ? S.wood : S.furn, 1.4, 0.04, 0.7, rx, 0.74, dz, 0, true); for (const a of [-1, 1]) up.box(S.key === 'scandinave' ? S.wood : S.frame, 0.04, 0.72, 0.65, rx + a * 0.66, 0.36, dz);
      this.chair(up, rx, dz + 0.6, Math.PI, IM.leather, 0); this.deskStuff(up, rx, 0.76, dz, R); up.box(IM.screen, 0.6, 0.36, 0.03, rx, 1.02, dz - 0.22);
      this.bookcase(kit, hx0 - 0.3, Math.min(-1.0, -D / 2 + 2.7), -Math.PI / 2, R, F2);
      this.armchair(up, xm + 0.75, Math.min(-0.9, -D / 2 + 3.0), Math.PI / 2, R);
    }
    // ---- salle d'eau (entre la cloison z = 0 et le dégagement), douche à l'italienne
    { const sh = S.shower; S.shower = true; this.bathS(up, xm + 0.08, hx0 - 0.08, 0.08, z1 - 0.08, S); S.shower = sh; }
    up.box(IM.tiles, hx0 - xm - 0.1, 0.012, z1 - 0.1, (xm + hx0) / 2, 0.006, z1 / 2);
    // ---- dégagement : tableau, applique
    this.art(up, 'x', D / 2, (xm + hx0) / 2, 1.6, -1, R, 0.8, 0.5);
    this.light(it, (-W / 2 + xm) / 2, F2 + H, -D / 4); this.light(it, rx, F2 + H, -D / 4); this.light(it, (xm + hx0) / 2, F2 + H, z1 / 2, 0.7);
    it._entryLim = [-W / 2 + 0.95, xm - 0.95]; this.entryS(it, kit, S);
    it.title = S.title + ' à étage';
  },
});

/* =====================================================================
   v37 : objets du quotidien (maisons) et décor des commerces et bureaux.
   Petits objets sans volume de collision (on ne s'y cogne pas), fusionnés
   par matériau ou instanciés : coût négligeable, rendus seulement à
   l'intérieur.
   ===================================================================== */
const HomeDecor = {
  _m: null,
  mats() {
    if (this._m) return this._m;
    const c = (h, r = 0.7, m = 0) => HomeStyle.c(h, r, m);
    return this._m = {
      paper: c(0xf4f2ec, 0.9), mag: [0xc83a3a, 0x2a5a9a, 0xe8c040, 0x2a2a2c, 0x3a8a5a].map(h => c(h, 0.6)), black: c(0x1a1a1c, 0.5), chrome: c(0xd8dadc, 0.2, 0.9),
      red: c(0xc0281e, 0.5), green: HomeStyle.mat('exitG', { color: 0x10a040, emissive: 0x20ff60, emissiveIntensity: 0.9, roughness: 0.5 }), toy: [0xe83a3a, 0x3a7ae8, 0xf2c23a, 0x3ab85a, 0xe87ad8].map(h => c(h, 0.5)),
      bottle: [0xf2f0ea, 0x6ab0d8, 0xe8a0b8, 0x9ad89a, 0x2a2a2c].map(h => c(h, 0.35)), wax: c(0xf4ecd8, 0.8), glassG: c(0x3a6a4a, 0.15, 0.2),
      poster: [0xd83a3a, 0x2a6ad8, 0xf2c23a, 0x1d1d20, 0x3ab87a, 0xe86a2a, 0x8a4ad1, 0xf2f0ea].map(h => c(h, 0.75)),
    };
  },
};
Object.assign(Interior, {
  /* boîte posée sur un plan : (x, y bas, z) dans le repère de la maison (y relatif au niveau de k) */
  _bx(k, m, w, h, d, x, y, z, ry = 0) { k.box(m, w, h, d, x, y + h / 2, z, ry); },
  /* entrée : banc à chaussures, chaussures, patères et manteaux, miroir, vide-poche */
  entryS(it, k, S) {
    const M = HomeDecor.mats(), D = it.D, W = it.W, ex = it.exit.x, z = -D / 2 + 0.28, R = S.R;
    // côté de la porte le plus éloigné des fenêtres de la façade (mêmes positions que dans generate)
    const n = Math.max(1, Math.floor(W / 3.4)), wins = []; for (let q = 0; q < n; q++) { const c = -W / 2 + (q + 0.5) * W / n; if (Math.abs(c - ex) > 1.6) wins.push(c); }
    const lim = it._entryLim || [-W / 2 + 0.2, W / 2 - 0.2];   // cloisons, cuisine, plantes d'angle
    const room = (sg) => { let m = (sg < 0 ? ex - 0.55 - lim[0] : lim[1] - ex - 0.55); for (const c of wins) if ((c - ex) * sg > 0) m = Math.min(m, Math.abs(c - ex) - 0.55 - 0.65 - 0.3); return m; };
    const sg = room(-1) >= room(1) ? -1 : 1, x = ex + sg * 1.12;
    if (room(sg) < 1.0) return;
    this._bx(k, S.key === 'industriel' ? S.wood : S.furn, 0.8, 0.45, 0.32, x, 0, z); k.cols.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.16, maxZ: z + 0.16, y0: 0, y1: 0.45, type: 'wall' });
    for (let q = 0; q < 3; q++) { const sx = x - 0.28 + q * 0.27, m = [M.black, S.accents[q % S.accents.length], IM.white][q]; for (const e of [-0.05, 0.05]) this._bx(k, m, 0.09, 0.08, 0.26, sx + e, 0.0, z + 0.3); }
    this._bx(k, S.wood, 0.9, 0.08, 0.03, x, 1.62, -D / 2 + 0.09);
    for (let q = 0; q < 4; q++) { const hx = x - 0.33 + q * 0.22; this._bx(k, M.chrome, 0.02, 0.02, 0.08, hx, 1.64, -D / 2 + 0.14); if (q < 3 && R() < 0.85) this._bx(k, [S.sofa, M.black, S.accents[1] || M.black][q], 0.38, 0.85, 0.12, hx + (R() - 0.5) * 0.04, 0.82, -D / 2 + 0.2); }
    this._bx(k, M.black, 0.05, 0.75, 0.05, x + 0.48, 0.0, z + 0.05);   // parapluie
    this._bx(k, S.key === 'classique' ? S.frame : M.black, 0.62, 0.82, 0.02, x, 0.6 + 1.25, -D / 2 + 0.085); this._bx(k, IM.mirror || M.chrome, 0.56, 0.76, 0.01, x, 0.63 + 1.25, -D / 2 + 0.1);
    k.geo(IM.ceramic, cyl(0.1, 0.07, 0.05, 12, x + 0.2, 0.475, z)); this._bx(k, M.chrome, 0.06, 0.01, 0.03, x + 0.2, 0.5, z);
  },
  /* cuisine : bouilloire, grille-pain, bloc à couteaux, pot à ustensiles, égouttoir, essuie-tout, épices */
  kitchenClutter(k, x, z, ry, L, S, front) {
    const M = HomeDecor.mats(), c = Math.cos(ry), s = Math.sin(ry), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c], y = 0.923, R = S.R;
    { const [a, b] = at(L / 4 - 0.5, -0.16); k.geo(S.key === 'moderne' || S.key === 'industriel' ? M.chrome : S.accents[0], cyl(0.075, 0.09, 0.2, 14, a, y + 0.1, b)); k.geo(M.black, cyl(0.02, 0.02, 0.02, 6, a, y + 0.21, b)); }
    { const [a, b] = at(L / 2 - 0.25, -0.18); this._bx(k, S.key === 'classique' ? S.accents[1] : M.chrome, 0.26, 0.19, 0.16, a, y, b, ry); this._bx(k, M.black, 0.2, 0.01, 0.03, a, y + 0.19, b, ry); }
    { const [a, b] = at(-L / 2 + 0.75, -0.2); this._bx(k, S.wood, 0.12, 0.22, 0.14, a, y, b, ry); for (let q = 0; q < 4; q++) this._bx(k, M.black, 0.015, 0.08, 0.04, a - 0.04 + q * 0.027, y + 0.22, b, ry); }
    { const [a, b] = at(-L / 2 + 0.95, -0.2); k.geo(IM.ceramic, cyl(0.06, 0.055, 0.16, 12, a, y + 0.08, b)); for (let q = 0; q < 3; q++) this._bx(k, q ? S.wood : M.black, 0.02, 0.22, 0.02, a + (q - 1) * 0.025, y + 0.12, b); }
    if (L > 2.1) { const [a, b] = at(-L / 4 - 0.48, 0.0); this.prop(k, 'kr_dishrack_plates', a, y, b, ry, { w: 0.4 }); }
    if (!front) { const [a, b] = at(0.05, -0.25); this.item(k, 'kr_papertowel', a, y, b, ry, 0.3); }
    for (let q = 0; q < 4; q++) { const [a, b] = at(0.25 + q * 0.07, -0.26); k.geo([M.bottle[q % 5], S.accents[q % S.accents.length]][q % 2], cyl(0.025, 0.025, 0.09, 8, a, y + 0.045, b)); k.geo(M.black, cyl(0.026, 0.026, 0.02, 8, a, y + 0.1, b)); }
    if (R() < 0.6) { const [a, b] = at(L / 2 - 0.65, 0.05); this.item(k, 'kn_loaf', a, y, b, ry + 0.4, 0.1); }
  },
  /* table : chemin de table, bougies, vase */
  tableDecor(k, x, z, ry, S) {
    const M = HomeDecor.mats();
    k.box(S.accents[0], 0.32, 0.004, 1.1, x, 0.784, z, ry);
    for (const e of [-0.18, 0.18]) { const cx = x + e * Math.cos(ry), cz = z - e * Math.sin(ry); k.geo(S.key === 'classique' ? S.frame : M.black, cyl(0.035, 0.04, 0.03, 10, cx, 0.79, cz)); k.geo(M.wax, cyl(0.012, 0.012, 0.22, 8, cx, 0.91, cz)); }
    this.vase(k, x, 0.776, z, S.R);
  },
  /* séjour : magazines et télécommande sur la table basse, panier à plaids, photos */
  livingClutter(k, x, z, ry, S) {
    const M = HomeDecor.mats(), y = S.key === 'moderne' ? 0.32 : 0.445, R = S.R;
    for (let q = 0; q < 3; q++) this._bx(k, M.mag[Math.floor(R() * M.mag.length)], 0.22, 0.008, 0.3, x - 0.2 + q * 0.012, y + q * 0.008, z + 0.15 + q * 0.01, ry + 0.2 * (q - 1));
    this._bx(k, M.black, 0.05, 0.02, 0.17, x + 0.25, y, z - 0.15, ry + 0.3);
  },
  /* chevet : livres, lunettes, réveil, verre d'eau ; chaussons au pied du lit */
  bedClutter(k, x, z, ry, S, dbl = true) {
    const M = HomeDecor.mats(), w = dbl ? 1.6 : 0.95, c = Math.cos(ry), s = Math.sin(ry), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c], R = S.R;
    const yt = S.key === 'moderne' ? 0.6 : 0.57;
    for (const e of (dbl ? [-1, 1] : [1])) {
      const [a, b] = at(e * (w / 2 + 0.38) + 0.1 * e, -0.75);
      for (let q = 0; q < 2; q++) this._bx(k, M.mag[(q + (e > 0 ? 2 : 0)) % M.mag.length], 0.15, 0.03, 0.22, a, yt + q * 0.03, b, ry + q * 0.2);
      if (e > 0) { this._bx(k, M.black, 0.1, 0.06, 0.04, a - 0.02 * c, yt + 0.06, b + 0.12 * c, ry); } else k.geo(IM.glass, cyl(0.03, 0.03, 0.1, 8, a, yt + 0.11, b));
    }
    { const [a, b] = at(dbl ? -w / 2 - 0.2 : w / 2 + 0.25, 0.55); for (const e of [-0.06, 0.06]) this._bx(k, S.accents[2 % S.accents.length], 0.1, 0.05, 0.26, a + e * c, 0, b - e * s, ry + 0.3); }
    if (R() < 0.6) { const [a, b] = at(dbl ? w / 2 + 0.55 : -w / 2 - 0.45, 0.9); k.geo(S.key === 'scandinave' ? S.wood : IM.white, cyl(0.2, 0.17, 0.45, 12, a, 0.225, b)); this._bx(k, S.accents[1 % S.accents.length], 0.3, 0.06, 0.3, a, 0.42, b); }
  },
  /* chambre d'enfant : jouets sur le tapis, coffre, ballon */
  toys(k, x, z, S) {
    const M = HomeDecor.mats(), R = S.R;
    for (let q = 0; q < 9; q++) this._bx(k, M.toy[q % M.toy.length], 0.08, 0.08, 0.08, x + (R() - 0.5) * 0.8, 0.012 + (q > 6 ? 0.08 : 0), z + (R() - 0.5) * 0.8, R() * 1.5);
    k.geo(M.toy[0], sph(0.12, 12, 8, x + 0.55, 0.13, z - 0.4));
    this._bx(k, M.toy[1], 0.3, 0.2, 0.14, x - 0.5, 0.012, z + 0.45, 0.4); for (let q = 0; q < 4; q++) k.geo(M.black, cyl(0.035, 0.035, 0.03, 10, x - 0.6 + (q % 2) * 0.2, 0.04, z + 0.38 + Math.floor(q / 2) * 0.14, 0, 0, Math.PI / 2));   // petite voiture
  },
  /* salle de bain : flacons, gobelet et brosses à dents, tapis de bain, papier toilette, panier à linge */
  bathClutter(k, x0, x1, z0, z1, S) {
    const M = HomeDecor.mats(), vw = Math.min(1.2, (z1 - z0) - 1.2), vz = z0 + 0.35 + vw / 2, R = S.R;
    for (let q = 0; q < 4; q++) k.geo(M.bottle[q], cyl(0.03, 0.03, 0.12 + (q % 2) * 0.06, 10, x1 - 0.45, 0.97 + (q % 2) * 0.03, vz - vw / 2 + 0.12 + q * 0.07));
    k.geo(IM.glass, cyl(0.035, 0.03, 0.1, 10, x1 - 0.45, 0.95, vz + vw / 2 - 0.15)); for (const e of [-0.012, 0.012]) this._bx(k, M.toy[e > 0 ? 1 : 0], 0.012, 0.16, 0.012, x1 - 0.45 + e, 0.95, vz + vw / 2 - 0.15);
    this._bx(k, S.accents[0], 0.9, 0.012, 0.55, S.shower ? x1 - 1.4 : (x0 + x1) / 2, 0.0, S.shower ? z1 - 0.6 : z1 - 1.15);
    k.geo(IM.white, cyl(0.055, 0.055, 0.1, 12, x0 + 0.85, 0.75, z0 + 0.12, 0, 0, Math.PI / 2));
    if (R() < 0.7) { k.geo(S.key === 'scandinave' || S.key === 'classique' ? S.wood : IM.white, cyl(0.2, 0.18, 0.55, 12, x0 + 0.35, 0.275, z1 - 0.35 - (S.plants > 2 ? 0.6 : 0))); }
  },
  /* bureau : clavier, souris, feuilles, pot à crayons */
  deskClutter(k, x, y, z) {
    const M = HomeDecor.mats();
    k.box(M.black, 0.44, 0.015, 0.14, x, y + 0.008, z + 0.12); k.box(M.black, 0.05, 0.02, 0.08, x + 0.3, y + 0.01, z + 0.14);
    for (let q = 0; q < 3; q++) k.box(M.paper, 0.21, 0.003, 0.297, x - 0.32 + q * 0.01, y + 0.002 + q * 0.003, z + 0.02 + q * 0.01, q * 0.15);
    k.geo(M.black, cyl(0.035, 0.035, 0.1, 10, x - 0.6, y + 0.05, z + 0.12)); for (let q = 0; q < 3; q++) k.box(M.mag[q], 0.008, 0.14, 0.008, x - 0.6 + (q - 1) * 0.015, y + 0.12, z + 0.12);
  },
  /* commerces et bureaux : panneau de sortie, extincteur, horloge, détecteurs et grilles au plafond,
     affiches au-dessus des meubles, plantes dans les angles libres */
  decorPublic(it, R) {
    const { W, D, H, kit } = it, M = HomeDecor.mats(), ex = it.exit.x, kind = it.kind;
    if (kind === 'club') return;
    it.glassFront = kind === 'shop' || kind === 'lobby' || kind === 'station' || INT_COMMERCE.has(kind);
    // sortie
    kit.box(M.green, 0.36, 0.14, 0.04, ex, Math.min(H - 0.15, 2.45), -D / 2 + 0.1);
    { const fx = ex + (it.glassFront ? 1.55 : 0.95), fz = -D / 2 + 0.22; kit.geo(M.red, cyl(0.075, 0.075, 0.5, 12, fx, 0.55, fz)); kit.geo(M.black, cyl(0.03, 0.04, 0.1, 8, fx, 0.85, fz)); kit.box(M.paper, 0.18, 0.24, 0.01, fx, 1.3, -D / 2 + 0.085); }
    // plafond : détecteurs de fumée, bouches de ventilation
    const top = it.upper ? it.upper.y - 0.25 : H;
    for (let x = -W / 2 + 2.5; x < W / 2 - 1; x += 5) for (let z = -D / 2 + 2.5; z < D / 2 - 1; z += 4.5) { kit.geo(IM.white, cyl(0.07, 0.07, 0.03, 12, x, top - 0.015, z)); if (x + 2.6 < W / 2 && z + 2.0 < D / 2) { kit.box(IM.metal, 0.6, 0.03, 0.6, x + 2.2, top - 0.015, z + 1.6); for (let q = 0; q < 5; q++) kit.box(M.black, 0.5, 0.032, 0.02, x + 2.2, top - 0.016, z + 1.4 + q * 0.1); } }
    // affiches au-dessus du mobilier (aucun meuble à cet endroit ne dépasse 2,15 m)
    if (H >= 3.1) {
      const tall = it.colliders.filter(c => c.y1 > 2.15 && c.y1 - c.y0 < H - 0.3);
      const free = (x, z) => !tall.some(c => x > c.minX - 0.6 && x < c.maxX + 0.6 && z > c.minZ - 0.6 && z < c.maxZ + 0.6);
      const ph = Math.min(0.9, H - 2.45), py = 2.3 + ph / 2;
      const wallsP = [['z', -W / 2, -D / 2 + 1.5, D / 2 - 1.5, 1], ['z', W / 2, -D / 2 + 1.5, D / 2 - 1.5, -1]]; if (kind !== 'lobby') wallsP.push(['x', D / 2, -W / 2 + 1.5, W / 2 - 1.5, -1]);
      for (const [ax, fixed, a0, a1, side] of wallsP) for (let u = a0; u < a1; u += 3.2) {
        if (R() < 0.35) continue; const x = ax === 'x' ? u : fixed + side * 0.5, z = ax === 'x' ? fixed + side * 0.5 : u; if (!free(x, z)) continue;
        const pw = 0.6 + R() * 0.3, m1 = M.poster[Math.floor(R() * M.poster.length)], m2 = M.poster[Math.floor(R() * M.poster.length)], o = fixed + side * 0.088;
        if (ax === 'x') { kit.box(m1, pw, ph, 0.012, u, py, o); kit.box(m2, pw * 0.8, ph * 0.22, 0.014, u, py - ph * 0.28, o + side * 0.002); kit.box(M.paper, pw * 0.6, 0.04, 0.014, u, py + ph * 0.3, o + side * 0.002); }
        else { kit.box(m1, 0.012, ph, pw, o, py, u); kit.box(m2, 0.014, ph * 0.22, pw * 0.8, o + side * 0.002, py - ph * 0.28, u); kit.box(M.paper, 0.014, 0.04, pw * 0.6, o + side * 0.002, py + ph * 0.3, u); }
      }
    }
    // plantes dans les angles libres du rez-de-chaussée
    const near = (x, z) => it.colliders.some(c => c.y0 < 1 && x > c.minX - 0.55 && x < c.maxX + 0.55 && z > c.minZ - 0.55 && z < c.maxZ + 0.55 && !((c.maxX - c.minX <= 0.16 && c.maxZ - c.minZ > 0.3) || (c.maxZ - c.minZ <= 0.16 && c.maxX - c.minX > 0.3)));
    for (const [x, z] of [[-W / 2 + 0.5, D / 2 - 0.5], [W / 2 - 0.5, D / 2 - 0.5], [-W / 2 + 0.5, -D / 2 + 0.5], [W / 2 - 0.5, -D / 2 + 0.5]]) if (kind !== 'warehouse' && !near(x, z) && Math.hypot(x - ex, z - it.exit.z) > 2) this.plant2(kit, x, z);
  },
});
