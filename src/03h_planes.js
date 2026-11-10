/* =====================================================================
   Module 03h (v39) : avions — modèles 3D générés par le code (créations originales)
   Fuselage lofté (sections réelles, nez, cône de queue relevé), ailes et empennages à profil
   d'aile épais (NACA), flèche, dièdre, saumons/winglets, nacelles de réacteurs (soufflante, cône),
   hélices, trains d'atterrissage, feux de navigation et anticollision. Dimensions réelles.
   Livrées de compagnies inventées peintes dans une texture (hublots, portes, nom, liseré).
   ===================================================================== */
const PLANE_TYPES = {
  // biréacteur moyen-courrier (≈ 38 m)
  jet: { L: 37.6, D: 3.95, span: 35.8, wingZ: 1.6, wingY: -1.25, root: 6.4, tip: 1.6, sweep: 0.46, dihed: 0.09, tRoot: 0.15, tTip: 0.1, winglet: 2.4,
    eng: [{ x: 5.75, z: 3.6, y: -2.35, r: 1.08, len: 4.4 }], stab: { span: 12.4, root: 3.6, tip: 1.3, sweep: 0.58, z: -15.2, y: 0.4 },
    fin: { h: 5.9, root: 6.0, tip: 2.0, sweep: 0.62, z: -13.4 }, gearH: 1.95, nose: 5.6, tail: 11.5, upsweep: 1.25, mass: 64000, thrust: 2 * 118000, wingArea: 122, vr: 72, seats: 180 },
  // gros-porteur long-courrier (≈ 57 m)
  wide: { L: 57, D: 5.75, span: 60, wingZ: 2.8, wingY: -1.9, root: 10.4, tip: 2.2, sweep: 0.55, dihed: 0.1, tRoot: 0.14, tTip: 0.095, winglet: 0, raked: 4.5,
    eng: [{ x: 9.8, z: 6.1, y: -3.45, r: 1.72, len: 6.6 }], stab: { span: 19, root: 5.4, tip: 1.9, sweep: 0.6, z: -23.5, y: 0.6 },
    fin: { h: 9.2, root: 9.4, tip: 3.1, sweep: 0.64, z: -20.5 }, gearH: 2.6, nose: 8.2, tail: 17.5, upsweep: 1.9, mass: 190000, thrust: 2 * 330000, wingArea: 360, vr: 80, seats: 290 },
  // turbopropulseur régional à aile haute (≈ 27 m)
  turbo: { L: 27.2, D: 2.85, span: 27, wingZ: 1.3, wingY: 1.25, high: true, root: 2.6, tip: 1.45, sweep: 0.02, dihed: 0.0, tRoot: 0.18, tTip: 0.13, winglet: 0,
    eng: [{ x: 4.1, z: 2.9, y: 0.75, r: 0.62, len: 5.4, prop: 1.95, blades: 6 }], stab: { span: 7.3, root: 1.9, tip: 1.1, sweep: 0.3, z: -11.6, y: 4.7, ttail: true },
    fin: { h: 4.6, root: 4.2, tip: 2.0, sweep: 0.6, z: -10.6 }, gearH: 1.15, nose: 3.8, tail: 8.2, upsweep: 0.95, mass: 21000, thrust: 2 * 36000, wingArea: 61, vr: 52, seats: 70 },
  // avion d'affaires (≈ 16 m), réacteurs à l'arrière
  biz: { L: 15.9, D: 1.95, span: 15.9, wingZ: 0.3, wingY: -0.6, root: 3.2, tip: 1.1, sweep: 0.5, dihed: 0.08, tRoot: 0.13, tTip: 0.1, winglet: 1.2,
    eng: [{ x: 1.65, z: -4.6, y: 0.55, r: 0.5, len: 3.0, aft: true }], stab: { span: 6.2, root: 1.8, tip: 0.8, sweep: 0.6, z: -7.6, y: 3.0, ttail: true },
    fin: { h: 2.9, root: 3.0, tip: 1.6, sweep: 0.72, z: -6.4 }, gearH: 0.8, nose: 3.3, tail: 4.6, upsweep: 0.35, mass: 14000, thrust: 2 * 30000, wingArea: 45, vr: 58, seats: 9 },
  // avion léger de tourisme à aile haute haubanée (≈ 8 m) — pilotable
  light: { L: 8.3, D: 1.15, span: 11, wingZ: 0.35, wingY: 0.82, high: true, strut: true, root: 1.62, tip: 1.12, sweep: 0.0, dihed: 0.03, tRoot: 0.13, tTip: 0.12, winglet: 0,
    eng: [{ x: 0, z: 3.55, y: 0.05, r: 0.36, len: 0.9, prop: 0.95, blades: 2, nose: true }], stab: { span: 3.45, root: 0.95, tip: 0.6, sweep: 0.15, z: -3.5, y: 0.08 },
    fin: { h: 1.45, root: 1.35, tip: 0.65, sweep: 0.7, z: -3.0 }, gearH: 0.55, nose: 1.6, tail: 3.8, upsweep: 0.25, fixedGear: true, mass: 1100, thrust: 3400, wingArea: 16.2, vr: 27, seats: 4 },
};
/* compagnies inventées : nom, couleurs (fuselage, ventre, liseré, dérive) */
const AIRLINES = [
  { name: 'AZURÉA', top: '#f4f5f7', belly: '#d9dde2', stripe: '#1c58b5', stripe2: '#36b0e6', fin: 0x1c58b5, eng: 0x1c58b5, text: '#1c3f8a' },
  { name: 'NORDALIS', top: '#f6f6f4', belly: '#2a2f3a', stripe: '#c8102e', stripe2: '#2a2f3a', fin: 0xc8102e, eng: 0xf2f2f2, text: '#2a2f3a' },
  { name: 'SOLÈNE', top: '#fbf8f1', belly: '#f1e9d6', stripe: '#f2a51c', stripe2: '#e4572e', fin: 0xe4572e, eng: 0xf2a51c, text: '#7a3416' },
  { name: 'ATLANTEA', top: '#ffffff', belly: '#ffffff', stripe: '#0f7a6c', stripe2: '#9bd3c5', fin: 0x0f7a6c, eng: 0xffffff, text: '#0f5a50' },
  { name: 'AÉROCLUB', top: '#fafafa', belly: '#fafafa', stripe: '#b3262e', stripe2: '#1d2e5c', fin: 0xfafafa, eng: 0xfafafa, text: '#1d2e5c' },
];

