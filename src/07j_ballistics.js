/* =====================================================================
   Module 07j : balles, impacts et dégâts localisés (version 19)
   - Trajectoire réelle : la balle part vers le centre du viseur et touche le premier obstacle
     (personne, voiture, pneu, vitre, vitrine, mur, poteau, sol).
   - Impacts collés : trous dans les murs, le sol et la tôle (ils suivent la voiture qui roule),
     fissures en étoile sur les vitres ; une vitre de voiture touchée plusieurs fois tombe,
     une vitrine se brise au 3e impact sur le même pan.
   - Pneus : chaque roue est touchée séparément ; le pneu touché se dégonfle (et seulement lui),
     la voiture penche de ce côté, tire du côté crevé, perd de l'adhérence ; jante et étincelles si on insiste.
   - Effets : poussière, étincelles, éclats de verre (un seul appel de dessin), sons synthétisés.
   Rien de sanglant : une personne touchée tombe, comme avant.
   ===================================================================== */
const _bR = new THREE.Raycaster(), _bV = new THREE.Vector3(), _bV2 = new THREE.Vector3(), _bV3 = new THREE.Vector3(), _bM = new THREE.Matrix4(), _bQ = new THREE.Quaternion(), _bS = new THREE.Vector3(), _bZ = new THREE.Vector3(0, 0, 1);
const _bq = [];

/* ------------------------- atlas des impacts (dessiné au lancement) ------------------------- */
function bulletAtlas() {
  const c = makeCanvas(256, 256), g = c.getContext ? c.getContext('2d') : null;
  if (!g || !g.createRadialGradient) return new THREE.CanvasTexture(c);
  const R = rng(77);
  const tile = (t, fn) => { g.save(); g.translate((t % 2) * 128 + 64, 128 - Math.floor(t / 2) * 128 + 64); fn(); g.restore(); };
  // 0 : mur / béton — cœur sombre, éclats clairs irréguliers autour
  tile(0, () => {
    for (let k = 0; k < 22; k++) { const a = R() * 6.28, r = 14 + R() * 26; g.fillStyle = `rgba(${150 + R() * 40},${145 + R() * 40},${135 + R() * 40},${0.25 + R() * 0.35})`; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - 0.2) * r, Math.sin(a - 0.2) * r); g.lineTo(Math.cos(a + 0.2) * r * 0.8, Math.sin(a + 0.2) * r * 0.8); g.fill(); }
    let gr = g.createRadialGradient(0, 0, 0, 0, 0, 22); gr.addColorStop(0, 'rgba(10,9,8,1)'); gr.addColorStop(0.45, 'rgba(30,27,24,0.95)'); gr.addColorStop(1, 'rgba(60,55,50,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill();
    g.fillStyle = 'rgba(5,5,5,1)'; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill();
  });
  // 1 : tôle — trou net, anneau de métal à nu, peinture écaillée
  tile(1, () => {
    g.strokeStyle = 'rgba(205,210,215,0.95)'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 11, 0, 7); g.stroke();
    for (let k = 0; k < 10; k++) { const a = R() * 6.28; g.strokeStyle = 'rgba(180,185,190,0.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); g.lineTo(Math.cos(a) * (16 + R() * 10), Math.sin(a) * (16 + R() * 10)); g.stroke(); }
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 10); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.8, 'rgba(15,15,15,1)'); gr.addColorStop(1, 'rgba(40,40,40,1)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill();
  });
  // 2 : vitre — étoile de fissures et cercles, petit trou
  tile(2, () => {
    g.strokeStyle = 'rgba(245,248,250,0.95)'; g.lineCap = 'round';
    for (let k = 0; k < 13; k++) { let a = k / 13 * 6.28 + R() * 0.3, x = 0, y = 0; g.lineWidth = 3.2; g.beginPath(); g.moveTo(0, 0); const L = 30 + R() * 30; for (let s = 0; s < 5; s++) { a += (R() - 0.5) * 0.35; x += Math.cos(a) * L / 5; y += Math.sin(a) * L / 5; g.lineTo(x, y); } g.stroke(); }
    for (const r of [9, 17, 27]) { g.lineWidth = 2.2; g.beginPath(); for (let k = 0; k <= 14; k++) { const a = k / 14 * 6.28, rr = r * (0.85 + R() * 0.3); k ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.stroke(); }
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 9); gr.addColorStop(0, 'rgba(20,22,25,1)'); gr.addColorStop(0.5, 'rgba(230,235,240,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill();
  });
  // 3 : sol / asphalte — petit cratère et poussière
  tile(3, () => {
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30); gr.addColorStop(0, 'rgba(8,8,8,1)'); gr.addColorStop(0.3, 'rgba(40,38,36,0.8)'); gr.addColorStop(0.6, 'rgba(120,115,105,0.35)'); gr.addColorStop(1, 'rgba(120,115,105,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill();
    for (let k = 0; k < 8; k++) { const a = R() * 6.28, r = 8 + R() * 8; g.fillStyle = 'rgba(15,15,15,0.8)'; g.beginPath(); g.arc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, 2 + R() * 3, 0, 7); g.fill(); }
  });
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
}

