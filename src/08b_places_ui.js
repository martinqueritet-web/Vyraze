/* =====================================================================
   Module 08b : lieux mieux référencés (v26)
   - inventaire progressif des lieux autour du joueur (quelques îlots par image, les plus proches d'abord)
   - catégories : armureries, garages, concessions, hôpitaux, commissariats, magasins, missions, autres
   - panneau « Lieux » sur la grande carte : les plus proches de chaque catégorie, bouton « Y aller » (GPS)
   - légende cliquable (afficher / masquer une catégorie), noms des lieux quand on zoome
   - mini-carte : icônes plus grandes ; le plus proche de chaque catégorie importante reste visible au bord
   ===================================================================== */
const PLACE_CATS = [
  { id: 'gun', label: 'Armureries', types: ['gunshop'], icon: 'gunshop', edge: true },
  { id: 'garage', label: 'Garages', types: ['garage'], icon: 'garage', edge: true },
  { id: 'dealer', label: 'Concessions', types: ['dealer'], icon: 'dealer', edge: true },
  { id: 'missions', label: 'Missions', types: ['mission', 'heist'], icon: 'mission', edge: true },
  { id: 'health', label: 'Hôpitaux', types: ['hospital'], icon: 'hospital', edge: true },
  { id: 'police', label: 'Commissariats', types: ['station'], icon: 'station', edge: true },
  { id: 'shops', label: 'Magasins', types: ['mall', 'shop', 'gas'], icon: 'mall', edge: true },
  { id: 'hub', label: 'Aéroport, port, industrie', types: ['airport', 'terminal', 'atc', 'port', 'ferry', 'marina', 'industry', 'flyable', 'sailable'], icon: 'airport', edge: true },
  { id: 'club', label: 'Boîtes de nuit', types: ['club'], icon: 'club', edge: true },
  { id: 'other', label: 'Autres', types: ['food', 'hotel', 'parking', 'school', 'civic'], icon: 'food', edge: false },
];
const PLACE_CAT_OF = {}; for (const c of PLACE_CATS) for (const t of c.types) PLACE_CAT_OF[t] = c.id;
const PLACE_TYPE_NAME = { club: 'Boîte de nuit', airport: 'Aéroport', terminal: 'Aérogare', atc: 'Tour de contrôle', port: 'Port', ferry: 'Gare maritime', marina: 'Port de plaisance', industry: 'Zone industrielle', flyable: 'Avion à piloter', sailable: 'Bateau à piloter', gunshop: 'Armurerie', garage: 'Garage', dealer: 'Concession', hospital: 'Hôpital', station: 'Commissariat', mall: 'Centre commercial', shop: 'Supermarché', gas: 'Station-service', food: 'Restaurant', hotel: 'Hôtel', parking: 'Parking', school: 'École', civic: 'Bâtiment public' };
const MISSION_TYPE_NAME = { delivery: 'Livraison', taxi: 'Taxi', race: 'Course de rue', evade: 'Semer la police', chase: 'Poursuite' };

