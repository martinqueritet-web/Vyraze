/* =====================================================================
   Module 06c (v42) : esprit des passants
   - chaque passant a une fiche : prénom, âge, métier, caractère, humeur
   - réactions réalistes : il te suit des yeux, s'écarte, se fâche (poing
     levé, insulte) quand tu le frôles en voiture, te bouscule en retour,
     lève les mains si tu le vises, sort son téléphone pour filmer un
     accident ou une course-poursuite, appelle la police après un crime,
     s'inquiète si tu le fixes de trop près
   - mémoire : il se souvient de ce que tu lui as fait (et de ce qu'il a
     vu) ; la ville se souvient de tes exploits (rumeurs)
   - bulles de paroles au-dessus des têtes
   - conversation : touche V (ou bouton « Parler ») près de quelqu'un ;
     sur la page en ligne, c'est Claude qui répond dans la peau du personnage
     (avec ses souvenirs, le lieu, l'heure, la météo, les lieux proches) ;
     hors ligne, réponses toutes prêtes
   ===================================================================== */
const MIND_FIRST = {
  F: ['Camille', 'Léa', 'Manon', 'Chloé', 'Sarah', 'Inès', 'Julie', 'Emma', 'Nadia', 'Sophie', 'Claire', 'Aïcha', 'Lucie', 'Pauline', 'Marion', 'Yasmine', 'Élodie', 'Laura', 'Anaïs', 'Fatou', 'Céline', 'Hélène', 'Mélanie', 'Sandrine', 'Nathalie', 'Isabelle', 'Valérie', 'Amandine', 'Océane', 'Lina'],
  M: ['Lucas', 'Hugo', 'Karim', 'Thomas', 'Nicolas', 'Julien', 'Mehdi', 'Antoine', 'Maxime', 'Kevin', 'Romain', 'Yanis', 'Bastien', 'Alexandre', 'Sébastien', 'Mamadou', 'Olivier', 'Pierre', 'Samir', 'Damien', 'Laurent', 'Franck', 'Christophe', 'Rachid', 'Benoît', 'Vincent', 'Théo', 'Florian', 'Adrien', 'Jérôme'],
};
const MIND_JOBS = ['vendeuse·vendeur', 'infirmier·infirmière', 'étudiant·étudiante', 'comptable', 'serveur·serveuse', 'livreur·livreuse', 'professeur·professeure', 'plombier·plombière', 'retraité·retraitée', 'graphiste', 'chauffeur de bus', 'agent immobilier', 'boulanger·boulangère', 'développeur·développeuse', 'coiffeur·coiffeuse', 'caissier·caissière', 'architecte', 'électricien·électricienne', 'pharmacien·pharmacienne', 'journaliste', 'mécanicien·mécanicienne', 'avocat·avocate', 'sans emploi', 'chef de chantier'];
const MIND_KIND_JOB = { Business: 'cadre dans un bureau du centre', Police: 'policier en patrouille', Pilot: 'pilote de ligne', Chef: 'cheffe de cuisine', Medical: 'soignant à l\'hôpital', Security: 'agent de sécurité', Construction: 'ouvrier du bâtiment', Delivery: 'livreur', Sports: 'coach sportif' };
const MIND_STAFF_JOB = { barista: 'barista', chef: 'cuisinier', waiter: 'serveur', barman: 'barman', seller: 'vendeur du magasin', banker: 'conseiller bancaire', bouncer: 'videur', dj: 'DJ', hair: 'coiffeur', agent: 'agent d\'escale', security: 'agent de sûreté', handler: 'bagagiste', controller: 'contrôleur aérien', pilot: 'pilote de ligne' };
const MIND_TEMPER = [['calme', 0.3], ['jovial', 0.22], ['râleur', 0.16], ['timide', 0.14], ['nerveux', 0.1], ['curieux', 0.08]];
const MIND_SAY = {
  nearmiss: ['Hé ! Ça va pas ?!', 'Tu veux me tuer ou quoi ?!', 'Regarde où tu roules !', 'Espèce de chauffard !', 'Ralentis, abruti !', 'Mais c\'est pas vrai !'],
  nearmissShy: ['Oh mon dieu…', 'J\'ai eu peur…', 'Attention !'],
  bump: ['Hé, doucement !', 'Pardon ?!', 'Tu pourrais t\'excuser.', 'Regarde devant toi !', 'Aïe !'],
  stare: ['Je peux vous aider ?', 'Qu\'est-ce que vous voulez ?', 'Vous me suivez ?', 'Euh… bonjour ?', 'Il y a un problème ?'],
  aimed: ['Ne tirez pas !', 'Pitié, je n\'ai rien fait !', 'Calmez-vous…', 'Prenez ce que vous voulez !'],
  film: ['Je filme, là !', 'Ça va faire le buzz…', 'Vous avez vu ça ?!', 'Oh la vache…'],
  call: ['Allô, police ? Venez vite !', 'J\'appelle les secours !', 'Allô ? Il y a eu un accident !'],
  panic: ['Au secours !', 'Courez !', 'Il est fou !', 'Appelez la police !'],
  chase: ['C\'est lui que la police cherche !', 'Regarde, une course-poursuite !', 'Les flics sont là !'],
  greet: ['Salut !', 'Bonjour !', 'Belle journée, hein ?', 'Bonsoir !'],
  car: ['Jolie voiture !', 'Elle est belle, ta caisse !'],
};
const Minds = {
  rep: { events: [], crimes: 0, kind: {} },   // ce que la ville raconte sur le joueur
  bubbles: [], _el: null, near: null, t: 0,
  rnd(seed) { return rng(((seed >>> 0) ^ 0xa5a5a5a5) >>> 0); },
  /* fiche d'un personnage (déterministe pour une même apparence) */
  persona(app, staffLook) {
    if (app._persona) return app._persona;
    const seed = Math.floor((app.height || 1.7) * 100003 + (app.skin || 0) * 7 + (app.top || 0) * 13 + (app.rb || 0) * 101) >>> 0, R = this.rnd(seed);
    const F = app.female, L = MIND_FIRST[F ? 'F' : 'M'];
    const kind = app.rb >= 0 && typeof RB_PEOPLE !== 'undefined' ? RB_PEOPLE.av[app.rb].k.replace(/_(Female|Male)$/, '').replace(/^(Female|Male)_/, '') : '';
    let job = staffLook ? MIND_STAFF_JOB[staffLook] : MIND_KIND_JOB[kind];
    if (app.police) job = F ? 'policière en patrouille' : 'policier en patrouille';
    if (!job) { const j = pick(R, MIND_JOBS); job = j.includes('·') ? j.split('·')[F ? 1 : 0] : j; }
    const age = app.elder ? 66 + Math.floor(R() * 20) : 19 + Math.floor(R() * 42);
    if (app.elder && !staffLook) job = F ? 'retraitée' : 'retraité';
    let tot = 0; for (const [, w] of MIND_TEMPER) tot += w; let r = R() * tot, temper = 'calme'; for (const [k, w] of MIND_TEMPER) { r -= w; if (r <= 0) { temper = k; break; } }
    const hobbies = ['le foot', 'la cuisine', 'les jeux vidéo', 'la musique', 'le cinéma', 'la course à pied', 'la photo', 'les voitures', 'la lecture', 'le jardinage', 'les voyages', 'la danse'];
    return (app._persona = { name: pick(R, L), age, job, temper, hobby: pick(R, hobbies), female: !!F, kind });
  },
  mind(p) { return p.mind || (p.mind = { mem: [], anger: 0, fear: 0, lastSay: -99, met: false }); },
  remember(p, what) { const m = this.mind(p); m.mem.push({ what, t: Game.tod }); if (m.mem.length > 8) m.mem.shift(); },
  /* ce que la ville retient (rumeurs, pour les conversations) */
  rumor(kind, x, z) {
    const R = this.rep; R.kind[kind] = (R.kind[kind] || 0) + 1; if (/hit|shoot|kill|theft|carjack|ram/.test(kind)) R.crimes++;
    R.events.push({ kind, where: this.placeName(x, z), h: Game.tod }); if (R.events.length > 12) R.events.shift();
  },
  placeName(x, z) {
    const zn = World.zoneOf(x, z), names = { downtown: 'le centre-ville', city: 'en ville', industrial: 'la zone d\'activités', suburb: 'la banlieue', rich: 'les beaux quartiers', nature: 'la campagne', seafront: 'le front de mer', c2center: 'le centre de la ville côtière', c2town: 'la ville côtière', c2resi: 'les quartiers de la ville côtière' };
    let n = names[zn] || 'en ville'; if (Hub.near && Hub.near(x, z, 0)) n = 'le pôle aéroport-port'; if (typeof Districts !== 'undefined') { const q = Districts.nameAt(x, z); if (q !== 'Campagne') n = q; const mo = Monuments.nearest(x, z, 140); if (mo) n += ', près de : ' + mo.name; } const st = World.streetName(x, z); return st ? n + ' (' + st + ')' : n;
  },
  /* ---------- paroles ---------- */
  say(p, text, dur = 2.6, kind = '') {
    if (typeof Settings !== 'undefined' && Settings.c && !Settings.c.bubbles && kind !== 'talk') return;   // v47 : bulles désactivées
    const m = this.mind(p); if (Peds.t - m.lastSay < 1.2 && !kind) return; m.lastSay = Peds.t;
    let b = this.bubbles.find(q => q.p === p); if (!b) { b = { p }; this.bubbles.push(b); }
    b.text = text; b.t = dur; b.kind = kind; b.dirty = true;
  },
  sayPick(p, key) { this.say(p, pick(Math.random, MIND_SAY[key])); },
  /* ---------- événements ---------- */
  nearMiss(p, d) {   // le joueur l'a frôlé en voiture
    const ps = this.persona(p.app), m = this.mind(p); m.anger += 1; this.remember(p, 'le joueur a failli l\'écraser en voiture');
    p.mindNext = (ps.temper === 'timide' || ps.temper === 'nerveux' || p.app.elder) ? 'shaken' : 'angry';
  },
  afterDodge(p, o) {   // fin de l'esquive : colère ou frayeur au lieu de toujours fuir
    const n = p.mindNext; p.mindNext = null; if (!n) return false;
    Peds.rejoin(p, o);
    if (n === 'angry') { p.state = 'react'; p.t = 2.4 + Math.random() * 1.6; p.rx = 'fist'; this.sayPick(p, 'nearmiss'); if (Math.random() < 0.3) p.filmAfter = true; }
    else { p.state = 'react'; p.t = 1.6; p.rx = 'shaken'; this.sayPick(p, 'nearmissShy'); }
    return true;
  },
  witness(x, z, kind, r = 30) {   // accident, piéton renversé, coups de feu : les témoins filment, appellent, crient
    this.rumor(kind, x, z);
    if (kind === 'gunfire') this._gunT = this.t;   // pendant une fusillade, personne ne s'arrête pour filmer
    let caller = false;
    for (const p of Peds.list) {
      if (!p.state || /rag|down|getup|talk/.test(p.state)) continue;
      const d = Math.hypot(p.pos.x - x, p.pos.z - z); if (d > r) continue;
      this.remember(p, { hit: 'a vu le joueur renverser un piéton', crash: 'a vu un accident de voiture', gunfire: 'a entendu des coups de feu', chase: 'a vu une course-poursuite avec la police' }[kind] || 'a vu quelque chose de grave');
      if (kind === 'gunfire') { if (Math.random() < 0.25) this.sayPick(p, 'panic'); continue; }
      if (d > 8 && (p.state === 'walk' || p.state === 'idle' || p.state === 'chat' || p.state === 'sit') && Math.random() < (p.app.phone ? 0.55 : 0.3)) {
        if (!caller && kind !== 'chase' && Math.random() < 0.5) { caller = true; this.startFilm(p, x, z, 'call'); this.sayPick(p, 'call'); }
        else { this.startFilm(p, x, z, 'film'); if (Math.random() < 0.4) this.sayPick(p, kind === 'chase' ? 'chase' : 'film'); }
      }
    }
  },
  startFilm(p, x, z, how) { if (p.seat) { p.seat.taken = false; p.seat = null; } p.state = 'react'; p.rx = how; p.t = how === 'call' ? 6 + Math.random() * 4 : 5 + Math.random() * 7; p.look = { x, z }; p.wps = null; },
  /* ---------- états propres (appelés par Peds.update) ---------- */
  stateUpdate(p, st, dt, o) {
    if (st === 'react') {
      const pl = Game.focusPos(), tgt = p.look || pl;
      p.yawT = Math.atan2(tgt.x - p.pos.x, tgt.z - p.pos.z);
      if (p.t <= 0 && p.backTo) {   // v44 : conducteur énervé : il remonte dans sa voiture
        const c = p.backTo, lx = Math.cos(c.yaw), lz = -Math.sin(c.yaw), sd = c.W / 2 + 0.25; p.backTo = null; p.rx = null; p.look = null;
        p.state = 'goto'; p.run = 0; p.hurry = 0; p.wps = [{ x: c.pos.x + lx * (sd + 0.6), z: c.pos.z + lz * (sd + 0.6) }, { x: c.pos.x + lx * sd, z: c.pos.z + lz * sd, enter: true }]; return true;
      }
      if (p.t <= 0) { if (p.filmAfter) { p.filmAfter = false; this.startFilm(p, pl.x, pl.z, 'film'); return true; } p.look = null; p.rx = null; Peds.rejoin(p, o); p.state = 'walk'; }
      return true;
    }
    if (st === 'handsup') { const pl = Game.focusPos(); p.yawT = Math.atan2(pl.x - p.pos.x, pl.z - p.pos.z); if (p.t <= 0) { p.rx = null; Peds.rejoin(p, o); p.state = 'flee'; p.t = 5; } return true; }
    if (st === 'talk') { const pl = Game.focusPos(); p.yawT = Math.atan2(pl.x - p.pos.x, pl.z - p.pos.z); if (!Talk.open || Talk.who !== p) { Peds.rejoin(p, o); p.state = 'walk'; } return true; }
    if (st === 'follow') {   // il t'accompagne un moment (proposé dans la conversation)
      const pl = Game.focusPos(), dx = pl.x - p.pos.x, dz = pl.z - p.pos.z, d = Math.hypot(dx, dz);
      p.yawT = Math.atan2(dx, dz);
      if (d > 2.2 && d < 60 && Game.mode === 'foot') { const sp = d > 6 ? 2.6 : p.speed * 1.1, step = Math.min(d - 2, sp * dt); p.pos.x += dx / d * step; p.pos.z += dz / d * step; pedOutOfBld(p.pos); p.pos.y = World.heightAt(p.pos.x, p.pos.z); p._mv = sp; }
      else p._mv = 0;
      if (p.t <= 0 || d > 60 || Game.mode === 'car') { p.state = 'walk'; Peds.rejoin(p, o); p._mv = 0; this.say(p, 'Bon, je te laisse. Salut !'); }
      return true;
    }
    return false;
  },
  /* drapeaux de pose (filmer, téléphoner, poing levé, mains en l'air, montrer du doigt) */
  pose(p, P, dt) {
    const tg = (k, on) => { p[k] = lerp(p[k] || 0, on ? 1 : 0, damp(on ? 6 : 4, dt)); return p[k]; };
    P.film = tg('_film', p.state === 'react' && p.rx === 'film'); P.call = tg('_call', p.state === 'react' && p.rx === 'call');
    P.fist = tg('_fist', p.state === 'react' && p.rx === 'fist'); P.hands = tg('_hands', p.state === 'handsup'); P.point = tg('_point', p.pointT > 0);
    if (p.pointT > 0) p.pointT -= dt;
    if (/react|handsup|talk/.test(p.state)) { P.mode = 'idle'; P.textWalk = false; }
    if (p.state === 'talk') { P.gesture = Talk.speaking ? 0.6 + 0.4 * Math.sin(Peds.t * 3.1 + p.uid) : 0; P.nod = Talk.speaking ? Math.sin(Peds.t * 5) * 0.05 : 0.02 * Math.sin(Peds.t * 1.3); }
    if (p.state === 'follow') { if (p._mv > 0.1) { P.mode = 'walk'; P.speed = p._mv; } }
    if (p.state === 'react' && p.rx === 'shaken') P.cower = Math.max(P.cower || 0, 0.25);
  },
  /* ---------- chaque image : regard, proximité, armes, bulles ---------- */
  update(dt, G) {
    this.t += dt;
    const fp = G.focusPos(), onFoot = G.mode === 'foot';
    // le joueur vise quelqu'un : mains en l'air ; le joueur fixe quelqu'un de près ; bousculade
    let aimDir = null;
    if (onFoot && typeof Weapons !== 'undefined' && Weapons.cur && Foot.app && Foot.app.gunOut) aimDir = { x: Math.sin(Foot.yaw), z: Math.cos(Foot.yaw) };
    this.near = null; let nd = 2.4;
    for (const p of Peds.list) {
      if (!p.near || /rag|down|getup|dodge/.test(p.state)) continue;
      const dx = p.pos.x - fp.x, dz = p.pos.z - fp.z, d = Math.hypot(dx, dz);
      if (onFoot && d < nd && p.state !== 'flee') { nd = d; this.near = p; }
      if (aimDir && d < 16 && d > 0.5 && (dx * aimDir.x + dz * aimDir.z) / d > 0.96 && p.state !== 'flee' && p.state !== 'handsup') {
        if (p.seat) { p.seat.taken = false; p.seat = null; } p.state = 'handsup'; p.t = 3 + Math.random() * 2; p.wps = null; this.sayPick(p, 'aimed'); this.remember(p, 'le joueur l\'a menacé avec une arme'); this.mind(p).fear += 2;
        if (Talk.open && Talk.who === p) Talk.close();
      }
      if (onFoot && d < 0.75 && (Foot.speed || 0) > 1.2 && (p.state === 'walk' || p.state === 'idle') && !p._bumpT) {
        p._bumpT = 4; this.remember(p, 'le joueur l\'a bousculé'); this.mind(p).anger += 0.5;
        p.av.x += dx / (d || 1) * 0.6; p.av.z += dz / (d || 1) * 0.6;
        const ps = this.persona(p.app); if (ps.temper === 'râleur' || ps.temper === 'nerveux' || Math.random() < 0.4) { p.state = 'react'; p.rx = ps.temper === 'râleur' ? 'fist' : null; p.t = 1.4; } this.sayPick(p, 'bump');
      }
      if (p._bumpT > 0) p._bumpT -= dt;
      // fixé de près pendant plusieurs secondes
      if (onFoot && d < 1.9 && (p.state === 'walk' || p.state === 'idle') && !Talk.open) { p._stare = (p._stare || 0) + dt; if (p._stare > 2.8) { p._stare = -12; this.sayPick(p, this.mind(p).anger > 0.8 ? 'bump' : 'stare'); } }
      else if (p._stare > 0) p._stare = 0;
    }
    // course-poursuite : les passants regardent et filment
    if (typeof Wanted !== 'undefined' && Wanted.stars > 0 && !(this.t - (this._gunT === undefined ? -1e9 : this._gunT) < 30) && (this._chaseT = (this._chaseT || 0) - dt) <= 0) { this._chaseT = 6; this.witness(fp.x, fp.z, 'chase', 28); }
    // la conversation s'arrête si l'on s'éloigne
    if (Talk.open && Talk.who && Talk.who.pos && (Game.mode !== 'foot' || Math.hypot(Talk.who.pos.x - fp.x, Talk.who.pos.z - fp.z) > 4.5 || !Peds.list.includes(Talk.who))) Talk.close();
    this.draw(G);
  },
  /* bulles : éléments HTML placés au-dessus des têtes */
  draw(G) {
    if (HEADLESS || typeof document === 'undefined') { for (const b of this.bubbles) b.t -= 1 / 60; this.bubbles = this.bubbles.filter(b => b.t > 0); return; }
    if (!this._el) { this._el = document.createElement('div'); this._el.id = 'bubbles'; document.body.appendChild(this._el); }
    const cam = G.camera, W = innerWidth, H = innerHeight, v = this._v || (this._v = new THREE.Vector3()), dt = G.dtLast || 0.016;
    for (const b of this.bubbles) {
      b.t -= dt;
      if (!b.el) { b.el = document.createElement('div'); b.el.className = 'bub'; this._el.appendChild(b.el); }
      if (b.dirty) { b.el.textContent = b.text; b.el.classList.toggle('talk', b.kind === 'talk'); b.dirty = false; }
      const p = b.p, ok = G.mode !== 'interior' ? Peds.list.includes(p) : true;
      const pos = p.pos || { x: p.x, y: p.y || 0, z: p.z };
      v.set(pos.x, (pos.y || 0) + (p.app ? p.app.height : 1.7) + 0.35, pos.z).project(cam);
      const d = cam.position.distanceTo(_bubV.set(pos.x, pos.y || 0, pos.z));
      const vis = ok && b.t > 0 && v.z < 1 && d < 38 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      b.el.style.display = vis ? 'block' : 'none';
      if (vis) { b.el.style.transform = `translate(${((v.x + 1) / 2 * W).toFixed(1)}px, ${((1 - v.y) / 2 * H).toFixed(1)}px) translate(-50%, -100%) scale(${clamp(9 / d, 0.55, 1).toFixed(2)})`; b.el.style.opacity = Math.min(1, b.t * 2).toFixed(2); }
    }
    for (const b of this.bubbles) if (b.t <= 0 && b.el) { b.el.remove(); b.el = null; }
    this.bubbles = this.bubbles.filter(b => b.t > 0);
  },
};
const _bubV = new THREE.Vector3();

