/* =====================================================================
   Module 07za (v54) : concessions : showroom
   On entre dans la concession (E devant le hall) : fondu, puis le showroom (hall éclairé, sol brillant, voiture
   sur un plateau tournant). Caméra autour de la voiture (glisser), zoom (molette, pincer, + / −),
   caractéristiques techniques, couleurs qui changent la vraie peinture du modèle 3D, options d'usine
   (moteur, freins, pneus, nitro : les vraies améliorations du garage), prix total, achat avec vérification
   du niveau et de l'argent, voiture enregistrée dans le garage et livrée devant le hall.
   Le catalogue est construit à partir des modèles du jeu (CAR_TYPES, CAR_PRICE, CAR_LEVEL) :
   ajouter un modèle dans CAR_TYPES + un prix suffit pour qu'il apparaisse ici.
   ===================================================================== */
const SR_COLORS = [0xc8231e, 0xf0b400, 0x1d5fd6, 0xff6a00, 0x16a05a, 0xe9e9e6, 0x111214, 0x8b8f94, 0x7d2bb8, 0x16365a, 0x6b1420, 0x2f4f3a, 0xc9b28a, 0x9fb7c9];
const SR_CATS = [
  ['city', 'Citadines', ['city', 'retro', 'hatch', 'hatch2']],
  ['family', 'Berlines et familiales', ['sedan', 'sedan2', 'wagon', 'mpv']],
  ['suv', 'SUV et crossovers', ['cross', 'suv', 'suv2']],
  ['prestige', 'Prestige et sport', ['lux', 'coupe', 'muscle', 'sport', 'concept']],
  ['work', 'Utilitaires', ['pickup', 'van', 'truck']],
];
const SR_OPTIONS = [
  { id: 'eng', name: 'Moteur Stage 1', up: ['eng', 1] }, { id: 'brk', name: 'Freins sport', up: ['brk', 1] },
  { id: 'tyr', name: 'Pneus sport', up: ['tyr', 1] }, { id: 'nit', name: 'Nitro', up: ['nit', 1] },
];
const Showroom = {
  on: false, scene: null, cam: null, car: null, type: 'sport', color: 0xc8231e, opts: {}, yaw: 0.6, pitch: 0.18, dist: 7.2, spin: true, dealer: null,
  /* ---------- données ---------- */
  catalog() {
    const out = [];
    for (const [cid, cname, ks] of SR_CATS) for (const t of ks) {
      const C = CAR_TYPES[t]; if (!C || !CAR_PRICE[t]) continue;
      const st = Places.stats(t), mass = C.drive && C.drive.mass || 1400;
      const handling = clamp(Math.round((1 - (mass - 1000) / 3000) * 60 + (C.W || 1.8) / (C.L || 4.5) * 90 - 10), 10, 100);
      out.push({ id: t, brand: 'Asphalte Motors', model: C.name, category: cname, categoryId: cid, price: CAR_PRICE[t], level: CAR_LEVEL[t] || 1, availableColors: SR_COLORS.slice(),
        performance: { t100: st.t100 || 0, vmax: Math.round(st.vmax || 0), mass: Math.round(mass) }, handling, model3d: t, ownership: Career.s.cars.filter(r => r.type === t).length });
    }
    return out;
  },
  vehicle(t) { return this.catalog().find(v => v.id === t); },
  dealerOf(p) { return { id: 'dealer_' + Math.round(p.x) + '_' + Math.round(p.z), name: p.name || 'Concession', location: { x: p.x, z: p.z }, availableVehicles: this.catalog().map(v => v.id), showroomConfiguration: { podiums: 1, turntable: true, lights: 'studio' } }; },
  optPrice(id) { const o = SR_OPTIONS.find(x => x.id === id), U = UPGRADES.find(u => u.k === o.up[0]); return U ? U.price[o.up[1]] : 0; },
  customization() { return { vehicleId: this.type, selectedColor: this.color, selectedOptions: Object.keys(this.opts).filter(k => this.opts[k]) }; },
  total(cust) { const v = this.vehicle(cust.vehicleId); return v ? v.price + cust.selectedOptions.reduce((s, o) => s + this.optPrice(o), 0) : 0; },
  /* achat : niveau, argent, puis voiture au garage avec sa couleur et ses options */
  purchase(G, cust) {
    const v = this.vehicle(cust.vehicleId); if (!v) return { ok: false, why: 'Modèle inconnu' };
    if (Career.level < v.level) return { ok: false, why: 'Niveau ' + v.level + ' requis' };
    if (!SR_COLORS.includes(cust.selectedColor)) return { ok: false, why: 'Couleur indisponible' };
    const total = this.total(cust); if (Career.money < total) return { ok: false, why: 'Il manque ' + fmtEur(total - Career.money) };
    if (!Career.spend(total, v.model)) return { ok: false, why: 'Paiement refusé' };
    const rec = Career.addCar(v.id, cust.selectedColor);
    for (const o of cust.selectedOptions) { const op = SR_OPTIONS.find(x => x.id === o); if (op) rec.up[op.up[0]] = Math.max(rec.up[op.up[0]] || 0, op.up[1]); }
    Career.earn(0, 60); Career.touch();
    return { ok: true, rec, total };
  },
  /* ---------- entrée / sortie ---------- */
  enter(G, p) {
    if (HEADLESS) { Places.openDealer(G, p); return; }
    this.p = p; this.dealer = this.dealerOf(p); this.G = G;
    const owned = this.catalog(); if (!this.vehicle(this.type)) this.type = owned[0].id;
    this.fade(() => {
      this.build(); this.on = true; G.paused = true; document.body.classList.add('sr-on');
      document.getElementById('showroom').hidden = false; this.setCar(this.type); this.ui(); this.bindInput();
    });
  },
  exit(after) {
    this.fade(() => {
      this.on = false; document.getElementById('showroom').hidden = true; document.body.classList.remove('sr-on');
      if (this.car) { this.turn.remove(this.car.root); this.car = null; }
      this.G.paused = false; if (after) after();
    });
  },
  fade(mid) {
    const f = document.getElementById('sr-fade'); if (!f) { mid(); return; }
    f.classList.add('on'); setTimeout(() => { try { mid(); } finally { setTimeout(() => f.classList.remove('on'), 60); } }, 320);
  },
  /* ---------- le hall ---------- */
  build() {
    if (this.scene) return;
    const S = this.scene = new THREE.Scene(); S.background = new THREE.Color(0x15171b);
    if (Game.scene && Game.scene.environment) S.environment = Game.scene.environment;
    this.cam = new THREE.PerspectiveCamera(38, 1, 0.2, 200);
    S.add(new THREE.HemisphereLight(0xdfe6f2, 0x2a2622, 0.7));
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(4, 9, 6); S.add(key);
    const rim = new THREE.DirectionalLight(0xbfd4ff, 0.9); rim.position.set(-6, 5, -7); S.add(rim);
    const fill = new THREE.PointLight(0xffe4c4, 0.8, 30); fill.position.set(-5, 3, 5); S.add(fill);
    // sol brillant, plateau tournant, ombre de contact
    const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshStandardMaterial({ color: 0x2a2c31, roughness: 0.22, metalness: 0.25 })); floor.rotation.x = -Math.PI / 2; S.add(floor);
    this.turn = new THREE.Group(); S.add(this.turn);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.5, 0.22, 64), new THREE.MeshStandardMaterial({ color: 0xd9dbe0, roughness: 0.3, metalness: 0.6 })); pod.position.y = 0.11; this.turn.add(pod);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.46, 0.025, 8, 96), new THREE.MeshBasicMaterial({ color: 0xffffff })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.2; S.add(ring);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); const gr = g.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })); this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.225; this.turn.add(this.shadow);
    // murs, bandeaux lumineux, plafond
    const wallM = new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 0.8, side: THREE.BackSide });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 9, 64, 1, true), wallM); wall.position.y = 4.5; S.add(wall);
    const stripM = new THREE.MeshBasicMaterial({ color: 0xfff6e8 });
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, s = new THREE.Mesh(new THREE.BoxGeometry(0.12, 6, 0.12), stripM); s.position.set(Math.sin(a) * 21.8, 3.4, Math.cos(a) * 21.8); S.add(s); }
    const ceil = new THREE.Mesh(new THREE.CircleGeometry(22, 48), new THREE.MeshStandardMaterial({ color: 0x0f1013, roughness: 1 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 9; S.add(ceil);
    for (let k = 0; k < 3; k++) { const pnl = new THREE.Mesh(new THREE.BoxGeometry(6 - k * 1.5, 0.05, 0.5), stripM); pnl.position.set(0, 8.9, -2 + k * 2); S.add(pnl); }
    // logo du hall (marque fictive du jeu)
    const lc = document.createElement('canvas'); lc.width = 1024; lc.height = 160; const lg = lc.getContext('2d'); lg.fillStyle = '#ffffff'; lg.font = '700 92px Inter, Arial, sans-serif'; lg.textAlign = 'center'; lg.textBaseline = 'middle'; lg.fillText('ASPHALTE MOTORS', 512, 80);
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.56), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lc), transparent: true })); logo.position.set(0, 6.4, -21.5); S.add(logo);
  },
  setCar(t) {
    const v = this.vehicle(t); if (!v) return;
    if (this.car && this.car.root) this.turn.remove(this.car.root);
    this.type = t; this.opts = {};
    const mm = makeCarMesh(t, this.color); carMeshLOD(mm, 0);
    if (mm.u) { mm.u.uHead.value = 1.2; mm.u.uTail.value = 0.6; mm.u.uBrake.value = 0; }
    mm.group.position.set(0, 0.22, 0); this.turn.add(mm.group);
    this.car = { root: mm.group, mm };
    const C = CAR_TYPES[t]; this.shadow.scale.set((C.W || 1.9) * 1.7, (C.L || 4.6) * 1.35, 1);
    this.dist = clamp((C.L || 4.6) * 1.95, 7.5, 15);
  },
  paint(hex) { this.color = hex; if (this.car && this.car.mm && this.car.mm.u) this.car.mm.u.uPaint.value.setHex(hex); },   // vraie peinture du modèle 3D
  /* ---------- caméra et rendu ---------- */
  update(dt) {
    if (!this.on) return;
    if (this.spin && !this.drag) this.turn.rotation.y += dt * 0.25;
    const r = Game.renderer, W = r.domElement.clientWidth || innerWidth, H = r.domElement.clientHeight || innerHeight;
    if (Math.abs(this.cam.aspect - W / H) > 0.001) { this.cam.aspect = W / H; this.cam.updateProjectionMatrix(); }
    const cp = Math.cos(this.pitch), side = W > H * 1.1 ? 1.6 : 0;   // la voiture un peu à gauche, le panneau est à droite
    this.cam.position.set(Math.sin(this.yaw) * cp * this.dist + side * Math.cos(this.yaw), 0.9 + Math.sin(this.pitch) * this.dist, Math.cos(this.yaw) * cp * this.dist - side * Math.sin(this.yaw));
    this.cam.lookAt(side * Math.cos(this.yaw), 0.75, -side * Math.sin(this.yaw));
  },
  render(r) { const t = performance.now(), dt = Math.min(0.05, (t - (this._t || t)) / 1000); this._t = t; this.update(dt); PostFX.render(r, this.scene, this.cam); },
  bindInput() {
    if (this._bound) return; this._bound = true;
    const el = Game.renderer.domElement, pts = new Map();
    let pinch0 = 0, dist0 = 0;
    el.addEventListener('pointerdown', (e) => { if (!this.on) return; e.stopPropagation(); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.drag = true; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = this.dist; } }, true);
    el.addEventListener('pointermove', (e) => { if (!this.on || !pts.has(e.pointerId)) return; e.stopPropagation(); const p = pts.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) this.dist = clamp(dist0 * pinch0 / d, 3.6, 16); }
      else { this.yaw -= dx * 0.008; this.pitch = clamp(this.pitch + dy * 0.005, 0.02, 0.85); } }, true);
    const up = (e) => { if (!this.on) return; pts.delete(e.pointerId); if (!pts.size) this.drag = false; pinch0 = 0; };
    el.addEventListener('pointerup', up, true); el.addEventListener('pointercancel', up, true);
    el.addEventListener('wheel', (e) => { if (!this.on) return; e.preventDefault(); e.stopPropagation(); this.dist = clamp(this.dist * (1 + Math.sign(e.deltaY) * 0.08), 3.6, 16); }, { capture: true, passive: false });
    window.addEventListener('keydown', (e) => { if (!this.on) return; if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.exit(); } }, true);
  },
  /* ---------- interface ---------- */
  ui() {
    const el = document.getElementById('sr-panel'); if (!el) return;
    const v = this.vehicle(this.type), cust = this.customization(), total = this.total(cust), lock = Career.level < v.level;
    const bar = (lab, val, max, txt) => '<div class="sr-bar"><span>' + lab + '</span><i><u style="width:' + Math.round(clamp(val / max, 0.04, 1) * 100) + '%"></u></i><em>' + txt + '</em></div>';
    const list = SR_CATS.map(([cid, cn, ks]) => '<optgroup label="' + cn + '">' + ks.filter(k => this.vehicle(k)).map(k => { const x = this.vehicle(k); return '<option value="' + k + '"' + (k === this.type ? ' selected' : '') + '>' + esc(x.model) + ' — ' + fmtEur(x.price) + (Career.level < x.level ? ' (niv. ' + x.level + ')' : '') + '</option>'; }).join('') + '</optgroup>').join('');
    el.innerHTML = `<div class="sr-head"><span>${esc(this.dealer.name)}</span><button type="button" class="sr-x" data-sr="exit">Sortir du showroom</button></div>
      <label class="sr-pick">Modèle<select id="sr-sel">${list}</select></label>
      <div class="sr-nav"><button type="button" data-sr="prev">‹ Précédent</button><button type="button" data-sr="next">Suivant ›</button></div>
      <h2>${esc(v.model)}</h2><p class="sr-cat">${esc(v.brand)} · ${esc(v.category)}${v.ownership ? ' · tu en as ' + v.ownership : ''}</p>
      ${bar('0 à 100 km/h', 12 - Math.min(11, v.performance.t100 || 11), 9, v.performance.t100 ? v.performance.t100.toFixed(1).replace('.', ',') + ' s' : '—')}
      ${bar('Vitesse max', v.performance.vmax, 330, v.performance.vmax + ' km/h')}${bar('Maniabilité', v.handling, 100, v.handling + ' / 100')}${bar('Poids', v.performance.mass, 4000, v.performance.mass + ' kg')}
      <h4>Peinture</h4><div class="sr-sw">${SR_COLORS.map(c => '<button type="button" data-c="' + c + '" style="background:#' + c.toString(16).padStart(6, '0') + '" class="' + (c === this.color ? 'sel' : '') + '" aria-label="couleur"></button>').join('')}</div>
      <h4>Options d'usine</h4><div class="sr-opts">${SR_OPTIONS.map(o => '<label><input type="checkbox" data-o="' + o.id + '"' + (this.opts[o.id] ? ' checked' : '') + '> ' + o.name + ' <em>+' + fmtEur(this.optPrice(o.id)) + '</em></label>').join('')}</div>
      <div class="sr-total"><span>Total</span><b>${fmtEur(total)}</b></div>
      <button type="button" class="sr-buy" data-sr="buy"${lock || total > Career.money ? ' disabled' : ''}>${lock ? 'Niveau ' + v.level + ' requis' : total > Career.money ? 'Il manque ' + fmtEur(total - Career.money) : 'Acheter et repartir avec'}</button>
      <p class="sr-money">Ton argent : ${fmtEur(Career.money)} · niveau ${Career.level}</p>
      <div class="sr-cam"><button type="button" data-sr="zin">＋</button><button type="button" data-sr="zout">−</button><button type="button" data-sr="spin">${this.spin ? 'Arrêter la rotation' : 'Rotation auto'}</button><span>Glisse pour tourner autour</span></div>
      ${Career.s.cars.length ? '<h4>Tes voitures</h4><div class="sr-own">' + Career.s.cars.map(r => '<button type="button" data-own="' + r.id + '">' + esc(r.type === 'super' ? 'Fulmine Saetta' : CAR_TYPES[r.type].name) + (this.G.player.ownId === r.id ? ' · au volant' : ' · sortir') + '</button>').join('') + '</div>' : ''}`;
    el.querySelector('#sr-sel').onchange = (e) => { this.setCar(e.target.value); this.ui(); };
    el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { this.paint(+b.dataset.c); this.ui(); });
    el.querySelectorAll('[data-o]').forEach(b => b.onchange = () => { this.opts[b.dataset.o] = b.checked; this.ui(); });
    el.querySelectorAll('[data-own]').forEach(b => b.onclick = () => { const rec = Career.s.cars.find(r => r.id === b.dataset.own); if (!rec || this.G.player.ownId === rec.id) return; this.exit(() => Places.takeOut(this.G, this.p, rec)); });
    el.querySelectorAll('[data-sr]').forEach(b => b.onclick = () => {
      const a = b.dataset.sr, ids = this.catalog().map(x => x.id), i = ids.indexOf(this.type);
      if (a === 'exit') this.exit();
      if (a === 'prev') { this.setCar(ids[(i - 1 + ids.length) % ids.length]); this.ui(); }
      if (a === 'next') { this.setCar(ids[(i + 1) % ids.length]); this.ui(); }
      if (a === 'zin') this.dist = clamp(this.dist * 0.85, 3.6, 16); if (a === 'zout') this.dist = clamp(this.dist * 1.15, 3.6, 16);
      if (a === 'spin') { this.spin = !this.spin; this.ui(); }
      if (a === 'buy') { const r = this.purchase(this.G, this.customization()); if (!r.ok) { UIHooks.toast(r.why); this.ui(); return; } const t = this.type, c = this.color; this.exit(() => { Places.deliver(this.G, this.p, t, c, r.rec); UIHooks.toast('Félicitations : ' + CAR_TYPES[t].name + ' achetée (' + fmtEur(r.total) + ')'); }); }
    });
  },
};
