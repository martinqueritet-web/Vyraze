/* =====================================================================
   Module 04q (v39) : objets photoréalistes Poly Haven (CC0) dans le pôle
   aéroport / port / zone industrielle : climatiseurs sur les toits, coffrets
   électriques, poubelles, blocs béton, fûts, caisses, bouées de chenal.
   Instanciés par secteur (un appel de dessin par modèle), visibles en LOD 0.
   ===================================================================== */
HubB.plans.push(function hubProps(A) {
  if (typeof PH_PROPS === 'undefined') return;
  const Y = HUB_Y;
  const P = (x, z, n, ry = 0, y = Y, s = 1, col) => { const g = PropLib.geo(n); if (g) A.inst(x, z, g, PropLib.phMat(n), [s, s, s], ry, y, 0xffffff, col ? { colBox: col } : undefined); };
  /* toits et pieds de façade des bâtiments de la zone (rangées de climatiseurs, coffrets) */
  const blds = [[-2300, -5830, 70, 24, 12], [-1440, -6420, 340, 130, 14], [-560, -6420, 300, 130, 15], [-980, -6000, 260, 90, 12], [-560, -5110, 120, 28, 16], [450, -6640, 40, 20, 6]];
  for (let k = 0; k < 6; k++) blds.push([140 + (k % 2) * 260, -6250 + Math.floor(k / 2) * 330, 160 + (k % 3) * 30, 70, 10 + (k % 2) * 3]);
  blds.forEach(([x, z, w, d, h], i) => {
    const Rr = rng(i * 17 + 5), n = Math.max(2, Math.min(10, Math.round(w / 34)));
    for (let k = 0; k < n; k++) { const ax = x - w / 2 + 8 + (k + 0.5) * (w - 16) / n, az = z + (Rr() - 0.5) * d * 0.5; P(ax, az, 'ph_aircon', Rr() < 0.5 ? 0 : Math.PI, Y + h + 0.5, 1.4); }
    for (const sx of [-1, 1]) P(x + sx * (w / 2 + 0.35), z + d / 4, 'ph_utility_box', sx * Math.PI / 2, Y, 1, [0.3, 0.3, 1.2]);
  });
  /* raffinerie : fûts sur l'aire de stockage près des bureaux, blocs béton à l'entrée */
  { const Rr = rng(77); for (let k = 0; k < 24; k++) P(-2250 + (k % 6) * 0.62 + Rr() * 0.05, -5806 + Math.floor(k / 6) * 0.62, 'ph_barrel', Rr() * 6); }
  for (let k = 0; k < 10; k++) P(-1960 + k * 1.6, -5786, 'ph_barrier', 0, Y, 1, [0.8, 0.35, 0.85]);
  /* relais routier : blocs béton en bord de parking, poubelles, caisses de livraison près de la boutique */
  for (let k = 0; k < 14; k++) P(60 + k * 1.6, -6404, 'ph_barrier', 0, Y, 1, [0.8, 0.35, 0.85]);
  for (let k = 0; k < 3; k++) P(436 + k * 6, -6628.5, 'ph_trash', 0, Y, 1, [0.4, 0.3, 0.9]);
  { const Rr = rng(91); for (let k = 0; k < 8; k++) P(476 + (k % 2) * 0.9, -6644 + Math.floor(k / 2) * 0.5, 'ph_crate', Math.PI / 2, Y + (k % 4 > 1 ? 0.34 : 0), 1); }
  /* aéroport : poubelles, coffrets et blocs anti-bélier sur le trottoir du parvis */
  { const T = AIRP.term || { x0: 2556, x1: 2948, z1: -6782 }; const cz = (T.z1 !== undefined ? T.z1 : -6782);
    for (let x = T.x0 + 12; x < T.x1 - 6; x += 36) { P(x, cz + 10.6, 'ph_trash', 0, Y + 0.18, 1, [0.4, 0.3, 0.9]); P(x + 18, cz + 11.2, 'ph_barrier', 0, Y + 0.18, 1, [0.8, 0.35, 0.85]); }
    P(T.x0 - 6, cz + 2, 'ph_utility_box', Math.PI / 2, Y + 0.18, 1, [0.3, 0.3, 1.2]); P(T.x1 + 6, cz + 2, 'ph_utility_box', -Math.PI / 2, Y + 0.18, 1, [0.3, 0.3, 1.2]); }
  /* port : bouées de balisage du chenal de la marina (bâbord à l'ouest, tribord à l'est) et de l'entrée du bassin */
  const C = PORT.chan; for (let z = C.z0 + 60; z < C.z1 - 40; z += 160) { P(C.x0 + 14, z, 'ph_buoy', 0, WATER - 0.8); P(C.x1 - 14, z + 80, 'ph_buoy', 0, WATER - 0.8); }
  const B = PORT.basin; for (const x of [B.x0 + 60, B.x1 - 60]) P(x, B.z0 + 60, 'ph_buoy', 0, WATER - 0.8, 1.2);
  /* gare maritime : files de blocs béton entre les voies d'embarquement */
  for (let r = 1; r < 4; r++) for (let k = 0; k < 12; k++) P(-1430 + r * 52, -7678 + k * 1.6, 'ph_barrier', Math.PI / 2, Y, 1, [0.35, 0.8, 0.85]);
});
