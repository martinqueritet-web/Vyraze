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

const COOP_MISSIONS = [
  { id: 'convoi', title: 'Convoi de nuit', description: 'Retrouvez-vous, escortez la marchandise jusqu\'au dépôt, puis tenez la position.', difficulty: 2, minimumPlayers: 2, maximumPlayers: 4,
    objectives: [{ type: 'gather', target: 'leader', r: 25, label: 'Rejoindre le chef' }, { type: 'goto', target: 'industry|port|garage', r: 30, label: 'Aller au dépôt' }, { type: 'hold', target: 'same', r: 35, secs: 30, label: 'Tenir la position 30 s (tous sur place)' }],
    rewards: { money: 6000, xp: 400 }, cinematicSequence: 'coop_intro', completionConditions: 'all_objectives' },
  { id: 'casse', title: 'Le casse de la banque', description: 'Repérage devant la banque, attente du signal ensemble, puis fuite jusqu\'à la planque.', difficulty: 3, minimumPlayers: 2, maximumPlayers: 4,
    objectives: [{ type: 'goto', target: 'bank|club', r: 25, label: 'Aller devant la banque' }, { type: 'hold', target: 'same', r: 25, secs: 20, label: 'Attendre le signal ensemble (20 s)' }, { type: 'goto', target: 'far', r: 30, label: 'Fuir jusqu\'à la planque' }],
    rewards: { money: 12000, xp: 800 }, cinematicSequence: 'coop_intro', completionConditions: 'all_objectives' },
  { id: 'tournee', title: 'Tournée express', description: 'Trois points de livraison à atteindre le plus vite possible, à plusieurs.', difficulty: 1, minimumPlayers: 2, maximumPlayers: 4,
    objectives: [{ type: 'goto', target: 'near', r: 20, label: 'Livraison 1' }, { type: 'goto', target: 'near', r: 20, label: 'Livraison 2' }, { type: 'goto', target: 'near', r: 20, label: 'Livraison 3' }],
    rewards: { money: 4000, xp: 300 }, cinematicSequence: 'coop_intro', completionConditions: 'all_objectives' },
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
    if (e.k === 'pdone' && this.p && r.peer === this.p.leaderId) { this.reward(e.mid, e.ok); return true; }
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
      if (o.target === 'leader') q = { x: at.x, z: at.z };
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
    return { ok: true };
  },
  start(mid) {
    const M = COOP_BY_ID[mid]; if (!M) return { ok: false, why: 'Mission inconnue' };
    const c = this.canStart(M); if (!c.ok) return c;
    const at = Game.focusPos(), pts = this.pointsFor(M, at);
    const e = { k: 'pstart', mid, pts: pts.map(p => [Math.round(p.x), Math.round(p.z)]), ax: Math.round(at.x), az: Math.round(at.z), ayaw: +(Foot.yaw || 0).toFixed(2) };
    Online.ev(e); this.startLocal(e); return { ok: true };
  },
  startLocal(e) {
    const M = COOP_BY_ID[e.mid]; if (!M || !Array.isArray(e.pts)) return;
    this.mission = { id: e.mid, step: 0, pts: e.pts.map(p => ({ x: +p[0], z: +p[1] })), holdT: 0, t: 0 };
    if (this.p) { this.p.partyStatus = 'mission'; this.p.activeMission = { id: e.mid, step: 0 }; }
    Route.set(this.mission.pts[0].x, this.mission.pts[0].z);
    Cine.play(M.cinematicSequence, { x: +e.ax, z: +e.az, yaw: +e.ayaw || 0 }, { title: M.title, brief: M.description });
    this.ui();
  },
  /* le chef valide les objectifs à partir des positions de tous les membres */
  positions() { const out = []; for (const m of (this.p ? this.p.members : [])) { if (m === this.me()) { const P = Game.focusPos(); out.push({ x: P.x, z: P.z }); continue; } const r = Online.remotes.get(m); if (r && r.st) out.push({ x: +r.st[1], z: +r.st[3] }); } return out; },
  update(dt) {
    const m = this.mission; if (!m || !this.p) return;
    m.t += dt;
    if (this.p.activeMission && !this.isLeader() && this.p.activeMission.step !== m.step) { m.step = this.p.activeMission.step; const q = m.pts[m.step]; if (q) Route.set(q.x, q.z); }
    if (!this.isLeader()) return;
    const M = COOP_BY_ID[m.id], o = M.objectives[m.step], q = m.pts[m.step]; if (!o || !q) return;
    const P = this.positions(), dist = P.map(p => Math.hypot(p.x - q.x, p.z - q.z));
    let done = false;
    if (o.type === 'goto') done = dist.some(d => d < o.r);
    else if (o.type === 'gather') done = P.length >= M.minimumPlayers && dist.every(d => d < o.r);
    else if (o.type === 'hold') { if (dist.every(d => d < o.r)) m.holdT += dt; else m.holdT = Math.max(0, m.holdT - dt * 2); done = m.holdT >= o.secs; }
    if (done) this.advance();
  },
  advance() {
    const m = this.mission, M = COOP_BY_ID[m.id]; m.step++; m.holdT = 0;
    if (m.step >= M.objectives.length) { Online.ev({ k: 'pdone', mid: m.id, ok: 1 }); this.reward(m.id, 1); return; }
    this.p.activeMission = { id: m.id, step: m.step }; const q = m.pts[m.step]; Route.set(q.x, q.z);
    Online.sys('Objectif atteint : ' + M.objectives[m.step - 1].label); this.publish();
  },
  reward(mid, ok) {
    const M = COOP_BY_ID[mid], m = this.mission; if (!M || !m || m.id !== mid) return;
    const P = Game.focusPos(), last = m.pts[m.pts.length - 1];
    this.mission = null; if (this.p) { this.p.partyStatus = 'idle'; this.p.activeMission = null; }
    Route.clear && Route.clear();
    if (!ok) { UIHooks.toast('Mission annulée'); this.ui(); return; }
    const s = Career.s, cd = s.coopDone || (s.coopDone = {}); cd[mid] = (cd[mid] || 0) + 1;
    Career.earn(M.rewards.money, M.rewards.xp, 'Mission en groupe : ' + M.title); Career.save();
    Cine.play('coop_outro', { x: P.x, z: P.z, yaw: Foot.yaw || 0 }, { reward: '+' + fmtEur(M.rewards.money) + ' et ' + M.rewards.xp + ' XP chacun.' });
    this.publish();
  },
  abort() { if (!this.mission) return; if (this.isLeader()) Online.ev({ k: 'pdone', mid: this.mission.id, ok: 0 }); this.reward(this.mission.id, 0); },
  /* ---------- carte ---------- */
  target() { const m = this.mission; return m && m.pts[m.step] ? { x: m.pts[m.step].x, z: m.pts[m.step].z, label: COOP_BY_ID[m.id].objectives[m.step].label } : null; },
  drawMini(g, T, dpr) { const q = this.target(); if (!q) return; const [a, b] = T(q.x, q.z); g.fillStyle = '#8a3ffc'; g.strokeStyle = '#fff'; g.lineWidth = 2 * dpr; g.beginPath(); g.arc(a, b, 7 * dpr, 0, 7); g.fill(); g.stroke(); },
  drawBig(g, sx, sy, dpr) { const q = this.target(); if (!q) return; const a = sx(q.x), b = sy(q.z); g.fillStyle = '#8a3ffc'; g.strokeStyle = '#fff'; g.lineWidth = 2.5 * dpr; g.beginPath(); g.arc(a, b, 10 * dpr, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#111'; g.font = `700 ${12 * dpr}px Inter, sans-serif`; g.textAlign = 'center'; g.fillText(q.label, a, b - 15 * dpr); },
  /* ---------- interface (onglet En ligne) ---------- */
  html() {
    if (!Online.on) return '';
    const m = this.mission, M = m && COOP_BY_ID[m.id];
    let h = '<div class="pt-box"><h3>Groupe</h3>';
    h += this.invites.map((v, i) => `<div class="pt-inv"><span>${esc(v.name)} t'invite dans son groupe</span><button type="button" data-pt="acc" data-i="${i}">Accepter</button><button type="button" data-pt="ref" data-i="${i}" class="ghost">Refuser</button></div>`).join('');
    if (this.p) {
      h += '<div class="pt-mem">' + this.p.members.map(mm => `<div><b>${esc(this.nameOf(mm))}</b>${mm === this.p.leaderId ? ' <em>chef</em>' : ''}${this.isLeader() && mm !== this.me() ? ` <button type="button" data-pt="lead" data-p="${mm}" class="ghost">Nommer chef</button><button type="button" data-pt="kick" data-p="${mm}" class="ghost">Retirer</button>` : ''}</div>`).join('') + '</div>';
      if (M) h += `<p class="pt-ms"><b>${esc(M.title)}</b> — étape ${m.step + 1} / ${M.objectives.length} : ${esc(M.objectives[m.step] ? M.objectives[m.step].label : '')}${M.objectives[m.step] && M.objectives[m.step].type === 'hold' ? ' (' + Math.round(m.holdT) + ' / ' + M.objectives[m.step].secs + ' s)' : ''}</p>${this.isLeader() ? '<button type="button" data-pt="abort" class="ghost">Annuler la mission</button>' : ''}`;
      else if (this.isLeader()) h += '<h4>Missions en groupe</h4>' + COOP_MISSIONS.map(x => `<div class="pt-mis"><div><b>${esc(x.title)}</b><span>${esc(x.description)} · ${x.minimumPlayers} à ${x.maximumPlayers} joueurs · difficulté ${'★'.repeat(x.difficulty)} · ${fmtEur(x.rewards.money)} et ${x.rewards.xp} XP chacun${(Career.s.coopDone || {})[x.id] ? ' · réussie ' + Career.s.coopDone[x.id] + ' fois' : ''}</span></div><button type="button" data-pt="go" data-m="${x.id}">Lancer</button></div>`).join('');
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
