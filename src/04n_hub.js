/* =====================================================================
   Module 04n (v39) : zone sud — construction (aéroport ; le port et l'industrie dans 04o / 04p)
   Plan déterministe calculé une fois (surfaces, marquages, feux, bâtiments, ouvrages),
   rangé par secteur de 240 m ; chaque secteur construit ce qui le concerne :
   revêtements découpés au secteur, marquages, feux instanciés, bâtiments au rendu des villes
   (façades texturées), grands ouvrages en géométrie à couleurs de sommets, collisions.
   ===================================================================== */
const HubB = {
  M: null, P: null, plans: [],
  /* ---------------- matériaux et textures ---------------- */
  init() {
    if (this.M) return this.M;
    const s = (o) => std(o);
    const conc = (m, joint, key, layer) => {   // béton en dalles (aire de trafic, quais) : joints, taches d'huile, traces de pneus
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHbW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vHbW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vHbW;
          float hbH(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
          float hbN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hbH(i), hbH(i + vec2(1.0, 0.0)), f.x), mix(hbH(i + vec2(0.0, 1.0)), hbH(i + vec2(1.0, 1.0)), f.x), f.y); }`)
          .replace('#include <map_fragment>', `#include <map_fragment>
          {
            vec2 q = vHbW.xz; float J = ${joint.toFixed(1)};
            vec2 cell = floor(q / J), f = fract(q / J);
            float jn = 1.0 - smoothstep(0.0, 0.012, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
            float sl = 0.94 + 0.1 * hbH(cell);   // chaque dalle un peu différente
            float big = hbN(q * 0.03), mid = hbN(q * 0.21 + 3.0);
            float oil = smoothstep(0.72, 0.9, hbN(q * 0.09 + 17.0)) * 0.35;
            diffuseColor.rgb *= sl * (0.9 + 0.12 * big + 0.05 * mid) * (1.0 - 0.45 * jn) * (1.0 - oil);
          }`);
        if (GndTex.enabled) gndDetail(sh, layer, 0.8, null);
      };
      m.customProgramCacheKey = () => key + (GndTex.enabled ? 'g' : ''); return m;
    };
    const asph = (m, key) => {   // enrobé de piste : nuances, dépôts de gomme au toucher, reprises
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHbW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vHbW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vHbW;
          float hbH(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
          float hbN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hbH(i), hbH(i + vec2(1.0, 0.0)), f.x), mix(hbH(i + vec2(0.0, 1.0)), hbH(i + vec2(1.0, 1.0)), f.x), f.y); }`)
          .replace('#include <map_fragment>', `#include <map_fragment>
          {
            vec2 q = vHbW.xz;
            float big = hbN(q * 0.012), mid = hbN(q * 0.08 + 5.0), fine = hbN(q * 0.7);
            diffuseColor.rgb *= 0.86 + 0.18 * big + 0.06 * mid + 0.04 * fine;
            // gomme des atterrissages : bandes sombres le long de l'axe, près des seuils
            float dz = abs(q.y - (${AIRP.rz.toFixed(1)}));
            float rub = (1.0 - smoothstep(4.0, 14.0, dz)) * (smoothstep(${(AIRP.rx1 - 1100).toFixed(1)}, ${(AIRP.rx1 - 750).toFixed(1)}, q.x) * (1.0 - smoothstep(${(AIRP.rx1 - 260).toFixed(1)}, ${(AIRP.rx1 - 120).toFixed(1)}, q.x)) + smoothstep(${(AIRP.rx0 + 120).toFixed(1)}, ${(AIRP.rx0 + 260).toFixed(1)}, q.x) * (1.0 - smoothstep(${(AIRP.rx0 + 750).toFixed(1)}, ${(AIRP.rx0 + 1100).toFixed(1)}, q.x)));
            rub *= step(abs(q.x - ${((AIRP.rx0 + AIRP.rx1) / 2).toFixed(1)}), ${((AIRP.rx1 - AIRP.rx0) / 2).toFixed(1)}) * (0.6 + 0.4 * hbN(vec2(q.x * 0.05, q.y * 0.6)));
            diffuseColor.rgb *= 1.0 - 0.55 * rub;
          }`);
        if (GndTex.enabled) gndDetail(sh, 'asphalte', 0.75, null);
      };
      m.customProgramCacheKey = () => key + (GndTex.enabled ? 'g' : ''); return m;
    };
    // atlas de chiffres et de lettres pour les marquages au sol (blanc puis jaune)
    const atlas = canvasTex(1024, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h); const ch = '0123456789LRAB'.split('');
      for (let row = 0; row < 2; row++) for (let k = 0; k < ch.length; k++) {
        g.fillStyle = row ? '#e8b923' : '#f1f1ec'; g.font = 'bold 118px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.save(); g.translate((k + 0.5) * w / 14, (row + 0.5) * h / 2 + 4); g.scale(0.82, 1.06); g.fillText(ch[k], 0, 0); g.restore();
      }
    });
    atlas.wrapS = atlas.wrapT = THREE.ClampToEdgeWrapping;
    // grillage (losanges) en transparence
    const chain = canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(170,175,178,0.95)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); g.strokeRect(0, 0, w, h); });
    // panneaux de circulation (jaune sur noir / noir sur jaune) et enseignes
    const signs = canvasTex(1024, 512, (g, w, h) => {
      const cell = (i, txt, bg, fg) => { const cx = (i % 8) * 128, cy = Math.floor(i / 8) * 64; g.fillStyle = bg; g.fillRect(cx, cy, 128, 64); g.fillStyle = fg; g.font = 'bold 40px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, cx + 64, cy + 34); g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(cx + 4, cy + 4, 120, 56); };
      const T = ['A', 'A1', 'A2', 'A3', 'A4', 'A5', '09-27', '27-09', 'B', 'C', 'P1', 'P2', 'GA', 'FRET', 'MRO', 'FUEL'];
      T.forEach((t, i) => cell(i, t, i < 8 ? '#141414' : '#e8b923', i < 8 ? '#e8b923' : '#141414'));
      T.forEach((t, i) => cell(16 + i, t, '#b3171b', '#ffffff'));
      // grandes enseignes (lignes 4..7)
      g.fillStyle = '#ffffff'; g.fillRect(0, 256, 1024, 64); g.fillStyle = '#16314f'; g.font = 'bold 44px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('AÉROPORT INTERNATIONAL D’ASPHALTE', 512, 290);
      g.fillStyle = '#16314f'; g.fillRect(0, 320, 512, 64); g.fillStyle = '#ffffff'; g.font = 'bold 38px Arial, sans-serif'; g.fillText('DÉPARTS  ✈', 256, 354);
      g.fillStyle = '#16314f'; g.fillRect(512, 320, 512, 64); g.fillStyle = '#ffffff'; g.fillText('ARRIVÉES  ✈', 768, 354);
      g.fillStyle = '#ffffff'; g.fillRect(0, 384, 1024, 64); g.fillStyle = '#0f4b6e'; g.font = 'bold 44px Arial, sans-serif'; g.fillText('PORT D’ASPHALTE — GARE MARITIME', 512, 418);
      g.fillStyle = '#e8e8e2'; g.fillRect(0, 448, 1024, 64); g.fillStyle = '#9b2320'; g.font = 'bold 42px Arial, sans-serif'; g.fillText('HÔTEL DE L’AÉROPORT  ★★★', 512, 482);
    });
    signs.wrapS = signs.wrapT = THREE.ClampToEdgeWrapping;
    const M = this.M = {
      rwy: asph(s({ color: 0x2a2a29, roughness: 0.9 }), 'hubRwy'),
      shoulder: asph(s({ color: 0x3a3936, roughness: 0.92 }), 'hubShd'),
      apron: conc(s({ color: 0x55534e, roughness: 0.88 }), 5.0, 'hubApr', 'dalles'),
      quay: conc(s({ color: 0x4d4b47, roughness: 0.9 }), 6.0, 'hubQuay', 'dalles'),
      road: roadShader(s({ color: 0x2c2d2e, roughness: 0.9 }), 'hubRoad'),
      park: conc(s({ color: 0x323334, roughness: 0.9 }), 12.0, 'hubPark', 'asphalte'),
      markW: s({ color: 0xc4c4c0, roughness: 0.65, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      markY: s({ color: 0xbd7507, roughness: 0.65, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      markR: s({ color: 0x610705, roughness: 0.65, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      markB: s({ color: 0x1b1b1b, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      atlas: s({ map: atlas, transparent: true, alphaTest: 0.35, roughness: 0.65, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, depthWrite: false }),
      paint: s({ vertexColors: true, roughness: 0.62, metalness: 0.15 }),
      metal: s({ vertexColors: true, roughness: 0.38, metalness: 0.6 }),
      glass: s({ color: 0x223442, roughness: 0.06, metalness: 0.65, envMapIntensity: 1.5, emissive: 0xffd9a0, emissiveIntensity: 0 }),
      glassBlue: s({ color: 0x3b5a70, roughness: 0.05, metalness: 0.5, envMapIntensity: 1.3, transparent: true, opacity: 0.55 }),
      alu: s({ color: 0xc2c6ca, roughness: 0.32, metalness: 0.85 }),
      roofM: texPlanar(s({ color: 0x9a9ea2, roughness: 0.5, metalness: 0.45 }), 'bac_acier'),
      steelW: texPlanar(s({ color: 0xa9acad, roughness: 0.55, metalness: 0.3 }), 'bac_acier'),
      concW: texPlanar(s({ color: 0x8e8b84, roughness: 0.85 }), 'beton'),
      chain: s({ map: chain, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6 }),
      signs: s({ map: signs, roughness: 0.5, emissive: 0xffffff, emissiveMap: signs, emissiveIntensity: 0.3 }),
      litW: new THREE.MeshBasicMaterial({ color: 0xfff4dc }), litG: new THREE.MeshBasicMaterial({ color: 0x2aff6a }), litR: new THREE.MeshBasicMaterial({ color: 0xff2a1e }),
      litB: new THREE.MeshBasicMaterial({ color: 0x3a6dff }), litY: new THREE.MeshBasicMaterial({ color: 0xffc23a }), litO: new THREE.MeshBasicMaterial({ color: 0xff3a1a }),
      flood: s({ color: 0xdcdcd6, emissive: 0xfff1d0, emissiveIntensity: 0, roughness: 0.4 }),
      tank: s({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e9e9e5'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, y, w, 2); } for (let i = 0; i < 70; i++) { const x = Math.random() * w; g.fillStyle = `rgba(120,95,70,${0.03 + Math.random() * 0.07})`; g.fillRect(x, Math.random() * h * 0.3 + h * 0.6, 2 + Math.random() * 3, 20 + Math.random() * 60); } for (let x = 0; x < w; x += 43) { g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(x, 0, 1, h); } }), roughness: 0.5, metalness: 0.25 }),
    };
    M.atlasUV = (k, yellow) => { const u0 = k / 14, u1 = (k + 1) / 14, v1 = yellow ? 0.5 : 1, v0 = yellow ? 0 : 0.5; return [u0 + 0.008, v0 + 0.02, u1 - 0.008, v1 - 0.02]; };
    // géométries instanciées
    const G = this.G = {
      fix: cyl(0.16, 0.2, 0.32, 8, 0, 0.16, 0),                       // feu encastré/surélevé de balisage
      fixHi: mergeGeos([cyl(0.05, 0.05, 0.5, 6, 0, 0.25, 0), cyl(0.13, 0.13, 0.18, 8, 0, 0.58, 0)]),
      cone: mergeGeos([cyl(0.02, 0.17, 0.62, 10, 0, 0.33, 0), bx(0.4, 0.03, 0.4, 0, 0.015, 0)]),
      bollard: mergeGeos([cyl(0.2, 0.26, 0.55, 10, 0, 0.27, 0), cyl(0.3, 0.3, 0.1, 10, 0, 0.58, 0)]),
      fender: cyl(0.55, 0.55, 3.2, 12, 0, 0, 0),
      post: bx(0.08, 2.6, 0.08, 0, 1.3, 0),
      mastPole: cyl(0.22, 0.35, 32, 8, 0, 16, 0),
      mastHead: bx(4.2, 1.2, 0.5, 0, 32.4, 0),
      rock: GeoLib.rock,
      lampPole: cyl(0.09, 0.12, 10, 8, 0, 5, 0), lampArm: bx(0.12, 0.12, 2.2, 0, 10, 0.9), lampHead: bx(0.5, 0.15, 0.9, 0, 9.95, 1.9),
    };
    return M;
  },
  /* ---------------- plan (une fois) ---------------- */
  plan() {
    if (this.P) return this.P;
    this.init();
    const P = this.P = { buckets: new Map() };
    const key = (cx, cz) => cx + ',' + cz;
    const bucket = (cx, cz) => { const k = key(cx, cz); let b = P.buckets.get(k); if (!b) P.buckets.set(k, b = { surf: [], marks: [], quads: [], lights: [], objs: [], blds: [], inst: [] }); return b; };
    const at = (x, z) => bucket(Math.floor(x / CHUNK), Math.floor(z / CHUNK));
    const span = (x0, z0, x1, z1, f) => { for (let cx = Math.floor(x0 / CHUNK); cx <= Math.floor((x1 - 1e-6) / CHUNK); cx++) for (let cz = Math.floor(z0 / CHUNK); cz <= Math.floor((z1 - 1e-6) / CHUNK); cz++) f(bucket(cx, cz)); };
    // API pour les modules de plan
    const A = this.api = {
      surf: (x0, z0, x1, z1, mat, y = HUB_Y + 0.03, uvS = 8) => span(x0, z0, x1, z1, b => b.surf.push({ x0, z0, x1, z1, mat, y, uvS })),
      mark: (x0, z0, x1, z1, mat, y = HUB_Y + 0.05) => span(x0, z0, x1, z1, b => b.marks.push({ x0, z0, x1, z1, mat, y })),
      /* quadrilatère tourné (marquage, chiffre) : centre, largeur (x local), longueur (z local), angle, matériau, uv */
      quad: (cx, cz, w, l, ry, mat, uv, y = HUB_Y + 0.055) => at(cx, cz).quads.push({ cx, cz, w, l, ry, mat, uv, y }),
      light: (x, z, type, y = HUB_Y) => at(x, z).lights.push([x, y, z, type]),
      inst: (x, z, geo, mat, s, ry = 0, y = HUB_Y, col = 0xffffff, opts) => at(x, z).inst.push({ x, y, z, geo, mat, s, ry, col, opts }),
      obj: (x, z, f, far = false) => at(x, z).objs.push({ x, z, f, far }),
      bld: (b) => { b.base = b.base !== undefined ? b.base : HUB_Y; b.id = b.id || ('hub' + Math.round(b.x) + '_' + Math.round(b.z)); at(b.x, b.z).blds.push(b); return b; },
      /* ligne de marquage d'un point à un autre (découpée en segments) */
      line: (x0, z0, x1, z1, wd, mat, dash = 0, gap = 0) => {
        const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L;
        const step = dash > 0 ? dash + gap : Math.min(40, L); let s = 0;
        while (s < L - 0.01) { const len = dash > 0 ? Math.min(dash, L - s) : Math.min(step, L - s); const c = s + len / 2; A.quad(x0 + ux * c, z0 + uz * c, wd, len + (dash > 0 ? 0 : 0.02), ry, mat); s += dash > 0 ? step : len; }
      },
    };
    for (const f of this.plans) f.call(this, A);
    return P;
  },
  /* ---------------- construction d'un secteur ---------------- */
  *build(ch, x0, z0, lod, CB, trees) {
    if (!Hub.near(x0 + CHUNK / 2, z0 + CHUNK / 2, CHUNK)) return;
    const P = this.plan(), b = P.buckets.get(ch.cx + ',' + ch.cz); if (!b) return;
    const HM = this.M, G = this.G, full = lod === 0, x1 = x0 + CHUNK, z1 = z0 + CHUNK;
    const bag = new Map(), add = (mat, geo) => { if (!geo) return; let L = bag.get(mat); if (!L) bag.set(mat, L = []); L.push(geo); };
    const W = new RuralWriter(), WM = new RuralWriter();   // peint (mat), métal (brillant)
    const ctx = { ch, lod, full, W, WM, add, CB, M: HM, G, trees, col: (a, b2, c, d, y0, y1, t, ex) => full ? CB.col(ch, a, b2, c, d, y0, y1, t, ex) : null, inst: [], hub: this };
    // revêtements découpés au secteur (coordonnées de texture dans le monde) : triangles (A,C,B) et (A,D,C), normale +y
    const rects = new Map();
    const pushRect = (s) => {
      const a = Math.max(s.x0, x0), c = Math.min(s.x1, x1), e = Math.max(s.z0, z0), f = Math.min(s.z1, z1); if (c - a < 0.01 || f - e < 0.01) return;
      let L = rects.get(s.mat); if (!L) rects.set(s.mat, L = []);
      L.push(a, s.y, e, c, s.y, f, c, s.y, e, a, s.y, e, a, s.y, f, c, s.y, f);
    };
    for (const s of b.surf) pushRect(s);
    for (const s of b.marks) if (full || (s.x1 - s.x0) * (s.z1 - s.z0) > 300) pushRect(s);
    for (const [mat, L] of rects) {
      const g = new THREE.BufferGeometry(), n = L.length / 3, N = new Float32Array(n * 3), U = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { N[i * 3 + 1] = 1; U[i * 2] = L[i * 3] / 8; U[i * 2 + 1] = L[i * 3 + 2] / 8; }
      g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.computeBoundingSphere();
      CB._mesh(ch, g, mat, false, true);
    }
    yield 'hub1';
    // marquages tournés et chiffres
    if (full) {
      const qs = new Map();
      for (const q of b.quads) {
        let L = qs.get(q.mat); if (!L) qs.set(q.mat, L = { P: [], U: [] });
        const co = Math.cos(q.ry), si = Math.sin(q.ry), hw = q.w / 2, hl = q.l / 2;
        const V = (u, v) => [q.cx + u * co + v * si, q.y, q.cz - u * si + v * co];
        const a = V(-hw, -hl), b2 = V(hw, -hl), c = V(hw, hl), d = V(-hw, hl), uv = q.uv || [0, 0, 1, 1];
        // (A,C,B) et (A,D,C) : normale +y ; u0 (gauche du glyphe) du côté +x local, v1 (haut) vers +z local
        L.P.push(...a, ...c, ...b2, ...a, ...d, ...c);
        L.U.push(uv[2], uv[1], uv[0], uv[3], uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
      }
      for (const [mat, L] of qs) {
        const g = new THREE.BufferGeometry(), n = L.P.length / 3, N = new Float32Array(n * 3); for (let i = 0; i < n; i++) N[i * 3 + 1] = 1;
        g.setAttribute('position', new THREE.Float32BufferAttribute(L.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(L.U, 2)); g.computeBoundingSphere();
        CB._mesh(ch, g, mat, false, true);
      }
      yield 'hub2';
      // feux de balisage (instanciés par type)
      const LT = new Map();
      for (const l of b.lights) { let L = LT.get(l[3]); if (!L) LT.set(l[3], L = []); L.push(l); }
      for (const [t, L] of LT) {
        const mat = t === 'W' ? HM.litW : t === 'G' ? HM.litG : t === 'R' ? HM.litR : t === 'B' ? HM.litB : t === 'Y' ? HM.litY : HM.litO;
        const geo = t === 'B' ? G.fixHi : G.fix;
        CB._inst(ch, geo, mat, L.map(l => [l[0], l[1], l[2], 1, 1, 1, 0]), { cy: HUB_Y, r: 200 });
      }
    }
    // objets instanciés posés par le plan
    { const IM = new Map(); for (const o of b.inst) { if (!full && !(o.opts && o.opts.far)) continue; const om = o.mat === 'rock' ? M.rock : o.mat; const k = o.geo.uuid + '|' + om.uuid; let L = IM.get(k); if (!L) IM.set(k, L = { geo: o.geo, mat: om, list: [], sh: !(o.opts && o.opts.noShadow), col: o.opts && o.opts.col }); L.list.push([o.x, o.y, o.z, o.s[0], o.s[1], o.s[2], o.ry, o.col]); if (full && o.opts && o.opts.colBox) { const c = o.opts.colBox; CB.col(ch, o.x - c[0], o.z - c[1], o.x + c[0], o.z + c[1], o.y, o.y + c[2], c[3] || 'pole'); } }
      for (const [, L] of IM) CB._inst(ch, L.geo, L.mat, L.list, { shadow: L.sh, cy: HUB_Y + 5, r: 260 }); }
    yield 'hub3';
    // ouvrages et objets décrits par une fonction (terminal, tour, hangars, grues, réservoirs…)
    for (const o of b.objs) { if (!full && !o.far) continue; o.f(ctx); yield 'hubo'; }
    // bâtiments au rendu des villes (façades texturées, détails d'architecture, collisions)
    if (b.blds.length) {
      const byStyle = new Map();
      for (const bd of b.blds) { let L = byStyle.get(bd.style); if (!L) byStyle.set(bd.style, L = []); L.push(bd); }
      const roofs = [];
      for (const [st, L] of byStyle) {
        const m = makeInstanced(GeoLib.unitBox, M_BLD(st), L.length, L[0].x, 20, L[0].z, 400);
        const sh = new Float32Array(L.length), va = new Float32Array(L.length * 2);
        L.forEach((bd, k) => { setInst(m, k, bd.x, bd.base - 0.5, bd.z, bd.w, bd.h + 0.65, bd.d); m.setColorAt(k, _col.setHex(bd.col)); const F = Arch.facade(bd); sh[k] = bd.shop || 0; va[k * 2] = F.pack; va[k * 2 + 1] = F.seed; if (bd.roof === 'gable') roofs.push([bd.x, bd.base + bd.h + 0.15, bd.z, bd.w + 0.8, Math.min(bd.w, bd.d) * 0.3, bd.d + 0.8, 0, bd.roofCol || 0x4a4d52]); ctx.col(bd.x - bd.w / 2, bd.z - bd.d / 2, bd.x + bd.w / 2, bd.z + bd.d / 2, bd.base - 2, bd.base + bd.h, 'bld', { b: bd }); });
        m.geometry.setAttribute('aShop', new THREE.InstancedBufferAttribute(sh, 1)); m.geometry.setAttribute('aVar', new THREE.InstancedBufferAttribute(va, 2));
        m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; fitInstanced(m); m.castShadow = true; m.receiveShadow = true; ch.group.add(m);
      }
      if (roofs.length) CB._inst(ch, GeoLib.gable, M.roofInst, roofs, { shadow: true });
      if (full) { const FW = new RuralWriter(); for (const bd of b.blds) Arch.building(FW, null, bd, Game.q || null, []); const fg = FW.build(); if (fg) CB._mesh(ch, fg, M.arch, true); for (const bd of b.blds) if (bd.acc) CB.addDoor(ch, bd, bd.base); CB.flushDoors(ch); }
    }
    yield 'hub4';
    for (const [mat, L] of bag) { const g = mergeGeos(L); CB._mesh(ch, g, mat, mat !== HM.glass && mat !== HM.chain && mat !== HM.glassBlue, true); }
    const g1 = W.build(); if (g1) CB._mesh(ch, g1, HM.paint, true);
    const g2 = WM.build(); if (g2) CB._mesh(ch, g2, HM.metal, true);
    for (const it of ctx.inst) CB._inst(ch, it.geo, it.mat, it.list, it.opts || { shadow: true });
  },
  /* chaque image : antennes radar en rotation */
  update(dt) {
    const t = Env.time;
    for (const [, ch] of Streamer.chunks) if (ch.hubSpin && ch.group.visible) for (const o of ch.hubSpin) {
      if (o.userData.hubFlame) { const f = 0.85 + 0.18 * Math.sin(t * 9.1 + o.position.x) + 0.1 * Math.sin(t * 23.7); o.scale.set(1 + 0.08 * Math.sin(t * 13), f, 1 + 0.08 * Math.cos(t * 11)); o.rotation.y += dt * 2; }
      else o.rotation.y += dt * (o.userData.hubSpin || 1);
    }
  },
  /* éclairage selon l'heure (appelé par Game.updateEnv) */
  env(night) {
    if (!this.M) return;
    const M = this.M, k = 0.25 + night * 2.6;
    M.litW.color.setRGB(k, k * 0.95, k * 0.82); M.litG.color.setRGB(0.05, k, 0.25 * k); M.litR.color.setRGB(k, 0.06, 0.04); M.litB.color.setRGB(0.12 * k, 0.25 * k, k); M.litY.color.setRGB(k, 0.72 * k, 0.15 * k);
    const fl = (Env.time % 1.6) < 0.5; M.litO.color.setRGB(fl ? 0.4 + night * 2.2 : 0.08, 0.03, 0.02);
    M.glass.emissiveIntensity = night * 0.35; M.flood.emissiveIntensity = night * 3.0; M.signs.emissiveIntensity = 0.3 + night * 1.2;
  },
};
function M_BLD(st) { return M.bld[st]; }
/* boîte peinte (couleur hexadécimale) dans un RuralWriter, tournée autour de la verticale */
function hbox(W, cx, y0, cz, w, h, d, ry, hex, k = 1) { W.obox(cx, y0, cz, w, h, d, ry, archCol(hex, k)); }
