/* =====================================================================
   Module 07f : carrière, argent et achats
   - argent (€) et réputation (XP → niveaux), sauvegardés dans le navigateur
     (localStorage ; le jeu fonctionne aussi sans, la progression est alors perdue en quittant)
   - garage personnel : voitures achetées ou gardées, améliorations (moteur, freins,
     pneus, blindage, nitro) appliquées à la physique du véhicule
   - propriétés à vendre (panneaux « À VENDRE ») qui rapportent chaque jour de jeu
   - boutique de vêtements (centres commerciaux) : tenue du personnage
   - fenêtre de boutique générique (#shop)
   ===================================================================== */
const SAVE_KEY = 'asphalte.save.v1';
const CAR_PRICE = { city: 9000, hatch: 12000, hatch2: 14500, sedan: 18000, sedan2: 25000, wagon: 19500, suv: 27000, suv2: 36000, coupe: 42000, sport: 68000, pickup: 23000, van: 16000, taxi: 15000, super: 150000, cross: 22000, mpv: 21000, lux: 58000, muscle: 47000, retro: 11000, truck: 34000, concept: 120000 };
const CAR_LEVEL = { sedan2: 2, suv2: 3, coupe: 3, sport: 5, lux: 4, muscle: 3, concept: 6, truck: 2 };
const UPGRADES = [
  { k: 'eng', name: 'Moteur', lv: ['Origine', 'Stage 1', 'Stage 2', 'Stage 3'], price: [0, 2500, 6000, 12000], need: [1, 1, 2, 4], desc: '+12 % de couple par niveau' },
  { k: 'brk', name: 'Freins', lv: ['Origine', 'Sport', 'Course', 'Compétition'], price: [0, 1200, 3000, 6000], need: [1, 1, 2, 3], desc: '+15 % de freinage par niveau' },
  { k: 'tyr', name: 'Pneus', lv: ['Origine', 'Sport', 'Semi-slick', 'Slick'], price: [0, 1500, 3500, 7000], need: [1, 1, 2, 3], desc: '+5 % d\'adhérence par niveau' },
  { k: 'arm', name: 'Blindage', lv: ['Aucun', 'Léger', 'Renforcé', 'Lourd'], price: [0, 3000, 7000, 14000], need: [1, 2, 3, 4], desc: '−18 % de dégâts par niveau' },
  { k: 'nit', name: 'Nitro', lv: ['Aucun', 'Installé'], price: [0, 8000], need: [1, 3], desc: 'N (ou bouton NOS) : poussée de 3 s, se recharge' },
];
const OUTFIT_COLS = [0x2b3a55, 0x1b1c20, 0xe9e9e6, 0xc8231e, 0x16a05a, 0xf0b400, 0x7d2bb8, 0xff6a00, 0x1d5fd6, 0x6b4a2e, 0x8b8f94, 0xd96aa0];
const OUTFIT_PRICE = { top: 180, bottom: 140, shoes: 90, hat: 120, glasses: 90 };
const LEVEL_UNLOCK = { 1: 'Livraisons et taxi', 2: 'Courses de rue', 3: 'Semer la police', 4: 'Poursuites' };
function fmtEur(n) { const a = Math.abs(n), c = Math.round(a * 100) % 100;   // v53 : centimes affichés quand il y en a (nourriture)
  const s = String(c ? Math.floor(Math.round(a * 100) / 100) : Math.round(a)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); return (n < 0 ? '−' : '') + s + (c ? ',' + String(c).padStart(2, '0') : '') + ' €'; }
function strHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }

