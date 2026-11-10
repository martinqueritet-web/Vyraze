/* =====================================================================
   Module 03c : véhicules de police (berline d'intervention, hélicoptère)
   Modèles originaux : livrée noire et blanche, pare-buffle, rampe lumineuse,
   jantes acier ; hélicoptère bimoteur léger avec projecteur de recherche.
   ===================================================================== */

/* ------------------------- textures de marquage ------------------------- */
const PoliceTex = {};
function policeTextures() {
  if (PoliceTex.door || HEADLESS) return PoliceTex;
  PoliceTex.door = canvasTex(1024, 220, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h / 2); g.transform(1, 0, -0.22, 1, 0, 0);
    g.font = '900 178px "Arial Black", "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 10; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.strokeText('POLICE', 0, 8);
    g.fillStyle = '#0b0c0f'; g.fillText('POLICE', 0, 8);
    g.restore();
  });
  PoliceTex.unit = [];
  for (const n of ['12', '17', '24', '31', '45', '58', '63', '77', '81', '96']) {
    PoliceTex.unit.push(canvasTex(256, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.fillStyle = '#0b0c0f'; g.font = '900 104px "Arial Black", Arial, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, w / 2, h / 2 + 6);
    }));
  }
  PoliceTex.grid = canvasTex(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#222'; g.lineWidth = 5;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 16); g.lineTo(w, i * 16); g.stroke(); }
  });
  PoliceTex.heliSide = canvasTex(1024, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.font = '900 128px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#0b0c0f'; g.fillText('POLICE', w / 2, h / 2 + 6);
  });
  return PoliceTex;
}

/* ------------------------- outils géométriques ------------------------- */
/* découpe d'un polygone (u = z, v = y) entre zMin et zMax (Sutherland–Hodgman) */
function clipPolyZ(pts, zMin, zMax) {
  const clip = (P, keep, edge) => {
    const out = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], ia = keep(a), ib = keep(b);
      if (ia) out.push(a);
      if (ia !== ib) { const t = (edge - a.x) / (b.x - a.x); out.push(new THREE.Vector2(edge, a.y + (b.y - a.y) * t)); }
    }
    return out;
  };
  let P = clip(pts, p => p.x >= zMin, zMin);
  if (P.length) P = clip(P, p => p.x <= zMax, zMax);
  return P;
}
function shapeFromPts(pts) { const s = new THREE.Shape(); s.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i].x, pts[i].y); s.closePath(); return s; }
function tubeAlong(points, r, seg = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.2);
  return new THREE.TubeGeometry(curve, Math.max(4, points.length * 6), r, seg, false);
}

