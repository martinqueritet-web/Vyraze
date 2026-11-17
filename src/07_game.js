/* =====================================================================
   Module 07 : jeu (rendu, temps, météo, entrées, caméra, HUD, audio)
   ===================================================================== */
const QUALITY = {
  low: { name: 'Basse', near: 1, lite: 2, regionR: 2, shadow: 0, shadowR: 0, traffic: 82, trafficR: 220, peds: 60, police: 7, pr: 1.0, fogFar: 1400, carHi: 14, carLo: 60, carFar: 220, crowdNear: 14, stream: 2.5, archLite: true, post: false, propR: 150, detailR: 230 },
  med: { name: 'Moyenne', near: 2, lite: 3, regionR: 3, shadow: 2048, shadowR: 62, traffic: 165, trafficR: 270, peds: 105, police: 10, pr: 1.25, fogFar: 2100, carHi: 22, carLo: 92, carFar: 320, crowdNear: 20, stream: 3.5, post: true, propR: 190, detailR: 260 },
  high: { name: 'Haute', near: 2, lite: 4, regionR: 3, shadow: 4096, shadowR: 78, traffic: 285, trafficR: 300, peds: 180, police: 11, pr: 1.6, fogFar: 2800, carHi: 36, carLo: 135, carFar: 420, crowdNear: 26, stream: 4, post: true, propR: 240, detailR: 260 },
  ultra: { name: 'Ultra', near: 2, lite: 4, regionR: 4, shadow: 4096, shadowR: 92, traffic: 360, trafficR: 340, peds: 225, police: 12, pr: 2.0, fogFar: 3300, carHi: 50, carLo: 180, carFar: 520, crowdNear: 34, stream: 5, post: true, propR: 300, detailR: 280 },
};
const Q_ORDER = ['low', 'med', 'high', 'ultra'];
/* v21 : mode « Fluidité » — même niveau de qualité, mais vue raccourcie : brouillard à 700 m, un seul anneau de secteurs détaillés,
   silhouettes de ville sur 1 région autour du joueur ; la circulation et la foule gardent la même densité près du joueur
   (moins de monde là où on ne le verrait plus), petit mobilier dessiné jusqu'à 110 m */
function fluidQ(q) {
  const r = Math.min(q.trafficR || 330, 200), k = (r / (q.trafficR || 330)) ** 2;
  return Object.assign({}, q, { fluid: true, fogFar: Math.min(q.fogFar, 720), near: 1, lite: 1, regionR: 1, trafficR: r, traffic: Math.max(24, Math.round(q.traffic * k)), peds: Math.round(q.peds * 0.8),
    carHi: 1, carLo: Math.min(q.carLo, 80), carFar: Math.min(q.carFar, 210), stream: Math.min(q.stream, 2.5), propR: 110, detailR: Math.min(q.detailR || 260, 200), shadowR: Math.min(q.shadowR || 0, 55) });
}
const IS_TOUCH = !HEADLESS && (('ontouchstart' in window) || navigator.maxTouchPoints > 0);
const IS_PHONE = IS_TOUCH && Math.min(screen.width, screen.height) < 820;
/* détection des capacités de l'appareil : GPU, mémoire, cœurs, écran → niveau de qualité de départ
   et plafond ; ensuite la qualité s'ajuste en continu selon les images par seconde réelles. */