const Career = {
  s: null, dirty: false, saveT: 0, prevTod: null, nitro: { charge: 1, on: false }, storage: true,
  fresh() {
    return { v: 1, money: 1500, xp: 0, cars: [{ id: 'saetta', type: 'super', color: 0, up: {} }], props: {}, outfit: null, medals: {}, streak: 0, best: 0,
      stats: { done: 0, failed: 0, earned: 0, days: 0 }, hint: true, guns: { pistol: 60 }, gunOwn: { pistol: true }, pistol0: true };   // v33 : pistolet porté à la ceinture dès le départ (60 balles)
  },
  init() {
    this.s = this.fresh();
    try { this.s = SaveSys.boot(this.fresh()); } catch (e) { this.storage = false; }   // v47 : carrières multiples (l'ancienne sauvegarde devient « Ma carrière »)
    this.normalize();
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('pagehide', () => { this.save(); if (typeof MailSave !== 'undefined') MailSave.push(true, true); });
      // téléphones : l'onglet passe en arrière-plan sans « pagehide » quand on change d'appli
      if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { this.save(); if (typeof MailSave !== 'undefined' && MailSave.dirty) MailSave.push(true, true); } });
    }
  },
  normalize() {
    if (typeof SaveSchema !== 'undefined') SaveSchema.migrate(this.s);   // v53 : format des sauvegardes versionné
    if (!this.s.cars.some(c => c.id === 'saetta')) this.s.cars.unshift({ id: 'saetta', type: 'super', color: 0, up: {} });
    this.s.stats = Object.assign(this.fresh().stats, this.s.stats);
    if (!this.s.pistol0) { this.s.pistol0 = true; const g = this.s.guns || (this.s.guns = {}), o = this.s.gunOwn || (this.s.gunOwn = {}); if (!o.pistol && !(g.pistol > 0)) g.pistol = 60; o.pistol = true; }   // v33 : anciennes parties : le pistolet est offert une fois
  },
  save() {
    this.dirty = false;
    // heure et météo du monde : on reprend la partie au même moment de la journée
    if (typeof Game !== 'undefined' && Game.started && isFinite(Game.tod)) { this.s.tod = Math.round(Game.tod * 1000) / 1000; this.s.weather = Game.weather && Game.weather.state; }
    if (typeof Game !== 'undefined' && Game.started) { SaveSys.capture(this.s); this.s.updated = Date.now(); }
    if (!this.s.id) { this.s.id = SaveSys.newId(); this.s.name = this.s.name || 'Ma carrière'; SaveSys.activeId = this.s.id; }
    if (!SaveSys.store(this.s)) this.storage = false;
    if (typeof MailSave !== 'undefined' && this.s.updated) MailSave.touch();
    SaveSys.queueCloud();
  },
  touch() { this.dirty = true; },
  /* reprend l'heure et la météo enregistrées (appelé au lancement) */
  restoreWorld(G) {
    if (typeof this.s.tod === 'number' && isFinite(this.s.tod)) { G.tod = mod(this.s.tod, 24); this.prevTod = G.tod; }
    const W = G.weather; if (W && ['clair', 'nuageux', 'pluie'].includes(this.s.weather)) { W.state = this.s.weather; G.applyWeather(); W.cloud = W.tCloud; W.rain = W.tRain; }
  },
  reset() { const id = this.s.id, name = this.s.name, prof = this.s.profile; this.s = this.fresh(); if (typeof SaveSchema !== 'undefined') SaveSchema.stampNew(this.s, prof); this.s.id = id; this.s.name = name; this.save(); },
  /* ---------- niveaux ---------- */
  need(L) { return 600 + 400 * (L - 1); },                 // XP pour passer du niveau L à L+1
  levelOf(xp) { let L = 1, r = xp; while (r >= this.need(L) && L < 60) { r -= this.need(L); L++; } return { L, r, n: this.need(L) }; },
  get level() { return this.levelOf(this.s.xp).L; },
  get money() { return this.s.money; },
  can(n) { return this.s.money >= n; },
  spend(n, why) {
    if (n <= 0) return true;
    if (this.s.money < n) { UIHooks.toast('Pas assez d\'argent : il manque ' + fmtEur(n - this.s.money)); return false; }
    this.s.money -= n; this.touch(); HUDc.pop(-n, why); return true;
  },
  /* gain d'argent et de réputation ; annonce des niveaux franchis */
  earn(money, xp, why) {
    const L0 = this.level;
    money = Math.round(money); xp = Math.round(xp || 0);
    this.s.money += money; this.s.xp += xp; if (money > 0) this.s.stats.earned += money; this.touch();
    if (money) HUDc.pop(money, why);
    const L1 = this.level;
    if (L1 > L0 && typeof SaveSys !== 'undefined') setTimeout(() => SaveSys.remindFile(), 4000);   // v49 : niveau gagné : bon moment pour enregistrer le fichier
    if (L1 > L0) { const un = []; for (let L = L0 + 1; L <= L1; L++) if (LEVEL_UNLOCK[L]) un.push(LEVEL_UNLOCK[L]); for (const t in CAR_LEVEL) if (CAR_LEVEL[t] > L0 && CAR_LEVEL[t] <= L1) un.push(CAR_TYPES[t].name); HUDc.levelUp(L1, un); }
    return L1 > L0;
  },
  /* ---------- voitures ---------- */
  carRec(id) { return id ? this.s.cars.find(c => c.id === id) : null; },
  ownedCar(G) { return this.carRec(G.player && G.player.ownId); },
  addCar(type, color) { const rec = { id: type + '_' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), type, color, up: {} }; this.s.cars.push(rec); this.touch(); return rec; },
  /* améliorations appliquées aux paramètres physiques (à partir des valeurs d'origine) */
  applyCar(veh) {
    if (!veh) return;
    const rec = this.carRec(veh.ownId), u = rec ? rec.up : {};
    if (!veh._base) veh._base = { maxT: veh.maxT, brakeF: veh.brakeF, grip: veh.grip, cornerF: veh.cornerF, cornerR: veh.cornerR };
    const b = veh._base, e = u.eng || 0, br = u.brk || 0, t = u.tyr || 0, a = u.arm || 0;
    veh.maxT = b.maxT * (1 + 0.12 * e); veh.brakeF = b.brakeF * (1 + 0.15 * br);
    veh.grip = b.grip * (1 + 0.05 * t); veh.cornerF = b.cornerF * (1 + 0.04 * t); veh.cornerR = b.cornerR * (1 + 0.04 * t);
    veh.dmgK = 1 - 0.18 * a; veh.nitro = !!u.nit;
    if (!veh.boostSet) veh.boost = 1;
  },
  buyUpgrade(G, k, lvl) {
    const rec = this.ownedCar(G), U = UPGRADES.find(x => x.k === k); if (!rec || !U) return false;
    const cur = rec.up[k] || 0; if (lvl <= cur || lvl >= U.price.length) return false;
    if (this.level < U.need[lvl]) { UIHooks.toast('Niveau ' + U.need[lvl] + ' requis'); return false; }
    let cost = 0; for (let l = cur + 1; l <= lvl; l++) cost += U.price[l];
    if (!this.spend(cost, U.name)) return false;
    rec.up[k] = lvl; this.applyCar(G.player); UIHooks.toast(U.name + ' : ' + U.lv[lvl]); Sfx.crash && Sfx.crash(0.04);
    return true;
  },
  carValue(type) { return CAR_PRICE[type] || 15000; },
  /* nitro : maintenu avec N (ou le bouton tactile NOS) */
  preDrive(G, dt) {
    const v = G.player, N = this.nitro;
    const want = G.mode === 'car' && v.nitro && (Input.keys.KeyN || Input.touch.nitro) && N.charge > 0.02 && !(typeof Missions !== 'undefined' && Missions.hold);
    if (want) { N.charge = Math.max(0, N.charge - dt / 3); v.boost = 1.6; N.on = true; }
    else { if (N.on) v.boost = 1; N.on = false; N.charge = Math.min(1, N.charge + dt / 14); }
  },
  /* ---------- propriétés ---------- */
  propKinds: { house: ['maison', 52000, 0.025], house2: ['maison à étage', 74000, 0.025], shop: ['commerce', 88000, 0.04], lobby: ['appartement', 61000, 0.03], warehouse: ['entrepôt', 118000, 0.035] },
  forSale(b) { return !!(b && b.acc && this.propKinds[b.acc.kind] && !b.station && strHash('p' + b.id) < 0.075); },
  propInfo(b) {
    const K = this.propKinds[b.acc.kind]; const zone = World.zoneOf(b.x, b.z);
    const zf = { rich: 1.8, downtown: 1.4, city: 1.1, suburb: 0.9, industrial: 0.8 }[zone] || 1;
    const sf = clamp(Math.sqrt((b.w * b.d) / 140), 0.75, 1.8) * clamp(Math.sqrt((b.h || 8) / 8), 0.9, 1.4);
    const price = Math.round(K[1] * zf * sf / 500) * 500;
    return { name: K[0], price, income: Math.round(price * K[2] / 10) * 10 };
  },
  ownsProp(b) { return !!(b && (this.s.props[b.id] || (this.s.home && this.s.home.id === b.id))); },   // v45 : le logement de départ compte comme chez toi
  buyProp(b) {
    if (!this.forSale(b) || this.ownsProp(b)) return false;
    const I = this.propInfo(b);
    if (!this.spend(I.price, 'Achat : ' + I.name)) return false;
    this.s.props[b.id] = { x: Math.round(b.x), z: Math.round(b.z), name: I.name, income: I.income, price: I.price };
    this.earn(0, 150); UIHooks.toast(I.name[0].toUpperCase() + I.name.slice(1) + ' achetée : +' + fmtEur(I.income) + ' par jour');
    return true;
  },
  income() { let s = 0; for (const k in this.s.props) s += this.s.props[k].income; return s; },
  /* ---------- tenue ---------- */
  defaultOutfit() { return { top: 0x2b3a55, bottom: 0x1b1c20, shoes: 0xf0f0ee, hat: '', hatCol: 0x1b1c20, glasses: false }; },
  applyOutfit(o) {
    o = o || this.s.outfit || this.defaultOutfit(); const a = Foot.app; if (!a || !Foot.crowd) return;
    a.top = o.top; a.sleeve = o.top; a.bottom = o.bottom; a.legLow = o.bottom; a.shoes = o.shoes; a.hat = o.hat; a.hatCol = o.hatCol; a.glasses = !!o.glasses;
    // v55 : coupe des vêtements (manches, manteau, robe, short, jupe), écharpe, sac
    a.coat = !!o.coat; a.skirt = false; a.skirtCol = o.bottom;
    if (o.sleeves === 'short' && !o.coat) a.sleeve = a.skin;
    if (o.dress) { a.skirt = true; a.skirtCol = o.top; a.bottom = a.skin; a.legLow = a.skin; }
    else if (o.legs === 'short') a.legLow = a.skin;
    else if (o.legs === 'skirt') { a.skirt = true; a.skirtCol = o.bottom; a.bottom = a.skin; a.legLow = a.skin; }
    a.scarf = !!o.scarf; a.scarfCol = o.scarfCol || 0x8b2020; a.backpack = o.bag === 'backpack'; a.bag = o.bag === 'bag'; a.bagCol = o.bagCol || 0x333333;
    if (a.hat === 'cap' && (a.hairStyle === 'bun' || a.hairStyle === 'curly')) a.hairStyle = 'short';
    const cr = Foot.crowd;
    if (cr.writeLook && cr.people && cr.people[0]) cr.writeLook(0, a); else if (cr.release) { cr.release(0); cr.alloc(a); }
    Foot.pose(0);
  },
  /* ---------- boucle ---------- */
  update(dt, G) {
    if (G.started && !G.paused) this.s.play = (this.s.play || 0) + dt;   // temps de jeu (v47)
    if (typeof SaveSys !== 'undefined') { SaveSys.update(dt); SaveSys.fileTick(dt); }
    if (typeof MailSave !== 'undefined') MailSave.update(dt);
    if (typeof Life !== 'undefined') Life.update(dt, G);   // v53 : faim, bonus
    // nouveau jour de jeu : revenus des propriétés
    const t = G.tod;
    if (this.prevTod !== null && this.prevTod > 20 && t < 4) {
      this.s.stats.days++; const inc = this.income();
      if (inc > 0) this.earn(inc, 0, 'Revenus de tes biens');
      this.touch();
    }
    this.prevTod = t;
    this.saveT -= dt; if (this.saveT <= 0) { this.saveT = 4; this.save(); }   // toutes les 4 s : progression, heure et météo
  },
  /* amende quand la police t'arrête */
  busted() { const f = Math.min(2000, Math.round(this.s.money * 0.05)); this.lastFine = f; if (f > 0) { this.s.money -= f; this.touch(); HUDc.pop(-f, 'Amende'); } this.s.streak = 0; },
};

