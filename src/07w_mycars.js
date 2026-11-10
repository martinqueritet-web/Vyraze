/* =====================================================================
   Module 07w (v51) : mes voitures
   - chaque voiture à toi (la Saetta principale + celles achetées ou gardées) est repérée sur la mini-carte et
     la grande carte (icône de sa couleur, la principale cerclée d'or)
   - elles restent là où tu les as garées, même après avoir fermé le jeu (position enregistrée dans la carrière)
   - menu → « Mes voitures » : où est chacune, à quelle distance, et le GPS pour y aller
     (une voiture qui n'est nulle part dans la ville attend à la concession, d'où on la sort gratuitement)
   ===================================================================== */
const MyCars = {
  synced: false,
  nameOf(rec) { return rec.type === 'super' ? 'Fulmine Saetta' : (CAR_TYPES[rec.type] || {}).name || 'Voiture'; },
  hexOf(rec) { return rec.type === 'super' ? (PAINTS[rec.color] || PAINTS[0]).hex : (typeof rec.color === 'number' ? rec.color : 0x8b8f94); },
  /* où est chaque voiture en ce moment */
  where(G) {
    const out = [], recs = (Career.s && Career.s.cars) || [];
    const parked = new Map(); for (const c of Traffic.cars) if (c.pveh && c.pveh.ownId && !c.dead) parked.set(c.pveh.ownId, c);
    for (const rec of recs) {
      const e = { rec, name: this.nameOf(rec), main: rec.id === 'saetta', hex: this.hexOf(rec), state: 'garage', x: 0, z: 0 };
      if (G && G.player && G.player.ownId === rec.id && G.mode !== 'plane' && G.mode !== 'boat') { e.state = G.mode === 'car' ? 'drive' : 'here'; e.x = G.player.pos.x; e.z = G.player.pos.z; }
      else if (parked.has(rec.id)) { const c = parked.get(rec.id); e.state = 'parked'; e.x = c.pos.x; e.z = c.pos.z; }
      else if (rec.at && !this.synced) { e.state = 'parked'; e.x = rec.at.x; e.z = rec.at.z; }
      out.push(e);
    }
    return out;
  },
  /* enregistrement : position de chaque voiture garée */
  capture(s) {
    if (!this.synced || typeof Game === 'undefined' || !Game.player) return;
    const G = Game, parked = new Map(); for (const c of Traffic.cars) if (c.pveh && c.pveh.ownId && !c.dead) parked.set(c.pveh.ownId, c);
    for (const rec of s.cars || []) {
      if (G.player.ownId === rec.id) { const f = fwdOf(G.player.yaw), cg = (G.car && G.car.cgZ) || 0; rec.at = { x: +(G.player.pos.x - f.x * cg).toFixed(2), z: +(G.player.pos.z - f.z * cg).toFixed(2), yaw: +G.player.yaw.toFixed(3) }; continue; }
      const c = parked.get(rec.id);
      if (c) rec.at = { x: +c.pos.x.toFixed(2), z: +c.pos.z.toFixed(2), yaw: +c.yaw.toFixed(3) };
      else delete rec.at;   // détruite ou rapatriée : elle attend à la concession
    }
  },
  /* au chargement : chaque voiture garée est remise à sa place */
  sync(G) {
    try {
      const recs = (Career.s && Career.s.cars) || [], mine = new Set(recs.map(r => r.id));
      // voitures d'une autre carrière : retirées
      for (const c of Traffic.cars.slice()) if (c.pveh && c.pveh.ownId && !mine.has(c.pveh.ownId) && c.pveh !== G.player) Traffic.remove(c);
      const have = new Set(); for (const c of Traffic.cars) if (c.pveh && c.pveh.ownId) have.add(c.pveh.ownId);
      for (const rec of recs) {
        if (!rec.at || have.has(rec.id) || (G.player && G.player.ownId === rec.id)) continue;
        this.spawnParked(G, rec);
      }
    } catch (e) { if (typeof console !== 'undefined') console.warn('voitures garées', e); }
    this.synced = true;
  },
  spawnParked(G, rec) {
    const a = rec.at, type = rec.type || 'super', f = fwdOf(a.yaw || 0);
    let veh, car;
    if (type === 'super') {
      car = buildSupercar(this.hexOf(rec)); G.scene.add(car.root);
      veh = new Vehicle(); veh.kind = 'player'; veh.len = 4.65; veh.W = 2.02; veh.reach = 3; car.cgZ = car.cgZ || 0;
    } else {
      if (!CAR_TYPES[type]) return;
      const mm = makeCarMesh(type, this.hexOf(rec)); G.scene.add(mm.group); carMeshLOD(mm, 0);
      veh = new Vehicle(vehicleSpec(type)); veh.kind = 'player'; car = PlayerCars.visual(type, mm);
    }
    const cg = car.cgZ || 0; veh.setPose(a.x + f.x * cg, a.z + f.z * cg, a.yaw || 0);
    veh.ownId = rec.id; Career.applyCar(veh);
    if (car.root) { car.root.position.set(a.x, World.heightAt(a.x, a.z), a.z); car.root.rotation.y = a.yaw || 0; }
    PlayerCars.parkAs(G, veh, car, false);
  },
  /* ---------- cartes ---------- */
  drawMini(g, T, dpr) {
    if (typeof Game === 'undefined') return;
    for (const e of this.where(Game)) {
      if (e.state === 'garage' || e.state === 'drive') continue;
      const [a, b] = T(e.x, e.z); this.icon(g, a, b, dpr * 0.9, e);
    }
  },
  drawBig(g, sx, sy, dpr) {
    if (typeof Game === 'undefined') return;
    g.font = `700 ${11 * dpr}px Inter, sans-serif`; g.textAlign = 'center';
    for (const e of this.where(Game)) {
      if (e.state === 'garage' || e.state === 'drive') continue;
      const a = sx(e.x), b = sy(e.z); this.icon(g, a, b, dpr * 1.2, e);
      g.fillStyle = 'rgba(255,255,255,0.92)'; const w = g.measureText(e.name).width + 10 * dpr; g.fillRect(a - w / 2, b + 11 * dpr, w, 15 * dpr); g.fillStyle = '#111'; g.fillText(e.name, a, b + 22 * dpr);
    }
  },
  icon(g, x, y, s, e) {
    const w = 15 * s, h = 9 * s;
    g.save(); g.translate(x, y);
    if (e.main) { g.fillStyle = '#e8b400'; g.beginPath(); g.arc(0, 0, 11 * s, 0, 7); g.fill(); }
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, (e.main ? 9 : 10) * s, 0, 7); g.fill();
    g.fillStyle = '#' + e.hex.toString(16).padStart(6, '0');
    g.beginPath(); if (g.roundRect) g.roundRect(-w / 2, -h / 2 + 0.5 * s, w, h, 2.5 * s); else g.rect(-w / 2, -h / 2 + 0.5 * s, w, h); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(-w / 2 + 3.5 * s, -h / 2 + 1.8 * s, w - 7 * s, 2.6 * s);
    g.fillStyle = '#111'; g.beginPath(); g.arc(-w / 2 + 3.5 * s, h / 2 + 0.6 * s, 1.8 * s, 0, 7); g.arc(w / 2 - 3.5 * s, h / 2 + 0.6 * s, 1.8 * s, 0, 7); g.fill();
    g.strokeStyle = '#111'; g.lineWidth = 1.2 * s; g.beginPath(); g.arc(0, 0, (e.main ? 11 : 10) * s, 0, 7); g.stroke();
    g.restore();
  },
  /* ---------- menu « Mes voitures » ---------- */
  nearestDealer(G) {
    const P = G.focusPos(); let best = null, bd = 1e12;
    for (const p of (typeof PlaceIndex !== 'undefined' ? PlaceIndex.list : [])) if (p.t === 'dealer') { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < bd) { bd = d; best = p; } }
    return best;
  },
  ui() {
    if (HEADLESS || typeof document === 'undefined') return;
    const host = document.getElementById('set-cars'); if (!host || typeof Game === 'undefined') return;
    const G = Game, P = G.focusPos(), L = this.where(G), dealer = this.nearestDealer(G);
    const state = (e) => e.state === 'drive' ? 'Tu es au volant' : e.state === 'here' ? 'Garée à ' + fmtDist(Math.hypot(e.x - P.x, e.z - P.z)) + ' (la dernière que tu as conduite)' : e.state === 'parked' ? 'Garée à ' + fmtDist(Math.hypot(e.x - P.x, e.z - P.z)) + (typeof Minds !== 'undefined' && Minds.placeName ? ' · ' + Minds.placeName(e.x, e.z) : '') : 'À la concession' + (dealer ? ' (' + fmtDist(Math.hypot(dealer.x - P.x, dealer.z - P.z)) + ')' : '') + ' : sors-la gratuitement';
    host.innerHTML = '<p class="mc-help">Tes voitures restent là où tu les gares, même quand tu fermes le jeu. Sur la carte : l\'icône de leur couleur, la principale cerclée d\'or.</p>' + L.map((e, i) => `<div class="mc-row${e.main ? ' main' : ''}"><i style="background:#${e.hex.toString(16).padStart(6, '0')}"></i><div><b>${esc(e.name)}${e.main ? ' <em>principale</em>' : ''}</b><span>${esc(state(e))}</span></div>${e.state === 'drive' ? '' : `<button type="button" data-mc="${i}">GPS</button>`}</div>`).join('');
    host.querySelectorAll('[data-mc]').forEach(b => b.onclick = () => {
      const e = L[+b.dataset.mc]; if (!e) return;
      if (e.state === 'garage') { if (!dealer) { UIHooks.toast('Aucune concession connue pour l\'instant'); return; } Route.set(dealer.x, dealer.z); UIHooks.toast('GPS : concession la plus proche'); }
      else { Route.set(e.x, e.z); UIHooks.toast('GPS : ' + e.name); }
      if (typeof UI !== 'undefined') UI.toggleMenu();
    });
  },
};
