/* =====================================================================
   Module 07s (v47) : arsenal complet
   - 21 armes en 7 familles : pistolets, mitraillettes, fusils à pompe, fusils, lourdes, explosifs, corps à corps
   - équipement : gilet pare-balles (léger / lourd), silencieux, lunette, chargeurs grande capacité
   - projectiles (roquette, grenade de lance-grenades, grenade à main) et explosions (boule de feu, fumée,
     souffle qui renverse les gens et cabosse les voitures, onde de choc, brûlure au sol)
   - armes blanches : couteau et batte, avec un vrai geste de frappe
   - sons de tir propres à chaque famille (le silencieux étouffe le coup)
   Les noms sont génériques (aucune marque réelle).
   ===================================================================== */
Object.assign(WEAPONS, {
  heavypistol: { name: 'Pistolet lourd', dmg: 52, rate: 0.42, range: 44, aimRange: 80, mag: 8, reload: 1.6, spread: 0.007, kick: 0.026 },
  autopistol: { name: 'Pistolet automatique', dmg: 22, rate: 0.07, range: 34, aimRange: 55, mag: 18, reload: 1.4, spread: 0.014, kick: 0.007 },
  microsmg: { name: 'Micro-mitraillette', dmg: 15, rate: 0.06, range: 30, aimRange: 50, mag: 25, reload: 1.6, spread: 0.018, kick: 0.006 },
  pdw: { name: 'Mitraillette tactique', dmg: 20, rate: 0.08, range: 40, aimRange: 70, mag: 30, reload: 1.9, spread: 0.008, kick: 0.006, long: 0.62 },
  huntshot: { name: 'Fusil de chasse superposé', dmg: 18, pellets: 9, rate: 0.32, range: 26, aimRange: 34, mag: 2, reload: 2.4, spread: 0.035, kick: 0.07, long: 1.05 },
  autoshot: { name: 'Fusil à pompe automatique', dmg: 13, pellets: 7, rate: 0.28, range: 20, aimRange: 26, mag: 8, reload: 2.9, spread: 0.055, kick: 0.04, long: 0.95 },
  carbine: { name: 'Carabine', dmg: 31, rate: 0.13, range: 64, aimRange: 120, mag: 30, reload: 2.1, spread: 0.005, kick: 0.009, long: 0.9 },
  battle: { name: 'Fusil de combat', dmg: 44, rate: 0.17, range: 70, aimRange: 130, mag: 20, reload: 2.4, spread: 0.0055, kick: 0.016, long: 1.0 },
  lmg: { name: 'Mitrailleuse', dmg: 29, rate: 0.085, range: 64, aimRange: 110, mag: 100, reload: 4.6, spread: 0.011, kick: 0.009, long: 1.15 },
  hunting: { name: 'Carabine de chasse', dmg: 95, rate: 1.0, range: 100, aimRange: 220, mag: 5, reload: 2.8, spread: 0.0012, hipSpread: 0.025, kick: 0.05, long: 1.15, zoom: 24 },
  gl: { name: 'Lance-grenades', dmg: 0, rate: 0.9, range: 60, aimRange: 80, mag: 6, reload: 3.6, spread: 0.004, kick: 0.05, long: 1.0, proj: 'gl' },
  rpg: { name: 'Lance-roquettes', dmg: 0, rate: 1.2, range: 200, aimRange: 220, mag: 1, reload: 3.2, spread: 0.002, kick: 0.07, long: 1.25, proj: 'rocket' },
  grenade: { name: 'Grenades', dmg: 0, rate: 1.0, range: 40, aimRange: 40, mag: 1, reload: 0.6, spread: 0, kick: 0.02, proj: 'grenade', thrown: true },
  knife: { name: 'Couteau', dmg: 60, rate: 0.5, range: 1.7, aimRange: 2, mag: 1, reload: 0, spread: 0, kick: 0, melee: true },
  bat: { name: 'Batte de baseball', dmg: 42, rate: 0.75, range: 2.0, aimRange: 2.2, mag: 1, reload: 0, spread: 0, kick: 0, melee: true, blunt: true },
});
/* familles (ordre du catalogue, de la roue des armes et du changement d'arme) */
const WEAPON_CLASSES = [
  ['melee', 'Corps à corps', ['knife', 'bat']],
  ['pistol', 'Pistolets', ['pistol', 'heavypistol', 'autopistol', 'revolver']],
  ['smg', 'Mitraillettes', ['microsmg', 'smg', 'pdw']],
  ['shotgun', 'Fusils à pompe', ['shotgun', 'huntshot', 'autoshot']],
  ['rifle', 'Fusils', ['carbine', 'rifle', 'battle', 'lmg']],
  ['sniper', 'Précision', ['hunting', 'sniper']],
  ['heavy', 'Armes lourdes et explosifs', ['gl', 'rpg', 'grenade']],
];
const WEAPON_CLASS_OF = {}; for (const [c, , L] of WEAPON_CLASSES) for (const k of L) WEAPON_CLASS_OF[k] = c;
const WEAPON_ORDER = WEAPON_CLASSES.flatMap(c => c[2]);
// catalogue de l'armurerie (remplace celui de la v25) : prix, niveau, munitions fournies, boîte de munitions
ARMORY.length = 0;
ARMORY.push(
  { k: 'knife', price: 250, lvl: 1, start: 1, box: 0, boxPrice: 0, desc: 'Silencieux et rapide' },
  { k: 'bat', price: 180, lvl: 1, start: 1, box: 0, boxPrice: 0, desc: 'Renverse l\'adversaire' },
  { k: 'pistol', price: 900, lvl: 1, start: 36, box: 24, boxPrice: 60, desc: 'Fiable et précis' },
  { k: 'heavypistol', price: 2100, lvl: 2, start: 24, box: 16, boxPrice: 90, desc: 'Gros calibre, recul marqué' },
  { k: 'autopistol', price: 2600, lvl: 2, start: 54, box: 36, boxPrice: 90, desc: 'Rafales rapides, peu précis' },
  { k: 'revolver', price: 1700, lvl: 2, start: 18, box: 12, boxPrice: 80, desc: 'Six coups, très puissant' },
  { k: 'microsmg', price: 2900, lvl: 2, start: 100, box: 75, boxPrice: 140, desc: 'Compacte, s\'utilise aussi en voiture' },
  { k: 'smg', price: 3200, lvl: 2, start: 90, box: 60, boxPrice: 150, desc: 'Tir rapide' },
  { k: 'pdw', price: 4300, lvl: 3, start: 90, box: 60, boxPrice: 170, desc: 'Précise pour une mitraillette' },
  { k: 'shotgun', price: 2800, lvl: 3, start: 18, box: 12, boxPrice: 110, desc: 'Dévastateur de près' },
  { k: 'huntshot', price: 2400, lvl: 2, start: 14, box: 10, boxPrice: 90, desc: 'Deux coups, très puissant' },
  { k: 'autoshot', price: 5600, lvl: 4, start: 24, box: 16, boxPrice: 160, desc: 'Tir semi-automatique' },
  { k: 'carbine', price: 5200, lvl: 3, start: 90, box: 60, boxPrice: 220, desc: 'Polyvalente et précise' },
  { k: 'rifle', price: 6500, lvl: 4, start: 90, box: 60, boxPrice: 240, desc: 'Précis à longue portée' },
  { k: 'battle', price: 8200, lvl: 4, start: 60, box: 40, boxPrice: 260, desc: 'Gros calibre, cadence moyenne' },
  { k: 'lmg', price: 12500, lvl: 5, start: 200, box: 100, boxPrice: 380, desc: 'Chargeur de 100 cartouches' },
  { k: 'hunting', price: 4800, lvl: 3, start: 15, box: 10, boxPrice: 140, desc: 'Lunette, un tir à 200 m' },
  { k: 'sniper', price: 9500, lvl: 5, start: 15, box: 10, boxPrice: 220, desc: 'Lunette, un tir à 250 m' },
  { k: 'grenade', price: 1500, lvl: 3, start: 5, box: 5, boxPrice: 600, desc: 'À lancer, explose au bout de 3 s' },
  { k: 'gl', price: 18000, lvl: 6, start: 12, box: 6, boxPrice: 900, desc: 'Grenades qui explosent à l\'impact' },
  { k: 'rpg', price: 26000, lvl: 7, start: 4, box: 2, boxPrice: 1200, desc: 'Roquette guidée par la visée' },
);
/* équipement : un achat par objet (le gilet se recharge) */
const GEAR = [
  { id: 'vest1', name: 'Gilet pare-balles léger', price: 1200, lvl: 1, desc: '50 points de protection (rachat = gilet neuf)' },
  { id: 'vest2', name: 'Gilet pare-balles lourd', price: 3500, lvl: 3, desc: '100 points de protection (rachat = gilet neuf)' },
  { id: 'silencer', name: 'Silencieux', price: 2500, lvl: 2, desc: 'Pistolets, mitraillettes, carabines : coup étouffé, passants et police alertés de bien moins loin' },
  { id: 'scope', name: 'Lunette', price: 1800, lvl: 2, desc: 'Fusils d\'assaut, carabine, mitrailleuse : zoom en visée' },
  { id: 'extmag', name: 'Chargeurs grande capacité', price: 3000, lvl: 3, desc: '+50 % de cartouches par chargeur' },
];
const SILENCEABLE = new Set(['pistol', 'heavypistol', 'autopistol', 'microsmg', 'smg', 'pdw', 'carbine', 'rifle']);
const SCOPEABLE = new Set(['carbine', 'rifle', 'battle', 'lmg']);