const DeviceProfile = {
  info: null,
  probe() {
    if (this.info) return this.info;
    const I = { gpu: '', cores: (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4, mem: (typeof navigator !== 'undefined' && navigator.deviceMemory) || 0, maxTex: 4096, phone: IS_PHONE, touch: IS_TOUCH, webgl2: false };
    if (!HEADLESS) try {
      const c = document.createElement('canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (gl) {
        I.webgl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        I.gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
        I.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      }
    } catch (e) { }
    I.score = this.score(I);
    this.info = I; return I;
  },
  /* 0 = faible, 1 = moyen, 2 = puissant, 3 = très puissant */
  score(I) {
    const g = I.gpu.toLowerCase();
    let s = I.phone ? 1 : 2;
    const num = (re) => { const m = g.match(re); return m ? parseInt(m[1], 10) : 0; };
    if (/swiftshader|llvmpipe|software|microsoft basic/.test(g)) s = 0;
    else if (/adreno/.test(g)) { const n = num(/adreno[^0-9]*(\d{3})/); s = n >= 730 ? 3 : n >= 640 ? 2 : n >= 610 ? 1 : 0; }
    else if (/mali/.test(g)) { const n = num(/mali-g(\d{2,3})/); s = /immortalis/.test(g) ? 3 : n >= 710 ? 3 : n >= 76 && n < 100 ? 2 : n >= 610 ? 2 : n >= 57 ? 1 : 0; if (/mali-t/.test(g)) s = 0; }
    else if (/immortalis|xclipse/.test(g)) s = 3;
    else if (/powervr/.test(g)) s = 1;
    else if (/apple/.test(g)) s = I.phone ? 2 : 3;
    else if (/rtx|radeon rx [67]\d{3}|rx [67]\d{3}|arc a/.test(g)) s = 3;
    else if (/nvidia|geforce|radeon|quadro/.test(g)) s = 2;
    else if (/iris xe|iris\(r\) xe|iris plus/.test(g)) s = 2;
    else if (/intel/.test(g)) s = 1;
    if (I.cores && I.cores <= 2) s = Math.min(s, 0); else if (I.cores <= 4) s = Math.min(s, I.phone ? 1 : 2);
    if (I.mem) { if (I.mem < 3) s = Math.min(s, 0); else if (I.mem < 5) s = Math.min(s, 1); else if (I.mem < 7 && I.phone) s = Math.min(s, 2); }
    if (I.maxTex < 4096) s = Math.min(s, 0);
    return s;
  },
  /* v46 : appareil à mémoire comptée (Safari mobile ferme la page vers 1,5 Go ; téléphones) */
  lowMem() { const I = this.probe(), ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''; return !!(I.phone || (I.touch && (/apple/.test(I.gpu.toLowerCase()) || /iPad|iPhone|Macintosh/.test(ua))) || (I.mem && I.mem < 4)); },
  /* niveau de départ et plafond (un téléphone même puissant chauffe : on part un cran sous son plafond) */
  pick() {
    const I = this.probe();
    // tablette Apple (iPad) : puce de téléphone, écran immense → plafond « Haute », départ « Moyenne » (avant : départ en Ultra puis
    // descente palier par palier, chaque palier provoquant des saccades)
    // v46 : Safari sur iPad et iPhone ferme la page au-delà d'environ 1,5 Go : plafond « Moyenne » (moins de voitures, d'ombres, de détails)
    const apple = /apple/.test(I.gpu.toLowerCase()) || /iPad|iPhone|Macintosh/.test(typeof navigator !== 'undefined' ? navigator.userAgent : '');
    const sc = I.touch && apple ? Math.min(I.score, 1) : I.score;
    let cap = Q_ORDER[sc], start = (I.phone || I.touch) && sc >= 2 ? Q_ORDER[sc - 1] : cap;
    if (typeof Game !== 'undefined' && Game.fluid) { cap = Q_ORDER[Math.min(1, sc)]; start = 'low'; }   // Fluidité : Basse, Moyenne si l'appareil a de la marge
    return { start, cap };
  },
};
const START = { x: 4 * B - 2.3, z: 60, yaw: 0 };
const _shF = new THREE.Vector3(), _shR = new THREE.Vector3(), _shU = new THREE.Vector3(), _shU0 = new THREE.Vector3(0, 1, 0), _shC = new THREE.Vector3();

const Game = {
  mode: 'car', tod: 9.2, timeScale: 60, q: null, qKey: 'high', paint: 0, started: false,
  renderer: null, scene: null, camera: null, sun: null, hemi: null, sky: null, skyScene: null, pmrem: null, envRT: null, envKey: '',
  qAuto: true, qCap: 'ultra', player: null, car: null, rng: rng(1234), debris: [], props: [], interior: null, exitDoor: null, hudT: 0, mapT: 0, scrT: 0,
  weather: { state: 'clair', cloud: 0.18, rain: 0, tCloud: 0.18, tRain: 0, timer: 200 },
  fps: 60, prScale: 1, frameN: 0, bustShow: 0,

  init() {
    initTextures(); initMaterials(); initCarMaterials(); initGeoLib(); initInteriorMaterials(); initInteriorMaterials2();
    const scene = this.scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xb8c8d8, 260, 2600);
    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.3, 42000);   // horizon lointain (montagnes à 30 km)
    this.sky = makeSky(9000); scene.add(this.sky);
    Ambient.init(scene); Pigeons.init(scene); Beach.init(scene); Clubs.init(scene);
    this.skyScene = new THREE.Scene(); this.skyScene.add(new THREE.Mesh(this.sky.geometry, this.sky.material));
    this.sun = new THREE.DirectionalLight(0xffffff, 2.4);
    this.sun.shadow.camera.left = -110; this.sun.shadow.camera.right = 110; this.sun.shadow.camera.top = 110; this.sun.shadow.camera.bottom = -110;
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 400;   // v30 : 400 m suffisent (lumière à 300 m du joueur), moins d'objets dans le calcul des ombres
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06;
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xcfe0ff, 0x5a5040, 0.6); scene.add(this.hemi);
    Streamer.init(scene); FarTerrain.init(scene); Horizon.init(scene); Water.init(scene); AirSea.init(scene); Pilot.init(scene); HubFar.init(scene);   // v39 : avions et bateaux
    Traffic.init(scene); CarPool.init(scene); TrafficPool.init(scene); ContactShadow.init(scene); Peds.init(scene); Riders.init(scene); Police.init(scene); Officers.init(scene); Foot.init(scene);
    Career.init(); Career.restoreWorld(this); Missions.init(scene); Property.init(scene); Marks.init(scene); GunFx.init(scene); Hostiles.init(scene); Ballistics.init(scene); Arsenal.init(scene); Arsenal.apply(); Crash.init(scene); ShopWin.init(scene); Profile.applyLook(); Career.applyOutfit();
    // voiture du joueur
    this.player = new Vehicle(); this.player.kind = 'player'; this.player.len = 4.65; this.player.W = 2.02; this.player.reach = 3;
    this.car = buildSupercar(PAINTS[0].hex);
    scene.add(this.car.root);
    this.headL = [];
    for (const sx of [0.7, -0.7]) {
      const s = new THREE.SpotLight(0xfff2dd, 0, 80, 0.5, 0.55, 1.4);
      s.position.set(sx, 0.62, 2.1); s.target.position.set(sx * 1.5, 0, 22);
      this.car.root.add(s, s.target); this.headL.push(s);
    }
    this.player.setPose(START.x, START.z, START.yaw);
    this.player.ownId = 'saetta'; Career.applyCar(this.player);
    { const rec = Career.carRec('saetta'); if (rec && rec.color && PAINTS[rec.color]) { this.paint = rec.color; this.car.mats.paint.color.setHex(PAINTS[rec.color].hex); } }
    // pluie
    const N = 2600, rp = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) { const x = (Math.random() - 0.5) * 70, y = Math.random() * 35, z = (Math.random() - 0.5) * 70; rp.set([x, y, z, x + 0.05, y + 0.9, z], i * 6); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xa8b8c8, transparent: true, opacity: 0, depthWrite: false }));
    this.rain.frustumCulled = false; scene.add(this.rain);
    { let pref = null; try { pref = localStorage.getItem('asphalte.mode'); } catch (e) { }
      this.fluid = HEADLESS ? false : pref ? pref === 'fluid' : IS_TOUCH;   // Fluidité par défaut sur tablette et téléphone
      const dp = HEADLESS ? { start: 'med', cap: 'ultra' } : DeviceProfile.pick(); this.qCap = dp.cap; this.setQuality(dp.start, true); }
    GrassField.init(scene); Foliage.init();   // v30 : haies en feuillage
    Flora.init(scene, null, this.qKey);
  },
  /* v28 : point de départ au hasard — un trottoir d'une rue, la voiture garée le long ; v36 : toujours dans la ville principale (centre, quartiers ou banlieue) */
  pickSpawn(rnd = Math.random) {
    for (let t = 0; t < 400; t++) {
      const c2 = false, cx = c2 ? C2.x : 0, cz = c2 ? C2.z : 0, hx = c2 ? C2.hx : S_EDGE, hz = c2 ? C2.hz : S_EDGE;
      const ax = rnd() < 0.5 ? 0 : 1;   // 0 : rue nord-sud (x = ligne × B), 1 : rue est-ouest
      const line = Math.round(((ax === 0 ? cx : cz) + (rnd() * 2 - 1) * (ax === 0 ? hx : hz) * 0.85) / B);
      const sAlong = (ax === 0 ? cz : cx) + (rnd() * 2 - 1) * (ax === 0 ? hz : hx) * 0.85;
      const k = Math.floor(sAlong / B), s = k * B + 32 + rnd() * (B - 64);   // loin des carrefours
      if (line === HWY_LINE || !World.segExists(line, k, ax)) continue;
      const L = line * B, x = ax === 0 ? L : s, z = ax === 0 ? s : L, d = World.urb(x, z);
      if (d > S_EDGE - 80 || z > World.coastZ(x) - 160 || !World.roadAt(x, z)) continue;
      const w = World.roadInfo(line, d).w, side = rnd() < 0.5 ? 1 : -1;
      const off = (q) => ax === 0 ? [L + side * q, s] : [s, L + side * q];
      const [vx, vz] = off(w / 2 - 1.25), [fx, fz] = off(w / 2 + 0.9);
      if (!World.roadAt(vx, vz) || World.roadAt(fx, fz) || World.urb(fx, fz) > S_EDGE) continue;
      // circulation à droite : la voiture regarde dans le sens de sa voie
      const yaw = ax === 0 ? (side < 0 ? 0 : Math.PI) : (side > 0 ? Math.PI / 2 : -Math.PI / 2);
      return { x: vx, z: vz, yaw, fx, fz, city: c2 ? 2 : 1 };
    }
    return null;
  },
  spawnRandom() {
    const sp = this.pickSpawn(); if (!sp) return;
    this.player.setPose(sp.x, sp.z, sp.yaw); this.player.vel && this.player.vel.set(0, 0, 0);
    Foot.vel = null; Foot.pos.set(sp.fx, World.heightAt(sp.fx, sp.fz), sp.fz);
    Foot.yaw = Math.atan2(sp.x - sp.fx, sp.z - sp.fz) + (Math.random() - 0.5) * 1.2; Cam.footYaw = Foot.yaw;
    this.spawn = sp; this.spawnFoot = true;   // on reste « en voiture » pendant la préparation (tous les shaders de la voiture sont compilés), à pied au lancement
  },
  startOnFoot() { if (!this.spawnFoot || this.mode !== 'car') return; this.spawnFoot = false; this.mode = 'foot'; this.scene.add(Foot.model); this.player.control(0, 0, 0, true, 0.016, null); },
  /* auto = changement décidé par la régulation : on ne bascule jamais les ombres (ni leur type),
     car cela recompilerait tous les shaders (gel de plusieurs centaines de ms) */
  /* Fluidité ↔ Beauté (menu) : le niveau repart de la détection de l'appareil, en automatique */
  setMode(fluid) {
    this.fluid = !!fluid; try { localStorage.setItem('asphalte.mode', fluid ? 'fluid' : 'beauty'); } catch (e) { }
    this.qAuto = true; const dp = DeviceProfile.pick(); this.qCap = dp.cap; this.setQuality(dp.start);
    if (typeof Perf !== 'undefined') { Perf.cap = 60; Perf.lastChange = performance.now(); }
    UIHooks.toast(fluid ? 'Mode Fluidité : vue raccourcie, images par seconde en priorité' : 'Mode Beauté : vue lointaine');
  },
  setQuality(k, initial, auto) {
    this.qKey = k; const q = this.q = Settings.adjust(this.fluid ? fluidQ(QUALITY[k]) : QUALITY[k]);   // v47 : préférences (distance, ombres, densités, effets)
    Streamer.setQuality(q); GrassField.setQuality(k, this.fluid); if (CarPool.mat) CarPool.setQuality(q); if (TrafficPool.mat) TrafficPool.setQuality(q);
    Traffic.target = q.traffic; Traffic.spawnR = q.trafficR || 330; Peds.target = q.peds; Police.maxUnits = q.police; Peds.nearR = q.crowdNear;
    if (typeof PostFX !== 'undefined') PostFX.setEnabled(q.post);
    if (this.sky) this.sky.material.uniforms.uHQ.value = k === 'low' ? 0 : 1;
    if (this.renderer) {
      const r = this.renderer;
      let wantShadow = q.shadow; if (IS_TOUCH && wantShadow > 2048) wantShadow = 2048;   // v30 : carte d'ombres 2048 sur tablette et téléphone (même netteté perçue, 4 fois moins de pixels)
      if (auto && !initial) wantShadow = r.shadowMap.enabled ? Math.max(512, q.shadow) : 0;
      const shadowChanged = r.shadowMap.enabled !== (wantShadow > 0);
      r.shadowMap.enabled = wantShadow > 0;
      this.sun.castShadow = wantShadow > 0;
      if (wantShadow) {
        if (this.sun.shadow.mapSize.x !== wantShadow) { this.sun.shadow.mapSize.set(wantShadow, wantShadow); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
        const sr = q.shadowR || 60, sc = this.sun.shadow.camera; sc.left = sc.bottom = -sr; sc.right = sc.top = sr; sc.updateProjectionMatrix();
      }
      if (!auto) this.prScale = 1;
      Perf.requestPR();
      if (shadowChanged) { this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); Perf.progBase = -1; this._reprog = 3;
        // v19 : les intérieurs (vus aussi à travers les vitrines) sont recompilés tout de suite, pas au premier regard
        if (typeof Interior !== 'undefined' && !initial) { const rt = this._irt2 || (this._irt2 = new THREE.WebGLRenderTarget(16, 16, { encoding: THREE.sRGBEncoding }));
          const it = Interior.cache.values().next().value || this._warmInt || (this._warmInt = Interior.generate({ id: 'warm_q', w: 14, d: 12, h: 8, acc: { kind: 'shop', seed: 99, x: 0, z: 0, face: 3 } }));
          const vc = this._wcam || (this._wcam = new THREE.PerspectiveCamera(60, 1, 0.1, 50)); vc.position.set(0, 1.6, -it.D / 2 + 1); vc.lookAt(0, 1.4, 0); vc.updateMatrixWorld();
          r.setRenderTarget(rt); r.render(it.scene, vc); r.setRenderTarget(null); } }
    }
    this.scene.fog.far = q.fogFar;
    if (typeof Horizon !== 'undefined' && Horizon.meshes) for (const m of Horizon.meshes) m.layers.set(q.fluid ? 1 : 0);   // Fluidité : silhouettes lointaines (entièrement dans le brouillard) non dessinées
    if (this.rain) this.rain.geometry.setDrawRange(0, ({ low: 900, med: 1600, high: 2600, ultra: 2600 })[k] * 2);
    if (Flora.ready) Flora.setQuality(k);
    if (!initial) UIHooks.toast('Qualité : ' + q.name);
  },
  applyPR() {
    if (!this.renderer) return;
    const pr = Math.max(0.5, Math.min(window.devicePixelRatio || 1, this.q.pr) * this.prScale * ((Settings.c && Settings.c.res) || 1));
    if (Math.abs(this.renderer.getPixelRatio() - pr) > 1e-3) this.renderer.setPixelRatio(pr);
  },
  initRenderer(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !IS_PHONE || (DeviceProfile.info && DeviceProfile.info.score >= 3), powerPreference: 'high-performance' });
    r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    // type d'ombre choisi une fois pour toutes (en changer recompile tous les shaders)
    r.shadowMap.type = DeviceProfile.info && DeviceProfile.info.score >= 3 && !IS_TOUCH ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;   // v21 : ombres douces (coûteuses) seulement sur ordinateur
    r.physicallyCorrectLights = false;
    this.pmrem = true; EnvPano.init();   // v29 : panorama de ville pour les reflets
    BldTex.setup(r); GndTex.setup(r);   // v29 : textures de sol
    KitBld.setup(r, this.scene);   // v43 : vraies pièces de façade
    PostFX.init(r);
    if (Flora.ready) Flora.attachRenderer(r);
    this.setQuality(this.qKey, true);
    this.resize(); Perf.applyPending(this); Perf.guard(r); Perf.armed = true;
    // perte du contexte WebGL (mémoire GPU saturée sur téléphone, onglet en arrière-plan) : on la signale et on laisse Three.js restaurer
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); Perf.contextLost = (Perf.contextLost || 0) + 1; UIHooks.toast('Affichage interrompu par le téléphone : reprise…'); }, false);
    canvas.addEventListener('webglcontextrestored', () => { ShaderGuard.reset(); try { BldTex.rebuild(); GndTex.rebuild(); KitBld.rebuild(); } catch (e) { } UIHooks.toast('Affichage rétabli'); }, false);
  },
  resize() {
    if (!this.renderer) return;
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  },
  setPaint(i) {
    this.paint = i; if (this.car.mats) this.car.mats.paint.color.setHex(PAINTS[i].hex); else if (this.car.mm) this.car.mm.u.uPaint.value.setHex(PAINTS[i].hex);
    UIHooks.toast(PAINTS[i].name);
  },
  resetCar(x = START.x, z = START.z, yaw = START.yaw) {
    if (this.mode !== 'car') this.enterCar(true);
    this.player.setPose(x, z, yaw); this.player.health = 100;
  },

  /* ---------------- temps & météo ---------------- */
  updateEnv(dt) {
    this.tod = mod(this.tod + dt * this.timeScale / 3600, 24);
    Env.time += dt; U.time.value = Env.time;
    if (M.avLight) { const on = (Env.time % 1.5) < 0.4, k = Env.night > 0.25 ? (on ? 2.2 : 0.12) : (on ? 0.9 : 0.25); M.avLight.color.setRGB(k, k * 0.06, k * 0.03); }   // v34 : feux d'obstacle qui clignotent
    const W = this.weather;
    W.timer -= dt;
    if (W.timer <= 0) this.nextWeather();
    W.cloud = lerp(W.cloud, W.tCloud, damp(0.05, dt)); W.rain = lerp(W.rain, W.tRain, damp(0.07, dt));
    Env.wet = clamp(Env.wet + (W.rain > 0.35 ? 0.03 : -0.006) * dt, 0, 1);
    U.wet.value = Env.wet;
    const a = (this.tod - 6) / 12 * Math.PI;
    const sd = new THREE.Vector3(Math.cos(a) * 0.8, Math.sin(a), 0.45).normalize();
    const day = smooth(-0.1, 0.15, sd.y);
    const night = 1 - smooth(-0.12, 0.1, sd.y);
    Env.night = night; U.night.value = night;
    HubB.env(night);
    this.sky.material.uniforms.uSun.value.copy(sd);
    this.sky.material.uniforms.uCloud.value = W.cloud;
    this.sky.material.uniforms.uRain.value = W.rain;
    const lightDir = sd.y > -0.05 ? sd : new THREE.Vector3(-sd.x, -sd.y, sd.z).normalize();
    const cl = 1 - W.cloud * 0.55 - W.rain * 0.2;
    if (sd.y > -0.05) {
      this.sun.intensity = smooth(-0.04, 0.2, sd.y) * 2.5 * cl;
      this.sun.color.setRGB(1, lerp(0.62, 0.96, smooth(0, 0.35, sd.y)), lerp(0.4, 0.9, smooth(0, 0.35, sd.y)));
    } else { this.sun.intensity = 0.17 * cl; this.sun.color.setRGB(0.55, 0.66, 1.0); }
    const P = this.focusPos();
    // centre de l'ombre calé sur la grille des texels de la carte d'ombre, dans le repère de la lumière :
    // les bords d'ombre ne « grouillent » plus quand la caméra avance
    const sc0 = this.sun.shadow.camera, ms = this.sun.shadow.mapSize.x || 1024, texel = (sc0.right - sc0.left) / ms;
    const fw = _shF.copy(lightDir).negate(), rt = _shR.crossVectors(_shU0, fw); if (rt.lengthSq() < 1e-6) rt.set(1, 0, 0); rt.normalize();
    const up = _shU.crossVectors(fw, rt).normalize();
    const c = _shC.set(P.x, P.y || 0, P.z), u = c.dot(rt), w = c.dot(up);
    c.addScaledVector(rt, Math.round(u / texel) * texel - u).addScaledVector(up, Math.round(w / texel) * texel - w);
    this.sun.position.set(c.x + lightDir.x * 300, c.y + lightDir.y * 300, c.z + lightDir.z * 300);
    this.sun.target.position.copy(c);
    this.hemi.intensity = lerp(0.17, 0.62, day) * lerp(1, 0.85, W.rain);
    this.hemi.groundColor.setRGB(lerp(0.32, 0.36, day), lerp(0.22, 0.31, day), lerp(0.14, 0.25, day));   // la nuit, rebond orangé de l'éclairage public
    this.hemi.color.setRGB(lerp(0.22, 0.8, day), lerp(0.28, 0.87, day), lerp(0.5, 1, day));
    if (this.renderer) this.renderer.toneMappingExposure = lerp(1.25, 0.86, day);   // v61 : jour moins surexposé (trottoirs et murs blancs gardent leur matière)
    skyHorizonColor(sd.y, W.cloud, W.rain, this.scene.fog.color);
    if (this.renderer) this.renderer.setClearColor(this.scene.fog.color);
    this.scene.fog.near = lerp(260, 60, W.rain);
    this.scene.fog.far = lerp(this.q.fogFar, 700, W.rain);
    // éclairage public & véhicules
    M.lampHead.emissiveIntensity = night * 2.6;
    M.lightPool.opacity = night * 0.85 * (1 + Env.wet * 0.5);
    CarPool.night = night;
    M.headLamp.emissiveIntensity = 0.3 + night * 2.6;
    M.tailLamp.emissiveIntensity = 0.25 + night * 1.1;
    M.canopy.emissiveIntensity = night * 0.5;
    M.sign.emissiveIntensity = 0.4 + night * 1.6;
    if (M.bizSign) M.bizSign.emissiveIntensity = 0.3 + night * 1.6;
    if (M.adPoster) M.adPoster.emissiveIntensity = night * 0.55;
    M.taxiSign.emissiveIntensity = 0.2 + night * 1.2;
    { const lo = this.player && this.player.lampOut; this.headL.forEach((s, k) => { s.intensity = lo && lo[k] ? 0 : night * 3.2; }); }   // v24 : phare cassé, plus de lumière de ce côté
    if (this.car.mats) {
      this.car.mats.led.emissiveIntensity = 1.2 + night * 2.5;
      this.car.mats.tail.emissiveIntensity = (this.player.brake > 0.1 ? 3 : 0.6 + night * 1.2);
    }
    // routes mouillées
    const wr = Env.wet;
    for (const m of [M.asphalt, M.asphaltW, M.lane, M.countryRoad, M.sidewalk]) if (m) { m.roughness = lerp(m === M.sidewalk ? 0.88 : 0.92, m === M.sidewalk ? 0.5 : 0.42, wr); m.metalness = 0; m.envMapIntensity = lerp(1, 0.55, wr); m.color.setScalar(lerp(1, m === M.sidewalk ? 0.72 : 0.55, wr)); }
    // feux tricolores
    for (let ax = 0; ax < 2; ax++) { const ph = lightPhase(ax, Traffic.t); M.tl[ax][0].emissiveIntensity = ph === 'R' ? 3 : 0.02; M.tl[ax][1].emissiveIntensity = ph === 'Y' ? 3 : 0.02; M.tl[ax][2].emissiveIntensity = ph === 'G' ? 3 : 0.02; }
    IM.window.color.setRGB(lerp(0.05, 0.75, day), lerp(0.07, 0.85, day), lerp(0.14, 0.95, day));
    // pluie
    const rm = this.rain.material; rm.opacity = W.rain * 0.38;
    this.rain.visible = W.rain > 0.02;
    if (this.rain.visible) {
      const cp = this.camera.position; this.rain.position.set(cp.x, cp.y - 15, cp.z);
      const p = this.rain.geometry.attributes.position, arr = p.array;
      for (let i = 0; i < arr.length; i += 6) { arr[i + 1] -= 26 * dt; arr[i + 4] -= 26 * dt; arr[i] += 2 * dt; arr[i + 3] += 2 * dt; if (arr[i + 1] < 0) { arr[i + 1] += 35; arr[i + 4] += 35; } if (arr[i] > 35) { arr[i] -= 70; arr[i + 3] -= 70; } }
      p.needsUpdate = true;
    }
    // carte d'environnement (reflets)
    const key = Math.round(sd.y * 30) + '_' + Math.round(sd.x * 10) + '_' + Math.round(W.cloud * 8) + '_' + Math.round(W.rain * 4);
    if (this.pmrem && key !== this.envKey) {
      this.envKey = key;
      const tex = makeSkyCube(sd, W.cloud, W.rain);
      if (this.envRT) this.envRT.dispose();
      this.envRT = tex; this.scene.environment = tex;
    }
    Water.update(P.x, P.z, Env.time);
  },
  nextWeather() {
    const W = this.weather, r = Math.random();
    if (W.state === 'clair') W.state = r < 0.7 ? 'nuageux' : 'clair';
    else if (W.state === 'nuageux') W.state = r < 0.55 ? 'pluie' : 'clair';
    else W.state = r < 0.6 ? 'nuageux' : 'pluie';
    this.applyWeather(); W.timer = 150 + Math.random() * 200;
  },
  applyWeather() {
    const W = this.weather;
    W.tCloud = { clair: 0.15, nuageux: 0.62, pluie: 0.95 }[W.state];
    W.tRain = W.state === 'pluie' ? 1 : 0;
  },
  cycleWeather() {
    const W = this.weather, order = ['clair', 'nuageux', 'pluie'];
    W.state = order[(order.indexOf(W.state) + 1) % 3]; this.applyWeather(); W.timer = 300;
    UIHooks.toast('Météo : ' + { clair: 'ciel dégagé', nuageux: 'nuageux', pluie: 'pluie' }[W.state]);
  },
  focusPos() { if ((this.mode === 'plane' || this.mode === 'boat') && Pilot.cur) return Pilot.cur.pos; return this.mode === 'car' ? this.player.pos : this.mode === 'foot' ? Foot.pos : this.exitDoor ? { x: this.exitDoor.x, y: 0, z: this.exitDoor.z } : this.player.pos; },

  /* v30 : à l'abri des regards (tunnel de montagne, parking couvert) — la police ne te voit que de très près */
  inCover(p) {
    if (!p) return false;
    if (Scenic.ready && Scenic.tunnelAt(p.x, p.z)) return true;
    if (World.urb(p.x, p.z) <= S_EDGE) { const pl = World.blockPlan(Math.floor(p.x / B), Math.floor(p.z / B)); if (pl && pl.type === 'parkade') { const [e, f, g2, h] = pl.inner; if (p.x > e && p.x < g2 && p.z > f && p.z < h) return true; } }
    return false;
  },
  /* ---------------- modes ---------------- */
  exitCar() {
    const v = this.player;
    if (v.speed > 4) { UIHooks.toast('Ralentis pour sortir'); return; }
    const lx = Math.cos(v.yaw), lz = -Math.sin(v.yaw), off = (v.W || 2) / 2 + 0.8;
    for (const s of [1, -1, 0]) {
      const bk = (v.len || 4.6) / 2 + 0.9;
      const x = v.pos.x + lx * off * s + (s === 0 ? -Math.sin(v.yaw) * bk : 0), z = v.pos.z + lz * off * s + (s === 0 ? -Math.cos(v.yaw) * bk : 0);
      Collide.query(x, z, 0.5, _cq);
      if (!_cq.some(c => c.type === 'bld' && x > c.minX - 0.4 && x < c.maxX + 0.4 && z > c.minZ - 0.4 && z < c.maxZ + 0.4)) {
        Foot.pos.set(x, World.heightAt(x, z), z); Foot.vel = null; break;
      }
    }
    Foot.yaw = v.yaw; Cam.footYaw = v.yaw;
    this.mode = 'foot'; this.scene.add(Foot.model);
    v.control(0, 0, 0, true, 0.016, null);
  },
  enterCar(force) {
    if (force) { this.mode = 'car'; this.scene.remove(Foot.model); Cam.yaw = this.player.yaw; return true; }
    return PlayerCars.take(this, PlayerCars.nearest(this));
  },
  /* portes des bâtiments : s'ouvrent quand le joueur ou un passant approche, se referment ensuite */
  animateDoors(dt) {
    const fp = this.mode === 'foot' ? Foot.pos : null, cp = this.camera.position;
    for (const [, ch] of Streamer.chunks) {
      if (!ch.doors.length || ch.lod) continue;
      const dxc = ch.cx * CHUNK + CHUNK / 2 - cp.x, dzc = ch.cz * CHUNK + CHUNK / 2 - cp.z; if (dxc * dxc + dzc * dzc > 300 * 300) continue;
      for (const d of ch.doors) {
        if (!d.leaves) continue;
        let want = 0;
        if (fp && Math.abs(fp.x - d.ax) < 3.2 && Math.abs(fp.z - d.az) < 3.2) want = 1;
        if (this.entering && this.entering.d === d) want = 1;
        if (!want && (d.exitT || 0) > 0) { want = 1; d.exitT -= dt; }
        if (!want) for (const p of Peds.list) { if (Math.abs(p.pos.x - d.ax) < 2.2 && Math.abs(p.pos.z - d.az) < 2.2) { want = 1; break; } }
        // ouverture rapide, fermeture plus lente (amortie)
        const o = d.open = lerp(d.open, want, damp(want > d.open ? 4.5 : 2.2, dt));
        const e = o * o * (3 - 2 * o);
        for (const L of d.leaves) { if (L.hinge) L.hinge.rotation.y = -e * 1.55; else L.m.position.x = L.x0 + L.sgn * e * 1.05; }
      }
    }
  },
  /* entrée : la porte s'ouvre, le joueur avance vers elle, puis on passe à l'intérieur */
  startEnter(d) {
    if (this.entering) return;
    if (d.b.club && !Clubs.isOpen()) { UIHooks.toast('Fermé — ouvre à 22 h'); return; }
    this.entering = { d, t: 0 };
  },
  updateEntering(dt) {
    const E = this.entering; if (!E) return false;
    E.t += dt;
    const tx = E.d.ax, tz = E.d.az, dx = tx - Foot.pos.x, dz = tz - Foot.pos.z, dist = Math.hypot(dx, dz);
    if (dist > 0.05) { const step = Math.min(dist, 1.6 * dt); Foot.pos.x += dx / dist * step; Foot.pos.z += dz / dist * step; Foot.yaw = lerpAngle(Foot.yaw, Math.atan2(dx, dz), damp(10, dt)); Foot.speed = 1.6; }
    else Foot.speed = 0;
    Foot.phase += dt * gaitRate(Foot.speed, Foot.app.height, Foot.app.stride); Foot.pose(dt);
    if (E.t > 0.7 && (E.d.open || 0) > 0.85 || E.t > 1.4) { this.entering = null; this.enterBuilding(E.d); }
    return true;
  },
  enterBuilding(d) {
    const it = Interior.get(d.b);
    this.interior = it; this.exitDoor = d; this.mode = 'interior'; if (it.crowd) { it.crowd.camPos = null; it.crowd.camFwd = null; }
    Foot.pos.set(it.spawn.x, 0, it.spawn.z); Foot.vy = 0; Foot.vel = null;
    Cam.fpsYaw = 0; Cam.fpsPitch = 0;
    this.scene.remove(Foot.model);
    this.camera.near = 0.05; this.camera.updateProjectionMatrix();
    if (typeof Furni !== 'undefined') Furni.sync(this);   // v56 : meubles du propriétaire
    UIHooks.toast(it.title);
  },
  exitBuilding() {
    const d = this.exitDoor, f = d.face;
    const nx = [1, -1, 0, 0][f], nz = [0, 0, 1, -1][f];
    Foot.vel = null; Foot.pos.set(d.b.acc.x + nx * 1.2, d.y, d.b.acc.z + nz * 1.2); Foot.yaw = Math.atan2(nx, nz); Cam.footYaw = Foot.yaw;
    d.open = 1; d.exitT = 1.2; Foot.vel = { x: nx * 1.4, z: nz * 1.4 };
    this.mode = 'foot'; this.interior = null; this.scene.add(Foot.model);
    if (typeof Furni !== 'undefined' && Furni.open) { Furni.open = false; const fe = !HEADLESS && document.getElementById('furni'); if (fe) fe.hidden = true; }
    this.camera.near = 0.3; this.camera.updateProjectionMatrix();
  },
  knockLamp(c, body) {
    c.dead = true;
    const ms = c.ch.lampMeshes; _m4.makeScale(0, 0, 0);
    let lx = 0, lz = 0;
    for (const k of ['pole', 'head', 'pool']) if (ms && ms[k]) { if (k === 'pole') { ms[k].getMatrixAt(c.idx, _m4b); lx = _m4b.elements[12]; lz = _m4b.elements[14]; _m4.makeScale(0, 0, 0); } ms[k].setMatrixAt(c.idx, _m4); ms[k].instanceMatrix.needsUpdate = true; }
    const g = new THREE.Group(); g.position.set(lx || (c.minX + c.maxX) / 2, CURB, lz || (c.minZ + c.maxZ) / 2);
    const m = new THREE.Mesh(GeoLib.lampPole, M.metal); m.castShadow = true; const h = new THREE.Mesh(GeoLib.lampHead, M.lampHead);
    const inner = new THREE.Group(); inner.add(m, h); inner.rotation.y = Math.random() * 6; g.add(inner);
    const sp = Math.hypot(body.vel.x, body.vel.z) || 1;
    const dx = body.vel.x / sp, dz = body.vel.z / sp;
    this.scene.add(g);
    this.debris.push({ g, axis: new THREE.Vector3(dz, 0, -dx).normalize(), t: 0, life: 30 });
  },
  /* objet urbain renversé : l'instance disparaît, une copie physique part avec l'impact */
  knockProp(c, body) {
    c.dead = true;
    const im = c.ch.furn && c.ch.furn[c.type];
    if (im) { _m4.makeScale(0, 0, 0); im.setMatrixAt(c.idx, _m4); im.instanceMatrix.needsUpdate = true; }
    const geo = { hydrant: GeoLib.hydrant, bin: GeoLib.bin, meter: GeoLib.meter }[c.type], mat = { hydrant: M.hydrant, bin: M.bin, meter: M.metalLight }[c.type];
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.position.set(c.x, CURB, c.z); this.scene.add(m);
    const sp = Math.hypot(body.vel.x, body.vel.z) || 1, k = c.type === 'bin' ? 0.85 : 0.45;
    this.props.push({ m, vel: new THREE.Vector3(body.vel.x * k + (Math.random() - 0.5) * 2, 2 + sp * 0.12, body.vel.z * k + (Math.random() - 0.5) * 2), av: new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 8), t: 0 });
    if (c.type === 'hydrant') Fountains.add(c.x, c.z);
  },
  updateProps(dt) {
    for (let i = this.props.length - 1; i >= 0; i--) {
      const p = this.props[i]; p.t += dt;
      p.vel.y -= GRAV * dt; p.m.position.addScaledVector(p.vel, dt);
      p.m.rotation.x += p.av.x * dt; p.m.rotation.y += p.av.y * dt; p.m.rotation.z += p.av.z * dt;
      const gh = World.heightAt(p.m.position.x, p.m.position.z) + 0.15;
      if (p.m.position.y < gh) { p.m.position.y = gh; p.vel.y = Math.abs(p.vel.y) * 0.3; p.vel.x *= 0.7; p.vel.z *= 0.7; p.av.multiplyScalar(0.6); if (Math.abs(p.vel.y) < 0.6) { p.vel.y = 0; p.m.rotation.x = lerp(p.m.rotation.x, Math.round(p.m.rotation.x / (Math.PI / 2)) * Math.PI / 2, 0.2); } }
      if (p.t > 40 || p.m.position.distanceTo(this.focusPos()) > 300) { this.scene.remove(p.m); this.props.splice(i, 1); }
    }
  },
  onStaticHit(c, impact, body, nx, nz, isImpact) {
    if (c.type === 'lamp') {
      if (impact > 3.5) { this.knockLamp(c, body); body.vel.multiplyScalar(0.86); if (body === this.player) Wanted.report('minor', undefined, body.pos); Sfx.crash(0.35); Cam.shake(1.2); return true; }
      return false;
    }
    if (c.type === 'hydrant' || c.type === 'bin' || c.type === 'meter') {
      const th = c.type === 'bin' ? 1.2 : 2.5;
      if (impact > th) { this.knockProp(c, body); body.vel.multiplyScalar(c.type === 'bin' ? 0.97 : 0.9); if (body === this.player) { Wanted.report('minor', undefined, body.pos); Sfx.crash(c.type === 'bin' ? 0.15 : 0.3); Cam.shake(c.type === 'bin' ? 0.3 : 0.9); } return true; }
      return false;
    }
    if (c.type === 'parked') {
      if (impact > 0.6) { Traffic.fromParked(c); if (impact > 3 && body === this.player) Wanted.report('minor', undefined, body.pos); return true; }
      return false;
    }
    if (isImpact && impact > 6) Peds.panic(body.pos.x, body.pos.z, 22);
    if (isImpact) { Cam.shake(Math.min(4, impact * 0.35)); Sfx.crash(Math.min(1, impact / 18)); body.health = Math.max(0, body.health - impact * 0.6 * (body.dmgK || 1)); if (body === this.player) Missions.onPlayerImpact(impact); }
    return false;
  },
  onVehHit(A, B, impact) {
    const pl = this.player;
    if (A !== pl && B !== pl) {
      if ((A.kind === 'police' || B.kind === 'police') && impact > 3) Sfx.crash(Math.min(0.6, impact / 25), A.pos);
      return;
    }
    const o = A === pl ? B : A;
    if (o.kind === 'traffic' || o.kind === 'patrol') { o.hitByPl = Math.max(o.hitByPl || 0, impact); o.hitT = Traffic.t; }   // v44 : le conducteur peut descendre s'énerver
    if (impact > 1.5) { Sfx.crash(Math.min(1, impact / 16)); Cam.shake(Math.min(4, impact * 0.4)); }
    Missions.onPlayerImpact(impact);
    if (o.mission) { Missions.onHit(o, impact); Heists.onHit(o, impact); pl.health = Math.max(0, pl.health - impact * 0.35 * (pl.dmgK || 1)); return; }
    if (impact > 6) Peds.panic(pl.pos.x, pl.pos.z, 25);
    const aggr = pl.speed > 3 && pl.speed > (o.speed || 0) * 0.8;
    // v30 (façon GTA V) : toucher une voiture de police = 1 étoile, même par accident (sauf si c'est elle qui te percute) ; la percuter violemment = 2
    if (o.kind === 'police') { if (impact > 2 && (aggr || pl.speed > 1.5)) Wanted.report(impact > 7 && aggr ? 'ramCop' : 'bumpCop', true, pl.pos); }
    else {
      if (impact > 3 && aggr) Wanted.report('reckless', undefined, pl.pos);   // seulement si la police le voit (champ de vision)
      if (o.kind !== 'parked' && !o.parked) Wanted.crash(pl.pos, impact);       // gros choc : délit de fuite si tu pars et qu'un témoin a vu
    }
    pl.health = Math.max(0, pl.health - impact * 0.5 * (pl.dmgK || 1));
  },

  /* ---------------- boucle ---------------- */
  tick(dt) {
    this.frameN++;
    const In = Input; In.poll(dt);
    const v = this.player;
    // immobilité de la voiture (pour l'interpellation)
    this.stillT = this.mode === 'car' && v.speed < 1.6 ? (this.stillT || 0) + dt : 0;
    // interpellation en cours : plus de commandes
    if (Arrest.update(dt, this) || Weapons.downT) { In.mx = In.my = 0; In.run = false; In.thr = 0; In.brk = 0; In.steer = 0; for (const k in In.edges) In.edges[k] = false; }
    // actions
    // intérieurs préparés à l'approche d'une porte (la construction ne tombe pas au moment d'entrer)
    if (this.mode === 'foot' && (this.frameN % 20) === 0) { let best = null, bd = 14; Streamer.forDoors(Foot.pos.x, Foot.pos.z, 14, d => { const dd = Math.hypot(d.x - Foot.pos.x, d.z - Foot.pos.z); if (dd < bd) { bd = dd; best = d; } }); if (best && !Interior.cache.has(best.b.id)) Interior.get(best.b); }
    if (In.edge('cam')) { if (this.mode === 'car') { Cam.mode = (Cam.mode + 1) % (this.car.mm ? 3 : 4); UIHooks.toast((this.car.mm ? ['Vue extérieure', 'Vue rapprochée', 'Vue capot'] : ['Vue extérieure', 'Vue rapprochée', 'Vue cockpit', 'Vue conducteur'])[Cam.mode]); } }
    if (In.edge('exit')) { if (this.mode === 'car') this.exitCar(); else if (this.mode === 'foot') this.enterCar(); else if (this.mode === 'plane' || this.mode === 'boat') Pilot.exit(this); }
    if (In.edges.act && Online.actRide(this)) In.edges.act = false;   // v51 : passager dans la voiture d'un pote
    if (In.edges.exit && Online.riding) { Online.stopRide(true); In.edges.exit = false; }
    if (In.edge('act')) {
      if (Heists.near(this) && (this.mode === 'car' || !PlayerCars.nearest(this))) { Heists.start(this); return; }
      if (this.mode !== 'interior' && Missions.nearSite(this) && (this.mode === 'car' || !PlayerCars.nearest(this))) { Missions.tryStart(this); return; }
      if (this.mode === 'plane' || this.mode === 'boat') { Pilot.exit(this); return; }
      if (this.mode === 'foot') {
        const nc = PlayerCars.nearest(this), pl = Places.near(this);
        { const pc = Pilot.nearest(this); if (pc && !(nc && nc.kind === 'own')) { Pilot.enter(this, pc); return; } }   // v39 : avions et bateaux
        if (pl && (pl.t === 'dealer' || pl.t === 'mall') && !(nc && nc.kind === 'own')) { Places.use(this, pl); return; }
        const pd = Property.doorNear(this); if (pd && !Career.ownsProp(pd.b) && !nc) { Property.open(this, pd); return; }
        let best = null, bd = 9; Streamer.forDoors(Foot.pos.x, Foot.pos.z, 3, d => { const dd = Math.hypot(d.x - Foot.pos.x, d.z - Foot.pos.z); if (dd < bd && dd < 2.6) { bd = dd; best = d; } });
        if (nc && (nc.kind === 'own' || !best)) PlayerCars.take(this, nc); else if (best) this.startEnter(best);
      } else if (this.mode === 'interior') {
        if (Home.bedNear(this)) { Home.sleep(this); return; }
        { const it = this.interior, nb = (o) => o && Math.hypot(Foot.pos.x - o.x, Foot.pos.z - o.z) < 1.5;   // v47 : armurerie
          if (it.shopAt && nb(it.shopAt)) { Armory.open(this, { name: 'Armurerie' }); return; }
          if (Life.near(this)) { Life.openShop(this, it); return; }
          if (it.clothesAt && nb(it.clothesAt)) { Wardrobe.open(this, (Economy.shopOf({ kind: 'cafe', b: it.b }) || {}).name || 'Boutique'); return; }   // v55 : vêtements   // v53 : commander à manger
          if (it.booths && !Range.on && it.booths.some(nb)) { Range.open(this); return; } }
        const it = this.interior; if (Math.hypot(Foot.pos.x - it.exit.x, Foot.pos.z - it.exit.z) < 1.6 && Foot.pos.y < 0.5) this.exitBuilding();
      } else if (this.mode === 'car') { const pl = Places.near(this); if (!(pl && Places.use(this, pl))) this.exitCar(); }
    }
    if (In.edge('menu') && typeof UI !== 'undefined' && !HEADLESS) { if (Shop.isOpen) Shop.close(); else if (Places.dealerOpen) Places.closeDealer(); else UI.toggleMenu(); }
    if (In.edge('map') && !HEADLESS) BigMap.toggle();
    if (In.edge('time')) { this.tod = mod(this.tod + 1, 24); UIHooks.toast('Heure : ' + fmtTime(this.tod)); }
    if (In.edge('weather')) this.cycleWeather();
    // conduite (départ de course : voiture retenue pendant le décompte)
    Career.preDrive(this, dt);
    if (this.mode === 'car' && Missions.hold) v.control(0, 1, 0, false, dt, false);
    else if (this.mode === 'car') v.control(In.thr, In.brk, In.steer, In.hb, dt, In.revReq);
    else v.control(0, 0.3, 0, true, dt, false);
    // physique (sous-pas fixes)
    const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
    const sHit = (c, i, b, nx, nz, isI) => this.onStaticHit(c, i, b, nx, nz, isI);
    const vHit = (A, B2, i) => this.onVehHit(A, B2, i);
    const pHit = (c, i, b) => {
      if (c.type === 'lamp' && i > 3.5) { this.knockLamp(c, b); b.vel.multiplyScalar(0.86); return true; }
      if (c.type === 'parked' && i > 0.6) { Traffic.fromParked(c); return true; }
      return false;
    };
    Missions.drive(dt, this);
    const mb = Missions.bodies;
    for (let s = 0; s < n; s++) {
      v.step(h); collideStatic(v, sHit);
      for (let a = 0; a < mb.length; a++) {
        const r = mb[a]; r.step(h); collideStatic(r, pHit); collideBodies(v, r, vHit);
        for (const c of Traffic.cars) collideBodies(r, c, null);
        for (let b2 = a + 1; b2 < mb.length; b2++) collideBodies(r, mb[b2], null);
      }
      for (const u of Police.units) { u.veh.step(h); collideStatic(u.veh, pHit); }
      for (const c of Traffic.cars) collideBodies(v, c, vHit);
      for (const u of Police.units) { collideBodies(v, u.veh, vHit); for (const c of Traffic.cars) collideBodies(u.veh, c, vHit); }
      for (let a = 0; a < Police.units.length; a++) for (let b2 = a + 1; b2 < Police.units.length; b2++) collideBodies(Police.units[a].veh, Police.units[b2].veh, vHit);
    }
    for (let a = 0; a < Traffic.cars.length; a++) {
      const A = Traffic.cars[a]; if (A.mode !== 'dyn') continue;
      for (let b2 = 0; b2 < Traffic.cars.length; b2++) if (b2 !== a) collideBodies(A, Traffic.cars[b2], null);
    }
    if (v.inWater > 2.5) { const sn = Traffic.snapRoad(v.pos.x, v.pos.z); this.recover(); }
    // à pied / intérieur
    const F = Foot;
    if (this.mode === 'foot') {
      Collide.query(F.pos.x, F.pos.z, 2, _cq);
      if (!this.updateEntering(dt)) F.move(dt, In.mx, In.my, In.run, Cam.footYaw + Cam.orbit, _cq, [v, ...Traffic.cars.filter(c => Math.abs(c.pos.x - F.pos.x) < 8 && Math.abs(c.pos.z - F.pos.z) < 8)]);
      const gh = World.heightAt(F.pos.x, F.pos.z);
      F.pos.y = lerp(F.pos.y, gh, damp(18, dt));
      F.model.position.copy(F.pos); F.model.rotation.set(0, F.yaw, 0);
      if (F.rag) { F.model.position.set(0, 0, 0); F.model.rotation.set(0, 0, 0); }   // corps au sol : pose en coordonnées du monde
    } else if (this.mode === 'interior') {
      const it = this.interior;
      F.move(dt, In.mx, In.my, In.run, Cam.fpsYaw, it.colliders, null);
      const fl = Interior.floorAt(it, F.pos.x, F.pos.z, F.pos.y);
      F.vy -= GRAV * dt; F.pos.y += F.vy * dt;
      if (F.pos.y <= fl) { F.pos.y = fl > F.pos.y + 0.6 ? F.pos.y : fl; F.vy = 0; if (fl - F.pos.y < 0.6) F.pos.y = fl; }
      if (it.clampFn) it.clampFn(F.pos); else { F.pos.x = clamp(F.pos.x, -it.W / 2 + 0.3, it.W / 2 - 0.3); F.pos.z = clamp(F.pos.z, -it.D / 2 + 0.3, it.D / 2 - 0.3); }
      Interior.updateNPCs(it, dt, F.pos);
      if (it.npcs) for (const n of it.npcs) { if (Math.abs(n.y - F.pos.y) > 1.5 && n.mode !== 'sit') continue; const dx = F.pos.x - n.x, dz = F.pos.z - n.z, d = Math.hypot(dx, dz), r = n.mode === 'sit' ? 0.5 : 0.45; if (d < r && d > 1e-4) { F.pos.x = n.x + dx / d * r; F.pos.z = n.z + dz / d * r; } }
      for (const d of it.doors) {
        const near = Math.hypot(F.pos.x - d.cx, F.pos.z - d.cz) < 1.9 && Math.abs(F.pos.y - d.y) < 1.5;
        d.open = lerp(d.open, near ? 1 : 0, damp(5, dt));
        d.pivot.rotation.y = d.base - d.open * 1.5;
      }
    }
    // armes (après le déplacement : le personnage se tourne vers la cible)
    Weapons.update(dt, this, !!(In.keys.KeyG || In.touch.fire || In.mouseFire || In.padFire) && !Arrest.on, In.edge('swap'), this.mode === 'foot' && !!(In.mouseAim || In.aimTog || In.padAim || In.keys.KeyR));
    if (!HEADLESS && document.pointerLockElement && !Weapons.cur) document.exitPointerLock();
    // monde vivant
    const fp = this.focusPos();
    const craft = (this.mode === 'plane' || this.mode === 'boat') ? Pilot.cur : null;   // v39
    const ppos = craft ? craft.pos : this.mode === 'car' ? v.pos : this.mode === 'foot' ? F.pos : new THREE.Vector3(this.exitDoor.x, 0, this.exitDoor.z);
    const pvel = craft ? craft.vel : this.mode === 'car' ? v.vel : _zeroV;
    const pspeed = craft ? craft.speed : this.mode === 'car' ? v.speed : this.mode === 'foot' ? F.speed : 0;
    const camF = this._camF || (this._camF = new THREE.Vector3()); this.camera.getWorldDirection(camF);
    const bodies = this._bodies || (this._bodies = []); bodies.length = 0;
    for (const c of Traffic.cars) bodies.push(c); for (const u of Police.units) bodies.push(u.veh);
    if (this.mode === 'car') bodies.push(v); else { const fb = this._footBody || (this._footBody = { pos: F.pos, vel: new THREE.Vector3(), yaw: 0, len: 0.6, W: 0.6, isFoot: true }); fb.yaw = F.yaw; bodies.push(v, fb); }
    for (const p of Peds.list) if (p.pos.y < 0.05 && p.state !== 'sit') bodies.push({ pos: p.pos, vel: _zeroV, yaw: p.yaw, len: 0.5, W: 0.5, isFoot: true });   // v44 : tout passant sur la chaussée (traversée, fuite, chute)
    Traffic.update(dt, { px: fp.x, pz: fp.z, bodies, camFwd: camF, R: Math.random });
    TrafficPool.update(Traffic.cars, this.camera, CarPool.night);
    // dangers pour les piétons : seulement les véhicules proches (les piétons n'existent qu'à moins de 165 m)
    const dangers = this._dangers || (this._dangers = []); dangers.length = 0; dangers.push(v); for (const u of Police.units) dangers.push(u.veh);
    for (const c of Traffic.cars) { const dx = c.pos.x - fp.x, dz = c.pos.z - fp.z; if (dx * dx + dz * dz < 185 * 185 && (c.mode === 'dyn' || c.speed > 3 || dx * dx + dz * dz < 130 * 130)) dangers.push(c); }   // v44 : voitures lentes ou arrêtées aussi (les passants ne les traversent plus)
    const plPos = this.mode === 'car' ? v.pos : this.mode === 'foot' ? F.pos : craft ? craft.pos : null;
    Peds.update(dt, { px: fp.x, pz: fp.z, dangers, R: Math.random, camFwd: camF, camPos: this.camera.position, player: this.mode === 'interior' ? null : plPos, playerCar: this.mode === 'car' ? v : null, horn: this.mode === 'car' && !!(Input._hornK || Input.touch.horn || Input.padPrev.horn),
      onPedHit: (p, d) => { if (d === v) { Wanted._victim = p; Wanted.report('pedHit', undefined, v.pos); Wanted._victim = null; Sfx.crash(0.25); } } });
    Minds.update(dt, this);   // v42 : réactions des passants, bulles
    Riders.update(dt, this);   // v44 : occupants des voitures
    const visible = (p) => { const dx = p.x - this.camera.position.x, dz = p.z - this.camera.position.z, dd = Math.hypot(dx, dz); if (dd > 450) return false; if ((dx * camF.x + dz * camF.z) / (dd || 1) < 0.35) return false; return !Collide.blocked(this.camera.position.x, this.camera.position.z, p.x, p.z, 4); };
    const pctx = { ppos, pvel, pspeed, px: fp.x, pz: fp.z, visible, onFoot: this.mode !== 'car', hidden: this.mode === 'interior' || !!craft, cover: this.inCover(fp), obstacles: (() => { const o = this._obs || (this._obs = []); o.length = 0; for (const b of bodies) if (b !== v && !b.isFoot) o.push(b); return o; })() };
    if (this.mode === 'interior') { pctx.ppos = ppos; }
    Police.update(dt, pctx); CopFire.update(dt, this);   // v25 : la police ouvre le feu à 3 étoiles
    Officers.update(dt, Object.assign(pctx, { game: this }));
    Wanted.update(dt, pctx);
    if (this.mode === 'interior') Wanted.seenNow = false;
    if (Wanted.busted) { Wanted.busted = false; this.bustShow = 3.5; Wanted.clear(); UIHooks.busted(); Career.busted(); if (Missions.active) Missions.fail(this, 'Interpellé par la police'); }
    // monde
    Route.update(dt, this.scene);
    Missions.update(dt, this); Heists.update(dt, this); Home.update(dt, this); Career.update(dt, this); Property.update(dt, this); Hostiles.update(dt, this); Arsenal.update(dt, this); Range.update(dt, this); Online.update(dt, this); if (typeof Party !== 'undefined') Party.update(dt); Monuments.update(); Districts.update(dt, this); if (typeof Growth !== 'undefined') Growth.update(dt, this);
    Ballistics.update(dt); Crash.update(dt, this); ScenicMesh.update(dt, this); ShopWin.update(dt, this); KitBld.update(dt, this); this.dtLast = dt;   // v24 : dégâts de carrosserie
    // anticipation : on charge en avance dans la direction du déplacement (jusqu'à 2,5 s de trajet, 160 m)
    { const vv = craft ? craft.vel : this.mode === 'car' ? v.vel : null; let ax = 0, az = 0; if (vv) { ax = vv.x * 2.5; az = vv.z * 2.5; const l = Math.hypot(ax, az); if (l > 160) { ax *= 160 / l; az *= 160 / l; } }
      Streamer.update(fp.x + ax, fp.z + az, this.started ? (this.q.stream || 4) : 30); }
    FarTerrain.update(fp.x, fp.z); if (!FarTerrain.job) Horizon.update(fp.x, fp.z);
    this.updateEnv(dt);
    HubB.update(dt); AirSea.update(dt, this); Pilot.update(dt, this); HubFar.update(this.camera.position);
    this.updateProps(dt); Fountains.update(dt); Marks.update(dt);
    // débris
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i]; d.t += dt;
      const a = Math.min(1.45, d.t * d.t * 2.2);
      d.g.quaternion.setFromAxisAngle(d.axis, a);
      if (d.t > d.life || d.g.position.distanceTo(fp) > 400) { this.scene.remove(d.g); this.debris.splice(i, 1); }
    }
    CarPool.update(dt, this.camera, Streamer.chunks, CarPool.night);
    ContactShadow.update(this);   // v31 : ombres de contact sous les voitures
    // détails des secteurs : façades en relief, balcons (dans un rayon autour du centre du secteur) ; petit mobilier instancié (bornes, poubelles…) à plus courte distance (v21)
    const cpx = this.camera.position.x, cpz = this.camera.position.z, dR2 = Streamer.detailR * Streamer.detailR, pR = Streamer.propR;
    for (const [, ch] of Streamer.chunks) { if (ch.propCull && ch.propCull.length) { const x0 = ch.cx * CHUNK, z0 = ch.cz * CHUNK, ex = Math.max(0, x0 - cpx, cpx - x0 - CHUNK), ez = Math.max(0, z0 - cpz, cpz - z0 - CHUNK), on = ex * ex + ez * ez < pR * pR; if (ch.propOn !== on) { ch.propOn = on; for (const m of ch.propCull) m.visible = on; } }
      if (!ch.detail) continue;
      const dx = ch.cx * CHUNK + CHUNK / 2 - cpx, dz = ch.cz * CHUNK + CHUNK / 2 - cpz; const d2 = dx * dx + dz * dz, vis = d2 < dR2; for (const m of ch.detail) m.visible = vis && (!m.userData.propC || ch.propOn !== false); if (ch.balc) { const nr = d2 < 175 * 175 && this.qKey !== "low" && this.qKey !== "med"; ch.balc[0].visible = vis && nr; ch.balc[1].visible = vis && !nr; } }
    // marqueurs de porte
    // portes : losange visible à moins de 70 m, vantaux à moins de 140 m (beaucoup plus de portes depuis la v17)
    { const cx = this.camera.position.x, cz = this.camera.position.z;
      for (const [, ch] of Streamer.chunks) for (const d of ch.doors) { const d2 = (d.x - cx) * (d.x - cx) + (d.z - cz) * (d.z - cz);
        if (d.grp) d.grp.visible = d2 < 140 * 140;
        if (d.dia) { const v = d2 < 70 * 70 && !(d.b.club && !Clubs.isOpen()); d.dia.visible = v; if (v) { d.dia.rotation.y = Env.time * 1.8; d.dia.position.y = d.y + 1.5 + Math.sin(Env.time * 2.4) * 0.12; } } } }
    this.animateDoors(dt);
    this.renderPlayer(dt);
    Police.render();
    Cam.update(dt, this);
    Flora.update(dt, this.camera, Streamer.chunks);
    GrassField.update(dt, this.camera);   // v29 : herbe en relief
    Foliage.update(dt, this.camera);   // v30 : touffes de feuilles proches seulement
    Ambient.update(dt, this.camera, this);
    Pigeons.update(dt, this); Beach.update(dt, this); Clubs.update(dt, this);
    this.updateScreen(dt);
  },
  recover() {
    const v = this.player;
    if (this.mode === 'car' && v.health <= 0) {   // v24 : moteur en panne → la dépanneuse le relance de justesse (la carrosserie reste abîmée)
      const fee = 150; if (typeof Career !== 'undefined' && Career.spend) Career.spend(fee, 'Dépannage');
      v.health = 22; UIHooks.toast('Dépanneuse : moteur relancé de justesse (' + fee + ' €). Passe au garage.');
    }
    for (let r = 20; r < 600; r += 20) for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4, x = v.pos.x + Math.sin(a) * r, z = v.pos.z + Math.cos(a) * r;
      const sn = Traffic.snapRoad(x, z); if (!sn) continue;
      const p = sn.axis === 0 ? { x: sn.line * B - 2.3, z: sn.s } : { x: sn.s, z: sn.line * B + 2.3 };
      if (World.roadHeight(p.x, p.z) > WATER + 1 || World.urb(p.x, p.z) <= S_EDGE) { v.setPose(p.x, p.z, laneYaw(sn.axis, 1)); UIHooks.toast('Véhicule récupéré sur la route'); return; }
    }
    this.resetCar();
  },
  renderPlayer(dt) {
    const v = this.player, c = this.car;
    if (c.mm) return PlayerCars.render(this, dt);
    c.root.position.set(v.pos.x, v.pos.y, v.pos.z);
    c.root.rotation.set(0, v.yaw, 0);
    c.body.position.y = v.bounce;
    c.body.rotation.set(-v.pitch, 0, v.roll, 'YXZ');
    for (const w of c.wheels) { w.pivot.rotation.y = w.front ? v.delta : 0; w.spin.rotation.x = v.wheelRot; }
    c.steering.rotation.z = v.delta * 7;
    c.root.updateMatrixWorld(true);
  },
  updateScreen(dt) {
    this.scrT -= dt; if (this.scrT > 0 || !this.car.screen) return; this.scrT = 0.1;
    const cv = this.car.screen, g = cv.getContext('2d'), v = this.player;
    g.fillStyle = '#05070a'; g.fillRect(0, 0, 256, 96);
    const r = clamp((v.rpm - 800) / (v.redline - 800), 0, 1);
    for (let i = 0; i < 24; i++) { g.fillStyle = i / 24 < r ? (i > 19 ? '#ff3b2f' : '#ffb020') : '#1c2026'; g.beginPath(); const x = 18 + i * 9.5; g.moveTo(x, 18); g.lineTo(x + 7, 18); g.lineTo(x + 5, 28); g.lineTo(x - 2, 28); g.fill(); }
    g.fillStyle = '#f2f0ea'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.fillText(Math.round(v.speed * 3.6), 128, 72);
    g.font = 'bold 22px sans-serif'; g.fillStyle = '#ffb020'; g.fillText(v.reverse ? 'R' : v.gear, 222, 72);
    g.fillStyle = '#7d8590'; g.font = '12px sans-serif'; g.fillText('km/h', 128, 88);
    this.car.screenTex.needsUpdate = true;
  },
  render() {
    const r = this.renderer;
    if (typeof Showroom !== 'undefined' && Showroom.on) { Showroom.render(r); return; }   // v54 : showroom de la concession
    if (typeof Cine !== 'undefined' && Cine.on) { if (this.mode === 'interior') Cine.stop(); else Cine.apply(this.camera); }   // v57 : cinématiques
    if (this.mode !== 'interior') ShopWin.renderPortals(r, this);   // v19 : intérieurs vus à travers les vitrines
    if (!HEADLESS && document.pointerLockElement && (this.paused || BigMap.open || Shop.isOpen || Places.dealerOpen || Talk.open)) document.exitPointerLock();   // menus : la souris est rendue
    if (this.mode === 'interior') { r.shadowMap.needsUpdate = true; this.interior.hemi.intensity = (0.26 + (1 - Env.night) * 0.28) * (this.interior.hemiK || 1); PostFX.render(r, this.interior.scene, this.camera); }
    else {
      // v30 : ombres recalculées une image sur deux à faible vitesse (à pied, en ville au pas) ; à chaque image dès qu'on roule vite
      if (r.shadowMap.enabled) { r.shadowMap.autoUpdate = false; const sp = this.mode === 'car' ? this.player.speed : (Foot.speed || 0); if ((this._shN = (this._shN || 0) + 1) % 2 === 0 || sp > 12) r.shadowMap.needsUpdate = true; }
      this.sky.position.copy(this.camera.position); PostFX.render(r, this.scene, this.camera);
    }   // ciel centré sur la caméra (sinon coupé à plus de 9 km du centre)
  },
};
const _m4b = new THREE.Matrix4(), _zeroV = new THREE.Vector3();
function fmtTime(t) { const h = Math.floor(t), m = Math.floor((t - h) * 60); return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; }

