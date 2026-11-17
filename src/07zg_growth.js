/* =====================================================================
   Module 07zg (v64) : faire venir et garder les joueurs
   1) Intro : au premier lancement d'une nouvelle carrière, une course-poursuite jouable (60 s environ) :
      tu démarres au volant, la police aux trousses ; une fois semée, premier objectif au GPS.
   2) Défis du jour : 3 petits objectifs tirés au sort chaque jour (les mêmes pour tout le monde),
      récompense à chacun, série de jours d'affilée (au moins un défi réussi par jour) avec bonus croissant.
   3) Records et classements en ligne (comptes Supabase) : temps du circuit Vyraze, plus grosse fortune,
      plus longue poursuite, plus longue série de défis ; classement mondial et entre amis.
   4) Circuit Vyraze : contre-la-montre fixe près du centre-ville (même tracé pour tous).
   5) Événement de la semaine (un par semaine, en rotation) : orage, course de nuit, chasse à la prime, double XP.
   6) Invitations : lien « Rejoins ma partie », bonus pour l'invité (une fois) et pour l'hôte (3 par jour).
   Toutes les données de carrière vivent dans Career.s.growth (ajoutées par la migration 5, jamais supprimées).
   ===================================================================== */
function fmtLap(t) { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1).replace('.', ','); }
function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dayNum(d) { d = d || new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000); }

/* ---------- migration des sauvegardes : on ajoute le bloc « growth » ---------- */
SaveSchema.migrations.push({ v: 5, name: 'défis du jour, records, intro, invitations', up(s) {
  if (!s.growth || typeof s.growth !== 'object') s.growth = {};
  const g = s.growth;
  // les carrières déjà commencées ne rejouent pas l'intro
  if (g.introDone === undefined) g.introDone = !!(s.profile && s.profile.legacy) || (s.xp || 0) > 0 || (s.stats && s.stats.done > 0) || (s.play || 0) > 120;
} });

const Growth = {
  st() {
    const s = Career.s; if (!s) return null;
    const g = s.growth || (s.growth = {});
    if (g.introDone === undefined) g.introDone = false;
    if (!g.daily || typeof g.daily !== 'object') g.daily = { day: '', list: [], streak: 0, last: -1, best: 0, full: false, km: 0, seen: [] };
    if (!g.rec || typeof g.rec !== 'object') g.rec = { circuit: 0, fortune: 0, poursuite: 0, serie: 0 };
    if (!g.sent || typeof g.sent !== 'object') g.sent = {};
    if (!g.inv || typeof g.inv !== 'object') g.inv = { bonus: false, day: '', n: 0 };
    return g;
  },
  t: 0,
  update(dt, G) {
    if (!G.started || !Career.s) return;
    this.t += dt;
    Events.update(dt, G); Daily.update(dt, G); Records.update(dt, G); Intro.update(dt, G); Invite.update(dt, G);
  },
};

