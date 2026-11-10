/* =====================================================================
   Module 07zc (v56) : logement : propriétés, meubles, décoration
   - Property : chaque logement possédé (le studio offert au départ + ceux achetés) est décrit par
     { id, ownerId, propertyType, price, location, interiorId, customization, ownershipStatus } (Props.list()).
   - Chez soi (studio ou logement acheté), touche K ou menu → Logement → « Aménager » :
     acheter des meubles (modèles 3D CC0), les poser devant soi, les déplacer, les tourner, les reprendre
     (remboursés à moitié) ; changer le style de décoration (moderne, scandinave, industriel, classique).
     Tout est enregistré dans la carrière (s.furniture, s.homeSeeds) et remis en place à chaque visite.
   - Les meubles sont des obstacles : on ne marche pas au travers.
   ===================================================================== */
const FURNITURE = [
  { id: 'couch', name: 'Canapé', model: 'kf_couch_pillows', price: 650, category: 'Salon' },
  { id: 'armchair', name: 'Fauteuil', model: 'kf_armchair_pillows', price: 320, category: 'Salon' },
  { id: 'lowtable', name: 'Table basse', model: 'kf_table_low', price: 180, category: 'Salon' },
  { id: 'rug', name: 'Tapis', model: 'kf_rug_rectangle_stripes_A', price: 140, category: 'Salon', flat: true },
  { id: 'rugoval', name: 'Tapis ovale', model: 'kf_rug_oval_A', price: 120, category: 'Salon', flat: true },
  { id: 'lamp', name: 'Lampadaire', model: 'kf_lamp_standing', price: 110, category: 'Salon', light: true },
  { id: 'shelf', name: 'Bibliothèque garnie', model: 'kf_shelf_B_large_decorated', price: 380, category: 'Rangement' },
  { id: 'cabinet', name: 'Buffet', model: 'kf_cabinet_medium_decorated', price: 290, category: 'Rangement' },
  { id: 'smallcab', name: 'Petit meuble', model: 'kf_cabinet_small_decorated', price: 160, category: 'Rangement' },
  { id: 'bed', name: 'Lit double', model: 'kf_bed_double_A', price: 720, category: 'Chambre' },
  { id: 'bedsingle', name: 'Lit simple', model: 'kf_bed_single_A', price: 380, category: 'Chambre' },
  { id: 'tablelamp', name: 'Lampe de chevet', model: 'kf_lamp_table', price: 60, category: 'Chambre', light: true },
  { id: 'diningtable', name: 'Table à manger', model: 'kf_table_medium_long', price: 420, category: 'Salle à manger' },
  { id: 'chair', name: 'Chaise', model: 'kf_chair_A_wood', price: 85, category: 'Salle à manger' },
  { id: 'roundtable', name: 'Table ronde', model: 'kr_table_round_A', price: 260, category: 'Salle à manger' },
  { id: 'frame', name: 'Cadre sur pied', model: 'kf_pictureframe_standing_A', price: 70, category: 'Décoration' },
  { id: 'books', name: 'Pile de livres', model: 'kf_book_set', price: 40, category: 'Décoration' },
];
const FURNI_BY_ID = Object.fromEntries(FURNITURE.map(f => [f.id, f]));
const HOME_STYLES = [['moderne', 'Moderne'], ['scandinave', 'Scandinave'], ['industriel', 'Industriel'], ['classique', 'Classique']];
const FURNI_MAX = 30, STYLE_PRICE = 500;

const Props = {
  /* les logements possédés, au format Property */
  list() {
    const s = Career.s, out = [];
    if (s.home) out.push({ id: s.home.id, ownerId: s.id || '', propertyType: 'studio', price: 0, location: { x: s.home.x, z: s.home.z }, interiorId: s.home.id, customization: this.custom(s.home.id), ownershipStatus: 'owned', starter: true });
    for (const id of Object.keys(s.props || {})) { if (!s.props[id]) continue; const inf = typeof s.props[id] === 'object' ? s.props[id] : ((s.propsInfo || {})[id] || {});
      out.push({ id: isNaN(+id) ? id : +id, ownerId: s.id || '', propertyType: inf.name || 'bien', price: inf.price || 0, location: inf.x !== undefined ? { x: inf.x, z: inf.z } : null, interiorId: isNaN(+id) ? id : +id, customization: this.custom(id), ownershipStatus: 'owned' }); }
    return out;
  },
  custom(id) { const s = Career.s; return { style: (s.homeSeeds || {})[id] ? Furni.styleOfSeed(s.homeSeeds[id]) : null, furniture: ((s.furniture || {})[id] || []).length }; },
  owns(b) { return !!b && (Home.is(b) || Career.ownsProp(b)); },
};