/* ------------------------- berline d'intervention ------------------------- */
const PCAR = { L: 5.05, W: 1.95, wf: 1.42, wr: -1.46, wR: 0.355 };
let _pcarGeo = null;
function policeCarGeos() {
  if (_pcarGeo) return _pcarGeo;
  const G = { black: [], white: [], glass: [], chrome: [], dark: [], rubber: [], red: [], amber: [], lens: [], interior: [], lbRed: [], lbBlue: [], lbWhite: [], tail: [], head: [] };
  const W = PCAR.W, wf = PCAR.wf, wr = PCAR.wr, R0 = PCAR.wR;
  // profil latéral de la caisse (passages de roues inclus)
  const top = [[2.5, 0.3], [2.565, 0.4], [2.56, 0.62], [2.44, 0.75], [2.1, 0.83], [1.6, 0.885], [1.06, 0.94], [-1.32, 0.975], [-1.72, 1.0], [-2.32, 0.985], [-2.49, 0.92], [-2.535, 0.66], [-2.5, 0.36], [-2.4, 0.3]];
  const shape = profileShape(top, 0.3, [{ c: wr, cy: R0, r: 0.43 }, { c: wf, cy: R0, r: 0.43 }]);
  const pts = shape.getPoints(10);
  const taper = (y, z) => {
    let s = 1 - 0.07 * smooth(0.72, 0.99, y);
    s *= 1 - 0.1 * smooth(2.15, 2.57, z); s *= 1 - 0.07 * smooth(-2.2, -2.54, z);
    const near = Math.exp(-((z - wf) ** 2) / 0.3) + Math.exp(-((z - wr) ** 2) / 0.3);
    s *= 1 + 0.018 * near * (1 - smooth(0.6, 0.85, y));
    return s;
  };
  // livrée : avant noir, portières et custodes blanches, arrière noir (fentes de carrosserie entre les panneaux)
  const sections = [[1.0, 3, 'black'], [-2.02, 1.0, 'white'], [-3, -2.02, 'black']];
  for (const [z0, z1, col] of sections) {
    const P = clipPolyZ(pts, z0, z1); if (P.length < 3) continue;
    G[col].push(extrudeSide(shapeFromPts(P), W, 0.02, 2, taper, 0.8, 2));
  }
  // bas de caisse noir
  for (const s of [1, -1]) G.black.push(bx(0.06, 0.12, 2.15, s * (W / 2 - 0.035), 0.36, -0.02));
  // habitacle vitré + toit blanc + montants noirs
  G.glass.push(extrudeSide(polyShape([[1.05, 0.93], [0.16, 1.49], [-0.98, 1.49], [-1.78, 0.985], [-1.78, 0.93]]), W * 0.86, 0.03, 2, (y) => 1 - 0.13 * smooth(0.95, 1.5, y), 0.75));
  G.white.push(extrudeSide(polyShape([[0.2, 1.47], [0.12, 1.525], [-0.98, 1.525], [-1.05, 1.47]]), W * 0.76, 0.012, 2));
  for (const s of [1, -1]) {
    const xo = s * W * 0.405;
    G.black.push(tubeAlong([[xo, 0.95, 1.04], [xo * 0.93, 1.22, 0.6], [xo * 0.88, 1.48, 0.17]], 0.035, 6));      // montant A
    G.black.push(bx(0.06, 0.52, 0.11, xo * 0.95, 1.22, -0.38, 0, 0, 0));                                    // montant B
    G.black.push(tubeAlong([[xo * 0.88, 1.48, -0.97], [xo * 0.93, 1.25, -1.38], [xo, 0.99, -1.76]], 0.04, 6)); // montant C
    // jointures de portières, poignées, rétroviseurs
    for (const z of [1.0, -0.36, -1.4]) G.dark.push(bx(0.012, 0.56, 0.012, s * (W / 2 + 0.002), 0.66, z));
    for (const z of [0.42, -0.88]) G.chrome.push(bx(0.02, 0.03, 0.14, s * (W / 2 + 0.008), 0.86, z));
    G.black.push(bx(0.2, 0.11, 0.12, s * (W / 2 + 0.08), 1.0, 0.86), bx(0.12, 0.03, 0.05, s * (W / 2 + 0.01), 0.97, 0.88));
    // phares : boîtier sombre, deux projecteurs, feu de jour
    G.dark.push(bx(0.42, 0.13, 0.2, s * 0.62, 0.705, 2.43, -0.25, s * 0.28));
    for (const o of [0.08, -0.07]) G.lens.push(cyl(0.042, 0.042, 0.04, 14, s * (0.62 + o), 0.71, 2.53 - Math.abs(o) * 0.4, Math.PI / 2 - 0.25));
    G.head.push(bx(0.3, 0.018, 0.02, s * 0.64, 0.66, 2.53, 0, s * 0.3));
    G.amber.push(bx(0.08, 0.04, 0.04, s * 0.85, 0.69, 2.38, 0, s * 0.6));
    // feux arrière
    G.tail.push(bx(0.44, 0.12, 0.05, s * 0.66, 0.86, -2.51, 0, s * -0.12));
    G.amber.push(bx(0.1, 0.12, 0.051, s * 0.86, 0.86, -2.495, 0, s * -0.2));
    // antibrouillards
    G.lens.push(cyl(0.035, 0.035, 0.03, 12, s * 0.68, 0.42, 2.56, Math.PI / 2));
    // pare-buffle : montants, barres, ailes autour des phares
    G.rubber.push(tubeAlong([[s * 0.33, 0.3, 2.66], [s * 0.33, 0.62, 2.72], [s * 0.33, 0.9, 2.7]], 0.032, 8));
    G.rubber.push(tubeAlong([[s * 0.33, 0.48, 2.7], [s * 0.6, 0.48, 2.68], [s * 0.86, 0.5, 2.5], [s * 0.93, 0.55, 2.28]], 0.026, 8));
    G.rubber.push(tubeAlong([[s * 0.33, 0.78, 2.72], [s * 0.62, 0.79, 2.66], [s * 0.86, 0.79, 2.48], [s * 0.92, 0.76, 2.28]], 0.026, 8));
    G.dark.push(bx(0.06, 0.06, 0.24, s * 0.33, 0.42, 2.56));
    // rampe lumineuse (rouge à gauche, bleu à droite)
    for (let k = 0; k < 3; k++) (s > 0 ? G.lbRed : G.lbBlue).push(bx(0.15, 0.07, 0.2, s * (0.18 + k * 0.17), 1.585, -0.3));
    // projecteur orientable côté conducteur
    if (s > 0) { G.chrome.push(cyl(0.055, 0.06, 0.12, 12, xo * 0.98 + 0.05, 1.2, 0.62, Math.PI / 2)); G.lens.push(cyl(0.05, 0.05, 0.01, 12, xo * 0.98 + 0.05, 1.2, 0.685, Math.PI / 2)); }
  }
  G.chrome.push(bx(1.28, 0.05, 0.3, 0, 1.54, -0.3));
  G.lbWhite.push(bx(0.16, 0.07, 0.2, 0, 1.585, -0.3));
  G.glass.push(bx(1.26, 0.09, 0.27, 0, 1.59, -0.3));
  G.rubber.push(tubeAlong([[0.33, 0.9, 2.7], [0, 0.92, 2.72], [-0.33, 0.9, 2.7]], 0.032, 8), tubeAlong([[0.33, 0.62, 2.72], [0, 0.63, 2.74], [-0.33, 0.62, 2.72]], 0.03, 8));
  G.dark.push(bx(0.86, 0.17, 0.06, 0, 0.66, 2.535));                 // calandre
  G.chrome.push(bx(0.9, 0.02, 0.07, 0, 0.755, 2.53), bx(0.9, 0.02, 0.07, 0, 0.565, 2.535));
  G.dark.push(bx(1.2, 0.12, 0.08, 0, 0.42, 2.55));                   // prise d'air basse
  G.white.push(bx(0.5, 0.11, 0.02, 0, 0.6, -2.545));                 // plaque arrière
  G.white.push(bx(0.5, 0.11, 0.02, 0, 0.48, 2.585));
  G.chrome.push(cyl(0.035, 0.035, 0.12, 10, -0.6, 0.33, -2.53, Math.PI / 2));
  for (const z of [-1.2, -2.0]) G.dark.push(cyl(0.006, 0.006, 0.55, 4, 0.2, 1.25 + (z < -1.5 ? -0.23 : 0.27), z));
  // intérieur : sièges, tableau de bord, ordinateur, cloison grillagée
  for (const sx of [0.4, -0.4]) { G.interior.push(bx(0.5, 0.14, 0.5, sx, 0.52, 0.0), bx(0.5, 0.6, 0.13, sx, 0.84, -0.3, -0.2)); }
  G.interior.push(bx(1.6, 0.25, 0.45, 0, 0.92, 0.75), bx(1.5, 0.12, 0.5, 0, 0.55, -1.1), bx(1.5, 0.45, 0.12, 0, 0.8, -1.4, -0.15));
  G.dark.push(bx(0.32, 0.22, 0.02, 0.05, 1.1, 0.42, -0.5), bx(0.35, 0.04, 0.25, 0.05, 0.98, 0.5));
  const r = {};
  for (const k in G) r[k] = G[k].length ? mergeGeos(G[k]) : null;
  // roue : pneu + jante acier noire + enjoliveur
  const tire = new THREE.LatheGeometry([[0.24, -0.12], [0.33, -0.122], [0.352, -0.11], [0.358, -0.06], [0.358, 0.06], [0.352, 0.11], [0.33, 0.122], [0.24, 0.12]].map(p => new THREE.Vector2(p[0], p[1])), 24);
  tire.rotateZ(Math.PI / 2);
  const rimParts = [cyl(0.235, 0.235, 0.2, 20, 0, 0, 0, 0, 0, Math.PI / 2, true), cyl(0.21, 0.21, 0.02, 20, 0.07, 0, 0, 0, 0, Math.PI / 2)];
  const slots = []; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; slots.push(bx(0.025, 0.06, 0.03, 0.082, Math.cos(a) * 0.14, Math.sin(a) * 0.14, a)); }
  r.tire = tire; r.rim = mergeGeos(rimParts); r.slots = mergeGeos(slots); r.cap = cyl(0.075, 0.08, 0.03, 16, 0.085, 0, 0, 0, 0, Math.PI / 2);
  for (const k of ['black', 'white']) if (r[k]) r[k].setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(r[k].attributes.position.count * 3).fill(1), 3));   // v24 : rayures
  _pcarGeo = r;
  return r;
}
const PMat = {};
function policeMats() {
  if (PMat.black) return PMat;
  PMat.black = new THREE.MeshPhysicalMaterial({ color: 0x0b0c10, metalness: 0.5, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.05 });
  PMat.white = new THREE.MeshPhysicalMaterial({ color: 0xf2f2f0, metalness: 0.3, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
  PMat.black.vertexColors = true; PMat.white.vertexColors = true;   // v24 : rayures (couleurs par sommet, blanches par défaut)
  PMat.glass = std({ color: 0x0b1016, roughness: 0.05, metalness: 0.5, transparent: true, opacity: 0.82 });
  PMat.chrome = std({ color: 0xcfd2d6, metalness: 1, roughness: 0.18 });
  PMat.dark = std({ color: 0x111215, roughness: 0.6 });
  PMat.rubber = std({ color: 0x18191b, roughness: 0.75, metalness: 0.2 });
  PMat.lens = std({ color: 0xe8eef5, roughness: 0.05, metalness: 0.6, emissive: 0xfff4dd, emissiveIntensity: 0.4 });
  PMat.head = std({ color: 0xffffff, emissive: 0xeaf3ff, emissiveIntensity: 2.4 });
  PMat.amber = std({ color: 0x603000, emissive: 0xff8a00, emissiveIntensity: 0.35 });
  PMat.tail = std({ color: 0x400000, emissive: 0xff1a10, emissiveIntensity: 0.5 });
  PMat.interior = std({ color: 0x1c1c1f, roughness: 0.9 });
  PMat.tire = std({ color: 0x141414, roughness: 0.92 });
  PMat.rim = std({ color: 0x15161a, roughness: 0.4, metalness: 0.7, side: THREE.DoubleSide });
  PMat.cap = std({ color: 0xbfc3c8, metalness: 1, roughness: 0.25 });
  // rampe : jeu « en intervention » (clignote) et jeu « au repos » (éteint)
  PMat.lbRedOn = std({ color: 0x500000, emissive: 0xff1010, emissiveIntensity: 0 });
  PMat.lbBlueOn = std({ color: 0x000050, emissive: 0x1a4cff, emissiveIntensity: 0 });
  PMat.lbWhiteOn = std({ color: 0x777777, emissive: 0xffffff, emissiveIntensity: 0 });
  PMat.lbRedOff = std({ color: 0x5a1010, roughness: 0.2, emissive: 0x300000, emissiveIntensity: 0.3 });
  PMat.lbBlueOff = std({ color: 0x10205a, roughness: 0.2, emissive: 0x000830, emissiveIntensity: 0.3 });
  PMat.lbWhiteOff = std({ color: 0xbbbbbb, roughness: 0.2 });
  const T = policeTextures();
  PMat.decal = new THREE.MeshStandardMaterial({ map: T.door || null, transparent: true, depthWrite: false, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  PMat.units = (T.unit || [null]).map(t => new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  PMat.cage = new THREE.MeshStandardMaterial({ map: T.grid || null, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.6 });
  return PMat;
}
/* crée une voiture de police ; flashing : rampe pilotée par la poursuite */
function makePoliceCar(flashing, unitIdx = 0) {
  const G = policeCarGeos(), P = policeMats();
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const add = (geo, mat, shadow) => { if (!geo) return; const m = new THREE.Mesh(geo, mat); m.castShadow = !!shadow; body.add(m); return m; };
  add(G.black, P.black, true); add(G.white, P.white, true); const glassM = add(G.glass, P.glass); add(G.chrome, P.chrome); add(G.dark, P.dark);
  add(G.rubber, P.rubber, true); add(G.lens, P.lens); add(G.head, P.head); add(G.amber, P.amber); add(G.interior, P.interior);
  const tail = add(G.tail, P.tail);
  add(G.lbRed, flashing ? P.lbRedOn : P.lbRedOff); add(G.lbBlue, flashing ? P.lbBlueOn : P.lbBlueOff); add(G.lbWhite, flashing ? P.lbWhiteOn : P.lbWhiteOff);
  // marquages
  for (const s of [1, -1]) {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 0.44), P.decal); d.position.set(s * (PCAR.W / 2 + 0.012), 0.66, -0.2); d.rotation.y = s * Math.PI / 2; body.add(d);
    const u = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), P.units[unitIdx % P.units.length]); u.position.set(s * (PCAR.W / 2 - 0.02), 0.85, -1.85); u.rotation.y = s * Math.PI / 2; body.add(u);
  }
  const roofNo = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), P.units[unitIdx % P.units.length]); roofNo.position.set(0, 1.531, -0.75); roofNo.rotation.set(-Math.PI / 2, 0, Math.PI); body.add(roofNo);
  const cage = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.5), P.cage); cage.position.set(0, 1.15, -0.55); body.add(cage);
  // roues
  const wheels = [];
  for (const [x, z, front] of [[0.84, PCAR.wf, true], [-0.84, PCAR.wf, true], [0.84, PCAR.wr, false], [-0.84, PCAR.wr, false]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, PCAR.wR, z);
    const side = new THREE.Group(); if (x < 0) side.scale.x = -1; pivot.add(side);
    const spin = new THREE.Group(); side.add(spin);
    const t = new THREE.Mesh(G.tire, P.tire); t.castShadow = true;
    spin.add(t, new THREE.Mesh(G.rim, P.rim), new THREE.Mesh(G.slots, P.dark), new THREE.Mesh(G.cap, P.cap));
    g.add(pivot); wheels.push({ pivot, spin, side, front });
  }
  g.userData.wheels = wheels; g.userData.body = body; g.userData.glassMesh = glassM;
  return { group: g, lr: tail, wheels, body };
}

