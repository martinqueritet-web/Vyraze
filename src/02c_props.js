/* =====================================================================
   Module 02c : objets 3D CC0 (domaine public) décodés depuis PROP_DATA
   KayKit Furniture Bits / Restaurant Bits (Kay Lousberg) et Kenney Food Kit.
   Une géométrie par modèle (positions + couleurs par sommet), rendue en facettes
   avec un seul matériau partagé : tous les objets d'un intérieur tiennent en un appel de dessin.
   Échelles : KayKit ≈ 0,72 m par unité, Kenney ≈ 0,4.
   ===================================================================== */
const PropLib = {
  cache: new Map(), K: 0.72, N: 0.4,
  has(n) { return typeof PROP_DATA !== 'undefined' && !!PROP_DATA[n]; },
  dec(b64, T) { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new T(u.buffer); },
  /* géométrie de base : centrée en x/z, posée sur y = 0, à l'échelle réelle */
  geo(n) {
    let g = this.cache.get(n); if (g) return g;
    const d = PROP_DATA[n]; if (!d) return null;
    const q = this.dec(d.p, Int16Array), c = this.dec(d.c, Uint8Array), idx = this.dec(d.i, d.w === 4 ? Uint32Array : Uint16Array);
    const k = n.startsWith('kn_') ? this.N : this.K, cx = (d.mn[0] + d.mx[0]) / 2, cz = (d.mn[2] + d.mx[2]) / 2;
    const pos = new Float32Array(q.length);
    for (let i = 0; i < q.length; i += 3) for (let a = 0; a < 3; a++) { const t = (q[i + a] + 32767) / 65534, v = d.mn[a] + t * (d.mx[a] - d.mn[a]); pos[i + a] = (a === 0 ? v - cx : a === 1 ? v - d.mn[1] : v - cz) * k; }
    const col = new Float32Array(c.length); for (let i = 0; i < c.length; i++) { const v = c[i] / 255; col[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    g = g.toNonIndexed(); g.computeVertexNormals();   // normales par face (sommets non partagés après dé-indexation)
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.userData.size = [(d.mx[0] - d.mn[0]) * k, (d.mx[1] - d.mn[1]) * k, (d.mx[2] - d.mn[2]) * k];
    this.cache.set(n, g); return g;
  },
  size(n) { const g = this.geo(n); return g ? g.userData.size : [0, 0, 0]; },
};

/* v39 : objets photoréalistes Poly Haven (CC0) — PH_PROPS (vendor/ph_props.js).
   Positions quantifiées en mètres réels, normales lissées et UV dans un atlas WebP unique : un matériau texturé partagé. */
const PH_VAR = {   // variantes extraites d'un modèle (plusieurs plantes posées côte à côte dans le fichier source) : [modèle, x0, x1, z0, z1]
  ph_plant_a: ['ph_plant_anthurium', 0.7, 1.45, -0.4, 0.4], ph_plant_b: ['ph_plant_calathea', -1.35, -0.6, -0.4, 0.3], ph_plant_c: ['ph_plant_calathea', 0.75, 1.25, -0.3, 0.2],
};
const PH_SCALE = { ph_shelves: 0.1 };   // le fichier source des étagères est en décimètres
Object.assign(PropLib, {
  isPh(n) { return n.startsWith('ph_'); },
  hasPh(n) { return typeof PH_PROPS !== 'undefined' && !!(PH_PROPS.props[n] || PH_VAR[n]); },
  phMats() {
    if (this._phm) return this._phm;
    let t = null;
    if (typeof PH_PROPS !== 'undefined' && !HEADLESS) {
      const img = new Image(); t = new THREE.Texture(img); img.onload = () => { t.needsUpdate = true; }; img.src = PH_PROPS.atlas;
      t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.flipY = true;
    }
    const mk = (o) => new THREE.MeshStandardMaterial(Object.assign(t ? { map: t } : {}, { roughness: 0.7, metalness: 0.0, alphaTest: 0.5 }, o));
    return (this._phm = { solid: mk({}), leaf: mk({ side: THREE.DoubleSide, roughness: 0.55 }) });
  },
  phMat(n) { const v = PH_VAR[n], b = v ? v[0] : n; return PH_PROPS.props[b] && PH_PROPS.props[b].leaf ? this.phMats().leaf : this.phMats().solid; },
  phGeo(n) {
    let g = this.cache.get(n); if (g) return g;
    const v = PH_VAR[n], b = v ? v[0] : n, d = PH_PROPS.props[b]; if (!d) return null;
    const q = this.dec(d.p, Int16Array), nn = this.dec(d.n, Int8Array), tt = this.dec(d.t, Uint16Array);
    let idx = Array.from(this.dec(d.i, d.w === 4 ? Uint32Array : Uint16Array));
    const P = new Float32Array(q.length);
    for (let i = 0; i < q.length; i += 3) for (let a = 0; a < 3; a++) P[i + a] = d.mn[a] + (q[i + a] + 32767) / 65534 * (d.mx[a] - d.mn[a]);
    if (v) {   // garder les triangles dont le centre tombe dans la boîte de la variante
      const k = []; for (let i = 0; i < idx.length; i += 3) { let cx = 0, cz = 0; for (let j = 0; j < 3; j++) { cx += P[idx[i + j] * 3]; cz += P[idx[i + j] * 3 + 2]; } cx /= 3; cz /= 3; if (cx >= v[1] && cx <= v[2] && cz >= v[3] && cz <= v[4]) k.push(idx[i], idx[i + 1], idx[i + 2]); }
      idx = k;
    }
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const i of idx) for (let a = 0; a < 3; a++) { const x = P[i * 3 + a]; if (x < mn[a]) mn[a] = x; if (x > mx[a]) mx[a] = x; }
    const s = PH_SCALE[b] || 1, cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2;
    for (let i = 0; i < P.length; i += 3) { P[i] = (P[i] - cx) * s; P[i + 1] = (P[i + 1] - mn[1]) * s; P[i + 2] = (P[i + 2] - cz) * s; }
    const N = new Float32Array(nn.length); for (let i = 0; i < nn.length; i++) N[i] = nn[i] / 127;
    const T = new Float32Array(tt.length); for (let i = 0; i < tt.length; i++) T[i] = tt[i] / 65535;
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2));
    g.setIndex(new THREE.BufferAttribute(P.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
    if (v) g = g.toNonIndexed();   // retire les sommets inutilisés du calcul de bornes ; reste léger (quelques milliers de triangles)
    g.computeBoundingBox(); g.computeBoundingSphere();
    g.userData.size = [(mx[0] - mn[0]) * s, (mx[1] - mn[1]) * s, (mx[2] - mn[2]) * s]; g.userData.ph = true;
    this.cache.set(n, g); return g;
  },
});
{ const h = PropLib.has.bind(PropLib), gg = PropLib.geo.bind(PropLib);
  PropLib.has = (n) => PropLib.isPh(n) ? PropLib.hasPh(n) : h(n);
  PropLib.geo = (n) => PropLib.isPh(n) ? (PropLib.hasPh(n) ? PropLib.phGeo(n) : null) : (typeof PROP_DATA !== 'undefined' ? gg(n) : null);
  PropLib.mat = (n, def) => PropLib.isPh(n) ? PropLib.phMat(n) : def;
}