const Furni = {
  mat: null, sel: -1, open: false,
  styleOfSeed(seed) { const R = rng(((seed || 1) ^ 0x2c1b3c6d) >>> 0); return ['moderne', 'scandinave', 'industriel', 'classique'][Math.floor(R() * 4)]; },
  seedForStyle(key, base) { for (let k = 1; k < 5000; k++) { const sd = ((base || 7) * 31 + k * 977) >>> 0; if (this.styleOfSeed(sd) === key) return sd; } return base; },
  seedFor(b) { const h = Career.s && Career.s.homeSeeds; return h && b ? h[b.id] || null : null; },
  list(b) { const f = Career.s.furniture || (Career.s.furniture = {}); return f[b.id] || (f[b.id] = []); },
  canFurnish(G) { const it = G.interior; return G.mode === 'interior' && it && it.kind === 'house' && Props.owns(it.b); },
  /* achat + pose devant le joueur */
  buy(G, id) {
    const F = FURNI_BY_ID[id]; if (!F) return { ok: false, why: 'Meuble inconnu' };
    if (!this.canFurnish(G)) return { ok: false, why: 'Seulement chez toi' };
    const L = this.list(G.interior.b); if (L.length >= FURNI_MAX) return { ok: false, why: 'Pièce pleine (' + FURNI_MAX + ' meubles)' };
    if (Career.money < F.price) return { ok: false, why: 'Pas assez d\'argent' };
    if (!Career.spend(F.price, F.name)) return { ok: false, why: 'Paiement refusé' };
    const yaw = Foot.yaw || 0, sz = PropLib.has(F.model) ? PropLib.size(F.model) : [1, 1, 1], d = 0.9 + Math.max(sz[0], sz[2]) / 2;
    const e = { uid: 'f' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), item: id, x: +(Foot.pos.x + Math.sin(yaw) * d).toFixed(2), z: +(Foot.pos.z + Math.cos(yaw) * d).toFixed(2), rot: Math.round((yaw + Math.PI) / (Math.PI / 4)) * (Math.PI / 4) };
    L.push(e); this.sel = L.length - 1; this.sync(G); Career.touch(); return { ok: true, e };
  },
  move(G, dx, dz, dr) {
    const L = this.list(G.interior.b), e = L[this.sel]; if (!e) return false;
    const it = G.interior, hw = (it.W || 20) / 2 - 0.3, hd = (it.D || 20) / 2 - 0.3;
    e.x = +clamp(e.x + dx, -hw, hw).toFixed(2); e.z = +clamp(e.z + dz, -hd, hd).toFixed(2); e.rot = +(e.rot + (dr || 0)).toFixed(4);
    this.sync(G); Career.touch(); return true;
  },
  remove(G) {
    const L = this.list(G.interior.b), e = L[this.sel]; if (!e) return false;
    L.splice(this.sel, 1); this.sel = Math.min(this.sel, L.length - 1);
    const F = FURNI_BY_ID[e.item]; if (F) Career.earn(Math.round(F.price / 2), 0, 'Meuble repris');
    this.sync(G); Career.touch(); return true;
  },
  setStyle(G, key) {
    const it = G.interior; if (!this.canFurnish(G)) return { ok: false, why: 'Seulement chez toi' };
    if (Furni.styleOfSeed(this.seedFor(it.b) || it.b.acc.seed) === key) return { ok: false, why: 'C\'est déjà ce style' };
    if (!Career.spend(STYLE_PRICE, 'Décoration')) return { ok: false, why: 'Pas assez d\'argent' };
    (Career.s.homeSeeds || (Career.s.homeSeeds = {}))[it.b.id] = this.seedForStyle(key, it.b.acc.seed);
    Career.touch();
    // l'intérieur est reconstruit avec le nouveau style ; on reste à la même place
    const door = G.exitDoor, px = Foot.pos.x, pz = Foot.pos.z, yaw = Foot.yaw;
    Interior.dispose(it); Interior.cache.delete(it.b.id); G.exitBuilding(); G.enterBuilding(door); Foot.pos.x = px; Foot.pos.z = pz; Foot.yaw = yaw;
    return { ok: true };
  },
  /* meubles affichés dans l'intérieur (à l'entrée et après chaque changement) */
  sync(G) {
    const it = G.interior; if (!it || !it.b) return;
    if (it._furni) { for (const m of it._furni) it.scene.remove(m); }
    it._furni = [];
    it.colliders.splice(0, it.colliders.length, ...it.colliders.filter(c => !c.furni));
    if (!Props.owns(it.b)) return;
    const L = (Career.s.furniture || {})[it.b.id] || [];
    if (!this.mat) this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.02 });
    L.forEach((e, i) => {
      const F = FURNI_BY_ID[e.item]; if (!F) return;
      let mesh;
      if (PropLib.has(F.model)) { mesh = new THREE.Mesh(PropLib.geo(F.model), this.mat); }
      else mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.8, 0.6), this.mat);
      mesh.position.set(e.x, F.flat ? 0.006 : 0, e.z); mesh.rotation.y = e.rot || 0; mesh.castShadow = !F.flat; mesh.receiveShadow = true;
      if (i === this.sel && this.open) { const box = new THREE.BoxHelper(mesh, 0xffb020); mesh.add(box); box.matrixAutoUpdate = false; it.scene.add(mesh); it._furni.push(mesh); }
      else { it.scene.add(mesh); it._furni.push(mesh); }
      if (F.light && !HEADLESS) { const L2 = new THREE.PointLight(0xffd9a8, 0.6, 5); L2.position.set(0, F.id === 'lamp' ? 1.55 : 0.5, 0); mesh.add(L2); }
      if (!F.flat) { const sz = PropLib.has(F.model) ? PropLib.size(F.model) : [1, 0.8, 0.6], c = Math.abs(Math.cos(e.rot || 0)), s = Math.abs(Math.sin(e.rot || 0)), hx = (sz[0] * c + sz[2] * s) / 2, hz = (sz[0] * s + sz[2] * c) / 2;
        it.colliders.push({ minX: e.x - hx, maxX: e.x + hx, minZ: e.z - hz, maxZ: e.z + hz, y0: 0, y1: Math.max(0.3, sz[1]), type: 'wall', furni: true }); }
    });
  },
  /* ---------- panneau « Aménager » ---------- */
  toggle(G) {
    if (HEADLESS) return;
    if (!this.open && !this.canFurnish(G)) { UIHooks.toast('Entre chez toi (ton studio ou un logement acheté) pour aménager'); return; }
    this.open = !this.open; const el = document.getElementById('furni'); if (el) el.hidden = !this.open;
    if (this.open) { const L = this.list(G.interior.b); if (this.sel >= L.length) this.sel = L.length - 1; }
    this.sync(G); this.ui(G);
  },
  ui(G) {
    const el = document.getElementById('furni-body'); if (!el || !this.open) return;
    const L = this.list(G.interior.b), cats = [...new Set(FURNITURE.map(f => f.category))], cur = this.styleOfSeed(this.seedFor(G.interior.b) || G.interior.b.acc.seed);
    el.innerHTML = `<p class="fu-help">Les meubles se posent devant toi. Sélectionne-en un pour le déplacer (flèches du clavier aussi), le tourner ou le reprendre (remboursé à moitié). ${L.length} / ${FURNI_MAX} meubles.</p>
      ${L.length ? '<h4>Chez toi</h4><div class="fu-placed">' + L.map((e, i) => '<button type="button" data-fsel="' + i + '" class="' + (i === this.sel ? 'sel' : '') + '">' + esc((FURNI_BY_ID[e.item] || {}).name || e.item) + '</button>').join('') + '</div>' : ''}
      ${this.sel >= 0 && L[this.sel] ? `<div class="fu-ctl"><button type="button" data-fm="0,-0.25">↑</button><button type="button" data-fm="-0.25,0">←</button><button type="button" data-fm="0.25,0">→</button><button type="button" data-fm="0,0.25">↓</button><button type="button" data-fr="1">Tourner</button><button type="button" data-fdel="1" class="warn">Reprendre</button></div>` : ''}
      <h4>Style de la décoration (${fmtEur(STYLE_PRICE)})</h4><div class="fu-styles">${HOME_STYLES.map(([k, n]) => '<button type="button" data-fst="' + k + '" class="' + (k === cur ? 'sel' : '') + '">' + n + '</button>').join('')}</div>
      ${cats.map(c => '<h4>' + c + '</h4><div class="fu-cat">' + FURNITURE.filter(f => f.category === c).map(f => '<button type="button" data-fbuy="' + f.id + '"' + (f.price > Career.money ? ' disabled' : '') + '><b>' + f.name + '</b><em>' + fmtEur(f.price) + '</em></button>').join('') + '</div>').join('')}`;
    el.querySelectorAll('[data-fsel]').forEach(b => b.onclick = () => { this.sel = +b.dataset.fsel; this.sync(G); this.ui(G); });
    el.querySelectorAll('[data-fm]').forEach(b => b.onclick = () => { const [dx, dz] = b.dataset.fm.split(',').map(Number); this.move(G, dx, dz, 0); });
    el.querySelectorAll('[data-fr]').forEach(b => b.onclick = () => this.move(G, 0, 0, Math.PI / 4));
    el.querySelectorAll('[data-fdel]').forEach(b => b.onclick = () => { this.remove(G); this.ui(G); });
    el.querySelectorAll('[data-fbuy]').forEach(b => b.onclick = () => { const r = this.buy(G, b.dataset.fbuy); UIHooks.toast(r.ok ? FURNI_BY_ID[b.dataset.fbuy].name + ' posé devant toi' : r.why); this.ui(G); });
    el.querySelectorAll('[data-fst]').forEach(b => b.onclick = () => { const r = this.setStyle(G, b.dataset.fst); UIHooks.toast(r.ok ? 'Nouvelle décoration' : r.why); this.ui(G); });
  },
  key(e, G) {
    if (!this.open || G.mode !== 'interior') return false;
    const m = { ArrowUp: [0, -0.25], ArrowDown: [0, 0.25], ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0] }[e.code];
    if (m) { e.preventDefault(); this.move(G, m[0], m[1], 0); return true; }
    if (e.code === 'KeyR') { this.move(G, 0, 0, Math.PI / 4); return true; }
    return false;
  },
  /* menu → Logement */
  menuUI() {
    if (HEADLESS || typeof document === 'undefined') return;
    const host = document.getElementById('set-home'); if (!host || typeof Game === 'undefined') return;
    const P = Game.focusPos(), L = Props.list();
    host.innerHTML = '<p class="mc-help">Ton studio est offert au départ ; les logements achetés (panneaux « À VENDRE ») s\'ajoutent ici. Chez toi : touche K pour aménager.</p>' + L.map((p, i) => `<div class="mc-row"><div><b>${p.starter ? 'Ton studio' : esc(p.propertyType[0].toUpperCase() + p.propertyType.slice(1))}</b><span>${p.location ? fmtDist(Math.hypot(p.location.x - P.x, p.location.z - P.z)) : 'emplacement non enregistré'} · ${p.customization.furniture} meuble${p.customization.furniture > 1 ? 's' : ''}${p.customization.style ? ' · style ' + p.customization.style : ''}${p.price ? ' · acheté ' + fmtEur(p.price) : ''}</span></div>${p.location ? '<button type="button" data-hgps="' + i + '">GPS</button>' : ''}</div>`).join('')
      + (this.canFurnish(Game) ? '<button type="button" class="act" id="h-furn">Aménager ce logement</button>' : '');
    host.querySelectorAll('[data-hgps]').forEach(b => b.onclick = () => { const p = L[+b.dataset.hgps]; Route.set(p.location.x, p.location.z); UIHooks.toast('GPS : ' + (p.starter ? 'ton studio' : p.propertyType)); UI.toggleMenu(); });
    const f = document.getElementById('h-furn'); if (f) f.onclick = () => { UI.toggleMenu(); this.toggle(Game); };
  },
};

/* v56 : migration 4 : meubles, styles et fiches des logements (rien n'est retiré, les logements sont gardés) */
SaveSchema.migrations.push({ v: 4, name: 'meubles et personnalisation des logements', up(s) {
  if (!s.furniture || typeof s.furniture !== 'object') s.furniture = {};
  if (!s.homeSeeds || typeof s.homeSeeds !== 'object') s.homeSeeds = {};
  if (!s.propsInfo || typeof s.propsInfo !== 'object') s.propsInfo = {};
} });
