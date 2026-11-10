/* =====================================================================
   Module 07b : prendre le volant des voitures du monde
   - fiche de conduite par modèle (masse, couple, boîte, adhérence, direction…)
   - interaction à pied : voiture garée, voiture du trafic (le conducteur
     s'enfuit), ou une de tes voitures laissées sur place
   - la voiture quittée reste dans le monde (collisions, persistance)
   ===================================================================== */

/* fiche Vehicle à partir d'un modèle CAR_TYPES */
function vehicleSpec(type) {
  const S = CAR_TYPES[type], D = S.drive;
  const zF = S.L / 2 - S.fo, zR = zF - S.wb;
  const wf = D.wf || (D.drive === 'fwd' ? 0.6 : D.drive === 'rwd' ? 0.49 : 0.55); // part du poids sur l'avant
  const a = S.wb * (1 - wf), b = S.wb * wf, cgZ = zF - a;
  const c = S.L / 2 - Math.min(1.1, S.L * 0.22);
  return {
    mass: D.mass, L: S.wb, a, b, track: D.track, cgH: D.cgH, wheelR: S.wR, maxSteer: D.maxSteer, I: D.I,
    drag: D.drag, rr: S.bus ? 1.6 : 1, maxT: D.maxT, idle: D.idle || 850, redline: D.redline, upRpm: D.upRpm, downRpm: D.downRpm || D.redline * 0.42,
    gears: D.gears, final: D.final, rev: 3.3, maxRev: S.bus ? 5 : 9, brakeF: D.brakeF, fd: D.drive === 'fwd' ? 0.97 : D.drive === 'rwd' ? 0.02 : 0.45,
    rad: S.W / 2, circles: S.bus ? [4.4 - cgZ, 1.5 - cgZ, -1.5 - cgZ, -4.4 - cgZ] : [c - cgZ, -cgZ, -c - cgZ],
    grip: D.grip, cornerF: D.cornerF, cornerR: D.cornerR * 1.12, downforce: D.downforce || 0, steerRate: D.steerRate, thrRise: D.thrRise || 2.4,
    abs: 0.88, tc: 0.75, esc: 1.0, brakeBias: D.cgH > 0.6 ? 0.76 : 0.71, cgZ, len: S.L, W: S.W, reach: S.L / 2 + 0.6, carType: type,
  };
}