/* ------------------------- caméra ------------------------- */
const Cam = {
  mode: 0, yaw: 0, orbit: 0, orbitP: 0, idleT: 9, shakeA: 0, footYaw: 0, footPitch: 0.25, fpsYaw: 0, fpsPitch: 0,
  _p: new THREE.Vector3(), _d: new THREE.Vector3(), _t: new THREE.Vector3(), _q: new THREE.Quaternion(), _q2: new THREE.Quaternion(), _first: true,
  shake(a) { this.shakeA = Math.max(this.shakeA, a * 0.06); },
  look(dx, dy) {
    { const S = Settings.c; if (S) { dx *= S.sens; dy *= S.sens * (S.invertY ? -1 : 1); } }   // v47 : sensibilité, axe inversé
    if (Game.mode === 'interior') { this.fpsYaw -= dx * 0.0042; this.fpsPitch = clamp(this.fpsPitch - dy * 0.0035, -1.2, 1.2); return; }
    if (Game.mode === 'foot') { const s = 1 - ((Weapons.cur && WEAPONS[Weapons.cur].zoom) ? 0.8 : 0.45) * (Weapons.aimK || 0); this.footYaw -= dx * 0.005 * s; this.footPitch = clamp(this.footPitch + dy * 0.003 * s, Weapons.cur ? -0.55 : -0.2, 1.1); return; }
    this.orbit -= dx * 0.005; this.orbitP = clamp(this.orbitP + dy * 0.003, -0.15, 0.8); this.idleT = 0;
  },
  update(dt, G) {
    const cam = G.camera, v = G.player;
    if ((G.mode === 'plane' || G.mode === 'boat') && Pilot.cur) { Pilot.camera(cam, dt); return; }   // v39
    this.idleT += dt;
    if (Input.lookActive) this.idleT = 0;
    if (this.idleT > 1.6 && !(G.mode === 'car' && Weapons.cur)) { this.orbit *= Math.exp(-dt * 3); this.orbitP *= Math.exp(-dt * 3); }   // v33 : arme sortie au volant : la caméra reste où tu vises
    if (G.mode === 'interior') {
      cam.position.set(Foot.pos.x, Foot.pos.y + 1.62, Foot.pos.z);
      cam.rotation.set(this.fpsPitch, this.fpsYaw + Math.PI, 0, 'YXZ');
      return;
    }
    let pivot, dist, hgt, lookFwd = 0;
    let aimLook = null;
    if (G.mode === 'foot') {
      pivot = this._t.set(Foot.pos.x, Foot.pos.y + 1.5, Foot.pos.z);
      const y = this.footYaw + (Weapons.armK > 0.01 ? (this.orbit || 0) : 0);
      dist = 4.2; hgt = 0.6 + this.footPitch * 3;
      this._d.set(-Math.sin(y) * dist * Math.cos(this.footPitch * 0.8), hgt, -Math.cos(y) * dist * Math.cos(this.footPitch * 0.8));
      // v19 : arme sortie → caméra à l'épaule droite, le centre de l'écran (viseur) regarde loin devant ; visée → plus près, zoom
      const wk = Weapons.armK || 0, ak = Weapons.aimK || 0;
      if (wk > 0.01) {
        const p = (this.footPitch * 3 + 0.5) / 4.2 - 0.265, cp = Math.cos(p), fx = Math.sin(y) * cp, fy = -Math.sin(p), fz = Math.cos(y) * cp;
        const dd = lerp(3.1, 1.9, ak), off = 0.55 + 0.2 * ak, rx = -Math.cos(y), rz = Math.sin(y);
        const ax = -fx * dd + rx * off, ay = -fy * dd + 0.12, az = -fz * dd + rz * off;
        this._d.set(lerp(this._d.x, ax, wk), lerp(this._d.y, ay, wk), lerp(this._d.z, az, wk));
        aimLook = { x: pivot.x + fx * 18, y: pivot.y + 0.12 + fy * 18, z: pivot.z + fz * 18, k: wk };   // l'axe du viseur croise la ligne de visée du personnage à ~18 m
      }
    } else if (this.mode >= 2) {
      const local = G.car.mm ? this._p.copy(G.car.camHood) : this.mode === 2 ? this._p.set(0, 1.07, 0.55) : this._p.set(0.38, 1.02, -0.3);
      local.applyMatrix4(G.car.body.matrixWorld);
      cam.position.copy(local);
      G.car.body.getWorldQuaternion(this._q);
      this._q2.setFromEuler(new THREE.Euler(this.mode === 2 ? -0.04 : -0.07, Math.PI + this.orbit * 0.8, 0, 'YXZ'));
      cam.quaternion.copy(this._q).multiply(this._q2);
      if (cam.near !== 0.05) { cam.near = 0.05; cam.updateProjectionMatrix(); }
      this.applyShake(cam, dt);
      this.setFov(cam, 70 + Math.min(12, v.speed * 0.12), dt);
      return;
    } else {
      let ty = v.yaw;
      if (v.speed > 3 && v.vLong > 0) ty = lerpAngle(v.yaw, Math.atan2(v.vel.x, v.vel.z), 0.4);
      this.yaw = lerpAngle(this.yaw, ty, damp(4.2, dt));
      const y = this.yaw + this.orbit;
      dist = this.mode === 0 ? 7.4 : 5.2; hgt = (this.mode === 0 ? 1.15 : 0.6) + this.orbitP * 4;
      pivot = this._t.set(v.pos.x, v.pos.y + 1.3, v.pos.z);
      this._d.set(-Math.sin(y) * dist, hgt, -Math.cos(y) * dist);
      lookFwd = 2.2;
    }
    if (cam.near !== 0.3) { cam.near = 0.3; cam.updateProjectionMatrix(); }
    // collision caméra
    const len = this._d.length(), dn = this._d.clone().normalize();
    const t = Collide.ray(pivot, dn, len);
    let d = Math.max(1.2, len * t - 0.35);
    const want = this._p.copy(pivot).addScaledVector(dn, d);
    const gh = World.heightAt(want.x, want.z) + 0.45;
    if (want.y < gh) want.y = gh;
    const f = fwdOf(G.mode === 'foot' ? Foot.yaw : v.yaw);
    const lk = this._lk || (this._lk = new THREE.Vector3()), lt = this._lt || (this._lt = new THREE.Vector3());
    lt.set(pivot.x + f.x * lookFwd, pivot.y - (G.mode === 'foot' ? 0.1 : 0.2), pivot.z + f.z * lookFwd);
    if (aimLook) lt.set(lerp(lt.x, aimLook.x, aimLook.k), lerp(lt.y, aimLook.y, aimLook.k), lerp(lt.z, aimLook.z, aimLook.k));
    if (this._first) { cam.position.copy(want); lk.copy(lt); this._first = false; }
    // rapprochement très rapide mais continu derrière un obstacle (plus de saut d'image), suivi amorti sinon
    const pull = t < 0.999 ? damp(28, dt) : damp(14, dt);
    cam.position.lerp(want, pull);
    const gh2 = World.heightAt(cam.position.x, cam.position.z) + 0.4; if (cam.position.y < gh2) cam.position.y = gh2;
    { const tq = Scenic.tunnelAt(cam.position.x, cam.position.z); if (tq) cam.position.y = clamp(cam.position.y, tq.e + 0.6, tq.e + 5.8); }   // v28 : dans le tunnel, la caméra reste sous la voûte
    // point visé amorti : les petites oscillations de la voiture ne font plus trembler l'image
    if (aimLook && aimLook.k > 0.98) lk.copy(lt); else lk.lerp(lt, damp(16, dt));   // en visée : pas de retard, le viseur reste exact
    cam.lookAt(lk);
    this.applyShake(cam, dt);
    this.setFov(cam, G.mode === 'foot' ? lerp(62, (Weapons.cur && WEAPONS[Weapons.cur].zoom) || 47, Weapons.aimK || 0) : 60 + Math.min(18, v.speed * 0.22), dt);   // v25 : lunette du fusil de précision
  },
  applyShake(cam, dt) {
    if (this.shakeA > 0.001) { cam.position.x += (Math.random() - 0.5) * this.shakeA; cam.position.y += (Math.random() - 0.5) * this.shakeA; cam.position.z += (Math.random() - 0.5) * this.shakeA; }
    this.shakeA *= Math.exp(-dt * 7);
  },
  setFov(cam, f, dt) { const nf = lerp(cam.fov, f, damp(3, dt)); if (Math.abs(nf - cam.fov) > 0.01) { cam.fov = nf; cam.updateProjectionMatrix(); } },
};

