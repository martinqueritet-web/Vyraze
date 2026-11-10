/* =====================================================================
   Module 07m : la police ouvre le feu (v25)
   - à partir de 3 étoiles : agents à pied (sortis des voitures, commissariats, barrages)
     et passagers des voitures de police en poursuite
   - précision qui monte avec les étoiles, baisse avec la distance et ta vitesse
   - balles réelles sur ta voiture : impacts collés, vitres, pneus (modèles courants)
   - balles perdues : impacts sur les murs et le sol (jamais sur les passants)
   ===================================================================== */
const _cfA = new THREE.Vector3(), _cfB = new THREE.Vector3(), _cfD = new THREE.Vector3();
const CopFire = {
  shots: 0, hits: 0,   // compteurs (tests)
  /* probabilité de toucher pour un tir */
  chance(G, d, fromCar) {
    const base = [0, 0, 0, 0.3, 0.38, 0.46][Wanted.stars] || 0;
    const psp = G.mode === 'car' ? G.player.speed : Foot.speed;
    return base * clamp(1.15 - d / 45, 0.15, 1) * (1 - Math.min(0.65, psp / 28)) * (fromCar ? 0.55 : 1) * (G.mode === 'car' ? 0.85 : 1);
  },
  target(G, out) {
    if (G.mode === 'car') { const v = G.player; return out.set(v.pos.x, v.pos.y + 0.9, v.pos.z); }
    return out.set(Foot.pos.x, Foot.pos.y + 1.2, Foot.pos.z);
  },
  canFire(G) { return Wanted.stars >= 3 && !Arrest.on && !Weapons.downT && (G.mode === 'car' || G.mode === 'foot') && !(G.paused); },
  /* agent à pied en mode « feu » */
  officer(G, o, dt) {
    o.fcd = (o.fcd === undefined ? 0.6 + Math.random() : o.fcd) - dt;
    if (!this.canFire(G) || !o.los || o.dpl > 48 || (o.aim || 0) < 0.8 || o.fcd > 0) return;
    o.fcd = 0.75 + Math.random() * 0.75;
    const f = { x: Math.sin(o.yaw), z: Math.cos(o.yaw) };
    const a = _cfA.set(o.pos.x + f.x * 0.5 - f.z * 0.12, o.pos.y + 1.36, o.pos.z + f.z * 0.5 + f.x * 0.12);
    this.fire(G, a, o.pos, o.dpl, false);
  },
  /* passagers des voitures de police */
  units(G, dt) {
    if (!this.canFire(G)) return;
    const T = this.target(G, _cfB);
    for (const u of Police.units) {
      if (u.mode === 'leave' || u.mode === 'block' || u.mode === 'parked' || u.deployed) continue;
      u.fcd = (u.fcd === undefined ? 1 + Math.random() : u.fcd) - dt;
      if (u.fcd > 0) continue;
      const v = u.veh, d = Math.hypot(T.x - v.pos.x, T.z - v.pos.z);
      if (d > 36 || d < 3) { u.fcd = 0.4; continue; }
      if (Collide.blocked(v.pos.x, v.pos.z, T.x, T.z, 3)) { u.fcd = 0.5; continue; }
      u.fcd = 1.1 + Math.random() * 0.8;
      // passager côté joueur : fenêtre avant, un peu au-dessus de la portière
      const lx = Math.cos(v.yaw), lz = -Math.sin(v.yaw), side = ((T.x - v.pos.x) * lx + (T.z - v.pos.z) * lz) > 0 ? 1 : -1;
      const a = _cfA.set(v.pos.x + lx * side * 0.95, v.pos.y + 1.25, v.pos.z + lz * side * 0.95);
      this.fire(G, a, v.pos, d, true);
    }
  },
  fire(G, muzzle, shooterPos, d, fromCar) {
    this.shots++;
    const T = this.target(G, _cfB), hit = Math.random() < this.chance(G, d, fromCar);
    let end;
    if (hit) {
      this.hits++;
      end = T.clone().add(_cfD.set((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.6));
      if (G.mode === 'car') this.hitPlayerCar(G, muzzle, end);
      Weapons.playerHit(G, 7, shooterPos);
    } else {
      // balle perdue : passe à côté, s'écrase sur un mur ou au sol
      const off = 1.2 + Math.random() * 2.2, ang = Math.random() * 6.28;
      end = T.clone().add(_cfD.set(Math.cos(ang) * off, (Math.random() - 0.4) * 1.6, Math.sin(ang) * off));
      const dir = end.clone().sub(muzzle), L = dir.length(); dir.divideScalar(L || 1);
      const h = Ballistics.cast(G, muzzle, dir, L + 25, { noPeople: true, noCars: true });
      if (h && h.p && (h.kind === 'ground' || (h.kind === 'world' && !(h.col && h.col.type === 'bld' && ShopWin.isGlass && Math.abs(h.n.y) < 0.5 && h.col.b && ShopWin.isGlass(h.col.b, Math.abs(h.n.x) > 0.5 ? (h.n.x > 0 ? 0 : 1) : (h.n.z > 0 ? 2 : 3), h.p.x, h.p.y, h.p.z))))) {
        end = h.p.clone(); Decals.add(h.p, h.n, h.kind === 'ground' ? 3 : 0, 0.15 + Math.random() * 0.06); Parts.dust(h.p, h.n, 0.6);
      }
    }
    GunFx.shot(muzzle.clone(), end);
    if (Sfx.gun && G.camera) Sfx.gun(G.camera.position.distanceTo(muzzle));
    if (typeof Peds !== 'undefined') Peds.panic(muzzle.x, muzzle.z, 40);
  },
  /* balle sur ta voiture : vrai point d'impact sur la carrosserie (modèles courants), vitres et pneus */
  hitPlayerCar(G, muzzle, end) {
    const c = G.car; if (!c || !c.mm || !c.mm.u || !CAR_TYPES[c.type]) return;
    const v = { grp: c.mm.group, body: c.mm.mesh, type: c.type, ent: G.player, mm: c.mm };
    const dir = end.clone().sub(muzzle), L = dir.length(); dir.divideScalar(L || 1);
    c.mm.group.updateMatrixWorld(true);
    const h = Ballistics.hitVehicle(v, muzzle, dir, L + 4);
    if (h) { h.noCrime = true; Ballistics.apply(G, h, dir, 25, muzzle); }
  },
  update(dt, G) { this.units(G, dt); },
};