/* =================== événement de la semaine =================== */
const WEEK_EVENTS = [
  { id: 'orage', name: 'Semaine de l\'orage', short: 'Orage', desc: 'Pluie forte et éclairs plus souvent. Sous la pluie, tous tes gains sont multipliés par 1,5.' },
  { id: 'nuit', name: 'Course de nuit', short: 'Nuit', desc: 'La ville démarre de nuit. La nuit, courses de rue et circuit Vyraze rapportent le double.' },
  { id: 'prime', name: 'Chasse à la prime', short: 'Prime', desc: 'Police renforcée (une voiture de plus à chaque niveau). Chaque police semée rapporte une prime : 600 € par étoile.' },
  { id: 'xp', name: 'Double XP', short: '×2 XP', desc: 'Toute l\'expérience gagnée est doublée.' },
];
const Events = {
  forced: null,
  week(d) { return Math.floor((dayNum(d) + 3) / 7); },   // semaines du lundi au dimanche
  cur(d) { if (this.forced) return WEEK_EVENTS.find(e => e.id === this.forced) || null; return WEEK_EVENTS[((this.week(d) % WEEK_EVENTS.length) + WEEK_EVENTS.length) % WEEK_EVENTS.length]; },
  is(id) { const e = this.cur(); return !!e && e.id === id; },
  daysLeft(d) { d = d || new Date(); return 7 - ((dayNum(d) + 3) % 7); },
  night() { const t = Game.tod; return t >= 20 || t < 6; },
  /* multiplicateurs appliqués à chaque gain */
  mult(money, xp, why) {
    let m = 1, x = 1, tag = '';
    if (this.is('xp')) x = 2;
    if (money > 0 && this.is('orage') && Game.weather && Game.weather.state === 'pluie') { m = 1.5; tag = ' (orage ×1,5)'; }
    if (money > 0 && this.is('nuit') && this.night() && /^(Course de rue|Contre-la-montre)/.test(why || '')) { m = 2; tag = ' (nuit ×2)'; }
    return { m, x, tag };
  },
  _base: null,
  apply() {
    if (typeof POLICE_UNITS === 'undefined') return;
    if (!this._base) this._base = POLICE_UNITS.slice();
    const add = this.is('prime') ? 1 : 0;
    for (let i = 0; i < this._base.length; i++) POLICE_UNITS[i] = this._base[i] + (i > 0 ? add : 0);
    this._applied = this.cur() && this.cur().id;
  },
  onStart(G) {
    this.apply();
    const e = this.cur(); if (!e) return;
    if (e.id === 'nuit' && !(G.tod >= 20 || G.tod < 5)) G.tod = 21.5;
    if (e.id === 'orage' && G.weather.state !== 'pluie') { G.weather.state = 'pluie'; G.applyWeather(); G.weather.timer = 240; }
    setTimeout(() => UIHooks.toast('Événement de la semaine : ' + e.name), 2600);
  },
  /* orage : la pluie revient plus souvent ; éclairs et tonnerre sous la pluie */
  flashT: 8, flash: 0,
  update(dt, G) {
    if ((this.cur() && this.cur().id) !== this._applied) this.apply();
    if (!this.is('orage')) return;
    const W = G.weather;
    if (W.state !== 'pluie' || G.mode === 'interior') return;
    this.flashT -= dt;
    if (this.flashT <= 0) { this.flashT = 7 + Math.random() * 16; this.strike(); }
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 3.2); this.paint(); }
  },
  strike() {
    this.flash = 1; this.paint();
    const far = 0.6 + Math.random() * 2.2;
    if (typeof Sfx !== 'undefined' && Sfx.on && Sfx.noiseBuf) try {
      const C = Sfx.ctx, t0 = C.currentTime + far, s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain();
      s.buffer = Sfx.noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 160 / Math.max(0.8, far * 0.6);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.9 / far, t0 + 0.08); g.gain.exponentialRampToValueAtTime(0.25 / far, t0 + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.6);
      s.connect(f); f.connect(g); g.connect(Sfx.ambG || Sfx.master); s.start(t0); s.stop(t0 + 3.8);
    } catch (e) { }
  },
  paint() {
    if (HEADLESS || typeof document === 'undefined') return;
    const el = document.getElementById('flash'); if (!el) return;
    const k = this.flash, flick = k > 0.7 ? (Math.random() < 0.5 ? 1 : 0.35) : 1;
    el.style.opacity = (Math.max(0, k) * 0.55 * flick).toFixed(3);
  },
  /* chasse à la prime : police semée = prime */
  onEscape(stars) {
    if (!this.is('prime') || stars <= 0) return;
    Career.earn(600 * stars, 40 * stars, 'Prime : police semée (' + stars + ' étoile' + (stars > 1 ? 's' : '') + ')');
  },
  html() {
    const e = this.cur(); if (!e) return '';
    const n = this.daysLeft();
    return '<div class="gw-ev"><span>Événement de la semaine</span><b>' + esc(e.name) + '</b><p>' + esc(e.desc) + '</p><small>Encore ' + n + ' jour' + (n > 1 ? 's' : '') + '. Chaque semaine, un nouvel événement : orage, course de nuit, chasse à la prime, double XP.</small></div>';
  },
};

