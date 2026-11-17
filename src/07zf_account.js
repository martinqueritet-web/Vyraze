/* =====================================================================
   Module 07zf (v63) : comptes joueur (e-mail + mot de passe), pseudo unique, amis, réglages
   S'appuie sur la sauvegarde en ligne v52 (MailSave, Supabase) et l'étend :
   - créer un compte : e-mail + mot de passe (8 caractères mini) + pseudo ; Supabase envoie un lien de confirmation
   - se connecter : e-mail + mot de passe ; ou « recevoir un code par e-mail » (connexion v52, sans mot de passe)
   - mot de passe oublié : code reçu par e-mail → connecté → choisir un nouveau mot de passe
   - le compte garde : toutes les carrières (comme v52), les réglages (qualité, son, commandes), le pseudo unique
     (réservé dans la base, deux joueurs ne peuvent pas avoir le même) et la liste d'amis
   - amis : demande par pseudo, accepter / refuser / retirer ; un ami en ligne dans une partie affiche « Rejoindre »
     (le code de la partie n'est visible que par ses amis acceptés, via une fonction de la base)
   Sécurité : le mot de passe ne passe que par Supabase (jamais stocké dans le jeu) ; seule la clé publique « anon »
   est dans le jeu ; règles d'accès de la base (supabase.sql) : chacun ne lit et ne modifie que ses propres données.
   ===================================================================== */
