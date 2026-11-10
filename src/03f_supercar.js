/* ===================== Carrosserie lissée de la supercar (création originale) =====================
   La caisse est une surface continue : 170 sections transversales le long de la voiture, chacune
   une courbe lisse (spline centripète) passant par 9 points de contrôle (fond, bas de caisse,
   flanc, épaule, ligne de ceinture, toit ou capot, axe). Toutes les cotes varient en douceur selon
   la position : nez plongeant, ailes avant bombées, flanc creusé vers la prise d'air, hanches
   arrière larges, pavillon goutte d'eau, poupe tronquée. Les passages de roues sont découpés dans
   la surface. Les zones vitrées, les entrées d'air et le bas de caisse sont des groupes de
   matériaux de la même surface (aucune couture visible). */
const SC = {
  // tables de cotes [z, valeur] (z avant = +)
  W: [[2.36, 0.62], [2.26, 0.84], [2.05, 0.96], [1.75, 1.02], [1.38, 1.05], [1.0, 1.02], [0.5, 0.985], [0.0, 0.975], [-0.5, 1.0], [-0.95, 1.045], [-1.32, 1.075], [-1.75, 1.06], [-2.1, 1.02], [-2.36, 0.98]],
  ys: [[2.36, 0.40], [2.22, 0.51], [1.95, 0.64], [1.38, 0.765], [1.0, 0.72], [0.5, 0.67], [0.0, 0.70], [-0.5, 0.79], [-0.95, 0.88], [-1.32, 0.935], [-1.85, 0.935], [-2.36, 0.88]],
  yc: [[2.36, 0.39], [2.22, 0.48], [1.95, 0.565], [1.5, 0.655], [1.12, 0.72], [0.98, 0.775], [0.72, 0.92], [0.42, 1.055], [0.12, 1.125], [-0.3, 1.145], [-0.7, 1.12], [-1.0, 1.05], [-1.3, 0.995], [-1.8, 0.97], [-2.2, 0.945], [-2.36, 0.905]],
  y0: [[2.36, 0.26], [2.2, 0.17], [1.9, 0.135], [-1.75, 0.135], [-2.05, 0.2], [-2.36, 0.3]],
  axles: [{ z: 1.38, y: 0.36, r: 0.435 }, { z: -1.32, y: 0.365, r: 0.445 }],
  NZ: 170, SEG: [3, 3, 4, 4, 3, 4, 6, 6],
};
function _tab(T, z) {
  // interpolation de Catmull-Rom sur une table décroissante en z
  if (z >= T[0][0]) return T[0][1];
  if (z <= T[T.length - 1][0]) return T[T.length - 1][1];
  let i = 0; while (i < T.length - 2 && z < T[i + 1][0]) i++;
  const p0 = T[Math.max(0, i - 1)][1], p1 = T[i][1], p2 = T[i + 1][1], p3 = T[Math.min(T.length - 1, i + 2)][1];
  const t = (T[i][0] - z) / (T[i][0] - T[i + 1][0]), t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}
