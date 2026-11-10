/* =====================================================================
   Module 07q (v39) : piloter un avion, conduire un bateau
   Avions pilotables à l'aviation légère (monomoteur, turbopropulseur, avion d'affaires) : portance,
   traînée et poussée réelles (masse, surface alaire, poussée de chaque type), décrochage, stabilité
   en incidence et en dérapage, roulage (roulette de nez, freins), rotation, train rentrant, atterrissage,
   collisions (relief, bâtiments, eau). Bateaux pilotables à la marina : vedette et yacht (poussée,
   traînée, virage selon la vitesse, déjauge, roulis, sillage), arrêt au contact de la terre.
   Commandes : ZQSD/flèches (tangage, roulis ou direction), Maj./Ctrl (gaz de l'avion), Espace (freins),
   C (caméra), E (monter, descendre) ; tactile : manette, pédales Gaz/Frein, boutons.
   ===================================================================== */
const Pilot = {
  crafts: [], cur: null, camMode: 0, ready: false,
  init(scene) {
    if (this.ready) return; this.ready = true; this.scene = scene;
    const A = AIRP, ga = A.ga;
    this.addPlane('light', 4, ga.x1 - 30, ga.z0 + 40, Math.PI * 0.5, 'Avion de tourisme Aéroclub');
    this.addPlane('light', 0, ga.x1 - 30, ga.z0 + 70, Math.PI * 0.5, 'Avion de tourisme Azuréa');
    this.addPlane('turbo', 2, A.mro.x0 + 60, A.mro.z0 + 55, Math.PI * 0.5, 'Turbopropulseur Solène');
    this.addPlane('biz', 1, A.mro.x0 + 120, A.mro.z0 + 55, Math.PI * 0.5, 'Avion d’affaires Nordalis');
    const MA = PORT.marina;
    this.addBoat('speed', MA.x0 + 120, MA.z0 + 8, Math.PI / 2, 'Vedette Éclair');
    this.addBoat('speed', MA.x0 + 140, MA.z0 + 8, Math.PI / 2, 'Vedette Éclair II');
    this.addBoat('yacht', MA.x0 + 175, MA.z0 + 9, Math.PI / 2, 'Yacht Sérénité');
  },
  addPlane(type, al, x, z, yaw, name) {
    const P = PlaneLib.make(type, al), T = P.T;
    const c = { kind: 'plane', type, al, name, P, T, home: { x, z, yaw }, pos: new THREE.Vector3(x, HUB_Y, z), vel: new THREE.Vector3(), q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), rates: new THREE.Vector3(), thr: 0, gear: 1, speed: 0, onGround: true, alt: 0, stall: 0 };
    P.group.position.copy(c.pos); P.group.quaternion.copy(c.q); this.scene.add(P.group);
    c.col = { minX: x - T.L / 2, maxX: x + T.L / 2, minZ: z - T.L / 2, maxZ: z + T.L / 2, y0: HUB_Y, y1: HUB_Y + T.D + T.gearH, type: 'bld', craft: c };
    (Collide.extra || (Collide.extra = [])).push(c.col); this.crafts.push(c); this.updCol(c);
    return c;
  },
  addBoat(type, x, z, yaw, name) {
    const B = BoatLib.make(type), T = B.T;
    const c = { kind: 'boat', type, name, B, T, home: { x, z, yaw }, pos: new THREE.Vector3(x, WATER, z), vel: new THREE.Vector3(), yaw, speed: 0, thr: 0, t: Math.random() * 9, roll: 0 };
    B.group.position.copy(c.pos); B.group.rotation.y = yaw; this.scene.add(B.group); this.crafts.push(c);
    return c;
  },
  updCol(c) {
    const C = c.col; if (!C) return; const T = c.T, f = new THREE.Vector3(0, 0, 1).applyQuaternion(c.q), hl = T.L / 2 - 1, hw = Math.max(T.D / 2 + 0.3, T.span * 0.12);
    const fx = f.x, fz = f.z, l = Math.hypot(fx, fz) || 1, ex = Math.abs(fx / l) * hl + Math.abs(fz / l) * hw, ez = Math.abs(fz / l) * hl + Math.abs(fx / l) * hw;
    C.minX = c.pos.x - ex; C.maxX = c.pos.x + ex; C.minZ = c.pos.z - ez; C.maxZ = c.pos.z + ez; C.y0 = c.pos.y; C.y1 = c.pos.y + T.D + T.gearH; C.dead = c === this.cur;
  },
  /* engin le plus proche du joueur à pied */
  nearest(G) {
    if (G.mode !== 'foot') return null;
    const F = Foot.pos; let best = null, bd = 1e9;
    for (const c of this.crafts) {
      const d = Math.hypot(c.pos.x - F.x, c.pos.z - F.z), reach = c.kind === 'plane' ? c.T.L * 0.45 + 3 : c.T.L * 0.5 + 4;
      if (d < reach && d < bd && (c.kind === 'boat' || c.speed < 1)) { bd = d; best = c; }
    }
    return best;
  },
  label(c) { return (c.kind === 'plane' ? 'Piloter : ' : 'Conduire : ') + c.name; },
  enter(G, c) {
    this.cur = c; G.mode = c.kind; G.scene.remove(Foot.model); c.thr = 0;
    if (c.col) c.col.dead = true;
    this.camMode = 0; this._cam = null;
    UIHooks.toast(c.kind === 'plane' ? (IS_TOUCH ? 'Gaz : pédale  ·  Manette : tangage et roulis' : 'Maj./Ctrl : gaz  ·  Z/S : tangage  ·  Q/D : roulis  ·  Espace : freins') : (IS_TOUCH ? 'Gaz, frein et volant' : 'Z : avancer  ·  S : reculer  ·  Q/D : barre'));
  },
  canExit(c) { return c.kind === 'plane' ? c.onGround && c.speed < 3 : c.speed < 2.5; },
  exit(G) {
    const c = this.cur; if (!c) return;
    if (!this.canExit(c)) { UIHooks.toast(c.kind === 'plane' ? 'Pose-toi et arrête-toi pour descendre' : 'Ralentis pour débarquer'); return; }
    let x, z, y;
    if (c.kind === 'plane') { const r = new THREE.Vector3(1, 0, 0).applyQuaternion(c.q); x = c.pos.x + r.x * (c.T.D / 2 + 2.2); z = c.pos.z + r.z * (c.T.D / 2 + 2.2); y = World.heightAt(x, z); }
    else {   // débarque sur la terre la plus proche (quai, ponton)
      let bestD = 1e9; x = c.pos.x; z = c.pos.z;
      for (let a = 0; a < 16; a++) for (let r = 3; r < 40; r += 2) { const px = c.pos.x + Math.sin(a / 16 * Math.PI * 2) * r, pz = c.pos.z + Math.cos(a / 16 * Math.PI * 2) * r; if (World.terrainFlat(px, pz) > WATER + 1) { if (r < bestD) { bestD = r; x = px + Math.sin(a / 16 * Math.PI * 2) * 1.5; z = pz + Math.cos(a / 16 * Math.PI * 2) * 1.5; } break; } }
      if (bestD > 39) { UIHooks.toast('Approche-toi d’un quai pour débarquer'); return; }
      y = World.heightAt(x, z);
    }
    Foot.pos.set(x, y, z); Foot.vel = null; Foot.yaw = c.kind === 'plane' ? 0 : c.yaw; Cam.footYaw = Foot.yaw;
    G.mode = 'foot'; G.scene.add(Foot.model); if (c.col) { c.col.dead = false; this.updCol(c); }
    c.thr = 0; this.cur = null;
  },
  /* ---------------- physique ---------------- */
  update(dt, G) {
    if (!this.ready) return;
    const In = Input, me = this.cur;
    for (const c of this.crafts) {
      if (c.kind === 'boat') this.boatStep(c, dt, c === me ? In : null);
      else if (c === me) { const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n; for (let k = 0; k < n; k++) this.planeStep(c, h, In, G); }
      if (c.kind === 'plane') { c.P.engines = c === me ? Math.max(0.12, c.thr) : Math.max(0, c.P.engines - dt * 0.3); c.P.gear = c.gear; c.P.strobeOn = c === me && !c.onGround; c.P.tick(dt, Env.night); c.P.group.visible = c.pos.distanceTo(G.camera.position) < 7000; }
    }
    if (me && (In.edge('cam'))) { this.camMode = (this.camMode + 1) % 3; UIHooks.toast(['Vue de poursuite', 'Vue lointaine', 'Vue cockpit'][this.camMode]); }
  },
  planeStep(c, dt, In, G) {
    const T = c.T, P = c.P, q = c.q, rho = 1.225, S = T.wingArea, m = T.mass;
    // commandes
    const K = In.keys, T2 = In.touch;
    const thrUp = !!(K.ShiftLeft || K.ShiftRight) || (T2.gas > 0.2), thrDn = !!(K.ControlLeft || K.ControlRight) || (T2.brake > 0.2 && !c.onGround);
    c.thr = clamp(c.thr + ((thrUp ? 1 : 0) - (thrDn ? 1 : 0)) * dt * 0.45, 0, 1);
    const pitchIn = clamp(-In.my, -1, 1), rollIn = clamp(In.mx, -1, 1), brake = !!K.Space || (c.onGround && T2.brake > 0.2);
    // repère de l'avion
    const f = _pv1.set(0, 0, 1).applyQuaternion(q), up = _pv2.set(0, 1, 0).applyQuaternion(q), right = _pv3.set(-1, 0, 0).applyQuaternion(q);
    const V = c.vel.length(), vf = c.vel.dot(f), vu = c.vel.dot(up), vr = c.vel.dot(right);
    const alpha = V > 2 ? Math.atan2(-vu, Math.max(0.5, vf)) : 0, beta = V > 2 ? Math.atan2(vr, Math.max(0.5, vf)) : 0;
    // aérodynamique : portance (décrochage au-delà de 15°), traînée induite, train sorti
    const aS = 0.27, CL = alpha < aS ? 0.28 + 5.0 * alpha : Math.max(0.2, 0.28 + 5.0 * aS - (alpha - aS) * 6);
    const q0 = 0.5 * rho * V * V, Lf = q0 * S * CL, CD = (c.type === 'light' ? 0.034 : 0.026) + 0.045 * CL * CL + (c.gear > 0.5 ? 0.015 : 0);
    c.stall = alpha > aS && !c.onGround ? 1 : 0;
    const F = _pv4.set(0, -GRAV * m, 0);
    if (V > 0.5) {
      const vh = _pv5.copy(c.vel).multiplyScalar(1 / V);
      const ld = _pv6.copy(up).addScaledVector(vh, -up.dot(vh)); const ll = ld.length(); if (ll > 1e-4) F.addScaledVector(ld, Lf / ll);
      F.addScaledVector(vh, -q0 * S * CD);
      F.addScaledVector(right, -vr * m * 0.6);   // force latérale (dérapage amorti)
    }
    const prop = T.eng && T.eng[0] && T.eng[0].prop;
    F.addScaledVector(f, c.thr * T.thrust * (prop ? Math.max(0.25, 1 - V / (T.vr * 2.6)) : 1 - 0.18 * Math.min(1, V / 150)));
    // sol
    const gy = Math.max(World.heightAt(c.pos.x, c.pos.z), WATER), onG = c.pos.y <= gy + 0.05;
    if (onG) {
      const N = Math.max(0, -F.y); F.y = Math.max(F.y, 0);
      const vlong = c.vel.dot(f), sgn = Math.sign(vlong);
      F.addScaledVector(f, -sgn * N * (brake ? 0.42 : 0.02));
      F.addScaledVector(right, -c.vel.dot(right) * m * 6);   // pas de glissement latéral des roues
    }
    // intégration de la translation
    c.vel.addScaledVector(F, dt / m);
    c.pos.addScaledVector(c.vel, dt);
    // contact avec le sol : posé, rebond, accident
    const gy2 = Math.max(World.heightAt(c.pos.x, c.pos.z), WATER);
    if (c.pos.y < gy2) {
      const e = new THREE.Euler().setFromQuaternion(q, 'YXZ'), vy = c.vel.y;
      const water = gy2 <= WATER + 0.01 && World.terrainFlat(c.pos.x, c.pos.z) < WATER - 0.3;
      if (vy < -7 || Math.abs(e.z) > 0.55 || e.x > 0.35 || water || (c.gear < 0.5 && vy < -1.5)) { this.crash(c, G, water ? 'Amerrissage forcé !' : 'Crash !'); return; }
      c.pos.y = gy2; if (c.vel.y < 0) c.vel.y = 0;
    }
    c.onGround = c.pos.y <= gy2 + 0.08;
    // rotation : vitesses angulaires visées selon les commandes et l'efficacité des gouvernes
    const vs = Math.sqrt(2 * m * GRAV / (rho * S * 1.5)), auth = clamp(V / vs, 0.05, 1.4);
    const Pmax = c.type === 'light' ? 0.75 : c.type === 'biz' ? 0.55 : 0.45, Rmax = c.type === 'light' ? 1.6 : c.type === 'biz' ? 1.3 : 0.9;
    let qCmd = pitchIn * Pmax * auth - (c.onGround ? 0 : 3.5 * (alpha - 0.05) * auth), pCmd = rollIn * Rmax * auth, rCmd = (c.onGround ? 0 : 2.2 * beta * auth);
    if (c.onGround) {
      const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
      pCmd = -e.z * 4;   // ailes à plat au sol
      const canRotate = V > vs * 0.85;   // e.x > 0 : nez sous l'horizon
      if (!canRotate) qCmd = e.x * 3; else qCmd = clamp(qCmd, e.x * 3, (e.x + 0.16) * 4);   // rotation jusqu'à 9° au plus (pas de toucher de queue)
      rCmd = rollIn * clamp(1.2 - V / 40, 0.15, 1.0) * Math.min(1, Math.abs(vf) / 3) * 0.6 * Math.sign(vf || 1);   // roulette de nez (et palonnier)
    }
    const R = c.rates; R.x = lerp(R.x, qCmd, damp(4, dt)); R.y = lerp(R.y, rCmd, damp(4, dt)); R.z = lerp(R.z, pCmd, damp(5, dt));
    _plq.setFromEuler(_ple.set(-R.x * dt, -R.y * dt, R.z * dt, 'XYZ')); q.multiply(_plq).normalize();
    // au sol : la vitesse suit le cap (pas de dérive)
    if (c.onGround) { const f2 = _pv1.set(0, 0, 1).applyQuaternion(q); f2.y = 0; f2.normalize(); const sp = c.vel.x * f2.x + c.vel.z * f2.z; c.vel.set(f2.x * sp, c.vel.y, f2.z * sp); }
    // train : rentré automatiquement 6 s après le décollage au-dessus de 60 m, ressorti en descente lente et basse
    c.alt = c.pos.y - gy2; c.airT = c.onGround ? 0 : (c.airT || 0) + dt;
    if (!T.fixedGear) { if (c.alt > 60 && c.airT > 6 && c.vel.y > -2) c.gear = 0; if (c.alt < 120 && c.vel.y < -1 && V < T.vr * 1.6) c.gear = 1; } else c.gear = 1;
    // bâtiments et obstacles
    Collide.query(c.pos.x, c.pos.z, T.span / 2, _cq);
    for (const k of _cq) { if (k === c.col || k.craft === c || k.type === 'parked' || k.type === 'pole' && c.alt > 2) continue; if (k.type !== 'bld' && k.type !== 'wall') continue; const yb = c.pos.y + 0.5; if (yb > k.y0 && yb < k.y1 && c.pos.x > k.minX && c.pos.x < k.maxX && c.pos.z > k.minZ && c.pos.z < k.maxZ) { if (V > 8) { this.crash(c, G, 'Crash !'); return; } c.vel.multiplyScalar(-0.2); } }
    c.speed = V; c.vs = c.vel.y;
    P.group.position.copy(c.pos); P.group.quaternion.copy(q);
  },
  crash(c, G, msg) {
    UIHooks.toast(msg); Cam.shake && Cam.shake(4); Sfx && Sfx.crash && Sfx.crash(1);
    const p = c.pos.clone(); p.y += 2;
    for (let k = 0; k < 90; k++) Parts.emit(p, (Math.random() - 0.5) * 18, Math.random() * 14, (Math.random() - 0.5) * 18, 2.2, 0.9 + Math.random() * 0.5, 0.2, 0.6 + Math.random() * 1.4, 0.8 + Math.random() * 1.2, 2, 1.5, 1);
    for (let k = 0; k < 60; k++) Parts.emit(p, (Math.random() - 0.5) * 6, 3 + Math.random() * 6, (Math.random() - 0.5) * 6, 0.18, 0.17, 0.16, 1.6 + Math.random() * 2.4, 3 + Math.random() * 3, -0.4, 0.8, 0.8);
    // le joueur se retrouve à pied près de l'épave ; l'avion revient à sa place
    const x = c.pos.x + 12, z = c.pos.z + 12;
    G.mode = 'foot'; G.scene.add(Foot.model); this.cur = null;
    Foot.pos.set(x, Math.max(World.heightAt(x, z), WATER), z); Foot.vel = null;
    if (World.terrainFlat(x, z) < WATER - 0.3) { const H = c.home; Foot.pos.set(H.x + 20, World.heightAt(H.x + 20, H.z), H.z); }
    this.reset(c);
  },
  reset(c) {
    const H = c.home; c.pos.set(H.x, c.kind === 'plane' ? HUB_Y : WATER, H.z); c.vel.set(0, 0, 0); c.thr = 0; c.speed = 0; c.gear = 1; c.onGround = true;
    if (c.kind === 'plane') { c.q.setFromAxisAngle(_pv1.set(0, 1, 0), H.yaw); c.rates.set(0, 0, 0); c.P.group.position.copy(c.pos); c.P.group.quaternion.copy(c.q); c.col.dead = false; this.updCol(c); }
    else c.yaw = H.yaw;
  },
  boatStep(c, dt, In) {
    const T = c.T; c.t += dt;
    let thr = 0, steer = 0;
    if (In) { thr = (In.thr || 0) - (In.brk || 0) * 0.5; steer = In.steer || 0; }
    const maxV = T.speed * (T.kind === 'speed' ? 1.9 : 1.4), acc = T.kind === 'speed' ? 4.5 : 2.2;
    const target = thr * maxV;
    c.speed += clamp(target - c.speed, -acc * dt * (thr ? 1 : 0.35), acc * dt);
    c.speed *= Math.exp(-dt * 0.06);
    const turn = steer * clamp(Math.abs(c.speed) / 4, 0, 1) * (T.kind === 'speed' ? 0.75 : 0.45) * Math.sign(c.speed || 1);
    c.yaw -= turn * dt;
    const nx = c.pos.x + Math.sin(c.yaw) * c.speed * dt, nz = c.pos.z + Math.cos(c.yaw) * c.speed * dt;
    // reste dans l'eau : arrêt au contact du quai ou de la plage
    const bowX = nx + Math.sin(c.yaw) * T.L * 0.45 * Math.sign(c.speed || 1), bowZ = nz + Math.cos(c.yaw) * T.L * 0.45 * Math.sign(c.speed || 1);
    if (World.terrainFlat(bowX, bowZ) > WATER - T.T * 0.6 - 0.2) { if (Math.abs(c.speed) > 3 && In) { Cam.shake && Cam.shake(1.5); UIHooks.toast('Choc contre le quai'); } c.speed *= -0.2; }
    else { c.pos.x = nx; c.pos.z = nz; }
    // autres bateaux
    for (const o of AirSea.boats) { const dx = c.pos.x - o.x, dz = c.pos.z - o.z, d = Math.hypot(dx, dz), r = (o.T.L + T.L) * 0.32; if (d < r && d > 0.1) { c.pos.x = o.x + dx / d * r; c.pos.z = o.z + dz / d * r; c.speed *= 0.5; } }
    const plane = T.kind === 'speed' || T.kind === 'yacht' ? clamp((Math.abs(c.speed) - 4) / 10, 0, 1) : 0;
    c.roll = lerp(c.roll, -turn * Math.abs(c.speed) * 0.05, damp(3, dt));
    const g = c.B.group;
    g.position.set(c.pos.x, WATER + Math.sin(c.t * 1.3) * 0.08 + plane * 0.35, c.pos.z);
    g.rotation.order = 'YXZ'; g.rotation.y = c.yaw; g.rotation.x = -plane * 0.06 + Math.sin(c.t * 1.1) * 0.015 * (1 - plane) - (In && thr > 0 && c.speed < 6 ? 0.03 : 0); g.rotation.z = c.roll + Math.sin(c.t * 0.9) * 0.02;
    c.vel.set(Math.sin(c.yaw) * c.speed, 0, Math.cos(c.yaw) * c.speed);
    // sillage et gerbes
    if (Math.abs(c.speed) > 1.2 && AirSea.wakes && Math.random() < dt * (4 + Math.abs(c.speed))) { const W = AirSea.wakes; W.list[W.i] = { x: c.pos.x - Math.sin(c.yaw) * T.L * 0.5, z: c.pos.z - Math.cos(c.yaw) * T.L * 0.5, t: 0, life: 5, s: T.B * 0.7, ry: c.yaw }; W.i = (W.i + 1) % 600; }
    if (plane > 0.3 && Math.random() < dt * 20) { const p = _pv1.set(c.pos.x + Math.sin(c.yaw) * T.L * 0.2, WATER + 0.3, c.pos.z + Math.cos(c.yaw) * T.L * 0.2); for (const s of [-1, 1]) Parts.emit(p, Math.cos(c.yaw) * s * 3, 2.5, -Math.sin(c.yaw) * s * 3, 0.9, 0.95, 1.0, 0.25, 0.5, 9.8, 0.4, 0.7); }
  },
  /* ---------------- caméra ---------------- */
  camera(cam, dt) {
    const c = this.cur; if (!c) return;
    const C = this._cam || (this._cam = { p: cam.position.clone(), t: new THREE.Vector3() });
    if (c.kind === 'plane') {
      const f = _pv1.set(0, 0, 1).applyQuaternion(c.q), up = _pv2.set(0, 1, 0).applyQuaternion(c.q), T = c.T;
      if (this.camMode === 2) {   // cockpit
        const p = _pv3.copy(c.pos).addScaledVector(up, T.gearH + T.D * 0.78).addScaledVector(f, T.L / 2 - T.nose * (T.L > 20 ? 0.7 : 1.15));
        cam.position.copy(p); cam.quaternion.copy(c.q); cam.rotateY(Math.PI); cam.rotateX(0.04);
        cam.fov = lerp(cam.fov, 70, damp(3, dt)); cam.updateProjectionMatrix(); return;
      }
      const dist = (this.camMode === 1 ? 2.4 : 1.25) * (T.L * 0.9 + 6), hgt = T.L * 0.22 + 2.5;
      const yawF = _pv4.set(f.x, 0, f.z).normalize();
      const want = _pv5.copy(c.pos).addScaledVector(yawF, -dist).add(_pv6.set(0, hgt + Math.max(0, -f.y) * dist * 0.4 + (c.onGround ? 0 : f.y * dist * 0.5), 0));
      want.y = Math.max(want.y, Math.max(World.heightAt(want.x, want.z), WATER) + 1.5);
      C.p.lerp(want, damp(c.onGround ? 5 : 3.2, dt)); cam.position.copy(C.p);
      C.t.lerp(_pv3.copy(c.pos).addScaledVector(up, T.gearH + T.D * 0.6).addScaledVector(f, T.L * 0.3), damp(8, dt));
      cam.up.set(0, 1, 0); cam.lookAt(C.t);
      cam.fov = lerp(cam.fov, 58 + Math.min(14, c.speed * 0.08), damp(2, dt)); cam.updateProjectionMatrix();
    } else {
      const T = c.T, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), dist = (this.camMode === 1 ? 2.2 : 1.1) * (T.L + 6), hgt = T.L * 0.35 + 2.2;
      const want = _pv5.set(c.pos.x - fx * dist, WATER + hgt, c.pos.z - fz * dist);
      C.p.lerp(want, damp(4, dt)); cam.position.copy(C.p); C.t.set(c.pos.x + fx * T.L * 0.4, WATER + 1.2, c.pos.z + fz * T.L * 0.4); cam.up.set(0, 1, 0); cam.lookAt(C.t);
      cam.fov = lerp(cam.fov, 60 + Math.min(12, Math.abs(c.speed) * 0.5), damp(2, dt)); cam.updateProjectionMatrix();
    }
  },
  /* tableau de bord (vitesse, altitude, variomètre, gaz, train, décrochage) */
  hud(G, el) {
    const c = this.cur; if (!c || !el) return;
    const kmh = Math.round(c.speed * 3.6);
    let txt;
    if (c.kind === 'plane') txt = `${kmh} km/h  ·  Alt. ${Math.max(0, Math.round(c.pos.y - WATER))} m  ·  Vz ${c.vs >= 0 ? '+' : ''}${(c.vs || 0).toFixed(1)} m/s  ·  Gaz ${Math.round(c.thr * 100)} %  ·  Train ${c.gear > 0.5 ? 'sorti' : 'rentré'}${c.stall ? '  ·  DÉCROCHAGE' : ''}`;
    else txt = `${Math.round(Math.abs(c.speed) * 1.944)} nœuds  ·  ${c.speed < -0.2 ? 'Marche arrière' : 'Gaz ' + Math.round(Math.max(0, Input.thr || 0) * 100) + ' %'}`;
    if (el.textContent !== txt) el.textContent = txt;
    el.classList.toggle('warn', !!c.stall);
  },
};
const _pv1 = new THREE.Vector3(), _pv2 = new THREE.Vector3(), _pv3 = new THREE.Vector3(), _pv4 = new THREE.Vector3(), _pv5 = new THREE.Vector3(), _pv6 = new THREE.Vector3(), _plq = new THREE.Quaternion(), _ple = new THREE.Euler();
