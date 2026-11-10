/* =====================================================================
   Module 06d (v44) : occupants des voitures de la circulation
   - toujours un conducteur, parfois des passagers (devant et derrière), de vraies personnes
   - assis, mains sur le volant qui suivent le braquage, tête qui bouge (rétroviseurs, carrefours, joueur proche)
   - visibles à travers des vitres transparentes, seulement près de la caméra (40 m)
   - le conducteur qui descend après un accrochage disparaît de son siège
   ===================================================================== */
const Riders = {
  crowd: null, cap: 40, R: 40, P: { x: 0, y: 0, z: 0, yaw: 0, fall: 0, mode: 'sit', phase: 0, speed: 0, headYaw: 0, gesture: 0, t: 0, lean: 0, nod: 0, textWalk: false, drive: 0, steer: 0 },
  shown: new Set(),
  init(scene) { this.crowd = new CrowdRenderer(this.cap, true); scene.add(this.crowd.group); },
  /* sièges dans le repère de la voiture : x vers la gauche (conduite à gauche), z vers l'avant, hauteur du bassin */
  seats(type) {
    const S = CAR_TYPES[type]; if (!S || S.bus || !S.gh) return null;
    const g = S.gh, hip = S.seatH || clamp(g.roof - 0.98, 0.38, 0.95), fz = Math.max(g.zB - 0.52, -S.L / 2 + 1.75), rz = Math.max(fz - 0.86, -S.L / 2 + 0.95), xw = Math.min(0.4, S.W * 0.21);
    return [[xw, hip, fz], [-xw, hip, fz], [xw * 1.02, hip + 0.02, rz], [-xw * 1.02, hip + 0.02, rz]];
  },
  occupants(c) {
    if (c.occ !== undefined) return c.occ;
    const seats = c.kind === 'patrol' ? null : this.seats(c.type); if (!seats) return (c.occ = null);
    const R = rng((c.tid * 2654435761) >>> 0), r = R();
    let n = r < 0.58 ? 0 : r < 0.86 ? 1 : r < 0.96 ? 2 : 3; if (CAR_TYPES[c.type].taxi) n = R() < 0.55 ? 1 : 0;
    const used = [0]; if (CAR_TYPES[c.type].taxi) { if (n) used.push(R() < 0.5 ? 2 : 3); }
    else { const pool = CAR_TYPES[c.type].seatsN === 2 ? [1] : [1, 2, 3]; n = Math.min(n, pool.length); for (let k = 0; k < n; k++) used.push(pool.splice(Math.floor(R() * pool.length), 1)[0]); }
    c.occ = used.map((si, k) => ({ app: makeAppearance(Math.floor(R() * 1e9)), seat: seats[si], drive: k === 0, slot: -1, look: R() * 6.28, lookT: 0, head: 0 }));
    return c.occ;
  },
  update(dt, G) {
    if (!this.crowd) return;
    const cam = G.camera.position, want = [];
    if (G.mode !== 'interior') for (const c of Traffic.cars) {
      if (!c.mesh || !c.mesh.visible || c.pveh) continue;
      const dx = c.pos.x - cam.x, dz = c.pos.z - cam.z, d2 = dx * dx + dz * dz; if (d2 > this.R * this.R) continue;
      const occ = this.occupants(c); if (occ) want.push([d2, c]);
    }
    want.sort((a, b) => a[0] - b[0]);
    const keep = new Set(); let free = this.cap;
    for (const [, c] of want) { const n = c.occ.length; if (n > free) continue; free -= n; keep.add(c); }
    // libération des voitures qui sortent
    for (const c of this.shown) if (!keep.has(c)) { for (const o of c.occ || []) { if (o.slot >= 0) this.crowd.release(o.slot); o.slot = -1; } if (c.mm) c.mm.see = false; }
    this.shown = keep;
    const P = this.P, t = Traffic.t;
    for (const c of keep) {
      if (c.mm) c.mm.see = true;
      const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
      const steer = clamp(wrapAngle(c.yaw - (c._ryaw === undefined ? c.yaw : c._ryaw)) / Math.max(dt, 1e-3) * 0.6, -1, 1); c._ryaw = c.yaw; c._steer = lerp(c._steer || 0, steer, damp(5, dt));
      for (const o of c.occ) {
        if (o.drive && c.driverOut) { if (o.slot >= 0) { this.crowd.release(o.slot); o.slot = -1; } continue; }
        if (o.slot < 0) { o.slot = this.crowd.alloc(o.app); if (o.slot < 0) continue; }
        const [lx, ly, lz] = o.seat, sc = (o.app.height || 1.7) / 1.75;
        P.x = c.pos.x + cy * lx + sy * lz; P.z = c.pos.z - sy * lx + cy * lz; P.y = c.pos.y + ly - 0.5 * sc; P.yaw = c.yaw;
        // regard : vers l'avant, coups d'œil (rétroviseur, côté), vers le joueur s'il est tout près
        o.lookT -= dt; if (o.lookT <= 0) { o.lookT = 1.5 + Math.random() * 4; o.look = Math.random() < 0.55 ? 0 : (Math.random() - 0.5) * (o.drive ? 1.4 : 2.2); }
        const pp = G.focusPos(); let hy = o.look; { const dx = pp.x - P.x, dz = pp.z - P.z; if (dx * dx + dz * dz < 64) hy = clamp(wrapAngle(Math.atan2(dx, dz) - c.yaw), -1.3, 1.3); }
        if (o.drive && c.blink && c.v > 1) hy = c.blink < 0 ? 0.6 : -0.6;   // il regarde du côté où il tourne
        o.head = lerp(o.head, hy, damp(3, dt));
        P.headYaw = o.head; P.t = t + o.look * 3; P.drive = o.drive ? 1 : 0; P.steer = c._steer; P.gesture = !o.drive && c.occ.length > 1 && Math.sin(t * 0.7 + o.look * 5) > 0.6 ? 0.6 : 0; P.nod = 0;
        P.rag = null; P.cower = 0; P.film = 0; P.call = 0; P.fist = 0; P.point = 0; P.hands = 0;
        poseHuman(this.crowd, o.slot, o.app, P);
      }
    }
    // voitures retirées de la circulation entre-temps
    this.crowd.commit();
  },
  /* voiture retirée : sièges libérés */
  drop(c) { if (!c.occ) return; for (const o of c.occ) { if (o.slot >= 0) this.crowd.release(o.slot); o.slot = -1; } this.shown.delete(c); if (c.mm) c.mm.see = false; },
};
