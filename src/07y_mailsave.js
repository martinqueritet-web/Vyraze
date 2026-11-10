/* =====================================================================
   Module 07y (v52) : sauvegarde en ligne avec son adresse e-mail (Supabase)
   - « Carrières » → « Sauvegarde en ligne » : on tape son e-mail, on reçoit un code à 6 chiffres, on le tape :
     la sauvegarde (toutes les carrières) est envoyée sur le serveur et se met à jour toute seule
     (toutes les 30 s quand quelque chose change, et en quittant le jeu)
   - en rouvrant le jeu (autre version du fichier, autre appareil, données effacées) : e-mail + code → tout revient.
     Si l'appareil et le serveur ont chacun une version d'une carrière, la plus récente l'emporte.
   - personne d'autre ne peut lire ni écraser ta sauvegarde : le serveur n'accepte que la personne connectée
     avec le code reçu (règles d'accès de la base, voir LISEZMOI)
   - « Supprimer mon compte » efface l'adresse et la sauvegarde du serveur (RGPD)
   Serveur : Supabase (gratuit), configuré dans cloud.config.json au moment de construire le jeu.
   ===================================================================== */
const CLOUD_CFG = /*__CLOUDCFG__*/null;
const MAIL_KEY = 'asphalte.mailsave';
const MailSave = {
  sess: null, state: 'off', step: 'email', email: '', err: '', busy: false, dirty: false, t: 0, lastPush: 0, lastPull: 0,
  cfg() { const c = (typeof window !== 'undefined' && window.__cloudCfg) || (typeof globalThis !== 'undefined' && globalThis.__cloudCfg) || CLOUD_CFG; return c && c.url && c.anonKey ? c : null; },
  ready() { return !!this.cfg() && typeof fetch !== 'undefined'; },
  ls() { return SaveSys.ls(); },
  load() { const L = this.ls(); try { const v = JSON.parse((L && L.getItem(MAIL_KEY)) || 'null'); if (v && v.refresh) { this.sess = v; this.email = v.email || ''; this.state = 'on'; } } catch (e) { } },
  store() { const L = this.ls(); try { if (L) { if (this.sess) L.setItem(MAIL_KEY, JSON.stringify(this.sess)); else L.removeItem(MAIL_KEY); } } catch (e) { } },
  /* ---------- appels au serveur ---------- */
  async call(path, opt) {
    const c = this.cfg(); if (!c) throw { code: 'noconfig' };
    const h = Object.assign({ apikey: c.anonKey, 'Content-Type': 'application/json' }, (opt && opt.headers) || {});
    if (opt && opt.auth) h.Authorization = 'Bearer ' + this.sess.access;
    let res;
    try { res = await fetch(c.url.replace(/\/$/, '') + path, { method: (opt && opt.method) || 'GET', headers: h, body: opt && opt.body !== undefined ? JSON.stringify(opt.body) : undefined, keepalive: !!(opt && opt.keepalive) }); }
    catch (e) { throw { code: 'network' }; }
    let data = null; const txt = await res.text(); try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
    if (!res.ok) throw { code: res.status, msg: (data && (data.msg || data.message || data.error_description || data.error)) || '' };
    return data;
  },
  async token() {
    if (!this.sess) throw { code: 'nosession' };
    if (Date.now() < this.sess.exp - 60000) return;
    const d = await this.call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: this.sess.refresh } });
    this.setSess(d);
  },
  setSess(d) {
    this.sess = { access: d.access_token, refresh: d.refresh_token, exp: Date.now() + (d.expires_in || 3600) * 1000, uid: d.user && d.user.id || (this.sess && this.sess.uid), email: (d.user && d.user.email) || this.email };
    this.email = this.sess.email; this.store();
  },
  /* ---------- connexion par code ---------- */
  validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim()); },
  async sendCode(email) {
    email = String(email || '').trim().toLowerCase();
    if (!this.validEmail(email)) { this.err = 'Adresse e-mail invalide.'; this.ui(); return false; }
    this.busy = true; this.err = ''; this.email = email; this.ui();
    try { await this.call('/auth/v1/otp', { method: 'POST', body: { email, create_user: true } }); this.step = 'code'; this.err = ''; }
    catch (e) { this.err = this.errText(e, 'envoi du code'); }
    this.busy = false; this.ui(); return this.step === 'code';
  },
  async verify(code) {
    code = String(code || '').replace(/\D/g, '');
    if (code.length < 6) { this.err = 'Le code fait 6 chiffres.'; this.ui(); return false; }
    this.busy = true; this.err = ''; this.ui();
    try {
      const d = await this.call('/auth/v1/verify', { method: 'POST', body: { type: 'email', email: this.email, token: code } });
      if (!d || !d.access_token) throw { code: 'badcode' };
      this.setSess(d); this.state = 'on'; this.step = 'email';
      const got = await this.pull(true);
      await this.push(true);
      UIHooks.toast(got ? 'Connecté : ta sauvegarde est revenue' : 'Connecté : ta partie est sauvegardée en ligne');
    } catch (e) { this.err = e && (e.code === 'badcode' || e.code === 401 || e.code === 403) ? 'Code faux ou expiré. Redemande un code.' : this.errText(e, 'vérification'); }
    this.busy = false; this.ui(); return this.state === 'on';
  },
  errText(e, what) {
    if (!e) return 'Erreur inconnue.';
    if (e.code === 'noconfig') return 'La sauvegarde par e-mail n\'est pas encore configurée dans cette version du jeu.';
    if (e.code === 'network') return 'Pas de connexion au serveur (internet coupé, ou page qui bloque les connexions).';
    if (e.code === 429) return 'Trop de demandes : attends une minute avant de redemander un code.';
    return 'Échec (' + what + ' : ' + e.code + (e.msg ? ' — ' + String(e.msg).slice(0, 80) : '') + ').';
  },
  logout() { this.sess = null; this.state = 'off'; this.step = 'email'; this.store(); this.ui(); UIHooks.toast('Déconnecté (ta sauvegarde reste sur le serveur)'); },
  async deleteAccount() {
    try { await this.token(); await this.call('/rest/v1/rpc/delete_my_account', { method: 'POST', auth: true, body: {} }); this.sess = null; this.state = 'off'; this.store(); UIHooks.toast('Compte et sauvegarde en ligne supprimés'); }
    catch (e) { UIHooks.toast(this.errText(e, 'suppression')); }
    this.ui();
  },
  /* ---------- synchronisation ---------- */
  async pull(merge) {
    await this.token();
    const rows = await this.call('/rest/v1/saves?select=data,updated_at&user_id=eq.' + encodeURIComponent(this.sess.uid), { auth: true });
    this.lastPull = Date.now();
    const row = Array.isArray(rows) && rows[0]; if (!row || !row.data) return false;
    if (merge) { const r = SaveSys.importText(JSON.stringify(row.data)); return !!r.ok; }
    return true;
  },
  async push(force, keepalive) {
    if (this.state !== 'on' || !this.sess || (this.busy && !force)) return;
    try {
      await this.token();
      const data = SaveSys.bundle();
      await this.call('/rest/v1/saves?on_conflict=user_id', { method: 'POST', auth: true, keepalive, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { user_id: this.sess.uid, data, updated_at: new Date().toISOString() } });
      this.lastPush = Date.now(); this.dirty = false; this.err = '';
    } catch (e) { this.err = this.errText(e, 'envoi de la sauvegarde'); if (e && (e.code === 400 || e.code === 401) && /refresh|token/i.test(e.msg || '')) { this.sess = null; this.state = 'off'; this.store(); this.err = 'Session expirée : reconnecte-toi avec ton e-mail.'; } }
    this.ui(true);
  },
  touch() { if (this.state === 'on') this.dirty = true; },
  update(dt) { if (this.state !== 'on') return; this.t -= dt; if (this.t <= 0 && this.dirty) { this.t = 30; this.push(); } },
  /* au lancement : déjà connecté sur cet appareil → on récupère la version du serveur si elle est plus récente */
  async boot() {
    this.load(); if (this.state !== 'on' || !this.ready()) return;
    try { await this.pull(true); } catch (e) { this.err = this.errText(e, 'récupération'); }
    SaveSys.ui();
  },
  /* ---------- interface (dans les panneaux Carrières) ---------- */
  html() {
    if (!this.ready()) return '<div class="ms-box"><b>Sauvegarde en ligne par e-mail</b><span>Pas encore activée dans cette version du jeu.</span></div>';
    if (this.state === 'on') {
      const ago = this.lastPush ? 'dernier envoi ' + SaveSys.fmtAgo(this.lastPush) : 'connecté';
      return `<div class="ms-box on"><b>Sauvegarde en ligne : ${esc(this.email)}</b><span>Ta partie est envoyée toute seule (${ago}). Sur un autre appareil ou une nouvelle version, connecte-toi avec le même e-mail pour tout retrouver.</span>${this.err ? '<span class="ms-err">' + esc(this.err) + '</span>' : ''}
        <div><button type="button" data-ms="push">Sauvegarder maintenant</button><button type="button" data-ms="logout" class="ghost">Se déconnecter</button><button type="button" data-ms="del" class="ghost danger">Supprimer mon compte</button></div></div>`;
    }
    if (this.step === 'code') return `<form class="ms-box" data-ms-form="code"><b>Code envoyé à ${esc(this.email)}</b><span>Regarde tes e-mails (et les indésirables) et tape le code à 6 chiffres.</span>${this.err ? '<span class="ms-err">' + esc(this.err) + '</span>' : ''}
        <div><input class="ms-in code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456"><button type="submit"${this.busy ? ' disabled' : ''}>Valider</button><button type="button" data-ms="back" class="ghost">Changer d'adresse</button></div></form>`;
    return `<form class="ms-box" data-ms-form="email"><b>Sauvegarde en ligne par e-mail</b><span>Tape ton adresse : tu reçois un code, et ta partie est gardée en ligne. En rouvrant le jeu, même e-mail = tout revient.</span>${this.err ? '<span class="ms-err">' + esc(this.err) + '</span>' : ''}
        <div><input class="ms-in" type="email" autocomplete="email" placeholder="ton@adresse.fr" value="${esc(this.email)}"><button type="submit"${this.busy ? ' disabled' : ''}>Recevoir un code</button></div>
        <small>Ton adresse sert seulement à retrouver ta sauvegarde. <a href="#" data-ms="privacy">Confidentialité</a></small></form>`;
  },
  bind(host) {
    host.querySelectorAll('[data-ms]').forEach(b => b.onclick = (e) => {
      e.preventDefault(); const a = b.dataset.ms;
      if (a === 'push') { this.push(true).then(() => UIHooks.toast(this.err ? this.err : 'Sauvegardé en ligne')); }
      if (a === 'logout') this.logout();
      if (a === 'back') { this.step = 'email'; this.err = ''; this.ui(); }
      if (a === 'del') { if (!b.dataset.arm) { b.dataset.arm = '1'; b.textContent = 'Confirmer la suppression'; setTimeout(() => { if (b.isConnected) { delete b.dataset.arm; b.textContent = 'Supprimer mon compte'; } }, 4000); return; } this.deleteAccount(); }
      if (a === 'privacy') this.privacy();
    });
    const f = host.querySelector('[data-ms-form]');
    if (f) f.onsubmit = (e) => { e.preventDefault(); const v = f.querySelector('input').value; if (f.dataset.msForm === 'code') this.verify(v); else this.sendCode(v); };
  },
  ui(light) { if (!HEADLESS && typeof SaveSys !== 'undefined') SaveSys.ui(); },
  privacy() {
    const c = this.cfg() || {};
    const t = 'Confidentialité — sauvegarde en ligne\n\n'
      + '• Données gardées : ton adresse e-mail et ta sauvegarde de jeu (carrières, argent, voitures, armes, position). Rien d\'autre.\n'
      + '• Pourquoi : te permettre de retrouver ta partie sur un autre appareil ou une nouvelle version du jeu.\n'
      + '• Où : chez Supabase (hébergeur de la base de données)' + (c.region ? ', ' + c.region : '') + '. L\'e-mail du code est envoyé par le service d\'envoi configuré.\n'
      + '• Durée : tant que ton compte existe. « Supprimer mon compte » efface tout immédiatement.\n'
      + '• Responsable : ' + (c.owner || 'l\'auteur du jeu') + (c.contact ? ' — contact : ' + c.contact : '') + '.\n'
      + '• Tes droits (RGPD) : accès, rectification, effacement, en écrivant au contact ci-dessus. Tu peux aussi saisir la CNIL.';
    if (HEADLESS || typeof document === 'undefined') return t;
    const box = document.getElementById('ms-privacy'); if (box) { box.querySelector('pre').textContent = t; box.hidden = false; const x = box.querySelector('button'); if (x) x.onclick = () => { box.hidden = true; }; }
    return t;
  },
};
