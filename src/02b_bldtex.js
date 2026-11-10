/* ===================== Matériaux texturés des bâtiments =====================
   13 matériaux originaux (enduit, crépi, briques, pierre, béton, bardage, bac acier, tuiles,
   ardoise, gravier, moellons, aluminium) générés hors ligne par tools/textures/gen_textures.py.
   Au chargement : décodage des images, calcul des normales (relief), de la rugosité et de
   l'occlusion, puis envoi au GPU dans deux tableaux de textures (WebGL 2). Taille selon l'appareil :
   1024 px (ordinateur puissant), 512 px (téléphone, appareil moyen), 256 px (appareil faible).
   Sans WebGL 2, les façades gardent leur rendu procédural précédent. */
const BLD_MAT = {};   // nom → indice de couche
if (typeof BLD_TEX !== 'undefined') BLD_TEX.mats.forEach((m, k) => { BLD_MAT[m.name] = k; });
const BldTex = {
  kA: 'uBldA', kN: 'uBldN', kP: 'uMatP',
  src() { return typeof BLD_TEX !== 'undefined' ? BLD_TEX : null; },
  enabled: false, ready: false, size: 0, L: 0, texA: null, texN: null,
  params: [],            // par couche : [taille de tuile (m), teinte, luminance moyenne, relief]
  _imgs: [], _A: null, _N: null, _done: 0,
  /* uniformes partagés par tous les matériaux (remplacés en place quand les textures arrivent) */
  U: { uBldA: { value: null }, uBldN: { value: null }, uMatP: { value: [] } },
  setup(renderer) {
    const SRC = this.src(); if (!SRC) return;
    this.L = SRC.mats.length;
    for (let k = 0; k < 16; k++) this.U[this.kP].value.push(new THREE.Vector4(2, 1, 0.8, 1));
    SRC.mats.forEach((m, k) => this.U[this.kP].value[k].set(m.size, m.tint, 0.8, m.relief));
    if (HEADLESS || !renderer || !renderer.capabilities.isWebGL2) return;
    const sc = DeviceProfile.probe().score;
    this.size = (sc >= 3 && (!IS_PHONE || (navigator.deviceMemory || 0) >= 8)) ? 1024 : sc >= 1 ? 512 : 256;   // v38 : téléphones haut de gamme (≥ 8 Go annoncés) en pleine résolution
    if (/[?&]tex=(\d+)/.test(location.search)) this.size = +RegExp.$1;
    if (!this.size) return;
    this.enabled = true;
    // textures provisoires d'une couche neutre : les shaders se compilent tout de suite dans leur forme finale
    this.texA = this._mk(new Uint8Array(4 * this.L).fill(200), 1, false);
    this.texN = this._mk(new Uint8Array(4 * this.L).map((v, i) => [128, 128, 200, 255][i % 4]), 1, false);
    this.U[this.kA].value = this.texA; this.U[this.kN].value = this.texN;
    for (const m of SRC.mats) {
      const a = new Image(), h = new Image(); a.src = m.data; h.src = m.hgt;
      this._imgs.push([a, h]);
    }
  },
  _mk(data, size, mips) {
    const t = new THREE.DataTexture2DArray(data, size, size, this.L);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    t.generateMipmaps = !!mips; t.anisotropy = mips ? (this.size >= 1024 ? 8 : 4) : 1;
    t.needsUpdate = true;
    return t;
  },
  /* étapes de préparation (écran de démarrage) : une couche par étape, puis l'envoi au GPU */
  steps() {
    if (!this.enabled) return [];
    const S = [];
    for (let k = 0; k < this.L; k++) {
      const f = () => this._layer(k);
      f.wait = () => { const [a, h] = this._imgs[k]; return a.complete && h.complete; };
      S.push(f);
    }
    S.push(() => this._upload());
    return S;
  },
  _layer(k) {
    const S = this.size, m = this.src().mats[k], [ia, ih] = this._imgs[k];
    if (!this._A) { this._A = new Uint8Array(S * S * 4 * this.L); this._N = new Uint8Array(S * S * 4 * this.L); }
    const cv = this._cv || (this._cv = document.createElement('canvas')); cv.width = cv.height = S;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(ia, 0, 0, S, S); const A = g.getImageData(0, 0, S, S).data;
    g.drawImage(ih, 0, 0, S, S); const Hd = g.getImageData(0, 0, S, S).data;
    const off = k * S * S * 4, out = this._A, nrm = this._N;
    const H = new Float32Array(S * S), h0 = m.h0, h1 = m.h1;
    let lum = 0, lum2 = 0;
    for (let i = 0, j = 0; i < S * S; i++, j += 4) {
      out[off + j] = A[j]; out[off + j + 1] = A[j + 1]; out[off + j + 2] = A[j + 2]; out[off + j + 3] = 255;
      const lj = A[j] * 0.3 + A[j + 1] * 0.59 + A[j + 2] * 0.11; lum += lj; lum2 += (A[j] * A[j] * 0.3 + A[j + 1] * A[j + 1] * 0.59 + A[j + 2] * A[j + 2] * 0.11) / 255;
      H[i] = h0 + Hd[j] / 255 * (h1 - h0);
    }
    this.U[this.kP].value[k].z = this.linMean ? Math.sqrt(lum2 / (S * S) / 255) : lum / (S * S) / 255;   // sol : racine de la moyenne linéaire (les shaders divisent par z²)
    // relief : la hauteur couvre ~3 cm sur la tuile ; pente → normale (axe y de la normale = vers le haut du mur)
    const texel = m.size / S, depth = 0.06 * m.relief;
    // occlusion : creux par rapport à la moyenne locale (flou de boîte séparable, raccordable)
    const R = Math.max(2, Math.round(S / 96)), Bl = new Float32Array(S * S), T = new Float32Array(S * S);
    for (let y = 0; y < S; y++) { let acc = 0; for (let x = -R; x <= R; x++) acc += H[y * S + ((x + S) % S)]; for (let x = 0; x < S; x++) { T[y * S + x] = acc; acc += H[y * S + ((x + R + 1) % S)] - H[y * S + ((x - R + S) % S)]; } }
    for (let x = 0; x < S; x++) { let acc = 0; for (let y = -R; y <= R; y++) acc += T[((y + S) % S) * S + x]; for (let y = 0; y < S; y++) { Bl[y * S + x] = acc / ((2 * R + 1) * (2 * R + 1)); acc += T[((y + R + 1) % S) * S + x] - T[((y - R + S) % S) * S + x]; } }
    const rb = m.rough;
    for (let y = 0; y < S; y++) {
      const ym = ((y - 1 + S) % S) * S, yp = ((y + 1) % S) * S, yr = y * S;
      for (let x = 0; x < S; x++) {
        const xm = (x - 1 + S) % S, xp = (x + 1) % S;
        // Sobel
        const tl = H[ym + xm], tc = H[ym + x], tr = H[ym + xp], ml = H[yr + xm], mr = H[yr + xp], bl = H[yp + xm], bc = H[yp + x], br = H[yp + xp];
        const dx = ((tr + 2 * mr + br) - (tl + 2 * ml + bl)) / (8 * texel) * depth;
        const dy = ((bl + 2 * bc + br) - (tl + 2 * tc + tr)) / (8 * texel) * depth;   // y image vers le bas
        let nx = -dx, ny = dy, nz = 1; const il = 1 / Math.hypot(nx, ny, nz); nx *= il; ny *= il; nz *= il;
        const i = yr + x, cav = Math.max(0, Bl[i] - H[i]);
        const ao = Math.max(0.35, 1 - cav * 5.5);
        const rough = Math.min(1, Math.max(0.05, rb + cav * 0.8 - (H[i] - Bl[i]) * 0.3));
        const j = off + i * 4;
        nrm[j] = (nx * 0.5 + 0.5) * 255; nrm[j + 1] = (ny * 0.5 + 0.5) * 255; nrm[j + 2] = rough * 255; nrm[j + 3] = ao * 255;
      }
    }
    this._done++;
  },
  _upload() {
    if (this._done < this.L) return;
    const S = this.size;
    const a = this._mk(this._A, S, true), n = this._mk(this._N, S, true);
    // une fois envoyées au GPU, les données ne sont plus gardées en mémoire (reconstruites si le contexte est perdu)
    const drop = (t) => { t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; };
    drop(a); drop(n);
    if (this.texA) this.texA.dispose(); if (this.texN) this.texN.dispose();
    this.texA = a; this.texN = n; this.U[this.kA].value = a; this.U[this.kN].value = n;
    this._A = this._N = null; this._done = 0; this.ready = true;
  },
  /* contexte WebGL restauré : on refait les couches (les images décodées sont gardées) */
  rebuild() {
    if (!this.enabled) return;
    for (let k = 0; k < this.L; k++) this._layer(k);
    this._upload();
  },
  /* code GLSL commun (fragment) */
  glsl() {
    return `
#if __VERSION__ >= 300
#define BLD_TEX 1
precision highp sampler2DArray;
uniform sampler2DArray uBldA; uniform sampler2DArray uBldN; uniform vec4 uMatP[16];
#endif`;
  },
};

