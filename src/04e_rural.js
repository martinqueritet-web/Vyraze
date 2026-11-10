/* =====================================================================
   Module 04e : campagne détaillée (créations originales, aucun asset externe)
   - petites routes (goudronnées ou en terre) toutes les 960 m, à mi-chemin des
     grandes routes, avec petits ponts sur les rivières
   - champs bordés de clôtures (piquets + fils) ou de haies, pâtures avec vaches
     et moutons, balles de foin dans les champs moissonnés
   - lignes électriques (poteaux béton + câbles avec flèche), balises de bord de
     route, bornes kilométriques, panneaux (limitation, danger, directions,
     entrées de hameau)
   - maisons isolées le long des routes (allée, boîte aux lettres, voiture,
     abri de jardin, haie, arbres fruitiers, parfois une piscine), hameaux avec
     chapelle, stations-service, cafés-épiceries, aires de repos
   - rochers, sous-bois et troncs couchés en forêt, roseaux sur les berges
   Tout est déterministe (même résultat quel que soit le secteur qui le construit)
   et fusionné : un maillage à couleurs de sommets par secteur pour les petits
   objets, quelques maillages instanciés pour les bâtiments.
   ===================================================================== */
const RURAL_NAMES = ['Les Granges', 'Saint-Aubin', 'Valmont', 'La Ferté', 'Bois-Joli', 'Montrel', 'Les Aulnes', 'Chaumes'];

/* écriture de boîtes orientées, poutres et cylindres couchés (couleurs par sommet) */
class RuralWriter extends BoxWriter {
  _q(a, b, c, d, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    const P = this.P, N = this.N, C = this.C;
    (this.Q || (this.Q = [])).push(P.length);
    for (const v of [a, b, c, a, c, d]) { P.push(v[0], v[1], v[2]); N.push(nx, ny, nz); C.push(col[0], col[1], col[2]); }
  }
  _t(a, b, c, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    for (const v of [a, b, c]) { this.P.push(v[0], v[1], v[2]); this.N.push(nx, ny, nz); this.C.push(col[0], col[1], col[2]); }
  }
  /* boîte quelconque : centre o, axes ex ey ez (repère direct), demi-tailles */
  frameBox(o, ex, ey, ez, hw, hh, hd, col, bottom, colTop) {
    const c = (sx, sy, sz) => [o[0] + ex[0] * sx * hw + ey[0] * sy * hh + ez[0] * sz * hd, o[1] + ex[1] * sx * hw + ey[1] * sy * hh + ez[1] * sz * hd, o[2] + ex[2] * sx * hw + ey[2] * sy * hh + ez[2] * sz * hd];
    this._q(c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1), colTop || col);
    this._q(c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1), col);
    this._q(c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1), col);
    this._q(c(1, -1, 1), c(1, -1, -1), c(1, 1, -1), c(1, 1, 1), col);
    this._q(c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1), col);
    if (bottom) this._q(c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1), col);
  }
  /* boîte tournée autour de la verticale ; (cx, cz) centre, y0 base ; w selon x local, d selon z local */
  obox(cx, y0, cz, w, h, d, ry, col, colTop) {
    const co = Math.cos(ry), si = Math.sin(ry);
    this.frameBox([cx, y0 + h / 2, cz], [co, 0, -si], [0, 1, 0], [si, 0, co], w / 2, h / 2, d / 2, col, false, colTop);
  }
  /* poutre de section carrée entre deux points (câbles, traverses, rambardes) */
  beam(x0, y0, z0, x1, y1, z1, t, col) {
    let dx = x1 - x0, dy = y1 - y0, dz = z1 - z0; const L = Math.hypot(dx, dy, dz) || 1e-3; dx /= L; dy /= L; dz /= L;
    // ex = haut × ez (horizontal), ey = ez × ex
    let ex = [dz, 0, -dx]; const le = Math.hypot(ex[0], ex[2]); if (le < 1e-4) ex = [1, 0, 0]; else { ex[0] /= le; ex[2] /= le; }
    const ey = [dy * ex[2] - dz * ex[1], dz * ex[0] - dx * ex[2], dx * ex[1] - dy * ex[0]];
    this.frameBox([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], ex, ey, [dx, dy, dz], t / 2, t / 2, L / 2, col, true);
  }
  /* cylindre couché (axe x local tourné de ry) : balles de foin, troncs */
  cylX(cx, cy, cz, r, len, ry, seg, col, capCol) {
    const co = Math.cos(ry), si = Math.sin(ry), h = len / 2;
    const W = (u, y, v) => [cx + u * co + v * si, cy + y, cz - u * si + v * co];
    for (let k = 0; k < seg; k++) {
      const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2;
      const y0 = Math.sin(a0) * r, v0 = Math.cos(a0) * r, y1 = Math.sin(a1) * r, v1 = Math.cos(a1) * r;
      this._q(W(-h, y0, v0), W(h, y0, v0), W(h, y1, v1), W(-h, y1, v1), col);
      this._t(W(h, 0, 0), W(h, y1, v1), W(h, y0, v0), capCol || col);
      this._t(W(-h, 0, 0), W(-h, y0, v0), W(-h, y1, v1), capCol || col);
    }
  }
  /* toit en pyramide (clocher) */
  pyramid(cx, y, cz, w, h, col) {
    const a = [cx - w / 2, y, cz - w / 2], b = [cx + w / 2, y, cz - w / 2], c = [cx + w / 2, y, cz + w / 2], d = [cx - w / 2, y, cz + w / 2], t = [cx, y + h, cz];
    this._t(d, c, t, col); this._t(c, b, t, col); this._t(b, a, t, col); this._t(a, d, t, col);
  }
}