const Arsenal = {
  base: null, proj: [], booms: [], group: null, light: null,
  gear() { const s = typeof Career !== 'undefined' && Career.s; return (s && (s.gear || (s.gear = {}))) || {}; },
  has(id) { return !!this.gear()[id]; },
  quiet(k) { return this.has('silencer') && SILENCEABLE.has(k); },
  /* chargeurs, lunette : appliqués aux caractéristiques (à partir des valeurs d'origine) */
  apply() {
    if (!this.base) { this.base = {}; for (const k in WEAPONS) this.base[k] = { mag: WEAPONS[k].mag, zoom: WEAPONS[k].zoom }; }
    for (const k in WEAPONS) { const W = WEAPONS[k], b = this.base[k] || (this.base[k] = { mag: W.mag, zoom: W.zoom });
      W.mag = this.has('extmag') && !W.melee && !W.thrown && k !== 'rpg' && k !== 'huntshot' ? Math.round(b.mag * 1.5) : b.mag;
      W.zoom = b.zoom || (this.has('scope') && SCOPEABLE.has(k) ? 30 : undefined); }
  },
  buyGear(G, it) {
    if (Career.level < it.lvl) { UIHooks.toast('Niveau ' + it.lvl + ' requis'); return false; }
    if (it.id !== 'vest1' && it.id !== 'vest2' && this.has(it.id)) return false;
    if (!Career.spend(it.price, it.name)) return false;
    const g = this.gear();
    if (it.id === 'vest1' || it.id === 'vest2') { Career.s.armor = it.id === 'vest2' ? 100 : Math.max(Career.s.armor || 0, 50); g.vest = it.id; }
    else g[it.id] = true;
    Career.touch(); this.apply(); UIHooks.toast(it.name + ' : équipé'); return true;
  },
  armor() { return (typeof Career !== 'undefined' && Career.s && Career.s.armor) || 0; },
  /* dégâts reçus : le gilet absorbe 70 % tant qu'il tient */
  absorb(dmg) {
    const a = this.armor(); if (a <= 0) return dmg;
    const take = Math.min(a, dmg * 0.7); Career.s.armor = Math.max(0, a - take); Career.touch();
    if (Career.s.armor <= 0) UIHooks.toast('Gilet pare-balles hors d\'usage');
    return dmg - take;
  },

  /* ---------- corps à corps ---------- */
  melee(G, W, k) {
    Weapons.cd = W.rate; Foot.swingT = 0.42; Foot.swingK = W.blunt ? 1 : 0.7;
    const fx = Math.sin(Foot.yaw), fz = Math.cos(Foot.yaw);
    let best = null, bd = W.range + 0.4;
    const test = (obj, pos, kind) => { if (!pos) return; const dx = pos.x - Foot.pos.x, dz = pos.z - Foot.pos.z, d = Math.hypot(dx, dz); if (d > bd || d < 0.05) return; if ((dx * fx + dz * fz) / d < 0.45) return; bd = d; best = { obj, kind, dx: dx / d, dz: dz / d }; };
    for (const h of Hostiles.list) if (h.state !== 'rag') test(h, h.pos, 'hostile');
    for (const o of Officers.list) if (o.state !== 'rag') test(o, o.pos, 'officer');
    for (const p of Peds.list) if (p.state !== 'rag' && p.state !== 'down' && !p.seat) test(p, p.pos, 'ped');
    setTimeoutSafe(() => {
      if (!best) { Sfx.whoosh && Sfx.whoosh(); return; }
      const o = best.obj, s = W.blunt ? 7 : 3.5;
      Sfx.thump && Sfx.thump(W.blunt ? 1 : 0.6);
      if (best.kind === 'hostile') { o.hp -= W.dmg; o.alert = true; if (o.hp <= 0) { o.state = 'rag'; o.dead = true; if (W.blunt) Rag.hit(o, { x: best.dx * s, z: best.dz * s }, s, { stay: true }); else Rag.shot(o, { x: best.dx, z: best.dz }); } }
      else if (best.kind === 'officer') { o.hpp = (o.hpp || 100) - W.dmg; if (o.hpp <= 0) { o.prev = 'leave'; o.state = 'rag'; o.unit = null; o.dead = true; Rag.hit(o, { x: best.dx * s, z: best.dz * s }, s, { stay: true }); } Wanted.report(o.hpp <= 0 ? 'killCop' : 'shootCop', true, o.pos); }
      else { o.hp = (o.hp === undefined ? 100 : o.hp) - W.dmg; o.wps = null; const dead = o.hp <= 0 || !W.blunt; if (o.seat) { o.seat.taken = false; o.seat = null; } o.state = 'rag'; if (dead) o.dead = true; Rag.hit(o, { x: best.dx * s, z: best.dz * s }, s, { stay: dead }); Peds.panic(o.pos.x, o.pos.z, 20); Wanted.report('shootCiv', Wanted.copsSee(o.pos, 50), o.pos); }
      Weapons.hitT = 0; Cam.shake(0.12);
    }, 170);
  },

  /* ---------- projectiles ---------- */
  init(scene) {
    if (this.group || HEADLESS) { this.scene = scene; return; }
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group);
    this.mRocket = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8).rotateX(Math.PI / 2), std({ color: 0x4a5040, roughness: 0.6, metalness: 0.3 }));
    this.mGren = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), std({ color: 0x3a4232, roughness: 0.7 }));
    this.fireMat = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.ballGeo = new THREE.SphereGeometry(1, 18, 12);
    this.ringGeo = new THREE.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2);
    this.scorchMat = new THREE.MeshBasicMaterial({ color: 0x0c0b0a, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.scorchGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
    this.scorch = []; for (let k = 0; k < 10; k++) { const m = new THREE.Mesh(this.scorchGeo, this.scorchMat); m.visible = false; m.renderOrder = 1; this.group.add(m); this.scorch.push(m); }
    this.light = new THREE.PointLight(0xffa050, 0, 45, 1.6); this.group.add(this.light);
  },
  launch(G, W, k, o, d, from) {
    const thrown = !!W.thrown, speed = W.proj === 'rocket' ? 48 : W.proj === 'gl' ? 30 : 15;
    const p = { kind: W.proj, pos: new THREE.Vector3(from.x, from.y, from.z), vel: d.clone().multiplyScalar(speed), t: 0, fuse: W.proj === 'grenade' ? 3 : 8, mesh: null, trail: 0 };
    if (thrown) p.vel.y += 4.5;
    if (this.group) { p.mesh = (W.proj === 'rocket' ? this.mRocket : this.mGren).clone(); p.mesh.position.copy(p.pos); this.group.add(p.mesh); }
    this.proj.push(p);
    if (W.proj === 'rocket') { Sfx.rocket && Sfx.rocket(); Cam.shake(0.18); }
    else Sfx.thump && Sfx.thump(0.5);
    Peds.panic(from.x, from.z, 30);
  },
  update(dt, G) {
    if (G.mode === 'interior') return;
    for (let i = this.proj.length - 1; i >= 0; i--) {
      const p = this.proj[i]; p.t += dt;
      const g = p.kind === 'rocket' ? 1.2 : 9.81;
      p.vel.y -= g * dt;
      const nx = p.pos.x + p.vel.x * dt, ny = p.pos.y + p.vel.y * dt, nz = p.pos.z + p.vel.z * dt;
      let hit = false; const gh = World.heightAt(nx, nz);
      if (ny <= gh + 0.06) {
        if (p.kind === 'grenade') { p.vel.y = Math.abs(p.vel.y) * 0.35; p.vel.x *= 0.6; p.vel.z *= 0.6; p.pos.y = gh + 0.07; Sfx.tick && Sfx.tick(); }
        else hit = true;
      }
      if (!hit) {   // murs, voitures, personnes
        const q = Collide.query(nx, nz, 0.4, this._cq || (this._cq = []));
        for (const c of q) if ((c.type === 'bld' || c.type === 'wall' || c.type === 'parked' || c.type === 'lamp') && nx > c.minX && nx < c.maxX && nz > c.minZ && nz < c.maxZ && ny < (c.y1 === undefined ? 99 : c.y1)) {
          if (p.kind === 'grenade') { const ox = p.pos.x < c.minX || p.pos.x > c.maxX, oz = p.pos.z < c.minZ || p.pos.z > c.maxZ; if (ox) p.vel.x *= -0.4; if (oz) p.vel.z *= -0.4; p.vel.y *= 0.6; p.pos.y = ny; continue; }
          hit = true; break;
        }
        if (!hit && p.kind !== 'grenade' && p.t > 0.08) {
          for (const c of Traffic.cars) if (c.pos.distanceToSquared(_wv.set(nx, c.pos.y + 0.8, nz)) < 2.6 * 2.6 && Math.abs(ny - c.pos.y - 0.8) < 1.2) { hit = true; break; }
          if (!hit) for (const h of Hostiles.list) if (h.state !== 'rag' && Math.hypot(h.pos.x - nx, h.pos.z - nz) < 0.6 && ny < h.pos.y + 1.9) { hit = true; break; }
          if (!hit) for (const u of Police.units) if (Math.hypot(u.veh.pos.x - nx, u.veh.pos.z - nz) < 2.4 && ny < u.veh.pos.y + 1.6) { hit = true; break; }
          if (!hit && typeof Heists !== 'undefined') for (const d of Heists.drivers) if (!d.stopped && Math.hypot(d.veh.pos.x - nx, d.veh.pos.z - nz) < 2.4 && ny < d.veh.pos.y + 1.6) { hit = true; break; }
        }
      }
      if (!hit) { p.pos.set(nx, ny, nz); }
      if (p.mesh) { p.mesh.position.copy(p.pos); if (p.kind === 'rocket') p.mesh.lookAt(_wv2.copy(p.pos).add(p.vel)); }
      if (p.kind === 'rocket' && (p.trail -= dt) <= 0) { p.trail = 0.02; Parts.emit(p.pos, (Math.random() - 0.5) * 0.4, 0.3, (Math.random() - 0.5) * 0.4, 0.7, 0.7, 0.72, 0.35, 1.4, -0.4, 0.6, 0.55); Parts.emit(p.pos, 0, 0, 0, 2.2, 1.3, 0.4, 0.18, 0.08, 0, 0, 1); }
      if (hit || p.t > p.fuse || (p.kind === 'grenade' && p.t > 3)) {
        this.explode(G, p.pos.x, Math.max(p.pos.y, World.heightAt(p.pos.x, p.pos.z) + 0.2), p.pos.z, p.kind === 'rocket' ? 7.5 : p.kind === 'gl' ? 6 : 6.5, p.kind === 'rocket' ? 220 : 170);
        if (p.mesh) this.group.remove(p.mesh); this.proj.splice(i, 1);
      }
    }
    this.updateBooms(dt);
  },

  /* ---------- explosion : visuel, son, souffle ---------- */
  explode(G, x, y, z, R, D) {
    this.count = (this.count || 0) + 1;
    if (typeof Online !== 'undefined') Online.boom(x, y, z, R, D);   // v48 : les autres joueurs voient (et subissent) l'explosion
    const P = _wv3.set(x, y, z);
    if (this.group) {
      const ball = new THREE.Mesh(this.ballGeo, this.fireMat.clone()); ball.position.set(x, y + 0.6, z); ball.scale.setScalar(0.3); this.group.add(ball);
      const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xfff0d0, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, fog: false })); ring.position.set(x, World.heightAt(x, z) + 0.15, z); this.group.add(ring);
      this.booms.push({ ball, ring, t: 0, R });
      const s = this.scorch[this.count % this.scorch.length]; s.position.set(x, World.heightAt(x, z) + 0.03, z); s.scale.setScalar(R * 0.45); s.visible = true; s.userData.t = 0;
      this.light.position.set(x, y + 2, z); this.light.intensity = 9;
    }
    for (let k = 0; k < 26; k++) { const a = Math.random() * 6.28, sp = 2 + Math.random() * 7; Parts.emit(P, Math.cos(a) * sp, 2 + Math.random() * 7, Math.sin(a) * sp, 2.4, 1.2 + Math.random() * 0.5, 0.3, 0.25 + Math.random() * 0.3, 0.5 + Math.random() * 0.5, 4, 1.5, 1); }
    for (let k = 0; k < 18; k++) { const a = Math.random() * 6.28, sp = 0.5 + Math.random() * 2.5, c = 0.18 + Math.random() * 0.15; Parts.emit(P, Math.cos(a) * sp, 1.5 + Math.random() * 2.5, Math.sin(a) * sp, c, c, c * 1.05, 0.9 + Math.random() * 0.8, 3 + Math.random() * 2.5, -0.35, 0.5, 0.7); }
    for (let k = 0; k < 10; k++) { const a = Math.random() * 6.28, sp = 8 + Math.random() * 10; Parts.emit(P, Math.cos(a) * sp, 4 + Math.random() * 6, Math.sin(a) * sp, 0.2, 0.18, 0.16, 0.06, 1.6, 9.8, 0.2, 1); }
    Sfx.boom && Sfx.boom(G.camera ? G.camera.position.distanceTo(P) : 0);
    if (G.camera) { const d = G.camera.position.distanceTo(P); if (d < 60) Cam.shake(Math.min(1.2, 9 / Math.max(4, d))); }
    if (typeof Pigeons !== 'undefined' && Pigeons.scare) Pigeons.scare(x, z, 80);
    Peds.panic(x, z, 70);
    const from = { x, y, z }, out = (pos) => { const dx = pos.x - x, dz = pos.z - z, d = Math.hypot(dx, dz) || 0.01; return { d, nx: dx / d, nz: dz / d }; };
    // personnes
    for (const h of Hostiles.list) { if (h.state === 'rag') continue; const o = out(h.pos); if (o.d > R) continue; const k = 1 - o.d / R; h.hp -= D * k; h.alert = true; if (h.hp <= 0) { h.state = 'rag'; h.dead = true; Rag.hit(h, { x: o.nx * (8 + 10 * k), z: o.nz * (8 + 10 * k) }, 9 + 12 * k, { stay: true }); } }
    let civ = 0, cops = 0;
    for (const p of Peds.list) { if (p.state === 'rag') continue; const o = out(p.pos); if (o.d > R * 1.15) continue; const k = 1 - o.d / (R * 1.15); if (p.seat) { p.seat.taken = false; p.seat = null; } p.state = 'rag'; p.wps = null; const dead = k > 0.35; if (dead) { p.dead = true; civ++; } Rag.hit(p, { x: o.nx * (5 + 12 * k), z: o.nz * (5 + 12 * k) }, 6 + 12 * k, { stay: dead }); }
    for (const of2 of Officers.list) { if (of2.state === 'rag') continue; const o = out(of2.pos); if (o.d > R) continue; const k = 1 - o.d / R; of2.hpp = (of2.hpp || 100) - D * k; if (of2.hpp <= 0) { of2.prev = 'leave'; of2.state = 'rag'; of2.unit = null; of2.dead = true; cops++; Rag.hit(of2, { x: o.nx * (8 + 10 * k), z: o.nz * (8 + 10 * k) }, 9 + 12 * k, { stay: true }); } }
    if (G.mode === 'foot') { const o = out(Foot.pos); if (o.d < R) Weapons.playerHit(G, D * 0.8 * (1 - o.d / R), from); }
    // véhicules : choc qui cabosse, soulève et pousse
    const bodies = [];
    for (const c of Traffic.cars) bodies.push(c);
    for (const u of Police.units) bodies.push(u.veh);
    if (G.player) bodies.push(G.player);
    if (typeof Heists !== 'undefined') for (const d of Heists.drivers) bodies.push(d.veh);
    for (const b of bodies) {
      if (!b || !b.pos) continue; const o = out(b.pos); if (o.d > R * 1.4) continue;
      const k = 1 - o.d / (R * 1.4), imp = 12 + 26 * k;
      if (b.makeDynamic) b.makeDynamic();
      if (b.vel) { b.vel.x += o.nx * 7 * k; b.vel.z += o.nz * 7 * k; }
      if (b.w !== undefined) b.w += (Math.random() - 0.5) * 3 * k;
      try { Crash.hit(G, b, { px: b.pos.x - o.nx * 1.0, pz: b.pos.z - o.nz * 1.0, nx: o.nx, nz: o.nz, imp, vt: 0, scrape: false }); } catch (e) { }
      if (b === G.player) { G.player.health = Math.max(0, G.player.health - 40 * k); }
      if (b.mission && typeof Heists !== 'undefined') Heists.onHit(b, imp);
      for (const u of Police.units) if (u.veh === b) { u.veh.health = Math.max(0, (u.veh.health || 100) - 70 * k); }
    }
    if (G.mode === 'foot' || G.mode === 'car') {
      const P0 = G.focusPos(), near = Math.hypot(P0.x - x, P0.z - z) < 260;
      if (near) { if (cops) Wanted.report('killCop', true, from); else if (civ) Wanted.report('shootCiv', Wanted.copsSee(from, 140), from); else Wanted.gunfire(from, Wanted.copsSee(from, 140)); }
    }
  },
  updateBooms(dt) {
    if (this.light && this.light.intensity > 0) this.light.intensity = Math.max(0, this.light.intensity - dt * 18);
    for (let i = this.booms.length - 1; i >= 0; i--) {
      const b = this.booms[i]; b.t += dt; const u = b.t / 0.55;
      b.ball.scale.setScalar(b.R * 0.55 * (0.35 + 0.65 * Math.min(1, u * 2.2)));
      b.ball.material.opacity = Math.max(0, 1 - u); b.ball.material.color.setRGB(1, 0.55 + 0.3 * (1 - u), 0.2 * (1 - u));
      b.ring.scale.setScalar(0.5 + b.R * 2.2 * Math.min(1, b.t / 0.35)); b.ring.material.opacity = Math.max(0, 0.6 * (1 - b.t / 0.35));
      if (b.t > 0.6) { this.group.remove(b.ball); this.group.remove(b.ring); b.ball.material.dispose(); b.ring.material.dispose(); this.booms.splice(i, 1); }
    }
    if (this.scorch) for (const s of this.scorch) if (s.visible) { s.userData.t += dt; if (s.userData.t > 150) s.visible = false; }
  },
  /* lancer : d'où part le projectile (main ou canon) */
  muzzle(G) { const fy = Foot.yaw; return { x: Foot.pos.x + Math.sin(fy) * 0.6 - Math.cos(fy) * 0.15, y: Foot.pos.y + 1.45, z: Foot.pos.z + Math.cos(fy) * 0.6 + Math.sin(fy) * 0.15 }; },
};

