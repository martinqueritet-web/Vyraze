/* =====================================================================
   Module 07c : lieux interactifs
   - garage / carrosserie : on s'arrête devant l'atelier → réparation
     complète et nouvelle peinture (et la police perd ta trace si elle
     ne te voit pas à ce moment-là)
   - concession : choix d'un modèle et d'une couleur, la voiture est
     livrée devant le hall
   - icônes des lieux sur la mini-carte et la carte (pictogrammes)
   ===================================================================== */
const PLACE_ICON = {
  garage: ['wrench', '#f28c1a'], dealer: ['car', '#2a5aa8'], food: ['fork', '#d2382a'], mall: ['bag', '#8e44ad'], shop: ['basket', '#8e44ad'],
  hotel: ['star', '#b8902a'], parking: ['P', '#1d5fbf'], gas: ['drop', '#1e88e5'],
  airport: ['plane', '#0a6fb8'], terminal: ['plane', '#0a6fb8'], atc: ['tower', '#0a6fb8'], port: ['anchor', '#0f5f78'], ferry: ['ship', '#0f5f78'], marina: ['sail', '#0f8fa8'], industry: ['factory', '#5d6670'], flyable: ['plane', '#2fae4e'], sailable: ['ship', '#2fae4e'],
  hospital: ['cross', '#c8231e'], club: ['music', '#c2185b'], school: ['book', '#c9a227'], civic: ['columns', '#24324f'], gunshop: ['target', '#2b2f36'],
};
const Places = {
  dealerOpen: false, _iconCache: new Map(),
  /* lieu utilisable à proximité */
  near(G) {
    const P = G.mode === 'car' ? G.player.pos : G.mode === 'foot' ? Foot.pos : null; if (!P) return null;
    let best = null, bd = 1e9;
    for (const [, ch] of Streamer.chunks) for (const p of ch.pois) {
      if (p.t !== 'garage' && p.t !== 'dealer' && !((p.t === 'mall' || p.t === 'gunshop') && G.mode === 'foot')) continue;
      const d = Math.hypot(p.x - P.x, p.z - P.z), r = p.t === 'garage' ? 9 : 12;
      if (d < r && d < bd) { bd = d; best = p; }
    }
    return best;
  },
  label(G, p) {
    if (!p) return '';
    if (p.t === 'garage') return G.mode === 'car' ? (G.player.speed > 2 ? 'Garage : arrête-toi devant l\'atelier' : 'Garage : réparation, peinture, améliorations') : 'Garage : reviens en voiture';
    if (p.t === 'dealer') return 'Entrer dans la concession (showroom)';
    if (p.t === 'mall') return 'Boutique de vêtements';
    if (p.t === 'gunshop') return (p.name || 'Armurerie') + ' : entre par la porte (comptoir et stand de tir)';
    return '';
  },
  use(G, p) {
    if (!p) return false;
    if (p.t === 'garage') {
      if (G.mode !== 'car' || G.player.speed > 2) return true;
      if (!HEADLESS) { Tuning.open(G); return true; }
      // sans interface (tests) : réparation et nouvelle peinture payantes
      Tuning.repair(G);
      if (G.car.mats) Tuning.paint(G, PAINTS[(G.paint + 1 + Math.floor(Math.random() * (PAINTS.length - 1))) % PAINTS.length].hex);
      else Tuning.paint(G, CAR_PAINTS.common.concat(CAR_PAINTS.bright)[Math.floor(Math.random() * 24)]);
      return true;
    }
    if (p.t === 'dealer') { if (typeof Showroom !== 'undefined' && !HEADLESS) Showroom.enter(G, p); else this.openDealer(G, p); return true; }   // v54 : showroom
    if (p.t === 'mall') { if (!HEADLESS) Clothes.open(G); return true; }
    if (p.t === 'gunshop') { Armory.open(G, p); return true; }
    return false;
  },
  /* ---------- concession ---------- */
  stats(type) {
    if (!this._stats) this._stats = {};
    if (this._stats[type]) return this._stats[type];
    const v = new Vehicle(vehicleSpec(type)); v.setPose(START.x, START.z, START.yaw);
    let t = 0, t100 = null, vmax = 0;
    for (let i = 0; i < 40 * 30; i++) { v.control(1, 0, 0, false, 1 / 30, null); v.step(1 / 30); t += 1 / 30; vmax = Math.max(vmax, v.speed); if (t100 === null && v.speed >= 27.78) t100 = t; }
    return (this._stats[type] = { t100, vmax: vmax * 3.6, mass: CAR_TYPES[type].drive.mass });
  },
  /* achat (ou sortie gratuite d'une voiture déjà à toi) */
  buy(G, p, type, color) {
    const L = CAR_LEVEL[type] || 1;
    if (Career.level < L) { UIHooks.toast('Niveau ' + L + ' requis'); return false; }
    if (!Career.spend(CAR_PRICE[type], CAR_TYPES[type].name)) return false;
    const rec = Career.addCar(type, color); this.deliver(G, p, type, color, rec); Career.earn(0, 60); return true;
  },
  takeOut(G, p, rec) {
    if (G.player.ownId === rec.id) { UIHooks.toast('Tu es déjà au volant'); return false; }
    // l'exemplaire laissé ailleurs dans le monde est rapatrié
    for (const c of Traffic.cars.slice()) if (c.pveh && c.pveh.ownId === rec.id) Traffic.remove(c);
    this.deliver(G, p, rec.type, rec.color, rec); return true;
  },
  openDealer(G, p) {
    if (HEADLESS) { this.buy(G, p, 'sport', 0xc8231e); return; }
    const el = document.getElementById('dealer'); if (!el) return;
    const list = el.querySelector('#d-list'), sw = el.querySelector('#d-colors');
    list.innerHTML = ''; sw.innerHTML = '';
    const mo = el.querySelector('#d-money'); if (mo) mo.textContent = 'Argent : ' + fmtEur(Career.money) + '  ·  Niveau ' + Career.level;
    // ton garage
    const own = el.querySelector('#d-own'); if (own) { own.innerHTML = '';
      for (const rec of Career.s.cars) {
        const nm = rec.type === 'super' ? 'Fulmine Saetta' : CAR_TYPES[rec.type].name, up = Object.keys(rec.up).filter(k => rec.up[k]).length;
        const b = document.createElement('button'); b.className = 'dcar own'; b.innerHTML = '<b>' + nm + '<em>' + (G.player.ownId === rec.id ? 'Au volant' : 'Sortir') + '</em></b><span>' + (up ? up + ' amélioration' + (up > 1 ? 's' : '') : 'd\'origine') + '</span>';
        b.onclick = () => { if (this.takeOut(G, p, rec)) this.closeDealer(); };
        own.appendChild(b);
      } }
    let color = 0xc8231e;
    const cols = [0xc8231e, 0xf0b400, 0x1d5fd6, 0xff6a00, 0x16a05a, 0xe9e9e6, 0x111214, 0x8b8f94, 0x7d2bb8, 0x16365a];
    cols.forEach((c, i) => { const b = document.createElement('button'); b.className = 'swatch' + (i === 0 ? ' sel' : ''); b.style.background = '#' + c.toString(16).padStart(6, '0'); b.onclick = () => { color = c; sw.querySelectorAll('.swatch').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); }; sw.appendChild(b); });
    for (const t of ['retro', 'city', 'hatch', 'hatch2', 'sedan', 'sedan2', 'wagon', 'cross', 'mpv', 'suv', 'suv2', 'lux', 'coupe', 'muscle', 'sport', 'concept', 'pickup', 'van', 'truck']) {
      const S = CAR_TYPES[t], st = this.stats(t);
      const b = document.createElement('button'), lv = CAR_LEVEL[t] || 1, locked = Career.level < lv;
      b.className = 'dcar' + (locked || CAR_PRICE[t] > Career.money ? ' off' : '');
      b.innerHTML = '<b>' + S.name + '<em>' + (locked ? 'Niveau ' + lv : fmtEur(CAR_PRICE[t])) + '</em></b><span>' + (st.t100 ? '0-100 km/h en ' + st.t100.toFixed(1).replace('.', ',') + ' s' : '—') + ' · ' + Math.round(st.vmax / 5) * 5 + ' km/h · ' + st.mass + ' kg · ' + ({ fwd: 'traction', rwd: 'propulsion', awd: '4 roues motrices' })[S.drive.drive] + '</span>';
      b.onclick = () => { if (this.buy(G, p, t, color)) this.closeDealer(); };
      list.appendChild(b);
    }
    el.classList.add('show'); this.dealerOpen = true; G.paused = true;
  },
  closeDealer() { const el = document.getElementById('dealer'); if (el) el.classList.remove('show'); this.dealerOpen = false; Game.paused = false; },
  /* la voiture choisie est livrée devant le hall ; on monte directement dedans */
  deliver(G, p, type, color, rec) {
    if (G.mode === 'car') PlayerCars.park(G);
    else if (G.mode === 'foot') { /* la voiture actuelle reste où elle est */ PlayerCars.park(G); }
    const yaw = Math.PI;
    let veh;
    if (type === 'super') {
      // la Saetta (modèle à part) : nouvel exemplaire
      const car = buildSupercar(PAINTS[color] ? PAINTS[color].hex : PAINTS[0].hex); G.scene.add(car.root);
      veh = new Vehicle(); veh.kind = 'player'; veh.len = 4.65; veh.W = 2.02; veh.reach = 3; veh.setPose(p.x, p.z, yaw);
      G.player = veh; G.car = car; if (PAINTS[color]) G.paint = color; PlayerCars.attachLights(G, car);
    } else {
      const mm = makeCarMesh(type, color); G.scene.add(mm.group); carMeshLOD(mm, 0);
      const sp = vehicleSpec(type), f = fwdOf(yaw); veh = new Vehicle(sp); veh.kind = 'player';
      veh.setPose(p.x + f.x * sp.cgZ, p.z + f.z * sp.cgZ, yaw);
      G.player = veh; G.car = PlayerCars.visual(type, mm); PlayerCars.attachLights(G, G.car);
    }
    if (rec) { veh.ownId = rec.id; Career.applyCar(veh); }
    G.mode = 'car'; G.scene.remove(Foot.model); Cam.yaw = yaw; Cam._first = true; if (Cam.mode > 2) Cam.mode = 0;
    UIHooks.toast((type === 'super' ? 'Fulmine Saetta' : CAR_TYPES[type].name) + ' livrée');
  },
  /* ---------- icônes ---------- */
  iconCanvas(t) {
    let c = this._iconCache.get(t); if (c) return c;
    const [pic, bg] = PLACE_ICON[t] || ['none', '#888'];
    c = makeCanvas(48, 48); const g = c.getContext('2d');
    g.fillStyle = bg; g.beginPath(); g.arc(24, 24, 21, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
    CityLib.picto(g, pic, 24, 24, 11, '#ffffff', bg);
    this._iconCache.set(t, c); return c;
  },
  drawIcon(g, t, x, y, s) { if (HEADLESS) return; g.drawImage(this.iconCanvas(t), x - s / 2, y - s / 2, s, s); },
  /* lieux dans un rectangle du monde (pour la carte : tous les îlots, chargés ou non) */
  inRect(x0, z0, x1, z1, out) {
    const i0 = Math.floor(x0 / B), i1 = Math.floor(x1 / B), j0 = Math.floor(z0 / B), j1 = Math.floor(z1 / B);
    if ((i1 - i0) * (j1 - j0) > 6000) return out;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const p = World.blockPlan(i, j); if (p && p.place) out.push(p.place); const c = p && clubPlaceOf(p); if (c) out.push(c); }
    return out;
  },
};

/* v47 : boîte de nuit d'un îlot (lieu affiché sur les cartes, dans « Lieux », GPS ; ouverte de 22 h à 6 h) */
function clubPlaceOf(p) {
  if (p.clubPlace !== undefined) return p.clubPlace;
  let c = null; if (p.blds) for (const b of p.blds) if (b.club && b.acc) { const nx = b.acc.x - b.x, nz = b.acc.z - b.z, l = Math.hypot(nx, nz) || 1; c = { t: 'club', x: b.acc.x + nx / l * 1.5, z: b.acc.z + nz / l * 1.5, biz: b.biz, name: BIZ[b.biz] ? BIZ[b.biz][0] : 'Boîte de nuit' }; break; }
  return (p.clubPlace = c);
}
