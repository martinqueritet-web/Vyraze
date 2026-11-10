'use strict';
/* =====================================================================
   Module 01b : massif entre les deux villes et route de montagne (v28)
   Massif : crête principale (versant sud doux, versant nord en falaise), un col, un plateau au nord,
   un éperon rocheux (traversé en tunnel) et une gorge (franchie par un viaduc).
   ===================================================================== */
const MASSIF = { x0: -4300, x1: 900, z0: 3950, z1: 8500 };   // v37 : massif rogné à l'ouest (l'île s'arrête vers x = -4 900)
const Massif = {
  /* présence du massif (0 → 1) */
  mask(x, z) {
    if (x < MASSIF.x0 || x > MASSIF.x1 || z < MASSIF.z0 || z > MASSIF.z1) return 0;
    return smooth(MASSIF.x0, MASSIF.x0 + 1200, x) * smooth(MASSIF.x1, MASSIF.x1 - 1050, x) * smooth(MASSIF.z0, MASSIF.z0 + 950, z) * smooth(MASSIF.z1, MASSIF.z1 - 600, z);
  },
  ridgeZ(x) { return 6250 + 150 * Math.sin(x / 700) + 60 * Math.sin(x / 230); },
  gorgeZ(x) { return 7250 + 60 * Math.sin(x / 400); },
  h(x, z) {
    const m = this.mask(x, z); if (m <= 0) return 0;
    // crête principale : versant sud large, versant nord abrupt (falaise)
    const dz = z - this.ridgeZ(x);
    const prof = dz < 0 ? Math.exp(-(dz / 720) * (dz / 720)) : Math.exp(-(dz / 250) * (dz / 250));
    const rn = 1 - Math.abs(vnoise(x / 900 + 4.1, z / 900 - 2.2, 91)); const rn2 = 1 - Math.abs(vnoise(x / 260, z / 260, 92));
    let ridge = 260 + 130 * rn * rn + 25 * rn2;
    ridge -= 235 * Math.exp(-((x + 1700) / 430) * ((x + 1700) / 430));      // le col (passage de la route)
    let h = prof * ridge;
    // plateau au nord de la crête, vers la ville côtière
    const plat = (108 + 8 * vnoise(x / 400, z / 400, 93)) * smooth(6250, 6550, z) * smooth(8300, 7750, z);
    h = Math.max(h, plat);
    // éperon rocheux nord-sud (la route le traverse en tunnel)
    const sx = x + 450 + 40 * Math.sin(z / 150);
    const spur = 195 * Math.exp(-(sx / 170) * (sx / 170)) * smooth(6350, 6620, z) * smooth(7130, 6880, z);
    h = Math.max(h, spur);
    // gorge encaissée d'est en ouest (franchie par le viaduc)
    const gd = Math.abs(z - this.gorgeZ(x)), gorge = (1 - smooth(40, 115, gd)) * smooth(6600, 6900, z);
    h = lerp(h, 12 + 4 * vnoise(x / 120, z / 120, 94), gorge);
    // roche : petites aspérités
    h += 6 * fbm(x / 140, z / 140, 3, 95) * smooth(30, 140, h);
    return h * m;
  },
};

/* ------------------------- route de montagne ------------------------- */
/* points de passage [x, z, type] ; type du tronçon qui commence à ce point :
   hill (vallonné), hair (lacets), col, corn (corniche), tun (tunnel), via (viaduc) */