/* ---------- sons : familles d'armes, explosion, roquette, corps à corps ---------- */
Object.assign(Sfx, {
  shot(k, dist, quiet) {
    if (!this.on) return; const C = this.ctx, t = C.currentTime, d = dist || 0, cls = WEAPON_CLASS_OF[k] || 'pistol';
    const P = quiet ? [1400, 0.9, 0.08, 0.12] : { pistol: [1100, 0.8, 0.16, 0.55], smg: [1300, 0.9, 0.11, 0.42], shotgun: [420, 0.6, 0.34, 0.85], rifle: [900, 0.7, 0.22, 0.6], sniper: [700, 0.6, 0.45, 0.9], heavy: [300, 0.5, 0.4, 0.7], melee: [600, 1, 0.05, 0.1] }[cls];
    const v = P[3] * (this.vol ? this.vol('weapons') : 1) / (1 + d / 18);
    const s = C.createBufferSource(); s.buffer = this.noiseBuf; const f = C.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = P[0] * (0.9 + Math.random() * 0.2); f.Q.value = P[1];
    const g = C.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + P[2] + d * 0.004);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + P[2] + 0.6);
    if (!quiet && (cls === 'shotgun' || cls === 'sniper' || cls === 'rifle')) {   // coup grave (souffle)
      const o = C.createOscillator(), og = C.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.18);
      og.gain.setValueAtTime(v * 0.9, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.22); o.connect(og); og.connect(this.master); o.start(t); o.stop(t + 0.25);
    }
  },
  boom(dist) {
    if (!this.on) return; const C = this.ctx, t = C.currentTime, d = dist || 0, v = Math.min(1.1, 1.4 / (1 + d / 40)) * (this.vol ? this.vol('weapons') : 1);
    const s = C.createBufferSource(); s.buffer = this.noiseBuf; const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(140, t + 1.4);
    const g = C.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 2.2 + d * 0.01);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t + d / 340, Math.random()); s.stop(t + 3 + d / 340);
    const o = C.createOscillator(), og = C.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(25, t + 0.8);
    og.gain.setValueAtTime(v * 1.1, t + d / 340); og.gain.exponentialRampToValueAtTime(0.001, t + 0.9 + d / 340); o.connect(og); og.connect(this.master); o.start(t + d / 340); o.stop(t + 1 + d / 340);
  },
  rocket() { if (!this.on) return; const C = this.ctx, t = C.currentTime, s = C.createBufferSource(); s.buffer = this.noiseBuf; const f = C.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1600, t + 0.6); const g = C.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.1); s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + 1.2); },
  thump(k) { if (!this.on) return; const C = this.ctx, t = C.currentTime, o = C.createOscillator(), g = C.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.12); g.gain.setValueAtTime(0.35 * (k || 1), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.2); },
  whoosh() { if (!this.on) return; const C = this.ctx, t = C.currentTime, s = C.createBufferSource(); s.buffer = this.noiseBuf; const f = C.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(600, t); f.frequency.linearRampToValueAtTime(1800, t + 0.2); const g = C.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.18, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + 0.3); },
  tick() { if (!this.on) return; const C = this.ctx, t = C.currentTime, o = C.createOscillator(), g = C.createGain(); o.frequency.value = 2400; g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.05); },
});

