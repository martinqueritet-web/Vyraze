/* =====================================================================
   Module 07p (v39) : trafic aérien et maritime
   Avions de ligne : atterrissages face à l'ouest (piste 27, approche à 3° depuis la mer), dégagement,
   roulage jusqu'à une porte libre, escale, repoussage par tracteur, roulage jusqu'au point d'attente,
   décollage, montée et départ ; une seule utilisation de la piste à la fois. Avions garés aux postes
   éloignés et à l'aviation légère. Bateaux : porte-conteneurs (avec remorqueurs) et ferry qui entrent,
   font demi-tour dans le bassin, accostent, repartent ; bateaux de pêche, voiliers et yachts au large.
   Sillages d'écume. Tous les mobiles sont visibles de loin (ce ne sont pas des objets de secteur).
   ===================================================================== */
const AirSea = {
  ready: false, scene: null, planes: [], boats: [], t: 0, runwayBy: null, nextArr: 20, nextDep: 45, wakes: null,
  init(scene) {
    if (this.ready || HEADLESS && !scene) return; this.ready = true; this.scene = scene;
    const A = AIRP, R = rng(7707);
    // avions garés aux portes au contact (5 sur 7) et postes éloignés (décor fixe)
    this.gates = A.gates.map(g => ({ g, plane: null, res: null }));
    [0, 1, 3, 4, 6].forEach((i, k) => { const G = this.gates[i]; const p = this.spawnPlane(G.g.wide ? 'wide' : 'jet', [0, 1, 2, 3][k % 4]); this.park(p, G); p.timer = 30 + k * 55 + R() * 40; });
    const remote = [['turbo', 2], ['turbo', 0], ['biz', 1], ['jet', 2], ['turbo', 3], ['wide', 3]];
    A.remote.forEach((S, k) => { const [t, al] = remote[k]; const p = PlaneLib.make(t, al); const L = PLANE_TYPES[t].L; p.group.position.set(S.x, HUB_Y, AIRP.term.z0 - 10 - L / 2); this.scene.add(p.group); p.static = true; this.planes.push(p); this.addCol(p); });
    // aviation légère (alignés devant les hangars ; les avions pilotables sont gérés par Pilot)
    for (let k = 0; k < 6; k++) { const p = PlaneLib.make('light', 4); p.group.position.set(A.ga.x0 + 40 + k * 22, HUB_Y, A.ga.z0 + 70); p.group.rotation.y = Math.PI; this.scene.add(p.group); p.static = true; this.planes.push(p); this.addCol(p); }
    { const p = PlaneLib.make('wide', 3); p.group.position.set(1960, HUB_Y, -7000); p.group.rotation.y = Math.PI * 0.5; this.scene.add(p.group); p.static = true; this.planes.push(p); this.addCol(p); }
    // bateaux
    this.initBoats(R);
    // sillages
    const wg = new THREE.PlaneGeometry(1, 1); wg.rotateX(-Math.PI / 2);
    const wm = new THREE.MeshBasicMaterial({ color: 0xf2f6f8, transparent: true, opacity: 0.55, depthWrite: false });
    this.wakes = { mesh: new THREE.InstancedMesh(wg, wm, 600), list: [], i: 0 }; this.wakes.mesh.frustumCulled = false; this.wakes.mesh.count = 0; scene.add(this.wakes.mesh);
  },
  addCol(p) {
    const T = p.T, c = { minX: 0, maxX: 0, minZ: 0, maxZ: 0, y0: HUB_Y, y1: HUB_Y + T.D + T.gearH + 1, type: 'bld', craft: p };
    p.col = c; this.updCol(p); (Collide.extra || (Collide.extra = [])).push(c);
  },
  updCol(p) {
    const c = p.col; if (!c) return; const T = p.T, g = p.group, f = fwdOf(g.rotation.y), hl = T.L / 2 - 1, hw = T.D / 2 + 0.4;
    const ex = Math.abs(f.x) * hl + Math.abs(f.z) * hw, ez = Math.abs(f.z) * hl + Math.abs(f.x) * hw;
    c.minX = g.position.x - ex; c.maxX = g.position.x + ex; c.minZ = g.position.z - ez; c.maxZ = g.position.z + ez;
    c.y0 = g.position.y; c.y1 = g.position.y + T.D + T.gearH + 1;
    c.dead = g.position.y > HUB_Y + 30;
  },
  spawnPlane(type, al) { const p = PlaneLib.make(type, al); this.scene.add(p.group); this.planes.push(p); this.addCol(p); return p; },
  /* ---------- chemins ---------- */
  standPos(G) { const T = PLANE_TYPES[G.g.wide ? 'wide' : 'jet']; return { x: G.g.x, z: AIRP.term.z0 - AIRP.noseGap - T.L / 2 }; },
  park(p, G) { const S = this.standPos(G); p.group.position.set(S.x, HUB_Y, S.z); p.group.rotation.y = 0; p.state = 'parked'; p.gate = G; G.plane = p; p.engines = 0; p.gear = 1; p.path = null; this.updCol(p); },
  arc(out, cx, cz, r, a0, a1, n, y, v) { for (let k = 1; k <= n; k++) { const a = lerp(a0, a1, k / n); out.push({ x: cx + Math.sin(a) * r, z: cz + Math.cos(a) * r, y, v }); } },
  /* arrivée : approche à 3° depuis l'est, toucher, dégagement à la bretelle 2 200, roulage vers la porte */
  arrivalPath(G, T) {
    const A = AIRP, rz = A.rz, Y = HUB_Y, td = A.rx1 - 320, P = [];
    const vApp = T.vr + 4, vTd = T.vr - 4;
    for (const d of [12000, 7000, 3500, 1500, 600, 300, 150, 60, 0]) P.push({ x: td + d, z: rz, y: Y + (d >= 300 ? d * 0.0524 : 300 * 0.0524 * Math.pow(d / 300, 1.6)), v: d > 1500 ? vApp + 6 : lerp(vTd, vApp, Math.min(1, d / 1500)), air: d > 0 });
    const ex = 2200, tz = A.tz, tl = A.tl, S = this.standPos(G);
    P.push({ x: ex + 300, z: rz, y: Y, v: 14 });
    this.arc(P, ex + 40, rz + 40, 40, Math.PI, Math.PI * 1.5, 7, Y, 9);      // dégagement : virage à droite vers le nord
    P.push({ x: ex, z: tl - 30, y: Y, v: 9 });                                  // traverse la voie A, monte vers l'aire
    this.arc(P, ex + 30, tl - 30, 30, -Math.PI / 2, 0, 6, Y, 7);              // vers l'est sur la voie de l'aire
    P.push({ x: S.x - 26, z: tl, y: Y, v: 6 });
    this.arc(P, S.x - 26, tl + 26, 26, Math.PI, Math.PI / 2, 8, Y, 4);        // ligne d'entrée du poste
    P.push({ x: S.x, z: S.z - 10, y: Y, v: 2 }); P.push({ x: S.x, z: S.z, y: Y, v: 0 });
    return this.fixArcs(P);
  },
  fixArcs(P) { const out = [P[0]]; for (let i = 1; i < P.length; i++) { const a = out[out.length - 1], b = P[i]; if (Math.hypot(b.x - a.x, b.z - a.z) < 0.5 && Math.abs((b.y || 0) - (a.y || 0)) < 0.5) continue; out.push(b); } return out; },
  /* départ : repoussage, roulage vers l'est, point d'attente, alignement, décollage vers l'ouest */
  departPath(G, T) {
    const A = AIRP, rz = A.rz, Y = HUB_Y, S = this.standPos(G), tl = A.tl, tz = A.tz, hx = A.links[A.links.length - 1];
    const push = [{ x: S.x, z: S.z, y: Y, v: 0, back: true }, { x: S.x, z: tl + 24, y: Y, v: 1.6, back: true }];
    this.arc(push, S.x - 24, tl + 24, 24, Math.PI / 2, Math.PI, 8, Y, 1.2);    // repoussage : la queue part vers l'ouest, le nez finit vers l'est
    push.forEach(q => q.back = true);
    const e = push[push.length - 1]; e.v = 0; e.hold = 8;
    const taxi = [{ x: e.x, z: e.z, y: Y, v: 0 }];
    taxi.push({ x: 3460, z: tl, y: Y, v: 9 });
    this.arc(taxi, 3460, tl - 30, 30, 0, Math.PI / 2, 6, Y, 6);               // vers le sud
    taxi.push({ x: 3490, z: tz + 30, y: Y, v: 8 });
    this.arc(taxi, 3520, tz + 30, 30, -Math.PI / 2, -Math.PI, 6, Y, 6);       // vers l'est sur la voie A
    taxi.push({ x: hx - 30, z: tz, y: Y, v: 9 });
    this.arc(taxi, hx - 30, tz - 30, 30, 0, Math.PI / 2, 6, Y, 6);            // vers le sud sur la bretelle
    taxi.push({ x: hx, z: rz + 80, y: Y, v: 4 }); taxi.push({ x: hx, z: rz + 76, y: Y, v: 0 });
    const roll = [{ x: hx, z: rz + 76, y: Y, v: 0 }, { x: hx, z: rz + 35, y: Y, v: 6 }];
    this.arc(roll, hx - 35, rz + 35, 35, Math.PI / 2, Math.PI, 6, Y, 6);     // alignement face à l'ouest
    const vr = T.vr, accel = T.thrust / T.mass * 0.55, dRot = vr * vr / (2 * accel), xr = hx - 35 - dRot;
    roll.push({ x: hx - 80, z: rz, y: Y, v: 25 }); roll.push({ x: xr, z: rz, y: Y, v: vr });
    roll.push({ x: xr - 400, z: rz, y: Y + 22, v: vr + 8, air: true }); roll.push({ x: xr - 1600, z: rz, y: Y + 180, v: vr + 22, air: true, gearUp: true });
    roll.push({ x: xr - 4000, z: rz - 400, y: Y + 520, v: vr + 40, air: true }); roll.push({ x: xr - 9000, z: rz - 2400, y: Y + 1200, v: vr + 60, air: true }); roll.push({ x: xr - 16000, z: rz - 6000, y: Y + 2200, v: vr + 70, air: true, end: true });
    return { push: this.fixArcs(push), taxi: this.fixArcs(taxi), roll: this.fixArcs(roll) };
  },
  /* ---------- suivi de chemin ---------- */
  follow(p, dt) {
    const P = p.path; if (!P || p.pi >= P.length) return true;
    const a = P[p.pi - 1] || P[0], b = P[p.pi], dx = b.x - a.x, dz = b.z - a.z, dy = (b.y || HUB_Y) - (a.y || HUB_Y), L = Math.max(0.01, Math.hypot(dx, dz, dy));
    if (p.hold > 0) { p.hold -= dt; p.v = 0; return false; }
    // vitesse visée : celle du point suivant, freinage anticipé vers les points lents
    let vt = b.v; { let dist = (1 - p.u) * L; for (let k = p.pi + 1; k < Math.min(P.length, p.pi + 8); k++) { const c = P[k], q = P[k - 1]; vt = Math.min(vt, Math.sqrt(c.v * c.v + 2 * (b.air ? 1.2 : 1.6) * dist)); dist += Math.hypot(c.x - q.x, c.z - q.z); } }
    const acc = b.air || a.air ? 2.0 : (vt > p.v ? (b.v > 20 ? p.T.thrust / p.T.mass * 0.55 : 0.9) : 2.2);
    p.v += clamp(vt - p.v, -acc * dt, acc * dt); if (p.v < 0.6 && b.v === 0) p.v = Math.max(p.v, 0.6 * Math.min(1, (1 - p.u) * L / 2 + 0.25));
    p.u += p.v * dt / L;
    while (p.u >= 1 && p.pi < P.length) {
      p.u -= 1; const done = P[p.pi]; p.pi++;
      if (done.hold) { p.hold = done.hold; p.u = 0; if (done.runway) p.atHold = true; }
      if (done.gearUp) p.gear = 0;
      if (done.end) { p.u = 0; return true; }
      if (p.pi >= P.length) return true;
      const a2 = P[p.pi - 1], b2 = P[p.pi], L2 = Math.max(0.01, Math.hypot(b2.x - a2.x, b2.z - a2.z, (b2.y || HUB_Y) - (a2.y || HUB_Y))); p.u = Math.min(p.u * L / L2, 0.999);
    }
    const a3 = P[p.pi - 1] || P[0], b3 = P[Math.min(p.pi, P.length - 1)];
    const x = lerp(a3.x, b3.x, p.u), z = lerp(a3.z, b3.z, p.u), y = lerp(a3.y || HUB_Y, b3.y || HUB_Y, p.u);
    const g = p.group, hx = b3.x - a3.x, hz = b3.z - a3.z;
    if (Math.hypot(hx, hz) > 0.01) { const want = Math.atan2(hx, hz) + (b3.back ? Math.PI : 0), prev = g.rotation.y; g.rotation.y = lerpAngle(prev, want, damp(b3.air ? 1.5 : 4, dt)); p.yawRate = wrapAngle(g.rotation.y - prev) / Math.max(dt, 1e-3); }
    g.position.set(x, y, z);
    // assiette et inclinaison : cabré en approche et au décollage, inclinaison dans les virages en vol
    const climb = Math.atan2((b3.y || HUB_Y) - (a3.y || HUB_Y), Math.hypot(hx, hz) || 1), onAir = y > HUB_Y + 0.3;
    const pitch = onAir ? climb + (b3.v < p.T.vr + 10 ? 0.05 : 0.03) : (p.rot > 0 ? p.rot : 0);
    p.pitch = lerp(p.pitch || 0, pitch, damp(2, dt)); p.bank = lerp(p.bank || 0, onAir ? clamp(-(p.yawRate || 0) * 6, -0.45, 0.45) : 0, damp(2, dt));
    g.rotation.order = 'YXZ'; g.rotation.x = -p.pitch; g.rotation.z = p.bank;
    return false;
  },
  /* ---------- logique ---------- */
  update(dt, G) {
    if (!this.ready) return;
    this.t += dt; const night = Env.night, cam = G.camera.position;
    // arrivées : une porte libre, piste libre, pas d'autre arrivée en vol
    this.nextArr -= dt;
    if (this.nextArr < 0) {
      const free = this.gates.filter(q => !q.plane && !q.res), busyArr = this.planes.some(p => p.state === 'arr');
      if (free.length && !busyArr) { const Gt = free[Math.floor(Math.random() * free.length)]; const type = Gt.g.wide ? 'wide' : 'jet'; const p = this.spawnPlane(type, Math.floor(Math.random() * 4)); Gt.res = p; p.gate = Gt; p.state = 'arr'; p.path = this.arrivalPath(Gt, p.T); p.pi = 1; p.u = 0; p.v = p.path[0].v; p.group.position.set(p.path[0].x, p.path[0].y, p.path[0].z); p.group.rotation.y = -Math.PI / 2; p.gear = 1; p.engines = 0.6; p.strobeOn = true; this.nextArr = 110 + Math.random() * 60; }
      else this.nextArr = 15;
    }
    for (let i = this.planes.length - 1; i >= 0; i--) {
      const p = this.planes[i];
      if (p.static) { p.tick(dt, night); continue; }
      if (p.state === 'parked') { p.engines = Math.max(0, p.engines - dt * 0.2); p.timer -= dt; if (p.timer < 0 && !this.planes.some(q => q.state === 'push' || q.state === 'taxiOut')) { const D = this.departPath(p.gate, p.T); p.dep = D; p.state = 'push'; p.path = D.push; p.pi = 1; p.u = 0; p.v = 0; p.engines = 0.25; } }
      else if (p.state === 'push') { if (this.follow(p, dt)) { p.gate.plane = null; p.gate = null; p.state = 'taxiOut'; p.path = p.dep.taxi; p.pi = 1; p.u = 0; p.engines = 0.45; } }
      else if (p.state === 'taxiOut') { if (this.follow(p, dt)) { p.v = 0; const close = this.planes.some(q => q.state === 'arr' && q.group.position.x < AIRP.rx1 + 7000); if (!this.runwayBy && !close) { this.runwayBy = p; p.state = 'takeoff'; p.path = p.dep.roll; p.pi = 1; p.u = 0; p.v = 0; p.engines = 1; p.strobeOn = true; } } }
      else if (p.state === 'takeoff') { if (this.follow(p, dt)) { this.remove(p, i); if (this.runwayBy === p) this.runwayBy = null; continue; } if (p.group.position.y > HUB_Y + 200 && this.runwayBy === p) this.runwayBy = null; }
      else if (p.state === 'arr') {
        const wasAir = p.group.position.y > HUB_Y + 1;
        if (p.group.position.x < AIRP.rx1 + 2500 && !this.runwayBy) this.runwayBy = p;
        if (this.follow(p, dt)) { this.park(p, p.gate); p.gate.res = null; p.timer = 150 + Math.random() * 160; p.strobeOn = false; if (this.runwayBy === p) this.runwayBy = null; }
        else { if (wasAir && p.group.position.y <= HUB_Y + 0.05) p.engines = 0.9; if (p.group.position.z > AIRP.rz + 40 && this.runwayBy === p) this.runwayBy = null; if (p.group.position.y < HUB_Y + 1 && p.v < 30) p.engines = 0.4; p.strobeOn = p.group.position.z < AIRP.rz + 30; }
      }
      p.tick(dt, night); this.updCol(p);
      const d = p.group.position.distanceTo(cam); p.group.visible = d < 9000;
    }
    for (const p of this.planes) if (p.static) p.group.visible = p.group.position.distanceTo(cam) < 3500;
    this.updateBoats(dt, cam);
  },
  remove(p, i) { this.scene.remove(p.group); this.planes.splice(i, 1); const L = Collide.extra; if (L && p.col) { const k = L.indexOf(p.col); if (k >= 0) L.splice(k, 1); } },
  /* ================= bateaux ================= */
  initBoats(R) {
    const B0 = PORT.basin, add = (t, x, z, yaw, o = {}) => { const b = BoatLib.make(t, o); b.group.position.set(x, WATER, z); b.group.rotation.y = yaw; this.scene.add(b.group); Object.assign(b, { x, z, yaw, v: 0, state: 'moored', t: R() * 100 }, o); this.boats.push(b); this.addBoatCol(b); return b; };
    // porte-conteneurs à quai (fixe) et second poste (escales), ferry à quai
    add('cargo', B0.x0 + 18, -7600, Math.PI);
    this.ship = add('cargo', B0.x0 + 18, -7180, Math.PI, { cycle: 'cargo', timer: 240 });
    this.ferry = add('ferry', B0.x1 - 15, -7300, Math.PI, { cycle: 'ferry', timer: 160 });
    this.tugs = [add('tug', -2050, B0.z1 - 10, Math.PI / 2), add('tug', -2010, B0.z1 - 10, Math.PI / 2)];
    // pêche, plaisance au large (boucles)
    const loop = (cx, cz, rx, rz2, ph) => (t) => ({ x: cx + Math.sin(t + ph) * rx, z: cz + Math.cos(t + ph) * rz2 });
    for (let k = 0; k < 2; k++) add('trawler', -510 + k * 20, -7900 - k * 60, Math.PI, { cycle: 'loop', path: loop(-600 + k * 900, -9800, 1400, 900, k * 2), w: 0.012 + k * 0.004, speed: 5 });
    for (let k = 0; k < 5; k++) add('sail', 800 + k * 700, -8600 - k * 200, 0, { sailing: true, cycle: 'loop', path: loop(1800 + k * 300, -9200 - k * 150, 2600 - k * 200, 700 + k * 80, k * 1.3), w: 0.0035 + k * 0.0006, speed: 3.5 });
    add('yacht', 4800, -6000, 0, { cycle: 'loop', path: loop(5600, -4200, 900, 2400, 0.5), w: 0.006, speed: 9 });
    add('yacht', -5200, -2000, 0, { cycle: 'loop', path: loop(-5600, -1000, 700, 3000, 2.1), w: 0.005, speed: 8 });
  },
  addBoatCol(b) { const c = { minX: 0, maxX: 0, minZ: 0, maxZ: 0, y0: WATER - 2, y1: WATER + b.T.F + 8, type: 'bld', boat: b }; b.col = c; (Collide.extra || (Collide.extra = [])).push(c); this.updBoatCol(b); },
  updBoatCol(b) { const c = b.col, f = fwdOf(b.yaw), hl = b.T.L / 2, hw = b.T.B / 2; const ex = Math.abs(f.x) * hl + Math.abs(f.z) * hw, ez = Math.abs(f.z) * hl + Math.abs(f.x) * hw; c.minX = b.x - ex; c.maxX = b.x + ex; c.minZ = b.z - ez; c.maxZ = b.z + ez; },
  /* trajet d'entrée au port : depuis le large, demi-tour dans le bassin, accostage étrave au sud */
  inPath(x, zDock) { const B0 = PORT.basin, mid = (B0.x0 + B0.x1) / 2; return [{ x: mid + 300, z: -12500, v: 9 }, { x: mid + 150, z: -8600, v: 6 }, { x: mid + 60, z: -7700, v: 3.5 }, { x: mid + 40, z: -7000, v: 2.5 }, { x: mid - 160, z: -6990, v: 2 }, { x: mid - 260, z: -7120, v: 1.6 }, { x: x + (x < mid ? 40 : -40), z: zDock + 140, v: 1.2 }, { x, z: zDock, v: 0 }]; },
  outPath(x, z) { const B0 = PORT.basin, mid = (B0.x0 + B0.x1) / 2; return [{ x, z, v: 0 }, { x: x + (x < mid ? 30 : -30), z: z - 160, v: 2.5 }, { x: mid + 60, z: -7900, v: 4 }, { x: mid + 250, z: -9200, v: 8 }, { x: mid + 600, z: -13000, v: 10, end: true }]; },
  updateBoats(dt, cam) {
    const W = this.wakes;
    for (const b of this.boats) {
      b.t += dt;
      if (b.cycle === 'loop') { const tt = b.t * b.w, p = b.path(tt), q = b.path(tt + 0.01); b.x = p.x; b.z = p.z; b.yaw = Math.atan2(q.x - p.x, q.z - p.z); b.v = b.speed; }
      else if (b.cycle === 'cargo' || b.cycle === 'ferry') this.portCycle(b, dt);
      const g = b.group, sw = Math.min(1, 20 / b.T.L);
      g.position.set(b.x, WATER + Math.sin(b.t * 0.9) * 0.12 * sw + (b.T.kind === 'speed' || b.T.kind === 'yacht' ? Math.min(0.3, b.v * 0.02) : 0), b.z);
      g.rotation.order = 'YXZ'; g.rotation.y = b.yaw; g.rotation.x = Math.sin(b.t * 0.7) * 0.02 * sw - (b.T.kind === 'yacht' || b.T.kind === 'speed' ? Math.min(0.07, b.v * 0.006) : 0); g.rotation.z = Math.sin(b.t * 0.55 + 1) * 0.03 * sw + (b.sails ? 0.12 : 0);
      if (b.col) this.updBoatCol(b);
      g.visible = g.position.distanceTo(cam) < 8000;
      // sillage
      if (b.v > 0.8 && g.visible && Math.random() < dt * (2 + b.v * 0.6)) { const f = fwdOf(b.yaw), sx = b.x - f.x * b.T.L * 0.5, sz = b.z - f.z * b.T.L * 0.5; W.list[W.i] = { x: sx + (Math.random() - 0.5) * b.T.B * 0.6, z: sz + (Math.random() - 0.5) * b.T.B * 0.6, t: 0, life: 6 + b.T.L * 0.05, s: b.T.B * 0.6, ry: b.yaw }; W.i = (W.i + 1) % 600; }
    }
    // sillages : s'élargissent et s'effacent
    let n = 0; const m = W.mesh;
    for (let i = 0; i < W.list.length; i++) { const w = W.list[i]; if (!w) continue; w.t += dt; if (w.t > w.life) { W.list[i] = null; continue; } const k = w.t / w.life, s = w.s * (1 + k * 2.5); setInst(m, n, w.x, WATER + 0.06, w.z, s, 1, s * 1.8, w.ry); n++; }
    m.count = n; m.instanceMatrix.needsUpdate = true; m.material.opacity = 0.42;
  },
  portCycle(b, dt) {
    if (b.state === 'moored') { b.v = 0; b.timer -= dt; if (b.timer < 0) { b.state = 'out'; b.pathP = this.outPath(b.x, b.z); b.pi = 1; b.u = 0; } return; }
    if (b.state === 'away') { b.timer -= dt; if (b.timer < 0) { const dock = b.cycle === 'cargo' ? { x: PORT.basin.x0 + 18, z: -7180 } : { x: PORT.basin.x1 - 15, z: -7300 }; b.state = 'in'; b.pathP = this.inPath(dock.x, dock.z); b.pi = 1; b.u = 0; const p0 = b.pathP[0]; b.x = p0.x; b.z = p0.z; b.group.visible = true; } return; }
    const P = b.pathP, a = P[b.pi - 1], c = P[b.pi], L = Math.max(0.01, Math.hypot(c.x - a.x, c.z - a.z));
    const vt = Math.max(c.v, b.state === 'in' && b.pi === P.length - 1 ? 0.4 : 0.6); b.v = lerp(b.v, vt, damp(0.25, dt));
    b.u += b.v * dt / L;
    if (b.u >= 1) { b.u = 0; b.pi++; if (b.pi >= P.length || c.end) { if (b.state === 'out') { b.state = 'away'; b.timer = 200 + Math.random() * 120; b.x = 0; b.z = -20000; } else { b.state = 'moored'; b.timer = b.cycle === 'cargo' ? 420 : 240; const last = P[P.length - 1]; b.x = last.x; b.z = last.z; b.yaw = Math.PI; } return; } }
    const a2 = P[b.pi - 1], c2 = P[Math.min(b.pi, P.length - 1)];
    b.x = lerp(a2.x, c2.x, b.u); b.z = lerp(a2.z, c2.z, b.u);
    const want = Math.atan2(c2.x - a2.x, c2.z - a2.z); b.yaw = lerpAngle(b.yaw, b.state === 'in' && b.pi === P.length - 1 ? Math.PI : want, damp(0.25, dt));
    // remorqueurs : escortent le porte-conteneurs dans le bassin
    if (b.cycle === 'cargo' && this.tugs) { const f = fwdOf(b.yaw); this.tugs.forEach((t, k) => { const s = k ? -1 : 1, tx = b.x + f.x * s * b.T.L * 0.42 + f.z * 22 * s, tz = b.z + f.z * s * b.T.L * 0.42 - f.x * 22 * s; t.x = lerp(t.x, tx, damp(0.4, dt)); t.z = lerp(t.z, tz, damp(0.4, dt)); t.yaw = lerpAngle(t.yaw, b.yaw, damp(0.5, dt)); t.v = b.v; }); }
  },
};
