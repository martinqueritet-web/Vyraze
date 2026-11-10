/* =====================================================================
   Module 04s (v58) : monuments, quartiers nommés, places publiques, éclairage de nuit
   MONUMENTS : 5 monuments uniques (noms fictifs), chacun au centre d'une place dallée bordée de cafés.
     L'îlot est choisi une fois pour toutes (point de départ + recherche en spirale du premier îlot valable :
     bonne zone, pas une gare, pas un grand parc, pas le pôle aéroport-port) : même endroit à chaque partie.
     Géométrie construite en sommets colorés (aucun fichier externe), collisions sur les parties pleines
     (on passe sous l'arche), mise en lumière la nuit (pierre éclairée, projecteurs au sol, cadrans allumés),
     horloge à l'heure du jeu.
   QUARTIERS : nom de quartier selon la zone et la position (Districts.nameAt) ; bandeau en bas à droite
     en entrant dans un quartier ou en arrivant près d'un monument ; noms sur la grande carte.
   ===================================================================== */
const MONUMENTS = [
  { id: 'arche', name: 'Arche du Centenaire', kind: 'arch', zone: ['downtown'], at: [-60, -180], blurb: 'Élevée pour le centenaire de la ville, sous l\'arche passe l\'avenue des défilés.' },
  { id: 'horloge', name: 'Tour de l\'Horloge', kind: 'clock', zone: ['city'], old: true, at: [-780, -660], blurb: 'Le cœur du Vieux Quartier ; ses quatre cadrans donnent l\'heure de la ville.' },
  { id: 'kiosque', name: 'Kiosque à musique', kind: 'bandstand', zone: ['rich', 'suburb'], at: [-2300, 2300], blurb: 'Concerts le dimanche sous le kiosque des Hauts de Vallombre.' },
  { id: 'obelisque', name: 'Obélisque des Navigateurs', kind: 'obelisk', zone: ['c2center'], at: [4320, 7000], blurb: 'En mémoire des marins de Port-Azur.' },
  { id: 'vague', name: 'La Vague', kind: 'wave', zone: ['c2town', 'c2center', 'seafront'], at: [3500, 8700], blurb: 'Sculpture d\'acier face à la mer.' },
];
const DISTRICT_SUB = ['Les Pins', 'Val-Fleuri', 'Bois-Joli', 'Les Coteaux', 'La Garenne', 'Les Saules', 'Mont-Rose', 'Les Vignes'];

