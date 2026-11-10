/* =====================================================================
   Module 05b : intérieurs des commerces (version 17)
   café, restaurant, boutique, banque, salon de coiffure, boîte de nuit,
   et tenues propres à chaque lieu (soirée, personnel, maillots de bain).
   Tout est généré (créations originales), aucun asset externe.
   ===================================================================== */
const INT_COMMERCE = new Set(['cafe', 'resto', 'boutique', 'bank', 'salon', 'club', 'gunshop']);
/* type d'intérieur selon la catégorie du commerce */
const BIZ_KIND = {
  cafe: 'cafe', bakery: 'cafe', tea: 'cafe', icecream: 'cafe',
  restaurant: 'resto', pizza: 'resto', sushi: 'resto', burger: 'resto', kebab: 'resto',
  fashion: 'boutique', shoes: 'boutique', books: 'boutique', optic: 'boutique', florist: 'boutique', sport: 'boutique', jewel: 'boutique',
  phone: 'boutique', electro: 'boutique', pets: 'boutique', tobacco: 'boutique', pharmacy: 'boutique', butcher: 'boutique', cheese: 'boutique', superette: 'shop',
  bank: 'bank', insurance: 'bank', realestate: 'bank',
  hair: 'salon', laundry: 'salon', club: 'club',
};

function initInteriorMaterials2() {
  const s = (o) => std(o);
  IM.clubWall = s({ color: 0x1a1220, roughness: 0.85 });
  IM.clubFloor = s({ color: 0x141218, roughness: 0.25, metalness: 0.2 });
  IM.velvet = [0x5a1030, 0x2a1450, 0x0e2a4a, 0x401018].map(c => s({ color: c, roughness: 0.9 }));
  IM.floorLit = [0xff2a9a, 0x2ad8ff, 0x8a3aff, 0xffb020].map(c => s({ color: 0x101014, emissive: c, emissiveIntensity: 1, roughness: 0.3 }));
  IM.ledStrip = s({ color: 0x101014, emissive: 0xff3ad0, emissiveIntensity: 1.5, roughness: 0.4 });
  IM.bottleLit = [0x3aa65a, 0xd9a21a, 0x2f6fd1, 0xc8343c, 0xe8e0d0].map(c => s({ color: c, emissive: c, emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.2 }));
  IM.mirror = s({ color: 0xdfe6ea, roughness: 0.02, metalness: 1.0 });
  IM.cloth = s({ color: 0xf6f4ee, roughness: 0.9 });
  IM.leather = s({ color: 0x1d1d20, roughness: 0.45 });
  IM.chalk = s({ map: interiorTex2().menu, roughness: 0.9 });
  IM.led = s({ map: interiorTex2().led, emissiveMap: interiorTex2().led, emissive: 0xff3ad0, emissiveIntensity: 1.2, roughness: 0.5 });
  IM.vault = s({ color: 0x9aa0a6, roughness: 0.25, metalness: 0.95 });
  IM.rope = s({ color: 0x9a1a2a, roughness: 0.7 });
  IM.prop = s({ vertexColors: true, roughness: 0.62, metalness: 0.0 });
  // v47 : armurerie
  IM.gunMetal = s({ color: 0x1b1d20, roughness: 0.38, metalness: 0.75 });
  IM.gunWood = s({ color: 0x5a3a22, roughness: 0.6 });
  IM.pegboard = s({ color: 0x3a3d42, roughness: 0.85 });
  IM.rangeWall = s({ color: 0x5b5f63, roughness: 0.95 });
  IM.rubber = s({ color: 0x141414, roughness: 0.95 });
  IM.target = s({ map: interiorTex2().target, roughness: 0.9 });
  IM.ammo = [0x9a2a1e, 0x1f4f8a, 0x2f6a34, 0xb88a1e, 0x2a2a2a].map(c => s({ color: c, roughness: 0.7 }));   // objets 3D CC0 (couleurs par sommet)
  IM.goods = [0xd84a5a, 0x2f6fd1, 0xf0c33a, 0x3aa65a, 0x1d1d20, 0xf2f0ea, 0x8a4ad1, 0xc97b3a, 0x7a8a9a, 0xe8b0c0].map(c => s({ color: c, roughness: 0.75 }));
  // faisceaux lumineux de la boîte de nuit (additifs, sans écriture de profondeur)
  IM.beam = [0xff2a9a, 0x2ad8ff, 0x9a5aff, 0x3aff8a].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
}
const _IT2 = {};
function interiorTex2() {
  if (_IT2.menu || HEADLESS) return _IT2;
  _IT2.menu = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#1d211f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a5a3a'; g.lineWidth = 8; g.strokeRect(0, 0, w, h);
    g.fillStyle = '#f2efe6'; g.font = 'bold 20px Georgia, serif'; g.textAlign = 'center'; g.fillText('CARTE', w / 2, 26);
    g.font = '13px Georgia, serif'; g.textAlign = 'left';
    const L = typeof FOOD_BY_ID !== 'undefined' ? ['espresso', 'cappuccino', 'croissant', 'cookie', 'sandwich'].map(k => [FOOD_BY_ID[k].name.split(' ')[0], FOOD_BY_ID[k].price.toFixed(2).replace('.', ',')]) : [['Expresso', '2,50'], ['Cappuccino', '3,80'], ['Croissant', '1,60'], ['Cookie', '2,20'], ['Sandwich', '5,50']];   // v53 : mêmes prix que le catalogue
    L.forEach(([a, b], k) => { g.fillText(a, 18, 48 + k * 16); g.textAlign = 'right'; g.fillText(b + ' €', w - 18, 48 + k * 16); g.textAlign = 'left'; });
  });
  _IT2.target = canvasTex(128, 192, (g, w, h) => {   // v47 : cible papier (silhouette et zones)
    g.fillStyle = '#efe9dc'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d1f22'; g.beginPath(); g.arc(w / 2, 40, 22, 0, 7); g.fill(); g.beginPath(); g.moveTo(w / 2 - 50, h); g.quadraticCurveTo(w / 2 - 52, 70, w / 2, 66); g.quadraticCurveTo(w / 2 + 52, 70, w / 2 + 50, h); g.fill();
    g.strokeStyle = '#efe9dc'; g.lineWidth = 2; for (const r of [10, 22, 34]) { g.beginPath(); g.arc(w / 2, 112, r, 0, 7); g.stroke(); } g.beginPath(); g.arc(w / 2, 40, 9, 0, 7); g.stroke();
    g.fillStyle = '#c8231e'; g.beginPath(); g.arc(w / 2, 112, 4, 0, 7); g.fill();
  });
  _IT2.led = canvasTex(128, 64, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let y = 2; y < h; y += 4) for (let x = 2; x < w; x += 4) { const v = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(x * 0.18) * Math.cos(y * 0.22)); g.fillStyle = `rgba(255,255,255,${v})`; g.fillRect(x - 1, y - 1, 2, 2); }
  });
  return _IT2;
}