const PSEUDO_RE = /^[A-Za-z0-9_\-]{3,16}$/;
Object.assign(MailSave, {
  mode: 'login',          // login | signup | code (v52) | forgot | newpwd (après « mot de passe oublié »)
  profile: null,          // { pseudo, ... } du compte connecté
  friends: [],            // [{ id, pseudo, status: 'accepted'|'in'|'out', code }]
  msg: '',
  /* ---------- création et connexion ---------- */
  pwdOk(p) { return typeof p === 'string' && p.length >= 8 && p.length <= 72; },
  async signup(email, pwd, pwd2, pseudo) {
    email = String(email || '').trim().toLowerCase(); pseudo = String(pseudo || '').trim();
    this.msg = '';
    if (!this.validEmail(email)) return this.fail('Adresse e-mail invalide.');
    if (!this.pwdOk(pwd)) return this.fail('Mot de passe : 8 caractères minimum.');
    if (pwd !== pwd2) return this.fail('Les deux mots de passe ne sont pas pareils.');
    if (!PSEUDO_RE.test(pseudo)) return this.fail('Pseudo : 3 à 16 lettres, chiffres, - ou _.');
    this.busy = true; this.err = ''; this.email = email; this.ui();
    try {
      if (await this.pseudoTaken(pseudo)) { this.busy = false; return this.fail('Ce pseudo est déjà pris.'); }
      const d = await this.call('/auth/v1/signup', { method: 'POST', body: { email, password: pwd, data: { pseudo } } });
      if (d && d.access_token) { this.setSess(d); await this.afterLogin(pseudo); }
      else { this.pendingPseudo = pseudo; this.mode = 'login'; this.msg = 'Compte créé ! Ouvre le lien de confirmation reçu par e-mail (regarde aussi les indésirables), puis connecte-toi ici.'; }
    } catch (e) { this.err = /registered|exists/i.test(e.msg || '') ? 'Un compte existe déjà avec cette adresse : connecte-toi.' : this.errText(e, 'création du compte'); }
    this.busy = false; this.ui(); return this.state === 'on' || !!this.msg;
  },
  async login(email, pwd) {
    email = String(email || '').trim().toLowerCase(); this.msg = '';
    if (!this.validEmail(email)) return this.fail('Adresse e-mail invalide.');
    if (!pwd) return this.fail('Tape ton mot de passe.');
    this.busy = true; this.err = ''; this.email = email; this.ui();
    try {
      const d = await this.call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: pwd } });
      if (!d || !d.access_token) throw { code: 'bad' };
      this.setSess(d); await this.afterLogin(this.pendingPseudo || (d.user && d.user.user_metadata && d.user.user_metadata.pseudo));
    } catch (e) {
      this.err = /confirm/i.test(e.msg || '') ? 'Adresse pas encore confirmée : ouvre le lien reçu par e-mail.' : (e.code === 400 || e.code === 'bad') ? 'E-mail ou mot de passe faux.' : this.errText(e, 'connexion');
    }
    this.busy = false; this.ui(); return this.state === 'on';
  },
  async forgot(email) {   // mot de passe oublié : on se connecte avec un code, puis on choisit un nouveau mot de passe
    const ok = await this.sendCode(email);
    if (ok) { this.afterCode = 'newpwd'; this.mode = 'code'; this.ui(); }
    return ok;
  },
  async setPassword(pwd, pwd2) {
    if (!this.pwdOk(pwd)) return this.fail('Mot de passe : 8 caractères minimum.');
    if (pwd !== pwd2) return this.fail('Les deux mots de passe ne sont pas pareils.');
    this.busy = true; this.err = ''; this.ui();
    try { await this.token(); await this.call('/auth/v1/user', { method: 'PUT', auth: true, body: { password: pwd } }); this.mode = 'login'; this.afterCode = null; UIHooks.toast('Nouveau mot de passe enregistré'); }
    catch (e) { this.err = this.errText(e, 'changement du mot de passe'); }
    this.busy = false; this.ui(); return !this.err;
  },
  fail(t) { this.err = t; this.ui(); return false; },
  /* appelé après toute connexion (mot de passe, code, création) */
  async afterLogin(pseudo) {
    this.state = 'on'; this.step = 'email';
    if (this.afterCode === 'newpwd') this.mode = 'newpwd';
    try { await this.loadProfile(); } catch (e) { }
    if (!this.profile && pseudo) { try { await this.setPseudo(pseudo); } catch (e) { } }
    this.pendingPseudo = null;
    const got = await this.pull(true).catch(() => false);
    await this.push(true);
    this.applyPseudo(); this.refreshFriends().catch(() => { });
    UIHooks.toast(got ? 'Connecté : ta partie est revenue' : 'Connecté : ta partie est gardée sur ton compte');
  },
  /* ---------- pseudo unique ---------- */
  async pseudoTaken(p) { try { const r = await this.call('/rest/v1/rpc/pseudo_taken', { method: 'POST', body: { p } }); return r === true; } catch (e) { return false; } },
  async loadProfile() {
    await this.token();
    const rows = await this.call('/rest/v1/profiles?select=pseudo&user_id=eq.' + encodeURIComponent(this.sess.uid), { auth: true });
    this.profile = Array.isArray(rows) && rows[0] ? rows[0] : null; this.applyPseudo(); return this.profile;
  },
  async setPseudo(p) {
    p = String(p || '').trim();
    if (!PSEUDO_RE.test(p)) throw { code: 'pseudo', msg: 'Pseudo : 3 à 16 lettres, chiffres, - ou _.' };
    await this.token();
    try { await this.call('/rest/v1/profiles?on_conflict=user_id', { method: 'POST', auth: true, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { user_id: this.sess.uid, pseudo: p } }); }
    catch (e) { if (e.code === 409 || /duplicate|unique/i.test(e.msg || '')) throw { code: 'taken', msg: 'Ce pseudo est déjà pris.' }; throw e; }
    this.profile = { pseudo: p }; this.applyPseudo(); return true;
  },
  applyPseudo() {   // le pseudo du compte devient le nom affiché en ligne
    if (!this.profile || !this.profile.pseudo || typeof Profile === 'undefined') return;
    const pr = Career.s && Career.s.profile; if (pr && pr.nickname !== this.profile.pseudo) { pr.nickname = this.profile.pseudo; Career.save(); }
  },
  /* ---------- amis ---------- */
  async refreshFriends() {
    if (this.state !== 'on') return [];
    await this.token();
    const rows = await this.call('/rest/v1/rpc/my_friends', { method: 'POST', auth: true, body: {} });
    this.friends = (Array.isArray(rows) ? rows : []).map(r => ({ id: r.friend_id, pseudo: String(r.pseudo || '?').slice(0, 16), status: r.status === 'accepted' ? 'accepted' : (r.incoming ? 'in' : 'out'), code: typeof r.online_code === 'string' && /^[A-Z0-9]{6}$/.test(r.online_code) ? r.online_code : null }));
    this.friendsAt = Date.now(); this.ui(); return this.friends;
  },
  async addFriend(pseudo) {
    pseudo = String(pseudo || '').trim(); this.ferr = '';
    if (!PSEUDO_RE.test(pseudo)) { this.ferr = 'Pseudo invalide.'; this.ui(); return false; }
    if (this.profile && pseudo.toLowerCase() === this.profile.pseudo.toLowerCase()) { this.ferr = 'C\'est ton propre pseudo.'; this.ui(); return false; }
    try {
      await this.token();
      const r = await this.call('/rest/v1/rpc/friend_request', { method: 'POST', auth: true, body: { p: pseudo } });
      if (r === 'notfound') { this.ferr = 'Aucun joueur avec ce pseudo.'; this.ui(); return false; }
      UIHooks.toast(r === 'accepted' ? 'Vous êtes maintenant amis' : 'Demande d\'ami envoyée à ' + pseudo);
      await this.refreshFriends(); return true;
    } catch (e) { this.ferr = this.errText(e, 'demande d\'ami'); this.ui(); return false; }
  },
  async answerFriend(id, accept) {
    try { await this.token(); await this.call('/rest/v1/rpc/friend_answer', { method: 'POST', auth: true, body: { other: id, accept: !!accept } }); await this.refreshFriends(); return true; }
    catch (e) { UIHooks.toast(this.errText(e, 'réponse')); return false; }
  },
  /* partie en ligne en cours : visible par les amis (rafraîchi toutes les 60 s, effacé en quittant) */
  async heartbeat(force) {
    if (this.state !== 'on' || !this.profile) return;
    const code = typeof Online !== 'undefined' && Online.on ? Online.code : null;
    if (!force && code === this._hbCode && Date.now() - (this._hbAt || 0) < 60000) return;
    this._hbCode = code; this._hbAt = Date.now();
    try { await this.token(); await this.call('/rest/v1/profiles?user_id=eq.' + encodeURIComponent(this.sess.uid), { method: 'PATCH', auth: true, headers: { Prefer: 'return=minimal' }, body: { online_code: code, online_at: code ? new Date().toISOString() : null } }); } catch (e) { }
  },
  /* ---------- réglages dans le compte ---------- */
  settingsOut() { return typeof Settings !== 'undefined' && Settings.c ? JSON.parse(JSON.stringify(Settings.c)) : null; },
  settingsIn(s) {
    if (!s || typeof s !== 'object' || typeof Settings === 'undefined' || !Settings.c) return;
    const ch = []; for (const k of Object.keys(Settings.c)) if (k in s && typeof s[k] === typeof Settings.c[k] && s[k] !== Settings.c[k]) { Settings.c[k] = s[k]; ch.push(k); }
    try { Settings.save(); } catch (e) { }
    if (!HEADLESS) for (const k of ch) { try { Settings.apply(k); } catch (e) { } }
  },
});