/* =================== défis du jour =================== */
const DAILY_DEFS = {
  km: { n: [3, 6, 10], txt: (n) => 'Rouler ' + n + ' km en voiture', fmt: (p) => p.toFixed(1).replace('.', ',') + ' km' },
  missions: { n: [1, 2, 3], txt: (n) => 'Réussir ' + n + ' mission' + (n > 1 ? 's' : '') },
  evade: { n: [1, 1, 2], txt: (n) => n > 1 ? 'Semer la police ' + n + ' fois' : 'Semer la police' },
  earn: { n: [1500, 3500, 7000], txt: (n) => 'Gagner ' + fmtEur(n), fmt: (p) => fmtEur(p) },
  speed: { n: [150, 190, 230], txt: (n) => 'Atteindre ' + n + ' km/h', fmt: (p) => Math.round(p) + ' km/h' },
  trial: { n: [1, 1, 1], txt: () => 'Finir le circuit Vyraze (contre-la-montre)' },
  chase: { n: [40, 60, 90], txt: (n) => 'Tenir ' + n + ' s d\'affilée face à la police', fmt: (p) => Math.floor(p) + ' s' },
  districts: { n: [2, 3, 4], txt: (n) => 'Traverser ' + n + ' quartiers différents' },
  gold: { n: [1, 1, 1], txt: () => 'Décrocher une médaille d\'or en mission' },
};
const Daily = {
  forcedDay: null,
  today() { return this.forcedDay || dayKey(); },
  tier() { const L = Career.level || 1; return L >= 8 ? 2 : L >= 4 ? 1 : 0; },
  /* les mêmes défis pour tout le monde ce jour-là (graine = la date) ; difficulté selon ton niveau */
  pick(day, tier) {
    const R = rng(Math.floor(strHash('vyraze-' + day) * 4294967295));
    const ids = Object.keys(DAILY_DEFS), out = [];
    while (out.length < 3) { const id = ids[Math.floor(R() * ids.length)]; if (!out.some(o => o.id === id)) out.push({ id, n: DAILY_DEFS[id].n[tier], p: 0, done: false }); }
    return out;
  },
  dayIndex(day) { const [y, m, d] = day.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 86400000); },
  roll() {
    const g = Growth.st(); if (!g) return null; const D = g.daily, day = this.today();
    if (D.day !== day) {
      D.day = day; D.list = this.pick(day, this.tier()); D.full = false; D.km = 0; D.seen = []; D.chaseT = 0;
      if (D.last >= 0 && this.dayIndex(day) - D.last > 1) D.streak = 0;   // un jour sans défi réussi : la série repart de zéro
      Career.touch();
    }
    return D;
  },
  reward() { const g = Growth.st(), k = 1 + Math.min(10, g.daily.streak) * 0.1; return { money: Math.round((350 + 60 * (Career.level || 1)) * k / 10) * 10, xp: Math.round(120 * k) }; },
  prog(id, v, mode) {
    const D = this.roll(); if (!D) return;
    for (const c of D.list) {
      if (c.id !== id || c.done) continue;
      c.p = mode === 'max' ? Math.max(c.p, v) : mode === 'set' ? v : c.p + v;
      if (c.p >= c.n) this.complete(c);
      else Career.touch();
    }
  },
  complete(c) {
    const g = Growth.st(), D = g.daily; c.done = true; c.p = c.n;
    const today = this.dayIndex(D.day);
    if (D.last !== today) { D.streak = (D.last === today - 1 ? D.streak : 0) + 1; D.last = today; D.best = Math.max(D.best || 0, D.streak); Records.set('serie', D.best); }
    const r = this.reward();
    Career.earn(r.money, r.xp, 'Défi du jour : ' + DAILY_DEFS[c.id].txt(c.n));
    let msg = 'Défi réussi ! 🔥 ' + D.streak + ' jour' + (D.streak > 1 ? 's' : '') + ' d\'affilée';
    if (!D.full && D.list.every(x => x.done)) { D.full = true; const b = 1000 + 100 * Math.min(10, D.streak); Career.earn(b, 200, 'Les 3 défis du jour'); msg = 'Les 3 défis du jour sont réussis : +' + fmtEur(b); }
    UIHooks.toast(msg); if (typeof Sfx !== 'undefined' && Sfx.on) Sfx.chime(2);
    Career.touch(); this.chip(true);
  },
  t: 0, chaseOn: false,
  update(dt, G) {
    const D = this.roll(); if (!D) return;
    // distance et vitesse au volant
    if (G.mode === 'car' && G.player) {
      const sp = G.player.speed || 0; D.km = (D.km || 0) + sp * dt / 1000;
      this._kmAcc = (this._kmAcc || 0) + sp * dt / 1000;
      if (this._kmAcc > 0.05) { this.prog('km', D.km, 'set'); this._kmAcc = 0; }
      if (sp * 3.6 > (this._vmax || 0) + 2) { this._vmax = sp * 3.6; this.prog('speed', this._vmax, 'max'); }
    }
    // poursuite tenue d'affilée
    if (typeof Wanted !== 'undefined' && Wanted.stars > 0) { D.chaseT = (D.chaseT || 0) + dt; if (((D.chaseT * 4) | 0) !== (((D.chaseT - dt) * 4) | 0)) this.prog('chase', D.chaseT, 'max'); }
    else D.chaseT = 0;
    // quartiers traversés
    if (typeof Districts !== 'undefined' && Districts.cur && !D.seen.includes(Districts.cur)) { D.seen.push(Districts.cur); if (D.seen.length > 1) this.prog('districts', D.seen.length - 1, 'set'); }
    this.t -= dt; if (this.t <= 0) { this.t = 1; this.chip(); }
  },
  html() {
    const D = this.roll(); if (!D) return '';
    const r = this.reward(), done = D.list.filter(c => c.done).length;
    const rows = D.list.map(c => { const def = DAILY_DEFS[c.id], pct = Math.min(100, c.p / c.n * 100);
      return '<div class="gw-ch' + (c.done ? ' ok' : '') + '"><div><b>' + esc(def.txt(c.n)) + '</b><small>' + (c.done ? 'Réussi' : def.fmt ? def.fmt(c.p) + ' / ' + def.fmt(c.n) : Math.floor(c.p) + ' / ' + c.n) + '</small></div><div class="gw-bar"><i style="width:' + pct.toFixed(0) + '%"></i></div></div>'; }).join('');
    return '<div class="gw-head"><div class="gw-fire">🔥 <b>' + D.streak + '</b><span>jour' + (D.streak > 1 ? 's' : '') + ' d\'affilée</span></div><div class="gw-sum">' + done + ' / 3 défis aujourd\'hui · record ' + (D.best || 0) + ' jour' + ((D.best || 0) > 1 ? 's' : '') + '</div></div>'
      + rows + '<p class="gw-help">Chaque défi : ' + fmtEur(r.money) + ' et ' + r.xp + ' XP (+10 % par jour de série, jusqu\'à +100 %). Les 3 réussis : gros bonus. Réussis au moins un défi par jour pour garder ta série. Nouveaux défis à minuit.</p>';
  },
  chip(pop) {
    if (HEADLESS || typeof document === 'undefined') return;
    const el = document.getElementById('gwchip'); if (!el) return;
    const D = Growth.st().daily, done = D.list.filter(c => c.done).length;
    const txt = '🔥 ' + D.streak + ' · Défis ' + done + '/3';
    if (el._v !== txt) { el._v = txt; el.textContent = txt; }
    el.classList.toggle('all', done === 3);
    if (pop) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  },
};

