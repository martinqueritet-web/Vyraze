/* =====================================================================
   Module 07zb (v55) : vêtements
   Catalogue (CLOTHING_ITEMS) : hauts (t-shirt, sweat, chemise, manteau, robe), bas (jean, chino, short, jupe),
   chaussures (baskets, bottines, mocassins), accessoires (casquette, bonnet, lunettes, écharpe, sac à dos, sac).
   Chaque article existe en plusieurs couleurs. En boutique (centres commerciaux, magasins de mode et de
   chaussures : à la caisse) : aperçu sur le personnage, couleur en direct, achat (solde vérifié),
   l'article rejoint la garde-robe (s.wardrobe) ; on porte / retire ce qu'on possède sans repayer ;
   jusqu'à 6 tenues enregistrées (s.outfits).
   Compatible avec le personnage existant : tout passe par Career.s.outfit et Career.applyOutfit.
   ===================================================================== */
const CL_COLS = [0x2b3a55, 0x1b1c20, 0xe9e9e6, 0xc8231e, 0x16a05a, 0xf0b400, 0x7d2bb8, 0xff6a00, 0x1d5fd6, 0x6b4a2e, 0x8b8f94, 0xd96aa0, 0xb9a27a, 0x3d5a3a];
const CL_SHOE_COLS = [0xf0f0ee, 0x1b1c20, 0x6b4a2e, 0xc8231e, 0x1d5fd6, 0x8b8f94, 0xb9a27a];
const CLOTHING_ITEMS = [
  { id: 'tshirt', name: 'T-shirt', category: 'top', price: 25, model: { sleeves: 'short' }, texture: 'coton', availableColors: CL_COLS, customizationOptions: ['color'] },
  { id: 'sweat', name: 'Sweat', category: 'top', price: 45, model: { sleeves: 'long' }, texture: 'molleton', availableColors: CL_COLS, customizationOptions: ['color'] },
  { id: 'shirt', name: 'Chemise', category: 'top', price: 55, model: { sleeves: 'long' }, texture: 'popeline', availableColors: CL_COLS, customizationOptions: ['color'] },
  { id: 'coat', name: 'Manteau long', category: 'top', price: 140, model: { sleeves: 'long', coat: true }, texture: 'laine', availableColors: CL_COLS, customizationOptions: ['color'] },
  { id: 'dress', name: 'Robe', category: 'top', price: 80, model: { dress: true }, texture: 'viscose', availableColors: CL_COLS, customizationOptions: ['color'] },
  { id: 'jeans', name: 'Jean', category: 'bottom', price: 50, model: { legs: 'long' }, texture: 'denim', availableColors: CL_COLS, customizationOptions: ['color'] },
  { id: 'chino', name: 'Chino', category: 'bottom', price: 45, model: { legs: 'long' }, texture: 'sergé', availableColors: CL_COLS, customizationOptions: ['color'] },
  { id: 'shorts', name: 'Short', category: 'bottom', price: 30, model: { legs: 'short' }, texture: 'coton', availableColors: CL_COLS, customizationOptions: ['color'] },
  { id: 'skirt', name: 'Jupe', category: 'bottom', price: 40, model: { legs: 'skirt' }, texture: 'crêpe', availableColors: CL_COLS, customizationOptions: ['color'] },
  { id: 'sneakers', name: 'Baskets', category: 'shoes', price: 60, model: {}, texture: 'toile', availableColors: CL_SHOE_COLS, customizationOptions: ['color'] },
  { id: 'boots', name: 'Bottines', category: 'shoes', price: 85, model: {}, texture: 'cuir', availableColors: CL_SHOE_COLS, customizationOptions: ['color'] },
  { id: 'loafers', name: 'Mocassins', category: 'shoes', price: 70, model: {}, texture: 'daim', availableColors: CL_SHOE_COLS, customizationOptions: ['color'] },
  { id: 'cap', name: 'Casquette', category: 'hat', price: 20, model: { hat: 'cap' }, texture: 'coton', availableColors: CL_COLS, customizationOptions: ['color'] },
  { id: 'beanie', name: 'Bonnet', category: 'hat', price: 18, model: { hat: 'beanie' }, texture: 'maille', availableColors: CL_COLS, customizationOptions: ['color'] },
  { id: 'glasses', name: 'Lunettes de soleil', category: 'glasses', price: 35, model: {}, texture: 'acétate', availableColors: [0x111214], customizationOptions: [] },
  { id: 'scarf', name: 'Écharpe', category: 'scarf', price: 25, model: {}, texture: 'laine', availableColors: CL_COLS, customizationOptions: ['color'] },
  { id: 'backpack', name: 'Sac à dos', category: 'bag', price: 40, model: { bag: 'backpack' }, texture: 'nylon', availableColors: CL_COLS, customizationOptions: ['color'] },
  { id: 'handbag', name: 'Sac', category: 'bag', price: 55, model: { bag: 'bag' }, texture: 'cuir', availableColors: CL_COLS, customizationOptions: ['color'] },
];
const CL_BY_ID = Object.fromEntries(CLOTHING_ITEMS.map(c => [c.id, c]));
const CL_CATS = [['top', 'Hauts'], ['bottom', 'Bas'], ['shoes', 'Chaussures'], ['hat', 'Chapeaux'], ['glasses', 'Lunettes'], ['scarf', 'Écharpes'], ['bag', 'Sacs']];
const CL_OPTIONAL = new Set(['hat', 'glasses', 'scarf', 'bag']);   // ce qu'on peut retirer