/* ------------------------- impacts collés (décalques) ------------------------- */
const Decals = {
  N: 220, k: 0, mesh: null, mat: null, geo: null,
  init(scene) {
    if (this.mesh) return;
    this.geo = new THREE.PlaneGeometry(1, 1);
    this.mat = new THREE.MeshStandardMaterial({ map: bulletAtlas(), transparent: true, depthWrite: false, roughness: 0.75, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, alphaTest: 0.02 });
    this.mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTile;')
        .replace('#include <uv_vertex>', '#ifdef USE_UV\n vUv = uv * 0.5 + vec2(mod(aTile, 2.0), floor(aTile / 2.0 + 0.01)) * 0.5;\n#endif');
    };
    this.mat.customProgramCacheKey = () => 'decal1';
    this.mesh = this.makeMesh(this.N); this.mesh.count = 0; scene.add(this.mesh); this.pos = new Float32Array(this.N * 3).fill(1e9);
  },
  makeMesh(n) {
    const g = this.geo.clone(); g.setAttribute('aTile', new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
    const m = new THREE.InstancedMesh(g, this.mat, n); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.userData.noRay = true; m.count = 0;
    return m;
  },
  warm(add) { if (this.mesh) { const m = this.makeMesh(1); m.count = 1; m.setMatrixAt(0, new THREE.Matrix4()); add(m, 141); } },
  /* matrice d'un décalque : centré en p, tourné vers n, taille s, rotation aléatoire autour de n */
  mtx(p, n, s, out, off = 0.004) { _bQ.setFromUnitVectors(_bZ, _bV3.copy(n).normalize()); const rq = new THREE.Quaternion().setFromAxisAngle(_bZ, Math.random() * 6.28); _bQ.multiply(rq); return out.compose(_bV2.copy(p).addScaledVector(_bV3, off), _bQ, _bS.set(s, s, s)); },
  add(p, n, tile, s) {
    if (!this.mesh) return;
    const i = this.k; this.k = (this.k + 1) % this.N;
    this.mesh.setMatrixAt(i, this.mtx(p, n, s, _bM)); this.mesh.geometry.attributes.aTile.setX(i, tile); this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
    this.mesh.count = Math.max(this.mesh.count, i + 1); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.geometry.attributes.aTile.needsUpdate = true;
  },
  /* vitrine brisée : les fissures du pan disparaissent (fn(x, y, z) → true pour les décalques à retirer) */
  clear(fn) {
    if (!this.mesh) return; let any = false;
    for (let i = 0; i < this.mesh.count; i++) { const o = i * 3; if (this.pos[o] < 1e8 && fn(this.pos[o], this.pos[o + 1], this.pos[o + 2])) { this.mesh.setMatrixAt(i, _bM.makeScale(0, 0, 0)); this.pos[o] = 1e9; any = true; } }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  },
  /* décalques attachés à une voiture (repère local de la carrosserie) */
  addLocal(D, body, pL, nL, tile, s, win) {
    if (!D.dec) { D.dec = this.makeMesh(16); D.dec.renderOrder = 2; body.add(D.dec); D.decW = []; D.decK = 0; }
    const i = D.decK; D.decK = (D.decK + 1) % 16; D.decW[i] = win;
    D.dec.setMatrixAt(i, this.mtx(pL, nL, s, _bM, 0.012)); D.dec.geometry.attributes.aTile.setX(i, tile);
    D.dec.count = Math.max(D.dec.count, i + 1); D.dec.instanceMatrix.needsUpdate = true; D.dec.geometry.attributes.aTile.needsUpdate = true;
  },
  /* vitre tombée : ses fissures disparaissent avec elle */
  dropWindow(D, win) {
    if (!D.dec) return;
    for (let i = 0; i < D.dec.count; i++) if (D.decW[i] === win) { D.dec.setMatrixAt(i, _bM.makeScale(0, 0, 0)); D.decW[i] = -1; }
    D.dec.instanceMatrix.needsUpdate = true;
  },
};