/* ---------- roue des armes (Tab, ou appui long sur le bouton arme) ---------- */
const WeaponWheel = {
  el: null, open: false,
  toggle(force) {
    if (HEADLESS) return;
    this.open = force === undefined ? !this.open : force;
    if (!this.el) { const d = document.createElement('div'); d.id = 'wwheel'; document.body.appendChild(d); this.el = d; d.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) { const k = b.dataset.k; if (k === '_') Weapons.equip(''); else { if (Weapons.cur) Weapons.equip(''); Weapons.equip(k); Weapons.anim = null; Weapons.drawK = 1; Foot.app.gunOut = true; } this.toggle(false); } else if (e.target === d) this.toggle(false); }); }
    if (this.open) this.fill();
    this.el.classList.toggle('show', this.open);
  },
  fill() {
    const g = Weapons.owned(), own = (Career.s && Career.s.gunOwn) || {}, cur = Weapons.cur;
    let h = '<div class="ww-in"><h3>Armes</h3>';
    for (const [, lab, L] of WEAPON_CLASSES) {
      const ks = L.filter(k => g[k] > 0 || own[k]); if (!ks.length) continue;
      h += '<div class="ww-c"><span>' + lab + '</span><div>' + ks.map(k => '<button data-k="' + k + '" class="' + (k === cur ? 'sel' : '') + '"><b>' + WEAPONS[k].name + '</b><i>' + (WEAPONS[k].melee ? '—' : (g[k] || 0)) + '</i></button>').join('') + '</div></div>';
    }
    h += '<button class="ww-none" data-k="_">Ranger l\'arme</button></div>';
    this.el.innerHTML = h;
  },
};

