/* =====================================================================
   Module 07d : fluidité mesurable
   - Perf : mesure (temps de frame, pics, compilations tardives de shaders,
     redimensionnements du canvas) et régulation (résolution, cadence 60/30,
     niveau de qualité) avec hystérésis pour éviter les oscillations
   - Preload : préparation pendant l'écran de démarrage (modèles de voitures,
     compilation de TOUS les shaders, intérieurs, ombres) pour qu'aucune
     compilation ni construction lourde n'arrive en pleine partie
   Cause des écrans noirs corrigée ici : le changement de résolution (et donc
   de taille du canvas) avait lieu APRÈS le rendu de l'image ; le navigateur
   affichait alors un canvas vidé (noir). Tout changement de taille est
   maintenant appliqué juste AVANT un rendu, dans la même image.
   ===================================================================== */
const Perf = {
  N: 180, ft: new Float32Array(180), fi: 0, fn: 0,
  spikes33: 0, spikes50: 0, spikes100: 0, maxFt: 0, frames: 0,
  lateCompiles: 0, progBase: -1, resizes: 0, tierChanges: 0, prChanges: 0, capChanges: 0,
  cap: 60, lastChange: 0, okT: 0, slowT: 0, lastCtl: 0, lastRender: 0,
  pendingPR: false, pendingResize: false, overlay: null, showOverlay: false,
  record(ms) {
    this.ft[this.fi] = ms; this.fi = (this.fi + 1) % this.N; this.fn = Math.min(this.fn + 1, this.N); this.frames++;
    if (Game.started && !Game.paused) {
      if (ms > 34) this.spikes33++; if (ms > 50) this.spikes50++; if (ms > 100) this.spikes100++;
      this.maxFt = Math.max(this.maxFt, ms);
    }
  },
  stats(n = 90) {
    n = Math.min(n, this.fn); if (!n) return { p50: 16, p95: 16, fps: 60 };
    const a = []; for (let k = 0; k < n; k++) a.push(this.ft[(this.fi - 1 - k + this.N) % this.N]);
    a.sort((x, y) => x - y);
    const p50 = a[Math.floor(n * 0.5)], p95 = a[Math.min(n - 1, Math.floor(n * 0.95))];
    return { p50, p95, fps: 1000 / p50 };
  },
  /* changements de taille différés : appliqués juste avant le prochain rendu */
  requestPR() { this.pendingPR = true; },
  requestResize() { this.pendingResize = true; },
  /* toute modification de taille hors de applyPending est comptée : elle viderait le canvas après le rendu (image noire) */
  guard(r) {
    const self = this;
    for (const f of ['setSize', 'setPixelRatio']) { const o = r[f].bind(r); r[f] = function(...a) { if (!self.inApply && self.armed) self.unsafeResizes++; return o(...a); }; }
  },
  unsafeResizes: 0, inApply: false, armed: false, lateNames: [],
  applyPending(G) {
    if (!G.renderer) return;
    this.inApply = true;
    if (this.pendingResize) { this.pendingResize = false; G.resize(); this.resizes++; }
    if (this.pendingPR) { this.pendingPR = false; const before = G.renderer.getPixelRatio(); G.applyPR(); if (G.renderer.getPixelRatio() !== before) this.resizes++; }
    this.inApply = false;
  },
  /* compilations de shaders après la préparation = micro-gel potentiel (mesuré, doit rester à 0) */
  checkPrograms(G) {
    ShaderGuard.check(G);
    const p = G.renderer && G.renderer.info.programs ? G.renderer.info.programs.length : 0;
    if (this.progBase < 0) return;
    if (p > this.progBase) { this.lateCompiles += p - this.progBase; const L = G.renderer.info.programs; for (let k = this.progBase; k < p; k++) if (L[k]) this.lateNames.push(L[k].name + ':' + String(L[k].cacheKey).slice(0, 60)); this.progBase = p; }
  },
  /* régulation : une décision par seconde au plus, une modification toutes les 4 s au plus */
  control(G, now) {
    if (!Game.started || Game.paused || now - this.lastCtl < 1000) return;
    this.lastCtl = now;
    const s = this.stats(Math.round(this.cap * 2));
    const target = 1000 / this.cap;
    const slow = s.p50 > target * 1.12, roomy = s.p50 < target * 0.72 && s.p95 < target * 0.95;
    this.slowT = slow ? this.slowT + 1 : 0; this.okT = roomy ? this.okT + 1 : 0;
    if (now - this.lastChange < 4000) return;
    const score = DeviceProfile.info ? DeviceProfile.info.score : 2;
    if (this.slowT >= 2) {
      this.slowT = 0; this.lastChange = now;
      if (G.prScale > 0.71) { G.prScale = Math.round((G.prScale - 0.1) * 10) / 10; this.requestPR(); this.prChanges++; return; }
      if (G.qAuto) { const i = Q_ORDER.indexOf(G.qKey); if (i > 0) { G.setQuality(Q_ORDER[i - 1], false, true); G.prScale = 0.9; this.requestPR(); this.tierChanges++; return; } }
      // dernier recours : cadence stable à 30 images/s plutôt qu'un rythme qui oscille entre 35 et 50
      if (this.cap === 60) { this.cap = 30; this.capChanges++; }
      return;
    }
    if (this.okT >= (this.cap === 30 ? 8 : 5)) {
      this.okT = 0; this.lastChange = now;
      if (this.cap === 30 && s.p95 < 15) { this.cap = 60; this.capChanges++; return; }
      if (G.prScale < 1) { G.prScale = Math.min(1, Math.round((G.prScale + 0.1) * 10) / 10); this.requestPR(); this.prChanges++; return; }
      if (G.qAuto && this.cap === 60) {
        const i = Q_ORDER.indexOf(G.qKey), capI = Q_ORDER.indexOf(G.qCap || 'ultra');
        if (i < capI && s.p95 < target * 0.8) { G.setQuality(Q_ORDER[i + 1], false, true); this.tierChanges++; }
      }
    }
    if (score <= 0 && this.cap === 60 && s.p50 > 22) { this.cap = 30; this.capChanges++; }
  },
  /* affichage des mesures (menu > Mesures, ou touche F3) */
  toggleOverlay(on) {
    this.showOverlay = on === undefined ? !this.showOverlay : on;
    if (!this.overlay) {
      this.overlay = document.createElement('div'); this.overlay.id = 'perf';
      this.ovText = document.createElement('div'); this.ovCanvas = document.createElement('canvas'); this.ovCanvas.width = 360; this.ovCanvas.height = 70;
      this.ovCanvas.style.cssText = 'display:block;width:min(360px,90vw);height:70px;margin-top:4px;background:rgba(0,0,0,.35)';
      this.overlay.appendChild(this.ovText); this.overlay.appendChild(this.ovCanvas); document.body.appendChild(this.overlay);
    }
    this.overlay.style.display = this.showOverlay ? 'block' : 'none';
  },
  /* diagnostic : images/s, temps d'image (courbe des 180 dernières images, repères 16,7 et 33,3 ms), mémoire */
  drawOverlay(G) {
    if (!this.showOverlay || !this.overlay || (this.frames & 7)) return;
    const s = this.stats(120), inf = G.renderer.info, mem = performance.memory;
    const people = (Peds.list ? Peds.list.length : 0), chunks = Streamer.chunks.size;
    this.ovText.textContent = Math.round(s.fps) + ' img/s · médiane ' + s.p50.toFixed(1) + ' ms · p95 ' + s.p95.toFixed(1) + ' ms · cadence ' + this.cap + ' · ' + QUALITY[G.qKey].name + ' ' + Math.round(G.prScale * 100) + ' %\n'
      + inf.render.calls + ' appels · ' + (inf.render.triangles / 1e6).toFixed(2) + ' M tri · pics >50 ms : ' + this.spikes50 + ' · shaders tardifs : ' + this.lateCompiles + '\n'
      + 'mémoire : ' + (mem ? (mem.usedJSHeapSize / 1048576).toFixed(0) + ' Mo JS · ' : '') + inf.memory.geometries + ' géométries · ' + inf.memory.textures + ' textures · ' + inf.programs.length + ' shaders\n'
      + 'contrôle visuel : ' + (VisProbe.results.length ? VisProbe.results.filter(r => !/: ok/.test(r)).length + ' échec(s) sur ' + VisProbe.results.length + (ShaderGuard.bldPlain ? ' → façades standard' : ShaderGuard.bldSafe ? ' → façades simplifiées' : '') : 'non fait') + '\n'
      + 'matériaux des bâtiments : ' + (BldTex.ready ? BldTex.L + ' × ' + BldTex.size + ' px (≈ ' + Math.round(BldTex.L * BldTex.size * BldTex.size * 8 * 1.33 / 1048576) + ' Mo GPU)' : BldTex.enabled ? 'préparation…' : 'procéduraux (sans WebGL 2)') + '\n'
      + 'processeur : logique ' + (this.tickMs || 0).toFixed(1) + ' ms · préparation de l\'image ' + (this.renderMs || 0).toFixed(1) + ' ms' + (s.p50 > (this.tickMs || 0) + (this.renderMs || 0) + 8 ? ' → limité par la carte graphique' : ' → limité par le processeur') + ' · mode ' + (G.fluid ? 'Fluidité' : 'Beauté') + '\n'
      + 'monde : ' + chunks + ' secteurs (' + Streamer.queue.length + ' en file) · ' + people + ' piétons · ' + Traffic.cars.length + ' voitures'
      + (ShaderGuard.errors.length ? '\nshaders refusés par le GPU (corrigés) : ' + ShaderGuard.errors.map(e => e.what).join(', ') : '');
    const c = this.ovCanvas.getContext('2d'), W = c.canvas.width, H = c.canvas.height, sc = H / 50;
    c.clearRect(0, 0, W, H);
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.beginPath(); for (const y of [16.7, 33.3]) { c.moveTo(0, H - y * sc); c.lineTo(W, H - y * sc); } c.stroke();
    const n = this.fn, bw = W / this.N;
    for (let k = 0; k < n; k++) { const ms = this.ft[(this.fi - n + k + this.N) % this.N]; c.fillStyle = ms > 33.4 ? '#ff5a4a' : ms > 17.5 ? '#ffc94a' : '#5ad17a'; const h = Math.min(H, ms * sc); c.fillRect(k * bw, H - h, Math.max(1, bw - 0.5), h); }
  },
  report() { const s = this.stats(); return { shaderErrors: ShaderGuard.errors.length, shaderRepairs: ShaderGuard.repairs, p50: +s.p50.toFixed(2), p95: +s.p95.toFixed(2), spikes33: this.spikes33, spikes50: this.spikes50, spikes100: this.spikes100, maxFt: +this.maxFt.toFixed(1), lateCompiles: this.lateCompiles, resizes: this.resizes, unsafeResizes: this.unsafeResizes, prChanges: this.prChanges, tierChanges: this.tierChanges, capChanges: this.capChanges, cap: this.cap, tier: Game.qKey, prScale: Game.prScale }; },
  resetCounters() { this.spikes33 = this.spikes50 = this.spikes100 = 0; this.maxFt = 0; this.lateCompiles = 0; this.resizes = 0; },
};

