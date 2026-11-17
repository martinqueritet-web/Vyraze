/* =====================================================================
   Module 07t (v47) : paramètres
   Graphismes (ombres, distance de vue, résolution, densité de voitures et de passants, effets),
   son (général, moteurs, armes, ambiance, musique des clubs), commandes (sensibilité, axe inversé,
   taille des boutons tactiles, aide à la visée), affichage (mini-carte, km/h ou mph, aides, bulles de dialogue).
   Enregistrés dans le navigateur (localStorage), appliqués immédiatement.
   ===================================================================== */
const SETTINGS_KEY = 'asphalte.settings';
const Settings = {
  c: null,
  defaults() {
    return { shadows: 'auto', view: 1, res: 1, traffic: 1, peds: 1, post: 'auto', look: 'real', mblur: true, ssr: true, rays: true,
      master: 0.7, engine: 1, weapons: 1, ambient: 1, music: 1,
      sens: 1, invertY: false, btn: 1, assist: true,
      minimap: true, unit: 'kmh', hints: true, bubbles: true, clip: 'auto' };
  },
  load() {
    this.c = this.defaults();
    try { const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SETTINGS_KEY) : null; if (raw) Object.assign(this.c, JSON.parse(raw)); } catch (e) { }
    return this.c;
  },
  save() { try { if (typeof localStorage !== 'undefined') localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.c)); } catch (e) { } },
  set(k, v) { this.c[k] = v; this.save(); this.apply(k); },
  /* réglage de qualité ajusté par les préférences (appelé par Game.setQuality) */
  adjust(q) {
    const c = this.c || this.load(); const o = Object.assign({}, q);
    o.fogFar = q.fogFar * c.view; o.trafficR = (q.trafficR || 330) * Math.min(1.15, Math.max(0.75, c.view));
    o.traffic = Math.round(q.traffic * c.traffic); o.peds = Math.round(q.peds * c.peds);
    if (c.shadows === 'off') { o.shadow = 0; o.shadowR = 0; } else if (c.shadows === 'on' && !q.shadow) { o.shadow = 2048; o.shadowR = 62; }
    if (c.post === 'off') o.post = false; else if (c.post === 'on') o.post = true;
    return o;
  },
  vol(cat) { const c = this.c || this.load(); return c[cat] === undefined ? 1 : c[cat]; },
  applySound() {
    if (typeof Sfx === 'undefined' || !Sfx.on) return; const c = this.c;
    Sfx.master.gain.value = c.master; if (Sfx.ambG) Sfx.ambG.gain.value = c.ambient; if (Sfx.musicG) Sfx.musicG.gain.value = c.music;
    if (typeof EngineAudio !== 'undefined' && EngineAudio.bus) EngineAudio.bus.gain.value = 0.5 * c.engine;
  },
  apply(k) {
    const c = this.c; if (HEADLESS) return;
    if (k === 'clip' && typeof Clip !== 'undefined') Clip.reconfig();
    if (!k || ['shadows', 'view', 'traffic', 'peds', 'post'].includes(k)) { if (typeof Game !== 'undefined' && Game.renderer && k) Game.setQuality(Game.qKey); }
    if (!k || k === 'res') { if (typeof Game !== 'undefined' && Game.renderer) Game.applyPR(); }
    if (!k || ['master', 'engine', 'weapons', 'ambient', 'music'].includes(k)) this.applySound();
    if (!k || k === 'btn') document.body.style.setProperty('--bs', c.btn);
    if (!k || k === 'minimap') { const m = document.getElementById('mapwrap'); if (m) m.style.visibility = c.minimap ? '' : 'hidden'; }
    if (!k || k === 'hints') document.body.classList.toggle('nohints', !c.hints);
    if (!k || k === 'unit') { const u = document.querySelector('#cluster .unit'); if (u) u.textContent = c.unit === 'mph' ? 'mph' : 'km/h'; }
  },
  speed(ms) { return this.c && this.c.unit === 'mph' ? ms * 2.23694 : ms * 3.6; },

  /* ---------- interface ---------- */
  tab: 'game',
  build() {
    if (HEADLESS) return; const c = this.c;
    const host = document.getElementById('set-body'); if (!host) return;
    const S = (lab, key, opts, sub) => `<div class="st-row"><span>${lab}${sub ? '<small>' + sub + '</small>' : ''}</span><div class="st-seg" data-k="${key}">${opts.map(([v, t]) => `<button type="button" data-v="${v}" class="${String(c[key]) === String(v) ? 'sel' : ''}">${t}</button>`).join('')}</div></div>`;
    const R = (lab, key, min, max, step, fmt) => `<div class="st-row"><span>${lab}</span><label class="st-range"><input type="range" id="st-${key}" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${c[key]}"><output>${fmt(c[key])}</output></label></div>`;
    const T = (lab, key, sub) => `<div class="st-row"><span>${lab}${sub ? '<small>' + sub + '</small>' : ''}</span><button type="button" class="st-tog ${c[key] ? 'on' : ''}" data-t="${key}" aria-pressed="${!!c[key]}"><i></i></button></div>`;
    const pct = (v) => Math.round(v * 100) + ' %';
    const pane = {
      gfx: S('Rendu', 'look', [['real', 'Ultra réaliste'], ['classic', 'Classique']])
        + T('Flou de mouvement', 'mblur', 'Ordinateur, qualité Haute ou Ultra') + T('Reflets au sol', 'ssr', 'Chaussée mouillée, flaques, lumières de la ville la nuit (ordinateur, Haute ou Ultra)') + T('Rayons de soleil', 'rays', 'À travers les bâtiments et les arbres')
        + S('Ombres', 'shadows', [['auto', 'Selon la qualité'], ['off', 'Désactivées'], ['on', 'Toujours']])
        + R('Distance de vue', 'view', 0.6, 1.4, 0.1, pct) + R('Résolution', 'res', 0.5, 1, 0.05, pct)
        + R('Voitures en circulation', 'traffic', 0.3, 1.3, 0.1, pct) + R('Passants', 'peds', 0.3, 1.3, 0.1, pct)
        + S('Effets (occultation, éclat)', 'post', [['auto', 'Selon la qualité'], ['off', 'Désactivés'], ['on', 'Activés']])
        + '<p class="st-note">Le niveau de qualité et le mode Fluidité/Beauté sont dans l\'onglet Partie. Sur iPad et iPhone, la qualité reste plafonnée à « Moyenne » pour ne pas dépasser la mémoire autorisée par Safari.</p>',
      sound: R('Volume général', 'master', 0, 1, 0.05, pct) + R('Moteurs', 'engine', 0, 1.5, 0.05, pct) + R('Armes et explosions', 'weapons', 0, 1.5, 0.05, pct)
        + R('Ambiance (vent, pluie, sirènes)', 'ambient', 0, 1.5, 0.05, pct) + R('Musique des boîtes de nuit', 'music', 0, 1.5, 0.05, pct),
      ctrl: R('Sensibilité de la caméra', 'sens', 0.4, 2, 0.05, (v) => v.toFixed(2) + ' ×') + T('Inverser l\'axe vertical', 'invertY')
        + T('Aide à la visée', 'assist', 'Le tir se cale sur la cible la plus proche du viseur')
        + R('Taille des boutons tactiles', 'btn', 0.8, 1.3, 0.05, pct),
      disp: T('Mini-carte', 'minimap') + S('Vitesse', 'unit', [['kmh', 'km/h'], ['mph', 'mph']])
        + T('Aides à l\'écran', 'hints', 'Les indications « E — … » près des lieux et des personnes')
        + T('Bulles de dialogue', 'bubbles', 'Ce que disent les passants, au-dessus de leur tête')
        + S('Clips vidéo', 'clip', [['auto', 'Auto'], ['on', 'En continu'], ['off', 'À la demande']], 'En continu : le bouton Clip garde les 10 à 20 dernières secondes (ordinateur). À la demande : il filme les 12 secondes suivantes (plus léger, iPad).'),
    };
    for (const k in pane) { const el = document.getElementById('set-' + k); if (el) el.innerHTML = pane[k]; }
    host.querySelectorAll('.st-seg button').forEach(b => b.onclick = () => { const k = b.parentNode.dataset.k; this.set(k, b.dataset.v); b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b)); });
    host.querySelectorAll('input[type=range]').forEach(inp => { const k = inp.dataset.k, out = inp.nextElementSibling, fmt = k === 'sens' ? (v) => v.toFixed(2) + ' ×' : pct;
      inp.oninput = () => { out.textContent = fmt(+inp.value); if (['master', 'engine', 'weapons', 'ambient', 'music', 'btn', 'res'].includes(k)) this.set(k, +inp.value); else this.c[k] = +inp.value; };
      inp.onchange = () => this.set(k, +inp.value); });
    host.querySelectorAll('.st-tog').forEach(b => b.onclick = () => { const k = b.dataset.t, v = !this.c[k]; this.set(k, v); b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); });
    this.showTab(this.tab);
  },
  showTab(t) {
    this.tab = t;
    document.querySelectorAll('#menu .st-nav button').forEach(b => b.classList.toggle('sel', b.dataset.tab === t));
    document.querySelectorAll('#menu .st-pane').forEach(p => p.hidden = p.dataset.tab !== t);
    try { if (t === 'weapons') Inventory.ui(); else if (t === 'cars') MyCars.ui(); else if (t === 'online') Online.ui(); else if (t === 'saves') SaveSys.ui(); else if (t === 'home') Furni.menuUI(); else if (t === 'defis') { const el = document.getElementById('set-defis'); if (el) el.innerHTML = Events.html() + Daily.html(); } else if (t === 'ranks') Records.show(); } catch (e) { }
  },
  initUI() {
    if (HEADLESS) return;
    document.querySelectorAll('#menu .st-nav button').forEach(b => b.onclick = () => this.showTab(b.dataset.tab));
    // nouvelle partie : confirmation dans la page (pas de boîte de dialogue du navigateur)
    const w = document.getElementById('m-wipe'); if (w) { w.onclick = null; w.addEventListener('click', (e) => { e.stopImmediatePropagation(); if (!w.dataset.arm) { w.dataset.arm = '1'; w.textContent = 'Confirmer : tout effacer ?'; w.classList.add('warn'); setTimeout(() => { delete w.dataset.arm; w.textContent = 'Nouvelle partie'; w.classList.remove('warn'); }, 4000); return; } Career.reset(); Career.applyOutfit && Career.applyOutfit(); UIHooks.toast('Nouvelle partie'); delete w.dataset.arm; w.textContent = 'Nouvelle partie'; w.classList.remove('warn'); UI.toggleMenu(); }, true); }
    this.build(); this.apply();
  },
};
Settings.load();