/* ---------- armurerie : catalogue par familles, fiches avec barres de caractéristiques, équipement ---------- */
Armory.tab = 'pistol';
Armory.open = function (G, p) {
  if (HEADLESS) { const it = ARMORY.find(a => !this.owns(a.k) && Career.level >= a.lvl && Career.money >= a.price); if (it) this.buy(G, it); return; }
  Shop.open(p && p.name ? p.name : 'Armurerie', (body) => this.render(G, body));
};
Armory.buy = function (G, it) {
  if (Career.level < it.lvl) { UIHooks.toast('Niveau ' + it.lvl + ' requis'); return false; }
  if (!Career.spend(it.price, WEAPONS[it.k].name)) return false;
  Weapons.give(it.k, it.start); if (G.mode !== 'car') { if (Weapons.cur) Weapons.equip(''); Weapons.equip(it.k); Weapons.anim = null; Weapons.drawK = 1; Foot.app.gunOut = true; }
  UIHooks.toast(WEAPONS[it.k].name + ' achetée — Tab : roue des armes'); return true;
};
Armory.render = function (G, body) {
  const tabs = [...WEAPON_CLASSES.map(c => [c[0], c[1]]), ['gear', 'Équipement']], g = Weapons.owned();
  const nav = document.createElement('div'); nav.className = 'arm-tabs';
  for (const [id, lab] of tabs) { const b = document.createElement('button'); b.textContent = lab; b.className = id === this.tab ? 'sel' : ''; b.onclick = () => { this.tab = id; Shop.refresh(); }; nav.appendChild(b); }
  body.appendChild(nav);
  const grid = document.createElement('div'); grid.className = 'arm-grid'; body.appendChild(grid);
  if (this.tab === 'gear') {
    const arm = Arsenal.armor();
    for (const it of GEAR) {
      const own = it.id.startsWith('vest') ? false : Arsenal.has(it.id), locked = Career.level < it.lvl;
      const c = document.createElement('div'); c.className = 'arm-card' + (own ? ' own' : '') + (locked ? ' lock' : '');
      c.innerHTML = '<b>' + it.name + '</b><p>' + it.desc + (it.id.startsWith('vest') ? ' · Protection actuelle : ' + Math.round(arm) : '') + '</p>';
      const btn = document.createElement('button'); btn.className = 'arm-buy'; btn.textContent = own ? 'Équipé' : locked ? 'Niveau ' + it.lvl : fmtEur(it.price); btn.disabled = own || locked || it.price > Career.money;
      btn.onclick = () => { Arsenal.buyGear(G, it); Shop.refresh(); }; c.appendChild(btn); grid.appendChild(c);
    }
    return;
  }
  const cls = WEAPON_CLASSES.find(c => c[0] === this.tab), L = cls ? cls[2] : [];
  const mx = { dmg: 130, rate: 16, range: 260, mag: 100 };
  for (const k of L) {
    const it = ARMORY.find(a => a.k === k); if (!it) continue;
    const W = WEAPONS[k], own = this.owns(k), locked = Career.level < it.lvl;
    const dmg = W.proj ? 200 : W.dmg * (W.pellets || 1), rps = W.melee ? 1 / W.rate : 1 / W.rate;
    const bar = (lab, v, m, txt) => '<div class="arm-bar"><span>' + lab + '</span><i><u style="width:' + Math.round(Math.min(1, v / m) * 100) + '%"></u></i><em>' + txt + '</em></div>';
    const c = document.createElement('div'); c.className = 'arm-card' + (own ? ' own' : '') + (locked ? ' lock' : '');
    c.innerHTML = '<b>' + W.name + '</b><p>' + it.desc + (Arsenal.quiet(k) ? ' · silencieux' : '') + '</p>'
      + bar('Dégâts', dmg, mx.dmg, W.proj ? 'explosion' : Math.round(dmg)) + bar('Cadence', rps, mx.rate, W.melee ? '—' : rps.toFixed(1) + '/s')
      + bar('Portée', W.aimRange, mx.range, Math.round(W.aimRange) + ' m') + (W.melee ? '' : bar('Chargeur', W.mag, mx.mag, String(W.mag)));
    const row = document.createElement('div'); row.className = 'arm-row';
    const buy = document.createElement('button'); buy.className = 'arm-buy'; buy.textContent = own ? 'Possédée' : locked ? 'Niveau ' + it.lvl : fmtEur(it.price); buy.disabled = own || locked || it.price > Career.money;
    buy.onclick = () => { this.buy(G, it); Shop.refresh(); }; row.appendChild(buy);
    if (own && it.box) { const am = document.createElement('button'); am.className = 'arm-ammo'; am.textContent = '+' + it.box + ' munitions · ' + fmtEur(it.boxPrice); am.title = 'En réserve : ' + (g[k] || 0); am.disabled = it.boxPrice > Career.money; am.onclick = () => { this.ammo(G, it); Shop.refresh(); }; row.appendChild(am); }
    c.appendChild(row); grid.appendChild(c);
  }
};