/* ------------------------- particules : poussière, étincelles, éclats de verre ------------------------- */
const Parts = {
  N: 600, k: 0, pts: null, P: null, V: null, L: null,
  init(scene) {
    if (this.pts) return;
    const N = this.N, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3).fill(0), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(N), 1));
    g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(N), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
    const m = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 400 } },
      vertexShader: `attribute float aSize; attribute float aA; attribute vec3 color; varying vec3 vC; varying float vA; uniform float uScale;
        void main() { vC = color; vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aA > 0.001 ? clamp(aSize * uScale / -mv.z, 1.0, 64.0) : 0.0; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main() { vec2 q = gl_PointCoord - 0.5; float d = dot(q, q); if (d > 0.25 || vA < 0.002) discard; gl_FragColor = vec4(vC, vA * (1.0 - d * 3.2)); }`,
      transparent: true, depthWrite: false,
    });
    m.toneMapped = false;
    this.pts = new THREE.Points(g, m); this.pts.frustumCulled = false; this.pts.userData.noRay = true; scene.add(this.pts);
    this.P = g.attributes.position.array; this.C = g.attributes.color.array; this.S = g.attributes.aSize.array; this.A = g.attributes.aA.array;
    this.V = new Float32Array(N * 3); this.L = new Float32Array(N); this.L0 = new Float32Array(N); this.G = new Float32Array(N); this.Dr = new Float32Array(N); this.A0 = new Float32Array(N);
  },
  warm(add) { if (this.pts) add(new THREE.Points(this.pts.geometry, this.pts.material), 142); },   // v24 : une copie (avant, l'objet réel était retiré de la scène avec le groupe de préchauffage)
  emit(p, vx, vy, vz, r, gg, b, size, life, grav, drag, a0) {
    if (!this.pts) return;
    const i = this.k, o = i * 3; this.k = (this.k + 1) % this.N;
    this.P[o] = p.x; this.P[o + 1] = p.y; this.P[o + 2] = p.z; this.V[o] = vx; this.V[o + 1] = vy; this.V[o + 2] = vz;
    this.C[o] = r; this.C[o + 1] = gg; this.C[o + 2] = b; this.S[i] = size; this.L[i] = life; this.L0[i] = life; this.G[i] = grav; this.Dr[i] = drag; this.A0[i] = a0 === undefined ? 1 : a0; this.A[i] = this.A0[i];
    this.live = true;
  },
  dust(p, n, k = 1, col) {
    const c = col || [0.62, 0.6, 0.56];
    for (let j = 0; j < 7 * k; j++) { const s = 0.6 + Math.random() * 1.4; this.emit(p, n.x * s + (Math.random() - 0.5) * 1.2, n.y * s + Math.random() * 1.2, n.z * s + (Math.random() - 0.5) * 1.2, c[0], c[1], c[2], 0.12 + Math.random() * 0.14, 0.5 + Math.random() * 0.5, 1.2, 2.5, 0.6); }
    for (let j = 0; j < 4 * k; j++) { const s = 2 + Math.random() * 3; this.emit(p, n.x * s + (Math.random() - 0.5) * 3, n.y * s + Math.random() * 2.5, n.z * s + (Math.random() - 0.5) * 3, c[0] * 0.7, c[1] * 0.7, c[2] * 0.7, 0.03, 0.6, 9.8, 0.3, 1); }
  },
  sparks(p, n, k = 1) {
    for (let j = 0; j < 9 * k; j++) { const s = 3 + Math.random() * 6; this.emit(p, n.x * s + (Math.random() - 0.5) * 6, n.y * s + Math.random() * 4, n.z * s + (Math.random() - 0.5) * 6, 2.4, 1.6, 0.6, 0.035 + Math.random() * 0.025, 0.2 + Math.random() * 0.3, 9.8, 0.4, 1); }
  },
  glass(p, n, k = 1, spread = 0.4) {
    const q = this._q || (this._q = new THREE.Vector3()), p0 = this._p0 || (this._p0 = new THREE.Vector3()); p0.copy(p);
    for (let j = 0; j < 22 * k; j++) { const s = 1 + Math.random() * 3.5; q.set(p0.x + (Math.random() - 0.5) * spread * 2, p0.y + (Math.random() - 0.5) * spread, p0.z + (Math.random() - 0.5) * spread * 2);
      const w = 0.75 + Math.random() * 0.25; this.emit(q, n.x * s + (Math.random() - 0.5) * 2, n.y * s + Math.random() * 1.5, n.z * s + (Math.random() - 0.5) * 2, 0.75 * w, 0.85 * w, 0.9 * w, 0.03 + Math.random() * 0.035, 0.8 + Math.random() * 0.8, 9.8, 0.2, 0.95); }
  },
  update(dt) {
    if (!this.pts || !this.live) return;
    let any = false;
    for (let i = 0; i < this.N; i++) {
      if (this.L[i] <= 0) { if (this.A[i]) { this.A[i] = 0; any = true; } continue; }
      any = true; this.L[i] -= dt; const o = i * 3, dr = Math.exp(-this.Dr[i] * dt);
      this.V[o] *= dr; this.V[o + 2] *= dr; this.V[o + 1] = this.V[o + 1] * dr - this.G[i] * dt;
      this.P[o] += this.V[o] * dt; this.P[o + 1] += this.V[o + 1] * dt; this.P[o + 2] += this.V[o + 2] * dt;
      const gy = World.heightAt(this.P[o], this.P[o + 2]) + 0.02; if (this.P[o + 1] < gy) { this.P[o + 1] = gy; this.V[o + 1] *= -0.25; this.V[o] *= 0.5; this.V[o + 2] *= 0.5; }
      this.A[i] = this.A0[i] * Math.min(1, this.L[i] / (this.L0[i] * 0.5));
    }
    const g = this.pts.geometry; g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.aSize.needsUpdate = true; g.attributes.aA.needsUpdate = true;
    this.live = any;
    if (typeof Game !== 'undefined' && Game.renderer) this.pts.material.uniforms.uScale.value = Game.renderer.domElement.height * 0.9;
  },
};

