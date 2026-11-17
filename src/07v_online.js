/* =====================================================================
   Module 07v (v48) : mode en ligne
   - créer une partie (code de 6 caractères + QR code) ou en rejoindre une avec le code, jusqu'à 8 joueurs
   - on se voit bouger en temps réel (à pied : le personnage avec sa tenue ; au volant : sa voiture), nom au-dessus
   - discussion écrite (Entrée), tirs et explosions entre joueurs (JcJ), missions en équipe
     (l'objectif de l'hôte s'affiche chez tous ; mission réussie : chacun touche la moitié de la récompense et tout l'XP)
   - en rejoignant, on apparaît à côté de l'hôte ; sa propre carrière est gardée (argent, voitures, armes)
   Transport : la « room » de la page publiée (claude.ai). Tout passe par la présence de chaque joueur
   (état + derniers événements numérotés), que tout joueur admis peut publier, même en simple lecteur.
   Chaque joueur fait autorité sur lui-même : celui qui est touché retire sa propre vie.
   ===================================================================== */
const ONLINE_MAX = 8;
const QR_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const Online = {
  on: false, room: null, lobby: null, code: '', host: false, me: null, state: 'off', err: '',
  remotes: new Map(), seq: 0, evs: [], chat: [], tSend: 0, crowd: null, lastHitBy: null, objective: null, pendingCode: '',
  /* ---------- connexion ---------- */
  async lobbyRoom() {
    if (this.lobby) return this.lobby;
    if (HEADLESS || typeof window === 'undefined' || !window.claude || !window.claude.use) return null;
    try { this.lobby = await window.claude.use('room'); } catch (e) { this.lobby = null; }
    return this.lobby;
  },
  newCode() { let s = ''; for (let i = 0; i < 6; i++) s += QR_ALPHA[Math.floor(Math.random() * QR_ALPHA.length)]; return s; },
  clean(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); },
  async create() { return this.join(this.newCode(), true); },
  async join(code, asHost) {
    code = this.clean(code);
    if (code.length !== 6) { this.fail('Le code fait 6 caractères (lettres et chiffres).'); return false; }
    if (this.on) await this.leave(true);
    this.state = 'connecting'; this.err = ''; this.ui();
    const L = this.isFile() ? null : await this.lobbyRoom();
    let R;
    if (!L) {   // v48 : fichier HTML : pair-à-pair (PeerJS)
      if (typeof Peer === 'undefined') { this.fail('Le mode en ligne a besoin d\'un navigateur récent (WebRTC) et d\'une connexion internet.'); return false; }
      try { R = await P2PRoom.open(code, !!asHost); }
      catch (e) {
        if (e && e.code === 'taken' && asHost) return this.join(this.newCode(), true);
        this.fail(e && e.code === 'notfound' ? 'Partie introuvable : vérifie le code, que l\'hôte a bien le jeu ouvert, et que vous êtes connectés à internet. Certains réseaux (4G, Wi-Fi d\'école ou d\'entreprise) bloquent le pair-à-pair.' : e && e.code === 'full' ? 'Partie pleine (' + ONLINE_MAX + ' joueurs au maximum).' : 'Connexion impossible (' + ((e && (e.code || e.type)) || 'réseau') + '). Vérifie ta connexion internet.'); return false; }
      this.p2p = true;
    } else {
    this.p2p = false;
    try { R = await L.join('asph-' + code.toLowerCase()); }
    catch (e) { this.fail(e && e.code === 'not_permitted' ? 'Ton compte n\'a pas accès aux parties en ligne sur cette page.' : e && e.code === 'limit_reached' ? 'Trop de parties ouvertes, réessaie dans un instant.' : 'Connexion impossible pour l\'instant (' + ((e && e.code) || 'erreur') + ').'); return false; }
    }
    this.room = R; this.code = code; this.host = !!asHost; this.on = true; this.state = 'on'; this.seq = 0; this.evs = []; this.chat = []; this.joinedAt = performance.now(); this.placed = !!asHost;
    this.init3D();
    this.unsub = R.onPeers((ch) => this.onPeers(ch), (e) => { if (this.room === R) this.fail(e.code === 'host_left' ? 'L\'hôte a quitté la partie.' : e.code === 'full' ? 'Partie pleine (' + ONLINE_MAX + ' joueurs au maximum).' : 'Partie interrompue (' + e.code + ').'); });
    this.sendState(true);
    // partie pleine ? (on laisse 2 s aux autres pour répondre)
    setTimeout(() => { if (this.room !== R) return; const n = R.peers().filter(p => !p.isMe).length; if (n >= ONLINE_MAX && !this.host) { this.leave(true); this.fail('Partie pleine (' + ONLINE_MAX + ' joueurs au maximum).'); } }, 2500);
    UIHooks.toast(asHost ? 'Partie créée : code ' + code : 'Connexion à la partie ' + code + '…');
    this.ui(); return true;
  },
  fail(msg) { this.state = 'error'; this.err = msg; this.on = false; this.ui(); },
  async leave(quiet) {
    if (this.riding) this.stopRide(false);
    if (typeof Party !== 'undefined') { if (Party.mission) Party.mission = null; Party.p = null; Party.invites = []; Party.pending = null; }
    const R = this.room; this.room = null; this.on = false; this.state = 'off'; this.code = ''; this.host = false; this.objective = null;
    if (this.unsub) { try { this.unsub(); } catch (e) { } this.unsub = null; }
    for (const r of this.remotes.values()) this.dropRemote(r); this.remotes.clear();
    if (R) { try { await R.leave(); } catch (e) { } }
    if (!quiet) UIHooks.toast('Tu as quitté la partie en ligne');
    this.ui();
  },
  /* ---------- ce que j'envoie : mon état + mes derniers événements ---------- */
  ev(e) {
    if (!this.on) return; e.i = ++this.seq; e.t = Date.now(); this.evs.push(e);
    const now = Date.now(); this.evs = this.evs.filter(x => now - x.t < (x.k === 'chat' ? 25000 : 4000)).slice(-12);
    this.sendState(true);
  },
  myState(G) {
    const v = G.player, car = G.car, w = Game.mode;
    const m = this.riding ? 4 : w === 'car' ? 1 : w === 'interior' ? 2 : 0;   // 4 : passager dans la voiture d'un autre joueur
    const p = m === 1 ? v.pos : m === 2 && G.exitDoor ? { x: G.exitDoor.x, y: 0, z: G.exitDoor.z } : Foot.pos;
    const yaw = m === 1 ? v.yaw : Foot.yaw || 0;
    const type = (car && car.type) || 'super', col = car && car.mm && car.mm.u ? car.mm.u.uPaint.value.getHex() : (PAINTS[G.paint] || PAINTS[0]).hex;
    const W = Weapons.cur && WEAPONS[Weapons.cur];
    return [m, +p.x.toFixed(2), +(p.y || 0).toFixed(2), +p.z.toFixed(2), +yaw.toFixed(3), +(m === 1 ? v.speed || Math.hypot(v.vel.x, v.vel.z) : Foot.speed || 0).toFixed(2),
      type, col, W && !W.melee ? Weapons.cur : '', Foot.aim ? 1 : 0, Math.round(Weapons.hp), Weapons.downT ? 1 : 0];
  },
  sendState(force) {
    const R = this.room; if (!R || typeof Game === 'undefined' || !Game.player) return;
    const a = Foot.app || {}, s = Career.s || {};
    const pres = { v: 1, ride: this.riding ? this.riding.peer : '', n: String(typeof Profile !== 'undefined' ? Profile.nickname() : (s.name || 'Joueur')).slice(0, 24), lv: Career.level || 1, host: this.host, s: this.myState(Game), ev: this.evs,
      ap: [a.female ? 1 : 0, a.skin, a.hair, a.top, a.bottom, a.sleeve, a.legLow, a.shoes, a.hairStyle || 'short', +(a.height || 1.78).toFixed(2)],
      obj: this.host ? this.hostObjective() : null, inv: typeof Invite !== 'undefined' && Invite.viaLink ? 1 : 0, party: typeof Party !== 'undefined' ? Party.presence() : null };
    R.presence(pres).catch(() => { });
  },
  hostObjective() {
    const busy = (typeof Missions !== 'undefined' && Missions.active) || (typeof Heists !== 'undefined' && Heists.active);
    if (!busy || !Route.dest) return null;
    const t = Missions.active ? (MTYPE[(Missions.active.site || {}).type] || {}).name || 'Mission' : (Heists.active.def && Heists.active.def.title) || 'Coup';
    return { t: String(t).slice(0, 40), x: Math.round(Route.dest.x), z: Math.round(Route.dest.z) };
  },
  /* ---------- ce que je reçois ---------- */
  onPeers(ch) {
    for (const p of ch.left) { const r = this.remotes.get(p.peer); if (r) { this.dropRemote(r); this.remotes.delete(p.peer); if (r.name) this.sys(r.name + ' a quitté la partie'); if (typeof Party !== 'undefined') Party.peerLeft(p.peer); } }
    for (const p of ch.peers) {
      if (p.sameTab) { this.me = p.peer; continue; }
      const pr = p.presence; if (!pr || pr.v !== 1 || !Array.isArray(pr.s)) continue;
      let r = this.remotes.get(p.peer);
      if (!r) { r = { peer: p.peer, lastSeq: 0, pos: new THREE.Vector3(pr.s[1], pr.s[2], pr.s[3]), yaw: pr.s[4], phase: 0, slot: -1, seen: performance.now() }; this.remotes.set(p.peer, r); if (performance.now() - this.joinedAt > 3000) this.sys(String(pr.n || 'Un joueur') + ' a rejoint la partie'); }
      if (r.pres === pr) continue;
      if (pr.ride === this.me && (!r.pres || r.pres.ride !== this.me)) { this.sys(String(pr.n || 'Un joueur') + ' monte avec toi'); }
      if (r.pres && r.pres.ride === this.me && pr.ride !== this.me) this.sys(String(pr.n || 'Un joueur') + ' est descendu');
      r.pres = pr; r.name = String(pr.n || 'Joueur').slice(0, 24); r.lv = +pr.lv || 1; r.host = !!pr.host; r.st = pr.s; r.seen = performance.now();
      if (typeof Party !== 'undefined') Party.syncFrom(r);
      if (r.host) this.objective = pr.obj && isFinite(pr.obj.x) ? { t: String(pr.obj.t || '').slice(0, 40), x: +pr.obj.x, z: +pr.obj.z, by: r.name } : null;
      if (Array.isArray(pr.ev)) for (const e of pr.ev) { if (!e || !(e.i > r.lastSeq)) continue; r.lastSeq = e.i; if (r.firstSync) this.handle(r, e); }
      r.firstSync = true;   // les événements déjà présents à l'arrivée ne sont pas rejoués
    }
    // en arrivant : on apparaît à côté de l'hôte
    if (!this.placed) { const h = [...this.remotes.values()].find(r => r.host && r.st); if (h) { this.placed = true; this.placeNear(h); } }
    this.ui(true);
  },
  handle(r, e) {
    const G = Game;
    if (typeof Party !== 'undefined' && Party.handle(r, e)) return;
    if (e.k === 'chat') { this.addChat(r.name, String(e.m || '').slice(0, 140)); return; }
    if (e.k === 'shot' && Array.isArray(e.a) && Array.isArray(e.b)) {
      const a = new THREE.Vector3(e.a[0], e.a[1], e.a[2]), b = new THREE.Vector3(e.b[0], e.b[1], e.b[2]);
      if (a.distanceTo(G.focusPos()) < 260) { GunFx.shot(a, b, true); if (Sfx.shot) Sfx.shot(e.w || 'pistol', a.distanceTo(G.camera.position), !!e.q); }
      return;
    }
    if (e.k === 'hit' && e.to === this.me) {
      const from = { x: r.pos.x, y: 0, z: r.pos.z }, dmg = clamp(+e.d || 0, 0, 200);
      this.lastHitBy = { name: r.name, peer: r.peer, t: performance.now() };
      if (Game.mode === 'car') { G.player.health = Math.max(0, G.player.health - dmg * 0.35); Cam.shake(0.25); }
      else Weapons.playerHit(G, dmg, from);
      return;
    }
    if (e.k === 'boom' && Array.isArray(e.p)) {
      const [x, y, z] = e.p; if (Math.hypot(x - G.focusPos().x, z - G.focusPos().z) > 400) return;
      const wr = Wanted.report, wg = Wanted.gunfire; Wanted.report = () => { }; Wanted.gunfire = () => { };
      Arsenal._remote = true; this.lastHitBy = { name: r.name, peer: r.peer, t: performance.now() };
      try { Arsenal.explode(G, x, y, z, clamp(+e.r || 6, 1, 12), clamp(+e.d || 100, 0, 300)); } finally { Arsenal._remote = false; Wanted.report = wr; Wanted.gunfire = wg; }
      return;
    }
    if (e.k === 'down') { this.sys(e.by ? r.name + ' a été éliminé par ' + String(e.by).slice(0, 24) : r.name + ' est à terre'); if (e.byPeer === this.me) { UIHooks.toast('Tu as éliminé ' + r.name); Career.earn && Career.earn(0, 60, 'Joueur éliminé'); } return; }
    if (e.k === 'mdone' && r.host) {
      const money = Math.max(0, Math.round((+e.m || 0) / 2)), xp = Math.max(0, Math.round(+e.x || 0));
      if (Math.hypot(r.pos.x - G.focusPos().x, r.pos.z - G.focusPos().z) < 1500) { Career.earn(money, xp, 'Mission en équipe : ' + String(e.t || '').slice(0, 40)); this.sys('Mission réussie par l\'équipe : +' + fmtEur(money) + ' · +' + xp + ' XP'); }
      else this.sys(r.name + ' a réussi « ' + String(e.t || '').slice(0, 40) + ' » (trop loin pour toucher ta part)');
    }
  },
  /* ---------- hooks du jeu ---------- */
  shot(a, b, k, quiet) { if (this.on) this.ev({ k: 'shot', a: [+a.x.toFixed(1), +a.y.toFixed(1), +a.z.toFixed(1)], b: [+b.x.toFixed(1), +b.y.toFixed(1), +b.z.toFixed(1)], w: k, q: quiet ? 1 : 0 }); },
  hitRemote(r, dmg) { if (this.on && r && r.peer) this.ev({ k: 'hit', to: r.peer, d: Math.round(dmg) }); },
  boom(x, y, z, R, D) { if (this.on && !Arsenal._remote) this.ev({ k: 'boom', p: [+x.toFixed(1), +y.toFixed(1), +z.toFixed(1)], r: R, d: D }); },
  playerDown() {
    if (!this.on) return; const h = this.lastHitBy && performance.now() - this.lastHitBy.t < 6000 ? this.lastHitBy : null;
    this.ev({ k: 'down', by: h ? h.name : '', byPeer: h ? h.peer : '' }); if (h) this.sys(h.name + ' t\'a éliminé');
  },
  missionDone(title, money, xp) { if (this.on && this.host) this.ev({ k: 'mdone', t: String(title || '').slice(0, 40), m: Math.round(money || 0), x: Math.round(xp || 0) }); },
  say(txt) {
    txt = String(txt || '').replace(/[\u0000-\u001f\u007f​-‏‪-‮⁠-⁯]/g, '').trim().slice(0, 140); if (!txt || !this.on) return;
    this.ev({ k: 'chat', m: txt }); this.addChat((Career.s && Career.s.name) || 'Moi', txt, true);
  },
  /* cibles pour les balles (Ballistics.cast) : les joueurs à pied, et ceux au volant (habitacle) */
  targets() { const out = []; if (!this.on) return out; for (const r of this.remotes.values()) if (r.st && r.st[0] !== 2 && !r.st[11]) out.push(r); return out; },
  /* ---------- rendu des autres joueurs ---------- */
  init3D() {
    if (HEADLESS || this.crowd || typeof Game === 'undefined' || !Game.scene) return;
    this.crowd = new CrowdRenderer(ONLINE_MAX, true); Game.scene.add(this.crowd.group);
  },
  appOf(r) {
    const ap = r.pres && Array.isArray(r.pres.ap) ? r.pres.ap : [];
    let h = 0; for (const c of r.peer) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const a = makeAppearance(h % 100000);
    const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
    Object.assign(a, { rb: -1, female: !!ap[0], skin: num(ap[1], a.skin), hair: num(ap[2], a.hair), top: num(ap[3], a.top), bottom: num(ap[4], a.bottom), sleeve: num(ap[5], a.sleeve), legLow: num(ap[6], a.legLow), shoes: num(ap[7], a.shoes),
      hairStyle: ['short', 'long', 'bun', 'curly', 'none'].includes(ap[8]) ? ap[8] : 'short', height: clamp(num(ap[9], 1.78), 1.5, 2.0), skirt: false, backpack: false, bag: false, phone: false, hat: null, police: false });
    return a;
  },
  dropRemote(r) {
    if (r.slot >= 0 && this.crowd) { this.crowd.release(r.slot); r.slot = -1; }
    if (r.car && r.car.root && r.car.root.parent) r.car.root.parent.remove(r.car.root); r.car = null;
    if (r.tag && r.tag.parent) r.tag.parent.remove(r.tag); r.tag = null;
  },
  carFor(r, type, col) {
    const key = type + ':' + col; if (r.car && r.carKey === key) return r.car;
    if (r.car && r.car.root && r.car.root.parent) r.car.root.parent.remove(r.car.root);
    let c;
    try {
      if (type === 'super' || !CAR_TYPES[type]) { c = buildSupercar(col); c.cgZ = 0; }
      else { const mm = makeCarMesh(type, col); carMeshLOD(mm, 0); c = PlayerCars.visual(type, mm); }
    } catch (e) { c = null; }
    r.car = c; r.carKey = key; if (c && c.root) Game.scene.add(c.root); return c;
  },
  tagFor(r) {
    const txt = r.name + (r.host ? ' ★' : '');
    if (r.tag && r.tagTxt === txt) return r.tag;
    if (r.tag && r.tag.parent) r.tag.parent.remove(r.tag);
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
    g.font = '700 30px Inter, Arial, sans-serif'; const w = Math.min(248, g.measureText(txt).width + 28);
    g.fillStyle = 'rgba(14,16,20,0.72)'; g.beginPath(); if (g.roundRect) g.roundRect((256 - w) / 2, 8, w, 46, 23); else g.rect((256 - w) / 2, 8, w, 46); g.fill();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 128, 32, 236);
    const tex = new THREE.CanvasTexture(cv); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sp.scale.set(2.4, 0.6, 1); sp.renderOrder = 999; Game.scene.add(sp); r.tag = sp; r.tagTxt = txt; return sp;
  },
  update(dt, G) {
    if (!this.on) return;
    this.tSend -= dt; if (this.tSend <= 0) { this.tSend = 0.1; this.sendState(); }
    if (!this.crowd) this.init3D(); const R3 = !!this.crowd;   // sans rendu (tests) : positions suivies quand même
    const now = performance.now();
    for (const r of this.remotes.values()) {
      const s = r.st; if (!s) continue;
      const m = s[0], tx = s[1], ty = s[2], tz = s[3];
      // lissage vers l'état reçu (+ un peu d'anticipation avec la vitesse)
      const far = Math.hypot(tx - r.pos.x, tz - r.pos.z) > 25;
      if (far) r.pos.set(tx, ty, tz); else { const k = damp(10, dt); r.pos.x = lerp(r.pos.x, tx, k); r.pos.y = lerp(r.pos.y, ty, k); r.pos.z = lerp(r.pos.z, tz, k); }
      r.yaw = far ? s[4] : lerpAngle(r.yaw, s[4], damp(10, dt));
      const inside = m === 2 || m === 4, inCar = m === 1, stale = false;   // un joueur immobile ne renvoie rien : il reste affiché jusqu'à son départ (« left »)
      // voiture
      if (R3 && inCar && !stale) {
        const c = this.carFor(r, String(s[6] || 'super'), +s[7] || 0x8b8f94);
        if (c && c.root) { const f = fwdOf(r.yaw), cg = c.cgZ || 0; c.root.visible = true; c.root.position.set(r.pos.x - f.x * cg, r.pos.y, r.pos.z - f.z * cg); c.root.rotation.set(0, r.yaw, 0); if (c.mm) { c.mm.u.uHead.value = CarPool.night * 2.4; c.mm.u.uTail.value = 0.15 + CarPool.night * 0.9; } }
      } else if (R3 && r.car && r.car.root) r.car.root.visible = false;
      // personnage à pied
      if (!R3) continue;
      if (!inCar && !inside && !stale) {
        if (r.slot < 0) { r.app = this.appOf(r); r.slot = this.crowd.alloc(r.app); r.P = { x: 0, y: 0, z: 0, yaw: 0, fall: 0, mode: 'idle', phase: 0, amp: 0, headYaw: 0, gesture: 0, t: 0, lean: 0, nod: 0 }; }
        if (r.slot >= 0) {
          const P = r.P, spd = +s[5] || 0, gun = s[8] && WEAPONS[s[8]];
          r.phase += dt * gaitRate(spd, r.app.height, r.app.stride);
          r.app.armed = !!gun; r.app.gunOut = !!gun; r.app.gunLong = gun && gun.long ? gun.long : 0;
          Object.assign(P, { x: r.pos.x, y: r.pos.y, z: r.pos.z, yaw: r.yaw, fall: s[11] ? 1 : 0, phase: r.phase, speed: spd, mode: spd > 0.06 && !s[11] ? 'walk' : 'idle', aim: s[9] && gun ? 1 : 0, draw: gun ? 1 : 0, hands: 0, rag: null }); P.t += dt;
          poseHuman(this.crowd, r.slot, r.app, P);
        }
      } else if (r.slot >= 0) { this.crowd.release(r.slot); r.slot = -1; }
      // nom au-dessus
      const tag = this.tagFor(r); tag.visible = !inside && !stale; tag.position.set(r.pos.x, r.pos.y + (inCar ? 2.1 : (s[11] ? 0.8 : 2.15)), r.pos.z);
    }
    if (R3) this.crowd.commit();
    this.updateRide(dt, G);
    if (this.chatDirty) this.renderChat();
  },
  placeNear(h) {
    const G = Game, s = h.st; if (!s || !G.player) return;
    const yaw = s[4], rx = Math.cos(yaw), rz = -Math.sin(yaw), x = s[1] + rx * 3.2, z = s[3] + rz * 3.2;
    try {
      if (G.mode === 'interior') G.exitBuilding();
      Streamer.update(x, z, 0, true);
      if (G.mode === 'car') { G.player.setPose(x, z, yaw); if (G.player.vel) G.player.vel.set(0, 0, 0); }
      else { Foot.pos.set(x, World.heightAt(x, z), z); Foot.yaw = yaw; Cam.footYaw = yaw; Foot.vel = null; }
      UIHooks.toast('Tu es à côté de ' + h.name);
    } catch (e) { }
  },
  /* ---------- passager : monter dans la voiture d'un autre joueur ---------- */
  riding: null,
  rideCandidate(G) {
    if (!this.on || this.riding || G.mode !== 'foot' || Weapons.downT) return null;
    let best = null, bd = 4.2;
    for (const r of this.remotes.values()) {
      const s = r.st; if (!s || s[0] !== 1 || Math.abs(+s[5] || 0) > 4) continue;
      const seated = [...this.remotes.values()].filter(o => o.pres && o.pres.ride === r.peer).length; if (seated >= 3) continue;
      const d = Math.hypot(r.pos.x - Foot.pos.x, r.pos.z - Foot.pos.z); if (d < bd) { bd = d; best = r; }
    }
    return best;
  },
  rideLabel(G) { if (this.riding) return 'Descendre de la voiture de ' + this.riding.name; const r = this.rideCandidate(G); return r ? 'Monter en passager avec ' + r.name : ''; },
  actRide(G) {
    if (this.riding) { this.stopRide(true); return true; }
    const r = this.rideCandidate(G); if (!r) return false;
    this.riding = r; this.rideSide = 1; Foot.vel = null;
    if (Foot.model) Foot.model.visible = false;
    UIHooks.toast('Passager avec ' + r.name + ' — E pour descendre'); this.sendState(true); return true;
  },
  updateRide(dt, G) {
    const r = this.riding; if (!r) return;
    if (!this.remotes.has(r.peer) || !r.st || r.st[0] !== 1 || G.mode !== 'foot' || Weapons.downT) { this.stopRide(true, r.st && r.st[0] !== 1 ? r.name + ' est sorti de la voiture' : ''); return; }
    // assis à droite du conducteur : on suit la voiture, on peut tirer par la fenêtre
    const yaw = r.yaw, rx = Math.cos(yaw), rz = -Math.sin(yaw);
    Foot.pos.set(r.pos.x - rx * 0.45, r.pos.y + 0.35, r.pos.z - rz * 0.45); Foot.vel = null;
    if (Foot.model) Foot.model.visible = false;
    if (Math.abs(Foot.yaw - yaw) > 0.01 && !Foot.aim) Foot.yaw = lerpAngle(Foot.yaw, yaw, damp(4, dt));
  },
  stopRide(place, msg) {
    const r = this.riding; this.riding = null;
    if (Foot.model) Foot.model.visible = true;
    if (r && place) { const yaw = r.yaw, rx = Math.cos(yaw), rz = -Math.sin(yaw), x = r.pos.x - rx * 2.0, z = r.pos.z - rz * 2.0; Foot.pos.set(x, World.heightAt(x, z), z); Foot.vel = null; }
    if (msg) UIHooks.toast(msg); else if (r) UIHooks.toast('Tu es descendu');
    this.sendState(true);
  },
  /* ---------- carte ---------- */
  drawMini(g, T, dpr) {
    if (!this.on) return;
    for (const r of this.remotes.values()) { if (!r.st) continue; const [a, b] = T(r.pos.x, r.pos.z); g.fillStyle = r.host ? '#ffb020' : '#2ecc71'; g.strokeStyle = '#fff'; g.lineWidth = 2 * dpr; g.beginPath(); g.arc(a, b, 5 * dpr, 0, 7); g.fill(); g.stroke(); }
    if (this.objective && !this.host) { const [a, b] = T(this.objective.x, this.objective.z); g.fillStyle = '#ff3b8a'; g.strokeStyle = '#fff'; g.lineWidth = 2 * dpr; g.beginPath(); g.arc(a, b, 6 * dpr, 0, 7); g.fill(); g.stroke(); }
  },
  drawBig(g, sx, sy, dpr) {
    if (!this.on) return;
    g.font = `700 ${12 * dpr}px Inter, sans-serif`; g.textAlign = 'center';
    for (const r of this.remotes.values()) { if (!r.st) continue; const a = sx(r.pos.x), b = sy(r.pos.z); g.fillStyle = r.host ? '#ffb020' : '#2ecc71'; g.strokeStyle = '#fff'; g.lineWidth = 2.5 * dpr; g.beginPath(); g.arc(a, b, 7 * dpr, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#111'; g.fillText(r.name, a, b - 12 * dpr); }
    if (this.objective && !this.host) { const a = sx(this.objective.x), b = sy(this.objective.z); g.fillStyle = '#ff3b8a'; g.strokeStyle = '#fff'; g.lineWidth = 2.5 * dpr; g.beginPath(); g.arc(a, b, 9 * dpr, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#111'; g.fillText('Mission : ' + this.objective.t, a, b - 14 * dpr); }
  },
  /* ---------- discussion ---------- */
  addChat(who, txt, mine) { this.chat.push({ who, txt, mine: !!mine, t: performance.now() }); if (this.chat.length > 30) this.chat.shift(); this.chatDirty = true; if (!mine && !HEADLESS && Sfx.tick) Sfx.tick(0); },
  sys(txt) { this.chat.push({ who: '', txt, sys: true, t: performance.now() }); if (this.chat.length > 30) this.chat.shift(); this.chatDirty = true; },
  renderChat() {
    this.chatDirty = false; if (HEADLESS || typeof document === 'undefined') return;
    const el = document.getElementById('onchat-log'); if (!el) return;
    const box = document.getElementById('onchat'), open = box && box.classList.contains('typing'), now = performance.now();
    const L = this.chat.filter(c => open || now - c.t < 12000).slice(-7);
    el.innerHTML = ''; for (const c of L) { const d = document.createElement('div'); d.className = c.sys ? 'sys' : c.mine ? 'me' : ''; if (c.who) { const b = document.createElement('b'); b.textContent = c.who + ' '; d.appendChild(b); } d.appendChild(document.createTextNode(c.txt)); el.appendChild(d); }
    if (box) box.classList.toggle('on', this.on && (L.length > 0 || open));
    clearTimeout(this._ct); this._ct = setTimeout(() => this.renderChat(), 2000);
  },
  openChat() {
    if (!this.on || HEADLESS) return; const box = document.getElementById('onchat'), inp = document.getElementById('onchat-in'); if (!box || !inp) return;
    box.classList.add('typing', 'on'); inp.value = ''; inp.focus(); this.renderChat();
  },
  closeChat() { const box = document.getElementById('onchat'), inp = document.getElementById('onchat-in'); if (box) box.classList.remove('typing'); if (inp) inp.blur(); this.renderChat(); },
  /* ---------- QR code ---------- */
  isFile() { try { return typeof location !== 'undefined' && (location.protocol === 'file:' || !(window.claude && window.claude.use)); } catch (e) { return true; } },
  link() {
    if (this.p2p || this.isFile()) return 'VYRAZE ' + this.code;   // fichier HTML : le QR code donne le code à taper
    let base = 'https://claude.ai/artifact/XmamNP4swCZgapDFMMSvmr';
    return base + '#rejoindre=' + this.code;
  },
  qrSVG(text) {
    if (typeof qrcode === 'undefined') return '';
    try { const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let p = '';
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) p += 'M' + (x + 2) + ' ' + (y + 2) + 'h1v1h-1z';
      return '<svg viewBox="0 0 ' + (n + 4) + ' ' + (n + 4) + '" shape-rendering="crispEdges" role="img" aria-label="QR code de la partie"><rect width="100%" height="100%" fill="#fff"/><path d="' + p + '" fill="#111"/></svg>'; }
    catch (e) { return ''; }
  },
  /* code dans le lien (QR scanné) : #rejoindre=XXXXXX, ?rejoindre=XXXXXX */
  codeFromUrl() {
    try { const s = (location.hash || '') + '&' + (location.search || '') + '&' + (document.referrer || ''); const m = s.match(/rejoindre=([A-Za-z0-9]{6})/); return m ? this.clean(m[1]) : ''; } catch (e) { return ''; }
  },
  /* ---------- interface : panneau « En ligne » (accueil + menu pause) ---------- */
  panelHTML(where) {
    const players = [...this.remotes.values()].filter(r => r.st);
    if (this.on) {
      const P = typeof Game !== 'undefined' && Game.player ? Game.focusPos() : { x: 0, z: 0 };
      return `<div class="on-code"><div><span>Code de la partie</span><b>${this.code}</b><small>${this.host ? 'Tu es l\'hôte' : 'Tu as rejoint la partie'} · ${players.length + 1} / ${ONLINE_MAX} joueurs</small></div><div class="on-qr">${this.qrSVG(this.link())}</div></div>
        <div class="on-list"><div class="on-p me"><b>${esc((Career.s && Career.s.name) || 'Toi')}</b><span>Toi${this.host ? ' · hôte' : ''}</span></div>${players.map(r => `<div class="on-p"><b>${esc(r.name)}</b><span>Niv. ${r.lv}${r.host ? ' · hôte' : ''} · ${r.st[0] === 1 ? 'au volant' : r.st[0] === 2 ? 'dans un bâtiment' : 'à pied'} · ${fmtDist(Math.hypot(r.pos.x - P.x, r.pos.z - P.z))}</span>${typeof Party !== 'undefined' && !Party.inParty(r.peer) && (!Party.p || Party.isLeader()) ? `<button type="button" class="ghost pt-invb" data-pt="inv" data-p="${esc(r.peer)}">Inviter</button>` : ''}</div>`).join('')}</div>
        ${typeof Party !== 'undefined' ? Party.html() : ''}
        ${this.objective && !this.host ? '<p class="on-obj">Mission de ' + esc(this.objective.by) + ' : ' + esc(this.objective.t) + ' (point rose sur la carte)</p>' : ''}
        <div class="on-acts"><button type="button" class="act" data-on="chat">Écrire (Entrée)</button><button type="button" class="act" data-on="copy">${this.p2p ? 'Copier le code' : 'Copier le lien'}</button><button type="button" class="act warn" data-on="leave">Quitter la partie</button></div>
        <p class="on-help">${this.p2p ? 'Pour inviter : ton pote ouvre ' + (typeof location !== 'undefined' && location.protocol === 'file:' ? 'son fichier du jeu (même version)' : 'le jeu à la même adresse') + ', puis « En ligne » et tape le code (le QR code scanné avec un téléphone affiche le code). Garde le jeu ouvert : si l\'hôte quitte, la partie s\'arrête.' : 'Pour inviter : ton pote ouvre ce jeu (page partagée avec lui), puis « En ligne » et tape le code, ou scanne le QR code avec son téléphone.'}</p>`;
    }
    const pre = this.pendingCode || '';
    return `${this.state === 'error' ? '<p class="on-err">' + esc(this.err) + '</p>' : ''}${this.state === 'connecting' ? '<p class="on-help">Connexion…</p>' : ''}
      <div class="on-two"><div class="on-box"><h3>Créer une partie</h3><p>Tu reçois un code et un QR code à donner à tes potes (jusqu'à ${ONLINE_MAX} joueurs).</p><button type="button" class="act main" data-on="create">Créer</button></div>
      <form class="on-box" data-on-form="1"><h3>Rejoindre</h3><p>Tape le code de 6 caractères de ton pote.</p><input class="on-in" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC123" value="${esc(pre)}"><button type="submit" class="act main">Rejoindre</button></form></div>
      <p class="on-help">En ligne, tu gardes ta carrière : ce que tu gagnes reste à toi. Les joueurs peuvent se tirer dessus. Quand l'hôte réussit une mission, chaque joueur proche touche la moitié de la récompense et tout l'XP.</p>`;
  },
  bind(host, where) {
    host.querySelectorAll('[data-on]').forEach(b => b.onclick = () => {
      const a = b.dataset.on;
      if (a === 'create') this.create();
      if (a === 'leave') this.leave();
      if (a === 'chat') { if (where === 'menu' && typeof UI !== 'undefined') UI.toggleMenu(); setTimeout(() => this.openChat(), 60); }
      if (a === 'copy') { try { navigator.clipboard.writeText(this.p2p ? this.code : this.link()).then(() => UIHooks.toast(this.p2p ? 'Code copié' : 'Lien copié')); } catch (e) { UIHooks.toast(this.link()); } }
    });
    if (typeof Party !== 'undefined') Party.bind(host);
    const f = host.querySelector('[data-on-form]'); if (f) f.onsubmit = (e) => { e.preventDefault(); this.join(f.querySelector('input').value, false); };
  },
  ui(light) {
    if (HEADLESS || typeof document === 'undefined') return;
    const now = performance.now(); if (light && now - (this._uiT || 0) < 1000) return; this._uiT = now;
    for (const [id, where] of [['on-start', 'start'], ['set-online', 'menu']]) {
      const el = document.getElementById(id); if (!el) continue;
      const act = document.activeElement; if (act && el.contains(act) && act.tagName === 'INPUT') continue;   // ne pas effacer une saisie en cours
      el.innerHTML = this.panelHTML(where); this.bind(el, where);
    }
    const pill = document.getElementById('onpill'); if (pill) { pill.hidden = !this.on; if (this.on) pill.textContent = 'En ligne · ' + (this.remotes.size + 1) + ' joueur' + (this.remotes.size ? 's' : '') + ' · ' + this.code; }
  },
  initUI() {
    if (HEADLESS || typeof document === 'undefined') return;
    this.pendingCode = this.codeFromUrl();
    const inp = document.getElementById('onchat-in');
    if (inp) inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); this.say(inp.value); inp.value = ''; this.closeChat(); } else if (e.key === 'Escape') { e.preventDefault(); this.closeChat(); } });
    const sb = document.getElementById('onchat-send'); if (sb) sb.onclick = () => { this.say(inp.value); inp.value = ''; this.closeChat(); };
    const pill = document.getElementById('onpill'); if (pill) pill.onclick = () => this.openChat();
    this.ui();
    if (this.pendingCode) setTimeout(() => UIHooks.toast('Code de partie détecté : ' + this.pendingCode + ' — « En ligne » pour rejoindre'), 1500);
  },
};