/* surfaces posées sur le relief (petites routes, cours, parkings) : sommets sur la grille du terrain (6 m), même diagonale */
class PatchWriter {
  constructor() { this.P = []; this.U = []; this.N = []; }
  tri(a, b, c, ua, ub, uc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
    const L = Math.hypot(nx, ny, nz) || 1;
    for (const [v, u] of [[a, ua], [b, ub], [c, uc]]) { this.P.push(v[0], v[1], v[2]); this.U.push(u[0], u[1]); this.N.push(nx / L, ny / L, nz / L); }
  }
  /* rectangle aligné sur la grille (x0..x1, z0..z1 multiples de st) ; hf(x, z) donne la hauteur */
  grid(x0, z0, x1, z1, st, hf, lift, uvS) {
    const nx = Math.max(1, Math.round((x1 - x0) / st)), nz = Math.max(1, Math.round((z1 - z0) / st));
    const H = []; for (let r = 0; r <= nz; r++) for (let c = 0; c <= nx; c++) H.push(hf(x0 + c * (x1 - x0) / nx, z0 + r * (z1 - z0) / nz) + lift);
    const V = (c, r) => [x0 + c * (x1 - x0) / nx, H[r * (nx + 1) + c], z0 + r * (z1 - z0) / nz], UV = (v) => [v[0] / uvS, v[2] / uvS];
    for (let r = 0; r < nz; r++) for (let c = 0; c < nx; c++) {
      const a = V(c, r), b = V(c + 1, r), d = V(c, r + 1), e = V(c + 1, r + 1);
      this.tri(a, d, b, UV(a), UV(d), UV(b)); this.tri(b, d, e, UV(b), UV(d), UV(e));
    }
  }
  build() {
    if (!this.P.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    g.computeBoundingSphere(); return g;
  }
}

/* faces de panneaux (texture atlas) */
class SignWriter {
  constructor() { this.P = []; this.U = []; this.N = []; }
  face(cx, cy, cz, w, h, ry, r) { // r = [u0, v0, u1, v1] ; la face regarde +z local tourné de ry
    const co = Math.cos(ry), si = Math.sin(ry), nx = si, nz = co;
    const W = (u, y) => [cx + u * co + nx * 0.03, cy + y, cz - u * si + nz * 0.03];
    const a = W(-w / 2, -h / 2), b = W(w / 2, -h / 2), c = W(w / 2, h / 2), d = W(-w / 2, h / 2);
    const ua = [r[0], r[1]], ub = [r[2], r[1]], uc = [r[2], r[3]], ud = [r[0], r[3]];
    for (const [v, u] of [[a, ua], [b, ub], [c, uc], [a, ua], [c, uc], [d, ud]]) { this.P.push(v[0], v[1], v[2]); this.U.push(u[0], u[1]); this.N.push(nx, 0, nz); }
  }
  build() {
    if (!this.P.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    g.computeBoundingSphere(); return g;
  }
}

const Rural = {
  ready: false, stats: { items: 0, lanes: 0, posts: 0, hedge: 0, animals: 0, bales: 0, poles: 0, signs: 0, houses: 0, shops: 0, gas: 0, rest: 0, church: 0, parked: 0, rocks: 0, bridges: 0 },
  count(k, n = 1) { this.stats[k] = (this.stats[k] || 0) + n; },
  /* zones de l'atlas des panneaux (u0, v0, u1, v1) */
  SIGN: {},
  init() {
    if (this.ready) return; this.ready = true;
    // toit à quatre pans (faîtage selon x) : base 1 × 1, hauteur 1
    { const v = [], q = (a, b, c) => v.push(...a, ...b, ...c); const A = [-0.5, 0, -0.5], Bq = [0.5, 0, -0.5], C = [0.5, 0, 0.5], D = [-0.5, 0, 0.5], E = [-0.22, 1, 0], F = [0.22, 1, 0];
      q(D, C, F); q(D, F, E); q(Bq, A, E); q(Bq, E, F); q(C, Bq, F); q(A, D, E);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); GeoLib.hip = g.toNonIndexed ? g : g; }
    M.lane = roadShader(std({ map: Tex.asphalt, roughness: 0.93, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'road');
    M.gravel = std({ map: Tex.dirt, roughness: 0.98, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const S = this.SIGN, cw = 1 / 4, chh = 1 / 4;
    // atlas 1024 × 1024 : grille 4 × 4 de cases de 256 px
    const cell = (cx, cy, sub, n) => { const u0 = cx * cw, v1 = 1 - cy * chh; const hh = chh / n; return [u0, v1 - (sub + 1) * hh, u0 + cw, v1 - sub * hh]; };
    S.speed80 = cell(0, 0, 0, 1); S.speed50 = cell(1, 0, 0, 1); S.danger = cell(2, 0, 0, 1); S.dangerCurve = cell(3, 0, 0, 1);
    S.dir = []; for (let k = 0; k < 8; k++) S.dir.push(cell(k % 4, 1 + (k >> 2), 0, 2)), S.dir.push(cell(k % 4, 1 + (k >> 2), 1, 2));
    S.entry = []; for (let k = 0; k < 8; k++) S.entry.push(cell(k % 4, 3, k >> 2, 2));
    S.shop = cell(0, 1, 0, 1); // remplacé plus bas
    // textes des panneaux : dessinés une fois sur une toile
    const tex = canvasTex(1024, 1024, (g) => {
      g.fillStyle = '#6d6f72'; g.fillRect(0, 0, 1024, 1024);
      const disc = (x, y, n) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 128, y + 128, 118, 0, 7); g.fill(); g.lineWidth = 26; g.strokeStyle = '#c8231e'; g.beginPath(); g.arc(x + 128, y + 128, 103, 0, 7); g.stroke(); g.fillStyle = '#111'; g.font = 'bold 112px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x + 128, y + 134); };
      disc(0, 0, '80'); disc(256, 0, '50');
      const tri = (x, y, draw) => { g.fillStyle = '#c8231e'; g.beginPath(); g.moveTo(x + 128, y + 14); g.lineTo(x + 246, y + 226); g.lineTo(x + 10, y + 226); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + 128, y + 58); g.lineTo(x + 212, y + 206); g.lineTo(x + 44, y + 206); g.closePath(); g.fill(); g.fillStyle = '#111'; draw(x, y); };
      // vache (silhouette originale simplifiée)
      tri(512, 0, (x, y) => { g.fillRect(x + 92, y + 140, 72, 34); g.fillRect(x + 158, y + 128, 22, 24); g.fillRect(x + 96, y + 172, 8, 22); g.fillRect(x + 112, y + 172, 8, 22); g.fillRect(x + 144, y + 172, 8, 22); g.fillRect(x + 156, y + 172, 8, 22); });
      // virage
      tri(768, 0, (x, y) => { g.lineWidth = 16; g.strokeStyle = '#111'; g.beginPath(); g.moveTo(x + 110, y + 196); g.lineTo(x + 110, y + 150); g.quadraticCurveTo(x + 110, y + 112, x + 150, y + 104); g.stroke(); g.beginPath(); g.moveTo(x + 142, y + 84); g.lineTo(x + 170, y + 104); g.lineTo(x + 142, y + 124); g.fill(); });
      // panneaux de direction (blanc, liseré noir, flèche) : 16 demi-cases
      for (let k = 0; k < 16; k++) {
        const x = (k >> 1) % 4 * 256, y = 256 + ((k >> 1) >> 2) * 256 + (k & 1) * 128;
        g.fillStyle = '#f4f4f0'; g.beginPath(); g.moveTo(x + 6, y + 14); g.lineTo(x + 214, y + 14); g.lineTo(x + 250, y + 64); g.lineTo(x + 214, y + 114); g.lineTo(x + 6, y + 114); g.closePath(); g.fill();
        g.lineWidth = 6; g.strokeStyle = '#111'; g.stroke();
        g.fillStyle = '#111'; g.font = 'bold 34px Arial'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(RURAL_NAMES[k % 8], x + 18, y + 64);
        g.font = 'bold 30px Arial'; g.textAlign = 'right'; g.fillText(String(2 + (k * 7) % 11), x + 222, y + 64);
      }
      // entrées de hameau (fond blanc, bord rouge) : 8 demi-cases
      for (let k = 0; k < 8; k++) {
        const x = (k % 4) * 256, y = 768 + (k >> 2) * 128;
        g.fillStyle = '#c8231e'; g.fillRect(x + 4, y + 8, 248, 112); g.fillStyle = '#fff'; g.fillRect(x + 14, y + 18, 228, 92);
        g.fillStyle = '#111'; g.font = 'bold 36px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(RURAL_NAMES[k], x + 128, y + 64);
      }
    });
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    M.ruralSign = std({ map: tex, roughness: 0.5 });
    // seconde toile : enseignes (café-épicerie, relais, ferme, aire de repos, prix)
    const tex2 = canvasTex(512, 1024, (g) => {
      const board = (y, bg, fg, txt, sub) => { g.fillStyle = bg; g.fillRect(0, y, 512, 128); g.fillStyle = fg; g.font = 'bold 54px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 256, y + (sub ? 50 : 64)); if (sub) { g.font = '28px Arial'; g.fillText(sub, 256, y + 102); } };
      board(0, '#1f4e3a', '#f2e8c9', 'Café · Épicerie', 'pain · journaux · tabac');
      board(128, '#c8231e', '#ffffff', 'RELAIS', 'carburants · boutique');
      board(256, '#6b4a2a', '#f6eed8', 'Ferme', 'produits frais');
      board(384, '#1d5fbf', '#ffffff', 'P  Aire de repos', 'tables · toilettes');
      board(512, '#7a4a1e', '#f6e6c4', 'Boulangerie', 'pâtisserie · viennoiseries');
      board(640, '#2a3f6a', '#f2efe6', 'Épicerie', 'primeur · fromages');
      board(768, '#f2efe6', '#c8231e', 'GARAGE', 'mécanique · pneus · carrosserie');
      board(896, '#8a2f24', '#f6e6c4', 'Restaurant', 'menu du jour');
    });
    tex2.wrapS = tex2.wrapT = THREE.ClampToEdgeWrapping;
    M.ruralBoard = std({ map: tex2, roughness: 0.55, emissiveMap: tex2, emissive: 0xffffff, emissiveIntensity: 0.08 });
    const b = (k) => [0, 1 - (k + 1) / 8, 1, 1 - k / 8];
    S.cafe = b(0); S.relais = b(1); S.farm = b(2); S.rest = b(3); S.bakery = b(4); S.grocery = b(5); S.garage = b(6); S.resto = b(7);
  },

  /* ---------------- éléments déterministes (sites, maisons) ---------------- */
  H(x, z) { return World.terrainFlat(x, z); },
  /* distance à la petite route la plus proche (Infinity s'il n'y en a pas) */
  laneDist(x, z) {
    let d = Infinity;
    const i = Math.round((x / B - 4) / 8) * 8 + 4, j = Math.round((z / B - 4) / 8) * 8 + 4;
    if (World.laneOK(i * B, z, 0)) d = Math.abs(x - i * B);
    if (World.laneOK(x, j * B, 1)) d = Math.min(d, Math.abs(z - j * B));
    return d - LANE_W / 2;
  },
  clearOfRoads(x, z, m) { return z < World.coastZ(x) - 140 && !Hub.excl(x, z, m + 20) && World.roadEdgeDist(x, z) > m && this.laneDist(x, z) > m; },
  footOK(x0, z0, x1, z1, maxRange) {
    let lo = 1e9, hi = -1e9;
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, (z0 + z1) / 2]]) { const h = this.H(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); if (!this.clearOfRoads(x, z, 1.5)) return null; }
    if (lo < WATER + 1.6 || hi - lo > maxRange || hi > 110) return null;
    return { lo, hi };
  },
  /* type de site à un carrefour (i, j multiples de 4, pas deux grandes routes) */
  siteKind(i, j) {
    if (mod(i, 4) || mod(j, 4)) return null;
    const mi = mod(i, 8) === 0, mj = mod(j, 8) === 0;
    if (mi && mj) return null;
    const x = i * B, z = j * B;
    if (World.urb(x, z) < S_EDGE + LANE_START + 120) return null;
    if (World.shoreS(x, z) > -220 || Hub.excl(x, z, 260)) return null;   // v37 : pas de site au bord de l'eau (île) ; v39 : ni dans la zone sud
    if (!mi && !World.laneOK(x, z, 0)) return null;
    if (!mj && !World.laneOK(x, z, 1)) return null;
    // un village par carré de 1,9 km (carrefour tiré au sort dans le carré), si le terrain s'y prête
    const I = Math.floor(i / 16), Jc = Math.floor(j / 16), vi = I * 16 + 4 * Math.floor(hash2(I, Jc, 951) * 4), vj = Jc * 16 + 4 * Math.floor(hash2(I, Jc, 952) * 4);
    if (i === vi && j === vj && hash2(I, Jc, 953) < 0.8) { const h = this.H(x, z); if (h > WATER + 4 && h < 160 && World.urb(x, z) > S_EDGE + 420 && World.shoreS(x, z) < -380) { let lo = h, hi = h; for (const [u, v] of [[-60, -60], [60, -60], [-60, 60], [60, 60], [0, 90], [0, -90], [90, 0], [-90, 0]]) { const hh = this.H(x + u, z + v); lo = Math.min(lo, hh); hi = Math.max(hi, hh); } if (hi - lo < 9 && lo > WATER + 2) return 'village'; } }
    const r = hash2(i, j, 901);
    if (mi || mj) return r < 0.17 ? 'gas' : r < 0.29 ? 'rest' : r < 0.40 ? 'shop' : r < 0.66 ? 'hamlet' : null;
    return r < 0.42 ? 'hamlet' : r < 0.5 ? 'shop' : null;
  },
  /* sites de carrefour mis en cache (un village calcule une centaine d'emplacements) */
  siteC(i, j, k) {
    const key = i + ',' + j, c = this._sc || (this._sc = new Map());
    let v = c.get(key); if (v) return v;
    v = this.site(i, j, k); if (c.size > 300) c.clear(); c.set(key, v); return v;
  },
  /* préparation découpée : chaque site de carrefour proche est calculé dans sa propre tranche */
  *warm(x0, z0, x1, z1) {
    const m = 140;
    for (let i = Math.floor((x0 - m) / B / 4) * 4; i * B < x1 + m; i += 4) for (let j = Math.floor((z0 - m) / B / 4) * 4; j * B < z1 + m; j += 4) {
      const k = this.siteKind(i, j); if (!k) continue;
      if (this._sc && this._sc.has(i + ',' + j)) continue;
      this.siteC(i, j, k); yield 'site';
    }
  },
  /* liste des éléments dont le centre est dans [x0, x1) × [z0, z1) */
  items(x0, z0, x1, z1) {
    const key = x0 + ',' + z0 + ',' + x1 + ',' + z1, cache = this._ic || (this._ic = new Map());
    if (cache.has(key)) return cache.get(key);
    const m = 140, C = [];
    // fermes existantes (priorité maximale)
    for (let i = Math.floor((x0 - m) / B / 8) * 8; i * B < x1 + m; i += 8) for (let j = Math.floor((z0 - m) / B / 8) * 8; j * B < z1 + m; j += 8) {
      const f = World.farmAt(i, j); if (f) for (const b of f) C.push({ kind: 'farmb', pr: -1, x: b.x, z: b.z, minX: b.x - b.w / 2 - 6, maxX: b.x + b.w / 2 + 6, minZ: b.z - b.d / 2 - 6, maxZ: b.z + b.d / 2 + 6 });
    }
    // sites aux carrefours
    for (let i = Math.floor((x0 - m) / B / 4) * 4; i * B < x1 + m; i += 4) for (let j = Math.floor((z0 - m) / B / 4) * 4; j * B < z1 + m; j += 4) {
      const k = this.siteKind(i, j); if (!k) continue;
      for (const it of this.siteC(i, j, k)) C.push(it);
    }
    // maisons isolées le long des routes et des petites routes
    for (let ax = 0; ax < 2; ax++) {
      const c0 = ax === 0 ? x0 : z0, c1 = ax === 0 ? x1 : z1, o0 = ax === 0 ? z0 : x0, o1 = ax === 0 ? z1 : x1;
      for (let line = Math.floor((c0 - m) / B / 4) * 4; line * B < c1 + m; line += 4) {
        const major = mod(line, 8) === 0, L = line * B;
        for (let k = Math.floor((o0 - m) / B); k * B < o1 + m; k++) {
          for (const sg of [-1, 1]) {
            const r = hash2(line * 2 + ax, k * 2 + (sg > 0 ? 1 : 0), 913);
            if (r > (major ? 0.26 : 0.34)) continue;
            const s = k * B + 22 + hash2(line, k, 914 + sg) * 76;
            const j480 = Math.round(s / 480) * 480; if (Math.abs(s - j480) < 62) continue;
            const px = ax === 0 ? L : s, pz = ax === 0 ? s : L;
            if (World.urb(px, pz) < S_EDGE + LANE_START + 60) continue;
            if (major ? !World.segExists(line, Math.floor(s / B), ax) : !World.laneOK(px, pz, ax)) continue;
            const rw = major ? World.roadInfo(line, World.urb(px, pz)).w : LANE_W;
            C.push(this.house(ax, L, s, sg, rw, r, 1));
          }
        }
      }
    }
    // rejet local et déterministe : un élément qui chevauche un candidat prioritaire est abandonné
    C.sort((a, b) => a.pr - b.pr || a.x - b.x || a.z - b.z);
    const out = [];
    for (let a = 0; a < C.length; a++) {
      const it = C[a]; if (it.kind === 'farmb') continue;
      if (!(it.x >= x0 && it.x < x1 && it.z >= z0 && it.z < z1) || Hub.excl(it.x, it.z, 50)) continue;
      let bad = !it.ok;
      for (let b = 0; b < C.length && !bad; b++) { const o = C[b]; if (o === it || o.pr > it.pr || (o.pr === it.pr && b > a) || !o.ok && o.kind !== 'farmb') continue; if (o.maxX > it.minX && o.minX < it.maxX && o.maxZ > it.minZ && o.minZ < it.maxZ) bad = true; }
      if (!bad) out.push(it);
    }
    if (cache.size > 400) cache.clear(); cache.set(key, out);
    return out;
  },
  /* maison au bord d'une route : ax = axe de la route, L sa coordonnée, s l'abscisse, sg le côté */
  house(ax, L, s, sg, rw, r, pr, opt = {}) {
    const R = rng(Math.floor(hash2(Math.round(L + s * 7), Math.round(s), 917 + sg) * 4294967295));
    // architecture : maison classique, en L, toit à quatre pans, longère, contemporaine (toit plat)
    let variant = opt.variant || (opt.kind && opt.kind !== 'house' ? 'classic' : null);
    if (!variant) { const r2 = R(); variant = r2 < 0.32 ? 'classic' : r2 < 0.52 ? 'L' : r2 < 0.7 ? 'hip' : r2 < 0.86 ? 'longere' : 'modern'; }
    let w = opt.w || (9 + R() * 3.5) | 0, d = opt.d || (8 + R() * 2.5) | 0;
    if (!opt.w && variant === 'longere') { w = (16 + R() * 7) | 0; d = 8; }
    if (!opt.w && variant === 'hip') { w = (10 + R() * 3) | 0; d = (9 + R() * 2) | 0; }
    const yard = opt.yard !== undefined ? opt.yard : 7 + R() * 4;
    const lat = rw / 2 + yard + d / 2;
    // façade tournée vers la route
    const x = ax === 0 ? L + sg * lat : s, z = ax === 0 ? s : L + sg * lat;
    const front = ax === 0 ? (sg > 0 ? 1 : 0) : (sg > 0 ? 3 : 2);
    const bw = ax === 0 ? d : w, bd = ax === 0 ? w : d;   // emprise au sol en x et z
    const plot = opt.kind === 'townhouse' ? 0.1 : variant === 'L' ? 9 : 5;
    const it = { kind: opt.kind || 'house', variant, dormers: R() < 0.4, annex: R() < 0.35, pr, x, z, w: bw, d: bd, front, ax, L, s, sg, rw, seed: Math.floor(R() * 1e9), floors: variant === 'longere' ? 1 : R() < 0.55 ? 2 : 1,
      minX: x - bw / 2 - plot, maxX: x + bw / 2 + plot, minZ: z - bd / 2 - plot, maxZ: z + bd / 2 + plot };
    // l'allée jusqu'à la route fait partie de l'emprise
    if (ax === 0) { if (sg > 0) it.minX = Math.min(it.minX, L + rw / 2); else it.maxX = Math.max(it.maxX, L - rw / 2); }
    else { if (sg > 0) it.minZ = Math.min(it.minZ, L + rw / 2); else it.maxZ = Math.max(it.maxZ, L - rw / 2); }
    const f = this.footOK(x - bw / 2 - 1, z - bd / 2 - 1, x + bw / 2 + 1, z + bd / 2 + 1, 2.6);
    it.ok = !!f && !this._nearFarm(x, z);
    if (f) { it.base = f.lo; it.hi = f.hi; }
    return it;
  },
  _nearFarm(x, z) { const i = Math.round(x / B / 8) * 8, j = Math.round(z / B / 8) * 8; return !!World.farmAt(i, j) && Math.abs(x - i * B) < 75 && Math.abs(z - j * B) < 75; },
  /* éléments d'un site de carrefour */
  site(i, j, kind) {
    const x = i * B, z = j * B, out = [];
    const mi = mod(i, 8) === 0, mj = mod(j, 8) === 0;
    // axe principal : la grande route si elle existe
    const ax = mi ? 0 : mj ? 1 : (hash2(i, j, 902) < 0.5 ? 0 : 1);
    const L = ax === 0 ? x : z, s0 = ax === 0 ? z : x;
    const rw = (mi || mj) ? World.roadInfo(ax === 0 ? i : j, World.urb(x, z)).w : LANE_W;
    const crossW = (ax === 0 ? (mj ? World.roadInfo(j, World.urb(x, z)).w : LANE_W) : (mi ? World.roadInfo(i, World.urb(x, z)).w : LANE_W));
    const r = hash2(i, j, 903), sg = r < 0.5 ? -1 : 1, ss = hash2(i, j, 904) < 0.5 ? -1 : 1;
    const mk = (k, s, w, d, yard, extra) => { const it = this.house(ax, L, s, sg, rw, 0, 0, Object.assign({ kind: k, w, d, yard }, extra)); it.site = kind; it.ij = [i, j]; return it; };
    if (kind === 'gas') { const it = mk('gas', s0 + ss * (crossW / 2 + 22), 24, 30, 3); it.ok = it.ok && this.lotFlat(it); out.push(it); }
    else if (kind === 'rest') { const it = mk('rest', s0 + ss * (crossW / 2 + 30), 36, 16, 3); it.ok = it.ok && this.lotFlat(it); out.push(it); }
    else if (kind === 'shop') { const it = mk('shop', s0 + ss * (crossW / 2 + 12), 11, 9, 5); if (ax === 0) it.maxZ += 14; else it.maxX += 14; out.push(it); }
    else if (kind === 'village') {
      // centre : place (fontaine, monument, arbres), église, mairie ; maisons de bourg mitoyennes avec commerces ; puis maisons variées ; un garage
      const qx = hash2(i, j, 960) < 0.5 ? -1 : 1, qz = hash2(i, j, 961) < 0.5 ? -1 : 1;
      const sq = { kind: 'square', pr: 0, x: x + qx * (rw / 2 + 4 + 17), z: z + qz * (crossW / 2 + 4 + 17), w: 34, d: 34, ok: true, seed: i * 7919 + j, site: kind, ij: [i, j] };
      if (ax === 1) { sq.x = x + qx * (crossW / 2 + 21); sq.z = z + qz * (rw / 2 + 21); }
      Object.assign(sq, { minX: sq.x - 17, maxX: sq.x + 17, minZ: sq.z - 17, maxZ: sq.z + 17 });
      const fs = this.footOK(sq.minX, sq.minZ, sq.maxX, sq.maxZ, 3.5); sq.ok = !!fs; if (fs) sq.base = fs.lo;
      out.push(sq);
      // église sur la place, mairie en face
      { const it = this.house(ax === 0 ? 1 : 0, ax === 0 ? z : x, L + (ax === 0 ? qx : qz) * (rw / 2 + 52), -(ax === 0 ? qz : qx), crossW, 0, 0, { kind: 'church', w: 10, d: 21, yard: 5 }); it.site = kind; it.ij = [i, j]; out.push(it); }
      { const it = this.house(ax, L, s0 - (ax === 0 ? qz : qx) * (crossW / 2 + 14), -(ax === 0 ? qx : qz), rw, 0, 0, { kind: 'mairie', w: 16, d: 11, yard: 4 }); it.site = kind; it.ij = [i, j]; out.push(it); }
      // maisons de bourg le long de l'axe principal (des deux côtés), de 30 à 130 m du carrefour
      for (const along of [-1, 1]) for (const side of [-1, 1]) {
        let p = crossW / 2 + 30;
        while (p < 135) {
          const wd = 8 + Math.floor(hash2(i * 3 + along, j * 5 + Math.round(p), 962 + side) * 4);
          const it = this.house(ax, L, s0 + along * (p + wd / 2), side, rw, 0, 1, { kind: 'townhouse', w: wd, d: 10, yard: 4.6, variant: 'classic' }); it.site = kind; it.ij = [i, j]; it.shopK = hash2(i + Math.round(p), j + side, 963); out.push(it);
          p += wd + 0.3;
        }
      }
      // maisons variées plus loin, sur les deux routes
      for (const axx of [ax, 1 - ax]) for (const along of [-1, 1]) for (const side of [-1, 1]) {
        const LL = axx === ax ? L : (ax === 0 ? z : x), S0 = axx === ax ? s0 : (ax === 0 ? x : z), RW = axx === ax ? rw : crossW;
        for (let p = (axx === ax ? 150 : 40); p < 330; p += 24 + hash2(i + axx, j + Math.round(p), 964) * 10) {
          const it = this.house(axx, LL, S0 + along * p, side, RW, 0, 1, { yard: 5 + hash2(i, j + Math.round(p), 965) * 4 }); it.site = kind; it.ij = [i, j]; out.push(it);
        }
      }
      // garage à la sortie du village
      { const it = this.house(ax, L, s0 + (ax === 0 ? -qz : -qx) * 140, (ax === 0 ? -qx : -qz), rw, 0, 0, { kind: 'garage', w: 16, d: 12, yard: 9 }); it.site = kind; it.ij = [i, j]; out.push(it); }
    }
    else if (kind === 'hamlet') {
      // 3 à 6 maisons autour du carrefour, une chapelle une fois sur deux
      const n = 3 + Math.floor(hash2(i, j, 905) * 4);
      for (let k = 0; k < n; k++) {
        const side = k & 1 ? -sg : sg, along = (k >> 1) & 1 ? -ss : ss, dist = crossW / 2 + 12 + (k >> 2) * 22 + hash2(i + k, j, 906) * 4;
        const it = this.house(ax, L, s0 + along * dist, side, rw, 0, 0, { yard: 4 + hash2(i, j + k, 907) * 3 }); it.site = kind; it.ij = [i, j]; out.push(it);
      }
      if (hash2(i, j, 908) < 0.55) { const it = this.house(ax === 0 ? 1 : 0, ax === 0 ? z : x, L - sg * (rw / 2 + 16), hash2(i, j, 909) < 0.5 ? -1 : 1, crossW, 0, 0, { kind: 'church', w: 9, d: 19, yard: 6 }); it.site = kind; it.ij = [i, j]; out.push(it); }
    }
    return out;
  },
  /* parkings : terrain presque plat */
  lotFlat(it) { const f = this.footOK(it.x - it.w / 2, it.z - it.d / 2, it.x + it.w / 2, it.z + it.d / 2, 2.6); return !!f; },