/* ---------- tenues ---------- */
const PARTY_F = [0x111114, 0xb3122a, 0x0f5a3e, 0x1d3f9a, 0xd8b04a, 0xc8c8cc, 0x6a1a5a, 0xe86a8a, 0xf2f0ea];
const PARTY_M = [0xf2f0ea, 0x111114, 0x1d2a44, 0x3a3d44, 0x6a1a2a, 0x2a4a5a];
/* tenue de soirée : robes, tops habillés, chemises ; pas de sac à dos ni de bonnet */
function makePartyAppearance(seed) {
  const a = makeAppearance(seed), R = rng((seed ^ 0x5bd1e995) >>> 0);
  a.elder = false; a.backpack = false; a.bag = a.female && R() < 0.25; a.phone = false; a.hat = ''; a.scarf = false; a.coat = false; a.glasses = R() < 0.06;
  if (a.female) {
    a.height = 1.6 + R() * 0.15;
    if (R() < 0.6) { a.top = pick(R, PARTY_F); a.skirt = true; a.skirtCol = a.top; a.bottom = a.skin; a.legLow = a.skin; a.sleeve = R() < 0.6 ? a.skin : a.top; }
    else { a.top = pick(R, PARTY_F); a.sleeve = R() < 0.5 ? a.skin : a.top; a.skirt = R() < 0.4; a.skirtCol = pick(R, [0x111114, 0x1d1d20, 0xd8b04a, 0xc8c8cc]); a.bottom = a.skirt ? a.skin : pick(R, [0x111114, 0x1d2a44, 0xf2f0ea]); a.legLow = a.skirt ? a.skin : a.bottom; }
    a.shoes = pick(R, [0x111114, 0xb3122a, 0xd8b04a, 0xf2f0ea]);
    if (a.hairStyle === 'short' && R() < 0.5) a.hairStyle = 'long';
  } else {
    a.top = pick(R, PARTY_M); a.sleeve = R() < 0.8 ? a.top : a.skin; a.skirt = false; a.bottom = pick(R, [0x111114, 0x1d2a44, 0x2a2a30, 0x4a4a52]); a.legLow = a.bottom;
    if (R() < 0.3) { a.coat = true; a.top = pick(R, [0x111114, 0x1d2a44, 0x3a3d44]); a.sleeve = a.top; a.inner = pick(R, [0xf2f0ea, 0x111114]); a.open = true; }
    a.shoes = pick(R, [0x111114, 0x3a2a1e, 0xf2f0ea]);
  }
  a.party = true;
  return a;
}
/* personnel : barista, serveur, cuisinier, banquier, coiffeur, DJ, videur, barman */
function makeStaffAppearance(seed, look) {
  const a = makeAppearance(seed), R = rng((seed ^ 0x27d4eb2d) >>> 0);
  a.elder = false; a.backpack = false; a.bag = false; a.phone = false; a.hat = ''; a.scarf = false; a.skirt = false; a.coat = false;
  const set = (top, bottom, sleeveLong) => { a.top = top; a.sleeve = sleeveLong ? top : a.skin; a.bottom = bottom; a.legLow = bottom; };
  if (look === 'chef') set(0xf4f4f0, 0x2a2a30, true);
  else if (look === 'waiter') { set(0xf4f4f0, 0x111114, true); }
  else if (look === 'barista' || look === 'hair' || look === 'barman') set(0x111114, 0x1d1d20, R() < 0.5);
  else if (look === 'banker') { set(0x1d2a44, 0x1d2a44, true); a.coat = true; a.inner = 0xf2f0ea; a.open = true; }
  else if (look === 'dj') { set(0x111114, 0x111114, R() < 0.5); a.hat = R() < 0.5 ? 'cap' : ''; a.hatCol = 0x111114; }
  else if (look === 'bouncer') { if (a.female) a.female = R() < 0.25; set(0x0e0e10, 0x0e0e10, true); a.coat = true; a.build = 1.15 + R() * 0.12; a.height = Math.max(a.height, 1.82); }
  else if (look === 'seller') set(pick(R, [0x1d3f9a, 0x2f6a3a, 0x8a2f35]), 0x1d1d20, false);
  // v39 : personnel de l'aéroport et du port
  else if (look === 'agent') { set(0x16314f, 0x16314f, true); a.coat = true; a.inner = 0xf2f0ea; a.open = true; a.scarf = R() < 0.6; a.scarfCol = 0xc8262a; }
  else if (look === 'security') { set(0x1d2533, 0x1d2533, true); a.build = Math.max(a.build || 1, 1.05); }
  else if (look === 'handler') { set(0xff7a1a, 0x23262b, false); a.hat = R() < 0.4 ? 'cap' : ''; a.hatCol = 0x23262b; }
  else if (look === 'controller') { set(0xe8eef4, 0x2a2f3a, R() < 0.5); }
  else if (look === 'pilot') { set(0xf4f6f8, 0x111827, false); a.hat = 'cap'; a.hatCol = 0x111827; }
  if (typeof rbAssign === 'function') rbAssign(a, seed, { chef: 'Chef', pilot: 'Pilot', security: 'Security', bouncer: 'Security', agent: 'Business', banker: 'Business', controller: 'Business', handler: 'Construction', waiter: 'Business', barman: 'Business' }[look] || 'Adult');   // v41
  return a;
}
/* maillots de bain : short de bain (homme), deux-pièces ou une-pièce (femme), pieds nus */
const SWIM_COLS = [0xd2382a, 0x1d5fbf, 0xf2c94c, 0x111114, 0x2f8f6a, 0xe86a8a, 0xf2f0ea, 0x3ad0e0, 0xe07a2a, 0x7a2a8a];
function makeSwimAppearance(seed) {
  const a = makeAppearance(seed), R = rng((seed ^ 0x165667b1) >>> 0);
  a.backpack = false; a.bag = false; a.phone = false; a.scarf = false; a.coat = false; a.skirt = false; a.open = false;
  a.hat = R() < 0.2 ? 'cap' : ''; a.glasses = R() < 0.4;
  const c = pick(R, SWIM_COLS);
  if (a.female) { a.swim = R() < 0.65 ? 2 : 3; a.top = c; a.bottom = c; }
  else { a.swim = 1; a.top = a.skin; a.bottom = c; }
  a.sleeve = a.skin; a.legLow = a.skin; a.barefoot = true;
  a.rb = -1;   // v41 : maillots de bain : personnages MakeHuman
  return a;
}

/* orientation de chaque modèle : rotation à ajouter pour que la face avant regarde +z local (dossiers, têtes de lit vers -z) */
const PROP_FWD = {};
/* vêtements suspendus (profil extrudé, 3 cm d'épaisseur) : 0 t-shirt, 1 robe, 2 pantalon ; origine au crochet du cintre */
const _garm = [];
function garmentGeo(t) {
  if (_garm[t]) return _garm[t];
  const P = [[[-0.07, 0], [-0.2, -0.04], [-0.26, -0.21], [-0.18, -0.25], [-0.17, -0.22], [-0.17, -0.7], [0.17, -0.7], [0.17, -0.22], [0.18, -0.25], [0.26, -0.21], [0.2, -0.04], [0.07, 0], [0, -0.05]],
    [[-0.06, 0], [-0.14, -0.03], [-0.13, -0.3], [-0.25, -0.92], [0.25, -0.92], [0.13, -0.3], [0.14, -0.03], [0.06, 0], [0, -0.07]],
    [[-0.18, -0.02], [0.18, -0.02], [0.19, -0.66], [0.03, -0.66], [0, -0.32], [-0.03, -0.66], [-0.19, -0.66]]][t];
  const sh = new THREE.Shape(P.map(([a, b]) => new THREE.Vector2(a, b)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }); g.translate(0, 0, -0.015); g.rotateY(Math.PI / 2);
  return (_garm[t] = g.index ? g.toNonIndexed() : g);
}
let _hanger = null;
function hangerGeo() { return _hanger || (_hanger = mergeGeos([bx(0.012, 0.012, 0.38, 0, -0.03, 0), bx(0.01, 0.05, 0.01, 0, -0.005, 0)])); }

/* jeux d'articles pour les rayons */
const PROP_SETS = {
  grocery: ['kn_can', 'kn_can-small', 'kn_soda-can', 'kn_carton', 'kn_carton-small', 'kn_bottle', 'kn_bottle-large', 'kn_soda-bottle', 'kn_bottle-oil', 'kn_bottle-ketchup', 'kn_bottle-musterd', 'kn_honey', 'kn_peanut-butter', 'kn_cookie', 'kr_jar_A_medium', 'kr_jar_B_medium', 'kr_jar_C_medium', 'kr_jar_D_medium', 'kr_ketchup', 'kr_mustard', 'kn_loaf', 'kn_loaf-round', 'kn_cheese', 'kn_bread'],
  drinks: ['kn_soda-bottle', 'kn_soda-can', 'kn_carton', 'kn_bottle-large', 'kn_bottle', 'kn_wine-white', 'kn_carton-small'],
  bottles: ['kn_wine-red', 'kn_wine-white', 'kn_bottle', 'kn_bottle-large', 'kn_soda-bottle', 'kn_bottle-oil'],
  jars: ['kr_jar_A_small', 'kr_jar_B_medium', 'kr_jar_C_medium', 'kr_jar_D_medium', 'kn_honey', 'kn_bottle-oil', 'kn_cup-tea'],
  deco: ['kf_book_set', 'kf_book_single', 'kf_pictureframe_standing_A', 'kf_pictureframe_standing_B', 'kf_cactus_small_A', 'kf_cactus_small_B', 'kf_pillow_A', 'kf_pillow_B', 'kr_jar_A_large'],
  books: ['kf_book_set', 'kf_book_set', 'kf_book_single', 'kf_book_set', 'kf_pictureframe_standing_A'],
  pastry: ['kn_croissant', 'kn_donut-chocolate', 'kn_donut-sprinkles', 'kn_muffin', 'kn_cupcake', 'kn_cookie-chocolate', 'kn_pie', 'kn_cake'],
  candy: ['kn_candy-bar', 'kn_chocolate', 'kn_candy-bar', 'kn_cookie'],
  cafe: ['kr_jar_A_medium', 'kr_jar_B_medium', 'kn_cup-tea', 'kn_cup-tea', 'kn_honey', 'kn_bottle', 'kf_cactus_small_A'],
  salon: ['kn_bottle', 'kn_bottle-oil', 'kn_soda-bottle', 'kn_honey', 'kn_bottle-large', 'kr_jar_A_small'],
  fruit: ['kn_apple', 'kn_orange', 'kn_lemon', 'kn_pear', 'kn_tomato', 'kn_paprika', 'kn_eggplant', 'kn_corn', 'kn_carrot', 'kn_banana', 'kn_onion', 'kn_cabbage', 'kn_avocado'],
};
const PROP_H = { 'kn_cake': 0.1, 'kn_pie': 0.05, 'kn_cheese': 0.09, 'kn_whole-ham': 0.17, 'kr_ketchup': 0.2, 'kr_mustard': 0.2, 'kf_book_set': 0.24, 'kf_book_single': 0.24, 'kf_pillow_A': 0.14, 'kf_pillow_B': 0.14, 'kf_cactus_small_A': 0.22, 'kf_cactus_small_B': 0.22, 'kf_pictureframe_standing_A': 0.24, 'kf_pictureframe_standing_B': 0.2, 'kn_cup-tea': 0.07 };
for (const j of ['A', 'B', 'C', 'D']) for (const z of ['small', 'medium', 'large']) PROP_H['kr_jar_' + j + '_' + z] = z === 'large' ? 0.26 : z === 'medium' ? 0.18 : 0.14;   // hauteurs imposées (m) pour quelques articles

