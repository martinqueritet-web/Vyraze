/* =====================================================================
   Module 07z (v53) : vie quotidienne : sauvegardes versionnées, identité du personnage, nourriture
   1) SaveSchema : chaque carrière porte un numéro de version de format (schema). Au chargement, les
      migrations manquantes sont appliquées dans l'ordre ; elles AJOUTENT des champs (jamais de suppression),
      sont idempotentes (version déjà atteinte = rien à faire), et une copie de sécurité de la carrière est
      gardée sur l'appareil avant chaque migration (asphalte.backup.<id>.v<n>). En cas d'erreur : on revient à
      la copie (rollback) et le jeu continue avec les données d'avant.
   2) Profile / CharCreate : identité du personnage (prénom, nom, sexe, peau, cheveux, coiffure, barbe, taille,
      tenue, accessoires), distincte du pseudo en ligne. Écran de création au premier lancement d'une NOUVELLE
      carrière ; les anciens joueurs gardent leur personnage (bouton « Modifier mon personnage » s'ils veulent).
   3) Nourriture : catalogue central (FOOD_ITEMS), commerces (cafés, restaurants, supérettes) avec horaires,
      achat centralisé (Economy.purchase : solde vérifié, transaction enregistrée), sac de nourriture,
      consommation animée, effets : vie, faim, bonus temporaires (café, boisson énergisante, repas).
   ===================================================================== */
const SAVE_SCHEMA = 2;   // premier format versionné (les suivants : SaveSchema.latest())
const SaveSchema = {
  migrations: [
    { v: 2, name: 'identité du personnage, nourriture, faim, bonus, achats', up(s) {
      const legacy = (s.updated || 0) > 0 || (s.xp || 0) > 0 || (s.play || 0) > 30 || !!s.world || (s.stats && s.stats.done > 0) || (s.money !== undefined && s.money !== 1500);
      if (s.profile === undefined) s.profile = legacy ? { legacy: true, firstName: '', lastName: '', gender: null, appearance: null, hairstyle: null, clothing: s.outfit ? Object.assign({}, s.outfit) : null, accessories: null, nickname: String(s.name || 'Joueur').slice(0, 24), created: s.created || null } : null;
      if (!s.food || typeof s.food !== 'object') s.food = {};
      if (!isFinite(s.hunger)) s.hunger = 100;
      if (!Array.isArray(s.buffs)) s.buffs = [];
      if (!Array.isArray(s.purchases)) s.purchases = [];
      if (legacy && !s.foodGift) { s.foodGift = true; s.food.sandwich = (s.food.sandwich || 0) + 1; s.food.water = (s.food.water || 0) + 1; }   // petit cadeau pour découvrir la nourriture
    } },
  ],
  latest() { return this.migrations.reduce((m, x) => Math.max(m, x.v), 1); },
  ls() { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } },
  version(s) { return (s && s.schema && s.schema.version) || 1; },
  migrate(s) {
    if (!s || typeof s !== 'object') return s;
    const target = this.migrations.reduce((m, x) => Math.max(m, x.v), 1), from = this.version(s); if (from >= target) return s;
    const snap = JSON.stringify(s);
    // copie de sécurité (une seule par version de départ, jamais écrasée)
    const L = this.ls(); if (L && s.id) { const k = 'asphalte.backup.' + s.id + '.v' + from; try { if (!L.getItem(k)) L.setItem(k, snap); } catch (e) { } }
    try {
      if (!s.schema) s.schema = { version: 1, migrationHistory: [], lastMigrationDate: null };
      if (!Array.isArray(s.schema.migrationHistory)) s.schema.migrationHistory = [];
      for (const m of this.migrations) {
        if (m.v <= s.schema.version) continue;
        m.up(s);
        const d = new Date().toISOString(); s.schema.version = m.v; s.schema.lastMigrationDate = d; s.schema.migrationHistory.push({ version: m.v, name: m.name, date: d });
      }
    } catch (e) {
      // rollback : on remet exactement la carrière d'avant
      const o = JSON.parse(snap); for (const k of Object.keys(s)) delete s[k]; Object.assign(s, o);
      s.schemaError = String(e && e.message || e).slice(0, 120);
      if (typeof console !== 'undefined') console.warn('migration annulée', e);
    }
    return s;
  },
  /* carrière créée maintenant : déjà au dernier format, personnage à créer */
  stampNew(s, keepProfile) {
    delete s.schema; s.updated = 0; this.migrate(s);   // carrière neuve : toutes les migrations, sans profil hérité
    s.profile = keepProfile || null; s.hunger = 100; s.buffs = [];
    return s;
  },

  backups(id) { const L = this.ls(), out = []; if (!L) return out; try { for (let i = 0; i < L.length; i++) { const k = L.key(i); if (k && k.startsWith('asphalte.backup.' + id + '.')) out.push(k); } } catch (e) { } return out; },
};