/* ------------------------- dégâts des voitures ------------------------- */
const CarDmg = {
  list: new Set(),
  of(grp) { return grp.userData.dmg || (grp.userData.dmg = { flat: [0, 0, 0, 0], tflat: [0, 0, 0, 0], glass: [0, 0, 0, 0], ghits: [0, 0, 0, 0], dec: null, n: 0 }); },
  reset(grp) {
    const D = grp && grp.userData.dmg; if (!D) return;
    if (D.cr && typeof Crash !== 'undefined') Crash.restore(D);   // v24 : bosses, rayures, feux
    if (D.dec && D.dec.parent) { D.dec.parent.remove(D.dec); D.dec.geometry.dispose(); }
    grp.userData.dmg = null; this.list.delete(grp);
    if (D.mm && D.mm.u) { D.mm.u.uFlat.value.set(0, 0, 0, 0); D.mm.u.uGlass.value.set(0, 0, 0, 0); }
    const wh = grp.userData.wheels; if (wh) for (const w of wh) { if (w.side) w.side.scale.set(w.side.scale.x < 0 ? -1 : 1, 1, 1); w.pivot.position.y = PCAR.wR; }
    if (grp.userData.glassMesh) grp.userData.glassMesh.geometry = policeCarGeos().glass;
  },
  nFlat(D) { return D ? (D.tflat[0] + D.tflat[1] + D.tflat[2] + D.tflat[3]) : 0; },
  /* pneu crevé : le dégonflage prend ~1 s ; la physique lit D.flat (0 → 1) */
  puncture(ent, grp, D, wi, wpos) {
    if (D.tflat[wi]) return false;
    D.tflat[wi] = 1; this.list.add(grp); D.ent = ent;
    if (ent && ent.flat !== D.flat) ent.flat = D.flat;
    Parts.dust(wpos, _bV.set(0, 0.4, 0), 1.4, [0.55, 0.55, 0.55]); Sfx.pop && Sfx.pop(0);
    return true;
  },
  shatter(grp, D, win, wpos, n) {
    if (D.glass[win]) return;
    D.glass[win] = 1; this.list.add(grp);
    if (D.mm && D.mm.u) D.mm.u.uGlass.value.set(D.glass[0], D.glass[1], D.glass[2], D.glass[3]);
    if (grp.userData.glassMesh) grp.userData.glassMesh.geometry = policeGlassGeo(D.glass);
    Decals.dropWindow(D, win); Parts.glass(wpos, n, 1.2, 0.35); Sfx.glass && Sfx.glass(0);
  },
  /* chaque image : dégonflage, inclinaison des voitures du trafic, étincelles des jantes */
  update(dt) {
    for (const grp of this.list) {
      const D = grp.userData.dmg; if (!D) { this.list.delete(grp); continue; }
      if (!grp.parent) { if ((D.gone = (D.gone || 0) + dt) > 30) this.list.delete(grp); continue; } D.gone = 0;
      let ch = false;
      for (let i = 0; i < 4; i++) if (D.flat[i] < D.tflat[i]) { D.flat[i] = Math.min(D.tflat[i], D.flat[i] + dt * 0.9); ch = true; }
      if (D.mm && D.mm.u) { if (ch) D.mm.u.uFlat.value.set(D.flat[0], D.flat[1], D.flat[2], D.flat[3]); D.mm.u.uWR.value = D.wR || 0.33;
        if (this.nFlat(D) && D.ent instanceof TrafficCar && !D.ent.pveh) D.mm.u.uAmb.value = (performance.now() % 900) < 450 ? 1.6 : 0; }   // feux de détresse
      const wh = grp.userData.wheels;
      if (wh && ch) wh.forEach((w, i) => { const f = D.flat[i]; w.pivot.position.y = PCAR.wR - 0.07 * f; if (w.side) w.side.scale.set((w.side.scale.x < 0 ? -1 : 1) * (1 + 0.1 * f), 1 - 0.18 * f, 1 - 0.05 * f); });
      // voiture du trafic (sans physique de roues) : la carrosserie penche du côté crevé
      const e = D.ent;
      if (e && e instanceof TrafficCar && !e.pveh) {
        const fl = D.flat, roll = -(fl[0] + fl[2] - fl[1] - fl[3]) * 0.045, pitch = -(fl[0] + fl[1] - fl[2] - fl[3]) * 0.03, drop = (fl[0] + fl[1] + fl[2] + fl[3]) * 0.018;
        e.mesh.rotation.set(-pitch, e.yaw, roll, 'YXZ'); e.mesh.position.y = e.pos.y - drop;
      }
      // jante qui frotte : étincelles quand on roule vite sur un pneu à plat
      const sp = e ? (e.speed !== undefined ? e.speed : 0) : 0;
      if (sp > 5 && this.nFlat(D) && Math.random() < dt * 30) {
        const wi = D.tflat.findIndex(v => v); const W = D.wheels && D.wheels[wi];
        if (W) { _bV.set(W.x, 0.03, W.z).applyMatrix4(D.body.matrixWorld); Parts.sparks(_bV, _bV3.set(-Math.sin(e.yaw || 0), 0.3, -Math.cos(e.yaw || 0)), 0.3); }
      }
    }
  },
};
/* verre de la voiture de police sans les vitres tombées (un maillage par combinaison, mis en cache) */
const _pgCache = {};
function policeGlassGeo(G) {
  const key = G.join(''); if (_pgCache[key]) return _pgCache[key];
  const src = policeCarGeos().glass, g = src.index ? src.toNonIndexed() : src, p = g.attributes.position.array, out = [];
  for (let t = 0; t < p.length; t += 9) {
    const ax = p[t], ay = p[t + 1], az = p[t + 2], bx2 = p[t + 3], by = p[t + 4], bz = p[t + 5], cx = p[t + 6], cy = p[t + 7], cz = p[t + 8];
    const mx = (ax + bx2 + cx) / 3, my = (ay + by + cy) / 3, mz = (az + bz + cz) / 3;
    const ux = bx2 - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az; let nx = uy * vz - uz * vy, nz = ux * vy - uy * vx; const ny = uz * vx - ux * vz, l = Math.hypot(nx, ny, nz) || 1; nx /= l; nz /= l;
    const win = my > 1.53 ? -1 : (nz > 0.35 && mz > 0 ? 0 : nz < -0.35 && mz < 0 ? 1 : mx > 0 ? 2 : 3);
    if (win >= 0 && G[win]) continue;
    for (let k = 0; k < 9; k++) out.push(p[t + k]);
  }
  const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); ng.computeVertexNormals();
  return (_pgCache[key] = ng);
}

