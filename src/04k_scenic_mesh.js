/* =====================================================================
   Module 04k : maillages de la route de montagne (v28)
   chaussée (marquages : ligne centrale discontinue en ligne droite, continue dans les virages),
   accotements, glissières côté vide, tunnel (portails, éclairage), viaduc (tablier, parapets, piles).
   Morceaux de ~300 m, dessinés seulement à moins de 1,4 km (900 m en mode Fluidité).
   ===================================================================== */
const ScenicMesh = {
  pieces: [], built: false, mats: null, t: 0,
  matsInit() {
    if (this.mats) return this.mats;
    this.mats = {
      road: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 }),   // + détail d'enrobé (v29), voir plus bas
      rail: std({ color: 0xa9adb1, roughness: 0.4, metalness: 0.85, side: THREE.DoubleSide }),
      concrete: std({ color: 0xb4b1aa, roughness: 0.9, side: THREE.DoubleSide }),
      tunnel: std({ color: 0x5a5753, roughness: 0.95, side: THREE.DoubleSide }),
      light: new THREE.MeshBasicMaterial({ color: 0xffe2a8, side: THREE.DoubleSide }),
    };
    this.mats.road.onBeforeCompile = (sh) => { if (GndTex.enabled) gndDetail(sh, 'asphalte', 0.8, null); };
    this.mats.road.customProgramCacheKey = () => 'scenicRoad' + (GndTex.enabled ? 'g' : '');
    return this.mats;
  },
  /* préchauffage des shaders (écran de démarrage) */
  warm(add) { const m = this.matsInit(); for (const k of ['road', 'rail', 'concrete', 'tunnel', 'light']) add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m[k]), 150); },
  build(scene) {
    if (this.built || !Scenic.ready && (Scenic.near(0, 0, 1, []), !Scenic.ready)) return;
    this.built = true; this.scene = scene; this.matsInit(); Scenic.flags();
    const S = Scenic.S, PER = 120;
    // v40 : une série de morceaux par route ; la chaussée commence au bord du carrefour de la grille (trim)
    for (const Rd of Scenic.roads) {
      let a = Rd.i0; while (a < Rd.i1 && S[a].ls < Rd.trim0) a++;
      let b = Rd.i1; while (b > a && Rd.len - S[b].ls < Rd.trim1) b--;
      for (let q = a; q < b; q += PER) this.piece(S, q, Math.min(b, q + PER), Rd);
    }
  },
  piece(S, i0, i1, Rd) {
    const hw = Rd.hw, city = !!Rd.city, lift = Rd.lift, R = { P: [], C: [] }, RL = [], CO = [], TU = [], LI = [];
    const q = (A, a, b, c, d) => A.push(...a, ...b, ...c, ...a, ...c, ...d);
    const nrm = (p) => [-p.tz, p.tx];
    const pt = (p, l, y) => { const n = nrm(p); return [p.x + n[0] * l, p.e + y, p.z + n[1] * l]; };
    // ---- chaussée : bandes de couleur ----
    const G = [0.36, 0.34, 0.3], W = [0.86, 0.86, 0.84];
    for (let i = i0; i < i1; i++) {
      const p = S[i], o = S[i + 1];
      const curvy = (p.tag !== 'hill' && p.tag !== 'park') || Math.abs(p.k || 0) > 1 / 110;   // v40 : ligne continue dans les virages serrés
      const dash = !curvy && (p.ls % 12) < 4.5;
      const ash = 0.1 + 0.02 * hash2(Math.floor(p.s / 7), 3, 501);
      const A = [ash, ash, ash * 1.04], L = lift, K = [0.42, 0.41, 0.39];
      const strips = city ? [[-hw - 0.35, -hw, K, L + 0.004, L + 0.004], [-hw, -0.07, A, L, L], [-0.07, 0.07, dash ? W : A, L, L], [0.07, hw, A, L, L], [hw, hw + 0.35, K, L + 0.004, L + 0.004]]
        : [[-hw - 1.0, -hw, G, -0.04, 0.1], [-hw, -hw + 0.2, W, L, L], [-hw + 0.2, -0.08, A, L, L], [-0.08, 0.08, dash || curvy ? W : A, L, L], [0.08, hw - 0.2, A, L, L], [hw - 0.2, hw, W, L, L], [hw, hw + 1.0, G, 0.1, -0.04]];
      for (const [l0, l1, col, y0, y1] of strips) {
        const a = pt(p, l0, y0), b = pt(o, l0, y0), c = pt(o, l1, y1), d = pt(p, l1, y1);
        q(R.P, a, d, c, b); for (let k = 0; k < 6; k++) R.C.push(col[0], col[1], col[2]);   // face vers le haut
      }
      // ---- glissières (côté du vide) ----
      for (const sg of [1, -1]) {
        const f = sg > 0 ? p.rl : p.rr, fo = sg > 0 ? o.rl : o.rr;
        if (f === 1 && fo === 1) {
          const l = sg * (hw + 0.55);
          const a = pt(p, l, 0.45), b = pt(o, l, 0.45), c = pt(o, l, 0.78), d = pt(p, l, 0.78);
          q(RL, a, b, c, d); q(RL, d, c, b, a);   // deux faces
          if (Math.floor(p.s / 4) !== Math.floor(o.s / 4)) { const m = pt(p, l + sg * 0.12, 0); RL.push(...boxTris(m[0], m[1] + 0.4, m[2], 0.12, 0.8, 0.12)); }
        }
        // parapet du viaduc
        if (f === 2 && p.tag === 'via' && fo === 2) {
          const l0 = sg * (hw + 0.5), l1 = sg * (hw + 0.85);
          const a = pt(p, l0, 0.1), b = pt(o, l0, 0.1), c = pt(o, l0, 1.05), d = pt(p, l0, 1.05);
          if (sg > 0) q(CO, d, c, b, a); else q(CO, a, b, c, d);
          const e1 = pt(p, l1, 1.05), e2 = pt(o, l1, 1.05); q(CO, d, c, e2, e1);
          const f1 = pt(p, l1, -3), f2 = pt(o, l1, -3); if (sg > 0) q(CO, f1, f2, e2, e1); else q(CO, e1, e2, f2, f1);
        }
      }
      // ---- viaduc : tablier (caisson) ----
      if (p.tag === 'via' && p.span && p.s > p.span[0] + 22 && p.s < p.span[1] - 22) {
        const w = hw + 0.85, a = pt(p, -w, -3), b = pt(o, -w, -3), c = pt(o, w, -3), d = pt(p, w, -3);
        q(CO, a, b, c, d);   // sous-face
        // piles tous les 40 m
        if (Math.floor((p.s - p.span[0]) / 40) !== Math.floor((o.s - p.span[0]) / 40)) {
          const gy = World.terrainRaw(p.x, p.z), top = p.e - 3, hgt = top - gy + 2;
          if (hgt > 6) CO.push(...boxTris(p.x, gy - 2 + hgt / 2, p.z, 3.4, hgt, 3.4, Math.atan2(p.tx, p.tz)));
        }
      }
      // ---- tunnel (section rectangulaire) ----
      if (p.tag === 'tun') {
        const w = hw + 1.2, H = 6.5;
        const a = pt(p, -w, -0.3), b = pt(o, -w, -0.3), c = pt(o, -w, H), d = pt(p, -w, H);
        q(TU, d, c, b, a);   // mur gauche (vers l'intérieur)
        const a2 = pt(p, w, -0.3), b2 = pt(o, w, -0.3), c2 = pt(o, w, H), d2 = pt(p, w, H);
        q(TU, a2, b2, c2, d2);
        q(TU, c, d, d2, c2);  // voûte
        if (Math.floor(p.s / 9) !== Math.floor(o.s / 9)) { const m = pt(p, 0, H - 0.08); LI.push(...boxTris(m[0], m[1], m[2], 0.5, 0.1, 2.2, Math.atan2(p.tx, p.tz))); }
      }
    }
    // portails du tunnel : tête de tunnel épaisse (elle cache le bord du trou découpé dans le relief)
    for (let i = Math.max(1, i0); i <= i1; i++) {
      const p = S[i], pr = S[i - 1];
      if ((p.tag === 'tun') !== (pr.tag === 'tun')) {
        const at = p.tag === 'tun' ? p : pr, out = p.tag === 'tun' ? -1 : 1, w = hw + 1.2, ang = Math.atan2(at.tx, at.tz), H = 6.5, D = 7, side = 8.5;
        const c = (l, y) => { const m = pt(at, l, 0); return [m[0] + at.tx * out * (D / 2 - 2), at.e + y, m[2] + at.tz * out * (D / 2 - 2)]; };
        for (const sg of [1, -1]) { const m = c(sg * (w + side / 2), 0); CO.push(...boxTris(m[0], at.e + 6.5, m[2], side, 17, D, ang)); }
        const m = c(0, 0); CO.push(...boxTris(m[0], at.e + H + 4.25, m[2], 2 * w + 0.2, 8.5, D, ang));
      }
    }
    const grp = new THREE.Group(), ms = this.mats;
    const mk = (pos, col, mat, shadow) => {
      if (!pos.length) return;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.castShadow = !!shadow; m.receiveShadow = true; grp.add(m);
    };
    mk(R.P, R.C, ms.road, false); mk(RL, null, ms.rail, false); mk(CO, null, ms.concrete, true); mk(TU, null, ms.tunnel, true); mk(LI, null, ms.light, false);
    const c = S[(i0 + i1) >> 1];
    grp.userData.c = { x: c.x, z: c.z }; grp.visible = false;
    this.scene.add(grp); this.pieces.push(grp);
  },
  /* visibilité par la distance (toutes les 0,4 s) */
  update(dt, G) {
    if (!this.built) { if (G.scene) this.build(G.scene); return; }
    if ((this.t -= dt) > 0) return; this.t = 0.4;
    const p = G.camera ? G.camera.position : G.focusPos(), R = Math.min(G.fluid ? 900 : 1400, (Streamer.lite + 0.6) * CHUNK), R2 = R * R;   // au-delà des secteurs détaillés, le relief grossier cacherait la route
    for (const g of this.pieces) { const c = g.userData.c, v = (c.x - p.x) ** 2 + (c.z - p.z) ** 2 < R2; if (g.visible !== v) g.visible = v; }
  },
};
/* boîte (triangles non indexés) centrée en (x, y, z), tournée de ang autour de y */
function boxTris(x, y, z, w, h, d, ang = 0) {
  const c = Math.cos(ang), s = Math.sin(ang), hx = w / 2, hy = h / 2, hz = d / 2, P = [];
  const v = (a, b, e) => [x + a * c + e * s, y + b, z - a * s + e * c];
  const F = [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]];
  for (const f of F) { const q = f.map(([a, b, e]) => v(a * hx, b * hy, e * hz)); P.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]); }
  return P;
}