/* ---------------------------------------------------------------- identité */
const PROFILE_HAIRSTYLES = [['short', 'Courts'], ['long', 'Longs'], ['bun', 'Chignon'], ['curly', 'Bouclés'], ['none', 'Rasés']];
const Profile = {
  get() { return Career.s && Career.s.profile; },
  needsCreation() { return !!(Career.s && Career.s.profile === null); },
  nickname() { const p = this.get(); return (p && p.nickname) || (Career.s && Career.s.name) || 'Joueur'; },
  fullName() { const p = this.get(); return p && (p.firstName || p.lastName) ? (p.firstName + ' ' + p.lastName).trim() : ''; },
  /* applique l'apparence enregistrée au personnage (sans toucher à ce qui n'est pas défini) */
  applyLook(prof) {
    prof = prof || this.get(); if (!prof || !prof.appearance || typeof Foot === 'undefined' || !Foot.app) return;
    const a = Foot.app, A = prof.appearance;
    const shapeChanged = (prof.gender === 'f') !== !!a.female || Math.abs((A.height || a.height) - a.height) > 0.005 || (A.build && Math.abs(A.build - a.build) > 0.005);
    a.female = prof.gender === 'f'; if (A.height) a.height = A.height; if (A.build) a.build = A.build;
    if (A.skin !== undefined) { a.skin = A.skin; a.lip = shade(a.skin, a.female ? 0.62 : 0.74); }
    if (A.hair !== undefined) a.hair = A.hair;
    if (prof.hairstyle) a.hairStyle = prof.hairstyle;
    a.beard = !a.female && !!A.beard;
    if (shapeChanged && Foot.crowd && Foot.crowd.release) { try { Foot.crowd.release(0); Foot.crowd.alloc(a); } catch (e) { } }
  },
  defaultAppearance() { const a = Foot.app || {}; return { skin: a.skin || 0xdcab84, hair: a.hair || 0x2b1d14, height: a.height || 1.8, build: a.build || 1.02, beard: !!a.beard }; },
};

