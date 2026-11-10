/* =====================================================================
   Module 04g : horizon lointain (4,3 à 38 km autour du joueur)
   Anneau polaire basse résolution : chaînes de montagnes, mer, silhouettes
   des deux villes, coloré comme le terrain (forêts, alpages, roche, neige).
   Recalculé en arrière-plan (quelques lignes par image, double tampon)
   quand le joueur s'est déplacé de plus d'un kilomètre. Coût : un appel de
   dessin, ~16 000 triangles. La brume d'altitude laisse voir les sommets.
   ===================================================================== */
const Horizon = {
  meshes: [], cur: 0, cx: null, cz: null, job: null, NA: 160, NR: 52, r0: 4300, r1: 38000, stats: { swaps: 0, sliceMax: 0 },
  init(scene) {
    const NA = this.NA, NR = this.NR, N = NA * NR, idx = [];
    for (let r = 0; r < NR - 1; r++) for (let a = 0; a < NA; a++) {
      const a1 = (a + 1) % NA, i0 = r * NA + a, i1 = r * NA + a1, i2 = (r + 1) * NA + a, i3 = (r + 1) * NA + a1;
      idx.push(i0, i1, i2, i1, i3, i2);
    }
    this.rad = new Float32Array(NR); for (let r = 0; r < NR; r++) this.rad[r] = this.r0 * Math.pow(this.r1 / this.r0, r / (NR - 1));
    this.cs = new Float32Array(NA * 2); for (let a = 0; a < NA; a++) { this.cs[a * 2] = Math.cos(a / NA * Math.PI * 2); this.cs[a * 2 + 1] = Math.sin(a / NA * Math.PI * 2); }
    const index = new THREE.BufferAttribute(new Uint16Array(idx), 1);
    if (!M.horizon) { M.horizon = std({ vertexColors: true, roughness: 1, metalness: 0 }); M.horizon.color.setScalar(0.62); }   // v29 : accordé au relief proche
    for (let k = 0; k < 2; k++) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      g.setIndex(index);
      const m = new THREE.Mesh(g, M.horizon); m.frustumCulled = false; m.receiveShadow = false; m.castShadow = false; m.visible = false;
      scene.add(m); this.meshes.push(m);
    }
    this.h = new Float32Array(N);
  },
  /* relief vu de loin : terrain, mer aplanie, silhouettes urbaines (hauteur moyenne des immeubles) */
  height(x, z) {
    const u = World.urb(x, z);
    if (u <= S_EDGE) {
      const c2 = World.inCity2(x, z), n = vnoise(x / 260, z / 260, 91) * 0.5 + 0.5;
      if (c2) return 8 + n * 14 + (z > COAST_Z - B ? 18 : 0);
      return u < DOWNTOWN_R ? 55 + n * 70 : u < CITY_R ? 14 + n * 22 : 5 + n * 6;
    }
    const h = World.terrainRaw(x, z);
    return h < WATER - 0.4 ? WATER - 0.25 : h;
  },
  update(px, pz, force) {
    const cx = Math.round(px / 1000) * 1000, cz = Math.round(pz / 1000) * 1000;
    if ((cx !== this.cx || cz !== this.cz) && (!this.job || this.job.cx !== cx || this.job.cz !== cz)) this.job = { cx, cz, row: 0, pass: 0 };
    if (!this.job) return;
    const t0 = performance.now(), budget = force ? 1e9 : 1.0;
    const NA = this.NA, NR = this.NR, J = this.job, hs = this.h, rad = this.rad, cs = this.cs;
    const back = this.meshes[1 - this.cur].geometry, p = back.attributes.position.array, nrm = back.attributes.normal.array, c = back.attributes.color.array;
    while (performance.now() - t0 < budget) {
      const r = J.row, R = rad[r];
      if (J.pass === 0) for (let a = 0; a < NA; a++) hs[r * NA + a] = this.height(J.cx + cs[a * 2] * R, J.cz + cs[a * 2 + 1] * R);
      else for (let a = 0; a < NA; a++) {
        const i = r * NA + a, x = J.cx + cs[a * 2] * R, z = J.cz + cs[a * 2 + 1] * R, h = hs[i];
        const sea = h <= WATER - 0.2, urban = World.urb(x, z) <= S_EDGE;
        p[i * 3] = x; p[i * 3 + 1] = h - 6 - Math.max(0, h) * 0.015; p[i * 3 + 2] = z;
        // normale : différences finies radiale et tangentielle
        const rp = Math.min(NR - 1, r + 1), rm = Math.max(0, r - 1), dr = rad[rp] - rad[rm];
        const dhr = (hs[rp * NA + a] - hs[rm * NA + a]) / dr, dt = R * Math.PI * 2 / NA * 2;
        const dht = (hs[r * NA + (a + 1) % NA] - hs[r * NA + (a + NA - 1) % NA]) / dt;
        const rx = cs[a * 2], rz = cs[a * 2 + 1];
        let nx = -dhr * rx + dht * rz, ny = 1, nz = -dhr * rz - dht * rx; const L = Math.hypot(nx, ny, nz); nrm[i * 3] = nx / L; nrm[i * 3 + 1] = ny / L; nrm[i * 3 + 2] = nz / L;
        if (sea) { c[i * 3] = 0.05; c[i * 3 + 1] = 0.11; c[i * 3 + 2] = 0.16; }
        else if (urban) { const k = (World.inCity2(x, z) ? 0.6 : 0.46) * (0.75 + 0.5 * hash2(Math.floor(x / 120), Math.floor(z / 120), 93)); c[i * 3] = k * k; c[i * 3 + 1] = k * k * 0.97; c[i * 3 + 2] = k * k * 0.95; }
        else terrainColor(x, z, h, Math.hypot(dhr, dht), c, i * 3);
      }
      J.row++;
      if (J.row >= NR) { J.row = 0; J.pass++; }
      if (J.pass >= 2) {
        back.attributes.position.needsUpdate = true; back.attributes.normal.needsUpdate = true; back.attributes.color.needsUpdate = true;
        this.meshes[1 - this.cur].visible = true; this.meshes[this.cur].visible = false; this.cur = 1 - this.cur;
        this.cx = J.cx; this.cz = J.cz; this.job = null; this.stats.swaps++;
        break;
      }
    }
    this.stats.sliceMax = Math.max(this.stats.sliceMax, performance.now() - t0);
  },
};
