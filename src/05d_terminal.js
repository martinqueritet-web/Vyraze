/* =====================================================================
   Module 05d (v39) : intérieur de l'aérogare (créations originales)
   Hall des départs (îlots d'enregistrement, files à poteaux et sangles, bornes, écrans des vols,
   information), contrôle de sûreté (6 files : tables, tunnels à rayons X, portiques, scanners),
   zone sous douane (boutique hors taxes, boutiques, restauration, salles d'embarquement à baies
   vitrées donnant sur les avions, comptoirs de porte), mezzanine (salon de compagnie, restaurant
   panoramique), arrivées (tapis à bagages qui tournent, douane, loueurs, café, presse), coulisses
   (tri des bagages, bureaux, salle de vidéosurveillance, salle de repos) et vigie de la tour de
   contrôle (ascenseur). Plus de 100 personnes, éclairage suivant le joueur, avions derrière les vitres.
   ===================================================================== */
const TM = {};
const Terminal = {
  init() {
    if (TM.ok) return; TM.ok = true;
    const s = (o) => std(o);
    TM.floor = s({ map: canvasTex(512, 512, (g, w, h) => { noiseFill(g, w, h, [168, 164, 157], 10, 991, 0.6); const R = rng(992); for (let i = 0; i < 2600; i++) { const c = 150 + R() * 90; g.fillStyle = `rgba(${c | 0},${(c * 0.97) | 0},${(c * 0.93) | 0},${0.35 + R() * 0.4})`; g.fillRect(R() * w, R() * h, 1 + R() * 2.5, 1 + R() * 2.5); } g.strokeStyle = 'rgba(120,118,112,0.55)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); }), roughness: 0.18, metalness: 0.05, envMapIntensity: 0.9 });
    TM.carpet = s({ map: canvasTex(256, 256, (g, w, h) => { noiseFill(g, w, h, [52, 62, 92], 16, 993, 1.2); g.strokeStyle = 'rgba(200,170,90,0.25)'; g.lineWidth = 3; for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 32, h); g.stroke(); } }), roughness: 0.95 });
    TM.steel = s({ color: 0xc4c8cc, roughness: 0.3, metalness: 0.85 });
    TM.belt = s({ color: 0x1b1c1e, roughness: 0.85 });
    TM.counter = s({ color: 0xece9e3, roughness: 0.35 });
    TM.panelBlue = s({ color: 0x16314f, roughness: 0.4 });
    TM.yellow = s({ color: 0xe8b923, roughness: 0.5 });
    TM.red = s({ color: 0xb3171b, roughness: 0.5 });
    TM.green = s({ color: 0x1f8a4a, roughness: 0.5 });
    TM.slat = s({ color: 0xb88a58, roughness: 0.6 });
    TM.ceil = s({ color: 0xe9e9e6, roughness: 0.9 });
    TM.glass = s({ color: 0xa8c4d4, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.18, depthWrite: false });
    TM.panelLit = new THREE.MeshBasicMaterial({ color: 0xfaf6ec });
    TM.apron = s({ color: 0x55534e, roughness: 0.9 });
    TM.grass = s({ color: 0x3f6b2e, roughness: 1 });
    TM.rwy = s({ color: 0x2a2a29, roughness: 0.9 });
    TM.markY = s({ color: 0xbd7507, roughness: 0.7 });
    TM.screenOn = s({ color: 0x0a0c10, emissive: 0x2a4a6a, emissiveIntensity: 0.9, roughness: 0.2 });
    TM.radar = s({ color: 0x041008, emissive: 0x1aff6a, emissiveIntensity: 0.6, roughness: 0.2 });
    TM.belts = s({ color: 0x2a2b2e, roughness: 0.7, metalness: 0.3 });
    TM.bag = [0x1d1d20, 0x2a3f73, 0x7a1d1d, 0x3d4a3a, 0x8a8f94, 0xc4561f, 0x5a2a6a, 0x0f6a6a].map(c => s({ color: c, roughness: 0.6 }));
    // panneaux de signalétique (texte jaune et blanc sur bleu nuit, pictogrammes simples)
    const SIG = ['✈  Portes A1 – A6   →', 'Contrôle de sûreté', 'Enregistrement', 'Arrivées  ↓  Bagages', 'Sortie  —  Exit', 'Taxis  ·  Navettes  ·  Bus', 'Location de voitures', 'Toilettes', 'Salon Azuréa', 'Hors taxes  —  Duty Free', 'Restaurants  ·  Cafés', 'Informations', 'Livraison des bagages', 'Rien à déclarer', 'Marchandises à déclarer', 'Personnel autorisé', 'Tour de contrôle  ↑', 'Porte A1', 'Porte A2', 'Porte A3', 'Porte A4', 'Porte A5', 'Porte A6', 'Change  ·  Distributeurs', 'Presse  ·  Librairie', 'Salle de repos', 'Vidéosurveillance', 'Tri des bagages', 'Correspondances', 'Point de rencontre', 'Ascenseur', 'Pharmacie'];
    TM.sigN = SIG.length; TM.sig = {}; SIG.forEach((t, i) => TM.sig[t] = i);
    TM.signTex = canvasTex(1024, 2048, (g, w, h) => {
      const rh = h / 32;
      SIG.forEach((t, i) => {
        const y = i * rh, red = i === 13 ? '#1f8a4a' : i === 14 ? '#b3171b' : null;
        g.fillStyle = red || (i >= 17 && i <= 22 ? '#e8b923' : '#16314f'); g.fillRect(0, y, w, rh);
        g.fillStyle = i >= 17 && i <= 22 ? '#16314f' : (i === 1 || i === 2 || i === 0 || i === 3 ? '#f2c230' : '#ffffff');
        g.font = `bold ${rh * 0.5}px "Helvetica Neue", Arial, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, 24, y + rh / 2 + 2);
      });
    });
    TM.signTex.wrapS = TM.signTex.wrapT = THREE.ClampToEdgeWrapping;
    TM.signs = s({ map: TM.signTex, emissive: 0xffffff, emissiveMap: TM.signTex, emissiveIntensity: 0.55, roughness: 0.4 });
    // écrans des départs et des arrivées
    const fids = (title, rows, arr) => canvasTex(1024, 640, (g, w, h) => {
      g.fillStyle = '#071221'; g.fillRect(0, 0, w, h); g.fillStyle = '#16314f'; g.fillRect(0, 0, w, 70);
      g.fillStyle = '#f2c230'; g.font = 'bold 40px Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText(title, 24, 36);
      g.fillStyle = '#9fb4c8'; g.font = 'bold 22px Arial, sans-serif'; ['Heure', 'Vol', arr ? 'Provenance' : 'Destination', 'Porte', 'Statut'].forEach((t, i) => g.fillText(t, [24, 150, 300, 640, 760][i], 96));
      rows.forEach((r, k) => {
        const y = 134 + k * 44; g.fillStyle = k % 2 ? '#0b1a2e' : '#0e2038'; g.fillRect(0, y - 20, w, 42);
        g.font = 'bold 26px "Courier New", monospace'; g.fillStyle = '#f2f2ea'; g.fillText(r[0], 24, y); g.fillText(r[1], 150, y); g.fillStyle = '#ffffff'; g.font = 'bold 26px Arial, sans-serif'; g.fillText(r[2], 300, y);
        g.fillStyle = '#f2c230'; g.fillText(r[3], 652, y); g.fillStyle = /Retard|Annul/.test(r[4]) ? '#ff6a5a' : /Embarq|Atterri/.test(r[4]) ? '#5aff8a' : '#e8e8e2'; g.fillText(r[4], 760, y);
      });
    });
    TM.fidsD = s({ map: fids('DÉPARTS  ✈', [['06:45', 'AZ 412', 'Paris-Orly', 'A1', 'Parti'], ['07:10', 'NL 2031', 'Bruxelles', 'A3', 'Parti'], ['08:25', 'SL 118', 'Lisbonne', 'A2', 'Embarquement'], ['08:40', 'AT 77', 'New York', 'A4', 'À l’heure'], ['09:05', 'AZ 418', 'Lyon', 'A5', 'À l’heure'], ['09:30', 'NL 2035', 'Amsterdam', 'A6', 'Retardé 09:55'], ['10:15', 'SL 122', 'Barcelone', 'A2', 'À l’heure'], ['10:50', 'AZ 430', 'Nice', 'A1', 'À l’heure'], ['11:20', 'AT 81', 'Montréal', 'A4', 'À l’heure'], ['12:05', 'NL 2041', 'Genève', 'A3', 'À l’heure'], ['12:40', 'SL 130', 'Rome', 'A5', 'Annulé']], false), emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0, roughness: 0.3 });
    TM.fidsD.emissiveMap = TM.fidsD.map; TM.fidsD.emissiveIntensity = 0.9;
    TM.fidsA = s({ map: fids('ARRIVÉES  ✈', [['06:20', 'AZ 401', 'Marseille', '—', 'Atterri'], ['07:05', 'SL 117', 'Porto', '—', 'Atterri'], ['07:55', 'NL 2030', 'Oslo', '—', 'Atterri'], ['08:30', 'AT 76', 'Dakar', '—', 'À l’heure'], ['09:10', 'AZ 415', 'Bordeaux', '—', 'À l’heure'], ['09:45', 'SL 121', 'Séville', '—', 'Retardé 10:20'], ['10:20', 'NL 2036', 'Copenhague', '—', 'À l’heure'], ['11:00', 'AZ 427', 'Toulouse', '—', 'À l’heure'], ['11:35', 'AT 80', 'Casablanca', '—', 'À l’heure'], ['12:10', 'NL 2040', 'Stockholm', '—', 'À l’heure'], ['12:50', 'SL 129', 'Malaga', '—', 'À l’heure']], true), roughness: 0.3 });
    TM.fidsA.emissive = new THREE.Color(0xffffff); TM.fidsA.emissiveMap = TM.fidsA.map; TM.fidsA.emissiveIntensity = 0.9;
    // logos de compagnies au-dessus des comptoirs
    TM.logo = AIRLINES.map(A => s({ map: canvasTex(512, 128, (g, w, h) => { g.fillStyle = A.fin === 0xfafafa ? '#1d2e5c' : '#' + A.fin.toString(16).padStart(6, '0'); g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.font = 'bold 64px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(A.name, w / 2, h / 2 + 3); }), emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.4 }));
    TM.logo.forEach(m => { m.emissiveMap = m.map; });
    // enseignes des boutiques (inventées)
    const shopSign = (txt, bg, fg) => { const m = s({ map: canvasTex(512, 96, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = 'bold 52px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 3); }), emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.4 }); m.emissiveMap = m.map; return m; };
    TM.shop = { duty: shopSign('HORIZON  Duty Free', '#111317', '#e8c56a'), mode: shopSign('Maison Lila', '#f4efe8', '#2a2a30'), tech: shopSign('Volt  électronique', '#0f4b6e', '#ffffff'), press: shopSign('Le Kiosque', '#9b2320', '#ffffff'), cafe: shopSign('Café des Pistes', '#2a1d14', '#f0d9b0'), resto: shopSign('Le Comptoir du Ciel', '#16314f', '#f2c230'), bar: shopSign('Bar Altitude', '#111111', '#ff9a5a'), rent1: shopSign('Rapido Location', '#e36b1c', '#ffffff'), rent2: shopSign('EuroLoc', '#1f8a4a', '#ffffff'), rent3: shopSign('Hertzig', '#f2c230', '#111111'), rent4: shopSign('CityCars', '#2a3f73', '#ffffff'), pharma: shopSign('Pharmacie', '#1f8a4a', '#ffffff'), change: shopSign('Change  € $ £', '#2a2a2a', '#f2c230'), lounge: shopSign('Salon Azuréa', '#1c58b5', '#ffffff'), kids: shopSign('Espace enfants', '#f2a51c', '#ffffff') };
  },
  /* panneau de signalétique (atlas) : quad double face suspendu */
  sign(kit, txt, x, y, z, ry, w = 6, h = 0.9, two = true) {
    const i = TM.sig[txt]; if (i === undefined) return;
    const v1 = 1 - i / 32, v0 = 1 - (i + 1) / 32, uMax = Math.min(1, w / h * 0.5 / 16 * 16 / 8 + 0.0);
    const mk = (r) => { const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * Math.min(1, w / h / 8.2), v0 + uv.getY(k) * (v1 - v0)); g.rotateY(r); g.translate(x, y, z); return g; };
    void uMax;
    kit.geo(TM.signs, mk(ry)); if (two) kit.geo(TM.signs, mk(ry + Math.PI));
    kit.box(IM.dark, two ? 0.04 : 0.02, 0.02, 0.02, x, y, z);
  },
  hang(kit, x, y, z, top) { kit.geo(TM.steel, cyl(0.015, 0.015, top - y, 4, x, (top + y) / 2, z)); },
  /* rangée de sièges d'attente (poutre, 6 sièges, accoudoirs) ; orientation ry ; enregistre les places assises */
  seats(it, x, z, ry, n = 6, y0 = 0, mat) {
    const kit = it.kit, p = kit.obj(x, z, ry, y0), w = 0.62, L = n * w, M2 = mat || TM.seatMat || (TM.seatMat = std({ color: 0x2a3f5a, roughness: 0.6 }));
    p(TM.steel, L + 0.2, 0.08, 0.12, 0, 0.32, 0); for (const e of [-L / 2 + 0.2, L / 2 - 0.2]) p(TM.steel, 0.08, 0.32, 0.5, e, 0.16, 0);
    for (let k = 0; k < n; k++) { const lx = -L / 2 + w / 2 + k * w; p(M2, w - 0.06, 0.08, 0.48, lx, 0.44, 0.02); p(M2, w - 0.06, 0.5, 0.06, lx, 0.72, -0.22); p(TM.steel, 0.04, 0.2, 0.42, lx + w / 2, 0.58, 0.02);
      const c = Math.cos(ry), sn = Math.sin(ry); it.spots.sit.push({ x: x + lx * c + 0.08 * sn, y: y0, z: z - lx * sn + 0.08 * c, yaw: ry, pel: 0.47 }); }
    Interior.colBox(kit, x, z, ry, 0, 0, L + 0.2, 0.6, y0, y0 + 0.9);
  },
  /* poteaux à sangle (file d'attente en serpentin) */
  queue(it, x0, z0, x1, z1, rows) {
    const kit = it.kit, dz = (z1 - z0) / rows;
    for (let r = 0; r <= rows; r++) {
      const z = z0 + r * dz;
      for (let x = x0; x <= x1 + 0.01; x += 2.4) { kit.geo(TM.steel, cyl(0.03, 0.03, 0.95, 6, x, 0.47, z)); kit.geo(TM.steel, cyl(0.17, 0.17, 0.03, 10, x, 0.015, z)); }
      const xa = r % 2 ? x0 + 1.4 : x0, xb = r % 2 ? x1 : x1 - 1.4;
      if (r > 0 && r < rows) kit.box(TM.panelBlue, xb - xa, 0.05, 0.01, (xa + xb) / 2, 0.92, z, 0, true);
    }
  },
  /* bagage posé (valise, sac) */
  bag(kit, x, z, ry, R, y0 = 0) { const m = TM.bag[Math.floor(R() * TM.bag.length)], big = R() < 0.6; const p = kit.obj(x, z, ry, y0); if (big) { p(m, 0.42, 0.62, 0.26, 0, 0.33, 0); p(IM.dark, 0.3, 0.3, 0.02, 0, 0.8, 0); p(IM.dark, 0.05, 0.05, 0.05, -0.15, 0.03, 0.1); } else p(m, 0.45, 0.3, 0.3, 0, 0.15, 0); },
  plant(kit, x, z, y0 = 0, big) { const p = kit.obj(x, z, 0, y0); p(IM.dark, big ? 0.9 : 0.6, big ? 0.8 : 0.6, big ? 0.9 : 0.6, 0, big ? 0.4 : 0.3, 0, true); if (!Interior.prop(kit, ['ph_plant_a', 'ph_plant_b', 'ph_plant_c'][Math.abs(Math.round(x * 3.7 + z)) % 3], x, y0 + (big ? 0.8 : 0.6), z, x * 0.37, { w: big ? 1.5 : 1.0, inst: true }) && !Interior.prop(kit, 'kf_cactus_medium_' + (x % 2 > 1 ? 'A' : 'B'), x, y0 + (big ? 0.8 : 0.6), z, 0, { h: big ? 1.6 : 1.0 })) { p(IM.plant, 0.9, 1.4, 0.9, 0, 1.3, 0); } },
  screen(kit, x, y, z, ry, w, h, mat) { const p = kit.obj(x, z, ry, y); p(IM.dark, w + 0.08, h + 0.08, 0.08, 0, 0, 0); const g = new THREE.PlaneGeometry(w, h); g.rotateY(ry); g.translate(x + Math.sin(ry) * 0.045, y, z + Math.cos(ry) * 0.045); kit.geo(mat || TM.screenOn, g); },
  /* v39 : objets photoréalistes Poly Haven (CC0) répartis dans le terminal (poubelles, caméras, chariot à café, caisses enregistreuses,
     fauteuils, panneaux « sol glissant », réserve des coulisses) ; chaque objet n'est posé que si la place est libre */
  dress(it, R) {
    const kit = it.kit; if (!PropLib.hasPh('ph_trash')) return;
    const free = (x, z, r) => !kit.cols.some(c => c.y0 < 1.6 && c.y1 > 0.05 && x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ);
    const put = (zone, n, x, y, z, ry, o = {}, r = 0.6) => { if (y === 0 && !free(x, z, r)) return false; kit.zone = zone; Interior.prop(kit, n, x, y, z, ry, Object.assign({ inst: true }, o)); return true; };
    const zoneAt = (x, z) => x < -40 ? (x < -100 && z > 0 ? 'back' : 'arr') : z > 14 ? 'gates' : x > 40 ? (x > 80 ? 'food' : 'duty') : 'hall';
    // caméras de surveillance sur les poteaux (deux faces), poubelles au pied des poteaux
    for (let x = -108; x < 120; x += 24) for (let z = -32; z < 40; z += 16) {
      if ((x > 40 && z < 12) || (x < -40 && z > -6) || (x > -40 && x < 40 && z > -8 && z < 15)) continue;
      const zn = zoneAt(x, z);
      put(zn, 'ph_camera', x, 4.6, z - 0.5, Math.PI, { s: 1.3 }); if ((x + z) % 48 === 0) put(zn, 'ph_camera', x, 4.6, z + 0.5, 0, { s: 1.3 });
      if (R() < 0.7) put(zn, 'ph_trash', x + (R() < 0.5 ? 0.95 : -0.95), 0, z, R() < 0.5 ? 0 : Math.PI, { col: true }, 0.5);
    }
    // chariots à café (hall public et arrivées), panneaux « sol glissant » près des agents d'entretien
    for (const [x, z, ry] of [[-22, -34.5, 0.3], [24, -34.5, -0.3], [-70, -14, 0.2]]) put(zoneAt(x, z), 'ph_coffee_cart', x, 0, z, ry, { col: true }, 1.3);
    for (let k = 0, n = 0; k < 40 && n < 7; k++) { const x = -110 + R() * 220, z = -34 + R() * 66; if (put(zoneAt(x, z), 'ph_wet_sign', x, 0, z, R() * 6, { h: 0.62 }, 0.9)) n++; }
    // caisses enregistreuses : comptoirs des loueurs, du change et du café des arrivées
    for (let k = 0; k < 4; k++) put('arr', 'ph_register', -112 + k * 8 + 1.6, 1.095, -32, Math.PI, { s: 0.85 });
    put('arr', 'ph_register', -57.2, 1.095, -30, Math.PI, { s: 0.85 }); put('arr', 'ph_register', -48.6, 1.1, -36, Math.PI, { s: 0.85 });
    // fauteuils au point de rencontre et le long des baies côté pistes
    for (let k = 0; k < 6; k++) put('arr', 'ph_armchair', -94 + k * 2.4, 0, -3.6, Math.PI + (R() - 0.5) * 0.3, { col: true }, 0.55);
    for (let g = 0; g < 6; g++) for (let k = 0; k < 2; k++) put('gates', 'ph_armchair', -30 + g * 25 + 7.5 + k * 1.2, 0, 37.2, Math.PI, { col: true }, 0.55);
    // réserve des coulisses : étagères métalliques garnies de cartons, diables, cartons au sol, fûts
    for (let k = 0; k < 3; k++) {
      const x = -101.2, z = 10.2 + k * 1.2;
      if (put('back', 'ph_shelves', x, 0, z, Math.PI / 2, { h: 2.0, col: true }, 0.5)) for (let l = 0; l < 3; l++) if (R() < 0.8) put('back', 'ph_cardboard', x + (R() - 0.5) * 0.2, 0.08 + l * 0.66, z + (R() - 0.5) * 0.3, R() * 0.4, { s: 0.9 });
    }
    for (let k = 0; k < 6; k++) put('back', 'ph_cardboard', -103.5 + (k % 3) * 0.45, Math.floor(k / 3) * 0.33, 3.0, (R() - 0.5) * 0.3, {}, 0);
    put('back', 'ph_hand_truck', -102.3, 0, 4.2, 0.4, {}, 0.4); put('back', 'ph_hand_truck', -114, 0, 36.5, -0.6, {}, 0.4);
    put('back', 'ph_barrel', -117.3, 0, 2.2, 0, { col: true }, 0.35); put('back', 'ph_wet_sign', -109.8, 0, 16.6, 0.4, { h: 0.62 }, 0.3);
  },
  /* ======================= génération ======================= */
  generate(b) {
    this.init();
    const R = rng(b.acc.seed || 1), scene = new THREE.Scene(), kit = new Kit();
    const W = 240, D = 80, H = 14, MZ = 6.5;
    scene.background = new THREE.Color(0x9ec4e8); scene.environment = IM.env;
    const it = { scene, kit, colliders: kit.cols, doors: [], lights: [], kind: 'terminal', b, anims: [], spots2: null, stairs: null, upper: null, H, title: 'Aéroport international d’Asphalte', spots: { sit: [], stand: [], loops: [], chat: [], dance: [] }, W, D, hemiK: 1.5, terminal: true };
    it.exit = { x: 0, z: -D / 2 + 0.9 }; it.spawn = { x: 0, z: -D / 2 + 1.8, yaw: 0 };
    // sol, plafond technique (lames bois), structure
    kit.box(TM.floor, W, 0.1, D, 0, -0.05, 0);
    for (let x = -W / 2; x < W / 2; x += 6) kit.box(TM.slat, 3.4, 0.08, D, x + 3, H + 0.3, 0);
    kit.box(TM.ceil, W, 0.1, D, 0, H + 0.45, 0);
    for (let x = -W / 2 + 12; x < W / 2; x += 24) { kit.box(TM.steel, 0.5, 0.9, D, x, H - 0.3, 0); for (let z = -D / 2 + 8; z < D / 2; z += 16) { if ((x > 40 && z < 12) || (x < -40 && z > -6) || (x > -40 && x < 40 && z > -8 && z < 15)) continue; kit.geo(TM.steel, cyl(0.38, 0.45, H - 0.7, 12, x, (H - 0.7) / 2, z)); kit.cols.push({ minX: x - 0.45, maxX: x + 0.45, minZ: z - 0.45, maxZ: z + 0.45, y0: 0, y1: H, type: 'wall' }); } }
    // luminaires : panneaux lumineux au plafond (+ lampes ponctuelles qui suivent le joueur)
    for (let x = -W / 2 + 6; x < W / 2; x += 12) for (let z = -D / 2 + 5; z < D / 2; z += 10) { kit.box(TM.panelLit, 2.6, 0.04, 0.8, x, H - 0.85, z); it.lights.push({ x, y: H - 1.5, z, i: 1.0, r: 26 }); }
    // façades vitrées : côté ville (z = -D/2) et côté pistes (z = +D/2), pignons pleins
    const glassWall = (zf) => { kit.box(TM.glass, W, H, 0.1, 0, H / 2, zf, 0, true); for (let x = -W / 2; x <= W / 2; x += 3) kit.box(TM.steel, 0.12, H, 0.3, x, H / 2, zf); for (const y of [3.4, 7.6, 11.6]) kit.box(TM.steel, W, 0.16, 0.32, 0, y, zf); };
    glassWall(-D / 2); glassWall(D / 2);
    for (const xs of [-W / 2, W / 2]) kit.box(IM.walls[0], 0.4, H + 0.5, D, xs, H / 2, 0, 0, true);
    // entrée principale (porte de sortie vers le parvis), sas vitré, tapis
    kit.box(IM.dark, 6, 0.02, 3, 0, 0.01, -D / 2 + 1.6);
    const ring = new THREE.Mesh(GeoLib.marker, IM.marker); ring.position.set(0, 0.02, -D / 2 + 0.9); ring.scale.setScalar(0.6); scene.add(ring);
    for (const sx of [-1, 1]) kit.box(TM.glass, 1.6, 2.6, 0.06, sx * 1.9, 1.3, -D / 2 + 0.25);
    this.sign(kit, 'Sortie  —  Exit', 0, 3.4, -D / 2 + 1.2, 0, 4.4, 0.6);
    // ---------- zones ----------
    const Z = it.zones = { hall: [0, 0, -20], duty: [57, 0, -12], shops: [99, 0, -25], food: [99, 0, 0], gates: [40, 0, 28], lounge: [99, MZ, -24], resto: [99, MZ, 0], arr: [-80, 0, -10], back: [-110, 0, 20], tower: [0, 60, 120] };
    kit.zone = 'hall'; this.checkin(it, R); this.security(it, R);
    kit.zone = 'gates'; this.airside(it, R);
    kit.zone = 'lounge'; this.mezzanine(it, R, MZ);
    kit.zone = 'arr'; this.arrivals(it, R); kit.zone = 'back'; this.backstage(it, R); kit.zone = 'tower'; this.tower(it, R); this.dress(it, R); kit.zone = null; this.outside(it);
    // sol et hauteurs (mezzanine, escalier), limites (vigie de la tour hors du volume principal)
    const ST = it.stair = { x0: 72, x1: 76, z0: -10, z1: 10, h: MZ };
    it.floorFn = (x, z, cy) => {
      if (z > 90) return 60;   // vigie
      let best = 0;
      if (x > ST.x0 - 0.05 && x < ST.x1 + 0.05 && z > ST.z0 - 0.2 && z < ST.z1 + 0.3) { const hh = clamp((ST.z1 - z) / (ST.z1 - ST.z0), 0, 1) * MZ; if (hh <= cy + 0.55) best = Math.max(best, hh); }
      if (cy > MZ - 0.6 && x > 72 && x < 118.5 && z > -36.5 && z < 10.5 && !(x > 71.9 && x < 80 && z > -10 && z < 10.5)) best = Math.max(best, MZ);
      return best;
    };
    it.clampFn = (p) => { if (p.z > 90) { const dx = p.x, dz = p.z - 120, d = Math.hypot(dx, dz); if (d > 8.4) { p.x = dx / d * 8.4; p.z = 120 + dz / d * 8.4; } return; } p.x = clamp(p.x, -W / 2 + 0.5, W / 2 - 0.5); p.z = clamp(p.z, -D / 2 + 0.35, D / 2 - 0.35); };
    // ascenseurs : coulisses ↔ vigie de la tour
    const lifts = [{ x: -114, z: 30, to: { x: 0, z: 114.5, y: 60, yaw: 0 }, txt: 'Tour de contrôle  ↑' }, { x: 0, z: 113.2, to: { x: -112.2, z: 30, y: 0, yaw: Math.PI / 2 }, back: true }];
    it.lifts = lifts;
    kit.build(scene);
    for (const d of it.doors) scene.add(d.pivot);
    // objets d'une zone affichés seulement à moins de 55 m du joueur (milliers de flacons, livres, tasses…)
    if (kit.zoneMeshes) { let zt = 0; it.anims.push((dt) => { zt -= dt; if (zt > 0) return; zt = 0.4; const P = Foot.pos; for (const m of kit.zoneMeshes) { const c = Z[m.userData.zone]; m.visible = !c || (Math.hypot(P.x - c[0], P.z - c[2]) < 62 && Math.abs(P.y - c[1]) < 30); } }); }
    // occupants
    this.npcs(it, R);
    // lumières : 6 lampes déplacées vers les points lumineux les plus proches du joueur
    const L6 = []; for (let k = 0; k < 6; k++) { const p = new THREE.PointLight(0xfff1dc, 1.9, 26, 1.4); p.position.set(0, -50, 0); if (k === 0) { p.castShadow = true; p.shadow.mapSize.set(512, 512); p.shadow.bias = -0.002; p.shadow.radius = 2; p.shadow.camera.near = 0.1; p.shadow.camera.far = 26; } scene.add(p); L6.push(p); }
    it.hemi = new THREE.HemisphereLight(0xe6eef6, 0xb8ab96, 0.42); scene.add(it.hemi);
    it.sun = new THREE.AmbientLight(0xffffff, 0.0); scene.add(it.sun);
    const lightsAll = it.lights; let lt = 0;
    it.anims.push((dt) => {
      const P = Foot.pos; lt -= dt;
      if (lt <= 0) { lt = 0.25; const s2 = lightsAll.map(L => [L, (L.x - P.x) ** 2 + (L.z - P.z) ** 2 + ((L.y - P.y - 2) * 2) ** 2]).sort((a, c) => a[1] - c[1]); for (let k = 0; k < 6; k++) { const L = s2[k] && s2[k][0]; if (L) { L6[k].position.set(L.x, L.y, L.z); L6[k].intensity = (L.i || 1) * 1.9; L6[k].distance = L.r || 26; } } }
      const n = Env.night; scene.background.setRGB(lerp(0.62, 0.03, n), lerp(0.77, 0.05, n), lerp(0.91, 0.1, n));
      it.hemiK = lerp(1.5, 0.9, n); if (it.sunL) { it.sunL.intensity = (1 - n) * 0.9; it.sunL.position.set(-60, 80, 120); }
      // ascenseurs : on entre dans la cabine → on arrive à l'autre bout
      if (!it._liftT || it._liftT < Env.time) for (const Lf of lifts) if (Math.abs(P.x - Lf.x) < 0.9 && Math.abs(P.z - Lf.z) < 0.9 && Math.abs(P.y - (Lf.back ? 60 : 0)) < 1) { P.set(Lf.to.x, Lf.to.y, Lf.to.z); Foot.vy = 0; Foot.vel = null; Cam.fpsYaw = Lf.to.yaw; it._liftT = Env.time + 1.5; UIHooks.toast(Lf.back ? 'Retour au rez-de-chaussée' : 'Vigie de la tour de contrôle'); break; }
    });
    while (it.lights.length < 6) it.lights.push({ x: 0, y: -50, z: 0, i: 0 });
    return it;
  },
  /* ---------------- hall des départs : enregistrement ---------------- */
  checkin(it, R) {
    const kit = it.kit;
    // trois îlots de 10 comptoirs (face côté ville), tapis à bagages derrière, panneaux de compagnie
    [-26, 0, 26].forEach((cx, k) => {
      const z = -10, al = [0, 1, 2][k];
      for (let c = 0; c < 10; c++) {
        const x = cx - 11.25 + c * 2.5, p = kit.obj(x, z, 0);
        p(TM.counter, 1.6, 1.05, 0.7, 0, 0.525, -0.1, true); p(IM.stone, 1.7, 0.05, 0.8, 0, 1.07, -0.1);
        p(TM.belt, 0.8, 0.35, 0.9, 1.2, 0.18, 0.1); p(TM.steel, 0.82, 0.04, 0.92, 1.2, 0.37, 0.1);   // balance à bagages
        this.screen(kit, x - 0.2, 1.35, z - 0.42, Math.PI, 0.42, 0.28);
        kit.box(IM.dark, 0.3, 0.04, 0.2, x - 0.2, 1.1, z - 0.3);
        it.spots.stand.push({ x: x - 0.1, y: 0, z: z + 0.8, yaw: Math.PI, staff: true, look: 'agent' });
        if (R() < 0.7) { it.spots.stand.push({ x: x, z: z - 1.3, yaw: 0 }); this.bag(kit, x + 0.55, z - 1.25, R() * 6, R); }
      }
      kit.box(TM.belts, 25, 0.6, 1.2, cx, 0.3, z + 1.6, 0, true);   // convoyeur collecteur
      kit.box(TM.steel, 25.4, 0.08, 1.3, cx, 0.62, z + 1.6);
      kit.box(TM.counter, 25.6, 3.4, 0.3, cx, 1.7, z + 2.5, 0, true);   // cloison arrière
      for (let s = 0; s < 3; s++) { const g = new THREE.PlaneGeometry(7.2, 1.8); g.rotateY(Math.PI); g.translate(cx - 8.4 + s * 8.4, 2.9, z + 2.34); kit.geo(TM.logo[al], g); }
      for (let c = 0; c < 10; c += 2) { const x = cx - 11.25 + c * 2.5; const g = new THREE.PlaneGeometry(0.9, 0.5); g.rotateY(Math.PI); g.translate(x, 2.0, z + 2.33); kit.geo(TM.screenOn, g); }
      // file d'attente en serpentin devant l'îlot
      this.queue(it, cx - 11, z - 12, cx + 11, z - 3, 4);
      for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) if (R() < 0.55) { const x = cx - 10 + q * 4 + R(), zz = z - 10.9 + r * 2.25; it.spots.stand.push({ x, z: zz, yaw: r % 2 ? -Math.PI / 2 : Math.PI / 2 }); if (R() < 0.7) this.bag(kit, x + 0.4, zz + 0.2, R() * 6, R); }
    });
    // écrans géants des départs, information, bornes libre-service, chariots, distributeurs
    for (const sx of [-1, 1]) { this.screen(kit, sx * 14, 7.4, -26, Math.PI, 7.2, 4.5, TM.fidsD); kit.box(IM.dark, 7.6, 0.3, 0.3, sx * 14, 9.8, -26); this.hang(kit, sx * 14 - 3, 9.9, -26, 14); this.hang(kit, sx * 14 + 3, 9.9, -26, 14); }
    for (const sx of [-1, 1]) this.screen(kit, sx * 14, 7.4, -25.8, 0, 7.2, 4.5, TM.fidsD);
    { const p = kit.obj(0, -28, 0); p(TM.counter, 5, 1.1, 1.2, 0, 0.55, 0, true); p(TM.panelBlue, 5.2, 0.4, 1.3, 0, 1.3, 0); this.sign(kit, 'Informations', 0, 3.2, -28, 0, 4, 0.6); it.spots.stand.push({ x: 0, z: -27.2, yaw: 0, staff: true, look: 'agent' }); }
    for (let k = 0; k < 8; k++) { const x = -32 + k * 2 + (k > 3 ? 48 : 0), p = kit.obj(x, -33.5, 0); p(IM.white, 0.6, 1.5, 0.45, 0, 0.75, 0, true); p(IM.dark, 0.5, 0.36, 0.06, 0, 1.4, 0.2); this.screen(kit, x, 1.35, -33.25, 0, 0.42, 0.3); }
    for (const x of [-38, 38]) for (let k = 0; k < 14; k++) { const p = kit.obj(x + (x < 0 ? 1 : -1) * 0.28 * k, -36, 0); p(TM.steel, 0.6, 0.06, 1.0, 0, 0.22, 0); p(TM.steel, 0.6, 0.9, 0.05, 0, 0.7, -0.45); }
    for (const [x, z] of [[-6, -36.5], [6, -36.5]]) { const p = kit.obj(x, z, 0); p(IM.fridge, 1.0, 1.9, 0.8, 0, 0.95, 0, true); }
    for (let k = 0; k < 3; k++) { const p = kit.obj(-20 + k * 1.4, -38.6, 0); p(IM.white, 1.0, 1.8, 0.4, 0, 0.9, 0, true); this.screen(kit, -20 + k * 1.4, 1.35, -38.38, 0, 0.3, 0.22); }
    for (let k = 0; k < 6; k++) this.seats(it, -30 + (k % 3) * 8 + (k > 2 ? 34 : 0), -31, Math.PI, 6);
    for (const x of [-38, -10, 10, 38]) this.plant(kit, x, -38.5, 0, true);
    // signalétique suspendue
    this.sign(kit, 'Enregistrement', 0, 6.4, -18, 0, 9, 1.1); this.hang(kit, -3, 6.95, -18, 14); this.hang(kit, 3, 6.95, -18, 14);
    this.sign(kit, 'Contrôle de sûreté', 0, 6.4, 1.5, 0, 9, 1.1); this.hang(kit, -3, 6.95, 1.5, 14); this.hang(kit, 3, 6.95, 1.5, 14);
    this.sign(kit, 'Arrivées  ↓  Bagages', -38, 5.2, -24, Math.PI / 2, 8, 1.0);
    // marcheurs : entrée → files → contrôle
    it.spots.loops.push([{ x: 0, z: -36 }, { x: -18, z: -24 }, { x: -18, z: -14 }, { x: 0, z: 2 }, { x: 18, z: -14 }, { x: 18, z: -24 }]);
    it.spots.loops.push([{ x: 4, z: -36 }, { x: 30, z: -30 }, { x: 36, z: -16 }, { x: 4, z: -18 }]);
    it.spots.loops.push([{ x: -4, z: -35 }, { x: -34, z: -30 }, { x: -40, z: -15 }, { x: -6, z: -20 }]);
    it.spots.chat.push({ x: -10, z: -33 }, { x: 22, z: -34 });
  },
  /* ---------------- contrôle de sûreté (6 files) ---------------- */
  security(it, R) {
    const kit = it.kit, z0 = 4, z1 = 14;
    // cloison vitrée entre zone publique et zone réservée (ouverte aux files), cloisons pleines aux extrémités
    for (let x = -40; x < 40; x += 1) if (Math.abs(((x + 30) % 10 + 10) % 10 - 5) > 1.1) kit.box(TM.glass, 1.0, 3.0, 0.05, x + 0.5, 1.5, z0, 0, true);
    kit.box(TM.glass, 0.06, 3.0, 44, 40, 1.5, -18, 0, true); kit.box(IM.walls[1], 0.2, 0.4, 44, 40, 3.0, -18);   // vitrage entre zone publique et boutiques sous douane
    for (let k = 0; k < 6; k++) {
      const x = -25 + k * 10;
      const p = kit.obj(x, z0, 0);
      p(TM.steel, 1.2, 0.85, 6, -1.2, 0.425, -3.5, true); for (let t = 0; t < 4; t++) p(IM.dark, 0.5, 0.06, 0.4, -1.2, 0.88, -5.5 + t * 0.6);   // table de dépose + bacs
      p(IM.white, 1.6, 1.8, 2.8, -1.1, 0.9, 0.4, true); p(IM.dark, 0.9, 0.8, 2.9, -1.1, 1.0, 0.4); p(TM.belt, 0.9, 0.06, 6, -1.1, 0.86, 1.5);   // tunnel à rayons X
      this.screen(kit, -2.4, 1.4, 1.2, Math.PI / 2, 0.5, 0.35);
      p(IM.white, 0.15, 2.3, 0.5, 0.25, 1.15, 0.6, true); p(IM.white, 0.15, 2.3, 0.5, 1.25, 1.15, 0.6, true); p(IM.white, 1.15, 0.25, 0.5, 0.75, 2.4, 0.6);   // portique
      kit.geo(TM.glass, cyl(0.85, 0.85, 2.2, 14, x + 0.75, 1.1, z0 + 3.2)); p(IM.white, 1.9, 0.12, 1.9, 0.75, 2.26, 3.2);   // scanner corporel
      p(TM.steel, 1.2, 0.85, 4, -1.2, 0.425, 5.5, true);   // table de reprise
      it.spots.stand.push({ x: x - 2.5, z: z0 + 1, yaw: Math.PI / 2, staff: true, look: 'security' }, { x: x + 1.6, z: z0 + 1.6, yaw: -Math.PI / 2, staff: true, look: 'security' }, { x: x - 0.2, z: z0 - 3, yaw: 0 }, { x: x - 0.2, z: z0 + 6.3, yaw: 0 });
      this.bag(kit, x - 1.2, z0 - 2.4, 0, R, 0.88);
      if (k % 2 === 0) { this.sign(kit, 'Contrôle de sûreté', x, 3.4, z0 - 0.2, 0, 4, 0.5, false); }
    }
    kit.box(IM.walls[1], 80, 0.4, 0.3, 0, 3.0, z0);
  },
  /* ---------------- zone sous douane : hors taxes, boutiques, restauration, portes ---------------- */
  airside(it, R) {
    const kit = it.kit;
    // allée centrale (tapis roulants) et cloison arrière de la zone publique (z = 14) au-delà de la sûreté
    for (const x0 of [-36, 12]) { kit.box(IM.dark, 22, 0.2, 1.4, x0 + 11, 0.1, 16.5); kit.box(TM.steel, 22, 1.0, 0.08, x0 + 11, 0.6, 15.75, 0, true); kit.box(TM.steel, 22, 1.0, 0.08, x0 + 11, 0.6, 17.25, 0, true); }
    // salles d'embarquement A1 à A6 le long de la façade côté pistes
    for (let g = 0; g < 6; g++) {
      const gx = -30 + g * 25;
      for (let r = 0; r < 4; r++) for (const sx of [-1, 1]) this.seats(it, gx + sx * 5.2, 22 + r * 3.4, r % 2 ? Math.PI : 0, 7);
      const p = kit.obj(gx, 37.4, Math.PI);
      p(TM.counter, 3.2, 1.05, 0.8, 0, 0.525, 0, true); p(TM.panelBlue, 3.3, 0.3, 0.9, 0, 1.2, 0);
      this.screen(kit, gx - 0.7, 1.35, 37.75, 0, 0.42, 0.28); this.screen(kit, gx + 0.7, 1.35, 37.75, 0, 0.42, 0.28);
      it.spots.stand.push({ x: gx - 0.6, z: 38.2, yaw: Math.PI, staff: true, look: 'agent' }, { x: gx + 0.8, z: 38.2, yaw: Math.PI, staff: true, look: 'agent' });
      this.sign(kit, 'Porte A' + (g + 1), gx, 4.6, 36.2, 0, 3.2, 0.9); this.hang(kit, gx - 1.2, 5.1, 36.2, 14); this.hang(kit, gx + 1.2, 5.1, 36.2, 14);
      this.screen(kit, gx + 3.2, 2.6, 36.8, Math.PI, 1.6, 0.95, TM.fidsD);
      kit.box(IM.dark, 2.4, 2.6, 0.1, gx + 6, 1.3, 39.8); kit.box(TM.yellow, 2.6, 0.12, 0.12, gx + 6, 2.7, 39.7);   // porte vers la passerelle
      for (let k = 0; k < 4; k++) if (R() < 0.6) this.bag(kit, gx - 6 + k * 3.4 + R(), 23.4 + Math.floor(R() * 3) * 3.4, R() * 6, R);
      kit.box(TM.carpet, 22, 0.02, 15, gx, 0.011, 28);
      // bornes de recharge, poubelles de tri
      { const q = kit.obj(gx + 9.6, 20.5, 0); q(IM.white, 0.4, 1.1, 0.4, 0, 0.55, 0, true); q(TM.yellow, 0.42, 0.1, 0.42, 0, 1.0, 0); }
      if (!Interior.prop(kit, 'ph_trash', gx - 9.6, 0, 19.7, 0, { inst: true, col: true })) for (let k = 0; k < 3; k++) kit.box([TM.yellow, TM.green, IM.dark][k], 0.35, 0.9, 0.35, gx - 10 + k * 0.4, 0.45, 19.6, 0, true);
      it.spots.loops.push([{ x: gx - 8, z: 18.5 }, { x: gx + 8, z: 18.5 }, { x: gx + 2, z: 34 }]);
    }
    // aire de jeux pour enfants, fumoir vitré, fontaines à eau, sculpture suspendue (avion en modèle réduit)
    { const x = 100, z = 30; kit.box(TM.carpet, 12, 0.03, 10, x, 0.015, z); for (let k = 0; k < 5; k++) kit.box([TM.yellow, TM.red, TM.green, TM.panelBlue, IM.white][k], 1.2 + (k % 2), 0.6 + k * 0.25, 1.2, x - 4 + k * 2, 0.3 + k * 0.12, z - 2 + (k % 3), 0, true); this.sign(kit, 'Correspondances', x, 4.2, 18.6, 0, 6, 0.8); }
    { const P = PlaneLib.make('jet', 0); P.group.scale.setScalar(0.18); P.group.position.set(10, 9.2, 18); P.group.rotation.y = 0.6; it.scene.add(P.group); this.hang(kit, 10, 10.2, 18, 14); }
    // boutique hors taxes (traversante)
    this.dutyFree(it, R, 42, 72, -36, 12);
    // boutiques sous la mezzanine
    const zp = kit.zone; kit.zone = 'shops'; this.shopFashion(it, R, 80, 92, -36, -14); this.shopTech(it, R, 93, 105, -36, -14); this.shopPress(it, R, 106, 118, -36, -14);
    // restauration (café, restaurant, bar)
    kit.zone = 'food'; this.foodCourt(it, R, 80, 118, -12, 10); kit.zone = zp;
    this.sign(kit, 'Hors taxes  —  Duty Free', 57, 6.8, 13, 0, 9, 1.0); this.sign(kit, 'Restaurants  ·  Cafés', 100, 5.6, 11, 0, 8, 0.9); this.sign(kit, '✈  Portes A1 – A6   →', 30, 6.4, 15, 0, 10, 1.0);
    it.spots.loops.push([{ x: 20, z: 15.8 }, { x: 60, z: 16 }, { x: 78, z: 0 }, { x: 60, z: -20 }, { x: 44, z: 14 }]);
    it.spots.loops.push([{ x: 78, z: 14 }, { x: 110, z: 16 }, { x: 110, z: 36 }, { x: 60, z: 30 }]);
    it.spots.chat.push({ x: 40, z: 25 }, { x: -20, z: 35 });
  },
  dutyFree(it, R, x0, x1, z0, z1) {
    const kit = it.kit, cx = (x0 + x1) / 2, zPrev = kit.zone; kit.zone = 'duty';
    kit.box(TM.floor, x1 - x0, 0.02, z1 - z0, cx, 0.012, (z0 + z1) / 2);
    kit.box(IM.dark, x1 - x0, 1.2, 0.3, cx, H_SEC() + 2, z1 + 0.2); { const g = new THREE.PlaneGeometry(16, 1.0); g.translate(cx, H_SEC() + 2, z1 + 0.36); kit.geo(TM.shop.duty, g); }
    // gondoles parfums / alcools / chocolats, comptoirs beauté, caisses
    const sets = ['bottles', 'candy', 'bottles', 'jars', 'candy', 'bottles'];
    for (let r = 0; r < 6; r++) for (let c = 0; c < 2; c++) {
      const x = x0 + 5 + c * 13, z = z0 + 6 + r * 7.2, L = 9;
      kit.box(IM.white, L, 1.55, 0.24, x + L / 2, 0.775, z, 0, true); kit.box(IM.dark, L, 0.12, 1.1, x + L / 2, 0.06, z); kit.cols.push({ minX: x, maxX: x + L, minZ: z - 0.55, maxZ: z + 0.55, y0: 0, y1: 1.6, type: 'wall' });
      for (let lv = 0; lv < 3; lv++) for (const sd of [-1, 1]) { const y = 0.45 + lv * 0.42; kit.box(IM.glass, L, 0.02, 0.4, x + L / 2, y, z + sd * 0.33); Interior.propRow(kit, 'x', x + 0.1, x + L - 0.1, z + sd * 0.32, y + 0.01, sd > 0 ? 0 : Math.PI, R, sets[(r + c + lv) % sets.length], 0.3, 0.9, 1.25); }
      kit.box(TM.panelLit, L, 0.06, 0.26, x + L / 2, 1.58, z);
    }
    for (let k = 0; k < 4; k++) { const p = kit.obj(x1 - 3, z0 + 6 + k * 9, Math.PI / 2); p(IM.white, 2.4, 1.0, 0.7, 0, 0.5, 0, true); this.screen(kit, x1 - 2.6, 1.25, z0 + 6 + k * 9, -Math.PI / 2, 0.35, 0.25); it.spots.stand.push({ x: x1 - 2.1, z: z0 + 6 + k * 9, yaw: -Math.PI / 2, staff: true, look: 'seller' }); }
    Interior.wallShelves(kit, 'x', z0, x0 + 1, x1 - 1, 1, R, 5, IM.bottleLit, 2.6, 0.45);
    for (let k = 0; k < 6; k++) it.spots.stand.push({ x: x0 + 4 + R() * 24, z: z0 + 9.6 + Math.floor(R() * 5) * 7.2, yaw: R() * 6 });
    it.spots.loops.push([{ x: x0 + 3, z: z1 - 1 }, { x: x0 + 3, z: z0 + 3 }, { x: x1 - 6, z: z0 + 3 }, { x: x1 - 6, z: z1 - 1 }]);
    kit.zone = zPrev;
  },
  shopWalls(it, x0, x1, z0, z1, sign) {
    const kit = it.kit, h = 6.5, cx = (x0 + x1) / 2;
    kit.box(IM.walls[2], 0.2, h, z1 - z0, x0, h / 2, (z0 + z1) / 2, 0, true); kit.box(IM.walls[2], 0.2, h, z1 - z0, x1, h / 2, (z0 + z1) / 2, 0, true);
    for (const sx of [-1, 1]) kit.box(TM.glass, (x1 - x0) / 2 - 2, 3.4, 0.06, cx + sx * ((x1 - x0) / 4 + 1), 1.7, z1, 0, true);
    kit.box(IM.dark, x1 - x0, 1.0, 0.3, cx, 4.0, z1); const g = new THREE.PlaneGeometry(x1 - x0 - 1.4, 0.8); g.translate(cx, 4.0, z1 + 0.16); kit.geo(sign, g);
    kit.box(TM.floor, x1 - x0, 0.02, z1 - z0, cx, 0.012, (z0 + z1) / 2);
    it.lights.push({ x: cx, y: 6.0, z: (z0 + z1) / 2, i: 1.0, r: 16 });
  },
  shopFashion(it, R, x0, x1, z0, z1) {
    const kit = it.kit; this.shopWalls(it, x0, x1, z0, z1, TM.shop.mode);
    for (let r = 0; r < 3; r++) { const z = z0 + 4 + r * 6, x = (x0 + x1) / 2; kit.box(TM.steel, 4, 0.04, 0.04, x, 1.6, z); for (const sx of [-1.9, 1.9]) kit.box(TM.steel, 0.04, 1.6, 0.04, x + sx, 0.8, z); for (let k = 0; k < 10; k++) { const t = k % 3, m = IM.goods[Math.floor(R() * IM.goods.length)]; const gg = garmentGeo(t).clone(); gg.rotateY(Math.PI / 2); gg.translate(x - 1.7 + k * 0.38, 1.55, z); kit.geo(m, gg); } kit.cols.push({ minX: x - 2, maxX: x + 2, minZ: z - 0.3, maxZ: z + 0.3, y0: 0, y1: 1.7, type: 'wall' }); }
    Interior.wallShelves(kit, 'x', z0, x0 + 0.5, x1 - 0.5, 1, R, 4, IM.goods, 2.2);
    { const p = kit.obj(x1 - 2, z1 - 3, -Math.PI / 2); p(IM.woodLight, 2.4, 1.0, 0.7, 0, 0.5, 0, true); it.spots.stand.push({ x: x1 - 1.3, z: z1 - 3, yaw: -Math.PI / 2, staff: true, look: 'seller' }); }
    for (let k = 0; k < 2; k++) { const p = kit.obj(x0 + 1.2, z0 + 8 + k * 6, Math.PI / 2); p(IM.white, 0.4, 1.8, 0.5, 0, 0.9, 0); p(IM.woodDark, 0.5, 0.05, 0.6, 0, 1.85, 0); }
    it.spots.stand.push({ x: (x0 + x1) / 2 + 1, z: z0 + 7, yaw: 0 }, { x: (x0 + x1) / 2 - 1.2, z: z0 + 13, yaw: Math.PI });
  },
  shopTech(it, R, x0, x1, z0, z1) {
    const kit = it.kit; this.shopWalls(it, x0, x1, z0, z1, TM.shop.tech);
    for (let r = 0; r < 3; r++) { const z = z0 + 4 + r * 6, x = (x0 + x1) / 2; kit.box(IM.white, 5, 0.9, 1.2, x, 0.45, z, 0, true); for (let k = 0; k < 6; k++) { const p = kit.obj(x - 2.1 + k * 0.84, z, 0.4); p(IM.dark, 0.3, 0.02, 0.2, 0, 0.92, 0); p(TM.screenOn, 0.32, 0.22, 0.02, 0, 1.03, -0.08); } }
    for (let k = 0; k < 4; k++) { const g = new THREE.PlaneGeometry(1.6, 0.9); g.translate(x0 + 2 + k * 2.6, 2.4, z0 + 0.22); kit.geo(TM.screenOn, g); }
    Interior.wallShelves(kit, 'z', x1, z0 + 1, z1 - 2, -1, R, 4, IM.goods, 2.2);
    { const p = kit.obj(x0 + 2, z1 - 3, Math.PI / 2); p(IM.white, 2.4, 1.0, 0.7, 0, 0.5, 0, true); it.spots.stand.push({ x: x0 + 1.3, z: z1 - 3, yaw: Math.PI / 2, staff: true, look: 'seller' }); }
    it.spots.stand.push({ x: (x0 + x1) / 2, z: z0 + 5.2, yaw: Math.PI });
  },
  shopPress(it, R, x0, x1, z0, z1) {
    const kit = it.kit; this.shopWalls(it, x0, x1, z0, z1, TM.shop.press);
    Interior.wallShelves(kit, 'x', z0, x0 + 0.5, x1 - 0.5, 1, R, 5, IM.goods, 2.2); Interior.wallShelves(kit, 'z', x1, z0 + 1, z1 - 3, -1, R, 5, IM.goods, 2.2);
    for (let r = 0; r < 2; r++) { const x = x0 + 4 + r * 4, z = (z0 + z1) / 2; kit.box(IM.woodDark, 1.4, 1.2, 8, x, 0.6, z, 0, true); for (let lv = 0; lv < 2; lv++) Interior.propRow(kit, 'z', z - 3.8, z + 3.8, x + (lv ? 0.4 : -0.4), 1.21, lv ? -Math.PI / 2 : Math.PI / 2, R, 'books', 0.26); }
    { const p = kit.obj(x1 - 2, z1 - 2, -Math.PI / 2); p(IM.woodLight, 2.0, 1.0, 0.7, 0, 0.5, 0, true); Interior.propRow(kit, 'z', z1 - 2.9, z1 - 1.1, x1 - 2.2, 1.0, -Math.PI / 2, R, 'candy', 0.12); it.spots.stand.push({ x: x1 - 1.3, z: z1 - 2, yaw: -Math.PI / 2, staff: true, look: 'seller' }); }
    it.spots.stand.push({ x: x0 + 6, z: z0 + 6, yaw: 0 });
  },
  foodCourt(it, R, x0, x1, z0, z1) {
    const kit = it.kit;
    kit.box(IM.wood, x1 - x0, 0.02, z1 - z0, (x0 + x1) / 2, 0.012, (z0 + z1) / 2);
    // comptoir du café : vitrine à pâtisseries, machine à espresso, tableau-menu
    const cz = z0 + 1.5;
    kit.box(IM.woodDark, 14, 1.05, 0.9, x0 + 9, 0.525, cz, 0, true); kit.box(IM.stone, 14.2, 0.05, 1.0, x0 + 9, 1.075, cz);
    kit.box(IM.glass, 4, 0.5, 0.7, x0 + 5, 1.35, cz); Interior.propRow(kit, 'x', x0 + 3.2, x0 + 6.8, cz, 1.1, 0, R, 'pastry', 0.1);
    { const p = kit.obj(x0 + 11, cz - 0.1, 0); p(TM.steel, 1.0, 0.6, 0.55, 0, 1.4, 0); p(IM.dark, 0.9, 0.12, 0.5, 0, 1.15, 0.05); }
    for (let k = 0; k < 3; k++) { const g = new THREE.PlaneGeometry(2.2, 1.2); g.translate(x0 + 4 + k * 3, 3.0, z0 + 0.12); kit.geo(TM.screenOn, g); }
    { const g = new THREE.PlaneGeometry(10, 0.8); g.translate(x0 + 9, 4.6, z0 + 0.15); kit.geo(TM.shop.cafe, g); }
    it.spots.stand.push({ x: x0 + 6, z: cz - 0.9, yaw: Math.PI, staff: true, look: 'barista' }, { x: x0 + 11, z: cz - 0.9, yaw: Math.PI, staff: true, look: 'barista' });
    for (let k = 0; k < 4; k++) it.spots.stand.push({ x: x0 + 4 + k * 2.4, z: cz + 1.3 + (k % 2) * 0.8, yaw: Math.PI });
    // bar (côté est) avec tabourets et rétroéclairage
    kit.box(IM.dark, 0.9, 1.1, 10, x1 - 2.5, 0.55, (z0 + z1) / 2 + 1, 0, true); kit.box(IM.stone, 1.0, 0.05, 10.2, x1 - 2.5, 1.12, (z0 + z1) / 2 + 1);
    Interior.wallShelves(kit, 'z', x1, z0 + 6, z1 - 2, -1, R, 4, IM.bottleLit, 2.4, 0.3);
    for (let k = 0; k < 7; k++) Interior.stool(kit, x1 - 3.6, z0 + 6.5 + k * 1.3, 0.78);
    { const g = new THREE.PlaneGeometry(6, 0.8); g.rotateY(-Math.PI / 2); g.translate(x1 - 0.2, 3.6, (z0 + z1) / 2 + 1); kit.geo(TM.shop.bar, g); }
    it.spots.stand.push({ x: x1 - 1.3, z: (z0 + z1) / 2 + 1, yaw: -Math.PI / 2, staff: true, look: 'barman' });
    for (let k = 0; k < 5; k++) if (R() < 0.7) it.spots.sit.push({ x: x1 - 3.6, y: 0, z: z0 + 6.5 + k * 1.3, yaw: Math.PI / 2, pel: 0.8 });
    // tables du restaurant
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
      const x = x0 + 4 + c * 5.2, z = z0 + 6 + r * 5.4; Interior.roundTable(kit, x, z, IM.woodLight);
      for (const a of [0, Math.PI]) { const cxx = x + Math.sin(a) * 0.75, czz = z + Math.cos(a) * 0.75; Interior.chair(kit, cxx, czz, a + Math.PI, IM.woodDark); if (R() < 0.55) it.spots.sit.push({ x: cxx, y: 0, z: czz, yaw: a + Math.PI, pel: 0.47 }); }
      if (R() < 0.7) { Interior.cup(kit, x + 0.15, 0.76, z); if (R() < 0.6) Interior.item(kit, ['kn_croissant', 'kn_sandwich', 'kn_salad', 'kn_burger', 'kn_muffin'][Math.floor(R() * 5)], x - 0.15, 0.76, z + 0.1, R() * 6, 0.08); }
    }
    { const g = new THREE.PlaneGeometry(9, 0.8); g.translate(x0 + 18, 5.8, z1 + 0.05); kit.geo(TM.shop.resto, g); }
    for (const [x, z] of [[x0 + 1, z1 - 1], [x1 - 6, z1 - 1]]) this.plant(kit, x, z, 0, true);
    it.lights.push({ x: x0 + 9, y: 6.0, z: z0 + 3, i: 1.1, r: 18 }, { x: x0 + 14, y: 6.0, z: z0 + 12, i: 1.0, r: 18 }, { x: x1 - 4, y: 6.0, z: (z0 + z1) / 2, i: 0.9, r: 14 });
  },
  /* ---------------- mezzanine : salon de compagnie et restaurant panoramique ---------------- */
  mezzanine(it, R, MZ) {
    const kit = it.kit, x0 = 72, x1 = 118.5, z0 = -36.5, z1 = 10.5;
    kit.box(TM.ceil, x1 - x0, 0.4, z1 - z0, (x0 + x1) / 2, MZ - 0.2, (z0 + z1) / 2);   // dalle (plafond des boutiques en dessous)
    kit.box(TM.carpet, 46.5, 0.02, 46.5, (x0 + x1) / 2, MZ + 0.012, (z0 + z1) / 2);
    // trémie de l'escalier : garde-corps vitrés, escalier et escalier mécanique
    const ST = { x0: 72, x1: 80, z0: -10, z1: 10.5 };
    kit.box(TM.glass, 0.05, 1.1, 46.5, x0, MZ + 0.55, (z0 + z1) / 2, 0, true);
    kit.box(TM.glass, x1 - x0, 1.1, 0.05, (x0 + x1) / 2, MZ + 0.55, z1, 0, true);
    kit.box(TM.glass, 0.05, 1.1, ST.z1 - ST.z0, ST.x1, MZ + 0.55, (ST.z0 + ST.z1) / 2, 0, true);
    for (let k = 0; k < 26; k++) { const t = k / 26, z = 10 - (k + 0.5) / 26 * 20, h = (k + 1) * MZ / 26; kit.box(IM.stoneLight, 4, h, 20 / 26 + 0.01, 74, h / 2, z); }
    for (let k = 0; k < 26; k++) { const z = 10 - (k + 0.5) / 26 * 20, h = (k + 1) * MZ / 26; kit.box(TM.belts, 1.4, h, 20 / 26 + 0.01, 77.6, h / 2, z); }
    kit.box(TM.steel, 0.15, 1.0, 21, 76.3, 1.0 + 3.25, 0, -Math.atan2(MZ, 20)); kit.cols.push({ minX: 76.2, maxX: 80, minZ: -10, maxZ: 10.5, y0: 0, y1: MZ + 1, type: 'wall' });
    // salon de compagnie (côté sud) : canapés, fauteuils, buffet, bar, postes de travail
    const lz0 = z0 + 1, lz1 = -14;
    kit.box(IM.walls[3], x1 - 80, 3.6, 0.2, (80 + x1) / 2, MZ + 1.8, lz1, 0, true);
    { const g = new THREE.PlaneGeometry(9, 0.9); g.translate(100, MZ + 3.0, lz1 + 0.12); kit.geo(TM.shop.lounge, g); }
    kit.box(TM.glass, 3, 2.6, 0.05, 90, MZ + 1.3, lz1);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const x = 82 + c * 8.5, z = lz0 + 4 + r * 6.5;
      Interior.prop(kit, 'kf_couch', x, MZ, z - 1.2, 0, { dim: [2.2, 0.85, 0.95], col: true }); it.spots.sit.push({ x: x - 0.5, y: MZ, z: z - 1.1, yaw: 0, pel: 0.5 }, { x: x + 0.5, y: MZ, z: z - 1.1, yaw: 0, pel: 0.5 });
      Interior.prop(kit, 'kf_armchair', x - 1.6, MZ, z + 0.4, Math.PI / 2, { dim: [0.95, 0.9, 0.9], col: true }); Interior.prop(kit, 'kf_armchair', x + 1.6, MZ, z + 0.4, -Math.PI / 2, { dim: [0.95, 0.9, 0.9], col: true });
      if (R() < 0.5) it.spots.sit.push({ x: x - 1.5, y: MZ, z: z + 0.4, yaw: Math.PI / 2, pel: 0.5 });
      Interior.prop(kit, 'kf_table_low', x, MZ, z + 0.3, 0, { dim: [1.1, 0.42, 0.6], col: true }); Interior.cup(kit, x + 0.2, MZ + 0.43, z + 0.3);
      Interior.prop(kit, 'kf_lamp_standing', x + 2.6, MZ, z - 1.6, 0, { h: 1.6 }); Interior.prop(kit, 'kf_rug_rectangle_A', x, MZ + 0.02, z, 0, { dim: [3.4, 0.012, 2.6] });
    }
    // buffet et bar du salon
    kit.box(IM.woodDark, 10, 0.95, 0.9, 100, MZ + 0.475, lz0 + 0.8, 0, true); kit.box(IM.stone, 10.2, 0.05, 1.0, 100, MZ + 0.975, lz0 + 0.8);
    for (let k = 0; k < 8; k++) Interior.item(kit, ['kn_croissant', 'kn_salad', 'kn_sandwich', 'kn_cake', 'kn_fruit', 'kn_cheese', 'kn_muffin', 'kn_apple'][k], 96 + k * 1.1, MZ + 1.0, lz0 + 0.8, 0, 0.1);
    Interior.wallShelves(kit, 'x', z0, 106, 117, 1, R, 4, IM.bottleLit, 2.4, 0.3);
    it.spots.stand.push({ x: 101, z: lz0 + 0.2, yaw: 0, y: MZ, staff: true, look: 'waiter' }, { x: 112, z: z0 + 1.2, yaw: 0, y: MZ, staff: true, look: 'barman' });
    for (let k = 0; k < 6; k++) { const x = 115, z = lz0 + 4 + k * 2.6; kit.box(IM.woodLight, 1.4, 0.05, 0.7, x, MZ + 0.75, z); kit.box(IM.dark, 0.05, 0.75, 0.6, x - 0.65, MZ + 0.37, z); Interior.chair(kit, x - 1.0, z, Math.PI / 2, IM.leather, MZ); this.screen(kit, x + 0.4, MZ + 1.0, z, -Math.PI / 2, 0.5, 0.3); if (R() < 0.5) it.spots.sit.push({ x: x - 0.95, y: MZ, z, yaw: Math.PI / 2, pel: 0.5, desk: true }); }
    // restaurant panoramique (côté nord de la mezzanine, au-dessus du hall des portes)
    kit.zone = 'resto';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      const x = 83 + c * 5.8, z = -10 + r * 5;
      Interior.prop(kit, 'kr_table_round_A', x, MZ, z, 0, { dim: [1.1, 0.76, 1.1], col: true });
      for (const a of [0.4, 0.4 + Math.PI]) { const cx = x + Math.sin(a) * 0.85, cz = z + Math.cos(a) * 0.85; Interior.prop(kit, 'kr_chair_A', cx, MZ, cz, a + Math.PI, { dim: [0.46, 0.9, 0.5] }); if (R() < 0.55) it.spots.sit.push({ x: cx, y: MZ, z: cz, yaw: a + Math.PI, pel: 0.47 }); }
      Interior.tableware(kit, x, MZ + 0.77, z, 0, 0.9, 0.9);
    }
    it.spots.loops.push([{ x: 82, z: -8, y: MZ }, { x: 116, z: -8, y: MZ }, { x: 116, z: 8, y: MZ }, { x: 82, z: 8, y: MZ }]);
    it.lights.push({ x: 90, y: MZ + 3.2, z: -26, i: 1.0, r: 16 }, { x: 108, y: MZ + 3.2, z: -26, i: 1.0, r: 16 }, { x: 95, y: MZ + 3.2, z: 0, i: 1.0, r: 18 });
  },
  /* ---------------- arrivées : bagages, douane, hall, loueurs ---------------- */
  arrivals(it, R) {
    const kit = it.kit, x0 = -118, x1 = -42;
    kit.box(IM.walls[1], 0.25, 9, 46, x1, 4.5, 17, 0, true);   // séparation avec les départs (côté bagages et coulisses)
    for (const [a, b2] of [[-118, -87.5], [-84.5, -71.5], [-68.5, -42]]) kit.box(IM.walls[1], b2 - a, 6, 0.25, (a + b2) / 2, 3, 0, 0, true);   // salle de livraison / hall : deux couloirs de douane
    // salle de livraison des bagages : 3 tapis ovales avec bagages en mouvement
    const carousels = [];
    for (let k = 0; k < 3; k++) {
      const cx = -88 + k * 20, cz = 20, L = 12, r = 2.2;
      kit.box(IM.white, 2.0, 0.7, L, cx, 0.35, cz, 0, true); kit.box(TM.steel, 2.2, 0.06, L + 0.2, cx, 0.72, cz);
      for (const sd of [-1, 1]) kit.box(TM.belts, 0.9, 0.42, L, cx + sd * (1.0 + 0.45), 0.21, cz, 0, true);
      kit.geo(TM.belts, cyl(r, r, 0.42, 20, cx, 0.21, cz + L / 2)); kit.geo(TM.belts, cyl(r, r, 0.42, 20, cx, 0.21, cz - L / 2));
      kit.cols.push({ minX: cx - r, maxX: cx + r, minZ: cz - L / 2 - r, maxZ: cz + L / 2 + r, y0: 0, y1: 0.8, type: 'wall' });
      this.screen(kit, cx, 3.2, cz - L / 2 - r - 0.6, Math.PI, 1.8, 1.0, TM.fidsA); this.hang(kit, cx, 3.7, cz - L / 2 - r - 0.6, 14);
      carousels.push({ cx, cz, L, r });
      for (let q = 0; q < 6; q++) { const a = q / 6 * Math.PI * 2; it.spots.stand.push({ x: cx + Math.sin(a) * (r + 1.3) * 1.2, z: cz + Math.cos(a) * (L / 2 + r + 1.2), yaw: a + Math.PI }); }
    }
    // bagages en mouvement (un maillage instancié par couleur, positions mises à jour à chaque image)
    { const bags = [], perC = 18; const g = bx(0.62, 0.3, 0.42); const ms = TM.bag.slice(0, 4).map(m => { const im = new THREE.InstancedMesh(g, m, perC * 3); im.frustumCulled = false; im.castShadow = true; it.scene.add(im); return im; });
      for (let k = 0; k < perC * 3; k++) bags.push({ c: carousels[Math.floor(k / perC)], s: (k % perC) / perC + R() * 0.02, m: ms[k % 4], i: Math.floor(k / 4), rot: R() * 0.6 });
      const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), Yv = new THREE.Vector3(0, 1, 0);
      const counts = new Map(); for (const b2 of bags) { const n = (counts.get(b2.m) || 0); b2.i = n; counts.set(b2.m, n + 1); }
      for (const m of ms) m.count = counts.get(m) || 0;
      it.anims.push((dt) => {
        for (const b2 of bags) {
          b2.s = (b2.s + dt * 0.012) % 1; const c = b2.c, per = 2 * c.L + 2 * Math.PI * (c.r - 0.75), d = b2.s * per, rr = c.r - 0.75;
          let x, z, a;
          if (d < c.L) { x = c.cx + rr; z = c.cz + c.L / 2 - d; a = Math.PI; }
          else if (d < c.L + Math.PI * rr) { const t = (d - c.L) / rr; x = c.cx + Math.cos(t) * rr; z = c.cz - c.L / 2 - Math.sin(t) * rr; a = Math.PI + t; }
          else if (d < 2 * c.L + Math.PI * rr) { x = c.cx - rr; z = c.cz - c.L / 2 + (d - c.L - Math.PI * rr); a = 0; }
          else { const t = (d - 2 * c.L - Math.PI * rr) / rr; x = c.cx - Math.cos(t) * rr; z = c.cz + c.L / 2 + Math.sin(t) * rr; a = t; }
          Q.setFromAxisAngle(Yv, a + b2.rot); Mx.compose(V.set(x, 0.58, z), Q, S); b2.m.setMatrixAt(b2.i, Mx);
        }
        for (const m of ms) m.instanceMatrix.needsUpdate = true;
      });
    }
    for (let k = 0; k < 4; k++) for (let q = 0; q < 10; q++) { const p = kit.obj(-114 + q * 0.3, 2 + k * 1.2, Math.PI / 2); p(TM.steel, 0.6, 0.06, 1.0, 0, 0.22, 0); p(TM.steel, 0.6, 0.9, 0.05, 0, 0.7, -0.45); }   // chariots
    { const p = kit.obj(-58, 34, Math.PI); p(TM.counter, 4, 1.05, 0.8, 0, 0.525, 0, true); this.sign(kit, 'Livraison des bagages', -58, 3.4, 33.4, 0, 6, 0.7); it.spots.stand.push({ x: -58, z: 34.6, yaw: Math.PI, staff: true, look: 'agent' }); }
    // douane : couloirs vert et rouge
    this.sign(kit, 'Rien à déclarer', -86, 3.6, 0.3, Math.PI, 5, 0.7, false); this.sign(kit, 'Marchandises à déclarer', -70, 3.6, 0.3, Math.PI, 6, 0.7, false);
    { const p = kit.obj(-70, -3, 0); p(IM.white, 3, 1.0, 0.8, 0, 0.5, 0, true); it.spots.stand.push({ x: -70, z: -3.8, yaw: 0, staff: true, look: 'security' }); }
    // hall d'arrivée : barrière d'accueil, point de rencontre, loueurs, café, presse, change
    kit.box(TM.steel, 30, 1.0, 0.08, -78, 0.5, -6, 0, true); for (let k = 0; k < 10; k++) it.spots.stand.push({ x: -92 + k * 3 + R(), z: -7.0 - R() * 1.5, yaw: 0 });
    this.sign(kit, 'Point de rencontre', -78, 4.4, -6.5, 0, 6, 0.7);
    const rent = [TM.shop.rent1, TM.shop.rent2, TM.shop.rent3, TM.shop.rent4];
    for (let k = 0; k < 4; k++) { const x = -112 + k * 8, z = -32; const p = kit.obj(x, z, 0); p(TM.counter, 6, 1.05, 0.9, 0, 0.525, 0, true); p(IM.stone, 6.1, 0.05, 1.0, 0, 1.07, 0); const g = new THREE.PlaneGeometry(6, 0.9); g.translate(x, 3.0, z - 1.3); kit.geo(rent[k], g); kit.box(IM.walls[0], 7.4, 3.6, 0.2, x, 1.8, z - 1.45, 0, true); this.screen(kit, x - 1.5, 1.35, z + 0.3, 0, 0.42, 0.28); this.screen(kit, x + 1.5, 1.35, z + 0.3, 0, 0.42, 0.28); it.spots.stand.push({ x: x - 1.5, z: z - 0.8, yaw: 0, staff: true, look: 'seller' }, { x: x + 1.2, z: z + 1.2, yaw: Math.PI }); }
    this.sign(kit, 'Location de voitures', -100, 5.0, -26, 0, 8, 0.9); this.sign(kit, 'Taxis  ·  Navettes  ·  Bus', -80, 5.0, -36, 0, 9, 0.9);
    // café des arrivées
    { const x = -60, z = -30; kit.box(IM.woodDark, 8, 1.05, 0.9, x, 0.525, z, 0, true); kit.box(IM.stone, 8.1, 0.05, 1.0, x, 1.07, z); kit.box(IM.glass, 3, 0.45, 0.7, x - 2, 1.32, z); Interior.propRow(kit, 'x', x - 3.4, x - 0.6, z, 1.1, Math.PI, R, 'pastry', 0.1); const g = new THREE.PlaneGeometry(6, 0.8); g.translate(x, 3.4, z - 1.2); kit.geo(TM.shop.cafe, g); kit.box(IM.walls[3], 9, 3.8, 0.2, x, 1.9, z - 1.35, 0, true); it.spots.stand.push({ x, z: z - 0.8, yaw: 0, staff: true, look: 'barista' });
      for (let k = 0; k < 6; k++) { const tx = x - 6 + (k % 3) * 4, tz = z + 4 + Math.floor(k / 3) * 3.4; Interior.roundTable(kit, tx, tz, IM.woodLight); Interior.chair(kit, tx, tz - 0.75, 0, IM.woodDark); Interior.chair(kit, tx, tz + 0.75, Math.PI, IM.woodDark); if (R() < 0.6) it.spots.sit.push({ x: tx, y: 0, z: tz - 0.75, yaw: 0, pel: 0.47 }); Interior.cup(kit, tx + 0.1, 0.76, tz); } }
    // presse, change, distributeurs, pharmacie
    { const x = -50, z = -20, w = 7; kit.box(IM.walls[2], 0.2, 4, 9, x - w / 2, 2, z, 0, true); Interior.wallShelves(kit, 'z', x + w / 2, z - 4, z + 4, -1, R, 5, IM.goods, 2.2); const g = new THREE.PlaneGeometry(5, 0.8); g.rotateY(-Math.PI / 2); g.translate(x + w / 2 - 0.2, 3.4, z); kit.geo(TM.shop.press, g); it.spots.stand.push({ x: x + 1, z: z + 3, yaw: Math.PI, staff: true, look: 'seller' }); }
    { const x = -48, z = -36; const p = kit.obj(x, z, 0); p(TM.counter, 3, 1.1, 0.8, 0, 0.55, 0, true); const g = new THREE.PlaneGeometry(3.6, 0.7); g.translate(x, 2.6, z - 0.5); kit.geo(TM.shop.change, g); for (let k = 0; k < 3; k++) { const q = kit.obj(x + 3 + k * 1.2, z - 0.6, 0); q(IM.white, 1.0, 1.9, 0.5, 0, 0.95, 0, true); this.screen(kit, x + 3 + k * 1.2, 1.4, z - 0.33, 0, 0.3, 0.22); } }
    for (let k = 0; k < 4; k++) this.seats(it, -112 + k * 8, -16, 0, 6);
    for (const x of [-116, -88, -46]) this.plant(kit, x, -38.5, 0, true);
    this.sign(kit, 'Sortie  —  Exit', -80, 4.4, -38.5, 0, 6, 0.7);
    it.spots.loops.push([{ x: -78, z: -2 }, { x: -78, z: -20 }, { x: -60, z: -36 }, { x: -20, z: -36 }]);
    it.spots.loops.push([{ x: -100, z: 6 }, { x: -60, z: 30 }, { x: -78, z: 1 }]);
    it.spots.chat.push({ x: -96, z: -12 }, { x: -66, z: -14 });
  },
  /* ---------------- coulisses : tri des bagages, bureaux, vidéosurveillance, salle de repos ---------------- */
  backstage(it, R) {
    const kit = it.kit;
    // tri des bagages (aile ouest, derrière la salle de livraison) : convoyeurs, chariots, conteneurs, bagagistes
    const bx0 = -118, bx1 = -100, bz0 = 1, bz1 = 16;
    kit.box(IM.walls[1], 0.2, 4.2, 6.8, bx1, 2.1, bz0 + 3.4, 0, true); kit.box(IM.walls[1], 0.2, 4.2, 6.6, bx1, 2.1, bz1 - 3.3, 0, true);
    Interior.swingDoor(it, 'z', bx1, bz0 + 6.8, bz0 + 8.4, 0, 2.2);
    kit.box(IM.walls[1], 18, 4.2, 0.2, (bx0 + bx1) / 2, 2.1, bz1, 0, true);
    kit.box(IM.concrete, 18, 0.02, 15, (bx0 + bx1) / 2, 0.011, (bz0 + bz1) / 2); kit.box(IM.ceiling, 18, 0.1, 15.2, (bx0 + bx1) / 2, 4.25, (bz0 + bz1) / 2);
    kit.box(TM.belts, 1.0, 0.7, 13, bx0 + 1.2, 0.35, (bz0 + bz1) / 2, 0, true); for (let q = 0; q < 5; q++) this.bag(kit, bx0 + 1.2, bz0 + 2 + q * 2.6, R() * 6, R, 0.7);
    kit.box(TM.belts, 12, 0.7, 1.0, (bx0 + bx1) / 2 + 1, 0.35, bz1 - 1.2, 0, true);
    for (let k = 0; k < 4; k++) { const x = bx0 + 5 + k * 3.4, z = bz0 + 4 + (k % 2) * 4, p = kit.obj(x, z, 0); p(IM.metal, 1.6, 1.6, 1.5, 0, 0.95, 0, true); p(IM.dark, 1.6, 0.1, 1.5, 0, 0.1, 0); for (let q = 0; q < 3; q++) this.bag(kit, x - 0.4 + q * 0.4, z, 0, R, 1.75); it.spots.stand.push({ x: x + 1.3, z, yaw: -Math.PI / 2, staff: true, look: 'handler' }); }
    this.sign(kit, 'Tri des bagages', bx1 + 0.15, 2.8, bz0 + 7.6, Math.PI / 2, 3.2, 0.45, false);
    it.lights.push({ x: -109, y: 3.6, z: 8, i: 0.9, r: 12 });
    // bureaux, vidéosurveillance, salle de repos (aile ouest, derrière les arrivées)
    const ox = -118, w = 0.2;
    kit.box(IM.walls[0], w, 4, 20, -108, 2, 28, 0, true);
    for (const zw of [18, 26.5]) { kit.box(IM.walls[0], 7.5, 4, w, -114.25, 2, zw, 0, true); kit.box(IM.walls[0], 1.1, 4, w, -108.55, 2, zw, 0, true); kit.box(IM.walls[0], 1.4, 1.8, w, -109.8, 3.1, zw, 0, true); Interior.swingDoor(it, 'x', zw, -110.5, -109.1, 0, 2.2); }
    kit.box(IM.ceiling, 10, 0.1, 20, -113, 4.05, 28);
    this.sign(kit, 'Personnel autorisé', -109.8, 2.6, 17.85, Math.PI, 2.6, 0.4, false);
    // salle de vidéosurveillance : mur d'écrans, pupitres
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) this.screen(kit, -108.2, 1.2 + r * 0.75, 21 + c * 1.1, -Math.PI / 2, 1.0, 0.65);
    { const p = kit.obj(-110, 22.5, Math.PI / 2); p(IM.dark, 3.4, 0.75, 0.9, 0, 0.375, 0, true); for (let k = 0; k < 3; k++) this.screen(kit, -109.7, 1.05, 21.5 + k, -Math.PI / 2, 0.5, 0.3); Interior.chair(kit, -111, 22, -Math.PI / 2, IM.leather); Interior.chair(kit, -111, 23.5, -Math.PI / 2, IM.leather); it.spots.sit.push({ x: -111, y: 0, z: 22, yaw: -Math.PI / 2, pel: 0.54, desk: true, staffLook: 'security' }, { x: -111, y: 0, z: 23.5, yaw: -Math.PI / 2, pel: 0.54, desk: true }); }
    this.sign(kit, 'Vidéosurveillance', -113, 3.2, 19.2, 0, 3.4, 0.45, false);
    // salle de repos : cuisine, table, canapé, casiers
    Interior.kitchen ? Interior.kitchen(kit, -116.6, 31, Math.PI / 2, 5) : null;
    Interior.table(kit, -112, 33, 0, 2.0, 0.9, 0.75, IM.woodLight, true);
    for (let k = 0; k < 4; k++) it.spots.sit.push({ x: -112.6 + (k % 2) * 1.2, y: 0, z: 32.35 + Math.floor(k / 2) * 1.3, yaw: k < 2 ? 0 : Math.PI, pel: 0.47 });
    for (let k = 0; k < 6; k++) { kit.box(IM.metal, 0.5, 1.9, 0.5, -110.5 + k * 0.52, 0.95, 37.6, 0, true); }
    this.sign(kit, 'Salle de repos', -113, 3.2, 26.7, 0, 3, 0.45, false);
    // ascenseur vers la vigie
    kit.box(IM.metal, 2.4, 2.6, 0.1, -114, 1.3, 28.9); kit.box(IM.dark, 0.04, 2.5, 0.12, -114, 1.25, 28.9);
    kit.box(TM.panelLit, 1.6, 0.03, 1.6, -114, 0.01, 30); this.sign(kit, 'Tour de contrôle  ↑', -114, 3.0, 28.8, Math.PI, 3.6, 0.5, false);
    it.lights.push({ x: -113, y: 3.6, z: 22, i: 0.9, r: 10 }, { x: -113, y: 3.6, z: 32, i: 0.9, r: 10 });
    void ox;
  },
  /* ---------------- vigie de la tour de contrôle (à 60 m, autre volume du même décor) ---------------- */
  tower(it, R) {
    const kit = it.kit, y = 60, cx = 0, cz = 120, r = 9;
    kit.geo(IM.wood, cyl(r, r, 0.2, 24, cx, y - 0.1, cz)); kit.geo(TM.ceil, cyl(r + 0.6, r + 0.6, 0.3, 24, cx, y + 3.9, cz));
    kit.geo(TM.glass, cyl(r + 0.4, r, 3.6, 12, cx, y + 1.9, cz, 0, 0, 0, true));
    for (let k = 0; k < 12; k++) { const a = (k + 0.5) / 12 * Math.PI * 2; kit.box(TM.steel, 0.15, 3.8, 0.15, cx + Math.sin(a) * r, y + 1.9, cz + Math.cos(a) * r, a); }
    // pupitres en anneau, écrans, scopes radar, strips
    for (let k = 0; k < 7; k++) {
      const a = -1.2 + k * 0.4, x = cx + Math.sin(a) * (r - 1.6), z = cz + Math.cos(a) * (r - 1.6);
      const p = kit.obj(x, z, a); p(IM.dark, 2.2, 0.9, 0.9, 0, 0.45, 0, true); p(IM.stone, 2.3, 0.05, 1.0, 0, 0.92, 0);
      this.screen(kit, x - Math.sin(a) * 0.3 + Math.cos(a) * 0.6, y + 1.25, z - Math.cos(a) * 0.3 - Math.sin(a) * 0.6, a + Math.PI, 0.55, 0.42, k % 2 ? TM.radar : TM.screenOn);
      this.screen(kit, x - Math.sin(a) * 0.3 - Math.cos(a) * 0.6, y + 1.25, z - Math.cos(a) * 0.3 + Math.sin(a) * 0.6, a + Math.PI, 0.55, 0.42, TM.screenOn);
      if (k % 2 === 0) { const sx = x - Math.sin(a) * 1.1, sz = z - Math.cos(a) * 1.1; Interior.chair(kit, sx, sz, a + Math.PI, IM.leather, y); it.spots.sit.push({ x: sx, y, z: sz, yaw: a, pel: 0.54, desk: true, staffLook: 'controller' }); }
    }
    kit.box(IM.dark, 0.6, 1.1, 0.6, cx - 3, y + 0.55, cz - 5); kit.box(IM.white, 0.3, 0.2, 0.15, cx - 3, y + 1.2, cz - 5);   // jumelles sur trépied
    for (let k = 0; k < 2; k++) it.spots.stand.push({ x: cx - 2 + k * 3, y, z: cz + 3, yaw: 0, staff: true, look: 'controller' });
    // cabine d'ascenseur (retour)
    kit.box(IM.metal, 2.0, 2.6, 0.1, cx, y + 1.3, cz - r + 0.2); kit.box(TM.panelLit, 1.4, 0.03, 1.4, cx, y + 0.01, cz - 6.8);
    it.lights.push({ x: cx, y: y + 3.3, z: cz, i: 0.8, r: 14 });
    this.sign(kit, 'Ascenseur', cx, y + 2.9, cz - r + 0.35, 0, 2.2, 0.4, false);
  },
  /* ---------------- décor extérieur vu des vitres : aire de trafic, avions, passerelles, piste ---------------- */
  outside(it) {
    const s = it.scene, add = (g, m) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; s.add(o); return o; };
    add(new THREE.PlaneGeometry(1400, 900).rotateX(-Math.PI / 2).translate(0, -0.12, 480), TM.grass);
    add(new THREE.PlaneGeometry(700, 330).rotateX(-Math.PI / 2).translate(0, -0.1, 205), TM.apron);
    add(new THREE.PlaneGeometry(700, 340).rotateX(-Math.PI / 2).translate(0, -0.1, -210), TM.apron);
    add(new THREE.PlaneGeometry(1400, 45).rotateX(-Math.PI / 2).translate(0, -0.08, 560), TM.rwy);
    add(new THREE.PlaneGeometry(1400, 23).rotateX(-Math.PI / 2).translate(0, -0.08, 380), TM.rwy);
    add(new THREE.PlaneGeometry(1400, 0.2).rotateX(-Math.PI / 2).translate(0, -0.07, 380), TM.markY);
    // avions aux portes (vus par les baies), passerelles simplifiées
    [[-30, 'jet', 0], [-5, 'jet', 1], [20, 'wide', 3], [45, 'jet', 2], [70, 'turbo', 2], [95, 'jet', 1]].forEach(([x, t, al], k) => {
      const P = PlaneLib.make(t, al), T = P.T; P.group.position.set(x, 0, 40 + 24 + T.L / 2); P.group.rotation.y = Math.PI; s.add(P.group);
      const jb = new THREE.Mesh(bx(2.8, 2.9, 22, x + 8, 4.3, 52, 0, -0.35, 0), TM.ceil); jb.castShadow = true; s.add(jb);
      void k;
    });
    { const P = PlaneLib.make('jet', 0); P.group.position.set(-260, 0, 380); P.group.rotation.y = -Math.PI / 2; s.add(P.group); }
    // façade côté ville : trottoir, voitures et taxis devant les portes
    add(new THREE.PlaneGeometry(700, 12).rotateX(-Math.PI / 2).translate(0, 0.02, -46), IM.concrete);
    const carM = std({ color: 0xf2c230, roughness: 0.4 }), carD = std({ color: 0x2a3f73, roughness: 0.4 });
    for (let k = 0; k < 10; k++) { const m = new THREE.Mesh(mergeGeos([bx(4.4, 0.8, 1.8, 0, 0.6, 0), bx(2.4, 0.6, 1.6, -0.2, 1.3, 0)]), k % 3 ? carM : carD); m.position.set(-60 + k * 9, 0, -56); s.add(m); }
    // lumière du jour qui entre par les baies
    const sun = new THREE.DirectionalLight(0xfff2dc, 0.0); s.add(sun); it.sunL = sun;
  },
  /* ---------------- occupants ---------------- */
  npcs(it, R) {
    const S = it.spots, cr = new CrowdRenderer(118, false); it.crowd = cr; it.npcs = []; it.scene.add(cr.group);
    const add = (o) => { const sd = Math.floor(R() * 4294967295), app = o.staffLook ? makeStaffAppearance(sd, o.staffLook) : makeAppearance(sd); const slot = cr.alloc(app); if (slot < 0) return null; const n = Object.assign({ app, slot, y: 0, yaw: 0, mode: 'idle', phase: R() * 6, spd: 0, gesture: 0, gT: 2 + R() * 4, headYaw: 0, t: R() * 10 }, o); it.npcs.push(n); return n; };
    for (const st of S.stand) if (st.staff || R() < 0.8) add({ x: st.x, z: st.z, y: st.y || 0, yaw: st.yaw, mode: st.staff ? 'idle' : (R() < 0.35 ? 'text' : 'idle'), talk: st.staff, staffLook: st.look, staff: st.staff });
    const seats = S.sit.slice().sort(() => R() - 0.5), nS = Math.min(seats.length, 60);
    for (let k = 0; k < nS; k++) { const s2 = seats[k]; add({ x: s2.x, z: s2.z, y: s2.y + (s2.pel || 0.47), yaw: s2.yaw, mode: 'sit', seatPel: s2.pel || 0.47, staffLook: s2.staffLook }); }
    for (const c of S.chat) for (let k = 0; k < 2; k++) { const a = k * Math.PI + R() * 0.3; add({ x: c.x + Math.sin(a) * 0.55, z: c.z + Math.cos(a) * 0.55, yaw: a + Math.PI, mode: 'chat' }); }
    for (const loop of S.loops) for (let k = 0; k < 2; k++) { const s0 = (k * 2) % loop.length, p0 = loop[s0]; add({ x: p0.x, z: p0.z, y: p0.y || 0, mode: 'walk', path: loop, wi: (s0 + 1) % loop.length, speed: 1.0 + R() * 0.4, pause: R() * 3 }); }
  },
};
/* gare maritime : hall vitré (billetterie, files, attente, café, presse, écrans des traversées) */
Terminal.ferry = function (b) {
  this.init();
  const R = rng(b.acc.seed || 2), scene = new THREE.Scene(), kit = new Kit(), W = 64, D = 32, H = 8;
  scene.background = new THREE.Color(0x9ec4e8); scene.environment = IM.env;
  const it = { scene, kit, colliders: kit.cols, doors: [], lights: [], kind: 'ferry', b, anims: [], H, title: 'Gare maritime', spots: { sit: [], stand: [], loops: [], chat: [], dance: [] }, W, D, hemiK: 1.4 };
  it.exit = { x: 0, z: -D / 2 + 0.9 }; it.spawn = { x: 0, z: -D / 2 + 1.8, yaw: 0 };
  kit.box(TM.floor, W, 0.1, D, 0, -0.05, 0); kit.box(TM.slat, W, 0.1, D, 0, H + 0.05, 0);
  for (const zf of [-D / 2, D / 2]) { kit.box(TM.glass, W, H, 0.1, 0, H / 2, zf, 0, true); for (let x = -W / 2; x <= W / 2; x += 3) kit.box(TM.steel, 0.12, H, 0.3, x, H / 2, zf); kit.box(TM.steel, W, 0.16, 0.32, 0, 3.4, zf); }
  for (const xs of [-W / 2, W / 2]) kit.box(IM.walls[0], 0.3, H, D, xs, H / 2, 0, 0, true);
  const ring = new THREE.Mesh(GeoLib.marker, IM.marker); ring.position.set(0, 0.02, -D / 2 + 0.9); ring.scale.setScalar(0.6); scene.add(ring);
  for (let x = -W / 2 + 6; x < W / 2; x += 10) for (let z = -D / 2 + 6; z < D / 2; z += 10) { kit.box(TM.panelLit, 2.4, 0.04, 0.8, x, H - 0.1, z); it.lights.push({ x, y: H - 0.8, z, i: 1.0, r: 18 }); }
  // billetterie (6 guichets), files, écrans des traversées
  for (let k = 0; k < 6; k++) { const x = -15 + k * 6, p = kit.obj(x, 9, Math.PI); p(TM.counter, 4.4, 1.1, 0.8, 0, 0.55, 0, true); p(IM.glass, 4.4, 1.0, 0.04, 0, 1.6, -0.35); this.screen(kit, x, 1.35, 8.7, 0, 0.42, 0.28); it.spots.stand.push({ x, z: 9.8, yaw: Math.PI, staff: true, look: 'agent' }); if (R() < 0.7) it.spots.stand.push({ x, z: 7.6, yaw: 0 }); }
  kit.box(TM.panelBlue, 38, 1.4, 0.3, 0, 3.2, 10.3); kit.box(IM.walls[3], 38, 4, 0.2, 0, 2, 10.6, 0, true);
  this.queue(it, -16, 1, 16, 6, 3);
  for (const sx of [-1, 1]) this.screen(kit, sx * 22, 4.6, 14.6, Math.PI, 5, 3.0, TM.fidsD);
  for (let r = 0; r < 4; r++) for (const sx of [-1, 1]) this.seats(it, sx * 20, -8 + r * 3.2, r % 2 ? Math.PI : 0, 7);
  { const x = -24, z = -12; kit.box(IM.woodDark, 7, 1.05, 0.9, x, 0.525, z, 0, true); kit.box(IM.stone, 7.1, 0.05, 1.0, x, 1.075, z); Interior.propRow(kit, 'x', x - 3, x - 0.5, z, 1.1, 0, R, 'pastry', 0.1); const g = new THREE.PlaneGeometry(6, 0.8); g.translate(x, 3.4, z - 1.25); kit.geo(TM.shop.cafe, g); kit.box(IM.walls[2], 8, 4, 0.2, x, 2, z - 1.4, 0, true); it.spots.stand.push({ x, z: z - 0.7, yaw: 0, staff: true, look: 'barista' }); }
  { const x = 26, z = -10, w = 8; kit.box(IM.walls[2], w, 4, 0.2, x, 2, z - 3, 0, true); Interior.wallShelves(kit, 'x', z - 3, x - 3.8, x + 3.8, 1, R, 5, IM.goods, 2.2); const g = new THREE.PlaneGeometry(5, 0.8); g.translate(x, 3.4, z - 2.85); kit.geo(TM.shop.press, g); it.spots.stand.push({ x: x + 2, z: z + 1, yaw: Math.PI, staff: true, look: 'seller' }); }
  for (const x of [-30, 30]) this.plant(kit, x, -14.5, 0, true);
  this.sign(kit, 'Informations', 0, 5.0, -4, 0, 5, 0.7);
  it.spots.loops.push([{ x: 0, z: -14 }, { x: -12, z: -2 }, { x: 12, z: -2 }]); it.spots.loops.push([{ x: -26, z: -6 }, { x: 26, z: -6 }]);
  // décor extérieur : quai et navire à quai derrière la façade
  const s2 = scene; { const o = new THREE.Mesh(new THREE.PlaneGeometry(600, 400).rotateX(-Math.PI / 2).translate(0, -3.2, 200), new THREE.MeshStandardMaterial({ color: 0x1b4a5a, roughness: 0.15, metalness: 0.2 })); s2.add(o); }
  { const o = new THREE.Mesh(new THREE.PlaneGeometry(600, 30).rotateX(-Math.PI / 2).translate(0, -0.1, 31), TM.apron); s2.add(o); }
  { const B2 = BoatLib.make('ferry'); B2.group.position.set(0, -3.6, 64); B2.group.rotation.y = Math.PI / 2; s2.add(B2.group); }
  kit.build(scene); for (const d of it.doors) scene.add(d.pivot);
  this.npcs(it, R);
  const L6 = []; for (let k = 0; k < 6; k++) { const p = new THREE.PointLight(0xfff1dc, 1.8, 18, 1.4); p.position.set(0, -50, 0); if (k === 0) { p.castShadow = true; p.shadow.mapSize.set(512, 512); p.shadow.bias = -0.002; p.shadow.camera.near = 0.1; p.shadow.camera.far = 18; } scene.add(p); L6.push(p); }
  it.hemi = new THREE.HemisphereLight(0xe6eef6, 0xb8ab96, 0.42); scene.add(it.hemi);
  const all = it.lights; let lt = 0;
  it.anims.push((dt) => { lt -= dt; if (lt > 0) return; lt = 0.3; const P = Foot.pos; const s3 = all.map(L => [L, (L.x - P.x) ** 2 + (L.z - P.z) ** 2]).sort((a, c) => a[1] - c[1]); for (let k = 0; k < 6; k++) if (s3[k]) L6[k].position.set(s3[k][0].x, s3[k][0].y, s3[k][0].z); const n = Env.night; scene.background.setRGB(lerp(0.62, 0.03, n), lerp(0.77, 0.05, n), lerp(0.91, 0.1, n)); it.hemiK = lerp(1.4, 0.85, n); });
  while (it.lights.length < 6) it.lights.push({ x: 0, y: -50, z: 0, i: 0 });
  return it;
};
function H_SEC() { return 3.0; }