/* ---------- stand de tir de l'armurerie : 30 s, cibles papier, points selon la zone touchée, essai gratuit des armes ---------- */
const Range = {
  on: false, t: 0, pts: 0, hits: 0, trial: null, it: null, holes: [],
  open(G) {
    const it = G.interior; if (!it || !it.booths) return;
    if (HEADLESS) { this.start(G, Weapons.cur && !WEAPONS[Weapons.cur].melee && !WEAPONS[Weapons.cur].proj ? null : 'pistol'); return; }
    Shop.open('Stand de tir', (body) => {
      const cur = Weapons.cur && !WEAPONS[Weapons.cur].melee && !WEAPONS[Weapons.cur].proj ? Weapons.cur : null;
      const r = Shop.row(body, 'Une série de 30 secondes · meilleur score : ' + ((Career.s && Career.s.rangeBest) || 0) + ' points');
      if (cur) Shop.item(r, 'Tirer avec ton arme', WEAPONS[cur].name + ' · les munitions sont offertes pendant la série', null, () => { Shop.close(); this.start(G, null); });
      const r2 = Shop.row(body, 'Essayer une arme (gratuit, sans l\'acheter)');
      for (const k of WEAPON_ORDER) { const W = WEAPONS[k]; if (W.melee || W.proj) continue; Shop.item(r2, W.name, Armory.stat(W), null, () => { Shop.close(); this.start(G, k); }); }
    });
  },
  start(G, trialK) {
    const it = G.interior; if (!it || !it.booths) return;
    const b = it.booths[1] || it.booths[0];
    Foot.pos.set(b.x, 0, b.z); Foot.vel = null; Cam.fpsYaw = 0; Cam.fpsPitch = 0; Foot.yaw = 0;
    const g = Career.s.guns || (Career.s.guns = {}), own = Career.s.gunOwn || (Career.s.gunOwn = {});
    if (trialK) { this.trial = { k: trialK, n: g[trialK], o: own[trialK], prev: Weapons.cur }; Weapons.give(trialK, 400); if (Weapons.cur) Weapons.equip(''); Weapons.equip(trialK); Weapons.anim = null; Weapons.drawK = 1; Foot.app.gunOut = true; }
    else { const k = Weapons.cur; this.trial = { k, n: g[k], o: own[k], prev: k, keep: true }; g[k] = (g[k] || 0) + 400; }
    this.on = true; this.t = 30; this.pts = 0; this.hits = 0; this.it = it;
    for (const h of this.holes) if (h.parent) h.parent.remove(h); this.holes.length = 0;
    UIHooks.toast('Stand de tir : 30 secondes, vise le centre des cibles');
  },
  stop(G, quiet) {
    if (!this.on) return; this.on = false;
    const T = this.trial; if (T && T.k) { const g = Career.s.guns, own = Career.s.gunOwn; if (T.n === undefined) delete g[T.k]; else g[T.k] = T.n; if (!T.o) delete own[T.k]; if (!T.keep) { Weapons.equip(''); if (T.prev && (g[T.prev] > 0 || own[T.prev])) Weapons.equip(T.prev); } else Weapons.clip = Math.min(WEAPONS[T.k].mag, g[T.k] || 0); }
    this.trial = null; Career.touch();
    if (quiet) return;
    const best = Career.s.rangeBest || 0, rec = this.pts > best; if (rec) Career.s.rangeBest = this.pts;
    Career.earn(0, Math.min(80, Math.round(this.pts / 6)), 'Stand de tir');
    UIHooks.toast('Fin de la série : ' + this.pts + ' points, ' + this.hits + ' impacts' + (rec ? ' — nouveau record !' : ' (record : ' + best + ')'));
  },
  update(dt, G) { if (!this.on) return; if (G.mode !== 'interior' || G.interior !== this.it) { this.stop(G, true); return; } this.t -= dt; if (this.t <= 0) this.stop(G); },
  label() { return 'Stand de tir · ' + this.pts + ' points · ' + Math.max(0, Math.ceil(this.t)) + ' s'; },
  hitTest(it, o, d, tmax) {
    let best = null;
    for (const t of it.targets) { if (Math.abs(d.z) < 1e-4) continue; const tt = (t.z - o.z) / d.z; if (tt <= 0.2 || tt >= (best ? best.t : tmax)) continue;
      const px = o.x + d.x * tt, py = o.y + d.y * tt; if (Math.abs(px - t.x) < t.w / 2 && Math.abs(py - t.y) < t.h / 2) best = { t: tt, tg: t, px, py }; }
    return best;
  },
  score(G, it, h) {
    const t = h.tg, cy = t.y - t.h * 0.083, hy = t.y + t.h * 0.29, dC = Math.hypot(h.px - t.x, h.py - cy), dH = Math.hypot(h.px - t.x, h.py - hy);
    const p = dH < 0.07 ? 10 : dC < 0.03 ? 10 : dC < 0.07 ? 8 : dC < 0.11 ? 6 : Math.abs(h.px - t.x) < 0.19 && h.py < hy + 0.08 ? 4 : 1;
    if (this.on) { this.pts += p; this.hits++; }
    Weapons.hitT = 0;
    if (!HEADLESS && it.scene) { const m = new THREE.Mesh(this.holeGeo || (this.holeGeo = new THREE.CircleGeometry(0.008, 6)), this.holeMat || (this.holeMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0a }))); m.position.set(h.px, h.py, t.z - 0.008); m.rotation.y = Math.PI; it.scene.add(m); this.holes.push(m); if (this.holes.length > 80) { const o = this.holes.shift(); if (o.parent) o.parent.remove(o); } }
  },
};