Object.assign(Interior, {
  /* objet 3D CC0 posé au sol (ou à la hauteur y), centré en (x, z), tourné de ry.
     o.dim = [largeur, hauteur, profondeur] visés (m) ; o.h = hauteur visée ; o.s = échelle ; o.col = volume de collision */
  prop(kit, name, x, y, z, ry = 0, o = {}) {
    const g0 = PropLib.has(name) ? PropLib.geo(name) : null; if (!g0) return null;
    const sz = g0.userData.size, r = ry + (PROP_FWD[name] || 0), yR = y; y += kit.y0 || 0;
    let sx, sy, sz2; if (o.dim) { sx = o.dim[0] / sz[0]; sy = o.dim[1] / sz[1]; sz2 = o.dim[2] / sz[2]; } else { const k = o.h ? o.h / sz[1] : o.w ? o.w / Math.max(sz[0], sz[2]) : (o.s || 1); sx = sy = sz2 = k; }
    if (o.inst) kit.inst(name, x, y - (kit.y0 || 0), z, r, sx, sy, sz2);
    else { const g = g0.clone(); g.scale(sx, sy, sz2); if (r) g.rotateY(r); g.translate(x, kit.relGeo ? yR : y, z); kit.geo(PropLib.mat(name, IM.prop), g); }   // v36 : étage des maisons (géométrie déjà décalée par l'enveloppe)
    const w = sz[0] * sx, h = sz[1] * sy, d = sz[2] * sz2, c = Math.abs(Math.cos(r)), sn = Math.abs(Math.sin(r)), hx = (c * w + sn * d) / 2, hz = (sn * w + c * d) / 2;
    if (o.col) kit.cols.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, y0: y, y1: y + h, type: 'wall' });
    return { w, h, d, hx, hz };
  },
  /* volume de collision rectangulaire (centre local lx, lz dans le repère tourné de ry) */
  colBox(kit, x, z, ry, lx, lz, w, d, y0, y1) {
    const c = Math.cos(ry), s = Math.sin(ry), cx = x + lx * c + lz * s, cz = z - lx * s + lz * c, yo = kit.y0 || 0, ac = Math.abs(c), as = Math.abs(s), hx = (ac * w + as * d) / 2, hz = (as * w + ac * d) / 2;
    kit.cols.push({ minX: cx - hx, maxX: cx + hx, minZ: cz - hz, maxZ: cz + hz, y0: y0 + yo, y1: y1 + yo, type: 'wall' });
  },
  /* article isolé (instancié) de hauteur h */
  item(kit, name, x, y, z, ry, h) { const sz = PropLib.has(name) && PropLib.size(name); if (!sz) return false; kit.inst(name, x, y, z, ry + (PROP_FWD[name] || 0), h / sz[1]); return true; },
  /* petits objets de bureau : tasse, livres, plante ou lampe (posés sur un plan à la hauteur y) */
  deskStuff(kit, x, y, z, R) {
    if (this.deskClutter) this.deskClutter(kit, x, y, z);   // v37 : clavier, souris, feuilles, pot à crayons
    this.cup(kit, x + 0.45, y, z + 0.12);
    if (R() < 0.6) this.item(kit, 'kf_book_set', x - 0.55, y, z - 0.18, (R() - 0.5) * 0.3, 0.2);
    const r = R(); if (r < 0.35) this.item(kit, 'kf_cactus_small_' + (R() < 0.5 ? 'A' : 'B'), x + 0.6, y, z - 0.2, 0, 0.2); else if (r < 0.6) this.item(kit, 'kf_lamp_table', x + 0.62, y, z - 0.22, -0.5, 0.36);
  },
  /* rangée d'articles d'un jeu (PROP_SETS) le long d'une tablette ; face avant tournée vers « face » */
  propRow(kit, ax, c0, c1, fixed, y, face, R, set, maxH = 0.32, block = 0.9, spc = 1) {
    const L = PROP_SETS[set]; let u = c0 + 0.03, name = null, next = c0;
    while (u < c1 - 0.06) {
      if (u >= next) { name = L[Math.floor(R() * L.length)]; next = u + block * (0.6 + R() * 0.8); }
      const sz = PropLib.size(name); if (!sz[1]) { u += 0.1; continue; }
      const k = Math.min(1.25, Math.min(PROP_H[name] || maxH, maxH) / sz[1]), w = Math.max(sz[0], 0.04) * k, d = sz[2] * k;
      if (u + w > c1 - 0.02) break;
      const along = ax === 'x', yaw = face + (R() - 0.5) * 0.25, step = (along ? w : (Math.abs(Math.sin(face)) > 0.5 ? w : d)) + 0.012;
      if (R() < 0.93) kit.inst(name, along ? u + step / 2 : fixed, y, along ? fixed : u + step / 2, yaw + (PROP_FWD[name] || 0), k);
      u += step * spc;
    }
  },
  /* petits meubles communs */
  chair(kit, x, z, ry, mat, y0 = 0, model) {
    if (this.prop(kit, model || (mat === IM.leather ? 'kf_chair_C' : 'kf_chair_A_wood'), x, y0, z, ry, { dim: [0.46, 0.9, 0.5] })) return;
    const c = kit.obj(x, z, ry, y0);
    c(mat, 0.42, 0.04, 0.42, 0, 0.46, 0); c(mat, 0.42, 0.42, 0.04, 0, 0.7, -0.19);
    for (const a of [-1, 1]) for (const b2 of [-1, 1]) c(mat, 0.035, 0.45, 0.035, a * 0.18, 0.225, b2 * 0.18);
  },
  roundTable(kit, x, z, mat, h = 0.74, r = 0.36) {
    if (h < 0.9 && this.prop(kit, 'kr_table_round_A_small', x, 0, z, 0, { dim: [2 * r + 0.1, h + 0.02, 2 * r + 0.1] })) { kit.cols.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, y0: 0, y1: h + 0.02, type: 'wall' }); return; }
    kit.geo(mat, cyl(r, r, 0.03, 18, x, h, z)); kit.geo(IM.metal, cyl(0.03, 0.03, h, 8, x, h / 2, z)); kit.geo(IM.metal, cyl(0.22, 0.24, 0.03, 14, x, 0.015, z));
    kit.cols.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, y0: 0, y1: h + 0.02, type: 'wall' });
  },
  stool(kit, x, z, h = 0.75, mat = IM.leather) { if (this.prop(kit, 'kf_chair_stool', x, 0, z, 0, { dim: [0.4, h + 0.03, 0.4] })) return; kit.geo(mat, cyl(0.19, 0.19, 0.06, 14, x, h, z)); kit.geo(IM.metal, cyl(0.025, 0.025, h, 8, x, h / 2, z)); kit.geo(IM.metal, cyl(0.2, 0.2, 0.02, 12, x, 0.01, z)); },
  pendant(it, x, z, top, mat = IM.shade) { const k = it.kit; k.geo(IM.dark, cyl(0.006, 0.006, 0.6, 4, x, top - 0.3, z)); k.geo(mat, cyl(0.05, 0.19, 0.18, 14, x, top - 0.69, z)); },
  cup(kit, x, y, z) { if (typeof PROP_DATA !== 'undefined') { kit.inst('kn_cup-tea', x, y, z, (x * 7.3 + z * 3.1) % 6.28, 0.075 / PropLib.size('kn_cup-tea')[1]); return; } kit.geo(IM.ceramic, cyl(0.045, 0.035, 0.08, 10, x, y + 0.04, z)); },
  /* rangée d'articles sur une étagère (lx = longueur, le long de l'axe ax) */
  goodsRow(kit, ax, c0, c1, fixed, y, depth, R, mats, hMin = 0.12, hMax = 0.3, face) {
    if (typeof PROP_DATA !== 'undefined') {   // articles réels à la place des pavés de couleur
      const set = typeof mats === 'string' ? mats : mats === IM.bottleLit ? 'bottles' : mats === IM.goods ? 'deco' : mats[0] === IM.bottle ? 'salon' : 'cafe';
      const f = face !== undefined ? face : ax === 'x' ? (fixed > 0 ? Math.PI : 0) : (fixed > 0 ? -Math.PI / 2 : Math.PI / 2);
      this.propRow(kit, ax, c0, c1, fixed, y, f, R, set, hMax + 0.04); return;
    }
    let u = c0 + 0.03;
    while (u < c1 - 0.08) { const w = 0.06 + R() * 0.14, h = hMin + R() * (hMax - hMin); if (u + w > c1 - 0.02) break; if (R() < 0.88) { const m = mats[Math.floor(R() * mats.length)]; if (ax === 'x') kit.box(m, w, h, depth, u + w / 2, y + h / 2, fixed); else kit.box(m, depth, h, w, fixed, y + h / 2, u + w / 2); } u += w + 0.02 + R() * 0.03; }
  },
  /* étagère murale (montants + tablettes + articles) contre le mur x = fixed (ax 'z') ou z = fixed (ax 'x') */
  wallShelves(kit, ax, fixed, c0, c1, side, R, n = 4, mats = IM.goods, H = 2.1, d = 0.38) {
    const off = fixed + side * (0.075 + d / 2 + 0.01), L = c1 - c0, cm = (c0 + c1) / 2;
    const B = (w, h, dd, u, y, o) => ax === 'x' ? kit.box(IM.woodDark, w, h, dd, u, y, o) : kit.box(IM.woodDark, dd, h, w, o, y, u);
    if (ax === 'x') kit.box(IM.woodDark, L, H, 0.03, cm, H / 2, fixed + side * 0.09, 0, true); else kit.box(IM.woodDark, 0.03, H, L, fixed + side * 0.09, H / 2, cm, 0, true);
    for (const e of [c0 + 0.02, c1 - 0.02]) B(0.04, H, d, e, H / 2, off);
    for (let k = 0; k < n; k++) { const y = 0.12 + k * (H - 0.2) / n; B(L, 0.03, d, cm, y, off); this.goodsRow(kit, ax, c0 + 0.04, c1 - 0.04, off, y + 0.015, d * 0.75, R, mats, 0.1, Math.min(0.32, (H - 0.2) / n - 0.06)); }
    // volume de collision au sol
    if (ax === 'x') kit.cols.push({ minX: c0, maxX: c1, minZ: Math.min(off - d / 2, off + d / 2), maxZ: Math.max(off - d / 2, off + d / 2), y0: 0, y1: H, type: 'wall' });
    else kit.cols.push({ minX: Math.min(off - d / 2, off + d / 2), maxX: Math.max(off - d / 2, off + d / 2), minZ: c0, maxZ: c1, y0: 0, y1: H, type: 'wall' });
  },
  art(kit, ax, fixed, c, y, side, R, w = 1.0, h = 0.7) {
    const o = fixed + side * 0.1, fr = R() < 0.5 ? IM.frameGold : IM.woodDark, cv = IM.canvas[Math.floor(R() * IM.canvas.length)];
    if (ax === 'x') { kit.box(fr, w + 0.08, h + 0.08, 0.03, c, y, o); kit.box(cv, w, h, 0.02, c, y, o + side * 0.012); }
    else { kit.box(fr, 0.03, h + 0.08, w + 0.08, o, y, c); kit.box(cv, 0.02, h, w, o + side * 0.012, y, c); }
  },

  /* ---------------- café ---------------- */
  layCafe(it, R) {
    const { W, D, H, kit } = it, bw = W / 2 - 0.075, bd = D / 2 - 0.075;
    const cL = Math.min(5.2, W * 0.42), cx = -bw + 0.35 + cL / 2, cz = bd - 1.5;
    it.foodAt = { x: cx, z: cz - 0.95 };   // v53 : on commande au comptoir
    kit.box(IM.woodDark, cL, 1.02, 0.6, cx, 0.51, cz, 0, true); kit.box(IM.stone, cL + 0.06, 0.04, 0.68, cx, 1.04, cz);
    kit.box(IM.glass, 1.2, 0.36, 0.5, cx + cL / 2 - 0.8, 1.24, cz);
    if (typeof PROP_DATA !== 'undefined') { const P = PROP_SETS.pastry; for (let k = 0; k < 8; k++) { const n = P[Math.floor(R() * P.length)], sz = PropLib.size(n); kit.inst(n, cx + cL / 2 - 1.32 + (k % 4) * 0.17, 1.06, cz - 0.1 + Math.floor(k / 4) * 0.2, R() * 6.28, Math.min(0.09 / sz[1], 0.15 / Math.max(sz[0], sz[2]))); } }
    else for (let k = 0; k < 6; k++) kit.box(IM.goods[[7, 2, 0, 9, 7, 2][k]], 0.14, 0.06, 0.14, cx + cL / 2 - 1.3 + (k % 3) * 0.24, 1.1, cz - 0.1 + Math.floor(k / 3) * 0.2);
    kit.box(IM.metal, 0.62, 0.44, 0.44, cx - cL / 2 + 0.7, 1.28, cz + 0.04); kit.box(IM.dark, 0.5, 0.06, 0.3, cx - cL / 2 + 0.7, 1.12, cz - 0.12);
    for (let k = 0; k < 4; k++) this.cup(kit, cx - cL / 2 + 1.25 + k * 0.14, 1.06, cz - 0.1);
    for (const y of [1.55, 1.95]) { kit.box(IM.woodDark, cL, 0.04, 0.28, cx, y, bd - 0.16); this.goodsRow(kit, 'x', cx - cL / 2 + 0.05, cx + cL / 2 - 0.05, bd - 0.17, y + 0.02, 0.18, R, [IM.ceramic, IM.bottle, IM.pot, IM.ceramic], 0.1, 0.24); }
    kit.box(IM.chalk, 2.0, 1.0, 0.03, cx, 2.55, bd - 0.02);
    it.spots.stand.push({ x: cx - 0.6, z: bd - 0.72, yaw: Math.PI, staff: true, look: 'barista' });
    if (cL > 4) it.spots.stand.push({ x: cx + 1.2, z: bd - 0.72, yaw: Math.PI, staff: true, look: 'barista' });
    // tables rondes, allée centrale libre
    const mats = [IM.woodLight, IM.woodDark];
    for (let x = -bw + 1.2; x <= bw - 1.75; x += 2.3) for (let z = -bd + 2.3; z <= cz - 1.6; z += 2.1) {
      if (Math.abs(x) < 1.25) continue;
      if (x - 0.9 < cx + cL / 2 && z > cz - 1.8) continue;
      this.roundTable(kit, x, z, mats[0]); this.cup(kit, x + 0.1, 0.755, z); if (R() < 0.5) this.cup(kit, x - 0.12, 0.755, z + 0.08);
      if (R() < 0.45) { const P = PROP_SETS.pastry, n = P[Math.floor(R() * P.length)]; this.item(kit, 'kn_plate', x - 0.08, 0.755, z - 0.12, 0, 0.02) && this.item(kit, n, x - 0.08, 0.765, z - 0.12, R() * 6, 0.06); }
      for (const sg of [-1, 1]) { this.chair(kit, x + sg * 0.62, z, sg < 0 ? Math.PI / 2 : -Math.PI / 2, IM.woodDark); it.spots.sit.push({ x: x + sg * 0.62, y: 0, z, yaw: sg < 0 ? Math.PI / 2 : -Math.PI / 2, pel: 0.54 }); }
      this.pendant(it, x, z, H);
    }
    // banquette le long du mur de droite
    kit.box(IM.velvet[3], 0.55, 0.45, D * 0.45, bw - 0.3, 0.225, -bd + 1.0 + D * 0.225, 0, true); kit.box(IM.velvet[3], 0.15, 0.55, D * 0.45, bw - 0.08, 0.7, -bd + 1.0 + D * 0.225);
    this.plant2(kit, -bw + 0.45, -bd + 0.5); this.plant2(kit, bw - 0.45, bd - 0.5);
    for (let k = 0; k < 2; k++) this.art(kit, 'z', -bw, -bd + 2.2 + k * 2.6, 1.65, 1, R);
    it.spots.loops.push([{ x: 0, z: -bd + 2.0 }, { x: 0, z: cz - 0.95 }, { x: Math.min(cx, -0.5), z: cz - 0.95 }, { x: 0, z: cz - 0.95 }]);
    for (let k = 0; k < 2; k++) this.light(it, -W / 4 + k * W / 2, H, -D / 6, 0.9);
    this.light(it, cx, H, cz - 0.5, 1.0); this.light(it, W / 4, H, D / 4, 0.8);
    it.title = 'Café';
  },

  /* ---------------- restaurant ---------------- */
  layResto(it, R) {
    const { W, D, H, kit } = it, bw = W / 2 - 0.075, bd = D / 2 - 0.075;
    // passe-plat de la cuisine (fond, à droite) et bar (fond, à gauche)
    const kL = Math.min(4, W * 0.32), kx = bw - 0.4 - kL / 2, kz = bd - 1.3;
    it.foodAt = { x: kx, z: kz - 0.95 };   // v53 : on commande au passe-plat
    kit.box(IM.metal, kL, 1.0, 0.6, kx, 0.5, kz, 0, true); kit.box(IM.metal, kL, 0.04, 0.4, kx, 1.45, kz);
    for (let k = 0; k < 3; k++) { if (this.item(kit, ['kn_plate-dinner', 'kr_food_dinner', 'kn_plate-dinner'][k], kx - kL / 2 + 0.6 + k * 0.9, 1.0, kz, R() * 6, k === 1 ? 0.2 : 0.06)) continue; kit.box(IM.ceramic, 0.28, 0.02, 0.28, kx - kL / 2 + 0.6 + k * 0.9, 1.02, kz); kit.box(IM.goods[[0, 3, 7][k]], 0.14, 0.05, 0.14, kx - kL / 2 + 0.6 + k * 0.9, 1.055, kz); }
    if (typeof PROP_DATA !== 'undefined') { this.prop(kit, 'kr_pot_B_stew', kx - kL / 2 + 0.5, 1.47, kz, 0, { w: 0.4 }); this.prop(kit, 'kr_pan_A', kx + kL / 2 - 0.6, 1.47, kz, Math.PI / 2, { w: 0.42 }); this.prop(kit, 'kr_pot_A', kx, 1.47, kz, 0, { w: 0.36 }); }
    kit.box(IM.dark, kL + 0.4, 1.2, 0.04, kx, 1.9, bd - 0.02);
    it.spots.stand.push({ x: kx, z: bd - 0.55, yaw: Math.PI, staff: true, look: 'chef' });
    const bL = Math.min(3.6, W * 0.28), bx2 = -bw + 0.35 + bL / 2, bz = bd - 1.3;
    kit.box(IM.woodDark, bL, 1.05, 0.6, bx2, 0.525, bz, 0, true); kit.box(IM.stone, bL + 0.05, 0.04, 0.66, bx2, 1.07, bz);
    kit.box(IM.woodDark, bL, 0.04, 0.26, bx2, 1.6, bd - 0.15); this.goodsRow(kit, 'x', bx2 - bL / 2 + 0.05, bx2 + bL / 2 - 0.05, bd - 0.16, 1.62, 0.12, R, IM.bottleLit, 0.22, 0.32);
    kit.box(IM.woodDark, bL, 0.04, 0.26, bx2, 2.05, bd - 0.15); this.goodsRow(kit, 'x', bx2 - bL / 2 + 0.05, bx2 + bL / 2 - 0.05, bd - 0.16, 2.07, 0.12, R, IM.bottleLit, 0.22, 0.32);
    it.spots.stand.push({ x: bx2, z: bd - 0.72, yaw: Math.PI, staff: true, look: 'barman' });
    // tables nappées (4 couverts)
    for (let x = -bw + 1.5; x <= bw - 1.4; x += 2.6) for (let z = -bd + 2.2; z <= bd - 3.4; z += 2.5) {
      if (Math.abs(x) < 1.3) continue;
      kit.box(IM.cloth, 1.15, 0.03, 0.8, x, 0.755, z, 0, true); kit.box(IM.cloth, 1.16, 0.25, 0.81, x, 0.63, z);
      for (const a of [-1, 1]) for (const b2 of [-1, 1]) kit.box(IM.woodDark, 0.05, 0.5, 0.05, x + a * 0.5, 0.25, z + b2 * 0.33);
      for (const a of [-0.28, 0.28]) for (const sg of [-1, 1]) { const ry = sg < 0 ? 0 : Math.PI; this.chair(kit, x + a, z + sg * 0.68, ry, IM.woodDark); it.spots.sit.push({ x: x + a, y: 0, z: z + sg * 0.68, yaw: ry, pel: 0.54 });
        if (!this.item(kit, 'kr_plate', x + a, 0.77, z + sg * 0.2, 0, 0.025)) { kit.box(IM.ceramic, 0.24, 0.012, 0.24, x + a, 0.776, z + sg * 0.2); kit.box(IM.glass, 0.06, 0.12, 0.06, x + a + 0.14, 0.83, z + sg * 0.08); }
        else { this.item(kit, 'kn_glass-wine', x + a + 0.14, 0.77, z + sg * 0.08, 0, 0.17); if (R() < 0.35) this.item(kit, R() < 0.5 ? 'kn_plate-dinner' : 'kn_salad', x + a, 0.782, z + sg * 0.2, R() * 6, 0.05); } }
      if (R() < 0.5) this.item(kit, R() < 0.6 ? 'kn_wine-red' : 'kn_wine-white', x + 0.18, 0.77, z, 0, 0.3);
      kit.geo(IM.ceramic, cyl(0.025, 0.025, 0.14, 8, x, 0.84, z)); kit.geo(IM.lampOn, cyl(0.012, 0.012, 0.03, 6, x, 0.925, z));
      this.pendant(it, x, z, H, IM.frameGold);
    }
    this.plant2(kit, -bw + 0.45, -bd + 0.5); this.plant2(kit, bw - 0.45, -bd + 0.5);
    for (let k = 0; k < 2; k++) { this.art(kit, 'z', -bw, -bd + 2.5 + k * 2.6, 1.7, 1, R); this.art(kit, 'z', bw, -bd + 2.5 + k * 2.6, 1.7, -1, R); }
    // serveur : tour des tables par l'allée centrale
    it.spots.loops.push([{ x: 0, z: -bd + 2 }, { x: 0, z: bd - 2.3 }, { x: kx - kL / 2 - 0.3 > 0 ? kx - kL / 2 - 0.3 : 0.6, z: bd - 2.3 }, { x: 0, z: bd - 2.3 }]);
    it.spots.loops[0].look = 'waiter';
    for (let k = 0; k < 3; k++) this.light(it, -W / 3 + k * W / 3, H, -D / 6, 0.85);
    this.light(it, bx2, H, bz - 0.5, 0.8); this.light(it, kx, H, kz - 0.5, 0.9);
    it.title = 'Restaurant';
  },

  /* ---------------- boutique ---------------- */
  layBoutique(it, R) {
    const { W, D, H, kit } = it, bw = W / 2 - 0.075, bd = D / 2 - 0.075;
    this.wallShelves(kit, 'z', -W / 2, -bd + 1.4, bd - 0.4, 1, R, 5);
    this.wallShelves(kit, 'z', W / 2, -bd + 1.4, bd - 2.6, -1, R, 5);
    // portants de vêtements
    for (let x = -bw + 2.3; x <= bw - 2.3; x += 2.4) for (let z = -bd + 2.6; z <= bd - 2.6; z += 2.4) {
      if (Math.abs(x) < 1.4) continue;
      const sp = R() < 0.5;
      if (sp) { // portant : deux montants, barre, vêtements suspendus
        for (const e of [-0.6, 0.6]) kit.box(IM.metal, 0.03, 1.5, 0.03, x + e, 0.75, z);
        kit.box(IM.metal, 1.3, 0.025, 0.025, x, 1.5, z); for (const e of [-0.6, 0.6]) kit.box(IM.metal, 0.03, 0.02, 0.5, x + e, 0.01, z);
        { const ty = R() < 0.5 ? 0 : 1 + Math.floor(R() * 2); for (let k = 0; k < 9; k++) { const m = IM.goods[Math.floor(R() * IM.goods.length)], gx = x - 0.52 + k * 0.13, t2 = R() < 0.7 ? ty : Math.floor(R() * 3), g = garmentGeo(t2).clone(); g.translate(gx, 1.47, z); kit.geo(m, g); kit.geo(IM.metal, hangerGeo().clone().translate(gx, 1.5, z)); } }
        kit.cols.push({ minX: x - 0.65, maxX: x + 0.65, minZ: z - 0.25, maxZ: z + 0.25, y0: 0, y1: 1.5, type: 'wall' });
      } else { // table de présentation : piles d'articles pliés
        kit.box(IM.woodLight, 1.3, 0.05, 0.8, x, 0.8, z, 0, true); kit.box(IM.woodLight, 1.2, 0.78, 0.7, x, 0.39, z);
        for (let k = 0; k < 6; k++) { const n = 2 + Math.floor(R() * 4), m = IM.goods[Math.floor(R() * IM.goods.length)], px = x - 0.42 + (k % 3) * 0.42, pz = z - 0.18 + Math.floor(k / 3) * 0.36;
          for (let q = 0; q < n; q++) { const jx = (R() - 0.5) * 0.03, jz = (R() - 0.5) * 0.02, jr = (R() - 0.5) * 0.08; kit.box(m, 0.3, 0.034, 0.26, px + jx, 0.842 + q * 0.04, pz + jz, jr); kit.box(m, 0.26, 0.008, 0.012, px + jx, 0.83 + q * 0.04 + 0.03, pz + jz + 0.128, jr); } }
      }
    }
    // mannequins en vitrine
    for (const x of [-bw + 1.2, bw - 1.2]) { kit.geo(IM.metal, cyl(0.18, 0.2, 0.03, 12, x, 0.015, -bd + 0.8)); kit.box(IM.metal, 0.03, 0.9, 0.03, x, 0.45, -bd + 0.8);
      { const m = IM.goods[Math.floor(R() * IM.goods.length)], z0 = -bd + 0.8, tor = new THREE.CylinderGeometry(0.15, 0.12, 0.58, 14); tor.scale(1, 1, 0.62); tor.translate(x, 1.19, z0); kit.geo(m, tor);
        kit.geo(m, sph(0.165, 12, 8, x, 1.44, z0, 1, 0.45, 0.62)); kit.geo(IM.white, cyl(0.04, 0.045, 0.1, 8, x, 1.56, z0)); kit.geo(IM.white, sph(0.095, 14, 10, x, 1.69, z0)); } kit.cols.push({ minX: x - 0.25, maxX: x + 0.25, minZ: -bd + 0.55, maxZ: -bd + 1.05, y0: 0, y1: 1.7, type: 'wall' }); }
    // caisse et miroir
    const cx = bw - 1.4, cz = bd - 1.2;
    { const cat = typeof it.b.biz === 'number' && BIZ[it.b.biz] ? BIZ[it.b.biz][1] : ''; if (['fashion', 'shoes', 'sport', 'jewel', 'optic'].includes(cat)) it.clothesAt = { x: cx, z: cz - 0.95 }; }   // v55 : caisse de la boutique de mode
    kit.box(IM.woodDark, 1.8, 1.0, 0.6, cx, 0.5, cz, 0, true); kit.box(IM.stone, 1.85, 0.04, 0.66, cx, 1.02, cz); kit.box(IM.screen, 0.32, 0.24, 0.03, cx - 0.3, 1.22, cz + 0.1); kit.box(IM.dark, 0.25, 0.08, 0.2, cx + 0.3, 1.08, cz);
    it.spots.stand.push({ x: cx, z: bd - 0.55, yaw: Math.PI, staff: true, look: 'seller' });
    kit.box(IM.mirror, 1.0, 1.8, 0.02, -bw + 3.2 > -1 ? -1.5 : -bw + 3.2, 1.1, bd - 0.02);
    this.prop(kit, 'kf_cactus_small_A', cx + 0.7, 1.04, cz - 0.05, 0, { h: 0.24 }); this.prop(kit, 'kf_pictureframe_standing_B', cx - 0.7, 1.04, cz - 0.1, Math.PI, { h: 0.2 });
    kit.box(pick(R, IM.fabric), 2.2, 0.01, 1.6, 0, 0.006, -bd + 2.0);
    this.plant2(kit, -bw + 0.45, -bd + 0.5);
    { const z0 = -bd + 2.0, z1 = bd - 1.9; it.spots.loops.push([{ x: 0, z: z0 }, { x: 0, z: z1 }, { x: -bw + 1.1, z: z1 }, { x: -bw + 1.1, z: z0 }]); }
    it.spots.stand.push({ x: -bw + 1.05, z: 0.3, yaw: -Math.PI / 2 });
    for (let k = 0; k < 3; k++) this.light(it, -W / 3 + k * W / 3, H, 0, 1.0);
    it.title = 'Boutique';
  },

  /* ---------------- v47 : armurerie (magasin et stand de tir) ----------------
     Devant : vitrine-comptoir, râteliers de fusils, panneau de pistolets, munitions, vendeur.
     Au fond, derrière une cloison vitrée : 4 postes de tir, cibles papier à 8-9 m. */
  layGunshop(it, R) {
    const { W, D, H, kit } = it, bw = W / 2 - 0.075, bd = D / 2 - 0.075;
    const zc = -D / 2 + 6.2;                 // cloison entre le magasin et le stand
    it.rangeZ = zc;
    this.wall(it, IM.rangeWall, 'x', zc, -W / 2, W / 2, H, 0, [{ c: bw - 1.0, w: 1.1, type: 'door' }, { c: -1.2, w: Math.min(W - 6, 9), type: 'window', sill: 1.05, top: 2.35 }]);
    // comptoir vitrine (armes posées sous le verre)
    const cz = zc - 1.9, cx0 = -bw + 2.2, cx1 = bw - 3.0, cw = cx1 - cx0, cxm = (cx0 + cx1) / 2;
    kit.box(IM.woodDark, cw, 0.62, 0.7, cxm, 0.31, cz, 0, true); kit.box(IM.gunMetal, cw + 0.04, 0.04, 0.74, cxm, 0.64, cz);
    kit.geo(IM.glass, bx(cw, 0.3, 0.68, cxm, 0.81, cz)); kit.box(IM.metal, cw + 0.04, 0.03, 0.74, cxm, 0.97, cz);
    for (let x = cx0 + 0.35; x < cx1 - 0.2; x += 0.55) { const r = (R() - 0.5) * 0.4; kit.box(IM.gunMetal, 0.22, 0.03, 0.06, x, 0.69, cz - 0.1, r); kit.box(IM.gunWood, 0.05, 0.03, 0.1, x - 0.07, 0.69, cz - 0.04, r); }
    kit.box(IM.screen, 0.34, 0.24, 0.03, cxm + cw / 2 - 0.5, 1.12, cz + 0.12); kit.box(IM.dark, 0.3, 0.06, 0.22, cxm + cw / 2 - 0.5, 1.0, cz + 0.05);
    it.spots.stand.push({ x: cxm - 0.6, z: cz + 0.75, yaw: Math.PI, staff: true, look: 'seller' });
    it.shopAt = { x: cxm - 0.6, z: cz - 0.75 };
    // panneau de pistolets (mur gauche) et râtelier de fusils (mur du fond du magasin, derrière le comptoir)
    const pz0 = -bd + 1.4, pz1 = zc - 0.6;
    kit.box(IM.pegboard, 0.03, 1.6, pz1 - pz0, -bw + 0.02, 1.45, (pz0 + pz1) / 2);
    for (let z = pz0 + 0.3; z < pz1 - 0.2; z += 0.42) for (let y = 0.95; y < 2.1; y += 0.36) { kit.box(IM.gunMetal, 0.05, 0.11, 0.24, -bw + 0.07, y, z); kit.box(IM.gunWood, 0.05, 0.13, 0.05, -bw + 0.07, y - 0.08, z + 0.08); }
    for (let x = cx0; x < cx1 + 0.4; x += 0.34) { const long = R() < 0.6; kit.box(IM.gunMetal, 0.06, long ? 1.0 : 0.8, 0.05, x, 1.6, zc - 0.13); kit.box(IM.gunWood, 0.07, 0.32, 0.06, x, 1.04 + (long ? 0 : 0.1), zc - 0.13); }
    kit.box(IM.woodDark, cx1 - cx0 + 0.5, 0.06, 0.18, cxm, 2.15, zc - 0.12); kit.box(IM.woodDark, cx1 - cx0 + 0.5, 0.06, 0.18, cxm, 0.98, zc - 0.12);
    // étagères de munitions (mur droit)
    for (let z = -bd + 1.6; z < zc - 2.6; z += 1.3) { kit.box(IM.woodDark, 0.45, 2.0, 1.2, bw - 0.24, 1.0, z, 0, true); for (let y = 0.35; y < 1.9; y += 0.38) for (let q = -0.45; q <= 0.45; q += 0.15) kit.box(IM.ammo[Math.floor(R() * IM.ammo.length)], 0.3, 0.12, 0.12, bw - 0.28, y + 0.06, z + q); }
    // vêtements tactiques et gilets sur portant
    { const x = -bw + 2.6, z = -bd + 1.8; for (const e of [-0.7, 0.7]) kit.box(IM.metal, 0.03, 1.5, 0.03, x + e, 0.75, z); kit.box(IM.metal, 1.5, 0.025, 0.025, x, 1.5, z);
      for (let k = 0; k < 6; k++) kit.box(pick(R, [IM.dark, IM.gunMetal, IM.ammo[2]]), 0.18, 0.62, 0.32, x - 0.55 + k * 0.22, 1.12, z); kit.cols.push({ minX: x - 0.8, maxX: x + 0.8, minZ: z - 0.25, maxZ: z + 0.25, y0: 0, y1: 1.5, type: 'wall' }); }
    // stand de tir
    const zb = zc + 1.3, n = 4, laneW = Math.min(1.7, (W - 1.6) / n), lx0 = -n * laneW / 2;
    kit.box(IM.woodDark, n * laneW, 0.06, 0.55, 0, 1.0, zb + 0.2); kit.box(IM.gunMetal, n * laneW, 0.94, 0.08, 0, 0.47, zb + 0.44, 0, true);
    it.targets = []; it.booths = [];
    for (let i = 0; i <= n; i++) { const x = lx0 + i * laneW; kit.box(IM.rangeWall, 0.06, 2.0, 1.4, x, 1.0, zb - 0.1, 0, true); }
    for (let i = 0; i < n; i++) {
      const x = lx0 + (i + 0.5) * laneW, tz = bd - 0.9 - (i % 2) * 1.2;
      kit.box(IM.metal, 0.02, 0.02, bd - zb, x, H - 0.25, (zb + bd) / 2);   // rail de la cible
      kit.box(IM.metal, 0.04, H - 1.95, 0.04, x, (H + 1.95) / 2 - 0.1, tz); kit.box(IM.target, 0.5, 0.75, 0.01, x, 1.55, tz);
      it.targets.push({ x, y: 1.55, z: tz - 0.01, w: 0.5, h: 0.75, holes: 0 });
      it.booths.push({ x, z: zb - 0.45 });
    }
    kit.box(IM.rubber, W - 0.3, H, 0.3, 0, H / 2, bd - 0.2);   // pare-balles du fond
    for (let z = zb + 1.5; z < bd - 1.5; z += 1.6) kit.box(IM.rangeWall, W - 0.3, 0.35, 0.08, 0, H - 0.3, z, 0);   // chicanes au plafond
    it.rangeAt = it.booths[0];
    for (let k = 0; k < 3; k++) this.light(it, -W / 3 + k * W / 3, H, (-D / 2 + zc) / 2, 1.0);
    this.light(it, -W / 4, H, bd - 1.2, 0.8); this.light(it, W / 4, H, zb + 0.4, 0.7);
    { const z0 = -bd + 2.6, z1 = cz - 1.0; it.spots.loops.push([{ x: -bw + 1.4, z: z0 }, { x: bw - 1.4, z: z0 }, { x: bw - 1.4, z: z1 }, { x: -bw + 1.4, z: z1 }]); }
    it.spots.stand.push({ x: -bw + 1.0, z: pz0 + 1.2, yaw: -Math.PI / 2 });
    it.title = 'Armurerie — comptoir : acheter · stand de tir au fond';
  },

  /* ---------------- banque ---------------- */
  layBank(it, R) {
    const { W, D, H, kit } = it, bw = W / 2 - 0.075, bd = D / 2 - 0.075;
    const cz = bd - 2.4, cL = W - 3.2;
    kit.box(IM.woodDark, cL, 1.1, 0.7, 0, 0.55, cz, 0, true); kit.box(IM.stone, cL + 0.06, 0.05, 0.8, 0, 1.12, cz);
    kit.box(IM.glass, cL, 1.0, 0.03, 0, 1.65, cz - 0.2);
    const n = Math.max(2, Math.floor(cL / 2.6));
    for (let k = 0; k < n; k++) {
      const x = -cL / 2 + (k + 0.5) * cL / n;
      kit.box(IM.screen, 0.45, 0.3, 0.03, x, 1.34, cz + 0.15); kit.box(IM.dark, 0.06, 1.0, 0.7, x + cL / n / 2, 1.65, cz);
      if (k < n - 1 || true) { this.prop(kit, 'kf_lamp_table', x + 0.5, 1.145, cz + 0.12, 0, { h: 0.36 }); this.item(kit, 'kf_book_single', x - 0.5, 1.145, cz + 0.1, Math.PI / 2, 0.05) ; }
      it.spots.stand.push({ x, z: cz + 0.75, yaw: Math.PI, staff: true, look: 'banker' });
      if (R() < 0.7) it.spots.stand.push({ x, z: cz - 0.7, yaw: 0 });
    }
    // porte du coffre-fort au fond
    { const g = new THREE.CylinderGeometry(1.0, 1.0, 0.18, 32).rotateX(Math.PI / 2).translate(0, 1.4, bd - 0.1); kit.geo(IM.vault, g); kit.geo(IM.vault, cyl(0.18, 0.18, 0.3, 16, 0, 1.4, bd - 0.25, Math.PI / 2, 0, 0)); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; kit.box(IM.metal, Math.abs(Math.cos(a)) * 0.9 + 0.05, Math.abs(Math.sin(a)) * 0.9 + 0.05, 0.05, 0, 1.4, bd - 0.38); } }
    // distributeurs, file d'attente, sièges
    for (let k = 0; k < 2; k++) { const z = -bd + 2.0 + k * 1.3; kit.box(IM.metal, 0.5, 1.6, 0.9, -bw + 0.3, 0.8, z, 0, true); kit.box(IM.screen, 0.03, 0.3, 0.4, -bw + 0.56, 1.25, z); kit.box(IM.dark, 0.04, 0.12, 0.3, -bw + 0.56, 0.95, z); }
    for (let k = 0; k < 4; k++) { const x = -1.6 + k * 1.05, z = cz - 1.6; kit.geo(IM.metal, cyl(0.04, 0.04, 0.95, 10, x, 0.475, z)); kit.geo(IM.metal, cyl(0.14, 0.15, 0.03, 12, x, 0.015, z)); if (k < 3) kit.box(IM.rope, 1.0, 0.04, 0.04, x + 0.525, 0.88, z); }
    for (let k = 0; k < 4; k++) { const z = -bd + 1.8 + k * 0.62; this.chair(kit, bw - 0.4, z, -Math.PI / 2, IM.leather); it.spots.sit.push({ x: bw - 0.4, y: 0, z, yaw: -Math.PI / 2, pel: 0.54 }); }
    this.plant2(kit, bw - 0.45, -bd + 0.5); this.plant2(kit, -bw + 0.45, cz - 1.0); this.plant2(kit, bw - 0.45, cz - 1.0);
    if (!this.prop(kit, 'kf_rug_rectangle_stripes_A', 0, 0, -bd + 2.4, 0, { dim: [3.0, 0.012, 2.0] })) kit.box(pick(R, IM.fabric), 3.0, 0.01, 2.0, 0, 0.006, -bd + 2.4);
    for (let k = 0; k < 2; k++) this.prop(kit, k ? 'kf_pictureframe_large_B' : 'kf_pictureframe_large_A', bw - 0.09, 1.55, -bd + 2.4 + k * 1.2, -Math.PI / 2, { h: 0.75 });
    it.spots.loops.push([{ x: 0.4, z: -bd + 2.0 }, { x: 0.4, z: cz - 2.3 }, { x: -bw + 1.2, z: cz - 2.3 }, { x: -bw + 1.2, z: -bd + 2.6 }]);
    for (let k = 0; k < 3; k++) this.light(it, -W / 3 + k * W / 3, H, -D / 8, 1.0);
    this.light(it, 0, H, cz + 0.6, 0.8);
    it.title = 'Banque';
  },

  /* ---------------- salon de coiffure ---------------- */
  laySalon(it, R) {
    const { W, D, H, kit } = it, bw = W / 2 - 0.075, bd = D / 2 - 0.075;
    const n = Math.max(2, Math.min(4, Math.floor((D - 3) / 1.6)));
    for (let k = 0; k < n; k++) {
      const z = -bd + 1.8 + k * 1.6;
      kit.box(IM.white, 0.45, 0.85, 1.1, -bw + 0.25, 0.425, z, 0, true); kit.box(IM.mirror, 0.02, 1.0, 0.8, -bw + 0.01, 1.5, z);
      for (let q = 0; q < 3; q++) { const L = PROP_SETS.salon; if (!this.item(kit, L[Math.floor(R() * L.length)], -bw + 0.2, 0.85, z - 0.3 + q * 0.12, Math.PI / 2, 0.15 + R() * 0.05)) kit.box(IM.goods[Math.floor(R() * IM.goods.length)], 0.06, 0.16, 0.06, -bw + 0.2, 0.93, z - 0.3 + q * 0.12); }
      // fauteuil de coiffure : pied, assise, dossier
      const p = kit.obj(-bw + 1.15, z, -Math.PI / 2);
      p(IM.metal, 0.3, 0.3, 0.3, 0, 0.15, 0); p(IM.leather, 0.55, 0.12, 0.55, 0, 0.5, 0, true); p(IM.leather, 0.55, 0.65, 0.1, 0, 0.88, -0.24); p(IM.leather, 0.08, 0.22, 0.45, 0.27, 0.66, 0); p(IM.leather, 0.08, 0.22, 0.45, -0.27, 0.66, 0);
      if (R() < 0.7) { it.spots.sit.push({ x: -bw + 1.15, y: 0, z, yaw: -Math.PI / 2, pel: 0.62 }); it.spots.stand.push({ x: -bw + 1.85, z: z + 0.35, yaw: -Math.PI / 2 - 0.4, staff: true, look: 'hair' }); }
    }
    // bacs à shampoing au fond
    for (let k = 0; k < 2; k++) { const x = 0.5 + k * 1.3; kit.box(IM.dark, 0.7, 0.9, 0.55, x, 0.45, bd - 0.35, 0, true); kit.box(IM.ceramic, 0.55, 0.12, 0.4, x, 0.95, bd - 0.38); }
    this.sofa(kit, bw - 0.55, -bd + 2.2, -Math.PI / 2, R); it.spots.sit.push(...this.sofaSeats(bw - 0.55, -bd + 2.2, -Math.PI / 2, 0, 0.62));
    this.wallShelves(kit, 'z', W / 2, -bd + 3.6, Math.min(bd - 0.8, -bd + 6.0), -1, R, 4, [IM.bottle, IM.ceramic, IM.goods[9], IM.goods[5]], 1.8, 0.3);
    kit.box(IM.woodDark, 1.2, 1.0, 0.5, 1.7, 0.5, -bd + 1.2, 0, true); kit.box(IM.screen, 0.3, 0.22, 0.03, 1.7, 1.15, -bd + 1.25);
    this.plant2(kit, -bw + 0.45, -bd + 0.5);
    // îlot central : présentoir de produits, tapis, portemanteau, table basse et magazines près du canapé
    { const ix = 0.4, iz = 0.2; kit.geo(IM.woodLight, cyl(0.55, 0.55, 0.9, 18, ix, 0.45, iz)); kit.cols.push({ minX: ix - 0.55, maxX: ix + 0.55, minZ: iz - 0.55, maxZ: iz + 0.55, y0: 0, y1: 0.9, type: 'wall' });
      for (let q = 0; q < 10; q++) { const a = q / 10 * 6.28, L = PROP_SETS.salon; if (!this.item(kit, L[q % L.length], ix + Math.cos(a) * 0.4, 0.9, iz + Math.sin(a) * 0.4, Math.PI / 2 - a, 0.17)) kit.box(IM.goods[q % IM.goods.length], 0.07, 0.18, 0.07, ix + Math.cos(a) * 0.4, 0.99, iz + Math.sin(a) * 0.4); }
      kit.geo(IM.plant, sph(0.18, 8, 6, ix, 1.05, iz)); kit.box(pick(R, IM.fabric), 2.6, 0.01, 1.8, ix, 0.006, iz);
      kit.geo(IM.metal, cyl(0.02, 0.02, 1.75, 6, bw - 0.4, 0.875, bd - 0.4)); kit.geo(IM.metal, cyl(0.2, 0.2, 0.02, 10, bw - 0.4, 0.01, bd - 0.4)); kit.box(IM.goods[4], 0.35, 0.7, 0.2, bw - 0.4, 1.3, bd - 0.32);
      kit.box(IM.woodDark, 0.8, 0.4, 0.45, bw - 1.6, 0.2, -bd + 2.2, 0, true); for (let q = 0; q < 3; q++) kit.box(IM.goods[q + 1], 0.2, 0.01, 0.28, bw - 1.8 + q * 0.2, 0.405 + q * 0.01, -bd + 2.2); }
    for (let k = 0; k < 2; k++) this.light(it, -W / 4 + k * W / 2, H, 0, 1.0);
    it.title = 'Salon de coiffure';
  },

  /* ---------------- boîte de nuit ---------------- */
  layClub(it, R) {
    const { W, D, H, kit } = it, bw = W / 2 - 0.075, bd = D / 2 - 0.075;
    // piste de danse lumineuse (carreaux qui changent de couleur au rythme)
    const fw = Math.min(10, Math.floor(W * 0.4)), fd = Math.min(7, Math.floor(D * 0.4)), fx = 0.5, fz = 0.3;
    const tiles = [[], [], [], []];
    for (let i = 0; i < fw; i++) for (let j = 0; j < fd; j++) { const x = fx - fw / 2 + i + 0.5, z = fz - fd / 2 + j + 0.5; tiles[(i * 3 + j * 2 + (i * j) % 3) % 4].push(bx(0.96, 0.02, 0.96, x, 0.01, z)); }
    for (let k = 0; k < 4; k++) kit.geo(IM.floorLit[k], mergeGeos(tiles[k]));
    // cabine du DJ sur une estrade, mur de LED derrière, enceintes
    const djz = bd - 1.2;
    kit.box(IM.dark, 5.0, 0.5, 2.2, fx, 0.25, djz, 0, true); kit.box(IM.ledStrip, 5.0, 0.04, 0.04, fx, 0.48, djz - 1.11);
    kit.box(IM.leather, 2.6, 1.0, 0.7, fx, 1.0, djz - 0.5); kit.box(IM.dark, 0.5, 0.04, 0.4, fx - 0.6, 1.52, djz - 0.5); kit.box(IM.dark, 0.5, 0.04, 0.4, fx + 0.6, 1.52, djz - 0.5); kit.box(IM.screen, 0.6, 0.12, 0.35, fx, 1.56, djz - 0.5);
    kit.box(IM.ledStrip, 2.6, 0.05, 0.03, fx, 0.9, djz - 0.86);
    { const led = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(7, W * 0.32), 2.8), IM.led); led.position.set(fx, 2.3, bd - 0.02); led.rotation.y = Math.PI; it.scene.add(led); }
    for (const s of [-1, 1]) { const x = fx + s * 3.6; kit.box(IM.dark, 0.9, 2.4, 0.8, x, 1.2, bd - 0.6, 0, true); for (const y of [0.6, 1.4, 2.0]) kit.geo(IM.metal, cyl(y > 1.8 ? 0.12 : 0.28, y > 1.8 ? 0.12 : 0.28, 0.03, 16, x, y, bd - 1.02, Math.PI / 2, 0, 0)); }
    it.spots.stand.push({ x: fx, z: djz + 0.3, y: 0.5, yaw: Math.PI, staff: true, look: 'dj', mode: 'dance' });
    // bar le long du mur gauche : comptoir lumineux, bouteilles éclairées, tabourets
    const bL = Math.min(D - 6, 9), bz = -bd + 3 + bL / 2, bxw = -bw + 1.6;
    kit.box(IM.dark, 0.7, 1.08, bL, bxw, 0.54, bz, 0, true); kit.box(IM.stone, 0.8, 0.04, bL + 0.05, bxw, 1.1, bz); kit.box(IM.ledStrip, 0.03, 0.05, bL, bxw + 0.36, 0.95, bz);
    for (const y of [1.3, 1.75, 2.2]) { kit.box(IM.dark, 0.28, 0.04, bL - 0.4, -bw + 0.16, y, bz); this.goodsRow(kit, 'z', bz - bL / 2 + 0.25, bz + bL / 2 - 0.25, -bw + 0.17, y + 0.02, 0.12, R, IM.bottleLit, 0.22, 0.34); }
    kit.box(IM.ledStrip, 0.03, 0.03, bL - 0.4, -bw + 0.3, 1.27, bz);
    for (let z = bz - bL / 2 + 0.5; z < bz + bL / 2 - 0.3; z += 0.85) { this.stool(kit, bxw + 0.75, z, 0.78); if (R() < 0.5) this.item(kit, R() < 0.6 ? 'kn_cocktail' : 'kn_glass', bxw + 0.22, 1.12, z + 0.1, R() * 6, 0.15); if (R() < 0.55) it.spots.sit.push({ x: bxw + 0.75, y: 0, z, yaw: -Math.PI / 2, pel: 0.84 }); }
    it.spots.stand.push({ x: -bw + 0.75, z: bz - bL / 4, yaw: Math.PI / 2, staff: true, look: 'barman' });
    it.spots.stand.push({ x: -bw + 0.75, z: bz + bL / 4, yaw: Math.PI / 2, staff: true, look: 'barman' });
    // carrés VIP le long du mur droit : banquettes de velours, tables basses, seaux à glace
    for (let k = 0; k < 3; k++) {
      const z = -bd + 3.2 + k * Math.max(2.8, (D - 6) / 3); if (z > bd - 2.8) break;
      const vm = IM.velvet[k % IM.velvet.length];
      this.sofa(kit, bw - 0.55, z, -Math.PI / 2, R, vm);
      it.spots.sit.push(...this.sofaSeats(bw - 0.55, z, -Math.PI / 2, 0, 0.62));
      kit.box(vm, 0.12, 1.2, 2.4, bw - 0.08, 0.6, z);
      kit.box(IM.dark, 0.9, 0.42, 0.6, bw - 1.75, 0.21, z, 0, true); kit.geo(IM.metal, cyl(0.12, 0.1, 0.22, 12, bw - 1.75, 0.53, z)); if (!this.item(kit, 'kn_wine-white', bw - 1.75, 0.5, z, 0, 0.32)) kit.box(IM.bottleLit[1], 0.07, 0.3, 0.07, bw - 1.75, 0.62, z); for (const o of [-0.25, 0.25]) this.item(kit, 'kn_cocktail', bw - 1.6, 0.42, z + o, R() * 6, 0.16);
      kit.box(IM.ledStrip, 0.03, 0.03, 2.4, bw - 0.12, 1.25, z);
    }
    // mange-debout autour de la piste (on discute debout)
    for (const [x, z] of [[fx - fw / 2 - 1.2, fz - fd / 2 - 0.6], [fx + fw / 2 + 1.2, fz - fd / 2 - 0.6], [fx - fw / 2 - 1.2, fz + fd / 2 - 0.4]]) {
      if (x < bxw + 1.6 || x > bw - 2.6) continue;
      this.roundTable(kit, x, z, IM.dark, 1.08, 0.3); if (!this.item(kit, 'kn_cocktail', x + 0.05, 1.1, z, R() * 6, 0.17)) kit.box(IM.bottleLit[2], 0.06, 0.2, 0.06, x, 1.2, z); else this.item(kit, 'kn_soda-glass', x - 0.1, 1.1, z + 0.06, 0, 0.14);
      it.spots.chat.push({ x, z });
    }
    // danseurs : places réparties sur la piste, tournés vers le DJ (légèrement de biais)
    for (let i = 0; i < fw; i += 1) for (let j = 0; j < fd; j += 1) {
      if (R() > 0.42) continue;
      const x = fx - fw / 2 + i + 0.5 + (R() - 0.5) * 0.4, z = fz - fd / 2 + j + 0.5 + (R() - 0.5) * 0.4;
      it.spots.dance.push({ x, z, yaw: (R() - 0.5) * 1.8 + (R() < 0.25 ? Math.PI : 0) });
    }
    while (it.spots.dance.length > 16) it.spots.dance.splice(Math.floor(R() * it.spots.dance.length), 1);
    it.spots.stand.push({ x: 1.6, z: -bd + 1.2, yaw: 0, staff: true, look: 'bouncer' });
    // boule à facettes et faisceaux qui balaient la salle
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), IM.mirror); ball.position.set(fx, H - 0.6, fz); it.scene.add(ball);
    it.scene.add(new THREE.Mesh(cyl(0.006, 0.006, 0.4, 4, fx, H - 0.2, fz), IM.dark));
    const beams = [];
    for (let k = 0; k < 6; k++) {
      const g = new THREE.Group(), x = fx + (k % 3 - 1) * fw * 0.35, z = fz + (k < 3 ? -1 : 1) * fd * 0.32;
      g.position.set(x, H - 0.05, z);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.85, H - 0.3, 14, 1, true).translate(0, -(H - 0.3) / 2, 0), IM.beam[k % 4]);
      g.add(cone); it.scene.add(g); beams.push({ g, ph: k * 1.3, sp: 0.6 + (k % 3) * 0.25 });
      it.scene.add(new THREE.Mesh(cyl(0.12, 0.12, 0.18, 10, x, H - 0.1, z), IM.dark));
    }
    // éclairage coloré (lumières fixes en nombre, couleur et intensité animées)
    const cols = [0xff2a9a, 0x2ad8ff, 0x9a5aff, 0xff2a9a, 0x3a8aff, 0xffb020];
    const pos = [[fx - 2.5, fz - 1.5], [fx + 2.5, fz - 1.5], [fx, fz + 2], [bxw + 0.8, bz], [bw - 1.5, 0], [fx, djz]];
    pos.forEach(([x, z], k) => { it.lights.push({ x, y: H - 0.2, z, i: 0.9, c: cols[k], r: 12 }); });
    it.hemiK = 0.35;
    it.setup = (it2) => {
      const L = it2.lights.slice(0, 6).map(l => l.obj), cA = new THREE.Color(), cB = new THREE.Color(), base = cols.map(c => new THREE.Color(c));
      let t = 0;
      it2.anims.push((dt) => {
        t += dt; const beat = t * 124 / 60, pulse = Math.pow(1 - (beat % 1), 3);
        for (let k = 0; k < 4; k++) IM.floorLit[k].emissiveIntensity = 0.35 + 1.5 * Math.max(0, Math.sin((beat * 0.5 + k * 0.25) * Math.PI * 2)) * (0.6 + 0.4 * pulse);
        IM.led.emissive.setHSL((t * 0.05) % 1, 0.9, 0.5); IM.led.emissiveIntensity = 0.8 + 0.8 * pulse;
        IM.ledStrip.emissive.setHSL((t * 0.08 + 0.5) % 1, 1, 0.5);
        for (const b of beams) { b.g.rotation.z = Math.sin(t * b.sp + b.ph) * 0.55; b.g.rotation.x = Math.cos(t * b.sp * 0.8 + b.ph) * 0.45; }
        ball.rotation.y += dt * 0.6;
        L.forEach((l, k) => { if (!l) return; cA.copy(base[k]); cB.copy(base[(k + 2) % 6]); l.color.copy(cA.lerp(cB, 0.5 + 0.5 * Math.sin(t * 0.7 + k))); l.intensity = 1.0 + 1.4 * pulse * (k % 2 ? 1 : 0.6); });
      });
    };
    it.title = 'Boîte de nuit';
  },
});