/* =================== records et classements =================== */
const BOARDS = {
  circuit: { name: 'Circuit Vyraze', sub: 'meilleur temps', asc: true, fmt: (v) => fmtLap(v) },
  fortune: { name: 'Plus grosse fortune', sub: 'argent', fmt: (v) => fmtEur(v) },
  poursuite: { name: 'Plus longue poursuite', sub: 'face à la police', fmt: (v) => fmtClock(v) },
  serie: { name: 'Série de défis', sub: 'jours d\'affilée', fmt: (v) => Math.round(v) + ' j' },
};
const Records = {
  board: 'circuit', scope: 'all', cache: {}, busy: false, err: '',
  better(b, v, old) { return !old ? v > 0 : BOARDS[b].asc ? v < old : v > old; },
  /* enregistre un record local ; envoyé au classement si un compte est connecté */
  set(b, v) {
    const g = Growth.st(); if (!g || !(v > 0)) return false;
    if (!this.better(b, v, g.rec[b])) return false;
    g.rec[b] = b === 'circuit' ? Math.round(v * 10) / 10 : Math.round(v); Career.touch();
    this.queue(b); return true;
  },
  pend: {}, sendT: 0, chaseT: 0,
  queue(b) { this.pend[b] = true; },
  online() { return typeof MailSave !== 'undefined' && MailSave.state === 'on' && MailSave.sess && MailSave.ready(); },
  async flush() {
    if (!this.online() || this.busy) return;
    const g = Growth.st(); const list = Object.keys(this.pend); if (!list.length) return;
    this.busy = true;
    try {
      await MailSave.token();
      for (const b of list) {
        const v = g.rec[b]; if (!(v > 0)) { delete this.pend[b]; continue; }
        await MailSave.call('/rest/v1/rpc/submit_score', { method: 'POST', auth: true, body: { b, v } });
        delete this.pend[b]; g.sent[b] = v; delete this.cache[b + ':all']; delete this.cache[b + ':friends'];
      }
    } catch (e) { /* réessai plus tard (réseau, table pas encore créée) */ }
    this.busy = false;
  },
  /* à la connexion : tous les records locaux partent au classement */
  syncAll() { const g = Growth.st(); if (!g) return; for (const b in BOARDS) if (g.rec[b] > 0 && g.sent[b] !== g.rec[b]) this.queue(b); this.flush(); },
  update(dt, G) {
    const g = Growth.st();
    // fortune : l'argent du moment (record si plus haut)
    this.fT = (this.fT || 0) - dt;
    if (this.fT <= 0) { this.fT = 20; if (Career.s.money > (g.rec.fortune || 0) * 1.02 + 100) this.set('fortune', Career.s.money); }
    // poursuite : durée tant que la police te recherche
    if (typeof Wanted !== 'undefined' && Wanted.stars > 0) this.chaseT += dt;
    else if (this.chaseT > 0) { if (this.chaseT >= 10 && this.set('poursuite', this.chaseT) && this.chaseT >= 30) UIHooks.toast('Record de poursuite : ' + fmtClock(this.chaseT)); this.chaseT = 0; }
    this.sendT -= dt; if (this.sendT <= 0) { this.sendT = 15; if (Object.keys(this.pend).length) this.flush(); }
  },
  async fetch(b, scope) {
    const key = b + ':' + scope, c = this.cache[key];
    if (c && Date.now() - c.t < 60000) return c.rows;
    if (!(typeof MailSave !== 'undefined' && MailSave.ready())) throw { code: 'noconfig' };
    let rows;
    if (scope === 'friends') { if (!this.online()) throw { code: 'nosession' }; await MailSave.token(); rows = await MailSave.call('/rest/v1/rpc/friend_scores', { method: 'POST', auth: true, body: { b } }); }
    else { const auth = this.online(); if (auth) await MailSave.token(); rows = await MailSave.call('/rest/v1/rpc/top_scores', { method: 'POST', auth, body: { b, n: 50 } }); }
    rows = Array.isArray(rows) ? rows : [];
    this.cache[key] = { t: Date.now(), rows }; return rows;
  },
  async show(b, scope) {
    if (b) this.board = b; if (scope) this.scope = scope;
    this.render('<p class="gw-help">Chargement du classement…</p>');
    try { const rows = await this.fetch(this.board, this.scope); this.rows = rows; this.err = ''; }
    catch (e) { this.rows = null; this.err = e && e.code === 'noconfig' ? 'Les classements en ligne ne sont pas disponibles dans cette version du jeu.' : e && e.code === 'nosession' ? 'Connecte-toi à ton compte (Carrières → Mon compte) pour voir tes amis.' : e && e.code === 'network' ? 'Pas de connexion internet.' : 'Classement indisponible pour l\'instant.'; }
    this.render();
  },
  render(loading) {
    if (HEADLESS || typeof document === 'undefined') return;
    const el = document.getElementById('set-ranks'); if (!el) return;
    const g = Growth.st(), B = BOARDS[this.board];
    const tabs = Object.keys(BOARDS).map(k => '<button type="button" data-rb="' + k + '" class="' + (k === this.board ? 'sel' : '') + '">' + BOARDS[k].name + '</button>').join('');
    const sc = '<div class="seg gw-scope"><button type="button" data-rs="all" class="' + (this.scope === 'all' ? 'sel' : '') + '">Monde</button><button type="button" data-rs="friends" class="' + (this.scope === 'friends' ? 'sel' : '') + '">Amis</button></div>';
    const mine = g.rec[this.board] > 0 ? B.fmt(g.rec[this.board]) : '—';
    let body = loading || '';
    if (!loading) {
      if (this.err) body = '<p class="gw-help">' + esc(this.err) + '</p>';
      else if (!this.rows || !this.rows.length) body = '<p class="gw-help">Personne n\'est encore classé ici. Sois le premier !</p>';
      else body = '<ol class="gw-rank">' + this.rows.map(r => '<li class="' + (r.is_me ? 'me' : '') + '"><i>' + r.rank + '</i><b>' + esc(r.pseudo) + (r.is_me ? ' (toi)' : '') + '</b><span>' + B.fmt(+r.value) + '</span></li>').join('') + '</ol>';
    }
    const acct = this.online() ? '' : '<p class="gw-note">Pour apparaître dans les classements, crée un compte : Carrières → Mon compte. Tes records déjà faits seront envoyés.</p>';
    el.innerHTML = '<div class="gw-tabs">' + tabs + '</div>' + sc + '<div class="gw-mine">Ton record : <b>' + mine + '</b> <small>' + B.sub + '</small></div>' + acct + body
      + (this.board === 'circuit' ? '<p class="gw-help">Le circuit Vyraze part près du centre-ville (lettre V sur la carte, cercle cyan). Le même tracé pour tout le monde.</p>' : '');
    el.querySelectorAll('[data-rb]').forEach(b => b.onclick = () => this.show(b.dataset.rb));
    el.querySelectorAll('[data-rs]').forEach(b => b.onclick = () => this.show(null, b.dataset.rs));
  },
};