/* ------------------------- affichage argent / niveau ------------------------- */
const HUDc = {
  el: null, _m: null, _x: null,
  init() {
    if (HEADLESS) return;
    const $ = (id) => document.getElementById(id);
    this.el = { cash: $('cash-v'), lvl: $('lvl'), xp: $('xpb'), pop: $('cash-pop'), up: $('lvlup'), nb: $('nitro-b'), nbw: $('nitro'), bn: $('b-nitro') };
  },
  update(G) {
    const E = this.el; if (!E || !E.cash) return;
    const s = Career.s;
    if (this._m !== s.money) { this._m = s.money; E.cash.textContent = fmtEur(s.money); }
    if (this._x !== s.xp) { this._x = s.xp; const L = Career.levelOf(s.xp); E.lvl.textContent = 'Niv. ' + L.L; E.xp.style.transform = 'scaleX(' + (L.r / L.n).toFixed(3) + ')'; }
    const nit = G.mode === 'car' && G.player.nitro;
    if (E.nbw && this._n !== nit) { this._n = nit; E.nbw.style.display = nit ? '' : 'none'; if (E.bn) E.bn.style.display = nit ? '' : 'none'; }
    if (nit && E.nb) { const c = Career.nitro.charge.toFixed(2); if (this._nc !== c) { this._nc = c; E.nb.style.transform = 'scaleX(' + c + ')'; } }
  },
  pop(n, why) {
    if (HEADLESS || !this.el || !this.el.pop) return;
    const p = this.el.pop; p.textContent = (n > 0 ? '+' : '') + fmtEur(n) + (why ? '  ·  ' + why : ''); p.classList.toggle('neg', n < 0);
    p.classList.remove('show'); void p.offsetWidth; p.classList.add('show');
  },
  levelUp(L, un) {
    UIHooks.toast('Niveau ' + L + ' atteint');
    if (HEADLESS || !this.el || !this.el.up) return;
    const u = this.el.up; u.innerHTML = '<b>Niveau ' + L + '</b>' + (un.length ? '<span>Débloqué : ' + un.join(' · ') + '</span>' : '');
    u.classList.remove('show'); void u.offsetWidth; u.classList.add('show'); clearTimeout(this._lt); this._lt = setTimeout(() => u.classList.remove('show'), 4200);
    Sfx.chime && Sfx.chime(2);
  },
};

