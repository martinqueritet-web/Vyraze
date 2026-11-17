/* =====================================================================
   Module 04d : architecture — les bâtiments ne sont plus de simples boîtes
   - grille de façade partagée avec le shader (variante + graine par bâtiment)
   - détails en relief près du joueur : soubassement, bandeaux, corniche,
     acrotère, édicules et réservoirs de toit, balcons alignés sur les
     fenêtres, auvents d'entrée, cheminées, porches et portes de garage
   - tours à gradins (retraits successifs + couronnement)
   Tout est écrit directement dans des tableaux (pas d'objets intermédiaires)
   puis fusionné en UN maillage par secteur ; balcons instanciés.
   ===================================================================== */
const FACADE_P = [[1.6, 3.6], [3.2, 3.5], [3.0, 3.0], [3.4, 3.0], [7.0, 6.0]]; // largeur de travée, hauteur d'étage (comme le shader)
const Arch = {
  /* variante (0..3) et graine (0..1) d'un bâtiment, déterministes */
  facade(b) {
    if (b.matOf && b._fm === undefined) { const F0 = this.facade(b.matOf); b._fv = b.matOf._fv; b._fs = b.matOf._fs; b._fm = F0.mat; }   // v31 : annexes (aile, garage) habillées comme la maison
    if (b._fv === undefined) { b._fv = Math.floor(hash2(Math.round(b.x * 3), Math.round(b.z * 3), 77) * 4); b._fs = hash2(Math.round(b.x * 3), Math.round(b.z * 3), 78) * 0.999; }
    const P = FACADE_P[b.style] || FACADE_P[1];
    if (b._fm === undefined) b._fm = bldMatFor(b);
    return { v: b._fv, mat: b._fm, pack: b._fv + 8 * b._fm, seed: b._fs, cellW: P[0] * (0.85 + 0.35 * b._fs), floorH: P[1] };
  },
  /* gradins des tours : liste de boîtes empilées (base, hauteur, retrait) */
  tiers(b) {
    if (b.yLift) return b._tiers || (b._tiers = [{ y0: b.yLift, h: b.h - b.yLift, ins: 0 }]);   // v31 : étage de villa posé sur le rez-de-chaussée
    if (b.style > 1 || b.h < 62 || b.parkade) return null;
    if (b._tiers !== undefined) return b._tiers;
    const F = this.facade(b), fh = F.floorH, r = hash2(Math.round(b.x), Math.round(b.z), 91), r2 = hash2(Math.round(b.x), Math.round(b.z), 94);
    let T;
    if (r < 0.25) T = [{ y0: 0, h: b.h, ins: 0 }];
    else {
      const n1 = Math.floor(b.h * (0.55 + r * 0.25) / fh), y1 = n1 * fh;
      const ins1 = Math.min(b.w, b.d) * (0.1 + r * 0.08);
      T = [{ y0: 0, h: y1, ins: 0 }, { y0: y1, h: b.h - y1, ins: ins1 }];
      if (r > 0.55 && b.h - y1 > 24) { const y2 = y1 + Math.floor((b.h - y1) * 0.6 / fh) * fh; T[1].h = y2 - y1; T.push({ y0: y2, h: b.h - y2, ins: ins1 * 1.9 }); }
    }
    // v34 : angles rentrants (plan en croix) sur une tour sur trois : deux volumes croisés, le second un peu plus bas
    const mn = Math.min(b.w, b.d);
    if (r2 < 0.38 && mn > 20) {
      const c = mn * (0.1 + 0.05 * r2 / 0.38), out = [];
      for (const t of T) { const iw = Math.min(b.w, b.d) - 2 * t.ins; if (iw - 2 * c < 8) { out.push(t); continue; } out.push({ y0: t.y0, h: t.h, ins: t.ins, ix: t.ins, iz: t.ins + c }, { y0: t.y0, h: t.h - 0.45, ins: t.ins, ix: t.ins + c, iz: t.ins, sub: true }); }
      T = out;
    }
    return (b._tiers = T.length === 1 && !T[0].ix && !T[0].iz ? null : T);
  },
  /* v34 : couronnement des tours (déterministe) : 0 lanterne en lames, 1 flèche, 2 héliport, 3 local technique et mât */
  crown(b) {
    if (b._crown !== undefined) return b._crown;
    if (b.parkade || b.style > 1 || b.h < 60) return (b._crown = null);
    const T = this.tiers(b), top = T ? T.filter(t => !t.sub).reduce((m, t) => (t.y0 + t.h > m.y0 + m.h ? t : m)) : { y0: 0, h: b.h, ins: 0 };
    const r = hash2(Math.round(b.x * 2), Math.round(b.z * 2), 97), type = r < 0.3 ? 0 : r < 0.5 ? 1 : r < 0.7 ? 2 : 3;
    const iw = b.w - 2 * (top.ix !== undefined ? top.ix : top.ins), id = b.d - 2 * (top.iz !== undefined ? top.iz : top.ins);
    const h = type === 0 ? 7.5 : type === 1 ? 26 + r * 30 : type === 2 ? 2.2 : 12;
    return (b._crown = { type, top: top.y0 + top.h, h, iw, id, t: top, r });
  },
};

/* ---------------- écriture rapide de boîtes colorées ---------------- */
class BoxWriter {
  constructor() { this.P = []; this.N = []; this.C = []; }
  /* boîte axée (min/max), couleur linéaire [r,g,b] ; sans face inférieure */
  box(x0, y0, z0, x1, y1, z1, c, noBottom = true) {
    const P = this.P, N = this.N, C = this.C;
    const Q = this.Q || (this.Q = []);
    const quad = (a, b2, c2, d, n) => { Q.push(P.length); for (const v of [a, b2, c2, a, c2, d]) { P.push(v[0], v[1], v[2]); N.push(n[0], n[1], n[2]); C.push(c[0], c[1], c[2]); } };
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);                 // dessus
    if (!noBottom) quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);                 // +z
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);                // -z
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);                 // +x
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);                // -x
  }
  /* cadre de 4 côtés autour d'un rectangle (acrotère, bandeau, corniche) */
  ring(x0, z0, x1, z1, y0, y1, out, th, c) {
    const a = x0 - out, b = z0 - out, e = x1 + out, f = z1 + out;
    this.box(a, y0, b, e, y1, b + th, c); this.box(a, y0, f - th, e, y1, f, c);
    this.box(a, y0, b + th, a + th, y1, f - th, c); this.box(e - th, y0, b + th, e, y1, f - th, c);
  }
  /* anti-scintillement : deux faces coplanaires, orientées pareil et qui se recouvrent (bandeau posé sur un mur,
     lame de rideau métallique, barreau de garde-corps…) se battent dans le tampon de profondeur. La plus petite
     des deux est avancée de quelques millimètres vers l'extérieur. */
  dezfight() {
    // Faces coplanaires qui se recouvrent (même axe, même sens, écart < 4 mm) : la plus petite avance de 1 cm vers l'extérieur.
    // Regroupement par plan dans une table (clés numériques), comparaisons seulement dans un plan et son voisin,
    // puis contrôle des seules faces déplacées : quelques millisecondes même pour un secteur de 30 000 quads.
    this._dz = true;
    const P = this.P, N = this.N, Qs = this.Q; if (!Qs || !Qs.length) return;
    const n = Qs.length, AX = new Int8Array(n), SG = new Int8Array(n), U0 = new Float32Array(n), U1 = new Float32Array(n), W0 = new Float32Array(n), W1 = new Float32Array(n), AR = new Float32Array(n), C = new Float64Array(n);
    const G = new Map(), keyOf = (q) => (AX[q] * 3 + SG[q] + 1) * 4e6 + Math.round(C[q] * 200) + 2e6;
    for (let q = 0; q < n; q++) {
      const o = Qs[q], nx = N[o], ny = N[o + 1], nz = N[o + 2];
      const ax = Math.abs(nx) > 0.9 ? 0 : Math.abs(ny) > 0.9 ? 1 : Math.abs(nz) > 0.9 ? 2 : -1; AX[q] = ax; if (ax < 0) continue;
      SG[q] = (ax === 0 ? nx : ax === 1 ? ny : nz) > 0 ? 1 : -1; const u = (ax + 1) % 3, w = (ax + 2) % 3;
      let u0 = 1e9, u1 = -1e9, w0 = 1e9, w1 = -1e9;
      for (let k = 0; k < 6; k++) { const a = P[o + k * 3 + u], b = P[o + k * 3 + w]; if (a < u0) u0 = a; if (a > u1) u1 = a; if (b < w0) w0 = b; if (b > w1) w1 = b; }
      U0[q] = u0; U1[q] = u1; W0[q] = w0; W1[q] = w1; AR[q] = (u1 - u0) * (w1 - w0); C[q] = P[o + ax];
      const k = keyOf(q); let L = G.get(k); if (!L) G.set(k, L = []); L.push(q);
    }
    const ovl = (a, b) => Math.abs(C[a] - C[b]) <= 0.004 && Math.min(U1[a], U1[b]) - Math.max(U0[a], U0[b]) > 0.002 && Math.min(W1[a], W1[b]) - Math.max(W0[a], W0[b]) > 0.002;
    const moved = new Uint8Array(n), todo = [];
    const lift = (a, b) => {   // b est la face la plus récente : à surface égale, c'est elle qui avance
      const t = AR[b] < AR[a] || (AR[b] === AR[a] && b > a) ? b : a, o = Qs[t], d = SG[t] * 0.01;
      for (let k = 0; k < 6; k++) P[o + k * 3 + AX[t]] += d;
      const k0 = keyOf(t); C[t] += d; moved[t]++; todo.push(t);
      const L = G.get(k0); if (L) { const i = L.indexOf(t); if (i >= 0) L.splice(i, 1); }
      const k1 = keyOf(t); let L1 = G.get(k1); if (!L1) G.set(k1, L1 = []); L1.push(t);
      return t;
    };
    const scan = (L) => {   // paires dans une liste : balayage selon u pour les grandes listes
      if (L.length < 2) return;
      if (L.length <= 24) { for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (!moved[a] && !moved[b] && ovl(a, b)) lift(a, b); } return; }
      const S = L.slice().sort((a, b) => U0[a] - U0[b]), act = [];
      for (const x of S) {
        let w = 0; for (let r = 0; r < act.length; r++) if (U1[act[r]] > U0[x] + 0.002) act[w++] = act[r]; act.length = w;
        if (!moved[x]) for (const a of act) if (!moved[a] && ovl(a, x)) { if (lift(a, x) === x) break; }
        act.push(x);
      }
    };
    for (const k of [...G.keys()]) { const L = G.get(k), L2 = G.get(k + 1); scan(L2 && L2.length ? L.concat(L2) : L); }
    // faces déplacées : on vérifie seulement leur nouveau plan (deux tours au plus)
    for (let pass = 0; pass < 2 && todo.length; pass++) {
      const T = todo.splice(0); moved.fill(0);
      for (const t of T) { if (moved[t]) continue; const k = keyOf(t); for (let dk = -1; dk <= 1; dk++) { const L = G.get(k + dk); if (!L) continue; for (const f of L) if (f !== t && !moved[f] && ovl(f, t)) { lift(f, t); break; } if (moved[t]) break; } }
    }
  }
  /* toit à deux pans (prisme) */
  build() {
    if (!this.P.length && !(this.tex && this.tex.P.length)) return null;
    if (!this._dz) this.dezfight();
    const g = new THREE.BufferGeometry();
    const T = this.tex && this.tex.P.length ? this.tex : null;   // v31 : pignons texturés fusionnés dans le même maillage (aucun appel de dessin en plus)
    const cat = (a, b) => { if (!b) return a; const o = new Float32Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
    g.setAttribute('position', new THREE.Float32BufferAttribute(T ? cat(this.P, T.P) : this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(T ? cat(this.N, T.N) : this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(T ? cat(this.C, T.C) : this.C, 3));
    if (T) { const nv = this.P.length / 3; g.setAttribute('aTUV', new THREE.Float32BufferAttribute(cat(new Float32Array(nv * 2), T.UV), 2)); g.setAttribute('aLay', new THREE.Float32BufferAttribute(cat(new Float32Array(nv), T.L), 1)); }
    g.computeBoundingSphere();
    return g;
  }
}
/* v31 : triangles texturés comme les façades (pignons maçonnés) : uv en mètres et couche de matériau par sommet */
class TexWriter {
  constructor() { this.P = []; this.N = []; this.C = []; this.UV = []; this.L = []; }
  tri(a, b, c, ua, ub, uc, n, lay, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    if ((uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
    for (const [v, t] of [[a, ua], [b, ub], [c, uc]]) { this.P.push(v[0], v[1], v[2]); this.N.push(n[0], n[1], n[2]); this.C.push(col[0], col[1], col[2]); this.UV.push(t[0], t[1]); this.L.push(lay + 1); }
  }
  build() {
    if (!this.P.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('aTUV', new THREE.Float32BufferAttribute(this.UV, 2)); g.setAttribute('aLay', new THREE.Float32BufferAttribute(this.L, 1));
    g.computeBoundingSphere(); return g;
  }
}
function texWallMat(m0) {
  const m = m0 || std({ vertexColors: true, roughness: 0.85, metalness: 0.0 });
  m.onBeforeCompile = (sh) => {
    if (!BldTex.enabled) return;
    sh.uniforms.uBldA = BldTex.U.uBldA; sh.uniforms.uBldN = BldTex.U.uBldN; sh.uniforms.uMatP = BldTex.U.uMatP;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aTUV; attribute float aLay; varying vec2 vTUV; varying float vLay; varying vec3 vTN; varying vec3 vTW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvTUV = aTUV; vLay = aLay; vTN = normalize(mat3(modelMatrix) * objectNormal); vTW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTUV; varying float vLay; varying vec3 vTN; varying vec3 vTW;' + BldTex.glsl() + '\nfloat w61h(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); } float w61n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(w61h(i), w61h(i + vec2(1.0, 0.0)), f.x), mix(w61h(i + vec2(0.0, 1.0)), w61h(i + vec2(1.0, 1.0)), f.x), f.y); }\nvec3 tTN = vec3(0.0, 0.0, 1.0); float tR = 0.85; float tK = 0.0;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        #ifdef BLD_TEX
        if (vLay > 0.5) { float lay = floor(vLay + 0.5) - 1.0; vec4 mp = uMatP[int(lay)]; vec2 uv = vTUV / mp.x;
          vec4 ta = texture(uBldA, vec3(uv, lay)), tn = texture(uBldN, vec3(uv, lay));
          diffuseColor.rgb = mix(ta.rgb, diffuseColor.rgb * ta.rgb / max(mp.z, 0.05), mp.y) * mix(1.0, tn.a, 0.85);
          vec2 nxy = tn.rg * 2.0 - 1.0; tTN = vec3(nxy, sqrt(max(0.0, 1.0 - dot(nxy, nxy)))); tR = tn.b; tK = 1.0 - smoothstep(150.0, 450.0, length(vTW - cameraPosition)); }
        // v61 : patine des murs (coulures verticales, taches larges, pied de mur sali) : plus aucun mur uni « neuf »
        { vec3 wn0 = normalize(vTN);
          if (abs(wn0.y) < 0.6) {
            float wu = dot(vTW.xz, vec2(-wn0.z, wn0.x)), wv = vTW.y;
            float st = w61n(vec2(wu * 1.7, wv * 0.09)) * 0.65 + w61n(vec2(wu * 5.3, wv * 0.22)) * 0.35;
            float bl = w61n(vec2(wu, wv) * 0.21 + 7.3);
            float fine = w61n(vec2(wu, wv) * 2.6 + 3.1);
            float wl = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
            float kk = (0.35 + 0.65 * smoothstep(0.25, 0.8, wl)) * (1.0 - smoothstep(260.0, 520.0, length(vTW - cameraPosition)));
            float g = 0.20 * smoothstep(0.5, 0.92, st) + 0.13 * (bl - 0.45) + 0.05 * (fine - 0.5);
            diffuseColor.rgb *= 1.0 - g * kk;
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.93, 0.90, 0.82), clamp(g * 2.2, 0.0, 1.0) * kk);
          } }
        #endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        #ifdef BLD_TEX
        roughnessFactor = mix(roughnessFactor, tR, tK);
        #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef BLD_TEX
        if (tK > 0.001 && vLay > 0.5) { vec3 n0 = normalize(vTN); vec3 T = abs(n0.x) > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0); vec3 Nw = normalize(T * tTN.x + vec3(0.0, 1.0, 0.0) * tTN.y + n0 * tTN.z); normal = normalize(mix(normal, normalize((viewMatrix * vec4(Nw, 0.0)).xyz), tK)); }
        #endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #ifdef BLD_TEX
        if (vLay > 0.5) { reflectedLight.indirectSpecular *= 0.3; reflectedLight.directSpecular *= 0.4; }
        #endif`);
  };
  m.customProgramCacheKey = () => 'texwall61' + (BldTex.enabled ? 't' : '');
  return m;
}
/* balcon : refusé s'il chevauche un balcon déjà posé (immeubles mitoyens décalés → dalles qui se battent) */
function balPush(bal, e) {
  const [x, y, z, w, , , ry] = e, fx = Math.sin(ry), fz = Math.cos(ry), lx = Math.abs(fz) * w / 2 + Math.abs(fx) * 0.92 / 2, lz = Math.abs(fx) * w / 2 + Math.abs(fz) * 0.92 / 2, cx = x + fx * 0.46, cz = z + fz * 0.46;
  for (let i = Math.max(0, bal.length - 400); i < bal.length; i++) {
    const o = bal[i]; if (Math.abs(o[1] - y) > 1.2) continue;
    const ofx = Math.sin(o[6]), ofz = Math.cos(o[6]), olx = Math.abs(ofz) * o[3] / 2 + Math.abs(ofx) * 0.46, olz = Math.abs(ofx) * o[3] / 2 + Math.abs(ofz) * 0.46, ocx = o[0] + ofx * 0.46, ocz = o[2] + ofz * 0.46;
    if (Math.abs(ocx - cx) < olx + lx - 0.02 && Math.abs(ocz - cz) < olz + lz - 0.02) return;
  }
  bal.push(e);
}
const _ac = new THREE.Color();
const archCol = (hex, k) => { _ac.setHex(hex); return [_ac.r * k, _ac.g * k, _ac.b * k]; };

