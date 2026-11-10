/* =====================================================================
   Module 03 : modèles (supercar, trafic, police, piétons)
   ===================================================================== */
function profileShape(top, bottomY, arches) {
  const s = new THREE.Shape();
  s.moveTo(top[0][0], top[0][1]);
  for (let k = 1; k < top.length; k++) s.lineTo(top[k][0], top[k][1]);
  const ar = arches.slice().sort((a, b) => a.c - b.c);
  for (const a of ar) {
    const ox = Math.sqrt(Math.max(0.0001, a.r * a.r - (a.cy - bottomY) * (a.cy - bottomY)));
    s.lineTo(a.c - ox, bottomY);
    s.absarc(a.c, a.cy, a.r, Math.atan2(bottomY - a.cy, -ox), Math.atan2(bottomY - a.cy, ox), true);
  }
  s.closePath();
  return s;
}
function polyShape(pts) { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) s.lineTo(pts[k][0], pts[k][1]); s.closePath(); return s; }
/* extrusion d'un profil latéral (u = z voiture, v = y) sur la largeur, centrée en x */
function extrudeSide(shape, width, bevel, curveSeg = 8, taper = null, crease = 0.82, bevelSeg = 3) {
  const bt = bevel, depth = Math.max(0.01, width - 2 * bt);
  let g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bt, bevelSize: bevel * 0.8, bevelSegments: bevelSeg, curveSegments: curveSeg });
  g = g.index ? g.toNonIndexed() : g;
  g.rotateY(-Math.PI / 2);
  g.computeBoundingBox();
  g.translate(-(g.boundingBox.min.x + g.boundingBox.max.x) / 2, 0, 0);
  if (taper) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setX(i, x * taper(y, z, x)); }
  }
  smoothNormals(g, crease);
  return g;
}