const SCENIC_PTS = [
  // sortie de la ville : routes vallonnées entre les collines
  [-1440, 3840, 'hill'], [-1440, 3990, 'hill'], [-1330, 4230, 'hill'], [-1560, 4480, 'hill'], [-1430, 4760, 'hill'], [-1350, 4930, 'hair'],
  // versant sud : lacets dans le couloir du col (x de -2 050 à -1 350)
  [-1980, 5060, 'hair'], [-2050, 5085, 'hair'], [-2065, 5135, 'hair'], [-2010, 5170, 'hair'],
  [-1420, 5290, 'hair'], [-1350, 5315, 'hair'], [-1335, 5365, 'hair'], [-1390, 5400, 'hair'],
  [-1980, 5520, 'hair'], [-2050, 5545, 'hair'], [-2065, 5595, 'hair'], [-2010, 5630, 'hair'],
  [-1420, 5750, 'hair'], [-1350, 5775, 'hair'], [-1335, 5825, 'hair'], [-1390, 5860, 'col'],
  [-1700, 6020, 'corn'],
  // versant nord : corniche taillée dans la falaise (altitude du relief = altitude de la route)
  [-1600, 6117, 'corn'], [-1450, 6282, 'corn'], [-1300, 6329, 'corn'], [-1150, 6383, 'corn'], [-1000, 6402, 'corn'], [-850, 6408, 'corn'], [-720, 6440, 'hill'],
  // plateau, tunnel sous l'éperon
  [-660, 6560, 'tun'], [-280, 6625, 'hill'], [-160, 6700, 'hill'], [-95, 6860, 'via'],
  // viaduc au-dessus de la gorge
  [-90, 7420, 'hill'],
  // descente vers la ville côtière : deux grandes épingles
  [-500, 7560, 'hill'], [-980, 7690, 'hill'], [-1050, 7735, 'hill'], [-1030, 7790, 'hill'], [-600, 7900, 'hill'], [-170, 8000, 'hill'], [-110, 8050, 'hill'],
  [-140, 8110, 'hill'], [-520, 8240, 'hill'], [-420, 8420, 'hill'], [-80, 8530, 'hill'], [80, 8620, 'hill'],
  // v37 : la ville côtière est maintenant à l'est : la route longe le pied du massif jusqu'à son entrée ouest
  [500, 8680, 'hill'], [1000, 8690, 'hill'], [1500, 8660, 'hill'], [1800, 8640, 'hill'], [1920, 8640, 'hill'],
];
/* =====================================================================
   v40 : réseau de routes courbes (CurveNet). La route de montagne n'est plus seule :
   route des collines (ouest), corniche (côte est), routes de l'aéroport et du port,
   allées des grands parcs en ville. Chaque route part d'un carrefour de la grille
   (dans l'axe d'une rue qu'elle remplace) et arrive à un autre : GPS et circulation
   les empruntent comme des tronçons ordinaires.
   ===================================================================== */
