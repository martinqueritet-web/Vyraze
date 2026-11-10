/* =====================================================================
   Module 03i (v39) : bateaux — modèles générés par le code (créations originales)
   Coques loftées (étrave inclinée, évasement, bouchain arrondi ou carène en V, tableau arrière),
   couleurs de coque, ligne de flottaison et antifouling par sommets ; superstructures avec
   vitrages, cheminées, mâts, conteneurs instanciés (texture nervurée teintée), voiles.
   Origine : flottaison, milieu du navire, +z vers l'avant.
   ===================================================================== */
const BOAT_TYPES = {
  cargo:  { L: 236, B: 32, F: 8.2, T: 11.5, kind: 'ship', name: 'CALLISTO TRADER', hull: 0x1f3550, house: 0xeeeeea, funnel: 0xd3462c, speed: 7, flare: 0.08 },
  ferry:  { L: 172, B: 27, F: 8.5, T: 6.4, kind: 'ferry', name: 'ÎLE DE LUMIÈRE', hull: 0xf2f2ef, house: 0xf6f6f3, funnel: 0x1f5fae, speed: 10, flare: 0.05 },
  tug:    { L: 29, B: 10.5, F: 2.6, T: 4.2, kind: 'tug', name: 'HERCULE', hull: 0xb82a24, house: 0xf1f1ee, funnel: 0x1b1b1d, speed: 6, flare: 0.1 },
  trawler:{ L: 23, B: 7.4, F: 2.2, T: 3.1, kind: 'trawler', name: 'MARIE-GALANTE', hull: 0x2a5d8a, house: 0xeeeeea, funnel: 0x1a1a1a, speed: 5, flare: 0.12 },
  sail:   { L: 11.4, B: 3.8, F: 1.25, T: 2.0, kind: 'sail', name: 'ALIZÉ', hull: 0xf5f5f2, house: 0xf0f0ec, speed: 3.5, flare: 0.06, vee: 0.5 },
  yacht:  { L: 19, B: 5.3, F: 2.1, T: 1.5, kind: 'yacht', name: 'SÉRÉNITÉ', hull: 0xf7f7f5, house: 0xf7f7f5, speed: 9, flare: 0.08, vee: 0.45 },
  speed:  { L: 7.6, B: 2.55, F: 0.95, T: 0.45, kind: 'speed', name: 'ÉCLAIR', hull: 0xf3f3f0, house: 0x1d1f22, speed: 18, flare: 0.06, vee: 0.6 },
};
const CONT_COLS = [0x1d4f91, 0x9b2320, 0x2e6b3a, 0xd9d4c7, 0x6b6f75, 0xc4561f, 0x2a2a2c, 0x7d1f4a, 0x1a8a8a, 0xc79a2a, 0x3d4f7a, 0x8a8f96, 0xb03030, 0x235a8c];