const CharCreate = {
  draft: null, open: false,
  show(fromMenu) {
    if (HEADLESS || typeof document === 'undefined') return;
    const el = document.getElementById('cc'); if (!el) return;
    const p = Profile.get(), a = Foot.app || {};
    this.draft = {
      firstName: (p && p.firstName) || '', lastName: (p && p.lastName) || '', gender: (p && p.gender) || (a.female ? 'f' : 'm'),
      appearance: Object.assign(Profile.defaultAppearance(), (p && p.appearance) || {}), hairstyle: (p && p.hairstyle) || a.hairStyle || 'short',
      outfit: Object.assign({}, Career.s.outfit || Career.defaultOutfit()), nickname: (p && p.nickname) || Career.s.name || '',
    };
    this.fromMenu = !!fromMenu; this.open = true; this.snapshot = { app: Object.assign({}, a), outfit: Career.s.outfit ? Object.assign({}, Career.s.outfit) : null };
    if (typeof UI !== 'undefined' && document.getElementById('menu').classList.contains('show')) UI.toggleMenu();
    Game.paused = true; el.hidden = false; document.body.classList.add('cc-on');
    // le personnage se tourne vers la caméra
    this.yaw0 = Foot.yaw; { const c = Game.camera && Game.camera.position; Foot.yaw = c ? Math.atan2(c.x - Foot.pos.x, c.z - Foot.pos.z) : (Cam.footYaw || 0) + Math.PI; } if (Foot.model && !Foot.rag) Foot.model.rotation.set(0, Foot.yaw, 0);
    this.render(); this.preview();
  },
  preview() {
    const d = this.draft; if (!d) return;
    Profile.applyLook({ gender: d.gender, appearance: d.appearance, hairstyle: d.hairstyle });
    Career.applyOutfit(d.outfit);
  },
  render() {
    const el = document.getElementById('cc-body'); if (!el) return; const d = this.draft;
    const sw = (k, cols, cur) => '<div class="cc-sw" data-k="' + k + '">' + cols.map(c => '<button type="button" style="background:#' + c.toString(16).padStart(6, '0') + '" class="' + (c === cur ? 'sel' : '') + '" data-v="' + c + '" aria-label="couleur"></button>').join('') + '</div>';
    const seg = (k, opts, cur) => '<div class="cc-seg" data-k="' + k + '">' + opts.map(([v, t]) => '<button type="button" data-v="' + v + '" class="' + (String(cur) === String(v) ? 'sel' : '') + '">' + t + '</button>').join('') + '</div>';
    const OC = typeof OUTFIT_COLS !== 'undefined' ? OUTFIT_COLS : [0x2b3a55, 0x1b1c20, 0xc8231e, 0xf0f0ee];
    el.innerHTML = `
      <div class="cc-two"><label>Prénom<input id="cc-first" maxlength="20" autocomplete="off" value="${esc(d.firstName)}" placeholder="Prénom"></label><label>Nom<input id="cc-last" maxlength="24" autocomplete="off" value="${esc(d.lastName)}" placeholder="Nom"></label></div>
      <h4>Sexe</h4>${seg('gender', [['m', 'Homme'], ['f', 'Femme']], d.gender)}
      <h4>Peau</h4>${sw('skin', SKIN, d.appearance.skin)}
      <h4>Cheveux</h4>${sw('hair', HAIR, d.appearance.hair)}${seg('hairstyle', PROFILE_HAIRSTYLES, d.hairstyle)}
      ${d.gender === 'm' ? '<h4>Barbe</h4>' + seg('beard', [['0', 'Sans'], ['1', 'Avec']], d.appearance.beard ? '1' : '0') : ''}
      <h4>Taille : ${Math.round(d.appearance.height * 100)} cm</h4><input type="range" id="cc-h" min="${d.gender === 'f' ? 150 : 160}" max="${d.gender === 'f' ? 185 : 200}" step="1" value="${Math.round(d.appearance.height * 100)}">
      <h4>Haut</h4>${sw('top', OC, d.outfit.top)}<h4>Pantalon</h4>${sw('bottom', OC, d.outfit.bottom)}<h4>Chaussures</h4>${sw('shoes', [0xf0f0ee, 0x1b1c20, 0x6b4a2e, 0xc8231e, 0x1d5fd6, 0x8b8f94], d.outfit.shoes)}
      <h4>Accessoires</h4>${seg('hat', [['', 'Sans chapeau'], ['cap', 'Casquette'], ['beanie', 'Bonnet']], d.outfit.hat || '')}${seg('glasses', [['0', 'Sans lunettes'], ['1', 'Lunettes de soleil']], d.outfit.glasses ? '1' : '0')}
      <h4>Pseudo en ligne</h4><input id="cc-nick" maxlength="24" autocomplete="off" value="${esc(d.nickname)}" placeholder="Ce que les autres joueurs voient">
      <p class="cc-note">Ton identité (prénom, nom) reste dans ta carrière ; seul le pseudo est montré aux autres joueurs.</p>`;
    el.querySelectorAll('.cc-sw').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => { const k = g.dataset.k, v = +b.dataset.v; if (k === 'skin' || k === 'hair') d.appearance[k] = v; else d.outfit[k] = v; this.sync(); this.render(); this.preview(); }));
    el.querySelectorAll('.cc-seg').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => { const k = g.dataset.k, v = b.dataset.v;
      if (k === 'gender') { d.gender = v; d.appearance.height = v === 'f' ? 1.66 : 1.78; if (v === 'f') d.appearance.beard = false; if (v === 'f' && d.hairstyle === 'none') d.hairstyle = 'long'; }
      else if (k === 'hairstyle') d.hairstyle = v; else if (k === 'beard') d.appearance.beard = v === '1'; else if (k === 'hat') d.outfit.hat = v; else if (k === 'glasses') d.outfit.glasses = v === '1';
      this.sync(); this.render(); this.preview(); }));
    const h = el.querySelector('#cc-h'); if (h) h.oninput = () => { d.appearance.height = (+h.value) / 100; this.preview(); h.previousElementSibling.textContent = 'Taille : ' + h.value + ' cm'; };
  },
  sync() { const q = (id) => document.getElementById(id); const d = this.draft; if (q('cc-first')) d.firstName = q('cc-first').value.trim(); if (q('cc-last')) d.lastName = q('cc-last').value.trim(); if (q('cc-nick')) d.nickname = q('cc-nick').value.trim(); },
  validate() { const d = this.draft; if (!d.firstName) return 'Choisis un prénom'; if (!d.lastName) return 'Choisis un nom'; if (!d.nickname) d.nickname = d.firstName; return ''; },
  confirm() {
    this.sync(); const err = this.validate(); if (err) { const e = document.getElementById('cc-err'); if (e) e.textContent = err; return false; }
    this.save(this.draft); this.close(true); UIHooks.toast('Bienvenue, ' + this.draft.firstName + ' !'); return true;
  },
  /* enregistre le profil (utilisé aussi par les tests) — n'écrase que les champs du profil */
  save(d) {
    const s = Career.s, old = s.profile || {};
    s.profile = Object.assign({}, old, {
      legacy: !!old.legacy, firstName: String(d.firstName).slice(0, 20), lastName: String(d.lastName).slice(0, 24), gender: d.gender === 'f' ? 'f' : 'm',
      appearance: Object.assign({}, d.appearance), hairstyle: d.hairstyle, clothing: Object.assign({}, d.outfit),
      accessories: { hat: d.outfit.hat || '', glasses: !!d.outfit.glasses }, nickname: String(d.nickname || d.firstName).slice(0, 24), created: old.created || Date.now(),
    });
    s.outfit = Object.assign({}, d.outfit);
    if (!s.name || /^(Ma carrière|Carrière \d+)$/.test(s.name)) s.name = (s.profile.firstName + ' ' + s.profile.lastName).trim().slice(0, 28);
    Profile.applyLook(); Career.applyOutfit(); Career.save(); if (typeof SaveSys !== 'undefined') SaveSys.ui();
  },
  close(saved) {
    const el = document.getElementById('cc'); if (el) el.hidden = true; document.body.classList.remove('cc-on'); this.open = false;
    if (!saved && this.snapshot) { Object.assign(Foot.app, this.snapshot.app); if (Foot.crowd && Foot.crowd.release) { Foot.crowd.release(0); Foot.crowd.alloc(Foot.app); } Career.applyOutfit(); }
    Game.paused = false;
  },
  initUI() {
    if (HEADLESS || typeof document === 'undefined') return;
    const ok = document.getElementById('cc-ok'), no = document.getElementById('cc-cancel');
    if (ok) ok.onclick = () => this.confirm();
    if (no) no.onclick = () => { if (Profile.needsCreation()) { const e = document.getElementById('cc-err'); if (e) e.textContent = 'Crée ton personnage pour commencer'; return; } this.close(false); };
  },
};