/* ------------------------- fenêtre de boutique ------------------------- */
const Shop = {
  isOpen: false, build: null, onClose: null,
  open(title, build, onClose) {
    if (HEADLESS) return;
    this.build = build; this.onClose = onClose || null; this.title = title;
    document.getElementById('s-title').textContent = title;
    this.refresh();
    document.getElementById('shop').classList.add('show'); this.isOpen = true; Game.paused = true;
  },
  refresh() {
    if (!this.build) return;
    const body = document.getElementById('s-body'); body.innerHTML = '';
    document.getElementById('s-money').textContent = 'Argent : ' + fmtEur(Career.money) + '  ·  Niveau ' + Career.level;
    this.build(body);
  },
  close() {
    const el = document.getElementById('shop'); if (el) el.classList.remove('show');
    if (this.isOpen && this.onClose) this.onClose();
    this.isOpen = false; this.build = null; Game.paused = BigMap.open || document.getElementById('menu').classList.contains('show');
  },
  /* aides de construction */
  row(body, label) { const r = document.createElement('div'); r.className = 'row'; const l = document.createElement('div'); l.textContent = label; r.appendChild(l); const c = document.createElement('div'); c.className = 'seg'; r.appendChild(c); body.appendChild(r); return c; },
  item(parent, title, sub, price, onClick, state) {
    const b = document.createElement('button'); b.className = 'dcar' + (state === 'owned' ? ' own' : '');
    const pr = price === null ? '' : (state === 'owned' ? 'Possédé' : state === 'locked' ? '' : fmtEur(price));
    b.innerHTML = '<b>' + title + (pr ? '<em>' + pr + '</em>' : '') + '</b>' + (sub ? '<span>' + sub + '</span>' : '');
    if (state === 'locked' || (price && price > Career.money && state !== 'owned')) b.classList.add('off');
    b.onclick = () => { onClick(); this.refresh(); };
    parent.appendChild(b); return b;
  },
  swatches(parent, cols, cur, on) {
    for (const c of cols) { const b = document.createElement('button'); b.className = 'swatch' + (c === cur ? ' sel' : ''); b.style.background = '#' + c.toString(16).padStart(6, '0'); b.onclick = () => { on(c); this.refresh(); }; parent.appendChild(b); }
  },
};

