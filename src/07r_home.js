/* =====================================================================
   Module 07r (v45) : ton logement de départ
   Un petit appartement en ville, à deux pas du point de départ : panneau « CHEZ TOI », icône ⌂ sur les cartes.
   À l'intérieur, le lit permet de dormir : l'heure avance, la santé revient, la partie est sauvegardée.
   ===================================================================== */
const Home = {
  door: null, t: 0, introT: 0,
  /* le logement : la porte d'appartement la plus proche du départ (déterministe, retrouvée à chaque partie) */
  ensure() {
    if (this.door !== null) return this.door;
    const S = Career.s; let L = Heists.doors('apart', null, START.x, START.z, 12, 450);
    if (!L.length) L = Heists.doors('lobby', null, START.x, START.z, 12, 600);
    if (S.home) { const f = L.find(d => d.b.id === S.home.id); if (f) return this.setDoor(f); }
    const taken = Heists.contacts().map(c => c.door && c.door.b).filter(Boolean);
    L = L.filter(d => !Career.forSale(d.b) && !taken.includes(d.b) && !d.b.kit);
    const d = L[0]; if (!d) return (this.door = false);
    S.home = { id: d.b.id, x: Math.round(d.x), z: Math.round(d.z) }; Career.touch();
    return this.setDoor(d);
  },
  setDoor(d) { Object.assign(d, Heists.front(d)); return (this.door = d); },
  is(b) { const h = Career.s && Career.s.home; return !!(h && b && b.id === h.id); },
  pos() { const d = this.ensure(); return d ? { x: d.x, z: d.z } : null; },
  bedNear(G) {
    const it = G.interior; if (G.mode !== 'interior' || !it || !this.is(it.b) || !it.bed) return false;
    return Math.hypot(Foot.pos.x - it.bed.x, Foot.pos.z - it.bed.z) < 2.0 && Foot.pos.y < 0.6;
  },
  /* dormir : jusqu'au matin si c'est la nuit, sinon une sieste de 6 h */
  sleep(G) {
    if (Wanted.stars > 0) { UIHooks.toast('Impossible de dormir avec la police aux trousses'); return; }
    const h = G.tod, dh = (h >= 20 || h < 6) ? mod(8 - h, 24) : 6;
    G.tod = mod(h + dh, 24); if (Career.prevTod !== null) Career.prevTod = G.tod;
    if (typeof Weapons !== 'undefined') Weapons.hp = 100;
    if (G.player) G.player.health = Math.max(G.player.health, 100);
    Career.save();
    if (!HEADLESS && typeof document !== 'undefined') { const f = document.createElement('div'); f.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;transition:opacity .6s;z-index:60;pointer-events:none'; document.body.appendChild(f); requestAnimationFrame(() => { f.style.opacity = '1'; setTimeout(() => { f.style.opacity = '0'; setTimeout(() => f.remove(), 700); }, 900); }); }
    UIHooks.toast('Bien dormi (' + fmtTime(G.tod) + ') — partie sauvegardée, santé au maximum');
    this.slept = (this.slept || 0) + 1;
  },
  update(dt, G) {
    if (!G.started) return;
    this.t += dt; if (this.t < 2.5) return;
    if (this.door === null) this.ensure();
    if (this.door && !Career.s.homeIntro) {
      Career.s.homeIntro = true; Career.touch();
      UIHooks.toast('Ton studio est juste à côté (⌂ bleu sur la carte) : entre et dors dans le lit pour sauvegarder');
      if (typeof Missions !== 'undefined' && G.mode !== 'interior' && !Route.dest && !HEADLESS && !Missions.active && !Heists.active) Missions.gps({ x: this.door.cx, z: this.door.cz });   // seulement si aucun itinéraire n'est en cours
    }
  },
};
