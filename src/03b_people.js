/* =====================================================================
   Module 03b : personnages (corps articulé, apparences, rendu instancié)
   Chaque partie du corps est un InstancedMesh partagé par toute la foule :
   quelques dizaines d'appels de dessin, quel que soit le nombre de personnes.
   Marche procédurale à cinématique inverse : pieds plantés, cadence liée à la vitesse.
   ===================================================================== */

/* ------------------------- géométrie ------------------------- */
const HumanGeo = {};
/* tube à sections elliptiques : rings = [y, demi-largeur, demi-profondeur, décalage z] (du bas vers le haut) */
let _TUBE_SEGF = 1;
function tubeGeo(rings, seg, capBottom = true, capTop = true) {
  seg = Math.max(5, Math.round(seg * _TUBE_SEGF));
  const pos = [], uv = [], idx = [];
  const nr = rings.length;
  for (let r = 0; r < nr; r++) {
    const [y, w, d, zo] = rings[r];
    for (let k = 0; k <= seg; k++) {
      const a = k / seg * Math.PI * 2;
      pos.push(Math.sin(a) * w, y, Math.cos(a) * d + (zo || 0));
      uv.push(k / seg * 2, y * 3);
    }
  }
  for (let r = 0; r < nr - 1; r++) for (let k = 0; k < seg; k++) {
    const a = r * (seg + 1) + k, b = a + 1, c = a + seg + 1, e = c + 1;
    idx.push(a, c, b, b, c, e);
  }
  const addCap = (r, up) => {
    const [y, , , zo] = rings[r]; const ci = pos.length / 3; pos.push(0, y + (up ? 0.004 : -0.004), zo || 0); uv.push(0.5, 0.5);
    for (let k = 0; k < seg; k++) { const a = r * (seg + 1) + k; if (up) idx.push(a, a + 1, ci); else idx.push(a, ci, a + 1); }
  };
  if (capBottom) addCap(0, false);
  if (capTop) addCap(nr - 1, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const n = g.toNonIndexed();
  // orientation : chaque triangle doit regarder vers l'extérieur de l'axe du tube
  const P = n.attributes.position.array, U = n.attributes.uv.array;
  const yMin = rings[0][0], yMax = rings[nr - 1][0];
  for (let t = 0; t < P.length; t += 9) {
    const ax = P[t + 3] - P[t], ay = P[t + 4] - P[t + 1], az = P[t + 5] - P[t + 2];
    const bx2 = P[t + 6] - P[t], by = P[t + 7] - P[t + 1], bz = P[t + 8] - P[t + 2];
    const nx = ay * bz - az * by, ny = az * bx2 - ax * bz, nz = ax * by - ay * bx2;
    const cx = (P[t] + P[t + 3] + P[t + 6]) / 3, cy = (P[t + 1] + P[t + 4] + P[t + 7]) / 3, cz = (P[t + 2] + P[t + 5] + P[t + 8]) / 3;
    let ox, oy, oz;
    if (Math.abs(cx) < 1e-4 && Math.abs(nx) < 1e-6 && Math.abs(nz) < 1e-6) { ox = 0; oy = cy - (yMin + yMax) / 2; oz = 0; }
    else { ox = cx; oy = (cy <= yMin + 1e-3 ? -1 : cy >= yMax - 1e-3 ? 1 : 0) * 0.05; oz = cz - (rings[0][3] || 0); }
    if (nx * ox + ny * oy + nz * oz < 0) {
      for (let k = 0; k < 3; k++) { const tmp = P[t + 3 + k]; P[t + 3 + k] = P[t + 6 + k]; P[t + 6 + k] = tmp; }
      const u = t / 9 * 6; for (let k = 0; k < 2; k++) { const tmp = U[u + 2 + k]; U[u + 2 + k] = U[u + 4 + k]; U[u + 4 + k] = tmp; }
    }
  }
  smoothNormals(n, 0.3);
  return n;
}
/* membre rond : pts = [y, rayon(x), rayon(z), décalage z] le long de -y depuis l'articulation */
function limbGeo(pts, seg) { return tubeGeo(pts.slice().sort((a, b) => a[0] - b[0]).map(p => [p[0], p[1], p[2] !== undefined ? p[2] : p[1], p[3] || 0]), seg); }

function initHumanGeo(H = HumanGeo, segF = 1) {
  if (H.torsoM) return;
  _TUBE_SEGF = segF;
  // bassin (origine : centre du bassin, hanches à y=-0.05)
  H.hipsM = tubeGeo([[-0.165, 0.105, 0.085, 0.0], [-0.12, 0.148, 0.105, 0.0], [-0.05, 0.158, 0.11, 0.0], [0.02, 0.152, 0.106, 0.004], [0.075, 0.146, 0.1, 0.006]], 18);
  H.hipsF = tubeGeo([[-0.165, 0.112, 0.088, -0.006], [-0.12, 0.165, 0.112, -0.008], [-0.05, 0.172, 0.118, -0.006], [0.02, 0.155, 0.106, 0.0], [0.075, 0.135, 0.095, 0.004]], 18);
  // buste (origine : centre du bassin) — taille, poitrine, épaules qui couvrent l'attache des bras
  H.torsoM = tubeGeo([[0.05, 0.146, 0.1, 0.006], [0.14, 0.15, 0.104, 0.01], [0.24, 0.165, 0.112, 0.016], [0.32, 0.182, 0.118, 0.018], [0.38, 0.2, 0.112, 0.012],
    [0.415, 0.205, 0.1, 0.004], [0.448, 0.182, 0.088, 0.0], [0.475, 0.13, 0.078, 0.004], [0.5, 0.075, 0.064, 0.008]], 20);
  H.torsoF = tubeGeo([[0.05, 0.128, 0.092, 0.004], [0.13, 0.122, 0.09, 0.006], [0.22, 0.138, 0.104, 0.02], [0.29, 0.155, 0.124, 0.034], [0.34, 0.165, 0.118, 0.026],
    [0.39, 0.176, 0.1, 0.01], [0.425, 0.172, 0.088, 0.004], [0.458, 0.145, 0.078, 0.0], [0.483, 0.095, 0.066, 0.006], [0.5, 0.062, 0.056, 0.008]], 20);
  H.neck = limbGeo([[-0.02, 0.068, 0.062], [0.04, 0.06, 0.058], [0.1, 0.057, 0.056]], 12);
  // tête : crâne + mâchoire
  const head = new THREE.SphereGeometry(0.1, 22, 16);
  const hp = head.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
    const jaw = smooth(0.0, -0.095, y), back = smooth(0, -0.1, z);
    x *= 0.9 - 0.2 * jaw; z *= 1.05 - 0.1 * jaw + 0.06 * back * (1 - jaw); y *= 1.17;
    if (z > 0) z += 0.01 * Math.max(0, 1 - Math.abs(y + 0.01) * 6) - 0.012 * smooth(0.02, 0.055, Math.abs(x)) * smooth(-0.02, 0.03, y) * smooth(0.04, 0.08, z);
    hp.setXYZ(i, x, y, z);
  }
  head.computeVertexNormals();
  H.head = head;
  H.nose = mergeGeos([cyl(0.004, 0.017, 0.045, 8, 0, -0.008, 0.104, -Math.PI / 2 + 0.38), sph(0.012, 6, 5, 0, -0.028, 0.112, 1.3, 0.8, 1)]);
  H.ears = mergeGeos([sph(0.022, 8, 6, 0.09, 0, 0.0, 0.45, 1.05, 0.8), sph(0.022, 8, 6, -0.09, 0, 0.0, 0.45, 1.05, 0.8)]);
  H.eyeW = mergeGeos([sph(0.0135, 10, 6, 0.033, 0.02, 0.096, 1.15, 0.55, 0.7), sph(0.0135, 10, 6, -0.033, 0.02, 0.096, 1.15, 0.55, 0.7)]);
  H.iris = mergeGeos([sph(0.0058, 8, 6, 0.033, 0.0195, 0.1033, 1, 1, 0.6), sph(0.0058, 8, 6, -0.033, 0.0195, 0.1033, 1, 1, 0.6)]);
  H.lids = mergeGeos([sph(0.0145, 10, 4, 0.033, 0.024, 0.0955, 1.18, 0.5, 0.75), sph(0.0145, 10, 4, -0.033, 0.024, 0.0955, 1.18, 0.5, 0.75)]);
  H.brows = mergeGeos([bx(0.036, 0.007, 0.012, 0.036, 0.046, 0.101, 0, 0, 0.09), bx(0.036, 0.007, 0.012, -0.036, 0.046, 0.101, 0, 0, -0.09)]);
  H.mouth = (() => { const g = new THREE.TorusGeometry(0.02, 0.0042, 4, 10, Math.PI * 0.75); g.rotateZ(Math.PI + Math.PI * 0.125); g.scale(1.25, 0.55, 1); g.translate(0, -0.052, 0.098); return g; })();
  // cheveux (origine : centre de la tête)
  const cap = (r, thetaLen, yS) => { const g = new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, thetaLen); g.scale(0.95, yS, 1.07); return g; };
  H.hairShort = mergeGeos([(() => { const g = cap(0.103, 1.42, 1.08); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); if (z > 0.03 && y < 0.05) p.setY(i, y + (0.05 - y) * 0.55); } g.translate(0, 0.014, -0.01); g.computeVertexNormals(); return g; })()]);
  H.hairLong = mergeGeos([(() => { const g = cap(0.107, 1.55, 1.13); g.translate(0, 0.012, -0.012); return g; })(),
    (() => { const g = new THREE.CylinderGeometry(0.098, 0.08, 0.27, 16, 1, true, Math.PI * 0.6, Math.PI * 0.8); g.translate(0, -0.105, -0.014); return g; })()]);
  H.hairBun = mergeGeos([(() => { const g = cap(0.105, 1.38, 1.1); g.translate(0, 0.014, -0.012); return g; })(), sph(0.042, 10, 8, 0, 0.06, -0.105)]);
  H.hairCurly = (() => { const g = new THREE.IcosahedronGeometry(0.117, 3); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + 0.06 * Math.sin(x * 110) * Math.sin(y * 95 + z * 80); p.setXYZ(i, x * k, Math.max(y * k, -0.01 - Math.max(0, -z) * 0.5), z * k - 0.012); }
    g.translate(0, 0.02, -0.006); g.computeVertexNormals(); return g; })();
  H.beard = (() => { const g = new THREE.SphereGeometry(0.097, 16, 8, -Math.PI * 0.4, Math.PI * 0.8, Math.PI * 0.58, Math.PI * 0.4); g.scale(0.88, 1.17, 1.1); g.translate(0, -0.008, 0.004); return g; })();
  // membres (origine : articulation, s'étendent vers -y)
  H.thigh = limbGeo([[0.045, 0.075], [0.02, 0.094, 0.098], [-0.06, 0.094, 0.1, 0.008], [-0.2, 0.084, 0.088, 0.006], [-0.34, 0.068, 0.072], [-0.42, 0.058, 0.062], [-0.455, 0.045]], 12);
  H.shin = limbGeo([[0.03, 0.045], [0.0, 0.057, 0.06], [-0.1, 0.058, 0.066, -0.008], [-0.17, 0.054, 0.06, -0.006], [-0.3, 0.04, 0.042], [-0.4, 0.034, 0.036], [-0.44, 0.03]], 12);
  H.shoe = (() => { const g = tubeGeo([[-0.075, 0.048, 0.13, 0.04], [-0.05, 0.05, 0.135, 0.042], [-0.015, 0.046, 0.12, 0.035], [0.02, 0.04, 0.07, 0.0]], 14); g.translate(0, 0.028, 0); return g; })();
  H.upperArm = limbGeo([[0.04, 0.045], [0.01, 0.058, 0.06], [-0.05, 0.054, 0.056], [-0.17, 0.046, 0.05], [-0.27, 0.04, 0.042], [-0.305, 0.03]], 12);
  H.foreArm = limbGeo([[0.02, 0.036], [0.0, 0.042], [-0.06, 0.043, 0.04], [-0.19, 0.033, 0.03], [-0.25, 0.028, 0.024], [-0.27, 0.022]], 12);
  H.hand = mergeGeos([sph(0.04, 10, 7, 0, -0.058, 0.002, 0.58, 1.2, 0.3), sph(0.012, 6, 4, 0.024, -0.038, 0.014, 1, 2.2, 1), bx(0.04, 0.05, 0.022, 0, -0.105, 0.004)]);
  // vêtements optionnels
  H.skirt = tubeGeo([[-0.42, 0.24, 0.19, 0.01], [-0.2, 0.2, 0.15, 0.006], [0.0, 0.158, 0.112, 0.004], [0.07, 0.15, 0.106, 0.004]], 18, false, false);
  H.coatHem = tubeGeo([[-0.3, 0.19, 0.14, -0.004], [-0.1, 0.172, 0.124, 0.0], [0.08, 0.158, 0.112, 0.006]], 18, false, false);
  H.backpack = mergeGeos([tubeGeo([[0.12, 0.13, 0.06, -0.17], [0.3, 0.14, 0.07, -0.175], [0.43, 0.12, 0.06, -0.165]], 12), bx(0.2, 0.12, 0.04, 0, 0.2, -0.245), bx(0.03, 0.3, 0.02, 0.1, 0.33, -0.1), bx(0.03, 0.3, 0.02, -0.1, 0.33, -0.1)]);
  H.bag = mergeGeos([bx(0.075, 0.24, 0.3, 0, -0.2, 0), bx(0.012, 0.14, 0.012, 0, -0.06, 0.09), bx(0.012, 0.14, 0.012, 0, -0.06, -0.09)]);
  H.phone = bx(0.072, 0.145, 0.01, 0, -0.085, 0.03);
  // uniforme de police : casquette à visière, insigne, radio, ceinturon et étui
  H.cap = mergeGeos([tubeGeo([[0.0, 0.103, 0.112, -0.004], [0.035, 0.106, 0.115, -0.004], [0.06, 0.122, 0.13, 0.004], [0.085, 0.118, 0.126, 0.006]], 18), cyl(0.0, 0.121, 0.012, 18, 0, 0.09, 0.006)]);
  H.cap.translate(0, 0.04, -0.005);
  H.capVisor = (() => { const g = new THREE.CylinderGeometry(0.1, 0.1, 0.008, 18, 1, false, -Math.PI * 0.42, Math.PI * 0.84); g.scale(1, 1, 0.6); g.rotateX(0.32); g.translate(0, 0.045, 0.058); return g; })();
  // accessoires civils : bonnet, casquette, lunettes, écharpe, capuche, chemise sous une veste ouverte
  H.beanie = mergeGeos([(() => { const g = cap(0.112, 1.42, 1.12); g.translate(0, 0.02, -0.004); return g; })(), (() => { const g = new THREE.TorusGeometry(0.104, 0.012, 5, 18); g.rotateX(Math.PI / 2); g.scale(0.95, 1, 1.07); g.translate(0, 0.022, -0.002); return g; })()]);
  H.sunCap = mergeGeos([(() => { const g = cap(0.109, 1.2, 1.02); g.translate(0, 0.03, -0.006); return g; })(), (() => { const g = new THREE.CylinderGeometry(0.095, 0.095, 0.007, 16, 1, false, -Math.PI * 0.38, Math.PI * 0.76); g.scale(1, 1, 0.75); g.rotateX(0.12); g.translate(0, 0.045, 0.07); return g; })()]);
  H.glasses = mergeGeos([(() => { const g = new THREE.TorusGeometry(0.017, 0.0025, 4, 12); g.translate(0.034, 0.02, 0.108); return g; })(), (() => { const g = new THREE.TorusGeometry(0.017, 0.0025, 4, 12); g.translate(-0.034, 0.02, 0.108); return g; })(), bx(0.018, 0.003, 0.003, 0, 0.024, 0.11), bx(0.003, 0.003, 0.09, 0.07, 0.022, 0.065), bx(0.003, 0.003, 0.09, -0.07, 0.022, 0.065)]);
  H.scarf = mergeGeos([(() => { const g = new THREE.TorusGeometry(0.068, 0.026, 6, 16); g.rotateX(Math.PI / 2); g.scale(1, 1, 0.9); g.translate(0, 0.475, 0.014); return g; })(), bx(0.05, 0.16, 0.02, 0.03, 0.39, 0.12, 0.08, 0, 0.05)]);
  H.hood = (() => { const g = new THREE.TorusGeometry(0.085, 0.034, 6, 12, Math.PI); g.rotateX(-Math.PI / 2 + 0.3); g.rotateY(Math.PI); g.translate(0, 0.45, -0.06); return g; })();
  H.shirtFront = mergeGeos([bx(0.095, 0.27, 0.01, 0, 0.27, 0.117), bx(0.06, 0.05, 0.01, 0, 0.42, 0.112, 0.25)]);
  H.badge = mergeGeos([bx(0.042, 0.05, 0.008, 0.085, 0.355, 0.118), bx(0.07, 0.012, 0.006, -0.085, 0.37, 0.117)]);
  H.radio = bx(0.045, 0.075, 0.03, -0.12, 0.38, 0.105, 0.2);
  H.belt = mergeGeos([tubeGeo([[-0.025, 0.162, 0.115, 0.004], [0.03, 0.16, 0.113, 0.004]], 18, false, false), bx(0.05, 0.04, 0.015, 0, 0.003, 0.118)]);
  H.holster = mergeGeos([bx(0.05, 0.16, 0.08, -0.175, -0.06, 0.02), bx(0.06, 0.07, 0.04, 0.17, -0.02, 0.06), bx(0.045, 0.1, 0.04, 0.15, -0.03, -0.06)]);
  _TUBE_SEGF = 1;
}