/* ------------------------- garage : réparation, peinture, tuning ------------------------- */
const Tuning = {
  /* v19 : pneus crevés et vitres brisées comptés dans la réparation (90 € par pneu, 120 € par vitre) */
  damageOf(G) { const g = G.car && (G.car.root || (G.car.mm && G.car.mm.group)); const D = g && g.userData && g.userData.dmg; if (!D) return 0; return D.tflat.reduce((a, b) => a + b, 0) * 90 + D.glass.reduce((a, b) => a + b, 0) * 120 + this.bodyCost(D); },
  /* v24 : carrosserie (bosses par zone, feux, pare-chocs) */
  bodyCost(D) { const S = D.cr; if (!S) return 0; let c = 0; for (const z of S.zone) c += z * 260; if (S.lamps) for (const L of S.lamps.values()) if (L.broken) c += 70; c += (S.fell[0] + S.fell[1]) * 180; return Math.round(c / 10) * 10; },
  repairCost(v) { const ex = typeof Game !== 'undefined' && v === Game.player ? this.damageOf(Game) : 0; return v.health >= 99.5 && !ex ? 0 : (v.health >= 99.5 ? 0 : Math.max(60, Math.round((100 - v.health) * 14 / 10) * 10)) + ex; },
  repair(G) {
    const v = G.player, c = this.repairCost(v); if (!c) return true;
    if (!Career.spend(c, 'Réparation')) return false;
    v.health = 100;
    const g = G.car && (G.car.root || (G.car.mm && G.car.mm.group)); if (g && typeof CarDmg !== 'undefined') { CarDmg.reset(g); v.flat = null; }
    return true;
  },
  paint(G, hex) {
    if (!Career.spend(350, 'Peinture')) return false;
    if (G.car.mats) { const i = PAINTS.findIndex(p => p.hex === hex); if (i >= 0) G.setPaint(i); else G.car.mats.paint.color.setHex(hex); }
    else if (G.car.mm) G.car.mm.u.uPaint.value.setHex(hex);
    const rec = Career.ownedCar(G); if (rec) { rec.color = G.car.mats ? Game.paint : hex; Career.touch(); }
    // la police perd ta trace si elle ne t'a pas vu entrer
    if (Wanted.stars > 0 && !(Wanted.lostT < 0)) Wanted.clear('Nouvelle couleur : la police a perdu ta trace');
    return true;
  },
  keepCost(G) { return Math.round(Career.carValue(G.car.type || 'super') * 0.3 / 100) * 100; },
  keep(G) {
    if (G.player.ownId || G.car.type === 'police' || G.car.type === 'bus') return false;
    const c = this.keepCost(G); if (!Career.spend(c, 'Papiers du véhicule')) return false;
    const col = G.car.mm ? G.car.mm.u.uPaint.value.getHex() : 0xc8231e;
    const rec = Career.addCar(G.car.type, col); G.player.ownId = rec.id; Career.applyCar(G.player);
    UIHooks.toast(CAR_TYPES[G.car.type].name + ' ajoutée à ton garage'); return true;
  },
  open(G) {
    Shop.open('Garage', (body) => {
      const v = G.player, rc = this.repairCost(v);
      const r1 = Shop.row(body, 'Atelier');
      Shop.item(r1, rc ? 'Réparer' : 'Carrosserie en bon état', rc ? 'État : ' + Math.round(v.health) + ' %' : '', rc || null, () => this.repair(G));
      const rec = Career.ownedCar(G);
      if (!rec && G.car.type !== 'police') Shop.item(r1, 'Garder ce véhicule', 'Papiers à ton nom : il rejoint ton garage et peut être amélioré', this.keepCost(G), () => this.keep(G));
      const r2 = Shop.row(body, 'Peinture (350 €' + (Wanted.stars ? ', fait perdre ta trace si la police ne t\'a pas vu' : '') + ')');
      const cur = G.car.mats ? PAINTS[Game.paint].hex : G.car.mm ? G.car.mm.u.uPaint.value.getHex() : 0;
      Shop.swatches(r2, PAINTS.map(p => p.hex).slice(0, 10), cur, (c) => this.paint(G, c));
      if (!rec) { const r3 = Shop.row(body, 'Améliorations'); const n = document.createElement('p'); n.className = 'help'; n.textContent = 'Les améliorations sont réservées aux voitures de ton garage (achète-la à la concession ou garde-la ici).'; r3.appendChild(n); return; }
      for (const U of UPGRADES) {
        const cur2 = rec.up[U.k] || 0, r = Shop.row(body, U.name + ' — ' + U.lv[cur2] + ' (' + U.desc + ')');
        for (let l = 1; l < U.lv.length; l++) {
          const locked = Career.level < U.need[l];
          if (l <= cur2) Shop.item(r, U.lv[l], '', U.price[l], () => {}, 'owned');
          else Shop.item(r, U.lv[l], locked ? 'Niveau ' + U.need[l] + ' requis' : '', U.price[l], () => Career.buyUpgrade(G, U.k, l), locked ? 'locked' : '');
        }
      }
    });
  },
};