/* choix du matériau d'un bâtiment (déterministe) */
function bldMatFor(b) {
  if (b.mat !== undefined && typeof b.mat === 'string') return BLD_MAT[b.mat] !== undefined ? BLD_MAT[b.mat] : 0;
  const r = hash2(Math.round(b.x * 7), Math.round(b.z * 7), 4242);
  const P = (list) => { let acc = 0; for (const [n, w] of list) { acc += w; if (r < acc) return BLD_MAT[n]; } return BLD_MAT[list[list.length - 1][0]]; };
  const st = b.style, fv = b._fv;
  if (BLD_MAT.enduit === undefined) return 0;
  if (st === 0) return BLD_MAT.alu;
  if (st !== 4 && World.inCity2 && World.inCity2(b.x, b.z)) return fv === 2 && st === 2 ? BLD_MAT.brique_cl : P([['enduit', 0.68], ['crepi', 0.22], ['pierre', 0.1]]);
  if (st === 4) return b.w * b.d < 12 ? BLD_MAT.bardage : P([['bac_acier', 0.6], ['beton', 0.25], ['bardage', 0.15]]);
  if (st === 2) { if (fv === 2) return r < 0.6 ? BLD_MAT.brique : BLD_MAT.brique_cl; if (fv === 3) return BLD_MAT.beton; return P([['enduit', 0.55], ['beton', 0.25], ['crepi', 0.2]]); }
  // v43 : ouest de la ville : immeubles parisiens en pierre de taille
  if ((st === 1 || st === 2) && b.x < 150 && !b.kit && World.urb(b.x, b.z) < CITY_R && fv !== 2) return P([['pierre', 0.62], ['enduit', 0.3], ['brique_cl', 0.08]]);
  if (st === 1) return b.old ? P([['pierre', 0.45], ['enduit', 0.3], ['brique', 0.15], ['brique_cl', 0.1]]) : P([['enduit', 0.4], ['pierre', 0.25], ['beton', 0.2], ['brique', 0.15]]);
  // maisons
  return P([['enduit', 0.42], ['crepi', 0.26], ['brique', 0.08], ['brique_cl', 0.07], ['pierre', 0.09], ['bardage', 0.03], ['moellons', 0.05]]);
}