/* ------------------------- entrées ------------------------- */
const Input = {
  keys: {}, edges: {}, pending: {}, steer: 0, thr: 0, brk: 0, hb: false, run: false, mx: 0, my: 0, revReq: null, lookActive: false,
  touch: { wheel: 0, held: false, gas: 0, brake: 0, gasOn: false, brakeOn: false, hb: false, horn: false, joyX: 0, joyY: 0, run: false },
  kSteer: 0, padPrev: {},
  press(name) { this.pending[name] = true; },
  edge(name) { const e = this.edges[name]; this.edges[name] = false; return e; },
  poll(dt) {
    for (const k in this.pending) { this.edges[k] = true; } this.pending = {};
    const K = this.keys, T = this.touch;
    const kl = K.KeyA || K.ArrowLeft, kr = K.KeyD || K.ArrowRight, ku = K.KeyW || K.ArrowUp, kd = K.KeyS || K.ArrowDown;
    const kt = (kr ? 1 : 0) - (kl ? 1 : 0);
    const rate = kt === 0 ? 7 : (Math.sign(kt) !== Math.sign(this.kSteer) && this.kSteer !== 0 ? 12 : 6.5);
    this.kSteer += clamp(kt - this.kSteer, -rate * dt, rate * dt);
    // volant tactile : retour au centre
    if (!T.held) T.wheel *= Math.exp(-dt * 6);
    T.gas = lerp(T.gas, T.gasOn ? 1 : 0, damp(T.gasOn ? 10 : 18, dt));
    T.brake = lerp(T.brake, T.brakeOn ? 1 : 0, damp(T.brakeOn ? 12 : 18, dt));
    let steer = this.kSteer, thr = ku ? 1 : 0, brk = kd ? 1 : 0, hb = !!K.Space;
    const tw = T.wheel / WHEEL_MAX;
    if (Math.abs(tw) > Math.abs(steer)) steer = Math.sign(tw) * Math.pow(Math.abs(tw), 0.65);   // v23 : courbe encore plus sensible autour du centre
    thr = Math.max(thr, T.gas); brk = Math.max(brk, T.brake); hb = hb || T.hb;
    let mx = (kr ? 1 : 0) - (kl ? 1 : 0), my = (ku ? 1 : 0) - (kd ? 1 : 0);
    if (Math.abs(T.joyX) + Math.abs(T.joyY) > 0.05) { mx = T.joyX; my = T.joyY; }
    let run = !!(K.ShiftLeft || K.ShiftRight) || T.run;
    // manette
    let pads = []; try { if (this.padOk !== false && typeof navigator !== 'undefined' && navigator.getGamepads) pads = navigator.getGamepads() || []; } catch (e) { this.padOk = false; }   // v27 : manette interdite dans la page Claude (cadre isolé) → plus d'erreur à chaque image
    const gp = pads && pads[0];
    if (gp) {
      const dz = (v) => Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86;
      const ax = dz(gp.axes[0] || 0);
      if (Math.abs(ax) > Math.abs(steer)) steer = ax;
      const b = (i) => gp.buttons[i] ? gp.buttons[i].value || (gp.buttons[i].pressed ? 1 : 0) : 0;
      thr = Math.max(thr, b(7)); brk = Math.max(brk, b(6)); hb = hb || b(0) > 0.5;
      this.padAim = Game.mode === 'foot' && b(6) > 0.4; this.padFire = Game.mode === 'foot' && b(7) > 0.5 && !!Weapons.cur;
      if (Math.abs(ax) > 0 || Math.abs(dz(gp.axes[1] || 0)) > 0) { mx = ax; my = -dz(gp.axes[1] || 0); }
      run = run || b(10) > 0.5 || b(5) > 0.5;
      const lx = dz(gp.axes[2] || 0), ly = dz(gp.axes[3] || 0);
      if (lx || ly) { Cam.look(lx * 900 * dt, ly * 600 * dt); this.lookActive = true; }
      const ed = (i, n) => { const p = b(i) > 0.5; if (p && !this.padPrev[i]) this.edges[n] = true; this.padPrev[i] = p; };
      ed(3, 'cam'); ed(1, 'exit'); ed(2, 'act'); ed(9, 'menu'); ed(8, 'map');
      if (b(4) > 0.5) Sfx.horn(true); else if (this.padPrev.horn) Sfx.horn(false); this.padPrev.horn = b(4) > 0.5;
    }
    this.steer = clamp(steer, -1, 1); this.thr = thr; this.brk = brk; this.hb = hb; this.mx = mx; this.my = my; this.run = run;
    if (T.horn || K.KeyH) { Sfx.horn(true); this._hornK = true; } else if (this._hornK) { Sfx.horn(false); this._hornK = false; }
  },
};
const WHEEL_MAX = 85 * Math.PI / 180;   // v23 : braquage complet avec moins d'un quart de tour (120° en v20, 240° avant)

