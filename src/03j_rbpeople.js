/* =====================================================================
   Module 03j (v41) : personnes réelles numérisées — avatars Microsoft Rocketbox (MIT)
   65 avatars (passants, tenues de ville et de bureau, police, pilotes, cuisinière,
   soignants, agents de sécurité, ouvriers, livreur, sportifs) : vraies textures
   de peau, de vêtements et de cheveux (atlas WebP), maillages repliés hors ligne
   sur le squelette du jeu (tools/rocketbox). Ils utilisent exactement les mêmes
   poses que les personnages MakeHuman (texture des os, foule instanciée) :
   marche, course, conversation, assis, chute, danse… Un appel de dessin par
   avatar visible et par niveau de détail. Les personnes âgées restent MakeHuman.
   ===================================================================== */
const RBLib = {
  ready: false, geos: [], tex: [],
  has() { return typeof RB_PEOPLE !== 'undefined' && HumanLib.supported(); },
  dec(b64, T) { return HumanLib.dec(b64, T); },
  /* répertoire : indices des avatars par catégorie (« Female_Adult », « Police_Male »…) */
  idx: null,
  index() {
    if (this.idx) return this.idx;
    const I = this.idx = {}; if (typeof RB_PEOPLE === 'undefined') return I;
    RB_PEOPLE.av.forEach((a, i) => (I[a.k] = I[a.k] || []).push(i));
    return I;
  },
  pool(kind, female) { const I = this.index(), F = female ? 'Female' : 'Male', O = female ? 'Male' : 'Female'; return I[kind + '_' + F] || I[F + '_' + kind] || I[kind + '_' + O] || I[O + '_' + kind] || []; },
  geo(i) {
    let G = this.geos[i]; if (G) return G;
    const a = RB_PEOPLE.av[i], q = this.dec(a.p, Int16Array), n = q.length / 3, pos = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) for (let c = 0; c < 3; c++) pos[v * 3 + c] = a.mn[c] + (q[v * 3 + c] + 32767) / 65534 * (a.mx[c] - a.mn[c]);
    const s8 = this.dec(a.s, Uint8Array), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
    for (let v = 0; v < n; v++) for (let j = 0; j < 4; j++) { si[v * 4 + j] = s8[v * 8 + j]; sw[v * 4 + j] = s8[v * 8 + 4 + j]; }
    const A = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(this.dec(a.q, Int8Array), 3, true), uv: new THREE.BufferAttribute(this.dec(a.t, Uint16Array), 2, true), skinIndex: new THREE.BufferAttribute(si, 4), skinWeight: new THREE.BufferAttribute(sw, 4, true) };
    G = this.geos[i] = a.l.map(l => { const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setIndex(new THREE.BufferAttribute(this.dec(l, Uint16Array), 1)); return g; });
    return G;
  },
  /* v46 : tablettes, téléphones et appareils modestes : atlas 2048 px (4 × moins de mémoire, l'iPad ne ferme plus la page) */
  atlas(k) {
    let t = this.tex[k]; if (t) return t;
    t = this.tex[k] = new THREE.Texture();
    if (!HEADLESS) { const img = new Image(); img.onload = () => { t.image = img; t.needsUpdate = true; }; img.src = (rbSmallTex() && RB_PEOPLE.atlasesS && RB_PEOPLE.atlasesS[k]) || RB_PEOPLE.atlases[k]; }
    t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.flipY = true;
    return t;
  },
  /* skinning par la texture des os de la foule (même calcul que les personnages MakeHuman, sans morphes ni vêtements peints) */
  patch(sh, tex) {
    sh.uniforms.uBones = { value: tex }; sh.uniforms.uTexH = { value: tex.image.height };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 skinIndex; attribute vec4 skinWeight; attribute float aSlot;
        uniform sampler2D uBones; uniform float uTexH;
        vec4 hTex(float x) { return texture2D(uBones, vec2((x + 0.5) / ${H_TEXW}.0, (aSlot + 0.5) / uTexH)); }
        mat4 hBone(float b) { float x = b * 4.0; return mat4(hTex(x), hTex(x + 1.0), hTex(x + 2.0), hTex(x + 3.0)); }`)
      .replace('#include <skinbase_vertex>', 'mat4 hSk = hBone(skinIndex.x) * skinWeight.x + hBone(skinIndex.y) * skinWeight.y + hBone(skinIndex.z) * skinWeight.z + hBone(skinIndex.w) * skinWeight.w;')
      .replace('#include <skinnormal_vertex>', 'objectNormal = (hSk * vec4(objectNormal, 0.0)).xyz;')
      .replace('#include <begin_vertex>', 'vec3 transformed = (hSk * vec4(position, 1.0)).xyz;')
      .replace('#include <skinning_vertex>', '');
  },
  materials(crowd, k) {
    const M = crowd.rbMats || (crowd.rbMats = []);
    if (M[k]) return M[k];
    const map = this.atlas(k), self = this;
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.72, metalness: 0, alphaTest: 0.45, side: THREE.FrontSide });
    m.onBeforeCompile = (sh) => self.patch(sh, crowd.tex);
    m.customProgramCacheKey = () => 'rbHuman';
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.45 });
    d.onBeforeCompile = (sh) => self.patch(sh, crowd.tex);
    d.customProgramCacheKey = () => 'rbHumanD';
    return (M[k] = { m, d });
  },
};

/* choix d'un avatar (graine propre : ne change rien au reste de l'apparence) */
const RB_CIVIL = { F: [['Adult', 10], ['Business', 3], ['Sports', 0.6]], M: [['Adult', 10], ['Business', 3], ['Sports', 0.6], ['Delivery', 0.3], ['Construction', 0.4]] };
function rbPick(seed, female, kind) {
  if (!RBLib.has()) return -1;
  const R = rng(((seed >>> 0) ^ 0x9e3779b9) >>> 0); R();
  let L = kind ? RBLib.pool(kind, female) : [];
  if (!L.length) {
    const opts = RB_CIVIL[female ? 'F' : 'M'].map(([k, w]) => [RBLib.pool(k, female).filter(i => !!RB_PEOPLE.av[i].f === !!female), w]).filter(o => o[0].length);
    let tot = 0; for (const o of opts) tot += o[1]; let r = R() * tot;
    for (const [P, w] of opts) { r -= w; if (r <= 0) { L = P; break; } } if (!L.length && opts.length) L = opts[0][0];
  }
  return L.length ? L[Math.floor(R() * L.length)] : -1;
}
/* l'avatar choisi décide du sexe ; accessoires de tête retirés (cheveux du modèle) ; sac, sac à dos, téléphone conservés */
function rbAssign(a, seed, kind) {
  if (kind === 'Police' && a.female) { a.rb = -1; return a; }   // pas d'agente en tenue de patrouille dans la bibliothèque : personnage MakeHuman
  a.rb = rbPick(seed, a.female, kind);
  if (a.rb < 0) return a;
  a.female = !!RB_PEOPLE.av[a.rb].f;
  if (!a.female) a.skirt = false;
  return rbApply(a);
}
/* accessoires portés par la tête (cheveux du modèle) : retirés ; sac, sac à dos, téléphone conservés */
function rbApply(a) {
  if (a.rb < 0) return a;
  a.hat = ''; a.glasses = false; a.scarf = false; if (a.hairStyle === 'bun') a.hairStyle = 'long';
  return a;
}

/* ---------- foule : maillages Rocketbox à côté des maillages MakeHuman ---------- */
{
  const P = HumanCrowd.prototype, alloc0 = P.alloc, setSh0 = P.setShadows;
  P.alloc = function (app) {
    const s = alloc0.call(this, app); if (s < 0) return s;
    const rb = app && app.rb >= 0 && RBLib.has() ? app.rb : -1;
    this.rbOf = this.rbOf || new Int16Array(this.cap).fill(-1); this.rbOf[s] = rb;
    if (rb >= 0) this.rbMeshes(rb);
    return s;
  };
  P.rbMeshes = function (i) {
    const R = this.rbM || (this.rbM = new Map()); let L = R.get(i); if (L) return L;
    const a = RB_PEOPLE.av[i], mt = RBLib.materials(this, a.a);
    L = RBLib.geo(i).map((g0, k) => {
      const g = new THREE.InstancedBufferGeometry(); for (const n in g0.attributes) g.setAttribute(n, g0.attributes[n]); g.setIndex(g0.index); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
      const sl = new THREE.InstancedBufferAttribute(new Float32Array(this.cap), 1); sl.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aSlot', sl); g.instanceCount = 0;
      const m = new THREE.Mesh(g, mt.m); m.customDepthMaterial = mt.d; m.frustumCulled = false; m.castShadow = this.shadowsOn !== false && k < 2; m.receiveShadow = true; m.visible = false;
      this.group.add(m); return m;
    });
    R.set(i, L); return L;
  };
  P.setShadows = function (on) { setSh0.call(this, on); this.shadowsOn = on; if (this.rbM) for (const L of this.rbM.values()) L.forEach((m, k) => m.castShadow = on && k < 2); };
  P.commit = function () {
    const cam = this.camPos || (typeof Game !== 'undefined' && Game.camera ? Game.camera.position : null);
    const n0 = [0, 0, 0], A = this.meshes.map(m => m.geometry.attributes.aSlot.array);
    const RB = this.rbM, rbN = RB ? new Map() : null; if (RB) for (const [i, L] of RB) rbN.set(i, [0, 0, 0]);
    let fx = 0, fz = 0; if (cam && this.cap > 1) { if (this.camFwd) _hv2.copy(this.camFwd); else Game.camera.getWorldDirection(_hv2); const l = Math.hypot(_hv2.x, _hv2.z) || 1; fx = _hv2.x / l; fz = _hv2.z / l; }
    const d0 = this.lo ? -1 : 11 * 11, d1 = 28 * 28;
    for (let s = 0; s < this.used; s++) {
      if (this.isFree[s] || !this.people[s] || !this.people[s].posed) continue;
      let k = this.lo ? 1 : 0;
      if (cam) { const gp = this.group.position, dx = this.pos[s * 3] + gp.x - cam.x, dz = this.pos[s * 3 + 2] + gp.z - cam.z, d2 = dx * dx + dz * dz; k = d2 < d0 ? 0 : d2 < d1 ? 1 : 2; if (d2 > 25 && dx * fx + dz * fz < -Math.sqrt(d2) * 0.3) continue; }
      const rb = this.rbOf ? this.rbOf[s] : -1;
      if (rb >= 0) { const L = RB.get(rb), c = rbN.get(rb); L[k].geometry.attributes.aSlot.array[c[k]++] = s; }
      else A[k][n0[k]++] = s;
    }
    this.meshes.forEach((m, k) => { m.geometry.instanceCount = n0[k]; m.geometry.attributes.aSlot.needsUpdate = true; m.visible = n0[k] > 0; });
    if (RB) for (const [i, L] of RB) { const c = rbN.get(i); L.forEach((m, k) => { m.geometry.instanceCount = c[k]; m.visible = c[k] > 0; if (c[k]) m.geometry.attributes.aSlot.needsUpdate = true; }); }
    for (const n in this.accM) { const m = this.accM[n], on = this.accOn[n]; let any = false; for (let i = 0; i < this.used && !any; i++) if (on[i]) any = true; m.visible = any; if (any) { m.count = this.used; m.instanceMatrix.needsUpdate = true; } }
    this.tex.needsUpdate = true;
  };
}
/* skinning sur CPU d'un avatar (tests : pieds au sol, taille) — même calcul que le shader */
RBLib.cpuSkin = function (cr, slot, stride = 1) {
  const i = cr.rbOf ? cr.rbOf[slot] : -1; if (i < 0) return HumanLib.cpuSkin(cr, slot, stride);
  const g = this.geo(i)[0], P = g.attributes.position.array, sk = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array, out = [];
  const M = [], d = cr.data, o = slot * H_TEXW * 4; for (let b = 0; b < H_BONES; b++) M.push(d.subarray(o + b * 16, o + b * 16 + 16));
  for (let v = 0; v < P.length / 3; v += stride) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; let X = 0, Y = 0, Z = 0;
    for (let j = 0; j < 4; j++) { const w = sw[v * 4 + j] / 255; if (!w) continue; const e = M[sk[v * 4 + j]]; X += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); Y += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); Z += w * (e[2] * x + e[6] * y + e[10] * z + e[14]); }
    out.push(X, Y, Z, 0);
  }
  return out;
};

function rbSmallTex() {
  if (typeof DeviceProfile === 'undefined') return true;
  const I = DeviceProfile.probe(); return !!(I.touch || I.phone || I.score <= 1 || (I.mem && I.mem < 8) || (typeof Game !== 'undefined' && Game.fluid));
}
