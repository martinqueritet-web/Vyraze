/* =====================================================================
   Module 04r (v43) : immeubles en vraies pièces de façade (Poly Haven, CC0)
   - quartiers « américains » (est de la ville, zone industrielle) : immeubles d'habitation enduits
     et immeubles en briques de type entrepôt reconverti, montés à partir de vrais modules 3 × 3 m
     (murs percés, fenêtres avec cadres, appuis et vitrages, portes, devantures, socle, corniche, couronnement)
   - escaliers de secours en fer sur les façades en briques, descentes d'eau aux angles
   - près du joueur seulement (deux niveaux de détail) ; au-delà, la boîte texturée habituelle
   - derrière les ouvertures, la boîte du bâtiment passe en « pièces intérieures » (sa surface devient la vitre)
   ===================================================================== */
const KIT_R = 100, KIT_R0 = 40;          // portée des façades réelles ; détail complet en deçà de KIT_R0
const KitBld = {
  enabled: false, ready: false, scene: null, geos: {}, meshes: new Map(), mat: null, texD: null, texN: null,
  near: new Map(), sig: '', t: 0, stats: { blds: 0, inst: 0, tris: 0 },
  has() { return typeof KIT_BLD !== 'undefined'; },
  setup(renderer, scene) {
    this.scene = scene;
    if (!this.has() || HEADLESS || !renderer || !renderer.capabilities.isWebGL2) return;
    if (/[?&]kit=0/.test(location.search)) return;
    if ((DeviceProfile.probe().score < 2 || DeviceProfile.lowMem()) && !/[?&]kit=1/.test(location.search)) return;   // v46 : iPad / téléphones : pas de façades réelles (≈ 80 Mo de textures)   // appareils modestes : boîtes texturées seulement (mémoire graphique)
    this.enabled = true;
    this.L = KIT_BLD.layers.length;
    this.tint = KIT_BLD.layers.map(l => /plaster|_brick$/.test(l.name) ? 1 : 0);
    this.mean = KIT_BLD.layers.map((l, k) => new THREE.Vector4(0.5, 0.5, 0.5, this.tint[k]));
    this._imgs = KIT_BLD.layers.map(l => { const a = new Image(), n = new Image(); a.src = l.d; n.src = l.n; return [a, n]; });
    const S = KIT_BLD.size, NS = S / 2;
    this._A = new Uint8Array(S * S * 4 * this.L); this._N = new Uint8Array(NS * NS * 4 * this.L); this._done = 0;
  },
  /* préparation à l'écran de démarrage : une couche par étape */
  steps() {
    if (!this.enabled) return [];
    const out = [];
    for (let k = 0; k < this.L; k++) { const f = () => this._layer(k); f.wait = () => this._imgs[k][0].complete && this._imgs[k][1].complete; out.push(f); }
    out.push(() => this._upload());
    return out;
  },
  _layer(k) {
    const S = KIT_BLD.size, NS = S / 2, [a, n] = this._imgs[k];
    const cv = this._cv || (this._cv = document.createElement('canvas')), g = cv.getContext('2d', { willReadFrequently: true });
    cv.width = cv.height = S; g.clearRect(0, 0, S, S); g.drawImage(a, 0, 0, S, S); const D = g.getImageData(0, 0, S, S).data; this._A.set(D, k * S * S * 4);
    { let r = 0, gg = 0, bb = 0, c = 0; for (let i = 0; i < D.length; i += 4 * 97) { r += D[i]; gg += D[i + 1]; bb += D[i + 2]; c++; } const lin = (v) => Math.pow(v / c / 255, 2.2); this.mean[k].set(lin(r), lin(gg), lin(bb), this.tint[k]); }
    cv.width = cv.height = NS; g.clearRect(0, 0, NS, NS); g.drawImage(n, 0, 0, NS, NS); this._N.set(g.getImageData(0, 0, NS, NS).data, k * NS * NS * 4);
    this._done++;
  },
  _mk(data, size) {
    const t = new THREE.DataTexture2DArray(data, size, size, this.L);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    t.onUpdate = () => { t.image.data = null; t.onUpdate = null; };
    return t;
  },
  /* contexte WebGL restauré : couches refaites depuis les images gardées */
  rebuild() {
    if (!this.enabled || !this.ready) return;
    const S = KIT_BLD.size, NS = S / 2; this._A = new Uint8Array(S * S * 4 * this.L); this._N = new Uint8Array(NS * NS * 4 * this.L);
    for (let k = 0; k < this.L; k++) this._layer(k);
    const d = this.texD, n = this.texN, old = this.mat; this.ready = false; this._upload(); d.dispose(); n.dispose();
    if (old) old.dispose(); for (const m of this.meshes.values()) m.material = this.mat;
  },
  _upload() {
    if (!this.enabled || this.ready) return;
    if (this._done < this.L) for (let k = 0; k < this.L; k++) if (this._imgs[k][0].complete) this._layer(k);
    this.texD = this._mk(this._A, KIT_BLD.size); this.texN = this._mk(this._N, KIT_BLD.size / 2); this._A = this._N = null;
    this.mat = this.material(); this.ready = true;
  },
  /* matériau commun : couleur (tableau de textures), normales + rugosité + métal, teinte du mur par instance */
  material() {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
    const self = this;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uKD = { value: self.texD }; sh.uniforms.uKN = { value: self.texN }; sh.uniforms.uKM = { value: self.mean };
      sh.uniforms.uNight = U.night; sh.uniforms.uWet = U.wet;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aLay; varying float vLay; varying vec2 vKUv; varying vec3 vKW;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvKUv = uv; vLay = aLay;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n{ vec4 kw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nkw = instanceMatrix * kw;\n#endif\nvKW = (modelMatrix * kw).xyz; }');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          precision highp sampler2DArray;
          uniform sampler2DArray uKD; uniform sampler2DArray uKN; uniform vec4 uKM[${self.L}]; uniform float uNight; uniform float uWet;
          varying float vLay; varying vec2 vKUv; varying vec3 vKW;
          vec4 kN = vec4(0.5, 0.5, 0.8, 1.0);
          float kh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
          float kv(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(kh(i), kh(i + vec2(1.0, 0.0)), f.x), mix(kh(i + vec2(0.0, 1.0)), kh(i + vec2(1.0, 1.0)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `
          float lay = floor(vLay + 0.5);
          vec2 kuv = vec2(vKUv.x, 1.0 - vKUv.y);
          vec3 kc = texture(uKD, vec3(kuv, lay)).rgb; kc = pow(kc, vec3(2.2));   // octets sRGB → linéaire
          kN = texture(uKN, vec3(kuv, lay));
          vec4 km = uKM[int(lay)]; float tintK = km.a;
          #ifdef USE_COLOR
          kc = mix(kc, kc / max(km.rgb, vec3(0.03)) * vColor, tintK);   // mur : texture ramenée à sa moyenne puis teintée (couleur propre à l'immeuble)
          #endif
          // vieillissement propre à chaque façade : coulures sous les appuis et le couronnement, pied de mur plus sombre
          float age = kv(floor(vKW.xz / 13.0) * 1.7);
          float stk = smoothstep(0.55, 0.95, kv(vec2(vKW.x * 2.1 + vKW.z * 2.1, vKW.y * 0.09))) * (0.4 + 0.6 * age);
          float foot = 1.0 - smoothstep(0.1, 1.3, vKW.y);
          kc *= 1.0 - tintK * (0.16 * stk + 0.18 * foot);
          kc *= 1.0 - uWet * 0.25;
          diffuseColor.rgb = kc;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(kN.b, kN.b * 0.4, uWet);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = 1.0 - kN.a;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec3 mapN = vec3(kN.xy * 2.0 - 1.0, 0.0); mapN.z = sqrt(max(0.0, 1.0 - dot(mapN.xy, mapN.xy)));
            vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 st0 = dFdx(kuv), st1 = dFdy(kuv);
            vec3 N = normal, q1p = cross(q1, N), q0p = cross(N, q0);
            vec3 T = q1p * st0.x + q0p * st1.x, Bt = q1p * st0.y + q0p * st1.y;
            float det = max(dot(T, T), dot(Bt, Bt)); float sc = det == 0.0 ? 0.0 : inversesqrt(det);
            normal = normalize(mat3(T * sc, -Bt * sc, N) * mapN); }`);
    };
    m.customProgramCacheKey = () => 'kitBld';
    return m;
  },
  /* vitrages : verre sombre qui reflète le ciel, et derrière, une vraie pièce en perspective (« interior mapping » dans le repère du module 3 × 3 m) ;
     certaines pièces allumées le soir. Indépendant de la boîte du bâtiment. */
  glassMaterial() {
    const m = new THREE.MeshStandardMaterial({ color: 0x0c1116, roughness: 0.06, metalness: 0.75 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uNight = U.night;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vLP; varying vec3 vLC; varying vec3 vIT;')
        .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
          vLP = position; vLC = vec3(0.0); vIT = vec3(0.0);
          #ifdef USE_INSTANCING
          { vec3 c0 = instanceMatrix[0].xyz, c1 = instanceMatrix[1].xyz, c2 = instanceMatrix[2].xyz, T = instanceMatrix[3].xyz;
            vec3 dC = cameraPosition - T;   // maillage à l'origine du monde
            vLC = vec3(dot(c0, dC) / dot(c0, c0), dot(c1, dC) / dot(c1, c1), dot(c2, dC) / dot(c2, c2)); vIT = T; }
          #endif`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uNight; varying vec3 vLP; varying vec3 vLC; varying vec3 vIT; vec3 gRoom = vec3(0.0);
          float gh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          {
            vec3 V = normalize(vLP - vLC);                       // repère du module : x à droite, y en haut, z vers la rue
            float rw = 3.0, rh = 3.0, rd = 3.6, px = clamp(vLP.x, 0.001, 2.999), py = clamp(vLP.y, 0.001, 2.999);
            vec3 d = vec3(V.x, V.y, max(-V.z, 0.04));
            float tx = d.x > 0.0 ? (rw - px) / max(d.x, 1e-4) : px / max(-d.x, 1e-4);
            float ty = d.y > 0.0 ? (rh - py) / max(d.y, 1e-4) : py / max(-d.y, 1e-4);
            float tz = rd / d.z, tm = min(tx, min(ty, tz));
            vec3 hp = vec3(px, py, 0.0) + d * tm;
            float rnd = gh(floor(vIT.xz * 0.37) + floor(vIT.y / 3.0) * 7.1);
            vec3 wallC = mix(vec3(0.78, 0.72, 0.62), vec3(0.62, 0.66, 0.7), step(0.5, rnd)) * (0.75 + 0.3 * fract(rnd * 13.7));
            vec3 ic = wallC * 0.8;
            if (tm == tz) { ic = wallC; float furn = step(0.3, hp.x) * step(hp.x, 1.6 + fract(rnd * 5.1)) * step(hp.y, 0.8 + 0.6 * fract(rnd * 3.3)); ic = mix(ic, vec3(0.26, 0.18, 0.12) * (0.8 + 0.4 * fract(rnd * 9.0)), furn);
              float pic = step(0.6, fract(rnd * 7.3)) * step(1.7, hp.x) * step(hp.x, 2.4) * step(1.3, hp.y) * step(hp.y, 2.1); ic = mix(ic, vec3(0.2, 0.32, 0.45) * (0.6 + 0.8 * fract(rnd * 17.0)), pic); }
            else if (tm == ty) ic = d.y > 0.0 ? vec3(0.88, 0.87, 0.84) : mix(vec3(0.36, 0.25, 0.16), vec3(0.46, 0.45, 0.43), step(0.6, fract(rnd * 2.3)));
            ic *= 1.0 - 0.45 * clamp(hp.z / rd, 0.0, 1.0);
            float cur = fract(rnd * 31.7), fu = px / rw;
            float curtain = cur < 0.4 ? 1.0 - step(0.12 + 0.1 * cur, fu) * step(fu, 0.88 - 0.1 * cur) : 0.0;
            ic = mix(ic, mix(vec3(0.86, 0.83, 0.75), vec3(0.5, 0.4, 0.32), step(0.2, cur)), curtain);
            float lit = step(fract(rnd * 3.77), 0.32);
            float lamp = 0.5 + 0.7 * (1.0 - smoothstep(0.0, 1.6, length(vec2(hp.x - 1.5, hp.z - 1.6))));
            vec3 warm = fract(rnd * 5.3) < 0.7 ? vec3(1.0, 0.74, 0.45) : vec3(0.8, 0.88, 1.0);
            float fres = 0.25 + 0.75 * pow(1.0 - d.z, 3.0);
            gRoom = ic * ((1.0 - uNight) * 0.16 + lit * uNight * 0.95 * warm * lamp) * (1.0 - fres * 0.7);
          }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gRoom;');
    };
    m.customProgramCacheKey = () => 'kitGlass';
    return m;
  },
  geoGlass(key) {
    const k = key + '|g'; if (this.geos[k] !== undefined) return this.geos[k];
    const m = KIT_BLD.mods[key]; if (!m || !m.gl) return (this.geos[k] = null);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.dec(m.gl.p, Float32Array), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.dec(m.gl.nm, Int8Array), 3, true));
    g.setIndex(new THREE.BufferAttribute(this.dec(m.gl.i, Uint16Array), 1)); g.computeBoundingSphere();
    return (this.geos[k] = g);
  },
  dec(s, T) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); },
  geo(key, lod) {
    const k = key + '|' + lod; if (this.geos[k]) return this.geos[k];
    const m = KIT_BLD.mods[key]; if (!m) return null;
    const G = m.g[lod], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.dec(G.p, Float32Array), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.dec(G.nm, Int8Array), 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(this.dec(G.uv, Float32Array), 2));
    g.setAttribute('aLay', new THREE.BufferAttribute(new Float32Array(this.dec(G.l, Uint8Array)), 1));
    g.setIndex(new THREE.BufferAttribute(this.dec(G.i, Uint16Array), 1));
    g.computeBoundingSphere();
    return (this.geos[k] = g);
  },
  /* ---------- composition d'un bâtiment : liste de [pièce, matrice] (calculée une fois) ---------- */
  place(b) {
    if (b._kitP) return b._kitP;
    const P = [], kit = b.kit, n = b.kitN, R = rng(Math.floor(hash2(Math.round(b.x * 3), Math.round(b.z * 3), 7171) * 4294967295)), y0 = CURB;
    const off = 0.3, hx = b.w / 2 + off, hz = b.d / 2 + off;
    const m4 = new THREE.Matrix4();
    // faces : normale sortante, longueur ; repère local : x vers la droite vue de face, z vers l'extérieur
    const faces = [[1, 0, 2 * hz], [-1, 0, 2 * hz], [0, 1, 2 * hx], [0, -1, 2 * hx]];   // 0 : +x, 1 : -x, 2 : +z, 3 : -z (même ordre que b.front / acc.face)
    const front = b.acc ? b.acc.face : (b.front !== undefined ? b.front : (b.d > b.w ? 0 : 2));
    const wins = kit === 'apt' ? ['w_large', 'w_large2', 'w_double', 'w_double2', 'w_small', 'w_offset'] : ['w_tall1', 'w_tall1', 'w_large', 'w_double', 'w_medium'];
    const wA = pick(R, wins), wB = R() < 0.5 ? wA : pick(R, wins), shopRow = kit === 'apt' ? R() < 0.55 : R() < 0.35;
    const add = (key, ox, oy, oz, nx, nz, u, y, sx, sy = 1, sz = 1, dz = 0) => {
      const tx = nz, tz = -nx;   // tangente = Y × n
      const x = ox + tx * u + nx * dz, z = oz + tz * u + nz * dz;
      m4.set(tx * sx, 0, nx * sz, x, 0, sy, 0, y, tz * sx, 0, nz * sz, z, 0, 0, 0, 1);
      P.push([key, m4.toArray()]);
    };
    const fe = []; let feFace = -1;
    faces.forEach(([nx, nz, L], f) => {
      // origine = coin gauche vu de face : centre de la face − tangente × L/2 (tangente = (nz, −nx))
      const cx0 = b.x + nx * hx - nz * L / 2, cz0 = b.z + nz * hz + nx * L / 2;
      const nc = Math.max(1, Math.round(L / 3)), bay = L / nc, sx = bay / 3;
      const isFront = f === front, doorCol = Math.floor(nc / 2);
      let garageAt = -1; if (kit === 'fac' && !isFront && nc >= 4 && R() < 0.4) garageAt = 1 + Math.floor(R() * (nc - 3));
      for (let c = 0; c < nc; c++) {
        for (let r = 0; r < n; r++) {
          let key;
          if (r === 0) {
            if (garageAt >= 0 && (c === garageAt || c === garageAt + 1)) { if (c === garageAt) add(kit + ':d_garage', cx0, 0, cz0, nx, nz, c * bay, y0, sx); continue; }
            if (isFront && c === doorCol) key = 'd_main';
            else if (shopRow && isFront) key = kit === 'apt' ? pick(R, ['d_shop1', 'd_shop2', 'd_shop3', 'd_shop4']) : (R() < 0.5 ? 'd_shop1' : 'd_recess');
            else key = kit === 'apt' ? (R() < 0.75 ? 'w_small' : 'plain') : (R() < 0.7 ? 'w_medium' : 'plain');
          } else {
            const edge = (c === 0 || c === nc - 1) && nc > 3;
            key = (kit === 'apt' && edge && hash2(c, f, 31 + n) < 0.35) ? 'plain' : ((c + r) % 3 === 1 && wB !== wA ? wB : wA);
          }
          add(kit + ':' + key, cx0, 0, cz0, nx, nz, c * bay, y0 + r * 3, sx);
        }
        add(kit + ':base', cx0, 0, cz0, nx, nz, c * bay, y0 - 0.1, sx);
        if (kit === 'fac') for (let r = 1; r < n; r++) add('fac:cornice', cx0, 0, cz0, nx, nz, c * bay, y0 + r * 3 - 0.07, sx);
        else add('apt:cornice', cx0, 0, cz0, nx, nz, c * bay, y0 + 3 - 0.1, sx);
        // couronnement prolongé vers l'arrière jusqu'à la toiture (aucun jour visible d'en haut)
        if (kit === 'apt') { add('apt:crown', cx0, 0, cz0, nx, nz, c * bay, y0 + n * 3, sx, 1, 1.51, -0.169); }
        else add('fac:crown', cx0, 0, cz0, nx, nz, c * bay, y0 + n * 3, sx, 1, 2.6, -0.3);
      }
      // escalier de secours : façade en briques côté rue (pas l'entrée), à partir de 3 niveaux
      if (kit === 'fac' && n >= 3 && feFace < 0 && f !== front && nc >= 3 && R() < 0.8) {
        feFace = f; b._kitFE = f; const u = (Math.floor(nc / 2) - 1) * bay + bay - 2.4 + 0.0;
        for (let r = 1; r < n; r++) {
          const y = y0 + r * 3 - 0.75;
          add('fe:platform', cx0, 0, cz0, nx, nz, u, y, 1, 1, 1, 0.03); add('fe:railing', cx0, 0, cz0, nx, nz, u, y, 1, 1, 1, 0.03);
          if (r > 1) add('fe:stairs', cx0, 0, cz0, nx, nz, u, y - 3 + 0.05, 1, 0.75, 1, 0.03);
        }
        add('fe:ladder', cx0, 0, cz0, nx, nz, u - 2.2, y0 + 3 - 0.75 + 0.7 - 2.26, 1, 0.35, 1, 0.03);
      }
    });
    // descentes d'eau à deux angles opposés
    for (const [sxg, szg, f] of [[1, 1, 2], [-1, -1, 3]]) {
      const nx = faces[f][0], nz = faces[f][1], L = faces[f][2];
      const cx0 = b.x + nx * hx - nz * L / 2, cz0 = b.z + nz * hz + nx * L / 2, u = f === 2 ? 0.25 : 0.25;
      const top = y0 + n * 3 - 0.1;
      add('gt:pipe', cx0, 0, cz0, nx, nz, u, y0 + 0.25, 1, top - y0 - 0.6, 1, 0.02);
      add('gt:outlet', cx0, 0, cz0, nx, nz, u, y0 - 0.05, 1, 1, 1, 0.02);
      add('gt:bend', cx0, 0, cz0, nx, nz, u, top - 0.4, 1, 1, 1, 0.02);
    }
    return (b._kitP = P);
  },
  /* v43 : gouttières et descentes d'eau réelles sur les maisons proches (le long des égouts) */
  gutters(b) {
    if (b._gtP) return b._gtP;
    const P = [], m4 = new THREE.Matrix4();
    const add = (key, ox, oz, nx, nz, u, y, sx, sy = 1, dz = 0) => { const tx = nz, tz = -nx, x = ox + tx * u + nx * dz, z = oz + tz * u + nz * dz; m4.set(tx * sx, 0, nx, x, 0, sy, 0, y, tz * sx, 0, nz, z, 0, 0, 0, 1); P.push([key, m4.toArray()]); };
    const base = b.base !== undefined ? b.base : CURB, top = base + b.h + (b.ry0 || 0), ov = (b.ov || 0.8) / 2, hip = b.roof === 'hip' || b.hipR, hov = hip ? 0.45 : ov, alongX = b.w >= b.d;
    const sides = hip ? [0, 1, 2, 3] : alongX ? [2, 3] : [0, 1];
    for (const f of sides) {
      const nx = [1, -1, 0, 0][f], nz = [0, 0, 1, -1][f], ax = f >= 2, L = (ax ? b.w : b.d) + 2 * hov, hx = b.w / 2 + hov, hz = b.d / 2 + hov;
      const cx0 = b.x + nx * hx - nz * L / 2, cz0 = b.z + nz * hz + nx * L / 2;
      const ns = Math.max(1, Math.round(L / 1.51)), sx = L / (ns * 1.51);
      for (let k = 0; k < ns; k++) add('gt:gutter', cx0, cz0, nx, nz, (k + 1) * 1.51 * sx, top - 0.1, sx, 1, -0.02);
      if (b.garage || b.annex && b.h < 3) continue;
      const u = hov + 0.3, yb = base + 0.22, yt = top - 0.35;
      add('gt:pipe', cx0, cz0, nx, nz, u, yb, 1, yt - yb, -hov);
      add('gt:outlet', cx0, cz0, nx, nz, u, base - 0.02, 1, 1, -hov);
    }
    return (b._gtP = P);
  },
  /* teinte du mur (enduit coloré / briques plus ou moins rouges) ; le lointain reprend la même couleur */
  tintOf(b) {
    if (b._kitT) return b._kitT;
    const c = new THREE.Color(b.col).convertSRGBToLinear();
    if (b.kit === 'fac') { const k = KIT_BLD.layers.findIndex(l => /_brick$/.test(l.name)), m = this.mean[k]; const base = new THREE.Color(m.x, m.y, m.z); c.copy(base).lerp(c, 0.25).multiplyScalar(0.85 + 0.3 * hash2(Math.round(b.x), Math.round(b.z), 8181)); }
    return (b._kitT = c);
  },
  /* chaque 0,3 s : bâtiments à façade réelle autour de la caméra ; recopie des instances si l'ensemble change */
  update(dt, G) {
    if (!this.enabled || !this.ready || (G.mode === 'interior')) { U.kitR.value = 0; if (this.sig) this.clear(); return; }
    U.kitR.value = KIT_R - 12;
    this.t -= dt; if (this.t > 0) return; this.t = 0.25; this.scene = G.scene;
    const cp = G.camera.position, want = new Map();
    const i0 = Math.floor((cp.x - KIT_R) / B), i1 = Math.floor((cp.x + KIT_R) / B), j0 = Math.floor((cp.z - KIT_R) / B), j1 = Math.floor((cp.z + KIT_R) / B);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const p = World.blockPlan(i, j); if (!p) continue;
      for (const b of p.blds) {
        if (!b.kit) continue;
        const dx = Math.max(0, Math.abs(cp.x - b.x) - b.w / 2), dz = Math.max(0, Math.abs(cp.z - b.z) - b.d / 2), d = Math.hypot(dx, dz, Math.max(0, cp.y - b.h - 20));
        if (d > KIT_R) continue;   // la boîte passe en « pièces intérieures » à KIT_R − 12 m (shader) : la façade réelle est toujours déjà là
        const prev = this.near.get(b.id), l0 = prev && prev.lod === 0 ? KIT_R0 + 8 : KIT_R0;
        want.set(b.id, { b, lod: d < l0 ? 0 : 1 });
      }
    }
    // maisons proches : gouttières (pas de drapeau de boîte)
    const HR = 55, hi0 = Math.floor((cp.x - HR) / B), hi1 = Math.floor((cp.x + HR) / B), hj0 = Math.floor((cp.z - HR) / B), hj1 = Math.floor((cp.z + HR) / B);
    for (let i = hi0; i <= hi1; i++) for (let j = hj0; j <= hj1; j++) {
      const p = World.blockPlan(i, j); if (!p) continue;
      for (const b of p.blds) {
        if (b.style !== 3 || b.modern || b.roof === 'flat' || !(b.roof === 'gable' || b.roof === 'hip' || b.hipR)) continue;
        const d = Math.hypot(Math.max(0, Math.abs(cp.x - b.x) - b.w / 2), Math.max(0, Math.abs(cp.z - b.z) - b.d / 2));
        if (d < HR) want.set(b.id, { b, lod: 1, house: true });
      }
    }
    let sig = ''; for (const [id, w] of want) sig += id + w.lod + ';';
    const moved = !this._cp || Math.hypot(cp.x - this._cp.x, cp.y - this._cp.y, cp.z - this._cp.z) > 5;   // détail complet module par module autour de la caméra
    if (sig === this.sig && !moved) return;
    this._cp = cp.clone();
    this.near = want; this.sig = sig; this.rebuild();
  },
  clear() { this.near = new Map(); this.sig = ''; for (const m of this.meshes.values()) { m.count = 0; m.visible = false; } },
  rebuild() {
    const lists = new Map(); let tris = 0;
    const col = new THREE.Color();
    const white = new THREE.Color(1, 1, 1);
    for (const [, { b, lod, house }] of this.near) {
      const P = house ? this.gutters(b) : this.place(b), tint = house ? white : this.tintOf(b);
      const cp = this._cp || Game.camera.position;
      for (const [key, mtx] of P) {
        // détail complet seulement pour les modules à moins de KIT_R0 de la caméra (centre du module ≈ coin + 1,5 m)
        // menuiseries : toujours la version complète (la version allégée déformait les cadres) ; escaliers et gouttières : version allégée au-delà de KIT_R0
        let lk = 0;
        if (key.startsWith('gt:') || key.startsWith('fe:')) { const mx = mtx[12], my = mtx[13], mz = mtx[14]; if ((mx - cp.x) ** 2 + (my - cp.y) ** 2 + (mz - cp.z) ** 2 > KIT_R0 * KIT_R0) lk = 1; }
        const k = key + '|' + lk; let L = lists.get(k); if (!L) lists.set(k, L = []);
        L.push(mtx, tint);
        if (KIT_BLD.mods[key] && KIT_BLD.mods[key].gl) { const kg = key + '|g'; let Lg = lists.get(kg); if (!Lg) lists.set(kg, Lg = []); Lg.push(mtx, tint); }
      }
    }
    for (const m of this.meshes.values()) { m.count = 0; m.visible = false; }
    let inst = 0;
    for (const [k, L] of lists) {
      const [key, lod] = k.split('|'), n = L.length / 2;
      let m = this.meshes.get(k);
      if (!m || m.userData.cap < n) {
        if (m) { this.scene.remove(m); m.dispose && m.dispose(); }
        const g = lod === 'g' ? this.geoGlass(key) : this.geo(key, +lod); if (!g) continue;
        const cap = Math.max(16, Math.ceil(n * 1.5));
        m = new THREE.InstancedMesh(g, lod === 'g' ? (this.gmat || (this.gmat = this.glassMaterial())) : this.mat, cap); m.userData.cap = cap; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true;
        m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
        m.matrixAutoUpdate = false; this.scene.add(m); this.meshes.set(k, m);
      }
      const A = m.instanceMatrix.array, C = m.instanceColor.array;
      for (let i = 0; i < n; i++) { A.set(L[i * 2], i * 16); const c = L[i * 2 + 1]; C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b; }
      m.count = n; m.visible = true; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
      inst += n; tris += n * m.geometry.index.count / 3;
    }
    this.stats = { blds: this.near.size, inst, tris: Math.round(tris), meshes: [...this.meshes.values()].filter(m => m.visible).length };
  },
};