/* ------------------------- audio ------------------------- */
const Sfx = {
  ctx: null, on: false,
  init() {
    if (this.ctx || HEADLESS) return;
    try {
      const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = C.createGain(); this.master.gain.value = 0.7; this.master.connect(C.destination);
      // v47 : canaux réglables (Paramètres > Son)
      this.ambG = C.createGain(); this.ambG.connect(this.master); this.musicG = C.createGain(); this.musicG.connect(this.master);
      const nb = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = nb;
      const noise = (type, f, q) => { const s = C.createBufferSource(); s.buffer = nb; s.loop = true; const fl = C.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 1; const g = C.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.ambG); s.start(); return { s, fl, g }; };
      this.eF = C.createBiquadFilter(); this.eF.type = 'lowpass'; this.eF.Q.value = 3;
      this.eG = C.createGain(); this.eG.gain.value = 0;
      this.o1 = C.createOscillator(); this.o1.type = 'sawtooth';
      this.o2 = C.createOscillator(); this.o2.type = 'square';
      this.o3 = C.createOscillator(); this.o3.type = 'sawtooth';
      const g2 = C.createGain(); g2.gain.value = 0.5; const g3 = C.createGain(); g3.gain.value = 0.35;
      this.o1.connect(this.eF); this.o2.connect(g2); g2.connect(this.eF); this.o3.connect(g3); g3.connect(this.eF);
      this.eF.connect(this.eG); this.eG.connect(this.master);
      this.o1.start(); this.o2.start(); this.o3.start();
      this.scr = noise('bandpass', 1800, 4); this.wind = noise('lowpass', 500, 0.7); this.rainN = noise('highpass', 2500, 0.5);
      // hélicoptère : battement du rotor (bruit filtré modulé) + sifflement de turbine
      this.heliG = C.createGain(); this.heliG.gain.value = 0; this.heliG.connect(this.ambG);
      { const src = C.createBufferSource(); src.buffer = nb; src.loop = true; const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220; lp.Q.value = 2;
        const thump = C.createGain(); thump.gain.value = 0.55; const lfo = C.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 21; const lg = C.createGain(); lg.gain.value = 0.55;
        lfo.connect(lg); lg.connect(thump.gain); src.connect(lp); lp.connect(thump); thump.connect(this.heliG); src.start(); lfo.start();
        const tb = C.createOscillator(); tb.type = 'sawtooth'; tb.frequency.value = 1350; const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 8; const tg = C.createGain(); tg.gain.value = 0.03; tb.connect(bp); bp.connect(tg); tg.connect(this.heliG); tb.start(); }
      this.sir = C.createOscillator(); this.sir.type = 'triangle'; this.sirG = C.createGain(); this.sirG.gain.value = 0; this.sir.connect(this.sirG); this.sirG.connect(this.ambG); this.sir.start();
      this.hornG = C.createGain(); this.hornG.gain.value = 0; this.hornG.connect(this.master);
      for (const f of [392, 494]) { const o = C.createOscillator(); o.type = 'square'; o.frequency.value = f; const fl = C.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 1400; o.connect(fl); fl.connect(this.hornG); o.start(); }
      // v32 : crissement tonal des pneus (sifflement qui vibre), en plus du souffle
      this.sqG = C.createGain(); this.sqG.gain.value = 0; this.sq = C.createOscillator(); this.sq.type = 'sawtooth'; this.sq.frequency.value = 1050;
      { const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1150; bp.Q.value = 5; const vib = C.createOscillator(); vib.frequency.value = 9; const vg = C.createGain(); vg.gain.value = 35; vib.connect(vg); vg.connect(this.sq.frequency); this.sq.connect(bp); bp.connect(this.sqG); this.sqG.connect(this.master); this.sq.start(); vib.start(); }
      this.on = true;
      // v32 : moteurs synthétisés par modèle (07o_engine.js) : l'ancien moteur unique est coupé
      if (typeof EngineAudio !== 'undefined') { EngineAudio.init(this); if (EngineAudio.on) { for (const o of [this.o1, this.o2, this.o3]) o.stop(); this.eG.disconnect(); } }
      if (typeof Settings !== 'undefined') Settings.applySound();
    } catch (e) { this.on = false; }
  },
  horn(p) { if (this.on) this.hornG.gain.setTargetAtTime(p ? 0.12 : 0, this.ctx.currentTime, 0.02); },
  /* v44 : klaxon d'une autre voiture (deux notes, atténué avec la distance) ; k = 2 : coups répétés, énervés */
  npcHorn(dist, k = 1) {
    if (!this.on) return;
    const C = this.ctx, vol = 0.09 * Math.min(1, 9 / Math.max(4, dist)), f0 = 380 + Math.random() * 120;
    const one = (t0, dur) => { const g = C.createGain(), lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.02); g.gain.setValueAtTime(vol, t0 + dur - 0.04); g.gain.linearRampToValueAtTime(0, t0 + dur);
      for (const f of [f0, f0 * 1.26]) { const o = C.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(lp); o.start(t0); o.stop(t0 + dur + 0.02); }
      lp.connect(g); g.connect(this.master); };
    const t = C.currentTime + 0.02;
    if (k > 1) { one(t, 0.16); one(t + 0.24, 0.16); one(t + 0.48, 0.5); } else one(t, 0.35 + Math.random() * 0.3);
  },
  /* coup de feu (bruit bref filtré), atténué avec la distance */
  gun(dist) {
    if (!this.on) return;
    const C = this.ctx, s = C.createBufferSource(); s.buffer = this.noiseBuf;
    const f = C.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 300; f.Q.value = 0.7;
    const g = C.createGain(), t = C.currentTime, v = 0.55 / (1 + (dist || 0) / 18);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18 + (dist || 0) * 0.004);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + 0.5);
  },
  crash(intensity) {
    if (!this.on || intensity < 0.05) return;
    const C = this.ctx, s = C.createBufferSource(); s.buffer = this.noiseBuf;
    const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500 + intensity * 1500;
    const g = C.createGain(); const t = C.currentTime;
    g.gain.setValueAtTime(Math.min(0.9, 0.2 + intensity * 0.8), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25 + intensity * 0.5);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + 1);
  },
  /* v19 : pneu qui éclate (souffle grave), verre (cliquetis aigus), petit choc de balle (métal, pierre, vitre) */
  burst(f0, f1, q, vol, dur, type = 'bandpass') {
    if (!this.on) return;
    const C = this.ctx, s = C.createBufferSource(); s.buffer = this.noiseBuf; const f = C.createBiquadFilter(); f.type = type; f.Q.value = q;
    const g = C.createGain(), t = C.currentTime; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  pop() { this.burst(900, 200, 0.6, 0.5, 0.12, 'lowpass'); setTimeout(() => this.burst(2400, 900, 0.7, 0.14, 0.9), 60); },
  glass(big) { for (let k = 0; k < (big ? 9 : 4); k++) setTimeout(() => this.burst(3500 + Math.random() * 3000, 2500, 6, (big ? 0.22 : 0.12) * (0.5 + Math.random() * 0.5), 0.12 + Math.random() * 0.25), k * (25 + Math.random() * 40)); if (big) this.burst(1800, 300, 0.8, 0.35, 0.4, 'lowpass'); },
  tick(kind) { this.burst(kind === 1 ? 3800 : kind === 2 ? 5200 : 1400, kind === 1 ? 2600 : 900, kind === 1 ? 9 : 2, 0.09, 0.07); },
  /* petits signaux sonores des missions : 0 point de passage, 1 réussite, 2 niveau, 3 échec, 4 décompte, 5 départ */
  chime(kind) {
    if (!this.on) return;
    const C = this.ctx, t0 = C.currentTime;
    const seq = [[[880, 0, 0.12]], [[523, 0, 0.16], [659, 0.12, 0.16], [784, 0.24, 0.16], [1047, 0.36, 0.35]], [[587, 0, 0.14], [740, 0.1, 0.14], [880, 0.2, 0.14], [1175, 0.3, 0.4]],
      [[392, 0, 0.25], [311, 0.22, 0.45]], [[660, 0, 0.14]], [[1320, 0, 0.4]]][kind] || [];
    for (const [f, d, len] of seq) {
      const o = C.createOscillator(), g = C.createGain(); o.type = kind === 3 ? 'sawtooth' : 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.16, t0 + d + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + len);
      o.connect(g); g.connect(this.master); o.start(t0 + d); o.stop(t0 + d + len + 0.05);
    }
  },
  /* musique de boîte de nuit (composée ici : grosse caisse, charleston, claps, basse, accords) ; étouffée vue de la rue */
  club(level, cut) {
    const C = this.ctx;
    if (!this.clubBus) {
      this.clubBus = C.createGain(); this.clubBus.gain.value = 0; this.clubLP = C.createBiquadFilter(); this.clubLP.type = 'lowpass'; this.clubLP.frequency.value = 400;
      this.clubBus.connect(this.clubLP); this.clubLP.connect(this.musicG || this.master); this.clubNext = 0; this.clubStep = 0;
    }
    const t = C.currentTime;
    this.clubBus.gain.setTargetAtTime(level * 0.55, t, 0.3); this.clubLP.frequency.setTargetAtTime(cut, t, 0.3);
    if (level < 0.01) { this.clubNext = 0; return; }
    const sp = 60 / 124 / 4; if (this.clubNext < t) this.clubNext = t + 0.05;
    const BASS = [[45, 45, 45, 45], [41, 41, 41, 41], [43, 43, 43, 43], [40, 40, 43, 43]], CH = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]];
    const mf = (n) => 440 * Math.pow(2, (n - 69) / 12);
    while (this.clubNext < t + 0.25) {
      const st = this.clubStep, at = this.clubNext, bar = Math.floor(st / 16) % 4, s16 = st % 16;
      if (s16 % 4 === 0) { const o = C.createOscillator(), gg = C.createGain(); o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.13); gg.gain.setValueAtTime(0.9, at); gg.gain.exponentialRampToValueAtTime(0.001, at + 0.3); o.connect(gg); gg.connect(this.clubBus); o.start(at); o.stop(at + 0.32); }
      if (s16 % 4 === 2 || (s16 % 2 === 1 && Math.random() < 0.3)) { const s = C.createBufferSource(); s.buffer = this.noiseBuf; const f = C.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7500; const gg = C.createGain(); gg.gain.setValueAtTime(s16 % 4 === 2 ? 0.22 : 0.08, at); gg.gain.exponentialRampToValueAtTime(0.001, at + 0.05); s.connect(f); f.connect(gg); gg.connect(this.clubBus); s.start(at, Math.random()); s.stop(at + 0.06); }
      if (s16 === 4 || s16 === 12) { const s = C.createBufferSource(); s.buffer = this.noiseBuf; const f = C.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.8; const gg = C.createGain(); gg.gain.setValueAtTime(0.35, at); gg.gain.exponentialRampToValueAtTime(0.001, at + 0.16); s.connect(f); f.connect(gg); gg.connect(this.clubBus); s.start(at, Math.random()); s.stop(at + 0.18); }
      if (s16 % 4 === 2) { const o = C.createOscillator(), f = C.createBiquadFilter(), gg = C.createGain(); o.type = 'sawtooth'; o.frequency.value = mf(BASS[bar][Math.floor(s16 / 4)]); f.type = 'lowpass'; f.frequency.setValueAtTime(900, at); f.frequency.exponentialRampToValueAtTime(160, at + 0.18); gg.gain.setValueAtTime(0.32, at); gg.gain.exponentialRampToValueAtTime(0.001, at + 0.2); o.connect(f); f.connect(gg); gg.connect(this.clubBus); o.start(at); o.stop(at + 0.22); }
      if (s16 === 0 || s16 === 6 || s16 === 10) for (const n of CH[bar]) { const o = C.createOscillator(), gg = C.createGain(); o.type = 'triangle'; o.frequency.value = mf(n); gg.gain.setValueAtTime(0.06, at); gg.gain.exponentialRampToValueAtTime(0.001, at + 0.22); o.connect(gg); gg.connect(this.clubBus); o.start(at); o.stop(at + 0.25); }
      this.clubStep++; this.clubNext += sp;
    }
  },
  update(G) {
    if (!this.on) return;
    { // boîte de nuit : musique pleine à l'intérieur, sourde et lointaine dans la rue
      let lv = 0, cut = 380;
      if (G.mode === 'interior' && G.interior && G.interior.kind === 'club') { lv = 1; cut = 16000; }
      else if (typeof Clubs !== 'undefined' && Clubs.door && G.mode !== 'interior') { const P = G.focusPos(), d = Math.hypot(Clubs.door.x - P.x, Clubs.door.z - P.z); lv = clamp(1 - d / 55, 0, 1) * 0.45; }
      this.club(lv, cut);
    }
    const t = this.ctx.currentTime, v = G.player, inCar = G.mode === 'car';
    const indoor = G.mode === 'interior';
    const f = v.rpm / 60;
    this.o1.frequency.setTargetAtTime(f * 2.5, t, 0.03); this.o2.frequency.setTargetAtTime(f * 1.25, t, 0.03); this.o3.frequency.setTargetAtTime(f * 5.02, t, 0.03);
    this.eF.frequency.setTargetAtTime(300 + v.throttle * 2200 + v.rpm * 0.18, t, 0.05);
    const newEng = typeof EngineAudio !== 'undefined' && EngineAudio.on;
    const eng = indoor || newEng ? 0 : (inCar ? 0.05 + v.throttle * 0.1 : 0.02);
    this.eG.gain.setTargetAtTime(eng, t, 0.05);
    const sl = inCar && v.onGround ? clamp(v.slip, 0, 1) : 0;
    this.scr.g.gain.setTargetAtTime(sl * 0.22, t, 0.05);
    this.sqG.gain.setTargetAtTime(sl > 0.25 && v.speed > 3 ? (sl - 0.25) * 0.09 : 0, t, 0.06); this.sq.frequency.setTargetAtTime(900 + clamp(v.speed, 0, 40) * 9, t, 0.1);
    if (newEng) { const dt = Math.min(0.1, Math.max(0, t - (this._lt || t))); this._lt = t; EngineAudio.update(G, dt); }
    this.wind.g.gain.setTargetAtTime(inCar ? clamp(v.speed / 80, 0, 1) * 0.2 : 0, t, 0.1);
    this.rainN.g.gain.setTargetAtTime(indoor ? G.weather.rain * 0.02 : G.weather.rain * 0.08, t, 0.3);
    let near = 1e9; for (const u of Police.units) near = Math.min(near, u.veh.pos.distanceTo(v.pos));
    const sv = Wanted.stars > 0 && near < 300 ? (1 - near / 300) * 0.07 : 0;
    this.sirG.gain.setTargetAtTime(newEng ? 0 : indoor ? sv * 0.2 : sv, t, 0.1);   // v32 : sirènes placées dans l'espace (07o)
    let hd = 1e9; for (const h of Police.helis) hd = Math.min(hd, h.pos.distanceTo(G.camera.position));
    const hv = hd < 700 ? Math.pow(1 - hd / 700, 1.6) * 0.6 : 0;
    this.heliG.gain.setTargetAtTime(indoor ? hv * 0.25 : hv, t, 0.2);
    this.sir.frequency.setTargetAtTime(700 + Math.sin(Env.time * 3.2) * 260, t, 0.02);
  },
};

