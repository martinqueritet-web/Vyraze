/* =====================================================================
   Module 07i : missions de grand banditisme (histoire en chaîne)
   Lucien Varenne, receleur du quartier industriel, te confie des coups de plus en plus gros.
   Chaque réussite débloque la suivante (marqueur rouge « V » à sa planque) :
   vols sur commande, transport de marchandise, exfiltration, puis braquages en étapes
   (repérage, préparation du véhicule de fuite, le coup, la fuite). Une fois l'histoire finie,
   Varenne propose des contrats à répétition. Personnages, lieux et enseignes sont fictifs.
   Les missions sont décrites par des étapes (aller à, voler, livrer, semer la police, gardes,
   braquage, récupérer un complice, intercepter un fourgon, poursuivants armés).
   ===================================================================== */
const HEIST_COL = 0xd0202a, HEIST_CSS = '#e0303a';
const Heists = {
  active: null, drivers: [], cars: [], allies: [], spots: null, t: 0, uiT: 0,
  /* ---------- lieux (déterministes, trouvés sur la carte) ---------- */
  doors(kind, zones, cx, cz, dmin, dmax) {
    const out = [], i0 = Math.floor((cx - dmax) / B), i1 = Math.floor((cx + dmax) / B), j0 = Math.floor((cz - dmax) / B), j1 = Math.floor((cz + dmax) / B);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const p = World.blockPlan(i, j); if (!p || p.type === 'station') continue;
      for (const b of p.blds) {
        if (!b.acc || b.acc.kind !== kind || b.station) continue;
        const d = Math.hypot(b.acc.x - cx, b.acc.z - cz); if (d < dmin || d > dmax) continue;
        if (zones && !zones.includes(World.zoneOf(b.x, b.z))) continue;
        out.push({ x: b.acc.x, z: b.acc.z, b, d });
      }
    }
    out.sort((a, b) => a.d - b.d);
    return out;
  },
  /* point de trottoir devant une porte, et point de route correspondant */
  front(door) {
    const b = door.b, nx = door.x - b.x, nz = door.z - b.z, nl = Math.hypot(nx, nz) || 1;
    const sx = door.x + nx / nl * 2.2, sz = door.z + nz / nl * 2.2;
    const R = rng(Math.floor(door.x * 13 + door.z * 7)), c = Missions.curbAt(door.x + nx / nl * 12, door.z + nz / nl * 12, R);
    return { fx: sx, fz: sz, cx: c ? c.x : sx, cz: c ? c.z : sz, yaw: c ? c.yaw : 0 };
  },
  getSpots() {
    if (this.spots) return this.spots;
    const S = {}, X = START.x, Z = START.z;
    const pick = (L, k) => L.length ? L[Math.min(L.length - 1, k)] : null;
    S.planque = pick(this.doors('warehouse', ['industrial'], X, Z, 250, 2600), 0) || pick(this.doors('warehouse', null, X, Z, 150, 3000), 0);
    const P = S.planque || { x: X + 400, z: Z + 400 };
    S.bijou = pick(this.doors('shop', ['downtown', 'city'], X, Z, 500, 1600), 3) || pick(this.doors('shop', null, X, Z, 300, 2000), 2);
    S.banque = pick(this.doors('lobby', ['downtown'], 0, 0, 0, 900), 1) || pick(this.doors('lobby', null, X, Z, 300, 2000), 0);
    S.nico = pick(this.doors('lobby', ['city', 'suburb'], P.x, P.z, 700, 1800), 2) || pick(this.doors('house2', null, P.x, P.z, 600, 2000), 0);
    S.garage = pick(this.doors('warehouse', null, P.x, P.z, 900, 2200), 3) || pick(this.doors('shop', null, P.x, P.z, 900, 2200), 0);
    S.hangar = pick(this.doors('warehouse', null, P.x, P.z, 1300, 2600), 6) || pick(this.doors('warehouse', null, X, Z, 1000, 3000), 2);
    for (const k in S) if (S[k]) Object.assign(S[k], this.front(S[k]));
    return (this.spots = S);
  },
  curbNear(x, z, seed) { return Missions.curbAt(x, z, rng(seed)); },
  /* ---------- l'histoire ---------- */
  CHAIN: [
    { title: 'Les présentations', type: 'Vol sur commande', reward: 3000, xp: 300,
      brief: 'Varenne : « Une berline noire dort près d\'ici. Ramène-la à la planque, sans les flics au cul. »',
      build(H, S) { const c = H.curbNear(S.planque.x + 520, S.planque.z - 380, 11); return [
        { k: 'spawnCar', id: 'cible', type: 'sedan2', color: 0x111214, x: c.x, z: c.z, yaw: c.yaw, park: true },
        { k: 'steal', id: 'cible', text: 'Vole la berline noire' },
        { k: 'deliver', id: 'cible', x: S.planque.cx, z: S.planque.cz, noStars: true, text: 'Ramène-la à la planque' }]; } },
    { title: 'La cargaison', type: 'Transport', reward: 4500, xp: 380,
      brief: 'Varenne : « Les Corbeaux lorgnent ma marchandise. Prends la camionnette et livre-la au hangar. Tiens, un pistolet, au cas où. »',
      build(H, S) { return [
        { k: 'give', gun: 'pistol', ammo: 60 },
        { k: 'spawnCar', id: 'van', type: 'van', color: 0x6b6f75, x: S.planque.cx, z: S.planque.cz, yaw: S.planque.yaw, park: true, owned: true },
        { k: 'steal', id: 'van', text: 'Monte dans la camionnette' },
        { k: 'attackers', n: 2, after: 0.25, x: S.hangar.cx, z: S.hangar.cz },
        { k: 'deliver', id: 'van', x: S.hangar.cx, z: S.hangar.cz, text: 'Livre la cargaison au hangar (G : tirer)' }]; } },
    { title: 'Sortir Nico', type: 'Exfiltration', reward: 5000, xp: 420,
      brief: 'Varenne : « Nico est coincé, les Corbeaux encerclent l\'immeuble. Va le chercher et ramène-le en lieu sûr. »',
      build(H, S) { return [
        { k: 'goto', x: S.nico.cx, z: S.nico.cz, r: 30, text: 'Rejoins l\'immeuble de Nico' },
        { k: 'guards', n: 3, x: S.nico.fx, z: S.nico.fz, text: 'Débarrasse-toi des Corbeaux' },
        { k: 'pickup', x: S.nico.fx, z: S.nico.fz, cx: S.nico.cx, cz: S.nico.cz, text: 'Récupère Nico en voiture' },
        { k: 'stars', n: 2 }, { k: 'attackers', n: 1, after: 0 },
        { k: 'deliver', x: S.planque.cx, z: S.planque.cz, noStars: true, text: 'Ramène Nico à la planque et sème la police' }]; } },
    { title: 'Repérage : la bijouterie', type: 'Braquage — étape 1', reward: 1500, xp: 250,
      brief: 'Varenne : « La bijouterie Orvane. Fais le tour discrètement : trois points d\'observation, pas de vagues. »',
      build(H, S) { const b = S.bijou; return [
        { k: 'goto', x: b.cx, z: b.cz, r: 12, stop: true, hold: 2, noStars: true, limit: 240, text: 'Point d\'observation 1 : devant la vitrine' },
        { k: 'goto', x: b.x + (b.x - b.b.x) * 0 + 40, z: b.z + 30, r: 14, stop: true, hold: 2, noStars: true, curb: true, text: 'Point 2 : l\'arrière du bâtiment' },
        { k: 'goto', x: b.x - 60, z: b.z - 20, r: 14, stop: true, hold: 2, noStars: true, curb: true, text: 'Point 3 : la route de fuite' },
        { k: 'deliver', x: S.planque.cx, z: S.planque.cz, text: 'Rentre à la planque' }]; } },
    { title: 'Préparation : la voiture de fuite', type: 'Braquage — étape 2', reward: 3500, xp: 320,
      brief: 'Varenne : « Il nous faut une sportive. Il y en a une au garage des Corbeaux, gardée. Prends ce pistolet-mitrailleur. »',
      build(H, S) { const g = S.garage, b = S.bijou, c = H.curbNear(b.cx + 140, b.cz + 60, 77); return [
        { k: 'give', gun: 'smg', ammo: 120 },
        { k: 'spawnCar', id: 'fuite', type: 'sport', color: 0x1d5fd6, x: g.cx, z: g.cz, yaw: g.yaw, park: true },
        { k: 'goto', x: g.cx, z: g.cz, r: 40, text: 'Va au garage des Corbeaux' },
        { k: 'guards', n: 3, x: g.fx, z: g.fz, text: 'Neutralise les gardes' },
        { k: 'steal', id: 'fuite', text: 'Prends la sportive bleue' },
        { k: 'deliver', id: 'fuite', x: c.x, z: c.z, noStars: true, park: true, text: 'Gare-la près de la bijouterie, sans être suivi' }]; } },
    { title: 'Le coup : la bijouterie', type: 'Braquage — le coup', reward: 15000, xp: 900,
      brief: 'Varenne : « C\'est le grand soir. Tu entres, tu menaces, tu prends et tu files vers la sportive. Puis tu sèmes tout le monde. »',
      build(H, S) { const b = S.bijou, c = H.curbNear(b.cx + 140, b.cz + 60, 77); return [
        { k: 'spawnCar', id: 'fuite', type: 'sport', color: 0x1d5fd6, x: c.x, z: c.z, yaw: c.yaw, park: true, owned: true },
        { k: 'goto', x: b.fx, z: b.fz, r: 3, onFoot: true, text: 'Va à pied devant la bijouterie' },
        { k: 'holdup', x: b.fx, z: b.fz, r: 7, time: 20, guards: 2, text: 'Braquage : reste près de l\'entrée, arme en main' },
        { k: 'stars', n: 3 },
        { k: 'steal', id: 'fuite', text: 'Rejoins la voiture de fuite' },
        { k: 'deliver', x: S.planque.cx, z: S.planque.cz, noStars: true, text: 'Sème la police et rentre à la planque' }]; } },
    { title: 'Le fourgon blindé', type: 'Interception', reward: 12000, xp: 800,
      brief: 'Varenne : « Un fourgon de transport de fonds passe en ce moment. Arrête-le, prends les sacs, disparais. »',
      build(H, S) { return [
        { k: 'convoy', text: 'Arrête le fourgon blindé (percute-le ou tire)' },
        { k: 'grab', text: 'Récupère les sacs à l\'arrière du fourgon', time: 3 },
        { k: 'stars', n: 2 },
        { k: 'deliver', x: S.planque.cx, z: S.planque.cz, noStars: true, text: 'Sème la police et rentre à la planque' }]; } },
    { title: 'Le grand coup : la Banque Centrale', type: 'Braquage final', reward: 40000, xp: 2000,
      brief: 'Varenne : « La Banque Centrale. Tout ce qu\'on a préparé mène ici. Après ça, on est rois. »',
      build(H, S) { const k = S.banque; return [
        { k: 'give', gun: 'smg', ammo: 150 },
        { k: 'goto', x: k.fx, z: k.fz, r: 3, onFoot: true, text: 'Va à pied à l\'entrée de la Banque Centrale' },
        { k: 'holdup', x: k.fx, z: k.fz, r: 8, time: 35, guards: 4, text: 'Braquage : tiens l\'entrée, arme en main' },
        { k: 'stars', n: 4 },
        { k: 'deliver', x: S.planque.cx, z: S.planque.cz, noStars: true, anyCar: true, text: 'Prends une voiture, sème la police, rentre à la planque' }]; } },
  ],
  level() { return (typeof Career !== 'undefined' && Career.s.heist) || 0; },
  /* mission proposée : la suivante de l'histoire, puis des contrats */
  current(gid) {
    if (gid && gid !== 'varenne') { const n = this.jobsDone(gid); return { idx: n, def: this.job(gid, n), giver: gid }; }
    const i = this.level();
    if (i < this.CHAIN.length) return { idx: i, def: this.CHAIN[i] };
    return { idx: i, def: this.contract(i) };
  },
  contract(n) {
    const R = rng(1000 + n), kind = Math.floor(R() * 3), S = this.getSpots();
    const ang = R() * 6.28, dist = 700 + R() * 900, x = S.planque.x + Math.sin(ang) * dist, z = S.planque.z + Math.cos(ang) * dist;
    const types = ['sport', 'coupe', 'suv2', 'sedan2'], ty = types[Math.floor(R() * types.length)], col = [0xc8231e, 0x111214, 0xe9e9e6, 0xf0b400][Math.floor(R() * 4)];
    if (kind === 0) return { title: 'Contrat : vol sur commande', type: 'Contrat', reward: 4000 + Math.round(R() * 3000), xp: 350, brief: 'Varenne : « Un client veut celle-là. Pas une rayure. »',
      build(H) { const c = H.curbNear(x, z, n * 7 + 1); return [{ k: 'spawnCar', id: 'cible', type: ty, color: col, x: c.x, z: c.z, yaw: c.yaw, park: true }, { k: 'guards', n: 2, x: c.x + 6, z: c.z + 3, optional: true }, { k: 'steal', id: 'cible', text: 'Vole la voiture commandée' }, { k: 'deliver', id: 'cible', x: S.planque.cx, z: S.planque.cz, noStars: true, minHealth: 50, text: 'Livre-la à la planque en bon état' }]; } };
    if (kind === 1) return { title: 'Contrat : transport', type: 'Contrat', reward: 5000 + Math.round(R() * 3000), xp: 380, brief: 'Varenne : « Une cargaison à livrer. Les Corbeaux vont s\'en mêler. »',
      build(H) { const c = H.curbNear(x, z, n * 7 + 2); return [{ k: 'spawnCar', id: 'van', type: 'van', color: 0x6b6f75, x: S.planque.cx, z: S.planque.cz, yaw: S.planque.yaw, park: true, owned: true }, { k: 'steal', id: 'van', text: 'Monte dans la camionnette' }, { k: 'attackers', n: 2 + (n % 2), after: 0.2 }, { k: 'deliver', id: 'van', x: c.x, z: c.z, text: 'Livre la cargaison' }]; } };
    return { title: 'Contrat : exfiltration', type: 'Contrat', reward: 6000 + Math.round(R() * 3000), xp: 420, brief: 'Varenne : « Un de nos gars a besoin d\'un chauffeur, vite. »',
      build(H) { const c = H.curbNear(x, z, n * 7 + 3); return [{ k: 'goto', x: c.x, z: c.z, r: 30, text: 'Rejoins le complice' }, { k: 'guards', n: 3, x: c.sx, z: c.sz }, { k: 'pickup', x: c.sx, z: c.sz, cx: c.x, cz: c.z, text: 'Récupère le complice' }, { k: 'stars', n: 2 }, { k: 'deliver', x: S.planque.cx, z: S.planque.cz, noStars: true, text: 'Ramène-le à la planque' }]; } };
  },
  /* ---------- v45 : contacts du milieu (missions de banditisme à répétition) ----------
     Quatre contacts dans la ville, chacun avec sa spécialité. Chaque mission est tirée au sort (graine = contact + numéro),
     donc rejouable et différente à chaque fois ; la paie augmente avec le nombre de coups réussis. */
  CONTACTS: [
    { id: 'mado', name: 'Mado', css: '#ff8a1e', col: 0xff8a1e, letter: 'B', fam: 'Braquages', kind: 'shop', zones: ['downtown', 'city'], dmin: 260, dmax: 1300, k: 1 },
    { id: 'sacha', name: 'Sacha', css: '#3fb6ff', col: 0x3fb6ff, letter: 'C', fam: 'Vols sur commande', kind: 'warehouse', zones: null, dmin: 350, dmax: 1800, k: 0 },
    { id: 'yanis', name: 'Yanis', css: '#b06cff', col: 0xb06cff, letter: 'T', fam: 'Trafic et livraisons', kind: 'apart', zones: ['city', 'suburb', 'downtown'], dmin: 300, dmax: 1500, k: 2 },
    { id: 'karim', name: 'Karim', css: '#e8d21e', col: 0xe8d21e, letter: 'G', fam: 'Guerre de gangs', kind: 'house', zones: ['suburb', 'city'], dmin: 450, dmax: 1900, k: 1 },
  ],
  contact(id) { return this.contacts().find(c => c.id === id) || this.CONTACTS[0]; },
  contacts() {
    if (this._ct) return this._ct;
    const S0 = this.getSpots(), used = Object.values(S0).filter(Boolean).map(d => ({ x: d.x, z: d.z })), X = START.x, Z = START.z;   // jamais chez Varenne ni sur ses lieux
    for (const c of this.CONTACTS) {
      let L = this.doors(c.kind, c.zones, X, Z, c.dmin, c.dmax); if (!L.length) L = this.doors(c.kind, null, X, Z, 200, 2600);
      L = L.filter(d => !used.some(u => Math.hypot(u.x - d.x, u.z - d.z) < 120));
      const d = L[Math.min(L.length - 1, c.k)];
      if (d) { Object.assign(d, this.front(d)); used.push(d); c.door = d; c.pos = { x: d.cx, z: d.cz }; }
    }
    return (this._ct = this.CONTACTS);
  },
  jobsDone(id) { const J = Career.s.jobs || (Career.s.jobs = {}); return J[id] || 0; },
  /* lieux autour d'un point : une porte d'un type donné, tirée au sort */
  rdoor(R, kind, x, z, dmin, dmax, zones) { const L = this.doors(kind, zones, x, z, dmin, dmax); if (!L.length) return null; const d = L[Math.floor(R() * Math.min(L.length, 12))]; return Object.assign(d, this.front(d)); },
  ring(R, x, z, dmin, dmax) { const a = R() * 6.28, r = dmin + R() * (dmax - dmin); return { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }; },
  job(id, n) {
    const C = this.contact(id), R = rng((strHash(id) * 1e9 + n * 7919) >>> 0), H = this, home = C.pos || { x: START.x, z: START.z };
    const pay = (b) => Math.round(b * (1 + 0.08 * Math.min(n, 12)) * (0.9 + R() * 0.2) / 50) * 50;
    const back = { k: 'deliver', x: home.x, z: home.z, noStars: true, anyCar: true, text: 'Sème la police et rentre chez ' + C.name };
    const pick = (a) => a[Math.floor(R() * a.length)];
    const perm = [0, 1, 2, 3], PR = rng((strHash(id + 'p') * 1e9 + Math.floor(n / 4) * 131) >>> 0); for (let i = 3; i > 0; i--) { const j = Math.floor(PR() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
    const v = perm[n % 4], def = (title, type, reward, xp, brief, build) => ({ title, type, reward, xp, brief, build });
    if (id === 'mado') {
      const shop = pick(['la supérette', 'le tabac-presse', 'la pharmacie', 'la station-service', 'le bureau de change', 'la boutique de luxe']);
      if (v === 0 || v === 1) return def('Braquage : ' + shop, 'Braquage', pay(v ? 3200 : 2400), 260, 'Mado : « ' + shop[0].toUpperCase() + shop.slice(1) + ' ferme tard et la caisse est pleine. Entre, menace, sers-toi, file. »',
        () => { const d = H.rdoor(R, 'shop', home.x, home.z, 250, 1200, null) || H.rdoor(R, 'shop', home.x, home.z, 100, 2500, null); if (!d) return [back];
          return [{ k: 'goto', x: d.fx, z: d.fz, r: 3, onFoot: true, text: 'Va à pied devant ' + shop }, { k: 'holdup', x: d.fx, z: d.fz, r: 7, time: 10 + v * 4, guards: v, text: 'Braquage : arme en main, reste près de l\'entrée' }, { k: 'stars', n: 1 + v }, back]; });
      if (v === 2) return def('Le fourgon de recette', 'Braquage', pay(8500), 600, 'Mado : « Le fourgon de recette du centre commercial passe en ce moment. Arrête-le, prends les sacs. »',
        () => [{ k: 'convoy', text: 'Arrête le fourgon (percute-le ou tire)', hp: 200 }, { k: 'grab', text: 'Récupère les sacs à l\'arrière', time: 3 }, { k: 'stars', n: 2 }, back]);
      return def('Braquage avec chauffeur : ' + shop, 'Braquage', pay(6000), 480, 'Mado : « Une voiture de fuite t\'attend au coin. Le coup, puis tu disparais. »',
        () => { const d = H.rdoor(R, 'shop', home.x, home.z, 300, 1400, ['downtown', 'city']) || H.rdoor(R, 'shop', home.x, home.z, 100, 2500, null); if (!d) return [back]; const c = H.curbNear(d.cx + 90, d.cz - 50, n * 13 + 5);
          return [{ k: 'spawnCar', id: 'fuite', type: pick(['muscle', 'coupe', 'sedan2']), color: 0x1b1c20, x: c.x, z: c.z, yaw: c.yaw, park: true, owned: true }, { k: 'goto', x: d.fx, z: d.fz, r: 3, onFoot: true, text: 'Va à pied devant ' + shop }, { k: 'holdup', x: d.fx, z: d.fz, r: 7, time: 16, guards: 2, text: 'Braquage : tiens l\'entrée' }, { k: 'stars', n: 3 }, { k: 'steal', id: 'fuite', text: 'Rejoins la voiture de fuite' }, back]; });
    }
    if (id === 'sacha') {
      const types = ['muscle', 'lux', 'coupe', 'sport', 'suv2', 'retro', 'concept', 'sedan2', 'cross'], ty = pick(n < 3 ? types.slice(0, 6) : types), nm = CAR_TYPES[ty].name;
      const col = pick([0xc8231e, 0x111214, 0xe9e9e6, 0xf0b400, 0x1d5fd6, 0x16365a]);
      const tgt = H.ring(R, home.x, home.z, 500, 1300);
      if (v === 0) return def('Sur commande : ' + nm, 'Vol sur commande', pay(3000), 280, 'Sacha : « Un client veut une ' + nm + '. Elle est garée en ville. Ramène-la propre : pas une rayure. »',
        () => { const c = H.curbNear(tgt.x, tgt.z, n * 7 + 1); return [{ k: 'spawnCar', id: 'cible', type: ty, color: col, x: c.x, z: c.z, yaw: c.yaw, park: true }, { k: 'steal', id: 'cible', text: 'Vole la ' + nm }, { k: 'deliver', id: 'cible', x: home.x, z: home.z, noStars: true, minHealth: 55, text: 'Livre-la à l\'atelier de Sacha, intacte' }]; });
      if (v === 1) return def('Gardée de près : ' + nm, 'Vol sur commande', pay(4600), 360, 'Sacha : « Celle-là appartient à un caïd des Corbeaux. Ses gars veillent. »',
        () => { const c = H.curbNear(tgt.x, tgt.z, n * 7 + 2); return [{ k: 'give', gun: 'pistol', ammo: 40 }, { k: 'spawnCar', id: 'cible', type: ty, color: 0x111214, x: c.x, z: c.z, yaw: c.yaw, park: true }, { k: 'goto', x: c.x, z: c.z, r: 45, text: 'Approche-toi de la voiture' }, { k: 'guards', n: 2 + (n % 2), x: c.x + 4, z: c.z + 3, text: 'Les gardes du caïd' }, { k: 'steal', id: 'cible', text: 'Prends la ' + nm }, { k: 'attackers', n: 1, after: 0.3, x: home.x, z: home.z }, { k: 'deliver', id: 'cible', x: home.x, z: home.z, text: 'Livre-la à l\'atelier' }]; });
      if (v === 2) { const c2 = H.ring(R, home.x, home.z, 500, 1300), ty2 = pick(types.slice(0, 6));
        return def('Double export', 'Vol sur commande', pay(6200), 460, 'Sacha : « Un cargo part ce soir. Il me faut deux voitures, une à la fois. »',
          () => { const a = H.curbNear(tgt.x, tgt.z, n * 7 + 3), b = H.curbNear(c2.x, c2.z, n * 7 + 4), S = H.getSpots(), dock = S.hangar || { cx: home.x, cz: home.z };
            return [{ k: 'spawnCar', id: 'c1', type: ty, color: col, x: a.x, z: a.z, yaw: a.yaw, park: true }, { k: 'steal', id: 'c1', text: 'Vole la ' + nm }, { k: 'deliver', id: 'c1', x: dock.cx, z: dock.cz, noStars: true, text: 'Dépose-la au hangar d\'export' },
              { k: 'spawnCar', id: 'c2', type: ty2, color: pick([0x8b8f94, 0x16365a, 0xe9e9e6]), x: b.x, z: b.z, yaw: b.yaw, park: true }, { k: 'steal', id: 'c2', text: 'Vole la ' + CAR_TYPES[ty2].name }, { k: 'deliver', id: 'c2', x: dock.cx, z: dock.cz, noStars: true, text: 'Dépose-la au hangar d\'export' }]; }); }
      return def('Fourrière : ' + nm, 'Vol sur commande', pay(5200), 400, 'Sacha : « Les flics ont embarqué la ' + nm + ' d\'un client. Va la reprendre. Ça va chauffer. »',
        () => { const c = H.curbNear(tgt.x, tgt.z, n * 7 + 5); return [{ k: 'spawnCar', id: 'cible', type: ty, color: col, x: c.x, z: c.z, yaw: c.yaw, park: true }, { k: 'steal', id: 'cible', text: 'Reprends la ' + nm + ' à la fourrière' }, { k: 'stars', n: 2 }, { k: 'deliver', id: 'cible', x: home.x, z: home.z, noStars: true, text: 'Sème la police et livre-la à l\'atelier' }]; });
    }
    if (id === 'yanis') {
      const what = pick(['un sac de sport', 'une valise', 'un carton scellé', 'une mallette', 'un colis']);
      const A = H.ring(R, home.x, home.z, 350, 900), Bp = H.ring(R, home.x, home.z, 700, 1500);
      if (v === 0 || v === 1) return def('Livraison express', 'Trafic', pay(v ? 3600 : 2600), 260, 'Yanis : « Récupère ' + what + ' et livre-le. Pas de flics, et pas de retard. »',
        () => { const a = H.curbNear(A.x, A.z, n * 5 + 1), b = H.curbNear(Bp.x, Bp.z, n * 5 + 2), lim = Math.round(40 + Math.hypot(b.x - a.x, b.z - a.z) / 13);
          const L = [{ k: 'goto', x: a.x, z: a.z, r: 4, onFoot: true, stop: true, hold: 1.5, text: 'Récupère ' + what + ' (à pied)' }];
          if (v) L.push({ k: 'attackers', n: 2, after: 0.35, x: b.x, z: b.z });
          L.push({ k: 'deliver', x: b.x, z: b.z, anyCar: true, noStars: true, limit: lim, text: 'Livre-le en moins de ' + fmtClock(lim) + ', sans la police' }); return L; });
      if (v === 2) return def('La tournée', 'Trafic', pay(4200), 320, 'Yanis : « Trois clients, trois arrêts. Fais vite et reste discret. »',
        () => { const L = []; for (let k = 0; k < 3; k++) { const p = H.ring(R, home.x, home.z, 300, 1300), c = H.curbNear(p.x, p.z, n * 9 + k); L.push({ k: 'goto', x: c.x, z: c.z, r: 9, stop: true, hold: 1.5, noStars: true, limit: 150, text: 'Arrêt ' + (k + 1) + ' sur 3 : livre le client' }); } L.push(back); return L; });
      return def('La camionnette', 'Trafic', pay(5000), 380, 'Yanis : « La marchandise est fragile. Conduis la camionnette en douceur jusqu\'au point de rendez-vous. »',
        () => { const b = H.curbNear(Bp.x, Bp.z, n * 5 + 3), c = H.curbNear(home.x + 14, home.z + 8, n * 5 + 4);
          return [{ k: 'spawnCar', id: 'van', type: pick(['van', 'truck']), color: 0xeeeeec, x: c.x, z: c.z, yaw: c.yaw, park: true, owned: true }, { k: 'steal', id: 'van', text: 'Monte dans le véhicule' }, { k: 'attackers', n: 1 + (n % 2), after: 0.5, x: b.x, z: b.z }, { k: 'deliver', id: 'van', x: b.x, z: b.z, minHealth: 45, noStars: true, text: 'Livre la marchandise sans l\'abîmer' }]; });
    }
    // karim : guerre contre les Corbeaux
    const spot = H.ring(R, home.x, home.z, 450, 1200);
    if (v === 0) return def('Descente chez les Corbeaux', 'Guerre de gangs', pay(4000), 380, 'Karim : « Les Corbeaux traînent dans notre rue. Va leur rappeler qui commande ici. »',
      () => { const c = H.curbNear(spot.x, spot.z, n * 3 + 1); return [{ k: 'give', gun: n < 2 ? 'pistol' : 'smg', ammo: 90 }, { k: 'goto', x: c.x, z: c.z, r: 40, text: 'Va au repaire des Corbeaux' }, { k: 'guards', n: 4 + Math.min(3, n), x: c.x + 3, z: c.z + 2, text: 'Élimine les Corbeaux' }, back]; });
    if (v === 1) return def('Tenir le territoire', 'Guerre de gangs', pay(4800), 420, 'Karim : « Ils veulent reprendre le coin. Tiens la position jusqu\'à ce qu\'ils abandonnent. »',
      () => { const c = H.curbNear(spot.x, spot.z, n * 3 + 2); return [{ k: 'give', gun: 'smg', ammo: 120 }, { k: 'goto', x: c.x, z: c.z, r: 3, onFoot: true, text: 'Va à pied au coin de rue' }, { k: 'holdup', x: c.x, z: c.z, r: 12, time: 30, guards: 4 + Math.min(3, n), noAlarm: true, prefix: 'Territoire tenu', text: 'Tiens la position, arme en main' }, back]; });
    if (v === 2) return def('Représailles', 'Guerre de gangs', pay(5200), 450, 'Karim : « Leur chef roule en ville avec ses gardes. Arrête sa voiture. »',
      () => [{ k: 'give', gun: 'smg', ammo: 120 }, { k: 'convoy', vt: pick(['lux', 'suv2', 'muscle']), vc: 0x111214, hp: 160, vmax: 24, vname: 'la voiture du chef', text: 'Arrête la voiture du chef des Corbeaux' }, { k: 'stars', n: 1 }, back]);
    return def('Le racket', 'Guerre de gangs', pay(3800), 340, 'Karim : « Trois commerces paient les Corbeaux. Va leur expliquer que c\'est fini. »',
      () => { const L = [{ k: 'give', gun: 'pistol', ammo: 40 }]; for (let k = 0; k < 3; k++) { const d = H.rdoor(R, 'shop', home.x, home.z, 200, 1300, null); if (d) L.push({ k: 'goto', x: d.fx, z: d.fz, r: 3, onFoot: true, stop: true, hold: 2.5, text: 'Commerce ' + (k + 1) + ' sur 3 : passe le message' }); }
        L.push({ k: 'attackers', n: 2, after: 0.3, x: home.x, z: home.z }, back); return L; });
  },
  jobSuccess(G, m) {
    const d = m.def, C = this.contact(m.giver), J = Career.s.jobs || (Career.s.jobs = {});
    J[m.giver] = (J[m.giver] || 0) + 1; Career.touch();
    Career.earn(d.reward, d.xp, d.title);
    if (typeof Online !== 'undefined') Online.missionDone(d.title, d.reward, d.xp);
    Missions.result = { ok: true, medal: 3, title: d.title, lines: ['Mission réussie', 'Récompense : ' + fmtEur(d.reward) + ' · +' + d.xp + ' XP', C.name + ' : « ' + pick(Math.random, ['Propre. Reviens quand tu veux.', 'Joli travail. J\'ai déjà autre chose pour toi.', 'Tu m\'impressionnes. On continue ?', 'Bien joué. Le prochain paie mieux.']) + ' »'] };
    Sfx.chime(1); this.cleanup(G, true);
    if (!HEADLESS) Missions.card('<div class="medal" style="--md:' + C.css + '">Réussi</div><h3>' + d.title + '</h3>' + Missions.result.lines.map(l => '<p>' + l + '</p>').join(''), 7000);
  },
  /* ---------- départ ---------- */
  startPos() { const S = this.getSpots(); return S.planque ? { x: S.planque.cx, z: S.planque.cz } : null; },
  near(G) {
    if (this.active || (typeof Missions !== 'undefined' && Missions.active) || G.mode === 'interior') return false;
    const P = G.mode === 'car' ? G.player.pos : Foot.pos, r = G.mode === 'car' ? 9 : 7;
    const sp = this.startPos(); if (sp && Math.hypot(P.x - sp.x, P.z - sp.z) < r) { this.nearG = 'varenne'; return true; }
    for (const c of this.contacts()) if (c.pos && Math.hypot(P.x - c.pos.x, P.z - c.pos.z) < r) { this.nearG = c.id; return true; }   // v45 : contacts du milieu
    return false;
  },
  label(G) {
    const gid = this.nearG || 'varenne', c = this.current(gid), who = gid === 'varenne' ? 'Varenne' : this.contact(gid).name;
    return who + ' — ' + c.def.type + ' : « ' + c.def.title + ' »' + (G.mode === 'car' && G.player.speed > 6 ? ' (arrête-toi)' : '');
  },
  start(G) {
    if (G.mode === 'car' && G.player.speed > 6) return;
    if (Wanted.stars > 0) { UIHooks.toast((this.nearG && this.nearG !== 'varenne' ? this.contact(this.nearG).name : 'Varenne') + ' : « Reviens quand t\'auras semé les flics. »'); return; }
    const gid = this.nearG || 'varenne', c = this.current(gid), S = this.getSpots(), css = gid === 'varenne' ? HEIST_CSS : this.contact(gid).css;
    const m = { idx: c.idx, def: c.def, giver: gid, steps: c.def.build(this, S), si: -1, t: 0, st: 0, obj: '', marks: [], ids: {}, failed: false };
    this.active = m; Route.clear();
    Missions.card('<div class="mr-k" style="color:' + css + '">' + c.def.type + '</div><h3>' + c.def.title + '</h3><p>' + c.def.brief + '</p>', 6500);
    Sfx.chime(5); this.next(G);
  },
  next(G) {
    const m = this.active; if (!m) return;
    m.si++; m.st = 0;
    if (m.si >= m.steps.length) { this.success(G); return; }
    const s = m.steps[m.si]; s.done = false; s.t = 0;
    m.obj = s.text || '';
    // étapes immédiates
    if (s.k === 'give') { Weapons.give(s.gun, s.ammo); UIHooks.toast('Reçu : ' + WEAPONS[s.gun].name + ' (' + s.ammo + ' munitions) — G pour tirer, Q pour changer'); this.next(G); return; }
    if (s.k === 'stars') { Wanted.raise(s.n); Wanted.heat = Math.max(Wanted.heat, Wanted.levels[s.n]); Wanted.lastSeen = { x: G.focusPos().x, z: G.focusPos().z }; Wanted.lostT = -12; UIHooks.toast('L\'alarme a donné l\'alerte : ' + s.n + ' étoiles'); this.next(G); return; }
    if (s.k === 'spawnCar') { this.spawnCar(G, s); this.next(G); return; }
    if (s.k === 'attackers') { m.attack = { n: s.n, after: s.after || 0, spawned: false, x: s.x, z: s.z, d0: null }; this.next(G); return; }
    if (s.k === 'guards') { s.list = []; for (let i = 0; i < s.n; i++) { const a = i / s.n * 6.28 + 0.5, x = s.x + Math.sin(a) * (3 + i), z = s.z + Math.cos(a) * (3 + i); const h = Hostiles.spawn(x, z, a); if (h) s.list.push(h); } if (s.optional) { this.next(G); return; } }
    if (s.k === 'goto' && s.curb) { const c = this.curbNear(s.x, s.z, m.si * 31); if (c) { s.x = c.x; s.z = c.z; } }
    if (s.k === 'convoy') this.spawnConvoy(G, s);
    if (s.k === 'holdup') { s.prog = 0; s.list = []; }
    const tgt = this.stepTarget(s); if (tgt) Missions.gps(tgt);
  },
  stepTarget(s) {
    const m = this.active;
    if (s.k === 'goto' || s.k === 'deliver' || s.k === 'holdup') return { x: s.x, z: s.z };
    if (s.k === 'pickup') return { x: s.cx, z: s.cz };
    if (s.k === 'steal' && m.ids[s.id]) { const c = this.carPos(Game, s.id); return c ? { x: c.x, z: c.z } : null; }
    if (s.k === 'guards' && s.list && s.list.length) return { x: s.x, z: s.z };
    return null;
  },
  spawnCar(G, s) {
    const c = new TrafficCar(s.type, s.color);
    c.pos.set(s.x, World.heightAt(s.x, s.z), s.z); c.yaw = s.yaw || 0; c.mode = 'dyn'; c.parked = true; c.keep = true; c.heist = true; c.owned = !!s.owned;
    Traffic.add(c); this.active.ids[s.id] = c; this.cars.push(c);
  },
  /* la voiture de l'étape est-elle celle que conduit le joueur ? */
  driving(G, id) {
    const m = this.active, c = m.ids[id]; if (!c || G.mode !== 'car') return false;
    return G.car.mm && c.mm && G.car.mm === c.mm;
  },
  /* position actuelle d'une voiture de mission (garée, conduite ou laissée par le joueur) */
  carPos(G, id) {
    const c = this.active && this.active.ids[id]; if (!c) return null;
    if (this.driving(G, id)) return G.player.pos;
    for (const t of Traffic.cars) if (t.mm && t.mm === c.mm) return t.pos;
    return c.pos;
  },
  spawnConvoy(G, s) {
    const P = G.focusPos(), R = Math.random;
    let c = null; for (let t = 0; t < 20 && !c; t++) { const a = R() * 6.28, r = 300 + R() * 150, x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; if (World.urb(x, z) < S_EDGE - 150) c = Missions.curbAt(x, z, R); }
    const far = c && Missions.pickDest(c.x, c.z, 2500, 3500, R, c.yaw, c.node);
    if (!c || !far) { this.fail(G, 'Le fourgon a changé de route'); return; }
    const pts = [{ x: c.x, z: c.z }, ...far.pts];
    const van = new MissionDriver(G, s.vt || 'van', s.vc !== undefined ? s.vc : 0x2a3b2e, pts, { x: c.x, z: c.z, yaw: c.yaw, lane: 2.2, vmax: s.vmax || 20, skill: 0.8, name: s.vname || 'le fourgon' });
    van.hold = false; van.hp = s.hp || 260; van.heistTarget = true; this.drivers.push(van); s.van = van;
    if (s.escort !== false) { const f = fwdOf(c.yaw), esc = new MissionDriver(G, 'suv2', 0x111214, pts, { x: c.x - f.x * 9, z: c.z - f.z * 9, yaw: c.yaw, lane: 2.2, vmax: (s.vmax || 20) + 2, skill: 0.85, name: 'l\'escorte' });
      esc.hold = false; esc.hostile = true; esc.hp = 100; esc.escort = van; this.drivers.push(esc); }
  },
  hostileCars() { return this.drivers.filter(d => (d.hostile || d.heistTarget) && !d.stopped); },
  spawnAttackers(G, n) {
    const P = G.player.pos, R = Math.random, f = fwdOf(G.player.yaw);
    for (let i = 0; i < n; i++) {
      let c = null; for (let t = 0; t < 20 && !c; t++) { const a = G.player.yaw + Math.PI + (R() - 0.5) * 1.6, r = 140 + R() * 80; c = Missions.curbAt(P.x + Math.sin(a) * r, P.z + Math.cos(a) * r, R); }
      if (!c) continue;
      const d = new MissionDriver(G, ['suv2', 'sedan2', 'coupe'][i % 3], [0x111214, 0x3a1010, 0x1b1c20][i % 3], [{ x: c.x, z: c.z }, { x: P.x, z: P.z }], { x: c.x, z: c.z, yaw: c.yaw, lane: 1.0, vmax: 36, skill: 0.95, name: 'les Corbeaux' });
      d.hold = false; d.hostile = true; d.hp = 100; d.follow = true; this.drivers.push(d);
    }
    UIHooks.toast('Les Corbeaux arrivent !');
  },
  /* ---------- chaque image ---------- */
  update(dt, G) {
    this.t += dt;
    const m = this.active;
    this.driveHostiles(dt, G);
    if (!m) return;
    m.t += dt; m.st += dt;
    const s = m.steps[m.si]; if (!s) return;
    s.t += dt;
    const P = G.mode === 'car' ? G.player.pos : Foot.pos, inCar = G.mode === 'car';
    m.marks = [];
    // poursuivants armés : apparition après une part du trajet
    const A = m.attack;
    if (A && !A.spawned && inCar) {
      if (A.after <= 0) { A.spawned = true; this.spawnAttackers(G, A.n); }
      else if (A.x !== undefined) { const d = Math.hypot(P.x - A.x, P.z - A.z); if (A.d0 === null) A.d0 = d; if (d < A.d0 * (1 - A.after)) { A.spawned = true; this.spawnAttackers(G, A.n); } }
    }
    // voiture de mission détruite
    for (const id in m.ids) { const c = m.ids[id]; if (this.driving(G, id) && G.player.health <= 0) { this.fail(G, 'Le véhicule est hors d\'usage'); return; } if (c.dead && !this.driving(G, id) && !c.pveh) { this.fail(G, 'Le véhicule a disparu'); return; } }
    if (s.limit && s.t > s.limit) { this.fail(G, 'Trop tard'); return; }
    if (s.noStars && Wanted.stars > 0 && s.k === 'goto') { this.fail(G, 'Tu as attiré la police : repérage grillé'); return; }
    const dd = (x, z) => Math.hypot(P.x - x, P.z - z);
    switch (s.k) {
      case 'goto': {
        const d = dd(s.x, s.z);
        m.marks.push({ x: s.x, z: s.z, col: HEIST_COL, h: d > 60 ? 40 : 6, r: s.r < 6 ? 0.7 : 1.3 });
        const okMode = s.onFoot ? G.mode === 'foot' : true;
        if (d < s.r && okMode && (!s.stop || (inCar ? G.player.speed < 2 : Foot.speed < 0.5))) { s.hold2 = (s.hold2 || 0) + dt; m.obj = s.text + (s.hold ? ' — observe…' : ''); if (s.hold2 >= (s.hold || 0)) { Sfx.chime(0); this.next(G); } }
        else { s.hold2 = 0; m.obj = s.text + ' · ' + fmtDist(d) + (s.onFoot && G.mode !== 'foot' && d < 40 ? ' (descends de voiture : F)' : ''); }
        break;
      }
      case 'steal': {
        const c = m.ids[s.id];
        if (this.driving(G, s.id)) { Sfx.chime(0); if (c.owned && Wanted.stars === 0) Wanted.clear(); this.next(G); break; }
        const cp = this.carPos(G, s.id); if (cp) { m.marks.push({ x: cp.x, z: cp.z, col: 0xffd21a, h: dd(cp.x, cp.z) > 50 ? 30 : 4, r: 0.8 }); m.obj = s.text + ' · ' + fmtDist(dd(cp.x, cp.z)); }
        break;
      }
      case 'deliver': {
        const d = dd(s.x, s.z), carOk = s.id ? this.driving(G, s.id) : (s.anyCar ? inCar : true);
        m.marks.push({ x: s.x, z: s.z, col: HEIST_COL, h: d > 60 ? 40 : 6, r: 1.3 });
        let txt = s.text;
        if (!carOk) txt = s.id ? 'Remonte dans le véhicule de la mission' : 'Prends une voiture';
        else if (s.noStars && Wanted.stars > 0) txt = 'Sème la police avant d\'arriver';
        else txt += ' · ' + fmtDist(d);
        if (s.id && m.ids[s.id] && !carOk) { const cp = this.carPos(G, s.id); if (cp) m.marks.push({ x: cp.x, z: cp.z, col: 0xffd21a, h: 5, r: 0.8 }); }
        if (s.minHealth && carOk && G.player.health < s.minHealth) { this.fail(G, 'La voiture est trop abîmée'); return; }
        m.obj = txt;
        if (carOk && d < 10 && (!inCar || G.player.speed < 3) && !(s.noStars && Wanted.stars > 0)) { if (s.park && s.id) { const c = m.ids[s.id]; c.keepForHeist = true; } this.next(G); }
        break;
      }
      case 'guards': {
        const alive = s.list.filter(h => h.state !== 'rag');
        m.obj = (s.text || 'Gardes') + ' · ' + alive.length + ' restant' + (alive.length > 1 ? 's' : '');
        for (const h of alive) m.marks.push({ x: h.pos.x, z: h.pos.z, col: 0xff3b30, h: 3, r: 0.35 });
        if (!alive.length) { Sfx.chime(0); this.next(G); }
        break;
      }
      case 'pickup': {
        const d = dd(s.cx, s.cz);
        m.marks.push({ x: s.cx, z: s.cz, col: 0xffd21a, h: d > 60 ? 30 : 5, r: 1.2 });
        if (!s.ped || !Missions.pedAlive(s.ped)) { if (d < 150 && !s.boarding) { const p = Peds.spawnWalker(Math.random, s.x, s.z); if (p) { p.pos.set(s.x, CURB, s.z); p.state = 'idle'; p.t = 1e9; p.mission = true; Object.assign(p.app, { top: 0x7d2bb8, sleeve: 0x7d2bb8 }); const cr = p.near ? Peds.crowd : Peds.crowdLo; if (cr.writeLook) cr.writeLook(p.slot, p.app); } s.ped = p; } }
        if (s.boarding) { s.bt = (s.bt || 0) + dt; m.obj = 'Il monte…'; if (!Missions.pedAlive(s.ped) || s.bt > 5) { if (Missions.pedAlive(s.ped)) { const i = Peds.list.indexOf(s.ped); if (i >= 0) Peds.remove(i); } UIHooks.toast('« Merci, fonce ! »'); this.next(G); } break; }
        m.obj = s.text + ' · ' + fmtDist(d);
        if (inCar && G.player.speed < 2.5 && s.ped && Math.hypot(P.x - s.ped.pos.x, P.z - s.ped.pos.z) < 12) {
          s.boarding = true; const v = G.player, l = { x: Math.cos(v.yaw), z: -Math.sin(v.yaw) }, side = (s.ped.pos.x - v.pos.x) * l.x + (s.ped.pos.z - v.pos.z) * l.z > 0 ? 1 : -1;
          s.ped.state = 'goto'; s.ped.wps = [{ x: v.pos.x + l.x * side * 1.3, z: v.pos.z + l.z * side * 1.3, enter: true }]; s.ped.run = 3; s.ped.hurry = 3;
        }
        break;
      }
      case 'holdup': {
        const d = dd(s.x, s.z), armed = !!Weapons.cur, foot = G.mode === 'foot';
        m.marks.push({ x: s.x, z: s.z, col: HEIST_COL, h: 4, r: s.r / 2.8 });
        if (d < s.r && foot && armed) {
          s.prog += dt; if (!s.noAlarm) Peds.panic(s.x, s.z, 40);
          if (!s.alarm && !s.noAlarm && s.prog > s.time * 0.25) { s.alarm = true; UIHooks.toast('L\'alarme se déclenche !'); Wanted.raise(1); }
          if (s.list.length < s.guards && s.prog > s.time * (0.3 + 0.5 * s.list.length / s.guards)) { const a = Math.random() * 6.28, h = Hostiles.spawn(s.x + Math.sin(a) * 16, s.z + Math.cos(a) * 16, a + Math.PI, { alert: true }); if (h) { h.app.top = 0x2b3a55; s.list.push(h); UIHooks.toast('Un vigile arrive !'); } }
          m.obj = (s.prefix || 'Braquage') + ' : ' + Math.round(s.prog / s.time * 100) + ' %';
          if (s.prog >= s.time) { Sfx.chime(1); UIHooks.toast('Le butin est à toi : fuis !'); this.next(G); }
        } else m.obj = !armed ? 'Sors une arme (Q) pour menacer le personnel' : !foot ? 'Descends de voiture (F)' : 'Reviens près de l\'entrée (' + Math.round(s.prog / s.time * 100) + ' %)';
        break;
      }
      case 'convoy': {
        const v = s.van; if (!v) break;
        const d = dd(v.veh.pos.x, v.veh.pos.z);
        m.marks.push({ x: v.veh.pos.x, z: v.veh.pos.z, col: 0xff3b30, h: d > 50 ? 30 : 4, r: 0.9 });
        m.gpsT = (m.gpsT || 0) - dt; if (m.gpsT <= 0) { m.gpsT = 1.5; Missions.gps({ x: v.veh.pos.x, z: v.veh.pos.z }); }
        m.obj = s.text + ' · ' + Math.max(0, Math.round(v.hp / (s.hp || 260) * 100)) + ' % · ' + fmtDist(d);
        if (v.atEnd && !v.stopped) { const e = v.P[v.P.length - 1], nx = Missions.pickDest(v.veh.pos.x, v.veh.pos.z, 1500, 2500, Math.random, v.veh.yaw, Route.nearestNode(e.x + Math.sin(v.veh.yaw) * 60, e.z + Math.cos(v.veh.yaw) * 60)); if (nx) v.setPath([{ x: v.veh.pos.x, z: v.veh.pos.z }, ...nx.pts]); }
        if (d > 600) { this.fail(G, (s.vname ? s.vname[0].toUpperCase() + s.vname.slice(1) : 'Le fourgon') + ' s\'est échappé'); return; }
        if (v.hp <= 0 || v.stopped) { v.stopped = true; UIHooks.toast(s.vname ? 'Cible immobilisée !' : 'Le fourgon est immobilisé !'); m.van = v; this.next(G); }
        break;
      }
      case 'grab': {
        const v = m.van; if (!v) { this.next(G); break; }
        const f = fwdOf(v.veh.yaw), bx = v.veh.pos.x - f.x * 3.2, bz = v.veh.pos.z - f.z * 3.2, d = dd(bx, bz);
        m.marks.push({ x: bx, z: bz, col: 0xffd21a, h: 3, r: 0.5 });
        if (d < 2.5 && G.mode === 'foot') { s.g = (s.g || 0) + dt; m.obj = 'Tu prends les sacs… ' + Math.round(s.g / s.time * 100) + ' %'; if (s.g >= s.time) { Sfx.chime(0); this.next(G); } }
        else { s.g = 0; m.obj = s.text + (G.mode !== 'foot' ? ' (descends : F)' : '') + ' · ' + fmtDist(d); }
        break;
      }
    }
    if (this.active) { const tg = this.stepTarget(s); if (tg && (s.k === 'steal' || s.k === 'guards') && (m.gT = (m.gT || 0) - dt) <= 0) { m.gT = 2; Missions.gps(tg); } }
  },
  /* poursuivants : ils suivent le joueur et tirent en roulant ; l'escorte suit le fourgon */
  driveHostiles(dt, G) {
    const pl = G.mode === 'car' ? G.player.pos : Foot.pos;
    for (const d of this.drivers) {
      if (d.stopped) continue;
      if (d.follow || d.escort) {
        d.rT = (d.rT || 0) - dt;
        const tg = d.escort && !d.escort.stopped && Math.hypot(pl.x - d.veh.pos.x, pl.z - d.veh.pos.z) > 45 ? d.escort.veh.pos : pl;
        if (d.rT <= 0) {
          d.rT = 1.5; const dist = Math.hypot(tg.x - d.veh.pos.x, tg.z - d.veh.pos.z);
          if (dist < 45) d.setPath([{ x: d.veh.pos.x, z: d.veh.pos.z }, { x: tg.x, z: tg.z }]);
          else { const ns = Route.search(Route.nearestNode(d.veh.pos.x, d.veh.pos.z), Route.nearestNode(tg.x, tg.z)); d.setPath([{ x: d.veh.pos.x, z: d.veh.pos.z }, ...(ns || []).map(n => ({ x: n[0] * B, z: n[1] * B })), { x: tg.x, z: tg.z }]); }
          d.lane = dist < 45 ? 0 : 1.0;
        }
        const dist = Math.hypot(pl.x - d.veh.pos.x, pl.z - d.veh.pos.z);
        d.vmax = dist < 14 ? Math.max(6, (G.mode === 'car' ? G.player.speed : 0) + 1) : 36;
        // tir en roulant
        if (d.hostile && dist < 32 && !Arrest.on && !Weapons.downT) {
          d.cd = (d.cd || 1.2) - dt;
          if (d.cd <= 0 && !Collide.blocked(d.veh.pos.x, d.veh.pos.z, pl.x, pl.z, 2)) {
            d.cd = 0.7 + Math.random() * 0.6;
            const a = _wv.set(d.veh.pos.x, d.veh.pos.y + 1.3, d.veh.pos.z), hit = Math.random() < clamp(0.42 - dist / 90, 0.12, 0.42);
            const b = _wv2.set(pl.x + (hit ? 0 : (Math.random() - 0.5) * 4), (pl.y || 0) + 1, pl.z + (hit ? 0 : (Math.random() - 0.5) * 4));
            GunFx.shot(a, b); Sfx.gun && Sfx.gun(dist);
            if (hit) Weapons.playerHit(G, 9, d.veh.pos);
          }
        }
      }
    }
    // les épaves ennemies (immobilisées) restent un moment puis disparaissent hors de vue
    for (let i = this.drivers.length - 1; i >= 0; i--) { const d = this.drivers[i]; if (d.stopped) { d.deadT = (d.deadT || 0) + dt; if (d.deadT > 60 || (!this.active && d.veh.pos.distanceTo(G.camera.position) > 150)) { d.dispose(G); this.drivers.splice(i, 1); } } }
    this.syncBodies();
  },
  syncBodies() {
    // les voitures ennemies entrent dans la simulation physique commune (collisions avec le joueur et le trafic)
    const mb = Missions.bodies; for (const d of this.drivers) if (!mb.includes(d.veh)) mb.push(d.veh);
  },
  onHit(o, impact) {
    const d = o.mission; if (!d || !this.drivers.includes(d)) return;
    if (impact > 1.5) { d.hp = (d.hp || 100) - impact * (d.heistTarget ? 4 : 6); if (d.hp <= 0 && !d.stopped) { d.stopped = true; UIHooks.toast(d.heistTarget ? 'Le fourgon est immobilisé !' : 'Poursuivant hors d\'usage'); } }
  },
  /* ---------- fin ---------- */
  success(G) {
    const m = this.active; if (!m) return;
    const d = m.def;
    if (m.giver && m.giver !== 'varenne') { this.jobSuccess(G, m); return; }
    const wasChain = m.idx < this.CHAIN.length;
    Career.s.heist = m.idx + 1; Career.touch();
    const lv = Career.earn(d.reward, d.xp, d.title);
    if (typeof Online !== 'undefined') Online.missionDone(d.title, d.reward, d.xp);
    const nx = this.current().def;
    Missions.result = { ok: true, medal: 3, title: d.title, lines: ['Mission réussie', 'Récompense : ' + fmtEur(d.reward) + ' · +' + d.xp + ' XP', wasChain ? (m.idx + 1 < this.CHAIN.length ? 'Débloqué : « ' + nx.title + ' »' : 'Histoire terminée : Varenne te propose désormais des contrats') : 'Nouveau contrat disponible chez Varenne'] };
    Sfx.chime(1); this.cleanup(G, true);
    if (!HEADLESS) Missions.card('<div class="medal" style="--md:#e0303a">Réussi</div><h3>' + d.title + '</h3>' + Missions.result.lines.map(l => '<p>' + l + '</p>').join(''), 7000);
    const sp = this.startPos(); if (sp) Missions.gps(sp);
  },
  fail(G, why) {
    const m = this.active; if (!m) return;
    const who = m.giver && m.giver !== 'varenne' ? this.contact(m.giver).name : 'Varenne';
    Missions.result = { ok: false, medal: 0, title: m.def.title, lines: [why, who + ' : « Reviens me voir quand tu seras prêt. » (la mission reste disponible)'] };
    Sfx.chime(3); this.cleanup(G, false);
    if (!HEADLESS) Missions.card('<div class="medal fail">Échec</div><h3>' + m.def.title + '</h3><p>' + why + '</p><p>La mission reste disponible chez ' + who + '.</p>', 5000);
  },
  abort(G) { if (this.active) this.fail(G, 'Mission abandonnée'); },
  cleanup(G, ok) {
    const m = this.active; this.active = null; Route.clear();
    for (const d of this.drivers) d.stopped = true;
    for (const c of this.cars) { c.keep = false; c.heist = false; }
    this.cars.length = 0;
    // les gardes restent sur place un moment (ils finissent par disparaître hors de vue)
    setTimeoutSafe(() => { if (!this.active) Hostiles.clear(); }, 15000);
  },
  /* marqueur de la planque et blip sur les cartes */
  drawMini(g, T, dpr, P, Rw) {
    if (this.active) return;
    for (const c of this.contacts()) if (c.pos && Math.abs(c.pos.x - P.x) < Rw && Math.abs(c.pos.z - P.z) < Rw) { const [a, b] = T(c.pos.x, c.pos.z); Missions.blip(g, a, b, 7 * dpr, c.css, c.letter, 0); }
    const sp = this.startPos(); if (!sp) return;
    if (Math.abs(sp.x - P.x) > Rw || Math.abs(sp.z - P.z) > Rw) return;
    const [a, b] = T(sp.x, sp.z); Missions.blip(g, a, b, 8 * dpr, HEIST_CSS, 'V', 0);
  },
  drawBig(g, sx, sy, dpr) {
    if (this.active) return;
    for (const c of this.contacts()) if (c.pos) Missions.blip(g, sx(c.pos.x), sy(c.pos.z), 10 * dpr, c.css, c.letter, 0);
    const sp = this.startPos(); if (!sp) return; Missions.blip(g, sx(sp.x), sy(sp.z), 11 * dpr, HEIST_CSS, 'V', 0);
  },
  marker(k) {
    // renvoie le nombre de marqueurs utilisés à partir de l'indice k du pool des missions
    const m = this.active;
    if (m) { for (const mk of m.marks) Missions.setMarker(k++, mk.x, mk.z, mk.col, mk.h, mk.r, true); return k; }
    const free = !(typeof Missions !== 'undefined' && Missions.active);
    const sp = this.startPos(); if (sp && free) Missions.setMarker(k++, sp.x, sp.z, HEIST_COL, 22, 1.1, true);
    if (free) { const P = Game.focusPos(); for (const c of this.contacts()) if (c.pos && Math.abs(c.pos.x - P.x) < 400 && Math.abs(c.pos.z - P.z) < 400) Missions.setMarker(k++, c.pos.x, c.pos.z, c.col, 18, 1.0, true); }
    return k;
  },
  ui(G) {
    const E = Missions.el; if (!E || !E.hud) return;
    const m = this.active; if (!m) return;
    E.hud.classList.add('show'); document.body.classList.add('inmission');
    if (E.title._v !== m.def.title) { E.title._v = m.def.title; E.title.textContent = m.def.title; E.hud.style.setProperty('--mc', HEIST_CSS); }
    const time = fmtClock(m.t); if (E.time._v !== time) { E.time._v = time; E.time.textContent = time; }
    if (E.obj._v !== m.obj) { E.obj._v = m.obj; E.obj.textContent = m.obj; }
  },
};
function setTimeoutSafe(f, ms) { if (typeof setTimeout === 'function' && !HEADLESS) setTimeout(f, ms); else f(); }
