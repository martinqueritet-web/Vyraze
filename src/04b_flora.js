/* =====================================================================
   Module 04b : végétation réaliste
   Géométrie : EZ-Tree (MIT, Daniel Greenheck), écorces CC0, feuilles MIT.
   Trois niveaux de détail partagés par toute la carte :
     LOD0 (proche) : arbre complet, LOD1 : tronc + branches maîtresses et
     feuillage décimé (même silhouette), LOD2 : imposteur (deux plans croisés)
     rendu une fois au démarrage dans un atlas.
   ===================================================================== */
const FLORA_DEFS = [
  // id, préréglage, hauteur (m), type, teinte des feuilles (null = préréglage), écorce imposée, usages
  { id: 'oakS', preset: 'Oak Small', h: 7.5, kind: 'dec', use: 'street garden park nature' },
  { id: 'oakM', preset: 'Oak Medium', h: 11, kind: 'dec', use: 'park nature garden' },
  { id: 'oakL', preset: 'Oak Large', h: 15.5, kind: 'dec', use: 'park nature' },
  { id: 'ashS', preset: 'Ash Small', h: 8, kind: 'dec', use: 'street garden park' },
  { id: 'ashM', preset: 'Ash Medium', h: 12.5, kind: 'dec', use: 'street park nature' },
  { id: 'ashL', preset: 'Ash Large', h: 16.5, kind: 'dec', use: 'nature park' },
  { id: 'birchM', preset: 'Aspen Medium', h: 11, kind: 'dec', leafTint: 0xa9c97a, bark: 'birch', use: 'garden park nature street' },
  { id: 'aspenS', preset: 'Aspen Small', h: 7.5, kind: 'dec', leafTint: 0xc9d68a, bark: 'birch', use: 'garden street' },
  { id: 'aspenL', preset: 'Aspen Large', h: 15, kind: 'dec', use: 'nature' },
  { id: 'pineS', preset: 'Pine Small', h: 8, kind: 'con', use: 'garden park nature' },
  { id: 'pineM', preset: 'Pine Medium', h: 12.5, kind: 'con', use: 'park nature' },
  { id: 'pineL', preset: 'Pine Large', h: 18, kind: 'con', use: 'nature' },
  { id: 'bush1', preset: 'Bush 1', h: 2.2, kind: 'bush', use: 'garden park nature' },
  { id: 'bush2', preset: 'Bush 2', h: 1.8, kind: 'bush', use: 'garden park' },
];
const FLORA_Q = {
  low: { l0: 24, l1: 80, imp: 700, l0Level: 2, l0Keep: 3, l1Keep: 6, shadow1: false, density: 1.0 },
  med: { l0: 34, l1: 110, imp: 950, l0Level: 2, l0Keep: 2, l1Keep: 4, shadow1: true, density: 1.15 },
  high: { l0: 48, l1: 150, imp: 1200, l0Level: 3, l0Keep: 1, l1Keep: 3, shadow1: true, density: 1.3 },
  ultra: { l0: 75, l1: 220, imp: 1400, l0Level: 3, l0Keep: 1, l1Keep: 2, shadow1: true, density: 1.45 },
};