/* ------------------------- hélicoptère ------------------------- */
let _heliGeo = null;
function heliGeos() {
  if (_heliGeo) return _heliGeo;
  // tubeGeo construit le long de y ; on tourne pour que l'axe devienne +z (avant)
  const along = (rings, seg, cb, ct) => { const g = tubeGeo(rings, seg, cb, ct); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); return g; };
  const H = { black: [], white: [], glass: [], dark: [], chrome: [], red: [], green: [], strobe: [], lamp: [] };
  // fuselage : [z, demi-largeur, demi-hauteur, décalage vertical]
  H.black.push(along([[-1.7, 0.36, 0.42, 0.25], [-1.2, 0.55, 0.62, 0.12], [-0.3, 0.72, 0.78, 0.04], [0.5, 0.74, 0.8, 0.02], [1.3, 0.66, 0.66, -0.06], [2.0, 0.48, 0.44, -0.16], [2.45, 0.26, 0.24, -0.22], [2.62, 0.08, 0.08, -0.24]], 22));
  // verrière
  const canopy = new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.62); canopy.rotateX(Math.PI * 0.5); canopy.scale(0.66, 0.62, 1.25); canopy.translate(0, 0.28, 1.25);
  H.glass.push(canopy);
  // capot moteur et échappements
  H.white.push(along([[-1.9, 0.18, 0.12, 0.92], [-1.2, 0.38, 0.22, 0.86], [0.2, 0.44, 0.26, 0.84], [0.85, 0.32, 0.18, 0.78], [1.15, 0.12, 0.06, 0.72]], 16));
  for (const s of [1, -1]) H.dark.push(cyl(0.09, 0.11, 0.35, 10, s * 0.32, 1.02, -1.55, Math.PI / 2 - 0.3));
  // poutre de queue, dérive, stabilisateur
  H.white.push(along([[-6.1, 0.08, 0.1, 0.62], [-4.6, 0.12, 0.14, 0.58], [-2.6, 0.2, 0.24, 0.5], [-1.5, 0.28, 0.32, 0.42]], 14));
  H.white.push(extrudeSide(polyShape([[-5.55, 0.55], [-6.15, 1.8], [-6.45, 1.85], [-6.2, 0.45]]), 0.08, 0.02, 2));
  H.black.push(bx(2.0, 0.05, 0.42, 0, 0.6, -4.9), bx(0.04, 0.42, 0.4, 0.99, 0.62, -4.9), bx(0.04, 0.42, 0.4, -0.99, 0.62, -4.9));
  // patins
  for (const s of [1, -1]) {
    H.dark.push(tubeAlong([[s * 0.98, -0.82, -1.5], [s * 0.98, -0.83, 0.6], [s * 0.98, -0.8, 1.5], [s * 0.98, -0.62, 1.85]], 0.045, 8));
    for (const z of [0.95, -0.75]) H.dark.push(tubeAlong([[s * 0.98, -0.82, z], [s * 0.85, -0.55, z], [s * 0.45, -0.38, z]], 0.04, 8));
    H.dark.push(extrudeSide(polyShape([[0.9, -0.2], [0.9, 0.5], [-0.6, 0.55], [-0.6, -0.2]]), 0.02, 0.0, 2).translate(s * 0.735, 0, 0));
  }
  // mât, moyeu, boule caméra, projecteur
  H.chrome.push(cyl(0.08, 0.1, 0.32, 12, 0, 1.25, 0.15), cyl(0.2, 0.2, 0.12, 14, 0, 1.42, 0.15));
  H.dark.push(sph(0.17, 14, 10, 0, -0.62, 2.0));
  H.chrome.push(cyl(0.11, 0.14, 0.24, 14, 0.4, -0.58, 1.3, Math.PI / 2 + 0.6));
  H.lamp.push(cyl(0.12, 0.12, 0.02, 14, 0.4, -0.65, 1.42, Math.PI / 2 + 0.6));
  H.red.push(sph(0.05, 8, 6, -1.0, 0.62, -4.9), sph(0.06, 8, 6, 0, 1.12, -1.5));
  H.green.push(sph(0.05, 8, 6, 1.0, 0.62, -4.9));
  H.strobe.push(sph(0.05, 8, 6, 0, 1.85, -6.3), sph(0.05, 8, 6, 0, -0.42, -0.4));
  const r = {}; for (const k in H) r[k] = H[k].length ? mergeGeos(H[k]) : null;
  // pales : rotor principal (4) et rotor de queue (2)
  const blade = (len, chord, th) => { const g = bx(len, th, chord, len / 2 + 0.15, 0, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) - 0.0035 * x * x); } g.computeVertexNormals(); return g; };
  const main = []; for (let k = 0; k < 4; k++) { const b = blade(5.0, 0.3, 0.035); b.rotateY(k * Math.PI / 2); main.push(b); }
  r.mainRotor = mergeGeos(main);
  r.tailRotor = mergeGeos([bx(0.035, 1.0, 0.13, 0, 0, 0), bx(0.035, 0.13, 1.0, 0, 0, 0).rotateX(0)]);
  r.disc = new THREE.CircleGeometry(5.15, 48).rotateX(-Math.PI / 2);
  _heliGeo = r; return r;
}
function makeHelicopter() {
  const G = heliGeos(), P = policeMats();
  if (!PMat.navRed) {
    PMat.navRed = std({ color: 0x400000, emissive: 0xff2010, emissiveIntensity: 2 });
    PMat.navGreen = std({ color: 0x004000, emissive: 0x20ff40, emissiveIntensity: 2 });
    PMat.strobe = std({ color: 0x555555, emissive: 0xffffff, emissiveIntensity: 0 });
    PMat.lamp = std({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 3 });
    PMat.disc = new THREE.MeshBasicMaterial({ color: 0x15171a, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
    PMat.heliDecal = new THREE.MeshStandardMaterial({ map: policeTextures().heliSide || null, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    PMat.heliBand = std({ color: 0xf2f2f0, roughness: 0.35, metalness: 0.2 });
  }
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const add = (geo, mat, sh) => { if (!geo) return null; const m = new THREE.Mesh(geo, mat); m.castShadow = !!sh; body.add(m); return m; };
  add(G.black, P.black, true); add(G.white, P.white, true); add(G.glass, P.glass); add(G.dark, P.dark, true); add(G.chrome, P.chrome);
  add(G.red, PMat.navRed); add(G.green, PMat.navGreen); add(G.strobe, PMat.strobe); add(G.lamp, PMat.lamp);
  // bande blanche + inscription sur les flancs
  for (const s of [1, -1]) {
    const band = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.5), PMat.heliBand); band.position.set(s * 0.755, 0.05, -0.15); band.rotation.y = s * Math.PI / 2; body.add(band);
    const d = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.36), PMat.heliDecal); d.position.set(s * 0.765, 0.05, -0.15); d.rotation.y = s * Math.PI / 2; body.add(d);
  }
  const rotor = new THREE.Mesh(G.mainRotor, P.dark); rotor.position.set(0, 1.47, 0.15); rotor.castShadow = true; body.add(rotor);
  const disc = new THREE.Mesh(G.disc, PMat.disc); disc.position.set(0, 1.45, 0.15); body.add(disc);
  const tail = new THREE.Mesh(G.tailRotor, P.dark); tail.position.set(0.14, 1.15, -6.2); body.add(tail);
  // projecteur de recherche : la lumière (persistante) est attribuée par Police ; cône visible la nuit
  const spot = new THREE.Object3D(); spot.position.set(0.4, -0.7, 1.4); body.add(spot);
  if (!PMat.cone) PMat.cone = new THREE.MeshBasicMaterial({ color: 0xfff1d8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const coneGeo = new THREE.ConeGeometry(1, 1, 24, 1, true); coneGeo.translate(0, -0.5, 0); coneGeo.rotateX(-Math.PI / 2); // pointe à l'origine, ouvre vers -z puis orienté par lookAt
  const cone = new THREE.Mesh(coneGeo, PMat.cone); cone.frustumCulled = false; g.add(cone);
  g.userData = { body, rotor, tail, disc, spot, cone };
  return g;
}

/* bascule la rampe d'une voiture entre « au repos » et « en intervention » */
function setPoliceLights(group, on) {
  const P = policeMats();
  const sw = on ? [[P.lbRedOff, P.lbRedOn], [P.lbBlueOff, P.lbBlueOn], [P.lbWhiteOff, P.lbWhiteOn]] : [[P.lbRedOn, P.lbRedOff], [P.lbBlueOn, P.lbBlueOff], [P.lbWhiteOn, P.lbWhiteOff]];
  group.traverse(o => { if (o.isMesh) for (const [a, b] of sw) if (o.material === a) o.material = b; });
}