/* =====================================================================
   Conversation (touche V / bouton « Parler »)
   ===================================================================== */
const Talk = {
  open: false, who: null, turns: [], speaking: false, ctl: null, sample: undefined, el: null,
  RULES: 'Tu joues un personnage non-joueur dans le jeu vidéo en monde ouvert « Asphalte » : une grande ville française fictive avec un centre d\'affaires, une banlieue, une ville côtière, un massif montagneux, un aéroport, un port et une zone industrielle. Le joueur (un homme d\'une trentaine d\'années) te parle.\n'
    + 'Règle n°1 : RÉPONDS DIRECTEMENT à ce que le joueur vient de dire. Si c\'est une question, donne une vraie réponse concrète (un avis, un fait, un oui ou un non, une explication), comme le ferait une vraie personne ; ne change pas de sujet et n\'esquive pas. Si tu ne sais vraiment pas, dis-le simplement et propose ce que tu sais.\n'
    + 'Tu as la culture générale d\'une personne ordinaire de ton âge et de ton métier (cuisine, sport, musique, films, métiers, santé, argent, relations, actualité générale…) : réponds aux questions générales normalement, à ta manière. Ne parle de ta passion, de la météo ou des rumeurs que si cela a un rapport avec la question.\n'
    + 'Forme : uniquement les paroles de ton personnage, en français parlé naturel, adapté à ton âge et ton caractère ; 1 à 3 phrases (50 mots maximum) ; pas de narration, pas de didascalies, pas d\'emoji, pas de guillemets. Reste cohérent avec ta fiche, tes souvenirs et la situation. Si le joueur est menaçant, armé ou recherché, tu as peur ou tu te méfies (tu réponds quand même à ce qu\'il demande, brièvement). Si on te demande un lieu, utilise la liste des lieux proches (nom, distance, direction).\n'
    + 'Termine TOUJOURS ta réponse par une ligne seule « ACTION: x » où x est l\'un de : rien, partir, fuir, suivre, colere, rire, police, indiquer N (N = numéro du lieu indiqué dans la liste).',
  nearest(G) { if (G.mode === 'foot') return Minds.near; if (G.mode === 'interior' && G.interior && G.interior.npcs) { let best = null, bd = 2.3; for (const n of G.interior.npcs) { if (n.dead) continue; const d = Math.hypot(n.x - Foot.pos.x, n.z - Foot.pos.z); if (d < bd) { bd = d; best = n; } } return best; } return null; },
  label(p) { const ps = Minds.persona(p.app, p.staffLook); return 'Parler à ' + ps.name; },
  ensureSample() {   // une seule demande (promesse partagée) ; null = pas de Claude (fichier téléchargé, refus)
    if (!this._sp) this._sp = (async () => { try { if (typeof window !== 'undefined' && window.claude && window.claude.use) this.sample = await window.claude.use('sample'); } catch (e) { } return (this.sample = this.sample || null); })();
    return this._sp.then(() => this.sample);
  },
  ui() {
    if (this.el || HEADLESS) return this.el;
    const d = document.createElement('div'); d.id = 'talk';
    d.innerHTML = '<div class="tk-h"><div><b class="tk-n"></b><span class="tk-j"></span></div><button class="tk-x" aria-label="Fermer">✕</button></div><div class="tk-log"></div><div class="tk-q"></div><form class="tk-f"><input class="tk-i" maxlength="240" placeholder="Dis quelque chose…" autocomplete="off"><button class="tk-s">Envoyer</button></form><div class="tk-m"></div>';
    document.body.appendChild(d); this.el = d;
    d.querySelector('.tk-x').onclick = () => this.close();
    d.querySelector('.tk-f').onsubmit = (e) => { e.preventDefault(); const i = d.querySelector('.tk-i'), t = i.value.trim(); if (t) { i.value = ''; this.send(t); } };
    for (const q of ['Salut, ça va ?', 'Tu fais quoi dans la vie ?', 'Il y a un garage près d\'ici ?', 'Quoi de neuf dans le coin ?', 'Tu veux venir avec moi ?']) { const b = document.createElement('button'); b.type = 'button'; b.textContent = q; b.onclick = () => this.send(q); d.querySelector('.tk-q').appendChild(b); }
    return d;
  },
  start(G, p) {
    if (!p) return;
    this.who = p; this.open = true; this.turns = []; this.places = null;
    const ps = Minds.persona(p.app, p.staffLook); const m = Minds.mind(p);
    if (p.pos) { if (p.seat) { /* reste assis */ } else { p.state = 'talk'; p.wps = null; } }
    else { p._talkYaw = true; }
    const d = this.ui(); if (!d) return;
    d.querySelector('.tk-n').textContent = ps.name; d.querySelector('.tk-j').textContent = ' · ' + ps.age + ' ans · ' + ps.job;
    d.querySelector('.tk-log').innerHTML = ''; d.classList.add('show');
    this.ensureSample().then(s => { d.querySelector('.tk-m').textContent = s ? 'Les réponses sont écrites par Claude, dans la peau du personnage.' : 'Mode hors ligne : réponses simplifiées (sur la page en ligne, c\'est Claude qui répond).'; });
    m.met = true;
    setTimeout(() => { try { d.querySelector('.tk-i').focus(); } catch (e) { } }, 50);
    const hello = m.anger > 0.8 ? 'Encore toi ? Qu\'est-ce que tu veux ?' : m.fear > 1 ? 'Ne me faites pas de mal…' : pick(Math.random, Game.tod >= 18.5 || Game.tod < 5 ? ['Bonsoir !', 'Salut !', 'Oui ?'] : ['Bonjour !', 'Salut !', 'Oui ?', 'Belle journée, hein ?']);
    this.add('npc', hello); this.turns.push({ role: 'assistant', content: hello });
  },
  close() {
    if (!this.open) return; this.open = false; if (this.ctl) this.ctl.abort();
    if (this.el) this.el.classList.remove('show');
    const p = this.who; this.who = null; if (p && p.state === 'talk') p.state = 'walk';
    for (const b of Minds.bubbles) if (b.p === p && b.kind === 'talk') b.t = Math.min(b.t, 1.2);
    try { document.activeElement && document.activeElement.blur(); } catch (e) { }
  },
  add(who, text) { const L = this.el && this.el.querySelector('.tk-log'); if (!L) return null; const r = document.createElement('div'); r.className = 'tk-r ' + who; r.textContent = text; L.appendChild(r); L.scrollTop = L.scrollHeight; return r; },
  /* contexte de la conversation : fiche, lieu, heure, souvenirs, rumeurs, lieux proches */
  context(p) {
    const G = Game, ps = Minds.persona(p.app, p.staffLook), m = Minds.mind(p), pos = p.pos || { x: p.x, z: p.z };
    const place = G.mode === 'interior' ? 'à l\'intérieur : ' + (G.interior.title || 'un bâtiment') : Minds.placeName(pos.x, pos.z);
    const doing = p.seat ? 'assis sur un banc' : p.staff ? 'au travail' : p.state === 'chat' ? 'en train de discuter' : 'en train de marcher';
    const W = G.weather ? { clair: 'beau temps', nuageux: 'ciel couvert', pluie: 'il pleut' }[G.weather.state] : '';
    const pl = []; const at = G.mode === 'interior' && G.exitDoor ? { x: G.exitDoor.x, z: G.exitDoor.z } : pos;
    if (typeof PlaceIndex !== 'undefined') for (const c of ['garage', 'health', 'police', 'shops', 'dealer', 'gun', 'hub', 'other']) for (const e of PlaceIndex.ofCat(c, at, c === 'other' ? 2 : 1)) pl.push(e);
    this.places = pl;
    const plTxt = pl.map((e, k) => `${k + 1}. ${e.name || PLACE_TYPE_NAME[e.t]} (${PLACE_TYPE_NAME[e.t] || ''}) à ${fmtDist(e.d)} ${dirName(e.x - at.x, e.z - at.z)}`).join('\n');
    const me = [];
    if (G.mode === 'foot' && Foot.app && Foot.app.gunOut) me.push('il tient une arme à la main');
    if (typeof Wanted !== 'undefined' && Wanted.stars > 0) me.push('la police le recherche (' + Wanted.stars + ' étoile' + (Wanted.stars > 1 ? 's' : '') + ')');
    if (G.player && G.mode === 'foot' && Math.hypot(G.player.pos.x - Foot.pos.x, G.player.pos.z - Foot.pos.z) < 25 && G.car && G.car.type && CAR_TYPES[G.car.type]) me.push('sa voiture (' + CAR_TYPES[G.car.type].name + ') est garée à côté');
    const R = Minds.rep, rum = R.events.slice(-4).map(e => `${{ pedHit: 'un piéton renversé', hit: 'un piéton renversé', crash: 'un accident', gunfire: 'des coups de feu', chase: 'une course-poursuite avec la police', theft: 'un vol de voiture', carjack: 'un conducteur éjecté de sa voiture' }[e.kind] || e.kind} vers ${e.where}`).join(' ; ');
    return `Ta fiche : ${ps.name}, ${ps.female ? 'femme' : 'homme'} de ${ps.age} ans, ${ps.job}. Caractère : ${ps.temper}. Passion : ${ps.hobby}.\n`
      + `Situation : ${place}, ${doing}. Il est ${fmtTime(G.tod)}${W ? ', ' + W : ''}.\n`
      + `Ton humeur envers le joueur : ${m.anger > 0.8 ? 'énervé(e)' : m.fear > 1 ? 'effrayé(e)' : 'neutre'}.\n`
      + `Tes souvenirs récents : ${m.mem.length ? m.mem.map(x => x.what).join(' ; ') : 'rien de particulier'}.\n`
      + `Ce qui se raconte en ville : ${rum || 'rien de spécial'}.\n`
      + `Le joueur : ${me.length ? me.join(' ; ') : 'rien de particulier'}.\n`
      + `Lieux proches (pour indiquer un chemin) :\n${plTxt || 'aucun connu'}`;
  },
  async send(text) {
    const p = this.who; if (!p || this.speaking) return;
    this.add('me', text); this.turns.push({ role: 'user', content: text });
    if (this.turns.length > 16) this.turns.splice(0, this.turns.length - 16);
    const row = this.add('npc', '…'); this.speaking = true;
    const s = await this.ensureSample();
    let reply = '', action = 'rien';
    if (s && !(this._rl > Date.now())) {
      // v45 : un seul message structuré : règles, fiche, échanges précédents, puis la phrase du joueur à laquelle répondre
      const ctx = this.context(p), hist = this.turns.slice(0, -1).slice(-10).map(t => (t.role === 'user' ? 'Le joueur : ' : 'Toi : ') + t.content).join('\n');
      const input = [{ role: 'user', content: this.RULES + '\n\n— Contexte (à n\'utiliser que si c\'est utile) —\n' + ctx + '\n\n— Conversation jusqu\'ici —\n' + (hist || '(rien)') + '\n\n— Le joueur vient de dire —\n« ' + text + ' »\n\nRéponds à cette phrase précise, en restant dans ton personnage.' }];
      this.ctl = new AbortController();
      try {
        const r = await s(input, { modelTier: 'default', cache: false, signal: this.ctl.signal, onText: ({ text }) => { if (row) row.textContent = text.replace(/\n?\s*ACTION\s*:.*$/is, '').trim() || '…'; } });
        reply = r.text;
      } catch (e) {
        reply = e && e.text ? e.text : '';
        if (e && (e.code === 'not_granted' || e.code === 'sampling_disabled' || e.code === 'not_declared' || e.code === 'capability_disabled' || e.code === 'capability_removed')) { this.sample = null; if (this.el) this.el.querySelector('.tk-m').textContent = 'Claude n\'est pas autorisé ici : réponses simplifiées.'; }
        if (e && e.code === 'rate_limited') this._rl = Date.now() + 30000;   // trop de messages : réponses toutes prêtes pendant 30 s
        if (e && e.code === 'cancelled') { this.speaking = false; return; }
        if (!reply) reply = this.offline(p, text);
      }
    } else reply = this.offline(p, text);
    const mA = reply.match(/ACTION\s*:\s*([a-zéè]+)(?:\s+(\d+))?/i);
    if (mA) action = mA[1].toLowerCase() + (mA[2] ? ' ' + mA[2] : '');
    reply = reply.replace(/\n?\s*ACTION\s*:.*$/is, '').trim() || '…';
    if (row) row.textContent = reply;
    this.turns.push({ role: 'assistant', content: reply });
    if (p.pos) Minds.say(p, reply.length > 90 ? reply.slice(0, 88) + '…' : reply, 5, 'talk');
    this.speaking = false;
    this.act(p, action);
  },
  act(p, a) {
    const [k, n] = a.split(' '); const m = Minds.mind(p);
    if (k === 'colere') { m.anger += 1; if (p.pos) { p.rx = 'fist'; } }
    if (k === 'indiquer' && this.places) { const e = this.places[(+n || 1) - 1]; if (e) { if (p.pos) p.pointT = 2.5; const b = document.createElement('button'); b.className = 'tk-gps'; b.textContent = '📍 Mettre « ' + (e.name || PLACE_TYPE_NAME[e.t]) + ' » sur le GPS'; b.onclick = () => { Route.set(e.x, e.z); b.remove(); }; this.el.querySelector('.tk-log').appendChild(b); } }
    if (k === 'police' && p.pos) { setTimeout(() => { if (Peds.list.includes(p)) { Minds.startFilm(p, Foot.pos.x, Foot.pos.z, 'call'); Minds.sayPick(p, 'call'); } }, 1200); this.closeSoon(1.6); }
    if (k === 'partir' && p.pos) this.closeSoon(1.8, () => { p.state = 'walk'; });
    if (k === 'fuir' && p.pos) this.closeSoon(0.8, () => { p.state = 'flee'; p.t = 6; });
    if (k === 'suivre' && p.pos && Game.mode !== 'interior') this.closeSoon(1.8, () => { p.state = 'follow'; p.t = 90; });
  },
  closeSoon(s, after) { setTimeout(() => { const p = this.who; this.close(); if (after && p) { const o = {}; Peds.rejoin(p, o); after(); } }, s * 1000); },
  /* réponses toutes prêtes (fichier téléchargé, ou Claude indisponible) */
  offline(p, text) {
    const ps = Minds.persona(p.app, p.staffLook), t = text.toLowerCase(), m = Minds.mind(p);
    if (m.fear > 1 || (Game.mode === 'foot' && Foot.app && Foot.app.gunOut)) return 'S\'il vous plaît… laissez-moi tranquille.\nACTION: fuir';
    if (/garage|hôpital|hopital|police|commissariat|magasin|armurerie|où|ou est|aéroport|port\b/.test(t)) {
      this.context(p); const L = this.places || []; const want = /garage/.test(t) ? 'garage' : /h[oô]pital/.test(t) ? 'hospital' : /police|commissariat/.test(t) ? 'station' : /armurerie/.test(t) ? 'gunshop' : /aéroport|aeroport|port/.test(t) ? null : null;
      const hubW = /aéroport|aeroport/.test(t) ? /a[ée]ro|terminal/i : /port\b/.test(t) ? /port/i : null; const k = L.findIndex(e => want ? e.t === want : hubW ? e.cat === 'hub' && hubW.test((e.name || '') + ' ' + e.t) : false); const e = L[k];
      return e ? `${e.name || PLACE_TYPE_NAME[e.t]} ? C'est à ${fmtDist(e.d)}, ${dirName(e.x - (p.pos ? p.pos.x : p.x), e.z - (p.pos ? p.pos.z : p.z))}.\nACTION: indiquer ${k + 1}` : 'Désolé, je ne vois pas.\nACTION: rien';
    }
    if (/métier|travail|tu fais quoi|vie/.test(t)) return `Moi ? Je suis ${ps.job}. Et toi ?\nACTION: rien`;
    if (/venir|suis-moi|suivre|avec moi/.test(t)) return ps.temper === 'timide' ? 'Euh… non, merci.\nACTION: partir' : 'Allez, pourquoi pas, je t\'accompagne un peu.\nACTION: suivre';
    if (/neuf|nouvelle|raconte|coin/.test(t)) { const e = Minds.rep.events[Minds.rep.events.length - 1]; return e ? `On parle de ${{ pedHit: 'quelqu\'un renversé', crash: 'un accident', gunfire: 'coups de feu', chase: 'course-poursuite' }[e.kind] || 'drôles de choses'} vers ${e.where}…\nACTION: rien` : `Rien de spécial. Moi, je pense surtout à ${ps.hobby}.\nACTION: rien`; }
    if (/quelle heure|l'heure/.test(t)) return `Il est ${fmtTime(Game.tod).replace(':', ' h ')}, à peu près.\nACTION: rien`;
    if (/météo|meteo|il pleut|quel temps|beau temps|va pleuvoir/.test(t)) return ({ clair: 'Grand beau, profites-en.', nuageux: 'Gris, mais ça tient pour l\'instant.', pluie: 'Ça tombe, prends un parapluie !' }[Game.weather.state] || 'Ça va, le temps.') + '\nACTION: rien';
    if (/t'appelle|ton nom|tu es qui|t'es qui|qui es-tu/.test(t)) return `${ps.name}. Et toi ?\nACTION: rien`;
    if (/quel âge|quel age|ton âge|ton age|t'as quel/.test(t)) return `${ps.age} ans. Pourquoi ?\nACTION: rien`;
    if (/habite|vis où|tu vis/.test(t)) return `Pas loin d'ici, ${Minds.placeName(p.pos ? p.pos.x : p.x, p.pos ? p.pos.z : p.z)}.\nACTION: rien`;
    if (/faim|manger|resto|restaurant|bouffe/.test(t)) return 'Il y a toujours un snack ou une brasserie dans le coin, regarde la carte.\nACTION: rien';
    if (/argent|thune|fric|prête|prêter/.test(t)) return 'De l\'argent ? Désolé, je suis déjà juste ce mois-ci.\nACTION: rien';
    if (/voiture|bagnole/.test(t)) return 'Les voitures, ça coûte une fortune ici. Il y a une concession en ville si tu cherches.\nACTION: rien';
    if (/police|flic/.test(t)) return 'Ils tournent beaucoup en ce moment, fais gaffe.\nACTION: rien';
    if (/aide|aider|besoin/.test(t)) return 'Ça dépend, tu as besoin de quoi exactement ?\nACTION: rien';
    if (/merci/.test(t)) return 'Avec plaisir.\nACTION: rien';
    if (/au revoir|salut\s*!*\s*$|bye|à plus|a plus|ciao/.test(t) && this.turns.length > 3) return 'Allez, à la prochaine !\nACTION: partir';
    if (/blague|drôle|rigole/.test(t)) return 'Une blague ? Le périph à 18 h, c\'est déjà une blague.\nACTION: rire';
    if (/foot|match|sport/.test(t)) return 'Le foot ? Je regarde les matchs le week-end, comme tout le monde.\nACTION: rien';
    if (/musique|chanson|concert/.test(t)) return 'J\'écoute un peu de tout, surtout en voiture.\nACTION: rien';
    if (/aime|préfère|prefere|passion|hobby|loisir/.test(t)) return `Moi, ce que j'aime, c'est ${ps.hobby}.\nACTION: rien`;
    if (/connard|idiot|crétin|dégage|ta gueule/.test(t)) { m.anger += 1; return 'Pardon ?! Tu te calmes tout de suite.\nACTION: colere'; }
    if (/salut|bonjour|ça va|bonsoir/.test(t)) return ps.temper === 'râleur' ? 'Ça irait mieux sans tout ce bruit.\nACTION: rien' : `Ça va, merci ! Moi c'est ${ps.name}.\nACTION: rire`;
    if (/^(pourquoi|comment|quand|combien|quel|quelle|qui|quoi|où)/.test(t)) return pick(Math.random, ['Bonne question… honnêtement, je ne sais pas trop.', 'Aucune idée, désolé. Demande à quelqu\'un d\'autre ?', 'Franchement ? Je n\'en sais rien.']) + '\nACTION: rien';
    if (/\?\s*$|^(est-ce|tu |t'|as-tu|es-tu)/.test(t)) return pick(Math.random, ['Oui, je crois bien.', 'Non, pas vraiment.', 'Ça dépend des jours !', 'Hmm… plutôt oui.']) + '\nACTION: rien';
    return pick(Math.random, ['Ah bon ? Raconte.', 'Je vois ce que tu veux dire.', 'D\'accord… et donc ?', 'Si tu le dis !']) + '\nACTION: rien';
  },
};