const Flora = {
  ready: false, vars: [], byId: {}, q: FLORA_Q.med, meshes: [], imp: null, t: 0, lastCam: new THREE.Vector3(1e9, 0, 0), lastYaw: 0, scene: null,
  cap0: 260, cap1: 1400, capImp: 36000,

  /* ---------- génération des variantes ---------- */
  init(scene, renderer, qKey) {
    this.scene = scene; this.q = FLORA_Q[qKey] || FLORA_Q.med;
    const { Tree } = globalThis.EZTree;
    this.mats = this.makeMaterials();
    for (const def of FLORA_DEFS) {
      const t = new Tree(); t.loadPreset(def.preset);
      if (def.bark) t.options.bark.type = def.bark;
      // allègement : moins de segments radiaux et de sections sur les petites branches
      const br = t.options.branch;
      for (const l of [1, 2, 3]) { if (br.segments[l] !== undefined) br.segments[l] = Math.min(br.segments[l], l === 1 ? 5 : 3); if (br.sections[l] !== undefined) br.sections[l] = Math.max(1, Math.ceil(br.sections[l] * (l === 1 ? 0.8 : 0.6))); }
      if (def.kind === 'con') { br.sections[1] = Math.max(2, Math.ceil(br.sections[1] * 0.6)); br.segments[1] = 3; }
      t.generate();
      this.vars.push(this.buildVariant(def, t));
    }
    this.vars.forEach((v, i) => { v.idx = i; this.byId[v.id] = v; });
    this.buildMeshes(scene);
    if (renderer) this.buildImpostors(renderer);
    this.ready = true;
  },
  pending: 0, renderer: null,
  makeMaterials() {
    const tex = (src, srgb, leaf) => {
      if (HEADLESS) return null;
      const img = new Image(); this.pending++;
      const t = new THREE.Texture(img);
      img.onload = () => {
        if (leaf) { t.mipmaps = coverageMips(img); t.image = t.mipmaps[0]; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; }
        t.needsUpdate = true; this.pending--;
        if (this.pending === 0 && this.renderer && !this.imp) this.buildImpostors(this.renderer);
      };
      img.src = src;
      t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
      return t;
    };
    const m = { bark: {}, leafTex: {} };
    for (const k of ['oak', 'birch', 'pine', 'willow']) {
      m.bark[k] = std({ color: 0xffffff, roughness: 0.95, map: tex(TREE_TEX.bark[k].color, true), normalMap: tex(TREE_TEX.bark[k].normal, false) });
    }
    for (const k of ['oak', 'ash', 'aspen', 'pine']) m.leafTex[k] = tex(TREE_TEX.leaves[k], true, true);
    return m;
  },
  /* appelé quand le moteur de rendu existe : les imposteurs attendent le chargement des feuilles */
  attachRenderer(r) { this.renderer = r; if (this.pending === 0 && !this.imp) this.buildImpostors(r); },
  leafMaterial(type, tint) {
    const mat = std({ color: tint, map: this.mats.leafTex[type], side: THREE.DoubleSide, alphaTest: 0.5, roughness: 0.78, metalness: 0 });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = U.time; sh.uniforms.uWind = Flora.windU;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          {
            float ph = 0.0;
            #ifdef USE_INSTANCING
              ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
            #endif
            float hgt = max(position.y, 0.0);
            float w = sin(uTime * 1.6 + ph + position.x * 0.5) * 0.6 + sin(uTime * 2.7 + ph * 1.7 + position.z * 0.9) * 0.4;
            float k = uWind * 0.018 * hgt;
            transformed.x += w * k; transformed.z += w * k * 0.6;
          }`);
    };
    mat.customProgramCacheKey = () => 'leafw';
    return mat;
  },
  windU: { value: 1 },
  /* convertit l'arbre généré : mise à l'échelle en mètres, UV d'écorce, normales de houppier, LOD */
  buildVariant(def, tree) {
    const o = tree.options, bg = tree.branchesMesh.geometry, lg = tree.leavesMesh.geometry;
    const bb = new THREE.Box3().setFromBufferAttribute(bg.attributes.position);
    bb.union(new THREE.Box3().setFromBufferAttribute(lg.attributes.position));
    const s = def.h / bb.max.y;
    // tronc : rayon mesuré près du sol
    let trunkR = 0.1; const bp = bg.attributes.position, lv = bg.attributes.aLevel;
    for (let i = 0; i < bp.count; i++) if (lv.getX(i) === 0 && bp.getY(i) < bb.max.y * 0.08) trunkR = Math.max(trunkR, Math.hypot(bp.getX(i), bp.getZ(i)) * s);
    // houppier : rayon horizontal et hauteur de la plus basse feuille
    const lp = lg.attributes.position; let crownR = 0.5, low = def.h, cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < lp.count; i++) { const x = lp.getX(i) * s, y = lp.getY(i) * s, z = lp.getZ(i) * s; crownR = Math.max(crownR, Math.hypot(x, z)); low = Math.min(low, y); cx += x; cy += y; cz += z; }
    const cc = new THREE.Vector3(cx / lp.count, cy / lp.count, cz / lp.count);
    const tsx = o.bark.textureScale ? o.bark.textureScale.x : 1, tsy = o.bark.textureScale ? o.bark.textureScale.y : 1;
    const makeBark = (maxLevel) => {
      const idx = bg.index.array, out = [], nrm = [], uv = [];
      const P = bp.array, N = bg.attributes.normal.array, T = bg.attributes.uv.array, L = lv.array;
      for (let t = 0; t < idx.length; t += 3) {
        const a = idx[t], b = idx[t + 1], c = idx[t + 2];
        if (L[a] > maxLevel || L[b] > maxLevel || L[c] > maxLevel) continue;
        for (const k of [a, b, c]) { out.push(P[k * 3] * s, P[k * 3 + 1] * s, P[k * 3 + 2] * s); nrm.push(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]); uv.push(T[k * 2] * tsx, T[k * 2 + 1] * tsy * 0.35); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.computeBoundingSphere(); return g;
    };
    const per = o.leaves.billboard === 'double' ? 8 : 4;
    const makeLeaves = (keep, grow) => {
      const P = lp.array, T = lg.attributes.uv.array, nLeaf = Math.floor(lp.count / per);
      const pos = [], uv = [], nrm = [], ind = [];
      let vi = 0;
      for (let f = 0; f < nLeaf; f++) {
        if (f % keep) continue;
        let mx = 0, my = 0, mz = 0; for (let k = 0; k < per; k++) { const i = f * per + k; mx += P[i * 3]; my += P[i * 3 + 1]; mz += P[i * 3 + 2]; }
        mx /= per; my /= per; mz /= per;
        for (let k = 0; k < per; k++) {
          const i = f * per + k;
          const x = (mx + (P[i * 3] - mx) * grow) * s, y = (my + (P[i * 3 + 1] - my) * grow) * s, z = (mz + (P[i * 3 + 2] - mz) * grow) * s;
          pos.push(x, y, z); uv.push(T[i * 2], T[i * 2 + 1]);
          // normale « houppier » : vers l'extérieur du centre, mêlée à la verticale (volume plus naturel)
          let nx = x - cc.x, ny = (y - cc.y) * 0.8 + crownR * 0.35, nz = z - cc.z; const nl = Math.hypot(nx, ny, nz) || 1; nrm.push(nx / nl, ny / nl, nz / nl);
        }
        for (let q = 0; q < per; q += 4) { const b0 = vi + q; ind.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3); }
        vi += per;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      g.setIndex(ind); g.computeBoundingSphere(); return g;
    };
    const q = this.q;
    const barkType = def.bark || o.bark.type, leafType = o.leaves.type;
    const tintHex = def.leafTint || o.leaves.tint;
    const v = {
      id: def.id, kind: def.kind, use: def.use, h: def.h, trunkR: Math.max(0.12, trunkR), crownR, crownLow: low, center: cc,
      bark0: makeBark(q.l0Level), bark1: makeBark(def.kind === 'con' ? 0 : 1),
      leaf0: makeLeaves(q.l0Keep, q.l0Keep > 1 ? 1.3 : 1), leaf1: makeLeaves(q.l1Keep, Math.sqrt(q.l1Keep) * 1.05),
      barkMat: this.mats.bark[barkType] || this.mats.bark.oak,
      leafMat: this.leafMaterial(leafType, new THREE.Color().setHex(tintHex)),
    };
    tree.branchesMesh.geometry.dispose(); tree.leavesMesh.geometry.dispose();
    return v;
  },
  buildMeshes(scene) {
    const mk = (geo, mat, cap, shadow) => { const m = new THREE.InstancedMesh(geo, mat, cap); m.count = 0; m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.userData.flora = true; scene.add(m); return m; };
    for (const v of this.vars) {
      v.m = {
        b0: mk(v.bark0, v.barkMat, this.cap0, true), l0: mk(v.leaf0, v.leafMat, this.cap0, true),
        b1: mk(v.bark1, v.barkMat, this.cap1, this.q.shadow1), l1: mk(v.leaf1, v.leafMat, this.cap1, this.q.shadow1),
      };
    }
  },
  /* ---------- imposteurs ---------- */
  COLS: 8, ROWS: 4,
  buildImpostors(renderer) {
    const COLS = this.COLS, ROWS = this.ROWS, CELL = 256;
    const rt = new THREE.WebGLRenderTarget(COLS * CELL, ROWS * CELL, { format: THREE.RGBAFormat });
    rt.texture.generateMipmaps = true; rt.texture.minFilter = THREE.LinearMipmapLinearFilter; rt.texture.magFilter = THREE.LinearFilter;
    const sc = new THREE.Scene(); sc.add(new THREE.AmbientLight(0xffffff, 0.72)); const dl = new THREE.DirectionalLight(0xffffff, 0.3); dl.position.set(0.3, 1, 0.8); sc.add(dl);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    const prevTarget = renderer.getRenderTarget(), prevClear = renderer.getClearColor(new THREE.Color()).clone(), prevAlpha = renderer.getClearAlpha(), prevAuto = renderer.autoClear;
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.autoClear = false; renderer.clear(true, true, true);
    const shadowWas = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false;
    this.vars.forEach((v, i) => {
      const grp = new THREE.Group(); grp.add(new THREE.Mesh(v.bark0, v.barkMat), new THREE.Mesh(v.leaf0, v.leafMat)); sc.add(grp);
      const W = v.crownR * 2.1, H = v.h * 1.04;
      cam.left = -W / 2; cam.right = W / 2; cam.top = H; cam.bottom = 0; cam.updateProjectionMatrix();
      for (let view = 0; view < 2; view++) {
        const cell = i * 2 + view, cx = cell % COLS, cy = Math.floor(cell / COLS);
        const a = view * Math.PI / 2; cam.position.set(Math.sin(a) * 80, 0, Math.cos(a) * 80); cam.lookAt(0, 0, 0); cam.position.y = 0;
        rt.viewport.set(cx * CELL, (ROWS - 1 - cy) * CELL, CELL, CELL); rt.scissor.set(cx * CELL, (ROWS - 1 - cy) * CELL, CELL, CELL); rt.scissorTest = true;
        renderer.setRenderTarget(rt); renderer.render(sc, cam);
      }
      sc.remove(grp);
      v.impW = W; v.impH = H;
    });
    rt.scissorTest = false; rt.viewport.set(0, 0, COLS * CELL, ROWS * CELL);
    renderer.shadowMap.enabled = shadowWas; renderer.autoClear = prevAuto; renderer.setRenderTarget(prevTarget); renderer.setClearColor(prevClear, prevAlpha);
    // géométrie : deux plans croisés, attribut aView
    const g = new THREE.BufferGeometry(), pos = [], uv = [], nrm = [], view = [], ind = [];
    for (let p = 0; p < 2; p++) {
      const ax = p === 0 ? [1, 0] : [0, 1], b0 = pos.length / 3;
      for (const [u, vv] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push((u - 0.5) * ax[0], vv, (u - 0.5) * ax[1] * -1); uv.push(u, vv); nrm.push(0, 1, 0); view.push(p); }
      ind.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3, b0, b0 + 2, b0 + 1, b0, b0 + 3, b0 + 2);   // deux faces, même normale (pas de face sombre)
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('aView', new THREE.Float32BufferAttribute(view, 1)); g.setIndex(ind);
    const mat = std({ map: rt.texture, alphaTest: 0.42, side: THREE.FrontSide, roughness: 0.9 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aView; attribute float aVar;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>
          { float cid = aVar * 2.0 + aView; float cx = mod(cid, ${COLS}.0); float cy = floor(cid / ${COLS}.0);
            vUv = vec2((cx + uv.x) / ${COLS}.0, 1.0 - (cy + 1.0 - uv.y) / ${ROWS}.0); }`);
    };
    mat.customProgramCacheKey = () => 'treeimp';
    const im = new THREE.InstancedMesh(g, mat, this.capImp); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
    im.geometry.setAttribute('aVar', new THREE.InstancedBufferAttribute(new Float32Array(this.capImp), 1).setUsage(THREE.DynamicDrawUsage));
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.userData.flora = true; this.scene.add(im); this.imp = im; this.impRT = rt;
  },

  /* ---------- choix et placement (appelé par les secteurs) ---------- */
  pick(kind, use, x, z, wantH) {
    const list = this.vars.filter(v => (kind ? v.kind === kind : v.kind !== 'bush') && v.use.includes(use));
    if (!list.length) return this.vars[0];
    // identité de quartier : chaque zone a ses essences dominantes
    const zh = hash2(Math.floor(x / 360), Math.floor(z / 360), 811), r = hash2(Math.round(x * 3), Math.round(z * 3), 812);
    let best = list[Math.floor((zh * 0.6 + r * 0.4) * list.length) % list.length];
    if (wantH) { let bd = 1e9; for (const v of list) { const d = Math.abs(v.h - wantH) + hash2(v.idx, Math.round(x), 813) * 3; if (d < bd) { bd = d; best = v; } } }
    return best;
  },
  /* place un arbre en respectant routes et bâtiments ; renvoie l'arbre ou null */
  fit(v, x, z, y, scale, opts) {
    let s = scale;
    // distance au bord de la route la plus proche
    const edge = World.roadEdgeDist(x, z);
    if (edge < v.trunkR * s + 0.25) return null;
    const over = opts.overhang !== undefined ? opts.overhang : 0.6;
    const maxR = edge + over;
    if (v.crownR * s > maxR) s = maxR / v.crownR;
    // bâtiments : le houppier peut frôler, le tronc jamais
    if (opts.blds) for (const b of opts.blds) {
      const dx = Math.max(Math.abs(x - b.x) - b.w / 2, 0), dz = Math.max(Math.abs(z - b.z) - b.d / 2, 0), d = Math.hypot(dx, dz);
      if (d < v.trunkR * s + 0.6) return null;
      if (v.crownR * s > d + 0.8) s = (d + 0.8) / v.crownR;
    }
    if (s < scale * 0.5 || s < 0.35) return null;
    return { v: v.idx, x, y, z, s, ry: hash2(Math.round(x * 7), Math.round(z * 7), 814) * 6.283 };
  },

  /* ---------- mise à jour des LOD ---------- */
  update(dt, camera, chunks) {
    if (!this.ready) return;
    this.t -= dt;
    const cp = camera.position;
    const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd); const yaw = Math.atan2(fwd.x, fwd.z);
    const moved = Math.hypot(cp.x - this.lastCam.x, cp.z - this.lastCam.z), turned = Math.abs(wrapAngle(yaw - this.lastYaw));
    if (this.t > 0 && moved < 3 && turned < 0.12) return;
    this.t = 0.35; this.lastCam.copy(cp); this.lastYaw = yaw;
    const q = this.q, L0 = q.l0 * q.l0, L1 = q.l1 * q.l1, LI = q.imp * q.imp;
    for (const v of this.vars) { v.n0 = 0; v.n1 = 0; }
    let ni = 0;
    const imp = this.imp, iArr = imp ? imp.instanceMatrix.array : null, vArr = imp ? imp.geometry.attributes.aVar.array : null;
    // cône de vue élargi pour LOD0/LOD1 (on garde tout ce qui est proche, même derrière)
    const fx = fwd.x, fz = fwd.z, fl = Math.hypot(fx, fz) || 1;
    for (const [, ch] of chunks) {
      const F = ch.flora; if (!F || !F.length) continue;
      const ccx = ch.cx * CHUNK + CHUNK / 2 - cp.x, ccz = ch.cz * CHUNK + CHUNK / 2 - cp.z, cd = Math.hypot(ccx, ccz);
      if (cd - CHUNK * 0.71 > q.imp) continue;
      const behind = cd > CHUNK && (ccx * fx + ccz * fz) / (cd * fl) < -0.55;
      for (let k = 0; k < F.length; k++) {
        const t = F[k], dx = t.x - cp.x, dz = t.z - cp.z, d2 = dx * dx + dz * dz;
        const v = this.vars[t.v];
        if (d2 < L0 && v.n0 < this.cap0) { v.m.b0.instanceMatrix.array.set(t.mat, v.n0 * 16); v.m.l0.instanceMatrix.array.set(t.mat, v.n0 * 16); v.n0++; }
        else if (d2 < L1 && v.n1 < this.cap1) { if (behind && d2 > L0 * 4) continue; v.m.b1.instanceMatrix.array.set(t.mat, v.n1 * 16); v.m.l1.instanceMatrix.array.set(t.mat, v.n1 * 16); v.n1++; }
        else if (imp && d2 < LI && ni < this.capImp) { if (behind) continue; iArr.set(t.imat, ni * 16); vArr[ni] = t.v; ni++; }
      }
    }
    for (const v of this.vars) {
      for (const [k, n] of [['b0', v.n0], ['l0', v.n0], ['b1', v.n1], ['l1', v.n1]]) { const m = v.m[k]; m.count = n; m.instanceMatrix.needsUpdate = true; }
    }
    if (imp) { imp.count = ni; imp.instanceMatrix.needsUpdate = true; imp.geometry.attributes.aVar.needsUpdate = true; }
    this.windU.value = 1 + Game.weather.rain * 1.6;
  },
  /* matrices précalculées pour un arbre de secteur */
  bake(t) {
    const v = this.vars[t.v];
    _q.setFromAxisAngle(_v3.set(0, 1, 0), t.ry);
    _m4.compose(_v1.set(t.x, t.y, t.z), _q, _v2.set(t.s, t.s, t.s)); t.mat = Float32Array.from(_m4.elements);
    _m4.compose(_v1.set(t.x, t.y, t.z), _q, _v2.set((v.impW || v.crownR * 2.1) * t.s, (v.impH || v.h) * t.s, (v.impW || v.crownR * 2.1) * t.s)); t.imat = Float32Array.from(_m4.elements);
    return t;
  },
  setQuality(qKey) {
    this.q = FLORA_Q[qKey] || this.q;
    for (const v of this.vars) { v.m.b1.castShadow = this.q.shadow1; v.m.l1.castShadow = this.q.shadow1; }
    this.t = 0; this.lastCam.set(1e9, 0, 0);
  },
};