/* =================== circuit Vyraze (contre-la-montre) =================== */
MTYPE.trial = { name: 'Contre-la-montre', col: 0x19d3e6, css: '#19d3e6', letter: 'V', need: 1 };
Object.assign(Missions, {
  trialSite: null, _trialTry: 0,
  findTrial() {
    if (this.trialSite || this._trialTry > 6 || typeof Route === 'undefined') return this.trialSite;
    const offs = [[260, 260], [-260, 260], [260, -260], [520, 0], [0, 520], [-520, 0], [0, -520]];
    const [ox, oz] = offs[this._trialTry++];
    const c = this.curbAt(START.x + ox, START.z + oz, rng(6401 + this._trialTry)); if (!c) return null;
    const y = c.yaw, n0 = c.node, back = [n0[0] - Math.round(Math.sin(y)), n0[1] - Math.round(Math.cos(y))];
    this.trialSite = { type: 'trial', id: 'trial', name: 'Circuit Vyraze', x: c.x, z: c.z, yaw: y, node0: n0, back, I: 'T', J: 'T' };
    return this.trialSite;
  },
  /* même tracé pour tout le monde : graine fixe */
  trialRoute() {
    const s = this.findTrial(); if (!s) return null;
    if (this._trialRoute) return this._trialRoute;
    const R = rng(90210);
    let nodes = [s.node0], cur = s.node0, x = cur[0] * B, z = cur[1] * B, yaw = s.yaw;
    for (let leg = 0, tries = 0; leg < 3 && tries < 12; tries++) {
      const d = this.pickDest(x, z, 480, 760, R, yaw); if (!d) continue;
      const ns = Route.search(cur, Route.nearestNode(d.c.x, d.c.z)); if (!ns || ns.length < 3) continue;
      const back = nodes.length > 1 ? nodes[nodes.length - 2] : s.back;
      if (ns[1][0] === back[0] && ns[1][1] === back[1]) continue;
      const seen = new Set(nodes.map(n => n[0] + ',' + n[1])); if (ns.slice(1).some(n => seen.has(n[0] + ',' + n[1]))) continue;
      leg++; nodes = nodes.concat(ns.slice(1)); cur = nodes[nodes.length - 1]; x = cur[0] * B; z = cur[1] * B;
      const a = nodes[nodes.length - 2]; yaw = Math.atan2(cur[0] - a[0], cur[1] - a[1]);
    }
    if (nodes.length < 4) return null;
    const pts = [{ x: s.x, z: s.z }, ...nodes.map(n => ({ x: n[0] * B, z: n[1] * B }))];
    const a = pts[pts.length - 2], b = pts[pts.length - 1]; pts[pts.length - 1] = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    const cps = []; let acc = 0;
    for (let k = 1; k < pts.length - 1; k++) {
      const p0 = pts[k - 1], p1 = pts[k], p2 = pts[k + 1]; acc += Math.hypot(p1.x - p0.x, p1.z - p0.z);
      const turn = Math.abs((p1.x - p0.x) * (p2.z - p1.z) - (p1.z - p0.z) * (p2.x - p1.x)) > 1;
      if ((turn || acc > 250) && Math.hypot(p1.x - s.x, p1.z - s.z) > 50) { cps.push({ x: p1.x, z: p1.z }); acc = 0; }
    }
    cps.push(pts[pts.length - 1]);
    return (this._trialRoute = { pts, cps, len: this.pathLen(pts) });
  },
  startTrial(G, m) {
    const s = m.site, v = G.player, T = this.trialRoute();
    if (!T) { this.abort(G, 'Circuit indisponible ici'); return; }
    m.pts = T.pts; m.cps = T.cps; m.ci = 0; m.len = T.len;
    const f = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) };
    v.setPose(s.x - f.x * 4, s.z - f.z * 4, s.yaw); v.health = Math.max(v.health, 60);
    if (v.vel) v.vel.set(0, 0, 0);
    m.stage = 'count'; m.count = 3.6; this.hold = true; m.obj = 'Prépare-toi…'; m.timer = 'up';
    m.par = T.len / 24;   // ≈ 86 km/h de moyenne
    this.gps(T.cps[0]);
  },
  updateTrial(G, m, dt) {
    const v = G.player;
    if (m.stage === 'count') {
      m.marks = [{ x: m.cps[0].x, z: m.cps[0].z, col: 0x19d3e6, h: 34, r: 1.9 }];
      const c0 = Math.ceil(m.count); m.count -= dt; const c1 = Math.ceil(m.count);
      if (c1 !== c0 && c1 > 0) { this.countShow(String(c1)); Sfx.chime(4); }
      if (m.count <= 0) { m.stage = 'run'; m.t = 0; this.hold = false; this.countShow('Partez !'); Sfx.chime(5); }
      return;
    }
    const cp = m.cps[m.ci];
    if (G.mode === 'car' && Math.hypot(v.pos.x - cp.x, v.pos.z - cp.z) < 15) {
      m.ci++; Sfx.chime(0);
      if (m.ci >= m.cps.length) { this.finishTrial(G, m); return; }
      this.gps(m.cps[m.ci]);
    }
    const best = Growth.st().rec.circuit;
    m.obj = 'Point ' + Math.min(m.ci + 1, m.cps.length) + '/' + m.cps.length + (best ? '  ·  record ' + fmtLap(best) : '');
    m.marks = [{ x: cp.x, z: cp.z, col: m.ci === m.cps.length - 1 ? 0xffffff : 0x19d3e6, h: 34, r: 1.9 }];
    if (m.cps[m.ci + 1]) m.marks.push({ x: m.cps[m.ci + 1].x, z: m.cps[m.ci + 1].z, col: 0x19d3e6, h: 8, r: 1.2 });
    if (m.t > 600) this.fail(G, 'Temps dépassé (10 min)');
  },
  finishTrial(G, m) {
    const t = m.t, prev = Growth.st().rec.circuit, rec = Records.set('circuit', t);
    const medal = t < m.par * 0.86 ? 3 : t < m.par ? 2 : 1;
    Daily.prog('trial', 1);
    this.success(G, medal, 300 + m.len * 0.2, 'Temps : ' + fmtLap(t) + (rec ? (prev ? ' — nouveau record (avant ' + fmtLap(prev) + ')' : ' — premier record') : ' — record : ' + fmtLap(prev)), 150);
    if (rec) setTimeout(() => UIHooks.toast(Records.online() ? 'Record envoyé au classement' : 'Crée un compte pour être classé'), 2600);
  },
});