const Wardrobe = {
  /* tenue portée (Career.s.outfit) <-> articles */
  worn(o) {
    o = o || Career.s.outfit || Career.defaultOutfit();
    return { top: o.topItem || 'sweat', bottom: o.bottomItem || 'jeans', shoes: o.shoesItem || 'sneakers', hat: o.hat ? (o.hat === 'beanie' ? 'beanie' : 'cap') : '', glasses: o.glasses ? 'glasses' : '', scarf: o.scarf ? 'scarf' : '', bag: o.bag || '' };
  },
  colorOf(o, cat) { return cat === 'top' ? o.top : cat === 'bottom' ? o.bottom : cat === 'shoes' ? o.shoes : cat === 'hat' ? o.hatCol : cat === 'scarf' ? o.scarfCol : cat === 'bag' ? o.bagCol : 0x111214; },
  /* met un article (id, couleur) dans une tenue */
  put(o, id, color) {
    const it = CL_BY_ID[id]; if (!it) return o; const m = it.model || {};
    if (it.category === 'top') { o.topItem = id; o.top = color; o.sleeves = m.sleeves || 'long'; o.coat = !!m.coat; o.dress = !!m.dress; if (m.dress && o.legs === 'skirt') o.bottomItem = 'jeans'; }
    if (it.category === 'bottom') { o.bottomItem = id; o.bottom = color; o.legs = m.legs || 'long'; if (o.dress) { o.dress = false; o.topItem = 'tshirt'; o.sleeves = 'short'; } }
    if (it.category === 'shoes') { o.shoesItem = id; o.shoes = color; }
    if (it.category === 'hat') { o.hat = m.hat; o.hatCol = color; }
    if (it.category === 'glasses') o.glasses = true;
    if (it.category === 'scarf') { o.scarf = true; o.scarfCol = color; }
    if (it.category === 'bag') { o.bag = m.bag; o.bagCol = color; }
    return o;
  },
  remove(o, cat) { if (cat === 'hat') o.hat = ''; if (cat === 'glasses') o.glasses = false; if (cat === 'scarf') o.scarf = false; if (cat === 'bag') o.bag = ''; return o; },
  owns(id, color) { const w = Career.s.wardrobe || []; return w.some(x => x.id === id && (color === undefined || x.color === color || CL_BY_ID[id].customizationOptions.length === 0)); },
  /* achat : article connu, couleur proposée, solde vérifié ; puis garde-robe et tenue portée */
  buy(id, color) {
    const it = CL_BY_ID[id]; if (!it) return { ok: false, why: 'Article inconnu' };
    if (!it.availableColors.includes(color)) return { ok: false, why: 'Couleur indisponible' };
    if (this.owns(id, color)) { this.equip(id, color); return { ok: true, owned: true }; }
    if (Career.money < it.price) return { ok: false, why: 'Pas assez d\'argent' };
    if (!Career.spend(it.price, it.name)) return { ok: false, why: 'Paiement refusé' };
    (Career.s.wardrobe || (Career.s.wardrobe = [])).push({ id, color, bought: Date.now() });
    this.equip(id, color); return { ok: true };
  },
  equip(id, color) {
    if (!this.owns(id, color)) return false;
    const o = Object.assign({}, Career.s.outfit || Career.defaultOutfit()); this.put(o, id, color);
    Career.s.outfit = o; Career.applyOutfit(); Career.touch(); return true;
  },
  unequip(cat) { if (!CL_OPTIONAL.has(cat)) return false; const o = Object.assign({}, Career.s.outfit || Career.defaultOutfit()); this.remove(o, cat); Career.s.outfit = o; Career.applyOutfit(); Career.touch(); return true; },
  /* tenues enregistrées */
  saveOutfit(name) { const L = Career.s.outfits || (Career.s.outfits = []); if (L.length >= 6) return false; L.push({ name: String(name || 'Tenue ' + (L.length + 1)).slice(0, 24), outfit: Object.assign({}, Career.s.outfit || Career.defaultOutfit()) }); Career.touch(); return true; },
  wearOutfit(i) { const t = (Career.s.outfits || [])[i]; if (!t) return false; Career.s.outfit = Object.assign({}, t.outfit); Career.applyOutfit(); Career.touch(); return true; },
  deleteOutfit(i) { const L = Career.s.outfits || []; if (!L[i]) return false; L.splice(i, 1); Career.touch(); return true; },
  /* ---------- boutique ---------- */
  sel: null,
  open(G, shopName) {
    if (HEADLESS) return;
    this.base = Object.assign({}, Career.s.outfit || Career.defaultOutfit()); this.draft = Object.assign({}, this.base); this.cat = 'top'; this.sel = null;
    const preview = () => Career.applyOutfit(this.draft);
    Shop.open(shopName || 'Boutique de vêtements', (body) => {
      const tabs = document.createElement('div'); tabs.className = 'cl-tabs';
      for (const [k, n] of CL_CATS.concat([['mine', 'Ma garde-robe']])) { const b = document.createElement('button'); b.textContent = n; if (k === this.cat) b.classList.add('sel'); b.onclick = () => { this.cat = k; this.sel = null; Shop.refresh(); }; tabs.appendChild(b); }
      body.appendChild(tabs);
      if (this.cat === 'mine') { this.mine(body); return; }
      const grid = document.createElement('div'); grid.className = 'cl-grid';
      const worn = this.worn(this.base);
      for (const it of CLOTHING_ITEMS.filter(x => x.category === this.cat)) {
        const sel = this.sel && this.sel.id === it.id, color = sel ? this.sel.color : it.availableColors[0];
        const c = document.createElement('div'); c.className = 'cl-card' + (sel ? ' sel' : '') + (worn[it.category] === it.id ? ' worn' : '');
        const ownN = (Career.s.wardrobe || []).filter(x => x.id === it.id).length;
        c.innerHTML = '<b>' + it.name + '</b><span>' + fmtEur(it.price) + ' · ' + it.texture + (ownN ? ' · tu en as ' + ownN : '') + (worn[it.category] === it.id ? ' · porté' : '') + '</span>';
        const sw = document.createElement('div'); sw.className = 'cl-sw';
        for (const col of it.availableColors) { const b = document.createElement('button'); b.style.background = '#' + col.toString(16).padStart(6, '0'); if (sel && col === color) b.classList.add('sel'); if (this.owns(it.id, col)) b.classList.add('own');
          b.onclick = () => { this.sel = { id: it.id, color: col }; this.draft = this.put(Object.assign({}, this.base), it.id, col); preview(); Shop.refresh(); }; sw.appendChild(b); }
        c.appendChild(sw);
        const btn = document.createElement('button'); btn.className = 'cl-buy';
        if (!sel) { btn.textContent = 'Essayer'; btn.onclick = () => { this.sel = { id: it.id, color: it.availableColors[0] }; this.draft = this.put(Object.assign({}, this.base), it.id, it.availableColors[0]); preview(); Shop.refresh(); }; }
        else if (this.owns(it.id, color)) { btn.textContent = 'Porter (déjà à toi)'; btn.onclick = () => { this.equip(it.id, color); this.base = Object.assign({}, Career.s.outfit); UIHooks.toast(it.name + ' porté'); Shop.refresh(); }; }
        else { btn.textContent = 'Acheter ' + fmtEur(it.price); btn.disabled = it.price > Career.money; btn.onclick = () => { const r = this.buy(it.id, color); if (!r.ok) { UIHooks.toast(r.why); return; } this.base = Object.assign({}, Career.s.outfit); UIHooks.toast(it.name + ' acheté et porté'); Shop.refresh(); }; }
        c.appendChild(btn);
        if (CL_OPTIONAL.has(it.category) && worn[it.category] === it.id) { const rm = document.createElement('button'); rm.className = 'cl-buy ghost'; rm.textContent = 'Retirer'; rm.onclick = () => { this.unequip(it.category); this.base = Object.assign({}, Career.s.outfit); this.draft = Object.assign({}, this.base); this.sel = null; Shop.refresh(); }; c.appendChild(rm); }
        grid.appendChild(c);
      }
      body.appendChild(grid);
      const p = document.createElement('p'); p.className = 'help'; p.textContent = 'Choisis une couleur pour l\'essayer sur toi. Un point blanc = déjà dans ta garde-robe. Fermer sans acheter remet ta tenue.'; body.appendChild(p);
    }, () => Career.applyOutfit());
  },
  mine(body) {
    const w = Career.s.wardrobe || [], worn = this.worn();
    const grid = document.createElement('div'); grid.className = 'cl-grid';
    if (!w.length) { const p = document.createElement('p'); p.className = 'help'; p.textContent = 'Ta garde-robe est vide : achète des vêtements dans les autres onglets.'; body.appendChild(p); }
    for (const x of w) { const it = CL_BY_ID[x.id]; if (!it) continue; const isOn = worn[it.category] === it.id && this.colorOf(Career.s.outfit || Career.defaultOutfit(), it.category) === x.color;
      const c = document.createElement('div'); c.className = 'cl-card' + (isOn ? ' worn' : ''); c.innerHTML = '<b><i class="cl-dot" style="background:#' + x.color.toString(16).padStart(6, '0') + '"></i>' + it.name + '</b><span>' + (isOn ? 'porté' : CL_CATS.find(k => k[0] === it.category)[1]) + '</span>';
      const b = document.createElement('button'); b.className = 'cl-buy'; b.textContent = isOn ? (CL_OPTIONAL.has(it.category) ? 'Retirer' : 'Porté') : 'Porter'; b.disabled = isOn && !CL_OPTIONAL.has(it.category);
      b.onclick = () => { if (isOn) this.unequip(it.category); else this.equip(it.id, x.color); this.base = Object.assign({}, Career.s.outfit); this.draft = Object.assign({}, this.base); Shop.refresh(); };
      c.appendChild(b); grid.appendChild(c); }
    body.appendChild(grid);
    const r = Shop.row(body, 'Mes tenues (' + (Career.s.outfits || []).length + ' / 6)');
    (Career.s.outfits || []).forEach((t, i) => { Shop.item(r, t.name, 'Mettre cette tenue', null, () => { this.wearOutfit(i); this.base = Object.assign({}, Career.s.outfit); this.draft = Object.assign({}, this.base); }); Shop.item(r, 'Supprimer « ' + t.name + ' »', '', null, () => this.deleteOutfit(i)); });
    if ((Career.s.outfits || []).length < 6) Shop.item(r, 'Enregistrer la tenue portée', 'Pour la remettre en un clic', null, () => { this.saveOutfit(); UIHooks.toast('Tenue enregistrée'); });
  },
};
// la boutique des centres commerciaux ouvre la nouvelle boutique
Clothes.open = (G) => Wardrobe.open(G, 'Centre commercial — mode');

/* v55 : migration 3 : garde-robe constituée à partir de la tenue actuelle (rien n'est retiré) */
SaveSchema.migrations.push({ v: 3, name: 'garde-robe et tenues enregistrées', up(s) {
  if (!Array.isArray(s.wardrobe)) {
    s.wardrobe = [];
    const o = s.outfit;
    if (o) {
      const add = (id, color) => { if (CL_BY_ID[id] && color !== undefined && color !== null) s.wardrobe.push({ id, color, bought: 0, legacy: true }); };
      add(o.topItem || 'sweat', o.top); add(o.bottomItem || 'jeans', o.bottom); add(o.shoesItem || 'sneakers', o.shoes);
      if (o.hat) add(o.hat === 'beanie' ? 'beanie' : 'cap', o.hatCol); if (o.glasses) add('glasses', 0x111214);
    }
  }
  if (!Array.isArray(s.outfits)) s.outfits = [];
} });
