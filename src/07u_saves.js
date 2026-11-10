/* =====================================================================
   Module 07u (v47) : sauvegarde de carrière
   - plusieurs carrières (un personnage chacune), chacune avec sa sauvegarde automatique
   - on retrouve tout en relançant : argent, niveau, voitures, biens, armes ET la situation exacte
     (où l'on est : rue, intérieur, commissariat, hôpital ; à pied ou au volant ; la voiture conduite
     ou garée, ses bosses, pneus crevés, vitres ; vie, gilet, endurance, arme en main et munitions)
   - stockage : sur l'appareil (localStorage) et en ligne, lié au compte, sur la page publiée
     (base de données de l'Artifact, dossier privé de chaque joueur) : même carrière sur iPad et ordinateur.
     En cas de conflit, la sauvegarde la plus récente l'emporte.
   ===================================================================== */
const SAVE_IDX = 'asphalte.careers', SAVE_ACTIVE = 'asphalte.active', SAVE_PFX = 'asphalte.career.';
const SaveSys = {
  index: [], activeId: null, cloud: { state: 'off', uid: null, db: null, lastOk: 0, busy: false, pending: false, t: 0 },
  ls() { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } },
  readIdx() { const L = this.ls(); if (!L) return []; try { const v = JSON.parse(L.getItem(SAVE_IDX) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } },
  writeIdx() { const L = this.ls(); if (!L) return; try { L.setItem(SAVE_IDX, JSON.stringify(this.index)); if (this.activeId) L.setItem(SAVE_ACTIVE, this.activeId); } catch (e) { } },
  readCareer(id) { const L = this.ls(); if (!L) return null; try { const d = JSON.parse(L.getItem(SAVE_PFX + id) || 'null'); return d && d.v === 1 ? d : null; } catch (e) { return null; } },
  newId() { return 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); },
  meta(s) {
    const w = s.world || {};
    return { id: s.id, name: s.name || 'Carrière', updated: s.updated || 0, level: Career.levelOf(s.xp || 0).L, money: Math.round(s.money || 0), place: w.place || 'Centre-ville', play: Math.round(s.play || 0), car: w.car && w.car.type ? (w.car.type === 'super' ? 'Fulmine Saetta' : (CAR_TYPES[w.car.type] || {}).name || '') : '' };
  },
  /* au lancement : migration de l'ancienne sauvegarde unique, puis carrière active */
  boot(fresh) {
    this.index = this.readIdx();
    const L = this.ls();
    if (!this.index.length && L) {
      let old = null; try { old = JSON.parse(L.getItem(SAVE_KEY) || 'null'); } catch (e) { }
      if (old && old.v === 1) { const s = Object.assign(fresh, old); s.id = this.newId(); s.name = 'Ma carrière'; s.updated = Date.now(); this.store(s); this.activeId = s.id; this.writeIdx(); return s; }
    }
    this.activeId = (L && L.getItem(SAVE_ACTIVE)) || (this.index[0] && this.index[0].id) || null;
    const s = this.activeId ? this.readCareer(this.activeId) : null;
    if (s) return Object.assign(fresh, s);
    fresh.id = this.newId(); fresh.name = 'Ma carrière'; fresh.updated = 0; this.activeId = fresh.id;
    if (typeof SaveSchema !== 'undefined') SaveSchema.stampNew(fresh);
    return fresh;
  },
  store(s) {
    const L = this.ls(); if (!L) return false;
    try { L.setItem(SAVE_PFX + s.id, JSON.stringify(s)); } catch (e) { return false; }
    const m = this.meta(s), i = this.index.findIndex(e => e.id === s.id); if (i >= 0) this.index[i] = m; else this.index.unshift(m);
    this.index.sort((a, b) => (b.updated || 0) - (a.updated || 0)); this.writeIdx(); return true;
  },
  /* ---------- la situation du joueur ---------- */
  placeName(G) {
    if (G.mode === 'interior' && G.interior) return G.interior.b && Home.is(G.interior.b) ? 'Ton studio' : (G.interior.title || 'Intérieur').split(' — ')[0];
    const P = G.focusPos(); return typeof Minds !== 'undefined' && Minds.placeName ? Minds.placeName(P.x, P.z) : 'En ville';
  },
  capture(s) {
    const G = typeof Game !== 'undefined' ? Game : null; if (!G || !G.started || !G.player) return;
    if ((typeof Arrest !== 'undefined' && Arrest.on) || (typeof Weapons !== 'undefined' && Weapons.downT) || G.entering || G.mode === 'plane' || G.mode === 'boat') return;   // situations transitoires : on garde la dernière bonne
    const v = G.player, car = G.car, type = (car && car.type) || 'super', w = {};
    w.mode = G.mode === 'interior' ? 'interior' : G.mode === 'car' ? 'car' : 'foot';
    w.foot = { x: +Foot.pos.x.toFixed(2), z: +Foot.pos.z.toFixed(2), yaw: +(Foot.yaw || 0).toFixed(3) };
    const paint = car && car.mm && car.mm.u ? car.mm.u.uPaint.value.getHex() : null;
    w.car = { type, color: paint, paint: G.paint, ownId: v.ownId || null, x: +v.pos.x.toFixed(2), z: +v.pos.z.toFixed(2), yaw: +v.yaw.toFixed(3), health: Math.round(v.health), eng: v.eng === undefined ? 1 : +v.eng.toFixed(3) };
    { const grp = car && (car.root || (car.mm && car.mm.group)), D = grp && grp.userData && grp.userData.dmg;
      if (D) { w.car.tflat = D.tflat.slice(); w.car.glass = D.glass.slice(); if (D.cr && D.cr.log) w.car.log = D.cr.log.slice(-24); } }
    if (w.mode === 'interior' && G.exitDoor && G.interior) { w.inside = { bid: G.exitDoor.b.id, dx: +G.exitDoor.x.toFixed(1), dz: +G.exitDoor.z.toFixed(1), lx: +Foot.pos.x.toFixed(2), lz: +Foot.pos.z.toFixed(2), y: +(Foot.pos.y || 0).toFixed(2) }; }
    w.hp = Math.round(Weapons.hp); w.stam = Math.round(Foot.stam === undefined ? 100 : Foot.stam); w.weapon = Weapons.cur || ''; w.clip = Weapons.clip || 0;
    if (typeof MyCars !== 'undefined') MyCars.capture(s);   // v51 : voitures garées
    { const pn = String(this.placeName(G) || ''); w.place = pn.charAt(0).toUpperCase() + pn.slice(1); }
    s.world = w;
  },
  /* remet le joueur dans la situation enregistrée (au lancement, ou en chargeant une autre carrière) */
  restoreWorld(G) {
    const w = Career.s.world; if (!w || !w.car) return false;
    try {
      Wanted.clear(); if (Missions.active) Missions.abort && Missions.abort(G); if (Heists.active) Heists.abort(G);
      const c = w.car;
      Streamer.update(c.x, c.z, 0, true);
      if (G.mode === 'interior') G.exitBuilding();
      this.makeCar(G, c);
      // dégâts de la voiture
      const grp = G.car.root || (G.car.mm && G.car.mm.group);
      G.player.health = c.health === undefined ? 100 : c.health; if (c.eng !== undefined) G.player.eng = c.eng;
      if (grp) { const D = CarDmg.of(grp);
        if (c.tflat) { for (let i = 0; i < 4; i++) { D.tflat[i] = c.tflat[i] ? 1 : 0; D.flat[i] = c.tflat[i] ? 1 : 0; } if (G.car.mm && G.car.mm.u) G.car.mm.u.uFlat.value.set(D.flat[0], D.flat[1], D.flat[2], D.flat[3]); G.player.flat = D.flat; }
        if (c.glass && G.car.mm && G.car.mm.u) { for (let i = 0; i < 4; i++) D.glass[i] = c.glass[i] ? 1 : 0; G.car.mm.u.uGlass.value.set(D.glass[0], D.glass[1], D.glass[2], D.glass[3]); }
        if (c.log && c.log.length) { const vis = Crash.visOf(G, G.player); if (vis) { const DD = Crash.stateOf(vis, G.player); for (const h of c.log) { DD.cr.hits.push(Object.assign({}, h)); (DD.cr.log || (DD.cr.log = [])).push(h); } if (!Crash.queue.includes(DD)) Crash.queue.push(DD); Crash.live.add(DD); } } }
      // où est le joueur
      if (w.mode === 'car') { G.mode = 'car'; G.scene.remove(Foot.model); Cam.yaw = G.player.yaw; Cam._first = true; }
      else {
        if (G.mode === 'car') { G.mode = 'foot'; G.scene.add(Foot.model); }
        const f = w.foot || { x: c.x + 2, z: c.z, yaw: 0 }; Streamer.update(f.x, f.z, 0, true);
        Foot.pos.set(f.x, World.heightAt(f.x, f.z), f.z); Foot.yaw = f.yaw; Cam.footYaw = f.yaw; Foot.vel = null;
        if (w.mode === 'interior' && w.inside) {
          let door = null; Streamer.forDoors(w.inside.dx, w.inside.dz, 6, d => { if (d.b && d.b.id === w.inside.bid) door = d; });
          if (door) { G.enterBuilding(door); Foot.pos.set(w.inside.lx, w.inside.y || 0, w.inside.lz); }
        }
      }
      if (w.hp) Weapons.hp = w.hp; if (w.stam !== undefined) Foot.stam = w.stam;
      if (w.weapon && WEAPONS[w.weapon] && (Weapons.owned()[w.weapon] > 0 || (Career.s.gunOwn || {})[w.weapon])) { Weapons.equip(''); Weapons.equip(w.weapon); Weapons.anim = null; Weapons.drawK = 1; Foot.app.gunOut = true; Weapons.clip = Math.min(w.clip || 0, WEAPONS[w.weapon].mag); }
      else if (Weapons.cur) Weapons.equip('');
      return true;
    } catch (e) { if (typeof console !== 'undefined') console.warn('restauration', e); return false; }
  },
  /* la voiture du joueur, du bon modèle, à sa place */
  makeCar(G, c) {
    const type = c.type || 'super', cur = (G.car && G.car.type) || 'super';
    if (type === cur && (c.ownId || null) === (G.player.ownId || null) && (type === 'super' || !c.color || (G.car.mm && G.car.mm.u.uPaint.value.getHex() === c.color))) {
      G.player.setPose(c.x, c.z, c.yaw); if (G.player.vel) G.player.vel.set(0, 0, 0);
      if (type === 'super' && PAINTS[c.paint] && G.car.mats) { G.paint = c.paint; G.car.mats.paint.color.setHex(PAINTS[c.paint].hex); }
      return;
    }
    if (G.car && G.car.root && G.car.root.parent) G.car.root.parent.remove(G.car.root);
    let veh;
    if (type === 'super') {
      const car = buildSupercar(PAINTS[c.paint] ? PAINTS[c.paint].hex : PAINTS[0].hex); G.scene.add(car.root);
      veh = new Vehicle(); veh.kind = 'player'; veh.len = 4.65; veh.W = 2.02; veh.reach = 3; veh.setPose(c.x, c.z, c.yaw);
      G.player = veh; G.car = car; if (PAINTS[c.paint]) G.paint = c.paint; PlayerCars.attachLights(G, car);
    } else {
      const mm = makeCarMesh(type, c.color === null || c.color === undefined ? 0x8b8f94 : c.color); G.scene.add(mm.group); carMeshLOD(mm, 0);
      const sp = vehicleSpec(type); veh = new Vehicle(sp); veh.kind = 'player'; veh.setPose(c.x, c.z, c.yaw);
      G.player = veh; G.car = PlayerCars.visual(type, mm); PlayerCars.attachLights(G, G.car);
    }
    if (c.ownId) { veh.ownId = c.ownId; Career.applyCar(veh); }
  },
  /* ---------- carrières ---------- */
  select(id) {
    const s = this.readCareer(id); if (!s) return false;
    Career.s = Object.assign(Career.fresh(), s); this.activeId = id; this.writeIdx();
    this.afterSwitch(); return true;
  },
  create(name) {
    const s = Career.fresh(); if (typeof SaveSchema !== 'undefined') SaveSchema.stampNew(s); s.id = this.newId(); s.name = (name || '').trim().slice(0, 28) || 'Carrière ' + (this.index.length + 1); s.updated = Date.now(); s.created = Date.now();
    Career.s = s; this.activeId = s.id; this.store(s); this.afterSwitch(); this.queueCloud(true); return s;
  },
  remove(id) {
    if (id === this.activeId) return false; const L = this.ls(); if (L) try { L.removeItem(SAVE_PFX + id); } catch (e) { }
    this.index = this.index.filter(e => e.id !== id); this.writeIdx(); this.cloudDelete(id); return true;
  },
  afterSwitch() {
    Career.normalize(); Career.prevTod = null;
    if (typeof Home !== 'undefined') { Home.door = null; }
    if (typeof Arsenal !== 'undefined') Arsenal.apply();
    if (typeof Profile !== 'undefined') Profile.applyLook();
    if (typeof Career.applyOutfit === 'function') Career.applyOutfit();
    if (typeof Game !== 'undefined' && Game.player) { Career.restoreWorld(Game); }
    Weapons.hp = 100; if (Weapons.cur) Weapons.equip('');
  },
  /* passer à une autre carrière en pleine partie */
  switchTo(G, id) {
    Career.save(); if (!this.select(id)) return false;
    if (!this.restoreWorld(G)) { G.player.setPose(START.x, START.z, START.yaw); }
    MyCars.synced = false; MyCars.sync(G);
    UIHooks.toast('Carrière « ' + Career.s.name + ' » chargée'); return true;
  },
  newCareerInGame(G, name) {
    Career.save(); this.create(name);
    if (G.mode === 'interior') G.exitBuilding();
    this.makeCar(G, { type: 'super', paint: 0, ownId: 'saetta', x: START.x, z: START.z, yaw: START.yaw });
    if (G.mode === 'car') { G.mode = 'foot'; G.scene.add(Foot.model); }
    Foot.pos.set(START.x + 3, World.heightAt(START.x + 3, START.z), START.z); Streamer.update(START.x, START.z, 0, true);
    MyCars.synced = false; MyCars.sync(G);
    UIHooks.toast('Nouvelle carrière : ' + Career.s.name);
    if (typeof Profile !== 'undefined' && Profile.needsCreation()) setTimeout(() => CharCreate.show(), 300);
  },
  /* ---------- en ligne : base de données de la page publiée (dossier privé du joueur) ---------- */
  async cloudInit() {
    const C = this.cloud; if (C.state !== 'off' || HEADLESS || typeof window === 'undefined' || !window.claude || !window.claude.use) { if (C.state === 'off') C.state = 'none'; return; }
    C.state = 'connecting';
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) { C.state = 'none'; this.ui(); return; }
      const uid = await user.id(); if (!uid) { C.state = 'none'; this.ui(); return; }
      C.db = db; C.uid = uid; C.state = 'on';
      const snap = await this.withTimeout(db.collection('data/users/' + uid).get(), 10000);
      let changed = false;
      for (const d of snap.docs || []) {
        const data = d.data(); if (!data || !data.json || !data.meta) continue;
        const local = this.index.find(e => e.id === data.meta.id);
        if (!local || (data.meta.updated || 0) > (local.updated || 0)) {
          let s = null; try { s = JSON.parse(data.json); } catch (e) { } if (!s || s.v !== 1) continue;
          const L = this.ls(); if (L) try { L.setItem(SAVE_PFX + s.id, data.json); } catch (e) { }
          const m = this.meta(s), i = this.index.findIndex(e => e.id === s.id); if (i >= 0) this.index[i] = m; else this.index.push(m); changed = true;
          if (s.id === this.activeId && !(typeof Game !== 'undefined' && Game.started)) { Career.s = Object.assign(Career.fresh(), s); this.afterSwitch(); }
        }
      }
      if (changed) { this.index.sort((a, b) => (b.updated || 0) - (a.updated || 0)); if (!this.readCareer(this.activeId) && this.index[0]) { this.activeId = this.index[0].id; this.select(this.activeId); } this.writeIdx(); }
      C.lastOk = Date.now(); this.queueCloud(true);
    } catch (e) { C.state = 'error'; C.err = e && e.code; }
    this.ui();
  },
  withTimeout(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), ms))]); },
  queueCloud(now) { const C = this.cloud; C.pending = true; if (now) C.t = 0; },
  async cloudFlush() {
    const C = this.cloud; if (C.state !== 'on' || C.busy || !C.pending) return;
    C.busy = true; C.pending = false;
    try { const s = Career.s; await this.withTimeout(C.db.collection('data/users/' + C.uid).doc(s.id).set({ meta: this.meta(s), json: JSON.stringify(s) }), 12000); C.lastOk = Date.now(); C.err = null; }
    catch (e) { C.err = (e && e.code) || 'erreur'; C.pending = true; if (e && (e.code === 'not_granted' || e.code === 'revoked')) C.state = 'none'; }
    C.busy = false; this.ui();
  },
  async cloudDelete(id) { const C = this.cloud; if (C.state !== 'on') return; try { await C.db.collection('data/users/' + C.uid).doc(id).delete(); } catch (e) { } },
  update(dt) { const C = this.cloud; if (C.state !== 'on') return; C.t -= dt; if (C.t <= 0 && C.pending) { C.t = 20; this.cloudFlush(); } },
  status() {
    const C = this.cloud, ago = (t) => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? 'il y a ' + s + ' s' : 'il y a ' + Math.round(s / 60) + ' min'; };
    if (C.state === 'on') return C.lastOk ? 'Sauvegardé en ligne ' + ago(C.lastOk) + ' · copie sur cet appareil' : 'En ligne · copie sur cet appareil';
    if (C.state === 'connecting') return 'Connexion à la sauvegarde en ligne…';
    if (C.state === 'error') return 'Sauvegarde en ligne indisponible pour l\'instant · sauvegardé sur cet appareil';
    return 'Sauvegardé sur cet appareil (la sauvegarde en ligne fonctionne sur la page publiée)';
  },
  /* ---------- interface : accueil et menu pause ---------- */
  fmtAgo(t) { if (!t) return 'jamais jouée'; const d = (Date.now() - t) / 1000; if (d < 90) return 'à l\'instant'; if (d < 3600) return 'il y a ' + Math.round(d / 60) + ' min'; if (d < 86400) return 'il y a ' + Math.round(d / 3600) + ' h'; return 'il y a ' + Math.round(d / 86400) + ' j'; },
  listHTML(inGame) {
    const rows = this.index.map(e => `<div class="sv-row${e.id === this.activeId ? ' cur' : ''}"><div class="sv-id"><b>${esc(e.name)}</b><span>Niveau ${e.level} · ${fmtEur(e.money)} · ${esc(e.place || '')}${e.car ? ' · ' + esc(e.car) : ''}</span><small>${this.fmtAgo(e.updated)}</small></div><div class="sv-acts">${e.id === this.activeId ? '<em>' + (inGame ? 'En cours' : 'Sélectionnée') + '</em>' : `<button type="button" data-sv="play" data-id="${e.id}">${inGame ? 'Charger' : 'Choisir'}</button><button type="button" class="sv-del" data-sv="del" data-id="${e.id}" aria-label="Supprimer">Supprimer</button>`}</div></div>`).join('');
    return `<div class="sv-list">${rows || '<p class="sv-empty">Aucune carrière enregistrée pour l\'instant.</p>'}</div>
      <form class="sv-new" data-sv-form="1"><input id="sv-name-${inGame ? 'g' : 's'}" maxlength="28" placeholder="Nom du nouveau personnage" autocomplete="off"><button type="submit">Nouvelle carrière</button></form>
      <div class="ms-host">${typeof MailSave !== 'undefined' ? MailSave.html() : ''}</div>
      <div class="sv-file"><b>Sauvegarde dans un fichier</b><span>${this.fileStatus()}</span><div><button type="button" data-svf="save">Enregistrer dans un fichier</button><button type="button" data-svf="load">Charger un fichier</button></div></div>
      ${inGame ? '<div class="sv-file"><b>Mon personnage</b><span>' + esc(typeof Profile !== 'undefined' && Profile.fullName() ? Profile.fullName() + ' · pseudo en ligne : ' + Profile.nickname() : 'Prénom, nom, apparence et pseudo en ligne') + '</span><div><button type="button" data-svf="char">Modifier mon personnage</button></div></div>' : ''}
      ${inGame ? '' : '<p class="sv-status">' + this.status() + '</p>'}`;
  },
  bind(host, inGame) {
    host.querySelectorAll('[data-sv]').forEach(b => b.onclick = () => {
      const id = b.dataset.id, act = b.dataset.sv;
      if (act === 'play') { if (inGame) this.switchTo(Game, id); else this.select(id); this.ui(); }
      if (act === 'del') { if (!b.dataset.arm) { b.dataset.arm = '1'; b.textContent = 'Confirmer'; b.classList.add('warn'); setTimeout(() => { if (b.isConnected) { delete b.dataset.arm; b.textContent = 'Supprimer'; b.classList.remove('warn'); } }, 3500); return; } this.remove(id); this.ui(); }
    });
    { const mh = host.querySelector('.ms-host'); if (mh && typeof MailSave !== 'undefined') MailSave.bind(mh); }
    host.querySelectorAll('[data-svf]').forEach(b => b.onclick = () => { if (b.dataset.svf === 'save') this.exportFile(); else if (b.dataset.svf === 'char') CharCreate.show(true); else this.pickFile(); });
    const f = host.querySelector('[data-sv-form]'); if (f) f.onsubmit = (e) => { e.preventDefault(); const name = f.querySelector('input').value; if (inGame) this.newCareerInGame(Game, name); else this.create(name); this.ui(); };
  },
  ui() {
    if (HEADLESS || typeof document === 'undefined') return;
    const typing = (el) => { const x = document.activeElement; return el && x && el.contains(x) && x.tagName === 'INPUT'; };   // ne pas effacer une saisie en cours
    const a = document.getElementById('sv-start'); if (a && !typing(a)) { a.innerHTML = this.listHTML(false); this.bind(a, false); }
    const b = document.getElementById('set-saves'); if (b && !typing(b)) { b.innerHTML = `<div class="st-card sv-cur"><b>${esc(Career.s.name || 'Carrière')}</b><span>${this.status()}</span><button type="button" class="act" id="sv-now">Sauvegarder maintenant</button></div>` + this.listHTML(true); this.bind(b, true); const n = document.getElementById('sv-now'); if (n) n.onclick = () => { Career.save(); this.queueCloud(true); this.cloudFlush(); UIHooks.toast('Partie sauvegardée'); this.ui(); }; }
    const go = document.getElementById('go'); if (go && !go.disabled) go.textContent = this.goLabel();
    const sub = document.getElementById('st-who'); if (sub) { const m = this.index.find(e => e.id === this.activeId); sub.textContent = m && m.updated ? m.name + ' · niveau ' + m.level + ' · ' + fmtEur(m.money) + ' · ' + (m.place || '') : 'Nouvelle carrière'; }
  },
  goLabel() { const m = this.index.find(e => e.id === this.activeId); return m && m.updated ? 'Continuer' : 'Commencer'; },
};
function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }

/* ---------- v49 : sauvegarde dans un fichier ----------
   Le navigateur peut effacer ce qu'il garde (Safari sur iPad : fichier ouvert depuis Fichiers, historique vidé, 7 jours
   sans ouvrir le jeu ; chaque nouvelle version du fichier HTML peut aussi repartir de zéro). Le fichier de sauvegarde
   (.json) contient TOUTES les carrières ; on le recharge dans n'importe quelle version, sur n'importe quel appareil.
   Un navigateur ne peut pas écrire un fichier sans qu'on touche l'écran : le jeu le propose donc tout seul
   (bandeau) toutes les 15 min de jeu et à chaque niveau gagné, et il suffit d'un appui. */
const SAVE_FILE_KEY = 'asphalte.lastExport';
Object.assign(SaveSys, {
  lastExport() { const L = this.ls(); try { return +(L && L.getItem(SAVE_FILE_KEY)) || 0; } catch (e) { return 0; } },
  fileStatus() { const t = this.lastExport(); return t ? 'Dernier fichier enregistré ' + this.fmtAgo(t) + '. Garde-le dans Fichiers ou iCloud Drive.' : 'Aucun fichier enregistré pour l\'instant : enregistre-en un pour ne jamais perdre ta carrière.'; },
  bundle() {
    try { Career.save(); } catch (e) { }
    const careers = []; for (const e of this.index) { const c = this.readCareer(e.id); if (c) careers.push(c); }
    if (!careers.some(c => c.id === Career.s.id)) careers.push(Career.s);
    return { kind: 'asphalte-sauvegarde', v: 1, exported: Date.now(), active: this.activeId, careers };
  },
  fileName() { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return 'asphalte-sauvegarde-' + d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '-' + z(d.getHours()) + 'h' + z(d.getMinutes()) + '.json'; },
  async exportFile() {
    if (HEADLESS || typeof document === 'undefined') return false;
    const data = JSON.stringify(this.bundle()), name = this.fileName();
    const done = () => { const L = this.ls(); try { L && L.setItem(SAVE_FILE_KEY, String(Date.now())); } catch (e) { } this.fileBanner(false); this.ui(); UIHooks.toast('Sauvegarde enregistrée : ' + name); };
    // 1) page publiée : capacité « downloads » de claude.ai
    try { if (window.claude && window.claude.use) { const dl = await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 3000))]); if (dl) { await dl.save({ filename: name, data: new Blob([data], { type: 'application/json' }) }); done(); return true; } } } catch (e) { if (e && e.code === 'cancelled') return false; }
    // 2) iPad / iPhone : feuille de partage → « Enregistrer dans Fichiers »
    try { const file = new File([data], name, { type: 'application/json' }); if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document) { await navigator.share({ files: [file], title: 'Sauvegarde Asphalte' }); done(); return true; } } catch (e) { if (e && e.name === 'AbortError') return false; }
    // 3) ordinateur : téléchargement
    try { const url = URL.createObjectURL(new Blob([data], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000); done(); return true; } catch (e) { UIHooks.toast('Impossible d\'enregistrer le fichier sur cet appareil'); return false; }
  },
  pickFile() {
    if (HEADLESS || typeof document === 'undefined') return;
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json,text/plain';
    inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { const r = this.importText(String(rd.result || '')); UIHooks.toast(r.ok ? r.msg : 'Fichier refusé : ' + r.msg); this.ui(); }; rd.readAsText(f); };
    inp.click();
  },
  /* charge un fichier de sauvegarde : chaque carrière plus récente que celle de l'appareil la remplace */
  importText(txt) {
    let d; try { d = JSON.parse(txt); } catch (e) { return { ok: false, msg: 'ce n\'est pas une sauvegarde d\'Asphalte' }; }
    if (!d || d.kind !== 'asphalte-sauvegarde' || !Array.isArray(d.careers)) {
      if (d && d.v === 1 && d.cars) d = { kind: 'asphalte-sauvegarde', careers: [d], active: d.id };   // une carrière seule
      else return { ok: false, msg: 'ce n\'est pas une sauvegarde d\'Asphalte' };
    }
    const L = this.ls(); if (!L) return { ok: false, msg: 'stockage indisponible' };
    let n = 0, kept = 0;
    for (const c of d.careers) {
      if (!c || c.v !== 1 || !Array.isArray(c.cars)) continue;
      if (!c.id) c.id = this.newId();
      const local = this.readCareer(c.id);
      if (local && (local.updated || 0) > (c.updated || 0)) { kept++; continue; }
      try { L.setItem(SAVE_PFX + c.id, JSON.stringify(c)); } catch (e) { continue; }
      const m = this.meta(c), i = this.index.findIndex(e => e.id === c.id); if (i >= 0) this.index[i] = m; else this.index.push(m); n++;
    }
    if (!n && !kept) return { ok: false, msg: 'aucune carrière dans ce fichier' };
    this.index.sort((a, b) => (b.updated || 0) - (a.updated || 0));
    const act = d.active && this.readCareer(d.active) ? d.active : (this.index[0] && this.index[0].id);
    if (act) {
      if (typeof Game !== 'undefined' && Game.started) this.switchTo(Game, act); else this.select(act);
    }
    this.writeIdx(); this.queueCloud(true);
    try { L.setItem(SAVE_FILE_KEY, String(Date.now())); } catch (e) { }
    return { ok: true, msg: n + ' carrière' + (n > 1 ? 's' : '') + ' chargée' + (n > 1 ? 's' : '') + (kept ? ' (' + kept + ' plus récente' + (kept > 1 ? 's' : '') + ' gardée' + (kept > 1 ? 's' : '') + ' sur l\'appareil)' : '') };
  },
  /* bandeau de rappel (non bloquant) */
  fileBanner(show) {
    if (HEADLESS || typeof document === 'undefined') return;
    const b = document.getElementById('svbanner'); if (!b) return;
    b.hidden = !show; if (!show) return;
    const t = this.lastExport(); document.getElementById('svb-txt').textContent = t ? 'Enregistre ta partie dans un fichier (dernier : ' + this.fmtAgo(t) + ')' : 'Enregistre ta partie dans un fichier pour ne jamais la perdre';
  },
  fileTick(dt) {
    if (HEADLESS || typeof Game === 'undefined' || !Game.started) return;
    this._fileT = (this._fileT || 0) + dt;
    if (this._fileT > 900 && !this._bannerOn && Date.now() - this.lastExport() > 15 * 60000) { this._fileT = 0; this._bannerOn = true; this.fileBanner(true); setTimeout(() => { this._bannerOn = false; this.fileBanner(false); }, 25000); }
  },
  remindFile() { if (HEADLESS || Date.now() - this.lastExport() < 5 * 60000) return; this._bannerOn = true; this.fileBanner(true); setTimeout(() => { this._bannerOn = false; this.fileBanner(false); }, 25000); },
  initFileUI() {
    if (HEADLESS || typeof document === 'undefined') return;
    const s = document.getElementById('svb-save'), l = document.getElementById('svb-later');
    if (s) s.onclick = () => this.exportFile(); if (l) l.onclick = () => { this._fileT = 0; this.fileBanner(false); };
    // carrière vide sur cet appareil (nouveau fichier, données effacées) : proposer de charger sa sauvegarde
    const m = this.index.find(e => e.id === this.activeId);
    if (!m || !m.updated) { const g = document.getElementById('st-load'); if (g) { g.hidden = false; g.onclick = () => this.pickFile(); } }
  },
});