/* ------------------------- boutique de vêtements ------------------------- */
const Clothes = {
  draft: null,
  cost(o, base) { let c = 0; for (const k of ['top', 'bottom', 'shoes', 'glasses']) if (o[k] !== base[k]) c += OUTFIT_PRICE[k]; if (o.hat !== base.hat || (o.hat && o.hatCol !== base.hatCol)) c += OUTFIT_PRICE.hat; return c; },
  buy(o) {
    const base = Career.s.outfit || Career.defaultOutfit(), c = this.cost(o, base);
    if (!c) return true;
    if (!Career.spend(c, 'Vêtements')) return false;
    Career.s.outfit = Object.assign({}, o); Career.applyOutfit(); Career.touch(); return true;
  },
  open(G) {
    const base = Career.s.outfit || Career.defaultOutfit(); this.draft = Object.assign({}, base);
    const preview = () => Career.applyOutfit(this.draft);
    Shop.open('Boutique de vêtements', (body) => {
      const d = this.draft;
      Shop.swatches(Shop.row(body, 'Haut (' + OUTFIT_PRICE.top + ' €)'), OUTFIT_COLS, d.top, (c) => { d.top = c; preview(); });
      Shop.swatches(Shop.row(body, 'Pantalon (' + OUTFIT_PRICE.bottom + ' €)'), OUTFIT_COLS, d.bottom, (c) => { d.bottom = c; preview(); });
      Shop.swatches(Shop.row(body, 'Chaussures (' + OUTFIT_PRICE.shoes + ' €)'), [0xf0f0ee, 0x1b1c20, 0x6b4a2e, 0xc8231e, 0x1d5fd6, 0x8b8f94], d.shoes, (c) => { d.shoes = c; preview(); });
      const rh = Shop.row(body, 'Couvre-chef (' + OUTFIT_PRICE.hat + ' €)');
      for (const [k, n] of [['', 'Aucun'], ['cap', 'Casquette'], ['beanie', 'Bonnet']]) { const b = document.createElement('button'); b.textContent = n; if (d.hat === k) b.classList.add('sel'); b.onclick = () => { d.hat = k; preview(); Shop.refresh(); }; rh.appendChild(b); }
      if (d.hat) Shop.swatches(Shop.row(body, 'Couleur du couvre-chef'), OUTFIT_COLS, d.hatCol, (c) => { d.hatCol = c; preview(); });
      const rg = Shop.row(body, 'Lunettes de soleil (' + OUTFIT_PRICE.glasses + ' €)');
      for (const [k, n] of [[false, 'Sans'], [true, 'Avec']]) { const b = document.createElement('button'); b.textContent = n; if (!!d.glasses === k) b.classList.add('sel'); b.onclick = () => { d.glasses = k; preview(); Shop.refresh(); }; rg.appendChild(b); }
      const c = this.cost(d, Career.s.outfit || Career.defaultOutfit());
      const ra = Shop.row(body, c ? 'Total : ' + fmtEur(c) : 'Aucun changement');
      Shop.item(ra, 'Acheter la tenue', 'Visible à pied, dans la rue et les bâtiments', c || null, () => { if (this.buy(d)) { UIHooks.toast('Nouvelle tenue'); Shop.close(); } });
    }, () => Career.applyOutfit());   // fermer sans acheter : on remet la tenue actuelle
  },
};