/* ---------------- préparation pendant l'écran de démarrage ---------------- */
const Preload = {
  steps: [], done: false, total: 0, keep: [],
  build(G) {
    const S = this.steps;
    // 0) matériaux texturés des bâtiments (décodage, relief, envoi au GPU)
    for (const f of BldTex.steps()) S.push(f);
    for (const f of GndTex.steps()) S.push(f);   // v29 : textures de sol
    for (const f of KitBld.steps()) S.push(f);   // v43 : pièces de façade
    // 1) toutes les carrosseries, tous les niveaux de détail, et les groupes instanciés des voitures garées
    for (const t in CAR_TYPES) for (const l of [0, 1, 2]) S.push(() => CarLib.get(t, l));
    for (const t in CAR_TYPES) if (t !== 'bus') S.push(() => CarPool.pool(t));
    S.push(() => policeLotGeo()); S.push(() => initHumanGeo(HumanGeoLo, 0.42));
    S.push(() => ScenicMesh.build(G.scene));   // v28 : route de montagne (tracé, barrières, maillages)
    // v24 : carrosseries subdivisées pour les dégâts + un choc fictif (le premier vrai choc ne fige pas l'image)
    if (typeof CrashLib !== 'undefined') { const T = CrashLib.tasks(); for (let i = 0; i < T.length; i++) S.push(() => { const f = T.shift(); if (f) f(); }); }
    // 2) un exemplaire de chaque objet qui n'apparaît qu'en cours de partie (shaders à compiler d'avance)
    S.push(() => {
      const g = new THREE.Group(); g.position.set(G.player.pos.x, -60, G.player.pos.z);
      const add = (o, x) => { o.position.x += x; g.add(o); };
      for (const t of ['sedan', 'taxi']) { const mm = makeCarMesh(t, 0x888888); add(mm.group, 0); this.keep.push(mm); }
      const p1 = makePoliceCar(false, 0), p2 = makePoliceCar(true, 1); add(p1.group, 6); add(p2.group, 12);
      const h = makeHelicopter(); add(h, 20);
      Fountains.mat = Fountains.mat || new THREE.PointsMaterial({ color: 0xd8ecf6, size: 0.16, transparent: true, opacity: 0.75, depthWrite: false });
      const pts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3)), Fountains.mat); add(pts, 0);
      const lamp = new THREE.Mesh(GeoLib.lampPole, M.metal); add(lamp, 30);
      if (typeof Missions !== 'undefined') Missions.warm(add); if (typeof Marks !== 'undefined') Marks.warm(add); if (typeof GunFx !== 'undefined') GunFx.warm(add); if (typeof Ballistics !== 'undefined') Ballistics.warm(add); if (typeof Crash !== 'undefined') Crash.warm(add); if (typeof ScenicMesh !== 'undefined') ScenicMesh.warm(add); if (typeof GrassField !== 'undefined') GrassField.warm(add); if (typeof Foliage !== 'undefined') Foliage.warm(add); if (typeof ShopWin !== 'undefined') ShopWin.warm(add); if (typeof Property !== 'undefined') Property.warm(add);
      if (Route) { const bg = new THREE.CylinderGeometry(1.4, 1.4, 4, 8, 1, true); add(new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffa21a, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })), 90); }
      // mobilier urbain instancié ajouté en v16 (affiches éclairées, vélos)
      for (const [geo, mat] of [[GeoLib.adPoster[0], M.adPoster], [GeoLib.bike, M.instPaint], [GeoLib.adColumn, M.instColor]]) { const im = new THREE.InstancedMesh(geo, mat, 1); im.setMatrixAt(0, new THREE.Matrix4()); im.setColorAt(0, new THREE.Color(0xffffff)); im.frustumCulled = false; add(im, 70); }
      if (Ambient.mat) { add(new THREE.Mesh(Ambient.geoStatic, Ambient.mat), 50); add(new THREE.Mesh(Ambient.geoLight, Ambient.matLight), 60); }
      for (const k in CarPool.pools) for (const m of CarPool.pools[k]) { m.count = 1; m.visible = true; m.setMatrixAt(0, new THREE.Matrix4().makeTranslation(G.player.pos.x, -60, G.player.pos.z)); m.instanceMatrix.needsUpdate = true; }
      // un secteur de campagne (relief, pont, ferme) pour compiler ses matériaux
      // v28 : départ au hasard → un secteur du centre-ville et un de la ville côtière, quel que soit le point de départ
      for (const [x, z] of [[4797.8, 4690], [4797.8, 4300], [START.x + 60, START.z + 300], [C2.x + 60, C2.z + 60], [2750, -6830], [-2700, -7400], [-2650, -6420], [-600, -7200]]) {   /* v39 : + aérogare, portique, raffinerie, marina */ const j = Streamer.startJob(Math.floor(x / CHUNK), Math.floor(z / CHUNK), 0); while (!j.it.next().done) { } j.ch.group.position.y = -200; g.add(j.ch.group); }
      for (let i = 0; i < 64 && !this.farm; i += 8) for (let jj = 0; jj < 64 && !this.farm; jj += 8) { const f = World.farmAt(i + 40, jj + 40); if (f) { const j = Streamer.startJob(Math.floor((i + 40) * B / CHUNK), Math.floor((jj + 40) * B / CHUNK), 0); while (!j.it.next().done) { } j.ch.group.position.y = -200; g.add(j.ch.group); this.farm = true; } }
      // matériaux de la campagne détaillée (petites routes, cours, panneaux, enseignes)
      { const pw = new PatchWriter(); pw.grid(0, 0, 6, 6, 6, () => 0, 0, 6); for (const m of [M.lane, M.gravel, M.ruralSign, M.ruralBoard, M.archStone]) { const o = new THREE.Mesh(pw.build(), m); o.receiveShadow = true; add(o, 40); } }
      G.scene.add(g); this.warm = g;
    });
    S.push(() => { G.renderer.compile(G.scene, G.camera); if (PostFX.ready) { const on = PostFX.on; PostFX.on = true; PostFX.render(G.renderer, G.scene, G.camera); PostFX.on = on; } });
    // un shader refusé par ce GPU est remplacé tout de suite par sa version simple, puis recompilé ici (pas en jeu)
    S.push(() => { if (ShaderGuard.check(G)) G.renderer.compile(G.scene, G.camera); });
    // contrôle visuel : un bâtiment, un toit, dessinés hors écran près du départ et au bout de la carte
    S.push(() => { const r0 = ShaderGuard.repairs; VisProbe.run(G); if (ShaderGuard.repairs !== r0) G.renderer.compile(G.scene, G.camera); });
    // 3) les intérieurs (scène et éclairage différents) : un de chaque type
    for (const kind of ['house', 'house2', 'shop', 'warehouse', 'lobby', 'station', 'cafe', 'resto', 'boutique', 'bank', 'salon', 'club']) S.push(() => {
      const it = Interior.generate({ id: 'warm_' + kind, w: 14, d: 12, h: 8, acc: { kind, seed: 1234, x: 0, z: 0, face: 3 } });
      this.keep.push(it); G.renderer.compile(it.scene, G.camera);
      if (G.renderer.shadowMap.enabled) { const rt = this._irt || (this._irt = new THREE.WebGLRenderTarget(64, 64, { encoding: THREE.sRGBEncoding })); G.renderer.setRenderTarget(rt); G.renderer.render(it.scene, G.camera); G.renderer.setRenderTarget(null); }   // ombres de la lampe (programmes de profondeur)
    });
    // v28 : départ au hasard — décidé ici, après la compilation autour du point de départ fixe (centre-ville) :
    // le monde est chargé au nouveau point derrière l'écran de démarrage, et ses matériaux compilés à leur tour
    S.push(() => { if (HEADLESS || window.__noSpawn) return; G.spawnRandom(); const v = G.player; Streamer.update(v.pos.x, v.pos.z, 0, true); });
    S.push(() => { if (!G.spawn) return; const v = G.player; FarTerrain.update(v.pos.x, v.pos.z, true); Horizon.update(v.pos.x, v.pos.z, true);
      for (let i = 0; i < Traffic.target * 3 && Traffic.cars.length < Traffic.target * 2; i++) Traffic.trySpawn(v.pos.x, v.pos.z, null, Math.random, true);
      for (let i = 0; i < Peds.target * 1.5 && Peds.list.length < Peds.target * 2; i++) Peds.trySpawn({ px: v.pos.x, pz: v.pos.z }, Math.random, true);
      Cam._first = true; Cam.update(0.016, G); G.renderer.compile(G.scene, G.camera); });
    // 4) une image complète avec ombres (variantes « profondeur » des shaders), invisible derrière l'écran de démarrage
    S.push(() => { G.updateEnv(0.016); G.render(); });
    S.push(() => {
      G.scene.remove(this.warm);
      for (const k in CarPool.pools) for (const m of CarPool.pools[k]) m.count = 0;
      CarPool.dirty = true;
      G.render();
      Perf.progBase = G.renderer.info.programs.length;
    });
    this.total = S.length;
  },
  /* exécute des étapes pendant ~20 ms par image ; renvoie la progression 0..1 */
  run(budget = 20) {
    const t0 = performance.now();
    while (this.steps.length && performance.now() - t0 < budget) {
      const f = this.steps[0];
      if (f.wait && !f.wait()) {   // image pas encore décodée : on rend la main (au plus 6 s, puis on passe : jamais de blocage)
        this.waitT = this.waitT || performance.now();
        if (performance.now() - this.waitT < 6000) break;
        console.warn('préparation : image non chargée, étape ignorée'); this.steps.shift(); this.waitT = 0; continue;
      }
      this.waitT = 0;
      this.steps.shift();
      try { f(); } catch (e) { console.warn('préparation :', e); }
    }
    if (!this.steps.length) this.done = true;
    return 1 - this.steps.length / Math.max(1, this.total);
  },
};

