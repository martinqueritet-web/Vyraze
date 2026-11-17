'use strict';
/* =====================================================================
   VYRAZE (anciennement Asphalte) — prototype open world (Three.js r128 / WebGL)
   Module 01 : constantes, utilitaires, bruit, définition du monde
   ===================================================================== */
const HEADLESS = (typeof window === 'undefined') || !!window.__HEADLESS;
const B = 120;          // pas de la grille routière (un îlot)
const CHUNK = 240;      // secteur de détail
const REGION = 960;     // secteur de silhouette lointaine
const S_EDGE = 3840;    // périphérique : limite ville + banlieue
const CITY_R = 1800;
const DOWNTOWN_R = 640;
const WATER = -3;
const LANE_W = 4.6, LANE_START = 160;   // petites routes de campagne : largeur, distance minimale au périphérique
const GRAV = 9.81;
/* deuxième ville, au bord de la mer : rectangle de 4,8 × 3,84 km ; front de mer sur la ligne z = 12 480
   (v28 : rapprochée de 3,84 km — il reste 4,8 km entre les deux villes, occupés par un massif) */
const C2 = { x: 4320, z: 7200, hx: 2400, hz: 1920 };   // v37 : au nord-est, à 1,44 km de la ville principale (avant : 4,8 km plus au nord)
const C2KX = S_EDGE / C2.hx, C2KZ = S_EDGE / C2.hz;
const COAST_Z = C2.z + C2.hz;          // boulevard du front de mer
const HWY_LINE = 24;                    // autoroute nord-sud (x = 2 880) qui relie les deux villes (v37)
const SIDEWALK = 3.5;
const GP_LAWN = 0.012;   // v40 : niveau de la pelouse des grands parcs (au ras de la chaussée)
const CURB = 0.15;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mod = (a, n) => ((a % n) + n) % n;
const wrapAngle = a => { a = mod(a + Math.PI, Math.PI * 2); return a - Math.PI; };
const lerpAngle = (a, b, t) => a + wrapAngle(b - a) * t;
const damp = (lambda, dt) => 1 - Math.exp(-lambda * dt);