const PlaceIndex = {
  R: 3200, known: new Map(), list: [], gen: null, cx: 1e9, cz: 1e9, ver: 0, done: false,
  /* parcours en spirale (les îlots les plus proches d'abord) */
  *spiral(ci, cj, n) {
    yield [ci, cj];
    for (let r = 1; r <= n; r++) {
      for (let k = -r; k <= r; k++) { yield [ci + k, cj - r]; yield [ci + k, cj + r]; }
      for (let k = -r + 1; k <= r - 1; k++) { yield [ci - r, cj + k]; yield [ci + r, cj + k]; }
    }
  },
  /* chaque image : un peu d'inventaire (budget en ms) ; nouveau parcours si l'on s'est éloigné */
  update(pos, budget = 1.2) {
    if (Math.hypot(pos.x - this.cx, pos.z - this.cz) > 700) {
      this.cx = pos.x; this.cz = pos.z; this.done = false;
      this.gen = this.spiral(Math.floor(pos.x / B), Math.floor(pos.z / B), Math.ceil(this.R / B));
      // on oublie ce qui est trop loin
      for (const [k, v] of this.known) if (v && Math.hypot(v.x - pos.x, v.z - pos.z) > this.R * 1.8) this.known.delete(k);
    }
    if (!this.gen) return;
    const t0 = performance.now(); let added = false;
    for (;;) {
      const it = this.gen.next(); if (it.done) { this.gen = null; this.done = true; break; }
      const [i, j] = it.value, key = i * 100003 + j;
      if (this.known.has(key)) continue;
      const p = World.blockPlan(i, j); let e = null;
      if (p && p.place) e = { t: p.place.t, x: p.place.x, z: p.place.z, name: BIZ[p.place.biz] ? BIZ[p.place.biz][0] : PLACE_TYPE_NAME[p.place.t] || '' };
      else if (p && p.station && World.isStation(i, j)) { const d = p.station.door; e = { t: 'station', x: d.x, z: d.z, name: 'Commissariat' }; }
      if (e) { e.cat = PLACE_CAT_OF[e.t] || 'other'; added = true; }
      this.known.set(key, e);
      { const c = p && clubPlaceOf(p); if (c) { this.known.set('c' + key, { t: 'club', x: c.x, z: c.z, name: c.name, cat: 'club' }); added = true; } }
      if (performance.now() - t0 > budget) break;
    }
    if (added) { this.list = [...this.known.values()].filter(Boolean); this.ver++; }
  },
  /* lieux d'une catégorie, du plus proche au plus loin (missions : calculées à la demande) */
  ofCat(cat, pos, n = 6) {
    let L;
    if (cat === 'missions') {
      L = [];
      if (typeof Missions !== 'undefined') Missions.forSites(pos.x - 2600, pos.z - 2600, pos.x + 2600, pos.z + 2600, (s) => {
        const ok = Missions.unlocked(s); L.push({ t: 'mission', cat, x: s.x, z: s.z, name: s.name, sub: (MISSION_TYPE_NAME[s.type] || 'Mission') + (ok ? '' : ' · niveau ' + MTYPE[s.type].need), locked: !ok, mtype: s.type });
      });
      if (typeof Heists !== 'undefined' && Heists.startPos) { const sp = Heists.startPos(); if (sp) { let ttl = ''; try { const c = Heists.current(); ttl = c && c.def ? c.def.title : ''; } catch (e) { } L.push({ t: 'heist', cat, x: sp.x, z: sp.z, name: 'Varenne' + (ttl ? ' — « ' + ttl + ' »' : ''), sub: 'Braquage' }); } }
      if (typeof Heists !== 'undefined' && Heists.contacts) for (const c of Heists.contacts()) if (c.pos) { let ttl = ''; try { ttl = Heists.current(c.id).def.title; } catch (e) { } L.push({ t: 'heist', cat, x: c.pos.x, z: c.pos.z, name: c.name + ' — ' + c.fam + (ttl ? ' : « ' + ttl + ' »' : ''), sub: c.fam, contact: c }); }
    } else if (cat === 'hub') L = HubPlaces.list().slice();
    else L = this.list.filter(e => e.cat === cat);
    for (const e of L) e.d = Math.hypot(e.x - pos.x, e.z - pos.z);
    if (cat === 'club' && typeof Clubs !== 'undefined') for (const e of L) e.sub = Clubs.isOpen() ? 'Ouverte (jusqu\'à 6 h)' : 'Fermée · ouvre à 22 h';
    L.sort((a, b) => (a.locked ? 1 : 0) - (b.locked ? 1 : 0) || a.d - b.d);
    return L.slice(0, n);
  },
  nearest(cat, pos) { const L = this.ofCat(cat, pos, 1); return L[0] || null; },
};

/* icône d'un lieu ou d'une mission (mini-carte, grande carte, panneau) */
function placeIcon(g, e, x, y, s) {
  if (e.t === 'station') { drawShield(g, x, y, s * 0.48); return; }
  if (e.t === 'mission') { const col = (typeof MTYPE !== 'undefined' && MTYPE[e.mtype]) ? MTYPE[e.mtype].css : '#2fd27a'; Missions.blip(g, x, y, s * 0.5, col, (MTYPE[e.mtype] && MTYPE[e.mtype].letter) || '', 0); return; }
  if (e.t === 'heist') { Missions.blip(g, x, y, s * 0.55, e.contact ? e.contact.css : typeof HEIST_CSS !== 'undefined' ? HEIST_CSS : '#e0303a', e.contact ? e.contact.letter : 'V', 0); return; }
  Places.drawIcon(g, e.t, x, y, s);
}