Object.assign(Arch, {
  initGeo() {
    if (this.ready) return; this.ready = true;
    M.arch = texWallMat(std({ vertexColors: true, roughness: 0.82, metalness: 0.0 }));   // v31 : sommets avec couche de matériau (pignons) texturés, les autres inchangés
    M.archStone = texPlanar(std({ vertexColors: true, roughness: 0.9, metalness: 0.0 }), 'moellons');
    M.archTex = M.arch;
    M.avLight = new THREE.MeshBasicMaterial({ color: 0xff2010, fog: false }); GeoLib.avBulb = new THREE.SphereGeometry(0.45, 8, 6);   // v34 : feux d'obstacle
    { // v31 : toit mansardé (base 1 × 1, hauteur 1) : brisis raide jusqu'à 0.78, terrasson en pente douce
      const v = [], q = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d), k = 0.05, t = 0.2, y1 = 0.78;
      const lo = [[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5]], mi = lo.map(p => [p[0] * (1 - 2 * k), y1, p[2] * (1 - 2 * k)]), hi = lo.map(p => [p[0] * (1 - 2 * t), 1, p[2] * (1 - 2 * t)]);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; q(lo[j], lo[i], mi[i], mi[j]); q(mi[j], mi[i], hi[i], hi[j]); }
      q(hi[3], hi[2], hi[1], hi[0]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
      const p = g.attributes.position, n = g.attributes.normal;   // normales vers l'extérieur
      for (let i = 0; i < p.count; i += 3) { const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 - 0.3, cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
        if (cx * n.getX(i) + cy * n.getY(i) + cz * n.getZ(i) < 0) { for (let m = 0; m < 3; m++) n.setXYZ(i + m, -n.getX(i + m), -n.getY(i + m), -n.getZ(i + m)); const x1 = p.getX(i + 1), yy = p.getY(i + 1), z1 = p.getZ(i + 1); p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, x1, yy, z1); } }
      GeoLib.mansard = g; }
    { const g = GeoLib.gable, P = g.attributes.position.array.slice(0, 36), N = g.attributes.normal.array.slice(0, 36), go = new THREE.BufferGeometry(); go.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); go.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); GeoLib.gableOpen = go; }   // v31 : toit sans pignons (pignons maçonnés à part)
    M.archGlass = std({ color: 0x9fb7c4, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.45, depthWrite: false });
    // balcon : dalle + garde-corps (barreaudage simplifié en plaques) ; largeur 1, profondeur 0.9
    const conc = archCol(0xd8d4cc, 1), rail = archCol(0x2a2c30, 1);
    // version éloignée : garde-corps en plaques pleines (peu de triangles)
    let W = new BoxWriter();
    W.box(-0.5, -0.16, 0, 0.5, 0, 0.9, conc, false);
    W.box(-0.5, 0, 0.86, 0.5, 1.0, 0.9, rail); W.box(-0.5, 0, 0, -0.47, 1.0, 0.9, rail); W.box(0.47, 0, 0, 0.5, 1.0, 0.9, rail);
    W.box(-0.5, 0.96, 0, 0.5, 1.02, 0.92, rail);
    GeoLib.balcony = W.build();
    // version proche : garde-corps ajouré (main courante, lisse basse, barreaux) ; affichée seulement autour du joueur
    W = new BoxWriter();
    W.box(-0.5, -0.16, 0, 0.5, 0, 0.9, conc, false);
    W.box(-0.5, 0.94, 0.86, 0.5, 1.0, 0.92, rail); W.box(-0.5, 0.94, 0, -0.46, 1.0, 0.86, rail); W.box(0.46, 0.94, 0, 0.5, 1.0, 0.86, rail);
    W.box(-0.5, 0.02, 0.87, 0.5, 0.08, 0.91, rail); W.box(-0.5, 0.02, 0, -0.47, 0.08, 0.87, rail); W.box(0.47, 0.02, 0, 0.5, 0.08, 0.87, rail);
    for (let k = 0; k < 7; k++) { const x = -0.42 + k * 0.14; W.box(x - 0.009, 0.08, 0.88, x + 0.009, 0.94, 0.9, rail); }
    for (const sx of [-0.485, 0.485]) for (let k = 1; k < 5; k++) { const z = k * 0.18; W.box(sx - 0.009, 0.08, z - 0.009, sx + 0.009, 0.94, z + 0.009, rail); }
    GeoLib.balconyHi = W.build();
  },
  /* appuis de fenêtres en relief, alignés sur les fenêtres du shader (mêmes travées, mêmes étages).
     Une instance par fenêtre ; seulement près du joueur et sur les bâtiments de hauteur moyenne. */
  sills(b, out, q) {
    if (!out || b.modern || b.blind || b.parkade || b.style === 0 || b.style === 4 || b.h > 40 || (q && q.archLite) || Arch.tiers(b)) return;
    const F = this.facade(b), fv = F.v, bs = F.seed;
    let mx, my0, skip0 = b.style !== 3;
    if (b.style === 3) { mx = 0.26 + 0.1 * bs; my0 = 0.30; }
    else if (b.style === 2) { if (fv === 1 || fv === 3) return; mx = fv === 2 ? 0.3 : 0.24; my0 = fv === 2 ? 0.3 : 0.30; }
    else { if (fv === 1 || fv === 2) return; mx = fv === 3 ? 0.26 : 0.18; my0 = fv === 3 ? 0.24 : 0.22; }
    const fh = F.floorH, y0 = (b.base !== undefined ? b.base + 0.15 : CURB), nRow = Math.floor((b.h - 1.75) / fh + 0.001);
    const col = b.style === 3 ? 0xe2dccf : 0xd2ccc0;
    for (let f = 0; f < 4; f++) {
      const along = f >= 2, wallW = along ? b.w : b.d, ncol = Math.max(1, Math.floor(wallW / F.cellW)), cw = wallW / ncol;
      const ww = (1 - 2 * mx) * cw; if (ww < 0.5) continue;
      const nx = [1, -1, 0, 0][f], nz = [0, 0, 1, -1][f];
      const fx = b.x + nx * b.w / 2, fz = b.z + nz * b.d / 2, u0 = along ? b.x - b.w / 2 : b.z - b.d / 2;
      for (let r = skip0 ? 1 : 0; r < nRow; r++) {
        const y = y0 + (r + my0) * fh - 0.075;
        if (y + 0.1 > (b.base !== undefined ? b.base : 0) + b.h - 1.2) break;
        for (let k = 0; k < ncol; k++) {
          const uc = u0 + (k + 0.5) * cw;
          out.push(along ? [uc, y, fz + nz * 0.07, ww + 0.16, 0.075, 0.17, 0, col] : [fx + nx * 0.07, y, uc, 0.17, 0.075, ww + 0.16, 0, col]);
          // climatiseurs muraux sous certaines fenêtres, jardinières fleuries sur d'autres (côté rue surtout)
          const hh = hash2(Math.round(uc * 3 + f * 101), Math.round(y * 7), 177);
          if (r >= 1 && hh < 0.055) {
            const ay = y - 0.64, o = 0.02 + 0.15, gx = along ? uc + (hh < 0.027 ? -0.2 : 0.2) * ww : fx + nx * o, gz = along ? fz + nz * o : uc + (hh < 0.027 ? -0.2 : 0.2) * ww;
            out.push(along ? [gx, ay, gz, 0.78, 0.52, 0.3, 0, 0xd9d9d4] : [gx, ay, gz, 0.3, 0.52, 0.78, 0, 0xd9d9d4]);
            out.push(along ? [gx + 0.12, ay + 0.03, gz + nz * 0.16, 0.42, 0.42, 0.04, 0, 0x55585c] : [gx + nx * 0.16, ay + 0.03, gz + 0.12, 0.04, 0.42, 0.42, 0, 0x55585c]);
          } else if (hh > 0.9 && (b.style === 3 || b.style === 2) && ww > 0.7) {
            const py = y + 0.075, o = 0.07 + 0.11, pw = Math.min(ww * 0.8, 1.3), fl = [0xc8343c, 0xe85a8a, 0xf0c040, 0xe8e0f0][Math.floor(hh * 400) % 4];
            out.push(along ? [uc, py, fz + nz * o, pw, 0.2, 0.2, 0, 0x7a4a2c] : [fx + nx * o, py, uc, 0.2, 0.2, pw, 0, 0x7a4a2c]);
            out.push(along ? [uc, py + 0.17, fz + nz * o, pw - 0.06, 0.14, 0.16, 0, 0x3f6a2e] : [fx + nx * o, py + 0.17, uc, 0.16, 0.14, pw - 0.06, 0, 0x3f6a2e]);
            for (const e of [-0.3, 0, 0.3]) out.push(along ? [uc + e * pw, py + 0.26, fz + nz * o, 0.14, 0.09, 0.12, 0, fl] : [fx + nx * o, py + 0.26, uc + e * pw, 0.12, 0.09, 0.14, 0, fl]);
          }
        }
      }
    }
  },
  /* détails d'un bâtiment (appelé pour les secteurs détaillés) */
  building(W, bal, b, q, sills) {
    if (b.parkade || (b.kit && typeof KitBld !== 'undefined' && KitBld.enabled)) return;   // v43 : immeubles en vraies pièces de façade (module 04r) ; v62 : sans façades réelles (iPad), détails habituels
    this.sills(b, sills, q);
    const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2, base = b.base !== undefined ? b.base : CURB;
    const F = this.facade(b), wall = b.col, dark = archCol(wall, 0.62), light = archCol(wall, 1.08), mid = archCol(wall, 0.85);
    const lowDetail = q && q.archLite;
    if (b.style === 3) { this.house(W, b, base, x0, x1, z0, z1, mid, dark); return; }
    if (b.roof === 'gable') { W.ring(x0, z0, x1, z1, base - 0.05, base + 0.45, 0.05, 0.25, dark); return; }
    if (b.style === 4) { this.industrial(W, b, base, x0, x1, z0, z1, F, mid, dark, light); return; }
    const T = Arch.tiers(b) || [{ y0: 0, h: b.h, ins: 0 }];
    // soubassement (pierre sombre) : 0,6 m débordant de 6 cm
    if (b.style !== 4) W.ring(x0, z0, x1, z1, base - 0.05, base + 0.55, 0.06, 0.3, archCol(0x6e6a64, 1));
    // v31 : immeubles anciens — toit mansardé en zinc/ardoise avec lucarnes, corniche moulurée, balcons filants en fer forgé
    b._mans = this.isMansard(b, F, T); if (b._mans) this.mansard(W, bal, b, base, x0, x1, z0, z1, F, lowDetail);
    for (let k = 0; k < T.length; k++) {
      if (b._mans) break;
      const t = T[k], tix = t.ix !== undefined ? t.ix : t.ins, tiz = t.iz !== undefined ? t.iz : t.ins, a = x0 + tix, c = x1 - tix, bz = z0 + tiz, d = z1 - tiz, top = base + t.y0 + t.h;
      const lastK = T.reduce((m, q, i) => (!q.sub && q.y0 + q.h >= T[m].y0 + T[m].h ? i : m), 0), isTop = k === lastK;
      // acrotère (parapet) avec couvertine
      W.ring(a, bz, c, d, top - 0.05, top + 0.85, 0, 0.28, mid);
      W.ring(a, bz, c, d, top + 0.85, top + 0.95, 0.04, 0.36, light);
      if (lowDetail) continue;
      // corniche des immeubles classiques / bandeaux d'étage
      const classic = (b.style === 2 && F.v <= 1) || (b.style === 1 && F.v === 3);
      if (classic) {
        W.ring(a, bz, c, d, top - 1.0, top - 0.6, 0.32, 0.5, light);
        const fh = F.floorH; const nF = Math.floor((t.h - 1.2) / fh);
        for (let f = 1; f < nF; f++) if (f === 1 || f % 3 === 0) { const y = base + t.y0 + 0.15 + f * fh; W.ring(a, bz, c, d, y - 0.08, y + 0.06, 0.07, 0.2, light); }
      } else if (b.style === 1 && F.v === 1) {
        // bandeaux horizontaux continus (fenêtres en bande)
        const fh = F.floorH; const nF = Math.floor((t.h - 1.2) / fh);
        for (let f = 1; f < nF; f++) { const y = base + t.y0 + 0.15 + f * fh; W.ring(a, bz, c, d, y - 0.12, y + 0.18, 0.05, 0.12, mid); }
      }
      // édicule d'ascenseur / escalier et équipements sur le dernier toit
      if (isTop && t.h > 10 && (c - a) > 9 && (d - bz) > 9 && !this.crown(b)) {
        const r = hash2(Math.round(b.x), Math.round(b.z), 93), ex = lerp(a + 3, c - 6, r), ez = lerp(bz + 3, d - 6, 1 - r);
        W.box(ex, top, ez, ex + 3, top + 3.2, ez + 3.4, archCol(0xb8b4ac, 1));
        if (b.style === 2 && r > 0.4) { W.box(ex + 4.2, top, ez, ex + 6.4, top + 2.4, ez + 2.2, archCol(0x8a8f94, 1)); W.box(ex + 4.0, top + 2.4, ez - 0.2, ex + 6.6, top + 2.6, ez + 2.4, archCol(0x5a5f64, 1)); }
      }
      // v29 : toit encombré — groupes froids, antennes, paraboles, gaines (selon le bâtiment)
      if (isTop && !lowDetail && (c - a) > 8 && (d - bz) > 8 && (!this.crown(b) || this.crown(b).type === 3)) {
        const rr = (q2) => hash2(Math.round(b.x * 3) + q2 * 17, Math.round(b.z * 3), 301 + q2);
        const nAC = 1 + Math.floor(rr(1) * 4), grey = archCol(0xc9cbcc, 1), dk = archCol(0x55595d, 1);
        for (let q2 = 0; q2 < nAC; q2++) { const ax = lerp(a + 1.5, c - 2.8, rr(10 + q2)), az = lerp(bz + 1.5, d - 2.4, rr(20 + q2)); W.box(ax, top, az, ax + 1.3, top + 0.95, az + 0.85, grey); W.box(ax + 0.15, top + 0.95, az + 0.1, ax + 1.15, top + 1.0, az + 0.75, dk); }
        if (rr(2) < 0.7) { const mx2 = lerp(a + 1, c - 1, rr(3)), mz2 = lerp(bz + 1, d - 1, rr(4)), mh = 2.5 + rr(5) * 4; W.box(mx2 - 0.04, top, mz2 - 0.04, mx2 + 0.04, top + mh, mz2 + 0.04, dk); for (let q2 = 1; q2 <= 3; q2++) W.box(mx2 - 0.5 + q2 * 0.05, top + mh * (0.5 + q2 * 0.14), mz2 - 0.02, mx2 + 0.5 - q2 * 0.05, top + mh * (0.5 + q2 * 0.14) + 0.03, mz2 + 0.02, dk); }
        if (rr(6) < 0.55) { const px2 = lerp(a + 1.2, c - 1.2, rr(7)), pz2 = lerp(bz + 1.2, d - 1.2, rr(8)); W.box(px2 - 0.05, top, pz2 - 0.05, px2 + 0.05, top + 0.9, pz2 + 0.05, dk); W.box(px2 - 0.45, top + 0.7, pz2 - 0.06, px2 + 0.45, top + 1.5, pz2 + 0.06, archCol(0xe4e4e0, 1)); }
        if (rr(9) < 0.5) { const gx = lerp(a + 2, c - 6, rr(11)), gz = lerp(bz + 2, d - 2, rr(12)); W.box(gx, top + 0.3, gz, gx + 5, top + 0.75, gz + 0.45, archCol(0x9ea2a6, 1)); W.box(gx, top, gz + 0.1, gx + 0.1, top + 0.3, gz + 0.35, dk); W.box(gx + 4.9, top, gz + 0.1, gx + 5, top + 0.3, gz + 0.35, dk); }
      }
    }
    if ((b.style === 0 || b.style === 1) && b.h >= 60 && !b.parkade) this.tower(W, b, base, x0, x1, z0, z1, F, T, lowDetail);   // v34 : gratte-ciel
    // v29 : descentes d'eaux pluviales (zinc) aux angles, avec dauphin en pied
    if (!lowDetail && (b.style === 1 || b.style === 2) && b.h < 45) {
      const zinc = archCol(0x8c9196, 1), ph = Math.min(b.h, T[0].h) + 0.6, hp = hash2(Math.round(b.x), Math.round(b.z), 333);
      const corners = [[x0 + 0.22, z1 + 0.07], [x1 - 0.22, z1 + 0.07], [x0 + 0.22, z0 - 0.07], [x1 - 0.22, z0 - 0.07]];
      for (let q2 = 0; q2 < 4; q2++) if (hash2(q2, Math.round(b.x * 2 + b.z), 334) < 0.55 + hp * 0.3) { const [px, pz] = corners[q2]; W.box(px - 0.055, base + 0.05, pz - 0.055, px + 0.055, base + ph, pz + 0.055, zinc); W.box(px - 0.075, base + 0.05, pz - 0.075, px + 0.075, base + 1.1, pz + 0.075, archCol(0x3a3d40, 1)); for (let yy = base + 3; yy < base + ph; yy += 3) W.box(px - 0.08, yy, pz - 0.08, px + 0.08, yy + 0.06, pz + 0.08, zinc); }
    }
    // balcons alignés sur la grille du shader (variante résidentielle à balcons), façades longues
    if (b.style === 2 && F.v === 1 && bal && !lowDetail) {
      const fh = F.floorH, nF = Math.floor((b.h - 1.2) / fh);
      const faces = b.w >= b.d ? [2, 3] : [0, 1];
      for (const f of faces) {
        const along = f >= 2, wallW = along ? b.w : b.d, ncol = Math.max(1, Math.floor(wallW / F.cellW)), cw = wallW / ncol;
        if (cw < 1.8) continue;
        for (let row = 2; row < nF; row += 2) {
          const y = base + 0.15 + row * fh;
          for (let k2 = 0; k2 < ncol; k2++) {
            const u = (k2 + 0.5) * cw, w = cw * 0.62;
            if (along) { const x = x0 + u, z = f === 2 ? z1 : z0; balPush(bal, [x, y, z, w, 1, 1.03, f === 2 ? 0 : Math.PI]); }
            else { const z = z0 + u, x = f === 0 ? x1 : x0; balPush(bal, [x, y, z, w, 1, 1.03, f === 0 ? Math.PI / 2 : -Math.PI / 2]); }
          }
        }
      }
    }
    // perron (marches) devant les bâtiments publics
    if (b.steps && b.acc) { const ax = b.acc.x, az = b.acc.z; for (let s = 0; s < 4; s++) W.box(ax - 6 + s * 0.3, base + s * 0.18 - 0.18, az - 2.4 + s * 0.4, ax + 6 - s * 0.3, base + s * 0.18, az, archCol(0xc9c2b4, 1)); }
    // auvent au-dessus d'une entrée de hall
    if (b.acc && (b.acc.kind === 'lobby' || b.acc.kind === 'office' || b.acc.kind === 'shop') && !lowDetail) {
      const fa = b.acc.face, nx = [1, -1, 0, 0][fa], nz = [0, 0, 1, -1][fa], ax = b.acc.x, az = b.acc.z, y = base + 3.3;
      if (fa >= 2) W.box(ax - 2.4, y, Math.min(az, az + nz * 1.8), ax + 2.4, y + 0.22, Math.max(az, az + nz * 1.8), archCol(0x2a2c30, 1));
      else W.box(Math.min(ax, ax + nx * 1.8), y, az - 2.4, Math.max(ax, ax + nx * 1.8), y + 0.22, az + 2.4, archCol(0x2a2c30, 1));
    }
  },
  isMansard(b, F, T) {
    if (b.parkade || b.station || b.cols || T.length > 1 || b.h < 11 || b.h > 36 || b.w < 9 || b.d < 9 || b.yLift) return false;
    const old = (b.style === 2 && F.v === 0) || (b.style === 1 && (F.v === 3 || b.old));
    return old && hash2(Math.round(b.x * 2), Math.round(b.z * 2), 4321) < 0.8;
  },
  mansard(W, bal, b, base, x0, x1, z0, z1, F, lowDetail) {
    const top = base + b.h, stone = archCol(0xe6dfd0, 1), stoneD = archCol(0xcfc6b4, 1), H = 3.4;
    // corniche moulurée (trois ressauts) et bandeau de l'étage noble
    W.ring(x0, z0, x1, z1, top - 0.55, top - 0.35, 0.08, 0.3, stoneD);
    W.ring(x0, z0, x1, z1, top - 0.35, top - 0.12, 0.2, 0.42, stone);
    W.ring(x0, z0, x1, z1, top - 0.12, top + 0.02, 0.32, 0.55, stone);
    (b._xmans || (b._xmans = [])).push([b.x, top + 0.02, b.z, b.w + 0.4, H, b.d + 0.4, 0, 0x66788a]);
    if (lowDetail) return;
    const fh = F.floorH, nF = Math.floor((b.h - 1.2) / fh);
    if (nF >= 3) { const y = base + 0.15 + 2 * fh; W.ring(x0, z0, x1, z1, y - 0.2, y - 0.02, 0.1, 0.25, stone); }
    const mx = b.style === 2 ? 0.24 : 0.26, kIn = 0.05;
    for (let f = 0; f < 4; f++) {
      const along = f >= 2, wallW = along ? b.w : b.d, ncol = Math.max(1, Math.floor(wallW / F.cellW)), cw = wallW / ncol, u0 = along ? x0 : z0;
      const plane = [x1, x0, z1, z0][f], sg = [1, -1, 1, -1][f], ry = [Math.PI / 2, -Math.PI / 2, 0, Math.PI][f];
      const w = { along, plane, sg }, depth = (along ? b.d + 0.4 : b.w + 0.4) * kIn;   // retrait du brisis à 0.78 H
      for (let k = 0; k < ncol; k++) {
        const uc = u0 + (k + 0.5) * cw, ww = Math.min(1.3, (1 - 2 * mx) * cw);
        // balcons filants en fer forgé : 2e étage et dernier étage (façades sur rue surtout)
        if (bal && nF >= 4) for (const row of nF > 5 ? [2, nF - 1] : [2]) { const y = base + 0.15 + row * fh; if (along) balPush(bal, [uc, y, plane, cw, 1, 0.75, f === 2 ? 0 : Math.PI]); else balPush(bal, [plane, y, uc, cw, 1, 0.75, f === 0 ? Math.PI / 2 : -Math.PI / 2]); }
        // lucarne : jambages en pierre, fenêtre, petit fronton (une travée sur deux si elles sont étroites)
        if (cw < 2.4 && k % 2) continue;
        const y0 = top + 0.15, y1 = top + 1.95, d0 = 0.22, d1 = -(depth + 1.0);
        this.wallBox(W, w, uc - ww / 2 - 0.18, uc + ww / 2 + 0.18, y0, y1, d1, d0, stone);
        this.wallBox(W, w, uc - ww / 2, uc + ww / 2, y0 + 0.25, y1 - 0.2, d0, d0 + 0.03, archCol(0x1e262e, 1));
        this.wallBox(W, w, uc - 0.03, uc + 0.03, y0 + 0.25, y1 - 0.2, d0 + 0.03, d0 + 0.05, archCol(0xf0eee8, 1));
        this.wallBox(W, w, uc - ww / 2 - 0.25, uc + ww / 2 + 0.25, y1, y1 + 0.12, d1, d0 + 0.08, stone);
        const cx = along ? uc : plane + sg * (d0 + d1) / 2, cz = along ? plane + sg * (d0 + d1) / 2 : uc;
        (b._xroofs || (b._xroofs = [])).push([cx, y1 + 0.12, cz, -d1 + d0 + 0.3, 0.55, ww + 0.7, along ? Math.PI / 2 : 0, 0x66788a]);
      }
    }
    // souches de cheminées en briques sur le terrasson
    for (let k = 0; k < 3; k++) { const r = hash2(Math.round(b.x) + k * 17, Math.round(b.z), 4400 + k); if (r < 0.3) continue; const cx = lerp(x0 + 2.5, x1 - 3.5, (k + 0.5) / 3), cz = lerp(z0 + 2, z1 - 2.6, r); W.box(cx, top + H - 0.6, cz, cx + 1.0, top + H + 1.2, cz + 0.6, archCol(0x9a5a44, 1)); W.box(cx - 0.05, top + H + 1.2, cz - 0.05, cx + 1.05, top + H + 1.32, cz + 0.65, archCol(0xcfc6b4, 1)); for (let q = 0; q < 3; q++) W.box(cx + 0.12 + q * 0.3, top + H + 1.32, cz + 0.2, cx + 0.3 + q * 0.3, top + H + 1.6, cz + 0.4, archCol(0xa86a48, 1)); }
  },
  /* v34 : gratte-ciel — lames verticales des murs-rideaux, arcade et auvent au pied, couronnement */
  tower(W, b, base, x0, x1, z0, z1, F, T, lowDetail) {
    const alu = archCol(0x9aa2aa, 1), aluD = archCol(0x4a5056, 1), stone = archCol(0x3c3d40, 1), white = archCol(0xe8e6e0, 1);
    const tl = T.filter(t => !t.sub || true);
    // lames verticales (murs-rideaux) : une montant sur deux, en saillie de 30 cm, sur toute la hauteur de chaque volume
    if (b.style === 0 && !lowDetail) for (const t of tl) {
      const ix = t.ix !== undefined ? t.ix : t.ins, iz = t.iz !== undefined ? t.iz : t.ins, a = x0 + ix, c = x1 - ix, bz = z0 + iz, d = z1 - iz;
      const y0 = base + t.y0 + (t.y0 > 0 ? 0 : 6.5), y1 = base + t.y0 + t.h - 0.2;
      for (let f = 0; f < 4; f++) {
        const along = f >= 2, L = along ? c - a : d - bz, ncol = Math.max(1, Math.floor(L / F.cellW)), cw = L / ncol, step = ncol > 24 ? 2 : 1;
        for (let k = step; k < ncol; k += step) {
          const u = (along ? a : bz) + k * cw;
          if (along) { const z = f === 2 ? d : bz, s2 = f === 2 ? 1 : -1; W.box(u - 0.05, y0, Math.min(z, z + s2 * 0.32), u + 0.05, y1, Math.max(z, z + s2 * 0.32), alu); }
          else { const x = f === 0 ? c : a, s2 = f === 0 ? 1 : -1; W.box(Math.min(x, x + s2 * 0.32), y0, u - 0.05, Math.max(x, x + s2 * 0.32), y1, u + 0.05, alu); }
        }
      }
    }
    // pied de tour : arcade à double hauteur (poteaux en pierre sombre, sous-face), auvent vitré devant l'entrée
    if (!lowDetail) {
      const f = b.acc ? b.acc.face : b.front !== undefined ? b.front : (b.w >= b.d ? 3 : 1), along = f >= 2, H = 7.2;
      const t0 = T[0], ix = t0.ix !== undefined ? t0.ix : t0.ins, iz = t0.iz !== undefined ? t0.iz : t0.ins;
      const a = along ? x0 + ix : z0 + iz, c = along ? x1 - ix : z1 - iz, plane = [x1 - ix, x0 + ix, z1 - iz, z0 + iz][f], sg = [1, -1, 1, -1][f], dep = 3.2;
      const n = Math.max(2, Math.round((c - a) / 7));
      const bx = (u0, u1, y0, y1, d0, d1, col) => { const p0 = plane + sg * d0, p1 = plane + sg * d1; if (along) W.box(u0, y0, Math.min(p0, p1), u1, y1, Math.max(p0, p1), col); else W.box(Math.min(p0, p1), y0, u0, Math.max(p0, p1), y1, u1, col); };
      for (let k = 0; k <= n; k++) { const u = lerp(a + 0.5, c - 0.5, k / n); bx(u - 0.35, u + 0.35, base, base + H, dep - 0.7, dep, stone);
        const p0 = plane + sg * (dep - 0.7), p1 = plane + sg * dep; (b._xcols || (b._xcols = [])).push(along ? [u - 0.35, Math.min(p0, p1), u + 0.35, Math.max(p0, p1), base + H] : [Math.min(p0, p1), u - 0.35, Math.max(p0, p1), u + 0.35, base + H]); }
      { const p0 = plane, p1 = plane + sg * (dep + 0.2); if (along) W.box(a, base + H, Math.min(p0, p1), c, base + H + 0.7, Math.max(p0, p1), stone, false); else W.box(Math.min(p0, p1), base + H, a, Math.max(p0, p1), base + H + 0.7, c, stone, false); }
      const uc = b.acc ? (along ? b.acc.x : b.acc.z) : (a + c) / 2;
      bx(uc - 4, uc + 4, base + 4.2, base + 4.45, dep, dep + 3.4, aluD); bx(uc - 3.9, uc + 3.9, base + 4.45, base + 4.5, dep, dep + 3.3, archCol(0x9fb3bb, 1));   // marquise
      bx(uc - 1.6, uc + 1.6, base, base + 3.1, -0.02, 0.12, archCol(0x1c242c, 1)); bx(uc - 1.65, uc + 1.65, base + 3.1, base + 3.25, -0.02, 0.16, aluD);   // porte tambour
    }
    // couronnement
    const C = this.crown(b); if (!C) return;
    const t = C.t, ix = t.ix !== undefined ? t.ix : t.ins, iz = t.iz !== undefined ? t.iz : t.ins, a = x0 + ix, c = x1 - ix, bz = z0 + iz, d = z1 - iz, top = base + C.top + 0.9, cx = (a + c) / 2, cz = (bz + d) / 2;
    if (C.type === 0) {   // lanterne : lames verticales tout autour, cadre haut
      const hh = C.h;
      W.ring(a, bz, c, d, top + hh - 0.5, top + hh, 0.1, 0.5, alu);
      for (let f = 0; f < 4; f++) { const along = f >= 2, L = along ? c - a : d - bz, n = Math.max(3, Math.round(L / 2.4));
        for (let k = 0; k <= n; k++) { const u = (along ? a : bz) + L * k / n; if (along) { const z = f === 2 ? d : bz; W.box(u - 0.09, top, z - 0.25, u + 0.09, top + hh - 0.5, z + 0.25, alu); } else { const x = f === 0 ? c : a; W.box(x - 0.25, top, u - 0.09, x + 0.25, top + hh - 0.5, u + 0.09, alu); } } }
      W.box(cx - (c - a) * 0.3, top, cz - (d - bz) * 0.3, cx + (c - a) * 0.3, top + hh * 0.6, cz + (d - bz) * 0.3, archCol(0xb8b4ac, 1));
    } else if (C.type === 1) {   // flèche : socle, fût, aiguille
      const hh = C.h;
      W.box(cx - 3.2, top, cz - 3.2, cx + 3.2, top + 5, cz + 3.2, alu); W.box(cx - 3.4, top + 5, cz - 3.4, cx + 3.4, top + 5.4, cz + 3.4, aluD);
      W.box(cx - 1.4, top + 5.4, cz - 1.4, cx + 1.4, top + 5.4 + hh * 0.35, cz + 1.4, alu);
      W.box(cx - 0.55, top + 5.4 + hh * 0.35, cz - 0.55, cx + 0.55, top + 5.4 + hh * 0.65, cz + 0.55, alu);
      W.box(cx - 0.15, top + 5.4 + hh * 0.65, cz - 0.15, cx + 0.15, top + 5.4 + hh, cz + 0.15, white);
    } else if (C.type === 2 && W.obox) {   // héliport : plateforme octogonale, cercle et H
      const R = Math.min(8, Math.min(c - a, d - bz) * 0.42);
      for (const ry of [0, Math.PI / 4]) W.obox(cx, top, cz, R * 1.85, 1.6, R * 1.85, ry, archCol(0x55585c, 1), archCol(0x6a6d70, 1));
      for (let k = 0; k < 24; k++) { const an = k / 24 * Math.PI * 2; W.obox(cx + Math.cos(an) * R * 0.72, top + 1.6, cz + Math.sin(an) * R * 0.72, 0.5, 0.02, R * 0.2, -an, archCol(0xf0c020, 1)); }
      W.box(cx - R * 0.25, top + 1.6, cz - R * 0.32, cx - R * 0.12, top + 1.63, cz + R * 0.32, white); W.box(cx + R * 0.12, top + 1.6, cz - R * 0.32, cx + R * 0.25, top + 1.63, cz + R * 0.32, white); W.box(cx - R * 0.12, top + 1.6, cz - 0.4, cx + R * 0.12, top + 1.63, cz + 0.4, white);
    } else {   // local technique à persiennes et mât d'antennes
      const pw = (c - a) * 0.55, pd = (d - bz) * 0.55;
      W.box(cx - pw / 2, top, cz - pd / 2, cx + pw / 2, top + 9, cz + pd / 2, archCol(0x8e9296, 1));
      for (let y = top + 1.2; y < top + 8.5; y += 0.6) W.ring(cx - pw / 2, cz - pd / 2, cx + pw / 2, cz + pd / 2, y, y + 0.12, 0.08, 0.1, aluD);
      W.box(cx - 0.25, top + 9, cz - 0.25, cx + 0.25, top + 9 + C.h + 8, cz + 0.25, archCol(0xc8c8c8, 1));
      for (let q = 1; q <= 3; q++) W.box(cx - 1.2 + q * 0.2, top + 9 + q * 4, cz - 0.05, cx + 1.2 - q * 0.2, top + 9 + q * 4 + 0.12, cz + 0.05, aluD);
    }
  },
  /* v34 : balises d'obstacle (feux rouges) : coins du dernier volume et sommet du couronnement */
  avLights(b, out) {
    const C = this.crown(b); if (!C) return;
    const t = C.t, ix = t.ix !== undefined ? t.ix : t.ins, iz = t.iz !== undefined ? t.iz : t.ins, y = C.top + 1.1;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push([b.x + sx * (b.w / 2 - ix - 0.3), y, b.z + sz * (b.d / 2 - iz - 0.3), 1, 1, 1, 0]);
    const tipY = C.type === 1 ? C.top + 0.9 + 5.4 + C.h + 0.3 : C.type === 3 ? C.top + 0.9 + 17 + C.h + 0.2 : C.type === 0 ? C.top + 0.9 + C.h + 0.2 : 0;
    if (tipY) out.push([b.x, tipY, b.z, 1.5, 1.5, 1.5, 0]);
  },
  /* entrepôt : couvertine, poteaux d'angle et intermédiaires, quais de chargement, lanterneaux */
  industrial(W, b, base, x0, x1, z0, z1, F, mid, dark, light) {
    const top = base + b.h, trim = archCol(0x5a6066, 1), steel = archCol(0x3a4046, 1);
    W.ring(x0, z0, x1, z1, top - 0.6, top + 0.35, 0.08, 0.3, trim);
    W.ring(x0, z0, x1, z1, base - 0.05, base + 1.1, 0.04, 0.2, archCol(0x8c8a84, 1)); // muret béton
    for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) W.box(px - 0.3, base, pz - 0.3, px + 0.3, top - 0.6, pz + 0.3, steel);
    const along = b.w >= b.d;
    for (let t = 7; t < (along ? b.w : b.d) - 3; t += 7) { // poteaux sur les grandes façades
      if (along) { W.box(x0 + t - 0.18, base, z0 - 0.12, x0 + t + 0.18, top - 0.6, z0 + 0.05, steel); W.box(x0 + t - 0.18, base, z1 - 0.05, x0 + t + 0.18, top - 0.6, z1 + 0.12, steel); }
      else { W.box(x0 - 0.12, base, z0 + t - 0.18, x0 + 0.05, top - 0.6, z0 + t + 0.18, steel); W.box(x1 - 0.05, base, z0 + t - 0.18, x1 + 0.12, top - 0.6, z0 + t + 0.18, steel); }
    }
    // lanterneaux (bandes vitrées en toiture)
    const nS = Math.max(1, Math.floor((along ? b.w : b.d) / 14));
    for (let k = 0; k < nS; k++) { const t = (k + 0.5) / nS; if (along) { const x = lerp(x0 + 4, x1 - 4, t); W.box(x - 1.2, top, z0 + 3, x + 1.2, top + 0.7, z1 - 3, archCol(0x9fb2bd, 1)); } else { const z = lerp(z0 + 4, z1 - 4, t); W.box(x0 + 3, top, z - 1.2, x1 - 3, top + 0.7, z + 1.2, archCol(0x9fb2bd, 1)); } }
    // quais de chargement : portes sectionnelles, butoirs, auvent
    if (b.dock && b.front !== undefined) {
      const f = b.front, nz = f === 2 ? 1 : -1, fz = f === 2 ? z1 : z0, wf = b.w, n = Math.max(1, Math.min(5, Math.floor(wf / 9)));
      for (let k = 0; k < n; k++) {
        const x = x0 + (k + 0.5) * wf / n;
        W.box(x - 1.6, base, Math.min(fz, fz + nz * 0.08), x + 1.6, base + 4.2, Math.max(fz, fz + nz * 0.08), archCol(0xb8bcc0, 1));
        for (let s = 1; s < 8; s++) W.box(x - 1.6, base + s * 0.52, Math.min(fz, fz + nz * 0.1), x + 1.6, base + s * 0.52 + 0.04, Math.max(fz, fz + nz * 0.1), archCol(0x8a8e92, 1));
        W.box(x - 2.0, base, Math.min(fz, fz + nz * 1.2), x + 2.0, base + 1.1, Math.max(fz, fz + nz * 1.2), archCol(0x7a7a76, 1)); // quai
        for (const s of [-1.75, 1.45]) W.box(x + s, base + 0.5, Math.min(fz + nz * 1.2, fz + nz * 1.45), x + s + 0.3, base + 1.0, Math.max(fz + nz * 1.2, fz + nz * 1.45), archCol(0x1a1a1a, 1));
      }
      W.box(x0 + 1, base + 5.0, Math.min(fz, fz + nz * 3.2), x1 - 1, base + 5.25, Math.max(fz, fz + nz * 3.2), trim);
    }
  },
  /* maison : cheminée, porche couvert, porte de garage, appuis de fenêtres */
  /* gouttières et descentes d'eau, panneaux solaires, parabole, coffret électrique */
  houseExtras(W, b, base, x0, x1, z0, z1, rh, ax, r) {
    const top = base + b.h, gc = archCol(r < 0.5 ? 0x8a8d90 : 0xe8e6e0, 1), r2 = hash2(Math.round(b.x * 3), Math.round(b.z * 3), 131);
    if (b.roof === 'gable') {
      if (ax) for (const zz of [z0 - 0.42, z1 + 0.42]) { W.box(x0 - 0.42, top - 0.02, zz - 0.07, x1 + 0.42, top + 0.11, zz + 0.07, gc); }
      else for (const xx of [x0 - 0.42, x1 + 0.42]) { W.box(xx - 0.07, top - 0.02, z0 - 0.42, xx + 0.07, top + 0.11, z1 + 0.42, gc); }
      // descentes aux angles
      for (const [px, pz] of [[x0 - 0.12, z0 - 0.12], [x1 + 0.12, z1 + 0.12]]) W.box(px - 0.045, base, pz - 0.045, px + 0.045, top + 0.05, pz + 0.045, gc);
      // panneaux solaires sur un pan (une maison sur quatre)
      if (r2 < 0.25 && W.frameBox && !b.dormers && !b.hipR && b.roof !== 'hip') {
        const L = ax ? b.w : b.d, D = (ax ? b.d : b.w) / 2 + 0.4, s = r2 < 0.12 ? 1 : -1;
        const n = Math.max(2, Math.min(5, Math.floor((L - 2) / 1.08))), slope = Math.atan2(rh, D);
        const ez = ax ? [0, -Math.sin(slope), s * Math.cos(slope)] : [s * Math.cos(slope), -Math.sin(slope), 0], ex = ax ? [1, 0, 0] : [0, 0, 1];
        let ey = [ez[1] * ex[2] - ez[2] * ex[1], ez[2] * ex[0] - ez[0] * ex[2], ez[0] * ex[1] - ez[1] * ex[0]];
        if (ey[1] < 0) { ex[0] = -ex[0]; ex[2] = -ex[2]; ey = [ez[1] * ex[2] - ez[2] * ex[1], ez[2] * ex[0] - ez[0] * ex[2], ez[0] * ex[1] - ez[1] * ex[0]]; }
        for (let k = 0; k < n; k++) for (let row = 0; row < 2; row++) {
          const u = (k - (n - 1) / 2) * 1.08, dd = D * (0.3 + row * 0.36);
          const cx = ax ? b.x + u : b.x + s * dd, cz = ax ? b.z + s * dd : b.z + u, cy = top + 0.15 + rh * (1 - dd / D) + 0.07;
          W.frameBox([cx + ey[0] * 0.02, cy, cz + ey[2] * 0.02], ex, ey, ez, 0.5, 0.025, 0.8, archCol(0x1a2a44, 1), true, archCol(0x22385a, 1));
        }
      }
    }
    if (b.roof === 'hip' || b.hipR) {   // v35 : gouttières et descentes aussi sur les toits à quatre pans
      const e = 0.5, t2 = top + (b.ry0 || 0);
      W.box(x0 - e, t2 - 0.02, z0 - e - 0.07, x1 + e, t2 + 0.11, z0 - e + 0.07, gc); W.box(x0 - e, t2 - 0.02, z1 + e - 0.07, x1 + e, t2 + 0.11, z1 + e + 0.07, gc);
      W.box(x0 - e - 0.065, t2 - 0.03, z0 - e + 0.075, x0 - e + 0.065, t2 + 0.1, z1 + e - 0.075, gc); W.box(x1 + e - 0.065, t2 - 0.03, z0 - e + 0.075, x1 + e + 0.065, t2 + 0.1, z1 + e - 0.075, gc);
      for (const [px, pz] of [[x0 - 0.12, z0 - 0.12], [x1 + 0.12, z1 + 0.12]]) W.box(px - 0.045, base, pz - 0.045, px + 0.045, t2 + 0.05, pz + 0.045, gc);
    }
    // parabole sur un pignon
    if (r2 > 0.72 && W.cylX) {
      const px = ax ? x1 + 0.12 : b.x + 1.2, pz = ax ? b.z + 1.2 : z1 + 0.12, py = top - 0.5;
      W.box(px - 0.03, py - 0.3, pz - 0.03, px + 0.03, py + 0.1, pz + 0.03, archCol(0x9a9a9a, 1));
      W.cylX(px + (ax ? 0.15 : 0), py + 0.1, pz + (ax ? 0 : 0.15), 0.32, 0.06, ax ? 0 : Math.PI / 2, 14, archCol(0xe6e6e2, 1));
    }
  },
  /* v31 : fenêtres d'une façade de maison (mêmes travées, mêmes étages, mêmes marges que le shader) */
  houseWins(b, x0, x1, z0, z1, cb) {
    const F = this.facade(b), mx = 0.26 + 0.1 * F.seed, my0 = 0.30, my1 = 0.22, fh = F.floorH, yL = b.yLift || 0;
    const org = (b.base !== undefined ? b.base + 0.15 : CURB) + yL, cut = b.h - yL + (b.base !== undefined && b.ry0 ? 0.5 : 0.65) - 1.75;
    for (let f = 0; f < 4; f++) {
      const along = f >= 2, wallW = along ? b.w : b.d, ncol = Math.max(1, Math.floor(wallW / F.cellW)), cw = wallW / ncol, u0 = along ? x0 : z0;
      const plane = [x1, x0, z1, z0][f], sg = [1, -1, 1, -1][f];
      for (let r = 0; r < 6; r++) {
        const yb = (r + my0) * fh; if (yb > cut - 0.6) break;
        const yt = Math.min((r + 1 - my1) * fh, cut);
        for (let k = 0; k < ncol; k++) cb({ f, k, r, along, plane, sg, uA: u0 + (k + mx) * cw, uB: u0 + (k + 1 - mx) * cw, yA: org + yb, yB: org + yt, cw, ncol });
      }
    }
  },
  /* boîte posée contre une façade : u le long du mur, d en avant du mur (0 = nu du mur) */
  wallBox(W, w, u0, u1, y0, y1, d0, d1, c, bottom) {
    const a = w.plane + w.sg * d0, e = w.plane + w.sg * d1;
    if (w.along) W.box(u0, y0, Math.min(a, e), u1, y1, Math.max(a, e), c, !bottom); else W.box(Math.min(a, e), y0, u0, Math.max(a, e), y1, u1, c, !bottom);
  },
  /* volets battants en bois (à barres), ouverts contre le mur, là où le shader en peint */
  shutters(W, b, x0, x1, z0, z1, skip) {
    const F = this.facade(b), bs = F.seed;
    if (b.blind || b.modern) return;
    const hk = (w, k) => hash2(Math.round(w.uA * 10 + w.f * 131), Math.round(w.yA * 10), 300 + k);
    if (((bs * 7.3) % 1) < 0.35) {
      // v35 : maisons sans volets battants : volets roulants (lames, lame finale), plus ou moins baissés, un sur deux environ
      const rc = archCol([0xeeece6, 0xd8d2c4, 0x9a9690, 0x6a5440][Math.floor(((bs * 13.7) % 1) * 4)], 1), rd = rc.map(v => v * 0.78);
      this.houseWins(b, x0, x1, z0, z1, (w) => {
        if (skip && skip(w)) return;
        const h = hk(w, 0); if (h > 0.55) return;
        const fr = h < 0.1 ? 1 : 0.15 + 0.75 * hk(w, 1), y1 = w.yB, y0 = Math.max(w.yA, y1 - fr * (w.yB - w.yA));
        this.wallBox(W, w, w.uA, w.uB, y0, y1, 0.008, 0.03, rc);
        for (let yy = y1 - 0.3; yy > y0 + 0.08; yy -= 0.3) this.wallBox(W, w, w.uA + 0.01, w.uB - 0.01, yy, yy + 0.025, 0.03, 0.036, rd);   // lames
        this.wallBox(W, w, w.uA, w.uB, y0, y0 + 0.05, 0.008, 0.045, rd);   // lame finale
      });
      return;
    }
    const sc = bs < 0.25 ? [0.16, 0.3, 0.2] : bs < 0.5 ? [0.2, 0.28, 0.42] : bs < 0.75 ? [0.42, 0.28, 0.18] : [0.75, 0.75, 0.72];
    const sd = sc.map(v => v * 0.8);
    this.houseWins(b, x0, x1, z0, z1, (w) => {
      if (skip && skip(w)) return;
      const sw = (w.uB - w.uA) * 0.48, y0 = w.yA - 0.02, y1 = w.yB + 0.02;
      if (W.tex && hk(w, 2) < 0.15) {   // v35 : quelques volets fermés (pièce inoccupée, chambre en journée)
        const um = (w.uA + w.uB) / 2;
        // les volets peints par le shader à côté de la fenêtre sont recouverts d'un morceau de mur (même texture)
        const org = (b.base !== undefined ? b.base + 0.15 : CURB) + (b.yLift || 0) - 0.65, uw0 = w.along ? x0 : z0, nrm = w.along ? [0, 0, w.sg] : [w.sg, 0, 0], wc = archCol(b.col, 1);
        const Pq = (u, y) => { const d = w.plane + w.sg * 0.006; return w.along ? [u, y, d] : [d, y, u]; }, uvq = (u, y) => [(u - uw0) + F.seed * 37, -(y - org)];
        const cwm = w.cw * 0.14;
        for (const [u0, u1] of [[w.uA - cwm, w.uA - 0.004], [w.uB + 0.004, w.uB + cwm]]) {
          const A = [u0, y0], B = [u1, y0], C = [u1, y1], D = [u0, y1];
          const q = w.along === (w.sg > 0) ? [A, B, C, A, C, D] : [A, C, B, A, D, C];
          for (let t = 0; t < 6; t += 3) W.tex.tri(Pq(...q[t]), Pq(...q[t + 1]), Pq(...q[t + 2]), uvq(...q[t]), uvq(...q[t + 1]), uvq(...q[t + 2]), nrm, F.mat, wc);
        }
        for (const [u0, u1] of [[w.uA - 0.02, um - 0.004], [um + 0.004, w.uB + 0.02]]) {
          this.wallBox(W, w, u0, u1, y0, y1, 0.012, 0.042, sc);
          for (const yy of [y0 + 0.18, y1 - 0.25]) this.wallBox(W, w, u0 + 0.035, u1 - 0.035, yy, yy + 0.07, 0.042, 0.06, sd);
        }
        return;
      }
      for (const [u0, u1] of [[w.uA - 0.006 - sw, w.uA - 0.006], [w.uB + 0.006, w.uB + 0.006 + sw]]) {
        this.wallBox(W, w, u0, u1, y0, y1, 0.012, 0.042, sc);
        for (const yy of [y0 + 0.18, y1 - 0.25]) this.wallBox(W, w, u0 + 0.035, u1 - 0.035, yy, yy + 0.07, 0.042, 0.06, sd);   // barres
      }
    });
  },
  /* toit : bandeaux d'égout, sous-faces, rives de pignon, faîtage ; pignons maçonnés (texture du mur) */
  roofTrim(W, b, base, x0, x1, z0, z1) {
    const ov = (b.ov || 0.8) / 2, top = base + b.h + (b.ry0 || 0), hip = b.roof === 'hip' || b.hipR, alongX = b.w >= b.d;
    const rh = Math.min(b.w, b.d) * (b.rhK || 0.36) * (hip ? 1.15 : 1), hov = hip ? 0.45 : ov;
    const wood = hash2(Math.round(b.x * 5), Math.round(b.z * 5), 141) < 0.45, fasc = wood ? archCol(0x6a4a30, 1) : archCol(0xece8e0, 1), sof = wood ? archCol(0x7a5a3c, 1) : archCol(0xdedad2, 1);
    const rc = archCol(b.roofCol || 0x7a3b2e, 0.72);
    // égouts (côtés longs) : sous-face et planche de rive
    const L0 = (alongX ? x0 : z0) - hov, L1 = (alongX ? x1 : z1) + hov;
    const sides = hip ? [0, 1, 2, 3] : alongX ? [2, 3] : [0, 1];
    for (const f of sides) {
      const ax = f >= 2;   // égout parallèle à x
      const e0 = ax ? x0 - hov : z0 - hov, e1 = ax ? x1 + hov : z1 + hov, wall = [x1, x0, z1, z0][f], sg = [1, -1, 1, -1][f], edge = wall + sg * hov;
      const a = Math.min(wall, edge), c = Math.max(wall, edge), fa = Math.min(edge, edge + sg * 0.035), fc = Math.max(edge, edge + sg * 0.035);
      if (ax) { W.box(e0, top - 0.15, a, e1, top - 0.03, c, sof, false); W.box(e0, top - 0.2, fa, e1, top + 0.05, fc, fasc); }
      else { W.box(a, top - 0.15, e0, c, top - 0.03, e1, sof, false); W.box(fa, top - 0.2, e0, fc, top + 0.05, e1, fasc); }
    }
    // faîtage (tuiles faîtières)
    const rl = hip ? (alongX ? b.w : b.d) * 0.22 + 0.2 : (alongX ? b.w : b.d) / 2 + ov;
    if (alongX) W.box(b.x - rl, top + rh - 0.07, b.z - 0.13, b.x + rl, top + rh + 0.07, b.z + 0.13, rc); else W.box(b.x - 0.13, top + rh - 0.07, b.z - rl, b.x + 0.13, top + rh + 0.07, b.z + rl, rc);
    if (hip || !W.frameBox) return;
    // pignons : rives inclinées (planche + sous-face sous le débord) et mur triangulaire texturé dans le plan de la façade
    const D = (alongX ? b.d : b.w) / 2, Dh = D + ov, c0 = alongX ? b.z : b.x, sl = Math.hypot(Dh, rh), sy = rh / sl, sh = Dh / sl;
    for (const end of [-1, 1]) {
      const xe = alongX ? (end < 0 ? x0 : x1) : 0, ze = alongX ? 0 : (end < 0 ? z0 : z1);
      for (const side of [-1, 1]) {
        // pente : de l'égout (c0 + side*Dh, top) au faîtage (c0, top + rh)
        const dir = alongX ? [0, sy, -side * sh] : [-side * sh, sy, 0], nrm = alongX ? [0, sh, side * sy] : [side * sy, sh, 0];
        const ex = alongX ? [-side, 0, 0] : [0, 0, side];   // repère direct (ex × normale = pente)
        const mid = (o, dn) => { const m = [0, top + rh / 2, 0]; if (alongX) { m[0] = o; m[2] = c0 + side * Dh / 2; } else { m[0] = c0 + side * Dh / 2; m[2] = o; } return [m[0] + nrm[0] * dn, m[1] + nrm[1] * dn, m[2] + nrm[2] * dn]; };
        const outer = alongX ? xe + end * ov : ze + end * ov, wallP = alongX ? xe : ze;
        // sous-face du débord de rive (ferme la vue sous la toiture)
        W.frameBox(mid((outer + wallP) / 2, -0.16), ex, nrm, dir, ov / 2, 0.07, sl / 2, sof, true);
        // planche de rive
        W.frameBox(mid(outer + end * 0.012, -0.07), ex, nrm, dir, 0.022, 0.14, sl / 2 + 0.02, fasc, true);
      }
      if (W.tex && !b.ry0) {
        // mur pignon (pentagone) texturé comme la façade, dans le plan du mur
        const F = this.facade(b), d0 = rh * ov / Dh, org = CURB + (b.yLift || 0);
        const P = (u, y) => alongX ? [xe, y, u] : [u, y, ze];
        const uv = (u, y) => [(u - (alongX ? z0 : x0)) + F.seed * 37, -(y - org)];
        const pts = [[c0 - D, top], [c0 + D, top], [c0 + D, top + d0], [c0, top + rh], [c0 - D, top + d0]];
        const nx = alongX ? end : 0, nz = alongX ? 0 : end;
        for (let k = 1; k < 4; k++) W.tex.tri(P(...pts[0]), P(...pts[k]), P(...pts[k + 1]), uv(...pts[0]), uv(...pts[k]), uv(...pts[k + 1]), [nx, 0, nz], F.mat, archCol(b.col, 1));
      }
    }
  },
  /* lucarnes à deux pans sur les deux versants (maisons de plain-pied sous combles) */
  dormers(W, b, base, x0, x1, z0, z1) {
    if (!b.dormers) return;
    const alongX = b.w >= b.d, f = b.front; if (f === undefined || (alongX ? f < 2 : f >= 2)) return;   // faîtage parallèle à la façade seulement
    const ov = (b.ov || 0.8) / 2, top = base + b.h + (b.ry0 || 0), rh = Math.min(b.w, b.d) * (b.rhK || 0.36), Dh = (alongX ? b.d : b.w) / 2 + ov;
    const L = alongX ? b.w : b.d, n = L > 12.5 ? 3 : 2, wc = archCol(0xeeeae2, 1), gl = archCol(0x1c242c, 1), fr = archCol(0xf2f0ea, 1);
    const R = (b._xroofs || (b._xroofs = []));
    for (const side of [-1, 1]) for (let k = 0; k < n; k++) {
      const u = (alongX ? b.x : b.z) + (k - (n - 1) / 2) * L / n * 0.95, dd = Dh * 0.5, yf = top + rh * (1 - (dd + 0.65) / Dh);
      const X = alongX ? u : b.x + side * dd, Z = alongX ? b.z + side * dd : u;
      const y0 = yf - 0.1, y1 = yf + 1.35;
      if (alongX) { W.box(X - 0.68, y0, Z - 0.66, X + 0.68, y1, Z + 0.66, wc); W.box(X - 0.42, yf + 0.15, side > 0 ? Z + 0.66 : Z - 0.69, X + 0.42, yf + 1.12, side > 0 ? Z + 0.69 : Z - 0.66, gl); W.box(X - 0.03, yf + 0.15, side > 0 ? Z + 0.69 : Z - 0.71, X + 0.03, yf + 1.12, side > 0 ? Z + 0.71 : Z - 0.69, fr); W.box(X - 0.42, yf + 0.7, side > 0 ? Z + 0.69 : Z - 0.71, X + 0.42, yf + 0.75, side > 0 ? Z + 0.71 : Z - 0.69, fr); }
      else { W.box(X - 0.66, y0, Z - 0.68, X + 0.66, y1, Z + 0.68, wc); W.box(side > 0 ? X + 0.66 : X - 0.69, yf + 0.15, Z - 0.42, side > 0 ? X + 0.69 : X - 0.66, yf + 1.12, Z + 0.42, gl); W.box(side > 0 ? X + 0.69 : X - 0.71, yf + 0.15, Z - 0.03, side > 0 ? X + 0.71 : X - 0.69, yf + 1.12, Z + 0.03, fr); W.box(side > 0 ? X + 0.69 : X - 0.71, yf + 0.7, Z - 0.42, side > 0 ? X + 0.71 : X - 0.69, yf + 0.75, Z + 0.42, fr); }
      R.push([X, y1, Z, 1.7, 0.6, 1.7, alongX ? Math.PI / 2 : 0, b.roofCol]);
    }
  },
  /* véranda vitrée côté jardin (aluminium, soubassement maçonné) */
  veranda(W, b, base, x0, x1, z0, z1) {
    const V = b.veranda; if (!V || b.front === undefined) return;
    const f = b.front, nx = [1, -1, 0, 0][f], nz = [0, 0, 1, -1][f], tx = -nz, tz = nx, hd = (f < 2 ? b.w : b.d) / 2;
    const P = (u, v) => [b.x + tx * u - nx * (hd + v), b.z + tz * u - nz * (hd + v)];   // v > 0 : derrière la maison
    const bx = (u0, v0, u1, v1, y0, y1, c, bot) => { const A = P(u0, v0), C = P(u1, v1); W.box(Math.min(A[0], C[0]), y0, Math.min(A[1], C[1]), Math.max(A[0], C[0]), y1, Math.max(A[1], C[1]), c, !bot); };
    const al = archCol(0xeeeeec, 1), glc = archCol(0x8fa6ae, 1), wallc = archCol(b.col, 0.92), u0 = V.u - V.w / 2, u1 = V.u + V.w / 2, d = V.d, H = 2.6;
    bx(u0, -0.05, u1, d, base - 0.05, base + 0.12, archCol(0xb9b3a8, 1));
    bx(u0, d - 0.15, u1, d, base + 0.12, base + 0.6, wallc); bx(u0, 0, u0 + 0.15, d, base + 0.12, base + 0.6, wallc); bx(u1 - 0.15, 0, u1, d, base + 0.12, base + 0.6, wallc);
    bx(u0 + 0.05, d - 0.09, u1 - 0.05, d - 0.06, base + 0.6, base + H, glc); bx(u0 + 0.06, 0, u0 + 0.09, d - 0.05, base + 0.6, base + H, glc); bx(u1 - 0.09, 0, u1 - 0.06, d - 0.05, base + 0.6, base + H, glc);
    const n = Math.max(2, Math.round(V.w / 1.1));
    for (let k = 0; k <= n; k++) { const u = u0 + (u1 - u0) * k / n; bx(u - 0.04, d - 0.12, u + 0.04, d - 0.02, base + 0.6, base + H, al); }
    for (const u of [u0, u1]) for (let k = 1; k < 3; k++) { const v = d * k / 3; bx(u - 0.04, v - 0.04, u + 0.04, v + 0.04, base + 0.6, base + H, al); }
    bx(u0 - 0.05, -0.02, u1 + 0.05, d + 0.08, base + H, base + H + 0.14, al, true);
    bx(u0, 0, u1, d, base + H + 0.14, base + H + 0.18, glc);
    for (let k = 0; k <= n; k++) { const u = u0 + (u1 - u0) * k / n; bx(u - 0.03, 0, u + 0.03, d, base + H + 0.18, base + H + 0.24, al); }
    const A = P(u0, 0), C = P(u1, d); (b._xcols || (b._xcols = [])).push([Math.min(A[0], C[0]), Math.min(A[1], C[1]), Math.max(A[0], C[0]), Math.max(A[1], C[1]), base + H + 0.2]);
  },
  /* garage accolé : porte sectionnelle, couvertine, applique */
  garage(W, b, base, x0, x1, z0, z1) {
    const top = base + b.h, cop = archCol(0xd8d4cc, 1);
    W.ring(x0, z0, x1, z1, top, top + 0.22, 0.04, 0.22, archCol(b.col, 0.85)); W.ring(x0, z0, x1, z1, top + 0.22, top + 0.27, 0.07, 0.3, cop);
    W.ring(x0, z0, x1, z1, base - 0.05, base + 0.4, 0.04, 0.2, archCol(b.col, 0.62));
    if (b.noGarageDoor || b.front === undefined) return;
    const f = b.front, w = { along: f >= 2, plane: [x1, x0, z1, z0][f], sg: [1, -1, 1, -1][f] }, uc = f >= 2 ? b.x : b.z;
    const r = hash2(Math.round(b.x * 3), Math.round(b.z * 3), 777), dc = archCol(r < 0.35 ? 0xe6e4de : r < 0.6 ? 0x3a3d42 : r < 0.8 ? 0x8a6a48 : 0xb8bcc0, 1);
    this.wallBox(W, w, uc - 1.35, uc + 1.35, base + 0.02, base + 2.25, -0.02, 0.04, archCol(0xdcd8d0, 1));     // tableau
    this.wallBox(W, w, uc - 1.25, uc + 1.25, base + 0.03, base + 2.15, 0.0, 0.05, dc);
    for (let k = 1; k < 5; k++) this.wallBox(W, w, uc - 1.25, uc + 1.25, base + 0.03 + k * 0.424 - 0.012, base + 0.03 + k * 0.424 + 0.012, 0.05, 0.062, archCol(dc[0] < 0.3 ? 0x2a2c30 : 0x9a968e, 1));
    this.wallBox(W, w, uc - 0.12, uc + 0.12, base + 2.42, base + 2.58, 0, 0.12, archCol(0x2a2a2c, 1));
  },
  /* villa contemporaine : dalles débordantes, garde-corps vitrés, grandes baies à menuiseries noires, porte pivotante */
  modern(W, b, base, x0, x1, z0, z1) {
    const top = base + b.h, slab = archCol(0xf0eee8, 1), alu = archCol(0x1e2022, 1), gl = archCol(0x2c3a42, 1), glR = archCol(0x9db3ba, 1);
    W.box(x0 - 0.35, top - 0.02, z0 - 0.35, x1 + 0.35, top + 0.3, z1 + 0.35, slab, false);
    if (!b.upper) {   // garde-corps vitré autour de la terrasse du toit
      W.ring(x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2, top + 0.3, top + 1.3, 0, 0.025, glR);
      W.ring(x0 - 0.21, z0 - 0.21, x1 + 0.21, z1 + 0.21, top + 1.3, top + 1.35, 0, 0.05, alu);
    }
    W.ring(x0, z0, x1, z1, base - 0.05, base + 0.12, 0.03, 0.15, archCol(0x55585c, 1));
    if (b.front === undefined) return;
    const f = b.front, bk = [1, 0, 3, 2][f];
    const glaze = (face, uc, wdt, y0, y1) => {   // baie : vitrage sombre, cadre et montants noirs
      const w = { along: face >= 2, plane: [x1, x0, z1, z0][face], sg: [1, -1, 1, -1][face] };
      this.wallBox(W, w, uc - wdt / 2, uc + wdt / 2, y0, y1, 0.0, 0.03, gl);
      for (const [a, c] of [[uc - wdt / 2 - 0.06, uc - wdt / 2], [uc + wdt / 2, uc + wdt / 2 + 0.06]]) this.wallBox(W, w, a, c, y0 - 0.06, y1 + 0.06, 0.0, 0.07, alu);
      this.wallBox(W, w, uc - wdt / 2, uc + wdt / 2, y0 - 0.06, y0, 0.0, 0.07, alu); this.wallBox(W, w, uc - wdt / 2, uc + wdt / 2, y1, y1 + 0.06, 0.0, 0.07, alu);
      const n = Math.max(1, Math.round(wdt / 1.4)); for (let k = 1; k < n; k++) { const u = uc - wdt / 2 + wdt * k / n; this.wallBox(W, w, u - 0.025, u + 0.025, y0, y1, 0.03, 0.06, alu); }
    };
    const A = f >= 2 ? b.w : b.d, c = f >= 2 ? b.x : b.z;
    if (!b.upper) {
      const du = b.upperU !== undefined ? b.upperU * (f === 3 || f === 0 ? 1 : -1) : 0;   // entrée sous le porte-à-faux
      const ud = c + Math.max(-A / 2 + 1.2, Math.min(A / 2 - 1.2, du * 0.5));
      const w = { along: f >= 2, plane: [x1, x0, z1, z0][f], sg: [1, -1, 1, -1][f] };
      this.wallBox(W, w, ud - 0.62, ud + 0.62, base + 0.02, base + 2.55, -0.02, 0.05, archCol(0x8a6440, 1));
      this.wallBox(W, w, ud + 0.42, ud + 0.47, base + 0.9, base + 1.9, 0.05, 0.11, archCol(0xc8ccd0, 1));
      glaze(f, ud + 1.05, 0.4, base + 0.05, base + 2.55);
      const bu = ud > c ? c - A / 4 : c + A / 4; glaze(f, bu, Math.min(3.4, A / 2 - 1.2), base + 0.05, base + 2.6);
      glaze(bk, c, Math.min(6.5, A - 2), base + 0.05, base + 2.7);
    } else {
      glaze(f, c, Math.min(5.5, A - 1.6), top - 2.75, top - 0.45);
      glaze(bk, c, Math.min(4, A - 2), top - 2.75, top - 0.45);
    }
  },
  /* portique de villa classique : colonnes, entablement, fronton */
  portico(W, b, base, px, pz, nx, nz, tx, tz) {
    const P = (u, v) => [px + tx * u + nx * v, pz + tz * u + nz * v], st = archCol(0xeae5da, 1), H = 3.0, wid = 3.4, dep = 2.2;
    const bx = (u0, v0, u1, v1, y0, y1, c) => { const A = P(u0, v0), C = P(u1, v1); W.box(Math.min(A[0], C[0]), y0, Math.min(A[1], C[1]), Math.max(A[0], C[0]), y1, Math.max(A[1], C[1]), c); };
    for (let s = 0; s < 3; s++) bx(-wid / 2 - 0.3 + s * 0.1, dep + 0.45 - s * 0.3, wid / 2 + 0.3 - s * 0.1, 0, base + s * 0.15 - 0.15, base + s * 0.15, archCol(0xd6d0c4, 1));
    for (const u of [-wid / 2 + 0.25, wid / 2 - 0.25]) {
      bx(u - 0.24, dep - 0.44, u + 0.24, dep + 0.04, base + 0.15, base + 0.35, st);
      bx(u - 0.16, dep - 0.36, u + 0.16, dep - 0.04, base + 0.35, base + H - 0.25, st);
      bx(u - 0.24, dep - 0.44, u + 0.24, dep + 0.04, base + H - 0.25, base + H - 0.1, st);
    }
    bx(-wid / 2, 0, wid / 2, dep + 0.08, base + H - 0.1, base + H + 0.3, st);
    (b._xroofs || (b._xroofs = [])).push([px + nx * (dep / 2 + 0.05), base + H + 0.3, pz + nz * (dep / 2 + 0.05), dep + 0.4, 0.9, wid + 0.4, Math.abs(nz) > 0.5 ? Math.PI / 2 : 0, b.roofCol]);
  },
  /* v35 : position de la porte d'entrée le long de la façade (même calcul que house()), pour l'allée du jardin */
  doorU(b) {
    if (b.front === undefined) return 0;
    const f = b.front, nx = [1, -1, 0, 0][f], nz = [0, 0, 1, -1][f], tx = -nz, tz = nx, wf = f < 2 ? b.d : b.w;
    const F = this.facade(b), ncol = Math.max(1, Math.floor(wf / F.cellW)), cw = wf / ncol, r = hash2(Math.round(b.x), Math.round(b.z), 97);
    const kd = ncol >= 3 ? 1 + Math.floor(r * (ncol - 2)) : Math.floor(r * ncol), w = (f < 2 ? b.z - b.d / 2 : b.x - b.w / 2) + (kd + 0.5) * cw;
    return f < 2 ? (w - b.z) / tz : (w - b.x) / tx;
  },
  house(W, b, base, x0, x1, z0, z1, mid, dark) {
    if (b.garage) { this.garage(W, b, base, x0, x1, z0, z1); return; }
    if (b.modern) { this.modern(W, b, base, x0, x1, z0, z1); return; }
    const r = hash2(Math.round(b.x), Math.round(b.z), 97);
    const rh = Math.min(b.w, b.d) * (b.rhK || 0.36), ridgeAlongX = b.w >= b.d;
    // cheminée qui traverse le toit (pas sur une aile ni avec des lucarnes au même endroit)
    if (!b.wing) {
      const cx = ridgeAlongX ? lerp(x0 + 1.2, x1 - 1.8, r) : b.x + (r - 0.5) * b.w * 0.3, cz = ridgeAlongX ? b.z + (r - 0.5) * b.d * 0.3 : lerp(z0 + 1.2, z1 - 1.8, r), ty = base + b.h + (b.ry0 || 0) + rh + 0.9;
      const brick = r < 0.5, cc = brick ? archCol(0x8a4a3a, 1) : archCol(b.col, 0.95);
      W.box(cx, base + b.h - 0.5, cz, cx + 0.7, ty, cz + 0.7, cc);
      W.box(cx - 0.06, ty, cz - 0.06, cx + 0.76, ty + 0.12, cz + 0.76, archCol(0x5a5a5a, 1));
      W.box(cx + 0.18, ty + 0.12, cz + 0.18, cx + 0.34, ty + 0.38, cz + 0.34, archCol(0x8a5a40, 1)); W.box(cx + 0.38, ty + 0.12, cz + 0.38, cx + 0.52, ty + 0.32, cz + 0.52, archCol(0x8a5a40, 1));   // mitrons
    }
    // soubassement
    W.ring(x0, z0, x1, z1, base - 0.05, base + 0.45, 0.05, 0.25, dark);
    if (b.roof === 'gable' || b.roof === 'hip' || b.hipR) this.roofTrim(W, b, base, x0, x1, z0, z1);
    if (!b.noGarage) this.houseExtras(W, b, base, x0, x1, z0, z1, rh, ridgeAlongX, r);
    this.dormers(W, b, base, x0, x1, z0, z1);
    this.veranda(W, b, base, x0, x1, z0, z1);
    if (b.front === undefined) { this.shutters(W, b, x0, x1, z0, z1); return; }
    const f = b.front, nx = [1, -1, 0, 0][f], nz = [0, 0, 1, -1][f];
    const fx = b.x + nx * b.w / 2, fz = b.z + nz * b.d / 2, tx = -nz, tz = nx, wf = f < 2 ? b.d : b.w;
    // porte et garage centrés sur des colonnes de fenêtres du shader (rien ne coupe une fenêtre en deux)
    const F = this.facade(b), ncol = Math.max(1, Math.floor(wf / F.cellW)), cw = wf / ncol;
    const colPos = (k) => { const w = (f < 2 ? z0 : x0) + (k + 0.5) * cw; return f < 2 ? (w - b.z) / tz : (w - b.x) / tx; };
    const kd = ncol >= 3 ? 1 + Math.floor(r * (ncol - 2)) : Math.floor(r * ncol);
    const garDoor = wf > 9.5 && ncol >= 3 && !b.noGarage && !b.garageB, kg = kd <= (ncol - 1) / 2 ? ncol - 1 : 0;
    this.shutters(W, b, x0, x1, z0, z1, (w) => w.f === f && w.r === 0 && (w.k === kd || (garDoor && w.k === kg)));
    const po = colPos(kd), px = fx + tx * po, pz = fz + tz * po, dep = 1.8, wid = Math.min(2.6, cw * 0.95);
    const P = (u, v) => [px + tx * u + nx * v, pz + tz * u + nz * v];
    const bxy = (u0, v0, u1, v1, y0, y1, c) => { const A = P(u0, v0), C = P(u1, v1); W.box(Math.min(A[0], C[0]), y0, Math.min(A[1], C[1]), Math.max(A[0], C[0]), y1, Math.max(A[1], C[1]), c); };
    const pt = b.portico ? 3 : Math.floor(hash2(Math.round(b.x * 7), Math.round(b.z * 7), 98) * 3);   // 0 porche à poteaux, 1 marquise, 2 simple seuil
    if (pt === 3) this.portico(W, b, base, px, pz, nx, nz, tx, tz);
    else if (pt === 0) {
      bxy(-wid / 2, 0, wid / 2, dep, base, base + 0.18, archCol(0xb9b3a8, 1));
      bxy(-wid / 2 + 0.05, dep - 0.2, -wid / 2 + 0.2, dep - 0.05, base + 0.18, base + 2.5, archCol(0xf0ece4, 1));
      bxy(wid / 2 - 0.2, dep - 0.2, wid / 2 - 0.05, dep - 0.05, base + 0.18, base + 2.5, archCol(0xf0ece4, 1));
      bxy(-wid / 2 - 0.15, -0.05, wid / 2 + 0.15, dep + 0.15, base + 2.5, base + 2.7, archCol(b.roofCol || 0x6b4a3a, 0.9));
    } else {
      bxy(-0.85, 0, 0.85, 0.75, base, base + 0.16, archCol(0xc2bcb0, 1));
      if (pt === 1) { bxy(-0.95, 0, 0.95, 1.0, base + 2.48, base + 2.53, archCol(0x9fb3ba, 1)); bxy(-0.95, 0.94, 0.95, 1.0, base + 2.42, base + 2.53, archCol(0x2a2c30, 1)); for (const u of [-0.8, 0.8]) bxy(u - 0.02, 0, u + 0.02, 0.95, base + 2.4, base + 2.48, archCol(0x2a2c30, 1)); }
    }
    // porte d'entrée : encadrement, panneaux, imposte vitrée, poignée, numéro
    const doorC = archCol([0x5a3a24, 0x2a3a52, 0x6a2a2a, 0x3a4a3a, 0xe8e6e0, 0x3a3d42][Math.floor(hash2(Math.round(b.x * 3), Math.round(b.z * 3), 99) * 6)], 1);
    bxy(-0.64, -0.02, 0.64, 0.05, base + 0.16, base + 2.42, archCol(0xe8e4dc, 1));
    bxy(-0.5, 0.0, 0.5, 0.07, base + 0.18, base + 2.25, doorC);
    bxy(-0.36, 0.07, 0.36, 0.09, base + 0.4, base + 1.2, doorC.map(v => v * 0.82));
    bxy(-0.36, 0.07, 0.36, 0.09, base + 1.4, base + 2.05, archCol(0x24323c, 1));
    bxy(0.32, 0.07, 0.36, 0.14, base + 1.0, base + 1.08, archCol(0xc8b070, 1));
    bxy(0.75, -0.02, 1.15, 0.12, base + 0.9, base + 1.5, archCol(0xc8c4bc, 1));                 // coffret électrique
    bxy(-0.95, -0.02, -0.82, 0.14, base + 1.95, base + 2.17, archCol(0x2a2a2c, 1));              // applique
    bxy(-0.93, 0.1, -0.84, 0.16, base + 1.9, base + 1.95, archCol(0xf2e6c0, 1));
    bxy(-0.95, -0.01, -0.73, 0.03, base + 1.45, base + 1.62, archCol(0x2a4a7a, 1));              // plaque de numéro
    if (garDoor) {
      const gu = colPos(kg) - po, gw = Math.min(1.3, cw * 0.46);
      bxy(gu - gw, -0.02, gu + gw, 0.05, base, base + 2.3, archCol(0xdedad2, 1)); for (let k = 1; k < 5; k++) bxy(gu - gw, 0.05, gu + gw, 0.07, base + k * 0.46 - 0.02, base + k * 0.46, archCol(0xa8a49c, 1));
    }
  },
});