/* ---------- v48 : pair-à-pair pour le fichier HTML (PeerJS, MIT) ----------
   Étoile : l'hôte a l'identifiant « asphalte48-<code> », chaque joueur s'y connecte ; l'hôte relaie à tous
   les présences (même format que la room de la page publiée). Mise en relation par le serveur gratuit de PeerJS,
   puis échange direct (STUN, et relais TURN de PeerJS si le réseau l'exige). */
const P2PRoom = {
  open(code, asHost) {
    return new Promise((resolve, reject) => {
      const hostId = 'asphalte48-' + code.toLowerCase();
      const R = { peer: null, conns: new Map(), pres: new Map(), myId: null, handlers: [], errs: [], closed: false, mine: null, host: asHost };
      let done = false; const ok = () => { if (!done) { done = true; clearTimeout(to); resolve(api); } }, ko = (e) => { if (!done) { done = true; clearTimeout(to); try { R.peer && R.peer.destroy(); } catch (x) { } reject(e); } };
      const to = setTimeout(() => ko({ code: asHost ? 'timeout' : 'notfound' }), 25000);
      const list = () => { const out = []; if (R.myId) out.push({ peer: R.myId, sameTab: true, isMe: true, presence: R.mine || {} }); for (const [id, p] of R.pres) out.push({ peer: id, sameTab: false, isMe: false, presence: p }); return out; };
      const fire = (joined, left, updated) => { const ch = { peers: list(), joined: joined || [], left: left || [], updated: updated || [] }; for (const h of R.handlers) { try { h(ch); } catch (e) { } } };
      const setP = (id, p) => { if (!id || id === R.myId || !p || typeof p !== 'object') return; const isNew = !R.pres.has(id); R.pres.set(id, p); const e = { peer: id, sameTab: false, presence: p }; fire(isNew ? [e] : [], [], isNew ? [] : [e]); };
      const drop = (id) => { if (!R.pres.has(id)) return; const p = R.pres.get(id); R.pres.delete(id); fire([], [{ peer: id, presence: p }], []); };
      const endWith = (code) => { if (R.closed) return; R.closed = true; R.endCode = code; for (const f of R.errs) { try { f({ code, message: code }); } catch (e) { } } };
      const send = (c, m) => { try { if (c.open) c.send(m); } catch (e) { } };
      const api = {
        presence(p) { R.mine = p; if (asHost) { for (const c of R.conns.values()) send(c, { t: 'p', id: R.myId, p }); } else { const c = R.conns.get(hostId); if (c) send(c, { t: 'p', p }); } return Promise.resolve(); },
        peers() { return list(); },
        onPeers(h, onErr) { R.handlers.push(h); if (onErr) { R.errs.push(onErr); if (R.endCode) setTimeout(() => onErr({ code: R.endCode, message: R.endCode }), 0); } setTimeout(() => h({ peers: list(), joined: list(), left: [], updated: [] }), 0); return () => { R.handlers = R.handlers.filter(x => x !== h); }; },
        leave() { R.closed = true; try { for (const c of R.conns.values()) c.close(); R.peer.destroy(); } catch (e) { } return Promise.resolve(); },
      };
      let peer;
      const po = Object.assign({ debug: 0 }, (typeof window !== 'undefined' && window.__peerOpts) || {});   // __peerOpts : serveur de test local
      try { peer = asHost ? new Peer(hostId, po) : new Peer(po); } catch (e) { ko({ code: 'webrtc' }); return; }
      R.peer = peer;
      peer.on('error', (e) => { const t = e && e.type; if (t === 'unavailable-id') ko({ code: 'taken' }); else if (t === 'peer-unavailable') ko({ code: 'notfound' }); else if (!done) ko({ code: t || 'network' }); else if (t === 'network' || t === 'server-error' || t === 'socket-error') { /* serveur de mise en relation perdu : les connexions directes continuent */ } });
      peer.on('open', (id) => {
        R.myId = id;
        if (asHost) { ok(); return; }
        const c = peer.connect(hostId, { reliable: true, serialization: 'json' }); R.conns.set(hostId, c);
        c.on('open', () => { ok(); if (R.mine) send(c, { t: 'p', p: R.mine }); });
        c.on('data', (m) => { if (!m || typeof m !== 'object') return; if (m.t === 'p') setP(String(m.id || ''), m.p); else if (m.t === 'left') drop(String(m.id || '')); else if (m.t === 'full') { ko({ code: 'full' }); endWith('full'); } });
        c.on('close', () => { if (!done) ko({ code: 'notfound' }); else endWith('host_left'); });
        c.on('error', () => { });
      });
      if (asHost) peer.on('connection', (c) => {
        c.on('open', () => {
          if (R.conns.size >= ONLINE_MAX - 1) { send(c, { t: 'full' }); setTimeout(() => { try { c.close(); } catch (e) { } }, 400); return; }
          R.conns.set(c.peer, c);
          if (R.mine) send(c, { t: 'p', id: R.myId, p: R.mine });
          for (const [id, p] of R.pres) send(c, { t: 'p', id, p });
        });
        c.on('data', (m) => {
          if (!m || typeof m !== 'object' || m.t !== 'p' || !R.conns.has(c.peer)) return;
          if (JSON.stringify(m.p || {}).length > 4096) return;
          setP(c.peer, m.p);
          for (const [id, o] of R.conns) if (id !== c.peer) send(o, { t: 'p', id: c.peer, p: m.p });
        });
        c.on('close', () => { if (!R.conns.has(c.peer)) return; R.conns.delete(c.peer); drop(c.peer); for (const o of R.conns.values()) send(o, { t: 'left', id: c.peer }); });
        c.on('error', () => { });
      });
    });
  },
};