const BoatLib = {
  _geo: new Map(), _mat: null,
  mats() {
    if (this._mat) return this._mat;
    const s = (o) => std(o);
    // conteneur : flancs nervurés, portes et barres de verrouillage (une face), coins renforcés ; teinté par instance
    const cTex = canvasTex(256, 128, (g, w, h) => {
      g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 6) { g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 3, 0, 1, h); }
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5); g.fillRect(0, 0, 5, h); g.fillRect(w - 5, 0, 5, h);
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(90,50,30,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 8, 4 + Math.random() * 20); }
    });
    this._mat = {
      hull: s({ vertexColors: true, roughness: 0.55, metalness: 0.15 }),
      house: s({ color: 0xf0f0ec, roughness: 0.5, metalness: 0.1 }),
      deck: s({ color: 0x6d7276, roughness: 0.85 }),
      teak: s({ color: 0xa47a4e, roughness: 0.7 }),
      glass: s({ color: 0x0e1820, roughness: 0.06, metalness: 0.7, envMapIntensity: 1.6 }),
      dark: s({ color: 0x1c1d20, roughness: 0.6 }),
      steel: s({ color: 0x8c9196, roughness: 0.45, metalness: 0.7 }),
      rubber: s({ color: 0x151515, roughness: 0.95 }),
      cont: s({ map: cTex, roughness: 0.62, metalness: 0.25 }),
      sail: s({ color: 0xf4f2ea, roughness: 0.9, side: THREE.DoubleSide }),
      rope: s({ color: 0x9a9a98, roughness: 0.6, metalness: 0.4 }),
      orange: s({ color: 0xff6a12, roughness: 0.6 }),
      red: s({ color: 0xb0261e, roughness: 0.6 }),
      white: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      navR: new THREE.MeshBasicMaterial({ color: 0xff2a1a }), navG: new THREE.MeshBasicMaterial({ color: 0x1aff5a }),
    };
    return this._mat;
  },
  /* coque : sections le long de z, couleur par hauteur (antifouling, liseré de flottaison, œuvres mortes) */
  hull(T) {
    const L = T.L, hz = L / 2, B2 = T.B / 2, F = T.F, Dr = T.T, vee = T.vee || 0;
    const NS = 30, NP = 14, pos = [], col = [], idx = [];
    const cHull = new THREE.Color(T.hull), cAF = new THREE.Color(T.kind === 'speed' || T.kind === 'sail' || T.kind === 'yacht' ? 0x22324a : 0x8e2a22), cBoot = new THREE.Color(0xf2f2f2);
    const fine = T.kind === 'sail' || T.kind === 'yacht' || T.kind === 'speed';
    const hbAt = (t) => {   // t : 0 arrière → 1 étrave ; demi-largeur à la flottaison (fraction)
      if (fine) { if (t > 0.45) return Math.pow(Math.max(0, 1 - Math.pow((t - 0.45) / 0.55, 2)), 0.62); return 0.78 + 0.22 * Math.sin(t / 0.45 * Math.PI / 2); }
      if (t > 0.7) return Math.pow(Math.max(0, 1 - Math.pow((t - 0.7) / 0.3, 2)), 0.55);
      if (t < 0.15) return 0.9 + 0.1 * (t / 0.15);
      return 1;
    };
    const sheer = (t) => F + (fine ? 0.25 * F : 0.35 * F) * Math.pow(Math.max(0, t - 0.55) / 0.45, 2) + (t < 0.08 ? 0.15 * F * (0.08 - t) / 0.08 : 0);
    const keel = (t) => { let k = -Dr; if (t > 0.86) k = lerp(-Dr, -Dr * 0.15, Math.pow((t - 0.86) / 0.14, 1.4)); if (t < 0.12 && !fine) k = lerp(-Dr * 0.35, -Dr, t / 0.12); if (fine && t < 0.25) k = lerp(-Dr * 0.7, -Dr, t / 0.25); return k; };
    const rows = [];
    for (let i = 0; i <= NS; i++) {
      const t = i / NS, z = -hz + L * t, hb = Math.max(0.002, hbAt(t)) * B2, yD = sheer(t), yK = keel(t);
      const flare = 1 + T.flare * Math.max(0, (t - 0.6) / 0.4);   // évasement de l'avant
      const pts = [];
      // demi-section +x : du pont (haut) au fond (axe)
      const ys = [yD, yD * 0.6, 0.35, 0.12, -0.12, yK * 0.45];
      for (const y of ys) { const k = y > 0 ? 1 + (flare - 1) * (y / yD) : 1; pts.push([hb * k, y]); }
      // bouchain arrondi (cargos) ou carène en V (bateaux fins)
      if (fine) { pts.push([hb * 0.7, yK * 0.78]); pts.push([hb * (0.38 - vee * 0.2), yK * 0.94]); pts.push([0.001, yK]); }
      else { const r = Math.min(Dr * 0.25, hb * 0.25); pts.push([hb, yK + r]); pts.push([hb - r * 0.3, yK + r * 0.3]); pts.push([hb - r, yK]); pts.push([0.001, yK]); }
      // section complète : +x (pont → axe) puis -x (axe → pont)
      const sec = pts.concat(pts.slice(0, -1).reverse().map(p => [-p[0], p[1]]));
      rows.push(sec.map(p => [p[0], p[1], z]));
    }
    const m = rows[0].length;
    for (const r of rows) for (const p of r) {
      pos.push(p[0], p[1], p[2]);
      const c = p[1] < -0.25 ? cAF : p[1] < 0.3 ? cBoot : cHull; col.push(c.r, c.g, c.b);
    }
    for (let i = 0; i < NS; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k, b = a + 1, c = a + m, d = c + 1; idx.push(a, b, c, b, d, c); }
    // tableau arrière (fermeture de la première section)
    const t0 = rows[0], base = pos.length / 3;
    for (const p of t0) { pos.push(p[0], p[1], p[2]); const c = p[1] < -0.25 ? cAF : cHull; col.push(c.r, c.g, c.b); }
    for (let k = 1; k < m - 1; k++) idx.push(base, base + k + 1, base + k);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    // orientation des faces (vers l'extérieur)
    { const P = (i) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); const a = P(idx[0]), b = P(idx[1]), c = P(idx[2]); const n = b.clone().sub(a).cross(c.clone().sub(a)); if (n.x < 0) for (let q = 0; q < idx.length; q += 3) { const tt = idx[q + 1]; idx[q + 1] = idx[q + 2]; idx[q + 2] = tt; } g.setIndex(idx); }
    g.computeVertexNormals();
    // pont : bande entre les deux livets
    const dp = [];
    for (let i = 0; i < NS; i++) { const A = rows[i][0], Bq = rows[i][m - 1], C = rows[i + 1][0], D = rows[i + 1][m - 1]; dp.push(A[0], A[1] - 0.05, A[2], C[0], C[1] - 0.05, C[2], Bq[0], Bq[1] - 0.05, Bq[2], Bq[0], Bq[1] - 0.05, Bq[2], C[0], C[1] - 0.05, C[2], D[0], D[1] - 0.05, D[2]); }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); dg.computeVertexNormals();
    { const n = dg.attributes.normal; if (n.getY(0) < 0) { const P2 = dg.attributes.position; for (let i = 0; i < P2.count; i += 3) { const x = P2.getX(i + 1), y = P2.getY(i + 1), z = P2.getZ(i + 1); P2.setXYZ(i + 1, P2.getX(i + 2), P2.getY(i + 2), P2.getZ(i + 2)); P2.setXYZ(i + 2, x, y, z); } dg.computeVertexNormals(); } }
    return { hull: g, deck: dg, sheer, hbAt: (t) => hbAt(t) * B2 };
  },
  /* nom peint (étrave et tableau arrière) */
  nameDecal(text, w, h, color) {
    const tex = canvasTex(512, 64, (g, W, H) => { g.clearRect(0, 0, W, H); g.font = 'bold 44px Arial, sans-serif'; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + 2); });
    return { mat: new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), w, h };
  },
  geo(type) {
    const c = this._geo.get(type); if (c) return c;
    const T = BOAT_TYPES[type], H = this.hull(T), L = T.L, hz = L / 2, B2 = T.B / 2, F = T.F;
    const house = [], glass = [], dark = [], steel = [], deck = [], teak = [], rubber = [], funnel = [], sail = [], rope = [], orange = [], red = [], cont = [];
    const box = (arr, w, h, d, x, y, z, ry = 0) => arr.push(bx(w, h, d, x, y, z, 0, ry));
    const yD = (t) => H.sheer(t);   // hauteur du pont
    const zt = (z) => (z + hz) / L;
    if (T.kind === 'ship') {
      // château arrière : 7 ponts, passerelle de navigation à pleine largeur, cheminée
      const zH = -hz + 34, y0 = yD(zt(zH));
      box(house, 24, 16, 14, 0, y0 + 8, zH);
      for (let k = 0; k < 6; k++) box(glass, 24.1, 1.1, 14.1, 0, y0 + 2.6 + k * 2.55, zH);   // rangées de fenêtres
      box(house, T.B, 3.2, 8, 0, y0 + 17.6, zH + 2.5); box(glass, T.B - 0.6, 1.4, 8.1, 0, y0 + 17.9, zH + 2.6); box(glass, 18, 1.4, 0.2, 0, y0 + 17.9, zH + 6.55);
      box(house, 16, 0.4, 10, 0, y0 + 19.4, zH + 2); box(steel, 0.3, 7, 0.3, 0, y0 + 23, zH + 2); box(steel, 4, 0.2, 0.2, 0, y0 + 25.5, zH + 2);   // mât radar
      funnel.push(bx(7, 11, 9, 0, y0 + 21, zH - 9)); box(dark, 7.2, 1.2, 9.2, 0, y0 + 26.2, zH - 9);
      box(orange, 2.4, 2.4, 7, B2 - 1.6, y0 + 9, zH - 9.5); box(orange, 2.4, 2.4, 7, -B2 + 1.6, y0 + 9, zH - 9.5);   // canots de sauvetage
      // panneaux de cale et conteneurs (bloc instancié à part)
      const bays = []; for (let z = zH + 11; z < hz - 26; z += 13.4) bays.push(z);
      for (const z of bays) { const t = zt(z), yy = yD(t), w = Math.min(T.B - 2, H.hbAt(t) * 2 - 2); box(deck, w, 0.6, 12.6, 0, yy + 0.3, z); }
      const R = rng(type.length * 977 + 31);
      for (const z of bays) {
        const t = zt(z), yy = yD(t) + 0.6, w = Math.min(T.B - 2, H.hbAt(t) * 2 - 2), rowsN = Math.max(3, Math.floor(w / 2.46));
        const tiers = 2 + Math.floor(R() * 4) + (t > 0.25 && t < 0.75 ? 1 : 0);
        for (let r = 0; r < rowsN; r++) { const x = -((rowsN - 1) * 2.46) / 2 + r * 2.46; const tr = Math.max(0, tiers - (R() < 0.25 ? 1 + Math.floor(R() * 2) : 0)); for (let k = 0; k < tr; k++) cont.push([x, yy + 1.3 + k * 2.6, z, R() < 0.18 ? 1 : 0, CONT_COLS[Math.floor(R() * CONT_COLS.length)]]); }
      }
      // gaillard d'avant : brise-lames, mât, guindeaux
      const zB = hz - 14, yb = yD(zt(zB));
      box(house, T.B * 0.7, 2.2, 1.0, 0, yb + 1.1, zB - 6); box(steel, 0.5, 9, 0.5, 0, yb + 4.5, zB + 4); box(steel, 1.6, 1.2, 2, 3, yb + 0.6, zB + 2); box(steel, 1.6, 1.2, 2, -3, yb + 0.6, zB + 2);
    } else if (T.kind === 'ferry') {
      // superstructure sur presque toute la longueur : ponts-garages fermés, cabines, salons vitrés, passerelle à l'avant
      const z0 = -hz + 18, z1 = hz - 38, y0 = yD(0.5);
      box(house, T.B - 0.4, 7, z1 - z0, 0, y0 + 3.5, (z0 + z1) / 2);
      for (let k = 0; k < 4; k++) { const w = T.B - 1 - k * 0.6, zz0 = z0 + 6 + k * 3, zz1 = z1 - 2 - k * 6; box(house, w, 2.8, zz1 - zz0, 0, y0 + 8.4 + k * 2.8, (zz0 + zz1) / 2); box(glass, w + 0.06, 1.2, zz1 - zz0 - 2, 0, y0 + 8.6 + k * 2.8, (zz0 + zz1) / 2); }
      box(glass, T.B - 1.2, 1.6, 0.3, 0, y0 + 17.2, z1 - 20 + 0.2);
      box(red, T.B + 0.1, 1.0, z1 - z0 - 10, 0, y0 + 1.2, (z0 + z1) / 2 - 3);   // bande de livrée
      for (const sx of [-5.5, 5.5]) { funnel.push(bx(4.5, 9, 7, sx, y0 + 23, z0 + 22)); box(dark, 4.6, 1, 7.1, sx, y0 + 27.6, z0 + 22); }
      box(steel, 0.4, 10, 0.4, 0, y0 + 24, z1 - 22); box(orange, 2.4, 2.2, 7, B2 - 0.4, y0 + 7.2, -20); box(orange, 2.4, 2.2, 7, -B2 + 0.4, y0 + 7.2, -20); box(orange, 2.4, 2.2, 7, B2 - 0.4, y0 + 7.2, 10); box(orange, 2.4, 2.2, 7, -B2 + 0.4, y0 + 7.2, 10);
      box(dark, T.B * 0.6, 6, 0.4, 0, y0 + 3, -hz + 0.6);   // porte rampe arrière
    } else if (T.kind === 'tug') {
      const y0 = yD(0.5);
      box(house, 7, 2.6, 9, 0, y0 + 1.3, 2.5); box(house, 5.4, 2.6, 5, 0, y0 + 3.9, 3.5); box(glass, 5.5, 1.3, 5.1, 0, y0 + 4.3, 3.5);
      funnel.push(bx(1.2, 3.6, 1.2, 1.6, y0 + 4.6, -1.5)); funnel.push(bx(1.2, 3.6, 1.2, -1.6, y0 + 4.6, -1.5));
      box(steel, 0.25, 6, 0.25, 0, y0 + 8.5, 3.5); box(steel, 2.4, 1.6, 2.4, 0, y0 + 0.8, -8);   // treuil de remorquage
      for (let i = 0; i <= 24; i++) { const t = i / 24, z = -hz + L * t, hb = H.hbAt(t); rubber.push(bx(0.6, 0.9, L / 24 + 0.2, hb + 0.15, yD(t) - 0.6, z)); rubber.push(bx(0.6, 0.9, L / 24 + 0.2, -hb - 0.15, yD(t) - 0.6, z)); }
      rubber.push(cyl(1.2, 1.2, 6, 12, 0, yD(1) - 0.8, hz - 0.2, 0, 0, Math.PI / 2));
    } else if (T.kind === 'trawler') {
      const y0 = yD(0.55);
      box(house, 4.6, 2.4, 4.6, 0, y0 + 1.2, 3); box(house, 3.8, 1.6, 3.6, 0, y0 + 3.2, 3.2); box(glass, 3.9, 0.8, 3.7, 0, y0 + 3.4, 3.2);
      box(steel, 0.25, 8, 0.25, 0, y0 + 6, 5.5); rope.push(bx(0.08, 0.08, 9, 0, y0 + 9, 1, 0.55, 0, 0));
      box(steel, 0.35, 5.5, 0.35, 2.8, y0 + 2.7, -hz + 1.2); box(steel, 0.35, 5.5, 0.35, -2.8, y0 + 2.7, -hz + 1.2); box(steel, 6, 0.4, 0.4, 0, y0 + 5.4, -hz + 1.2);   // portique
      dark.push(cyl(1.0, 1.0, 3.6, 14, 0, y0 + 1.2, -hz + 4.5, 0, 0, Math.PI / 2)); orange.push(sph(0.35, 8, 6, 1.2, y0 + 0.4, -3)); orange.push(sph(0.35, 8, 6, -1.0, y0 + 0.4, -4));
      funnel.push(bx(0.6, 2.4, 0.6, -1.3, y0 + 3.6, 1.0));
    } else if (T.kind === 'sail') {
      const y0 = yD(0.5);
      box(house, 2.4, 0.55, 3.6, 0, y0 + 0.28, 0.6); box(glass, 2.42, 0.18, 2.4, 0, y0 + 0.35, 0.6);   // rouf
      teak.push(bx(2.6, 0.06, 2.6, 0, y0 + 0.02, -3.0));   // cockpit
      steel.push(cyl(0.09, 0.11, 15.5, 8, 0, y0 + 7.75, 1.4));   // mât
      steel.push(cyl(0.06, 0.06, 4.6, 6, 0, y0 + 1.3, -0.9, Math.PI / 2, 0, 0));   // bôme
      rope.push(cyl(0.012, 0.012, Math.hypot(15.2, hz - 1.4), 3, 0, y0 + 7.6, (hz + 1.4) / 2, Math.atan2(hz - 1.4, 15.2), 0, 0));   // étai
      rope.push(cyl(0.012, 0.012, Math.hypot(15.2, hz - 0.5), 3, 0, y0 + 7.6, (-hz + 1.4) / 2 + 0.2, -Math.atan2(hz - 0.6, 15.2), 0, 0));   // pataras
      for (const sd of [1, -1]) rope.push(cyl(0.01, 0.01, 15.4, 3, sd * 0.9, y0 + 7.6, 1.2, 0, 0, sd * 0.06));
      sail.push(this._sailGeo([0, y0 + 1.5, 1.25], [0, y0 + 15, 1.3], [0, y0 + 1.5, -3.1]));   // grand-voile
      sail.push(this._sailGeo([0, y0 + 0.9, hz - 0.3], [0, y0 + 13.5, 1.6], [0.35, y0 + 1.0, -0.4]));   // génois
      dark.push(bx(0.6, 0.18, 2.2, 0, y0 + 1.15, -0.9));   // taud de bôme (voile ferlée)
    } else if (T.kind === 'yacht') {
      const y0 = yD(0.5);
      box(house, 4.4, 1.8, 9, 0, y0 + 0.9, 0.5); box(glass, 4.45, 0.9, 7.6, 0, y0 + 1.1, 0.8); box(glass, 3.9, 0.8, 0.2, 0, y0 + 1.3, 5.0, 0);
      box(house, 3.8, 1.2, 5, 0, y0 + 2.4, -0.4); box(glass, 3.85, 0.6, 4.4, 0, y0 + 2.5, -0.2); box(steel, 0.12, 2.4, 0.12, 0, y0 + 4.2, -0.6);
      teak.push(bx(4.6, 0.08, 4, 0, y0 + 0.04, -hz + 2.6));
    } else if (T.kind === 'speed') {
      const y0 = yD(0.5);
      box(house, 1.1, 0.95, 0.9, 0, y0 + 0.47, 0.3); glass.push(bx(1.2, 0.5, 0.06, 0, y0 + 1.1, 0.78, -0.5, 0, 0));
      teak.push(bx(T.B - 0.4, 0.05, 3.8, 0, y0 - 0.25, -0.6));
      for (const sx of [-0.45, 0.45]) { box(dark, 0.5, 0.5, 0.5, sx, y0 + 0.0, -0.6); box(dark, 0.5, 0.6, 0.12, sx, y0 + 0.4, -0.85); }
      box(dark, 2.0, 0.5, 0.7, 0, y0 + 0.0, -hz + 1.0);
      dark.push(bx(0.55, 1.15, 0.7, 0, y0 + 0.35, -hz - 0.3)); steel.push(bx(0.2, 0.8, 0.2, 0, y0 - 0.55, -hz - 0.35));   // hors-bord
    }
    const out = { T, hull: H.hull, deck: mergeGeos([H.deck]), house: house.length ? mergeGeos(house) : null, glass: glass.length ? mergeGeos(glass) : null, dark: dark.length ? mergeGeos(dark) : null, steel: steel.length ? mergeGeos(steel) : null,
      teak: teak.length ? mergeGeos(teak) : null, rubber: rubber.length ? mergeGeos(rubber) : null, funnel: funnel.length ? mergeGeos(funnel) : null, sail: sail.length ? mergeGeos(sail) : null,
      rope: rope.length ? mergeGeos(rope) : null, orange: orange.length ? mergeGeos(orange) : null, red: red.length ? mergeGeos(red) : null, cont, sheer: H.sheer, hbAt: H.hbAt };
    this._geo.set(type, out); return out;
  },
  _sailGeo(a, b, c) {
    const g = new THREE.BufferGeometry(), P = [], n = 6;
    // voile légèrement creusée (creux au tiers avant)
    const pt = (u, v) => { const x = a[0] + (b[0] - a[0]) * v + (c[0] - a[0]) * u * (1 - v), y = a[1] + (b[1] - a[1]) * v + (c[1] - a[1]) * u * (1 - v), z = a[2] + (b[2] - a[2]) * v + (c[2] - a[2]) * u * (1 - v); const bel = Math.sin(u * Math.PI) * (1 - v) * 0.35; return [x + bel, y, z]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
      const u0 = i / n, u1 = (i + 1) / n, v0 = j / n, v1 = (j + 1) / n;
      P.push(...pt(u0, v0), ...pt(u1, v0), ...pt(u0, v1));
      if (i + j < n - 1) P.push(...pt(u1, v0), ...pt(u1, v1 - 1 / n + 1 / n), ...pt(u0, v1));
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
  },
  make(type, opts = {}) {
    const G = this.geo(type), Mt = this.mats(), T = G.T;
    const grp = new THREE.Group(), body = new THREE.Group(); grp.add(body);
    const add = (geo, mat, sh = true) => { if (!geo) return null; const m = new THREE.Mesh(geo, mat); m.castShadow = sh; m.receiveShadow = true; body.add(m); return m; };
    // v39 : coque et superstructures fusionnées (couleurs par sommet) : peu d'appels de dessin par bateau
    if (!G.merged) {
      const tint = (g, hex) => { if (!g) return null; const n = g.index ? g.toNonIndexed() : g.clone(); if (!n.attributes.normal) n.computeVertexNormals(); const c = new THREE.Color(hex), A = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < A.length; i += 3) { A[i] = c.r; A[i + 1] = c.g; A[i + 2] = c.b; } n.setAttribute('color', new THREE.BufferAttribute(A, 3)); if (n.attributes.uv) n.deleteAttribute('uv'); return n; };
      const hull = G.hull.index ? G.hull.toNonIndexed() : G.hull; if (hull.attributes.uv) hull.deleteAttribute('uv');
      G.merged = mergeGeos([hull, tint(G.deck, 0x6d7276), tint(G.house, T.house || 0xf0f0ec), tint(G.dark, 0x1c1d20), tint(G.steel, 0x8c9196), tint(G.teak, 0xa47a4e), tint(G.rubber, 0x151515), tint(G.rope, 0x9a9a98), tint(G.orange, 0xff6a12), tint(G.red, 0xb0261e), tint(G.funnel, T.funnel || 0x222222)].filter(Boolean));
    }
    add(G.merged, Mt.hull); add(G.glass, Mt.glass, false);
    let sails = null; if (G.sail) { sails = add(G.sail, Mt.sail, true); sails.visible = !!opts.sailing; }
    if (G.cont.length) {
      const g = this._cGeo || (this._cGeo = bx(2.44, 2.59, 12.19)), m = new THREE.InstancedMesh(g, Mt.cont, G.cont.length);
      G.cont.forEach((c, k) => { setInst(m, k, c[0], c[1], c[2], 1, 1, c[3] ? 0.5 : 1, 0); m.setColorAt(k, _col.setHex(c[4])); if (c[3]) { _m4.compose(_v1.set(c[0], c[1], c[2] + 3), _q.identity(), _v2.set(1, 1, 0.5)); m.setMatrixAt(k, _m4); } });
      m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; body.add(m);
    }
    // noms peints à l'étrave et au tableau
    const nm = this._names || (this._names = new Map()); let D = nm.get(type); if (!D) nm.set(type, D = this.nameDecal(T.name, T.L * 0.11, T.L * 0.014, T.kind === 'speed' || T.hull === 0xf7f7f5 || T.hull === 0xf5f5f2 || T.hull === 0xf3f3f0 || T.hull === 0xf2f2ef ? '#1b2a44' : '#f4f4f0'));
    if (!G.nameGeo) { const L = []; for (const sd of [1, -1]) { const t = 0.86, z = -T.L / 2 + T.L * t, hb = G.hbAt(t) * (1 + T.flare * 0.65), y = G.sheer(t) * 0.72; const q = new THREE.PlaneGeometry(D.w, D.h); q.rotateY(sd * Math.PI / 2); q.translate(sd * (hb + 0.05), y, z); L.push(q); } { const q = new THREE.PlaneGeometry(D.w * 0.8, D.h); q.rotateY(Math.PI); q.translate(0, G.sheer(0) * 0.6, -T.L / 2 - 0.05); L.push(q); } G.nameGeo = mergeGeos(L); }
    body.add(new THREE.Mesh(G.nameGeo, D.mat));
    // feux de navigation (bâbord rouge à gauche +x, tribord vert), feu de tête de mât blanc
    if (!G.navGeo) { const yN = G.sheer(0.5) + Math.min(8, T.L * 0.08), s2 = 0.18 * Math.max(1, T.L / 60); const sp = (x, y, z, hex) => { const g = new THREE.SphereGeometry(s2, 6, 5).toNonIndexed(); g.translate(x, y, z); g.deleteAttribute('uv'); const c = new THREE.Color(hex), A = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < A.length; i += 3) { A[i] = c.r; A[i + 1] = c.g; A[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(A, 3)); return g; }; G.navGeo = mergeGeos([sp(T.B / 2, G.sheer(0.6) + 1, T.L * 0.08, 0xff2a1a), sp(-T.B / 2, G.sheer(0.6) + 1, T.L * 0.08, 0x1aff5a), sp(0, yN + 2, T.L * 0.2, 0xffffff)]); }
    body.add(new THREE.Mesh(G.navGeo, Mt.lights || (Mt.lights = new THREE.MeshBasicMaterial({ vertexColors: true }))));
    return { group: grp, body, type, T, sails, t: Math.random() * 10 };
  },
  /* bateaux à quai (marina, pêche) : un maillage instancié par matériau pour tous les bateaux d'un type
     list : [[x, z, ry], ...] ; renvoie des InstancedMesh (flottaison à WATER) */
  instanced(type, list) {
    const G = this.geo(type), Mt = this.mats(), out = [];
    const parts = [[G.hull, Mt.hull], [G.deck, Mt.deck], [G.house, Mt.house], [G.glass, Mt.glass], [G.dark, Mt.dark], [G.steel, Mt.steel], [G.teak, Mt.teak], [G.rubber, Mt.rubber], [G.rope, Mt.rope], [G.orange, Mt.orange], [G.red, Mt.red], [G.funnel, G.funnel ? this._fun(G.T.funnel || 0x222222) : null]];
    for (const [geo, mat] of parts) {
      if (!geo || !mat) continue;
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((e, k) => { setInst(m, k, e[0], WATER + (e[3] || 0), e[1], 1, 1, 1, e[2]); });
      m.instanceMatrix.needsUpdate = true; m.castShadow = geo !== G.glass && geo !== G.rope; m.receiveShadow = true;
      m.frustumCulled = false;
      out.push(m);
    }
    return out;
  },
  _fun(hex) { const c = this._funs || (this._funs = new Map()); let m = c.get(hex); if (!m) c.set(hex, m = std({ color: hex, roughness: 0.5, metalness: 0.2 })); return m; },
};