/* ------------------------- achat d'une propriété ------------------------- */
const Property = {
  /* porte d'un bâtiment à vendre ou possédé, à portée du joueur à pied */
  doorNear(G) {
    if (G.mode !== 'foot') return null;
    let best = null, bd = 2.6;
    Streamer.forDoors(Foot.pos.x, Foot.pos.z, 3, d => { const dd = Math.hypot(d.x - Foot.pos.x, d.z - Foot.pos.z); if (dd < bd && (Career.forSale(d.b) || Career.ownsProp(d.b))) { bd = dd; best = d; } });
    return best;
  },
  label(d) {
    if (Career.ownsProp(d.b)) return Home.is(d.b) ? 'Entrer dans ton studio' : 'Entrer chez toi';
    const I = Career.propInfo(d.b); return 'À vendre : ' + I.name + ' ' + fmtEur(I.price) + ' (rapporte ' + fmtEur(I.income) + '/jour)';
  },
  open(G, d) {
    const I = Career.propInfo(d.b);
    if (HEADLESS) { Career.buyProp(d.b); return; }
    Shop.open('Propriété à vendre', (body) => {
      const r = Shop.row(body, I.name[0].toUpperCase() + I.name.slice(1) + ' — ' + kindName(d.b.acc.kind));
      if (Career.ownsProp(d.b)) Shop.item(r, 'Elle est à toi', 'Revenus : ' + fmtEur(I.income) + ' par jour de jeu', null, () => {}, 'owned');
      else Shop.item(r, 'Acheter', 'Rapporte ' + fmtEur(I.income) + ' chaque jour de jeu (≈ 24 min à vitesse normale)', I.price, () => { if (Career.buyProp(d.b)) setTimeout(() => Shop.close(), 700); });
      Shop.item(r, 'Visiter', 'Entrer dans le bâtiment', null, () => { Shop.close(); G.startEnter(d); });
    });
  },
  /* panneaux « À VENDRE » / « CHEZ TOI » devant les portes concernées (pool réutilisé) */
  pool: [], mats: null, t: 0,
  init(scene) {
    if (this.mats) return;
    const mk = (txt, bg) => {
      const c = makeCanvas(256, 128), g = c.getContext ? c.getContext('2d') : null;
      if (g) { g.fillStyle = bg; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(8, 8, 240, 112); g.fillStyle = '#fff'; g.font = 'bold 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 128, 66); }
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide });
    };
    this.mats = { sale: mk('À VENDRE', '#1f8a4c'), own: mk('CHEZ TOI', '#1d5fbf') };
    this.post = new THREE.MeshLambertMaterial({ color: 0xe8e8e8 });
    const panel = new THREE.PlaneGeometry(1.3, 0.65); panel.translate(0, 1.85, 0);
    const post = new THREE.BoxGeometry(0.07, 1.6, 0.07); post.translate(0, 0.8, 0);
    this.group = new THREE.Group(); scene.add(this.group);
    for (let i = 0; i < 10; i++) { const g = new THREE.Group(), p = new THREE.Mesh(panel, this.mats.sale), q = new THREE.Mesh(post, this.post); q.castShadow = true; g.add(p, q); g.visible = false; this.group.add(g); this.pool.push({ g, p }); }
  },
  warm(add) { if (!this.mats) return; for (const k of ['sale', 'own']) { const g = new THREE.Group(); g.add(new THREE.Mesh(this.pool[0].p.geometry, this.mats[k]), new THREE.Mesh(this.pool[0].g.children[1].geometry, this.post)); add(g, 70); } },
  update(dt, G) {
    if (!this.mats) return;
    this.group.visible = G.mode !== 'interior';
    this.t -= dt; if (this.t > 0) return; this.t = 0.5;
    const P = G.focusPos(), L = [];
    Streamer.forDoors(P.x, P.z, 180, d => { if (Career.forSale(d.b) || Career.ownsProp(d.b)) L.push(d); });
    L.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
    for (let i = 0; i < this.pool.length; i++) {
      const s = this.pool[i], d = L[i];
      if (!d) { s.g.visible = false; continue; }
      const b = d.b, own = Career.ownsProp(b);
      // panneau planté à côté de la porte, tourné vers la rue
      const nx = d.x - b.x, nz = d.z - b.z, nl = Math.hypot(nx, nz) || 1, ox = nx / nl, oz = nz / nl;
      const sx = d.x + ox * 1.6 - oz * 1.8, sz = d.z + oz * 1.6 + ox * 1.8;
      s.g.position.set(sx, World.heightAt(sx, sz), sz); s.g.rotation.y = Math.atan2(ox, oz); s.p.material = own ? this.mats.own : this.mats.sale; s.g.visible = true;
    }
  },
};