/* toits à deux et quatre pans : tuiles romanes ou ardoises selon la couleur du toit, pignons enduits.
   Les coordonnées de texture viennent de la position dans le monde (pas d'UV dans la géométrie),
   orientées selon la pente de chaque pan : les rangs de tuiles restent horizontaux. */
function texRoof(m) {
  m.onBeforeCompile = (sh) => {
    if (!BldTex.enabled) return;
    sh.uniforms.uBldA = BldTex.U.uBldA; sh.uniforms.uBldN = BldTex.U.uBldN; sh.uniforms.uMatP = BldTex.U.uMatP;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRW; varying vec3 vRN;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        { vec4 rwp = vec4(transformed, 1.0); vec3 on = objectNormal;
          #ifdef USE_INSTANCING
          rwp = instanceMatrix * rwp;
          mat3 im = mat3(instanceMatrix);
          on = im * (objectNormal / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2])));
          #endif
          vRW = (modelMatrix * rwp).xyz; vRN = normalize(mat3(modelMatrix) * on); }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRW; varying vec3 vRN;' + BldTex.glsl() + '\nvec3 rT = vec3(1.0, 0.0, 0.0); vec3 rU = vec3(0.0, 1.0, 0.0); vec3 rN = vec3(0.0, 0.0, 1.0); vec3 rTN = vec3(0.0, 0.0, 1.0); float rRough = 0.8; float rK = 0.0;\nfloat rH(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }\nfloat rV(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rH(i), rH(i + vec2(1.0, 0.0)), f.x), mix(rH(i + vec2(0.0, 1.0)), rH(i + vec2(1.0, 1.0)), f.x), f.y); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
        #ifdef BLD_TEX
        {
          vec3 fn = normalize(vRN);
          float vert = 1.0 - step(0.12, fn.y);   // v31 : brisis des mansardes (très raides) en ardoise
          vec3 tU = vec3(-fn.z, 0.0, fn.x); float tl = length(tU); tU = tl > 1e-4 ? tU / tl : vec3(1.0, 0.0, 0.0);
          vec3 up = vert > 0.5 ? vec3(0.0, 1.0, 0.0) : normalize(cross(fn, tU));
          if (up.y < 0.0) { up = -up; tU = -tU; }
          vec3 rc = diffuseColor.rgb;
          float slate = step(rc.r - rc.b, 0.07);
          float shing = step(0.015, rc.g - rc.r) * step(0.5, float(${BLD_MAT.bardeaux !== undefined ? 1 : 0}));   // v43 : bardeaux (maisons américaines) : couleur légèrement verte
          float zincK = step(0.05, rc.b - rc.r) * step(0.5, float(${BLD_MAT.zinc !== undefined ? 1 : 0}));       // v43 : zinc (toits parisiens) : couleur bleutée
          float lay = vert > 0.5 ? float(${BLD_MAT.enduit}) : (shing > 0.5 ? float(${BLD_MAT.bardeaux || 0}) : (zincK > 0.5 ? float(${BLD_MAT.zinc || 0}) : (slate > 0.5 ? float(${BLD_MAT.ardoise}) : float(${BLD_MAT.tuiles}))));
          vec4 mp = uMatP[int(lay + 0.5)];
          vec2 tuv = vec2(dot(vRW, tU), -dot(vRW, up)) / mp.x;
          vec4 ta = texture(uBldA, vec3(tuv, lay));
          vec4 tn = texture(uBldN, vec3(tuv, lay));
          vec3 tintC = vert > 0.5 ? vec3(0.86, 0.82, 0.74) : (shing > 0.5 ? vec3(dot(rc, vec3(0.3, 0.59, 0.11))) * vec3(1.04, 1.0, 0.95) * 1.1 : (zincK > 0.5 ? vec3(0.5, 0.54, 0.58) : (slate > 0.5 ? rc * 0.6 : rc)));
          vec3 c = mix(ta.rgb, tintC * ta.rgb / max(mp.z, 0.05), mp.y) * mix(1.0, tn.a, 0.85) * (vert > 0.5 ? 0.9 : 0.62);
          // v35 : toit vieilli comme un vrai : tuiles de teintes légèrement différentes, lichens et mousses (surtout sur le
          // versant nord et vers l'égout), coulures noires dans le sens de la pente, chaque toit plus ou moins âgé
          if (vert < 0.5) {
            vec2 rp = vec2(dot(vRW, tU), dot(vRW, up));
            float dR = length(vRW - cameraPosition), fine = 1.0 - smoothstep(60.0, 160.0, dR);
            float age = rH(floor(vRW.xz / 9.0) + 0.5);
            c *= 0.9 + 0.2 * mix(0.5, rV(rp * vec2(3.2, 2.9)), fine);
            float north = smoothstep(-0.3, 0.7, -fn.z);
            float lich = smoothstep(0.6, 0.82, rV(rp * 1.4 + 7.0)) * (0.35 + 0.65 * rV(rp * 0.23)) * (0.4 + 0.6 * north) * age;
            vec3 lc = slate > 0.5 ? vec3(0.62, 0.63, 0.58) : vec3(0.42, 0.44, 0.24);
            lich *= 1.0 - 0.8 * zincK;   // le zinc ne se couvre pas de lichens
            c = mix(c, lc * (0.8 + 0.3 * rV(rp * 5.0)), clamp(lich * 0.75, 0.0, 0.75));
            float stk = smoothstep(0.55, 0.9, rV(vec2(rp.x * 3.5, rp.y * 0.18))) * (0.3 + 0.7 * age);
            c *= 1.0 - 0.22 * stk;
            c *= mix(1.0, 0.82 + 0.1 * rV(rp * 0.4), age);
          }
          diffuseColor.rgb = c;
          vec2 nxy = tn.rg * 2.0 - 1.0; rTN = vec3(nxy, sqrt(max(0.0, 1.0 - dot(nxy, nxy))));
          rT = tU; rU = up; rN = fn; rRough = tn.b;
          rK = 1.0 - smoothstep(250.0, 700.0, length(vRW - cameraPosition));
        }
        #endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        #ifdef BLD_TEX
        roughnessFactor = max(rRough, 0.82);
        #endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #ifdef BLD_TEX
        reflectedLight.indirectSpecular *= 0.3; reflectedLight.directSpecular *= 0.35;
        #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef BLD_TEX
        { vec3 Nw = normalize(rT * rTN.x + rU * rTN.y + rN * rTN.z); vec3 Nv = normalize((viewMatrix * vec4(Nw, 0.0)).xyz); vec3 Fv = normalize((viewMatrix * vec4(rN, 0.0)).xyz); normal = normalize(mix(Fv, Nv, rK)); }
        #endif`);
  };
  m.extensions = { derivatives: true };
  m.customProgramCacheKey = () => 'roof' + (BldTex.enabled ? 't' : '');
  return m;
}

