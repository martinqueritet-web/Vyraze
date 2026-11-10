/* =====================================================================
   Module 07zd (v57) : groupes, missions coopératives, cinématiques
   GROUPES (dans une partie en ligne) : inviter un joueur, accepter / refuser, quitter, passer le rôle de chef.
     Le chef fait autorité : l'état du groupe (membres, mission, étape) est publié dans sa présence et
     recopié par les autres ; chaque action d'un membre (accepter, quitter) est un événement adressé au chef.
   MISSIONS COOPÉRATIVES (COOP_MISSIONS) : objectifs « rejoindre », « tous ensemble », « tenir la position »,
     validés par le chef à partir des positions de chacun ; étape commune affichée chez tous (point violet
     sur les cartes) ; récompense donnée à chaque membre à la réussite, progression gardée dans sa carrière.
   CINÉMATIQUES (CINEMATICS + Cine) : pistes de caméra (positions et cibles autour d'un point d'ancrage,
     transitions lissées), gestes du personnage, dialogues sous-titrés, sons, fondu et bandes noires ;
     Espace / Échap / toucher pour passer ; lancées en même temps chez tous les membres du groupe.
   Limite : sans serveur central (pair-à-pair ou room claude.ai), c'est le chef qui valide, pas un serveur.
   ===================================================================== */
const CINEMATICS = {
  coop_intro: { id: 'coop_intro', missionId: '*', duration: 9,
    cameraTracks: [
      { t0: 0, t1: 4.5, from: { pos: [-14, 9, -18], look: [0, 2, 0] }, to: { pos: [10, 6, -16], look: [0, 1.5, 0] } },
      { t0: 4.5, t1: 9, from: { pos: [6, 2.2, 7], look: [0, 1.6, 0] }, to: { pos: [2.5, 1.8, 4], look: [0, 1.6, 0] } },
    ],
    characterAnimations: [{ t: 5.2, d: 1.6, anim: 'gesture' }],
    dialogues: [{ t: 0.6, d: 3.6, who: 'Le chef', text: '{title}.' }, { t: 4.6, d: 4, who: 'Le chef', text: '{brief}' }],
    audioTracks: [{ t: 0.1, sfx: 'whoosh' }, { t: 4.5, sfx: 'whoosh' }],
    transitionSettings: { fadeIn: 0.5, fadeOut: 0.6, letterbox: true } },
  coop_outro: { id: 'coop_outro', missionId: '*', duration: 6,
    cameraTracks: [{ t0: 0, t1: 6, from: { pos: [4, 1.7, 5], look: [0, 1.5, 0] }, to: { pos: [-9, 7, 11], look: [0, 1.2, 0] } }],
    characterAnimations: [{ t: 0.5, d: 2, anim: 'gesture' }],
    dialogues: [{ t: 0.4, d: 4.5, who: 'Le chef', text: 'Bien joué l\'équipe. {reward}' }],
    audioTracks: [{ t: 0.2, sfx: 'tick' }],
    transitionSettings: { fadeIn: 0.4, fadeOut: 0.6, letterbox: true } },
};
const Cine = {
  on: false, seq: null, t0: 0, anchor: null, vars: {}, onEnd: null,
  play(id, anchor, vars, onEnd) {
    const seq = CINEMATICS[id], busy = (typeof Showroom !== 'undefined' && Showroom.on) || (typeof CharCreate !== 'undefined' && CharCreate.open) || (typeof Game !== 'undefined' && Game.mode === 'interior');
    if (!seq || busy) { if (onEnd) onEnd(); return false; }   // pas de cinématique dans un bâtiment, le showroom ou l'écran du personnage
    this.seq = seq; this.anchor = { x: anchor.x, z: anchor.z, y: typeof World !== 'undefined' ? World.heightAt(anchor.x, anchor.z) : 0, yaw: anchor.yaw || 0 }; this.vars = vars || {}; this.onEnd = onEnd || null;
    this.t0 = performance.now(); this.on = true; this.played = (this.played || 0) + 1; this.cues = new Set();
    if (!HEADLESS && typeof document !== 'undefined') { const el = document.getElementById('cine'); if (el) { el.hidden = false; el.classList.toggle('lb', !!seq.transitionSettings.letterbox); } document.body.classList.add('cine-on'); }
    return true;
  },
  time() { return (performance.now() - this.t0) / 1000; },
  fill(t) { return String(t).replace(/\{(\w+)\}/g, (_, k) => this.vars[k] !== undefined ? this.vars[k] : ''); },
  /* position de la caméra à l'instant t (pistes en coordonnées autour du point d'ancrage, tournées selon son cap) */
  camAt(t) {
    const S = this.seq, A = this.anchor; let tr = S.cameraTracks[0];
    for (const k of S.cameraTracks) if (t >= k.t0) tr = k;
    const u = clamp((t - tr.t0) / Math.max(0.01, tr.t1 - tr.t0), 0, 1), e = u * u * (3 - 2 * u);
    const L = (a, b) => [lerp(a[0], b[0], e), lerp(a[1], b[1], e), lerp(a[2], b[2], e)];
    const p = L(tr.from.pos, tr.to.pos), l = L(tr.from.look, tr.to.look), c = Math.cos(A.yaw), s = Math.sin(A.yaw);
    const W = (v) => [A.x + v[0] * c + v[2] * s, A.y + v[1], A.z - v[0] * s + v[2] * c];
    return { pos: W(p), look: W(l) };
  },
  gesture() { if (!this.on) return 0; const t = this.time(); for (const a of this.seq.characterAnimations) if (t >= a.t && t < a.t + a.d) { const u = (t - a.t) / a.d; return Math.sin(Math.PI * u); } return 0; },
  /* appelé à chaque image (rendu) */
  apply(cam) {
    if (!this.on) return; const t = this.time(), S = this.seq;
    if (t >= S.duration) { this.stop(); return; }
    const c = this.camAt(t); cam.position.set(c.pos[0], c.pos[1], c.pos[2]); cam.lookAt(c.look[0], c.look[1], c.look[2]);
    for (const a of S.audioTracks) if (t >= a.t && !this.cues.has(a)) { this.cues.add(a); if (typeof Sfx !== 'undefined' && Sfx.on && Sfx[a.sfx]) try { Sfx[a.sfx](0); } catch (e) { } }
    if (!HEADLESS && typeof document !== 'undefined') {
      const sub = document.getElementById('cine-sub'), fd = document.getElementById('cine-fade');
      const d = S.dialogues.find(x => t >= x.t && t < x.t + x.d), txt = d ? '<b>' + esc(d.who) + '</b> ' + esc(this.fill(d.text)) : '';
      if (sub && sub._h !== txt) { sub._h = txt; sub.innerHTML = txt; }
      const T = S.transitionSettings, op = t < T.fadeIn ? 1 - t / T.fadeIn : t > S.duration - T.fadeOut ? (t - (S.duration - T.fadeOut)) / T.fadeOut : 0;
      if (fd) fd.style.opacity = clamp(op, 0, 1).toFixed(2);
    }
  },
  stop() {
    if (!this.on) return; this.on = false;
    
    if (!HEADLESS && typeof document !== 'undefined') { const el = document.getElementById('cine'); if (el) el.hidden = true; document.body.classList.remove('cine-on'); }
    const f = this.onEnd; this.onEnd = null; if (f) f();
  },
  skip() { if (this.on) this.stop(); },
};