/* ---------------------------------------------------------------- nourriture */
// catalogue central : prix et effets identiques dans tous les commerces
const FOOD_ITEMS = [
  // café / boulangerie
  { id: 'espresso', name: 'Expresso', description: 'Petit noir serré : moins essoufflé pendant 4 min', price: 2.5, category: 'Boissons chaudes', model: 'cup', image: '☕', consumable: true, effects: { hunger: 2, buff: 'cafe' } },
  { id: 'cappuccino', name: 'Cappuccino', description: 'Café, lait mousseux : moins essoufflé pendant 4 min', price: 3.8, category: 'Boissons chaudes', model: 'cup', image: '☕', consumable: true, effects: { hunger: 6, hp: 2, buff: 'cafe' } },
  { id: 'croissant', name: 'Croissant', description: 'Pur beurre', price: 1.6, category: 'Boulangerie', model: 'pastry', image: '🥐', consumable: true, effects: { hunger: 15, hp: 5 } },
  { id: 'sandwich', name: 'Sandwich jambon-beurre', description: 'Baguette du jour', price: 5.5, category: 'Boulangerie', model: 'sandwich', image: '🥖', consumable: true, effects: { hunger: 35, hp: 12 } },
  { id: 'cookie', name: 'Cookie', description: 'Pépites de chocolat', price: 2.2, category: 'Boulangerie', model: 'pastry', image: '🍪', consumable: true, effects: { hunger: 8, hp: 3 } },
  { id: 'juice', name: 'Jus d\'orange pressé', description: 'Vitamines', price: 4, category: 'Boissons', model: 'glass', image: '🍊', consumable: true, effects: { hunger: 6, hp: 8 } },
  // restaurant
  { id: 'burger', name: 'Burger frites', description: 'Le repas qui cale : récupère de la vie pendant 2 min', price: 13.5, category: 'Plats', model: 'plate', image: '🍔', consumable: true, effects: { hunger: 60, hp: 25, buff: 'repas' } },
  { id: 'pizza', name: 'Pizza margherita', description: 'Au feu de bois : récupère de la vie pendant 2 min', price: 12, category: 'Plats', model: 'plate', image: '🍕', consumable: true, effects: { hunger: 55, hp: 22, buff: 'repas' } },
  { id: 'steak', name: 'Steak frites', description: 'Entrecôte, frites maison : récupère de la vie pendant 2 min', price: 19, category: 'Plats', model: 'plate', image: '🥩', consumable: true, effects: { hunger: 80, hp: 35, buff: 'repas' } },
  { id: 'salad', name: 'Salade composée', description: 'Légère et fraîche', price: 10.5, category: 'Plats', model: 'plate', image: '🥗', consumable: true, effects: { hunger: 40, hp: 20 } },
  { id: 'sushi', name: 'Plateau de sushis', description: '12 pièces : récupère de la vie pendant 2 min', price: 17, category: 'Plats', model: 'plate', image: '🍣', consumable: true, effects: { hunger: 50, hp: 25, buff: 'repas' } },
  // supérette
  { id: 'water', name: 'Bouteille d\'eau', description: '50 cl', price: 0.9, category: 'Boissons', model: 'bottle', image: '💧', consumable: true, effects: { hunger: 3, hp: 4 } },
  { id: 'soda', name: 'Soda', description: 'Canette 33 cl', price: 1.6, category: 'Boissons', model: 'can', image: '🥤', consumable: true, effects: { hunger: 5, hp: 2 } },
  { id: 'energy', name: 'Boisson énergisante', description: 'Course plus rapide et souffle qui revient vite pendant 2 min', price: 2.6, category: 'Boissons', model: 'can', image: '⚡', consumable: true, effects: { hunger: 4, buff: 'energie' } },
  { id: 'chocolate', name: 'Barre chocolatée', description: 'Coup de fouet', price: 1.4, category: 'Épicerie', model: 'bar', image: '🍫', consumable: true, effects: { hunger: 12, hp: 4 } },
  { id: 'chips', name: 'Chips', description: 'Paquet 150 g', price: 2.1, category: 'Épicerie', model: 'bag', image: '🥔', consumable: true, effects: { hunger: 14, hp: 2 } },
  { id: 'apple', name: 'Pomme', description: 'Du verger', price: 0.7, category: 'Fruits', model: 'fruit', image: '🍎', consumable: true, effects: { hunger: 8, hp: 5 } },
  { id: 'banana', name: 'Banane', description: 'Énergie', price: 0.6, category: 'Fruits', model: 'fruit', image: '🍌', consumable: true, effects: { hunger: 10, hp: 4 } },
  { id: 'triangle', name: 'Sandwich triangle', description: 'Poulet crudités', price: 3.4, category: 'Épicerie', model: 'sandwich', image: '🥪', consumable: true, effects: { hunger: 28, hp: 10 } },
];
const FOOD_BY_ID = Object.fromEntries(FOOD_ITEMS.map(f => [f.id, f]));
const FOOD_BUFFS = {
  cafe: { name: 'Café', dur: 240, desc: 'moins essoufflé' },
  energie: { name: 'Énergie', dur: 120, desc: 'course plus rapide' },
  repas: { name: 'Bon repas', dur: 120, desc: 'la vie remonte' },
};
// types de commerces : catalogue et horaires (heures du jeu)
const SHOP_TYPES = {
  cafe: { label: 'Café', items: ['espresso', 'cappuccino', 'croissant', 'cookie', 'sandwich', 'juice', 'water'], hours: [6, 21] },
  resto: { label: 'Restaurant', items: ['burger', 'pizza', 'steak', 'salad', 'sushi', 'soda', 'water'], hours: [11, 24] },
  shop: { label: 'Supérette', items: ['water', 'soda', 'energy', 'chocolate', 'chips', 'triangle', 'apple', 'banana', 'juice'], hours: [0, 24] },
};
const Economy = {
  open(shopType, tod) { const T = SHOP_TYPES[shopType]; if (!T) return false; const [a, b] = T.hours; if (b - a >= 24) return true; return tod >= a && tod < b; },
  shopOf(it) {
    const k = it && it.kind, T = SHOP_TYPES[k]; if (!T) return null;
    const b = it.b || {}, bz = typeof b.biz === 'number' && typeof BIZ !== 'undefined' ? BIZ[b.biz] : null;
    return { id: 'shop_' + (b.id !== undefined ? b.id : 'x'), name: (bz && bz[0]) || (it.title || T.label).split(' — ')[0], location: { x: b.x || 0, z: b.z || 0 }, inventory: T.items.slice(), openingHours: T.hours.slice(), shopType: k };
  },
  newTx() { return 't' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); },
  /* achat centralisé : vérifie le commerce, l'horaire, le produit, la quantité et le solde ; enregistre la transaction */
  purchase(shop, itemId, qty, tod) {
    const it = FOOD_BY_ID[itemId]; qty = Math.floor(qty || 1);
    if (!shop || !it || !shop.inventory.includes(itemId)) return { ok: false, why: 'Produit indisponible ici' };
    if (!(qty >= 1 && qty <= 20)) return { ok: false, why: 'Quantité invalide' };
    if (!this.open(shop.shopType, tod === undefined ? (typeof Game !== 'undefined' ? Game.tod : 12) : tod)) return { ok: false, why: 'Fermé (' + shop.openingHours[0] + ' h – ' + (shop.openingHours[1] % 24) + ' h)' };
    const total = Math.round(it.price * qty * 100) / 100;
    if (Career.money < total) return { ok: false, why: 'Pas assez d\'argent' };
    if (!Career.spend(total, it.name)) return { ok: false, why: 'Paiement refusé' };
    const s = Career.s; s.food[itemId] = (s.food[itemId] || 0) + qty;
    const tx = { transactionId: this.newTx(), playerId: s.id || '', shopId: shop.id, itemId, quantity: qty, totalPrice: total, timestamp: Date.now() };
    s.purchases.push(tx); if (s.purchases.length > 100) s.purchases.splice(0, s.purchases.length - 100);
    Career.touch(); return { ok: true, tx };
  },
};

