/* ===================== Vie et mouvement du paysage =====================
   - Éoliennes sur les collines de la campagne, rotors qui tournent selon le vent, feu rouge clignotant la nuit,
     visibles jusqu'à 4 km (gérées à part des secteurs pour ne pas « surgir » à 1 km).
   - Vols d'oiseaux qui tournoient et battent des ailes au-dessus de la ville et des champs, le jour.
   Tout est créé loin du joueur et réutilisé ; quelques appels de dessin seulement. */
const Ambient = {
  sites: new Map(), pend: [], t: 0, chk: 0, group: null, birds: null,
  init(scene) {
    if (this.group) return;
    this.group = new THREE.Group(); scene.add(this.group);
    // --- géométries partagées des éoliennes (origine au pied du mât)
    const tower = cyl(1.3, 2.3, 82, 18, 0, 41, 0);
    const nac = mergeGeos([bx(3.2, 3.4, 10, 0, 83.5, -1.6), sph(1.9, 12, 8, 0, 83.5, 3.6, 1, 1, 1.2)]);
    const base = cyl(4.2, 4.6, 0.8, 18, 0, 0.2, 0);
    this.geoStatic = mergeGeos([tower, nac, base]);
    const blades = [];
    for (let k = 0; k < 3; k++) {
      const b = new THREE.BoxGeometry(2.4, 42, 0.4, 1, 8, 1); b.translate(0, 22, 0);
      const p = b.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = (y - 1) / 42; p.setX(i, p.getX(i) * (1 - 0.82 * t) + (t < 0.15 ? 0 : 0.35 * t)); p.setZ(i, p.getZ(i) * (1 - 0.7 * t)); }
      b.computeVertexNormals();
      b.applyMatrix4(new THREE.Matrix4().makeRotationZ(k * Math.PI * 2 / 3));
      blades.push(b);
    }
    blades.push(sph(1.4, 10, 8, 0, 0, 0.6, 1, 1, 1.4));
    this.geoRotor = mergeGeos(blades);
    this.geoLight = sph(0.35, 8, 6, 0, 85.6, -2.5);
    this.mat = std({ color: 0xf2f3f4, roughness: 0.45, metalness: 0.05 });
    this.matLight = new THREE.MeshBasicMaterial({ color: 0xff2a1a, fog: false });
    // --- oiseaux : un V à deux ailes, battement dans le shader (phase propre à chaque oiseau)
    const g = new THREE.BufferGeometry();
    const v = [0, 0, 0.18, -0.38, 0.03, -0.05, 0, 0, -0.12, 0, 0, 0.18, 0, 0, -0.12, 0.38, 0.03, -0.05];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    const bm = std({ color: 0x2a2a2e, roughness: 0.9, side: THREE.DoubleSide });
    bm.onBeforeCompile = (sh) => { sh.uniforms.uTime = U.time; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = 0.0;
      #ifdef USE_INSTANCING
      ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
      #endif
      float fl = sin(uTime * 9.0 + ph);
      transformed.y += abs(position.x) * fl * 0.9;
      transformed.x *= 1.0 - 0.15 * abs(fl);`); };
    bm.customProgramCacheKey = () => 'bird';
    const N = 42;
    this.birds = new THREE.InstancedMesh(g, bm, N); this.birds.frustumCulled = false; this.birds.castShadow = false; this.birds.receiveShadow = false;
    this.birds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.birds);
    this.flocks = [0, 1, 2].map(k => ({ cx: 0, cz: 0, y: 40, r: 16 + k * 9, w: 0.18 + k * 0.05, a: k * 2, n: 14, born: -1e9, seed: k * 101 }));
  },
  /* site d'éoliennes d'une cellule de 1,44 km (déterministe), ou null */
  cell(I, J) {
    if (hash2(I, J, 7301) > 0.32) return null;
    const S = 1440, x0 = (I + 0.2 + 0.6 * hash2(I, J, 7302)) * S, z0 = (J + 0.2 + 0.6 * hash2(I, J, 7303)) * S, a = hash2(I, J, 7304) * Math.PI;
    const out = [];
    for (let k = -1; k <= 1; k++) {
      const x = x0 + Math.cos(a) * k * 270, z = z0 + Math.sin(a) * k * 270;
      if (World.urb(x, z) < S_EDGE + 900) continue;
      if (z > World.coastZ(x) - 400) continue;
      const h = World.terrainFlat(x, z);
      if (h < WATER + 12 || h > 650) continue;
      if (Math.abs(World.terrainFlat(x + 18, z) - World.terrainFlat(x - 18, z)) > 10 || Math.abs(World.terrainFlat(x, z + 18) - World.terrainFlat(x, z - 18)) > 10) continue;
      if (World.roadEdgeDist(x, z) < 55) continue;
      if (typeof Rural !== 'undefined' && Rural.laneDist && Rural.laneDist(x, z) < 45) continue;
      if (typeof Rural !== 'undefined' && Rural.items) { const it = Rural.items(Math.floor((x - 60) / 6) * 6, Math.floor((z - 60) / 6) * 6, Math.floor((x - 60) / 6) * 6 + 120, Math.floor((z - 60) / 6) * 6 + 120); if (it.length) continue; }
      if (World.fieldAt && World.farmAt && World.farmAt(Math.round(x / B / 8) * 8, Math.round(z / B / 8) * 8) && Math.hypot(x - Math.round(x / B / 8) * 8 * B, z - Math.round(z / B / 8) * 8 * B) < 120) continue;
      out.push({ x, z, h, yaw: hash2(I, J, 7305) * 0.6 + 0.4, spin: hash2(I + k, J, 7306) * 6.28, speed: 0.85 + hash2(I, J + k, 7307) * 0.3 });
    }
    return out.length ? out : null;
  },
  _make(t) {
    const g = new THREE.Group(); g.position.set(t.x, t.h - 0.3, t.z); g.rotation.y = t.yaw;
    const st = new THREE.Mesh(this.geoStatic, this.mat); st.castShadow = true; st.receiveShadow = true; g.add(st);
    const rot = new THREE.Mesh(this.geoRotor, this.mat); rot.position.set(0, 83.5, 5.6); rot.castShadow = true; g.add(rot);
    const li = new THREE.Mesh(this.geoLight, this.matLight); g.add(li);
    t.rot = rot; t.li = li; t.g = g;
    t.col = { minX: t.x - 2.4, maxX: t.x + 2.4, minZ: t.z - 2.4, maxZ: t.z + 2.4, y0: t.h - 1, y1: t.h + 85, type: 'pole', turbine: true };
    (Collide.extra || (Collide.extra = [])).push(t.col);
    this.group.add(g);
  },
  _drop(t) { this.group.remove(t.g); const L = Collide.extra; if (L) { const i = L.indexOf(t.col); if (i >= 0) L.splice(i, 1); } },
  update(dt, cam, G) {
    if (!this.group) return;
    this.t += dt;
    const cx = cam.position.x, cz = cam.position.z;
    const interior = G && G.mode === 'interior';
    this.group.visible = !interior;
    if (interior) return;
    // gestion des éoliennes (toutes les 1,5 s)
    this.chk -= dt;
    if (this.chk <= 0) {
      this.chk = 1.5;
      const S = 1440, R = 4200, i0 = Math.floor((cx - R) / S), i1 = Math.floor((cx + R) / S), j0 = Math.floor((cz - R) / S), j1 = Math.floor((cz + R) / S);
      const want = new Set();
      for (let I = i0; I <= i1; I++) for (let J = j0; J <= j1; J++) {
        const k = I + ',' + J;
        const cxx = (I + 0.5) * S - cx, czz = (J + 0.5) * S - cz; if (cxx * cxx + czz * czz > (R + S) * (R + S)) continue;
        want.add(k);
        if (!this.sites.has(k) && !this.pend.includes(k)) this.pend.push(k);
      }
      for (const [k, L] of this.sites) if (!want.has(k)) { for (const t of L) if (t.g) this._drop(t); this.sites.delete(k); }
      this.pend = this.pend.filter(k => want.has(k));
    }
    // une cellule nouvelle par image au plus (pas d'à-coup quand on roule vite)
    if (this.pend.length) { const k = this.pend.shift(); if (!this.sites.has(k)) { const [I, J] = k.split(',').map(Number); const L = this.cell(I, J); this.sites.set(k, L ? L : []); if (L) for (const t of L) this._make(t); } }
    const wind = 1 + (G && G.weather ? G.weather.rain * 0.6 : 0);
    const blink = (Env.night > 0.3) && ((this.t % 1.6) < 0.25);
    this.matLight.color.setHex(blink ? 0xff2a1a : (Env.night > 0.3 ? 0x2a0806 : 0x6a1a12));
    for (const [, L] of this.sites) for (const t of L) if (t.rot) { t.spin += dt * 1.25 * t.speed * wind; t.rot.rotation.z = t.spin; }
    // oiseaux : de jour seulement, au-dessus du joueur (ville ou campagne)
    const day = Env.night < 0.5;
    this.birds.visible = day;
    if (!day) return;
    let n = 0;
    for (const f of this.flocks) {
      const d = Math.hypot(f.cx - cx, f.cz - cz);
      if (d > 260 || this.t - f.born > 90) {
        const a = Math.random() * 6.28, r = 35 + Math.random() * 70;
        f.cx = cx + Math.cos(a) * r; f.cz = cz + Math.sin(a) * r; f.born = this.t;
        f.y = Math.max(World.terrainFlat(f.cx, f.cz), World.terrainFlat(cx, cz)) + 16 + Math.random() * 22; f.w = (0.14 + Math.random() * 0.12) * (Math.random() < 0.5 ? -1 : 1);
      }
      f.a += dt * f.w;
      for (let k = 0; k < f.n; k++) {
        const q = f.seed + k * 7.31, ox = Math.sin(q) * 7 + Math.sin(this.t * 0.7 + q) * 2.5, oz = Math.cos(q * 1.3) * 7 + Math.cos(this.t * 0.6 + q) * 2.5;
        const ang = f.a + k * 0.035, x = f.cx + Math.cos(ang) * (f.r + ox), z = f.cz + Math.sin(ang) * (f.r + oz), y = f.y + Math.sin(this.t * 0.9 + q) * 2.2 + (k % 3) * 0.8;
        const yaw = Math.atan2(-Math.sin(ang) * Math.sign(f.w), Math.cos(ang) * Math.sign(f.w));
        _m4.compose(_v1.set(x, y, z), _q.setFromAxisAngle(_v3.set(0, 1, 0), yaw), _v2.set(1.6, 1.6, 1.6));
        this.birds.setMatrixAt(n++, _m4);
      }
    }
    this.birds.count = n; this.birds.instanceMatrix.needsUpdate = true;
  },
};