const Monuments = {
  blocks: null, list: [],
  /* îlot réservé à chaque monument (calculé une fois, déterministe) */
  init() {
    if (this.blocks) return; this.blocks = new Map(); this.list = [];
    const ok = (i, j, d) => {
      const cx = i * B + B / 2, cz = j * B + B / 2, zn = World.zoneOf(cx, cz);
      if (!d.zone.includes(zn)) return false;
      if (d.old && !(zn === 'city' && cx < -200 && cz < -200)) return false;
      if (!d.old && zn === 'city' && cx < -200 && cz < -200) return false;
      if (CurveNet.park(i, j) || World.isStation(i, j)) return false;
      if (typeof Hub !== 'undefined' && Hub.land && Hub.near(cx, cz, 80)) return false;
      if (Math.abs(i * B) < 1 && Math.abs(j * B) < 1) return false;
      for (const k of this.blocks.keys()) { const [a, b] = k.split(',').map(Number); if (Math.abs(a - i) <= 2 && Math.abs(b - j) <= 2) return false; }
      return true;
    };
    for (const d of MONUMENTS) {
      const i0 = Math.floor(d.at[0] / B), j0 = Math.floor(d.at[1] / B); let found = null;
      for (let r = 0; r <= 8 && !found; r++) for (let di = -r; di <= r && !found; di++) for (let dj = -r; dj <= r && !found; dj++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        if (ok(i0 + di, j0 + dj, d)) found = [i0 + di, j0 + dj];
      }
      if (!found) continue;
      const m = Object.assign({}, d, { i: found[0], j: found[1], x: found[0] * B + B / 2, z: found[1] * B + B / 2 });
      this.blocks.set(found[0] + ',' + found[1], m); this.list.push(m);
    }
  },
  forBlock(i, j) { if (!this.blocks) { if (this._busy) return null; this._busy = true; try { this.init(); } finally { this._busy = false; } } return this.blocks.get(i + ',' + j) || null; },
  byId(id) { this.forBlock(0, 0); return this.list.find(m => m.id === id) || null; },
  nearest(x, z, R) { this.forBlock(0, 0); let best = null, bd = R; for (const m of this.list) { const d = Math.hypot(m.x - x, m.z - z); if (d < bd) { bd = d; best = m; } } return best; },
  /* ---------- matériaux : pierre éclairée la nuit, projecteurs, cadrans ---------- */
  mats() {
    if (M.monStone) return;
    M.monStone = M.arch.clone(); M.monStone.emissive = new THREE.Color(0x8a7a64); M.monStone.emissiveIntensity = 0;
    M.monGlow = std({ color: 0xfff1d8, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.4 });
    M.monHand = std({ color: 0x15171c, roughness: 0.5, metalness: 0.4 });
  },
  live: [],   // aiguilles d'horloge des secteurs chargés
  /* ---------- construction (appelée par CityLib.extra pour l'élément « monument ») ---------- */
  build(B2, ch, ex) {
    this.mats();
    const m = ex.m, x = ex.x, z = ex.z, y = CURB, W = new RuralWriter(), G = new RuralWriter();
    const stone = archCol(m.kind === 'wave' ? 0x9aa3ab : m.kind === 'bandstand' ? 0xe8e2d4 : 0xd9ccb0, 1), dark = archCol(0xb9aa8c, 1), gold = archCol(0xd4a640, 1), green = archCol(0x3f6b55, 1), roof = archCol(0x4b5560, 1);
    const box = (Wr, x0, y0, z0, x1, y1, z1, c) => Wr.box(x + x0, y + y0, z + z0, x + x1, y + y1, z + z1, c);
    const col = (x0, z0, x1, z1, y0, y1) => B2.col(ch, x + x0, z + z0, x + x1, z + z1, y0, y + y1, 'wall');
    const lamps = (pts) => { for (const [a, b] of pts) box(G, a - 0.35, 0, b - 0.35, a + 0.35, 0.22, b + 0.35, [1, 1, 1]); };
    if (m.kind === 'arch') {
      box(W, -15, 0, -6, 15, 0.35, 6, dark); box(W, -14, 0.35, -5, 14, 0.7, 5, stone);
      for (const s of [-1, 1]) {
        const a = s < 0 ? -13 : 5, b = s < 0 ? -5 : 13;
        box(W, a, 0.7, -4.5, b, 18, 4.5, stone);
        box(W, a + 1, 4, -4.7, b - 1, 11, -4.5, dark); box(W, a + 1, 4, 4.5, b - 1, 11, 4.7, dark);   // bas-reliefs
        box(W, a - 0.3, 0.7, -4.8, b + 0.3, 2.2, 4.8, dark);   // socle des piles
        col(a, -4.5, b, 4.5, 0, 18);
      }
      for (let k = 0; k < 7; k++) {   // voûte en plein cintre approchée
        const a0 = k / 7 * Math.PI / 2, a1 = (k + 1) / 7 * Math.PI / 2, xa = 5 * Math.cos(a1), y0 = 12 + 5 * Math.sin(a0);
        for (const s of [-1, 1]) box(W, s < 0 ? -5 : xa, y0, -4.5, s < 0 ? -xa : 5, 18, 4.5, stone);
      }
      box(W, -13.6, 18, -5, 13.6, 19, 5, dark); box(W, -13, 19, -4.6, 13, 25, 4.6, stone); box(W, -13.6, 25, -5, 13.6, 25.8, 5, dark);
      box(W, -6, 20, -4.8, 6, 23.5, -4.6, gold); box(W, -6, 20, 4.6, 6, 23.5, 4.8, gold);   // inscriptions
      col(-13, -4.6, 13, 4.6, 17, 26);
      lamps([[-14, -6.5], [-4, -6.5], [4, -6.5], [14, -6.5], [-14, 6.5], [-4, 6.5], [4, 6.5], [14, 6.5]]);
    } else if (m.kind === 'clock') {
      box(W, -6, 0, -6, 6, 0.4, 6, dark); box(W, -4.5, 0.4, -4.5, 4.5, 26, 4.5, stone);
      for (const h of [6, 12, 18]) box(W, -4.8, h, -4.8, 4.8, h + 0.5, 4.8, dark);
      box(W, -5, 26, -5, 5, 27, 5, dark);
      for (const [a, b] of [[-4.5, -4.5], [3.5, -4.5], [-4.5, 3.5], [3.5, 3.5]]) box(W, a, 27, b, a + 1, 32, b + 1, stone);   // beffroi ajouré
      box(W, -5, 32, -5, 5, 33, 5, dark); W.pyramid(x, y + 33, z, 10, 9, roof); box(W, -0.15, 42, -0.15, 0.15, 44, 0.15, gold);
      box(W, -1.2, 0.4, -4.7, 1.2, 3.6, -4.5, archCol(0x4a3524, 1));   // porte
      col(-4.5, -4.5, 4.5, 4.5, 0, 33);
      // cadrans (allumés la nuit) et aiguilles à l'heure du jeu
      const faces = [[0, -4.62, 0], [0, 4.62, Math.PI], [-4.62, 0, -Math.PI / 2], [4.62, 0, Math.PI / 2]];
      for (const [fx, fz, ry] of faces) {
        const dx = Math.sin(ry), dz = Math.cos(ry);
        const face = new THREE.Mesh(new THREE.CircleGeometry(2.1, 28), M.monGlow); face.position.set(x + fx - dx * 0.02, y + 21, z + fz - dz * 0.02); face.rotation.y = ry + Math.PI; face._ownGeo = true; ch.group.add(face);
        for (const [len, w] of [[1.25, 0.18], [1.8, 0.11]]) {
          const g = new THREE.BoxGeometry(w, len, 0.05).translate(0, len / 2, 0); const hnd = new THREE.Mesh(g, M.monHand); hnd._ownGeo = true;
          const pv = new THREE.Group(); pv.position.copy(face.position).addScaledVector(new THREE.Vector3(-dx, 0, -dz), 0.06); pv.rotation.y = ry + Math.PI; pv.add(hnd); pv.userData.spin = true; ch.group.add(pv);
          this.live.push({ ch, hnd, hour: len < 1.5 });
        }
      }
      lamps([[-6.5, -6.5], [6.5, -6.5], [-6.5, 6.5], [6.5, 6.5]]);
    } else if (m.kind === 'bandstand') {
      const R0 = 6.4, oct = (r, k) => [x + Math.cos(k / 8 * Math.PI * 2 + Math.PI / 8) * r, z + Math.sin(k / 8 * Math.PI * 2 + Math.PI / 8) * r];
      for (let k = 0; k < 8; k++) {
        const [ax, az] = oct(R0, k), [bx, bz] = oct(R0, k + 1);
        W._q([ax, y, az], [bx, y, bz], [bx, y + 1.3, bz], [ax, y + 1.3, az], dark); W._t([x, y + 1.3, z], [bx, y + 1.3, bz], [ax, y + 1.3, az], stone);
        const [cx2, cz2] = oct(R0 - 0.5, k); W.beam(cx2, y + 1.3, cz2, cx2, y + 5.4, cz2, 0.28, green);
        const [px0, pz0] = oct(R0 - 0.5, k), [px1, pz1] = oct(R0 - 0.5, k + 1); W.beam(px0, y + 2.2, pz0, px1, y + 2.2, pz1, 0.08, green);   // garde-corps
        const [rx0, rz0] = oct(R0 + 0.6, k), [rx1, rz1] = oct(R0 + 0.6, k + 1);
        W._t([x, y + 8, z], [rx0, y + 5.4, rz0], [rx1, y + 5.4, rz1], green); W._t([x, y + 5.35, z], [rx1, y + 5.35, rz1], [rx0, y + 5.35, rz0], archCol(0xd8d2c0, 1));
      }
      box(W, -0.12, 8, -0.12, 0.12, 9.2, 0.12, gold);
      for (const s of [-1, 1]) box(W, -1.4, 0, s * (R0 + 0.2) - 0.9, 1.4, 0.65, s * (R0 + 0.2) + 0.9, dark);   // marches
      col(-R0 * 0.82, -R0 * 0.82, R0 * 0.82, R0 * 0.82, 0, 8);
      lamps([[-7.5, 0], [7.5, 0], [0, -7.8], [0, 7.8]]);
    } else if (m.kind === 'obelisk') {
      box(W, -6, 0, -6, 6, 0.5, 6, dark); box(W, -4.5, 0.5, -4.5, 4.5, 1.2, 4.5, stone); box(W, -2.6, 1.2, -2.6, 2.6, 4.2, 2.6, dark);
      const H = 26; for (let k = 0; k < 13; k++) { const t0 = k / 13, t1 = (k + 1) / 13, w = 1.6 - 0.55 * t0; box(W, -w, 4.2 + H * t0, -w, w, 4.2 + H * t1, w, stone); }
      W.pyramid(x, y + 4.2 + H, z, 2 * 1.05, 2.4, gold);
      col(-2.6, -2.6, 2.6, 2.6, 0, 33);
      lamps([[-4.6, -4.6], [4.6, -4.6], [-4.6, 4.6], [4.6, 4.6]]);
    } else if (m.kind === 'wave') {
      box(W, -9, 0, -2.5, 9, 0.8, 2.5, archCol(0x8a8478, 1));
      let prev = null;
      for (let k = 0; k <= 28; k++) {   // ruban d'acier qui monte, se creuse et s'enroule
        const t = k / 28, a = t * Math.PI * 1.55;
        const px = -8 + 15 * t - Math.max(0, t - 0.7) * 16 * Math.sin((t - 0.7) * 5), py = 0.8 + 9 * Math.sin(Math.min(a, Math.PI * 0.9)) + (t > 0.7 ? -4 * (t - 0.7) : 0);
        const p = [x + px, y + py, z];
        if (prev) for (const o of [-1.6, 0, 1.6]) W.beam(prev[0], prev[1], prev[2] + o, p[0], p[1], p[2] + o * (1 - t * 0.4), 0.32, stone);
        prev = p;
      }
      col(-9, -2.5, 9, 2.5, 0, 10);
      lamps([[-10, 0], [10, 0], [0, -3.4], [0, 3.4]]);
    }
    B2._mesh(ch, W.build(), M.monStone, true);
    if (G.P.length) B2._mesh(ch, G.build(), M.monGlow, false);
    // plaque : nom du monument
    const pl = new RuralWriter(); pl.box(x - 1.6, y, z + (m.kind === 'wave' ? 3.4 : m.kind === 'arch' ? 7.4 : m.kind === 'bandstand' ? 9 : 7) - 0.2, x + 1.6, y + 1.1, z + (m.kind === 'wave' ? 3.4 : m.kind === 'arch' ? 7.4 : m.kind === 'bandstand' ? 9 : 7) + 0.2, archCol(0x3a3e44, 1));
    B2._mesh(ch, pl.build(), M.arch, true);
    return true;
  },
  /* ---------- à chaque image : lumière selon la nuit, aiguilles de l'horloge ---------- */
  update() {
    if (!M.monStone) return;
    const n = clamp(Env.night, 0, 1); M.monStone.emissiveIntensity = n * 0.32; M.monGlow.emissiveIntensity = 0.15 + n * 2.2;
    if (this.live.length) {
      const t = typeof Game !== 'undefined' ? Game.tod || 0 : 0;
      this.live = this.live.filter(h => Streamer.chunks.get(h.ch.cx + "," + h.ch.cz) === h.ch);
      for (const h of this.live) h.hnd.rotation.z = -(h.hour ? (t % 12) / 12 : (t % 1)) * Math.PI * 2;
    }
  },
};
/* la RuralWriter n'a pas de « box » centrée monde : on l'ajoute (boîte alignée, sommets colorés ; sans couleur = tout en matériau unique) */
if (typeof RuralWriter !== 'undefined' && !RuralWriter.prototype.box) RuralWriter.prototype.box = function (x0, y0, z0, x1, y1, z1, c) { c = c || [1, 1, 1]; this.frameBox([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [1, 0, 0], [0, 1, 0], [0, 0, 1], (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, c, true); };

/* place du monument : dallage, palmiers, cafés aux angles (comme les places de la ville côtière) */
CityPlans.monument = function (o) {
  const { R, add, plan, bx0, bx1, bz0, bz1 } = o, mm = plan.mon, m = 16;
  plan.extras.push({ t: 'court', r: [bx0 + m, bz0 + m, bx1 - m, bz1 - m], palms: mm.kind !== 'arch', paved: true, avoid: [(bx0 + bx1) / 2 - 18, (bz0 + bz1) / 2 - 11, (bx0 + bx1) / 2 + 18, (bz0 + bz1) / 2 + 11] });
  plan.extras.push({ t: 'monument', x: (bx0 + bx1) / 2, z: (bz0 + bz1) / 2, m: mm });
  for (const [x0, z0, f] of [[bx0, bz0, 3], [bx1 - 16, bz0, 3], [bx0, bz1 - 14, 2], [bx1 - 16, bz1 - 14, 2]]) {
    const b = add(x0 + 0.5, z0 + 0.5, x0 + 15.5, z0 + 13.5, 9 + R() * 7, 2, pick(R, PAL.med));
    b.front = f; b._fv = 1; b._fs = R() * 0.999; b.biz = bizOf(pick(R, ['cafe', 'restaurant', 'icecream', 'bakery']), R); b.shop = b.biz;
    plan.extras.push({ t: 'terrace', x: b.x - 1.1, z: f === 3 ? b.z + b.d / 2 + 4 : b.z - b.d / 2 - 1.5, n: 4, face: f });
  }
};

/* ---------- quartiers ---------- */
const Districts = {
  nameAt(x, z) {
    if (typeof Hub !== 'undefined' && Hub.land && Hub.near(x, z, 0)) return 'Aéroport et port';
    const zn = World.zoneOf(x, z);
    if (zn === 'downtown') return x >= 0 ? 'Les Tours' : 'Cœur de Ville';
    if (zn === 'city') { if (x < -200 && z < -200) return 'Vieux Quartier'; return x >= 0 ? (z >= 0 ? 'Belleroche' : 'Saint-Clair') : 'Les Tilleuls'; }
    if (zn === 'industrial') return 'Zone des Forges';
    if (zn === 'rich') return 'Hauts de Vallombre';
    if (zn === 'suburb') { const a = Math.atan2(z, x); return DISTRICT_SUB[((Math.floor((a + Math.PI) / (Math.PI * 2) * 8) % 8) + 8) % 8]; }
    if (zn === 'seafront') return 'Front de Mer';
    if (zn === 'c2center') return 'Port-Azur Centre';
    if (zn === 'c2town') return 'Port-Azur';
    if (zn === 'c2resi') return 'Collines de Port-Azur';
    return 'Campagne';
  },
  /* points où écrire les noms sur la grande carte */
  labels() {
    if (this._lab) return this._lab;
    const L = [['Cœur de Ville', -380, 260], ['Les Tours', 380, -260], ['Vieux Quartier', -1000, -1000], ['Belleroche', 1100, 1100], ['Saint-Clair', 1000, -1000], ['Les Tilleuls', -1100, 1000], ['Zone des Forges', 1900, -1500], ['Hauts de Vallombre', -2700, 2700],
      ['Front de Mer', C2.x, COAST_Z - 60], ['Port-Azur Centre', C2.x, C2.z], ['Port-Azur', C2.x - 1400, C2.z - 700], ['Collines de Port-Azur', C2.x + 1900, C2.z - 1500]];
    DISTRICT_SUB.forEach((n, k) => { const a = (k + 0.5) / 8 * Math.PI * 2 - Math.PI, r = 3000; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (this.nameAt(x, z) === n) L.push([n, x, z]); });
    return (this._lab = L.filter(([n, x, z]) => this.nameAt(x, z) === n));
  },
  cur: '', cand: '', candT: 0, banT: 0, monSeen: {},
  update(dt, G) {
    if (!G || !G.started || G.mode === 'interior') return;
    const P = G.focusPos(), n = this.nameAt(P.x, P.z);
    if (n !== this.cur) { if (n !== this.cand) { this.cand = n; this.candT = 0; } this.candT += dt; if (this.candT > 1.5 || !this.cur) { const first = !this.cur; this.cur = n; if (!first) this.banner(n, 'Quartier'); } }
    const m = Monuments.nearest(P.x, P.z, 55), now = performance.now();
    if (m && (!this.monSeen[m.id] || now - this.monSeen[m.id] > 600000)) { this.monSeen[m.id] = now; this.banner(m.name, m.blurb); const s = Career.s; if (s) { const v = s.visited || (s.visited = {}); if (!v[m.id]) { v[m.id] = Date.now(); if (Career.earn) Career.earn(0, 50, 'Monument découvert : ' + m.name); } } }
    if (this.banT > 0) { this.banT -= dt; if (this.banT <= 0 && !HEADLESS) { const el = document.getElementById('district'); if (el) el.classList.remove('show'); } }
  },
  banner(title, sub) {
    this.last = title; this.banT = 4.5; if (HEADLESS || typeof document === 'undefined') return;
    const el = document.getElementById('district'); if (!el) return;
    el.innerHTML = '<b>' + esc(title) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : ''); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  },
  drawBig(g, sx, sy, dpr, mpp) {
    g.save(); g.textAlign = 'center';
    if (mpp > 2.2) { g.font = `800 ${13 * dpr}px Inter, sans-serif`; g.lineWidth = 4 * dpr; g.strokeStyle = 'rgba(255,255,255,.85)'; g.fillStyle = 'rgba(40,44,52,.75)'; for (const [n, x, z] of this.labels()) { const a = sx(x), b = sy(z); g.strokeText(n.toUpperCase(), a, b); g.fillText(n.toUpperCase(), a, b); } }
    Monuments.forBlock(0, 0);
    for (const m of Monuments.list) {
      const a = sx(m.x), b = sy(m.z); g.fillStyle = '#b8860b'; g.strokeStyle = '#fff'; g.lineWidth = 2 * dpr;
      g.beginPath(); for (let k = 0; k < 10; k++) { const r = (k % 2 ? 4 : 9) * dpr, an = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(a + Math.cos(an) * r, b + Math.sin(an) * r); } g.closePath(); g.fill(); g.stroke();
      if (mpp < 6) { g.font = `700 ${11.5 * dpr}px Inter, sans-serif`; g.lineWidth = 3 * dpr; g.strokeText(m.name, a, b + 21 * dpr); g.fillStyle = '#5a4300'; g.fillText(m.name, a, b + 21 * dpr); }
    }
    g.restore();
  },
};