/* texture de tissu (relief de trame) */
function fabricNormal() {
  if (HumanGeo._fab) return HumanGeo._fab;
  const t = canvasTex(128, 128, (g, w, h) => {
    const img = g.createImageData(w, h), d = img.data, R = rng(77);
    const Hh = (x, y) => Math.sin(x * 0.8) * 0.5 + Math.sin(y * 0.8) * 0.5 + (vnoise(x / 10, y / 10, 9) * 0.6);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = Hh(x + 1, y) - Hh(x - 1, y), dy = Hh(x, y + 1) - Hh(x, y - 1), k = (y * w + x) * 4;
      d[k] = 128 + dx * 40 + (R() - 0.5) * 10; d[k + 1] = 128 + dy * 40 + (R() - 0.5) * 10; d[k + 2] = 255; d[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, false);
  t.repeat.set(3, 3);
  HumanGeo._fab = t; return t;
}

/* ------------------------- apparences ------------------------- */
const SKIN = [0xf3d2b8, 0xeac2a0, 0xdcab84, 0xc68e64, 0xa8704a, 0x8a5636, 0x6b3f27, 0x4f2d1c];
const HAIR = [0x1a1410, 0x2b1d14, 0x3d2a1c, 0x5a3c25, 0x7a5432, 0xa57a4a, 0xc9a874, 0xe3cfa1, 0x6a2a1a];
const IRIS = [0x3b2a1c, 0x4a3324, 0x2a1d14, 0x5a6b3a, 0x3c5a7a, 0x6a7f99];
const TOPS = [0xf2f2ef, 0x1d1f24, 0x2b3a55, 0x6b7f99, 0x8a2f35, 0x3f5a3e, 0xc9b79a, 0x5c5048, 0xd8d0c0, 0x2f6f73, 0xe0b04a, 0x9a9da3, 0x40324a, 0xb5543a, 0x7d8a5a, 0xf0d9d0, 0x587ab0];
const COATS = [0x2a2b2f, 0x3c3226, 0x4a5258, 0x7a6a52, 0x1f2b3d, 0x5e2a2a, 0x8a7d6a, 0x30402f, 0xb39a72];
const BOTTOMS = [0x24324f, 0x2f4566, 0x1b1c20, 0x3a3d44, 0x5a5550, 0x7d6c55, 0xc2b49a, 0x2f3a2c, 0x4a3b30, 0x6f7f96];
const SHOES = [0x111111, 0x2a1d14, 0xf0f0ee, 0x4a3a2c, 0x23262c, 0x8a1d1d, 0x5b5f66, 0xd8d2c4];
const DRESS = [0x8a2f35, 0x24324f, 0x1b1c20, 0x3f5a3e, 0xc96f5a, 0xe8d8c0, 0x5a4a7a, 0x2f6f73];
const shade = (hex, k) => { const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255; return (Math.round(r * k) << 16) | (Math.round(g * k) << 8) | Math.round(b * k); };

function makeAppearance(seed) {
  const R = rng(seed >>> 0);
  const female = R() < 0.5, elder = R() < 0.14;
  const a = {
    female, elder,
    height: female ? 1.58 + R() * 0.16 : 1.68 + R() * 0.2,
    build: 0.93 + R() * 0.16 + (R() < 0.15 ? 0.14 : 0),
    skin: pick(R, SKIN), iris: pick(R, IRIS),
    hair: elder ? pick(R, [0x8c8c88, 0xbdbdb9, 0xd8d8d4, 0x5a5a58]) : pick(R, HAIR),
    shoes: pick(R, SHOES),
    walk: 1.05 + R() * 0.35 - (elder ? 0.3 : 0),   // v34 : allure de passant réaliste (1,05 à 1,4 m/s ; personnes âgées 0,75 à 1,1)
  };
  a.lip = shade(a.skin, female && R() < 0.5 ? 0.62 : 0.74);
  const hr = R();
  a.hairStyle = female ? (hr < 0.45 ? 'long' : hr < 0.7 ? 'bun' : hr < 0.88 ? 'short' : 'curly') : (hr < 0.62 ? 'short' : hr < 0.75 ? 'curly' : hr < 0.86 ? 'none' : 'short');
  a.beard = !female && R() < 0.3;
  const dress = female && R() < 0.26;
  a.coat = !dress && R() < 0.3;
  a.top = dress ? pick(R, DRESS) : a.coat ? pick(R, COATS) : pick(R, TOPS);
  a.sleeve = (dress || a.coat || R() < 0.45) ? a.top : a.skin;
  a.skirt = dress || (female && R() < 0.12);
  a.skirtCol = dress ? a.top : pick(R, BOTTOMS);
  a.bottom = a.skirt ? a.skin : pick(R, BOTTOMS);
  a.legLow = a.skirt ? a.skin : (!female && !a.coat && R() < 0.1 ? a.skin : a.bottom);
  a.backpack = R() < 0.13;
  a.bag = !a.backpack && R() < 0.2;
  a.bagCol = pick(R, [0x3a2a1e, 0x1b1c20, 0x7a5a3a, 0x8a2f35, 0xc9b79a]);
  a.phone = R() < 0.18;
  // variations : chaque vêtement a sa propre nuance (deux passants n'ont presque jamais exactement la même tenue)
  const vary = (hex, k = 0.16) => { const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255; const l = 1 + (R() - 0.5) * 2 * k, hs = (R() - 0.5) * k; return (Math.round(clamp(r * l * (1 + hs), 0, 1) * 255) << 16) | (Math.round(clamp(g * l, 0, 1) * 255) << 8) | Math.round(clamp(b * l * (1 - hs), 0, 1) * 255); };
  const tWas = a.top; a.top = vary(a.top); if (a.sleeve === tWas) a.sleeve = a.top; if (a.skirtCol === tWas) a.skirtCol = a.top;
  const bWas = a.bottom; if (!a.skirt) { a.bottom = vary(a.bottom); if (a.legLow === bWas) a.legLow = a.bottom; }
  a.shoes = vary(a.shoes, 0.1); a.hair = vary(a.hair, 0.1); a.bagCol = vary(a.bagCol);
  // accessoires et silhouettes
  const hr2 = R();
  a.hat = hr2 < 0.11 ? 'beanie' : (hr2 < 0.2 && !elder && !female) || (hr2 < 0.14 && female) ? 'cap' : '';
  if (a.hat === 'beanie' && a.hairStyle === 'bun') a.hairStyle = 'long';
  if (a.hat === 'cap' && (a.hairStyle === 'bun' || a.hairStyle === 'curly')) a.hairStyle = 'short';
  a.hatCol = vary(pick(R, [0x1b1c20, 0x3a3d44, 0x7a2a2a, 0x2b3a55, 0xc9b79a, 0x3f5a3e, 0xd8d0c0, 0xb5543a]));
  a.glasses = R() < (elder ? 0.55 : 0.2);
  a.scarf = a.coat && R() < 0.4; a.scarfCol = vary(pick(R, [0x8a2f35, 0x2b3a55, 0xc9b79a, 0x3f5a3e, 0xd8d0c0, 0x5a4a7a, 0xe0b04a]));
  a.hood = !a.coat && !dress && R() < 0.2; if (a.hood) a.sleeve = a.top;
  a.open = a.coat && R() < 0.5; a.inner = vary(pick(R, TOPS));
  // démarche personnelle : balancement des bras, posture, longueur de pas
  a.swing = 0.7 + R() * 0.6; a.posture = (R() - 0.35) * 0.08 + (elder ? 0.04 : 0); a.stride = (0.92 + R() * 0.16) * (elder ? 0.86 : 1);
  a.hipK = (female ? 1.35 : 0.9) * (0.8 + R() * 0.4); a.bounce = 0.7 + R() * 0.6;   // v33 : balancement des hanches et rebond propres à chacun
  a.rb = -1; if (!elder && typeof rbAssign === 'function') rbAssign(a, seed);   // v41 : personne réelle numérisée (Rocketbox)
  return a;
}

/* ------------------------- rendu instancié ------------------------- */
const PART_DEFS = [
  // nom, matériau, instances par personne, ombre
  ['hipsM', 'cloth', 1, true], ['hipsF', 'cloth', 1, true], ['torsoM', 'cloth', 1, true], ['torsoF', 'cloth', 1, true], ['neck', 'skin', 1, false],
  ['head', 'skin', 1, true], ['nose', 'skin', 1, false], ['ears', 'skin', 1, false], ['mouth', 'skin', 1, false],
  ['eyeW', 'eye', 1, false], ['iris', 'skin', 1, false], ['lids', 'skin', 1, false], ['brows', 'hair', 1, false],
  ['hairShort', 'hair', 1, true], ['hairLong', 'hair', 1, true], ['hairBun', 'hair', 1, true], ['hairCurly', 'hair', 1, true], ['beard', 'hair', 1, false],
  ['thigh', 'cloth', 2, true], ['shin', 'cloth', 2, true], ['shoe', 'shoe', 2, false],
  ['upperArm', 'cloth', 2, true], ['foreArm', 'cloth', 2, false], ['hand', 'skin', 2, false],
  ['skirt', 'cloth', 1, true], ['coatHem', 'cloth', 1, true], ['backpack', 'cloth', 1, true], ['bag', 'shoe', 1, false], ['phone', 'dark', 1, false],
  ['cap', 'cloth', 1, true], ['capVisor', 'dark', 1, false], ['beanie', 'cloth', 1, true], ['sunCap', 'cloth', 1, true], ['glasses', 'dark', 1, false], ['scarf', 'cloth', 1, true], ['hood', 'cloth', 1, true], ['shirtFront', 'cloth', 1, false], ['badge', 'shoe', 1, false], ['radio', 'dark', 1, false], ['belt', 'shoe', 1, false], ['holster', 'dark', 1, false],
];
const HumanMat = {};
function humanMats() {
  if (HumanMat.cloth) return HumanMat;
  HumanMat.cloth = std({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
  if (!HEADLESS) { HumanMat.cloth.normalMap = fabricNormal(); HumanMat.cloth.normalScale = new THREE.Vector2(0.45, 0.45); }
  HumanMat.skin = std({ color: 0xffffff, roughness: 0.52 });
  HumanMat.hair = std({ color: 0xffffff, roughness: 0.55, metalness: 0.08, side: THREE.DoubleSide });
  HumanMat.shoe = std({ color: 0xffffff, roughness: 0.45, metalness: 0.05 });
  HumanMat.eye = std({ color: 0xf4f1ea, roughness: 0.2 });
  HumanMat.dark = std({ color: 0x0c0c0e, roughness: 0.25 });
  return HumanMat;
}
const _Z = new THREE.Matrix4().makeScale(0, 0, 0);
/* version lointaine : sections allégées, sans les détails du visage (invisibles au-delà de ~30 m) */
const HumanGeoLo = {};
const LO_SKIP = new Set(['nose', 'ears', 'mouth', 'eyeW', 'iris', 'lids', 'brows', 'phone', 'badge', 'radio', 'holster', 'capVisor', 'belt', 'glasses', 'shirtFront']);
class CrowdRendererLegacy {
  constructor(capacity, shadows, lo = false) {
    initHumanGeo(); humanMats();
    if (lo) initHumanGeo(HumanGeoLo, 0.42);
    const GEO = lo ? HumanGeoLo : HumanGeo;
    this.lo = lo; this.defs = PART_DEFS.filter(d => !lo || !LO_SKIP.has(d[0]));
    this.cap = capacity; this.group = new THREE.Group(); this.parts = {}; this.free = [];
    for (let i = capacity - 1; i >= 0; i--) this.free.push(i);
    for (const [name, mat, per, sh] of this.defs) {
      const m = new THREE.InstancedMesh(GEO[name], HumanMat[mat], capacity * per);
      m.frustumCulled = false; m.castShadow = shadows && sh; m.receiveShadow = mat === 'cloth' || mat === 'skin';
      for (let k = 0; k < capacity * per; k++) m.setMatrixAt(k, _Z);
      if (mat !== 'dark' && mat !== 'eye') m.setColorAt(0, _col.setRGB(1, 1, 1));
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.parts[name] = { mesh: m, per };
      this.group.add(m);
    }
    this.used = 0; this.isFree = new Uint8Array(capacity).fill(1);
    this.syncCount();
  }
  syncCount() { for (const n in this.parts) { const p = this.parts[n]; p.mesh.count = this.used * p.per; } }
  setShadows(on) { for (const [name, , , sh] of this.defs) this.parts[name].mesh.castShadow = on && sh; }
  alloc(app) {
    if (!this.free.length) return -1;
    const s = this.free.pop(); this.isFree[s] = 0; if (s + 1 > this.used) { this.used = s + 1; this.syncCount(); }
    const c = (name, k, hex) => { const p = this.parts[name]; if (!p || !p.mesh.instanceColor) return; p.mesh.setColorAt(s * p.per + k, _col.setHex(hex)); p.dirtyC = true; };
    const lower = app.skirt ? app.skirtCol : app.bottom;
    c('hipsM', 0, lower); c('hipsF', 0, lower); c('torsoM', 0, app.top); c('torsoF', 0, app.top);
    c('neck', 0, app.skin); c('head', 0, app.skin); c('nose', 0, app.skin); c('ears', 0, app.skin); c('mouth', 0, app.lip); c('iris', 0, app.iris); c('lids', 0, shade(app.skin, 0.93));
    c('brows', 0, shade(app.hair, 0.8));
    for (const hs of ['hairShort', 'hairLong', 'hairBun', 'hairCurly', 'beard']) c(hs, 0, app.hair);
    for (let k = 0; k < 2; k++) { c('thigh', k, app.skirt ? app.skin : app.bottom); c('shin', k, app.legLow); c('shoe', k, app.shoes); c('upperArm', k, app.top); c('foreArm', k, app.sleeve); c('hand', k, app.skin); }
    c('skirt', 0, app.skirtCol); c('coatHem', 0, app.top); c('backpack', 0, app.bagCol); c('bag', 0, app.bagCol);
    c('cap', 0, 0x151b2b); c('badge', 0, 0xd9b44a); c('belt', 0, 0x0e0e10);
    c('beanie', 0, app.hatCol || 0x333333); c('sunCap', 0, app.hatCol || 0x333333); c('scarf', 0, app.scarfCol || 0x7a2a2a); c('hood', 0, app.top); c('shirtFront', 0, app.inner || 0xeeeeee);
    for (const n in this.parts) { const p = this.parts[n]; if (p.dirtyC && p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true; p.dirtyC = false; }
    return s;
  }
  release(s) {
    if (s < 0) return;
    for (const n in this.parts) { const p = this.parts[n]; for (let k = 0; k < p.per; k++) p.mesh.setMatrixAt(s * p.per + k, _Z); p.mesh.instanceMatrix.needsUpdate = true; }
    this.free.push(s); this.isFree[s] = 1;
    while (this.used > 0 && this.isFree[this.used - 1]) this.used--;
    this.free.sort((a, b) => b - a); this.syncCount();
  }
  commit() { for (const n in this.parts) this.parts[n].mesh.instanceMatrix.needsUpdate = true; }
}

/* ------------------------- marche : paramètres ------------------------- */
const LEG1 = 0.44, LEG2 = 0.425, ANKLE = 0.048;
/* longueur d'une enjambée (m, monde) et fraction d'appui selon la vitesse */
/* paramètres de foulée continus : la marche se transforme progressivement en course (aucun saut de pose) */
function gaitParams(speed, height, stride = 1) {
  const k = height / 1.75 * (stride || 1), rf = smooth(2.2, 3.4, speed), ws = Math.min(1, speed / 0.9);
  // course : longueur de pas réelle (≈ 1,1 m à 3 m/s, 1,5 m à 4,4 m/s, 1,9 m à 6 m/s), cadence 165 à 185 pas/min
  const Lw = (0.22 + 0.3 * ws + speed * 0.26) * k,   // v34 : pas plus longs, cadence plus lente (≈ 105 pas/min à 1,2 m/s, comme un passant réel)
    Lr = Math.max(0.62, 0.66 * speed / (2.5 + 0.1 * speed)) * k;
  return { L: lerp(Lw * (0.25 + 0.75 * ws), Lr, rf), stance: lerp(0.6, 0.33, rf), lift: lerp(0.085 * ws * k, (0.3 + 0.06 * clamp(speed - 3.6, 0, 3)) * k, rf), run: rf > 0.5, rf, front: lerp(0.38, 0.42, rf), hs: Math.max(ws, rf) };   // v33 : talon remonté plus haut en course rapide
}
/* vitesse de phase (rad/s) qui fait coïncider les pieds au sol avec le déplacement */
function gaitRate(speed, height, stride) { if (speed < 0.05) return 0; const g = gaitParams(speed, height, stride); return Math.PI * 2 * speed * g.stance / g.L; }

/* ------------------------- squelette & poses ------------------------- */
const _P = { root: new THREE.Matrix4(), pelvis: new THREE.Matrix4(), chest: new THREE.Matrix4(), head: new THREE.Matrix4(), a: new THREE.Matrix4(), b: new THREE.Matrix4(), c: new THREE.Matrix4(), t: new THREE.Matrix4() };
const _pe = new THREE.Euler(), _fq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _pv = new THREE.Vector3(), _ps = new THREE.Vector3();
function jm(out, parent, tx, ty, tz, rx, ry, rz, sx = 1, sy = 1, sz = 1) {
  _pq.setFromEuler(_pe.set(rx, ry, rz, 'YXZ'));
  _P.t.compose(_pv.set(tx, ty, tz), _pq, _ps.set(sx, sy, sz));
  return out.multiplyMatrices(parent, _P.t);
}
/* position du pied (repère du corps) pour une phase donnée */
function footPath(ps, g) {
  const u = mod(ps, Math.PI * 2) / (Math.PI * 2), zF = g.L * g.front, zB = zF - g.L;
  const hs = g.hs === undefined ? 1 : g.hs;   // petits pas (démarrage, arrêt) : talon et pied moins levés
  if (u < g.stance) {
    const t = u / g.stance, heel = 0.15 * hs * Math.pow(smooth(0.5, 1, t), 1.4);   // talon qui se soulève : la cheville monte
    const strike = -0.22 * hs * (1 - (g.rf || 0)) * (1 - smooth(0, 0.16, t));   // v33 : attaque du talon, pointe levée, puis le pied se pose à plat
    return { z: zF - t * g.L, y: heel, stance: true, t, roll: 0.95 * hs * Math.pow(smooth(0.5, 1, t), 1.4) + strike };
  }
  const t = (u - g.stance) / (1 - g.stance), e = 0.5 - 0.5 * Math.cos(Math.PI * t);
  const y = g.lift * Math.sin(Math.PI * Math.min(1, t * 1.1)) + 0.15 * hs * Math.max(0, 1 - t * 3);
  return { z: zB + e * g.L, y, stance: false, t, roll: hs * (t < 0.4 ? 0.95 * (1 - t / 0.4) : (t > 0.8 ? -0.2 * (t - 0.8) / 0.2 : 0)) };
}
/* IK à deux segments dans le plan sagittal : renvoie [cuisse (avant +), genou (flexion +)] */
function legIK(dz, dy) {
  let D = Math.hypot(dz, dy); D = clamp(D, 0.2, LEG1 + LEG2 - 0.0015);
  const knee = Math.PI - Math.acos(clamp((LEG1 * LEG1 + LEG2 * LEG2 - D * D) / (2 * LEG1 * LEG2), -1, 1));
  const alpha = Math.atan2(dz, dy), beta = Math.acos(clamp((LEG1 * LEG1 + D * D - LEG2 * LEG2) / (2 * LEG1 * D), -1, 1));
  return [alpha + beta, knee];
}
const _ik = [0, 0];
/*
  Pose d'une personne (objet réutilisé) :
  x,y,z,yaw  position et cap ; fall ∈[0,1] chute sur le dos ; mode : 'walk'|'idle'|'sit'|'chat'|'text'
  phase, speed (m/s), headYaw, gesture ∈[0,1], lean, nod, textWalk, t (temps)
*/
function poseHumanLegacy(cr, slot, app, P) {
  if (slot < 0) return;
  const s = app.height / 1.75, bw = app.build, fem = app.female;
  const walking = P.mode === 'walk' && (P.speed || 0) > 0.05;
  const g = walking ? gaitParams(P.speed, app.height) : null;
  const run = walking && g.run;
  const sitting = P.mode === 'sit';
  const ph = P.phase;
  // racine
  const R = _P.root;
  _pq.setFromAxisAngle(_pv.set(0, 1, 0), P.yaw);
  _pq.multiply(_fq.setFromAxisAngle(_ps.set(1, 0, 0), -Math.PI / 2 * P.fall));
  R.compose(_pv.set(P.x, P.y + 0.13 * P.fall, P.z), _pq, _ps.set(s, s, s));
  // bassin : hauteur ajustée pour que les jambes atteignent le sol
  let pelY, sway = 0, twist = 0;
  const gl = g ? { L: g.L / s, stance: g.stance, lift: g.lift / s, front: g.front } : null;
  const fL = walking ? footPath(ph, gl) : null, fR = walking ? footPath(ph + Math.PI, gl) : null;
  if (sitting) pelY = 0.56;
  else if (walking) {
    const reach = LEG1 + LEG2 - 0.014;
    const need = (f) => ANKLE + f.y + Math.sqrt(Math.max(0, reach * reach - f.z * f.z));
    const supp = (f) => f.stance ? need(f) : 9;
    pelY = Math.min(supp(fL), supp(fR), Math.max(need(fL), need(fR))) + 0.05 - (run ? 0.04 : 0.004);
    if (run) pelY += 0.04 * Math.max(0, Math.sin(2 * ph - 0.6));
    sway = 0.04 * Math.sin(ph) * (run ? 0.4 : 1);
    twist = (run ? 0.16 : 0.1) * Math.sin(ph) * Math.min(1, P.speed);
  } else {
    pelY = 0.948 - (app.elder ? 0.012 : 0) + Math.sin(P.t * 1.3) * 0.003;
    sway = P.mode === 'chat' ? Math.sin(P.t * 0.6) * 0.03 : Math.sin(P.t * 0.5) * 0.012;
  }
  jm(_P.pelvis, R, sway * 0.5, pelY, 0, run ? 0.08 : 0, twist, sway * 0.5);
  setPart(cr, fem ? 'hipsF' : 'hipsM', slot, 0, jm(_P.a, _P.pelvis, 0, 0, 0, 0, 0, 0, bw, 1, bw));
  setPart(cr, fem ? 'hipsM' : 'hipsF', slot, 0, null);
  setPart(cr, 'skirt', slot, 0, app.skirt ? jm(_P.a, _P.pelvis, 0, 0, 0, walking ? 0.04 * Math.sin(ph * 2) : 0, 0, 0, bw, 1, bw) : null);
  setPart(cr, 'coatHem', slot, 0, app.coat ? jm(_P.a, _P.pelvis, 0, 0, 0, walking ? 0.03 * Math.sin(ph * 2) : 0, 0, 0, bw, 1, bw) : null);
  // buste
  const lean = (run ? 0.18 : walking ? 0.04 : 0) + (app.posture || 0) + (P.lean || 0) + (app.elder ? 0.09 : 0) + (sitting ? -0.08 : 0) + (P.mode === 'text' ? 0.06 : 0);
  const breathe = 1 + Math.sin(P.t * 1.6) * 0.007;
  jm(_P.chest, _P.pelvis, 0, 0, 0, lean - (run ? 0.08 : 0), -twist * 1.7, -sway * 0.6);
  setPart(cr, fem ? 'torsoF' : 'torsoM', slot, 0, jm(_P.a, _P.chest, 0, 0, 0, 0, 0, 0, bw, breathe, bw));
  setPart(cr, fem ? 'torsoM' : 'torsoF', slot, 0, null);
  setPart(cr, 'backpack', slot, 0, app.backpack ? jm(_P.a, _P.chest, 0, 0, -0.005 * bw, 0, 0, 0, bw, 1, bw) : null);
  // cou + tête
  const look = P.mode === 'text' ? 0.42 : (app.elder ? 0.08 : 0);
  jm(_P.a, _P.chest, 0, 0.47, 0.012, 0.12, 0, 0);
  setPart(cr, 'neck', slot, 0, jm(_P.c, _P.a, 0, 0, 0, 0, 0, 0, bw, 1, bw));
  jm(_P.head, _P.a, 0, 0.08, 0.012, look - lean * 0.7 - 0.12 + (P.nod || 0), (P.headYaw || 0) + twist * 0.8, 0);
  jm(_P.b, _P.head, 0, 0.095, 0.0, 0, 0, 0);
  for (const n of ['head', 'nose', 'ears', 'mouth', 'eyeW', 'iris', 'lids', 'brows']) setPart(cr, n, slot, 0, _P.b);
  setPart(cr, 'hairShort', slot, 0, app.hairStyle === 'short' ? _P.b : null);
  setPart(cr, 'hairLong', slot, 0, app.hairStyle === 'long' ? _P.b : null);
  setPart(cr, 'hairBun', slot, 0, app.hairStyle === 'bun' ? _P.b : null);
  setPart(cr, 'hairCurly', slot, 0, app.hairStyle === 'curly' ? _P.b : null);
  setPart(cr, 'beard', slot, 0, app.beard ? _P.b : null);
  setPart(cr, 'beanie', slot, 0, app.hat === 'beanie' ? _P.b : null);
  setPart(cr, 'sunCap', slot, 0, app.hat === 'cap' ? _P.b : null);
  setPart(cr, 'glasses', slot, 0, app.glasses ? _P.b : null);
  { const on = app.scarf || app.hood || app.open; const M2 = on ? jm(_P.c, _P.chest, 0, 0, 0, 0, 0, 0, bw, 1, bw) : null;
    setPart(cr, 'scarf', slot, 0, app.scarf ? M2 : null); setPart(cr, 'hood', slot, 0, app.hood ? M2 : null); setPart(cr, 'shirtFront', slot, 0, app.open ? M2 : null); }
  const cop = !!app.police;
  setPart(cr, 'cap', slot, 0, cop ? _P.b : null); setPart(cr, 'capVisor', slot, 0, cop ? _P.b : null);
  setPart(cr, 'badge', slot, 0, cop ? jm(_P.c, _P.chest, 0, 0, 0, 0, 0, 0, bw, 1, bw) : null);
  setPart(cr, 'radio', slot, 0, cop ? _P.c : null);
  setPart(cr, 'belt', slot, 0, cop ? jm(_P.c, _P.pelvis, 0, 0.055, 0, 0, 0, 0, bw * (fem ? 1.04 : 1.0), 1, bw) : null);
  setPart(cr, 'holster', slot, 0, cop ? _P.c : null);
  // jambes (IK)
  const hipX = (fem ? 0.098 : 0.092) * bw;
  for (let k = 0; k < 2; k++) {
    const sg = k === 0 ? 1 : -1;
    let thigh, knee, footRoll = 0;
    if (sitting) { thigh = 1.5; knee = 1.42; }
    else if (walking) {
      const f = k === 0 ? fL : fR;
      const hz = -sg * Math.sin(twist) * hipX;                       // la hanche avance avec la rotation du bassin
      const r = legIK(f.z - hz, pelY - 0.05 - (ANKLE + f.y)); thigh = r[0]; knee = r[1];
      // roulé du pied : talon qui décolle en fin d'appui, pointe relevée avant l'attaque
      footRoll = f.roll;
    } else {
      const shift = P.mode === 'chat' ? Math.sin(P.t * 0.6) * 0.04 : 0;
      const r = legIK((k === 0 ? 0.02 : -0.03) + shift * sg, pelY - 0.05 - ANKLE); thigh = r[0]; knee = r[1];
    }
    jm(_P.a, _P.pelvis, sg * hipX, -0.05, 0, -thigh, sg * 0.05, sg * (sitting ? 0.06 : 0.02));
    setPart(cr, 'thigh', slot, k, jm(_P.c, _P.a, 0, 0, 0, 0, 0, 0, bw, 1, bw));
    jm(_P.b, _P.a, 0, -LEG1, 0, knee, 0, 0);
    const lb = Math.min(bw, 1.08);
    setPart(cr, 'shin', slot, k, jm(_P.c, _P.b, 0, 0, 0, 0, 0, 0, lb, 1, lb));
    // cheville : pied à plat (compense cuisse et genou) + roulé
    jm(_P.c, _P.b, 0, -LEG2, 0, (thigh - knee) + footRoll, 0, 0);
    setPart(cr, 'shoe', slot, k, _P.c);
  }
  // bras
  const shX = (fem ? 0.168 : 0.186) * bw;
  const texting = P.mode === 'text' || (app.phone && P.textWalk && walking && !run);
  for (let k = 0; k < 2; k++) {
    const sg = k === 0 ? 1 : -1;
    let sh, el, ab = 0.06, tw = 0;
    if (walking) {
      const opp = k === 0 ? fR : fL;                                   // le bras suit la jambe opposée
      const sw = opp.z / (gl.L / 2);
      sh = (run ? 0.7 : 0.3 * (app.swing || 1)) * sw + (run ? 0.1 : 0.02);
      el = run ? 1.5 + 0.2 * sw : 0.18 + 0.28 * Math.max(0, sw);
      ab = run ? 0.12 : 0.07;
    } else if (sitting) { sh = 0.45; el = 0.9; ab = 0.16; tw = -0.2; }
    else { sh = 0.04; el = 0.14; ab = 0.055; }
    if (texting) { sh = 0.45; el = 1.68; ab = 0.24; tw = -0.45; }
    if (k === 1 && P.gesture > 0) { sh = lerp(sh, 0.7, P.gesture); el = lerp(el, 1.5, P.gesture); ab = lerp(ab, 0.32, P.gesture); tw = lerp(tw, -0.6, P.gesture); }
    if (app.bag && k === 0 && !sitting && !texting) { el = Math.min(el, 0.12); ab = 0.13; sh *= 0.35; }
    jm(_P.a, _P.chest, sg * shX, 0.395, -0.005, -sh, sg * tw, sg * ab);
    setPart(cr, 'upperArm', slot, k, jm(_P.c, _P.a, 0, 0, 0, 0, 0, 0, bw, 1, bw));
    jm(_P.b, _P.a, 0, -0.29, 0, -el, 0, 0);
    const ab2 = Math.min(bw, 1.1);
    setPart(cr, 'foreArm', slot, k, jm(_P.c, _P.b, 0, 0, 0, 0, 0, 0, ab2, 1, ab2));
    jm(_P.c, _P.b, 0, -0.255, 0, texting ? -0.3 : 0.08, sg * (0.25 + (texting ? 0.6 : 0)), 0);
    setPart(cr, 'hand', slot, k, _P.c);
    if (k === 0) setPart(cr, 'bag', slot, 0, app.bag && !sitting && !texting ? _P.c : null);
    if (k === 1) setPart(cr, 'phone', slot, 0, texting ? _P.c : null);
  }
}
function setPart(cr, name, slot, k, m) {
  const p = cr.parts[name]; if (!p) return;
  p.mesh.setMatrixAt(slot * p.per + k, m || _Z);
}

/* apparence d'un agent en uniforme */
function makeOfficerAppearance(seed) {
  const a = makeAppearance(seed);
  const R = rng((seed ^ 0x5bd1e995) >>> 0);
  Object.assign(a, { police: true, elder: false, coat: false, skirt: false, backpack: false, bag: false, phone: false, hat: '', scarf: false, hood: false, open: false,
    top: 0x1f2b44, bottom: 0x161d2c, legLow: 0x161d2c, shoes: 0x0b0b0c, build: 1.0 + R() * 0.12, walk: 1.35 });
  a.sleeve = R() < 0.55 ? a.top : a.skin;
  a.hairStyle = a.female ? (R() < 0.7 ? 'bun' : 'short') : 'short';
  a.height = a.female ? 1.64 + R() * 0.1 : 1.74 + R() * 0.14;
  if (typeof rbAssign === 'function') { rbAssign(a, seed, 'Police'); a.height = a.female ? 1.64 + R() * 0.1 : 1.74 + R() * 0.14; }   // v41 : policiers numérisés
  return a;
}