/* =================== intro jouable =================== */
const Intro = {
  on: false, t: 0, stage: '', goal: null,
  wanted() { const g = Growth.st(); return g && !g.introDone; },
  start(G) {
    G = G || Game;
    if (!this.wanted() || this.on || G.mode === 'interior' || (typeof Online !== 'undefined' && (Online.on || Online.pendingCode))) return false;
    if (G.mode !== 'car') G.enterCar(true);
    const v = G.player, f = { x: Math.sin(v.yaw), z: Math.cos(v.yaw) };
    if (v.vel) { v.vel.set(f.x * 12, 0, f.z * 12); v.vLong = 12; v.speed = 12; }
    Wanted._pp = { x: v.pos.x, z: v.pos.z }; Wanted.raise(2); Wanted.lastSeen = { x: v.pos.x, z: v.pos.z, vx: 0, vz: 0 }; Wanted.lostT = -14;
    if (typeof Police !== 'undefined' && typeof PoliceUnit !== 'undefined' && Police.scene) {
      let n = 0; for (const d of [17, 30, 44]) { if (n >= 2) break; let x = v.pos.x - f.x * d, z = v.pos.z - f.z * d; if (!World.roadAt(x, z)) { const sn = Traffic.snapRoad(x, z); if (!sn) continue; const q = sn.axis === 0 ? { x: sn.line * B, z: sn.s } : { x: sn.s, z: sn.line * B }; if (Math.hypot(q.x - x, q.z - z) > 14) continue; x = q.x; z = q.z; } n++; const u = Police.add(new PoliceUnit(x, z, v.yaw)); u.role = 'chase'; if (u.veh.vel) { u.veh.vel.set(f.x * 13, 0, f.z * 13); u.veh.vLong = 13; u.veh.speed = 13; } }
    }
    this.on = true; this.t = 0; this.stage = 'run';
    if (typeof Missions !== 'undefined') Missions.card('<div class="mr-k" style="color:#ff4d5a">Bienvenue à Vyraze</div><h3>La police te colle au train !</h3><p>Fonce, prends des virages, coupe par les petites rues et sors de leur champ de vision pour les semer.</p>', 5200);
    this.hud();
    return true;
  },
  update(dt, G) {
    if (!this.on) return;
    this.t += dt;
    if (this.stage === 'run') {
      if (Wanted.stars === 0 && this.t > 3) this.escaped(G, true);
      else if (this.t > 80) { Wanted.clear('La police a perdu ta trace'); this.escaped(G, false); }
    } else if (this.stage === 'goal') {
      const P = G.focusPos();
      if (!this.goal || this.t > 240 || (Missions.active) || Math.hypot(this.goal.x - P.x, this.goal.z - P.z) < 12) this.finish();
    }
    this.hudT = (this.hudT || 0) - dt; if (this.hudT <= 0) { this.hudT = 0.2; this.hud(); }
  },
  escaped(G, won) {
    Career.earn(won ? 1000 : 500, 150, won ? 'Police semée : bienvenue en ville' : 'Bienvenue en ville');
    // premier objectif : la mission débloquée la plus proche, au GPS
    const P = G.focusPos(); let best = null, bd = 1e9;
    Missions.forSites(P.x - 1200, P.z - 1200, P.x + 1200, P.z + 1200, s => { if (!Missions.unlocked(s) || s.type === 'trial') return; const d = Math.hypot(s.x - P.x, s.z - P.z) * (s.type === 'delivery' || s.type === 'taxi' ? 0.6 : 1); if (d < bd) { bd = d; best = s; } });
    this.stage = 'goal'; this.t = 0; this.goal = best;
    if (best) { Missions.gps(best); Missions.suggest = best; }
    Missions.card('<div class="mr-k" style="color:#2fd27a">' + (won ? 'Bien joué !' : 'Ouf !') + '</div><h3>' + (won ? 'Tu as semé la police' : 'La police a lâché l\'affaire') + '</h3><p>' + (best ? 'Premier objectif : ta première mission (« ' + esc(best.name) + ' »), suis le GPS. ' : '') + 'Ensuite, la ville est à toi : défis du jour, circuit Vyraze, classements (menu).</p>', 7000);
    Growth.st().introDone = true; Career.touch(); Career.save();
  },
  finish() { this.on = false; this.stage = ''; Growth.st().introDone = true; Career.touch(); this.hud(); },
  skip() { if (!this.on) return; if (this.stage === 'run') Wanted.clear(); this.finish(); UIHooks.toast('Intro passée'); },
  hud() {
    if (HEADLESS || typeof document === 'undefined') return;
    const el = document.getElementById('introhud'); if (!el) return;
    el.hidden = !this.on; if (!this.on) return;
    const txt = this.stage === 'run' ? '<b>Sème la police !</b><span>' + (Wanted.seenNow ? 'Elle te voit : fuis' : 'Hors de vue : continue') + ' · ' + fmtClock(this.t) + '</span>' : '<b>Premier objectif</b><span>' + (this.goal ? 'Mission « ' + esc(this.goal.name) + ' » : suis le GPS' : 'Explore la ville') + '</span>';
    if (el._v !== txt) { el._v = txt; el.innerHTML = txt + '<button type="button" id="intro-skip">Passer</button>'; const b = document.getElementById('intro-skip'); if (b) b.onclick = () => this.skip(); }
  },
};