/* spline centripète entre b et c (voisins a, d) : points 2D */
function _crc(a, b, c, d, t) {
  const tj = (p, q) => Math.pow(Math.hypot(q[0] - p[0], q[1] - p[1]), 0.5) + 1e-4;
  const t0 = 0, t1 = t0 + tj(a, b), t2 = t1 + tj(b, c), t3 = t2 + tj(c, d), u = t1 + (t2 - t1) * t;
  const L = (p, q, ta, tb) => [(tb - u) / (tb - ta) * p[0] + (u - ta) / (tb - ta) * q[0], (tb - u) / (tb - ta) * p[1] + (u - ta) / (tb - ta) * q[1]];
  const A1 = L(a, b, t0, t1), A2 = L(b, c, t1, t2), A3 = L(c, d, t2, t3), B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
  return L(B1, B2, t1, t2);
}
/* points de contrôle de la demi-section (x ≥ 0) à la position z */
function scControl(z) {
  const W = _tab(SC.W, z), ys = _tab(SC.ys, z), yc = _tab(SC.yc, z), y0 = _tab(SC.y0, z);
  const cab = smooth(1.04, 0.9, z) * smooth(-1.22, -1.02, z);   // poids de l'habitacle
  const scoop = smooth(0.7, 0.2, z) * smooth(-1.15, -0.75, z) + 0.9 * smooth(-0.34, -0.46, z) * smooth(-1.06, -0.94, z);   // flanc creusé, puis prise d'air en creux
  const P = [
    [0, y0],
    [0.9 * W, y0],
    [0.985 * W, y0 + 0.11],
    [W - 0.055 * scoop, lerp(y0 + 0.11, ys, 0.5)],
    [W * 0.994, ys - 0.075],
    [W * 0.93, ys],
    [lerp(0.80 * W, 0.83, cab), lerp(ys - 0.004, ys + 0.035, cab)],
    [lerp(0.42 * W, 0.6, cab), lerp(Math.max(yc + 0.006, lerp(yc, ys, 0.35)), yc - 0.032, cab)],
    [0, yc],
  ];
  return P;
}
function scSection(z) {
  const P = scControl(z), out = [], seg = [];
  const ext = (k) => k < 0 ? [-P[1][0], P[1][1]] : k >= P.length ? [-P[P.length - 2][0], P[P.length - 2][1]] : P[k];
  for (let k = 0; k < P.length - 1; k++) {
    const n = SC.SEG[k];
    for (let s = 0; s < n; s++) { out.push(_crc(ext(k - 1), P[k], P[k + 1], ext(k + 2), s / n)); seg.push(k); }
  }
  out.push(P[P.length - 1]); seg.push(SC.SEG.length - 1);
  // passages de roues : tout ce qui entre dans le cylindre de la roue (côté extérieur) est repoussé sur l'arche
  for (const a of SC.axles) {
    const dz = z - a.z; if (Math.abs(dz) >= a.r) continue;
    const yA = a.y + Math.sqrt(a.r * a.r - dz * dz);
    for (const p of out) if (p[0] > 0.6 && p[1] < yA) p[1] = yA;
  }
  return { pts: out, seg };
}
/* point de la surface : z, segment k, fraction t (côté droit, x ≥ 0) */
function scSurf(z, k, t) {
  const P = scControl(z), ext = (i) => i < 0 ? [-P[1][0], P[1][1]] : i >= P.length ? [-P[P.length - 2][0], P[P.length - 2][1]] : P[i];
  return _crc(ext(k - 1), P[k], P[k + 1], ext(k + 2), t);
}
/* surface complète : groupes de matériaux 0 peinture, 1 vitrage, 2 noir, 3 carbone */
function buildSupercarShell() {
  const NZ = SC.NZ, zF = 2.36, zR = -2.36;
  const half = scSection(0).pts.length;           // points de la demi-section (fond → axe du toit)
  const ring = 2 * (half - 1);                    // anneau complet (cyclique)
  const pos = [], idx = [[], [], [], []], segOf = [];
  const zs = []; for (let i = 0; i < NZ; i++) zs.push(zF + (zR - zF) * i / (NZ - 1));
  for (let i = 0; i < NZ; i++) {
    const z = zs[i], S = scSection(z);
    // demi-section droite (indices 0..half-1), puis gauche en miroir (half-2 .. 1)
    for (let k = 0; k < half; k++) { pos.push(S.pts[k][0], S.pts[k][1], z); segOf.push(S.seg[k]); }
    for (let k = half - 2; k >= 1; k--) { pos.push(-S.pts[k][0], S.pts[k][1], z); segOf.push(S.seg[k - 1 >= 0 ? k - 1 : 0]); }
  }
  const matFor = (z, seg, y, x) => {
    if (seg === 0) return 2;                                                        // fond plat
    if (seg === 1 && z < 0.95 && z > -0.95) return 3;                               // bas de caisse carbone
    if (seg === 1 || (seg === 2 && z < -2.05)) return 2;                             // bas de bouclier, diffuseur
    if (seg === 3 && z < -0.4 && z > -1.0) return 2;                                 // prise d'air latérale

    const cab = smooth(1.04, 0.9, z) * smooth(-1.22, -1.02, z);
    if (seg === 6 && cab > 0.55 && z < 0.86 && z > -0.98) return 1;                  // vitres latérales
    if (seg === 7 && ((z < 0.9 && z > 0.2) || (z < -0.74 && z > -1.14))) return 1;  // pare-brise, lunette
    return 0;
  };
  for (let i = 0; i < NZ - 1; i++) for (let k = 0; k < ring; k++) {
    const a = i * ring + k, b = i * ring + (k + 1) % ring, c = (i + 1) * ring + k, d = (i + 1) * ring + (k + 1) % ring;
    const zm = (zs[i] + zs[i + 1]) / 2, ym = (pos[a * 3 + 1] + pos[d * 3 + 1]) / 2, sg = segOf[a];
    const m = matFor(zm, sg, ym, pos[a * 3]);
    // côté droit : k < half-1 ; l'orientation est la même tout autour de l'anneau
    idx[m].push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const all = []; let start = 0;
  for (let m = 0; m < 4; m++) { for (const v of idx[m]) all.push(v); g.addGroup(start, idx[m].length, m); start += idx[m].length; }
  g.setIndex(all);
  g.computeVertexNormals();
  // orientation : normales vers l'extérieur (on vérifie sur un point du flanc)
  const n = g.attributes.normal, mid = Math.floor(NZ / 2) * ring + 4;
  if (n.getX(mid) < 0) { const I = g.index.array; for (let q = 0; q < I.length; q += 3) { const t = I[q + 1]; I[q + 1] = I[q + 2]; I[q + 2] = t; } g.index.needsUpdate = true; g.computeVertexNormals(); }
  // bouchons avant (face du bouclier) et arrière (poupe)
  const caps = [];
  for (const [i, sgn] of [[0, 1], [NZ - 1, -1]]) {   // [0] avant, [1] arrière
    const v = [], base = i * ring; let cx = 0, cy = 0;
    for (let k = 0; k < ring; k++) { cx += pos[(base + k) * 3]; cy += pos[(base + k) * 3 + 1]; }
    cx /= ring; cy /= ring; const z = zs[i];
    for (let k = 0; k < ring; k++) {
      const p = base + k, q = base + (k + 1) % ring;
      const A = [pos[p * 3], pos[p * 3 + 1], z], B = [pos[q * 3], pos[q * 3 + 1], z], C = [cx, cy, z];
      if (sgn > 0) v.push(...A, ...C, ...B); else v.push(...A, ...B, ...C);
    }
    // sens des faces : le bouchon avant regarde vers +z, l'arrière vers -z
    let nz = 0; for (let q = 0; q < v.length; q += 9) { const ax = v[q + 3] - v[q], ay = v[q + 4] - v[q + 1], bx2 = v[q + 6] - v[q], by = v[q + 7] - v[q + 1]; nz += ax * by - ay * bx2; }
    if (nz * sgn < 0) for (let q = 0; q < v.length; q += 9) for (let c = 0; c < 3; c++) { const t = v[q + 3 + c]; v[q + 3 + c] = v[q + 6 + c]; v[q + 6 + c] = t; }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); cg.computeVertexNormals();
    caps.push(cg);
  }
  return { shell: g, caps };
}

/* boîte orientée entre deux points (bandeaux de feux posés sur la carrosserie) */
function scBar(p, q, h, d, up) {
  const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], L = Math.hypot(dx, dy, dz);
  const g = new THREE.BoxGeometry(L, h, d);
  const ex = new THREE.Vector3(dx, dy, dz).normalize(), ey = (up || new THREE.Vector3(0, 1, 0)).clone();
  const ez = new THREE.Vector3().crossVectors(ex, ey).normalize(); ey.crossVectors(ez, ex).normalize();
  const m = new THREE.Matrix4().makeBasis(ex, ey, ez); m.setPosition((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2);
  g.applyMatrix4(m); return g;
}