/* ------------------------- HUD / mini-carte ------------------------- */
const HUD = {
  el: {}, mapCtx: null, toastT: 0,
  init() {
    const $ = (id) => document.getElementById(id);
    for (const id of ['speed', 'gear', 'rpm', 'stars', 'clock', 'prompt', 'toast', 'busted', 'minimap', 'hp', 'dest']) this.el[id] = $(id);
    const c = this.el.minimap, dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = c.clientWidth * dpr; c.height = c.clientHeight * dpr;
    this.mapCtx = c.getContext('2d'); this.dpr = dpr;
    UIHooks.toast = (m) => this.toast(m);
    UIHooks.busted = () => { this.el.busted.classList.add('show'); setTimeout(() => this.el.busted.classList.remove('show'), 3200); };
    for (let i = 0; i < 5; i++) { const s = document.createElement('span'); s.className = 'star'; s.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.7l7.1-.6z"/></svg>'; this.el.stars.appendChild(s); }
  },
  toast(m) { const t = this.el.toast; if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('show'), 2200); },
  /* écritures DOM uniquement quand la valeur change (sinon recalcul de style/peinture à chaque image) */
  _c: {},
  /* v31 : bandeau GPS (flèche, distance, rue, ensuite, temps et heure d'arrivée) */
  navUpdate(G) {
    const N = Route.nav, el = this.navEl || (this.navEl = { box: document.getElementById('nav'), ic: document.getElementById('nav-ic'), d: document.getElementById('nav-d'), s: document.getElementById('nav-s'), then: document.getElementById('nav-then'), eta: document.getElementById('nav-eta') });
    if (!el.box) return;
    const on = !!N && G.mode !== 'interior' && !BigMap.open;
    this._k(el.box, 'nav', 'show', on); this._k(document.body, 'navb', 'nav', on); this._k(el.box, 'navf', 'flash', !!Route.flash);
    if (!on) return;
    const ARR = { right: '<svg viewBox="0 0 24 24"><path d="M6 21V11a4 4 0 0 1 4-4h6V3l6 6-6 6v-4h-6v10z"/></svg>', left: '<svg viewBox="0 0 24 24"><path d="M18 21V11a4 4 0 0 0-4-4H8V3L2 9l6 6v-4h6v10z"/></svg>',
      straight: '<svg viewBox="0 0 24 24"><path d="M10 22V8H5l7-7 7 7h-5v14z"/></svg>', uturn: '<svg viewBox="0 0 24 24"><path d="M5 22V9a6 6 0 0 1 12 0v4h3l-5 6-5-6h3V9a2 2 0 0 0-4 0v13z"/></svg>',
      arrive: '<svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>' };
    if (this._c.navT !== N.type) { this._c.navT = N.type; el.ic.innerHTML = ARR[N.type] || ARR.straight; }
    const verb = { right: 'Tourne à droite', left: 'Tourne à gauche', straight: 'Continue tout droit', uturn: 'Fais demi-tour', arrive: 'Destination' }[N.type];
    const d = N.type === 'arrive' ? Math.hypot(Route.dest.x - G.focusPos().x, Route.dest.z - G.focusPos().z) : N.dist;
    this._t(el.d, 'navd', (d < 30 && N.type !== 'arrive' ? 'Maintenant' : fmtDist(Math.max(10, d))));
    this._t(el.s, 'navs', verb + (N.street ? ' · ' + N.street : ''));
    const thenTx = N.then ? 'puis ' + { right: 'à droite', left: 'à gauche', straight: 'tout droit', uturn: 'demi-tour', arrive: 'arrivée' }[N.then] : '';
    this._t(el.then, 'navth', thenTx); this._k(el.then, 'navth', 'show', !!thenTx);
    const mins = Math.max(1, Math.round(N.time / 60)), arr = fmtTime(mod(G.tod + N.time * G.timeScale / 3600, 24));
    this._t(el.eta, 'nave', fmtDist(N.len) + ' · ' + mins + ' min\nArrivée ' + arr);
  },
  _t(el, key, val) { if (this._c[key] !== val) { this._c[key] = val; el.textContent = val; } },
  _s(el, key, val) { if (this._c[key] !== val) { this._c[key] = val; el.style.transform = val; } },
  _k(el, key, cls, on) { const kk = key + cls; if (this._c[kk] !== on) { this._c[kk] = on; el.classList.toggle(cls, on); } },
  update(G) {
    const v = G.player, E = this.el;
    const craft = (G.mode === 'plane' || G.mode === 'boat') ? Pilot.cur : null;
    this._t(E.speed, 'sp', String(Math.round(Settings.speed(craft ? Math.abs(craft.speed) : v.speed))));
    this._t(E.gear, 'g', craft ? (G.mode === 'plane' ? '\u2708' : '\u2693') : String(G.mode !== 'car' ? '—' : v.reverse ? 'R' : (v.speed < 0.5 && v.throttle < 0.05 ? 'N' : v.gear)));
    { const fl = this.flEl || (this.flEl = document.getElementById('flight')); if (fl) { this._k(fl, 'fl', 'show', !!craft); if (craft) Pilot.hud(G, fl); } }
    this._s(E.rpm, 'rpm', 'scaleX(' + clamp((v.rpm - 800) / (v.redline - 800), 0, 1).toFixed(2) + ')');
    this._k(E.rpm, 'rpmc', 'red', v.rpm > v.upRpm);
    const stars = E.stars.children;
    const flash = Wanted.stars > 0 && !Wanted.seenNow && Wanted.lostT > 0.6;
    for (let i = 0; i < 5; i++) { this._k(stars[i], 'st' + i, 'on', i < Wanted.stars); this._k(stars[i], 'st' + i, 'flash', flash && i < Wanted.stars); }
    this._k(E.stars, 'stars', 'active', Wanted.stars > 0);
    this._t(E.clock, 'clk', fmtTime(G.tod) + '  ·  ' + { clair: 'Dégagé', nuageux: 'Nuageux', pluie: 'Pluie' }[G.weather.state]);
    this._s(E.hp, 'hp', 'scaleX(' + (v.health / 100).toFixed(2) + ')');
    // invite contextuelle (recalculée 6 fois par seconde)
    this.prT = (this.prT || 0) + 1;
    if (this.prT % 10 === 0 || this._c.mode !== G.mode) {
      let pr = '';
      const touch = IS_TOUCH;
      const ms = Missions.nearSite(G), pd = G.mode === 'foot' ? Property.doorNear(G) : null;
      const rl = Online.rideLabel(G);
      if (rl) pr = (touch ? '' : 'E — ') + rl;
      else if (Heists.near(G) && (G.mode === 'car' || !PlayerCars.nearest(G))) pr = (touch ? '' : 'E — ') + Heists.label(G);
      else if (ms && (G.mode === 'car' || !PlayerCars.nearest(G))) pr = (touch || G.mode !== 'car' || v.speed > 6 ? '' : 'E — ') + Missions.label(G, ms);
      else if (pd && !PlayerCars.nearest(G)) pr = (touch ? '' : 'E — ') + Property.label(pd);
      else if (G.mode === 'foot' && Pilot.nearest(G)) pr = (touch ? '' : 'E — ') + Pilot.label(Pilot.nearest(G));
      else if ((G.mode === 'plane' || G.mode === 'boat') && Pilot.cur) pr = Pilot.canExit(Pilot.cur) ? (touch ? 'Sortir' : 'E — Descendre') : '';
      else if (G.mode === 'foot') {
        const nc = PlayerCars.nearest(G), pl = Places.near(G);
        if (nc) pr = (touch ? '' : (nc.kind === 'own' ? 'E — ' : 'F — ')) + PlayerCars.label(nc);
        else if (pl) pr = (touch || pl.t === 'garage' ? '' : 'E — ') + Places.label(G, pl);
        else { let best = null, bd = 9; Streamer.forDoors(Foot.pos.x, Foot.pos.z, 3, d => { const dd = Math.hypot(d.x - Foot.pos.x, d.z - Foot.pos.z); if (dd < bd && dd < 2.6) { bd = dd; best = d; } }); if (best) pr = best.b.club && !Clubs.isOpen() ? 'Boîte de nuit fermée — ouvre à 22 h' : (touch ? '' : 'E — ') + 'Entrer : ' + kindName(best.b.acc.kind); }
      } else if (G.mode === 'interior') {
        const it = G.interior; if (Math.hypot(Foot.pos.x - it.exit.x, Foot.pos.z - it.exit.z) < 1.6 && Foot.pos.y < 0.5) pr = touch ? 'Sortir' : 'E — Sortir';
        else if (Home.bedNear(G)) pr = (touch ? '' : 'E — ') + 'Dormir (sauvegarde)';
        else if (Range.on) pr = Range.label();
        else if (it.shopAt && Math.hypot(Foot.pos.x - it.shopAt.x, Foot.pos.z - it.shopAt.z) < 1.5) pr = (touch ? '' : 'E — ') + 'Comptoir : armes, munitions, équipement';
        else if (Life.near(G)) pr = (touch ? '' : 'E — ') + Life.label(G);
        else if (it.clothesAt && Math.hypot(Foot.pos.x - it.clothesAt.x, Foot.pos.z - it.clothesAt.z) < 1.7) pr = (touch ? '' : 'E — ') + 'Caisse : vêtements et accessoires';
        else if (Furni.canFurnish(G) && !Furni.open) pr = touch ? '' : 'K — Aménager ton logement';
        else if (it.booths && it.booths.some(b => Math.hypot(Foot.pos.x - b.x, Foot.pos.z - b.z) < 1.5)) pr = (touch ? '' : 'E — ') + 'Stand de tir : une série de 30 s, ou essayer une arme';
      } else if (Places.near(G)) {
        const pl = Places.near(G); pr = (touch ? '' : (pl.t === 'garage' && v.speed > 2 ? '' : 'E — ')) + Places.label(G, pl);
      } else if (v.speed < 4) {
        let near = false; Streamer.forDoors(v.pos.x, v.pos.z, 10, d => { if (Math.hypot(d.x - v.pos.x, d.z - v.pos.z) < 9) near = true; });
        if (near) pr = touch ? 'Bâtiment accessible : descends de la voiture' : 'F — Descendre (bâtiment accessible à proximité)';
      }
      // v42 : parler à quelqu'un
      const tn = !Talk.open && (G.mode === 'foot' || G.mode === 'interior') ? Talk.nearest(G) : null;
      if (tn && !pr && !touch) pr = 'V — ' + Talk.label(tn);
      if (!this._bt) this._bt = document.getElementById('b-talk'); if (this._bt) this._bt.classList.toggle('show', !!tn || Talk.open);
      this._t(E.prompt, 'pr', pr); this._k(E.prompt, 'prc', 'show', !!pr);
      this.navUpdate(G);   // v31 : bandeau GPS
      if (E.dest) this._t(E.dest, 'dest', Route.dest ? (Route.quiet ? (Missions.active ? 'Objectif · ' : 'Mission proche · ') : 'Destination · ') + fmtDist(Route.len) : '');
      if (this._c.mode !== G.mode) { this._c.mode = G.mode; document.body.dataset.mode = G.mode; }
    }
  },
  drawMap(G) {
    const g = this.mapCtx, c = this.el.minimap, S = c.width, half = S / 2;
    const P = G.mode === 'interior' ? { x: G.exitDoor.x, z: G.exitDoor.z } : G.focusPos();
    const head = (G.mode === 'plane' || G.mode === 'boat') && Pilot.cur ? (Pilot.cur.kind === 'boat' ? Pilot.cur.yaw : Math.atan2(_pv1.set(0, 0, 1).applyQuaternion(Pilot.cur.q).x, _pv1.z)) : G.mode === 'car' ? G.player.yaw : G.mode === 'foot' ? Cam.footYaw : 0;
    const Rw = 280, k = half / Rw;
    const sh = Math.sin(head), chh = Math.cos(head);
    const T = (x, z) => { const dx = x - P.x, dz = z - P.z; const fw = dx * sh + dz * chh, rt = -dx * chh + dz * sh; return [half + rt * k, half - fw * k]; };
    g.save(); g.clearRect(0, 0, S, S);
    g.beginPath(); g.arc(half, half, half - 1, 0, 6.283); g.clip();
    g.fillStyle = World.urb(P.x, P.z) > S_EDGE ? '#24301f' : '#1c1f24'; g.fillRect(0, 0, S, S);
    // eau (échantillonnage grossier)
    if (World.urb(P.x, P.z) > S_EDGE - 400) {
      if (!this.wcache || Math.hypot(this.wcache.x - P.x, this.wcache.z - P.z) > 40) {
        const pts = []; for (let x = -Rw; x <= Rw; x += 22) for (let z = -Rw; z <= Rw; z += 22) { if (World.terrainFlat(P.x + x, P.z + z) < WATER) pts.push([P.x + x, P.z + z]); }
        this.wcache = { x: P.x, z: P.z, pts };
      }
      g.fillStyle = '#2b5b78';
      for (const [x, z] of this.wcache.pts) { const [a, b] = T(x, z); g.beginPath(); g.arc(a, b, 15 * k, 0, 6.283); g.fill(); }
    }
    // bâtiments
    g.fillStyle = '#343943';
    const i0 = Math.floor((P.x - Rw) / B), i1 = Math.floor((P.x + Rw) / B), j0 = Math.floor((P.z - Rw) / B), j1 = Math.floor((P.z + Rw) / B);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const p = World.blockPlan(i, j); if (!p) continue;
      if (p.type === 'park') { g.fillStyle = '#2c4430'; const q = p.inner; this.poly(g, T, q[0], q[1], q[2], q[3]); g.fillStyle = '#343943'; }
      for (const b of p.blds) this.poly(g, T, b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2);
    }
    // routes
    g.strokeStyle = '#8b919b'; g.lineCap = 'square';
    for (let i = i0; i <= i1 + 1; i++) for (let j = j0; j <= j1; j++) {
      if (World.segExists(i, j, 0)) { const inf = World.roadInfo(i, World.urb(i * B, (j + 0.5) * B)); g.lineWidth = Math.max(1.5, inf.w * k); g.strokeStyle = inf.surf === 'dirt' ? '#7a6a52' : '#8b919b'; const [a, b] = T(i * B, j * B), [c2, d] = T(i * B, (j + 1) * B); g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d); g.stroke(); }
    }
    for (let j = j0; j <= j1 + 1; j++) for (let i = i0; i <= i1; i++) {
      if (World.segExists(j, i, 1)) { const inf = World.roadInfo(j, World.urb((i + 0.5) * B, j * B)); g.lineWidth = Math.max(1.5, inf.w * k); g.strokeStyle = inf.surf === 'dirt' ? '#7a6a52' : '#8b919b'; const [a, b] = T(i * B, j * B), [c2, d] = T((i + 1) * B, j * B); g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d); g.stroke(); }
    }
    // v28 : route de montagne (tunnel en pointillés)
    if (Scenic.ready) { const B0 = Scenic.box; if (P.x > B0[0] - Rw && P.x < B0[2] + Rw && P.z > B0[1] - Rw && P.z < B0[3] + Rw) {
      const SS = Scenic.S, R2 = (Rw * 1.5) ** 2; g.lineWidth = Math.max(1.5, 2 * Scenic.hw * k); g.lineCap = 'round'; g.lineJoin = 'round';
      let open = false, tun = null;
      const flush = () => { if (open) { g.stroke(); open = false; } };
      for (const Rd of Scenic.roads) { const bb = Rd.box; if (P.x < bb[0] - Rw || P.x > bb[2] + Rw || P.z < bb[1] - Rw || P.z > bb[3] + Rw) continue; flush();   // v40 : une route à la fois
      for (let i = Rd.i0; i <= Rd.i1; i += 3) {
        const q = SS[i], inR = (q.x - P.x) ** 2 + (q.z - P.z) ** 2 < R2, t = q.tag === 'tun';
        if (!inR) { flush(); continue; }
        if (t !== tun) { flush(); tun = t; g.strokeStyle = t ? '#5d626b' : '#8b919b'; g.setLineDash(t ? [4 * this.dpr, 4 * this.dpr] : []); }
        const [a, b] = T(q.x, q.z); if (!open) { g.beginPath(); g.moveTo(a, b); open = true; } else g.lineTo(a, b);
      } }
      flush(); g.setLineDash([]); g.lineCap = 'square';
    } }
    // v30 : recherche façon GTA V — zone de recherche (dernier point repéré) et champs de vision de la police
    if (Wanted.stars > 0) {
      const blink = Math.floor(Env.time * 3) % 2;
      if (!Wanted.seenNow && Wanted.lastSeen) { const [a, b] = T(Wanted.lastSeen.x, Wanted.lastSeen.z); g.beginPath(); g.arc(a, b, Wanted.zoneR() * k, 0, 6.283); g.fillStyle = blink ? 'rgba(255,60,60,0.16)' : 'rgba(70,120,255,0.16)'; g.fill(); g.lineWidth = 1.5 * this.dpr; g.strokeStyle = blink ? 'rgba(255,80,80,0.55)' : 'rgba(90,140,255,0.55)'; g.stroke(); }
      const cone = (x, z, yaw, r, half) => { const [a, b] = T(x, z), th = Math.atan2(-Math.cos(yaw - head), -Math.sin(yaw - head)); g.beginPath(); g.moveTo(a, b); g.arc(a, b, r * k, th - half, th + half); g.closePath(); g.fill(); };
      g.fillStyle = 'rgba(120,170,255,0.14)';
      for (const u of Police.units) if (u.mode !== 'leave' && Math.abs(u.veh.pos.x - P.x) < Rw * 1.3 && Math.abs(u.veh.pos.z - P.z) < Rw * 1.3) cone(u.veh.pos.x, u.veh.pos.z, u.veh.yaw, 110, 1.0);
      if (typeof Officers !== 'undefined') for (const o of Officers.list) if (o.state !== 'rag' && Math.abs(o.pos.x - P.x) < Rw && Math.abs(o.pos.z - P.z) < Rw) cone(o.pos.x, o.pos.z, o.yaw || 0, 60, 1.2);
    }
    // points d'intérêt
    Streamer.forDoors(P.x, P.z, Rw, d => { const [a, b] = T(d.x, d.z); g.fillStyle = '#ffb020'; g.beginPath(); g.moveTo(a, b - 5 * this.dpr); g.lineTo(a + 4 * this.dpr, b); g.lineTo(a, b + 5 * this.dpr); g.lineTo(a - 4 * this.dpr, b); g.fill(); });
    for (const [, ch] of Streamer.chunks) for (const p of ch.pois) { if (Math.abs(p.x - P.x) > Rw || Math.abs(p.z - P.z) > Rw) continue; const [a, b] = T(p.x, p.z); if (!PlacesUI.show(PLACE_CAT_OF[p.t] || 'other')) continue; if (p.t === 'station') { drawShield(g, a, b, 9 * this.dpr); continue; } if (PLACE_ICON[p.t]) Places.drawIcon(g, p.t, a, b, 20 * this.dpr); }
    for (const u of Police.units) { const [a, b] = T(u.veh.pos.x, u.veh.pos.z); g.fillStyle = (Math.floor(Env.time * 6) % 2) ? '#ff3b30' : '#3d7bff'; g.beginPath(); g.arc(a, b, 4.5 * this.dpr, 0, 6.283); g.fill(); }
    HubPlaces.drawMini(g, T, this.dpr, P, Rw);   // v40
    drawRouteMini(g, T, this.dpr);
    if (PlacesUI.show('missions')) Missions.drawMini(g, T, this.dpr, P, Rw);
    PlacesUI.drawEdge(g, T, half, this.dpr, P, Rw);   // v26 : le plus proche de chaque catégorie, au bord
    for (const h of Police.helis) { const [a, b] = T(h.pos.x, h.pos.z); drawHeliIcon(g, a, b, 7 * this.dpr, h.yaw - head); }
    MyCars.drawMini(g, T, this.dpr);   // v51 : mes voitures
    Online.drawMini(g, T, this.dpr); if (typeof Party !== 'undefined') Party.drawMini(g, T, this.dpr);   // v48 : autres joueurs
    if (G.mode !== 'car') { const [a, b] = T(G.player.pos.x, G.player.pos.z); g.fillStyle = '#ff7a1a'; g.fillRect(a - 5 * this.dpr, b - 5 * this.dpr, 10 * this.dpr, 10 * this.dpr); }
    // joueur
    g.translate(half, half); g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 2 * this.dpr;
    g.beginPath(); g.moveTo(0, -9 * this.dpr); g.lineTo(6.5 * this.dpr, 7 * this.dpr); g.lineTo(0, 3.5 * this.dpr); g.lineTo(-6.5 * this.dpr, 7 * this.dpr); g.closePath(); g.stroke(); g.fill();
    g.restore();
  },
  poly(g, T, x0, z0, x1, z1) { const a = T(x0, z0), b = T(x1, z0), c = T(x1, z1), d = T(x0, z1); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.fill(); },
};
function drawHeliIcon(g, x, y, r, rot) { g.save(); g.translate(x, y); g.rotate(-rot); g.fillStyle = '#ffffff'; g.strokeStyle = '#2a5cff'; g.lineWidth = r * 0.25; g.beginPath(); g.ellipse(0, -r * 0.2, r * 0.45, r * 0.7, 0, 0, 7); g.fill(); g.stroke(); g.fillRect(-r * 0.1, r * 0.4, r * 0.2, r * 0.9); g.beginPath(); g.arc(0, -r * 0.2, r * 1.15, 0, 7); g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = r * 0.12; g.stroke(); g.restore(); }
function drawShield(g, x, y, r) { g.save(); g.translate(x, y); g.fillStyle = '#2a5cff'; g.strokeStyle = '#fff'; g.lineWidth = r * 0.22; g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.85, -r * 0.6); g.lineTo(r * 0.7, r * 0.35); g.lineTo(0, r); g.lineTo(-r * 0.7, r * 0.35); g.lineTo(-r * 0.85, -r * 0.6); g.closePath(); g.fill(); g.stroke(); g.restore(); }
function kindName(k) { return { office: 'bureaux', house: 'maison', house2: 'maison à étage', shop: 'commerce', lobby: 'immeuble', warehouse: 'entrepôt', station: 'commissariat', apart: 'appartement', cafe: 'café', resto: 'restaurant', boutique: 'boutique', bank: 'banque', salon: 'salon de coiffure', club: 'boîte de nuit' }[k] || 'bâtiment'; }