/* ---------------- garde-fou des shaders ----------------
   Certains GPU (téléphones, pilotes anciens) refusent un shader que d'autres acceptent : l'objet
   devient alors invisible (c'est ce qui fait « disparaître » des bâtiments). On détecte tout programme
   que le GPU n'a pas pu lier et on bascule le matériau concerné sur une version plus simple :
   façades → shader de façade simplifié ; autres matériaux personnalisés → matériau standard. */
const ShaderGuard = {
  errors: [], repairs: 0, bldSafe: false,
  reset() { this.errors.length = 0; },
  check(G) {
    const r = G.renderer, L = r && r.info.programs; if (!L) return false;
    let bad = false;
    for (const p of L) {
      if (p._sg) continue; p._sg = true;
      if (!(p.diagnostics && p.diagnostics.runnable === false)) continue;
      bad = true;
      const key = String(p.cacheKey), log = (p.diagnostics.fragmentShader.log || p.diagnostics.vertexShader.log || p.diagnostics.programLog || '').slice(0, 160);
      const isBld = /,bldS?\d/.test(',' + key) || /bld\d/.test(key);
      this.errors.push({ what: isBld ? 'façades' : (p.name || 'matériau'), log });
      if (isBld && !this.bldSafe && !/bldS\d/.test(key)) this.safeBuildings(G);
      else this.plain(G, p);
    }
    if (bad) UIHooks.toast('Mode graphique compatible activé pour ce GPU');
    return bad;
  },
  /* dernier recours : façades en matériau standard de Three.js (aucun shader personnalisé) */
  plainBuildings(G) {
    this.bldPlain = true; this.bldSafe = true; this.repairs++;
    const old = M.bld.slice();
    M.bld = [0, 1, 2, 3, 4].map(s => { const m = std({ color: 0xffffff, roughness: 0.85 }); m.userData.bldStyle = s; m.userData.bldSafe = true; m.userData.bldPlain = true; return m; });
    const swap = (o) => { if (o.material && o.material.userData && o.material.userData.bldStyle !== undefined && !o.material.userData.bldPlain) o.material = M.bld[o.material.userData.bldStyle]; };
    G.scene.traverse(swap);
    for (const [, ch] of Streamer.chunks) ch.group.traverse(swap);
    for (const m of old) m.dispose();
  },
  /* remplace partout un matériau par un autre (toits, maçonnerie) */
  swapMat(G, key, mat) {
    const old = M[key]; if (!old || old === mat) return;
    M[key] = mat; this.repairs++;
    const swap = (o) => { if (o.material === old) o.material = mat; };
    G.scene.traverse(swap);
    for (const [, ch] of Streamer.chunks) ch.group.traverse(swap);
    old.dispose();
  },
  /* toutes les façades passent sur le shader simplifié (même apparence générale : fenêtres, toits, lumières la nuit) */
  safeBuildings(G) {
    this.bldSafe = true; this.repairs++;
    const old = M.bld.slice();
    M.bld = [0, 1, 2, 3, 4].map(s => makeBuildingMaterial(s, true));
    const swap = (o) => { if (o.material && o.material.userData && o.material.userData.bldStyle !== undefined && !o.material.userData.bldSafe) o.material = M.bld[o.material.userData.bldStyle]; };
    G.scene.traverse(swap);
    for (const [, ch] of Streamer.chunks) ch.group.traverse(swap);
    for (const m of old) m.dispose();
  },
  /* dernier recours : le matériau fautif perd sa modification de shader (il reste visible, en plus simple) */
  plain(G, prog) {
    const done = new Set();
    G.scene.traverse((o) => {
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) {
        if (done.has(m)) continue;
        const pr = G.renderer.properties.get(m);
        if (pr && pr.program === prog) { done.add(m); m.onBeforeCompile = () => {}; const id = m.uuid; m.customProgramCacheKey = () => 'plain' + id; if (m.userData.bldStyle !== undefined) { m.userData.bldSafe = true; } m.needsUpdate = true; this.repairs++; }
      }
    });
  },
};