/* mipmaps qui conservent la couverture des feuilles (sinon le feuillage s'évapore au loin avec alphaTest).
   Réduction manuelle pondérée par l'alpha (pas de franges noires), puis alpha renforcé niveau par niveau. */
function coverageMips(img) {
  let w = img.width, h = img.height;
  const c0 = document.createElement('canvas'); c0.width = w; c0.height = h; const g0 = c0.getContext('2d'); g0.drawImage(img, 0, 0);
  const d0 = g0.getImageData(0, 0, w, h).data;
  // couleur moyenne du feuillage, pour les pixels sans couleur
  let ar = 0, ag = 0, ab = 0, an = 0; for (let i = 0; i < d0.length; i += 4) if (d0[i + 3] > 127) { ar += d0[i]; ag += d0[i + 1]; ab += d0[i + 2]; an++; }
  ar /= an || 1; ag /= an || 1; ab /= an || 1;
  let cur = new Float32Array(d0.length);
  for (let i = 0; i < d0.length; i += 4) { const a = d0[i + 3] / 255; cur[i] = d0[i] * a; cur[i + 1] = d0[i + 1] * a; cur[i + 2] = d0[i + 2] * a; cur[i + 3] = a; }   // prémultiplié
  const base = an / (d0.length / 4);
  const levels = [c0];
  while (w > 1 || h > 1) {
    const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), nx = new Float32Array(nw * nh * 4);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const sx = Math.min(w - 1, x * 2 + dx), sy = Math.min(h - 1, y * 2 + dy), k = (sy * w + sx) * 4; r += cur[k]; g += cur[k + 1]; b += cur[k + 2]; a += cur[k + 3]; n++; }
      const k = (y * nw + x) * 4; nx[k] = r / n; nx[k + 1] = g / n; nx[k + 2] = b / n; nx[k + 3] = a / n;
    }
    cur = nx; w = nw; h = nh;
    // facteur d'alpha qui rétablit la couverture d'origine
    let lo = 1, hi = 8;
    for (let it = 0; it < 10; it++) { const kk = (lo + hi) / 2; let m = 0; for (let i = 3; i < cur.length; i += 4) if (cur[i] * kk > 0.5) m++; if (m / (cur.length / 4) < base) lo = kk; else hi = kk; }
    const kk = (lo + hi) / 2;
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), id = g.createImageData(w, h), d = id.data;
    for (let i = 0; i < cur.length; i += 4) {
      const a = cur[i + 3];
      if (a > 1e-4) { d[i] = cur[i] / a; d[i + 1] = cur[i + 1] / a; d[i + 2] = cur[i + 2] / a; } else { d[i] = ar; d[i + 1] = ag; d[i + 2] = ab; }
      d[i + 3] = Math.min(255, a * kk * 255);
    }
    g.putImageData(id, 0, 0); levels.push(c);
  }
  return levels;
}