const PlayerCars = {
  /* adaptateur visuel commun pour renderPlayer / caméras */
  visual(type, mm) {
    const S = CAR_TYPES[type], sp = vehicleSpec(type), G = S.gh;
    const top = pchip(S.top);
    const hoodZ = G ? G.zA : S.L / 2 - 2.2;
    const camHood = new THREE.Vector3(0, (G ? top(G.zA) : 2.6) + (S.bus ? 0.2 : 0.3), hoodZ - (S.bus ? 0.3 : 0.05));
    return { root: mm.group, body: mm.mesh, wheels: [], steering: null, mats: null, mm, type, cgZ: sp.cgZ, camHood, len: S.L };
  },
  /* candidat le plus proche du joueur à pied */
  nearest(G) {
    const F = Foot.pos;
    let best = null, bd = 1e9;
    const boxDist = (cx, cz, yaw, hl, hw) => {
      const dx = F.x - cx, dz = F.z - cz, s = Math.sin(yaw), c = Math.cos(yaw);
      const lz = dx * s + dz * c, lx = dx * c - dz * s;
      return Math.hypot(Math.max(0, Math.abs(lx) - hw), Math.max(0, Math.abs(lz) - hl));
    };
    // ta voiture actuelle
    {
      const v = G.player, cg = G.car.cgZ || 0;
      const d = boxDist(v.pos.x - Math.sin(v.yaw) * cg, v.pos.z - Math.cos(v.yaw) * cg, v.yaw, (v.len || 4.6) / 2, (v.W || 2) / 2);
      if (d < 1.7 && d < bd) { bd = d; best = { kind: 'own', d }; }
    }
    for (const c of Traffic.cars) {
      if (Math.abs(c.pos.x - F.x) > 9 || Math.abs(c.pos.z - F.z) > 9) continue;
      if (c.type === 'police' || c.kind === 'patrol') continue;
      const d = boxDist(c.pos.x, c.pos.z, c.yaw, c.L / 2, c.W / 2);
      if (d < 1.6 && d < bd) { bd = d; best = { kind: c.pveh ? 'left' : 'traffic', car: c, d }; }
    }
    Collide.query(F.x, F.z, 4, _cq);
    for (const col of _cq) {
      if (col.type !== 'parked' || col.dead || !col.rec || col.rec.dead || col.carType === 'police' || !CAR_TYPES[col.carType] || Math.abs((col.rec.y || 0) - F.y) > 1.6) continue;
      const d = Math.hypot(Math.max(0, col.minX - F.x, F.x - col.maxX), Math.max(0, col.minZ - F.z, F.z - col.maxZ));
      if (d < 1.3 && d < bd) { bd = d; best = { kind: 'parked', col, d }; }
    }
    return best;
  },
  label(n) {
    if (!n) return '';
    if (n.kind === 'own') return 'Monter dans la voiture';
    const t = n.kind === 'parked' ? n.col.carType : n.car.ptype || n.car.type;
    const nm = t === 'super' ? 'Fulmine Saetta' : (CAR_TYPES[t] ? CAR_TYPES[t].name : t);
    if (n.kind === 'left') return 'Reprendre : ' + nm;
    if (n.kind === 'traffic') return (n.car.speed > 4 ? 'Trop rapide pour monter : ' : 'Prendre le volant : ') + nm;
    return 'Prendre : ' + nm;
  },
  /* la voiture que l'on quitte reste dans le monde comme objet physique */
  park(G) { return this.parkAs(G, G.player, G.car, true); },
  /* v51 : aussi pour remettre en place une voiture garée au chargement de la carrière */
  parkAs(G, v, car, cur) {
    const f = fwdOf(v.yaw), cg = car.cgZ || 0;
    const type = car.type || 'super';
    const dims = type === 'super' ? { L: 4.65, W: 2.02, mass: v.mass, I: v.I } : carDims(type);
    const mm = car.mm || { group: car.root, lr: null };
    const c = new TrafficCar(type === 'super' ? 'sedan' : type, 0, mm);
    c.type = type === 'super' ? 'super' : type; c.L = dims.L; c.W = dims.W; c.rad = dims.W / 2; c.mass = dims.mass; c.I = dims.I;
    c.circles = type === 'bus' ? [4.5, 1.5, -1.5, -4.5] : [dims.L / 2 - 1.0, 0, -(dims.L / 2 - 1.0)];
    c.pos.set(v.pos.x - f.x * cg, v.pos.y, v.pos.z - f.z * cg); c.yaw = v.yaw; c.vel.copy(v.vel); c.vel.y = 0; c.w = v.w;
    c.mode = 'dyn'; c.parked = true; c.keep = true; c.pveh = v; c.pcar = car; c.ptype = type;
    if (mm.u) { mm.u.uHead.value = 0; mm.u.uBrake.value = 0; }
    if (car.body) { car.body.rotation.set(0, 0, 0); car.body.position.y = 0; }
    if (cur) for (const s of G.headL) s.intensity = 0;
    Traffic.cars.push(c); // le maillage est déjà dans la scène
    return c;
  },
  attachLights(G, car) {
    const L = car.len || 4.65;
    for (let k = 0; k < G.headL.length; k++) {
      const s = G.headL[k], sx = k === 0 ? 0.7 : -0.7;
      car.root.add(s, s.target);
      s.position.set(sx, car.mm ? 0.75 : 0.62, L / 2 - 0.25); s.target.position.set(sx * 1.5, 0, L / 2 + 20);
    }
  },
  take(G, n) {
    if (!n) return false;
    if (n.kind !== 'own' && Wanted.stars > 0) Wanted.swapCar();   // v30 : changer de voiture hors de vue
    if (n.kind === 'own') { G.mode = 'car'; G.scene.remove(Foot.model); Cam.yaw = G.player.yaw; return true; }
    if (n.kind === 'traffic' && n.car.speed > 4) { UIHooks.toast('Trop rapide'); return true; }
    const old = this.park(G);
    let veh, car;
    if (n.kind === 'left') {
      const c = n.car; const i = Traffic.cars.indexOf(c); if (i >= 0) Traffic.cars.splice(i, 1);
      veh = c.pveh; car = c.pcar; const f = fwdOf(c.yaw), cg = car.cgZ || 0;
      veh.pos.set(c.pos.x + f.x * cg, c.pos.y, c.pos.z + f.z * cg); veh.yaw = c.yaw; veh.vel.set(0, 0, 0); veh.w = 0;
    } else {
      let type, color, x, z, yaw, vel = null, mm = null;
      if (n.kind === 'traffic') {
        const c = n.car; type = c.type; color = c.color; x = c.pos.x; z = c.pos.z; yaw = c.yaw; vel = c.vel.clone();
        if (c.mode !== 'dyn') vel.set(Math.sin(c.yaw) * c.v, 0, Math.cos(c.yaw) * c.v);
        const i = Traffic.cars.indexOf(c); if (i >= 0) Traffic.cars.splice(i, 1);
        mm = c.mm && c.mm.u ? c.mm : null; if (!mm) G.scene.remove(c.mesh); else c.mesh.visible = true;
        if (c.parked) {   // voiture garée (ou préparée pour une mission) : pas de conducteur à éjecter
          if (!c.owned) Wanted.report('theft', undefined, c.pos);
        } else {
          // le conducteur descend et s'enfuit
          const lx = Math.cos(yaw), lz = -Math.sin(yaw);
          const p = Peds.spawnWalker(Math.random, x + lx * (c.W / 2 + 1.2), z + lz * (c.W / 2 + 1.2));
          if (p) { p.state = 'flee'; p.t = 8; p.dir = 1; }
          Peds.panic(x, z, 14);
          Wanted.report('carjack', undefined, c.pos);
          UIHooks.toast('Véhicule pris de force');
        }
      } else {
        const col = n.col, r = col.rec; type = col.carType; color = col.color; x = r.x; z = r.z; yaw = r.yaw;
        r.dead = true; col.dead = true; CarPool.dirty = true;
        Wanted.report('theft', undefined, { x, z });
        if (!HEADLESS) { Sfx.horn(true); setTimeout(() => Sfx.horn(false), 260); }
      }
      if (!mm) { mm = makeCarMesh(type, color); G.scene.add(mm.group); }
      carMeshLOD(mm, 0);
      const sp = vehicleSpec(type);
      veh = new Vehicle(sp); veh.kind = 'player';
      { const D = mm.group.userData.dmg; if (D) { veh.flat = D.flat; D.ent = veh; if (D.cr) { D.cr.body = veh; D.cr.cg = sp.cgZ; veh.health = D.cr.hp; } } }   // v19 : pneus crevés conservés ; v24 : carrosserie et moteur abîmés aussi
      const f = fwdOf(yaw);
      veh.setPose(x + f.x * sp.cgZ, z + f.z * sp.cgZ, yaw);
      if (vel) veh.vel.copy(vel);
      car = this.visual(type, mm);
    }
    G.player = veh; G.car = car;
    this.attachLights(G, car);
    G.mode = 'car'; G.scene.remove(Foot.model); Cam.yaw = veh.yaw;
    if (car.mm && Cam.mode > 2) Cam.mode = 0;
    UIHooks.toast(car.type ? (CAR_TYPES[car.type] ? CAR_TYPES[car.type].name : '') : 'Fulmine Saetta');
    return true;
  },
  /* rendu d'une voiture du monde conduite par le joueur */
  render(G, dt) {
    const v = G.player, c = G.car, f = fwdOf(v.yaw), cg = c.cgZ;
    c.root.position.set(v.pos.x - f.x * cg, v.pos.y, v.pos.z - f.z * cg);
    c.root.rotation.set(0, v.yaw, 0);
    c.body.position.y = v.bounce;
    c.body.rotation.set(-v.pitch * 0.85, 0, v.roll * 0.85, 'YXZ');
    const u = c.mm.u;
    u.uSpin.value = v.wheelRot % (Math.PI * 2); u.uSteer.value = v.delta;
    u.uBrake.value = v.brake > 0.1 && !v.reverse ? 1.8 : 0;
    u.uHead.value = CarPool.night * 2.4; u.uTail.value = 0.15 + CarPool.night * 0.9; u.uDrl.value = 0.6;
    u.uSign.value = 0.25 + CarPool.night * 1.4;
    c.root.updateMatrixWorld(true);
  },
};