/* ------------------------- commandes tactiles & clavier ------------------------- */
function bindControls(canvas) {
  const cap = (el, id) => { try { el.setPointerCapture(id); } catch (e) { /* pointeur déjà relâché */ } };
  window.addEventListener('keydown', (e) => {
    // v42 : conversation : la saisie de texte ne pilote pas le jeu
    const tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA') { if (e.code === 'Escape') Talk.close(); return; }
    if (Talk.open && (e.code === 'Escape' || e.code === 'KeyV')) { Talk.close(); return; }
    if (e.code === 'KeyV' && !e.repeat && Game.started && !Game.paused) { const n = Talk.nearest(Game); if (n) { Talk.start(Game, n); return; } }
    if (typeof Cine !== 'undefined' && Cine.on && (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter')) { Cine.skip(); e.preventDefault(); return; }   // v57 : passer la cinématique
    if (e.repeat) { Input.keys[e.code] = true; return; }
    Input.keys[e.code] = true;
    const map = { KeyC: 'cam', KeyF: 'exit', KeyE: 'act', KeyT: 'time', KeyO: 'weather', KeyM: 'map', KeyQ: 'swap', KeyX: 'swap' };
    if (Game.started && Furni.key(e, Game)) return;   // v56 : déplacer le meuble choisi
    if (e.code === 'KeyK' && Game.started && !Game.paused) { e.preventDefault(); Furni.toggle(Game); return; }
    if (e.code === 'KeyH' && Game.started && !Game.paused) { e.preventDefault(); Life.quickEat(); return; }   // v53 : manger
    if (e.code === 'KeyI' && Game.started) { e.preventDefault(); const m = document.getElementById('menu'); if (m && m.classList.contains('show') && Settings.tab === 'weapons') UI.toggleMenu(); else Inventory.open(); return; }   // v51 : inventaire d'armes
    if (e.code === 'Enter' && Online.on && Game.started) { e.preventDefault(); Online.openChat(); return; }   // v48 : discussion en ligne
    if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat && Game.started) WeaponWheel.toggle(); return; }   // v47 : roue des armes
    if (e.code === 'KeyQ' && Game.mode === 'car') { /* v33 : Q tourne à gauche au volant (AZERTY) : l'arme se sort avec X ou Tab en voiture */ }
    else if (map[e.code]) { if (map[e.code] === 'swap' && e.shiftKey) Weapons.nextReq = true; Input.press(map[e.code]); }
    if (e.code === 'KeyM') { BigMap.toggle(); return; }
    if (e.code === 'Escape' && BigMap.open) { BigMap.toggle(false); return; }
    if (e.code === 'Escape' && Shop.isOpen) { Shop.close(); return; }
    if (e.code === 'Escape' && Places.dealerOpen) { Places.closeDealer(); return; }
    if (e.code === 'Escape' || e.code === 'KeyP') UI.toggleMenu();
    if (e.code === 'F3') { e.preventDefault(); Perf.toggleOverlay(); }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => { Input.keys[e.code] = false; });
  window.addEventListener('blur', () => { Input.keys = {}; });
  // regard : glisser sur le canvas
  let look = null;
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // v19 : arme sortie à pied (souris) → pointeur verrouillé comme dans un jeu de tir : la souris tourne la caméra,
  // clic gauche = tir, clic droit maintenu = visée ; Échap libère le pointeur. Sinon : glisser pour regarder, clic droit = tir.
  const armedFoot = () => !!Weapons.cur;   // v33 : aussi en voiture et à l'intérieur
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && armedFoot()) {
      if (document.pointerLockElement !== canvas && canvas.requestPointerLock) { try { canvas.requestPointerLock(); } catch (er) {} }
      if (e.button === 0) Input.mouseFire = true; else if (e.button === 2) Input.mouseAim = true;
      if (document.pointerLockElement === canvas) return;
    } else if (e.button === 2) { Input.mouseFire = true; return; }
    look = { id: e.pointerId, x: e.clientX, y: e.clientY }; cap(canvas, e.pointerId); Input.lookActive = true; });
  document.addEventListener('mousemove', (e) => { if (document.pointerLockElement === canvas) { Cam.look(e.movementX * 0.8, e.movementY * 0.8); Cam.idleT = 0; } });
  canvas.addEventListener('pointermove', (e) => { if (!look || look.id !== e.pointerId) return; Cam.look(e.clientX - look.x, e.clientY - look.y); look.x = e.clientX; look.y = e.clientY; Cam.idleT = 0; });
  const endLook = (e) => { if (e.button === 0 && e.pointerType === 'mouse' && document.pointerLockElement === canvas) Input.mouseFire = false; if (e.button === 2) { Input.mouseFire = false; Input.mouseAim = false; } if (e.type === 'pointercancel') { Input.mouseFire = false; Input.mouseAim = false; } if (look && look.id === e.pointerId) { look = null; Input.lookActive = false; if (e.button === 0) Input.mouseFire = false; } };
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== canvas) { Input.mouseFire = false; Input.mouseAim = false; } });
  canvas.addEventListener('pointerup', endLook); canvas.addEventListener('pointercancel', endLook);
  // volant
  const wheel = document.getElementById('wheel'), wheelImg = document.getElementById('wheel-rot');
  let wp = null;
  const ang = (e) => { const r = wheel.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
  wheel.addEventListener('pointerdown', (e) => { e.preventDefault(); wp = { id: e.pointerId, a: ang(e) }; Input.touch.held = true; cap(wheel, e.pointerId); Sfx.init(); });
  wheel.addEventListener('pointermove', (e) => { if (!wp || wp.id !== e.pointerId) return; const a = ang(e); Input.touch.wheel = clamp(Input.touch.wheel + wrapAngle(a - wp.a), -WHEEL_MAX, WHEEL_MAX); wp.a = a; });
  const wEnd = (e) => { if (wp && wp.id === e.pointerId) { wp = null; Input.touch.held = false; } };
  wheel.addEventListener('pointerup', wEnd); wheel.addEventListener('pointercancel', wEnd);
  UI.wheelImg = wheelImg;
  // pédales et boutons
  const hold = (id, on, off) => {
    const el = document.getElementById(id); if (!el) return;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.classList.add('down'); on(); cap(el, e.pointerId); Sfx.init(); });
    const up = () => { el.classList.remove('down'); off(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  };
  const T = Input.touch;
  hold('pedal-gas', () => T.gasOn = true, () => T.gasOn = false);
  hold('pedal-brake', () => T.brakeOn = true, () => T.brakeOn = false);
  hold('b-hb', () => T.hb = true, () => T.hb = false);
  hold('b-horn', () => T.horn = true, () => T.horn = false);
  hold('b-run', () => T.run = true, () => T.run = false);
  hold('b-nitro', () => T.nitro = true, () => T.nitro = false);
  hold('b-fire', () => T.fire = true, () => T.fire = false);
  hold('b-fire2', () => T.fire = true, () => T.fire = false);
  const tap = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('pointerdown', (e) => { e.preventDefault(); fn(); Sfx.init(); }); };
  tap('b-cam', () => Input.press('cam'));
  tap('b-swap', () => Input.press('swap')); tap('b-swap2', () => Input.press('swap'));
  for (const id of ['b-swap', 'b-swap2']) { const el = document.getElementById(id); if (!el) continue; let lt = null;   // v47 : appui long = roue des armes
    el.addEventListener('pointerdown', () => { clearTimeout(lt); lt = setTimeout(() => WeaponWheel.toggle(true), 480); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => clearTimeout(lt)); }
  tap('b-aim', () => { Input.aimTog = !Input.aimTog; document.getElementById('b-aim').classList.toggle('on', Input.aimTog); });
  tap('b-exit', () => Input.press('exit'));
  tap('b-act', () => Input.press('act'));
  tap('b-act2', () => Input.press('act'));
  tap('b-talk', () => { if (Talk.open) Talk.close(); else { const n = Talk.nearest(Game); if (n) Talk.start(Game, n); } });
  tap('b-rev', () => { const v = Game.player; const want = !v.reverse; Input.revReq = want; document.getElementById('b-rev').classList.toggle('on', want); setTimeout(() => Input.revReq = null, 400); });
  tap('b-menu', () => UI.toggleMenu());
  // joystick (à pied)
  const joy = document.getElementById('joy'), knob = document.getElementById('joy-knob');
  let jp = null;
  joy.addEventListener('pointerdown', (e) => { e.preventDefault(); const r = joy.getBoundingClientRect(); jp = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2, R: r.width / 2 }; move(e); cap(joy, e.pointerId); });
  const move = (e) => { if (!jp || jp.id !== e.pointerId) return; let dx = (e.clientX - jp.cx) / jp.R, dy = (e.clientY - jp.cy) / jp.R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } T.joyX = dx; T.joyY = -dy; knob.style.transform = `translate(${dx * 40}%, ${dy * 40}%)`; };
  joy.addEventListener('pointermove', move);
  const jEnd = (e) => { if (jp && jp.id === e.pointerId) { jp = null; T.joyX = T.joyY = 0; knob.style.transform = ''; } };
  joy.addEventListener('pointerup', jEnd); joy.addEventListener('pointercancel', jEnd);
}

