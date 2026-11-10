'use strict';
/* =====================================================================
   Module 01c (v39) : la zone sud gagnée sur la mer — définition pure
   Aéroport à l'est (piste 09/27), port à l'ouest (bassin à conteneurs, gare maritime, marina),
   zone industrielle au nord du port. Relief plat, bassins aux quais verticaux, enrochements,
   routes du réseau, zones (exclusion de la campagne). La construction est dans 04n_hub.js.
   ===================================================================== */
const HUB_Y = 1.0;            // hauteur de la plate-forme (eau à -3 : 4 m de quai)
const HUB_N = -4860;          // limite nord de la zone (juste au sud de la route côtière z = -4 800)
const AIRP = {                // aéroport
  rz: -7400, rx0: 700, rx1: 3700, rw: 45,          // piste 09/27 : axe, extrémités, largeur
  tz: -7220, tx0: 780, tx1: 3620, tw: 23,          // voie de circulation A (parallèle)
  links: [780, 1500, 2200, 2900, 3620],             // bretelles vers la piste
  apron: { x0: 2200, x1: 3520, z0: -7182, z1: -6862 },   // aire de stationnement
  term: { x0: 2556, x1: 2948, z0: -6862, z1: -6782 },   // aérogare (façade côté piste z0, côté ville z1)
  gates: [2592, 2642, 2692, 2752, 2812, 2862, 2912].map((x, k) => ({ x, n: k + 1, wide: k === 3 })),   // postes au contact (le 4 : gros-porteur)
  remote: [3040, 3110, 3180, 3250, 3330, 3440].map((x, k) => ({ x, n: 21 + k, wide: k === 5 })),       // postes éloignés
  tower: { x: 3010, z: -6826 },
  noseGap: 24,                                        // distance nez de l'avion – façade au poste
  tl: -6985,                                          // voie de circulation de l'aire (derrière les postes)
  ga: { x0: 900, x1: 1480, z0: -7182, z1: -6900 },   // aviation légère (hangars, avions de tourisme)
  mro: { x0: 1540, x1: 2160, z0: -7182, z1: -6900 }, // maintenance et fret
  fuel: { x0: 3600, x1: 3920, z0: -7140, z1: -6860 },
  fence: { x0: 640, x1: 4180, z0: -7720, z1: -6860 },
};
const PORT = {
  basin: { x0: -2700, x1: -1500, z0: -8300, z1: -6950 },   // bassin principal (ouvert au sud)
  marina: { x0: -720, x1: -300, z0: -7360, z1: -6990 },    // port de plaisance et de pêche
  chan: { x0: -570, x1: -450, z0: -8300, z1: -7340 },      // chenal de la marina
  cont: { x0: -3720, x1: -2700, z0: -7720, z1: -6860 },    // terminal à conteneurs (quai à x = -2 700)
  ferry: { x0: -1500, x1: -820, z0: -7720, z1: -6860 },    // gare maritime et rouliers (quai à x = -1 500)
  light: { x: -1520, z: -7765 },                            // phare au musoir
};
const Hub = {
  land: { x0: -3900, x1: 4300, z0: -7800, z1: -4300 },
  _box(x, z, b, r) {
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, hx = (b.x1 - b.x0) / 2 - r, hz = (b.z1 - b.z0) / 2 - r;
    const dx = Math.abs(x - cx) - hx, dz = Math.abs(z - cz) - hz;
    return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - r;
  },
  /* distance signée au bord de la plate-forme (< 0 dedans) */
  landSD(x, z) { return this._box(x, z, this.land, 90); },
  /* distance signée aux bassins (< 0 dans l'eau du bassin) */
  basinSD(x, z) { return Math.min(this._box(x, z, PORT.basin, 6), this._box(x, z, PORT.marina, 4), this._box(x, z, PORT.chan, 2)); },
  /* rapide : la zone (et ses abords) est-elle concernée ? */
  near(x, z, m = 0) { return x > this.land.x0 - 500 - m && x < this.land.x1 + 500 + m && z < this.land.z1 + 200 + m && z > this.land.z0 - 600 - m; },
  /* point dans la zone gérée (exclut la campagne : champs, fermes, hameaux, arbres, petites routes) */
  excl(x, z, m = 0) { return z < HUB_N + m && x > this.land.x0 - m && x < this.land.x1 + m && z > this.land.z0 - 40 - m && this.landSD(x, z) < 30 + m; },
  zone(x, z) {
    if (!this.excl(x, z)) return null;
    if (x >= 600) return z < -6740 ? 'airport' : 'landside';
    return z < -6740 ? 'port' : 'industry';
  },
  /* ligne de rivage (> 0 en mer) : plate-forme ajoutée à l'île, bassins creusés */
  shore(x, z, s) {
    if (!this.near(x, z)) return s;
    s = Math.min(s, this.landSD(x, z));
    const b = this.basinSD(x, z);
    return b < 0 ? Math.max(s, -b) : s;
  },
  /* relief : plate-forme à HUB_Y, quais verticaux dans les bassins, enrochements 1:2 sur le pourtour */
  terrain(x, z, hn) {
    if (!this.near(x, z)) return hn;
    const L = this.landSD(x, z);
    if (L > 420) return hn;
    if (this.basinSD(x, z) < 0) return Math.min(hn, -13);
    let hp;
    if (L < -14) hp = HUB_Y;
    else if (L < 6) hp = lerp(HUB_Y, -4, (L + 14) / 20);
    else hp = lerp(-4, -16, smooth(6, 220, L));
    if (L < 0) { const wN = smooth(-4350, -4950, z); return lerp(hn, L < -14 ? HUB_Y : Math.max(hp, hn), wN); }
    return Math.max(hn, hp);
  },
  /* routes du réseau dans la zone (undefined : règles ordinaires) */
  seg(line, k, ax) {
    const L = line * B, s0 = k * B, s1 = (k + 1) * B;
    if (ax === 0) {
      if (s1 > -4800 + 0.5 || L < this.land.x0 || L > this.land.x1) return undefined;
      if (line === -16 || line === 0 || line === HWY_LINE) return s0 >= -6720 - 0.5;
      return false;
    }
    if (L > -4800 - 0.5) return undefined;
    if (line === -48) return s0 >= -3840 - 0.5 && s1 <= 2880 + 0.5;
    if (line === -56) return s0 >= -3840 - 0.5 && s1 <= 3480 + 0.5;
    return false;
  },
  /* revêtement sous un point (physique, herbe) : null hors surfaces construites */
  surfAt(x, z) {
    if (!this.excl(x, z)) return null;
    const A = AIRP;
    if (x > A.rx0 - 60 && x < A.rx1 + 60 && Math.abs(z - A.rz) < A.rw / 2 + 7.5) return 'asphalt';
    if (x > A.tx0 - 15 && x < A.tx1 + 15 && Math.abs(z - A.tz) < A.tw / 2 + 5) return 'asphalt';
    for (const lx of A.links) if (Math.abs(x - lx) < A.tw / 2 + 4 && z < A.tz && z > A.rz) return 'asphalt';
    const ap = A.apron; if (x > ap.x0 && x < ap.x1 && z > ap.z0 && z < ap.z1) return 'asphalt';
    for (const r of [A.ga, A.mro]) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return 'asphalt';
    if (x > 2380 && x < 3560 && z > -6782 && z < -6460) return 'asphalt';   // parvis, dépose-minute, parkings
    const z2 = this.zone(x, z);
    if (z2 === 'port') return 'asphalt';
    if (z2 === 'industry' && this.lotAt && this.lotAt(x, z)) return 'asphalt';
    return null;
  },
};