/* ------------------------- tir : le premier obstacle sur la trajectoire ------------------------- */
const Ballistics = {
  _rc: null, dims: {},
  init(scene) { Decals.init(scene); Parts.init(scene); this._rc = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); },
  warm(add) { Decals.warm(add); Parts.warm(add); },
  /* roues d'un modèle : centres (repère de la carrosserie) lus dans l'attribut aWh de la géométrie */
  carInfo(type) {
    if (this.dims[type]) return this.dims[type];
    if (type === 'police') return (this.dims.police = { wheels: [[0.84, PCAR.wR, PCAR.wf], [-0.84, PCAR.wR, PCAR.wf], [0.84, PCAR.wR, PCAR.wr], [-0.84, PCAR.wR, PCAR.wr]].map(([x, y, z]) => ({ x, y, z })), R: 3.0, wR: PCAR.wR });
    if (!CAR_TYPES[type]) return null;
    const g = CarLib.get(type, 1), A = g.attributes.aWh.array, wheels = [null, null, null, null];
    for (let i = 0; i < A.length; i += 4) if (A[i + 3] > 0.5) { const x = A[i], z = A[i + 2], wi = (z > 0 ? 0 : 2) + (x > 0 ? 0 : 1); if (!wheels[wi]) wheels[wi] = { x, y: A[i + 1], z }; }
    if (!g.boundingSphere) g.computeBoundingSphere();
    return (this.dims[type] = { wheels, R: g.boundingSphere.radius + 0.2, wR: CAR_TYPES[type].wR || 0.33 });
  },
  /* liste des véhicules à tester : { grp (repère), body (objet qui porte la carrosserie), type, ent, mm } */
  vehicles(G, out) {
    out.length = 0;
    for (const c of Traffic.cars) { if (!c.mesh || c.dead) continue; const type = c.ptype && c.ptype !== 'super' ? c.ptype : c.type; if (type === 'super') continue; out.push({ grp: c.mesh, body: c.mm && c.mm.mesh ? c.mm.mesh : (c.mesh.userData.body || c.mesh), type: c.mm && c.mm.u ? type : 'police', ent: c, mm: c.mm && c.mm.u ? c.mm : null }); }
    for (const u of Police.units) out.push({ grp: u.mesh, body: u.mesh.userData.body || u.mesh, type: 'police', ent: u.veh, mm: null });
    if (typeof Missions !== 'undefined') for (const d of Missions.drivers) if (d.mm && d.mm.group && d.mm.group.parent) out.push({ grp: d.mm.group, body: d.mm.mesh, type: d.type || d.mm.type, ent: d.veh, mm: d.mm, drv: d });
    return out;
  },
  /* rayon de longueur len depuis o dans la direction d (normalisée) ; renvoie le premier impact */
  cast(G, o, d, len, opts = {}) {
    let best = { t: len, kind: 'none' };
    const ex = o.x + d.x * len, ez = o.z + d.z * len;
    // personnes : cylindres de 0,3 m de rayon
    const person = (obj, pos, kind, h = 1.78) => {
      if (!pos) return; const dx = pos.x - o.x, dz = pos.z - o.z, tc = dx * d.x + dz * d.z; if (tc < 0.4 || tc > best.t) return;
      const hl = Math.hypot(d.x, d.z) || 1e-6, along = (dx * d.x + dz * d.z) / (hl * hl), px = o.x + d.x * along - pos.x, pz = o.z + d.z * along - pos.z;
      if (px * px + pz * pz > 0.3 * 0.3) return;
      const t = along - Math.sqrt(Math.max(0, 0.09 - px * px - pz * pz)) / hl, y = o.y + d.y * t, by = pos.y || 0;
      if (t > 0.4 && t < best.t && y > by && y < by + h) best = { t, kind, obj, p: new THREE.Vector3(o.x + d.x * t, y, o.z + d.z * t), n: new THREE.Vector3(-d.x, 0, -d.z).normalize() };
    };
    if (!opts.noPeople) {
      for (const h of Hostiles.list) if (h.state !== 'rag' && h.state !== 'dead') person(h, h.pos, 'hostile');
      for (const of2 of Officers.list) if (of2.state !== 'rag') person(of2, of2.pos, 'officer');
      for (const p of Peds.list) if (p.state !== 'rag' && p.state !== 'down' && !p.mission && p.pos.y > -0.5) person(p, p.pos, 'ped', p.app && p.app.height ? p.app.height : 1.72);
      if (typeof Online !== 'undefined' && Online.on) for (const r of Online.targets()) {   // v48 : les autres joueurs (à pied : silhouette ; au volant : habitacle)
        if (r.st[0] === 0) person(r, r.pos, 'remote', 1.8);
        else { const dx = r.pos.x - o.x, dz = r.pos.z - o.z, tc = dx * d.x + dz * d.z; if (tc > 0.4 && tc < best.t) { const px = o.x + d.x * tc - r.pos.x, pz = o.z + d.z * tc - r.pos.z, y = o.y + d.y * tc; if (px * px + pz * pz < 1.1 * 1.1 && y > r.pos.y && y < r.pos.y + 1.5) best = { t: tc, kind: 'remote', obj: r, car: true, p: new THREE.Vector3(o.x + d.x * tc, y, o.z + d.z * tc), n: new THREE.Vector3(-d.x, 0, -d.z).normalize() }; } }
      }   // personnages de mission (complice, client du taxi) : jamais touchés
    }
    // obstacles fixes (boîtes alignées) : murs, bâtiments, poteaux, arbres, mobilier
    Collide.query((o.x + ex) / 2, (o.z + ez) / 2, len / 2 + 2, _bq);
    for (const c of _bq) {
      if (c.dead || c.type === 'parked') continue;
      let t0 = 0, t1 = best.t, ax = -1, sg = 0;
      const sl = [[o.x, d.x, c.minX, c.maxX], [o.y, d.y, c.y0, c.y1], [o.z, d.z, c.minZ, c.maxZ]];
      let ok = true;
      for (let k = 0; k < 3; k++) {
        const [p, v, mn, mx] = sl[k];
        if (Math.abs(v) < 1e-7) { if (p < mn || p > mx) { ok = false; break; } continue; }
        let ta = (mn - p) / v, tb = (mx - p) / v, s = -1; if (ta > tb) { const q = ta; ta = tb; tb = q; s = 1; }
        if (ta > t0) { t0 = ta; ax = k; sg = s; } t1 = Math.min(t1, tb); if (t0 > t1) { ok = false; break; }
      }
      if (!ok || ax < 0 || t0 <= 0.05 || t0 >= best.t) continue;
      const n = new THREE.Vector3(ax === 0 ? sg : 0, ax === 1 ? sg : 0, ax === 2 ? sg : 0), p = new THREE.Vector3(o.x + d.x * t0, o.y + d.y * t0, o.z + d.z * t0);
      best = { t: t0, kind: 'world', col: c, p, n };
    }
    // sol : marche le long du rayon puis dichotomie
    { let prev = 0; const st = 1.5;
      for (let t = st; t <= best.t + st; t += st) { const tt = Math.min(t, best.t); const y = o.y + d.y * tt, gy = World.heightAt(o.x + d.x * tt, o.z + d.z * tt);
        if (y < gy) { let a = prev, b = tt; for (let k = 0; k < 10; k++) { const m = (a + b) / 2; if (o.y + d.y * m < World.heightAt(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
          if (b < best.t) best = { t: b, kind: 'ground', p: new THREE.Vector3(o.x + d.x * b, World.heightAt(o.x + d.x * b, o.z + d.z * b), o.z + d.z * b), n: new THREE.Vector3(0, 1, 0) }; break; }
        prev = tt; if (tt >= best.t) break; } }
    // véhicules : test de sphère puis lancer de rayon sur la vraie carrosserie
    if (!opts.noCars) {
      const V = this._vl || (this._vl = []); this.vehicles(G, V);
      _bR.set(o, d); _bR.near = 0.3; _bR.far = best.t;
      for (const v of V) { if (opts.skip && v.ent === opts.skip) continue; const r = this.hitVehicle(v, o, d, best.t); if (r && r.t < best.t) best = r; }
      // voitures garées (dessinées en instances) : boîte orientée
      for (const c of _bq) {
        if (c.dead || c.type !== 'parked' || !CAR_TYPES[c.carType]) continue;
        const S = CAR_TYPES[c.carType], cy = (c.rec && c.rec.y) || CURB, sy = Math.sin(c.yaw), cyw = Math.cos(c.yaw);
        const lo = _bV.set(o.x - c.x, o.y - cy, o.z - c.z), ld = _bV2.set(d.x, d.y, d.z);
        const rx = lo.x * cyw - lo.z * sy, rz = lo.x * sy + lo.z * cyw, dx = ld.x * cyw - ld.z * sy, dz = ld.x * sy + ld.z * cyw;
        let t0 = 0, t1 = best.t, ok = true;
        for (const [p, v, h] of [[rx, dx, S.W / 2], [lo.y - (S.H || 1.45) / 2, ld.y, (S.H || 1.45) / 2], [rz, dz, S.L / 2]]) { if (Math.abs(v) < 1e-7) { if (Math.abs(p) > h) { ok = false; break; } continue; } let a = (-h - p) / v, b = (h - p) / v; if (a > b) { const q = a; a = b; b = q; } t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) { ok = false; break; } }
        if (ok && t0 > 0.3 && t0 < best.t) {
          // la voiture garée devient une vraie voiture, puis on vise sa carrosserie exacte
          const tc = Traffic.fromParked(c); tc.mesh.position.copy(tc.pos); tc.mesh.rotation.set(0, tc.yaw, 0); tc.mesh.updateMatrixWorld(true);
          const r = this.hitVehicle({ grp: tc.mesh, body: tc.mm.mesh, type: tc.type, ent: tc, mm: tc.mm }, o, d, best.t);
          if (r && r.t < best.t) best = r;
        }
      }
    }
    return best;
  },
  hitVehicle(v, o, d, maxT) {
    const info = this.carInfo(v.type); if (!info) return null;
    _bV.setFromMatrixPosition(v.grp.matrixWorld); _bV.y += 0.8;
    const tc = (_bV.x - o.x) * d.x + (_bV.y - o.y) * d.y + (_bV.z - o.z) * d.z; if (tc < -info.R || tc - info.R > maxT) return null;
    const cx = o.x + d.x * tc - _bV.x, cy = o.y + d.y * tc - _bV.y, cz = o.z + d.z * tc - _bV.z; if (cx * cx + cy * cy + cz * cz > info.R * info.R) return null;
    _bR.set(o, d); _bR.near = 0.3; _bR.far = maxT;
    let hits;
    v.body.updateMatrixWorld(true);
    if (v.mm) { const m = this._rc; m.geometry = v.mm.mesh.geometry; /* carrosserie affichée : l'impact colle à la surface visible */ m.matrixWorld.copy(v.mm.mesh.matrixWorld); hits = _bR.intersectObject(m, false); }
    else hits = _bR.intersectObject(v.grp, true).filter(h => !h.object.userData.noRay && h.object.visible);
    const D = v.grp.userData.dmg;
    for (const h of hits) {
      const inv = _bM.copy(v.body.matrixWorld).invert(), pL = h.point.clone().applyMatrix4(inv);
      let nL = h.face ? h.face.normal.clone() : new THREE.Vector3(0, 1, 0);
      if (!v.mm) nL.transformDirection(h.object.matrixWorld).transformDirection(inv);
      let part = 'body', win = -1, wi = -1;
      if (v.mm) {
        const g = h.object.geometry, ia = h.face.a, rm = g.attributes.aRM.getX(ia), em = g.attributes.aFx.getY(ia), wh = g.attributes.aWh.getW(ia);
        if (wh > 0.5) { part = 'tire'; const wx = g.attributes.aWh.getX(ia), wz = g.attributes.aWh.getZ(ia); wi = (wz > 0 ? 0 : 2) + (wx > 0 ? 0 : 1); }
        else if (rm < 0.05 && em < 0.5) part = 'glass';
      } else {
        const wh = v.grp.userData.wheels || [];
        const k = wh.findIndex(w => { let q = h.object; while (q) { if (q === w.pivot) return true; q = q.parent; } return false; });
        if (k >= 0) { part = 'tire'; wi = k; } else if (h.object === v.grp.userData.glassMesh) part = 'glass';
      }
      if (part === 'glass') { win = nL.z > 0.35 && pL.z > 0 ? 0 : nL.z < -0.35 && pL.z < 0 ? 1 : pL.x > 0 ? 2 : 3; if (D && D.glass[win]) continue; }   // vitre déjà tombée : la balle passe
      return { t: h.distance, kind: 'car', part, win, wi, v, p: h.point.clone(), pL, nL, n: nL.clone().transformDirection(v.body.matrixWorld) };
    }
    return null;
  },
  /* conséquences d'un impact (effets, dégâts, réactions) ; renvoie true si une cible vivante a été touchée */
  apply(G, hit, d, dmg, from) {
    if (!hit || hit.kind === 'none') return false;
    const p = hit.p, n = hit.n;
    if (hit.kind === 'remote') { Online.hitRemote(hit.obj, dmg); if (hit.car) Parts.sparks(p, n, 0.6); else Parts.dust(p, n, 0.4, [0.5, 0.5, 0.52]); return true; }   // v48 : un autre joueur : c'est lui qui retire sa vie
    if (hit.kind === 'hostile' || hit.kind === 'officer') { Weapons.damage(G, hit.obj, dmg, from); Parts.dust(p, n, 0.4, [0.5, 0.5, 0.52]); return true; }
    if (hit.kind === 'ped') {
      const q = hit.obj; if (q.seat) { q.seat.taken = false; q.seat = null; }
      q.state = 'rag'; q.wps = null; q.dead = true; Rag.shot(q, { x: d.x, z: d.z });   // v45 : une balle tue : effondrement réaliste
      Peds.panic(p.x, p.z, 30); Wanted.report('shootCiv', Wanted.copsSee(from || p, 90) || Wanted.copsSee(p, 70), p);
      Parts.dust(p, n, 0.4, [0.5, 0.5, 0.52]); return true;
    }
    if (hit.kind === 'ground') { Decals.add(p, n, 3, 0.22 + Math.random() * 0.06); Parts.dust(p, _bV3.set(-d.x * 0.3, 1, -d.z * 0.3), 1); return false; }
    if (hit.kind === 'world') {
      const c = hit.col;
      if (c.type === 'bld' && c.b && Math.abs(n.y) < 0.5) {
        const f = Math.abs(n.x) > 0.5 ? (n.x > 0 ? 0 : 1) : (n.z > 0 ? 2 : 3), gl = ShopWin.isGlass(c.b, f, p.x, p.y, p.z);
        if (gl && gl.door) { Decals.add(_bV.copy(p).addScaledVector(n, 0.07), n, 2, 0.36 + Math.random() * 0.1); Parts.glass(p, n, 0.15, 0.05); Sfx.tick && Sfx.tick(2); return false; }
        if (gl) {
          if (gl.broken) { Parts.dust(_bV.copy(p).addScaledVector(d, 0.5), n, 0.3, [0.4, 0.4, 0.4]); return false; }
          const res = ShopWin.hitGlass(gl, c.b, f);
          if (res === 'shatter') {
            const F = gl.F, W = F.W - 0.02, cols = Math.max(1, Math.round(F.W / 2.6)), pw = W / cols, uc = -W / 2 + (gl.pi + 0.5) * pw, yc = CURB + 0.45 * F.fh;
            for (let k = 0; k < 4; k++) Parts.glass(_bV.set(F.cx + F.tx * (uc + (Math.random() - 0.5) * pw * 0.8) + F.nx * 0.05, yc + (Math.random() - 0.3) * 1.2, F.cz + F.tz * (uc + (Math.random() - 0.5) * pw * 0.8) + F.nz * 0.05), n, 1, 0.5);
            Decals.clear((x, y, z) => { const u = (x - F.cx) * F.tx + (z - F.cz) * F.tz, dn = (x - F.cx) * F.nx + (z - F.cz) * F.nz; return Math.abs(u - uc) < pw / 2 && dn > -0.05 && dn < 0.15 && y > CURB && y < CURB + F.fh; });
            Sfx.glass && Sfx.glass(1); Peds.panic(p.x, p.z, 25); Wanted.report('minor', undefined, p);
          } else { Decals.add(_bV.copy(p).addScaledVector(n, 0.05), n, 2, 0.42 + Math.random() * 0.14); Parts.glass(p, n, 0.15, 0.05); Sfx.tick && Sfx.tick(2); }
          return false;
        }
      }
      const metal = c.type === 'pole' || c.type === 'lamp' || c.type === 'meter' || c.type === 'hydrant' || c.type === 'bin';
      if (metal) { Parts.sparks(p, n, 0.8); Sfx.tick && Sfx.tick(1); }
      else Parts.dust(p, n, 1, c.type === 'tree' ? [0.45, 0.36, 0.25] : null);
      Decals.add(p, n, metal ? 1 : 0, (metal ? 0.09 : 0.17) + Math.random() * 0.05);
      return false;
    }
    if (hit.kind === 'car') {
      const v = hit.v, D = CarDmg.of(v.grp); D.mm = v.mm; D.body = v.body; D.ent = v.ent; const info = this.carInfo(v.type); D.wheels = info.wheels; D.wR = info.wR;
      if (v.ent && v.ent.flat !== D.flat && v.ent.step) v.ent.flat = D.flat;
      CarDmg.list.add(v.grp);
      if (hit.part === 'tire') {
        if (!CarDmg.puncture(v.ent, v.grp, D, hit.wi, p)) { Parts.sparks(p, n, 0.6); Sfx.tick && Sfx.tick(1); }   // déjà à plat : la balle frappe la jante
      } else if (hit.part === 'glass') {
        D.ghits[hit.win]++;
        if (D.ghits[hit.win] >= (hit.win >= 2 ? 2 : 3)) CarDmg.shatter(v.grp, D, hit.win, p, n);
        else { Decals.addLocal(D, v.body, hit.pL, hit.nL, 2, 0.3 + Math.random() * 0.1, hit.win); Parts.glass(p, n, 0.15, 0.03); Sfx.tick && Sfx.tick(2); }
      } else { Decals.addLocal(D, v.body, hit.pL, hit.nL, 1, 0.1 + Math.random() * 0.03, -1); Parts.sparks(p, n, 0.7); Sfx.tick && Sfx.tick(1); }
      // conducteurs : ils paniquent ; véhicules de mission : points de vie (comme avant)
      const e = v.ent;
      if (v.drv && (v.drv.hostile || v.drv.heistTarget)) Weapons.damage(G, v.drv, 34 * 0.6, from);
      else if (e instanceof TrafficCar && !e.parked && !e.pveh) { e.shotT = 4; e.speedF = Math.max(e.speedF, 1.25); }
      if (!(v.drv && v.drv.hostile) && !hit.noCrime) Wanted.report(e && (e.kind === 'patrol' || e.kind === 'police') ? 'shootCop' : 'shootCar', e && (e.kind === 'patrol' || e.kind === 'police') ? true : Wanted.copsSee(p, 90), p);
      return true;
    }
    return false;
  },
  update(dt) { Parts.update(dt); CarDmg.update(dt); },
};