/* ------------------------- supercar « Fulmine Saetta » ------------------------- */
const PAINTS = [
  { name: 'Arancio Fulmine', hex: 0xff5a00 },
  { name: 'Verde Saetta', hex: 0x6fd21e },
  { name: 'Giallo Sole', hex: 0xf3c218 },
  { name: 'Nero Notte', hex: 0x111214 },
  { name: 'Blu Lago', hex: 0x1d4fd6 },
  { name: 'Bianco Neve', hex: 0xe8e8e6 },
];
function buildSupercar(paintHex) {
  const mats = {
    paint: new THREE.MeshPhysicalMaterial({ color: paintHex, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.3 }),
    carbon: std({ color: 0x151618, roughness: 0.32, metalness: 0.35 }),
    black: std({ color: 0x0a0a0b, roughness: 0.55 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0e141a, metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.45, envMapIntensity: 1.7, side: THREE.DoubleSide, depthWrite: false }),
    chrome: std({ color: 0xdddddd, metalness: 1, roughness: 0.12 }),
    led: std({ color: 0xffffff, emissive: 0xeaf3ff, emissiveIntensity: 2.4 }),
    tail: std({ color: 0x500000, emissive: 0xff1a10, emissiveIntensity: 1.4 }),
    rubber: std({ color: 0x141414, roughness: 0.9 }),
    rim: std({ color: 0x9a9ea3, metalness: 0.95, roughness: 0.22 }),
    disc: std({ color: 0x75777a, metalness: 0.85, roughness: 0.38 }),
    caliper: std({ color: 0xffb020, roughness: 0.4, metalness: 0.3 }),
    interior: std({ color: 0x1b1b1d, roughness: 0.85 }),
    accent: std({ color: 0xff6a00, roughness: 0.6 }),
    liner: std({ color: 0x050505, roughness: 0.9, side: THREE.DoubleSide }),
    plate: std({ color: 0xe8e8e2, roughness: 0.45 }), plateB: std({ color: 0x1a3c9c, roughness: 0.45 }),
  };
  const P = { paint: [], carbon: [], black: [], glass: [], chrome: [], led: [], tail: [], interior: [], accent: [], liner: [], plate: [], plateB: [] };
  // carrosserie : surface continue lissée (voir 03f_supercar.js)
  const SH = buildSupercarShell();
  const shellMesh = new THREE.Mesh(SH.shell, [mats.paint, mats.glass, mats.black, mats.carbon]);
  shellMesh.castShadow = true; shellMesh.receiveShadow = true;
  P.black.push(SH.caps[0]); P.paint.push(SH.caps[1]);
  P.black.push(bx(1.86, 0.3, 0.02, 0, 0.47, -2.368));                     // panneau noir bas de poupe
  // persiennes du capot moteur (posées sur la surface)
  for (let k = 0; k < 7; k++) { const z = -1.34 - k * 0.11, y = _tab(SC.yc, z) + 0.008; P.black.push(bx(0.72, 0.014, 0.05, 0, y, z, 0.06)); }
  for (const sgn of [1, -1]) {
    // garnitures intérieures des portes
    P.interior.push(bx(0.04, 0.3, 1.9, sgn * 0.8, 0.72, -0.07));
    // rétroviseurs sur un pied fin, à la base du montant de pare-brise
    { const C = scControl(0.62), ax = C[6][0], ay = C[6][1];
      P.paint.push(sph(0.1, 16, 10, sgn * (ax + 0.2), ay + 0.1, 0.62, 1.2, 0.6, 0.85));
      P.black.push(scBar([sgn * (ax - 0.02), ay + 0.01, 0.66], [sgn * (ax + 0.14), ay + 0.09, 0.63], 0.025, 0.05));
      P.black.push(sph(0.085, 12, 8, sgn * (ax + 0.2), ay + 0.1, 0.56, 1.1, 0.5, 0.2)); }
    // phares effilés : verre fumé sur la crête de l'aile, bandeau LED et feu de jour en virgule
    { const pts = [2.2, 2.12, 2.02, 1.9].map((z, i) => { const q = scSurf(z, 5, [0.85, 0.6, 0.4, 0.15][i]); return [sgn * q[0], q[1] + 0.006, z]; });
      for (let i = 0; i < 3; i++) P.black.push(scBar(pts[i], pts[i + 1], 0.07, 0.03));
      for (let i = 0; i < 3; i++) P.led.push(scBar([pts[i][0] * 0.985, pts[i][1] + 0.028, pts[i][2]], [pts[i + 1][0] * 0.985, pts[i + 1][1] + 0.028, pts[i + 1][2]], 0.014, 0.034));
      const lo = scSurf(2.24, 3, 0.2); P.led.push(scBar([sgn * lo[0] * 0.92, lo[1] + 0.06, 2.27], [sgn * lo[0] * 0.62, lo[1] + 0.02, 2.33], 0.016, 0.02)); }
    // feux arrière : bandeau en C sur la poupe
    P.tail.push(bx(0.06, 0.2, 0.03, sgn * 0.86, 0.78, -2.372));
    P.tail.push(bx(0.36, 0.035, 0.03, sgn * 0.7, 0.875, -2.372));
    P.tail.push(bx(0.3, 0.03, 0.03, sgn * 0.72, 0.69, -2.372));
    // échappements
    P.chrome.push(cyl(0.075, 0.075, 0.16, 18, sgn * 0.12, 0.42, -2.37, Math.PI / 2));
    P.black.push(cyl(0.058, 0.058, 0.17, 18, sgn * 0.12, 0.42, -2.375, Math.PI / 2));
    // aileron : flancs et mâts
    P.carbon.push(bx(0.02, 0.16, 0.34, sgn * 0.86, 1.13, -2.04));
    P.carbon.push(bx(0.03, 0.18, 0.08, sgn * 0.36, 1.04, -2.02));
  }
  P.tail.push(bx(1.2, 0.022, 0.03, 0, 0.875, -2.372));
  // v31 : plaques d'immatriculation européennes (avant sur le bouclier, arrière sur la poupe), caractères en relief
  for (const [pz, py, dir] of [[2.372, 0.33, 1], [-2.39, 0.6, -1]]) {
    P.plate.push(bx(0.52, 0.11, 0.012, 0, py, pz));
    for (const sx of [-0.235, 0.235]) P.plateB.push(bx(0.05, 0.11, 0.014, sx, py, pz));
    for (let k = 0; k < 7; k++) { if (k === 2 || k === 4) { P.black.push(bx(0.02, 0.008, 0.016, -0.16 + k * 0.053, py, pz)); continue; } P.black.push(bx(0.034, 0.062, 0.016, -0.16 + k * 0.053, py, pz)); }
    if (dir < 0) P.led.push(bx(0.1, 0.012, 0.03, 0, py + 0.07, pz + 0.01));   // éclairage de plaque
  }
  // joints de portes et de capots : fines lignes sombres posées sur la surface
  const seam = (z, k0, k1, sgn) => { const S2 = scSection(z), pts = S2.pts.filter((q, i) => S2.seg[i] >= k0 && S2.seg[i] <= k1); for (let i = 0; i < pts.length - 1; i++) P.black.push(scBar([sgn * (pts[i][0] + 0.003), pts[i][1], z], [sgn * (pts[i + 1][0] + 0.003), pts[i + 1][1], z], 0.007, 0.007)); };
  for (const sgn of [1, -1]) { seam(0.9, 2, 5, sgn); seam(-0.98, 2, 5, sgn); }
  // poignées affleurantes et trappe à carburant
  for (const sgn of [1, -1]) { const q = scSurf(-0.62, 4, 0.5); P.black.push(bx(0.012, 0.03, 0.2, sgn * (q[0] + 0.004), q[1], -0.62)); }
  { const q = scSurf(-1.72, 5, 0.3); P.black.push(bx(0.008, 0.13, 0.13, q[0] + 0.004, q[1] - 0.02, -1.72)); }
  // essuie-glace unique couché au pied du pare-brise
  { const z0 = 0.88, y0 = _tab(SC.yc, z0) + 0.025; P.black.push(scBar([-0.55, y0, z0], [0.35, y0 + 0.04, z0 - 0.05], 0.018, 0.025)); }
  P.carbon.push(bx(1.9, 0.03, 0.3, 0, 0.16, 2.2));                         // lame avant
  P.carbon.push(bx(1.7, 0.03, 0.45, 0, 0.19, -2.15));                      // diffuseur
  for (let k = 0; k < 6; k++) P.black.push(bx(0.02, 0.14, 0.38, -0.6 + k * 0.24, 0.25, -2.18));
  P.carbon.push(bx(1.76, 0.032, 0.3, 0, 1.17, -2.04, 0.08));               // aileron
  // passages de roues (doublures)
  for (const zc of [1.38, -1.32]) for (const sgn of [1, -1]) {
    const g = new THREE.CylinderGeometry(0.4, 0.4, 0.44, 24, 1, true, 0, Math.PI);
    g.rotateZ(Math.PI / 2); g.translate(sgn * 0.86, 0.365, zc); P.liner.push(g);
  }
  // intérieur
  for (const sx of [0.38, -0.38]) {
    P.interior.push(bx(0.5, 0.12, 0.5, sx, 0.36, -0.32));
    P.interior.push(bx(0.5, 0.62, 0.12, sx, 0.68, -0.62, -0.25));
    P.interior.push(bx(0.08, 0.2, 0.5, sx + 0.23, 0.46, -0.32));
    P.interior.push(bx(0.08, 0.2, 0.5, sx - 0.23, 0.46, -0.32));
    P.accent.push(bx(0.02, 0.5, 0.125, sx, 0.68, -0.618, -0.25));
  }
  P.interior.push(bx(1.75, 0.22, 0.42, 0, 0.78, 0.66));
  P.interior.push(bx(0.28, 0.26, 1.1, 0, 0.44, 0.1));
  P.interior.push(bx(1.8, 0.05, 2.2, 0, 0.26, 0.05));
  const body = new THREE.Group();
  body.add(shellMesh);
  for (const k in P) {
    if (!P[k].length) continue;
    const mesh = new THREE.Mesh(mergeGeos(P[k]), mats[k]);
    mesh.castShadow = k !== 'glass' && k !== 'liner';
    mesh.receiveShadow = k === 'paint' || k === 'interior';
    if (k === 'glass') mesh.renderOrder = 2;
    body.add(mesh);
  }
  // volant
  const sw = new THREE.Group();
  const swInner = new THREE.Group();
  swInner.add(new THREE.Mesh(mergeGeos([new THREE.TorusGeometry(0.17, 0.022, 8, 28), cyl(0.05, 0.05, 0.05, 12, 0, 0, 0, Math.PI / 2), bx(0.3, 0.03, 0.02), bx(0.03, 0.16, 0.02, 0, -0.08, 0)]), mats.interior));
  swInner.add(new THREE.Mesh(bx(0.03, 0.025, 0.03, 0, 0.17, -0.005), mats.accent));
  sw.add(swInner); sw.position.set(0.38, 0.86, 0.38); sw.rotation.x = 0.35;
  body.add(sw);
  // combiné numérique
  let screen = null, screenTex = null;
  if (!HEADLESS) {
    const c = makeCanvas(256, 96); screenTex = new THREE.CanvasTexture(c); screenTex.encoding = THREE.sRGBEncoding;
    screen = c;
  } else { screenTex = new THREE.Texture(); }
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.13), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  scr.position.set(0.38, 0.97, 0.53); scr.rotation.set(0.3, Math.PI, 0);
  body.add(scr);
  // roues
  const wheels = [];
  // pneu : flanc bombé, épaulement, bande de roulement à rainures
  const tireGeo = new THREE.LatheGeometry([[0.245, -0.152], [0.30, -0.156], [0.34, -0.148], [0.356, -0.13], [0.3615, -0.1], [0.3605, -0.06], [0.358, -0.055], [0.3615, -0.05], [0.3615, 0.01], [0.358, 0.015], [0.3615, 0.02], [0.3615, 0.1], [0.356, 0.13], [0.34, 0.148], [0.30, 0.156], [0.245, 0.152]].map(p => new THREE.Vector2(p[0], p[1])), 56);
  tireGeo.rotateZ(Math.PI / 2);
  // jante : 10 branches fines, galbées vers l'intérieur (jante concave), écrous et cache-moyeu
  const spokes = [];
  for (let k = 0; k < 5; k++) for (const o of [-0.16, 0.16]) {
    const a = k * Math.PI * 2 / 5 + o, a2 = k * Math.PI * 2 / 5 + o * 0.35, ca = Math.cos(a), sa = Math.sin(a), c2 = Math.cos(a2), s2 = Math.sin(a2);
    spokes.push(scBar([0.128, 0.072 * c2, 0.072 * s2], [0.112, 0.15 * (ca + c2) / 2, 0.15 * (sa + s2) / 2], 0.03, 0.034, new THREE.Vector3(1, 0, 0)));
    spokes.push(scBar([0.112, 0.15 * (ca + c2) / 2, 0.15 * (sa + s2) / 2], [0.088, 0.236 * ca, 0.236 * sa], 0.024, 0.03, new THREE.Vector3(1, 0, 0)));
  }
  const lip = new THREE.TorusGeometry(0.243, 0.012, 8, 48); lip.rotateY(Math.PI / 2); lip.translate(0.092, 0, 0);
  const hub = cyl(0.075, 0.08, 0.04, 20, 0.122, 0, 0, 0, 0, Math.PI / 2);
  const nuts = []; for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 + 0.6; nuts.push(cyl(0.011, 0.011, 0.025, 6, 0.145, Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0, 0, Math.PI / 2)); }
  const cap = cyl(0.028, 0.03, 0.02, 16, 0.146, 0, 0, 0, 0, Math.PI / 2);
  const rimGeo = mergeGeos([...spokes, lip, hub, ...nuts, cap]);
  const barrel = new THREE.CylinderGeometry(0.243, 0.243, 0.26, 40, 1, true); barrel.rotateZ(Math.PI / 2);
  const discGeo = mergeGeos([cyl(0.2, 0.2, 0.03, 40, -0.02, 0, 0, 0, 0, Math.PI / 2), cyl(0.09, 0.1, 0.05, 24, 0.01, 0, 0, 0, 0, Math.PI / 2)]);
  const calGeo = mergeGeos([bx(0.07, 0.1, 0.2, 0.0, 0.16, -0.05), bx(0.075, 0.06, 0.12, 0.0, 0.185, -0.05)]);
  const barrelMat = std({ color: 0x1a1b1d, metalness: 0.8, roughness: 0.4, side: THREE.DoubleSide });
  const defs = [[0.88, 0.36, 1.38, true], [-0.88, 0.36, 1.38, true], [0.89, 0.365, -1.32, false], [-0.89, 0.365, -1.32, false]];
  for (const [x, y, z, front] of defs) {
    const pivot = new THREE.Group(); pivot.position.set(x, y, z);
    const side = new THREE.Group(); if (x < 0) side.scale.x = -1; pivot.add(side);
    const spin = new THREE.Group(); side.add(spin);
    const tire = new THREE.Mesh(tireGeo, mats.rubber); tire.castShadow = true;
    spin.add(tire, new THREE.Mesh(rimGeo, mats.rim), new THREE.Mesh(barrel, barrelMat), new THREE.Mesh(discGeo, mats.disc));
    side.add(new THREE.Mesh(calGeo, mats.caliper));
    wheels.push({ pivot, spin, front });
  }
  // phares réels
  const lights = [];
  const root = new THREE.Group();
  root.add(body);
  for (const w of wheels) root.add(w.pivot);
  // v24 : couleurs par sommet (blanc) sur la peinture, pour les rayures ; écran exclu des bosses
  scr.userData.noDent = true;
  for (const m of body.children) if (m.isMesh && (m.material === mats.paint || (Array.isArray(m.material) && m.material[0] === mats.paint))) m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(m.geometry.attributes.position.count * 3).fill(1), 3));
  mats.paint.vertexColors = true;
  root.userData.sc = { body, mats };
  return { root, body, wheels, steering: swInner, mats, screen, screenTex, lights };
}