/* maçonnerie posée par le code (églises, chapelles) : projection plane selon l'axe dominant de la normale,
   teinte venant de la couleur des sommets (pierre claire, pierre sombre, baies) */
function texPlanar(m, layer) {
  m.onBeforeCompile = (sh) => {
    if (!BldTex.enabled) return;
    sh.uniforms.uBldA = BldTex.U.uBldA; sh.uniforms.uBldN = BldTex.U.uBldN; sh.uniforms.uMatP = BldTex.U.uMatP;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPW; varying vec3 vPN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvPW = (modelMatrix * vec4(transformed, 1.0)).xyz; vPN = normalize(mat3(modelMatrix) * objectNormal);');
    const L = BLD_MAT[layer];
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPW; varying vec3 vPN;' + BldTex.glsl() + '\nvec3 pT = vec3(1.0, 0.0, 0.0); vec3 pU = vec3(0.0, 1.0, 0.0); vec3 pTN = vec3(0.0, 0.0, 1.0); float pR = 0.9; float pK = 0.0;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        #ifdef BLD_TEX
        {
          vec3 an = abs(vPN); vec4 mp = uMatP[${L}];
          vec2 uv; 
          if (an.y > max(an.x, an.z)) { uv = vPW.xz; pT = vec3(1.0, 0.0, 0.0); pU = vec3(0.0, 0.0, -1.0); }
          else if (an.x > an.z) { uv = vec2(vPW.z, -vPW.y); pT = vec3(0.0, 0.0, 1.0); pU = vec3(0.0, 1.0, 0.0); }
          else { uv = vec2(vPW.x, -vPW.y); pT = vec3(1.0, 0.0, 0.0); pU = vec3(0.0, 1.0, 0.0); }
          uv /= mp.x;
          vec4 ta = texture(uBldA, vec3(uv, float(${L}))); vec4 tn = texture(uBldN, vec3(uv, float(${L})));
          float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          float stone = step(0.25, lum);   // les baies (sombres) restent lisses
          vec3 c = diffuseColor.rgb * ta.rgb / max(mp.z, 0.05) * mix(1.0, tn.a, 0.85);
          diffuseColor.rgb = mix(diffuseColor.rgb, c, stone);
          vec2 nxy = tn.rg * 2.0 - 1.0; pTN = vec3(nxy, sqrt(max(0.0, 1.0 - dot(nxy, nxy))));
          pR = tn.b; pK = stone * (1.0 - smoothstep(150.0, 450.0, length(vPW - cameraPosition)));
        }
        #endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        #ifdef BLD_TEX
        roughnessFactor = mix(roughnessFactor, max(pR, 0.75), pK);
        #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef BLD_TEX
        if (pK > 0.001) { vec3 Nw = normalize(pT * pTN.x + pU * pTN.y + normalize(vPN) * pTN.z); normal = normalize(mix(normal, normalize((viewMatrix * vec4(Nw, 0.0)).xyz), pK)); }
        #endif`);
  };
  m.customProgramCacheKey = () => 'planar' + layer + (BldTex.enabled ? 't' : '');
  return m;
}

/* v29 : textures de sol (herbe, terre, roche, éboulis, asphalte, dalles, sable) — même mécanique que les façades */
const GND_MAT = {};
if (typeof GND_TEX !== 'undefined') GND_TEX.mats.forEach((m, k) => { GND_MAT[m.name] = k; });
const GndTex = Object.assign({}, BldTex, {
  enabled: false, ready: false, size: 0, L: 0, texA: null, texN: null, params: [], _imgs: [], _A: null, _N: null, _done: 0, _cv: null,
  kA: 'uGndA', kN: 'uGndN', kP: 'uGndP', linMean: true,
  U: { uGndA: { value: null }, uGndN: { value: null }, uGndP: { value: [] } },
  src() { return typeof GND_TEX !== 'undefined' ? GND_TEX : null; },
  glsl() {
    return `
#if __VERSION__ >= 300
#define GND_TEX 1
precision highp sampler2DArray;
uniform sampler2DArray uGndA; uniform sampler2DArray uGndN; uniform vec4 uGndP[16];
#endif`;
  },
});