const UI = {
  wheelImg: null,
  toggleMenu() { const m = document.getElementById('menu'); m.classList.toggle('show'); Game.paused = m.classList.contains('show') || BigMap.open; if (m.classList.contains('show')) { this.career(); SaveSys.ui(); Online.ui(); MyCars.ui(); Inventory.ui(); Furni.menuUI(); } },
  /* résumé de la carrière dans le menu */
  career() {
    const el = document.getElementById('m-career'); if (!el) return;
    const s = Career.s, L = Career.levelOf(s.xp), md = [0, 0, 0, 0]; for (const k in s.medals) md[s.medals[k]]++;
    const np = Object.keys(s.props).length;
    el.innerHTML = '<b>' + fmtEur(s.money) + '</b> · niveau ' + L.L + ' (' + L.r + '/' + L.n + ' XP)<br>' + s.stats.done + ' missions réussies · médailles : ' + md[3] + ' or, ' + md[2] + ' argent, ' + md[1] + ' bronze · meilleure série ×' + (s.best || 0) +
      '<br>' + s.cars.length + ' voiture' + (s.cars.length > 1 ? 's' : '') + ' au garage · ' + np + ' propriété' + (np > 1 ? 's' : '') + (np ? ' (' + fmtEur(Career.income()) + ' par jour)' : '') + (Career.storage ? '' : '<br><i>Sauvegarde indisponible dans ce navigateur : la progression sera perdue en quittant.</i>');
    document.getElementById('m-abort').style.display = Missions.active || Heists.active ? '' : 'none';
  },
  buildMenu() {
    const q = document.getElementById('m-quality'), p = document.getElementById('m-paint'), t = document.getElementById('m-time');
    { const md = document.getElementById('m-mode'); if (md) for (const [lab, v] of [['Fluidité', true], ['Beauté', false]]) { const b = document.createElement('button'); b.textContent = lab; b.dataset.f = v ? '1' : '0'; b.onclick = () => { Game.setMode(v); this.sync(); }; md.appendChild(b); } }
    for (const k of ['auto', ...Q_ORDER]) { const b = document.createElement('button'); b.textContent = k === 'auto' ? 'Auto' : QUALITY[k].name; b.dataset.k = k; b.onclick = () => { if (k === 'auto') { Game.qAuto = true; const dp = DeviceProfile.pick(); Game.qCap = dp.cap; Game.setQuality(dp.start); } else { Game.qAuto = false; Game.setQuality(k); } this.sync(); }; q.appendChild(b); }
    PAINTS.forEach((pp, i) => { const b = document.createElement('button'); b.className = 'swatch'; b.style.background = '#' + pp.hex.toString(16).padStart(6, '0'); b.title = pp.name; b.setAttribute('aria-label', pp.name); b.onclick = () => { Game.setPaint(i); this.sync(); }; p.appendChild(b); });
    for (const [lab, v] of [['Figé', 0], ['Normal', 60], ['Rapide', 400]]) { const b = document.createElement('button'); b.textContent = lab; b.dataset.v = v; b.onclick = () => { Game.timeScale = v; this.sync(); }; t.appendChild(b); }
    document.getElementById('m-weather').onclick = () => Game.cycleWeather();
    document.getElementById('m-map').onclick = () => { this.toggleMenu(); BigMap.toggle(true); };
    document.getElementById('m-perf').onclick = () => Perf.toggleOverlay();
    document.getElementById('m-night').onclick = () => { Game.tod = Game.tod > 6 && Game.tod < 19 ? 21.5 : 9; };
    document.getElementById('m-reset').onclick = () => { Game.recover(); this.toggleMenu(); };
    document.getElementById('m-home').onclick = () => { Game.resetCar(); this.toggleMenu(); };
    document.getElementById('d-close').onclick = () => Places.closeDealer();
    document.getElementById('m-close').onclick = () => this.toggleMenu();
    if (false) document.getElementById('m-wipe').onclick = () => { if (confirm('Effacer toute la progression (argent, niveau, voitures, propriétés) ?')) { Career.reset(); Career.applyOutfit(); this.career(); UIHooks.toast('Nouvelle partie'); } };
    this.sync(); Settings.initUI(); Online.initUI(); Inventory.init(); CharCreate.initUI(); { const ci = document.getElementById('cine'); if (ci) ci.addEventListener('pointerdown', (e) => { e.preventDefault(); Cine.skip(); }); } { const fc = document.getElementById('fu-close'); if (fc) fc.onclick = () => Furni.toggle(Game); }
  },
  sync() {
    for (const b of document.querySelectorAll('#m-mode button')) b.classList.toggle('sel', (b.dataset.f === '1') === !!Game.fluid);
    for (const b of document.querySelectorAll('#m-quality button')) b.classList.toggle('sel', b.dataset.k === Game.qKey || (b.dataset.k === 'auto' && Game.qAuto));
    document.querySelectorAll('#m-paint button').forEach((b, i) => b.classList.toggle('sel', i === Game.paint));
    for (const b of document.querySelectorAll('#m-time button')) b.classList.toggle('sel', +b.dataset.v === Game.timeScale);
  },
};

/* ------------------------- démarrage ------------------------- */
function boot() {
  const canvas = document.getElementById('c');
  Game.init();
  Game.initRenderer(canvas);
  HUD.init(); HUDc.init(); Missions.initUI(); Weapons.initUI(); UI.buildMenu(); bindControls(canvas); BigMap.init(); PlacesUI.init();
  document.getElementById('s-close').onclick = () => Shop.close();
  if (IS_TOUCH) document.body.classList.add('touch');
  window.addEventListener('resize', () => { Perf.requestResize(); if (BigMap.open) BigMap.resize(); });
  // préchargement autour du départ
  const v = Game.player;
  Streamer.update(v.pos.x, v.pos.z, 0, true);
  FarTerrain.update(v.pos.x, v.pos.z, true); Horizon.update(v.pos.x, v.pos.z, true);
  for (let i = 0; i < Traffic.target * 3 && Traffic.cars.length < Traffic.target; i++) Traffic.trySpawn(v.pos.x, v.pos.z, null, Math.random, true);
  for (let i = 0; i < Peds.target * 1.5 && Peds.list.length < Peds.target; i++) Peds.trySpawn({ px: v.pos.x, pz: v.pos.z }, Math.random, true);
  Game.updateEnv(0.016);
  Cam.update(0.016, Game);
  Preload.build(Game);
  const goBtn = document.getElementById('go'); let goLabel = goBtn.textContent;
  SaveSys.ui(); SaveSys.cloudInit(); SaveSys.initFileUI(); MailSave.boot();
  if (typeof Growth !== 'undefined') {   // v64 : accueil (événement + série), boutons photo / clip / défis
    Photo.initUI();
    const ch = document.getElementById('gwchip'); if (ch) ch.onclick = () => { if (!document.getElementById('menu').classList.contains('show')) UI.toggleMenu(); Settings.showTab('defis'); };
    const ev = document.getElementById('st-ev'), e = Events.cur(), D = Growth.st() && Daily.roll();
    if (ev && e) ev.innerHTML = 'Cette semaine : <b>' + esc(e.name) + '</b>' + (D && D.streak ? ' · 🔥 série de ' + D.streak + ' jour' + (D.streak > 1 ? 's' : '') : '') + ' · 3 nouveaux défis aujourd\'hui';
  }   // v47 : carrières (sur l'appareil + en ligne)
  goBtn.disabled = true;
  document.getElementById('loading').classList.add('done');
  goBtn.onclick = () => {
    Sfx.init(); Game.startOnFoot(); Game.started = true; Perf.resetCounters(); Perf.lastChange = performance.now();
    if (Career.s.world) SaveSys.restoreWorld(Game);   // v47 : on reprend exactement là où on s'était arrêté
    MyCars.sync(Game);   // v51 : les autres voitures reviennent là où elles étaient garées
    if (Profile.needsCreation()) setTimeout(() => CharCreate.show(), 300);   // v53 : nouvelle carrière : création du personnage
    if (typeof Growth !== 'undefined') {   // v64 : événement de la semaine, lien d'invitation, intro
      document.body.classList.add('started'); Events.onStart(Game); Daily.roll(); Daily.chip(); Clip.reconfig();
      if (Online.pendingCode && !Online.on) { Invite.viaLink = true; Online.join(Online.pendingCode, false); }
      else if (!Profile.needsCreation() && Intro.wanted()) setTimeout(() => Intro.start(Game), 1200);
    }
    if (Online.on && !Online.host) Online.placed = false;   // v48 : partie en ligne rejointe depuis l'accueil : on apparaît à côté de l'hôte
    Career.save();
    document.getElementById('start').classList.add('hide');
    if (IS_TOUCH && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} }).catch(() => {});
  };
  let last = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    // préparation (écran de démarrage) : modèles, shaders, intérieurs
    if (!Preload.done) {
      const p = Preload.run(20);
      goBtn.textContent = Preload.done ? SaveSys.goLabel() : 'Préparation… ' + Math.round(p * 100) + ' %';
      goBtn.style.setProperty('--p', Math.round(p * 100) + '%');   // v46 : le bouton se remplit pendant la préparation
      if (Preload.done) goBtn.disabled = false;
    }
    // cadence : à 30 images/s on saute une image sur deux, à intervalle régulier
    if (Perf.cap === 30 && now - Perf.lastRender < 1000 / 30 - 4) return;
    const frameMs = now - (Perf.lastRender || now); Perf.lastRender = now;
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (Game.paused || !Game.started) dt = Game.started ? 0 : Math.min(dt, 0.016) * 0.25;
    const tT = performance.now();
    if (dt > 0) { Game.tick(dt); Perf.tickMs = lerp(Perf.tickMs || 0, performance.now() - tT, 0.1); }
    else if (Game.paused) { Input.poll(0); if (Input.edge('menu')) UI.toggleMenu(); if (Input.edge('map')) BigMap.toggle(); }
    if (UI.wheelImg) UI.wheelImg.style.transform = 'rotate(' + (Input.touch.wheel * 180 / Math.PI).toFixed(1) + 'deg)';
    // v46 : écran d'accueil prêt (vidéos par-dessus) : la ville n'est redessinée qu'une image sur 30 (batterie, vidéos fluides, mémoire)
    if (!Game.started && Preload.done && ((Game._idleR = (Game._idleR || 0) + 1) % 30) !== 0) return;
    Perf.applyPending(Game);              // taille du canvas modifiée juste avant de dessiner : jamais d'image vide
    const tR = performance.now(); InstMerge.update(Game.camera);   // v21 : un appel de dessin par type d'objet pour tous les secteurs
    if (typeof Photo !== 'undefined' && Photo.on) Photo.apply(Game.camera);   // v64 : mode photo (caméra libre)
    Game.render(); if (typeof Clip !== 'undefined') Clip.frame(canvas); Perf.renderMs = lerp(Perf.renderMs || 0, performance.now() - tR, 0.1);
    Perf.checkPrograms(Game);
    if (Game._reprog > 0 && --Game._reprog === 0) Perf.progBase = Game.renderer.info.programs.length;
    if (Game.started) PlacesUI.update(Math.max(dt, 0.016), Game);   // v26 : inventaire des lieux, plus proches pour la mini-carte
    BigMap.draw();
    HUD.update(Game); HUDc.update(Game); Weapons.ui(Game);
    if ((Game.frameN & (Game.fluid ? 7 : 3)) === 0) HUD.drawMap(Game);   // minicarte : 7,5 fois par seconde en Fluidité
    Sfx.update(Game);
    Perf.record(frameMs);
    Perf.control(Game, now);
    Perf.drawOverlay(Game);
  };
  requestAnimationFrame(loop);
}
if (!HEADLESS) window.addEventListener('load', () => { try { boot(); } catch (e) { const l = document.getElementById('loading'); if (l) l.textContent = 'Erreur au démarrage : ' + e.message; console.error(e); } });
if (typeof module !== 'undefined') module.exports = { Game, World, Streamer, Traffic, Police, Wanted, Peds, Interior, Foot, Collide, Input, Cam, Vehicle, collideStatic };


/* jets d'eau des bouches d'incendie arrachées */
const Fountains = {
  list: [], geo: null, mat: null,
  add(x, z) {
    if (!this.mat) {
      this.mat = new THREE.PointsMaterial({ color: 0xd8ecf6, size: 0.16, transparent: true, opacity: 0.75, depthWrite: false });
    }
    const N = 420, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), age = new Float32Array(N);
    for (let i = 0; i < N; i++) { age[i] = Math.random() * 1.8; pos[i * 3 + 1] = -100; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, this.mat); pts.frustumCulled = false; Game.scene.add(pts);
    this.list.push({ x, z, pts, pos, vel, age, t: 0 });
    if (this.list.length > 4) { const f = this.list.shift(); Game.scene.remove(f.pts); f.pts.geometry.dispose(); }
  },
  update(dt) {
    for (let k = this.list.length - 1; k >= 0; k--) {
      const f = this.list[k]; f.t += dt; const N = f.age.length, p = f.pos, v = f.vel, strength = f.t < 25 ? 1 : Math.max(0, 1 - (f.t - 25) / 5);
      for (let i = 0; i < N; i++) {
        f.age[i] += dt;
        if (f.age[i] > 1.8) { f.age[i] = 0; if (strength <= 0) { p[i * 3 + 1] = -100; continue; } const a = Math.random() * 6.28, r = Math.random() * 1.1;
          p[i * 3] = f.x; p[i * 3 + 1] = CURB + 0.5; p[i * 3 + 2] = f.z; v[i * 3] = Math.cos(a) * r; v[i * 3 + 1] = (8 + Math.random() * 2.5) * strength; v[i * 3 + 2] = Math.sin(a) * r; }
        v[i * 3 + 1] -= GRAV * dt; p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
        if (p[i * 3 + 1] < 0.02 && p[i * 3 + 1] > -50) { p[i * 3 + 1] = 0.02; v[i * 3] *= 0.9; v[i * 3 + 1] = 0; v[i * 3 + 2] *= 0.9; }
      }
      f.pts.geometry.attributes.position.needsUpdate = true;
      if (f.t > 32) { Game.scene.remove(f.pts); f.pts.geometry.dispose(); this.list.splice(k, 1); }
    }
  },
};