const Life = {
  eatT: 0, eatId: '', hungerWarn: 0, regenAcc: 0, starveAcc: 0,
  now() { return (Career.s && Career.s.play) || 0; },
  buffOn(id) { const s = Career.s; return !!(s && s.buffs && s.buffs.some(b => b.id === id && b.until > this.now())); },
  /* multiplicateurs utilisés par l'endurance et la course (05_interior : Foot.move) */
  drainMul() { return this.buffOn('cafe') ? 0.6 : 1; },
  regenMul() { const h = (Career.s && Career.s.hunger); return (this.buffOn('energie') ? 1.6 : 1) * (h !== undefined && h < 25 ? 0.6 : 1); },
  speedMul() { return this.buffOn('energie') ? 1.1 : 1; },
  /* manger ou boire un article du sac */
  consume(id) {
    const s = Career.s, it = FOOD_BY_ID[id];
    if (!it || !(s.food[id] > 0)) return false;
    if (this.eatT > 0) return false;
    s.food[id]--; if (s.food[id] <= 0) delete s.food[id];
    const e = it.effects || {};
    if (e.hunger) s.hunger = clamp((s.hunger || 0) + e.hunger, 0, 100);
    if (e.hp && typeof Weapons !== 'undefined' && !Weapons.downT) Weapons.hp = Math.min(100, Weapons.hp + e.hp);
    if (e.buff && FOOD_BUFFS[e.buff]) { s.buffs = s.buffs.filter(b => b.id !== e.buff); s.buffs.push({ id: e.buff, until: this.now() + FOOD_BUFFS[e.buff].dur }); }
    this.eatT = 1.8; this.eatId = id;
    if (!HEADLESS && typeof Sfx !== 'undefined' && Sfx.on && Sfx.tick) Sfx.tick(0);
    UIHooks.toast(it.image + ' ' + it.name + (e.hp ? ' · +' + e.hp + ' vie' : '') + (e.buff ? ' · ' + FOOD_BUFFS[e.buff].name : ''));
    Career.touch(); if (typeof Inventory !== 'undefined') Inventory.ui(); return true;
  },
  /* touche H : mange ce qui convient le mieux (vie basse : le plus soignant ; sinon le plus nourrissant) */
  quickEat() {
    const s = Career.s, have = Object.keys(s.food || {}).filter(k => s.food[k] > 0 && FOOD_BY_ID[k]);
    if (!have.length) { UIHooks.toast('Rien à manger : cafés, restaurants et supérettes sont sur la carte'); return false; }
    const lowHp = typeof Weapons !== 'undefined' && Weapons.hp < 60;
    have.sort((a, b) => { const A = FOOD_BY_ID[a].effects, B = FOOD_BY_ID[b].effects; return lowHp ? (B.hp || 0) - (A.hp || 0) : (B.hunger || 0) - (A.hunger || 0); });
    return this.consume(have[0]);
  },
  update(dt, G) {
    const s = Career.s; if (!s || !G.started || G.paused) return;
    // faim : la jauge se vide en une heure de jeu environ
    s.hunger = Math.max(0, (s.hunger === undefined ? 100 : s.hunger) - dt * (100 / 3600));
    if (s.hunger < 20 && this.hungerWarn < 1) { this.hungerWarn = 1; UIHooks.toast('Tu as faim : achète à manger (H pour manger ce que tu as)'); }
    if (s.hunger > 40) this.hungerWarn = 0;
    if (s.hunger <= 0 && typeof Weapons !== 'undefined' && !Weapons.downT) { this.starveAcc += dt; if (this.starveAcc > 10) { this.starveAcc = 0; if (Weapons.hp > 30) Weapons.hp = Math.max(30, Weapons.hp - 2); if (this.hungerWarn < 2) { this.hungerWarn = 2; UIHooks.toast('Affamé : tu perds de la vie'); } } }
    if (this.buffOn('repas') && typeof Weapons !== 'undefined' && !Weapons.downT) { this.regenAcc += dt; if (this.regenAcc > 3) { this.regenAcc = 0; Weapons.hp = Math.min(100, Weapons.hp + 2); } }
    if (s.buffs.length && s.buffs.some(b => b.until <= this.now())) s.buffs = s.buffs.filter(b => b.until > this.now());
    // geste : la main monte à la bouche
    if (this.eatT > 0) { this.eatT = Math.max(0, this.eatT - dt); }
    this.handFood(G);
    this.hud();
  },
  /* v56 : l'aliment (modèle 3D CC0) apparaît dans la main, devant la bouche */
  FOOD_MODEL: { espresso: 'kn_cup-saucer', cappuccino: 'kn_cup-tea', croissant: 'kn_croissant', sandwich: 'kn_loaf-baguette', cookie: 'kn_cookie-chocolate', juice: 'kn_glass', burger: 'kn_burger', pizza: 'kn_pizza-box', steak: 'kn_meat-ribs', salad: 'kn_salad', sushi: 'kn_sushi-salmon', water: 'kn_bottle', soda: 'kn_soda-can', energy: 'kn_can', chocolate: 'kn_chocolate', chips: 'kn_carton-small', apple: 'kn_apple', banana: 'kn_banana', triangle: 'kn_sandwich' },
  handFood(G) {
    if (HEADLESS || typeof PropLib === 'undefined') return;
    const on = this.eatT > 0 && (G.mode === 'foot' || G.mode === 'interior'), sc = G.mode === 'interior' && G.interior ? G.interior.scene : G.scene;
    if (!on) { if (this.hm && this.hm.parent) this.hm.parent.remove(this.hm); return; }
    const mdl = this.FOOD_MODEL[this.eatId];
    if (!this.hm || this.hm.userData.k !== mdl) { if (this.hm && this.hm.parent) this.hm.parent.remove(this.hm); this.hm = null; if (!mdl || !PropLib.has(mdl)) return;
      this.hm = new THREE.Mesh(PropLib.geo(mdl), this.hmMat || (this.hmMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }))); this.hm.userData.k = mdl;
      const sz = PropLib.size(mdl), m = Math.max(sz[0], sz[1], sz[2]) || 0.1; this.hm.scale.setScalar(Math.min(1, 0.16 / m)); }
    if (this.hm.parent !== sc) sc.add(this.hm);
    const g = this.gesture(), y = Foot.yaw || 0, h = (Foot.app && Foot.app.height) || 1.75, f = 0.16 + 0.1 * (1 - g);
    this.hm.position.set(Foot.pos.x + Math.sin(y) * f + Math.cos(y) * 0.06 * (1 - g), (Foot.pos.y || 0) + h * (0.62 + 0.25 * g), Foot.pos.z + Math.cos(y) * f - Math.sin(y) * 0.06 * (1 - g));
    this.hm.rotation.y = y;
  },
  gesture() { if (this.eatT <= 0) return 0; const u = 1 - this.eatT / 1.8; return u < 0.2 ? u / 0.2 : u > 0.8 ? (1 - u) / 0.2 : 0.85 + 0.15 * Math.sin(u * 30); },
  hud() {
    if (HEADLESS || typeof document === 'undefined') return;
    const s = Career.s, u = document.getElementById('ffd'); if (u) { const v = (s.hunger / 100).toFixed(2); if (u._v !== v) { u._v = v; u.style.transform = 'scaleX(' + v + ')'; u.parentNode.parentNode.classList.toggle('low', s.hunger < 25); } }
    const bl = document.getElementById('buffs'); if (bl) { this._bt = (this._bt || 0) + 1; if (this._bt % 15) return;
      const h = s.buffs.filter(b => b.until > this.now()).map(b => '<span>' + FOOD_BUFFS[b.id].name + ' · ' + Math.ceil((b.until - this.now()) / 60) + ' min</span>').join(''); if (bl._h !== h) { bl._h = h; bl.innerHTML = h; } }
  },
  /* comptoir des cafés, restaurants et supérettes */
  openShop(G, it) {
    const shop = Economy.shopOf(it); if (!shop) return;
    if (HEADLESS) return;
    const T = SHOP_TYPES[shop.shopType];
    Shop.open(shop.name, (body) => {
      const open = Economy.open(shop.shopType, G.tod);
      if (!open) { const p = document.createElement('p'); p.className = 'help'; p.textContent = 'Fermé : ouvert de ' + T.hours[0] + ' h à ' + (T.hours[1] % 24) + ' h.'; body.appendChild(p); return; }
      const cats = []; for (const id of shop.inventory) { const f = FOOD_BY_ID[id]; if (!cats.includes(f.category)) cats.push(f.category); }
      for (const c of cats) {
        const r = Shop.row(body, c);
        for (const id of shop.inventory) { const f = FOOD_BY_ID[id]; if (f.category !== c) continue;
          const have = Career.s.food[id] || 0, e = f.effects;
          const sub = f.description + ' · ' + [e.hp ? '+' + e.hp + ' vie' : '', e.hunger ? '+' + e.hunger + ' satiété' : ''].filter(Boolean).join(' · ') + (have ? ' · dans ton sac : ' + have : '');
          Shop.item(r, f.image + ' ' + f.name, sub, f.price, () => { const res = Economy.purchase(shop, id, 1, G.tod); if (!res.ok) UIHooks.toast(res.why); else UIHooks.toast(f.name + ' acheté'); });
          const eat = Shop.item(r, 'Sur place : ' + f.name, 'Acheter et consommer tout de suite', f.price, () => { const res = Economy.purchase(shop, id, 1, G.tod); if (!res.ok) { UIHooks.toast(res.why); return; } Shop.close(); this.consume(id); });
          eat.classList.add('eat');
        }
      }
      const p = document.createElement('p'); p.className = 'help'; p.textContent = 'Faim : ' + Math.round(Career.s.hunger) + ' %. Ce que tu achètes va dans ton sac (inventaire, touche I) ; H pour manger.'; body.appendChild(p);
    });
  },
  /* point de commande dans les intérieurs (posé par les plans des cafés, restaurants, supérettes) */
  foodPoint(it) {
    if (!it || !SHOP_TYPES[it.kind]) return null;
    if (it.foodAt) return it.foodAt;
    return null;
  },
  near(G) { const it = G.interior, p = this.foodPoint(it); return p && Math.hypot(Foot.pos.x - p.x, Foot.pos.z - p.z) < 1.7 ? p : null; },
  label(G) { const it = G.interior, T = SHOP_TYPES[it.kind]; return (Economy.open(it.kind, G.tod) ? 'Commander : ' : 'Fermé : ') + T.label.toLowerCase() + ' (' + T.items.length + ' produits)'; },
};