/* v59 : 13 missions dans l'ordre de la chaîne : chacune réussie débloque la suivante (progression du chef du groupe) */
const COOP_MISSIONS = [
  { id: 'tournee', title: 'Tournée express', description: 'Trois points de livraison à atteindre le plus vite possible, à plusieurs.', difficulty: 1, minimumPlayers: 2, maximumPlayers: 4,
    objectives: [{ type: 'goto', target: 'near', r: 20, label: 'Livraison 1' }, { type: 'goto', target: 'near', r: 20, label: 'Livraison 2' }, { type: 'goto', target: 'near', r: 20, label: 'Livraison 3' }],
    rewards: { money: 4000, xp: 300 }, cinematicSequence: 'coop_intro', completionConditions: 'all_objectives' },
  { id: 'convoi', title: 'Convoi de nuit', description: 'Retrouvez-vous, escortez la marchandise jusqu\'au dépôt, puis tenez la position.', difficulty: 2, minimumPlayers: 2, maximumPlayers: 4,
    objectives: [{ type: 'gather', target: 'leader', r: 25, label: 'Rejoindre le chef' }, { type: 'goto', target: 'industry|port|garage', r: 30, label: 'Aller au dépôt' }, { type: 'hold', target: 'same', r: 35, secs: 30, label: 'Tenir la position 30 s (tous sur place)' }],
    rewards: { money: 6000, xp: 400 }, cinematicSequence: 'coop_intro', completionConditions: 'all_objectives' },
  { id: 'casse', title: 'Le casse de la banque', description: 'Repérage devant la banque, attente du signal ensemble, puis fuite jusqu\'à la planque.', difficulty: 3, minimumPlayers: 2, maximumPlayers: 4,
    objectives: [{ type: 'goto', target: 'bank|club', r: 25, label: 'Aller devant la banque' }, { type: 'hold', target: 'same', r: 25, secs: 20, label: 'Attendre le signal ensemble (20 s)' }, { type: 'goto', target: 'far', r: 30, label: 'Fuir jusqu\'à la planque' }],
    rewards: { money: 12000, xp: 800 }, cinematicSequence: 'coop_intro', completionConditions: 'all_objectives' },
  { id: 'colis', title: 'Colis égarés', description: 'Un camion a semé sa cargaison : retrouvez les 4 colis dans le quartier avant la fin du chrono, puis livrez-les au dépôt.', difficulty: 1, minimumPlayers: 2, maximumPlayers: 4,
    objectives: [{ type: 'collect', target: 'near', n: 4, spread: 200, limit: 240, label: 'Ramasser les colis (4 min)' }, { type: 'goto', target: 'garage|industry|port', r: 30, label: 'Livrer au dépôt' }],
    rewards: { money: 5000, xp: 350 }, cinematicSequence: 'coop_intro', completionConditions: 'all_objectives' },
  { id: 'filature', title: 'Filature', description: 'Une berline suspecte vient de démarrer : rattrapez-la et restez dans son sillage sans la perdre.', difficulty: 2, minimumPlayers: 2, maximumPlayers: 4,
    objectives: [{ type: 'chase', target: 'leader', mode: 'catch', speed: 11, r: 25, secs: 15, label: 'Rester près de la berline (15 s)' }, { type: 'goto', target: 'far', r: 30, label: 'Faire ton rapport à la planque' }],
    rewards: { money: 6500, xp: 450 }, cinematicSequence: 'coop_intro', completionConditions: 'all_objectives' },
  { id: 'siege', title: 'Le siège du garage', description: 'Une bande veut reprendre le garage. Allez-y et tenez bon jusqu\'à l\'arrivée des renforts.', difficulty: 2, minimumPlayers: 2, maximumPlayers: 4,
    objectives: [{ type: 'goto', target: 'garage|industry', r: 30, label: 'Rejoindre le garage' }, { type: 'hold', target: 'same', r: 32, secs: 60, waves: 3, label: 'Défendre le garage (60 s)' }],
    rewards: { money: 7500, xp: 500 }, cinematicSequence: 'coop_intro', completionConditions: 'all_objectives' },
  { id: 'chrono', title: 'Livraison chrono', description: 'Trois clients pressés, 70 secondes pour chaque livraison. Le premier arrivé valide.', difficulty: 2, minimumPlayers: 2, maximumPlayers: 4,
    objectives: [{ type: 'goto', target: 'near', r: 20, limit: 70, label: 'Livraison 1 (70 s)' }, { type: 'goto', target: 'near', r: 20, limit: 70, label: 'Livraison 2 (70 s)' }, { type: 'goto', target: 'near', r: 20, limit: 70, label: 'Livraison 3 (70 s)' }],
    rewards: { money: 7000, xp: 500 }, cinematicSequence: 'coop_intro', completionConditions: 'all_objectives' },
  { id: 'evasion', title: 'L\'évasion', description: 'Le groupe est repéré : regroupez-vous, semez la police jusqu\'à la planque, puis faites-vous oublier.', difficulty: 3, minimumPlayers: 2, maximumPlayers: 4,
    objectives: [{ type: 'gather', target: 'leader', r: 25, label: 'Se regrouper' }, { type: 'goto', target: 'far', r: 35, police: 3, label: 'Fuir jusqu\'à la planque (3 étoiles)' }, { type: 'hold', target: 'same', r: 30, secs: 15, label: 'Se faire oublier ensemble (15 s)' }],
    rewards: { money: 9000, xp: 650 }, cinematicSequence: 'coop_intro', completionConditions: 'all_objectives' },
  { id: 'escorte', title: 'L\'escorte', description: 'Un fourgon blindé traverse la ville : restez tous autour de lui jusqu\'au bout du trajet.', difficulty: 3, minimumPlayers: 2, maximumPlayers: 4,
    objectives: [{ type: 'chase', target: 'leader', mode: 'escort', speed: 9, r: 45, label: 'Escorter le fourgon (tous à moins de 45 m)' }],
    rewards: { money: 10000, xp: 700 }, cinematicSequence: 'coop_intro', completionConditions: 'all_objectives' },
  { id: 'docks', title: 'Nuit sur les docks', description: 'Récupérez la marchandise sur les quais avant l\'arrivée de la bande rivale, puis tenez la zone.', difficulty: 3, minimumPlayers: 2, maximumPlayers: 4,
    objectives: [{ type: 'goto', target: 'port|industry', r: 30, label: 'Aller sur les quais' }, { type: 'collect', target: 'same', n: 5, spread: 80, limit: 180, label: 'Ramasser les caisses (3 min)' }, { type: 'hold', target: 'same', r: 35, secs: 45, waves: 4, label: 'Tenir les quais (45 s)' }],
    rewards: { money: 12000, xp: 850 }, cinematicSequence: 'coop_intro', completionConditions: 'all_objectives' },
  { id: 'interception', title: 'Interception', description: 'Une voiture rapide transporte une mallette : interceptez-la avant qu\'elle sorte de la ville, puis disparaissez.', difficulty: 4, minimumPlayers: 2, maximumPlayers: 4,
    objectives: [{ type: 'chase', target: 'leader', mode: 'catch', speed: 15, r: 18, secs: 10, label: 'Coincer la voiture (10 s à moins de 18 m)' }, { type: 'goto', target: 'far', r: 35, police: 2, label: 'Disparaître (2 étoiles)' }],
    rewards: { money: 14000, xp: 950 }, cinematicSequence: 'coop_intro', completionConditions: 'all_objectives' },
  { id: 'ravitaillement', title: 'Ravitaillement', description: 'Six caisses de ravitaillement sont tombées dans toute la zone : partagez-vous le travail, puis retrouvez-vous au point de départ.', difficulty: 4, minimumPlayers: 2, maximumPlayers: 4,
    objectives: [{ type: 'collect', target: 'leader', n: 6, spread: 420, limit: 360, label: 'Ramasser les 6 caisses (6 min)' }, { type: 'gather', target: 'start', r: 30, label: 'Revenir tous au point de départ' }],
    rewards: { money: 15000, xp: 1000 }, cinematicSequence: 'coop_intro', completionConditions: 'all_objectives' },
  { id: 'final', title: 'Le coup final', description: 'Le grand final : prendre la banque, tenir face aux vigiles, échapper à la police et se cacher ensemble.', difficulty: 5, minimumPlayers: 2, maximumPlayers: 4,
    objectives: [{ type: 'goto', target: 'bank|club', r: 25, label: 'Aller à la banque' }, { type: 'hold', target: 'same', r: 25, secs: 60, waves: 5, label: 'Tenir pendant le casse (60 s)' }, { type: 'goto', target: 'far', r: 35, police: 4, limit: 240, label: 'Fuir avant 4 min (4 étoiles)' }, { type: 'hold', target: 'same', r: 30, secs: 20, label: 'Se cacher ensemble (20 s)' }],
    rewards: { money: 25000, xp: 2000 }, cinematicSequence: 'coop_intro', completionConditions: 'all_objectives' },
];
const COOP_BY_ID = Object.fromEntries(COOP_MISSIONS.map(m => [m.id, m]));