const PlaneLib = {
  _geo: new Map(), _tex: new Map(), _mat: null,
  mats() {
    if (this._mat) return this._mat;
    const s = (o) => std(o);
    this._mat = {
      grey: s({ color: 0xc4c9ce, roughness: 0.42, metalness: 0.25 }),
      wing: s({ color: 0xb6bcc3, roughness: 0.48, metalness: 0.3 }),
      metal: s({ color: 0xd6d8da, roughness: 0.22, metalness: 0.95 }),
      dark: s({ color: 0x17181a, roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide }),
      tire: s({ color: 0x1c1c1e, roughness: 0.9 }),
      gear: s({ color: 0xd0d2d4, roughness: 0.35, metalness: 0.7 }),
      fan: s({ color: 0x2a2c30, roughness: 0.35, metalness: 0.85 }),
      glass: s({ color: 0x0c1218, roughness: 0.05, metalness: 0.6, envMapIntensity: 1.5 }),
      prop: s({ color: 0x1e1f22, roughness: 0.5, metalness: 0.3 }),
      navR: new THREE.MeshBasicMaterial({ color: 0xff2a1a }), navG: new THREE.MeshBasicMaterial({ color: 0x1aff5a }),
      white: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      beacon: new THREE.MeshBasicMaterial({ color: 0xff1a0a, transparent: true, opacity: 1 }),
      strobe: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 }),
      disc: new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }),
    };
    return this._mat;
  },
  /* ---------- géométrie utilitaire ---------- */
  /* tube lofté : sections {z, cy, rx, rt, rb} (rayon latéral, rayon haut, rayon bas) ; u autour (0 = dessus), v le long */
  tube(st, seg, flat) {
    const pos = [], uv = [], idx = [], n = st.length, z0 = st[0].z, zl = st[n - 1].z - z0;
    for (let i = 0; i < n; i++) {
      const s = st[i];
      for (let k = 0; k <= seg; k++) {
        const a = k / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const ry = ca >= 0 ? s.rt : s.rb, sq = flat ? Math.sign(ca) * Math.pow(Math.abs(ca), flat) : ca;   // section un peu plus « carrée » (bateaux)
        pos.push(s.rx * sa, s.cy + ry * sq, s.z);
        uv.push((s.z - z0) / zl, k / seg);   // u le long (nez à 1), v autour (0 = dessus)
      }
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, b = a + 1, c = a + seg + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    // couture (u = 0/1) : normales moyennées
    const N = g.attributes.normal.array;
    for (let i = 0; i < n; i++) { const a = i * (seg + 1), b = a + seg; for (let c = 0; c < 3; c++) { const m = (N[a * 3 + c] + N[b * 3 + c]) / 2; N[a * 3 + c] = N[b * 3 + c] = m; } }
    return g;
  },
  /* surface portante : sections {p: [x,y,z] du bord d'attaque, c: corde, t: épaisseur relative}, épaisseur selon n ([0,1,0] ou [1,0,0]) */
  wing(sec, nrm, nC = 10, capEnd = true, capStart = false) {
    const pts = [];
    for (let i = 0; i <= nC; i++) { const x = (1 - Math.cos(i / nC * Math.PI)) / 2; pts.push(x); }
    const yt = (x, t) => 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x);
    const ring = (s) => {
      const r = [];
      for (let i = 0; i <= nC; i++) { const x = pts[i], h = yt(x, s.t) * s.c, cam = (s.cam || 0) * s.c * 4 * x * (1 - x); r.push([s.p[0] + nrm[0] * (cam + h), s.p[1] + nrm[1] * (cam + h), s.p[2] - x * s.c]); }
      for (let i = nC - 1; i >= 1; i--) { const x = pts[i], h = yt(x, s.t) * s.c, cam = (s.cam || 0) * s.c * 4 * x * (1 - x); r.push([s.p[0] + nrm[0] * (cam - h), s.p[1] + nrm[1] * (cam - h), s.p[2] - x * s.c]); }
      return r;
    };
    const R = sec.map(ring), m = R[0].length, pos = [], idx = [];
    for (const r of R) for (const p of r) pos.push(p[0], p[1], p[2]);
    for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < m; k++) { const a = i * m + k, b = i * m + (k + 1) % m, c = a + m, d = b + m; idx.push(a, b, c, b, d, c); }
    const P = (i) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    const fix = (from, want) => {   // orientation : les faces regardent vers l'extérieur (sinon on inverse l'ordre)
      const a = P(idx[from]), b2 = P(idx[from + 1]), c = P(idx[from + 2]), n = b2.sub(a).cross(c.sub(a));
      if (n.dot(want) < 0) for (let q = from; q < idx.length; q += 3) { const t = idx[q + 1]; idx[q + 1] = idx[q + 2]; idx[q + 2] = t; }
    };
    fix(0, new THREE.Vector3(nrm[0], nrm[1], nrm[2]));   // premier triangle : dessus du profil, près du bord d'attaque
    const cen = (i) => { const c = new THREE.Vector3(); for (let k = 0; k < m; k++) c.add(P(i * m + k)); return c.multiplyScalar(1 / m); };
    const cap = (i, out) => { const from = idx.length, base = i * m; for (let k = 1; k < m - 1; k++) idx.push(base, base + k + 1, base + k); fix(from, out); };
    if (capEnd) cap(R.length - 1, cen(R.length - 1).sub(cen(R.length - 2))); if (capStart) cap(0, cen(0).sub(cen(1)));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  },
  /* corps de révolution autour de z : profil [[z, r], ...] */
  lathe(prof, seg, x = 0, y = 0, open = false) {
    const pts = prof.slice().sort((a, b) => a[0] - b[0]).map(([z, r]) => new THREE.Vector2(Math.max(r, 0.0001), z));   // z croissant : faces vers l'extérieur
    const g = new THREE.LatheGeometry(pts, seg); g.rotateX(Math.PI / 2);   // axe y → axe z (z' = y du profil), faces vers l'extérieur
    g.computeVertexNormals(); g.translate(x, y, 0);
    return g;
  },
  wheel(r, w, x, y, z) { return cyl(r, r, w, 14, x, y, z, 0, 0, Math.PI / 2); },
  /* ---------- livrée ---------- */
  livery(type, al) {
    const key = type + '|' + al, c = this._tex.get(key); if (c) return c;
    const T = PLANE_TYPES[type], A = AIRLINES[al], big = type === 'jet' || type === 'wide';
    const W = big ? 2048 : 1024, H = big ? 256 : 128;
    const tex = canvasTex(W, H, (g) => {
      const L = T.L, mx = W / L;   // px par mètre le long
      const row = (u) => u * H;
      // fond : dessus, ventre (bas), transition
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, A.top); gr.addColorStop(0.36, A.top); gr.addColorStop(0.43, A.belly); gr.addColorStop(0.57, A.belly); gr.addColorStop(0.64, A.top); gr.addColorStop(1, A.top);
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      // salissures légères (réalisme : traces sous les ailes, reprises de peinture)
      for (let i = 0; i < 260; i++) { const x = Math.random() * W, y = Math.random() * H; g.fillStyle = `rgba(80,80,80,${Math.random() * 0.025})`; g.fillRect(x, y, 6 + Math.random() * 40, 1 + Math.random() * 3); }
      const vOf = (zm) => (zm + L / 2) / L * W;   // z (m, nez à +L/2) → x canvas
      // liseré sous les hublots, des deux côtés
      for (const side of [0, 1]) {
        const uW = side ? 0.79 : 0.21, s = side ? -1 : 1;
        g.fillStyle = A.stripe; g.fillRect(vOf(-L / 2 + T.tail * 0.5), row(uW + s * 0.045), vOf(L / 2 - T.nose * 0.7) - vOf(-L / 2 + T.tail * 0.5), H * 0.022);
        g.fillStyle = A.stripe2; g.fillRect(vOf(-L / 2 + T.tail * 0.3), row(uW + s * 0.07), vOf(L / 2 - T.nose) - vOf(-L / 2 + T.tail * 0.3), H * 0.012);
        // hublots
        if (type !== 'light') {
          const pitch = type === 'wide' ? 0.64 : type === 'biz' ? 0.95 : 0.53, ww = (type === 'biz' ? 0.32 : 0.24) * mx, hh = H * (type === 'biz' ? 0.05 : 0.036);
          for (let z = -L / 2 + T.tail * 0.75; z < L / 2 - T.nose * 0.95; z += pitch) {
            if (type !== 'biz' && Math.abs(z - (L / 2 - T.nose - 1.2)) < 1.1) continue;   // porte avant
            if (Math.abs(z - (T.wingZ - T.root * 0.5)) < 0.45 && big) continue;            // issues de secours au-dessus de l'aile
            if (Math.abs(z - (-L / 2 + T.tail + 1.0)) < 1.0 && type !== 'biz') continue;  // porte arrière
            const x = vOf(z) - ww / 2, y = row(uW) - hh / 2;
            g.fillStyle = '#1a1f26'; g.beginPath(); if (g.roundRect) g.roundRect(x, y, ww, hh, Math.min(ww, hh) * 0.45); else g.rect(x, y, ww, hh); g.fill();
            g.fillStyle = 'rgba(140,160,180,0.35)'; g.fillRect(x + ww * 0.15, y + hh * 0.15, ww * 0.3, hh * 0.25);
          }
          // portes (contours)
          g.strokeStyle = 'rgba(60,64,70,0.75)'; g.lineWidth = 1.5;
          const door = (z, w2, h2) => { const x = vOf(z) - w2 * mx / 2, y0 = row(uW) - H * 0.07; g.strokeRect(x, y0, w2 * mx, H * h2); };
          if (type !== 'biz') { door(L / 2 - T.nose - 1.2, 0.85, 0.15); door(-L / 2 + T.tail + 1.0, 0.85, 0.15); if (big) { door(T.wingZ - T.root * 0.5 - 0.05, 0.55, 0.1); } }
          else door(L / 2 - T.nose - 0.6, 0.8, 0.14);
        } else {
          // avion léger : grandes vitres de cabine
          g.fillStyle = '#141a20'; g.fillRect(vOf(L / 2 - T.nose - 1.9), row(uW) - H * 0.07, 1.6 * mx, H * 0.1);
        }
        // nom de la compagnie (lisible des deux côtés)
        const fs = big ? H * 0.075 : H * 0.11;
        const tc = makeCanvas(Math.ceil(W * 0.4), Math.ceil(fs * 1.6)), tg = tc.getContext('2d');
        tg.font = `bold ${fs}px "Helvetica Neue", Arial, sans-serif`; tg.fillStyle = A.text; tg.textBaseline = 'middle';
        try { tg.letterSpacing = (fs * 0.12) + 'px'; } catch (e) { }
        tg.fillText(A.name, 4, tc.height / 2);
        const tw = Math.min(tc.width, (tg.measureText ? tg.measureText(A.name).width : tc.width) + 10);
        const cx = vOf(type === 'light' ? -L / 2 + T.tail * 0.55 : 0.05 * L), cy = row(uW - s * 0.085);
        g.save(); g.translate(cx, cy);
        if (side === 0) g.scale(-1, 1); else g.scale(1, -1);
        g.drawImage(tc, -tw / 2, -tc.height / 2);
        g.restore();
        // immatriculation près de la queue
        g.save(); g.translate(vOf(-L / 2 + T.tail * 0.62), row(uW - s * 0.02)); if (side === 0) g.scale(-1, 1); else g.scale(1, -1);
        g.font = `bold ${fs * 0.55}px Arial, sans-serif`; g.fillStyle = '#30343a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('F-' + 'HXYZ'.split('').map((c2, i) => String.fromCharCode(65 + ((al * 7 + i * 5 + type.length) % 26))).join(''), 0, 0); g.restore();
      }
      // vitres du poste de pilotage (sur le nez)
      const zc = L / 2 - T.nose * (type === 'light' ? 1.1 : 0.62);
      g.fillStyle = '#0d1116';
      for (const side of [0, 1]) {
        const uC = side ? 0.86 : 0.14, sg = side ? -1 : 1;
        g.beginPath(); g.moveTo(vOf(zc - T.D * 0.32), row(uC)); g.lineTo(vOf(zc + T.D * 0.12), row(uC - sg * 0.05)); g.lineTo(vOf(zc + T.D * 0.2), row(uC + sg * 0.035)); g.lineTo(vOf(zc - T.D * 0.36), row(uC + sg * 0.05)); g.closePath(); g.fill();
      }
      g.beginPath(); g.moveTo(vOf(zc + T.D * 0.12), row(0.92)); g.lineTo(vOf(zc + T.D * 0.24), row(0.98)); g.lineTo(vOf(zc + T.D * 0.24), row(0.02) + H); g.lineTo(vOf(zc + T.D * 0.12), row(0.08) + H); g.fill();
      g.fillRect(vOf(zc + T.D * 0.12), 0, T.D * 0.12 * mx, row(0.08));
      // cône de nez (radôme) légèrement plus gris
      g.fillStyle = 'rgba(120,125,130,0.22)'; g.fillRect(vOf(L / 2 - 0.5), 0, W - vOf(L / 2 - 0.5), H);
    });
    tex.wrapS = THREE.ClampToEdgeWrapping; tex.wrapT = THREE.RepeatWrapping; tex.flipY = false; tex.needsUpdate = true;
    const mat = std({ map: tex, roughness: 0.32, metalness: 0.12, envMapIntensity: 0.9 });
    const out = { tex, mat, fin: std({ color: AIRLINES[al].fin, roughness: 0.32, metalness: 0.1 }), eng: std({ color: AIRLINES[al].eng, roughness: 0.3, metalness: 0.2, side: THREE.DoubleSide }) };
    this._tex.set(key, out); return out;
  },
  /* ---------- géométrie d'un type (partagée par tous les avions de ce type) ---------- */
  geo(type) {
    const c = this._geo.get(type); if (c) return c;
    const T = PLANE_TYPES[type], L = T.L, R = T.D / 2, hz = L / 2;
    const body = [], wing = [], grey = [], metal = [], dark = [], tire = [], gear = [], fan = [], glass = [], engPaint = [], fin = [], props = [], gearUp = [];
    // fuselage : nez arrondi (poste de pilotage), tronçon cylindrique, cône de queue relevé
    const st = [];
    const nN = 12, nT = 12;
    for (let i = 0; i <= nN; i++) {   // nez (z de hz à hz - nose)
      const t = i / nN, zz = hz - T.nose * (1 - t);
      const k = Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.1)));   // ogive (t = 1 : pointe)
      st.push({ z: zz, cy: -R * 0.2 * Math.pow(t, 1.5) * (type === 'light' ? 0.2 : 1), rx: R * k, rt: R * 1.03 * Math.min(1, k * (type === 'light' ? 0.92 : 1.05)), rb: R * 0.98 * k });
    }
    st.reverse();
    const mid0 = hz - T.nose, mid1 = -hz + T.tail;
    const body0 = [];
    for (let i = nT; i >= 1; i--) {   // cône de queue : le bas remonte (upsweep), le haut reste presque droit
      const t = i / nT, zz = -hz + T.tail * (1 - t);
      const k = 1 - Math.pow(t, 1.6) * 0.86;
      const up = T.upsweep * Math.pow(t, 1.3);
      body0.push({ z: zz, cy: up * 0.62, rx: R * k * (1 - 0.1 * t), rt: R * (1 - 0.42 * Math.pow(t, 1.4)), rb: R * k * (1 - 0.35 * t) });
    }
    const stations = [...body0, { z: mid1, cy: 0, rx: R, rt: R * 1.03, rb: R * 0.98 }, { z: (mid0 + mid1) / 2, cy: 0, rx: R, rt: R * 1.03, rb: R * 0.98 }, ...st];
    stations.sort((a, b) => a.z - b.z);
    // avion léger : fuselage plus fin à l'arrière, cabine plus haute
    if (type === 'light') for (const s of stations) { const t = (hz - s.z) / L; s.rt *= t < 0.45 ? 1.25 : 1; s.rx *= 0.95; }
    body.push(this.tube(stations, 28));
    // bouchon arrière (APU) et pointe du radôme
    metal.push(cyl(0.12 * R, 0.18 * R, 0.4, 10, 0, T.upsweep * 0.62, -hz - 0.1, Math.PI / 2, 0, 0));
    // carénage de voilure (ventre) pour les ailes basses
    if (!T.high) grey.push(sph(1, 16, 8, 0, -R * 0.62, T.wingZ - T.root * 0.45, R * 0.95, R * 0.42, T.root * 0.75));
    // ailes (deux côtés) : emplanture dans le fuselage, cassure, saumon
    const half = T.span / 2, yW = T.wingY;
    for (const sd of [1, -1]) {
      const secs = [];
      const n = 5;
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = (R * 0.3) + (half - R * 0.3) * t;
        const kink = T.high ? t : Math.min(1, t * 1.25);
        const c = T.root + (T.tip - T.root) * (T.high ? t : (t < 0.35 ? t / 0.35 * 0.35 : 0.35 + (t - 0.35) / 0.65 * 0.65)) - (T.high ? 0 : (t < 0.35 ? 0 : 0));
        const cc = T.high ? c : (t < 0.35 ? T.root - (T.root - (T.root * 0.6 + T.tip * 0.4)) * (t / 0.35) : (T.root * 0.6 + T.tip * 0.4) - ((T.root * 0.6 + T.tip * 0.4) - T.tip) * ((t - 0.35) / 0.65));
        const le = T.wingZ - (x - R * 0.3) * T.sweep;
        secs.push({ p: [sd * x, yW + (x - R * 0.3) * T.dihed, le], c: cc, t: T.tRoot + (T.tTip - T.tRoot) * t, cam: 0.02 });
        void kink;
      }
      const wg = this.wing(sd > 0 ? secs : secs, [0, 1, 0], 12, true, false);
      wing.push(wg);
      const tipS = secs[secs.length - 1];
      // winglet (vertical, vers le haut) ou bout d'aile incliné
      if (T.winglet) {
        const ws = [{ p: [tipS.p[0], tipS.p[1], tipS.p[2]], c: tipS.c * 0.95, t: 0.09 }, { p: [tipS.p[0] + sd * 0.25, tipS.p[1] + T.winglet, tipS.p[2] - T.winglet * 0.55], c: tipS.c * 0.42, t: 0.08 }];
        fin.push(this.wing(ws, [sd, 0, 0], 8, true, false));
      }
      if (T.raked) {
        const ws = [{ p: [tipS.p[0], tipS.p[1], tipS.p[2]], c: tipS.c, t: 0.09 }, { p: [tipS.p[0] + sd * T.raked, tipS.p[1] + 0.5, tipS.p[2] - T.raked * 0.9], c: tipS.c * 0.35, t: 0.08 }];
        wing.push(this.wing(ws, [0, 1, 0], 8, true, false));
      }
      // feux de navigation (rouge à gauche +x, vert à droite) et éclats blancs
      const nx = tipS.p[0] + sd * (T.raked || 0), ny = tipS.p[1], nz = tipS.p[2] - 0.1;
      // haubans de l'avion léger
      if (T.strut) { const ax = sd * R * 0.9, ay = -R * 0.55, bx2 = sd * half * 0.55, by = yW - 0.02; grey.push(cyl(0.04, 0.04, Math.hypot(bx2 - ax, by - ay), 6, (ax + bx2) / 2, (ay + by) / 2, T.wingZ - T.root * 0.45, 0, 0, Math.atan2(bx2 - ax, by - ay) * -1)); }
      // volets : rail de volets sous l'aile (jets)
      if (!T.high && type !== 'biz') for (const f of [0.28, 0.5, 0.72]) { const x = (R * 0.3) + (half - R * 0.3) * f, le = T.wingZ - (x - R * 0.3) * T.sweep, cc = T.root + (T.tip - T.root) * f; grey.push(bx(0.22, 0.32, cc * 0.42, sd * x, yW + (x - R * 0.3) * T.dihed - 0.22, le - cc * 0.82)); }
      // réacteurs / moteurs
      for (const E of T.eng) {
        const ex = sd * E.x, ey = E.y, ez = E.z;
        if (E.nose) {   // moteur dans le nez (avion léger) : capot, cône d'hélice
          engPaint.push(this.lathe([[hz + 0.05, 0.02], [hz, 0.18], [hz - 0.25, 0.32], [hz - 0.9, R * 0.9]], 16, 0, 0));
          metal.push(this.lathe([[hz + 0.42, 0.01], [hz + 0.35, 0.09], [hz + 0.12, 0.15], [hz + 0.05, 0.16]], 12, 0, 0));
          props.push({ x: 0, y: 0, z: hz + 0.15, r: E.prop, blades: E.blades });
          if (sd < 0) continue; else continue;
        }
        if (E.prop) {   // turbopropulseur sous l'aile haute
          const L2 = E.len;
          engPaint.push(this.lathe([[ez + 0.3, 0.05], [ez + 0.15, E.r * 0.75], [ez - 0.3, E.r], [ez - L2 * 0.7, E.r * 0.95], [ez - L2, E.r * 0.35]], 16, ex, ey));
          metal.push(this.lathe([[ez + 1.0, 0.02], [ez + 0.85, 0.2], [ez + 0.45, 0.42], [ez + 0.3, 0.45]], 14, ex, ey));
          props.push({ x: ex, y: ey, z: ez + 0.55, r: E.prop, blades: E.blades });
          continue;
        }
        const L2 = E.len, r0 = E.r;
        // nacelle : lèvre d'entrée polie, capot peint, tuyère, cône d'éjection
        engPaint.push(this.lathe([[ez, r0 * 0.93], [ez - 0.15, r0], [ez - L2 * 0.45, r0 * 1.02], [ez - L2 * 0.85, r0 * 0.82], [ez - L2, r0 * 0.66]], 28, ex, ey, true));
        metal.push(this.lathe([[ez + 0.04, r0 * 0.86], [ez + 0.02, r0 * 0.96], [ez - 0.12, r0 * 1.0]], 28, ex, ey, true));
        dark.push(this.lathe([[ez - 0.05, r0 * 0.86], [ez - 0.5, r0 * 0.84], [ez - L2 * 0.9, r0 * 0.7]], 24, ex, ey, true));   // intérieur
        fan.push(cyl(r0 * 0.84, r0 * 0.84, 0.08, 28, ex, ey, ez - 0.55, Math.PI / 2, 0, 0));
        metal.push(this.lathe([[ez - 0.3, 0.02], [ez - 0.42, r0 * 0.2], [ez - 0.6, r0 * 0.27]], 14, ex, ey));   // cône de soufflante
        metal.push(this.lathe([[ez - L2 + 0.05, r0 * 0.5], [ez - L2 - r0 * 0.9, r0 * 0.12], [ez - L2 - r0 * 1.1, 0.02]], 18, ex, ey));   // cône d'éjection
        if (!E.aft) {   // mât (pylône) jusqu'à l'aile
          const wingYAt = yW + (E.x - R * 0.3) * T.dihed;
          grey.push(bx(r0 * 0.28, Math.max(0.3, wingYAt - ey - r0 * 0.7), L2 * 0.9, ex, (ey + r0 * 0.7 + wingYAt) / 2, ez - L2 * 0.55));
        } else grey.push(bx(Math.abs(ex) - R * 0.7, r0 * 0.35, L2 * 0.5, sd * (R * 0.7 + (Math.abs(ex) - R * 0.7) / 2), ey, ez - L2 * 0.45));
      }
    }
    // empennage horizontal
    {
      const S = T.stab, F = T.fin, y0f = R * 0.55 + T.upsweep * 0.3;
      const yS = S.ttail ? y0f + F.h - 0.15 : S.y, zS = S.ttail ? F.z - F.h * F.sweep + 0.1 : S.z;   // empennage en T : posé au sommet de la dérive
      for (const sd of [1, -1]) {
        const secs = [{ p: [sd * (S.ttail ? 0.05 : R * 0.15), yS, zS], c: S.ttail ? F.tip * 1.05 : S.root, t: 0.11 }, { p: [sd * S.span / 2, yS + S.span * 0.04, zS - S.span / 2 * S.sweep], c: S.tip, t: 0.09 }];
        (S.ttail ? fin : grey).push(this.wing(secs, [0, 1, 0], 8, true, false));
      }
    }
    // dérive
    {
      const F = T.fin, y0 = R * 0.55 + T.upsweep * 0.3;
      fin.push(this.wing([{ p: [0, y0, F.z], c: F.root, t: 0.1 }, { p: [0, y0 + F.h, F.z - F.h * F.sweep], c: F.tip, t: 0.09 }], [1, 0, 0], 10, true, false));
      // dorsale (raccord dérive-fuselage)
      fin.push(this.wing([{ p: [0, y0 - 0.2, F.z + F.root * 0.45], c: F.root * 0.5, t: 0.12 }, { p: [0, y0 + 0.5, F.z], c: F.root * 0.4, t: 0.1 }], [1, 0, 0], 6, true, false));
    }
    // trains d'atterrissage (sortis), roues
    {
      const gh = T.gearH, yG = -R - gh + 0.05, big = type === 'jet' || type === 'wide';
      const wr = type === 'wide' ? 0.62 : type === 'jet' ? 0.56 : type === 'turbo' ? 0.42 : type === 'biz' ? 0.33 : 0.22;
      const nz = hz - T.nose * 0.85;
      const G = T.fixedGear ? gear : gearUp, TT = T.fixedGear ? tire : (this._tUp = []);
      // avant
      G.push(cyl(0.07 * (big ? 1.6 : 1), 0.07 * (big ? 1.6 : 1), gh, 8, 0, -R - gh / 2 + 0.25, nz));
      for (const s of [1, -1]) TT.push(this.wheel(wr * 0.75, wr * 0.5, s * wr * 0.45, yG + wr * 0.75, nz));
      // principaux
      const mx = type === 'wide' ? 5.6 : type === 'jet' ? 3.8 : type === 'turbo' ? 2.0 : type === 'biz' ? 1.4 : 1.25, mz = T.wingZ - T.root * 0.62;
      for (const s of [1, -1]) {
        const topY = T.high ? -R * 0.55 : yW - 0.1;
        G.push(cyl(0.11 * (big ? 1.8 : 1), 0.11 * (big ? 1.8 : 1), topY - yG, 8, s * mx, (topY + yG) / 2 + wr * 0.4, mz));
        if (type === 'wide') { for (const dz of [-0.75, 0.75]) for (const dx of [-0.42, 0.42]) TT.push(this.wheel(wr, wr * 0.55, s * mx + dx, yG + wr, mz + dz)); G.push(bx(0.3, 0.2, 2.4, s * mx, yG + wr, mz)); }
        else if (big || type === 'turbo') for (const dx of [-0.4, 0.4]) TT.push(this.wheel(wr, wr * 0.6, s * mx + dx * (type === 'turbo' ? 0.7 : 1), yG + wr, mz));
        else TT.push(this.wheel(wr, wr * 0.6, s * mx, yG + wr, mz));
        if (type === 'light') G.push(bx(0.06, 0.06, 0.6, s * mx * 0.55, yG + wr + 0.3, mz, 0, 0, s * 0.9));   // jambe en lame
        if (type === 'turbo') grey.push(sph(1, 12, 8, s * (R * 0.9), -R * 0.55, mz, 0.45, 0.5, 2.1));   // fuseaux de train latéraux
      }
      if (!T.fixedGear) this._tUp.forEach(g2 => gearUp.push(g2));
    }
    const out = { T, body: body, wing: mergeGeos(wing), grey: mergeGeos(grey), metal: mergeGeos(metal), dark: dark.length ? mergeGeos(dark) : null, fan: fan.length ? mergeGeos(fan) : null,
      engPaint: engPaint.length ? mergeGeos(engPaint) : null, fin: mergeGeos(fin), gear: gear.length ? mergeGeos(gear) : null, tire: tire.length ? mergeGeos(tire) : null, gearUp: gearUp.length ? mergeGeos(gearUp) : null, props,
      lights: this._lights(T, half, yW, R, hz), bodyGeo: mergeGeos(body) };
    this._tUp = null;
    this._geo.set(type, out); return out;
  },
  _lights(T, half, yW, R, hz) {
    const tipY = yW + (half - R * 0.3) * T.dihed, tipZ = T.wingZ - (half - R * 0.3) * T.sweep - (T.tip * 0.15);
    return {
      navR: [half + (T.raked || 0) + 0.05, tipY + (T.raked ? 0.5 : 0), tipZ - (T.raked ? T.raked * 0.9 : 0)],
      navG: [-(half + (T.raked || 0) + 0.05), tipY + (T.raked ? 0.5 : 0), tipZ - (T.raked ? T.raked * 0.9 : 0)],
      tail: [0, R * 0.55 + T.upsweep * 0.3 + T.fin.h * 0.1, -hz - 0.2],
      beaconT: [0, R * 1.04, T.wingZ - 1], beaconB: [0, -R * 1.0, T.wingZ + 1.5],
    };
  },
  /* modèle complet : groupe prêt à poser (origine au sol, au milieu de l'avion) ; anim : hélices, feux, train */
  make(type, al = 0, opts = {}) {
    const G = this.geo(type), Mt = this.mats(), Lv = this.livery(type, al), T = G.T;
    const grp = new THREE.Group(), body = new THREE.Group(); grp.add(body);
    const add = (geo, mat, shadow = true) => { if (!geo) return null; const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; body.add(m); return m; };
    // v39 : peu d'appels de dessin : fuselage (livrée), dérive, capots, puis tout le reste fusionné (couleurs par sommet)
    add(G.bodyGeo, Lv.mat); add(G.engPaint, Lv.eng); add(G.fin, Lv.fin);
    if (!G.rest) {
      const tint = (g, hex) => { if (!g) return null; const n = g.index ? g.toNonIndexed() : g.clone(), c = new THREE.Color(hex), A = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < A.length; i += 3) { A[i] = c.r; A[i + 1] = c.g; A[i + 2] = c.b; } n.setAttribute('color', new THREE.BufferAttribute(A, 3)); if (n.attributes.uv) n.deleteAttribute('uv'); return n; };
      G.rest = mergeGeos([tint(G.wing, 0xb6bcc3), tint(G.grey, 0xc4c9ce), tint(G.metal, 0xd6d8da), tint(G.dark, 0x17181a), tint(G.fan, 0x2a2c30), tint(G.gear, 0xd0d2d4), tint(G.tire, 0x1c1c1e)].filter(Boolean));
      G.restUp = G.gearUp ? tint(G.gearUp, 0x1c1c1e) : null;
    }
    add(G.rest, Mt.rest || (Mt.rest = std({ vertexColors: true, roughness: 0.4, metalness: 0.45, side: THREE.DoubleSide })));
    const gearUp = G.gearUp ? new THREE.Group() : null;
    if (gearUp) { const a = new THREE.Mesh(G.restUp, Mt.rest); a.castShadow = true; gearUp.add(a); body.add(gearUp); }
    // hélices : disque flou en rotation rapide + pales
    const props = [];
    for (const P of G.props) {
      const pg = new THREE.Group(); pg.position.set(P.x, P.y, P.z);
      const blades = []; for (let b = 0; b < P.blades; b++) { const a = b / P.blades * Math.PI * 2; blades.push(bx(0.16 * (P.r > 1.2 ? 1.6 : 1), P.r, 0.04, Math.sin(a) * P.r / 2, Math.cos(a) * P.r / 2, 0, 0, 0, -a)); }
      const bm = new THREE.Mesh(mergeGeos(blades), Mt.prop); bm.castShadow = true; pg.add(bm);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(P.r, 24), Mt.disc); disc.visible = false; pg.add(disc);
      body.add(pg); props.push({ g: pg, blades: bm, disc });
    }
    // feux
    const Lg = G.lights, s = T.L > 20 ? 0.16 : 0.07;
    if (!G.navGeo) {   // feux fixes (rouge, vert, blanc) en un maillage ; anticollision et éclats en deux autres
      const sp = (p, k, hex) => { const g = new THREE.SphereGeometry(s * k, 8, 6).toNonIndexed(); g.translate(p[0], p[1], p[2]); const c = new THREE.Color(hex), A = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < A.length; i += 3) { A[i] = c.r; A[i + 1] = c.g; A[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(A, 3)); g.deleteAttribute('uv'); return g; };
      G.navGeo = mergeGeos([sp(Lg.navR, 1, 0xff2a1a), sp(Lg.navG, 1, 0x1aff5a), sp(Lg.tail, 1, 0xffffff)]);
      G.beaconGeo = mergeGeos([sp(Lg.beaconT, 1.2, 0xff1a0a), sp(Lg.beaconB, 1.2, 0xff1a0a)]);
      G.strobeGeo = mergeGeos([sp([Lg.navR[0], Lg.navR[1] + 0.08, Lg.navR[2]], 1.4, 0xffffff), sp([Lg.navG[0], Lg.navG[1] + 0.08, Lg.navG[2]], 1.4, 0xffffff)]);
    }
    const LM = Mt.lights || (Mt.lights = new THREE.MeshBasicMaterial({ vertexColors: true }));
    body.add(new THREE.Mesh(G.navGeo, LM));
    const beacons = [new THREE.Mesh(G.beaconGeo, LM)], strobes = [new THREE.Mesh(G.strobeGeo, LM)]; body.add(beacons[0], strobes[0]); strobes[0].visible = false;
    const gh = T.gearH + T.D / 2;   // hauteur du centre du fuselage au-dessus du sol (train sorti)
    body.position.y = gh;
    const P = { group: grp, body, type, T, al, props, gearUp, beacons, strobes, gh, t: Math.random() * 5, engines: 0,
      /* animation : moteurs (0..1), train sorti (0..1), feux */
      tick(dt, night) {
        this.t += dt;
        for (const p of this.props) { p.g.rotation.z += dt * (6 + this.engines * 40); p.disc.visible = this.engines > 0.35; p.blades.visible = this.engines < 0.7; }
        const bOn = (this.t % 1.2) < 0.12 && this.engines > 0.02; for (const b of this.beacons) b.visible = bOn || this.engines > 0.02 && (this.t % 1.2) < 0.12;
        const sOn = this.strobeOn && ((this.t % 1.0) < 0.05 || ((this.t + 0.12) % 1.0) < 0.05); for (const m of this.strobes) m.visible = !!sOn;
        if (this.gearUp) this.gearUp.visible = (this.gear === undefined ? 1 : this.gear) > 0.5;
      } };
    return P;
  },
};