/* la sauvegarde envoyée contient aussi les réglages ; à la récupération, ils sont remis */
{
  const push0 = MailSave.push.bind(MailSave), pull0 = MailSave.pull.bind(MailSave), verify0 = MailSave.verify.bind(MailSave), logout0 = MailSave.logout.bind(MailSave), update0 = MailSave.update.bind(MailSave), del0 = MailSave.deleteAccount.bind(MailSave);
  const b0 = SaveSys.bundle.bind(SaveSys);
  MailSave.bundleOut = () => { const d = b0(); const s = MailSave.settingsOut(); if (s) d.settings = s; return d; };
  MailSave.push = async function (force, keepalive) {
    const keep = SaveSys.bundle; SaveSys.bundle = MailSave.bundleOut;
    try { return await push0(force, keepalive); } finally { SaveSys.bundle = keep; }
  };
  MailSave.pull = async function (merge) {
    if (!merge) return pull0(merge);
    await this.token();
    const rows = await this.call('/rest/v1/saves?select=data,updated_at&user_id=eq.' + encodeURIComponent(this.sess.uid), { auth: true });
    this.lastPull = Date.now();
    const row = Array.isArray(rows) && rows[0]; if (!row || !row.data) return false;
    if (row.data.settings) this.settingsIn(row.data.settings);
    const r = SaveSys.importText(JSON.stringify(row.data)); return !!r.ok;
  };
  MailSave.verify = async function (code) {   // connexion par code (v52) : même suite que les autres connexions
    const wasOn = this.state === 'on';
    const pull = this.pull; this.pull = async () => false; const push = this.push; this.push = async () => { };
    let ok; try { ok = await verify0(code); } finally { this.pull = pull; this.push = push; }
    if (ok && !wasOn) { this.busy = true; this.ui(); await this.afterLogin(); this.busy = false; this.ui(); }
    return ok;
  };
  MailSave.logout = function () { this.heartbeat(true).catch(() => { }); this.profile = null; this.friends = []; this.mode = 'login'; this.afterCode = null; return logout0(); };
  MailSave.deleteAccount = async function () { this.profile = null; this.friends = []; return del0(); };
  MailSave.update = function (dt) { update0(dt); if (this.state === 'on') { this.heartbeat(false); if (Date.now() - (this.friendsAt || 0) > 90000 && !this._fr) { this._fr = true; this.refreshFriends().catch(() => { }).finally(() => { this._fr = false; }); } } };
  const boot0 = MailSave.boot.bind(MailSave);
  MailSave.boot = async function () { await boot0(); if (this.state === 'on') { try { await this.loadProfile(); await this.refreshFriends(); } catch (e) { } this.ui(); } };
}