const Party = {
  p: null,          // groupe vu par moi : { partyId, leaderId, members: [peer], activeMission, partyStatus }
  invites: [],      // invitations reçues : { from, name, pid }
  me() { return Online.me; },
  isLeader() { return !!this.p && this.p.leaderId === this.me(); },
  inParty(peer) { return !!this.p && this.p.members.includes(peer); },
  nameOf(peer) { if (peer === this.me()) return 'Toi'; const r = Online.remotes.get(peer); return r ? r.name : 'Joueur'; },
  /* ---------- groupe ---------- */
  create() { if (this.p || !Online.on) return false; this.p = { partyId: 'p' + Date.now().toString(36), leaderId: this.me(), members: [this.me()], activeMission: null, partyStatus: 'idle' }; this.publish(); return true; },
  invite(peer) {
    if (!Online.on || !Online.remotes.has(peer)) return false;
    if (!this.p) this.create(); if (!this.isLeader()) { UIHooks.toast('Seul le chef du groupe invite'); return false; }
    if (this.p.members.length >= 4) { UIHooks.toast('Groupe complet (4)'); return false; }
    Online.ev({ k: 'pinv', to: peer, pid: this.p.partyId }); UIHooks.toast('Invitation envoyée à ' + this.nameOf(peer)); return true;
  },
  accept(i) { const v = this.invites[i]; if (!v) return false; this.invites.splice(i, 1); if (this.p) this.leave(); Online.ev({ k: 'pacc', to: v.from, pid: v.pid }); this.pending = v; UIHooks.toast('Tu rejoins le groupe de ' + v.name); this.ui(); return true; },
  refuse(i) { const v = this.invites[i]; if (!v) return false; this.invites.splice(i, 1); Online.ev({ k: 'pref', to: v.from, pid: v.pid }); this.ui(); return true; },
  leave() {
    if (!this.p) return false;
    if (this.isLeader()) { const next = this.p.members.find(m => m !== this.me()); if (next) { this.p.leaderId = next; this.p.members = this.p.members.filter(m => m !== this.me()); this.publish(); } }
    else Online.ev({ k: 'pleave', to: this.p.leaderId, pid: this.p.partyId });
    this.p = null; this.mission = null; this.publish(); this.ui(); return true;
  },
  promote(peer) { if (!this.isLeader() || !this.inParty(peer) || peer === this.me()) return false; this.p.leaderId = peer; this.publish(); UIHooks.toast(this.nameOf(peer) + ' est le nouveau chef'); return true; },
  kick(peer) { if (!this.isLeader() || peer === this.me()) return false; this.p.members = this.p.members.filter(m => m !== peer); this.publish(); return true; },
  /* l'état du groupe voyage dans ma présence (seul celui du chef fait foi) */
  publish() { if (typeof Online !== 'undefined' && Online.on) Online.sendState(true); this.ui(); },
  presence() { return this.p && this.isLeader() ? { id: this.p.partyId, l: this.p.leaderId, m: this.p.members.slice(0, 4), st: this.p.partyStatus, ms: this.p.activeMission } : (this.p ? { id: this.p.partyId, l: this.p.leaderId, member: true } : null); },
  /* événements reçus (appelé par Online.handle) */
  handle(r, e) {
    if (e.k === 'pinv' && e.to === this.me()) { if (!this.invites.some(v => v.from === r.peer)) this.invites.push({ from: r.peer, name: r.name, pid: e.pid }); UIHooks.toast(r.name + ' t\'invite dans son groupe (En ligne → Groupe)'); this.ui(); return true; }
    if (e.k === 'pacc' && e.to === this.me() && this.isLeader() && e.pid === this.p.partyId) { if (this.p.members.length < 4 && !this.p.members.includes(r.peer)) { this.p.members.push(r.peer); Online.sys(r.name + ' rejoint ton groupe'); this.publish(); } return true; }
    if (e.k === 'pref' && e.to === this.me()) { UIHooks.toast(r.name + ' a refusé l\'invitation'); return true; }
    if (e.k === 'pleave' && e.to === this.me() && this.isLeader()) { this.p.members = this.p.members.filter(m => m !== r.peer); Online.sys(r.name + ' a quitté le groupe'); this.publish(); return true; }
    if (e.k === 'pstart' && this.p && r.peer === this.p.leaderId) { this.startLocal(e); return true; }
    if (e.k === 'pdone' && this.p && r.peer === this.p.leaderId) { this.reward(e.mid, e.ok, typeof e.why === 'string' ? e.why.slice(0, 40) : ''); return true; }
    if (e.k === 'pget' && this.isLeader() && this.mission && this.inParty(r.peer) && e.s === this.mission.step) { if ((e.n | 0) >= 0 && (e.n | 0) < 8) this.gotItem(e.n | 0); return true; }
    return false;
  },
  /* présence d'un joueur reçue : je recopie le groupe dont je suis membre (chef = autorité) */
  syncFrom(r) {
    const pp = r.pres && r.pres.party; const me = this.me();
    if (this.pending && pp && pp.id === this.pending.pid && pp.l === r.peer && Array.isArray(pp.m) && pp.m.includes(me)) { this.pending = null; this.p = { partyId: pp.id, leaderId: pp.l, members: pp.m.slice(), activeMission: pp.ms || null, partyStatus: pp.st || 'idle' }; this.ui(); return; }
    if (!this.p || !pp || pp.id !== this.p.partyId) return;
    if (pp.l === r.peer && Array.isArray(pp.m)) {
      if (!pp.m.includes(me)) { this.p = null; this.mission = null; UIHooks.toast('Tu n\'es plus dans le groupe'); this.ui(); return; }
      if (pp.l !== me) { this.p.leaderId = pp.l; this.p.members = pp.m.slice(); this.p.partyStatus = pp.st || 'idle'; this.p.activeMission = pp.ms || null; if (this.mission && pp.ms) this.mission.step = pp.ms.step; }
    }
    if (pp.l === me && this.p.leaderId !== me && r.peer === this.p.leaderId) { this.p.leaderId = me; UIHooks.toast('Tu es maintenant le chef du groupe'); this.ui(); }
  },
  /* un joueur quitte la partie : s'il était chef, le premier membre restant prend le relais (même choix chez tous) */
  peerLeft(peer) {
    this.invites = this.invites.filter(v => v.from !== peer);
    if (!this.p || !this.p.members.includes(peer)) return;
    this.p.members = this.p.members.filter(m => m !== peer);
    if (this.p.leaderId === peer) { this.p.leaderId = this.p.members[0] || this.me(); if (this.isLeader()) { UIHooks.toast('Le chef est parti : tu prends la tête du groupe'); if (this.mission) this.p.activeMission = { id: this.mission.id, step: this.mission.step }; } }
    if (this.p.members.length <= 1 && !this.mission) { this.p = null; }
    this.publish();
  },
  /* ---------- missions coopératives ---------- */
  mission: null,   // { id, step, pts:[{x,z}], holdT, t }
  pointsFor(M, at) {
    const pts = [], L = typeof PlaceIndex !== 'undefined' ? PlaceIndex.list : [];
    const near = (types, from, minD, maxD) => { const T = types.split('|'); let best = null, bd = 1e12; for (const p of L) if (T.includes(p.t)) { const d = Math.hypot(p.x - from.x, p.z - from.z); if (d > minD && d < maxD && d < bd) { bd = d; best = p; } } return best; };
    let prev = at;
    M.objectives.forEach((o, i) => {
      let q = null;
      if (o.target === 'leader' || o.target === 'start') q = { x: at.x, z: at.z };
      else if (o.target === 'same') q = pts[i - 1] || prev;
      else if (o.target === 'near') { const a = (i * 2.1 + (at.x + at.z) * 0.001) % 6.283; q = { x: prev.x + Math.cos(a) * (350 + i * 80), z: prev.z + Math.sin(a) * (350 + i * 80) }; }
      else if (o.target === 'far') { const a = Math.atan2(prev.z - at.z, prev.x - at.x) + 0.8; q = { x: prev.x + Math.cos(a) * 900, z: prev.z + Math.sin(a) * 900 }; }
      else { const p = near(o.target, prev, 150, 3000); q = p ? { x: p.x, z: p.z, name: p.name } : { x: prev.x + 600, z: prev.z + 200 }; }
      pts.push(q); prev = q;
    });
    return pts;
  },
  canStart(M) {
    if (!this.isLeader()) return { ok: false, why: 'Seul le chef lance une mission' };
    if (this.p.members.length < M.minimumPlayers) return { ok: false, why: 'Il faut au moins ' + M.minimumPlayers + ' joueurs dans le groupe' };
    if (this.p.members.length > M.maximumPlayers) return { ok: false, why: 'Maximum ' + M.maximumPlayers + ' joueurs' };
    if (this.mission) return { ok: false, why: 'Une mission est déjà en cours' };
    if (!this.unlocked(M.id)) return { ok: false, why: 'Mission verrouillée : réussis d\'abord « ' + this.prevOf(M.id).title + ' »' };
    return { ok: true };
  },
  start(mid) {
    const M = COOP_BY_ID[mid]; if (!M) return { ok: false, why: 'Mission inconnue' };
    const c = this.canStart(M); if (!c.ok) return c;
    const at = Game.focusPos(), pts = this.pointsFor(M, at);
    const e = { k: 'pstart', mid, pts: pts.map(p => [Math.round(p.x), Math.round(p.z)]), ax: Math.round(at.x), az: Math.round(at.z), ayaw: +(Foot.yaw || 0).toFixed(2), x: this.extras(M, pts, (Date.now() & 0xffff) + 1) };
    Online.ev(e); this.startLocal(e); return { ok: true };
  },
  startLocal(e) {
    const M = COOP_BY_ID[e.mid]; if (!M || !Array.isArray(e.pts)) return;
    this.cleanStep(); this.mission = { id: e.mid, step: 0, pts: e.pts.map(p => ({ x: +p[0], z: +p[1] })), holdT: 0, t: 0, st: 0, got: 0, x: this.sanitizeExtras(e.x, M) };
    if (this.p) { this.p.partyStatus = 'mission'; this.p.activeMission = { id: e.mid, step: 0 }; }
    this.enterStep();
    Cine.play(M.cinematicSequence, { x: +e.ax, z: +e.az, yaw: +e.ayaw || 0 }, { title: M.title, brief: M.description });
    this.ui();
  },
  /* le chef valide les objectifs à partir des positions de tous les membres */
  positions() { const out = []; for (const m of (this.p ? this.p.members : [])) { if (m === this.me()) { const P = Game.focusPos(); out.push({ x: P.x, z: P.z }); continue; } const r = Online.remotes.get(m); if (r && r.st) out.push({ x: +r.st[1], z: +r.st[3] }); } return out; },
  update(dt) {
    const m = this.mission; if (!m || !this.p) return;
    m.t += dt;
    if (this.p.activeMission && !this.isLeader()) { const am = this.p.activeMission; if (am.step !== m.step) { m.step = am.step; this.enterStep(); } if (am.got !== undefined) m.got = am.got | 0; }
    m.st += dt; this.local(dt);
    if (!this.isLeader()) return;
    const M = COOP_BY_ID[m.id], o = M.objectives[m.step], q = m.pts[m.step]; if (!o || !q) return;
    if (o.limit && m.st > o.limit) { this.fail('Temps écoulé'); return; }
    const P = this.positions(); let done = false;
    if (o.type === 'chase') { const r = this.chaseUpdate(m, o, P, dt); if (r === 'fail') return; done = r === 'done'; if (done) this.advance(); return; }
    if (o.type === 'collect') { const S = m.x && m.x.items && m.x.items[m.step]; if (!S) { this.advance(); return; } for (const p of P) S.forEach((c, i) => { if (!(m.got >> i & 1) && Math.hypot(p.x - c[0], p.z - c[1]) < 4.5) this.gotItem(i); }); if (m.got === (1 << S.length) - 1) this.advance(); return; }
    const dist = P.map(p => Math.hypot(p.x - q.x, p.z - q.z));
    if (o.type === 'goto') done = dist.some(d => d < o.r);
    else if (o.type === 'gather') done = P.length >= M.minimumPlayers && dist.every(d => d < o.r);
    else if (o.type === 'hold') { if (dist.every(d => d < o.r)) m.holdT += dt; else m.holdT = Math.max(0, m.holdT - dt * 2); done = m.holdT >= o.secs; }
    if (done) this.advance();
  },
  advance() {
    const m = this.mission, M = COOP_BY_ID[m.id]; m.step++; m.holdT = 0;
    if (m.step >= M.objectives.length) { Online.ev({ k: 'pdone', mid: m.id, ok: 1 }); this.reward(m.id, 1); return; }
    m.got = 0; this.p.activeMission = { id: m.id, step: m.step, got: 0 }; this.enterStep();
    Online.sys('Objectif atteint : ' + M.objectives[m.step - 1].label); this.publish();
  },
  reward(mid, ok, why) {
    const M = COOP_BY_ID[mid], m = this.mission; if (!M || !m || m.id !== mid) return;
    const P = Game.focusPos();
    this.cleanStep(); this.mission = null; if (this.p) { this.p.partyStatus = 'idle'; this.p.activeMission = null; }
    Route.clear && Route.clear(); this.hud();
    if (!ok) { UIHooks.toast(why ? 'Mission échouée : ' + why : 'Mission annulée'); this.publish(); return; }
    const s = Career.s, cd = s.coopDone || (s.coopDone = {}); cd[mid] = (cd[mid] || 0) + 1;
    Career.earn(M.rewards.money, M.rewards.xp, 'Mission en groupe : ' + M.title); Career.save();
    Cine.play('coop_outro', { x: P.x, z: P.z, yaw: Foot.yaw || 0 }, { reward: '+' + fmtEur(M.rewards.money) + ' et ' + M.rewards.xp + ' XP chacun.' });
    this.publish();
  },
  abort() { if (!this.mission) return; if (this.isLeader()) Online.ev({ k: 'pdone', mid: this.mission.id, ok: 0 }); this.reward(this.mission.id, 0); },
  /* ---------- carte ---------- */
  target() { const m = this.mission; if (!m || !m.pts[m.step]) return null; const o = COOP_BY_ID[m.id].objectives[m.step], c = o.type === 'chase' ? this.chasePos(m) : null; return c ? { x: c.x, z: c.z, label: o.label } : { x: m.pts[m.step].x, z: m.pts[m.step].z, label: o.label }; },
  drawMini(g, T, dpr) { this.drawItems(g, T, dpr, 4); const q = this.target(); if (!q) return; const [a, b] = T(q.x, q.z); g.fillStyle = '#8a3ffc'; g.strokeStyle = '#fff'; g.lineWidth = 2 * dpr; g.beginPath(); g.arc(a, b, 7 * dpr, 0, 7); g.fill(); g.stroke(); },
  drawBig(g, sx, sy, dpr) { this.drawItems(g, (x, z) => [sx(x), sy(z)], dpr, 6); const q = this.target(); if (!q) return; const a = sx(q.x), b = sy(q.z); g.fillStyle = '#8a3ffc'; g.strokeStyle = '#fff'; g.lineWidth = 2.5 * dpr; g.beginPath(); g.arc(a, b, 10 * dpr, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#111'; g.font = `700 ${12 * dpr}px Inter, sans-serif`; g.textAlign = 'center'; g.fillText(q.label, a, b - 15 * dpr); },
  /* ---------- interface (onglet En ligne) ---------- */
  html() {
    if (!Online.on) return '';
    const m = this.mission, M = m && COOP_BY_ID[m.id];
    let h = '<div class="pt-box"><h3>Groupe</h3>';
    h += this.invites.map((v, i) => `<div class="pt-inv"><span>${esc(v.name)} t'invite dans son groupe</span><button type="button" data-pt="acc" data-i="${i}">Accepter</button><button type="button" data-pt="ref" data-i="${i}" class="ghost">Refuser</button></div>`).join('');
    if (this.p) {
      h += '<div class="pt-mem">' + this.p.members.map(mm => `<div><b>${esc(this.nameOf(mm))}</b>${mm === this.p.leaderId ? ' <em>chef</em>' : ''}${this.isLeader() && mm !== this.me() ? ` <button type="button" data-pt="lead" data-p="${mm}" class="ghost">Nommer chef</button><button type="button" data-pt="kick" data-p="${mm}" class="ghost">Retirer</button>` : ''}</div>`).join('') + '</div>';
      if (M) h += `<p class="pt-ms"><b>${esc(M.title)}</b> — étape ${m.step + 1} / ${M.objectives.length} : ${esc(this.stepText())}</p>${this.isLeader() ? '<button type="button" data-pt="abort" class="ghost">Annuler la mission</button>' : ''}`;
      else if (this.isLeader()) h += '<h4>Missions en groupe</h4>' + `<p class="pt-ms">${this.doneCount()} / ${COOP_MISSIONS.length} réussies · chaque mission réussie débloque la suivante.</p>` + COOP_MISSIONS.map((x, k) => { const lock = !this.unlocked(x.id); return `<div class="pt-mis${lock ? ' lock' : ''}"><div><b>${k + 1}. ${esc(x.title)}</b><span>${lock ? 'Verrouillée : réussis « ' + esc(this.prevOf(x.id).title) + ' »' : esc(x.description) + ' · ' + x.minimumPlayers + ' à ' + x.maximumPlayers + ' joueurs · difficulté ' + '★'.repeat(x.difficulty) + ' · ' + fmtEur(x.rewards.money) + ' et ' + x.rewards.xp + ' XP chacun' + ((Career.s.coopDone || {})[x.id] ? ' · réussie ' + Career.s.coopDone[x.id] + ' fois' : '')}</span></div>${lock ? '<span class="pt-lock">🔒</span>' : `<button type="button" data-pt="go" data-m="${x.id}">Lancer</button>`}</div>`; }).join('');
      else h += '<p class="pt-ms">Le chef choisit la mission.</p>';
      h += '<button type="button" data-pt="leave" class="ghost">Quitter le groupe</button>';
    } else h += '<p class="pt-ms">Invite un joueur de la partie pour former un groupe (bouton « Inviter » à côté de son nom).</p>';
    return h + '</div>';
  },
  bind(host) {
    host.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => {
      const a = b.dataset.pt;
      if (a === 'acc') this.accept(+b.dataset.i); if (a === 'ref') this.refuse(+b.dataset.i); if (a === 'leave') this.leave(); if (a === 'abort') this.abort();
      if (a === 'lead') this.promote(b.dataset.p); if (a === 'kick') this.kick(b.dataset.p);
      if (a === 'go') { const r = this.start(b.dataset.m); if (!r.ok) UIHooks.toast(r.why); else if (typeof UI !== 'undefined' && document.getElementById('menu').classList.contains('show')) UI.toggleMenu(); }
      if (a === 'inv') this.invite(b.dataset.p);
      this.ui();
    });
  },
  ui() { if (typeof Online !== 'undefined') Online.ui(); },
};

/* =====================================================================
   v59 : chaîne de déblocage, nouveaux objectifs (poursuite, escorte, défense, ramassage, chrono, fuite),
   affichage de l'étape en cours
   ===================================================================== */
Object.assign(Party, {
  /* ---------- déblocage en chaîne (progression du chef) ---------- */
  doneCount() { const cd = (Career.s && Career.s.coopDone) || {}; return COOP_MISSIONS.filter(x => cd[x.id]).length; },
  prevOf(id) { const k = COOP_MISSIONS.findIndex(x => x.id === id); return k > 0 ? COOP_MISSIONS[k - 1] : null; },
  unlocked(id) { const pv = this.prevOf(id); if (!pv) return true; const cd = (Career.s && Career.s.coopDone) || {}; return !!cd[pv.id] || !!cd[id]; },
  /* ---------- données tirées au départ par le chef : colis et trajets ---------- */
  extras(M, pts, seed) {
    let s = seed >>> 0 || 1; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const x = { items: {}, paths: {} };
    M.objectives.forEach((o, i) => {
      const q = pts[i];
      if (o.type === 'collect') { const L = []; for (let k = 0; k < (o.n || 4) && L.length < 8; k++) { let c = null; for (let t = 0; t < 12 && !c; t++) { const a = R() * 6.283, d = (0.25 + 0.75 * Math.sqrt(R())) * (o.spread || 150); const p = { x: q.x + Math.cos(a) * d, z: q.z + Math.sin(a) * d }; if (typeof pedOutOfBld === 'function') pedOutOfBld(p); if (!World.seaAt || !World.seaAt(p.x, p.z)) c = p; } if (c) L.push([Math.round(c.x), Math.round(c.z)]); } x.items[i] = L; }
      if (o.type === 'chase') x.paths[i] = this.roadPath(q.x, q.z, o.mode === 'escort' ? 12 : 16, R);
    });
    return x;
  },
  sanitizeExtras(x, M) {   // ce qui vient du réseau est vérifié (nombres, tailles)
    const out = { items: {}, paths: {} }; if (!x || typeof x !== 'object') return out;
    const pts = (a, n) => Array.isArray(a) ? a.slice(0, n).filter(p => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1])).map(p => [+p[0], +p[1]]) : [];
    M.objectives.forEach((o, i) => { if (o.type === 'collect' && x.items) out.items[i] = pts(x.items[i], 8); if (o.type === 'chase' && x.paths) out.paths[i] = pts(x.paths[i], 40); });
    return out;
  },
  /* trajet sur la grille des rues : de carrefour en carrefour, sans demi-tour, uniquement sur les tronçons qui existent */
  roadPath(x, z, n, R) {
    const ok = (a, b, da, db) => { try { return da !== 0 ? World.segExists(b, Math.min(a, a + da), 1) : World.segExists(a, Math.min(b, b + db), 0); } catch (e) { return true; } };
    const walk = (i, j) => {
      let di = 0, dj = 0; const path = [[i * B, j * B]];
      for (let k = 0; k < n; k++) {
        const all = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => ok(i, j, a, b));
        const dirs = all.filter(([a, b]) => !(a === -di && b === -dj && (di || dj)));
        if (!all.length) break;
        const pool = dirs.length ? dirs : all, straight = pool.find(([a, b]) => a === di && b === dj), d = straight && R() < 0.55 ? straight : pool[Math.floor(R() * pool.length)];
        di = d[0]; dj = d[1]; i += di; j += dj; path.push([i * B, j * B]);
      }
      return path;
    };
    const i0 = Math.round(x / B), j0 = Math.round(z / B); let best = [[i0 * B, j0 * B]];
    for (let r = 0; r <= 8 && best.length < n * 0.7; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) {   // carrefour de départ : le plus proche qui mène quelque part
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r || best.length >= n * 0.7) continue;
      const p = walk(i0 + di, j0 + dj); if (p.length > best.length) best = p;
    }
    return best;
  },
  /* position de la voiture suivie : avance à vitesse constante sur le trajet, voie de droite */
  chasePos(m) {
    const o = COOP_BY_ID[m.id].objectives[m.step], P = m.x && m.x.paths && m.x.paths[m.step]; if (!P || P.length < 2) return null;
    let d = Math.max(0, m.st - 3) * (o.speed || 10);
    for (let k = 0; k < P.length - 1; k++) {
      const a = P[k], b = P[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d <= L) { const u = d / L, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; return { x: a[0] + (b[0] - a[0]) * u - dz * 3.2, z: a[1] + (b[1] - a[1]) * u + dx * 3.2, yaw: Math.atan2(dx, dz), end: false }; }
      d -= L;
    }
    const a = P[P.length - 2], b = P[P.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
    return { x: b[0] - dz * 3.2, z: b[1] + dx * 3.2, yaw: Math.atan2(dx, dz), end: true };
  },
  /* le chef juge la poursuite : « catch » = un membre reste près assez longtemps avant la fin du trajet ;
     « escort » = tous près du fourgon jusqu'au bout (perdu s'ils s'éloignent tous plus de 10 s) */
  chaseUpdate(m, o, P, dt) {
    const c = this.chasePos(m); if (!c) return 'done';
    const ds = P.map(p => Math.hypot(p.x - c.x, p.z - c.z));
    if (o.mode === 'catch') {
      if (ds.some(d => d < o.r)) m.holdT += dt; else m.holdT = Math.max(0, m.holdT - dt * 0.5);
      if (m.holdT >= o.secs) return 'done';
      if (c.end && m.st > 6) { this.fail('La voiture s\'est échappée'); return 'fail'; }
      return '';
    }
    if (ds.every(d => d < o.r)) m.lostT = 0; else if (ds.every(d => d > Math.max(120, o.r * 2.5))) { m.lostT = (m.lostT || 0) + dt; if (m.lostT > 10) { this.fail('Le fourgon a été perdu'); return 'fail'; } }
    if (ds.every(d => d < o.r)) m.holdT += dt;
    return c.end && m.st > 6 && ds.some(d => d < o.r * 1.5) ? 'done' : '';
  },
  gotItem(i) {
    const m = this.mission; if (!m || (m.got >> i & 1)) return;
    m.got |= 1 << i; this.p.activeMission = { id: m.id, step: m.step, got: m.got };
    const S = m.x.items[m.step] || []; Online.sys('Colis ramassé (' + this.popcount(m.got) + ' / ' + S.length + ')'); this.publish();
  },
  popcount(v) { let n = 0; while (v) { n += v & 1; v >>= 1; } return n; },
  fail(why) { const m = this.mission; if (!m) return; Online.ev({ k: 'pdone', mid: m.id, ok: 0, why }); this.reward(m.id, 0, why); },
  /* ---------- côté de chaque joueur : ramassage, renforts ennemis, police, objets visibles ---------- */
  enterStep() {
    const m = this.mission; if (!m) return; this.cleanStep(); m.st = 0; m.holdT = 0; m.lostT = 0; m.waveT = 4;
    const o = COOP_BY_ID[m.id].objectives[m.step], q = m.pts[m.step]; if (!o) return;
    if (o.type !== 'collect' && o.type !== 'chase' && q) Route.set(q.x, q.z); else if (Route.clear) Route.clear();
    if (o.police && typeof Wanted !== 'undefined') Wanted.raise(o.police);
    this.hud();
  },
  local(dt) {
    const m = this.mission, o = COOP_BY_ID[m.id].objectives[m.step]; if (!o) return;
    const P = Game.focusPos();
    if (o.type === 'collect' && !this.isLeader()) { const S = m.x.items[m.step] || []; S.forEach((c, i) => { if (!(m.got >> i & 1) && !(m.sent >> i & 1) && Math.hypot(P.x - c[0], P.z - c[1]) < 4.5) { m.sent = (m.sent || 0) | 1 << i; /* « i » est réservé au numéro d'événement */ Online.ev({ k: 'pget', n: i, s: m.step }); UIHooks.toast('Colis ramassé'); } }); }
    if (o.waves && typeof Hostiles !== 'undefined' && Hostiles.crowd !== null) {
      const q = m.pts[m.step], d = Math.hypot(P.x - q.x, P.z - q.z);
      this.ours = (this.ours || []).filter(h => h.state !== 'dead' && Hostiles.list.includes(h));
      m.waveT -= dt;
      if (d < 140 && m.waveT <= 0 && m.st < o.secs + 30) {
        m.waveT = 16; const alive = this.ours.filter(h => h.state !== 'rag').length;
        for (let k = 0; k < Math.min(o.waves, 6 - alive); k++) { const a = Math.random() * 6.283, h = Hostiles.spawn(q.x + Math.sin(a) * 34, q.z + Math.cos(a) * 34, a + Math.PI, { alert: true }); if (h) this.ours.push(h); }
        if (this.ours.length) UIHooks.toast('Des ennemis arrivent !');
      }
    }
    this.syncProps(); this._hudT = (this._hudT || 0) - dt; if (this._hudT <= 0) { this._hudT = 0.25; this.hud(); }
  },
  cleanStep() {
    if (this.ours && typeof Hostiles !== 'undefined') { for (const h of this.ours) { const k = Hostiles.list.indexOf(h); if (k >= 0) { Hostiles.crowd.release(h.slot); Hostiles.list.splice(k, 1); } } this.ours = []; }
    if (this.props) for (const o of this.props) o.visible = false;
    if (this.mission) this.mission.sent = 0;
  },
  /* caisses et voiture suivie, visibles en 3D (géométrie partagée, aucune lumière ajoutée) */
  syncProps() {
    if (HEADLESS || typeof Game === 'undefined' || !Game.scene) return;
    const m = this.mission, o = COOP_BY_ID[m.id].objectives[m.step];
    if (!this.props) {
      this.props = []; const g = new THREE.BoxGeometry(0.9, 0.7, 0.9), mat = new THREE.MeshStandardMaterial({ color: 0xa8742f, emissive: 0xffa630, emissiveIntensity: 0.22, roughness: 0.75 });
      for (let k = 0; k < 8; k++) { const b = new THREE.Mesh(g, mat); b.visible = false; b.castShadow = true; Game.scene.add(b); this.props.push(b); }
    }
    const S = o.type === 'collect' ? (m.x.items[m.step] || []) : [], t = performance.now() / 1000;
    this.props.forEach((b, i) => { const c = S[i]; b.visible = !!c && !(m.got >> i & 1); if (b.visible) { b.position.set(c[0], World.heightAt(c[0], c[1]) + 0.55 + Math.sin(t * 2 + i) * 0.12, c[1]); b.rotation.y = t * 0.8 + i; } });
    if (o.type === 'chase') {
      const c = this.chasePos(m);
      if (!this.chaseCar || this.chaseKind !== o.mode) { if (this.chaseCar) Game.scene.remove(this.chaseCar.group); this.chaseCar = makeCarMesh(o.mode === 'escort' ? 'van' : 'sedan', o.mode === 'escort' ? 0x3d4a3f : 0x1d1f26); this.chaseKind = o.mode; if (typeof carMeshLOD === 'function') carMeshLOD(this.chaseCar, 0); Game.scene.add(this.chaseCar.group); }
      const gr = this.chaseCar.group; gr.visible = !!c; if (c) { gr.position.set(c.x, World.heightAt(c.x, c.z), c.z); gr.rotation.y = c.yaw; }
    } else if (this.chaseCar) this.chaseCar.group.visible = false;
  },
  drawItems(g, T, dpr, r) {
    const m = this.mission; if (!m) return; const o = COOP_BY_ID[m.id].objectives[m.step]; if (!o || o.type !== 'collect') return;
    (m.x.items[m.step] || []).forEach((c, i) => { if (m.got >> i & 1) return; const [a, b] = T(c[0], c[1]); g.fillStyle = '#c8913f'; g.strokeStyle = '#fff'; g.lineWidth = 1.5 * dpr; g.fillRect(a - r * dpr, b - r * dpr, 2 * r * dpr, 2 * r * dpr); g.strokeRect(a - r * dpr, b - r * dpr, 2 * r * dpr, 2 * r * dpr); });
  },
  stepText() {
    const m = this.mission; if (!m) return ''; const o = COOP_BY_ID[m.id].objectives[m.step]; if (!o) return '';
    let t = o.label;
    if (o.type === 'collect') t += ' — ' + this.popcount(m.got) + ' / ' + (m.x.items[m.step] || []).length;
    if (o.type === 'hold' || (o.type === 'chase' && o.mode === 'catch')) t += ' — ' + Math.floor(m.holdT) + ' / ' + o.secs + ' s';
    if (o.limit) { const r = Math.max(0, Math.ceil(o.limit - m.st)); t += ' — reste ' + Math.floor(r / 60) + ':' + String(r % 60).padStart(2, '0'); }
    return t;
  },
  hud() {
    if (HEADLESS || typeof document === 'undefined') return; const el = document.getElementById('coophud'); if (!el) return;
    const m = this.mission; if (!m) { el.hidden = true; return; }
    const M = COOP_BY_ID[m.id], h = '<b>' + esc(M.title) + '</b><span>' + esc(this.stepText()) + '</span>';
    el.hidden = false; if (el._h !== h) { el._h = h; el.innerHTML = h; }
  },
});