/* ------------------------- voitures du trafic : voir 03d_cars.js ------------------------- */
const TRAFFIC_COLORS = [0xd7d7d4, 0x1c1d20, 0x8b8f94, 0x2a3f73, 0x7a1d1d, 0xe9e9e6, 0x3d4a3a, 0x5a5f66, 0x9b8a6a, 0x16365a, 0xb4b8bc, 0x2b2b2b, 0x6a1f3a, 0xc9b27a];
function initCarMaterials() {
  M.carGlass = std({ color: 0x0c1116, roughness: 0.06, metalness: 0.4, envMapIntensity: 1.5 });
  M.carDark = std({ color: 0x111112, roughness: 0.8 });
  M.carTrim = std({ color: 0xa8acb0, roughness: 0.35, metalness: 0.85 });
  M.headLamp = std({ color: 0xeeeeee, emissive: 0xfff4dd, emissiveIntensity: 0.3 });
  M.tailLamp = std({ color: 0x400000, emissive: 0xff1a10, emissiveIntensity: 0.25 });
  M.tailBrake = std({ color: 0x500000, emissive: 0xff2010, emissiveIntensity: 2.2 });
  M.taxiSign = std({ map: Tex.taxi, emissive: 0xffd21a, emissiveIntensity: 0.2 });
  M.polRed = std({ color: 0x400000, emissive: 0xff1010, emissiveIntensity: 0 });
  M.polBlue = std({ color: 0x000040, emissive: 0x1040ff, emissiveIntensity: 0 });
  M.polDecal = new THREE.MeshBasicMaterial({ map: Tex.police, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  policeMats();
  M.hazard = std({ color: 0x402000, emissive: 0xff9000, emissiveIntensity: 0 });
}