const GRAND_PARKS = [   // îlots (inclus) transformés en un seul parc traversé par une allée courbe
  { i0: 9, i1: 11, j0: 9, j1: 11, name: 'Parc des Tilleuls' },
  { i0: -21, i1: -18, j0: 17, j1: 19, name: 'Parc des Sources' },
];
const CurveNet = {
  defs: null, rm: null,
  key(line, k, ax) { return ((line + 2000) * 4000 + (k + 2000)) * 2 + ax; },
  removed(line, k, ax) { if (!this.rm) this.init(); return this.rm.has(this.key(line, k, ax)); },
  park(i, j) { for (const P of GRAND_PARKS) if (i >= P.i0 && i <= P.i1 && j >= P.j0 && j <= P.j1) return P; return null; },
  parkAt(x, z) { return this.park(Math.floor(x / B), Math.floor(z / B)); },
  /* extrémités de routes courbes à un carrefour : { r, end (0 départ, 1 arrivée), ax, dir (sens dans lequel la route quitte le carrefour) } */
  endsAt(i, j) { if (!this.ends) { this.init(); this.ends = new Map(); this.defs.forEach((d, r) => { for (const [n, end] of [[d.a, 0], [d.b, 1]]) { const k = n.i * 100003 + n.j; let L = this.ends.get(k); if (!L) this.ends.set(k, L = []); L.push({ r, end, ax: n.ax, dir: n.dir, i: n.i, j: n.j }); } }); } return this.ends.get(i * 100003 + j) || _noEnds; },
  /* arêtes du graphe du GPS : du carrefour (i, j) vers l'autre bout de chaque route courbe qui y commence */
  adj(i, j) {
    const L = this.endsAt(i, j); if (!L.length) return L;
    if (!Scenic.ready) Scenic.near(0, 0, 1, []);
    return L.map(e => { const d = this.defs[e.r], o = e.end === 0 ? d.b : d.a; return { to: [o.i, o.j], len: Scenic.roads[e.r].len, r: e.r, fwd: e.end === 0 }; });
  },
  init() {
    if (this.defs) return;
    const D = this.defs = [], rm = this.rm = new Set();
    const del = (line, k0, k1, ax) => { for (let k = k0; k <= k1; k++) rm.add(this.key(line, k, ax)); };
    const nd = (i, j, ax, dir) => ({ i, j, ax, dir });
    // route de montagne (v28) : du périphérique nord (x = -1 440) à l'entrée ouest de la ville côtière
    D.push({ name: 'Route du col', kind: 'mount', pts: SCENIC_PTS, a: nd(-12, 32, 0, 1), b: nd(16, 72, 1, -1), e0: 0, e1: 0, hw: 4.2, speed: 16 });
    // tronçon sinueux entre deux carrefours d'une même ligne (x = L pour ax = 0) : décalage latéral off(t), nul et tangent aux extrémités
    const along = (ax, L, sa, sb, off) => { const P = [], n = Math.ceil(Math.abs(sb - sa) / 40); for (let k = 0; k <= n; k++) { const t = k / n, s = lerp(sa, sb, t), o = off(t, s); P.push(ax === 0 ? [L + o, s, 'hill'] : [s, L + o, 'hill']); } return P; };
    const env = (t) => { const a = Math.sin(Math.PI * t); return a * a; };
    // ---- campagne ouest : route des collines (i = -40), quatre tronçons de 1,9 km entre les chemins conservés ----
    del(-40, -32, 31, 0);
    for (const j of [-24, -8, 8, 24]) del(j, -46, -33, 1);   // chemins intermédiaires supprimés (ils ne mèneraient plus nulle part)
    [-32, -16, 0].forEach((j, q) => {
      const ph = [0.3, 2.1, 4.0, 5.4][q], A = [330, 420, 300, 380][q], A2 = [140, 90, 170, 120][q];
      D.push({ name: 'Route des Collines', kind: 'country', pts: along(0, -40 * B, j * B, (j + 16) * B, (t) => env(t) * (A * (0.55 + 0.45 * Math.sin(Math.PI * 2 * t + ph)) + A2 * Math.sin(Math.PI * 5 * t + ph * 1.7))), a: nd(-40, j, 0, 1), b: nd(-40, j + 16, 0, -1), hw: 4.0, speed: 19 });
    });
    // dernier tronçon : le lac du nord-ouest est contourné par l'ouest, arrivée au carrefour par le chemin j = 32 (venant de l'ouest)
    del(32, -44, -41, 1);
    D.push({ name: 'Route des Collines', kind: 'country', pts: [[-4800, 1920], [-4800, 1960], [-4800, 2010], [-4760, 2160], [-4610, 2330], [-4580, 2520], [-4720, 2700], [-4930, 2850], [-5080, 3020], [-5110, 3250], [-5090, 3480], [-5080, 3680], [-5020, 3800], [-4930, 3840], [-4870, 3840], [-4840, 3840], [-4800, 3840]].map(p => [p[0], p[1], 'hill']), a: nd(-40, 16, 0, 1), b: nd(-40, 32, 1, -1), hw: 4.0, speed: 19 });
    // ---- corniche (côte est, i = 40) : la route suit le rivage à ~90 m de l'eau ----
    del(40, -32, 31, 0);
    for (const j of [-24, -8, 8, 24]) del(j, 32, 46, 1);
    const coastX = (z) => { let x = 5900; while (x > 4300 && World.shoreS(x, z) > -95) x -= 10; return x; };
    [-32, -16, 0, 16].forEach((j) => {
      const za = j * B, zb = (j + 16) * B, cx = [];
      for (let z = za; z <= zb; z += 40) cx.push(coastX(z));
      const sm = cx.map((v, k) => { let s2 = 0, w = 0; for (let o = -3; o <= 3; o++) { const q = clamp(k + o, 0, cx.length - 1); s2 += cx[q]; w++; } return s2 / w; });
      D.push({ name: 'Corniche', kind: 'coast', pts: along(0, 40 * B, za, zb, (t) => { const k = clamp(Math.round(t * (sm.length - 1)), 0, sm.length - 1); const w = smooth(0, 0.22, t) * smooth(1, 0.78, t); return w * clamp(sm[k] - 40 * B, -250, 420); }), a: nd(40, j, 0, 1), b: nd(40, j + 16, 0, -1), hw: 4.2, speed: 20, rails: true });
    });
    // ---- route de l'aéroport : du périphérique sud (x = 960) au boulevard de la zone (z = -5 760, x = 1 920) ----
    del(8, -40, -33, 0); del(16, -40, -33, 0); del(-40, 0, 23, 1);
    D.push({ name: 'Route de l’Aéroport', kind: 'country', pts: [[960, -3840], [960, -3880], [960, -3930], [1010, -4060], [1260, -4170], [1560, -4160], [1820, -4280], [1900, -4480], [1700, -4700], [1380, -4820], [1240, -5000], [1390, -5200], [1700, -5300], [1900, -5450], [1920, -5620], [1920, -5700], [1920, -5760]].map(p => [p[0], p[1], 'hill']), a: nd(8, -32, 0, -1), b: nd(16, -48, 0, 1), hw: 4.4, speed: 20 });
    // ---- route du port : du périphérique sud (x = -2 880) à la rue nord-sud de la zone industrielle (x = -1 920) ----
    del(-24, -40, -33, 0); del(-40, -24, -17, 1);
    D.push({ name: 'Route du Port', kind: 'country', pts: [[-2880, -3840], [-2880, -3880], [-2880, -3930], [-2830, -4080], [-2650, -4180], [-2450, -4150], [-2280, -4260], [-2290, -4460], [-2420, -4620], [-2330, -4760], [-2120, -4800], [-1990, -4800], [-1950, -4800], [-1920, -4800]].map(p => [p[0], p[1], 'hill']), a: nd(-24, -32, 0, -1), b: nd(-16, -40, 1, -1), hw: 4.4, speed: 18 });
    // ---- grands parcs : rues intérieures supprimées, allée courbe d'ouest en est ----
    for (const P of GRAND_PARKS) {
      for (let i = P.i0 + 1; i <= P.i1; i++) del(i, P.j0, P.j1, 0);
      for (let j = P.j0 + 1; j <= P.j1; j++) del(j, P.i0, P.i1, 1);
      const ja = P.j0 + 1, jb = P.j1, xa = P.i0 * B, xb = (P.i1 + 1) * B, za = ja * B, zb = jb * B, Wd = xb - xa, Hd = (P.j1 + 1 - P.j0) * B;
      const pts = []; const n = Math.ceil(Wd / 20);
      for (let k = 0; k <= n; k++) { const t = k / n, x = lerp(xa, xb, t), base = lerp(za, zb, smooth(0.1, 0.9, t)), amp = Math.min(Hd * 0.32, 115) * env(t) * Math.sin(Math.PI * 2 * t * (Wd > 400 ? 1.5 : 1.25) + 0.4); pts.push([x, base + amp, 'park']); }
      D.push({ name: 'Allée du ' + P.name, kind: 'park', pts, a: nd(P.i0, ja, 1, 1), b: nd(P.i1 + 1, jb, 1, -1), hw: 3.6, speed: 9, city: true });
    }
  },
};
const Scenic = {
  hw: 4.2,            // demi-largeur de chaussée la plus grande (2 voies de 3,5 m + accotements) ; chaque route a la sienne
  plat: 11,           // demi-largeur de la plate-forme plane (le terrain ne traverse jamais la route)
  ready: false, S: null, cell: 40, grid: null, len: 0, roads: [],
  /* spline centripète (Catmull-Rom) puis rééchantillonnage à pas régulier (2,5 m) */
  spline(P) {
    const out = [];
    const tj = (a, b) => Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]), 0.5) + 1e-4;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
      const L = Math.hypot(c[0] - b[0], c[1] - b[1]), n = Math.max(2, Math.ceil(L / 3));
      const t0 = 0, t1 = t0 + tj(a, b), t2 = t1 + tj(b, c), t3 = t2 + tj(c, d);
      for (let k = 0; k < n; k++) {
        const u = t1 + (t2 - t1) * k / n;
        const Lp = (p, q, ta, tb) => [(tb - u) / (tb - ta) * p[0] + (u - ta) / (tb - ta) * q[0], (tb - u) / (tb - ta) * p[1] + (u - ta) / (tb - ta) * q[1]];
        const A1 = Lp(a, b, t0, t1), A2 = Lp(b, c, t1, t2), A3 = Lp(c, d, t2, t3), B1 = Lp(A1, A2, t0, t2), B2 = Lp(A2, A3, t1, t3), C = Lp(B1, B2, t1, t2);
        out.push({ x: C[0], z: C[1], tag: b[2] });
      }
    }
    out.push({ x: P[P.length - 1][0], z: P[P.length - 1][1], tag: P[P.length - 1][2] });
    const acc = [0]; for (let i = 1; i < out.length; i++) acc.push(acc[i - 1] + Math.hypot(out[i].x - out[i - 1].x, out[i].z - out[i - 1].z));
    const tot = acc[acc.length - 1], m = Math.ceil(tot / 2.5), res = []; let j = 0;
    for (let k = 0; k <= m; k++) { const sk = tot * k / m; while (j < out.length - 2 && acc[j + 1] < sk) j++; const t = (sk - acc[j]) / Math.max(1e-6, acc[j + 1] - acc[j]); res.push({ x: lerp(out[j].x, out[j + 1].x, t), z: lerp(out[j].z, out[j + 1].z, t), tag: out[j].tag }); }
    return res;
  },
  build() {
    CurveNet.init();
    const S = []; let gs = 0;
    CurveNet.defs.forEach((d, r) => {
      const pts = this.spline(d.pts), i0 = S.length;
      const R = Object.assign({ id: r, plat: d.city ? d.hw + 1 : this.plat, lift: d.city ? 0.025 : 0.12, offs: [d.hw > 4 ? 2.2 : 1.85] }, d);
      let s = 0;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (i) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        p.ls = s; p.s = gs + s; p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; p.r = r;
        S.push(p);
      }
      R.i0 = i0; R.i1 = S.length - 1; R.len = s; R.s0 = gs;
      // virages : courbure (rad/m) pour les marquages (ligne continue) et la vitesse de la circulation
      for (let i = i0; i <= R.i1; i++) { const a = S[Math.max(i0, i - 4)], b = S[Math.min(R.i1, i + 4)]; let da = Math.atan2(b.tx, b.tz) - Math.atan2(a.tx, a.tz); da = Math.atan2(Math.sin(da), Math.cos(da)); S[i].k = da / Math.max(1, b.ls - a.ls); }
      // garde aux extrémités : la chaussée commence au bord du carrefour (sous lequel la grille est déjà dessinée)
      const trim = (n) => { const x = n.i * B, z = n.j * B, dd = World.urb(x, z); return d.kind === 'mount' ? 0 : Math.max(World.roadInfo(n.ax === 0 ? n.j : n.i, dd).w, World.roadInfo(n.ax === 0 ? n.i : n.j, dd).w) / 2 - 0.3; };
      R.trim0 = trim(d.a); R.trim1 = trim(d.b);
      this.roads.push(R); gs += s + 100000;
    });
    this.S = S; this.len = gs;
    for (const R of this.roads) this.profile(R);
    this.index();
    this.ready = true;
  },
  /* altitude : relief lissé le long du tracé, pente plafonnée ; tunnel et viaduc en ligne droite ;
     aux extrémités, raccord exact à la hauteur de la route de la grille */
  gridH(x, z) { const u = World.urb(x, z); return u <= S_EDGE ? 0 : u <= S_EDGE + 20 ? Math.max(World.terrainRaw(x, z), WATER + 1.4) : Math.max(World.roadField(x, z), WATER + 1.4); },
  profile(Rd) {
    const S = this.S, o = Rd.i0, n = Rd.i1 - Rd.i0 + 1, raw = new Float32Array(n), P = (i) => S[o + i];
    if (Rd.city) { for (let i = 0; i < n; i++) { P(i).e = 0; P(i).raw = 0; } return; }
    for (let i = 0; i < n; i++) raw[i] = Math.max(World.terrainRaw(P(i).x, P(i).z), WATER + 1.4);
    let e = new Float32Array(n);
    for (let i = 0; i < n; i++) { let sum = 0, w = 0; for (let k = -24; k <= 24; k++) { const j = clamp(i + k, 0, n - 1), ww = 25 - Math.abs(k); sum += raw[j] * ww; w += ww; } e[i] = sum / w; }
    for (const tag of ['tun', 'via']) {
      let i = 0;
      while (i < n) {
        if (P(i).tag !== tag) { i++; continue; }
        let j = i; while (j < n && P(j).tag === tag) j++;
        const a = Math.max(0, i - 1), b = Math.min(n - 1, j);
        for (let k = i; k < j; k++) P(k).span = [P(a).s, P(b).s];
        for (let k = a; k <= b; k++) e[k] = lerp(e[a], e[b], (P(k).s - P(a).s) / Math.max(1, P(b).s - P(a).s));
        i = j;
      }
    }
    const h0 = Rd.e0 !== undefined ? Rd.e0 : this.gridH(P(0).x, P(0).z), h1 = Rd.e1 !== undefined ? Rd.e1 : this.gridH(P(n - 1).x, P(n - 1).z);
    const G = 0.1;
    e[0] = h0; e[n - 1] = h1;
    for (let pass = 0; pass < 40; pass++) {
      for (let i = 1; i < n; i++) { const ds = P(i).s - P(i - 1).s; e[i] = clamp(e[i], e[i - 1] - G * ds, e[i - 1] + G * ds); }
      for (let i = n - 2; i >= 0; i--) { const ds = P(i + 1).s - P(i).s; e[i] = clamp(e[i], e[i + 1] - G * ds, e[i + 1] + G * ds); }
    }
    const e2 = new Float32Array(n); for (let i = 0; i < n; i++) { let sum = 0, w = 0; for (let k = -8; k <= 8; k++) { const j = clamp(i + k, 0, n - 1); sum += e[j]; w++; } e2[i] = sum / w; }
    e2[0] = h0; e2[n - 1] = h1;
    // raccord aux routes de la grille : les 60 premiers et derniers mètres (dans l'axe de la rue) suivent son profil
    const outA = World.urb(P(0).x, P(0).z) > S_EDGE + 20, outB = World.urb(P(n - 1).x, P(n - 1).z) > S_EDGE + 20;
    if (Rd.kind !== 'mount') for (let i = 0; i < n; i++) { const p = P(i), w = Math.max(outA ? smooth(70, 25, p.ls) : 0, outB ? smooth(70, 25, Rd.len - p.ls) : 0); if (w > 0) e2[i] = lerp(e2[i], this.gridH(p.x, p.z), w); }
    for (let i = 0; i < n; i++) { P(i).e = e2[i]; P(i).raw = raw[i]; }
  },
  /* grille d'accès rapide : segments proches de chaque case de 40 m */
  index() {
    const g = new Map(), c = this.cell, S = this.S;
    for (let i = 0; i < S.length - 1; i++) {
      const a = S[i], b = S[i + 1]; if (a.r !== b.r) continue;
      const R = this.roads[a.r].plat + 70;
      const x0 = Math.floor((Math.min(a.x, b.x) - R) / c), x1 = Math.floor((Math.max(a.x, b.x) + R) / c), z0 = Math.floor((Math.min(a.z, b.z) - R) / c), z1 = Math.floor((Math.max(a.z, b.z) + R) / c);
      for (let X = x0; X <= x1; X++) for (let Z = z0; Z <= z1; Z++) { const k = X * 100003 + Z; let L = g.get(k); if (!L) g.set(k, L = []); L.push(i); }
    }
    this.grid = g;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of S) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    this.box = [x0 - 90, z0 - 90, x1 + 90, z1 + 90];
    for (const R of this.roads) { let a = 1e9, b = 1e9, c2 = -1e9, d = -1e9; for (let i = R.i0; i <= R.i1; i++) { const p = S[i]; a = Math.min(a, p.x); b = Math.min(b, p.z); c2 = Math.max(c2, p.x); d = Math.max(d, p.z); } R.box = [a - 90, b - 90, c2 + 90, d + 90]; }
    { let a = 1e9, b = 1e9, c2 = -1e9, d = -1e9; for (const p of S) if (p.tag === 'tun') { a = Math.min(a, p.x); b = Math.min(b, p.z); c2 = Math.max(c2, p.x); d = Math.max(d, p.z); } this.tunBox = a < 1e9 ? [a - 30, b - 30, c2 + 30, d + 30] : null; const t = S.find(p => p.tag === 'tun'); this.tunSpan = t ? t.span : null; }
  },
  /* tronçons de route proches de (x, z) : un par « passage » (les lacets voisins comptent séparément) */
  near(x, z, maxD, out) {
    out.length = 0;
    if (!this.ready) { if (this.building) return out; this.building = true; this.build(); }
    const B0 = this.box; if (x < B0[0] || x > B0[2] || z < B0[1] || z > B0[3]) return out;
    const L = this.grid.get(Math.floor(x / this.cell) * 100003 + Math.floor(z / this.cell)); if (!L) return out;
    const S = this.S, cand = [];
    for (const i of L) {
      const a = S[i], b = S[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1), px = a.x + dx * t, pz = a.z + dz * t;
      const d = Math.hypot(x - px, z - pz); if (d > maxD) continue;
      const lat = (x - px) * (-dz) + (z - pz) * dx;   // signe : côté gauche (> 0) ou droit
      const Rd = this.roads[a.r];
      cand.push({ i, t, d, lat: Math.sign(lat) * d, s: a.s + (b.s - a.s) * t, ls: a.ls + (b.ls - a.ls) * t, e: a.e + (b.e - a.e) * t, tag: a.tag, span: a.span, tx: a.tx, tz: a.tz, r: a.r, hw: Rd.hw, plat: Rd.plat, road: Rd });
    }
    cand.sort((p, q) => p.d - q.d);
    for (const c of cand) { if (out.every(o => Math.abs(o.s - c.s) > 40)) out.push(c); if (out.length >= 3) break; }
    return out;
  },
  /* sur la chaussée ? (null sinon) */
  at(x, z) { const L = this.near(x, z, this.hw + 0.6, _scN); for (const q of L) if (q.d <= q.hw + 0.6) return q; return null; },
  /* distance au bord de la chaussée (négative dessus) — pour écarter arbres et décor */
  edgeDist(x, z) { const L = this.near(x, z, this.plat + 70, _scN); let m = 1e9; for (const q of L) m = Math.min(m, q.d - q.hw); return m; },
  /* relief façonné par la route : plate-forme, talus de déblai / remblai, falaise de corniche, colline au-dessus du tunnel */
  shape(x, z, raw) {
    const L = this.near(x, z, this.plat + 70, _scN); if (!L.length) return raw;
    let h = raw, plat = null;
    for (const q of L) {
      if (q.road.city) continue;
      const e = q.e;
      if (q.tag === 'tun' && q.span) { if (q.d < q.plat + 3) h = Math.max(h, e + 11); continue; }
      if (q.tag === 'via' && q.span && q.s > q.span[0] + 25 && q.s < q.span[1] - 25) { if (q.d < q.plat) h = Math.min(h, e - 6); continue; }
      if (q.d < q.plat) { if (!plat || q.d < plat.d) plat = q; continue; }
      const k = q.d - q.plat;
      const corn = q.tag === 'corn';
      if (h > e) h = Math.min(h, e + k * (corn ? 5 : 1.25));
      else if (h < e) h = Math.max(h, e - k * (corn ? 2.6 : 0.75));
    }
    if (plat) h = plat.e - 0.05;
    return h;
  },
  /* v40 : point d'une route à l'abscisse locale ls (circulation) ; lat > 0 à gauche du sens de tracé */
  pointAt(r, ls, lat, out) {
    const R = this.roads[r], S = this.S, f = clamp(ls / 2.5, 0, R.i1 - R.i0), i = Math.min(R.i0 + Math.floor(f), R.i1 - 1), t = f - (i - R.i0);
    const a = S[i], b = S[i + 1], tx = lerp(a.tx, b.tx, t), tz = lerp(a.tz, b.tz, t), l = Math.hypot(tx, tz) || 1;
    out.x = lerp(a.x, b.x, t) - tz / l * lat; out.z = lerp(a.z, b.z, t) + tx / l * lat; out.e = lerp(a.e, b.e, t); out.tx = tx / l; out.tz = tz / l; out.k = lerp(a.k, b.k, t);
    return out;
  },
};
/* barrières (calculées une fois, après le tracé) : 0 rien, 1 glissière (côté du vide), 2 mur (tunnel, parapet du viaduc) */
Scenic.flags = function () {
  if (this._flags) return; this._flags = true;
  const S = this.S;
  for (let i = 0; i < S.length; i++) {
    const p = S[i], Rd = this.roads[p.r], hw = Rd.hw, nx = -p.tz, nz = p.tx;
    if (p.tag === 'tun' || p.tag === 'via') { p.rl = p.rr = 2; continue; }
    if (Rd.city || p.ls < 60 || p.ls > Rd.len - 60) { p.rl = p.rr = 0; continue; }
    const drop = (sg) => World.terrainFlat(p.x + nx * sg * (hw + 9), p.z + nz * sg * (hw + 9)) < p.e - 2.5 || (Rd.rails && World.shoreS(p.x + nx * sg * 40, p.z + nz * sg * 40) > -20);
    p.rl = drop(1) ? 1 : 0; p.rr = drop(-1) ? 1 : 0;
  }
  for (const k of ['rl', 'rr']) { for (let i = 0; i < S.length; i++) { if (S[i][k] !== 1) continue; let j = i; while (j < S.length && S[j][k] === 1 && S[j].r === S[i].r) j++; if (j - i < 12) for (let q = i; q < j; q++) S[q][k] = 0; i = j; }
    for (let i = 1; i < S.length; i++) { if (S[i][k] !== 0 || S[i - 1][k] !== 1 || S[i].r !== S[i - 1].r) continue; let j = i; while (j < S.length && S[j][k] === 0 && S[j].r === S[i].r) j++; if (j < S.length && S[j][k] === 1 && S[j].r === S[i].r && j - i < 6) for (let q = i; q < j; q++) S[q][k] = 1; i = j; }
  }
};
/* tunnel au point (x, z) : tronçon (pour la caméra et les objets), null sinon */
Scenic.tunnelAt = function (x, z) { const L = this.near(x, z, this.hw + 1.4, _scN); for (const q of L) if (q.tag === 'tun') return q; return null; };
/* glissières, murs du tunnel, parapets du viaduc : le véhicule rebondit le long */
Scenic.collide = function (body) {
  if (!this.ready || !body || !body.pos || !body.vel) return;
  const B0 = this.box, P = body.pos; if (P.x < B0[0] || P.x > B0[2] || P.z < B0[1] || P.z > B0[3]) return;
  if (!this._flags) this.flags();
  const L = this.near(P.x, P.z, this.hw + 3, _scC); if (!L.length) return;
  const q = L[0], p = this.S[q.i], side = q.lat > 0 ? 1 : -1, fl = side > 0 ? p.rl : p.rr; if (!fl) return;
  if (Math.abs(P.y - q.e) > 4) return;
  const wall = q.hw + (fl === 2 ? (q.tag === 'tun' ? 1.2 : 0.6) : 0.55), r = (body.rad || 1) * 0.92, pen = Math.abs(q.lat) + r - wall;
  if (pen <= 0) return;
  const nx = -q.tz * side, nz = q.tx * side;
  P.x -= nx * pen; P.z -= nz * pen;
  const vn = body.vel.x * nx + body.vel.z * nz;
  if (vn > 0) {
    body.vel.x -= nx * vn * 1.25; body.vel.z -= nz * vn * 1.25;
    const vt = Math.abs(body.vel.x * q.tx + body.vel.z * q.tz);
    body.vel.x *= 0.985; body.vel.z *= 0.985;
    if (body.w !== undefined) body.w *= 0.85;
    if (typeof crashReport === 'function') crashReport(body, P.x + nx * r, P.z + nz * r, -nx, -nz, vn, vt);
    if (vn > 2.5 && typeof Sfx !== 'undefined' && Sfx.crash && typeof Game !== 'undefined' && body === Game.player) { Sfx.crash(Math.min(1, vn / 16)); Cam.shake(Math.min(3, vn * 0.25)); }
  }
};
/* maillage du terrain (pas de grille « step ») : les sommets proches de la route sont abaissés sous la chaussée */
Scenic.meshClamp = function (x, z, h, step) {
  const B0 = this.box; if (!this.ready || x < B0[0] || x > B0[2] || z < B0[1] || z > B0[3]) return h;
  const L = this.near(x, z, this.plat + step * 1.25, _scM);
  for (const q of L) {
    if (q.road.city || q.d > q.plat + step * 1.25) continue;
    if (q.tag === 'tun') { if (step >= 40) h = Math.min(h, q.e - 3); continue; }
    if (step >= 40) continue;
    if (q.tag === 'via' && q.span && q.s > q.span[0] + 25 && q.s < q.span[1] - 25) continue;
    h = Math.min(h, q.e - 0.15);
  }
  return h;
};
/* trou dans le relief à l'entrée du tunnel */
Scenic.tunnelHole = function (x, z) {
  const T = this.tunBox; if (!T || x < T[0] || x > T[2] || z < T[1] || z > T[3]) return false;
  const L = this.near(x, z, this.hw + 3.2, _scM), sp = this.tunSpan;
  for (const q of L) if ((q.s > sp[0] - 5 && q.s < sp[0] + 22) || (q.s > sp[1] - 22 && q.s < sp[1] + 5)) return true;
  return false;
};
const _scN = [], _scC = [], _scM = [], _noEnds = [];
