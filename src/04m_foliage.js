/* =====================================================================
   Module 04m : haies et buissons en vrai feuillage (v30)
   - Texture de feuilles générée au démarrage (feuilles ovales, nervure, bords sombres, couleurs variées).
   - Le volume de la haie (bloc) reçoit cette texture en projection triplanaire, plus sombre : c'est l'intérieur
     ombragé du feuillage.
   - Par-dessus, des touffes de feuilles (trois plans croisés, découpés en alpha) couvrent toutes les faces :
     la silhouette n'est plus un bloc. Couleur de la haie, variée d'une touffe à l'autre, sommet plus clair,
     léger mouvement au vent. Seulement à moins de ~170 m (3 000 touffes au plus par secteur) ; au loin, le bloc texturé.
   Sources : haies des champs, séparations des jardins (campagne et ville), haies des îlots, massifs des jardinières.
   ===================================================================== */
const Foliage = {
  tex: null, mat: null, geo: null, boxMat: null, stats: { cards: 0 },
  init() {
    if (this.tex) return;
    // ---- texture : touffe de feuilles (RGBA) ----
    const S = 256, c = makeCanvas(S, S), g = c.getContext('2d'), R = rng(777);
    g.clearRect(0, 0, S, S);
    for (let k = 0; k < 150; k++) {
      const x = S * (0.08 + 0.84 * R()), y = S * (0.06 + 0.88 * R()), a = R() * Math.PI * 2, L = S * (0.07 + 0.06 * R()), W = L * (0.38 + 0.15 * R());
      const dc = Math.hypot(x - S / 2, y - S / 2) / (S / 2); if (dc > 1.0 && R() < 0.7) continue;
      const lum = 0.55 + 0.45 * R(), hue = R();
      const r = Math.round((70 + 40 * hue) * lum), gg = Math.round((118 + 50 * hue) * lum), b = Math.round((48 + 20 * hue) * lum);
      g.save(); g.translate(x, y); g.rotate(a);
      g.beginPath(); g.moveTo(-L / 2, 0); g.quadraticCurveTo(0, -W, L / 2, 0); g.quadraticCurveTo(0, W, -L / 2, 0); g.closePath();
      g.fillStyle = `rgb(${r},${gg},${b})`; g.fill();
      g.lineWidth = 1.2; g.strokeStyle = `rgba(${r * 0.45 | 0},${gg * 0.5 | 0},${b * 0.45 | 0},0.9)`; g.stroke();
      g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(L / 2 * 0.9, 0); g.lineWidth = 0.8; g.strokeStyle = `rgba(${Math.min(255, r * 1.35) | 0},${Math.min(255, gg * 1.3) | 0},${b},0.7)`; g.stroke();
      g.restore();
    }
    const t = this.tex = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    // ---- touffe : trois plans croisés (0,7 m) ----
    const P = [], UV = [], N = [];
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI / 3, cx = Math.cos(a) * 0.36, cz = Math.sin(a) * 0.36, tilt = k === 1 ? 0.25 : -0.12;
      const v = [[-cx, -0.32, -cz], [cx, -0.32, cz], [cx + tilt * cz, 0.36, cz - tilt * cx], [-cx + tilt * cz, 0.36, -cz - tilt * cx]];
      for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...v[i]); UV.push(i === 0 || i === 3 ? 0 : 1, i < 2 ? 0 : 1); N.push(0, 1, 0); }
    }
    const geo = this.geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    const m = this.mat = std({ color: 0xffffff, map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.82 }); m.alphaToCoverage = true;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = U.time;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
          { vec3 ip = instanceMatrix[3].xyz; float ph = ip.x * 0.7 + ip.z * 0.53; float k = max(0.0, position.y + 0.32);
            transformed.x += sin(uTime * 1.7 + ph) * 0.025 * k; transformed.z += cos(uTime * 1.3 + ph) * 0.02 * k; }
          #endif`);
      // éclairage doux : normale entre la face et la verticale (feuillage vu comme un volume)
      // couleur : celle de la haie (instance) modulée par la luminance des feuilles (la texture garde un peu sa teinte)
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  { float tl = dot(texelColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(vec3(tl), texelColor.rgb, 0.3) / 0.16; }');
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, 0.55));');
    };
    m.customProgramCacheKey = () => 'foliageCard';
    // ---- volume : feuilles en projection triplanaire, plus sombre (intérieur du feuillage) ----
    const bm = (mm) => {
      mm.onBeforeCompile = (sh) => {
        sh.uniforms.tLeaf = { value: t };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLfW; varying vec3 vLfN;')
          .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
            { vec4 lw = vec4(transformed, 1.0); vec3 ln = objectNormal;
            #ifdef USE_INSTANCING
            lw = instanceMatrix * lw; ln = mat3(instanceMatrix) * ln;
            #endif
            vLfW = (modelMatrix * lw).xyz; vLfN = normalize(mat3(modelMatrix) * ln); }`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tLeaf; varying vec3 vLfW; varying vec3 vLfN;')
          .replace('#include <color_fragment>', `#include <color_fragment>
            { vec3 an = abs(normalize(vLfN)); an /= (an.x + an.y + an.z);
              vec4 a = texture2D(tLeaf, vLfW.zy * 0.9) * an.x + texture2D(tLeaf, vLfW.xz * 0.9) * an.y + texture2D(tLeaf, vLfW.xy * 0.9) * an.z;
              vec4 b2 = texture2D(tLeaf, vLfW.zy * 0.37 + 0.5) * an.x + texture2D(tLeaf, vLfW.xz * 0.37 + 0.5) * an.y + texture2D(tLeaf, vLfW.xy * 0.37 + 0.5) * an.z;
              float cov = max(a.a, b2.a);
              vec3 leaf = mix(b2.rgb, a.rgb, a.a); leaf = mix(vec3(dot(leaf, vec3(0.3, 0.59, 0.11))), leaf, 0.3) / 0.16;
              diffuseColor.rgb *= mix(vec3(0.3), leaf * 0.6, cov); }`);
      };
      mm.customProgramCacheKey = () => 'foliageBox' + (mm.vertexColors ? 'v' : '');
      return mm;
    };
    this.boxMat = bm;
    bm(M.hedge);
    M.hedgeV = bm(std({ vertexColors: true, roughness: 0.92 }));
    bm(M.shrub);
  },
  warm(add) { this.init(); const m = new THREE.InstancedMesh(this.geo, this.mat, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.setColorAt(0, new THREE.Color(1, 1, 1)); add(m, 120); add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), M.hedgeV), 121); },
  /* un volume de feuillage (bloc posé en y0, tourné de ry) à habiller ; col = couleur linéaire [r,g,b] */
  add(ch, cx, y0, cz, w, h, d, ry, col) { (ch.foliage || (ch.foliage = [])).push([cx, y0, cz, w, h, d, ry || 0, col]); },
  /* touffes posées sur toutes les faces visibles des volumes du secteur (un seul maillage instancié) */
  flush(ch, CB, lod) {
    const L = ch.foliage; ch.foliage = null;
    if (!L || !L.length || lod) return;
    this.init();
    let area = 0; for (const b of L) area += b[3] * b[5] + 2 * (b[3] + b[5]) * b[4];
    const sp = Math.max(0.45, Math.sqrt(area / 3000)), out = [], R = rng(Math.floor(hash2(ch.cx, ch.cz, 4711) * 4294967295));
    for (const [cx, y0, cz, w, h, d, ry, col] of L) {
      const co = Math.cos(ry), si = Math.sin(ry);
      const put = (lx, ly, lz, top) => {
        const x = cx + lx * co + lz * si, z = cz - lx * si + lz * co, k = 0.8 + 0.4 * R() + (top ? 0.12 : 0);
        out.push([x, y0 + ly, z, 0.8 + 0.5 * R(), 0.75 + 0.5 * R(), 0.8 + 0.5 * R(), R() * 6.283, [col[0] * k, col[1] * k * 1.03, col[2] * k]]);
      };
      // dessus
      for (let a = -w / 2 + sp / 2; a < w / 2; a += sp) for (let b = -d / 2 + sp / 2; b < d / 2; b += sp) put(a + (R() - 0.5) * sp * 0.6, h + 0.02 - R() * 0.1, b + (R() - 0.5) * sp * 0.6, true);
      // côtés (débordent un peu : silhouette irrégulière)
      for (let y = sp * 0.6; y < h; y += sp) {
        for (let a = -w / 2 + sp / 2; a < w / 2; a += sp) { put(a + (R() - 0.5) * sp * 0.5, y, d / 2 + 0.06 * R(), false); put(a + (R() - 0.5) * sp * 0.5, y, -d / 2 - 0.06 * R(), false); }
        for (let b = -d / 2 + sp / 2; b < d / 2; b += sp) { put(w / 2 + 0.06 * R(), y, b + (R() - 0.5) * sp * 0.5, false); put(-w / 2 - 0.06 * R(), y, b + (R() - 0.5) * sp * 0.5, false); }
      }
    }
    if (!out.length) return;
    const x0 = ch.cx * CHUNK + CHUNK / 2, z0 = ch.cz * CHUNK + CHUNK / 2;
    const m = makeInstanced(this.geo, this.mat, out.length, x0, 10, z0, 200);
    out.forEach((t, k) => { setInst(m, k, t[0], t[1], t[2], t[3], t[4], t[5], t[6]); m.setColorAt(k, _col.setRGB(t[7][0], t[7][1], t[7][2])); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; fitInstanced(m);
    m.castShadow = false; m.receiveShadow = true; m.userData.foliage = true;
    ch.group.add(m); this.stats.cards += out.length; this.meshes.push(m);
  },
  /* touffes visibles seulement à moins de ~170 m (au-delà, le volume texturé suffit) */
  meshes: [], t: 0,
  update(dt, cam) {
    if ((this.t -= dt) > 0 || !cam) return; this.t = 0.3;
    const p = cam.position, R2 = 170 * 170;
    for (let i = this.meshes.length - 1; i >= 0; i--) {
      const m = this.meshes[i]; if (!m.parent) { this.meshes.splice(i, 1); continue; }
      const c = m.geometry.boundingSphere, v = (c.center.x - p.x) ** 2 + (c.center.z - p.z) ** 2 < R2 + c.radius * c.radius + 2 * 170 * c.radius;
      if (m.visible !== v) m.visible = v;
    }
  },
};