function hash2(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1013, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function rng(a) {
  a >>>= 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const STREET_N = ['des Tilleuls', 'du Port', 'de la Gare', 'des Acacias', 'du Marché', 'des Lilas', 'de la Fontaine', 'du Moulin', 'des Écoles', 'de la Paix', 'des Peupliers', 'du Château', 'des Vignes', 'de la Mairie', 'des Roses', 'du Stade', 'des Platanes', 'de l\'Église', 'du Lavoir', 'des Mimosas', 'de la Plage', 'des Pins', 'du Phare', 'des Jardins', 'de la Liberté', 'des Artisans', 'du Parc', 'des Cerisiers', 'de la Colline', 'du Belvédère', 'des Oliviers', 'du Canal', 'des Sources', 'de la Poste', 'des Marronniers', 'du Pont'];
const pick = (R, arr) => arr[Math.floor(R() * arr.length) % arr.length];

function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
function fbm(x, y, oct, s) {
  let a = 0, amp = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { a += vnoise(x * f, y * f, s + i * 17) * amp; n += amp; amp *= 0.5; f *= 2.03; }
  return a / n;
}

/* ------------------------- types de routes ------------------------- */
const ROAD = {
  avenue:  { id: 'avenue',  w: 20, offs: [2.3, 5.9], speed: 15, surf: 'asphalt', mark: 'avenue', park: 0 },
  street:  { id: 'street',  w: 12, offs: [2.8],      speed: 12, surf: 'asphalt', mark: 'street', park: 4.9 },
  subave:  { id: 'subave',  w: 16, offs: [2.2, 5.4], speed: 15, surf: 'asphalt', mark: 'avenue', park: 0 },
  subst:   { id: 'subst',   w: 10, offs: [2.3],      speed: 11, surf: 'asphalt', mark: 'street', park: 3.95 },
  country: { id: 'country', w: 9,  offs: [2.2],      speed: 22, surf: 'asphalt', mark: 'country', park: 0 },
  dirt:    { id: 'dirt',    w: 7,  offs: [1.7],      speed: 12, surf: 'dirt',    mark: 'none', park: 0 },
  highway: { id: 'highway', w: 22, offs: [2.6, 6.3], speed: 30, surf: 'asphalt', mark: 'highway', park: 0 },
};

const PAL_AM = {   // v43 : maisons américaines
  house: [0xf3f1ea, 0xe9ecef, 0xc9d6de, 0xb9c8bc, 0xefe3b8, 0xd6d8d4, 0xa7b7c5, 0xe8dfd0, 0x8fa39a, 0xf6efe0],
  roof: [0x4a5644, 0x5a6553, 0x3e4a3a, 0x67705c, 0x545f4c],
};
const PAL = {
  glass: [0x8fa3b5, 0x6f8597, 0x9fb4c0, 0x7a8c99, 0xb8c4c9, 0x5d7385, 0x87929a],
  office: [0xc9c2b4, 0xb5ada0, 0xd8d3c8, 0x9e978c, 0xa8a39a, 0xcfc6b0, 0x8c8a86, 0xe0dbd0, 0x7f7a73],
  resi: [0xd9c7a8, 0xc48f6a, 0xb8735a, 0xe3d5bb, 0xa9b0a0, 0xcfb38f, 0x9a6b52, 0xe8e0cf, 0xb5a28a],
  house: [0xf0e6d2, 0xe8d7b9, 0xd6c3a5, 0xc9d3d6, 0xe6c9b0, 0xb9c7b0, 0xf2efe8, 0xd8b99a, 0xa9b8c4, 0xe9dcc8],
  indus: [0x9aa0a3, 0x8a8f8c, 0xb0a898, 0x7d8a94, 0xa6533d, 0x6f7a6e],
  roof: [0x7a3b2e, 0x5b5f66, 0x8c4a32, 0x3f444b, 0x6b4a3a, 0x9a5a3c],
  med: [0xf4efe4, 0xf2e3c6, 0xe9c9a0, 0xe0a070, 0xe8b7a0, 0xc2d8ce, 0xcadbe6, 0xf1d27a, 0xe6b3a8, 0xf6f1e6, 0xddc7a8],
  old: [0xe3cfa8, 0xd8b48a, 0xc98f6a, 0xe8dcc0, 0xb9a07a, 0xd9c09a, 0xa8705a, 0xe6d2b0, 0xc7b8a0, 0xd2a880],
};

/* v31 : volumes annexes des maisons (repère local : u le long de la façade, v vers la rue) */
function _lotFrame(b, L) {
  const f = L.face, nx = [1, -1, 0, 0][f], nz = [0, 0, 1, -1][f], tx = -nz, tz = nx;
  const rect = (u0, u1, v0, v1) => { const xs = [], zs = []; for (const u of [u0, u1]) for (const v of [v0, v1]) { xs.push(b.x + tx * u + nx * v); zs.push(b.z + tz * u + nz * v); } return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; };
  const pt = (u, v) => [b.x + tx * u + nx * v, b.z + tz * u + nz * v];
  let uMin = 1e9, uMax = -1e9, vMin = 1e9, vMax = -1e9;
  for (const x of [L.x0, L.x1]) for (const z of [L.z0, L.z1]) { const u = (x - b.x) * tx + (z - b.z) * tz, v = (x - b.x) * nx + (z - b.z) * nz; uMin = Math.min(uMin, u); uMax = Math.max(uMax, u); vMin = Math.min(vMin, v); vMax = Math.max(vMax, v); }
  return { f, nx, nz, tx, tz, rect, pt, uMin, uMax, vMin, vMax };
}
function houseAnnexes(b, L, A, D, H2, add, garageOnly) {
  const Fr = _lotFrame(b, L), out = {}, s = H2(5) < 0.5 ? -1 : 1;
  const sub = (r, h, extra) => add(r[0], r[1], r[2], r[3], h, 3, b.col, Object.assign({ annex: true, matOf: b, roofCol: b.roofCol }, extra));
  // garage accolé sur le côté, légèrement en retrait de la façade, porte sur la rue
  const gw = 3.6, gd = 6.4, room = s < 0 ? Fr.uMax - (A / 2 + gw) : -Fr.uMin - (A / 2 + gw);
  if ((garageOnly || H2(6) < 0.55) && room > 1.2) {
    const uc = -s * (A / 2 + gw / 2), v1 = D / 2 - 0.6;
    const g = sub(Fr.rect(uc - gw / 2, uc + gw / 2, v1 - gd, v1), 2.75, { roof: 'flat', garage: true, blind: true, front: Fr.f, gu: uc });
    b.garageB = g;
    out.carAt = Fr.pt(uc, v1 + 3.1); out.drive = Fr.rect(uc - 1.6, uc + 1.6, v1, Fr.vMax - 0.2);
  } else out.drive = Fr.rect(A / 4 - 1.5, A / 4 + 1.5, D / 2, Fr.vMax - 0.2);
  if (garageOnly) return out;
  // aile en retour vers le jardin (plan en L), toit perpendiculaire
  const ww = 5 + H2(8) * 1.6, wd = 6 + H2(9) * 1.8;
  if (H2(7) < 0.4 && -(D / 2 + wd - 0.3) > Fr.vMin + 4) {
    const uc = s * (A / 2 - ww / 2 - 0.25);
    sub(Fr.rect(uc - ww / 2, uc + ww / 2, -(D / 2 + wd - 0.3), -D / 2 + 0.3), 3.4, { roof: 'gable', wing: true, floors: 1 });
    b.hasWing = true;
  } else if (H2(10) < 0.4) b.veranda = { u: -s * Math.max(0, A / 2 - 2.4), w: 3.8 + H2(12) * 1.2, d: 3.0 };   // véranda vitrée côté jardin
  if (b.floors === 1 && H2(11) < 0.6) b.dormers = true;
  return out;
}
function villaModern(b, L, H2, add) {
  const Fr = _lotFrame(b, L), A = Fr.f < 2 ? b.d : b.w, D = Fr.f < 2 ? b.w : b.d, s = H2(5) < 0.5 ? -1 : 1;
  b.modern = true; b._fv = 0; b.h = 3.6; b.floors = 1; b.roof = 'flat'; b._fs = H2(6) < 0.5 ? 0.03 : 0.045; b.mat = 'enduit'; b.col = [0xf4f2ee, 0xeceae4, 0xe2ded6][Math.floor(H2(7) * 3)];
  // étage en porte-à-faux : décalé sur le côté et en avancée au-dessus de l'entrée
  const A2 = A * 0.6, D2 = D * 0.82, uc = s * (A * 0.2 + 0.6), vc = D * 0.09 + 1.3 - D2 / 2 + D2 / 2;
  const wood = H2(8) < 0.55;
  add(...Fr.rect(uc - A2 / 2, uc + A2 / 2, vc - D2 / 2, vc + D2 / 2), 6.8, 3, wood ? 0xb48a60 : 0x4a4d52, { annex: true, annexOf: b, modern: true, upper: true, yLift: 3.6, roof: 'flat', mat: wood ? 'bardage' : 'enduit', _fv: 0, _fs: b._fs, front: Fr.f });
  b.upperU = uc;
}
/* ------------------------- définition du monde ------------------------- */
const World = {
  _plans: new Map(),
  cheb(x, z) { return Math.max(Math.abs(x), Math.abs(z)); },
  /* « distance urbaine » : 0 au centre d'une ville, S_EDGE à sa limite (ville principale ou ville côtière ramenée à la même échelle) */
  urb(x, z) { return Math.min(Math.max(Math.abs(x), Math.abs(z)), Math.max(Math.abs(x - C2.x) * C2KX, Math.abs(z - C2.z) * C2KZ)); },
  inCity2(x, z) { return Math.max(Math.abs(x - C2.x) * C2KX, Math.abs(z - C2.z) * C2KZ) <= S_EDGE; },
  /* trait de côte (ligne d'eau) : droit devant la ville, découpé ailleurs */
  coastZ(x) { const o = smooth(C2.hx - 200, C2.hx + 900, Math.abs(x - C2.x)); return COAST_Z + 78 + o * (90 * Math.sin(x / 900) + 45 * Math.sin(x / 310) + 60); },
  seaAt(x, z) { return this.shoreS(x, z) > 12; },
  /* v37 : le monde est une île. Distance signée au rivage (> 0 : en mer) : terres autour de la ville principale,
     du massif et de la ville côtière, côte découpée ; au nord de la ville côtière, son front de mer (coastZ) */
  islandS(x, z) {
    const box = (cx, cz, hx, hz) => { const dx = Math.abs(x - cx) - hx, dz = Math.abs(z - cz) - hz; return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0); };
    const a = box(0, 0, S_EDGE + 1150, S_EDGE + 1150) - 250, m = box(-1300, 6250, 2950, 2350) - 300, c = box(C2.x, C2.z, C2.hx + 850, C2.hz + 600) - 250;
    const d = Math.min(a, m, c);
    return Hub.shore(x, z, d + 130 * vnoise(x / 900 + 7.1, z / 900 - 3.3, 171) + 60 * vnoise(x / 260, z / 260, 172) - 40);   // v39 : zone sud gagnée sur la mer
  },
  shoreS(x, z) { return Math.max(z - this.coastZ(x), this.islandS(x, z)); },
  isMajor(line) { return mod(line, 8) === 0; },
  /* un segment de la ligne `line` entre les intersections k et k+1 */
  segExists(line, k, ax) {
    const L = line * B, s0 = k * B, s1 = (k + 1) * B;
    if ((CurveNet.rm || (CurveNet.init(), CurveNet.rm)).has(((line + 2000) * 4000 + (k + 2000)) * 2 + ax)) return false;   // v40 : tronçons remplacés par une route courbe
    { const hr = Hub.seg(line, k, ax); if (hr !== undefined) return hr; }   // v39 : routes de l'aéroport, du port et de la zone industrielle
    if (mod(line, 8) === 0) {
      // les grands axes s'arrêtent au bord de mer
      if (ax === 0 ? s1 > COAST_Z + 40 && this.seaAt(L, s1) : L > COAST_Z + 40 && (this.seaAt(s0, L) || this.seaAt(s1, L))) return false;
      // v37 : ni en mer autour de l'île (le tronçon doit rester sur la terre ferme, plage comprise)
      if (this.urb(ax === 0 ? L : s0, ax === 0 ? s0 : L) > S_EDGE || this.urb(ax === 0 ? L : s1, ax === 0 ? s1 : L) > S_EDGE) for (let q = 0; q <= 4; q++) { const sq = s0 + (s1 - s0) * q / 4; if (this.shoreS(ax === 0 ? L : sq, ax === 0 ? sq : L) > -70) return false; }
      // ni au cœur des hautes montagnes (pas de route impraticable) : le tronçon s'arrête au carrefour précédent
      {
        const key = (line * 2 + ax) * 1000003 + k, c = this._mtn || (this._mtn = new Map());
        let ok = c.get(key);
        if (ok === undefined) {
          ok = true;
          // v28 : les routes droites contournent le massif (sauf l'autoroute)
          if (line !== HWY_LINE || ax !== 0) for (let q = 0; q <= 2; q++) { const sq = s0 + (s1 - s0) * q / 2; if (Massif.mask(ax === 0 ? L : sq, ax === 0 ? sq : L) > 0.04) ok = false; }
          if (ok && this.urb(ax === 0 ? L : s0, ax === 0 ? s0 : L) > S_EDGE + 2000) {
            let mx = -1e9, mn = 1e9;
            for (let q = 0; q <= 4; q++) { const sq = s0 + (s1 - s0) * q / 4, hq = this.terrainRaw(ax === 0 ? L : sq, ax === 0 ? sq : L); mx = Math.max(mx, hq); mn = Math.min(mn, hq); }
            ok = mx < 340 && mx - mn < 70;
          }
          if (c.size > 40000) c.clear(); c.set(key, ok);
        }
        if (!ok) return false;
      }
      return true;
    }
    return ax === 0 ? this.urb(L, s0) <= S_EDGE && this.urb(L, s1) <= S_EDGE : this.urb(s0, L) <= S_EDGE && this.urb(s1, L) <= S_EDGE;
  },
  roadInfo(line, d) {
    if (d > S_EDGE + 0.5) return (line === HWY_LINE || line === -56) ? ROAD.highway : (mod(line, 16) === 0 || line * B === COAST_Z) ? ROAD.country : ROAD.dirt;   // v39 : -56 = boulevard de l'aéroport et du port (cette ligne n'existe qu'au sud)
    if (d < CITY_R) return mod(line, 4) === 0 ? ROAD.avenue : ROAD.street;
    return mod(line, 8) === 0 ? ROAD.subave : ROAD.subst;
  },
  /* intersection (i,j) : demi-taille */
  interHalf(i, j) {
    const x = i * B, z = j * B, d = this.urb(x, z);
    return Math.max(this.roadInfo(i, d).w, this.roadInfo(j, d).w) / 2;
  },
  interExists(i, j) {
    // au moins un segment de chaque axe touche le point
    const a = this.segExists(i, j, 0) || this.segExists(i, j - 1, 0);
    const b = this.segExists(j, i, 1) || this.segExists(j, i - 1, 1);
    return a && b;
  },
  hasLight(i, j) {
    const x = i * B, z = j * B, d = this.urb(x, z);
    if (d >= S_EDGE - 1) return false;
    if (!(this.segExists(i, j, 0) && this.segExists(i, j - 1, 0) && this.segExists(j, i, 1) && this.segExists(j, i - 1, 1))) return false;
    if (d < CITY_R) return true;
    return mod(i, 8) === 0 || mod(j, 8) === 0;
  },
  /* route sous le point ; axis 0 = ligne x constante (on roule selon z) */
  roadAt(x, z) {
    const d = this.urb(x, z);
    let best = null;
    const i = Math.round(x / B), dx = x - i * B;
    if (this.segExists(i, Math.floor(z / B), 0)) {
      const inf = this.roadInfo(i, d);
      if (Math.abs(dx) <= inf.w / 2) best = { info: inf, axis: 0, line: i, lat: dx };
    }
    const j = Math.round(z / B), dz = z - j * B;
    if (this.segExists(j, Math.floor(x / B), 1)) {
      const inf = this.roadInfo(j, d);
      if (Math.abs(dz) <= inf.w / 2 && (!best || Math.abs(dz) < Math.abs(best.lat))) best = { info: inf, axis: 1, line: j, lat: dz };
    }
    return best;
  },
  /* distance au bord de chaussée le plus proche (m) ; négatif si sur la route */
  roadEdgeDist(x, z) {
    const d = this.urb(x, z), nat = d > S_EDGE + 0.5;
    let best = 1e9;
    for (const ax of [0, 1]) {
      const c = ax === 0 ? x : z, o = ax === 0 ? z : x;
      const st = nat ? 8 : 1, line0 = Math.round(c / B / st) * st;
      for (const line of [line0 - st, line0, line0 + st]) {
        if (!this.segExists(line, Math.floor(o / B), ax)) continue;
        const info = this.roadInfo(line, nat ? d : this.urb(ax === 0 ? line * B : o, ax === 0 ? o : line * B));
        best = Math.min(best, Math.abs(c - line * B) - info.w / 2);
      }
    }
    return nat ? Math.min(best, Scenic.edgeDist(x, z)) : best;   // v28 : route de montagne
  },
  zoneOf(cx, cz) {
    if (Math.max(Math.abs(cx), Math.abs(cz)) > S_EDGE) {
      const u = (cx - C2.x) * C2KX, v = (cz - C2.z) * C2KZ, d2 = Math.max(Math.abs(u), Math.abs(v));
      if (d2 > S_EDGE) return 'nature';
      if (cz > COAST_Z - B) return 'seafront';                 // dernière rangée d'îlots face à la mer
      if (Math.hypot(u, v * 0.8) < DOWNTOWN_R * 2.4) return 'c2center';
      if (d2 < CITY_R * 1.2) return 'c2town';
      return 'c2resi';
    }
    const d = this.urb(cx, cz);
    if (d < DOWNTOWN_R) return 'downtown';
    if (cx > 900 && cz < -500 && d < 2900) return 'industrial';
    if (d < CITY_R) return 'city';
    if (cx < -400 && cz > 400) return 'rich';
    return 'suburb';
  },

  /* ---------- terrain ---------- */
  terrainRaw(x, z) {
    if (this.urb(x, z) <= S_EDGE) return 0;
    const ax = Math.abs(x), az = Math.abs(z);
    const d = Math.sqrt(Math.sqrt(ax * ax * ax * ax + az * az * az * az));
    const qx = Math.max(0, Math.abs(x - C2.x) - C2.hx), qz = Math.max(0, Math.abs(z - C2.z) - C2.hz);
    const d2 = Math.sqrt(Math.sqrt(qx * qx * qx * qx + qz * qz * qz * qz));        // distance hors de la ville côtière
    const t = Math.min(smooth(S_EDGE + 60, S_EDGE + 1400, d), smooth(60, 1300, d2));
    const s = this.shoreS(x, z);                                                   // > 0 : en mer (v37 : tout autour de l'île)
    let h = 0;
    if (t > 0) {
      const L = vnoise(x / 1500 + 31.7, z / 1500 - 12.3, 41);
      const rv = Math.abs(z + (S_EDGE + 2600) - 260 * Math.sin(x / 820) - 110 * Math.sin(x / 310));
      const rv2 = Math.abs(x - (S_EDGE + 3100) - 300 * Math.sin(z / 900));
      // vallées : le relief s'adoucit à l'approche des lacs et des rivières (pas de falaises)
      const valley = (1 - smooth(-0.35, 0.36, L)) * smooth(40, 700, rv) * smooth(40, 700, rv2);
      h = ((fbm(x / 1100, z / 1100, 4, 11) * 0.5 + 0.5) * 62 + 5) * lerp(0.35, 1, valley);
      const coastal = smooth(-300, -2600, s);                                        // le relief s'abaisse vers la mer
      const m = smooth(S_EDGE + 1500, S_EDGE + 7000, d) * valley * smooth(500, 2500, d2) * coastal;
      if (m > 0) {
        const r = 1 - Math.abs(vnoise(x / 3000, z / 3000, 23));
        h += m * r * r * 165 + m * fbm(x / 600, z / 600, 3, 31) * 22;
      }
      // grandes chaînes de montagnes au loin (crêtes multifractales, falaises en gradins), un couloir de vallée entre les deux villes
      const corridor = z > S_EDGE - 500 && z < C2.z - C2.hz + 500 ? smooth(2200, 5600, Math.abs(x - C2.x - 900 * Math.sin(z / 3100))) : 1;
      const M = smooth(S_EDGE + 1900, S_EDGE + 6500, d) * smooth(2600, 6500, d2) * coastal * corridor * lerp(0.4, 1, valley) * smooth(-0.45, 0.15, vnoise(x / 9000 + 3.1, z / 9000 - 7.7, 61));
      if (M > 0.002) h += M * this.ridges(x, z);
      h += Massif.h(x, z);   // v28 : massif entre les deux villes (sans lacs ni rivières dedans)
      const noLake = 1 - Massif.mask(x, z);
      h = lerp(h, -9, smooth(0.36, 0.52, L) * noLake);
      h = lerp(h, -7, smooth(120, 32, rv) * noLake);
      h = lerp(h, -7, smooth(110, 30, rv2) * noLake);
      h *= 0.12 + 0.88 * smooth(-120, -1000, s);   // v37 : le relief descend en pente douce vers les plages, tout autour de l'île
      h *= t;
    }
    // côte : plage de sable devant la ville côtière, puis fonds marins
    if (s > -300) {
      const beach = s < 0 ? lerp(0.3, -2.7, smooth(-76, 0, s)) : lerp(-2.7, -16, smooth(0, 420, s));
      h = lerp(h, beach, smooth(-280, -76, s));
    }
    return Hub.terrain(x, z, h);   // v39 : plate-forme, bassins, enrochements
  },
  /* crêtes de montagne : bruit multifractal « ridged », jusqu'à ~1 500 m, avec des gradins rocheux */
  ridges(x, z) {
    let sum = 0, amp = 1, f = 1 / 5200, w = 1, norm = 0;
    for (let o = 0; o < 5; o++) {
      let n = 1 - Math.abs(vnoise(x * f + o * 7.3, z * f - o * 3.1, 70 + o)); n *= n; n *= w; w = clamp(n * 1.7, 0, 1);
      sum += n * amp; norm += amp; amp *= 0.5; f *= 2.13;
    }
    let hm = sum / norm * 1550 * (0.55 + 0.45 * vnoise(x / 14000, z / 14000, 77));
    const st = 34, k = hm / st, fl = Math.floor(k), fr = k - fl;
    return (fl + smooth(0.3, 0.7, fr)) * st * 0.55 + hm * 0.45;
  },
  /* profil lissé d'une route de campagne (moyenne pondérée le long de son axe) */
  _roadAlong(L, s, ax) { return ax === 0 ? this.roadField(L, s) : this.roadField(s, L); },
  /* relief très lissé (noyau 2D 5×5) partagé par toutes les routes : raccord parfait aux croisements */
  _rfNode(i, j) {
    const key = i * 1000003 + j, c = this._rf || (this._rf = new Map());
    let v = c.get(key); if (v !== undefined) return v;
    const x = i * 12, z = j * 12; let sum = 0, ws = 0;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const w = (3 - Math.abs(a)) * (3 - Math.abs(b)); sum += w * this.terrainRaw(x + a * 70, z + b * 70); ws += w; }
    v = sum / ws; if (c.size > 80000) c.clear(); c.set(key, v); return v;
  },
  roadField(x, z) {
    const fx = x / 12, fz = z / 12, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, w = fz - j;
    const a = this._rfNode(i, j), b = this._rfNode(i + 1, j), c = this._rfNode(i, j + 1), d = this._rfNode(i + 1, j + 1);
    return (a * (1 - u) + b * u) * (1 - w) + (c * (1 - u) + d * u) * w;
  },
  /* terrain aplani le long des routes de campagne */
  terrainFlat(x, z) {
    const raw = this.terrainRaw(x, z);
    if (this.urb(x, z) <= S_EDGE + 20) return raw;
    const X = Math.round(x / REGION) * REGION, Z = Math.round(z / REGION) * REGION;
    const dX = Math.abs(x - X), dZ = Math.abs(z - Z);
    let wx = dX < 24 ? 1 - smooth(6, 22, dX) : 0, wz = dZ < 24 ? 1 - smooth(6, 22, dZ) : 0;
    if (wx > 0 && !this.segExists(Math.round(X / B), Math.floor(z / B), 0)) wx = 0;
    if (wz > 0 && !this.segExists(Math.round(Z / B), Math.floor(x / B), 1)) wz = 0;
    const w = Math.max(wx, wz);
    let h = raw;
    // petites routes (à mi-chemin entre les grandes) : plate-forme sans dévers, profil adouci le long de l'axe
    if (this.urb(x, z) > S_EDGE + LANE_START - 20) {
      const li = Math.round(x / B), lj = Math.round(z / B);
      let lw = 0, lh = 0;
      if (mod(li, 8) === 4) { const dx = Math.abs(x - li * B); if (dx < 14) { const ww = 1 - smooth(6, 14, dx); if (ww > lw && this.laneOK(li * B, z, 0)) { lw = ww; lh = this.laneProfile(li, z, 0); } } }
      if (mod(lj, 8) === 4) { const dz = Math.abs(z - lj * B); if (dz < 14) { const ww = 1 - smooth(6, 14, dz); if (ww > lw && this.laneOK(x, lj * B, 1)) { lw = ww; lh = this.laneProfile(lj, x, 1); } } }
      if (lw > 0 && raw > WATER + 1.0) h = lerp(raw, lh, lw);   // au-dessus de l'eau : pont, le lit de la rivière reste creusé
    }
    return Scenic.shape(x, z, w > 0 ? lerp(h, this.roadField(x, z), w) : h);   // v28 : relief façonné par la route de montagne
  },
  /* ---------- petites routes de campagne ----------
     lignes de la grille telles que line % 8 == 4, hors ville ; revêtement par tronçon de 960 m */
  laneSurf(line, s) { return hash2(line, Math.floor(s / REGION), 811) < 0.62 ? 'asphalt' : 'dirt'; },
  /* la petite route existe-t-elle en ce point (pas en montagne, pas au milieu d'un lac) ? */
  laneOK(x, z, ax) {
    if (this.urb(x, z) < S_EDGE + LANE_START) return false;
    const line = Math.round((ax === 0 ? x : z) / B), s = ax === 0 ? z : x;
    return this.lanePiece(line, Math.floor(s / 480), ax);
  },
  /* une petite route existe par tronçons entiers d'un carrefour au suivant (480 m) : jamais d'impasse
     ni de bout de route isolé ; refusée en montagne ou si l'eau à franchir dépasse 70 m */
  lanePiece(line, k, ax) {
    const key = (line * 2 + ax) * 100003 + k, c = this._lok || (this._lok = new Map());
    let v = c.get(key); if (v !== undefined) return v;
    v = true;
    const L = line * B; let wet = 0;
    for (let q = 0; q <= 40 && v; q++) {
      const s = k * 480 + q * 12, x = ax === 0 ? L : s, z = ax === 0 ? s : L;
      if (this.urb(x, z) < S_EDGE + LANE_START || this.shoreS(x, z) > -160 || Massif.mask(x, z) > 0.04 || Hub.excl(x, z, 40) || (q % 2 === 0 && Scenic.edgeDist(x, z) < 22)) { v = false; break; }   // v40 : ni à travers une route courbe
      const r = this.terrainRaw(x, z);
      if (r > 118) v = false;
      if (r < WATER + 1.0) { wet += 12; if (wet > 70) v = false; } else wet = 0;
    }
    if (c.size > 60000) c.clear(); c.set(key, v); return v;
  },
  _lpNode(line, ax, k) {
    const key = (line * 2 + ax) * 1000003 + k, c = this._lp || (this._lp = new Map());
    let v = c.get(key); if (v !== undefined) return v;
    const L = line * B, s = k * 6; let sum = 0, ws = 0;
    for (let o = -3; o <= 3; o++) { const wt = 4 - Math.abs(o); const q = s + o * 12; sum += wt * this.terrainRaw(ax === 0 ? L : q, ax === 0 ? q : L); ws += wt; }
    v = Math.max(sum / ws, WATER + 1.5); if (c.size > 60000) c.clear(); c.set(key, v); return v;
  },
  laneProfile(line, s, ax) { const f = s / 6, k = Math.floor(f), t = f - k; return lerp(this._lpNode(line, ax, k), this._lpNode(line, ax, k + 1), t); },
  laneAt(x, z) {
    if (this.urb(x, z) < S_EDGE + LANE_START) return null;
    const i = Math.round(x / B), j = Math.round(z / B);
    if (mod(i, 8) === 4 && Math.abs(x - i * B) <= LANE_W / 2 && this.laneOK(i * B, z, 0)) return { axis: 0, line: i, lat: x - i * B, s: z, surf: this.laneSurf(i, z) };
    if (mod(j, 8) === 4 && Math.abs(z - j * B) <= LANE_W / 2 && this.laneOK(x, j * B, 1)) return { axis: 1, line: j, lat: z - j * B, s: x, surf: this.laneSurf(j, x) };
    return null;
  },
  /* champ cultivé en ce point (même règle que la couleur du terrain) : -1 sinon, sinon valeur 0..1 du type de culture */
  fieldAt(x, z, h, slope) {
    if (Hub.excl(x, z, 30)) return -1;
    if (Scenic.ready && Scenic.edgeDist(x, z) < 5) return -1;   // v40 : pas de culture sur une route courbe
    if (fbm(x / 600, z / 600, 3, 51) > 0.05) return -1;
    if (vnoise(x / 170, z / 170, 77) <= 0.27 || h >= 70 || slope >= 0.18) return -1;
    if (Massif.mask(x, z) > 0.5) return -1;   // v28 : pas de champs dans le massif
    return hash2(Math.floor(x / 140), Math.floor(z / 140), 78);
  },
  roadHeight(x, z) { return Math.max(this.terrainFlat(x, z), WATER + 1.4); },
  /* sol pour la physique : hauteur + surface */
  ground(x, z, out) {
    out = out || {};
    const d = this.urb(x, z);
    const r = this.roadAt(x, z);
    if (d <= S_EDGE) {
      if (!r && CurveNet.parkAt(x, z)) { const q = this.gpGround(x, z); out.h = q.h; out.base = 0; out.surf = q.surf; out.road = null; out.scenic = q.sc || null; return out; }   // v40
      if (r) { out.h = 0; out.base = 0; out.surf = 'asphalt'; out.road = r; }
      else { out.h = CURB; out.base = 0; out.surf = 'sidewalk'; out.road = null; }
      return out;
    }
    const sc = Scenic.at(x, z) || Scenic.tunnelAt(x, z);   // v28 : route de montagne (chaussée, tunnel jusqu'aux murs, viaduc)
    if (sc) { out.h = sc.e; out.base = sc.e; out.surf = 'asphalt'; out.road = null; out.lane = null; out.scenic = sc; return out; }
    if (r) {
      const h = this.roadHeight(x, z);
      out.h = h; out.base = h; out.surf = r.info.surf; out.road = r;
      return out;
    }
    const ln = this.laneAt(x, z);
    if (ln) { const h = this.laneProfile(ln.line, ln.s, ln.axis); out.h = h; out.base = h; out.surf = ln.surf; out.road = null; out.lane = ln; return out; }
    const h = this.terrainFlat(x, z);
    out.h = h; out.base = h; out.road = null; out.lane = null;
    out.surf = h < WATER - 0.3 ? 'water' : (h > 120 ? 'rock' : (Hub.surfAt(x, z) || 'grass'));
    return out;
  },
  /* v31 : noms de rues (inventés, déterministes) pour les instructions du GPS */
  streetName(x, z) {
    const r = this.roadAt(x, z); if (!r) { const sc = Scenic.ready ? Scenic.at(x, z) : null; return sc ? sc.road.name : null; }   // v40 : routes courbes
    const id = r.info && r.info.id, h = hash2(r.line, r.axis * 7 + (this.inCity2(x, z) ? 3 : 0), 4321);
    if (id === 'highway') return 'Voie rapide';
    if (id === 'country' || id === 'dirt') return (id === 'dirt' ? 'Chemin ' : 'Route ') + STREET_N[Math.floor(h * STREET_N.length)];
    const kind = id === 'avenue' ? (h < 0.5 ? 'Avenue' : 'Boulevard') : id === 'subave' ? 'Avenue' : (h < 0.12 ? 'Allée' : 'Rue');
    return kind + ' ' + STREET_N[Math.floor(hash2(r.line * 3 + 1, r.axis, 4322) * STREET_N.length)];
  },
  heightAt(x, z) { const d = this.urb(x, z); if (d <= S_EDGE) return this.roadAt(x, z) ? 0 : CurveNet.parkAt(x, z) ? this.gpGround(x, z).h : CURB; { const sc = Scenic.at(x, z) || Scenic.tunnelAt(x, z); if (sc) return sc.e; } if (this.roadAt(x, z)) return this.roadHeight(x, z); const ln = d > S_EDGE + LANE_START ? this.laneAt(x, z) : null; return ln ? this.laneProfile(ln.line, ln.s, ln.axis) : this.terrainFlat(x, z); },

  /* ---------- îlots et bâtiments ---------- */
  blockPlan(i, j) {
    const key = i + ',' + j;
    let p = this._plans.get(key);
    if (p !== undefined) return p;
    p = this._makePlan(i, j);
    if (p) { this._openMore(p); this._kitMark(p); }
    if (this._plans.size > 9000) this._plans.clear();
    this._plans.set(key, p);
    return p;
  },
  /* v43 : quartiers « américains » (est de la ville, zone industrielle) : certains immeubles sont montés en vraies pièces
     de façade (module 04r) ; leur hauteur est calée sur des étages de 3 m. Déterministe. */
  _kitMark(plan) {
    if (plan.kitDone) return; plan.kitDone = true;
    // v62 : étendu à toute la ville hors Vieux Quartier (pierre de Paris gardée), au centre (immeubles bas) et à Port-Azur
    const Z = plan.zone, east = Z === 'city' && plan.cx > 150;
    const zoneOk = Z === 'industrial' || east || (Z === 'city' && !(plan.cx < -200 && plan.cz < -200)) || Z === 'downtown' || Z === 'c2center' || Z === 'c2town';
    if (!zoneOk) return;
    for (const b of plan.blds) {
      if (b.parkade || b.station || b.cols || b.annex || b.club || b.bigSign || b.yLift || (b.biz >= 0 && b.biz !== undefined) || (b.shop >= 0 && b.shop !== undefined)) continue;
      if (b.acc && !['apart', 'lobby', 'warehouse'].includes(b.acc.kind)) continue;
      if (Math.min(b.w, b.d) < 7.5 || Math.max(b.w, b.d) > 72) continue;
      const r = hash2(Math.round(b.x * 3), Math.round(b.z * 3), 6060);
      let kit = null;
      if (!east && Z !== 'industrial' && (b.mat === 'pierre' || b.mat === 'moellons')) continue;   // v62 : façades en pierre de taille conservées
      const pA = east || Z === 'industrial' ? 0.5 : (Z === 'c2center' || Z === 'c2town' ? 0.95 : 0.8);   // ailleurs : surtout des immeubles enduits
      if (b.style === 2 && b.h <= 27) kit = r < pA ? (pA === 0.5 ? 'fac' : 'apt') : (pA === 0.5 ? 'apt' : 'fac');
      else if (b.style === 4 && b.h <= 17 && r < 0.75) kit = 'fac';
      if (!kit) continue;
      const n = clamp(Math.round((b.h - 0.5) / 3), 2, 8);
      b.kit = kit; b.kitN = n; b.h = kit === 'apt' ? 3 * n + 0.6 : 3 * n + 0.25;
      b.style = 2; b._fs = hash2(Math.round(b.x * 3), Math.round(b.z * 3), 78) * 0.999;   /* v62 : graine de façade (sans elle : boîte noire, NaN dans le shader) */
      b._fv = kit === 'fac' ? 2 : 0; b.mat = kit === 'fac' ? 'brique' : 'enduit'; b.roof = 'flat'; b.dock = false;
      if (kit === 'apt') b.col = [0xf0ebe0, 0xe6dccb, 0xd8d4cc, 0xe9e1cf, 0xcfc8bb, 0xe2d6c2, 0xc8bfb0, 0xd9cdb8][Math.floor(r * 2 * 8) % 8];
    }
  },
  /* version 17 : beaucoup plus de bâtiments ouverts (commerces selon leur activité, logements),
     et quelques boîtes de nuit dans les quartiers animés. Déterministe, appliqué après le plan de l'îlot. */
  _openMore(plan) {
    if (plan.type === 'station' || plan.opened) return; plan.opened = true;
    const R = rng(Math.floor(hash2(plan.i, plan.j, 4242) * 4294967295));
    const [bx0, bz0, bx1, bz1] = plan.inner, lively = ['downtown', 'city', 'c2center', 'c2resi'].includes(plan.zone);
    // boîte de nuit : un îlot animé sur ~8 reçoit un club dans son plus grand commerce sur rue
    if (lively && hash2(plan.i, plan.j, 515) < 0.085) {
      let best = null; for (const b of plan.blds) if (b.biz >= 0 && b.front !== undefined && !b.bigSign && !b.parkade && b.style !== 4 && b.style !== 0 && b.w * b.d > (best ? best.w * best.d : 110)) best = b;
      if (best && typeof BIZ_CAT !== 'undefined' && BIZ_CAT.club) { best.biz = BIZ_CAT.club[Math.floor(R() * BIZ_CAT.club.length)]; best.shop = best.biz; best.club = true; best.acc = null; best.awn = 0.9; }
    }
    for (const b of plan.blds) {
      if (b.acc || b.parkade || b.station || b.style === 4 || b.cols || b.annex) continue;
      let face = b.front;
      if (face === undefined) {
        const dd = [bx1 - (b.x + b.w / 2), (b.x - b.w / 2) - bx0, bz1 - (b.z + b.d / 2), (b.z - b.d / 2) - bz0], m = Math.min(...dd);
        if (m > 5) continue; face = dd.indexOf(m);
      }
      if ((face < 2 ? b.d : b.w) < 6.5) continue;
      const cat = b.biz >= 0 && b.biz !== undefined && typeof BIZ !== 'undefined' && BIZ[b.biz] ? BIZ[b.biz][1] : null;
      let kind = null, pr = 0;
      if (cat) { kind = typeof BIZ_KIND !== 'undefined' ? BIZ_KIND[cat] : null; pr = b.club ? 1 : 0.8; }
      else if (b.style === 3) { kind = (b.floors === 2 || (b.floors === undefined && b.h > 5)) ? 'house2' : 'house'; pr = 0.35; }   // v36 : l'intérieur respecte le nombre de niveaux
      else if (b.style === 0) { kind = 'office'; pr = 0.4; }
      else { kind = 'apart'; pr = 0.3; }
      if (!kind || R() > pr) continue;
      const dx = [1, -1, 0, 0][face], dz = [0, 0, 1, -1][face];
      b.acc = { kind, face, x: b.x + dx * (b.w / 2), z: b.z + dz * (b.d / 2), seed: Math.floor(R() * 1e9) };
      if (b.front === undefined && cat) b.front = face;
    }
  },
  /* v40 : îlot d'un grand parc : pas de bâtiment, trottoir seulement le long des rues conservées, pelouse jusqu'à l'axe des rues supprimées */
  _gpPlan(i, j, GP, zone) {
    const x0 = i * B, z0 = j * B, x1 = x0 + B, z1 = z0 + B;
    const w = (line, k, ax, x, z) => this.segExists(line, k, ax) ? this.roadInfo(line, this.urb(x, z)).w / 2 : 0;
    const wl = w(i, j, 0, x0, z0 + B / 2), wr = w(i + 1, j, 0, x1, z0 + B / 2), wb = w(j, i, 1, x0 + B / 2, z0), wt = w(j + 1, i, 1, x0 + B / 2, z1);
    const slab = [x0 + wl, z0 + wb, x1 - wr, z1 - wt];
    const inner = [slab[0] + (wl ? SIDEWALK : 0), slab[1] + (wb ? SIDEWALK : 0), slab[2] - (wr ? SIDEWALK : 0), slab[3] - (wt ? SIDEWALK : 0)];
    return { i, j, zone, type: 'park', gp: GP, slab, inner, blds: [], extras: [{ t: 'gpark' }], cx: x0 + B / 2, cz: z0 + B / 2, opened: true };
  },
  /* v40 : sol d'un grand parc : allée (0), trottoir le long des rues (CURB), pelouse (GP_LAWN) */
  gpGround(x, z) {
    const sc = Scenic.at(x, z); if (sc) return { h: 0, surf: 'asphalt', sc };
    const p = this.blockPlan(Math.floor(x / B), Math.floor(z / B));
    if (p && p.gp) { const [a, b, c, d] = p.slab, [e, f, g, h] = p.inner; if (x > a && x < c && z > b && z < d && !(x > e && x < g && z > f && z < h)) return { h: CURB, surf: 'sidewalk' }; }
    return { h: GP_LAWN, surf: 'grass' };
  },
  _makePlan(i, j) {
    const x0 = i * B, z0 = j * B, x1 = x0 + B, z1 = z0 + B, cx = x0 + B / 2, cz = z0 + B / 2;
    const zone = this.zoneOf(cx, cz);
    if (zone === 'nature') return null;
    { const GP = CurveNet.park(i, j); if (GP) return this._gpPlan(i, j, GP, zone); }   // v40 : grand parc (allée courbe)
    const R = rng(Math.floor(hash2(i, j, 99) * 4294967295));
    const d = this.urb(cx, cz);
    const wl = this.roadInfo(i, this.urb(x0, cz)).w, wr = this.roadInfo(i + 1, this.urb(x1, cz)).w;
    const wb = this.roadInfo(j, this.urb(cx, z0)).w, wt = this.roadInfo(j + 1, this.urb(cx, z1)).w;
    const ix0 = x0 + wl / 2, ix1 = x1 - wr / 2, iz0 = z0 + wb / 2, iz1 = z1 - wt / 2;
    const bx0 = ix0 + SIDEWALK, bx1 = ix1 - SIDEWALK, bz0 = iz0 + SIDEWALK, bz1 = iz1 - SIDEWALK;
    const plan = { i, j, zone, type: '', slab: [ix0, iz0, ix1, iz1], inner: [bx0, bz0, bx1, bz1], blds: [], extras: [], cx, cz };
    const add = (ax0, az0, ax1, az1, h, style, col, extra) => {
      const b = { x: (ax0 + ax1) / 2, z: (az0 + az1) / 2, w: ax1 - ax0, d: az1 - az0, h, style, col, acc: null, roof: 'flat', id: i + '_' + j + '_' + plan.blds.length };
      if (extra) Object.assign(b, extra);
      plan.blds.push(b); return b;
    };
    const setDoor = (b, face, kind) => {
      const dx = [1, -1, 0, 0][face], dz = [0, 0, 1, -1][face];
      b.acc = { kind, face, x: b.x + dx * (b.w / 2), z: b.z + dz * (b.d / 2), seed: Math.floor(R() * 1e9) };
    };
    const lots = (lotW, depth) => {
      const out = [];
      const W = bx1 - bx0, D = bz1 - bz0;
      const nx = Math.max(1, Math.floor(W / lotW)), lw = W / nx;
      for (let k = 0; k < nx; k++) {
        out.push({ x0: bx0 + k * lw, x1: bx0 + (k + 1) * lw, z0: bz0, z1: bz0 + depth, face: 3 });
        out.push({ x0: bx0 + k * lw, x1: bx0 + (k + 1) * lw, z0: bz1 - depth, z1: bz1, face: 2 });
      }
      const Dm = D - 2 * depth;
      if (Dm > lotW * 0.6) {
        const nz = Math.max(1, Math.floor(Dm / lotW)), lz = Dm / nz;
        for (let k = 0; k < nz; k++) {
          out.push({ x0: bx0, x1: bx0 + depth, z0: bz0 + depth + k * lz, z1: bz0 + depth + (k + 1) * lz, face: 1 });
          out.push({ x0: bx1 - depth, x1: bx1, z0: bz0 + depth + k * lz, z1: bz0 + depth + (k + 1) * lz, face: 0 });
        }
      }
      return out;
    };
    const placeInLot = (L, along, depth, setback, jit) => {
      const f = L.face;
      if (f === 3 || f === 2) {
        const c = (L.x0 + L.x1) / 2 + jit, e = f === 3 ? L.z0 : L.z1;
        const cz2 = f === 3 ? e + setback + depth / 2 : e - setback - depth / 2;
        return [c - along / 2, cz2 - depth / 2, c + along / 2, cz2 + depth / 2];
      }
      const c = (L.z0 + L.z1) / 2 + jit, e = f === 1 ? L.x0 : L.x1;
      const cx2 = f === 1 ? e + setback + depth / 2 : e - setback - depth / 2;
      return [cx2 - depth / 2, c - along / 2, cx2 + depth / 2, c + along / 2];
    };
    const r0 = R();
    const old = zone === 'city' && cx < -200 && cz < -200;          // vieux quartier (rues commerçantes, façades anciennes)
    plan.old = old;
    const pickT = (tbl) => { let a = 0; for (const [t, w] of tbl) { a += w; if (r0 < a) return t; } return tbl[tbl.length - 1][0]; };
    if (zone === 'downtown') plan.type = pickT([['park', 0.04], ['mall', 0.05], ['hotel', 0.05], ['parkade', 0.05], ['civic', 0.025], ['hospital', 0.015], ['towers', 1]]);
    else if (old) plan.type = pickT([['park', 0.06], ['commercial', 0.34], ['hotel', 0.04], ['parkade', 0.03], ['civic', 0.025], ['school', 0.02], ['old', 1]]);
    else if (zone === 'city') plan.type = pickT([['park', 0.05], ['gas', 0.04], ['parking', 0.03], ['parkade', 0.04], ['hotel', 0.06], ['dealer', 0.05], ['garage', 0.04], ['mall', 0.03], ['hospital', 0.012], ['school', 0.03], ['civic', 0.012], ['commercial', 0.2], ['mixed', 1]]);
    else if (zone === 'industrial') plan.type = pickT([['parking', 0.06], ['garage', 0.14], ['dealer', 0.08], ['industrial', 1]]);
    else if (zone === 'rich') plan.type = r0 < 0.07 ? 'park' : 'villas';
    else if (zone === 'seafront') plan.type = 'seaside';
    else if (zone === 'c2center') plan.type = pickT([['plaza', 0.08], ['park', 0.04], ['hotel', 0.06], ['parkade', 0.03], ['civic', 0.02], ['med', 1]]);
    else if (zone === 'c2town') plan.type = pickT([['park', 0.05], ['plaza', 0.03], ['gas', 0.03], ['shops', 0.05], ['hotel', 0.05], ['school', 0.03], ['hospital', 0.01], ['garage', 0.03], ['med', 1]]);
    else if (zone === 'c2resi') plan.type = pickT([['park', 0.05], ['shops', 0.03], ['gas', 0.02], ['med', 0.18], ['villas', 0.6], ['houses', 1]]);
    else plan.type = pickT([['park', 0.05], ['gas', 0.035], ['apartments', d < 2600 ? 0.07 : 0], ['shops', 0.05], ['fastfood', 0.04], ['commercial', d < 2900 ? 0.06 : 0.02], ['garage', 0.025], ['dealer', d < 2600 ? 0.02 : 0], ['school', 0.03], ['houses', 1]]);
    if (typeof Monuments !== 'undefined') { const mon = Monuments.forBlock(i, j); if (mon) { plan.type = 'monument'; plan.mon = mon; } }   // v58 : place d'un monument
    if (this.isStation(i, j)) { plan.type = 'station'; this._stationPlan(plan, R, add, setDoor, { bx0, bx1, bz0, bz1, cx, cz, wl, wr, wb, wt }); return plan; }
    const T = plan.type;
    if (CityPlans[T] || T === 'old') {
      const o = { plan, R, add, setDoor, lots, placeInLot, bx0, bx1, bz0, bz1, cx, cz, d, zone };
      if (T === 'old') CityPlans.commercial(o, true); else CityPlans[T](o);
      return plan;
    }
    if (T === 'towers') {
      const nx = R() < 0.35 ? 1 : R() < 0.75 ? 2 : 3, nz = R() < 0.35 ? 1 : R() < 0.75 ? 2 : 3;
      const lw = (bx1 - bx0) / nx, ld = (bz1 - bz0) / nz;
      let doorDone = false;
      for (let a = 0; a < nx; a++) for (let c = 0; c < nz; c++) {
        const lx0 = bx0 + a * lw, lz0 = bz0 + c * ld;
        const hmax = lerp(270, 95, d / DOWNTOWN_R);
        const h = 42 + Math.pow(R(), 1.4) * hmax;
        const shrink = Math.min(3 + R() * Math.min(lw, ld) * 0.18, Math.min(lw, ld) * 0.3);   // jamais de bâtiment à profondeur négative
        if (R() < 0.4) {
          add(lx0 + 1, lz0 + 1, lx0 + lw - 1, lz0 + ld - 1, 10 + R() * 6, 1, pick(R, PAL.office));
          const s2 = Math.min(lw, ld) * 0.2;
          add(lx0 + s2, lz0 + s2, lx0 + lw - s2, lz0 + ld - s2, h, h > 60 && R() < 0.8 ? 0 : 1, pick(R, PAL.glass));
        } else {
          const b = add(lx0 + shrink, lz0 + shrink, lx0 + lw - shrink, lz0 + ld - shrink, h, h > 60 && R() < 0.75 ? 0 : 1, h > 60 ? pick(R, PAL.glass) : pick(R, PAL.office));
          if (!doorDone && R() < 0.45) { setDoor(b, R() < 0.5 ? (b.x < cx ? 1 : 0) : (b.z < cz ? 3 : 2), 'lobby'); doorDone = true; }
        }
      }
    } else if (T === 'mixed') {
      const hBase = lerp(55, 18, (d - DOWNTOWN_R) / (CITY_R - DOWNTOWN_R));
      const dep0 = 22 + R() * 6;
      if (bx1 - bx0 - 2 * dep0 > 16 && bz1 - bz0 - 2 * dep0 > 16) plan.extras.push({ t: 'court', r: [bx0 + dep0 + 1.5, bz0 + dep0 + 1.5, bx1 - dep0 - 1.5, bz1 - dep0 - 1.5] });
      for (const L of lots(17 + R() * 9, dep0)) {
        const h = 10 + Math.pow(R(), 1.5) * hBase + R() * 6;
        const style = R() < 0.5 ? 1 : 2;
        const b = add(L.x0 + 0.6, L.z0 + 0.6, L.x1 - 0.6, L.z1 - 0.6, h, style, style === 1 ? pick(R, PAL.office) : pick(R, PAL.resi));
        b.front = L.face; b.shop = R() < 0.7 ? BIZ_RETAIL[Math.floor(R() * BIZ_RETAIL.length)] : -1; b.awn = R(); if (b.shop >= 0) b.biz = b.shop;
        if (R() < 0.13) setDoor(b, L.face, R() < 0.6 ? 'shop' : 'lobby');
      }
    } else if (T === 'hotel') {
      const m = 8;
      const c2 = World.inCity2(cx, cz);
      const b = c2 ? add(bx0 + m, bz0 + m, bx1 - m, bz1 - m, 28 + R() * 30, 2, pick(R, [0xf6f3ec, 0xf2e3c6, 0xf4efe4]), { _fv: 1, _fs: R() * 0.999 }) : add(bx0 + m, bz0 + m, bx1 - m, bz1 - m, 55 + R() * 70, R() < 0.5 ? 0 : 1, pick(R, PAL.glass));
      setDoor(b, 3, 'lobby'); b.biz = bizOf('hotel', R); b.front = 3; b.bigSign = true; plan.place = { t: 'hotel', x: b.x, z: b.z - b.d / 2 - 3, biz: b.biz };
      plan.extras.push({ t: 'canopy', x: b.x, z: b.z - b.d / 2 - 3, w: 10, d: 6, h: 4 });
    } else if (T === 'gas') {
      const b = add(bx0 + 10, bz1 - 16, bx0 + 26, bz1 - 6, 4.6, 1, 0xe9e6df);
      setDoor(b, 3, 'shop'); b.biz = bizOf('gas', R); b.front = 3; b.shop = b.biz; plan.place = { t: 'gas', x: (bx0 + bx1) / 2 + 8, z: (bz0 + bz1) / 2 - 8, biz: b.biz };
      plan.extras.push({ t: 'canopy', x: (bx0 + bx1) / 2 + 8, z: (bz0 + bz1) / 2 - 8, w: 26, d: 16, h: 5.2, gas: true });
    } else if (T === 'parking') {
      plan.extras.push({ t: 'lot', r: [bx0, bz0, bx1, bz1] });
    } else if (T === 'park') {
      plan.extras.push({ t: 'park' });
    } else if (T === 'industrial') {
      const n = 1 + Math.floor(R() * 3), W = (bx1 - bx0) / n;
      for (let k = 0; k < n; k++) {
        const dep = (bz1 - bz0) * (0.45 + R() * 0.35);
        const zA = R() < 0.5 ? bz0 + 4 : bz1 - 4 - dep;
        const b = add(bx0 + k * W + 4, zA, bx0 + (k + 1) * W - 4, zA + dep, 8 + R() * 8, 4, pick(R, PAL.indus));
        if (R() < 0.22) setDoor(b, zA < cz ? 3 : 2, 'warehouse');
        b.front = zA < cz ? 3 : 2; b.dock = true;
      }
      plan.extras.push({ t: 'pave', r: [bx0 + 1, bz0 + 1, bx1 - 1, bz1 - 1] });
      plan.extras.push({ t: 'yard' });
    } else if (T === 'houses') {
      for (const L of lots(20 + R() * 3, 34)) {
        const along = 9 + R() * 4, dep = 8 + R() * 3;
        const floors = R() < 0.45 ? 2 : 1;
        const rc = placeInLot(L, along, dep, 6 + R() * 2, (R() - 0.5) * 2.5);
        const c2 = zone.startsWith('c2');
        const b = add(rc[0], rc[1], rc[2], rc[3], floors === 2 ? 6.0 : 3.4, 3, pick(R, c2 ? PAL.med : PAL.house), { roof: 'gable', roofCol: c2 ? pick(R, [0xb5543a, 0xc0603e, 0xa84c32]) : pick(R, PAL.roof), floors, front: L.face, mailbox: R() < 0.8 })
        // v43 : est de la ville : maisons américaines (clins de bois peints, toit en bardeaux, boîte aux lettres sur poteau)
        if (!c2 && cx > 150 && hash2(i, j, 6161) < 0.85) { const h3 = hash2(Math.round(b.x * 3), Math.round(b.z * 3), 6262); b.am = true; b.mat = 'clin'; b.col = PAL_AM.house[Math.floor(h3 * PAL_AM.house.length)]; b.roofCol = PAL_AM.roof[Math.floor(hash2(Math.round(b.x), Math.round(b.z), 6363) * PAL_AM.roof.length)]; };
        if (R() < 0.14) setDoor(b, L.face, floors === 2 ? 'house2' : 'house');
        // v31 : vraies maisons — aile en L, garage accolé, véranda, lucarnes (tirages séparés : le reste du quartier ne bouge pas)
        const H2 = (k) => hash2(Math.round(b.x * 3) + k * 131, Math.round(b.z * 3), 4100 + k);
        const ext = houseAnnexes(b, L, along, dep, H2, add);
        if (R() < 0.45) {
          // voiture dans l'allée (devant le garage s'il y en a un)
          const f = L.face, sb = 2.6;
          let px = b.x, pz = b.z, yaw = 0;
          if (f === 3) { pz = b.z - b.d / 2 - sb; px = b.x + b.w * 0.25; yaw = 0; }
          if (f === 2) { pz = b.z + b.d / 2 + sb; px = b.x - b.w * 0.25; yaw = Math.PI; }
          if (f === 1) { px = b.x - b.w / 2 - sb; pz = b.z - b.d * 0.25; yaw = Math.PI / 2; }
          if (f === 0) { px = b.x + b.w / 2 + sb; pz = b.z + b.d * 0.25; yaw = -Math.PI / 2; }
          if (f === 3 || f === 2) yaw = 0; else yaw = Math.PI / 2;
          if (ext.carAt) { px = ext.carAt[0]; pz = ext.carAt[1]; }
          plan.extras.push({ t: 'pcar', x: px, z: pz, yaw });
        }
        if (ext.drive) plan.extras.push({ t: 'drive', r: ext.drive, face: L.face });
        plan.extras.push({ t: 'hedge', r: [L.x0, L.z0, L.x1, L.z1], face: L.face });
      }
    } else if (T === 'villas') {
      for (const L of lots(40 + R() * 6, 46)) {
        const along = 15 + R() * 7, dep = 11 + R() * 4;
        const floors = R() < 0.5 ? 2 : 1;
        const modern = R() < 0.4;
        const rc = placeInLot(L, along, dep, 9 + R() * 3, (R() - 0.5) * 4);
        const b = add(rc[0], rc[1], rc[2], rc[3], floors === 2 ? 7.0 : 3.8, 3, modern ? 0xf4f2ee : pick(R, PAL.house), { roof: modern ? 'flat' : 'gable', roofCol: pick(R, PAL.roof), floors });
        if (R() < 0.2) setDoor(b, L.face, floors === 2 ? 'house2' : 'house');
        // v31 : villas — classiques à toit en croupe et portique, contemporaines en volumes décalés (étage en porte-à-faux, grandes baies)
        b.front = L.face; b.villa = true;
        const H2 = (k) => hash2(Math.round(b.x * 3) + k * 137, Math.round(b.z * 3), 4200 + k);
        if (modern) villaModern(b, L, H2, add); else { b.roof = 'hip'; b.portico = H2(1) < 0.7; b.mat = H2(2) < 0.5 ? 'enduit' : H2(2) < 0.8 ? 'pierre' : 'crepi'; if (H2(3) < 0.5) houseAnnexes(b, L, along, dep, H2, add, true); }
        // piscine derrière
        const f = L.face; const pw = 8, pd = 4.5;
        let px = b.x, pz = b.z;
        if (f === 3) pz = b.z + b.d / 2 + 6; if (f === 2) pz = b.z - b.d / 2 - 6;
        if (f === 1) px = b.x + b.w / 2 + 6; if (f === 0) px = b.x - b.w / 2 - 6;
        plan.extras.push({ t: 'pool', x: px, z: pz, w: (f === 3 || f === 2) ? pw : pd, d: (f === 3 || f === 2) ? pd : pw });
        plan.extras.push({ t: 'hedge', r: [L.x0, L.z0, L.x1, L.z1], face: L.face });
      }
    } else if (T === 'apartments') {
      const n = 2 + Math.floor(R() * 2), D = (bz1 - bz0) / n;
      for (let k = 0; k < n; k++) {
        const z0b = bz0 + k * D + 4, z1b = z0b + Math.min(16, D - 8);
        const b = add(bx0 + 5, z0b, bx1 - 5, z1b, 15 + R() * 20, 2, pick(R, PAL.resi));
        if (k === 0 && R() < 0.4) setDoor(b, 3, 'lobby');
      }
    } else if (T === 'shops') {
      const b = add(bx0 + 4, bz1 - 20, bx1 - 4, bz1 - 4, 5.5, 1, pick(R, PAL.office));
      setDoor(b, 3, 'shop'); b.biz = bizOf('supermarket', R); b.front = 3; b.bigSign = true; plan.place = { t: 'shop', x: b.x, z: b.z - b.d / 2 - 2, biz: b.biz };
      plan.extras.push({ t: 'carts', x: b.x - 12, z: b.z - b.d / 2 - 5 });
      plan.extras.push({ t: 'lot', r: [bx0 + 4, bz0 + 2, bx1 - 4, bz1 - 26] });
    }
    return plan;
  },
  /* commissariats : un près du départ, les autres répartis en ville et en banlieue */
  isStation(i, j) {
    if (i === 3 && j === 1) return true;
    const cx = i * B + B / 2, cz = j * B + B / 2, z = this.zoneOf(cx, cz);
    if (z !== 'city' && z !== 'suburb' && z !== 'downtown') return false;
    const h = hash2(i, j, 555); if (h > 0.035) return false;
    for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) {
      if (!a && !b) continue;
      if (i + a === 3 && j + b === 1) return false;
      if (hash2(i + a, j + b, 555) < h) return false;
    }
    return true;
  },
  _stationPlan(plan, R, add, setDoor, o) {
    const { bx0, bx1, bz0, bz1, cx, cz } = o;
    const widths = [o.wr, o.wl, o.wt, o.wb];                     // faces 0:+x 1:-x 2:+z 3:-z
    let face = 0; for (let k = 1; k < 4; k++) if (widths[k] > widths[face]) face = k;
    const spanV = face < 2 ? bx1 - bx0 : bz1 - bz0, spanU = face < 2 ? bz1 - bz0 : bx1 - bx0;
    const W2 = (u, v) => face === 0 ? [bx1 - v, cz + u] : face === 1 ? [bx0 + v, cz - u] : face === 2 ? [cx - u, bz1 - v] : [cx + u, bz0 + v];
    const yawOut = [Math.PI / 2, -Math.PI / 2, 0, Math.PI][face];
    const rect = (u0, v0, u1, v1) => { const a = W2(u0, v0), b = W2(u1, v1); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; };
    const r = rect(-23, 2.5, 23, 24);
    const bld = add(r[0], r[1], r[2], r[3], 14.5, 1, 0xb8b1a3, { station: true });
    setDoor(bld, face, 'station');
    plan.station = { face, yawOut };
    const at = (u, v) => { const p = W2(u, v); return { x: p[0], z: p[1] }; };
    plan.extras.push(Object.assign({ t: 'policeSign', yaw: yawOut }, at(0, 2.35)));
    plan.extras.push(Object.assign({ t: 'flag', yaw: yawOut }, at(-11, 1.0)));
    plan.extras.push(Object.assign({ t: 'flag', yaw: yawOut }, at(11, 1.0)));
    // parking clos avec voitures de patrouille
    const lot = rect(-spanU / 2 + 3, 28, spanU / 2 - 3, spanV - 3);
    const cars = [];
    for (let k = 0; k < 7; k++) for (const v of [33, 47]) { if (R() < 0.35) continue; const p = at(-spanU / 2 + 9 + k * 3.3, v); cars.push({ x: p.x, z: p.z, yaw: yawOut + (v === 47 ? Math.PI : 0), unit: Math.floor(R() * 10) }); }
    const lines = []; for (const v of [33, 47]) for (let k = 0; k <= 7; k++) { const u = -spanU / 2 + 9 + k * 3.3 - 1.65; lines.push(rect(u - 0.05, v - 2.5, u + 0.05, v + 2.5)); }
    plan.extras.push({ t: 'policeLot', r: lot, cars, lines });
    const fence = [];
    const fl = (u0, v0, u1, v1) => fence.push(rect(u0, v0, u1, v1));
    fl(-spanU / 2 + 1.5, spanV - 1.6, spanU / 2 - 1.5, spanV - 1.4); fl(-spanU / 2 + 1.4, 26, -spanU / 2 + 1.6, spanV - 1.5); fl(spanU / 2 - 1.6, 26, spanU / 2 - 1.4, spanV - 1.5);
    plan.extras.push({ t: 'fence', parts: fence });
    // agents : de part et d'autre de l'entrée, ronde vers le parking ; point de sortie sur la route
    const roadW = widths[face];
    const ex = at(0, -(SIDEWALK + roadW / 2 - 2.4));
    plan.station.guards = [Object.assign({ yaw: yawOut }, at(-3.2, 1.2)), Object.assign({ yaw: yawOut }, at(3.4, 1.0))];
    plan.station.path = [at(5, 1.3), at(spanU / 2 - 5, 26), at(-spanU / 2 + 6, 26)];
    plan.station.exit = { x: ex.x, z: ex.z, yaw: yawOut };
    plan.station.door = at(0, 0.5);
  },
  /* fermes isolées aux carrefours de campagne */
  farmAt(i, j) {
    if (mod(i, 8) !== 0 || mod(j, 8) !== 0) return null;
    if (this.urb(i * B, j * B) <= S_EDGE) return null;
    if (hash2(i, j, 5) > 0.45 || Hub.excl(i * B, j * B, 140)) return null;
    const R = rng(Math.floor(hash2(i, j, 6) * 4294967295));
    const qx = R() < 0.5 ? 1 : -1, qz = R() < 0.5 ? 1 : -1;
    const hx = i * B + qx * 30, hz = j * B + qz * 26;
    const h = this.terrainFlat(hx, hz);
    if (h < WATER + 1.5) return null;
    const house = { x: hx, z: hz, w: 11, d: 9, h: 6, style: 3, col: pick(R, PAL.house), roof: 'gable', roofCol: pick(R, PAL.roof), floors: 2, id: 'farm' + i + '_' + j, base: h, mat: R() < 0.55 ? 'moellons' : 'crepi' };
    const face = qz > 0 ? 3 : 2;
    house.acc = { kind: 'house2', face, x: hx, z: hz + (face === 3 ? -4.5 : 4.5), seed: Math.floor(R() * 1e9) };
    const bx = hx + qx * 22, bz = hz + qz * 4;
    if (Scenic.edgeDist(hx, hz) < 26 || Scenic.edgeDist(bx, bz) < 28) return null;   // v40 : pas de ferme sur une route courbe
    if (!(this.segExists(i, j, 0) || this.segExists(i, j - 1, 0) || this.segExists(j, i, 1) || this.segExists(j, i - 1, 1))) return null;   // ni au bout d'un chemin supprimé
    const barn = { x: bx, z: bz, w: 14, d: 18, h: 7, style: 4, col: 0x8e2f24, roof: 'gable', roofCol: 0x4a4d52, mat: 'bardage', id: 'barn' + i + '_' + j, base: this.terrainFlat(bx, bz) };
    // posés au point le plus bas de leur emprise (jamais en l'air sur un terrain en pente)
    for (const b of [house, barn]) for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.base = Math.min(b.base, this.terrainFlat(b.x + u * b.w / 2, b.z + v * b.d / 2));
    return [house, barn];
  },
};
