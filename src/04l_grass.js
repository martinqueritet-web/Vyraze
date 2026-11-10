/* =====================================================================
   Module 04l : herbe en relief autour du joueur (v29)
   - Touffes de brins (8 brins courbés, 2 segments) instanciées sur une grille torique centrée sur
     la caméra : quand la caméra avance, seules les rangées qui entrent dans la zone sont recalculées.
   - Couleur de chaque touffe = couleur du sol à cet endroit (prés, champs, pâtures), base plus sombre.
   - Vent dans le shader ; les touffes rétrécissent vers le bord de la zone (pas d'apparition brutale).
   - En campagne, dans la montagne, et sur les pelouses de la ville (parcs, jardins) : jamais sur les routes,
     chemins, plages, roche, eau, bâtiments, parkings ou piscines.
   Un seul appel de dessin. Désactivée en qualité Basse.
   ===================================================================== */
const GRASS_Q = { low: 0, med: 64, high: 92, ultra: 116 };
const GrassField = {
  N: 0, step: 0.9, mesh: null, mat: null, cx: null, cz: null, queue: [], cellX: null, cellZ: null, _m: new THREE.Matrix4(), _c: new THREE.Color(), _q: new THREE.Quaternion(), _s: new THREE.Vector3(), _p: new THREE.Vector3(), _col: [0, 0, 0],
  geo() {
    if (this._geo) return this._geo;
    const P = [], UV = [], Nn = [], R = rng(4242);
    for (let b = 0; b < 8; b++) {
      const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 0.42, ox = Math.cos(a) * r, oz = Math.sin(a) * r;
      const yaw = R() * Math.PI, h = 0.26 + R() * 0.26, w = 0.018 + R() * 0.014, lean = (R() - 0.5) * 0.3;
      const cx = Math.cos(yaw), sz = Math.sin(yaw), lx = Math.cos(yaw + 1.3) * lean, lz = Math.sin(yaw + 1.3) * lean;
      const pt = (t, side) => { const ww = w * (1 - t * 0.85) * side, bend = t * t; return [ox + cx * ww + lx * bend, h * t, oz + sz * ww + lz * bend]; };
      const v = [pt(0, -1), pt(0, 1), pt(0.55, -1), pt(0.55, 1), pt(1, 0)];
      const tris = [[0, 1, 3], [0, 3, 2], [2, 3, 4]];
      for (const tr of tris) for (const k of tr) { P.push(...v[k]); UV.push(0, k < 2 ? 0 : k < 4 ? 0.55 : 1); Nn.push(0, 1, 0); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    return (this._geo = g);
  },
  material() {
    if (this.mat) return this.mat;
    const m = this.mat = std({ color: 0xffffff, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = U.time; sh.uniforms.uGR = this.uR;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uGR; varying float vGT;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vGT = uv.y;
          #ifdef USE_INSTANCING
          { vec3 ip = instanceMatrix[3].xyz; float ph = ip.x * 0.37 + ip.z * 0.29;
            float gust = 0.6 + 0.4 * sin(uTime * 0.6 + ip.x * 0.02 + ip.z * 0.015);
            float t2 = uv.y * uv.y;
            transformed.x += (sin(uTime * 1.9 + ph) * 0.07 + 0.05) * t2 * gust;
            transformed.z += cos(uTime * 1.5 + ph * 1.3) * 0.05 * t2 * gust;
            float dc = length(ip.xz - cameraPosition.xz);
            transformed *= 1.0 - smoothstep(uGR * 0.62, uGR * 0.97, dc); }
          #endif`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vGT;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= mix(0.5, 1.15, vGT);')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');   // éclairé comme le sol, des deux côtés
    };
    return m;
  },
  uR: { value: 40 },
  warm(add) { const m = new THREE.InstancedMesh(this.geo(), this.material(), 1); m.setMatrixAt(0, new THREE.Matrix4()); m.setColorAt(0, new THREE.Color(1, 1, 1)); add(m, 110); },
  setQuality(key, fluid) {
    const n = HEADLESS ? 0 : fluid ? Math.min(GRASS_Q[key] || 0, 52) : (GRASS_Q[key] || 0);
    if (n === this.N && (this.mesh || !n || !this.scene)) return;
    this._build(n);
  },
  _build(n) {
    this.N = n; this.cx = this.cz = null; this.queue.length = 0;
    if (this.mesh) { this.mesh.parent && this.mesh.parent.remove(this.mesh); this.mesh.dispose(); this.mesh = null; }
    if (!n || !this.scene) return;
    const cnt = n * n, m = this.mesh = new THREE.InstancedMesh(this.geo(), this.material(), cnt);
    m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < cnt; i++) { m.setMatrixAt(i, z); m.setColorAt(i, this._c.setRGB(0.3, 0.45, 0.2)); }
    this.cellX = new Int32Array(cnt).fill(-2147483647); this.cellZ = new Int32Array(cnt).fill(-2147483647);
    this.uR.value = n * this.step * 0.5;
    this.scene.add(m);
  },
  init(scene) { this.scene = scene; if (this.N && !this.mesh) { const n = this.N; this.N = -1; this.setQuality(Object.keys(GRASS_Q).find(k => GRASS_Q[k] === n) || 'med', false); } },
  /* une case de la grille : position aléatoire dans la case, sol, couleur ; null si pas d'herbe */
  cell(gx, gz, slot) {
    const st = this.step, h1 = hash2(gx, gz, 611), h2v = hash2(gx, gz, 612);
    const x = (gx + h1) * st, z = (gz + h2v) * st, m = this._m;
    const ud = World.urb(x, z);
    if (ud <= S_EDGE) return this.cityCell(x, z, gx, gz, slot);
    let ok = ud > S_EDGE + 8;
    let g = null;
    if (ok) { g = World.ground(x, z, _grG); ok = g.surf === 'grass' && !g.road && !g.lane && !g.scenic && g.h > WATER + 1.4 && World.roadEdgeDist(x, z) > 2.2; }
    if (ok && z > World.coastZ(x) - 95) ok = false;   // plage
    if (ok) {
      const hx = World.terrainFlat(x + 1, z), hz = World.terrainFlat(x, z + 1), slope = Math.hypot(hx - g.h, hz - g.h);
      if (slope > 0.75) ok = false;
      else {
        terrainColor(x, z, g.h, slope, this._col, 0);
        const k = 0.85 + 0.3 * hash2(gx, gz, 613);
        this._c.setRGB(this._col[0] * k * 1.05, this._col[1] * k * 1.08, this._col[2] * k * 0.95);
        const s = 0.7 + 0.55 * hash2(gx, gz, 614) * (1 - slope * 0.5);
        this._q.setFromAxisAngle(_grUp, hash2(gx, gz, 615) * 6.283);
        m.compose(this._p.set(x, g.h - 0.03, z), this._q, this._s.set(s, s * (0.8 + 0.5 * hash2(gx, gz, 616)), s));
      }
    }
    if (!ok) m.makeScale(0, 0, 0);
    this.mesh.setMatrixAt(slot, m);
    if (ok) this.mesh.setColorAt(slot, this._c);
    this.cellX[slot] = gx; this.cellZ[slot] = gz;
  },
  /* pelouses de la ville : parcs, jardins des maisons et des villas (hors bâtiments, allées, parkings, piscines, courts) */
  cityCell(x, z, gx, gz, slot) {
    const m = this._m, p = World.blockPlan(Math.floor(x / B), Math.floor(z / B));
    let ok = !!p && (p.type === 'park' || p.type === 'houses' || p.type === 'villas');
    if (ok) { const [e, f, g2, h] = p.inner; ok = x > e + 0.5 && x < g2 - 0.5 && z > f + 0.5 && z < h - 0.5;
      if (ok && p.gp) ok = Scenic.edgeDist(x, z) > 1.2;   // v40 : grand parc : tout sauf l'allée
      else if (ok && p.type === 'park') { const cx = (e + g2) / 2, cz = (f + h) / 2; ok = Math.abs(x - cx) > 2.2 && Math.abs(z - cz) > 2.2 && Math.hypot(x - cx, z - cz) > 6; } }   // allées et fontaine du parc
    if (ok) for (const b of p.blds) if (Math.abs(x - b.x) < b.w / 2 + 1 && Math.abs(z - b.z) < b.d / 2 + 1) { ok = false; break; }
    if (ok) for (const ex of p.extras) {
      if (ex.r && x > ex.r[0] - 0.6 && x < ex.r[2] + 0.6 && z > ex.r[1] - 0.6 && z < ex.r[3] + 0.6) { ok = false; break; }
      if (ex.t === 'pool' && Math.abs(x - ex.x) < ex.w / 2 + 1 && Math.abs(z - ex.z) < ex.d / 2 + 1) { ok = false; break; }
    }
    if (ok) {
      const k = 0.8 + 0.4 * hash2(gx, gz, 613);
      this._c.setRGB(0.1 * k, 0.19 * k, 0.045 * k);
      const s = 0.55 + 0.4 * hash2(gx, gz, 614);   // gazon plus ras qu'un pré
      this._q.setFromAxisAngle(_grUp, hash2(gx, gz, 615) * 6.283);
      m.compose(this._p.set(x, (p.gp ? GP_LAWN : CURB) + 0.01, z), this._q, this._s.set(s, s * 0.7, s));
    } else m.makeScale(0, 0, 0);
    this.mesh.setMatrixAt(slot, m); if (ok) this.mesh.setColorAt(slot, this._c);
    this.cellX[slot] = gx; this.cellZ[slot] = gz;
  },
  update(dt, cam) {
    if (!this.mesh || !cam) return;
    const N = this.N, st = this.step, cx = Math.floor(cam.position.x / st) - (N >> 1), cz = Math.floor(cam.position.z / st) - (N >> 1);
    // loin de toute campagne (en ville, en altitude) : rien à faire
    if (cx !== this.cx || cz !== this.cz) {
      this.cx = cx; this.cz = cz;
      // cases de la fenêtre dont l'emplacement contient une autre case : à recalculer (les plus proches d'abord)
      const q = this.queue; q.length = 0;
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const gx = cx + i, gz = cz + j, slot = (((gx % N) + N) % N) * N + (((gz % N) + N) % N);
        if (this.cellX[slot] !== gx || this.cellZ[slot] !== gz) q.push(gx, gz, slot);
      }
      this.qi = 0;
      if (q.length > 3 * 2000) {   // saut (téléportation, démarrage) : on trie par distance au centre
        const c0x = cx + N / 2, c0z = cz + N / 2, idx = []; for (let k = 0; k < q.length; k += 3) idx.push(k);
        idx.sort((a, b) => ((q[a] - c0x) ** 2 + (q[a + 1] - c0z) ** 2) - ((q[b] - c0x) ** 2 + (q[b + 1] - c0z) ** 2));
        const q2 = []; for (const k of idx) q2.push(q[k], q[k + 1], q[k + 2]); this.queue = q2;
      }
    }
    const q = this.queue; if (this.qi >= q.length) return;
    const t0 = performance.now(), budget = this.force ? 1e9 : 1.4;
    let n = 0;
    while (this.qi < q.length) { this.cell(q[this.qi], q[this.qi + 1], q[this.qi + 2]); this.qi += 3; if ((++n & 31) === 0 && performance.now() - t0 > budget) break; }
    this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  },
};
const _grG = {}, _grUp = new THREE.Vector3(0, 1, 0);
