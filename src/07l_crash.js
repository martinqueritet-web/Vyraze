/* =====================================================================
   Module 07l : dégâts de carrosserie localisés (v24)
   - chaque choc est relevé par la résolution des collisions (point de contact,
     direction, vitesse d'impact) : la carrosserie s'enfonce à l'endroit exact du choc
   - bosses (déformation des sommets d'une copie de la géométrie), rayures et peinture
     arrachée, phares / feux cassés, pare-chocs qui pend puis tombe, capot qui se plie,
     débris et éclats qui tombent sur la route
   - conduite : perte de puissance, ratés, voiture qui tire, fumée, puis panne moteur
   - toutes les voitures : la tienne, la circulation, la police, les voitures garées
   La copie de la géométrie n'est faite qu'au premier choc visible, et la déformation
   n'est recalculée qu'au moment d'un choc : rien ne coûte entre deux chocs.
   ===================================================================== */
const _crV = new THREE.Vector3(), _crV2 = new THREE.Vector3();
const CRASH = {
  vMin: 2.2,          // vitesse d'impact (m/s) en dessous de laquelle rien ne se voit
  vFull: 18,          // vitesse d'impact (≈ 65 km/h) du choc maximal
  maxDent: 0.4,       // enfoncement maximal cumulé (m)
  near2: 130 * 130,   // au-delà, les chocs sont mémorisés et appliqués quand la voiture se rapproche
  perFrame: 1,        // déformations calculées au plus par image (carambolage : le reste attend l'image suivante)
};
/* bruit déterministe sur la position d'origine (les sommets confondus restent soudés) */
function crHash(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }

/* subdivision d'une géométrie non indexée : chaque arête plus longue que maxEdge est coupée en son milieu.
   La décision ne dépend que de l'arête : deux triangles voisins coupent la même arête au même point (aucune fissure).
   Attributs « par matériau » (codes, rugosité, roues) : copiés du premier sommet ; les autres : moyenne. */
