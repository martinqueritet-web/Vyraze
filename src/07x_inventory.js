/* =====================================================================
   Module 07x (v51) : inventaire d'armes
   Touche I (ou bouton « Armes » sur iPad, ou menu → Armes) : toutes tes armes rangées par famille,
   munitions de chacune, ses caractéristiques, équipements (gilet, silencieux, lunette, chargeurs) et
   choix de l'arme en main. Le jeu est en pause pendant qu'il est ouvert.
   ===================================================================== */
const Inventory = {
  owns(k) { const g = Weapons.owned(); return g[k] > 0 || !!(Career.s && Career.s.gunOwn && Career.s.gunOwn[k]); },
  list() { return WEAPON_ORDER.filter(k => WEAPONS[k] && this.owns(k)); },
  open() {
    if (HEADLESS || typeof UI === 'undefined') return;
    const m = document.getElementById('menu'); if (!m) return;
    if (!m.classList.contains('show')) UI.toggleMenu();
    Settings.showTab('weapons'); this.ui();
  },
  equip(k) {
    const G = Game;
    if (G.mode === 'car' && WEAPONS[k] && (WEAPONS[k].long || WEAPONS[k].melee || WEAPONS[k].proj)) { UIHooks.toast('Au volant, seulement les pistolets et les mitraillettes'); }
    Weapons.equip(''); Weapons.equip(k); Weapons.anim = null; Weapons.drawK = 1; Foot.app.gunOut = !!k;
    this.ui();
  },
  init() { if (HEADLESS || typeof document === 'undefined') return; const b = document.getElementById('b-inv'); if (b) b.onclick = (e) => { e.preventDefault(); this.open(); }; },
  ui() {
    if (HEADLESS || typeof document === 'undefined') return;
    const host = document.getElementById('set-weapons'); if (!host) return;
    const g = Weapons.owned(), L = this.list();
    const mx = { dmg: 130, rate: 16, range: 260, mag: 100 };
    const bar = (lab, v, m, txt) => '<div class="arm-bar"><span>' + lab + '</span><i><u style="width:' + Math.round(Math.min(1, v / m) * 100) + '%"></u></i><em>' + txt + '</em></div>';
    let h = '';
    // équipements
    const arm = Arsenal.armor(), gear = GEAR.filter(x => !x.id.startsWith('vest') && Arsenal.has(x.id));
    h += '<div class="inv-gear"><div class="inv-vest"><b>Gilet pare-balles</b><i><u style="width:' + Math.round(Math.min(100, arm)) + '%"></u></i><span>' + (arm > 0 ? Math.round(arm) + ' / 100' : 'aucun (en vente à l\'armurerie)') + '</span></div>'
      + '<div class="inv-tags">' + (gear.length ? gear.map(x => '<em>' + esc(x.name) + '</em>').join('') : '<span>Aucun accessoire (silencieux, lunette, chargeurs) pour l\'instant</span>') + '</div></div>';
    // v53 : nourriture
    { const s = Career.s, F = Object.keys(s.food || {}).filter(k => s.food[k] > 0 && FOOD_BY_ID[k]);
      h += '<h3 class="inv-cls">Nourriture · faim ' + Math.round(s.hunger) + ' %</h3>';
      h += F.length ? '<div class="inv-grid">' + F.map(k => { const f = FOOD_BY_ID[k], e = f.effects; return '<div class="inv-card food"><b>' + f.image + ' ' + esc(f.name) + ' × ' + s.food[k] + '</b><span class="inv-acc">' + [e.hp ? '+' + e.hp + ' vie' : '', e.hunger ? '+' + e.hunger + ' satiété' : '', e.buff ? FOOD_BUFFS[e.buff].name + ' (' + FOOD_BUFFS[e.buff].desc + ')' : ''].filter(Boolean).join(' · ') + '</span><button type="button" data-eat="' + k + '">' + (f.category.startsWith('Boisson') ? 'Boire' : 'Manger') + '</button></div>'; }).join('') + '</div>'
        : '<p class="inv-empty">Ton sac est vide. Cafés, restaurants et supérettes : entre et va au comptoir. Touche H : manger ce que tu as.</p>'; }
    if (!L.length) h += '<p class="inv-empty">Tu n\'as encore aucune arme. Les armureries sont sur la carte (icône cible grise).</p>';
    h += '<div class="inv-acts"><button type="button" class="act" data-inv="">Ranger l\'arme</button><span>Raccourcis : I = inventaire · Tab = roue des armes</span></div>';
    for (const [cid, cname, ks] of WEAPON_CLASSES) {
      const own = ks.filter(k => L.includes(k)); if (!own.length) continue;
      h += '<h3 class="inv-cls">' + esc(cname) + '</h3><div class="inv-grid">';
      for (const k of own) {
        const W = WEAPONS[k], cur = Weapons.cur === k;
        const dmg = W.proj ? 200 : W.dmg * (W.pellets || 1), rps = 1 / W.rate;
        const ammo = W.melee ? 'Corps à corps' : (cur ? Weapons.clip + ' dans le chargeur · ' : '') + (g[k] || 0) + ' munition' + ((g[k] || 0) > 1 ? 's' : '');
        const acc = [Arsenal.quiet(k) ? 'silencieux' : '', SCOPEABLE.has(k) && Arsenal.has('scope') ? 'lunette' : '', !W.melee && Arsenal.has('extmag') ? 'grand chargeur' : ''].filter(Boolean).join(' · ');
        h += '<div class="inv-card' + (cur ? ' cur' : '') + '"><b>' + esc(W.name) + '</b><span class="inv-ammo' + (!W.melee && !(g[k] > 0) ? ' low' : '') + '">' + ammo + '</span>' + (acc ? '<span class="inv-acc">' + acc + '</span>' : '')
          + bar('Dégâts', dmg, mx.dmg, W.proj ? 'explosion' : Math.round(dmg)) + bar('Cadence', rps, mx.rate, W.melee ? '—' : rps.toFixed(1) + '/s') + bar('Portée', W.aimRange, mx.range, Math.round(W.aimRange) + ' m') + (W.melee ? '' : bar('Chargeur', Arsenal.apply ? (W.mag) : W.mag, mx.mag, String(W.mag)))
          + '<button type="button" data-inv="' + k + '"' + (cur ? ' disabled' : '') + '>' + (cur ? 'En main' : 'Prendre en main') + '</button></div>';
      }
      h += '</div>';
    }
    host.innerHTML = h;
    host.querySelectorAll('[data-eat]').forEach(b => b.onclick = () => { Life.consume(b.dataset.eat); this.ui(); });
    host.querySelectorAll('[data-inv]').forEach(b => b.onclick = () => { const k = b.dataset.inv; if (!k) { Weapons.equip(''); this.ui(); } else this.equip(k); });
  },
};