/* =================== invitations =================== */
const Invite = {
  viaLink: false, welcomed: false,
  update(dt, G) {
    if (typeof Online === 'undefined') return;
    const g = Growth.st();
    if (this.viaLink && !this.welcomed && Online.on && !Online.host && Online.placed && Online.remotes.size) {
      this.welcomed = true;
      if (!g.inv.bonus) { g.inv.bonus = true; Career.earn(1000, 100, 'Bonus de bienvenue : invité par un ami'); UIHooks.toast('Bonus d\'invitation : +1 000 €'); }
    }
  },
  /* chez l'hôte : un nouveau joueur arrivé par lien d'invitation */
  onNewPeer(r) {
    if (!Online.host || !r || !r.pres || !r.pres.inv) return;
    const g = Growth.st(), d = dayKey(); if (g.inv.day !== d) { g.inv.day = d; g.inv.n = 0; }
    if (g.inv.n >= 3) return;
    g.inv.n++; Career.earn(500, 80, 'Invitation : ' + String(r.name || 'un ami').slice(0, 24) + ' a rejoint ta partie');
  },
};

/* =================== branchements =================== */
// gains : événement de la semaine + défi « gagner de l'argent »
{
  const earn0 = Career.earn;
  Career.earn = function (money, xp, why) {
    let m = money, x = xp, w = why;
    if (typeof Events !== 'undefined' && Career.s) { const k = Events.mult(money, xp, why); m = money * k.m; x = (xp || 0) * k.x; if (k.tag) w = (why || '') + k.tag; }
    const r = earn0.call(this, m, x, w);
    if (m > 0 && Career.s && !/^Défi du jour|^Les 3 défis/.test(why || '')) Daily.prog('earn', Math.round(m));
    return r;
  };
}
// missions réussies, médailles d'or
{
  const succ0 = Missions.success;
  Missions.success = function (G, medal, base, line, xpBase) { const m = this.active; const r = succ0.call(this, G, medal, base, line, xpBase); Daily.prog('missions', 1); if (medal === 3) Daily.prog('gold', 1); return r; };
}
// police semée
{
  const clear0 = Wanted.clear;
  Wanted.clear = function (msg) { const st = this.stars; const r = clear0.call(this, msg); if (st > 0 && msg && /semé/.test(msg)) { Daily.prog('evade', 1); Events.onEscape(st); } return r; };
}
// intro après la création du personnage
{
  const conf0 = CharCreate.confirm;
  CharCreate.confirm = function () { const ok = conf0.call(this); if (ok && Game.started && Intro.wanted()) setTimeout(() => Intro.start(Game), 700); return ok; };
}
// comptes : à la connexion, les records partent au classement
{
  const al0 = MailSave.afterLogin;
  if (al0) MailSave.afterLogin = async function (p) { const r = await al0.call(this, p); try { Records.syncAll(); } catch (e) { } return r; };
}
// semaine de l'orage : la pluie revient deux fois plus souvent
{
  const nw0 = Game.nextWeather;
  Game.nextWeather = function () { nw0.call(this); if (Events.is('orage') && this.weather.state !== 'pluie' && Math.random() < 0.6) { this.weather.state = 'pluie'; this.applyWeather(); } };
}
// en ligne : lien d'invitation valable aussi sur le site (Netlify), drapeau « invité » dans la présence
{
  const link0 = Online.link;
  Online.link = function () {
    try { if ((this.p2p || this.isFile()) && typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) return location.origin + location.pathname + '#rejoindre=' + this.code; } catch (e) { }
    return link0.call(this);
  };
  const peers0 = Online.onPeers;
  Online.onPeers = function (ch) {
    const before = new Set(this.remotes.keys()); const r = peers0.call(this, ch);
    for (const [id, rm] of this.remotes) if (!before.has(id) && rm.pres) Invite.onNewPeer(rm);
    return r;
  };
}