  /* ---------------- construction d'un secteur de campagne ---------------- */
  *build(ch, x0, z0, lod, R, trees, CB) {
    if (!this.ready) this.init();
    const WH = new RuralWriter();   // v30 : haies à part (matériau feuillage)
    const W = new RuralWriter(), PW = new PatchWriter(), GW = new PatchWriter(), SW = new SignWriter(), BW = new SignWriter();
    const full = lod === 0, lite = Game.q && Game.q.archLite;
    const H = (x, z) => World.terrainFlat(x, z);
    const col = (hex, k = 1) => archCol(hex, k);
    const cWood = col(0x6a5238), cWoodD = col(0x4a3a28), cConc = col(0xb9b6ae), cWire = col(0x2a2a2a), cWhite = col(0xeeeeea), cBlack = col(0x1a1a1a), cRed = col(0xc8231e), cOrange = col(0xf08a1c), cGrey = col(0x7c7f84), cMetal = col(0x9aa0a6);
    const x1 = x0 + CHUNK, z1 = z0 + CHUNK, inC = (x, z) => x >= x0 && x < x1 && z >= z0 && z < z1;
    const items = this.items(x0, z0, x1, z1);
    yield 'r0';
    const near = this.items(x0 - 60, z0 - 60, x1 + 60, z1 + 60 + 0.001);   // pour éviter de poser des objets dans les jardins voisins
    yield 'r0b';
    const inItem = (x, z, m = 0) => { for (const it of near) if (x > it.minX - m && x < it.maxX + m && z > it.minZ - m && z < it.maxZ + m) return true; return false; };
    // arbres : pas sur les petites routes ni dans les jardins/parkings
    for (let q = trees.length - 1; q >= 0; q--) { const t = trees[q]; if (this.laneDist(t.x, t.z) < 4 || inItem(t.x, t.z, 1)) trees.splice(q, 1); }
    yield 'r1';

    // ===== 1) petites routes =====
    for (let ax = 0; ax < 2; ax++) {
      for (const line of ax === 0 ? [ch.cx * 2, ch.cx * 2 + 1] : [ch.cz * 2, ch.cz * 2 + 1]) {
        if (mod(line, 8) !== 4) continue;
        const L = line * B, o0 = ax === 0 ? z0 : x0, st = full ? 6 : 20;
        const hw = LANE_W / 2, lift = full ? 0.07 + ax * 0.012 : 0.3;
        let run = null; const runs = [];
        for (let s = o0; s <= o0 + CHUNK; s += st) {
          const px = ax === 0 ? L : s, pz = ax === 0 ? s : L;
          const okp = World.laneOK(px, pz, ax) && World.roadEdgeDist(px, pz) > 0.3 + (World.roadAt(px, pz) ? 99 : 0);
          if (okp) { if (!run) run = { a: s, b: s }; else run.b = s; } else if (run) { runs.push(run); run = null; }
        }
        if (run) runs.push(run);
        for (const rn of runs) {
          if (rn.b - rn.a < st) continue;
          const surf = World.laneSurf(line, (rn.a + rn.b) / 2), PWx = surf === 'dirt' ? GW : PW;
          const hf = (x, z) => World.laneProfile(line, ax === 0 ? z : x, ax);
          this.count('lanes', rn.b - rn.a);
          if (ax === 0) PWx.grid(L - hw, rn.a, L + hw, rn.b, st, hf, lift, surf === 'dirt' ? 6 : 9); else PWx.grid(rn.a, L - hw, rn.b, L + hw, st, hf, lift, surf === 'dirt' ? 6 : 9);
          if (!full) continue;
          // pont : tablier + garde-corps au-dessus de l'eau
          for (let s = rn.a; s < rn.b; s += st) {
            const px = ax === 0 ? L : s + st / 2, pz = ax === 0 ? s + st / 2 : L;
            const g = H(px, pz), h = hf(px, pz);
            if (h - g < 1.0) continue;
            this.count('bridges', st);
            const ha = hf(ax === 0 ? L : s, ax === 0 ? s : L), hb = hf(ax === 0 ? L : s + st, ax === 0 ? s + st : L);
            if (ax === 0) { W.box(L - hw - 0.3, Math.min(ha, hb) - 0.7, s, L + hw + 0.3, Math.min(ha, hb) + 0.02, s + st, cConc); for (const sgn of [-1, 1]) { W.beam(L + sgn * (hw + 0.15), ha + 0.95, s, L + sgn * (hw + 0.15), hb + 0.95, s + st, 0.12, cMetal); W.box(L + sgn * (hw + 0.15) - 0.06, ha, s - 0.06, L + sgn * (hw + 0.15) + 0.06, ha + 1.0, s + 0.06, cMetal); this._wallCol(CB, ch, L + sgn * (hw + 0.15), s, L + sgn * (hw + 0.15), s + st, Math.min(ha, hb) - 0.5, Math.max(ha, hb) + 1.1); } }
            else { W.box(s, Math.min(ha, hb) - 0.7, L - hw - 0.3, s + st, Math.min(ha, hb) + 0.02, L + hw + 0.3, cConc); for (const sgn of [-1, 1]) { W.beam(s, ha + 0.95, L + sgn * (hw + 0.15), s + st, hb + 0.95, L + sgn * (hw + 0.15), 0.12, cMetal); W.box(s - 0.06, ha, L + sgn * (hw + 0.15) - 0.06, s + 0.06, ha + 1.0, L + sgn * (hw + 0.15) + 0.06, cMetal); this._wallCol(CB, ch, s, L + sgn * (hw + 0.15), s + st, L + sgn * (hw + 0.15), Math.min(ha, hb) - 0.5, Math.max(ha, hb) + 1.1); } }
            if (Math.round(s / st) % 4 === 0 && g < h - 2) { const pxp = ax === 0 ? L : s, pzp = ax === 0 ? s : L; W.box(pxp - 0.6, g - 1, pzp - 0.6, pxp + 0.6, h - 0.6, pzp + 0.6, cConc); }
          }
          // fin de route (eau trop large, montagne) : barrière rouge et blanche
          for (const [se, dir] of [[rn.a, -1], [rn.b, 1]]) {
            if (se === o0 || se >= o0 + CHUNK - st) continue;
            const nx = ax === 0 ? L : se + dir * st, nz = ax === 0 ? se + dir * st : L;
            if (World.roadAt(nx, nz) || World.roadEdgeDist(nx, nz) < 3) continue;
            const ex = ax === 0 ? L : se, ez = ax === 0 ? se : L, h = hf(ex, ez);
            for (let k = -1; k <= 1; k += 2) { const px = ax === 0 ? L + k * 1.8 : ex, pz = ax === 0 ? ez : L + k * 1.8; W.box(px - 0.06, h, pz - 0.06, px + 0.06, h + 1.0, pz + 0.06, cWhite); }
            for (let k = 0; k < 4; k++) { const c = k & 1 ? cRed : cWhite, a = -1.8 + k * 0.9; if (ax === 0) W.box(L + a, h + 0.75, ez - 0.05, L + a + 0.9, h + 0.95, ez + 0.05, c); else W.box(ex - 0.05, h + 0.75, L + a, ex + 0.05, h + 0.95, L + a + 0.9, c); }
          }
        }
      }
    }
    yield 'r2';

    // ===== 2) champs : clôtures, haies, pâtures, balles de foin =====
    if (full) {
      const FS = 140, hedge = [], ccx = Math.floor(x0 / FS), ccz = Math.floor(z0 / FS);
      const slope = (x, z) => Math.hypot(H(x + 3, z) - H(x - 3, z), H(x, z + 3) - H(x, z - 3)) / 6;
      const cellKind = (ci, cj) => {
        const k = ci * 100003 + cj, c = this._ck || (this._ck = new Map()); if (c.has(k)) return c.get(k);
        const x = (ci + 0.5) * FS, z = (cj + 0.5) * FS, h = H(x, z);
        let v = World.urb(x, z) < S_EDGE + 200 ? -1 : World.fieldAt(x, z, h, slope(x, z));
        let kind = v < 0 ? null : v < 0.35 ? (hash2(ci, cj, 931) < 0.65 ? 'hay' : 'wheat') : v < 0.65 ? (hash2(ci, cj, 932) < 0.55 ? 'pasture' : 'crop') : 'plough';
        if (c.size > 20000) c.clear(); c.set(k, kind); return kind;
      };
      // bordures sur les lignes de la grille de 140 m qui traversent ce secteur
      for (let ax = 0; ax < 2; ax++) {
        const c0 = ax === 0 ? x0 : z0, o0 = ax === 0 ? z0 : x0;
        for (let ci = Math.ceil(c0 / FS); ci * FS < c0 + CHUNK; ci++) {
          const C = ci * FS;
          for (let cj = Math.floor(o0 / FS); cj * FS < o0 + CHUNK; cj++) {
            const kA = ax === 0 ? cellKind(ci - 1, cj) : cellKind(cj, ci - 1), kB = ax === 0 ? cellKind(ci, cj) : cellKind(cj, ci);
            if (!kA && !kB) continue;
            const pasture = kA === 'pasture' || kB === 'pasture';
            const hr = hash2(ci * 2 + ax, cj, 933), type = pasture ? (hr < 0.8 ? 'fence' : 'hedge') : hr < 0.4 ? 'fence' : hr < 0.85 ? 'hedge' : null;
            if (!type) continue;
            const sA = Math.max(cj * FS, o0), sB = Math.min((cj + 1) * FS, o0 + CHUNK);
            const gate = cj * FS + 20 + hash2(ci, cj * 2 + ax, 934) * 100;
            const P = (s) => ax === 0 ? [C, s] : [s, C];
            let prev = null, runA = null, runLo = 1e9, runHi = -1e9, pend = [];
            // un tronçon trop court (moins de 9 m) n'est pas construit : pas de morceau de haie isolé
            const closeRun = (sEnd) => { if (runA !== null && sEnd - runA >= 9) { const a = P(runA), b = P(sEnd); this._wallCol(CB, ch, a[0], a[1], b[0], b[1], runLo - 0.5, runHi + 1.4); for (const f of pend) f(); } pend = []; runA = null; runLo = 1e9; runHi = -1e9; };
            const step = type === 'fence' ? 3.5 : 2.6;
            for (let s = Math.ceil(sA / step) * step; s < sB; s += step) {
              const [px, pz] = P(s), h = H(px, pz);
              const bad = Math.abs(s - gate) < 3 || h < WATER + 1.2 || !this.clearOfRoads(px, pz, 2.5) || inItem(px, pz, 1) || fbm(px / 600, pz / 600, 3, 51) > 0.05;
              if (bad) { prev = null; closeRun(s - step); continue; }
              if (runA === null) runA = s; runLo = Math.min(runLo, h); runHi = Math.max(runHi, h);
              if (type === 'fence') {
                const pv = prev, cp = (Math.round(s / step) & 3) ? cWood : cWoodD;
                pend.push(() => { W.box(px - 0.06, h - 0.1, pz - 0.06, px + 0.06, h + 1.25, pz + 0.06, cp); this.count('posts'); if (pv && !lite) for (const yy of [0.55, 1.0]) W.beam(pv[0], pv[2] + yy, pv[1], px, h + yy, pz, 0.025, cWire); });
                prev = [px, pz, h];
              } else {
                // haie : massif irrégulier (deux volumes décalés, dessus plus clair) + arbustes et quelques arbres
                const hh = 1.4 + vnoise(px / 9, pz / 9, 935) * 1.0, ww = 1.1 + vnoise(px / 7 + 3, pz / 7, 936) * 0.6, k = 0.75 + vnoise(px / 5, pz / 5, 937) * 0.35;
                const gS = col(0x45733a, k), gT = col(0x66984c, k), ry0 = (ax === 0 ? Math.PI / 2 : 0) + (vnoise(px / 3, pz / 3, 938) - 0.5) * 0.16;
                const r1 = R(), r2 = R(), r3 = R(), r4 = R(), r5 = R();
                pend.push(() => {
                  this.count('hedge', step);
                  WH.obox(px, h - 0.25, pz, step + 0.7, hh, ww, ry0, gS, gT);
                  const bx2 = px + (r1 - 0.5) * 0.5, bz2 = pz + (r2 - 0.5) * 0.5, bw2 = step * (0.5 + r3 * 0.4), bh2 = hh * (0.45 + r4 * 0.4), br2 = ry0 + (r5 - 0.5) * 0.5;
                  WH.obox(bx2, h + hh * 0.55, bz2, bw2, bh2, ww * 0.8, br2, gS, gT);
                  Foliage.add(ch, px, h - 0.25, pz, step + 0.7, hh, ww, ry0, gS); Foliage.add(ch, bx2, h + hh * 0.55, bz2, bw2, bh2, ww * 0.8, br2, gT);   // v30
                });
                if (R() < 0.2) { const t = { x: px + (R() - 0.5) * 0.8, z: pz + (R() - 0.5) * 0.8, y: h - 0.1, s: 0.6 + R() * 0.4, kind: 'bush', use: 'nature', over: 0.4 }; pend.push(() => hedge.push(t)); }
                else if (R() < 0.06) { const t = { x: px, z: pz, y: h - 0.15, s: 0.8 + R() * 0.4, kind: 'dec', use: 'nature', over: 0.5 }; pend.push(() => hedge.push(t)); }
              }
            }
            closeRun(sB);
            yield 'fb';
          }
        }
      }
      for (const t of hedge) trees.push(t);
      yield 'r3';
      // contenu des parcelles (pour les cellules dont le centre est dans ce secteur ou qui le recouvrent)
      for (let ci = ccx; ci * FS < x1; ci++) for (let cj = ccz; cj * FS < z1; cj++) {
        const kind = cellKind(ci, cj); if (!kind) continue;
        yield 'fc';
        const Rc = rng(Math.floor(hash2(ci, cj, 938) * 4294967295));
        const inCell = (x, z) => inC(x, z) && H(x, z) > WATER + 1.2 && this.clearOfRoads(x, z, 4) && !inItem(x, z, 2) && fbm(x / 600, z / 600, 3, 51) <= 0.04 && vnoise(x / 170, z / 170, 77) > 0.27;
        if (kind === 'pasture') {
          const sheep = hash2(ci, cj, 939) < 0.35, n = sheep ? 10 + Math.floor(Rc() * 10) : 4 + Math.floor(Rc() * 7);
          const herdX = ci * FS + 30 + Rc() * 80, herdZ = cj * FS + 30 + Rc() * 80;
          const breed = Rc();
          for (let k = 0; k < n; k++) {
            const x = herdX + (Rc() - 0.5) * 50, z = herdZ + (Rc() - 0.5) * 50;
            if (x < ci * FS + 5 || x > (ci + 1) * FS - 5 || z < cj * FS + 5 || z > (cj + 1) * FS - 5 || !inCell(x, z)) continue;
            const y = H(x, z), ry = Rc() * 6.28; this.count('animals');
            if (sheep) this.sheep(W, x, y, z, ry, Rc() < 0.5);
            else this.cow(W, x, y, z, ry, breed < 0.4 ? 0xe9dfc6 : breed < 0.75 ? 0xa8552a : 0x2a2624, Rc() < 0.45);
          }
          // abreuvoir
          const tx = herdX + 6, tz = herdZ - 4; if (inCell(tx, tz)) { const h = H(tx, tz); W.box(tx - 1.2, h - 0.1, tz - 0.4, tx + 1.2, h + 0.6, tz + 0.4, cMetal); W.box(tx - 1.1, h + 0.5, tz - 0.3, tx + 1.1, h + 0.55, tz + 0.3, col(0x3a5a6a)); }
        } else if (kind === 'hay') {
          // balles rondes en lignes (moisson) ; parfois enrubannées
          const rows = 2 + Math.floor(Rc() * 3), wrapped = Rc() < 0.3, ry = Rc() < 0.5 ? 0 : Math.PI / 2;
          for (let rI = 0; rI < rows; rI++) for (let k = 0; k < 6; k++) {
            if (Rc() < 0.35) continue;
            const u = 20 + k * 18 + (Rc() - 0.5) * 6, v = 25 + rI * 30 + (Rc() - 0.5) * 6;
            const x = ci * FS + (ry ? v : u), z = cj * FS + (ry ? u : v);
            if (!inCell(x, z)) continue;
            const y = H(x, z), c = wrapped ? (Rc() < 0.8 ? col(0xe8e8e2) : col(0x2a3a2a)) : col(0xc9a85a, 0.9 + Rc() * 0.15);
            W.cylX(x, y + 0.72, z, 0.75, 1.25, ry + (Rc() - 0.5) * 0.6, 9, c, wrapped ? c : col(0xb8954a));
            CB.col(ch, x - 0.8, z - 0.8, x + 0.8, z + 0.8, y, y + 1.5, 'tree'); this.count('bales');
          }
        } else if (kind === 'wheat' && hash2(ci, cj, 940) < 0.3) {
          // meules rectangulaires empilées en bord de champ
          const x = ci * FS + 12 + Rc() * 20, z = cj * FS + 12 + Rc() * 20;
          if (inCell(x, z)) { const y = H(x, z); for (let a = 0; a < 3; a++) for (let b2 = 0; b2 < 2; b2++) W.box(x + a * 2.5, y + b2 * 0.9 - 0.05, z, x + a * 2.5 + 2.4, y + b2 * 0.9 + 0.85, z + 1.2, col(0xd2b46a, 0.9 + ((a + b2) & 1) * 0.1)); CB.col(ch, x, z, x + 7.5, z + 1.2, y, y + 1.8, 'wall'); }
        }
      }
      yield 'r4';
    }

    // ===== 3) bords de route : balises, bornes, poteaux électriques, panneaux =====
    if (full) {
      for (let ax = 0; ax < 2; ax++) {
        for (const line of ax === 0 ? [ch.cx * 2, ch.cx * 2 + 1] : [ch.cz * 2, ch.cz * 2 + 1]) {
          const major = mod(line, 8) === 0, lane = mod(line, 8) === 4;
          if (!major && !lane) continue;
          const L = line * B, o0 = ax === 0 ? z0 : x0;
          const rw = major ? null : LANE_W;
          const roadW = (s) => major ? World.roadInfo(line, World.urb(ax === 0 ? L : s, ax === 0 ? s : L)).w : LANE_W;
          const exists = (s) => { const px = ax === 0 ? L : s, pz = ax === 0 ? s : L; return major ? World.urb(px, pz) > S_EDGE + 40 && World.segExists(line, Math.floor(s / B), ax) : World.laneOK(px, pz, ax); };
          const hRoad = (s) => { const px = ax === 0 ? L : s, pz = ax === 0 ? s : L; return major ? World.roadHeight(px, pz) : World.laneProfile(line, s, ax); };
          const nearJ = (s, m) => Math.abs(s - Math.round(s / 480) * 480) < m;
          yield 'rl';
          const P = (s, lat) => ax === 0 ? [L + lat, s] : [s, L + lat];
          // balises blanches (grandes routes) tous les 50 m
          if (major && !lite) for (let s = Math.ceil(o0 / 50) * 50; s < o0 + CHUNK; s += 50) {
            if (!exists(s) || nearJ(s, 22)) continue;
            const w = roadW(s), hr = hRoad(s);
            for (const sg of [-1, 1]) {
              const [px, pz] = P(s + sg * 1.5, sg * (w / 2 + 0.9)); const g = H(px, pz); if (hr - g > 1.0) continue;
              const y = Math.max(g, hr - 0.3);
              W.box(px - 0.06, y, pz - 0.06, px + 0.06, y + 1.0, pz + 0.06, cWhite);
              W.box(px - 0.065, y + 0.62, pz - 0.065, px + 0.065, y + 0.8, pz + 0.065, cBlack);
              const rf = sg < 0 ? cOrange : cWhite; if (ax === 0) W.box(px - 0.07, y + 0.66, pz - 0.03, px + 0.07, y + 0.76, pz + 0.03, rf); else W.box(px - 0.03, y + 0.66, pz - 0.07, px + 0.03, y + 0.76, pz + 0.07, rf);
            }
          }
          // borne kilométrique tous les 1000 m
          if (major) for (let s = Math.ceil(o0 / 1000) * 1000 + 37; s < o0 + CHUNK; s += 1000) {
            if (s < o0 || !exists(s) || nearJ(s, 20)) continue;
            const w = roadW(s), [px, pz] = P(s, w / 2 + 1.4), y = H(px, pz);
            W.box(px - 0.22, y - 0.1, pz - 0.22, px + 0.22, y + 0.7, pz + 0.22, cWhite); W.box(px - 0.23, y + 0.55, pz - 0.23, px + 0.23, y + 0.8, pz + 0.23, mod(line, 16) === 0 ? cRed : col(0xe8c21a));
          }
          yield 'rp';
          // ligne électrique d'un côté (poteaux béton, 3 câbles ; 2 câbles le long des petites routes)
          const surf = lane ? World.laneSurf(line, o0 + CHUNK / 2) : 'asphalt';
          if (major || surf === 'asphalt') {
            const side = hash2(line, ax, 941) < 0.5 ? -1 : 1, span = major ? 52 : 46, ph = major ? 9.5 : 7.8;
            const wires = major ? [-0.85, 0, 0.85] : [-0.45, 0.45];
            const pole = (s) => { if (!exists(s) || nearJ(s, 16)) return null; const w = roadW(s), [px, pz] = P(s, side * (w / 2 + 3.2)); const y = H(px, pz); if (y < WATER + 1.2 || inItem(px, pz, 0.5) || !this.clearOfRoads(px, pz, 1.2)) return null; return [px, y, pz]; };
            for (let s = Math.ceil(o0 / span) * span; s < o0 + CHUNK; s += span) {
              const p = pole(s); if (!p) continue;
              const [px, y, pz] = p;
              W.box(px - 0.14, y - 0.3, pz - 0.1, px + 0.14, y + ph, pz + 0.1, cConc);
              if (ax === 0) W.box(px - 1.1, y + ph - 0.55, pz - 0.07, px + 1.1, y + ph - 0.4, pz + 0.07, cConc); else W.box(px - 0.07, y + ph - 0.55, pz - 1.1, px + 0.07, y + ph - 0.4, pz + 1.1, cConc);
              for (const o of wires) { const ix = ax === 0 ? px + o : px, iz = ax === 0 ? pz : pz + o; W.box(ix - 0.05, y + ph - 0.4, iz - 0.05, ix + 0.05, y + ph - 0.15, iz + 0.05, col(0x6f8f6f)); }
              CB.col(ch, px - 0.2, pz - 0.2, px + 0.2, pz + 0.2, y, y + ph, 'pole'); this.count('poles');
              const q = pole(s + span); if (!q) continue;
              // câbles avec flèche (parabole) : 4 tronçons
              for (const o of wires) {
                let pa = null;
                for (let k = 0; k <= 4; k++) {
                  const t = k / 4, sx = lerp(px, q[0], t) + (ax === 0 ? o : 0), sz = lerp(pz, q[2], t) + (ax === 0 ? 0 : o), sy = lerp(y, q[1], t) + ph - 0.15 - Math.sin(t * Math.PI) * 0.9;
                  if (pa) W.beam(pa[0], pa[1], pa[2], sx, sy, sz, 0.035, cWire); pa = [sx, sy, sz];
                }
              }
            }
          }
          yield 'rs';
          // panneaux près des carrefours : limitation à 80 (grandes routes), danger, directions, entrée de hameau
          for (let jn = Math.ceil((o0 - 60) / 480) * 480; jn < o0 + CHUNK + 60; jn += 480) {
            for (const dir of [-1, 1]) {
              const s = jn + dir * (major ? 70 : 45); if (s < o0 || s >= o0 + CHUNK || !exists(s)) continue;
              const ii = ax === 0 ? line : Math.round(jn / B), jj = ax === 0 ? Math.round(jn / B) : line;
              const w = roadW(s);   // à droite du conducteur qui arrive vers le carrefour (circulation à droite)
              const [px, pz] = P(s, (ax === 0 ? dir : -dir) * (w / 2 + 1.3)), y = H(px, pz);
              if (inItem(px, pz, 0) || !this.clearOfRoads(px, pz, 0.6)) continue;
              const ry = ax === 0 ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
              const sk = this.siteKind(ii, jj), hs = hash2(ii * 3 + ax, jj, 942 + dir);
              let face = null, fw = 0.8, fh = 0.8, board = false;
              if (sk === 'hamlet' || sk === 'village') { face = this.SIGN.entry[Math.floor(hash2(ii, jj, 943) * 8)]; fw = 1.6; fh = 0.8; board = true; }
              else if (major && hs < 0.45) face = this.SIGN.speed80;
              else if (hs < 0.62) face = this.SIGN.dir[Math.floor(hs * 1000) % 16], fw = 1.5, fh = 0.75;
              else if (hs < 0.75) face = this.SIGN.dangerCurve;
              else if (hs < 0.85 && !major) face = this.SIGN.danger;
              if (!face) continue;
              const top = y + 2.2;
              if (board) { for (const o of [-0.65, 0.65]) { const qx = px + (ax === 0 ? o : 0), qz = pz + (ax === 0 ? 0 : o); W.box(qx - 0.04, y - 0.1, qz - 0.04, qx + 0.04, top + fh / 2, qz + 0.04, cGrey); } }
              else W.box(px - 0.04, y - 0.1, pz - 0.04, px + 0.04, top + fh / 2, pz + 0.04, cGrey);
              W.obox(px, top - fh / 2, pz, fw, fh, 0.04, ry, cGrey);
              SW.face(px, top, pz, fw, fh, ry, face);
              CB.col(ch, px - 0.1, pz - 0.1, px + 0.1, pz + 0.1, y, top, 'pole'); this.count('signs');
            }
          }
        }
      }
      yield 'r5';
    }

    const W2 = new RuralWriter();   // second tampon : construit dans une tranche séparée
    const WS = new RuralWriter();   // maçonnerie en pierre (églises) : matériau texturé
    // ===== 4) maisons, hameaux, commerces, stations, aires =====
    const houses = [], shops = [], sheds = [], roofs = [], hips = [], sills = [], SQ = new PatchWriter();
    const dark = (hex) => archCol(hex, 0.62);
    for (const it of items) {
      this.stats.items++; yield 'it';
      const Rr = rng(it.seed), base = it.base;
      if (it.kind === 'square' || it.kind === 'mairie' || it.kind === 'garage' || it.kind === 'townhouse') { this.villagePart(it, Rr, base, { W: W2, SQ, BW, houses, shops, sheds, roofs, hips, trees, CB, ch, full, H, col, sills }); continue; }
      if (it.kind === 'house' || it.kind === 'shop') {
        const shop = it.kind === 'shop', v = shop ? 'classic' : it.variant || 'classic';
        const modern = v === 'modern', longere = v === 'longere';
        const h = shop ? 7 : modern ? (it.floors === 2 ? 6.4 : 3.6) : longere ? 3.5 : it.floors === 2 ? 6 : 3.4, roofCol = pick(Rr, PAL.roof);
        const b = { x: it.x, z: it.z, w: it.w, d: it.d, h, style: shop ? 1 : modern ? 2 : 3, col: shop ? pick(Rr, PAL.old) : modern ? pick(Rr, [0xf4f2ee, 0xe6e3dc, 0xd2cfc8, 0x6a6f76]) : longere ? pick(Rr, [0xd9c9a8, 0xc9b48e, 0xe3d5bb, 0xb9a07a]) : pick(Rr, PAL.house), roof: modern ? 'flat' : 'gable', roofCol, floors: it.floors, id: 'rh' + it.seed, base, front: it.front };
        if (longere) b.mat = Rr() < 0.6 ? 'moellons' : 'pierre'; else if (modern) b.mat = Rr() < 0.7 ? 'enduit' : 'bardage';
        b.ry0 = 0.15; b.rhK = longere ? 0.55 : 0.36; if (v === 'hip') { b.hipR = true; b.ry0 = 0.1; }
        const face = [0, 1, 2, 3][it.front];
        const nx = [1, -1, 0, 0][face], nz = [0, 0, 1, -1][face];
        (shop ? shops : modern ? shops : houses).push(b); this.count(shop ? 'shops' : 'houses');
        const rh = Math.min(b.w, b.d) * (longere ? 0.55 : 0.36);
        if (v === 'hip') hips.push([b.x, base + h + 0.1, b.z, (b.w >= b.d ? b.w : b.d) + 0.9, rh * 1.15, (b.w >= b.d ? b.d : b.w) + 0.9, b.w >= b.d ? 0 : Math.PI / 2, roofCol]);
        else if (!modern) { if (b.w >= b.d) roofs.push([b.x, base + h + 0.15, b.z, b.w + 0.8, rh, b.d + 0.8, 0, roofCol]); else roofs.push([b.x, base + h + 0.15, b.z, b.d + 0.8, rh, b.w + 0.8, Math.PI / 2, roofCol]); }
        CB.col(ch, b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2, base - 2, base + h, 'bld', { b });
        // aile en retour (maison en L) : vers l'arrière, d'un côté
        if (v === 'L') {
          const side = Rr() < 0.5 ? -1 : 1, along = face >= 2;   // façade selon x si la maison regarde ±z
          const ww = 6, wd = 7, ux = along ? side * (b.w / 2 - ww / 2) : -nx * (b.w / 2 + wd / 2 - 0.3), uz = along ? -nz * (b.d / 2 + wd / 2 - 0.3) : side * (b.d / 2 - ww / 2);
          const wb = { x: b.x + ux, z: b.z + uz, w: along ? ww : wd, d: along ? wd : ww, h: Math.min(h, 3.4), style: 3, col: b.col, roof: 'gable', roofCol, floors: 1, id: b.id + 'w', base, mat: b.mat, wing: true, matOf: b, rhK: 0.4, ov: 0.6, ry0: 0.15 };
          { const ww2 = (along ? ww : wd) / 2, wd2 = (along ? wd : ww) / 2; wb.base = Math.min(base, H(wb.x - ww2, wb.z - wd2), H(wb.x + ww2, wb.z - wd2), H(wb.x - ww2, wb.z + wd2), H(wb.x + ww2, wb.z + wd2)); wb.h += base - wb.base; }
          houses.push(wb); const rh2 = Math.min(wb.w, wb.d) * 0.4;
          if (wb.w >= wb.d) roofs.push([wb.x, wb.base + wb.h + 0.15, wb.z, wb.w + 0.6, rh2, wb.d + 0.6, 0, roofCol]); else roofs.push([wb.x, wb.base + wb.h + 0.15, wb.z, wb.d + 0.6, rh2, wb.w + 0.6, Math.PI / 2, roofCol]);
          CB.col(ch, wb.x - wb.w / 2, wb.z - wb.d / 2, wb.x + wb.w / 2, wb.z + wb.d / 2, wb.base - 2, wb.base + wb.h, 'bld', { b: wb });
          if (full) Arch.building(W2, null, wb, null, sills);
        }
        // garage accolé (toit plat) sur le côté
        if (it.annex && !shop && !longere && full) {
          const along = face >= 2, side = Rr() < 0.5 ? -1 : 1, gw = 3.4, gd = Math.min(6, along ? b.d : b.w);
          const gx = along ? b.x + side * (b.w / 2 + gw / 2) : b.x, gz = along ? b.z : b.z + side * (b.d / 2 + gw / 2);
          const ok = this.clearOfRoads(gx, gz, 1.5) && this.clearOfRoads(gx + (along ? side * gw / 2 : 0), gz + (along ? 0 : side * gw / 2), 1);
          if (ok) {
            const gb = { x: gx, z: gz, w: along ? gw : gd, d: along ? gd : gw, h: 2.7, style: 3, col: b.col, roof: 'flat', base, id: b.id + 'g', mat: b.mat, blind: true, garage: true, noGarageDoor: true, matOf: b };
            houses.push(gb); W2.ring(gb.x - gb.w / 2, gb.z - gb.d / 2, gb.x + gb.w / 2, gb.z + gb.d / 2, base + 2.7, base + 2.95, 0.05, 0.18, dark(b.col));
            const fx = gx + nx * (gb.w / 2), fz = gz + nz * (gb.d / 2);
            if (along) W2.box(gx - 1.3, base, Math.min(fz, fz + nz * 0.05), gx + 1.3, base + 2.2, Math.max(fz, fz + nz * 0.05), col(0xdedad2)); else W2.box(Math.min(fx, fx + nx * 0.05), base, gz - 1.3, Math.max(fx, fx + nx * 0.05), base + 2.2, gz + 1.3, col(0xdedad2));
            CB.col(ch, gb.x - gb.w / 2, gb.z - gb.d / 2, gb.x + gb.w / 2, gb.z + gb.d / 2, base - 2, base + 2.9, 'bld', { b: gb });
          }
        }
        // lucarnes sur le pan avant (maisons à un niveau sous combles)
        if (it.dormers && !shop && (v === 'classic' || longere) && it.floors === 1 && full) {
          const along = face >= 2, wf = along ? b.w : b.d, n = wf > 14 ? 3 : 2;
          for (let k = 0; k < n; k++) {
            const u = (k - (n - 1) / 2) * wf / n, dy = base + h + rh * 0.32, dd = (along ? b.d : b.w) / 2 * 0.62;
            const dx = along ? b.x + u : b.x + nx * dd, dz = along ? b.z + nz * dd : b.z + u;
            W2.obox(dx, dy, dz, 1.3, 1.25, 1.3, along ? 0 : Math.PI / 2, col(0xeeeae2));
            W2.obox(dx + nx * 0.66, dy + 0.3, dz + nz * 0.66, 0.8, 0.7, 0.04, along ? 0 : Math.PI / 2, col(0x2a3038));
            roofs.push([dx, dy + 1.25, dz, 1.6, 0.55, 1.6, along ? Math.PI / 2 : 0, roofCol]);
          }
        }
        if (!full) continue;
        // détails (cheminée, porche, porte, garage) — maisons ; enseigne et auvent — commerce
        if (!shop) { Arch.building(W2, null, b, null, sills); if (b._xroofs) roofs.push(...b._xroofs); }
        else {
          W2.ring(b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2, base - 0.05, base + 0.45, 0.05, 0.25, dark(b.col));
          const fx = b.x + nx * (b.w / 2), fz = b.z + nz * (b.d / 2), along = face >= 2;
          const aw = col(0x1f4e3a);
          if (along) W2.box(b.x - b.w / 2 + 0.6, base + 2.7, Math.min(fz, fz + nz * 1.4), b.x + b.w / 2 - 0.6, base + 2.85, Math.max(fz, fz + nz * 1.4), aw); else W2.box(Math.min(fx, fx + nx * 1.4), base + 2.7, b.z - b.d / 2 + 0.6, Math.max(fx, fx + nx * 1.4), base + 2.85, b.z + b.d / 2 - 0.6, aw);
          const ry = [Math.PI / 2, -Math.PI / 2, 0, Math.PI][face];
          BW.face(fx + nx * 0.05, base + 3.5, fz + nz * 0.05, 5.2, 1.3, ry, this.SIGN.cafe);
          // terrasse : tables et chaises
          for (let k = -1; k <= 1; k += 2) { const tx = fx + nx * 3 + (along ? k * 2.2 : 0), tz = fz + nz * 3 + (along ? 0 : k * 2.2), ty = H(tx, tz); W2.box(tx - 0.4, ty + 0.72, tz - 0.4, tx + 0.4, ty + 0.76, tz + 0.4, cWhite); W2.box(tx - 0.04, ty, tz - 0.04, tx + 0.04, ty + 0.72, tz + 0.04, cGrey); }
          ch.pois.push({ x: b.x, z: b.z, t: 'shop' });
        }
        // accès : allée gravillonnée jusqu'à la route, boîte aux lettres, voiture garée
        const ax2 = it.ax, sg = it.sg, roadEdge = it.L + sg * (it.rw / 2);
        const frontL = ax2 === 0 ? b.x + nx * (b.w / 2) : b.z + nz * (b.d / 2);
        const off = (Rr() - 0.5) * (Math.max(b.w, b.d) * 0.4), alongC = (ax2 === 0 ? b.z : b.x) + off;
        // allée : grille de 6 m arrondie vers l'intérieur (jamais sur la chaussée)
        const la = sg > 0 ? Math.ceil((roadEdge + 0.3) / 6) * 6 : Math.floor((roadEdge - 0.3) / 6) * 6;
        const lb = sg > 0 ? Math.ceil(frontL / 6) * 6 : Math.floor(frontL / 6) * 6;
        const al0 = Math.floor(alongC / 6) * 6;
        if ((lb - la) * sg > 0) { const l0 = Math.min(la, lb), l1 = Math.max(la, lb); if (ax2 === 0) GW.grid(l0, al0, l1, al0 + 6, 6, H, 0.06, 6); else GW.grid(al0, l0, al0 + 6, l1, 6, H, 0.06, 6); }
        const gx = ax2 === 0 ? 0 : al0 + 3, gz = ax2 === 0 ? al0 + 3 : 0;
        if (shop) { // petit parking à côté, du côté opposé à la route
          const lat0 = Math.round((ax2 === 0 ? b.x : b.z) / 6) * 6, lat1 = lat0 + sg * 12, alo = Math.ceil(((ax2 === 0 ? b.z + b.d / 2 : b.x + b.w / 2) + 1) / 6) * 6;
          const L0 = Math.min(lat0, lat1), L1 = Math.max(lat0, lat1);
          if (ax2 === 0) PW.grid(L0, alo, L1, alo + 12, 6, H, 0.06, 9); else PW.grid(alo, L0, alo + 12, L1, 6, H, 0.06, 9);
          for (let k = 0; k < 2; k++) if (Rr() < 0.7) { const lc = (L0 + L1) / 2, ac = alo + 3 + k * 5.5; this._park(CB, ch, Rr, ax2 === 0 ? lc : ac, ax2 === 0 ? ac : lc, ax2 === 0 ? Math.PI / 2 : 0); }
        }
        const mbx = ax2 === 0 ? it.L + sg * (it.rw / 2 + 1.0) : gx + 3.6, mbz = ax2 === 0 ? gz + 3.6 : it.L + sg * (it.rw / 2 + 1.0), mby = H(mbx, mbz);
        W2.box(mbx - 0.035, mby, mbz - 0.035, mbx + 0.035, mby + 1.0, mbz + 0.035, cGrey); W2.box(mbx - 0.2, mby + 1.0, mbz - 0.2, mbx + 0.2, mby + 1.3, mbz + 0.2, pick(Rr, [col(0xe0c21a), col(0x3a4a5a), col(0x8a2f24), cWhite]));
        if (!shop && Rr() < 0.7) { const lc = (roadEdge + frontL) / 2; this._park(CB, ch, Rr, ax2 === 0 ? lc : gx, ax2 === 0 ? gz : lc, ax2 === 0 ? Math.PI / 2 : 0); }
        if (shop) continue;
        // jardin : haie ou clôture basse sur trois côtés, arbres fruitiers, abri, parfois piscine
        const gw = b.w / 2 + 6, gd = b.d / 2 + 6, gtype = Rr();
        const gcol = gtype < 0.45 ? null : gtype < 0.75 ? 'hedge' : 'picket';
        if (gcol) {
          const edges = [[b.x - gw, b.z - gd, b.x + gw, b.z - gd], [b.x - gw, b.z + gd, b.x + gw, b.z + gd], [b.x - gw, b.z - gd, b.x - gw, b.z + gd], [b.x + gw, b.z - gd, b.x + gw, b.z + gd]];
          edges.forEach((e, k) => {
            // côté rue (ouvert par l'allée) : on le saute
            if ((face === 0 && k === 3) || (face === 1 && k === 2) || (face === 2 && k === 1) || (face === 3 && k === 0)) return;
            const len = Math.hypot(e[2] - e[0], e[3] - e[1]), n = Math.max(1, Math.round(len / 2));
            for (let q = 0; q < n; q++) {
              const t0 = q / n, t1 = (q + 1) / n, ax0 = lerp(e[0], e[2], t0), az0 = lerp(e[1], e[3], t0), ax1 = lerp(e[0], e[2], t1), az1 = lerp(e[1], e[3], t1);
              const mx = (ax0 + ax1) / 2, mz = (az0 + az1) / 2, y = H(mx, mz);
              if (!this.clearOfRoads(mx, mz, 0.8)) continue;
              if (gcol === 'hedge') { const hx0 = Math.min(ax0, ax1) - 0.45, hz0 = Math.min(az0, az1) - 0.45, hx1 = Math.max(ax0, ax1) + 0.45, hz1 = Math.max(az0, az1) + 0.45, hy1 = y + 1.5 + vnoise(mx / 4, mz / 4, 951) * 0.4, hc = col(0x4f8040, 0.85 + vnoise(mx / 3, mz / 3, 952) * 0.3);
                WH.box(hx0, y - 0.2, hz0, hx1, hy1, hz1, hc); Foliage.add(ch, (hx0 + hx1) / 2, y - 0.2, (hz0 + hz1) / 2, hx1 - hx0, hy1 - y + 0.2, hz1 - hz0, 0, hc); }   // v30 : vrai feuillage
              else { W2.box(Math.min(ax0, ax1) - 0.03, y + 0.45, Math.min(az0, az1) - 0.03, Math.max(ax0, ax1) + 0.03, y + 0.55, Math.max(az0, az1) + 0.03, cWhite); W2.box(ax0 - 0.05, y - 0.05, az0 - 0.05, ax0 + 0.05, y + 0.85, az0 + 0.05, cWhite); }
            }
            const a = [e[0], e[1]], c2 = [e[2], e[3]];
            this._wallCol(CB, ch, a[0], a[1], c2[0], c2[1], base - 1, base + 1.6);
          });
        }
        Garden.yard(W2, trees, b, base, face, [b.x - gw, b.z - gd, b.x + gw, b.z + gd], H, typeof Game !== 'undefined' ? Game.q : null, true);
        const back = (u, v) => [b.x - nx * u + (face >= 2 ? v : 0), b.z - nz * u + (face < 2 ? v : 0)];
        for (let k = 0; k < 2 + Math.floor(Rr() * 3); k++) { const [tx, tz] = back(b.w * 0 + (face < 2 ? b.w : b.d) / 2 + 2.5 + Rr() * 3, (Rr() - 0.5) * (face < 2 ? b.d : b.w) * 1.2); trees.push({ x: tx, z: tz, y: H(tx, tz) - 0.1, s: 0.45 + Rr() * 0.3, kind: Rr() < 0.25 ? 'bush' : 'dec', use: 'nature', over: 0.3 }); }
        if (Rr() < 0.45) { // abri de jardin
          const [sx, sz] = back((face < 2 ? b.w : b.d) / 2 + 3.2, (Rr() < 0.5 ? -1 : 1) * ((face < 2 ? b.d : b.w) / 2 + 0.5));
          if (this.clearOfRoads(sx, sz, 1) && !ch.colliders.some(c => c.type === 'bld' && sx + 1.6 > c.minX && sx - 1.6 < c.maxX && sz + 1.4 > c.minZ && sz - 1.4 < c.maxZ)) { const sy = H(sx, sz); sheds.push({ x: sx, z: sz, w: 2.6, d: 2.2, h: 2.2, base: sy, col: pick(Rr, [0x7a5a3a, 0x8a8a7a, 0x5a6a4a]), mat: 'bardage' }); roofs.push([sx, sy + 2.2 + 0.1, sz, 3.0, 0.6, 2.6, 0, 0x4a4d52]); CB.col(ch, sx - 1.3, sz - 1.1, sx + 1.3, sz + 1.1, sy, sy + 2.5, 'bld'); }
        }
        if (Rr() < 0.25) { // tas de bois
          const [wx, wz] = back((face < 2 ? b.w : b.d) / 2 + 0.6, 0); const wy = H(wx, wz);
          for (let q = 0; q < 6; q++) W2.cylX(wx + (face >= 2 ? (q % 3) * 0.3 - 0.3 : 0), wy + 0.15 + Math.floor(q / 3) * 0.28, wz + (face < 2 ? (q % 3) * 0.3 - 0.3 : 0), 0.14, 1.0, face < 2 ? 0 : Math.PI / 2, 6, cWood, col(0xb08a5a));
        }
        if (Rr() < 0.1 && it.floors === 2) { // piscine
          const [qx, qz] = back((face < 2 ? b.w : b.d) / 2 + 4.5, 0), qy = H(qx, qz);
          if (Math.abs(H(qx + 3, qz + 2) - H(qx - 3, qz - 2)) < 0.5) { W2.box(qx - 3.4, qy - 0.1, qz - 2.2, qx + 3.4, qy + 0.12, qz + 2.2, col(0xd8d4cc)); W2.box(qx - 3, qy + 0.12, qz - 1.8, qx + 3, qy + 0.13, qz + 1.8, col(0x3ab0d0)); }
        }
        if (Rr() < 0.3) { b.acc = { kind: it.floors === 2 ? 'house2' : 'house', face, x: b.x + nx * (b.w / 2), z: b.z + nz * (b.d / 2), seed: it.seed }; CB.addDoor(ch, b, base); }
      } else if (it.kind === 'church') {
        this.church(WS, it, base, CB, ch, roofs); this.count('church');
      } else if (it.kind === 'gas' || it.kind === 'rest') {
        const sn = (v) => Math.round(v / 6) * 6;
        const lx0 = Math.ceil((it.x - it.w / 2) / 6) * 6, lz0 = Math.ceil((it.z - it.d / 2) / 6) * 6, lx1 = Math.floor((it.x + it.w / 2) / 6) * 6, lz1 = Math.floor((it.z + it.d / 2) / 6) * 6;
        if (!full) continue;
        PW.grid(lx0, lz0, lx1, lz1, 6, H, 0.06, 9);
        // accès depuis la route
        const lot = { x0: lx0, z0: lz0, x1: lx1, z1: lz1 }, cx = (lx0 + lx1) / 2, cz = (lz0 + lz1) / 2;
        const toRoad = it.ax === 0 ? [it.sg * -1, 0] : [0, it.sg * -1];
        const far = (k) => it.ax === 0 ? cx - toRoad[0] * k : cz - toRoad[1] * k;   // vers le fond du terrain
        if (it.kind === 'gas') {
          const sx = it.ax === 0 ? far((lx1 - lx0) / 2 - 5) : cx, sz = it.ax === 0 ? cz : far((lz1 - lz0) / 2 - 5);
          const sw = it.ax === 0 ? 8 : 13, sd = it.ax === 0 ? 13 : 8;
          const b = { x: sx, z: sz, w: sw, d: sd, h: 4.2, style: 2, col: 0xe8e4dc, roof: 'flat', base: Math.min(H(sx - sw / 2, sz - sd / 2), H(sx + sw / 2, sz - sd / 2), H(sx - sw / 2, sz + sd / 2), H(sx + sw / 2, sz + sd / 2)) };
          shops.push(b); CB.col(ch, sx - sw / 2, sz - sd / 2, sx + sw / 2, sz + sd / 2, b.base - 2, b.base + 4.2, 'bld', { b });
          W2.ring(sx - sw / 2, sz - sd / 2, sx + sw / 2, sz + sd / 2, b.base + 4.0, b.base + 4.6, 0.1, 0.3, col(0xc8231e));
          b.acc = { kind: 'shop', face: it.ax === 0 ? (it.sg > 0 ? 1 : 0) : (it.sg > 0 ? 3 : 2), x: sx + (it.ax === 0 ? -it.sg * sw / 2 : 0), z: sz + (it.ax === 1 ? -it.sg * sd / 2 : 0), seed: it.seed };
          CB.addDoor(ch, b, b.base);
          // auvent sur les pompes
          const ox = it.ax === 0 ? cx - toRoad[0] * -2 : cx, oz = it.ax === 0 ? cz : cz - toRoad[1] * -2, oy = H(ox, oz);
          const cw2 = it.ax === 0 ? 7 : 12, cd2 = it.ax === 0 ? 12 : 7;
          W2.box(ox - cw2 / 2, oy + 4.6, oz - cd2 / 2, ox + cw2 / 2, oy + 5.3, oz + cd2 / 2, cWhite);
          W2.ring(ox - cw2 / 2, oz - cd2 / 2, ox + cw2 / 2, oz + cd2 / 2, oy + 4.95, oy + 5.3, 0.05, 0.2, cRed);
          for (const [qx, qz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const px = ox + qx * (cw2 / 2 - 0.8), pz = oz + qz * (cd2 / 2 - 0.8); W2.box(px - 0.2, oy, pz - 0.2, px + 0.2, oy + 4.6, pz + 0.2, cMetal); CB.col(ch, px - 0.25, pz - 0.25, px + 0.25, pz + 0.25, oy, oy + 4.6, 'pole'); }
          for (let k = -1; k <= 1; k += 2) { const px = ox + (it.ax === 0 ? 0 : k * 2.6), pz = oz + (it.ax === 0 ? k * 2.6 : 0); W2.box(px - 0.45, oy, pz - 0.35, px + 0.45, oy + 1.7, pz + 0.35, col(0xd8d8d4)); W2.box(px - 0.46, oy + 1.3, pz - 0.36, px + 0.46, oy + 1.6, pz + 0.36, cRed); CB.col(ch, px - 0.5, pz - 0.4, px + 0.5, pz + 0.4, oy, oy + 1.7, 'pole'); }
          // totem avec enseigne au bord de la route
          const tx = it.ax === 0 ? it.L + it.sg * (it.rw / 2 + 2.5) : lx0 + 2, tz = it.ax === 0 ? lz0 + 2 : it.L + it.sg * (it.rw / 2 + 2.5), ty = H(tx, tz);
          W2.box(tx - 0.25, ty, tz - 0.25, tx + 0.25, ty + 5, tz + 0.25, cGrey); W2.box(tx - 1.3, ty + 5, tz - 0.2, tx + 1.3, ty + 6.3, tz + 0.2, cRed);
          const ry = it.ax === 0 ? (it.sg > 0 ? -Math.PI / 2 : Math.PI / 2) : (it.sg > 0 ? Math.PI : 0);
          BW.face(tx + Math.sin(ry) * 0.21, ty + 5.65, tz + Math.cos(ry) * 0.21, 2.5, 1.2, ry, this.SIGN.relais);
          BW.face(tx - Math.sin(ry) * 0.21, ty + 5.65, tz - Math.cos(ry) * 0.21, 2.5, 1.2, ry + Math.PI, this.SIGN.relais);
          CB.col(ch, tx - 0.3, tz - 0.3, tx + 0.3, tz + 0.3, ty, ty + 6.3, 'pole');
          if (Rr() < 0.8) this._park(CB, ch, Rr, sx + (it.ax === 0 ? 0 : sw / 2 + 2), sz + (it.ax === 0 ? sd / 2 + 2 : 0), it.ax === 0 ? 0 : Math.PI / 2);
          ch.pois.push({ x: cx, z: cz, t: 'gas' }); this.count('gas');
        } else {
          // aire de repos : places marquées, tables de pique-nique, poubelles, toilettes, arbres
          const n = Math.floor(((it.ax === 0 ? lz1 - lz0 : lx1 - lx0) - 4) / 3);
          for (let k = 0; k <= n; k++) {
            const s = (it.ax === 0 ? lz0 : lx0) + 2 + k * 3, lp = far(-((it.ax === 0 ? lx1 - lx0 : lz1 - lz0) / 2) + 1);
            const mx = it.ax === 0 ? lp : s, mz = it.ax === 0 ? s : lp, y = H(mx, mz) + 0.08;
            if (it.ax === 0) W2.box(mx - 2.5, y, mz - 0.06, mx + 2.5, y + 0.02, mz + 0.06, cWhite); else W2.box(mx - 0.06, y, mz - 2.5, mx + 0.06, y + 0.02, mz + 2.5, cWhite);
            if (k < n && Rr() < 0.35) this._park(CB, ch, Rr, it.ax === 0 ? mx : mx + 1.5, it.ax === 0 ? mz + 1.5 : mz, it.ax === 0 ? Math.PI / 2 : 0);
          }
          for (let k = 0; k < 3; k++) {
            const s = (it.ax === 0 ? lz0 : lx0) + 6 + k * 10, lp = far((it.ax === 0 ? lx1 - lx0 : lz1 - lz0) / 2 + 4);
            const tx = it.ax === 0 ? lp : s, tz = it.ax === 0 ? s : lp, ty = H(tx, tz);
            if (!this.clearOfRoads(tx, tz, 1)) continue;
            const along = it.ax === 0;
            W2.box(tx - (along ? 0.4 : 0.9), ty + 0.72, tz - (along ? 0.9 : 0.4), tx + (along ? 0.4 : 0.9), ty + 0.78, tz + (along ? 0.9 : 0.4), cWood);
            for (const o of [-0.65, 0.65]) W2.box(tx - (along ? 0.15 : 0.9) + (along ? o : 0), ty + 0.42, tz - (along ? 0.9 : 0.15) + (along ? 0 : o), tx + (along ? 0.15 : 0.9) + (along ? o : 0), ty + 0.46, tz + (along ? 0.9 : 0.15) + (along ? 0 : o), cWood);
            W2.box(tx - 0.05, ty, tz - 0.05, tx + 0.05, ty + 0.72, tz + 0.05, cWoodD);
            trees.push({ x: tx + (along ? 4 : 0), z: tz + (along ? 0 : 4), y: ty - 0.1, s: 0.9 + Rr() * 0.3, kind: 'dec', use: 'nature', over: 0.5 });
          }
          const wx = it.ax === 0 ? far((lx1 - lx0) / 2 + 5) : lx1 - 4, wz = it.ax === 0 ? lz1 - 4 : far((lz1 - lz0) / 2 + 5), wy = H(wx, wz);
          sheds.push({ x: wx, z: wz, w: 4, d: 3, h: 2.6, base: wy, col: 0xd8d0c0 }); roofs.push([wx, wy + 2.7, wz, 4.6, 0.7, 3.6, 0, 0x6b4a3a]); CB.col(ch, wx - 2, wz - 1.5, wx + 2, wz + 1.5, wy, wy + 3, 'bld');
          const bx2 = it.ax === 0 ? it.L + it.sg * (it.rw / 2 + 2.5) : lx0 + 3, bz2 = it.ax === 0 ? lz0 + 3 : it.L + it.sg * (it.rw / 2 + 2.5), by = H(bx2, bz2);
          W2.box(bx2 - 0.06, by, bz2 - 0.06, bx2 + 0.06, by + 2.4, bz2 + 0.06, cGrey);
          const ry = it.ax === 0 ? (it.sg > 0 ? -Math.PI / 2 : Math.PI / 2) : (it.sg > 0 ? Math.PI : 0);
          W2.obox(bx2, by + 2.0, bz2, 2.4, 0.8, 0.05, ry, cGrey); BW.face(bx2, by + 2.4, bz2, 2.4, 0.6, ry, this.SIGN.rest);
          ch.pois.push({ x: cx, z: cz, t: 'parking' }); this.count('rest');
        }
      }
    }
    // bâtiments instanciés : maisons (style 3), commerces (style 1/2), abris (style 4)
    const instB = (list, mat, style) => {
      if (!list.length) return;
      const m = makeInstanced(GeoLib.unitBox, mat, list.length, x0 + CHUNK / 2, 20, z0 + CHUNK / 2, 260);
      const fl = new Float32Array(list.length), va = new Float32Array(list.length * 2);
      list.forEach((b, k) => { setInst(m, k, b.x, b.base - 0.5, b.z, b.w, b.h + 0.5, b.d); m.setColorAt(k, _col.setHex(b.col)); fl[k] = b.blind ? 3 : style === 1 || style === 2 ? 1 : 0; if (b.style === undefined) b.style = style; const F = Arch.facade(b); va[k * 2] = F.pack; va[k * 2 + 1] = F.seed; });
      m.geometry.setAttribute('aShop', new THREE.InstancedBufferAttribute(fl, 1)); m.geometry.setAttribute('aVar', new THREE.InstancedBufferAttribute(va, 2));
      m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; fitInstanced(m); m.castShadow = true; m.receiveShadow = true; ch.group.add(m);
    };
    instB(houses, M.bld[3], 3);
    instB(shops.filter(b => b.style === 1), M.bld[1], 1); instB(shops.filter(b => b.style === 2), M.bld[2], 2);
    instB(sheds, M.bld[4], 4);
    CB._inst(ch, GeoLib.gable, M.roofInst, roofs, { shadow: true });
    CB._inst(ch, GeoLib.hip, M.roofInst, hips, { shadow: true });
    CB._inst(ch, GeoLib.unitBox, M.instColor, sills, { shadow: false });
    { const gq = SQ.build(); if (gq) CB._mesh(ch, gq, M.promenade, false, true); }
    yield 'r6';

    // ===== 5) rochers, sous-bois, troncs couchés, roseaux =====
    if (full) {
      const rocks = [], dens = Flora.q ? Flora.q.density : 1;
      for (let k = 0; k < 26; k++) {
        const x = x0 + R() * CHUNK, z = z0 + R() * CHUNK, h = H(x, z);
        if (h < WATER + 1 || h >= 70) continue;   // au-dessus de 70 m : rochers de montagne (déjà placés)
        const F = fbm(x / 600, z / 600, 3, 51), sl = Math.hypot(H(x + 3, z) - H(x - 3, z), H(x, z + 3) - H(x, z - 3)) / 6;
        const p = 0.12 + (F > 0.05 ? 0.35 : 0) + Math.min(0.5, sl * 2);
        if (R() > p || !this.clearOfRoads(x, z, 3) || inItem(x, z, 2) || World.fieldAt(x, z, h, sl) >= 0) continue;
        const s = 0.5 + R() * R() * 2.2;
        this.count('rocks'); rocks.push([x, h - s * 0.35, z, s, s * (0.5 + R() * 0.4), s * (0.8 + R() * 0.6), R() * 6, (0x6a6a66 + Math.floor(R() * 3) * 0x080808)]);
        if (s > 0.9) CB.col(ch, x - s * 0.7, z - s * 0.7, x + s * 0.7, z + s * 0.7, h - 2, h + s * 0.5, 'tree');
      }
      CB._inst(ch, GeoLib.rock, M.rock, rocks, { shadow: true, cy: 30, r: 260 });
      // sous-bois et troncs en forêt
      for (let k = 0; k < Math.round(30 * dens); k++) {
        const x = x0 + R() * CHUNK, z = z0 + R() * CHUNK;
        if (fbm(x / 600, z / 600, 3, 51) < 0.1) continue;
        const h = H(x, z); if (h < WATER + 1.2 || h > 150 || !this.clearOfRoads(x, z, 3)) continue;
        if (R() < 0.8) trees.push({ x, z, y: h - 0.1, s: 0.5 + R() * 0.5, kind: 'bush', use: 'nature', over: 0.6 });
        else { const ry = R() * 6.28, len = 3 + R() * 4; W2.cylX(x, h + 0.2, z, 0.22 + R() * 0.12, len, ry, 7, col(0x4a3a2a), col(0x9a7a52)); }
      }
      yield 'r6b';
      // arbres isolés et bosquets dans les prés (bocage) : aucune grande étendue vide
      for (let ci = 0; ci < 4; ci++) for (let cj = 0; cj < 4; cj++) {
        const n = 1 + (hash2(ch.cx * 4 + ci, ch.cz * 4 + cj, 966) < 0.5 ? 1 : 0);
        for (let q = 0; q < n; q++) {
          const x = x0 + ci * 60 + 6 + R() * 48, z = z0 + cj * 60 + 6 + R() * 48, h = H(x, z);
          if (z > World.coastZ(x) - 110) continue;
          if (h < WATER + 1.2 || h > 150 || !this.clearOfRoads(x, z, 4) || inItem(x, z, 2)) continue;
          if (fbm(x / 600, z / 600, 3, 51) > 0.05) continue;   // forêt : déjà dense
          const fld = vnoise(x / 170, z / 170, 77) > 0.22 && h < 70;   // dans un champ : pas d'arbre au milieu, seulement en lisière
          if (fld && R() < 0.85) continue;
          const kind = R() < 0.4 ? 'bush' : (h > 60 ? 'con' : 'dec');
          trees.push({ x, z, y: h - 0.15, s: 0.7 + R() * 0.5, kind, use: 'nature', over: 0.5 });
          if (kind === 'bush') for (let b2 = 0; b2 < 2; b2++) trees.push({ x: x + (R() - 0.5) * 4, z: z + (R() - 0.5) * 4, y: h - 0.15, s: 0.5 + R() * 0.4, kind: 'bush', use: 'nature', over: 0.5 });
        }
      }
      // roseaux sur les berges (seulement si le secteur touche l'eau)
      let wet = false; for (let a = 0; a <= 8 && !wet; a++) for (let b2 = 0; b2 <= 8 && !wet; b2++) if (H(x0 + a * 30, z0 + b2 * 30) < WATER + 2) wet = true;
      if (wet) yield 'reeds';
      if (wet) for (let gx = Math.ceil(x0 / 7) * 7; gx < x1; gx += 7) { if (Math.round(gx / 7) % 6 === 0) yield 'reeds'; for (let gz = Math.ceil(z0 / 7) * 7; gz < z1; gz += 7) {
        const x = gx + (hash2(gx, gz, 961) - 0.5) * 5, z = gz + (hash2(gz, gx, 962) - 0.5) * 5, h = H(x, z);
        if (h < WATER - 0.45 || h > WATER + 0.5 || this.laneDist(x, z) < 2 || World.roadEdgeDist(x, z) < 2 || z > World.coastZ(x) - 160) continue;
        if (Math.max(H(x + 6, z), H(x - 6, z), H(x, z + 6), H(x, z - 6)) < WATER + 0.3) continue;   // seulement près de la rive
        for (let q = 0; q < 9; q++) { const a = hash2(x * 7 + q, z, 963) * 6.28, r = 0.2 + q * 0.09, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, rh = 1.2 + hash2(px, pz, 964) * 1.1; W2.beam(px, Math.max(h, WATER - 0.1), pz, px + Math.cos(a) * 0.3, WATER + rh, pz + Math.sin(a) * 0.3, 0.07, col(q & 1 ? 0x7a8a4a : 0x5a6e3a)); }
      } }
    }
    // ===== maillages =====
    yield 'm0';
    W.dezfight(); yield 'dz1';   // anti-scintillement découpé en tranches (gros villages)
    const g1 = W.build(); if (g1) CB._mesh(ch, g1, M.arch, true);
    yield 'm1';
    W2.dezfight(); yield 'dz2'; WS.dezfight(); yield 'dz3';
    const g1b = W2.build(); if (g1b) CB._mesh(ch, g1b, M.arch, true);
    const g1c = WS.build(); if (g1c) CB._mesh(ch, g1c, M.archStone, true);
    if (WH.P.length) { WH.dezfight(); const gh = WH.build(); if (gh) CB._mesh(ch, gh, M.hedgeV, true); }
    Foliage.flush(ch, CB, lod);   // v30 : touffes de feuilles
    yield 'm2';
    const g2 = PW.build(); if (g2) CB._mesh(ch, g2, M.lane, false, true);
    const g3 = GW.build(); if (g3) CB._mesh(ch, g3, M.gravel, false, true);
    const g4 = SW.build(); if (g4) CB._mesh(ch, g4, M.ruralSign, false, true);
    const g5 = BW.build(); if (g5) CB._mesh(ch, g5, M.ruralBoard, false, true);
    if (full) CB.flushDoors(ch);
    yield 'r7';
  },
  /* éléments propres au bourg : place, maisons de bourg mitoyennes, mairie, garage */
  villagePart(it, Rr, base, o) {
    const { W, SQ, BW, houses, shops, sheds, roofs, trees, CB, ch, full, H, col } = o;
    const cWhite = col(0xeeeae2), cGrey = col(0x7c7f84), cStone = col(0xcfc4ae), cStoneD = col(0xa89c84), cDark = col(0x2a2e34), cIron = col(0x2c2e30);
    const face = it.front === undefined ? 0 : it.front, nx = [1, -1, 0, 0][face], nz = [0, 0, 1, -1][face];
    const ry = [Math.PI / 2, -Math.PI / 2, 0, Math.PI][face], along = face >= 2;
    const gable = (b, rh, c) => { if (b.w >= b.d) roofs.push([b.x, b.base + b.h + 0.15, b.z, b.w + 0.5, rh, b.d + 0.8, 0, c]); else roofs.push([b.x, b.base + b.h + 0.15, b.z, b.d + 0.5, rh, b.w + 0.8, Math.PI / 2, c]); };
    if (it.kind === 'square') {
      const gx0 = Math.ceil(it.minX / 6) * 6, gx1 = Math.floor(it.maxX / 6) * 6, gz0 = Math.ceil(it.minZ / 6) * 6, gz1 = Math.floor(it.maxZ / 6) * 6;
      if (gx1 > gx0 && gz1 > gz0) SQ.grid(gx0, gz0, gx1, gz1, 6, H, 0.07, 4);
      const cx = (gx0 + gx1) / 2, cz = (gz0 + gz1) / 2, y = H(cx, cz) + 0.07;
      // fontaine : bassin octogonal (pierre), colonne, vasque
      for (let k = 0; k < 8; k++) { const a0 = k / 8 * Math.PI * 2, a1 = (k + 1) / 8 * Math.PI * 2, r = 2.6; W.beam(cx + Math.cos(a0) * r, y + 0.35, cz + Math.sin(a0) * r, cx + Math.cos(a1) * r, y + 0.35, cz + Math.sin(a1) * r, 0.4, cStone); }
      W.box(cx - 2.3, y - 0.1, cz - 2.3, cx + 2.3, y + 0.3, cz + 2.3, col(0x3f7f8f));
      W.box(cx - 0.3, y, cz - 0.3, cx + 0.3, y + 1.9, cz + 0.3, cStoneD);
      W.box(cx - 0.9, y + 1.9, cz - 0.9, cx + 0.9, y + 2.15, cz + 0.9, cStone);
      W.box(cx - 0.12, y + 2.15, cz - 0.12, cx + 0.12, y + 2.7, cz + 0.12, cStoneD);
      CB.col(ch, cx - 2.8, cz - 2.8, cx + 2.8, cz + 2.8, y - 1, y + 0.6, 'wall');
      // monument : socle, stèle, obélisque
      const mx = cx + (gx1 - gx0) * 0.3, mz = cz - (gz1 - gz0) * 0.3, my = H(mx, mz) + 0.07;
      W.box(mx - 1.4, my - 0.2, mz - 1.4, mx + 1.4, my + 0.3, mz + 1.4, cStoneD);
      W.box(mx - 0.8, my + 0.3, mz - 0.8, mx + 0.8, my + 2.4, mz + 0.8, cStone);
      W.box(mx - 0.5, my + 2.4, mz - 0.5, mx + 0.5, my + 3.6, mz + 0.5, cStone);
      W.pyramid(mx, my + 3.6, mz, 1.0, 0.8, cStoneD);
      CB.col(ch, mx - 1.4, mz - 1.4, mx + 1.4, mz + 1.4, my - 1, my + 4, 'wall');
      // bancs, lampadaires, tilleuls en alignement
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + Math.PI / 4, bx = cx + Math.cos(a) * 5, bz = cz + Math.sin(a) * 5, by = H(bx, bz) + 0.07;
        W.obox(bx, by + 0.42, bz, 1.7, 0.08, 0.45, a + Math.PI / 2, col(0x6a5238)); W.obox(bx, by, bz, 1.4, 0.42, 0.08, a + Math.PI / 2, cIron);
        const lx = cx + Math.cos(a) * 11, lz = cz + Math.sin(a) * 11, ly = H(lx, lz);
        W.box(lx - 0.07, ly, lz - 0.07, lx + 0.07, ly + 3.6, lz + 0.07, cIron); W.box(lx - 0.22, ly + 3.6, lz - 0.22, lx + 0.22, ly + 4.1, lz + 0.22, col(0xf2e6b8));
      }
      if (full) for (const [ux, uz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1]]) {
        if (Rr() < 0.2) continue;
        const tx = cx + ux * ((gx1 - gx0) / 2 - 2.5), tz = cz + uz * ((gz1 - gz0) / 2 - 2.5);
        trees.push({ x: tx, z: tz, y: H(tx, tz) - 0.1, s: 0.8 + Rr() * 0.25, kind: 'dec', use: 'nature', over: 0.4 });
      }
      ch.pois.push({ x: cx, z: cz, t: 'square' });
      return;
    }
    if (it.kind === 'townhouse' || it.kind === 'mairie') {
      const mairie = it.kind === 'mairie', shop = !mairie && it.shopK < 0.22;
      const h = mairie ? 10 : 6.5 + Math.floor(Rr() * 3) * 1.5;
      const b = { x: it.x, z: it.z, w: it.w, d: it.d, h, style: shop || mairie ? 1 : 3, col: mairie ? 0xe8dcc0 : pick(Rr, PAL.old.concat(PAL.house)), roof: 'gable', floors: mairie ? 3 : 2, id: 'rv' + it.seed, base, front: it.front };
      { const rm = Rr(); b.mat = mairie ? 'pierre' : shop ? (rm < 0.5 ? 'pierre' : 'enduit') : rm < 0.45 ? 'enduit' : rm < 0.65 ? 'crepi' : rm < 0.82 ? 'pierre' : rm < 0.92 ? 'brique' : 'moellons'; }
      const roofCol = mairie ? 0x4a4d52 : pick(Rr, PAL.roof);
      (b.style === 1 ? shops : houses).push(b); this.count(shop ? 'shops' : 'houses');
      // faîtage parallèle à la rue (mitoyenneté)
      const rh = Math.min(b.w, b.d) * (mairie ? 0.3 : 0.42);
      if (along) roofs.push([b.x, base + h + 0.15, b.z, b.w + 0.25, rh, b.d + 0.8, 0, roofCol]); else roofs.push([b.x, base + h + 0.15, b.z, b.d + 0.25, rh, b.w + 0.8, Math.PI / 2, roofCol]);
      CB.col(ch, b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2, base - 2, base + h, 'bld', { b });
      if (!full) return;
      const fx = b.x + nx * (b.w / 2), fz = b.z + nz * (b.d / 2), fw = along ? b.w : b.d;
      // trottoir pavé entre la chaussée et la façade
      if (!mairie) { const re = it.L + it.sg * (it.rw / 2 + 0.1), fl = it.ax === 0 ? fx : fz, l0 = Math.min(re, fl), l1 = Math.max(re, fl), a0 = (it.ax === 0 ? b.z - b.d / 2 : b.x - b.w / 2) - 0.15, a1 = (it.ax === 0 ? b.z + b.d / 2 : b.x + b.w / 2) + 0.15;
        if (l1 - l0 > 0.5) { if (it.ax === 0) SQ.grid(l0, a0, l1, a1, 3, H, 0.1, 4); else SQ.grid(a0, l0, a1, l1, 3, H, 0.1, 4); } }
      // soubassement et bandeau d'étage
      W.ring(b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2, base - 0.4, base + 0.5, 0.05, 0.25, archCol(b.col, 0.7));
      W.ring(b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2, base + 3.1, base + 3.3, 0.06, 0.25, archCol(b.col, 0.85));
      if (mairie) {
        // perron, porte à double battant, drapeaux, horloge
        const sx = fx + nx * 1.2, sz = fz + nz * 1.2, sy = H(sx, sz);
        for (let k = 0; k < 3; k++) W.obox(fx + nx * (1.4 - k * 0.4), Math.min(sy, base) - 0.2, fz + nz * (1.4 - k * 0.4), 4.5 - k * 0.3, base - Math.min(sy, base) + 0.2 + (k + 1) * 0.15, 0.45, ry, cStone);
        W.obox(fx + nx * 0.03, base + 0.45, fz + nz * 0.03, 1.8, 2.8, 0.06, ry, col(0x3a2a1e));
        W.obox(fx + nx * 0.05, base + h - 2.2, fz + nz * 0.05, 1.3, 1.3, 0.06, ry, cWhite);
        for (const s of [-1, 1]) {
          const px = fx + nx * 0.4 + (along ? s * 1.6 : 0), pz = fz + nz * 0.4 + (along ? 0 : s * 1.6);
          W.beam(px, base + 3.4, pz, px + nx * 1.4, base + 4.2, pz + nz * 1.4, 0.05, cIron);
          W.obox(px + nx * 1.1 + (along ? s * 0.01 : 0), base + 3.0, pz + nz * 1.1, along ? 0.04 : 0.9, 0.6, along ? 0.9 : 0.04, 0, s < 0 ? col(0x2a4aa0) : col(0xc8231e));
        }
        ch.pois.push({ x: b.x, z: b.z, t: 'mairie' });
        return;
      }
      if (shop) {
        // vitrine, store banne coloré, enseigne, parfois terrasse
        const aw = pick(Rr, [col(0x1f4e3a), col(0x8a2f24), col(0x2a3f6a), col(0x7a5a1a)]);
        W.obox(fx + nx * 0.03, base + 0.5, fz + nz * 0.03, fw - 1.6, 2.1, 0.06, ry, cDark);
        W.beam(fx + nx * 0.02 + (along ? -fw / 2 + 0.6 : 0), base + 2.9, fz + nz * 0.02 + (along ? 0 : -fw / 2 + 0.6), fx + nx * 1.6 + (along ? -fw / 2 + 0.6 : 0), base + 2.5, fz + nz * 1.6 + (along ? 0 : -fw / 2 + 0.6), 0.04, cIron);
        { const c = Math.cos(0.42), s = Math.sin(0.42), ez = [nx * c, -s, nz * c], ex = along ? [1, 0, 0] : [0, 0, 1];
          const ey = [ez[1] * ex[2] - ez[2] * ex[1], ez[2] * ex[0] - ez[0] * ex[2], ez[0] * ex[1] - ez[1] * ex[0]];
          W.frameBox([fx + nx * 0.8 * c, base + 2.9 - 0.8 * s, fz + nz * 0.8 * c], ex, ey, ez, fw / 2 - 0.6, 0.03, 0.8, aw, true); }
        const sg = Rr(), sign = sg < 0.3 ? this.SIGN.cafe : sg < 0.55 ? this.SIGN.bakery : sg < 0.78 ? this.SIGN.grocery : this.SIGN.resto;
        BW.face(fx + nx * 0.05, base + 3.6, fz + nz * 0.05, Math.min(5.2, fw - 1), 1.1, ry, sign);
        if (sg < 0.3 || sg >= 0.78) for (let k = -1; k <= 1; k += 2) { const tx = fx + nx * 3 + (along ? k * 1.8 : 0), tz = fz + nz * 3 + (along ? 0 : k * 1.8), ty = H(tx, tz); if (!this.clearOfRoads(tx, tz, 0.6)) continue; W.box(tx - 0.35, ty + 0.72, tz - 0.35, tx + 0.35, ty + 0.76, tz + 0.35, cWhite); W.box(tx - 0.04, ty, tz - 0.04, tx + 0.04, ty + 0.72, tz + 0.04, cGrey); }
        ch.pois.push({ x: b.x, z: b.z, t: 'shop' });
      } else {
        // porte, perron et cheminée alignés sur la grille des fenêtres du shader ; jardinières sous les fenêtres de l'étage
        b.noGarage = true; Arch.building(W, null, b, null, o.sills);
        const F = Arch.facade(b), ncol = Math.max(1, Math.floor(fw / F.cellW)), cw = fw / ncol;
        const w0 = along ? b.x - b.w / 2 : b.z - b.d / 2, wy = base + 0.15 + (1 + 0.30) * F.floorH - 0.24;
        for (let k = 0; k < ncol; k++) {
          if (Rr() > 0.4) continue;
          const uc = w0 + (k + 0.5) * cw;
          W.obox(along ? uc : fx + nx * 0.16, wy, along ? fz + nz * 0.16 : uc, along ? Math.min(1.0, cw * 0.4) : 0.25, 0.22, along ? 0.25 : Math.min(1.0, cw * 0.4), 0, col(0x8a4a2a), col(0x4f8a40));
        }
      }
      return;
    }
    if (it.kind === 'garage') {
      const h = 5.5, b = { x: it.x, z: it.z, w: it.w, d: it.d, h, style: 4, col: pick(Rr, [0xd8d4cc, 0xc9c2b2, 0xe4e0d6]), roof: 'flat', base, id: 'rg' + it.seed, mat: Rr() < 0.7 ? 'bac_acier' : 'beton' };
      sheds.push(b); this.count('shops');
      CB.col(ch, b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2, base - 2, base + h, 'bld', { b });
      if (!full) return;
      W.ring(b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2, base + h - 0.1, base + h + 0.5, 0.05, 0.15, col(0xb8231e));
      const fx = b.x + nx * (b.w / 2), fz = b.z + nz * (b.d / 2), fw = along ? b.w : b.d;
      // deux portes sectionnelles, bureau vitré, enseigne
      for (const u of [-fw / 4, fw / 4 - 1.5]) W.obox(fx + nx * 0.04 + (along ? u : 0), base, fz + nz * 0.04 + (along ? 0 : u), 4.2, 3.6, 0.06, ry, col(0xb8bcc0));
      W.obox(fx + nx * 0.04 + (along ? fw / 2 - 1.6 : 0), base + 0.9, fz + nz * 0.04 + (along ? 0 : fw / 2 - 1.6), 2.2, 1.6, 0.06, ry, cDark);
      W.obox(fx + nx * 0.06, base + 4.1, fz + nz * 0.06, fw - 2, 0.9, 0.08, ry, col(0xc8231e));
      BW.face(fx + nx * 0.12, base + 4.55, fz + nz * 0.12, Math.min(6, fw - 2.4), 0.8, ry, this.SIGN.garage);
      // aire bétonnée devant, piles de pneus, voitures en attente
      const ax2 = it.ax, sg = it.sg, roadEdge = it.L + sg * (it.rw / 2), frontL = ax2 === 0 ? fx : fz;
      const la = sg > 0 ? Math.ceil((roadEdge + 0.3) / 6) * 6 : Math.floor((roadEdge - 0.3) / 6) * 6, lb = sg > 0 ? Math.ceil(frontL / 6) * 6 : Math.floor(frontL / 6) * 6;
      const a0 = Math.floor(((ax2 === 0 ? b.z : b.x) - fw / 2) / 6) * 6, a1 = Math.ceil(((ax2 === 0 ? b.z : b.x) + fw / 2) / 6) * 6;
      if ((lb - la) * sg > 0) { const l0 = Math.min(la, lb), l1 = Math.max(la, lb); if (ax2 === 0) SQ.grid(l0, a0, l1, a1, 6, H, 0.06, 4); else SQ.grid(a0, l0, a1, l1, 6, H, 0.06, 4); }
      for (let k = 0; k < 3; k++) { const tx = fx + nx * 1.2 + (along ? fw / 2 + 0.2 - k * 0.0 : 0), tz = fz + nz * 1.2 + (along ? 0 : fw / 2 + 0.2), ty = H(tx, tz); for (let q = 0; q < 3 + k; q++) { const px = tx + (along ? 0 : (k - 1) * 0.9), pz = tz + (along ? (k - 1) * 0.9 : 0), py = ty + q * 0.23; W.obox(px, py, pz, 0.66, 0.21, 0.66, 0, col(0x1c1c1c)); W.obox(px, py, pz, 0.66, 0.21, 0.66, Math.PI / 4, col(0x1c1c1c)); } }
      const mid = (roadEdge + frontL) / 2;
      for (let k = 0; k < 3; k++) if (Rr() < 0.75) { const u = (k - 1) * 3.2 + (ax2 === 0 ? b.z : b.x); this._park(CB, ch, Rr, ax2 === 0 ? mid : u, ax2 === 0 ? u : mid, ax2 === 0 ? Math.PI / 2 : 0); }
      ch.pois.push({ x: b.x, z: b.z, t: 'garage' });
    }
  },
  _wallCol(CB, ch, ax, az, bx2, bz, y0, y1) { CB.col(ch, Math.min(ax, bx2) - 0.25, Math.min(az, bz) - 0.25, Math.max(ax, bx2) + 0.25, Math.max(az, bz) + 0.25, y0, y1, 'wall'); },
  /* voiture garée (même enregistrement que celles de la ville : instanciation globale, peut être volée) */
  _park(CB, ch, R, x, z, yaw) {
    if (!ch.parked) ch.parked = [];
    const type = pickCarType(R, 'campagne'), color = pickPaint(R, type), dm = carDims(type);
    const along = Math.abs(Math.sin(yaw)) > 0.5, hw = along ? dm.L / 2 : dm.W / 2, hd = along ? dm.W / 2 : dm.L / 2;
    for (const o of ch.parked) if (Math.abs(o.x - x) < hw + o.hw && Math.abs(o.z - z) < hd + o.hd) return;
    { const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; if (h - Math.floor(h) > 0.38) return; }   // v35-v36 : moitié moins de voitures garées dans les villages et la campagne
    for (const c of ch.colliders) if (c.type === 'bld' && x + hw > c.minX && x - hw < c.maxX && z + hd > c.minZ && z - hd < c.maxZ) return;
    if (!this.clearOfRoads(x, z, Math.max(hw, hd) * 0.5)) return;
    const y = Math.max(World.terrainFlat(x - hw * 0.7, z - hd * 0.7), World.terrainFlat(x + hw * 0.7, z + hd * 0.7), World.terrainFlat(x, z));
    const rec = { type, x, y, z, yaw, color, hw, hd, dead: false };
    ch.parked.push(rec); this.count('parked');
    CB.col(ch, x - hw, z - hd, x + hw, z + hd, y, y + (dm.H || 1.5), 'parked', { carType: type, color, x, z, yaw, rec, ch });
  },
  /* vache (silhouette originale en volumes simples) ; broute = tête basse */
  cow(W, x, y, z, ry, hex, graze) {
    const c = archCol(hex, 1), dk = archCol(hex, 0.7), pk = archCol(0xd8a0a0, 1), hn = archCol(0xe8e0d0, 1), co = Math.cos(ry), si = Math.sin(ry);
    const P = (u, v) => [x + u * co + v * si, z - u * si + v * co];
    let p = P(0, 0); W.obox(p[0], y + 0.68, p[1], 0.7, 0.7, 1.6, ry, c);
    p = P(0, 0.62); W.obox(p[0], y + 0.66, p[1], 0.66, 0.66, 0.3, ry, dk);
    p = P(0, graze ? 1.0 : 1.02); W.obox(p[0], graze ? y + 0.3 : y + 1.08, p[1], 0.34, 0.36, 0.5, ry, c);
    p = P(0, graze ? 1.22 : 1.24); W.obox(p[0], graze ? y + 0.28 : y + 1.06, p[1], 0.3, 0.2, 0.12, ry, pk);
    for (const s of [-1, 1]) { p = P(s * 0.2, graze ? 0.95 : 0.98); W.obox(p[0], graze ? y + 0.64 : y + 1.42, p[1], 0.05, 0.12, 0.05, ry, hn); }
    for (const [u, v] of [[-0.24, 0.6], [0.24, 0.6], [-0.24, -0.6], [0.24, -0.6]]) { p = P(u, v); W.obox(p[0], y, p[1], 0.14, 0.72, 0.14, ry, dk); }
    p = P(0, -0.3); W.obox(p[0], y + 0.52, p[1], 0.22, 0.16, 0.26, ry, pk);
    p = P(0, -0.84); W.obox(p[0], y + 0.6, p[1], 0.05, 0.75, 0.05, ry, dk);
  },
  sheep(W, x, y, z, ry, graze) {
    const wool = archCol(0xe6e2d6, 0.92 + (hash2(x, z, 971) * 0.12)), blk = archCol(0x24201c, 1), co = Math.cos(ry), si = Math.sin(ry);
    const P = (u, v) => [x + u * co + v * si, z - u * si + v * co];
    let p = P(0, 0); W.obox(p[0], y + 0.38, p[1], 0.55, 0.48, 0.85, ry, wool);
    p = P(0, 0.55); W.obox(p[0], graze ? y + 0.18 : y + 0.62, p[1], 0.2, 0.24, 0.32, ry, blk);
    for (const [u, v] of [[-0.16, 0.3], [0.16, 0.3], [-0.16, -0.3], [0.16, -0.3]]) { p = P(u, v); W.obox(p[0], y, p[1], 0.07, 0.4, 0.07, ry, blk); }
  },
  /* chapelle de hameau : nef en pierre, clocher à flèche, baies sombres, parvis */
  church(W, it, base, CB, ch, roofs) {
    const stone = archCol(0xcfc4ae, 1), stoneD = archCol(0xa89c84, 1), slate = 0x4a4d52, win = archCol(0x2a2e34, 1);
    const along = it.w < it.d;   // nef selon z si plus profonde que large
    const x0 = it.x - it.w / 2, x1 = it.x + it.w / 2, z0 = it.z - it.d / 2, z1 = it.z + it.d / 2, h = 8;
    W.box(x0, base - 0.6, z0, x1, base + h, z1, stone);
    W.ring(x0, z0, x1, z1, base - 0.6, base + 0.7, 0.08, 0.3, stoneD);
    // contreforts et baies
    const n = 4;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      if (along) { const zz = lerp(z0 + 3, z1 - 1, t); for (const [xx, s] of [[x0, -1], [x1, 1]]) { W.box(xx + (s < 0 ? -0.5 : 0), base, zz - 1.4, xx + (s < 0 ? 0 : 0.5), base + 5, zz - 1.0, stoneD); W.box(xx + (s < 0 ? -0.04 : 0), base + 2.5, zz - 0.4, xx + (s < 0 ? 0 : 0.04), base + 6, zz + 0.4, win); } }
      else { const xx = lerp(x0 + 3, x1 - 1, t); for (const [zz, s] of [[z0, -1], [z1, 1]]) { W.box(xx - 1.4, base, zz + (s < 0 ? -0.5 : 0), xx - 1.0, base + 5, zz + (s < 0 ? 0 : 0.5), stoneD); W.box(xx - 0.4, base + 2.5, zz + (s < 0 ? -0.04 : 0), xx + 0.4, base + 6, zz + (s < 0 ? 0 : 0.04), win); } }
    }
    // pignons : grande baie, oculus et contreforts d'angle
    for (const e of [-1, 1]) {
      if (along) { const zz = e < 0 ? z0 : z1, o = e * 0.04; W.box(it.x - 0.7, base + 2.2, Math.min(zz, zz + o), it.x + 0.7, base + 6.4, Math.max(zz, zz + o), win); W.box(it.x - 0.5, base + h + 1.2, Math.min(zz, zz + o), it.x + 0.5, base + h + 2.2, Math.max(zz, zz + o), win); for (const xx of [x0, x1]) W.box(xx - 0.35, base, zz - 0.35, xx + 0.35, base + 5.5, zz + 0.35, stoneD); }
      else { const xx = e < 0 ? x0 : x1, o = e * 0.04; W.box(Math.min(xx, xx + o), base + 2.2, it.z - 0.7, Math.max(xx, xx + o), base + 6.4, it.z + 0.7, win); W.box(Math.min(xx, xx + o), base + h + 1.2, it.z - 0.5, Math.max(xx, xx + o), base + h + 2.2, it.z + 0.5, win); for (const zz of [z0, z1]) W.box(xx - 0.35, base, zz - 0.35, xx + 0.35, base + 5.5, zz + 0.35, stoneD); }
    }
    // pignon maçonné (triangle sous le toit)
    for (const e of [-1, 1]) {
      const rhh = Math.min(it.w, it.d) * 0.5;
      if (along) { const zz = e < 0 ? z0 + 0.05 : z1 - 0.05; W._t([x0, base + h, zz], [x1, base + h, zz], [it.x, base + h + rhh, zz], stone); W._t([x1, base + h, zz], [x0, base + h, zz], [it.x, base + h + rhh, zz], stone); }
      else { const xx = e < 0 ? x0 + 0.05 : x1 - 0.05; W._t([xx, base + h, z0], [xx, base + h, z1], [xx, base + h + rhh, it.z], stone); W._t([xx, base + h, z1], [xx, base + h, z0], [xx, base + h + rhh, it.z], stone); }
    }
    const rh = Math.min(it.w, it.d) * 0.5;
    if (it.w >= it.d) roofs.push([it.x, base + h + 0.1, it.z, it.w + 0.6, rh, it.d + 0.6, 0, slate]); else roofs.push([it.x, base + h + 0.1, it.z, it.d + 0.6, rh, it.w + 0.6, Math.PI / 2, slate]);
    // clocher côté route
    const nx = [1, -1, 0, 0][it.front], nz = [0, 0, 1, -1][it.front];
    const tx = it.x + nx * (it.w / 2 - 2.2), tz = it.z + nz * (it.d / 2 - 2.2), tw = 4.4, th = 15;
    W.box(tx - tw / 2, base - 0.6, tz - tw / 2, tx + tw / 2, base + th, tz + tw / 2, stone);
    W.ring(tx - tw / 2, tz - tw / 2, tx + tw / 2, tz + tw / 2, base + th - 0.4, base + th, 0.12, 0.3, stoneD);
    for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const fx = tx + ux * tw / 2, fz = tz + uz * tw / 2; W.box(fx - (uz ? 0.5 : 0.04), base + th - 3.6, fz - (ux ? 0.5 : 0.04), fx + (uz ? 0.5 : 0.04), base + th - 1.2, fz + (ux ? 0.5 : 0.04), win); }
    W.pyramid(tx, base + th, tz, tw + 0.3, 7, archCol(slate, 1));
    W.box(tx - 0.04, base + th + 7, tz - 0.04, tx + 0.04, base + th + 8.4, tz + 0.04, archCol(0x3a3a3a, 1)); W.box(tx - 0.35, base + th + 7.8, tz - 0.04, tx + 0.35, base + th + 7.9, tz + 0.04, archCol(0x3a3a3a, 1));
    // porte
    const dx = tx + nx * (tw / 2), dz = tz + nz * (tw / 2);
    W.box(dx - (nz ? 0.8 : 0.05), base, dz - (nx ? 0.8 : 0.05), dx + (nz ? 0.8 : 0.05), base + 2.8, dz + (nx ? 0.8 : 0.05), archCol(0x4a3020, 1));
    CB.col(ch, x0, z0, x1, z1, base - 2, base + h, 'bld', { b: { x: it.x, z: it.z, w: it.w, d: it.d, h, base } });
    CB.col(ch, tx - tw / 2, tz - tw / 2, tx + tw / 2, tz + tw / 2, base - 2, base + th, 'bld', { b: { x: tx, z: tz, w: tw, d: tw, h: th, base } });
    ch.pois.push({ x: it.x, z: it.z, t: 'church' });
  },
};