/* direction d'un lieu depuis le joueur (la carte a le nord en haut : +z) */
function dirName(dx, dz) {
  const a = Math.atan2(-dx, dz), k = Math.round(a / (Math.PI / 4));   // ouest à gauche sur la carte (u = -x)
  return ['au nord', 'au nord-est', 'à l\'est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l\'ouest', 'au nord-ouest'][(k + 8) % 8];
}
const PlacesUI = {
  hidden: new Set(), edgeT: 0, edge: [], panelOpen: false,
  init() {
    if (HEADLESS || typeof document === 'undefined') return;
    try { const h = JSON.parse(localStorage.getItem('asphalte_hidden') || '[]'); for (const k of h) this.hidden.add(k); } catch (e) { }
    // légende cliquable
    const lg = document.getElementById('bm-legend');
    if (lg) {
      lg.innerHTML = '';
      for (const c of PLACE_CATS) {
        const b = document.createElement('button'); b.className = 'lg-chip' + (this.hidden.has(c.id) ? ' off' : ''); b.dataset.cat = c.id; b.setAttribute('aria-pressed', this.hidden.has(c.id) ? 'false' : 'true');
        const cv = makeCanvas(40, 40); placeIcon(cv.getContext('2d'), { t: c.icon === 'mission' ? 'mission' : c.icon, mtype: 'delivery' }, 20, 20, 34); cv.className = 'lg-ic';
        b.appendChild(cv); b.appendChild(document.createTextNode(c.label));
        b.onclick = () => { if (this.hidden.has(c.id)) this.hidden.delete(c.id); else this.hidden.add(c.id); b.classList.toggle('off', this.hidden.has(c.id)); b.setAttribute('aria-pressed', this.hidden.has(c.id) ? 'false' : 'true'); try { localStorage.setItem('asphalte_hidden', JSON.stringify([...this.hidden])); } catch (e) { } };
        lg.appendChild(b);
      }
      const r = document.createElement('div'); r.className = 'lg-note'; r.innerHTML = '<span class="lg-dot" style="background:#ff8a1a"></span>Itinéraire <span class="lg-dot" style="background:#ffb020;border-radius:2px;transform:rotate(45deg) scale(.8)"></span>Bâtiment accessible <span class="lg-dot" style="background:#ff3b30"></span>Police';
      lg.appendChild(r);
    }
    const bp = document.getElementById('bm-places'); if (bp) bp.onclick = () => this.togglePanel();
    const bc = document.getElementById('bp-close'); if (bc) bc.onclick = () => this.togglePanel(false);
  },
  show(cat) { return !this.hidden.has(cat); },
  togglePanel(v) {
    this.panelOpen = v === undefined ? !this.panelOpen : v;
    if (HEADLESS || typeof document === 'undefined' || !document.getElementById) return;
    const el = document.getElementById('bm-panel'); if (!el) return;
    el.classList.toggle('show', this.panelOpen);
    const bp = document.getElementById('bm-places'); if (bp) bp.classList.toggle('on', this.panelOpen);
    if (this.panelOpen) this.fill();
  },
  /* contenu du panneau : les plus proches de chaque catégorie */
  fill() {
    const list = document.getElementById('bp-list'); if (!list) return;
    const pos = Game.focusPos(); list.innerHTML = '';
    if (!PlaceIndex.done) { const w = document.createElement('div'); w.className = 'bp-wait'; w.textContent = 'Recherche des lieux alentour…'; list.appendChild(w); }
    for (const c of PLACE_CATS) {
      const L = PlaceIndex.ofCat(c.id, pos, c.id === 'other' ? 4 : c.id === 'missions' ? 5 : 3);
      const sec = document.createElement('section'); sec.className = 'bp-sec';
      const h = document.createElement('h3'); h.textContent = c.label; sec.appendChild(h);
      if (!L.length) { const e = document.createElement('div'); e.className = 'bp-none'; e.textContent = 'Aucun à moins de 3 km'; sec.appendChild(e); }
      for (const e of L) {
        const row = document.createElement('div'); row.className = 'bp-row' + (e.locked ? ' locked' : '');
        const cv = makeCanvas(40, 40); placeIcon(cv.getContext('2d'), e, 20, 20, 32); cv.className = 'bp-ic';
        const tx = document.createElement('div'); tx.className = 'bp-tx';
        tx.innerHTML = '<b></b><span></span>'; tx.firstChild.textContent = e.name || PLACE_TYPE_NAME[e.t] || ''; tx.lastChild.textContent = (e.sub ? e.sub + ' · ' : (e.name && PLACE_TYPE_NAME[e.t] && e.name !== PLACE_TYPE_NAME[e.t] ? PLACE_TYPE_NAME[e.t] + ' · ' : '')) + fmtDist(e.d) + ' ' + dirName(e.x - pos.x, e.z - pos.z);
        const go = document.createElement('button'); go.className = 'bp-go'; go.textContent = 'Y aller';
        go.onclick = (ev) => { ev.stopPropagation(); this.goTo(e); };
        row.onclick = () => { BigMap.cx = e.x; BigMap.cz = e.z; BigMap.mpp = Math.min(BigMap.mpp, 2); };
        row.append(cv, tx, go); sec.appendChild(row);
      }
      list.appendChild(sec);
    }
  },
  goTo(e) {
    const q = e.go || e; Route.set(q.x, q.z);
    UIHooks.toast('Itinéraire : ' + (e.name || PLACE_TYPE_NAME[e.t]) + ' (' + fmtDist(e.d || 0) + ')');
    this.togglePanel(false);
    if (typeof BigMap !== 'undefined' && BigMap.open) { const p = Game.focusPos(); BigMap.cx = (p.x + e.x) / 2; BigMap.cz = (p.z + e.z) / 2; BigMap.mpp = clamp(Math.hypot(e.x - p.x, e.z - p.z) / 300, 1, 20); }
  },
  /* chaque image (même carte fermée) : inventaire, plus proches pour la mini-carte */
  update(dt, G) {
    const pos = G.focusPos(); PlaceIndex.update(pos, G.paused ? 4 : 1);
    this.edgeT -= dt;
    if (this.edgeT <= 0) { this.edgeT = 1; this.edge = PLACE_CATS.filter(c => c.edge).map(c => PlaceIndex.nearest(c.id, pos)).filter(Boolean); }
    if (this.panelOpen && this._fv !== PlaceIndex.ver && (this._fT = (this._fT || 0) - dt) <= 0) { this._fv = PlaceIndex.ver; this._fT = 1.5; this.fill(); }
  },
  /* mini-carte : le plus proche de chaque catégorie, posé au bord quand il est hors champ */
  drawEdge(g, T, half, dpr, P, Rw) {
    for (const e of this.edge) {
      if (!this.show(e.cat)) continue;
      const d = Math.hypot(e.x - P.x, e.z - P.z);
      if (d < Rw * 0.82) continue;   // dans le champ : déjà dessiné normalement
      const [a, b] = T(e.x, e.z), dx = a - half, dy = b - half, l = Math.hypot(dx, dy) || 1, R = half - 11 * dpr;
      const x = half + dx / l * R, y = half + dy / l * R;
      g.globalAlpha = 0.95; placeIcon(g, e, x, y, 17 * dpr); g.globalAlpha = 1;
    }
  },
  /* grande carte : noms des lieux quand on zoome */
  drawNames(g, places, sx, sy, W, H, dpr, mpp) {
    if (mpp > 2.6) return;
    g.font = `600 ${11 * dpr}px "Chakra Petch", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round';
    for (const p of places) {
      const cat = PLACE_CAT_OF[p.t] || 'other'; if (!this.show(cat) || (cat === 'other' && mpp > 1.4)) continue;
      const a = sx(p.x), b = sy(p.z); if (a < -60 || a > W + 60 || b < -30 || b > H + 30) continue;
      const nm = p.name || (BIZ[p.biz] ? BIZ[p.biz][0] : PLACE_TYPE_NAME[p.t]); if (!nm) continue;
      g.lineWidth = 3.5 * dpr; g.strokeStyle = 'rgba(255,255,255,0.92)'; g.strokeText(nm, a, b + 13 * dpr); g.fillStyle = '#1b1d22'; g.fillText(nm, a, b + 13 * dpr);
    }
  },
};

/* v40 : lieux fixes du pôle aéroport / port / zone industrielle (carte, mini-carte, panneau « Lieux », GPS).
   Les avions et bateaux pilotables sont suivis là où ils sont garés (position de départ). */
const HubPlaces = {
  _L: null,
  list() {
    if (this._L) return this._L;
    const A = AIRP, T = A.term, P = PORT, L = [
      { t: 'airport', x: 2200, z: -7400, name: 'Aéroport international', big: true, label: 'AÉROPORT INTERNATIONAL', go: { x: (T.x0 + T.x1) / 2, z: T.z1 + 14 } },
      { t: 'terminal', x: (T.x0 + T.x1) / 2, z: T.z1 + 14, name: 'Aérogare (entrée)' },
      { t: 'port', x: (P.cont.x0 + P.cont.x1) / 2, z: (P.cont.z0 + P.cont.z1) / 2, name: 'Terminal à conteneurs', big: true, label: 'PORT' },
      { t: 'ferry', x: -1150, z: -6985, name: 'Gare maritime' },
      { t: 'marina', x: (P.marina.x0 + P.marina.x1) / 2, z: P.marina.z1 + 20, name: 'Port de plaisance et de pêche' },
      { t: 'industry', x: -2600, z: -6200, name: 'Raffinerie', big: true, label: 'ZONE INDUSTRIELLE' },
      { t: 'industry', x: -980, z: -6250, name: 'Plateforme logistique' },
      { t: 'industry', x: -2900, z: -5300, name: 'Cimenterie' },
      { t: 'industry', x: -1500, z: -5450, name: 'Centrale électrique' },
      { t: 'industry', x: 300, z: -6560, name: 'Relais routier' },
    ];
    if (A.tower) L.push({ t: 'atc', x: A.tower.x, z: A.tower.z, name: 'Tour de contrôle' });
    if (typeof Pilot !== 'undefined' && Pilot.crafts && Pilot.crafts.length) for (const c of Pilot.crafts) L.push({ t: c.kind === 'plane' ? 'flyable' : 'sailable', x: c.home.x, z: c.home.z, name: c.name, craft: c });
    else if (!HEADLESS) return L;   // pilotables pas encore créés : on recommence plus tard
    for (const e of L) e.cat = 'hub';
    return (this._L = L);
  },
  /* grande carte : grands noms de zone (vue éloignée), icônes + noms (vue rapprochée) */
  drawBig(g, sx, sy, W, H, dpr, mpp) {
    if (!PlacesUI.show('hub')) return;
    const L = this.list(), s = (mpp < 4 ? 28 : 22) * dpr;
    g.textAlign = 'center'; g.lineJoin = 'round';
    for (const e of L) {
      if (e.craft && mpp > 6) continue;
      const x = e.craft ? e.craft.pos.x : e.x, z = e.craft ? e.craft.pos.z : e.z, a = sx(x), b = sy(z);
      if (a < -200 || a > W + 200 || b < -60 || b > H + 60) continue;
      if (e.big && mpp > 2.2) {   // nom de zone en capitales, lisible de loin
        g.font = `700 ${(mpp > 12 ? 13 : 15) * dpr}px "Chakra Petch", sans-serif`; g.textBaseline = 'middle';
        Places.drawIcon(g, e.t, a, b - 14 * dpr, s * 1.15);
        g.lineWidth = 4 * dpr; g.strokeStyle = 'rgba(255,255,255,0.95)'; g.strokeText(e.label, a, b + 8 * dpr); g.fillStyle = '#123a5a'; g.fillText(e.label, a, b + 8 * dpr);
        continue;
      }
      if (mpp > 12) continue;
      Places.drawIcon(g, e.t, a, b, e.craft ? s * 0.8 : s);
      if (mpp < 6) { g.font = `600 ${11 * dpr}px "Chakra Petch", sans-serif`; g.textBaseline = 'top'; g.lineWidth = 3.5 * dpr; g.strokeStyle = 'rgba(255,255,255,0.92)'; g.strokeText(e.name, a, b + 13 * dpr); g.fillStyle = '#1b1d22'; g.fillText(e.name, a, b + 13 * dpr); }
    }
  },
  /* mini-carte : icônes dans le champ */
  drawMini(g, T, dpr, P, Rw) {
    if (!PlacesUI.show('hub')) return;
    for (const e of this.list()) {
      const x = e.craft ? e.craft.pos.x : e.x, z = e.craft ? e.craft.pos.z : e.z;
      if (Math.abs(x - P.x) > Rw || Math.abs(z - P.z) > Rw) continue;
      const [a, b] = T(x, z); Places.drawIcon(g, e.t, a, b, (e.craft ? 13 : 17) * dpr);
    }
  },
};