/* ---------------- contrôle visuel des bâtiments ----------------
   Un shader peut se compiler sans erreur et pourtant ne rien dessiner sur certains GPU (pilote fautif,
   précision insuffisante loin du centre du monde). On dessine donc pour de vrai, hors écran, un bâtiment
   d'essai, un toit et un mur de pierre, avec les mêmes programmes que le jeu, près du départ et au bout
   de la carte (ville côtière), puis on lit les pixels. Si l'objet n'apparaît pas : shader simplifié,
   puis matériau standard en dernier recours. */
const VisProbe = {
  results: [], rt: null,
  _draw(G, mat, geo, X, Z, attrs) {
    const r = G.renderer, cam = G.camera;
    const m = makeInstanced(geo, mat, 1, X, 0, Z, 50);
    setInst(m, 0, X, -1, Z - 6, 4, 4, 4); m.setColorAt(0, _col.setHex(0xd8d0c0));
    if (attrs) { m.geometry.setAttribute('aShop', new THREE.InstancedBufferAttribute(new Float32Array([0]), 1)); m.geometry.setAttribute('aVar', new THREE.InstancedBufferAttribute(new Float32Array([8 * (BLD_MAT.enduit || 0), 0.5]), 2)); }
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    m.layers.set(7);
    G.scene.add(m);
    const lights = []; G.scene.traverse(o => { if (o.isLight) { lights.push([o, o.layers.mask]); o.layers.enable(7); } });
    const pos = cam.position.clone(), q = cam.quaternion.clone(), mask = cam.layers.mask;
    cam.position.set(X, 1, Z); cam.lookAt(X, 1, Z - 6); cam.updateMatrixWorld(); cam.layers.set(7);
    const cc = new THREE.Color(); r.getClearColor(cc); const ca = r.getClearAlpha();
    const N = 32, rt = this.rt || (this.rt = new THREE.WebGLRenderTarget(N, N, { encoding: THREE.sRGBEncoding }));
    // lecture de contrôle : sans rien dessiner, on doit relire exactement la couleur d'effacement.
    // Sinon la lecture des pixels n'est pas fiable sur cet appareil et on ne conclut rien.
    r.setRenderTarget(rt); r.setClearColor(0xff00ff, 1); r.clear();
    const px0 = new Uint8Array(N * N * 4).fill(7); r.readRenderTargetPixels(rt, 0, 0, N, N, px0);
    const i0 = (16 * N + 16) * 4, readOK = px0[i0] > 240 && px0[i0 + 1] < 20 && px0[i0 + 2] > 240;
    r.render(G.scene, cam);
    const px = new Uint8Array(N * N * 4).fill(7); r.readRenderTargetPixels(rt, 0, 0, N, N, px);
    r.setRenderTarget(null); r.setClearColor(cc, ca);
    cam.position.copy(pos); cam.quaternion.copy(q); cam.layers.mask = mask; cam.updateMatrixWorld();
    for (const [o, mk] of lights) o.layers.mask = mk;
    G.scene.remove(m); m.geometry.dispose();
    // zone centrale : l'objet occupe tout le centre de l'image
    if (!readOK) return { ok: true, unknown: true, drawn: 0 };
    let drawn = 0, n = 0;
    for (let y = 10; y < 22; y++) for (let x = 10; x < 22; x++) { const i = (y * N + x) * 4; n++; const R = px[i], Gc = px[i + 1], B = px[i + 2]; if (!(R > 240 && Gc < 20 && B > 240)) drawn++; }
    // invisible seulement si la couleur d'effacement est restée presque partout (aucun autre critère : une façade sombre reste valable)
    return { ok: drawn > n * 0.2, drawn: drawn / n };
  },
  run(G) {
    if (HEADLESS || !G.renderer) return;
    const spots = [[G.player.pos.x, G.player.pos.z], [C2.x, C2.z + 1500], [-15000, 15000]];
    const testAll = (label, getMat, geo, attrs) => spots.map(([x, z]) => { const r = this._draw(G, getMat(), geo, x, z, attrs); this.results.push(label + ' ' + Math.round(x) + ',' + Math.round(z) + ' : ' + (r.unknown ? 'ok (lecture des pixels impossible : contrôle ignoré)' : r.ok ? 'ok' : 'INVISIBLE') + (r.unknown ? '' : ' (' + Math.round(r.drawn * 100) + ' %)')); return r.ok; }).every(Boolean);
    try {
      for (const s of [1, 3]) {
        if (!testAll('façade ' + s, () => M.bld[s], GeoLib.unitBox, true)) {
          if (!ShaderGuard.bldSafe) ShaderGuard.safeBuildings(G);
          if (!testAll('façade simple ' + s, () => M.bld[s], GeoLib.unitBox, true)) ShaderGuard.plainBuildings(G);
          ShaderGuard.errors.push({ what: 'façades', log: 'invisibles sur ce GPU : version ' + (ShaderGuard.bldPlain ? 'standard' : 'simplifiée') + ' activée' });
          break;
        }
      }
      if (!testAll('toit', () => M.roofInst, GeoLib.gable, false)) { ShaderGuard.swapMat(G, 'roofInst', std({ color: 0xffffff, roughness: 0.85 })); ShaderGuard.errors.push({ what: 'toits', log: 'invisibles sur ce GPU : matériau standard' }); }
    } catch (e) { this.results.push('erreur du contrôle : ' + e.message); }
  },
};