/* ===================== Jardins détaillés (maisons de ville et de campagne) =====================
   Devant : massifs fleuris le long de la façade, poubelles près de la rue.
   Derrière : terrasse dallée avec salon de jardin et parasol, potager en rangs, et selon les maisons
   balançoire, trampoline, étendoir à linge, vasque pour oiseaux, petite serre. Tout est déterministe. */
const Garden = {
  bounds(W, b, base, face, rect, opts, ob, F, col, nx, nz, tx, tz, hd) {
    const hs = (k) => hash2(Math.round(b.x * 3) + k * 71, Math.round(b.z * 3), 5100 + k);
    const fd = (face === 0 ? rect[2] - b.x : face === 1 ? b.x - rect[0] : face === 2 ? rect[3] - b.z : b.z - rect[1]) - hd;
    if (fd < 3) return;
    const U = (x, z) => face < 2 ? (z - b.z) / tz : (x - b.x) / tx;
    let ua = U(rect[0], rect[1]), ub = U(rect[2], rect[3]); if (ua > ub) [ua, ub] = [ub, ua]; ua += 0.35; ub -= 0.35;
    const vF = fd - 0.3, kind = Math.floor(hs(1) * 4), du = opts.doorU || 0;
    const gaps = [[du - 0.6, du + 0.6, 'gate']];
    for (const r of opts.drives || []) { let a = U(r[0], r[1]), c = U(r[2], r[3]); if (a > c) [a, c] = [c, a]; gaps.push([a - 0.2, c + 0.2, 'drive']); }
    for (const pc of opts.cars || []) { const u = U(pc.x, pc.z); if (!gaps.some(g => g[2] === 'drive' && u > g[0] - 1 && u < g[1] + 1)) gaps.push([u - 1.5, u + 1.5, 'drive']); }
    gaps.sort((g1, g2) => g1[0] - g2[0]);
    const wallC = archCol(b.col, 0.95), cap = col(0xd8d2c6), metal = col([0x2a2c2e, 0x2e4a38, 0xe8e6e0, 0x3a3f48][Math.floor(hs(2) * 4)]);
    const wood = col([0x8a6a48, 0x6a5038, 0x9a8a72][Math.floor(hs(3) * 3)]), green = col(0x2e5a3a), white = col(0xf0eeea);
    const segs = []; let u = ua;
    for (const g of gaps) { if (g[1] < ua || g[0] > ub) continue; if (g[0] > u + 0.3) segs.push([u, g[0]]); u = Math.max(u, g[1]); }
    if (ub > u + 0.3) segs.push([u, ub]);
    const cols = opts.cols, Pt = (uu, v) => F(uu, v);
    const addCol = (u0, u1, h) => { const A = Pt(u0, vF - 0.15), C = Pt(u1, vF + 0.15); cols.push([Math.min(A[0], C[0]), Math.min(A[1], C[1]), Math.max(A[0], C[0]), Math.max(A[1], C[1]), base + h]); };
    const pillar = (uu, h) => { const p = Pt(uu, vF); ob(p, base, 0.36, h, 0.36, wallC); ob(p, base + h, 0.44, 0.07, 0.44, cap); };
    const fence = (u0, u1, along, vv, hgt) => {   // un tronçon de clôture entre u0 et u1, à la profondeur vv
      const L = u1 - u0, um = (u0 + u1) / 2, pm = along ? Pt(um, vv) : null;
      if (kind === 0) {   // muret enduit + couvertine + barreaudage métallique
        ob(pm, base, L, 0.55, 0.22, wallC); ob(pm, base + 0.55, L + 0.04, 0.05, 0.28, cap);
        ob(pm, base + 1.3, L, 0.04, 0.04, metal); const n = Math.floor(L / 0.13);
        for (let k = 1; k < n; k++) ob(Pt(u0 + k * L / n, vv), base + 0.6, 0.025, 0.72, 0.025, metal);
      } else if (kind === 1) {   // muret + lames de bois horizontales
        ob(pm, base, L, 0.5, 0.22, wallC); ob(pm, base + 0.5, L + 0.04, 0.05, 0.28, cap);
        for (let k = 0; k < 6; k++) ob(pm, base + 0.6 + k * 0.155, L, 0.12, 0.035, wood);
        for (let x = u0; x <= u1 + 0.01; x += Math.max(1.8, L / Math.ceil(L / 2.2))) ob(Pt(Math.min(x, u1 - 0.04), vv), base + 0.55, 0.08, 1.0, 0.08, col(0x3a3c3e));
      } else if (kind === 2) {   // clôture à piquets blancs
        ob(pm, base + 0.25, L, 0.06, 0.03, white); ob(pm, base + 0.75, L, 0.06, 0.03, white);
        const n = Math.floor(L / 0.14); for (let k = 0; k <= n; k++) ob(Pt(u0 + k * L / n, vv + 0.03), base, 0.075, 1.0, 0.022, white);
      } else {   // grillage rigide vert sur poteaux, bordure béton
        ob(pm, base, L, 0.2, 0.08, col(0xb8b2a6));
        const n = Math.max(1, Math.round(L / 2.5));
        for (let k = 0; k <= n; k++) ob(Pt(u0 + k * L / n, vv), base, 0.06, 1.25, 0.04, green);
        for (const yy of [0.25, 0.55, 0.85, 1.15]) ob(pm, base + yy, L, 0.025, 0.02, green);
        const m = Math.floor(L / 0.2); for (let k = 1; k < m; k++) ob(Pt(u0 + k * L / m, vv), base + 0.2, 0.012, 1.0, 0.012, green);
      }
    };
    const H = kind === 2 ? 1.05 : 1.35;
    for (const [u0, u1] of segs) { fence(u0, u1, true, vF, H); addCol(u0, u1, H); }
    // piliers et portillon ; allée de dalles jusqu'à la porte
    for (const g of gaps) {
      if (g[1] < ua || g[0] > ub) continue;
      if (kind !== 2) { pillar(Math.max(ua, g[0]) - 0.18, kind === 3 ? 1.3 : 1.45); pillar(Math.min(ub, g[1]) + 0.18, kind === 3 ? 1.3 : 1.45); }
      if (g[2] === 'gate') {
        const gp = Pt(du, vF), gh = kind === 2 ? 1.0 : 1.25, gc = kind === 1 ? wood : kind === 2 ? white : kind === 3 ? green : metal;
        ob(gp, base + 0.08, 1.1, 0.05, 0.04, gc); ob(gp, base + gh - 0.05, 1.1, 0.05, 0.04, gc);
        for (let k = 0; k <= 8; k++) ob(Pt(du - 0.53 + k * 0.1325, vF), base + 0.08, 0.03, gh - 0.1, 0.03, gc);
        addCol(du - 0.6, du + 0.6, gh);
        const pc = col(hs(4) < 0.5 ? 0xb8b0a2 : 0x9a9488);
        for (let v = 1.9; v < vF - 0.3; v += 0.62) ob(Pt(du, v), base - 0.03, 1.0, 0.105, 0.5, pc);
      }
    }
    // clôture côté voisin (la haie est de l'autre côté)
    let sideU = face < 2 ? (rect[3] - b.z) / tz : (rect[2] - b.x) / tx; sideU -= 0.35 * Math.sign(sideU); const sv0 = 0.6, sv1 = vF;
    if (sv1 - sv0 > 2 && kind !== 2) {
      const wgt = col(kind === 1 ? 0x7a5a3c : 0x2e5a3a);
      const n = Math.max(1, Math.round((sv1 - sv0) / 2.5));
      for (let k = 0; k <= n; k++) ob(Pt(sideU, sv0 + k * (sv1 - sv0) / n), base, 0.06, 1.2, 0.06, wgt, Math.PI / 2);
      const mid = Pt(sideU, (sv0 + sv1) / 2);
      for (const yy of [0.3, 0.7, 1.1]) ob(mid, base + yy, sv1 - sv0, 0.03, 0.025, wgt, Math.PI / 2);
      const A = Pt(sideU - 0.1, sv0), C = Pt(sideU + 0.1, sv1); cols.push([Math.min(A[0], C[0]), Math.min(A[1], C[1]), Math.max(A[0], C[0]), Math.max(A[1], C[1]), base + 1.2]);
    }
  },
  yard(W, trees, b, base, face, rect, H, q, rural, opts) {
    if (q && q.archLite) return;
    const R = rng(Math.round(b.x * 13.7) * 7 + Math.round(b.z * 11.3));
    const col = (h, k = 1) => archCol(h, k);
    const nx = [1, -1, 0, 0][face], nz = [0, 0, 1, -1][face], tx = -nz, tz = nx;
    const hd = (face < 2 ? b.w : b.d) / 2, hw = (face < 2 ? b.d : b.w) / 2;
    // profondeur disponible derrière la maison et largeur du terrain
    const back = rect ? (face === 0 ? b.x - rect[0] : face === 1 ? rect[2] - b.x : face === 2 ? b.z - rect[1] : rect[3] - b.z) - hd : 6;
    const side = rect ? (face < 2 ? Math.min(b.z - rect[1], rect[3] - b.z) : Math.min(b.x - rect[0], rect[2] - b.x)) : hw + 4;
    const P = (u, v) => [b.x + tx * u - nx * (hd + v), b.z + tz * u - nz * (hd + v)];   // v > 0 : derrière la maison
    const F = (u, v) => [b.x + tx * u + nx * (hd + v), b.z + tz * u + nz * (hd + v)];   // v > 0 : devant
    const Y = (p) => H ? H(p[0], p[1]) : base;
    const ry = Math.atan2(nx, nz);
    const ob = (p, y, w, h, d, c, rot = 0, top) => W.obox(p[0], y, p[1], w, h, d, ry + rot, c, top);
    const disc = (p, y, r, h, c) => { const a = 1.85 * r; W.obox(p[0], y, p[1], a, h, a, 0, c); W.obox(p[0], y, p[1], a, h, a, Math.PI / 4, c); };   // octogone plat
    // --- massifs devant la façade (on laisse libre le milieu, où se trouve souvent la porte)
    const flowers = [0xd8344a, 0xf2c23a, 0xf2f0ea, 0xb050c0, 0xf08a3a, 0x5a7ad8];
    for (const sgn of [-1, 1]) {
      const dU = opts && opts.doorU !== undefined ? opts.doorU : 0;   // v35 : pas de massif sur l'allée qui mène à la porte
      const u0 = sgn * (dU * sgn > 1.0 ? Math.abs(dU) + 0.85 : 1.6), u1 = sgn * (hw - 0.4); if (Math.abs(u1) - Math.abs(u0) < 1.2) continue;
      const um = (u0 + u1) / 2, len = Math.abs(u1 - u0), pc = F(um, 0.5), y = Y(pc);
      ob(pc, y - 0.05, len, 0.12, 0.8, col(0x4a3426));                                            // terre
      ob(F(um, 0.95), y - 0.05, len + 0.1, 0.16, 0.08, col(0xb8b0a0));                              // bordure
      const n = Math.floor(len / 0.32);
      for (let k = 0; k < n; k++) {
        const u = Math.min(u0, u1) + (k + 0.5) * len / n, v = 0.25 + R() * 0.5, p = F(u, v), yy = Y(p);
        ob(p, yy + 0.05, 0.22, 0.18 + R() * 0.15, 0.22, col(0x3f6a2e, 0.85 + R() * 0.3));         // feuillage
        if (R() < 0.75) { const fc = col(flowers[Math.floor(R() * flowers.length)]); for (let q2 = 0; q2 < 3; q2++) ob(F(u + (R() - 0.5) * 0.2, v + (R() - 0.5) * 0.2), yy + 0.28 + R() * 0.1, 0.07, 0.06, 0.07, fc); }
      }
      if (R() < 0.6) trees.push({ x: F(u1, 0.5)[0], z: F(u1, 0.5)[1], y: y - 0.05, s: 0.35 + R() * 0.15, kind: 'bush', use: 'garden', over: 0 });
    }
    // --- v35 : limite sur rue (muret + grille, palissade, clôture blanche ou grillage rigide), portillon, allée jusqu'à la porte,
    // clôture côté voisin ; passages laissés libres pour l'allée du garage et la voiture garée devant
    if (!rural && rect && opts) this.bounds(W, b, base, face, rect, opts, ob, F, col, nx, nz, tx, tz, hd);
    // --- poubelles près de la rue
    if (side > hw + 1.2 && R() < 0.8) for (let k = 0; k < 2; k++) {
      const p = F(hw + 0.6 + k * 0.7, 1.0), y = Y(p), c = k ? col(0xd8b020) : col(0x2f5a34);
      ob(p, y, 0.58, 0.95, 0.72, c, 0, col(0x222222));
    }
    if (back < 4.5) return;
    // --- terrasse dallée, salon de jardin, parasol
    const tp = P(0, 1.8), ty = Y(tp);
    ob(tp, ty - 0.08, Math.min(hw * 2 - 1, 5), 0.14, 3.2, col(0xb9b2a6), 0, col(0xc6bfb2));
    if (R() < 0.7) {
      const tc = P((R() - 0.5) * 1.5, 1.9), tcy = Y(tc) + 0.06, wood = R() < 0.5;
      const tcol = wood ? col(0x8a6440) : col(0xe8e6e0);
      ob(tc, tcy + 0.72, 1.2, 0.04, 0.8, tcol);
      for (const [a, c] of [[-0.5, -0.32], [0.5, -0.32], [-0.5, 0.32], [0.5, 0.32]]) ob([tc[0] + tx * a + nx * c, tc[1] + tz * a + nz * c], tcy, 0.05, 0.72, 0.05, tcol);
      for (const [a, c] of [[-0.35, -0.75], [0.35, -0.75], [-0.35, 0.75], [0.35, 0.75]]) {
        const cp = [tc[0] + tx * a - nx * c, tc[1] + tz * a - nz * c], s = c > 0 ? 1 : -1;
        ob(cp, tcy + 0.42, 0.44, 0.05, 0.42, tcol); ob([cp[0] - nx * s * 0.2, cp[1] - nz * s * 0.2], tcy + 0.42, 0.44, 0.45, 0.04, tcol);
        for (const e of [-0.18, 0.18]) ob([cp[0] + tx * e, cp[1] + tz * e], tcy, 0.03, 0.42, 0.03, tcol);
      }
      if (R() < 0.75) { const pc = col([0xe8e2d0, 0xc8402a, 0x2a5a8a, 0x3a6a3a][Math.floor(R() * 4)]); ob(tc, tcy, 0.04, 2.3, 0.04, col(0xdddddd)); W.pyramid(tc[0], tcy + 2.05, tc[1], 2.4, 0.45, pc); }
    }
    // --- potager en rangs
    if (!rural && back > 7 && R() < 0.45) {
      const g = P(-(hw - 1.8) * (R() < 0.5 ? 1 : -1), 5.2), gy = Y(g);
      ob(g, gy - 0.06, 3.2, 0.14, 2.6, col(0x4a3426));
      for (let k = 0; k < 5; k++) for (let q2 = 0; q2 < 6; q2++) { const p = [g[0] + tx * (-1.35 + q2 * 0.54) - nx * (-1.0 + k * 0.5), g[1] + tz * (-1.35 + q2 * 0.54) - nz * (-1.0 + k * 0.5)]; ob(p, gy + 0.05, 0.3, 0.12 + R() * 0.18, 0.3, col(k % 2 ? 0x4f8a3a : 0x6a9a3e, 0.85 + R() * 0.25)); }
    }
    // --- jeux, étendoir, vasque, serre
    const pick2 = R();
    if (!rural && back > 7 && pick2 < 0.18) {                                   // balançoire
      const s0 = P(hw - 1.5, 6.5), sy = Y(s0), c = col(0x6a4a2e);
      for (const e of [-1, 1]) { ob([s0[0] + tx * e * 1.1 + nx * 0.6, s0[1] + tz * e * 1.1 + nz * 0.6], sy, 0.09, 2.3, 0.09, c, 0); ob([s0[0] + tx * e * 1.1 - nx * 0.6, s0[1] + tz * e * 1.1 - nz * 0.6], sy, 0.09, 2.3, 0.09, c, 0); }
      ob(s0, sy + 2.25, 2.4, 0.1, 0.1, c); for (const e of [-0.25, 0.25]) ob([s0[0] + tx * e, s0[1] + tz * e], sy + 0.5, 0.02, 1.75, 0.02, col(0x333333)); ob(s0, sy + 0.45, 0.6, 0.05, 0.25, col(0xc8402a));
    } else if (!rural && back > 7 && pick2 < 0.3) {                             // trampoline
      const s0 = P(hw - 2.2, 6.2), sy = Y(s0);
      disc(s0, sy + 0.72, 1.6, 0.06, col(0x1a1a1a)); for (let k = 0; k < 6; k++) { const a = k * 1.047; ob([s0[0] + Math.cos(a) * 1.5, s0[1] + Math.sin(a) * 1.5], sy, 0.05, 0.75, 0.05, col(0x2a5a8a)); }
    }
    if (R() < 0.3 && back > 5.5) {                                    // étendoir à linge
      const a0 = P(-hw + 0.8, back - 1.2), a1 = P(Math.min(hw - 0.8, -hw + 4.5), back - 1.2), y0 = Y(a0);
      for (const p of [a0, a1]) ob(p, y0, 0.06, 1.8, 0.06, col(0x8a8a8a));
      W.beam(a0[0], y0 + 1.75, a0[1], a1[0], y0 + 1.75, a1[1], 0.015, col(0xdddddd));
      const cl = [0xf2f0ea, 0x2a4a8a, 0xc84a3a, 0x5a8a4a, 0xe8c040];
      for (let k = 0; k < 4; k++) { const t = 0.15 + k * 0.22, p = [lerp(a0[0], a1[0], t), lerp(a0[1], a1[1], t)]; W.obox(p[0], y0 + 1.05, p[1], 0.5 + R() * 0.3, 0.7, 0.02, Math.atan2(a1[0] - a0[0], a1[1] - a0[1]) + Math.PI / 2, col(cl[Math.floor(R() * cl.length)])); }
    }
    // arbustes et petits arbres le long des limites, cabane de jardin et pas japonais jusqu'à la terrasse
    if (!rural) {
      const wid = Math.max(hw + 1, side - 0.8);
      for (let k = 0; k < 4 + Math.floor(R() * 3); k++) {
        const u = (R() < 0.5 ? -1 : 1) * (wid - 0.6 - R() * 1.2), v = 3.8 + R() * Math.max(0.5, back - 4.6), p = P(u, v);
        trees.push({ x: p[0], z: p[1], y: Y(p) - 0.05, s: 0.4 + R() * 0.35, kind: R() < 0.7 ? 'bush' : 'dec', use: 'garden', over: 0 });
      }
      if (back > 8 && R() < 0.45) {
        const p = P(-(wid - 1.6) * (R() < 0.5 ? 1 : -1), back - 1.6), y = Y(p), wc = col([0x6a5238, 0x5a6a4a, 0x8a8a7a, 0x3a4a5a][Math.floor(R() * 4)]);
        ob(p, y, 2.4, 2.1, 2.0, wc); W.pyramid(p[0], y + 2.1, p[1], 2.7, 0.7, col(0x4a4d52));
        ob([p[0] + nx * 1.01, p[1] + nz * 1.01], y, 0.8, 1.8, 0.04, col(0x3a2a1e));
      }
      for (let k = 0; k < 4; k++) { const p = P((k % 2 ? 0.25 : -0.25), 3.6 + k * 0.7); if (k * 0.7 + 3.6 > back - 0.5) break; disc(p, Y(p) - 0.02, 0.28, 0.06, col(0xa8a49a)); }
    }
    if (R() < 0.22) { const p = P(hw - 0.8, 3.6), y = Y(p); disc(p, y, 0.12, 0.85, col(0xb8b0a0)); disc(p, y + 0.85, 0.34, 0.08, col(0xc8c0b0)); disc(p, y + 0.9, 0.27, 0.04, col(0x6a9ab0)); }   // vasque
    if (!rural && back > 8 && R() < 0.15) {                                     // petite serre vitrée
      const p = P(-hw + 1.6, back - 2.2), y = Y(p), gl = col(0xcfe6ea, 1.0), fr = col(0xeeeeee);
      ob(p, y, 2.4, 1.9, 1.8, gl, 0, gl); W.pyramid(p[0], y + 1.9, p[1], 2.0, 0.6, gl);
      for (const e of [-1.2, 1.2]) ob([p[0] + tx * e, p[1] + tz * e], y, 0.05, 1.9, 1.82, fr);
    }
  },
};