const CR_CONST = { aFx: 1, aWh: 1, aRM: 1 };
function crTessellate(geo, maxEdge, passes, maxVerts) {
  let g = geo;
  for (let pass = 0; pass < passes; pass++) {
    const P = g.attributes.position.array, n = P.length / 3; if (n >= maxVerts) break;
    const m2 = maxEdge * maxEdge, nt = n / 3, mask = new Uint8Array(nt);
    let outT = 0, budget = maxVerts - n;
    for (let t = 0; t < nt; t++) {
      const a = t * 9;
      const l = (o1, o2) => { const dx = P[o1] - P[o2], dy = P[o1 + 1] - P[o2 + 1], dz = P[o1 + 2] - P[o2 + 2]; return dx * dx + dy * dy + dz * dz > m2; };
      let m = (l(a, a + 3) ? 1 : 0) | (l(a + 3, a + 6) ? 2 : 0) | (l(a + 6, a) ? 4 : 0);
      const add = m === 0 ? 0 : m === 7 ? 3 : (m === 1 || m === 2 || m === 4) ? 1 : 2;
      if (add && budget < add * 3) m = 0; else budget -= add * 3;
      mask[t] = m; outT += 1 + (m === 0 ? 0 : m === 7 ? 3 : (m === 1 || m === 2 || m === 4) ? 1 : 2);
    }
    if (outT === nt) break;
    const names = Object.keys(g.attributes), A = names.map(k => g.attributes[k].array), S = names.map(k => g.attributes[k].itemSize), K = names.map(k => !!CR_CONST[k]);
    const O = S.map(sz => new Float32Array(outT * 3 * sz)), w = new Int32Array(names.length);
    // sommet : i >= 0 sommet existant ; milieu de (i, j) codé par j >= 0
    const put = (i, j, f) => { for (let k = 0; k < A.length; k++) { const a = A[k], sz = S[k], o = O[k]; let p = w[k];
      if (j < 0 || K[k]) { const src = (j < 0 ? i : f) * sz; for (let c = 0; c < sz; c++) o[p++] = a[src + c]; }
      else { const si = i * sz, sj = j * sz; for (let c = 0; c < sz; c++) o[p++] = (a[si + c] + a[sj + c]) * 0.5; }
      w[k] = p; } };
    for (let t = 0; t < nt; t++) {
      const a = t * 3, b = a + 1, c = a + 2, m = mask[t];
      // raccourcis : V(x) sommet, M(x, y) milieu
      if (m === 0) { put(a, -1, a); put(b, -1, a); put(c, -1, a); continue; }
      if (m === 7) {
        put(a, -1, a); put(a, b, a); put(c, a, a);
        put(a, b, a); put(b, -1, a); put(b, c, a);
        put(c, a, a); put(b, c, a); put(c, -1, a);
        put(a, b, a); put(b, c, a); put(c, a, a);
      } else if (m === 1) { put(a, -1, a); put(a, b, a); put(c, -1, a); put(a, b, a); put(b, -1, a); put(c, -1, a); }
      else if (m === 2) { put(a, -1, a); put(b, -1, a); put(b, c, a); put(a, -1, a); put(b, c, a); put(c, -1, a); }
      else if (m === 4) { put(a, -1, a); put(b, -1, a); put(c, a, a); put(c, a, a); put(b, -1, a); put(c, -1, a); }
      else if (m === 3) { put(a, b, a); put(b, -1, a); put(b, c, a); put(a, -1, a); put(a, b, a); put(b, c, a); put(a, -1, a); put(b, c, a); put(c, -1, a); }
      else if (m === 6) { put(c, a, a); put(b, c, a); put(c, -1, a); put(a, -1, a); put(b, -1, a); put(b, c, a); put(a, -1, a); put(b, c, a); put(c, a, a); }
      else { put(a, -1, a); put(a, b, a); put(c, a, a); put(a, b, a); put(b, -1, a); put(c, -1, a); put(a, b, a); put(c, -1, a); put(c, a, a); }   // m === 5
    }
    const ng = new THREE.BufferGeometry();
    names.forEach((k, i) => ng.setAttribute(k, new THREE.BufferAttribute(O[i], S[i])));
    if (g !== geo) g.dispose();
    g = ng;
  }
  return g;
}
/* géométries subdivisées, une par modèle (préparées en tâche de fond après le chargement) */
const CrashLib = {
  map: new Map(), todo: null,
  get(base, edge, maxV) { let g = this.map.get(base); if (!g) { g = base.index ? base : crTessellate(base, edge, 3, maxV); g.computeBoundingSphere(); this.map.set(base, g); } return g; },
  /* une géométrie à la fois, pendant les images calmes */
  tasks() {
    if (!this.todo) {
      this.todo = [];
      for (const t of Object.keys(CAR_TYPES)) this.todo.push(() => this.get(CarLib.get(t, 0), 0.32, 60000));
      // choc fictif hors scène : le premier vrai choc de la partie ne paie pas la compilation du code
      for (const kind of ['sedan', 'police']) this.todo.push(() => {
        const mm = kind === 'police' ? makePoliceCar(false, 0) : makeCarMesh(kind, 0x808080), g = mm.group, body = { pos: new THREE.Vector3(), yaw: 0, vel: new THREE.Vector3() };
        const vis = kind === 'police' ? { grp: g, kind: 'police', cg: 0 } : { grp: g, kind: 'cv4', mm, cg: 0 };
        const D = Crash.stateOf(vis, body); Crash.silent = true; Crash.dent(D, { x: 0.9, y: 0.5, z: 0.4, dx: -1, dz: 0, wdx: -1, wdz: 0, s: 0.7 });
        Crash.silent = false;
        CarDmg.reset(g); if (mm.mat) mm.mat.dispose();
      });
      this.todo.push(() => { const G = policeCarGeos(); for (const k in G) if (G[k] && G[k].attributes && !G[k].index && ['black', 'white', 'glass', 'chrome', 'dark', 'rubber', 'lens', 'head', 'tail', 'amber', 'interior'].includes(k)) this.get(G[k], 0.36, 30000); });
    }
    return this.todo;
  },
  /* préparation normalement faite pendant l'écran de démarrage (Preload) ; sinon, une tâche de temps en temps en jeu */
  idle(dt) {
    this.tasks();
    this.wait = (this.wait || 0) - dt;
    if (this.todo.length && this.wait <= 0 && dt < 0.05) { this.todo.shift()(); this.wait = 0.4; }
  },
};
const Crash = {
  pend: new Map(), queue: [], live: new Set(), debris: null, smokeT: 0, msgT: 0,
  /* ---------- relevé des contacts (appelé par collideStatic / collideBodies) ----------
     (px, pz) : point de contact ; (nx, nz) : direction vers l'intérieur de la voiture ;
     imp : vitesse d'impact normale ; vt : vitesse de glissement */
  report(body, px, pz, nx, nz, imp, vt) {
    if (!body || body.noCrash) return;
    const scrape = imp < CRASH.vMin;
    if (scrape && vt < 5) return;
    const p = this.pend.get(body);
    const score = scrape ? vt * 0.1 : imp;
    if (p && p.score >= score) return;
    if (p) { p.px = px; p.pz = pz; p.nx = nx; p.nz = nz; p.imp = imp; p.vt = vt; p.score = score; p.scrape = scrape; }
    else this.pend.set(body, { px, pz, nx, nz, imp, vt, score, scrape });
  },
  /* ---------- quelle voiture visible correspond à ce corps physique ---------- */
  visOf(G, body) {
    if (body === G.player) {
      const c = G.car; if (!c) return null;
      if (c.mm && c.mm.u) return { grp: c.mm.group, kind: 'cv4', mm: c.mm, cg: c.cgZ || 0 };
      return { grp: c.root, kind: 'super', car: c, cg: 0 };
    }
    if (typeof TrafficCar !== 'undefined' && body instanceof TrafficCar) {
      const g = body.mesh; if (!g) return null;
      if (g.userData.sc) return { grp: g, kind: 'super', car: g.userData.sc, cg: 0 };
      if (body.mm && body.mm.u && CAR_TYPES[body.mm.type]) return { grp: g, kind: 'cv4', mm: body.mm, cg: 0 };
      if (g.userData.body) return { grp: g, kind: 'police', cg: 0 };
      return null;
    }
    for (const u of Police.units) if (u.veh === body) return { grp: u.mesh, kind: 'police', unit: u, cg: 0 };
    if (typeof Missions !== 'undefined') for (const d of Missions.drivers) if (d.veh === body && d.mm && d.mm.u) return { grp: d.mm.group, kind: 'cv4', mm: d.mm, cg: body.cgZ || 0, drv: d };
    return null;
  },
  /* état de dégâts attaché au groupe de la voiture (partagé avec les pneus / vitres de la v19) */
  stateOf(vis, body) {
    const D = CarDmg.of(vis.grp);
    if (!D.cr) {
      D.cr = { kind: vis.kind, grp: vis.grp, mm: vis.mm || null, car: vis.car || null, recs: null, ext: null, zone: new Float32Array(6), lamps: null, fell: [0, 0], hp: 100, hits: [], broke: false, lastT: -1, nDent: 0 };
      if (vis.mm) D.mm = vis.mm;
      D.body = vis.mm ? vis.mm.mesh : (vis.grp.userData.body || vis.grp);
      const info = vis.kind === 'super' ? null : Ballistics.carInfo(vis.kind === 'police' ? 'police' : vis.mm.type);
      if (info) { D.wheels = info.wheels; D.wR = info.wR; }
    }
    D.cr.cg = vis.cg; D.ent = body; D.cr.body = body;
    if (body && body.step && D.flat && body.flat !== D.flat) body.flat = D.flat;
    return D;
  },
  hpOf(D) { const b = D.cr.body; if (!b) return D.cr.hp; if (typeof TrafficCar !== 'undefined' && b instanceof TrafficCar) return b.pveh ? b.pveh.health : D.cr.hp; return b.health; },

  /* ---------- copie de la géométrie (au premier choc visible) ---------- */
  ensureGeo(D) {
    const S = D.cr; if (S.recs) return S;
    const recs = [], add = (mesh, base, own, opts) => {
      const geo = own ? CrashLib.get(base, opts.edge || 0.32, opts.maxV || 60000).clone() : base;   // copie subdivisée : les grands panneaux plats (portières) peuvent se bosseler
      const pos = geo.attributes.position, n = pos.count;
      const r = { mesh, geo, base, own, n, orig: new Float32Array(pos.array), origN: geo.attributes.normal ? new Float32Array(geo.attributes.normal.array) : null,
        off: new Float32Array(n * 3), skip: new Uint8Array(n), lamp: new Int16Array(n).fill(-1), dead: new Uint8Array(n), indexed: !!geo.index,
        M: null, Mi: null, bp: null, col: geo.attributes.color || null, fx: geo.attributes.aFx || null, rm: geo.attributes.aRM || null, origCol: null, origFx: null, origRM: null, paint: opts.paint };
      if (r.col) r.origCol = new Float32Array(r.col.array);
      if (r.fx) r.origFx = new Float32Array(r.fx.array);
      if (r.rm) r.origRM = new Float32Array(r.rm.array);
      if (opts.M) {   // maillage décalé dans le repère de la carrosserie (marquages de la police)
        r.M = opts.M.clone(); r.Mi = new THREE.Matrix3().setFromMatrix4(r.M).invert();
        r.bp = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { _crV.fromArray(r.orig, i * 3).applyMatrix4(r.M); _crV.toArray(r.bp, i * 3); }
      }
      if (own) mesh.geometry = geo;
      recs.push(r); return r;
    };
    if (S.kind === 'cv4') {
      const mm = S.mm, base = CarLib.get(mm.type, 0);
      const r = add(mm.mesh, base, true, { paint: true });
      mm.dgeo = r.geo; if (mm.lod !== 0) mm.mesh.geometry = CarLib.get(mm.type, mm.lod);
      const W = r.geo.attributes.aWh.array, F = r.geo.attributes.aFx.array;   // copie subdivisée : mêmes indices que r
      for (let i = 0; i < r.n; i++) {
        if (W[i * 4 + 3] > 0.5) { r.skip[i] = 1; continue; }   // roues : jamais déformées
        const e = F[i * 2 + 1];
        if (e > 0.5 && e < 5.5 && !(e > 3.5 && e < 4.5)) r.lamp[i] = (e < 1.5 || e > 4.5 ? 0 : e < 2.5 ? 1 : 2);   // 0 phare, 1 feu, 2 clignotant (4 = enseigne de taxi)
      }
    } else if (S.kind === 'super') {
      const C = S.car, body = C.body, mats = C.mats;
      for (const m of body.children) {
        if (!m.isMesh || m.userData.noDent) continue;
        const r = add(m, m.geometry, false, { paint: Array.isArray(m.material) ? m.material.includes(mats.paint) : m.material === mats.paint });
        if (m.material === mats.led) r.lamp.fill(0); else if (m.material === mats.tail) r.lamp.fill(1);
      }
    } else {
      const body = S.grp.userData.body, P = policeMats();
      for (const m of body.children) {
        if (!m.isMesh) continue;
        m.updateMatrix();
        const ident = m.position.lengthSq() < 1e-8 && m.rotation.x === 0 && m.rotation.y === 0 && m.rotation.z === 0;
        const r = add(m, m.geometry, true, { paint: m.material === P.black || m.material === P.white, M: ident ? null : m.matrix, edge: 0.36, maxV: 30000 });
        if (m.material === P.head || m.material === P.lens) r.lamp.fill(0); else if (m.material === P.tail) r.lamp.fill(1); else if (m.material === P.amber) r.lamp.fill(2);
      }
    }
    // étendue de la carrosserie (repère de la voiture) et groupes de feux (type × côté × bout)
    let zF = -1e9, zR = 1e9, hw = 0, top = 0;
    const lampG = new Map();
    for (const r of recs) for (let i = 0; i < r.n; i++) {
      if (r.skip[i]) continue;
      const a = r.bp || r.orig, x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2];
      if (z > zF) zF = z; if (z < zR) zR = z; if (Math.abs(x) > hw) hw = Math.abs(x); if (y > top) top = y;
      if (r.lamp[i] >= 0) {
        const key = r.lamp[i] * 4 + (x > 0 ? 0 : 1) * 2 + (z > 0 ? 0 : 1);
        let L = lampG.get(key); if (!L) lampG.set(key, L = { key, type: r.lamp[i], left: x > 0, front: z > 0, x: 0, y: 0, z: 0, n: 0, broken: false });
        L.x += x; L.y += y; L.z += z; L.n++;
      }
    }
    for (const L of lampG.values()) { L.x /= L.n; L.y /= L.n; L.z /= L.n; }
    for (const r of recs) for (let i = 0; i < r.n; i++) if (r.lamp[i] >= 0) { const a = r.bp || r.orig; r.lamp[i] = r.lamp[i] * 4 + (a[i * 3] > 0 ? 0 : 1) * 2 + (a[i * 3 + 2] > 0 ? 0 : 1); }
    S.recs = recs; S.lamps = lampG; S.ext = { zF, zR, hw: Math.max(0.6, hw), top: Math.max(1, top), L: zF - zR };
    return S;
  },
  /* ---------- un choc : bosse + rayures + conséquences ---------- */
  dent(D, h) {
    const S = this.ensureGeo(D), E = S.ext;
    const s = h.s, px = h.x, pz = h.z, py = h.y, dx = h.dx, dz = h.dz;
    const R = h.scrape ? 0.5 : 0.38 + 0.62 * s, R2 = R * R, Ry2 = (R * 1.15) * (R * 1.15);
    const depth = h.scrape ? 0.004 : 0.03 + 0.2 * s, cap = CRASH.maxDent;
    const Rs = R * (h.scrape ? 1.2 : 0.9), Rs2 = Rs * Rs;
    for (const r of S.recs) {
      const a = r.bp || r.orig, off = r.off, col = r.col ? r.col.array : null, fx = r.fx ? r.fx.array : null, rm = r.rm ? r.rm.array : null;
      let touchedCol = false;
      for (let i = 0; i < r.n; i++) {
        if (r.skip[i]) continue;
        const o = i * 3, ox = a[o] - px, oy = a[o + 1] - py, oz = a[o + 2] - pz;
        const dh = ox * ox + oz * oz;
        if (dh > Rs2) continue;
        const d2 = dh / R2 + oy * oy / Ry2;
        if (d2 < 1) {
          const f = (1 - d2) * (1 - d2), nz = 0.7 + 0.6 * crHash(a[o], a[o + 1], a[o + 2]);
          const push = depth * f * nz;
          let qx = off[o] + dx * push, qz = off[o + 2] + dz * push;
          const m = Math.hypot(qx, qz); if (m > cap) { qx *= cap / m; qz *= cap / m; }
          off[o] = qx; off[o + 2] = qz; off[o + 1] -= push * 0.18 * (oy > 0 ? 1 : -0.4);   // la tôle s'affaisse un peu
        }
        // rayures / éclats de peinture (peinture seulement)
        if (col && r.paint) {
          const fs = 1 - (dh / Rs2 + oy * oy / (Rs2 * 1.2));
          if (fs > 0) {
            const hs = crHash(a[o] * 3.1, a[o + 1] * 5.3, a[o + 2] * 2.7);
            const k = Math.min(0.7, (h.scrape ? 0.45 : 0.2 + 0.5 * s) * fs * (hs > 0.55 ? 1 : 0.1));   // éclats épars, pas une tache uniforme
            if (k > 0.02) {
              if (fx && fx[i * 2] > 0.5) {   // modèles courants : la peinture part, le métal apparaît
                fx[i * 2] = Math.max(0, fx[i * 2] - k * 0.9);
                col[o] += (0.46 - col[o]) * k; col[o + 1] += (0.46 - col[o + 1]) * k; col[o + 2] += (0.48 - col[o + 2]) * k;
                if (rm) rm[i * 2] = Math.min(1, rm[i * 2] + k * 0.5);
              } else if (!fx) { const t = 1 - k * 0.45; col[o] *= t; col[o + 1] *= t; col[o + 2] *= t; }
              touchedCol = true;
            }
          }
        }
      }
      if (touchedCol) { r.col.needsUpdate = true; if (r.fx) r.fx.needsUpdate = true; if (r.rm) r.rm.needsUpdate = true; }
    }
    if (h.scrape) { this.rebuild(S); return; }
    // zones : AVG AVD MG MD ARG ARD (G = x > 0)
    const zf = pz > E.zR + E.L * 0.7 ? 0 : pz < E.zR + E.L * 0.3 ? 2 : 1, cen = Math.abs(px) < E.hw * 0.35;
    const inc = s * 0.55;
    if (cen && zf !== 1) { S.zone[zf * 2] = Math.min(1, S.zone[zf * 2] + inc * 0.75); S.zone[zf * 2 + 1] = Math.min(1, S.zone[zf * 2 + 1] + inc * 0.75); }
    else S.zone[zf * 2 + (px > 0 ? 0 : 1)] = Math.min(1, S.zone[zf * 2 + (px > 0 ? 0 : 1)] + inc);
    S.nDent++;
    // feux cassés : ceux qui sont dans la zone du choc
    for (const L of S.lamps.values()) {
      if (L.broken) continue;
      const d = Math.hypot(L.x - px, L.z - pz);
      if (d < R * 1.1 && s > 0.16) this.breakLamp(D, L, h);
    }
    // pare-chocs qui tombe
    for (let e = 0; e < 2; e++) {
      const zm = Math.max(S.zone[e * 4], S.zone[e * 4 + 1]);   // e = 0 avant (zones 0-1), e = 1 arrière (zones 4-5)
      if (!S.fell[e] && zm > 0.92 && S.zone[e * 4] + S.zone[e * 4 + 1] > 1.35) this.dropBumper(D, e);
    }
    this.rebuild(S);
    // conséquences : vitres, pneus, éclats
    if (this.silent) return;
    const wp = this.toWorld(D, px, py, pz, _crV2);
    if (S.kind !== 'super') {
      if (zf === 1 && s > 0.5 && Math.random() < s) CarDmg.shatter(S.grp, D, px > 0 ? 2 : 3, wp, _crV.set(-h.wdx, 0.3, -h.wdz));
      else if (zf !== 1 && s > 0.85 && Math.random() < 0.5) CarDmg.shatter(S.grp, D, zf === 0 ? 0 : 1, wp, _crV.set(-h.wdx, 0.4, -h.wdz));
      if (s > 0.6 && D.wheels) for (let wi = 0; wi < 4; wi++) { const W = D.wheels[wi]; if (W && !D.tflat[wi] && Math.hypot(W.x - px, W.z - pz) < 0.75 && Math.random() < 0.45) { CarDmg.puncture(D.ent, S.grp, D, wi, wp); break; } }
    }
    this.chips(D, wp, h, s);
  },
  /* cumul des déformations + parties qui pendent → positions, normales */
  rebuild(S) {
    const E = S.ext, Z = S.zone;
    const hang = (zl, zr) => [Math.max(0, Math.min(1, (zl - 0.42) / 0.4)) * 0.2, Math.max(0, Math.min(1, (zr - 0.42) / 0.4)) * 0.2];
    const hf = S.fell[0] ? [0, 0] : hang(Z[0], Z[1]), hr = S.fell[1] ? [0, 0] : hang(Z[4], Z[5]);
    const bumpY = Math.min(0.78, E.top * 0.42), hoodK = Math.max(0, (Z[0] + Z[1]) / 2 - 0.25), trunkK = Math.max(0, (Z[4] + Z[5]) / 2 - 0.3) * 0.6;
    const t = new THREE.Vector3();
    for (const r of S.recs) {
      const a = r.bp || r.orig, off = r.off, P = r.geo.attributes.position.array, n = r.n;
      for (let i = 0; i < n; i++) {
        const o = i * 3;
        if (r.skip[i]) { P[o] = r.orig[o]; P[o + 1] = r.orig[o + 1]; P[o + 2] = r.orig[o + 2]; continue; }
        const x = a[o], y = a[o + 1], z = a[o + 2];
        let ox = off[o], oy = off[o + 1], oz = off[o + 2];
        // pare-chocs qui pend : charnière du côté intact, il s'ouvre vers l'extérieur et tombe vers le sol
        if (y < bumpY) {
          let H = null, sg = 0;
          if (z > E.zF - 0.42 && (hf[0] || hf[1])) { H = hf; sg = 1; } else if (z < E.zR + 0.42 && (hr[0] || hr[1])) { H = hr; sg = -1; }
          if (H) { const u = Math.max(0, Math.min(1, (x / E.hw + 1) / 2)), dr = H[0] * u * u + H[1] * (1 - u) * (1 - u); oy -= dr; oz += sg * dr * 0.45; }
        }
        // capot plié (et un peu le coffre)
        if (hoodK > 0 && z > E.zF - 1.4 && z < E.zF - 0.25 && y > E.top * 0.45 && y < E.top * 0.8) { const q = (z - (E.zF - 1.4)) / 1.15, w = 1 - (x / E.hw) * (x / E.hw); oy += 0.1 * hoodK * Math.sin(Math.PI * q) * Math.max(0, w); }
        if (trunkK > 0 && z < E.zR + 1.0 && z > E.zR + 0.2 && y > E.top * 0.5 && y < E.top * 0.82) { const q = (z - (E.zR + 0.2)) / 0.8, w = 1 - (x / E.hw) * (x / E.hw); oy += 0.08 * trunkK * Math.sin(Math.PI * q) * Math.max(0, w); }
        if (r.Mi) { t.set(ox, oy, oz).applyMatrix3(r.Mi); ox = t.x; oy = t.y; oz = t.z; }
        P[o] = r.orig[o] + ox; P[o + 1] = r.orig[o + 1] + oy; P[o + 2] = r.orig[o + 2] + oz;
      }
      // feux cassés (modèles à éléments séparés) : le verre disparaît
      if (!r.fx) for (const L of S.lamps.values()) if (L.broken) for (let i = 0; i < n; i++) if (r.lamp[i] === L.key) { const o = i * 3; P[o] = P[o + 1] = P[o + 2] = 0; if (r.M) { _crV.set(L.x * 0.98, L.y, L.z * 0.98).applyMatrix4(_crM.copy(r.M).invert()); P[o] = _crV.x; P[o + 1] = _crV.y; P[o + 2] = _crV.z; } else { P[o] = L.x * 0.98; P[o + 1] = L.y; P[o + 2] = L.z * 0.98; } }
      r.geo.attributes.position.needsUpdate = true;
      this.normals(r);
      r.geo.computeBoundingSphere();
    }
  },
  /* normales : facettes froissées là où la tôle a bougé */
  normals(r) {
    const g = r.geo, Nn = g.attributes.normal; if (!Nn) return;
    if (r.indexed) { g.computeVertexNormals(); return; }
    const P = g.attributes.position.array, N = Nn.array, O = r.origN, off = r.off;
    for (let t = 0; t < r.n; t += 3) {
      const a = t * 3, b = a + 3, c = a + 6;
      const m0 = Math.abs(off[a]) + Math.abs(off[a + 1]) + Math.abs(off[a + 2]), m1 = Math.abs(off[b]) + Math.abs(off[b + 1]) + Math.abs(off[b + 2]), m2 = Math.abs(off[c]) + Math.abs(off[c + 1]) + Math.abs(off[c + 2]);
      if (m0 + m1 + m2 < 1e-4) { for (let k = a; k < a + 9; k++) N[k] = O[k]; continue; }
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      let fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
      const l = Math.hypot(fx, fy, fz); if (l < 1e-10) continue;
      fx /= l; fy /= l; fz /= l;
      if (fx * O[a] + fy * O[a + 1] + fz * O[a + 2] < 0) { fx = -fx; fy = -fy; fz = -fz; }
      for (let j = 0; j < 3; j++) {
        const k = a + j * 3, w = Math.min(0.85, (j === 0 ? m0 : j === 1 ? m1 : m2) * 6);
        const nx = O[k] * (1 - w) + fx * w, ny = O[k + 1] * (1 - w) + fy * w, nz = O[k + 2] * (1 - w) + fz * w;
        const ln = Math.hypot(nx, ny, nz) || 1; N[k] = nx / ln; N[k + 1] = ny / ln; N[k + 2] = nz / ln;
      }
    }
    Nn.needsUpdate = true;
  },
  breakLamp(D, L, h) {
    const S = D.cr; L.broken = true;
    for (const r of S.recs) if (r.fx) {   // modèles courants : le feu s'éteint, verre noirci et fendu
      const fx = r.fx.array, col = r.col.array, rm = r.rm.array;
      for (let i = 0; i < r.n; i++) if (r.lamp[i] === L.key) { fx[i * 2 + 1] = 0; col[i * 3] = 0.05; col[i * 3 + 1] = 0.05; col[i * 3 + 2] = 0.055; rm[i * 2] = 0.3; }
      r.fx.needsUpdate = true; r.col.needsUpdate = true; r.rm.needsUpdate = true;
    }
    if (this.silent) return;
    const wp = this.toWorld(D, L.x, L.y, L.z, _crV2);
    Parts.glass(wp, _crV.set(-h.wdx, 0.5, -h.wdz), 0.6, 0.25);
    if (L.type === 0 && D.cr.body && D.cr.body.step) { const b = D.cr.body; b.lampOut = b.lampOut || [0, 0]; b.lampOut[L.left ? 0 : 1] = 1; }
    if (Sfx.glass && this.audible(wp)) Sfx.glass(0);
  },
  dropBumper(D, e) {
    const S = D.cr, E = S.ext; S.fell[e] = 1;
    const bumpY = Math.min(0.78, E.top * 0.42), zc = e === 0 ? E.zF - 0.2 : E.zR + 0.2;
    for (const r of S.recs) {
      const a = r.bp || r.orig, col = r.col ? r.col.array : null, fx = r.fx ? r.fx.array : null;
      for (let i = 0; i < r.n; i++) {
        if (r.skip[i]) continue; const o = i * 3, y = a[o + 1], z = a[o + 2];
        if (y > bumpY || (e === 0 ? z < E.zF - 0.42 : z > E.zR + 0.42)) continue;
        r.off[o + 2] += e === 0 ? -0.12 : 0.12;   // la poutre de choc apparaît derrière
        if (col && r.paint) { if (fx) fx[i * 2] = 0; col[o] = 0.07; col[o + 1] = 0.07; col[o + 2] = 0.075; }
      }
      if (col) r.col.needsUpdate = true; if (fx) r.fx.needsUpdate = true;
    }
    const wp = this.toWorld(D, 0, bumpY * 0.6, zc, _crV2), b = D.cr.body, f = b ? fwdOf(b.yaw || 0) : { x: 0, z: 1 };
    const sp = b && b.vel ? b.vel : _crV.set(0, 0, 0);
    this.spawnPiece(wp, sp.x * 0.6 + f.x * (e === 0 ? 1.5 : -1.5), 1.2, sp.z * 0.6 + f.z * (e === 0 ? 1.5 : -1.5), E.hw * 1.6, 0.2, 0.09, this.paintOf(D), b ? b.yaw || 0 : 0);
    if (typeof UIHooks !== 'undefined' && D.cr.body && typeof Game !== 'undefined' && D.cr.body === Game.player) UIHooks.toast(e === 0 ? 'Pare-chocs avant arraché' : 'Pare-chocs arrière arraché');
  },
  paintOf(D) {
    const S = D.cr;
    if (S.kind === 'cv4') { const c = S.mm.u.uPaint.value; return [c.r, c.g, c.b]; }
    if (S.kind === 'super') { const c = S.car.mats.paint.color; return [c.r, c.g, c.b]; }
    return Math.random() < 0.5 ? [0.02, 0.02, 0.025] : [0.85, 0.85, 0.84];
  },
  /* éclats : morceaux de plastique, de peinture et de verre qui tombent sur la route */
  chips(D, wp, h, s) {
    const n = Math.round(s * 7), pc = this.paintOf(D);
    for (let k = 0; k < n; k++) {
      const big = Math.random() < 0.35, c = Math.random() < 0.55 ? pc : [0.03, 0.03, 0.035];
      this.spawnPiece(wp, -h.wdx * (1 + Math.random() * 3) + (Math.random() - 0.5) * 3, 1 + Math.random() * 2.5, -h.wdz * (1 + Math.random() * 3) + (Math.random() - 0.5) * 3,
        big ? 0.12 + Math.random() * 0.22 : 0.05 + Math.random() * 0.08, 0.012 + Math.random() * 0.02, big ? 0.08 + Math.random() * 0.14 : 0.04 + Math.random() * 0.06, c, Math.random() * 6);
    }
    if (s > 0.25) Parts.dust(wp, _crV.set(-h.wdx * 0.5, 0.6, -h.wdz * 0.5), 0.5 + s * 0.8, [0.55, 0.55, 0.55]);
    if (s > 0.3) Parts.sparks(wp, _crV.set(-h.wdx, 0.4, -h.wdz), s);
  },
  toWorld(D, x, y, z, out) {
    const b = D.cr.body;
    if (b && b.pos) { const yaw = b.yaw || 0, c = Math.cos(yaw), s = Math.sin(yaw), cg = D.cr.cg || 0, zz = z - cg; return out.set(b.pos.x + x * c + zz * s, b.pos.y + y, b.pos.z - x * s + zz * c); }
    return out.set(x, y, z).applyMatrix4(D.cr.grp.matrixWorld);
  },
  audible(p) { return typeof Game !== 'undefined' && Game.camera && Game.camera.position.distanceToSquared(p) < 70 * 70; },

  /* ---------- débris (une seule instance pour tous : 1 appel de dessin) ---------- */
  init(scene) {
    if (this.debris) return;
    const N = 96, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.35 }), N);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.visible = false; m.userData.noRay = true;
    scene.add(m);
    this.debris = { m, N, list: [] };
  },
  warm(add) { if (this.debris) { const m = new THREE.InstancedMesh(this.debris.m.geometry, this.debris.m.material, 1); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3).fill(1), 3); m.setMatrixAt(0, new THREE.Matrix4()); m.count = 1; add(m, 143); } },
  spawnPiece(p, vx, vy, vz, sx, sy, sz, col, yaw) {
    const B = this.debris; if (!B) return;
    if (B.list.length >= B.N) B.list.shift();
    B.list.push({ p: p.clone(), v: new THREE.Vector3(vx, vy, vz), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 0.5, yaw, Math.random() * 0.5)), w: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 9), s: new THREE.Vector3(sx, sy, sz), c: col, t: 0, rest: false });
  },
  updateDebris(dt, G) {
    const B = this.debris; if (!B || !B.list.length) { if (B && B.m.visible) { B.m.visible = false; B.m.count = 0; } return; }
    const cp = G.camera ? G.camera.position : _crV.set(0, 0, 0), dq = new THREE.Quaternion(), m4 = new THREE.Matrix4();
    for (let i = B.list.length - 1; i >= 0; i--) {
      const d = B.list[i]; d.t += dt;
      if (d.t > 45 || d.p.distanceToSquared(cp) > 260 * 260) { B.list.splice(i, 1); continue; }
      if (d.rest) continue;
      d.v.y -= GRAV * dt; d.p.addScaledVector(d.v, dt);
      const wl = d.w.length(); if (wl > 1e-3) { dq.setFromAxisAngle(_crV.copy(d.w).divideScalar(wl), wl * dt); d.q.premultiply(dq); }
      const gy = World.heightAt(d.p.x, d.p.z) + d.s.y * 0.5 + 0.005;
      if (d.p.y < gy) {
        d.p.y = gy; d.v.y = Math.abs(d.v.y) * 0.25; d.v.x *= 0.55; d.v.z *= 0.55; d.w.multiplyScalar(0.5);
        if (d.v.lengthSq() < 0.15) { d.rest = true; const e = new THREE.Euler().setFromQuaternion(d.q, 'YXZ'); d.q.setFromEuler(new THREE.Euler(0, e.y, 0, 'YXZ')); }   // posé à plat sur la route
      }
    }
    let k = 0;
    for (const d of B.list) { m4.compose(d.p, d.q, d.s); B.m.setMatrixAt(k, m4); B.m.instanceColor.setXYZ(k, d.c[0], d.c[1], d.c[2]); k++; }
    B.m.count = k; B.m.visible = k > 0; B.m.instanceMatrix.needsUpdate = true; B.m.instanceColor.needsUpdate = true;
  },

  /* ---------- chaque image ---------- */
  update(dt, G) {
    if (!this.debris && G.scene) this.init(G.scene);
    CrashLib.idle(dt);
    // 1) chocs relevés pendant la physique → dégâts (vitesse, santé, déformation)
    for (const [body, c] of this.pend) this.hit(G, body, c);
    this.pend.clear();
    // 2) déformations : au plus quelques-unes par image, seulement près de la caméra
    let done = 0;
    const cp = G.camera ? G.camera.position : null;
    for (let i = 0; i < this.queue.length && done < CRASH.perFrame; i++) {
      const D = this.queue[i], S = D.cr;
      if (!S || !S.hits.length) { this.queue.splice(i--, 1); continue; }
      const b = S.body, near = !cp || !b || !b.pos || (b.pos.x - cp.x) ** 2 + (b.pos.z - cp.z) ** 2 < CRASH.near2;
      if (!near) continue;
      while (S.hits.length && done < CRASH.perFrame) { this.dent(D, S.hits.shift()); done++; }
      if (!S.hits.length) this.queue.splice(i--, 1);
    }
    // 3) conduite, fumée, pannes
    this.effects(dt, G);
    this.updateDebris(dt, G);
  },
  hit(G, body, c) {
    const vis = this.visOf(G, body); if (!vis || !vis.grp) return;
    const D = this.stateOf(vis, body), S = D.cr;
    const now = typeof Env !== 'undefined' ? Env.time : 0;
    if (c.scrape) { if (now - S.lastT < 0.12) return; }
    S.lastT = now;
    // repère de la voiture : origine du groupe affiché (décalage du centre de gravité), sans retard d'image
    const yaw = body.yaw || 0, cs = Math.cos(yaw), sn = Math.sin(yaw), cg = vis.cg || 0;
    const ox = body.pos.x - sn * cg, oz = body.pos.z - cs * cg, wx = c.px - ox, wz = c.pz - oz;
    const lx = wx * cs - wz * sn, lz = wx * sn + wz * cs;
    const dx = c.nx * cs - c.nz * sn, dz = c.nx * sn + c.nz * cs;
    const s = c.scrape ? Math.min(1, c.vt / 25) : Math.max(0, Math.min(1, (c.imp - CRASH.vMin) / (CRASH.vFull - CRASH.vMin)));
    const h = { x: lx, y: c.scrape ? 0.6 : 0.5 + Math.random() * 0.12, z: lz, dx, dz, wdx: c.nx, wdz: c.nz, s, scrape: c.scrape };
    if (S.hits.length < 12) S.hits.push(h);
    if (body === G.player && (!c.scrape || Math.random() < 0.15)) { const L = S.log || (S.log = []); L.push({ x: +lx.toFixed(2), y: +h.y.toFixed(2), z: +lz.toFixed(2), dx: +dx.toFixed(2), dz: +dz.toFixed(2), wdx: +c.nx.toFixed(2), wdz: +c.nz.toFixed(2), s: +s.toFixed(2), scrape: !!c.scrape }); if (L.length > 24) L.shift(); }   // v47 : journal des chocs, rejoué au chargement d'une sauvegarde
    if (!this.queue.includes(D)) this.queue.push(D);
    this.live.add(D);
    if (c.scrape) {
      if (G.camera && Math.random() < 0.6) { _crV2.set(c.px, body.pos.y + 0.5, c.pz); Parts.sparks(_crV2, _crV.set(-c.nz * Math.sign(c.vt || 1), 0.3, c.nx), 0.4); }
      return;
    }
    // santé : la tienne est déjà comptée par le jeu (s'y ajoute la part des gros chocs) ; les autres voitures en ont une ici
    const extra = Math.max(0, c.imp - 10) * 1.2;
    if (body === G.player) body.health = Math.max(0, body.health - extra * (body.dmgK || 1));
    else if (!body.mission && !(vis.drv && (vis.drv.hostile || vis.drv.heistTarget))) {
      const loss = (c.imp * 0.6 + extra) * (vis.kind === 'police' ? 0.45 : 1);   // police : caisse renforcée, pare-buffle (les bosses restent les mêmes)
      if (typeof TrafficCar !== 'undefined' && body instanceof TrafficCar) { if (body.pveh) body.pveh.health = Math.max(0, body.pveh.health - loss); else S.hp = Math.max(0, S.hp - loss); }
      else if (body.health !== undefined) body.health = Math.max(0, body.health - loss);
    }
  },
  /* conduite des voitures abîmées, fumée du moteur, pannes */
  effects(dt, G) {
    this.smokeT += dt; const puff = this.smokeT > 0.09; if (puff) this.smokeT = 0;
    const cp = G.camera ? G.camera.position : null;
    let smokers = 0;
    for (const D of this.live) {
      const S = D.cr; if (!S || !S.grp.userData.dmg) { this.live.delete(D); continue; }
      const b = S.body; if (!b) continue;
      if (!S.grp.parent && b !== G.player) { if ((S.gone = (S.gone || 0) + dt) > 30) CarDmg.reset(S.grp); continue; } S.gone = 0;   // voiture disparue : mémoire libérée
      const hp = this.hpOf(D), Z = S.zone;
      // Vehicle (ta voiture, police, missions) : puissance, ratés, direction qui tire
      if (b.step) {
        const front = Math.max(Z[0], Z[1]);
        let eng = hp <= 0 ? 0 : hp < 25 ? 0.55 : hp < 50 ? 0.82 : 1;
        if (hp > 0 && hp < 25) { S.misT = (S.misT || 0) - dt; if (S.misT <= 0) { S.misT = 0.08 + Math.random() * 0.35; S.mis = Math.random() < 0.3; } if (S.mis) eng = 0.12; }
        b.eng = eng * (1 - 0.15 * front);
        b.pull = (Z[0] - Z[1]) * 0.05 + (D.tflat ? 0 : 0);
        if (b === G.player && hp <= 0 && !S.deadMsg) { S.deadMsg = true; UIHooks.toast('Moteur hors d\'usage : change de voiture ou appelle la dépanneuse (menu)'); }
        if (hp > 0) S.deadMsg = false;
        // police hors d'usage : l'épave reste sur place, des renforts sont envoyés
        if (hp <= 0 && b.kind !== 'player' && b !== G.player) { const u = Police.units.find(q => q.veh === b); if (u) this.wreckUnit(u, D); }
      } else if (b instanceof TrafficCar && !b.pveh) {
        // voiture de la circulation : ralentit quand elle est très abîmée, tombe en panne à 0
        if (hp < 40 && !b.parked) b.speedF = Math.min(b.speedF, 0.68);
        if (hp <= 0 && !S.broke) {
          S.broke = true; b.broken = true; b.makeDynamic && b.makeDynamic(); b.crashT = 0;
          if (!b.parked && b.mesh.visible && cp && b.pos.distanceToSquared(cp) < 90 * 90) {   // le conducteur sort et s'éloigne
            const lx = Math.cos(b.yaw), lz = -Math.sin(b.yaw), pw = Peds.spawnWalker(Math.random, b.pos.x + lx * (b.W / 2 + 1), b.pos.z + lz * (b.W / 2 + 1));
            if (pw) { pw.state = 'flee'; pw.t = 5; pw.dir = 1; }
          }
          b.parked = true;
        }
        if (S.broke && S.mm && S.mm.u) S.mm.u.uAmb.value = (performance.now() % 900) < 450 ? 1.6 : 0;   // feux de détresse
      }
      // fumée : vapeur blanche, puis grise, puis noire (moteur mort)
      if (puff && hp < 55 && cp && smokers < 4) {
        const d2 = (b.pos.x - cp.x) ** 2 + (b.pos.z - cp.z) ** 2;
        if (d2 < 95 * 95 && (b.mesh ? b.mesh.visible !== false : true)) {
          smokers++;
          const E = S.ext, mid = S.kind === 'super', zE = E ? (mid ? E.zR + 0.9 : E.zF - 0.75) : (mid ? -1.5 : 1.5), yE = E ? E.top * 0.75 : 1.0;
          const wp = this.toWorld(D, (Math.random() - 0.5) * 0.4, yE, zE, _crV2), dead = hp <= 0, k = dead ? 0.12 : hp < 30 ? 0.36 : 0.85;
          const vx = b.vel ? b.vel.x * 0.3 : 0, vz = b.vel ? b.vel.z * 0.3 : 0;
          Parts.emit(wp, (Math.random() - 0.5) * 1.4 + vx, 0.8 + Math.random() * 1.0, (Math.random() - 0.5) * 1.4 + vz, k, k, k * 1.02, 0.3 + Math.random() * 0.35, 1.6 + Math.random() * 1.4, -0.5, 0.9, dead ? 0.4 : hp < 30 ? 0.3 : 0.22);   // fumée diffuse
          if (dead && Math.random() < 0.5) Parts.emit(wp, (Math.random() - 0.5) * 2 + vx, 1.2 + Math.random(), (Math.random() - 0.5) * 2 + vz, k * 1.3, k * 1.3, k * 1.3, 0.45 + Math.random() * 0.3, 2 + Math.random(), -0.4, 0.8, 0.22);
        }
      }
    }
  },
  wreckUnit(u, D) {
    u._wreck = true; Police.remove(u);
    const c = new TrafficCar('police', 0, { group: u.mesh, lr: null, wheels: u.mesh.userData.wheels, body: u.mesh.userData.body });
    c.pos.copy(u.veh.pos); c.yaw = u.veh.yaw; c.vel.copy(u.veh.vel); c.vel.y = 0; c.w = u.veh.w;
    c.mode = 'dyn'; c.parked = true; c.broken = true; c.kind = 'wreck';
    u.mesh.rotation.set(0, c.yaw, 0);
    Traffic.add(c);
    D.ent = c; D.cr.body = c; D.cr.hp = 0; D.cr.broke = true;
    if (typeof UIHooks !== 'undefined' && Game.camera && Game.camera.position.distanceTo(c.pos) < 120) UIHooks.toast('Voiture de police hors d\'usage');
  },
  /* remise à neuf (garage) ou recyclage du maillage */
  restore(D) {
    const S = D.cr; if (!S) return;
    if (S.recs) for (const r of S.recs) {
      if (r.own) { r.mesh.geometry = r.base; r.geo.dispose(); }
      else {
        r.geo.attributes.position.array.set(r.orig); r.geo.attributes.position.needsUpdate = true;
        if (r.origN) { r.geo.attributes.normal.array.set(r.origN); r.geo.attributes.normal.needsUpdate = true; }
        if (r.origCol) { r.col.array.set(r.origCol); r.col.needsUpdate = true; }
        r.geo.computeBoundingSphere();
      }
    }
    if (S.mm) { S.mm.dgeo = null; if (S.mm.mesh && S.mm.type) S.mm.mesh.geometry = CarLib.get(S.mm.type, S.mm.lod || 0); S.mm.u.uAmb.value = 0; }
    const b = S.body; if (b) { if (b.step) { b.eng = 1; b.pull = 0; b.lampOut = null; } if (b.broken !== undefined) b.broken = false; }
    const i = this.queue.indexOf(D); if (i >= 0) this.queue.splice(i, 1);
    this.live.delete(D); D.cr = null;
  },
  /* état chiffré (réparation, tests) */
  summary(D) { const S = D && D.cr; if (!S) return null; let lamps = 0; if (S.lamps) for (const L of S.lamps.values()) if (L.broken) lamps++; return { zone: Array.from(S.zone, z => +z.toFixed(2)), dents: S.nDent, lamps, fell: S.fell.slice(), hp: Math.round(this.hpOf(D)) }; },
};
const _crM = new THREE.Matrix4();

/* contact relevé par les collisions (06_sim) */
function crashReport(body, px, pz, nx, nz, imp, vt) { Crash.report(body, px, pz, nx, nz, imp, vt); }