/* ---------- interface (onglet Carrières → « Mon compte ») ---------- */
MailSave.html = function () {
  if (!this.ready()) return '<div class="ms-box"><b>Mon compte</b><span>Les comptes ne sont pas encore activés dans cette version du jeu (serveur à brancher).</span></div>';
  const E = this.err ? '<span class="ms-err">' + esc(this.err) + '</span>' : '', Mg = this.msg ? '<span class="ms-ok">' + esc(this.msg) + '</span>' : '', dis = this.busy ? ' disabled' : '';
  if (this.state === 'on') {
    if (this.mode === 'newpwd') return `<form class="ms-box on" data-ms-form="newpwd"><b>Choisis un nouveau mot de passe</b><span>Connecté avec le code reçu à ${esc(this.email)}.</span>${E}
      <div class="ms-col"><input class="ms-in" type="password" autocomplete="new-password" placeholder="Nouveau mot de passe (8 caractères mini)"><input class="ms-in" type="password" autocomplete="new-password" placeholder="Retape le mot de passe"><button type="submit"${dis}>Enregistrer</button><button type="button" data-ms="skippwd" class="ghost">Plus tard</button></div></form>`;
    const ago = this.lastPush ? 'dernier envoi ' + SaveSys.fmtAgo(this.lastPush) : 'connecté';
    const ps = this.profile ? `<b class="ms-pseudo">${esc(this.profile.pseudo)}</b>` : `<form class="ms-inline" data-ms-form="pseudo"><input class="ms-in" maxlength="16" placeholder="Choisis ton pseudo"><button type="submit">OK</button></form>`;
    const F = this.friends;
    const fr = F.length ? F.map(f => `<div class="ms-fr"><span><b>${esc(f.pseudo)}</b>${f.status === 'accepted' ? (f.code ? ' <em class="on">en ligne</em>' : ' <em>hors ligne</em>') : f.status === 'in' ? ' <em>veut être ton ami</em>' : ' <em>demande envoyée</em>'}</span>
      ${f.status === 'in' ? `<button type="button" data-ms-f="yes" data-id="${esc(f.id)}">Accepter</button><button type="button" data-ms-f="no" data-id="${esc(f.id)}" class="ghost">Refuser</button>` : ''}
      ${f.status === 'accepted' && f.code ? `<button type="button" data-ms-f="join" data-code="${esc(f.code)}">Rejoindre</button>` : ''}
      ${f.status !== 'in' ? `<button type="button" data-ms-f="no" data-id="${esc(f.id)}" class="ghost">Retirer</button>` : ''}</div>`).join('') : '<span>Pas encore d\'amis : ajoute-les avec leur pseudo.</span>';
    return `<div class="ms-box on"><div class="ms-head"><span class="ms-av">${esc((this.profile && this.profile.pseudo || this.email || '?')[0].toUpperCase())}</span><div>${ps}<small>${esc(this.email)} · partie et réglages gardés sur ton compte (${ago})</small></div></div>${E}
      <h4>Amis</h4>${fr}
      <form class="ms-inline" data-ms-form="friend"><input class="ms-in" maxlength="16" placeholder="Pseudo d'un ami"><button type="submit">Ajouter</button></form>${this.ferr ? '<span class="ms-err">' + esc(this.ferr) + '</span>' : ''}
      <div class="ms-acts"><button type="button" data-ms="push">Sauvegarder maintenant</button><button type="button" data-ms="chpwd" class="ghost">Changer de mot de passe</button><button type="button" data-ms="logout" class="ghost">Se déconnecter</button><button type="button" data-ms="del" class="ghost danger">Supprimer mon compte</button></div></div>`;
  }
  const tabs = `<div class="ms-tabs"><button type="button" data-ms-mode="login" class="${this.mode === 'login' ? 'on' : ''}">Se connecter</button><button type="button" data-ms-mode="signup" class="${this.mode === 'signup' ? 'on' : ''}">Créer un compte</button></div>`;
  if (this.mode === 'code' || this.step === 'code') {
    if (this.step === 'code') return `<form class="ms-box" data-ms-form="code"><b>Code envoyé à ${esc(this.email)}</b><span>Regarde tes e-mails (et les indésirables) et tape le code à 6 chiffres.</span>${E}
      <div><input class="ms-in code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456"><button type="submit"${dis}>Valider</button><button type="button" data-ms="back" class="ghost">Retour</button></div></form>`;
    return `<form class="ms-box" data-ms-form="email"><b>${this.afterCode === 'newpwd' ? 'Mot de passe oublié' : 'Connexion par code'}</b><span>Tape ton adresse : tu reçois un code à 6 chiffres${this.afterCode === 'newpwd' ? ', puis tu choisis un nouveau mot de passe' : ''}.</span>${E}
      <div><input class="ms-in" type="email" autocomplete="email" placeholder="ton@adresse.fr" value="${esc(this.email)}"><button type="submit"${dis}>Recevoir un code</button><button type="button" data-ms-mode="login" class="ghost">Retour</button></div></form>`;
  }
  if (this.mode === 'signup') return `<form class="ms-box" data-ms-form="signup">${tabs}<span>Un compte garde toutes tes carrières, tes réglages, ton pseudo et tes amis. Tu retrouves tout sur n'importe quel appareil.</span>${E}${Mg}
    <div class="ms-col"><input class="ms-in" name="email" type="email" autocomplete="email" placeholder="Adresse e-mail" value="${esc(this.email)}"><input class="ms-in" name="pseudo" maxlength="16" autocomplete="nickname" placeholder="Pseudo (3 à 16 caractères)"><input class="ms-in" name="pwd" type="password" autocomplete="new-password" placeholder="Mot de passe (8 caractères mini)"><input class="ms-in" name="pwd2" type="password" autocomplete="new-password" placeholder="Retape le mot de passe"><button type="submit"${dis}>Créer mon compte</button></div>
    <small>Ton adresse sert seulement à ton compte. <a href="#" data-ms="privacy">Confidentialité</a></small></form>`;
  return `<form class="ms-box" data-ms-form="login">${tabs}${E}${Mg}
    <div class="ms-col"><input class="ms-in" name="email" type="email" autocomplete="email" placeholder="Adresse e-mail" value="${esc(this.email)}"><input class="ms-in" name="pwd" type="password" autocomplete="current-password" placeholder="Mot de passe"><button type="submit"${dis}>Se connecter</button></div>
    <div class="ms-links"><a href="#" data-ms="forgot">Mot de passe oublié ?</a> · <a href="#" data-ms="bycode">Recevoir un code par e-mail</a> · <a href="#" data-ms="privacy">Confidentialité</a></div></form>`;
};
{
  const bind0 = MailSave.bind.bind(MailSave);
  MailSave.bind = function (host) {
    host.querySelectorAll('[data-ms-mode]').forEach(b => b.onclick = (e) => { e.preventDefault(); this.mode = b.dataset.msMode; this.step = 'email'; this.afterCode = null; this.err = ''; this.msg = ''; this.ui(); });
    host.querySelectorAll('[data-ms]').forEach(b => {
      const a = b.dataset.ms;
      if (a === 'forgot') b.onclick = (e) => { e.preventDefault(); this.mode = 'code'; this.afterCode = 'newpwd'; this.err = ''; this.ui(); };
      if (a === 'bycode') b.onclick = (e) => { e.preventDefault(); this.mode = 'code'; this.afterCode = null; this.err = ''; this.ui(); };
      if (a === 'chpwd') b.onclick = (e) => { e.preventDefault(); this.mode = 'newpwd'; this.err = ''; this.ui(); };
      if (a === 'skippwd') b.onclick = (e) => { e.preventDefault(); this.mode = 'login'; this.afterCode = null; this.ui(); };
      if (a === 'back') b.onclick = (e) => { e.preventDefault(); this.step = 'email'; this.err = ''; this.ui(); };
    });
    const others = [...host.querySelectorAll('[data-ms]')].filter(b => !['forgot', 'bycode', 'chpwd', 'skippwd', 'back'].includes(b.dataset.ms));
    if (others.length) bind0({ querySelectorAll: (q) => q === '[data-ms]' ? others : [], querySelector: () => null });
    host.querySelectorAll('[data-ms-f]').forEach(b => b.onclick = (e) => {
      e.preventDefault(); const a = b.dataset.msF;
      if (a === 'yes') this.answerFriend(b.dataset.id, true);
      if (a === 'no') this.answerFriend(b.dataset.id, false);
      if (a === 'join' && typeof Online !== 'undefined') { Online.join(b.dataset.code); if (typeof UI !== 'undefined' && document.getElementById('menu').classList.contains('show')) UI.toggleMenu(); }
    });
    host.querySelectorAll('[data-ms-form]').forEach(f => f.onsubmit = (e) => {
      e.preventDefault(); const k = f.dataset.msForm, ins = [...f.querySelectorAll('input')], v = (n) => { const i = f.querySelector('[name="' + n + '"]'); return i ? i.value : ''; };
      if (k === 'login') this.login(v('email'), v('pwd'));
      else if (k === 'signup') this.signup(v('email'), v('pwd'), v('pwd2'), v('pseudo'));
      else if (k === 'email') { if (this.afterCode === 'newpwd') this.forgot(ins[0].value); else this.sendCode(ins[0].value); }
      else if (k === 'code') this.verify(ins[0].value);
      else if (k === 'newpwd') this.setPassword(ins[0].value, ins[1].value);
      else if (k === 'pseudo') this.setPseudo(ins[0].value).then(() => this.ui()).catch(err => { this.err = err.msg || this.errText(err, 'pseudo'); this.ui(); });
      else if (k === 'friend') this.addFriend(ins[0].value);
    });
  };
}

/* connecté à un compte : le pseudo du compte est le nom affiché en ligne */
{ const nick0 = Profile.nickname.bind(Profile); Profile.nickname = function () { return MailSave.state === 'on' && MailSave.profile && MailSave.profile.pseudo ? MailSave.profile.pseudo : nick0(); }; }
