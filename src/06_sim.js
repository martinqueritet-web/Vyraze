/* =====================================================================
   Module 06 : physique, collisions, circulation, piétons, police
   ===================================================================== */
const Env = { wet: 0, night: 0, time: 0 };
const SURF = {
  asphalt: { mu: 1.12, rr: 0.014 }, sidewalk: { mu: 1.0, rr: 0.02 }, dirt: { mu: 0.72, rr: 0.05 },
  grass: { mu: 0.62, rr: 0.09 }, rock: { mu: 0.78, rr: 0.04 }, water: { mu: 0.25, rr: 0.8 },
};
const _g4 = [{}, {}, {}, {}], _gA = {};

/* ------------------------- véhicule (modèle bicyclette + pneus) ------------------------- */
class Vehicle {
  constructor(o = {}) {
    Object.assign(this, {
      mass: 1550, L: 2.70, a: 1.30, b: 1.40, track: 1.76, cgH: 0.45, wheelR: 0.36, maxSteer: 0.6, I: 2600,
      drag: 0.42, rr: 1, maxT: 720, idle: 950, redline: 8600, upRpm: 8100, downRpm: 3600,
      gears: [3.15, 2.32, 1.78, 1.40, 1.14, 0.95, 0.80], final: 3.55, rev: 3.1, maxRev: 11, brakeF: 21000, fd: 0.38,
      rad: 1.0, circles: [1.35, 0, -1.35], boost: 1,
      grip: 1.0, cornerF: 9.5, cornerR: 11.0, downforce: 0.0, abs: 0.88, tc: 0.7, esc: 0.8, steerRate: 2.6, thrRise: 2.6, brakeBias: 0.68,
    }, o);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.w = 0; this.vy = 0;
    this.delta = 0; this.gear = 1; this.rpm = this.idle; this.shiftT = 0; this.reverse = false; this.revTimer = 0;
    this.throttle = 0; this.brake = 0; this.steerIn = 0; this.hb = false; this.thrS = 0;
    this.onGround = true; this.vLong = 0; this.vLat = 0; this.speed = 0; this.slip = 0;
    this.pitch = 0; this.roll = 0; this.pitchV = 0; this.rollV = 0; this.bounce = 0; this.bounceV = 0;
    this.wheelRot = 0; this.axS = 0; this.ayS = 0; this.gPitch = 0; this.gRoll = 0; this.surf = 'asphalt'; this.landImpact = 0;
    this.health = 100; this.inWater = 0;
  }
  setPose(x, z, yaw) {
    this.pos.set(x, World.heightAt(x, z), z); this.yaw = yaw; this.vel.set(0, 0, 0); this.w = 0; this.vy = 0;
    this.gear = 1; this.reverse = false; this.pitch = this.roll = this.pitchV = this.rollV = 0;
  }
  torqueAt(r) { return this.maxT * (0.62 + 0.38 * Math.sin(Math.PI * clamp((r - this.idle) / (this.redline - this.idle), 0, 1))) * this.boost * (this.eng === undefined ? 1 : this.eng); }   // v24 : moteur abîmé (0 = en panne)
  /* pédales -> accélérateur/frein avec marche arrière automatique */
  control(thrPedal, brkPedal, steer, hb, dt, forceRev) {
    const vx = this.vLong;
    if (forceRev !== undefined && forceRev !== null) {
      if (forceRev && vx < 2) this.reverse = true;
      if (!forceRev && vx > -2) this.reverse = false;
    } else if (this.reverse) {
      if (thrPedal > 0.1 && vx > -1.2) this.reverse = false;
    } else {
      if (brkPedal > 0.1 && vx < 0.8 && thrPedal < 0.1) { this.revTimer += dt; if (this.revTimer > 0.35) this.reverse = true; } else this.revTimer = 0;
    }
    if (this.reverse && (forceRev === undefined || forceRev === null)) { this.throttle = brkPedal; this.brake = thrPedal; }
    else { this.throttle = thrPedal; this.brake = brkPedal; }
    this.steerIn = steer; this.hb = hb;
  }
  step(dt) {
    const m = this.mass, L = this.L, a = this.a, b = this.b;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), lx = fz, lz = -fx;
    let vx = this.vel.x * fx + this.vel.z * fz, vy = this.vel.x * lx + this.vel.z * lz;
    const speed = Math.hypot(this.vel.x, this.vel.z);
    // sondes de sol aux 4 roues
    const hw = this.track / 2, P = this.pos;
    World.ground(P.x + fx * a + lx * hw, P.z + fz * a + lz * hw, _g4[0]);
    World.ground(P.x + fx * a - lx * hw, P.z + fz * a - lz * hw, _g4[1]);
    World.ground(P.x - fx * b + lx * hw, P.z - fz * b + lz * hw, _g4[2]);
    World.ground(P.x - fx * b - lx * hw, P.z - fz * b - lz * hw, _g4[3]);
    const hF = (_g4[0].h + _g4[1].h) / 2, hR = (_g4[2].h + _g4[3].h) / 2;
    const hLe = (_g4[0].h + _g4[2].h) / 2, hRi = (_g4[1].h + _g4[3].h) / 2;
    const groundY = (hF + hR) / 2;
    const baseNow = (_g4[0].base + _g4[1].base + _g4[2].base + _g4[3].base) / 4;
    World.ground(P.x + this.vel.x * 0.06, P.z + this.vel.z * 0.06, _gA);
    const slopeRate = (_gA.base - baseNow) / 0.06;
    this.surf = _g4[2].surf;
    // vertical
    this.vy -= GRAV * dt; P.y += this.vy * dt;
    const prevGround = this.onGround;
    if (P.y <= groundY + 0.02) {
      if (!prevGround && this.vy < -3) { this.landImpact = -this.vy; this.bounceV -= Math.min(2, -this.vy * 0.12); }
      const jolt = groundY - P.y;
      if (jolt > 0.05) this.bounceV -= jolt * 6;
      P.y = groundY;
      this.vy = Math.max(this.vy, slopeRate);
    }
    this.onGround = P.y - groundY < 0.1;
    this.gPitch = Math.atan2(hF - hR, L); this.gRoll = Math.atan2(hLe - hRi, this.track);
    // eau
    const inW = groundY < WATER - 0.4 && P.y < WATER + 0.2;
    this.inWater = inW ? this.inWater + dt : 0;
    // adhérence par essieu (surface, pluie)
    const wetK = (s) => (s === 'asphalt' || s === 'sidewalk') ? lerp(1, 0.74, Env.wet) : (s === 'dirt' || s === 'grass') ? lerp(1, 0.8, Env.wet) : 1;
    const muOf = (g) => SURF[g.surf].mu * wetK(g.surf) * this.grip;
    let muF = (muOf(_g4[0]) + muOf(_g4[1])) / 2, muR = (muOf(_g4[2]) + muOf(_g4[3])) / 2;
    // v19 : pneus crevés — adhérence réduite sur l'essieu touché, résistance au roulement, la voiture tire du côté crevé
    const FL = this.flat, nFl = FL ? FL[0] + FL[1] + FL[2] + FL[3] : 0;
    if (nFl > 0) { muF *= 1 - 0.28 * (FL[0] + FL[1]); muR *= 1 - 0.3 * (FL[2] + FL[3]); }
    // direction : angle maximal limité par la vitesse (le volant n'emmène pas les pneus au-delà de leur adhérence)
    const muAvg = (muF + muR) / 2, vs = Math.max(speed, 1);
    const lim = Math.min(this.maxSteer, Math.atan(L * muAvg * GRAV * (this.brake > 0.3 ? 1.12 : 1.6) / (vs * vs)) + (this.brake > 0.3 ? 0.03 : 0.05));   // v23 : direction nettement plus vive en vitesse (v20 : 1.12/1.35 +0.03)
    const target = -this.steerIn * lim + (this.pull || 0) * Math.min(1, speed / 8);   // v24 : train avant faussé, la voiture tire
    const rate = this.steerRate * 2.3 * (Math.sign(target) !== Math.sign(this.delta) ? 1.4 : 1);   // roues qui tournent plus vite
    this.delta += clamp(target - this.delta, -rate * dt, rate * dt);
    // pédale d'accélérateur progressive
    this.thrS += clamp(this.throttle - this.thrS, -6 * dt, this.thrRise * dt);
    const rr = (SURF[_g4[0].surf].rr + SURF[_g4[3].surf].rr) / 2 * this.rr + nFl * 0.05;
    // moteur
    const gr = this.reverse ? -this.rev : this.gears[this.gear - 1];
    const wheelRpm = Math.abs(vx) / this.wheelR * 60 / (2 * Math.PI);
    let rpm = wheelRpm * Math.abs(gr) * this.final;
    const launch = (this.redline - this.idle) * 0.35;
    if (rpm < this.idle + this.throttle * launch) rpm = Math.max(rpm, this.idle + this.throttle * launch * clamp(1 - Math.abs(vx) / 7, 0, 1));
    rpm = Math.min(Math.max(rpm, this.idle), this.redline + 150);
    this.rpm = lerp(this.rpm, rpm, damp(16, dt));
    let tq = this.torqueAt(this.rpm) * this.thrS * (this.rpm >= this.redline ? 0.15 : 1) * (this.shiftT > 0 ? 0.35 : 1);
    if (inW) tq *= 0.2;
    let Fdrive = tq * gr * this.final * 0.9 / this.wheelR;
    if (this.reverse && vx < -this.maxRev) Fdrive = 0;
    if (!this.reverse && this.shiftT <= 0) {
      if (this.rpm > this.upRpm && this.gear < this.gears.length && this.thrS > 0.15) { this.gear++; this.shiftT = 0.22; }
      else if (this.rpm < this.downRpm && this.gear > 1) { this.gear--; this.shiftT = 0.12; }
    }
    if (!this.reverse && Math.abs(vx) < 2 && this.gear > 1) this.gear = 1;
    this.shiftT -= dt;
    let Fx = 0, Fy = 0, Mz = 0;
    this.slip = 0;
    if (this.onGround) {
      const down = this.downforce * speed * speed;
      const FzF = Math.max(0.2 * m * GRAV, m * GRAV * b / L - m * this.axS * this.cgH / L + down * 0.45);
      const FzR = Math.max(0.2 * m * GRAV, m * GRAV * a / L + m * this.axS * this.cgH / L + down * 0.55);
      const sgn = vx >= 0 ? 1 : -1;
      const vxa = Math.max(Math.abs(vx), 1.5);
      const aF = Math.atan2(vy + a * this.w, vxa) - this.delta * sgn;
      const aR = Math.atan2(vy - b * this.w, vxa);
      // pneu : courbe de Pacejka (pic vers 7-8°, plateau large au-delà : la voiture décroche progressivement)
      const pac = (al, B) => { const x = B * al; return Math.sin(1.32 * Math.atan(x - 0.35 * (x - Math.atan(x)))); };
      const lowK = clamp(speed / 2.5, 0, 1);
      const hbLat = this.hb ? 0.38 : 1;
      let FyF = -muF * FzF * pac(aF, this.cornerF) * lowK, FyR = -muR * FzR * hbLat * pac(aR, this.cornerR) * lowK;
      // freinage avec ABS (jamais de blocage : il reste toujours de l'adhérence latérale) et répartition 65/35
      let Fb = this.brake * this.brakeF; Fb = Math.min(Fb, m * Math.abs(vx) / dt * 0.9);
      const absF = Math.min(0.97, this.abs + 0.08) * muF * FzF, absR = this.abs * 0.82 * muR * FzR;
      let FbF = Math.min(Fb * this.brakeBias, absF), FbR = Math.min(Fb * (1 - this.brakeBias), absR);
      let hbF = 0;
      if (this.hb) { hbF = -sgn * Math.min(0.75 * muR * FzR, m * Math.abs(vx) / dt * 0.5); FbR = 0; }
      // antipatinage : la force motrice ne dépasse pas ce que les pneus peuvent transmettre
      let FdF = Fdrive * this.fd, FdR = Fdrive * (1 - this.fd);
      if (this.tc > 0 && !this.hb) {
        const capF = Math.sqrt(Math.max(0, (muF * FzF) ** 2 - FyF * FyF)) * (1.05 - 0.15 * this.tc), capR = Math.sqrt(Math.max(0, (muR * FzR) ** 2 - FyR * FyR)) * (1.05 - 0.15 * this.tc);
        FdF = clamp(FdF, -capF, capF); FdR = clamp(FdR, -capR, capR);
      }
      let FxF = FdF - sgn * FbF, FxR = FdR - sgn * FbR + hbF;
      // ellipse de frottement : l'adhérence latérale reste prioritaire sur le longitudinal
      const mF = muF * FzF, mR = muR * FzR * (this.hb ? 0.8 : 1);
      const clipAxle = (Fx0, Fy0, mx) => {
        const fy = clamp(Fy0, -mx, mx), rem = Math.sqrt(Math.max(0, mx * mx - fy * fy));
        const lat = Math.abs(Fy0) > mx ? Math.abs(Fy0) / mx - 1 : 0, lon = Math.abs(Fx0) > rem ? Math.abs(Fx0) / Math.max(rem, 1) - 1 : 0;
        return [clamp(Fx0, -Math.max(rem, mx * 0.35), Math.max(rem, mx * 0.35)), fy * (Math.abs(Fx0) > rem && rem < mx * 0.35 ? 0.85 : 1), lat + lon];
      };
      let sF, sR;
      [FxF, FyF, sF] = clipAxle(FxF, FyF, mF); [FxR, FyR, sR] = clipAxle(FxR, FyR, mR);
      this.slip = Math.max(sF, sR * 1.2, (Math.abs(aR) - 0.14) * 3 * (speed > 6 ? 1 : 0), this.hb && speed > 5 ? 0.6 : 0, Math.abs(Fdrive) > 0 && this.thrS > 0.8 && speed < 8 && this.tc < 0.5 ? 0.4 : 0);
      const cd = Math.cos(this.delta), sd = Math.sin(this.delta);
      Fx = FxF * cd - FyF * sd + FxR;
      Fy = FxF * sd + FyF * cd + FyR;
      Mz = a * (FxF * sd + FyF * cd) - b * FyR;
      // contrôle de stabilité : corrige l'écart entre lacet réel et lacet voulu au-delà d'un petit seuil
      if (this.esc > 0 && !this.hb && speed > 5) {
        const rWant = clamp(vx * Math.tan(this.delta) / L, -muAvg * GRAV / vs, muAvg * GRAV / vs);
        const err = this.w - rWant, betaS = Math.abs(Math.atan2(vy, vxa));
        const thr = (this.brake > 0.3 ? 0.025 : 0.05) + 0.04 * (1 - this.esc);
        if (Math.abs(err) > thr && (betaS > 0.05 || Math.abs(err) > 0.25)) {
          const k = this.esc * 0.9;
          Mz -= clamp((err - Math.sign(err) * thr) * this.I * 6 * k, -this.I * 6, this.I * 6);
          // freinage sélectif équivalent : on coupe un peu les gaz pendant l'intervention
          Fx -= Math.sign(vx) * Math.min(Math.abs(err) * m * 2.5 * k, m * 3);
        }
      }
      Fx -= rr * m * GRAV * clamp(vx, -1, 1);
      if (nFl > 0) Mz += ((FL[0] + FL[2]) - (FL[1] + FL[3])) * m * 0.55 * clamp(vx / 12, -1, 1);   // le côté crevé freine : la voiture tourne de ce côté
      Fx -= m * GRAV * Math.sin(this.gPitch);
    }
    Fx -= this.drag * vx * speed; Fy -= this.drag * 2 * vy * speed;
    if (inW) { Fx -= vx * m * 1.5; Fy -= vy * m * 1.5; }
    this.vel.x += (fx * Fx + lx * Fy) / m * dt; this.vel.z += (fz * Fx + lz * Fy) / m * dt;
    this.w += Mz / this.I * dt;
    if (!this.onGround) this.w *= 1 - 0.3 * dt;
    // basse vitesse : modèle cinématique + arrêt franc
    vx = this.vel.x * fx + this.vel.z * fz; vy = this.vel.x * lx + this.vel.z * lz;
    const sp2 = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround && sp2 < 4) {
      const k = clamp(1 - sp2 / 4, 0, 1);
      const rk = vx * Math.tan(this.delta) / L;
      this.w = lerp(this.w, rk, k * damp(10, dt));
      const kill = vy * k * damp(6, dt);
      this.vel.x -= lx * kill; this.vel.z -= lz * kill;
      if (sp2 < 0.25 && this.throttle < 0.05) { this.vel.set(0, 0, 0); this.w = 0; }
    }
    this.yaw += this.w * dt;
    P.x += this.vel.x * dt; P.z += this.vel.z * dt;
    // re-plaquage après déplacement horizontal (pas de roues dans le sol à haute vitesse en côte)
    if (this.onGround || P.y < groundY + 0.3) {
      World.ground(P.x, P.z, _gA);
      if (P.y < _gA.h - 0.01) { const rise = _gA.h - P.y; P.y = _gA.h; if (rise < 0.6) this.vy = Math.max(this.vy, Math.min(slopeRate, 25)); }
    }
    this.vLong = this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw);
    this.vLat = this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw);
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    this.axS = lerp(this.axS, this.onGround ? Fx / m : 0, damp(8, dt));
    this.ayS = lerp(this.ayS, this.onGround ? Fy / m : 0, damp(8, dt));
    this.wheelRot += this.vLong / this.wheelR * dt;
    // suspension visuelle
    const pT = (this.onGround ? this.gPitch + this.axS * 0.0045 : this.pitch * 0.98 - 0.002) + (nFl ? -(FL[0] + FL[1] - FL[2] - FL[3]) * 0.03 : 0);
    const rT = (this.onGround ? this.gRoll - this.ayS * 0.0065 : this.roll) - (nFl ? (FL[0] + FL[2] - FL[1] - FL[3]) * 0.045 : 0);
    this.pitchV += ((pT - this.pitch) * 90 - this.pitchV * 13) * dt; this.pitch += this.pitchV * dt;
    this.rollV += ((rT - this.roll) * 90 - this.rollV * 13) * dt; this.roll += this.rollV * dt;
    const bumps = (this.onGround && this.surf !== 'asphalt' ? vnoise(P.x * 0.9, P.z * 0.9, 5) * 0.012 * Math.min(1, speed / 10) : 0) - nFl * 0.018 + (nFl && speed > 3 ? Math.sin(this.wheelRot * 2) * 0.006 : 0);
    this.bounceV += ((bumps - this.bounce) * 140 - this.bounceV * 14) * dt; this.bounce += this.bounceV * dt;
  }
}

/* ------------------------- collisions ------------------------- */
const _cq = [];
function collideStatic(body, onHit) {
  const f = fwdOf(body.yaw), fx = f.x, fz = f.z;
  for (const o of body.circles) {
    const cx = body.pos.x + fx * o, cz = body.pos.z + fz * o, R = body.rad;
    Collide.query(cx, cz, R + 0.5, _cq);
    for (const c of _cq) {
      if (c.dead || c.y1 < body.pos.y + 0.25 || c.y0 > body.pos.y + 1.3) continue;
      const px = clamp(cx, c.minX, c.maxX), pz = clamp(cz, c.minZ, c.maxZ);
      const dx = cx - px, dz = cz - pz, d2 = dx * dx + dz * dz;
      if (d2 >= R * R) continue;
      let nx, nz, depth;
      if (d2 < 1e-8) {
        const l = cx - c.minX, r = c.maxX - cx, bb = cz - c.minZ, t = c.maxZ - cz, mn = Math.min(l, r, bb, t);
        if (mn === l) { nx = -1; nz = 0; depth = l + R; } else if (mn === r) { nx = 1; nz = 0; depth = r + R; }
        else if (mn === bb) { nx = 0; nz = -1; depth = bb + R; } else { nx = 0; nz = 1; depth = t + R; }
      } else { const d = Math.sqrt(d2); nx = dx / d; nz = dz / d; depth = R - d; }
      const rpx = px - body.pos.x, rpz = pz - body.pos.z;
      const vpx = body.vel.x + body.w * rpz, vpz = body.vel.z - body.w * rpx;
      const vn = vpx * nx + vpz * nz;
      if (vn < -CRASH.vMin || (vn < 0.5 && Math.abs(vpx * nz - vpz * nx) > 5)) {   // v24 : dégâts localisés (objets renversés : choc amorti ; voiture garée : compté entre les deux voitures)
        const im = -vn, t = c.type; let k = 1;
        if (onHit) { if (t === 'parked' && im > 0.6) k = 0; else if (t === 'bin' && im > 1.2) k = 0; else if ((t === 'hydrant' || t === 'meter') && im > 2.5) k = 0.45; else if (t === 'lamp' && im > 3.5) k = 0.55; }
        if (k) crashReport(body, px, pz, nx, nz, im * k, Math.abs(vpx * nz - vpz * nx));
      }
      if ((c.type === 'lamp' || c.type === 'parked' || c.type === 'hydrant' || c.type === 'bin' || c.type === 'meter') && onHit && onHit(c, -vn, body, nx, nz, false)) continue;
      body.pos.x += nx * depth; body.pos.z += nz * depth;
      if (vn < 0) {
        const k = rpz * nx - rpx * nz, e = 0.15;
        const j = -(1 + e) * vn / (1 / body.mass + k * k / body.I);
        body.vel.x += nx * j / body.mass; body.vel.z += nz * j / body.mass; body.w += k * j / body.I;
        const tx = -nz, tz = nx, vt = vpx * tx + vpz * tz, kt = rpz * tx - rpx * tz;
        const jt = clamp(-vt / (1 / body.mass + kt * kt / body.I), -0.3 * j, 0.3 * j);
        body.vel.x += tx * jt / body.mass; body.vel.z += tz * jt / body.mass; body.w += kt * jt / body.I;
        if (onHit && -vn > 1.5) onHit(c, -vn, body, nx, nz, true);
      }
    }
  }
  Scenic.collide(body);   // v28 : glissières et murs de la route de montagne
}
function collideBodies(A, B, onHit) {
  const dx0 = A.pos.x - B.pos.x, dz0 = A.pos.z - B.pos.z;
  const reach = (A.reach || 3) + (B.reach || 3);
  if (dx0 * dx0 + dz0 * dz0 > reach * reach || Math.abs(A.pos.y - B.pos.y) > 2.2) return;
  const fa = { x: Math.sin(A.yaw), z: Math.cos(A.yaw) }, fb = { x: Math.sin(B.yaw), z: Math.cos(B.yaw) };
  for (const oa of A.circles) for (const ob of B.circles) {
    const ax = A.pos.x + fa.x * oa, az = A.pos.z + fa.z * oa, bxp = B.pos.x + fb.x * ob, bzp = B.pos.z + fb.z * ob;
    let dx = ax - bxp, dz = az - bzp; const d = Math.hypot(dx, dz), R = A.rad + B.rad;
    if (d >= R || d < 1e-4) continue;
    if (B.makeDynamic && B.mode !== 'dyn') B.makeDynamic();
    if (A.makeDynamic && A.mode !== 'dyn') A.makeDynamic();
    const nx = dx / d, nz = dz / d, depth = R - d;
    const iA = 1 / A.mass, iB = 1 / B.mass, tot = iA + iB;
    A.pos.x += nx * depth * iA / tot; A.pos.z += nz * depth * iA / tot;
    B.pos.x -= nx * depth * iB / tot; B.pos.z -= nz * depth * iB / tot;
    const cpx = bxp + nx * B.rad, cpz = bzp + nz * B.rad;
    const rAx = cpx - A.pos.x, rAz = cpz - A.pos.z, rBx = cpx - B.pos.x, rBz = cpz - B.pos.z;
    const vAx = A.vel.x + A.w * rAz, vAz = A.vel.z - A.w * rAx, vBx = B.vel.x + B.w * rBz, vBz = B.vel.z - B.w * rBx;
    const vn = (vAx - vBx) * nx + (vAz - vBz) * nz;
    if (vn < -CRASH.vMin || vn < 0.5) { const vt = Math.abs((vAx - vBx) * nz - (vAz - vBz) * nx); if (vn < -CRASH.vMin || vt > 5) { crashReport(A, cpx, cpz, nx, nz, -vn, vt); crashReport(B, cpx, cpz, -nx, -nz, -vn, vt); } }   // v24 : dégâts localisés (les deux voitures)
    if (vn >= 0) continue;
    const kA = rAz * nx - rAx * nz, kB = rBz * nx - rBx * nz;
    const j = -(1.2) * vn / (iA + iB + kA * kA / A.I + kB * kB / B.I);
    A.vel.x += nx * j * iA; A.vel.z += nz * j * iA; A.w += kA * j / A.I;
    B.vel.x -= nx * j * iB; B.vel.z -= nz * j * iB; B.w -= kB * j / B.I;
    if (onHit) onHit(A, B, -vn);
  }
}

/* ------------------------- voies ------------------------- */
function lanePos(axis, line, dir, off, s, out) {
  if (axis === 0) { out.x = line * B - dir * off; out.z = s; } else { out.x = s; out.z = line * B + dir * off; }
  return out;
}
function laneYaw(axis, dir) { return axis === 0 ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2); }
function lightPhase(axis, t) { const c = mod(t, 24), a = axis === 0 ? c : mod(c - 12, 24); return a < 9.5 ? 'G' : a < 12 ? 'Y' : 'R'; }

/* ------------------------- voiture du trafic ------------------------- */
/* v44 : profils de conducteurs (w : part du trafic) */
const DRV_PROFILES = [
  { id: 'prudent', w: 0.3, sf: [0.84, 0.94], T: 1.75, a: 1.6, b: 2.6, s0: 3.0, react: [0.7, 1.3], lc: 0.25, honk: 0.12, keepR: 0.8 },
  { id: 'normal', w: 0.45, sf: [0.94, 1.04], T: 1.3, a: 2.1, b: 3.2, s0: 2.4, react: [0.45, 0.9], lc: 0.55, honk: 0.35, keepR: 0.5 },
  { id: 'presse', w: 0.18, sf: [1.06, 1.18], T: 0.95, a: 2.8, b: 4.0, s0: 1.8, react: [0.25, 0.5], lc: 1.0, honk: 0.8, keepR: 0.15 },
  { id: 'distrait', w: 0.07, sf: [0.88, 0.98], T: 1.5, a: 1.8, b: 3.0, s0: 2.6, react: [1.6, 3.0], lc: 0.2, honk: 0.1, keepR: 0.4, wander: 1 },
];
class TrafficCar {
  constructor(type, color, mmIn) {
    this.type = type; this.color = color;
    const d = carDims(type);
    this.L = d.L; this.W = d.W; this.mass = d.mass; this.I = d.I;
    this.rad = d.W / 2;
    this.circles = type === 'bus' ? [4.5, 1.5, -1.5, -4.5] : [d.L / 2 - 1.0, 0, -(d.L / 2 - 1.0)];
    this.reach = d.L / 2 + 0.5;
    const mm = mmIn || (typeof Traffic !== 'undefined' && Traffic.reuseMesh(type, color)) || makeCarMesh(type, color); this.mesh = mm.group; this.lr = mm.lr; this.mm = mm; this.spin = 0;
    this.wR = d.wR || 0.33;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.w = 0;
    this.mode = 'lane'; this.v = 0; this.latCur = 0; this.stopT = 0; this.crashT = 0; this.kind = 'traffic';
    this.braking = false; this.tid = TrafficCar.n = (TrafficCar.n || 0) + 1;
    // v44 : caractère du conducteur (prudent, normal, pressé, distrait) : vitesse, distance de sécurité, accélérations, réflexes
    { const R = Math.random(); let a = 0, P = DRV_PROFILES[0]; for (const q of DRV_PROFILES) { a += q.w; if (R < a) { P = q; break; } }
      this.drv = Object.assign({}, P, { react: P.react[0] + Math.random() * (P.react[1] - P.react[0]) }); this.speedF = P.sf[0] + Math.random() * (P.sf[1] - P.sf[0]); }
    this.acc = 0; this.blink = 0; this.lcT = Math.random() * 2; this.honkT = 0;
    this.p0 = new THREE.Vector3(); this.p1 = new THREE.Vector3(); this.p2 = new THREE.Vector3();
  }
  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  makeDynamic() {
    if (this.mode === 'dyn') return;
    this.mode = 'dyn'; this.crashT = 0;
    this.vel.set(Math.sin(this.yaw) * this.v, 0, Math.cos(this.yaw) * this.v);
  }
}

const _cvP = { x: 0, z: 0, e: 0, tx: 0, tz: 1, k: 0 }, _cvN = [];   // v40
const Traffic = {
  cars: [], target: 40, spawnR: 330, scene: null, t: 0, spawnT: 0, _p: { x: 0, z: 0 },
  init(scene) { this.scene = scene; },
  add(car) { this.cars.push(car); this.scene.add(car.mesh); return car; },
  remove(car) {
    if (typeof Riders !== 'undefined') Riders.drop(car);
    this.scene.remove(car.mesh); const i = this.cars.indexOf(car); if (i >= 0) this.cars.splice(i, 1);
    if (!car._keepMesh && !car.pveh && car.mesh && car.mesh.userData.dmg && typeof CarDmg !== 'undefined') CarDmg.reset(car.mesh);   // v24 : géométrie abîmée libérée
    // maillage recyclé pour la prochaine voiture du même modèle (pas de nouveau matériau à chaque apparition)
    const mm = car.mm;
    if (mm && mm.u && mm.type && !car.keep && !car.pveh && CAR_TYPES[mm.type]) { const L = this.free[mm.type] || (this.free[mm.type] = []); if (L.length < 10) { mm.group.visible = true; L.push(mm); } }
  },
  free: {},
  reuseMesh(type, color) {
    const L = this.free[type]; if (!L || !L.length) return null;
    const mm = L.pop(); if (typeof CarDmg !== 'undefined') CarDmg.reset(mm.group); mm.u.uPaint.value.setHex(color); mm.u.uAmb.value = 0; mm.u.uBrake.value = 0; mm.group.position.set(0, 0, 0); mm.group.rotation.set(0, 0, 0); mm.mesh.position.set(0, 0, 0); mm.mesh.rotation.set(0, 0, 0);
    return mm;
  },
  placeLane(c, axis, line, dir, lane, s) {
    c.axis = axis; c.line = line; c.dir = dir; c.lane = lane; c.s = s; c.plan = null; c.mode = 'lane';
    const d = axis === 0 ? World.urb(line * B, s) : World.urb(s, line * B);
    c.info = World.roadInfo(line, d);
    c.lane = Math.min(lane, c.info.offs.length - 1);
    c.latCur = c.info.offs[c.lane];
    lanePos(axis, line, dir, c.latCur, s, this._p);
    c.pos.set(this._p.x, World.heightAt(this._p.x, this._p.z), this._p.z);
    c.yaw = laneYaw(axis, dir);
  },
  /* trouve un point de voie près de (x,z) */
  snapRoad(x, z, R) {
    const nat = World.urb(x, z) > S_EDGE;
    const st = nat ? 8 : 1;
    const i = Math.round(x / B / st) * st, j = Math.round(z / B / st) * st;
    const useX = Math.abs(x - i * B) < Math.abs(z - j * B);
    if (useX) { if (!World.segExists(i, Math.floor(z / B), 0)) return null; return { axis: 0, line: i, s: z }; }
    if (!World.segExists(j, Math.floor(x / B), 1)) return null;
    return { axis: 1, line: j, s: x };
  },
  /* apparition sur une voie, dans un anneau autour du joueur (hors du champ de vision quand c'est près) ;
     prefill : remplissage au démarrage, plus près et partout */
  /* v45 : densité réaliste. Poids par quartier (centre chargé, périphérie calme) et par heure (pointes du matin
     et du soir, nuit presque vide). La cible suit le quartier où l'on se trouve (moyenne sur 300 m). */
  zoneW(z) { return { downtown: 1, seafront: 0.8, c2center: 0.85, city: 0.7, c2town: 0.5, industrial: 0.38, suburb: 0.28, c2resi: 0.26, rich: 0.2, nature: 0.14 }[z] || 0.5; },
  hourW(h) {
    if (h < 5) return 0.28; if (h < 7) return lerp(0.28, 1.0, (h - 5) / 2); if (h < 9.5) return 1.05; if (h < 16.5) return 0.85;
    if (h < 19) return 1.05; if (h < 22) return lerp(1.05, 0.5, (h - 19) / 3); return lerp(0.5, 0.28, (h - 22) / 2);
  },
  areaW(px, pz) {
    if (this._aw && Math.abs(this._aw.x - px) < 40 && Math.abs(this._aw.z - pz) < 40) return this._aw.w;
    let w = 0; const P = [[0, 0], [150, 0], [-150, 0], [0, 150], [0, -150]];
    for (const [ox, oz] of P) w += this.zoneW(World.zoneOf(px + ox, pz + oz));
    this._aw = { x: px, z: pz, w: w / P.length }; return this._aw.w;
  },
  goalAt(px, pz) {
    if (!this.target) return 0;
    const hour = typeof Game !== 'undefined' && Game.tod !== undefined ? Game.tod : 12;
    return Math.max(8, Math.round(this.target * 0.82 * this.areaW(px, pz) * this.hourW(hour)));
  },
  trySpawn(px, pz, camFwd, R, prefill) {
    const R1 = this.spawnR, R0 = prefill ? 25 : 90;
    for (let t = 0; t < 8; t++) {
      let ang = R() * Math.PI * 2, dist = R0 + R() * (R1 - R0);   // plus dense près du joueur
      // une partie des voitures apparaît loin devant, dans la direction du regard : les rues que l'on voit restent animées
      if (!prefill && camFwd && R() < 0.35) { ang = Math.atan2(camFwd.x, camFwd.z) + (R() - 0.5) * 0.7; dist = 215 + R() * (R1 - 150); }
      const x = px + Math.sin(ang) * dist, z = pz + Math.cos(ang) * dist;
      if (Scenic.ready) { const L = Scenic.near(x, z, 60, _cvN); if (L.length) { const q = L[0], Rd = q.road;   // v40 : apparition sur une route courbe
          if (q.ls < Rd.trim0 + 25 || q.ls > Rd.len - Rd.trim1 - 25) continue;
          const cd = R() < 0.5 ? 1 : -1; Scenic.pointAt(q.r, q.ls, cd * Rd.offs[0], _cvP);
          if (Math.hypot(_cvP.x - px, _cvP.z - pz) < (prefill ? 20 : 85)) continue;
          if (camFwd && Math.hypot(_cvP.x - px, _cvP.z - pz) < 220 && ((_cvP.x - px) * camFwd.x + (_cvP.z - pz) * camFwd.z) > 0.1 * Math.hypot(_cvP.x - px, _cvP.z - pz)) continue;
          let clash = false; for (const o of this.cars) if (Math.abs(o.pos.x - _cvP.x) < 14 && Math.abs(o.pos.z - _cvP.z) < 14) { clash = true; break; } if (clash) continue;
          const type = Rd.city ? pickCarType(R, 'ville') : pickCarType(R, 'campagne'), c = new TrafficCar(type, pickPaint(R, type));
          const e = { r: q.r, end: cd > 0 ? 0 : 1 }; this.placeCurve(c, e, cd > 0 ? q.ls : Rd.len - q.ls); c.latCur = Rd.offs[0];
          Scenic.pointAt(q.r, c.cs, cd * c.latCur, _cvP); c.pos.set(_cvP.x, World.heightAt(_cvP.x, _cvP.z), _cvP.z); c.yaw = Math.atan2(_cvP.tx * cd, _cvP.tz * cd);
          c.v = Rd.speed * 0.6; this.add(c); return c; } }
      if (R() > this.zoneW(World.zoneOf(x, z))) continue;   // v45 : plus de voitures au centre-ville qu'en périphérie
      const sn = this.snapRoad(x, z); if (!sn) continue;
      const sx = sn.axis === 0 ? sn.line * B : sn.s, sz = sn.axis === 0 ? sn.s : sn.line * B;
      if (Math.hypot(sx - px, sz - pz) < (prefill ? 20 : 85)) continue;
      // éloigné des intersections
      const k = Math.round(sn.s / B);
      if (Math.abs(sn.s - k * B) < 22) continue;
      if (camFwd && dist < 220 && Math.sin(ang) * camFwd.x + Math.cos(ang) * camFwd.z > 0.1) continue;   // pas d'apparition sous les yeux
      const d = World.urb(x, z);
      const info = World.roadInfo(sn.line, d);
      // les grands axes (avenues, voies rapides) sont plus chargés que les petites rues
      if ((info.id === 'street' || info.id === 'subst' || info.id === 'dirt') && R() < 0.6) continue;
      let type;
      const r = R();
      if (info.id === 'avenue' && r < 0.08) type = 'bus';
      else if (d < CITY_R && r < 0.18) type = 'taxi';
      else if (d < S_EDGE && r < 0.21) type = 'police';
      else {
        const zn = World.zoneOf(x, z);
        type = pickCarType(R, { downtown: 'centre', city: 'ville', industrial: 'indus', suburb: 'banlieue', rich: 'villas', nature: 'campagne' }[zn] || 'ville');
      }
      const dir = R() < 0.5 ? 1 : -1, lane = Math.floor(R() * info.offs.length);
      lanePos(sn.axis, sn.line, dir, info.offs[lane], sn.s, this._p);
      let clash = false;
      for (const o of this.cars) if (Math.abs(o.pos.x - this._p.x) < 11 && Math.abs(o.pos.z - this._p.z) < 11) { clash = true; break; }
      if (clash) continue;
      const c = new TrafficCar(type, type === 'police' ? 0x1b2a4a : type === 'bus' ? pick(R, [0x2d6cb5, 0xd8d8d2, 0xc83a2c, 0x2f8a4a]) : pickPaint(R, type));
      if (type === 'police') c.kind = 'patrol';
      this.placeLane(c, sn.axis, sn.line, dir, lane, sn.s);
      c.v = info.speed * 0.6;
      this.add(c);
      return c;
    }
    return null;
  },
  fromParked(col) {
    col.dead = true;
    if (col.mesh && col.mesh.parent) col.mesh.parent.remove(col.mesh);
    if (col.rec) { col.rec.dead = true; CarPool.dirty = true; }
    const c = new TrafficCar(col.carType, col.color);
    c.pos.set(col.x, World.heightAt(col.x, col.z), col.z); c.yaw = col.yaw; c.mode = 'dyn'; c.parked = true;
    this.add(c);
    return c;
  },
  plan(c, k) {
    const opts = [];
    const beyond = c.dir > 0 ? k : k - 1;
    if (World.segExists(c.line, beyond, c.axis)) opts.push({ type: 'straight', w: 3 });
    const nInfo = World.roadInfo(k, c.axis === 0 ? World.urb(c.line * B, k * B) : World.urb(k * B, c.line * B));
    for (const nd of [1, -1]) {
      const seg = nd > 0 ? c.line : c.line - 1;
      if (!World.segExists(k, seg, 1 - c.axis)) continue;
      const right = c.axis === 0 ? nd === -c.dir : nd === c.dir;
      if (c.type === 'bus' && !right) continue;
      opts.push({ type: right ? 'right' : 'left', nd, w: right ? 1.3 : 1.0, lane: right ? nInfo.offs.length - 1 : 0 });
    }
    // v40 : routes courbes qui partent de ce carrefour (dans l'axe : tout droit ; sinon virage)
    { const Ii = c.axis === 0 ? c.line : k, Ij = c.axis === 0 ? k : c.line;
      for (const e of CurveNet.endsAt(Ii, Ij)) {
        if (!Scenic.ready) break;
        if (e.ax === c.axis) { if (e.dir === c.dir) opts.push({ type: 'cstraight', e, w: 3 }); continue; }
        const nd = e.dir, right = c.axis === 0 ? nd === -c.dir : nd === c.dir;
        if (c.type === 'bus' && !right) continue;
        opts.push({ type: right ? 'right' : 'left', nd, e, w: right ? 1.3 : 1.0, lane: 0 });
      } }
    if (!opts.length) return { k, type: 'uturn' };
    let tot = 0; for (const o of opts) tot += o.w;
    let r = Math.random() * tot;
    for (const o of opts) { r -= o.w; if (r <= 0) { o.k = k; return o; } }
    opts[0].k = k; return opts[0];
  },
  update(dt, ctx) {
    this.t += dt;
    const { px, pz, bodies, camFwd, R } = ctx;
    // apparition / disparition
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      const dd = Math.hypot(c.pos.x - px, c.pos.z - pz);
      if (c.keep ? (dd > 1500 || c.dead) : (dd > this.spawnR + 110 || (c.mode === 'dyn' && c.crashT > 40 && dd > 120) || (c.stopT > 40 && dd > 150) || c.dead)) this.remove(c);
    }
    const target = this.goal = this.goalAt(px, pz);
    // trop de voitures (on a changé de quartier, ou la nuit tombe) : on retire peu à peu celles qu'on ne voit pas
    if (this.cars.length > target * 1.12) { this.trimT = (this.trimT || 0) - dt; if (this.trimT <= 0) { this.trimT = 0.25;
      for (const c of this.cars) { if (c.keep || c.pveh || c.mode === 'dyn') continue; const dx = c.pos.x - px, dz = c.pos.z - pz, d = Math.hypot(dx, dz);
        if (d > 160 && (!camFwd || (dx * camFwd.x + dz * camFwd.z) < 0.2 * d)) { this.remove(c); break; } } } }
    // v45 : voiture coincée depuis longtemps hors de la vue (bouchon sans issue) : elle « tourne ailleurs »
    this.stuckT = (this.stuckT || 0) - dt;
    if (this.stuckT <= 0) { this.stuckT = 1;
      for (const c of this.cars) { if (c.keep || c.pveh || c.atRed || c.stopT < 35) continue; const dx = c.pos.x - px, dz = c.pos.z - pz, d = Math.hypot(dx, dz);
        if (d > 70 && (!camFwd || (dx * camFwd.x + dz * camFwd.z) < 0.3 * d)) c.dead = true; } }
    this.spawnT -= dt;
    if (this.cars.length < target && this.spawnT <= 0) { this.trySpawn(px, pz, camFwd, R); this.spawnT = 0.04; }
    // grille de voisinage (cases de 48 m) : chaque voiture ne regarde que les véhicules et piétons proches
    const G = this._grid || (this._grid = new Map()); if (G.size > 1500) G.clear(); for (const L of G.values()) L.length = 0;
    const key = (x, z) => (Math.floor(x / 48) + 4096) * 8192 + Math.floor(z / 48) + 4096;
    for (const o of bodies) { const k = key(o.pos.x, o.pos.z); let L = G.get(k); if (!L) G.set(k, L = []); L.push(o); }
    const near = this._near || (this._near = []);
    this.frame = (this.frame || 0) + 1;
    for (let ci = 0; ci < this.cars.length; ci++) {
      const c = this.cars[ci];
      // voitures lointaines : mises à jour une image sur deux (pas de temps double), invisible à l'œil
      const far = (c.pos.x - px) ** 2 + (c.pos.z - pz) ** 2 > 190 * 190 && c.mode !== 'dyn';
      if (far && ((ci + this.frame) & 1)) { c._skip = (c._skip || 0) + dt; }
      else {
        const sdt = dt + (c._skip || 0); c._skip = 0;
        this.react(c, sdt);
        if (c.mode === 'dyn') this.updateDyn(c, sdt);
        else if (c.mode === 'curve') { near.length = 0; const gx = Math.floor(c.pos.x / 48), gz = Math.floor(c.pos.z / 48);
          for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = G.get((gx + a + 4096) * 8192 + gz + b + 4096); if (L) for (const o of L) near.push(o); }
          this.updateCurve(c, sdt, near); }
        else {
          near.length = 0; const gx = Math.floor(c.pos.x / 48), gz = Math.floor(c.pos.z / 48);
          for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = G.get((gx + a + 4096) * 8192 + gz + b + 4096); if (L) for (const o of L) near.push(o); }
          this.updateLane(c, sdt, near);
        }
      }
      c.mesh.position.copy(c.pos);
      c.mesh.rotation.set(0, c.yaw, 0);
      const fw = c.mode === 'dyn' ? Math.sin(c.yaw) * c.vel.x + Math.cos(c.yaw) * c.vel.z : c.v;
      if (!c.mesh.visible) continue;   // dessinée en instance (loin) : pas de mise à jour du maillage individuel
      if (c.mm && c.mm.u) {
        const u = c.mm.u; c.spin += fw * dt / c.wR; u.uSpin.value = c.spin % (Math.PI * 2);
        u.uBrake.value = c.braking && !c.parked ? 1.6 : 0; u.uHead.value = c.parked ? 0 : CarPool.night * 2.4 + (c.flashT > 0 && (c.flashT * 5 % 1) < 0.5 ? 2.5 : 0);
        if (u.uBlinkL) { const on = (this.t * 1.5) % 1 < 0.5, hz = c.driverOut || (c.mode === 'dyn' && c.crashT > 1 && !c.parked); u.uBlinkL.value = on && (c.blink < 0 || hz) ? 2.4 : 0; u.uBlinkR.value = on && (c.blink > 0 || hz) ? 2.4 : 0; } u.uTail.value = 0.15 + CarPool.night * 0.9; u.uDrl.value = 0.5;
        u.uSign.value = 0.25 + CarPool.night * 1.4;
        carMeshLOD(c.mm, Math.hypot(c.pos.x - px, c.pos.z - pz));
      } else {
        if (c.lr) c.lr.material = c.braking ? M.tailBrake : PMat.tail;
        const wh = c.mesh.userData.wheels;
        if (wh) for (const w of wh) w.spin.rotation.x += fw * dt / PCAR.wR;
      }
    }
  },
  updateLane(c, dt, bodies) {
    const k = c.dir > 0 ? Math.floor(c.s / B + 1e-6) + 1 : Math.ceil(c.s / B - 1e-6) - 1;
    const sI = k * B;
    const Ii = c.axis === 0 ? c.line : k, Ij = c.axis === 0 ? k : c.line;
    const hI = World.interHalf(Ii, Ij);
    const distI = (sI - c.s) * c.dir;
    if (c.mode === 'lane' && (!c.plan || c.plan.k !== k)) c.plan = this.plan(c, k);
    if (c.plan.type === 'uturn' && distI < hI + 6) { c.dead = true; return; }
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), rx = -fz, rz = fx;
    let gap = 999, lv = 0, blk = null;
    if (c.mode === 'turn') c.turnT = (c.turnT || 0) + dt;   // un virage dure ~3 s : au-delà, la voiture se dégage du carrefour
    if (c.mode === 'lane') {
      const light = World.hasLight(Ii, Ij);
      const stopD = distI - hI - 4.0 - c.L / 2;
      if (light && stopD > -1.0) {
        const ph = lightPhase(c.axis, this.t);
        if (ph === 'R' || (ph === 'Y' && stopD > 9)) { gap = Math.min(gap, stopD + 0.5); if (stopD < 7 && c.v < 0.6) c.atRed = true; }
        else if (c.atRed) { c.atRed = false; c.goT = c.drv.react * (0.6 + 0.8 * Math.random()); }
      } else if (!light && stopD > -1 && stopD < 14) {
        for (const o of this.cars) {
          if (o === c || o.mode === 'dyn' || o.stopT > 8) continue;
          if (Math.abs(o.pos.x - Ii * B) < hI + 1 && Math.abs(o.pos.z - Ij * B) < hI + 1 && Math.abs(Math.cos(o.yaw - c.yaw)) < 0.5) { gap = Math.min(gap, stopD + 0.5); break; }
        }
      }
    }
    for (const o of bodies) {
      if (o === c) continue;
      const dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z;
      const fw = dx * fx + dz * fz; if (fw <= 0 || fw > 45) continue;
      const lat = dx * rx + dz * rz; if (Math.abs(lat) > (o.W ? 1.6 + o.W / 2 * 0.5 : 2.0)) continue;
      const ot = (o.kind === 'traffic' || o.kind === 'patrol') && o.mode !== 'dyn';   // voiture de la circulation (patrouilles comprises)
      if (ot && Math.abs(Math.cos(o.yaw - c.yaw)) < 0.5 && fw > 6) continue;
      // dans un carrefour : deux voitures qui tournent se gênent → priorité à la plus ancienne ; bloquée trop longtemps, on se faufile
      if (c.mode === 'turn' && ot && ((o.mode === 'turn' && o.tid > c.tid) || (c.turnT > 5 && fw > 3.5) || c.turnT > 9)) continue;
      const g = fw - (c.L + (o.len || o.L || 4.5)) / 2;
      if (g < gap) { gap = g; lv = o.vel ? (o.vel.x * fx + o.vel.z * fz) : 0; if (o.isFoot) lv = 0; blk = o; }
    }
    // v45 : un piéton planté devant la voiture : après quelques secondes, on avance au pas (il est poussé et s'écarte)
    if (blk && blk.isFoot && c.stopT > 6 && gap < 6) { c.creepT = 3; if ((blk.state === 'idle' || blk.state === 'walk') && blk.rect && blk.off) { const o = Peds.rectPos(blk, {}); blk.state = 'flee'; blk.t = 2.5; blk.off.set(blk.pos.x - o.x, 0, blk.pos.z - o.z); } }
    if (c.creepT > 0) { c.creepT -= dt; if (blk && blk.isFoot) { gap = 999; lv = 0; blk = null; } }
    c._blk = blk;
    // obstacle immobile qui n'est pas une voiture de la file (voiture du joueur, épave) : on change de voie, ou on le contourne
    if (c.mode === 'lane' && blk && !blk.isFoot && gap < 9 && c.v < 0.6 && Math.abs(lv) < 0.4 && !((blk.kind === 'traffic' || blk.kind === 'patrol') && blk.mode !== 'dyn' && !(blk.dwell > 0))) {
      c.blockT = (c.blockT || 0) + dt;
      if (c.blockT > 2.5) { c.blockT = -4; if (c.info.offs.length > 1) c.lane = (c.lane + 1) % c.info.offs.length; else c.passT = 6; }
    } else if (c.blockT > 0) c.blockT = 0; else if (c.blockT < 0) c.blockT = Math.min(0, c.blockT + dt);
    if (c.passT > 0) { c.passT -= dt; }
    if (Wanted.stars > 0 && c.mode === 'lane') for (const u of Police.units) {
      const ox = u.veh.pos.x - c.pos.x, oz = u.veh.pos.z - c.pos.z, fw2 = ox * fx + oz * fz;
      if (fw2 < 0 && fw2 > -70 && Math.abs(ox * rx + oz * rz) < 6.5) { c.yieldT = 3; break; }   // sirène : on se range
    }
    // les voitures de mission (adversaires de course, fuyard) : la circulation se range pour les laisser passer
    if (c.mode === 'lane' && typeof Missions !== 'undefined' && Missions.drivers.length) for (const d of Missions.drivers) {
      if (d.hold || d.stopped) continue;
      const ox = d.veh.pos.x - c.pos.x, oz = d.veh.pos.z - c.pos.z, fw2 = ox * fx + oz * fz;
      if (fw2 < 0 && fw2 > -45 && Math.abs(ox * rx + oz * rz) < 6) { c.yieldT = 2.5; break; }
    }
    if (c.yieldT > 0) c.yieldT -= dt;
    let v0 = c.info.speed * c.speedF * (Env.wet > 0.5 ? 0.85 : 1);
    const dmg = c.mesh.userData.dmg;
    if (dmg && (dmg.tflat[0] + dmg.tflat[1] + dmg.tflat[2] + dmg.tflat[3]) > 0) {
      c.flatT = (c.flatT || 0) + dt; v0 = Math.min(v0, c.flatT < 1.5 ? 6 : 0.0);

      if (c.flatT > 1.5 && c.v < 0.3 && !c.leftCar) { c.leftCar = true; c.makeDynamic(); c.parked = true;
        const lx = Math.cos(c.yaw), lz = -Math.sin(c.yaw), q = Peds.spawnWalker(Math.random, c.pos.x + lx * (c.W / 2 + 1.0), c.pos.z + lz * (c.W / 2 + 1.0)); if (q) { q.state = 'flee'; q.t = 7; q.dir = 1; } }
    }
    if (c.shotT > 0) { c.shotT -= dt; c.yieldT = 0; }
    if (c.yieldT > 0) v0 = Math.min(v0, 3);
    if (c.type === 'bus') {
      v0 *= 0.75;
      // arrêt de bus : le bus ralentit, s'arrête à hauteur de l'abribus côté trottoir, attend puis repart
      if (c.mode === 'lane' && !(c.dwell > 0)) {
        if (!(c.stopChk > 0)) { c.stopChk = 0.5; c.stopTgt = null;
          for (const [, ch] of Streamer.chunks) if (ch.stops) for (const st of ch.stops) { if (st === c.lastStop) continue; const ox = st.x - c.pos.x, oz = st.z - c.pos.z, fw2 = ox * fx + oz * fz, lt = ox * rx + oz * rz; if (fw2 > 0 && fw2 < 60 && lt > 0 && lt < c.info.w / 2 + 4.5) { c.stopTgt = st; break; } } }
        else c.stopChk -= dt;
        const st = c.stopTgt;
        if (st) { const fw2 = (st.x - c.pos.x) * fx + (st.z - c.pos.z) * fz;
          if (fw2 < -2) c.stopTgt = null;
          else { v0 = Math.min(v0, Math.max(0.8, Math.sqrt(2 * 1.4 * Math.max(0, fw2 - 0.6)))); if (fw2 < 1.0 && c.v < 2.5) { c.dwell = 6 + Math.random() * 5; c.lastStop = st; c.stopTgt = null; } } }
      }
    }
    // v44 : vitesse de virage selon le rayon (à droite serré, à gauche plus large), selon le conducteur
    const turnV = (c.plan && c.plan.type === 'right' ? 4.3 : 5.9) * (0.85 + 0.25 * (c.speedF - 0.84) / 0.34);
    if (c.mode === 'lane' && c.plan.type !== 'straight' && c.plan.type !== 'cstraight') v0 = Math.min(v0, lerp(turnV, v0, clamp((distI - hI - 6) / 45, 0, 1)));
    if (c.mode === 'turn') v0 = c.turnV || 5;
    // feu vert : le premier de la file démarre avec un temps de réaction (distrait : long), les suivants suivent
    if (c.goT > 0) { c.goT -= dt; gap = Math.min(gap, 0.4); }
    // freinage d'urgence (le joueur coupe la route)
    if (c.emerg > 0) { c.emerg -= dt; gap = Math.min(gap, 0.5); }
    const D = c.drv, s0 = D.s0, T = D.T, aM = D.a, bC = D.b;
    const dv = c.v - lv;
    const sStar = s0 + Math.max(0, c.v * T + c.v * dv / (2 * Math.sqrt(aM * bC)));
    let acc = aM * (1 - Math.pow(c.v / Math.max(1, v0), 4) - Math.pow(sStar / Math.max(0.3, gap), 2));
    acc = clamp(acc, -9, aM);
    // à-coups limités : on prend de la vitesse et on relâche le frein progressivement ; un vrai freinage d'urgence reste immédiat
    if (acc > c.acc) c.acc = Math.min(acc, c.acc + 3.2 * dt); else if (acc < -4.5) c.acc = acc; else c.acc = Math.max(acc, c.acc - 5 * dt);
    acc = c.acc;
    c.braking = acc < -1 || (c.v < 0.5 && gap < 10);
    c.v = Math.max(0, c.v + acc * dt); if (c.v === 0 && c.acc < 0) c.acc = 0;
    if (c.creepT > 0) c.v = Math.min(c.v, 1.1);
    if (c.dwell > 0) { c.dwell -= dt; c.v = Math.max(0, c.v - 6 * dt); c.braking = true; if (c.yieldT > 0 || c.stopT > 25) c.dwell = 0; }
    if (c.v < 0.2) c.stopT += dt; else c.stopT = 0;
    if (c.mode === 'lane') {
      this.laneChange(c, dt, distI, hI, blk, gap, lv, v0);
      c.s += c.dir * c.v * dt;
      let tLat = c.info.offs[Math.min(c.lane, c.info.offs.length - 1)] + (c.yieldT > 0 ? Math.min(2.2, c.info.w / 2 - c.info.offs[c.info.offs.length - 1] + 0.6) : 0);
      if (c.passT > 0) tLat = -c.info.offs[0] * 0.6;   // dépassement par la voie d'en face, prudent
      if (c.drv.wander) tLat += Math.sin(this.t * 0.35 + c.tid) * 0.28;   // conducteur distrait : trajectoire qui flotte
      if (c.dodge) { tLat += c.dodge; c.dodge *= Math.exp(-dt * 0.8); if (Math.abs(c.dodge) < 0.05) c.dodge = 0; }
      const lat0 = c.latCur;
      c.latCur = lerp(c.latCur, tLat, damp(c.passT > 0 ? 1.2 : c.lcMove ? 1.1 : 1.5, dt));
      lanePos(c.axis, c.line, c.dir, c.latCur, c.s, this._p);
      c.pos.x = this._p.x; c.pos.z = this._p.z;
      // le capot suit la trajectoire : pendant un changement de voie la voiture braque vraiment
      const yT = laneYaw(c.axis, c.dir) - Math.atan2((c.latCur - lat0) / Math.max(dt, 1e-3), Math.max(c.v, 2.5));
      c.yaw = lerpAngle(c.yaw, yT, damp(9, dt));
      const dNow = (sI - c.s) * c.dir;
      if (c.plan.type === 'cstraight' && dNow < 0) { this.placeCurve(c, c.plan.e, -dNow); }
      else if (c.plan.type === 'straight' && dNow < 0) {
        c.plan = null;
        const d = c.axis === 0 ? World.urb(c.line * B, c.s) : World.urb(c.s, c.line * B);
        c.info = World.roadInfo(c.line, d); c.lane = Math.min(c.lane, c.info.offs.length - 1);
      } else if ((c.plan.type === 'left' || c.plan.type === 'right') && c.plan.e && dNow < hI + 1.5) {   // v40 : virage vers une route courbe
        const e = c.plan.e, Rd = Scenic.roads[e.r], d0 = hI + 2, cd = e.end === 0 ? 1 : -1, ls = e.end === 0 ? d0 : Rd.len - d0;
        Scenic.pointAt(e.r, ls, cd * Rd.offs[0], _cvP);
        c.p0.copy(c.pos); c.p2.set(_cvP.x, 0, _cvP.z);
        if (c.axis === 0) c.p1.set(c.p0.x, 0, c.p2.z); else c.p1.set(c.p2.x, 0, c.p0.z);
        c.turnLen = Math.max(4, (c.p0.distanceTo(c.p1) + c.p1.distanceTo(c.p2)) * 0.85);
        c.u = 0; c.mode = 'turn'; c.turnT = 0; c.turnV = turnV;
        c.next = { curve: e, d: d0 };
      } else if ((c.plan.type === 'left' || c.plan.type === 'right') && dNow < hI + 1.5) {
        const nAx = 1 - c.axis, nLine = k, nd = c.plan.nd;
        const nInfo = World.roadInfo(nLine, World.urb(Ii * B, Ij * B));
        const lane = Math.min(c.plan.lane, nInfo.offs.length - 1);
        const nS = c.line * B + nd * (hI + 2);
        c.p0.copy(c.pos);
        lanePos(nAx, nLine, nd, nInfo.offs[lane], nS, this._p);
        c.p2.set(this._p.x, 0, this._p.z);
        if (c.axis === 0) c.p1.set(c.p0.x, 0, c.p2.z); else c.p1.set(c.p2.x, 0, c.p0.z);
        c.turnLen = Math.max(4, (c.p0.distanceTo(c.p1) + c.p1.distanceTo(c.p2)) * 0.85);
        c.u = 0; c.mode = 'turn'; c.turnT = 0; c.turnV = turnV;
        c.next = { axis: nAx, line: nLine, dir: nd, lane, s: nS };
      }
    } else if (c.mode === 'turn') {
      c.u += c.v * dt / c.turnLen;
      const u = Math.min(1, c.u), iu = 1 - u;
      const x = iu * iu * c.p0.x + 2 * iu * u * c.p1.x + u * u * c.p2.x, z = iu * iu * c.p0.z + 2 * iu * u * c.p1.z + u * u * c.p2.z;
      const tx = 2 * iu * (c.p1.x - c.p0.x) + 2 * u * (c.p2.x - c.p1.x), tz = 2 * iu * (c.p1.z - c.p0.z) + 2 * u * (c.p2.z - c.p1.z);
      c.pos.x = x; c.pos.z = z; if (tx * tx + tz * tz > 1e-6) c.yaw = Math.atan2(tx, tz);
      if (c.u >= 1) { const n = c.next; const v = c.v; if (n.curve) this.placeCurve(c, n.curve, n.d); else this.placeLane(c, n.axis, n.line, n.dir, n.lane, n.s); c.v = v; }
    }
    c.pos.y = World.heightAt(c.pos.x, c.pos.z);
    c.vel.set(Math.sin(c.yaw) * c.v, 0, Math.cos(c.yaw) * c.v);
  },
  /* v44 : changements de voie (clignotant d'abord), voie de droite pour tourner à droite, dépassement des lents, retour à droite */
  laneChange(c, dt, distI, hI, blk, gap, lv, v0) {
    const n = c.info.offs.length, last = n - 1;
    // clignotant pour tourner
    const turning = c.plan && (c.plan.type === 'left' || c.plan.type === 'right');
    if (turning && distI < 55) c.blink = c.plan.type === 'left' ? -1 : 1;
    else if (!(c.lcGo > 0) && !(c.lcHold > 0)) c.blink = 0;
    if (c.lcHold > 0) c.lcHold -= dt;
    if (c.lcGo > 0) { c.lcGo -= dt; if (c.lcGo <= 0) { c.lane = c.lcTo; c.lcMove = 2.2; c.lcHold = 1.6; } return; }
    if (c.lcMove > 0) { c.lcMove -= dt; if (c.lcMove <= 0) c.lcMove = 0; }
    if (n < 2 || distI < hI + 14) return;
    c.lcT -= dt; if (c.lcT > 0) return; c.lcT = 0.7 + Math.random() * 0.8;
    let want = -1;
    if (c.type === 'bus') want = last;   // le bus reste sur la file de droite (arrêts)
    else if (turning && distI < 90) want = c.plan.type === 'right' ? last : 0;   // bonne file avant le carrefour
    else if (blk && !blk.isFoot && gap < 32 && lv < v0 - 2.5 && c.v > 1 && Math.random() < c.drv.lc) want = c.lane > 0 ? c.lane - 1 : c.lane + 1;   // dépasser par la gauche
    else if (c.lane < last && Math.random() < c.drv.keepR * 0.5) want = c.lane + 1;   // se rabattre à droite
    if (want < 0 || want === c.lane || want > last) return;
    if (!this.laneFree(c, want, turning && distI < 90 ? 0.7 : 1)) return;
    c.lcTo = want; c.lcGo = 0.9 + Math.random() * 0.7 * (c.drv.id === 'presse' ? 0.4 : 1); c.blink = want < c.lane ? -1 : 1;
  },
  laneFree(c, lane, k) {
    const lat = c.info.offs[lane];
    for (const o of this.cars) {
      if (o === c || o.mode !== 'lane' || o.axis !== c.axis || o.line !== c.line || o.dir !== c.dir) continue;
      if (Math.abs(o.latCur - lat) > 1.9) continue;
      const ds = (o.s - c.s) * c.dir;
      if (ds > -(7 + o.v * 1.3) * k && ds < (6 + c.v * 0.9) * k) return false;
    }
    if (Game.player && Game.mode === 'car') { const p = Game.player, r = World.roadAt(p.pos.x, p.pos.z); if (r && r.axis === c.axis && r.line === c.line) { const s2 = c.axis === 0 ? p.pos.z : p.pos.x, ds = (s2 - c.s) * c.dir; if (ds > -14 && ds < 10) return false; } }
    return true;
  },
  /* v44 : réactions au joueur : klaxon s'il bloque, freinage d'urgence et coup de volant s'il coupe la route, appel de phares la nuit */
  react(c, dt) {
    if (c.honkT > 0) c.honkT -= dt;
    if (c.flashT > 0) c.flashT -= dt;
    const G = Game; if (!G.player || c.mode === 'dyn') return;
    const pv = G.mode === 'car' ? G.player : null, pp = pv ? pv.pos : G.mode === 'foot' ? Foot.pos : null; if (!pp) return;
    const dx = pp.x - c.pos.x, dz = pp.z - c.pos.z, d2 = dx * dx + dz * dz; if (d2 > 45 * 45) return;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), fw = dx * fx + dz * fz, lat = dx * -fz + dz * fx;
    // bloqué derrière le joueur
    if (fw > 0 && fw < 14 && Math.abs(lat) < 2.2 && c.v < 0.8 && c.stopT > 2.2 && !(c.honkT > 0) && !c.atRed) {
      c.honkT = 5 + Math.random() * 6; if (Math.random() < c.drv.honk + 0.25) Sfx.npcHorn(Math.sqrt(d2), c.drv.id === 'presse' ? 2 : 1);
      if (Env.night > 0.3 && Math.random() < 0.5) c.flashT = 0.9;
    }
    // le joueur fonce vers la trajectoire de la voiture
    if (pv && pv.speed > 5 && !(c.emerg > 0)) {
      const rvx = pv.vel.x - c.vel.x, rvz = pv.vel.z - c.vel.z, rv2 = rvx * rvx + rvz * rvz;
      if (rv2 > 4) { const tc = -(dx * rvx + dz * rvz) / rv2; if (tc > 0 && tc < 1.6) { const cx = dx + rvx * tc, cz = dz + rvz * tc;
        if (cx * cx + cz * cz < 2.8 * 2.8) { c.emerg = 0.9 + Math.random() * 0.6; const side = lat > 0 ? -1 : 1; if (c.mode === 'lane') c.dodge = side * (0.8 + Math.random() * 0.8);
          if (!(c.honkT > 0) && Math.random() < 0.4 + c.drv.honk * 0.5) { c.honkT = 4; Sfx.npcHorn(Math.sqrt(d2), 2); } if (Env.night > 0.3) c.flashT = 0.7; } } }
    }
  },
  /* v44 : après un accrochage avec le joueur, le conducteur descend, s'énerve, puis remonte et repart */
  angryDriver(c) {
    if (c.angryDone || !(c.hitByPl > 1.6) || c.crashT < 1.3 || c.speed > 0.5 || c.parked || c.kind === 'patrol' || c.type === 'bus' || c.broken) return;
    c.angryDone = true;
    const lx = Math.cos(c.yaw), lz = -Math.sin(c.yaw), sd = c.W / 2 + 0.7;
    const x = c.pos.x + lx * sd + Math.sin(c.yaw) * 0.3, z = c.pos.z + lz * sd + Math.cos(c.yaw) * 0.3;
    const p = Peds.spawnWalker(Math.random, x, z); if (!p) return;
    p.pos.set(x, World.heightAt(x, z), z);
    if (c.occ && c.occ[0]) Peds.reskin(p, c.occ[0].app);
    const scared = c.hitByPl > 9 || (Game.mode === 'foot' && Foot.app && Foot.app.gunOut);
    c.driverOut = p; c.outT = c.crashT; p.backTo = c;
    if (scared) { p.state = 'flee'; p.t = 8; p.backTo = null; c.parked = true; return; }
    p.state = 'react'; p.rx = 'fist'; p.t = 4 + Math.random() * 3; p.look = null;
    if (typeof Minds !== 'undefined') { Minds.remember(p, 'le joueur a embouti sa voiture'); Minds.mind(p).anger += 2; Minds.say(p, pick(Math.random, ['Mais t\'es aveugle ou quoi ?!', 'Ma voiture ! Regarde ce que t\'as fait !', 'Tu sais conduire ?!', 'Bravo, champion !', 'Je vais appeler mon assurance !']), 3.2); }
  },
  /* v40 : voiture engagée sur une route courbe depuis l'extrémité e (d : distance déjà parcourue depuis le carrefour) */
  placeCurve(c, e, d) {
    const Rd = Scenic.roads[e.r]; c.mode = 'curve'; c.cr = e.r; c.cdir = e.end === 0 ? 1 : -1; c.cs = e.end === 0 ? d : Rd.len - d; c.plan = null;
    c.info = { offs: Rd.offs, speed: Rd.speed, w: Rd.hw * 2, id: 'curve' }; c.lane = 0;
    if (c.latCur === undefined) c.latCur = Rd.offs[0];
  },
  updateCurve(c, dt, bodies) {
    const Rd = Scenic.roads[c.cr], P = _cvP, cd = c.cdir;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), rx = -fz, rz = fx;
    // vitesse : limitée par la courbure à venir (accélération latérale ~2,6 m/s²)
    let v0 = Rd.speed * c.speedF * (Env.wet > 0.5 ? 0.85 : 1);
    for (const ah of [8, 22, 40]) { Scenic.pointAt(c.cr, c.cs + cd * ah, 0, P); const kk = Math.abs(P.k || 0); if (kk > 1e-4) v0 = Math.min(v0, Math.max(6, Math.sqrt(2.6 / kk))); }
    let gap = 999, lv = 0;
    for (const o of bodies) {
      if (o === c) continue;
      const dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z;
      if (o.mode === 'curve' && o.cr === c.cr) { if (o.cdir !== cd) continue; const g2 = (o.cs - c.cs) * cd - (c.L + (o.L || 4.5)) / 2; if (g2 > -2 && g2 < gap) { gap = g2; lv = o.v || 0; } continue; }
      const fw = dx * fx + dz * fz; if (fw <= 0 || fw > 40) continue;
      const lat = dx * rx + dz * rz; if (Math.abs(lat) > (o.W ? 1.5 + o.W / 2 * 0.5 : 1.9)) continue;
      const ot = (o.kind === 'traffic' || o.kind === 'patrol') && o.mode !== 'dyn';
      if (ot && Math.abs(Math.cos(o.yaw - c.yaw)) < 0.5 && fw > 6) continue;
      const g = fw - (c.L + (o.len || o.L || 4.5)) / 2;
      if (g < gap) { gap = g; lv = o.vel ? (o.vel.x * fx + o.vel.z * fz) : 0; if (o.isFoot) lv = 0; }
    }
    if (c.yieldT > 0) { c.yieldT -= dt; v0 = Math.min(v0, 3); }
    if (c.emerg > 0) { c.emerg -= dt; gap = Math.min(gap, 0.5); }
    const D = c.drv, s0 = D.s0, T = D.T, aM = D.a, bC = D.b, dv = c.v - lv;
    const sStar = s0 + Math.max(0, c.v * T + c.v * dv / (2 * Math.sqrt(aM * bC)));
    let acc = clamp(aM * (1 - Math.pow(c.v / Math.max(1, v0), 4) - Math.pow(sStar / Math.max(0.3, gap), 2)), -9, aM);
    if (acc > c.acc) c.acc = Math.min(acc, c.acc + 3.2 * dt); else if (acc < -4.5) c.acc = acc; else c.acc = Math.max(acc, c.acc - 5 * dt);
    acc = c.acc;
    c.braking = acc < -1 || (c.v < 0.5 && gap < 10);
    c.v = Math.max(0, c.v + acc * dt);
    if (c.v < 0.2) c.stopT += dt; else c.stopT = 0;
    c.cs += cd * c.v * dt;
    c.latCur = lerp(c.latCur, Rd.offs[0] + (c.drv.wander ? Math.sin(this.t * 0.35 + c.tid) * 0.25 : 0), damp(1.5, dt));
    Scenic.pointAt(c.cr, c.cs, cd * c.latCur, P);
    c.pos.x = P.x; c.pos.z = P.z; c.yaw = lerpAngle(c.yaw, Math.atan2(P.tx * cd, P.tz * cd), damp(12, dt));
    c.pos.y = World.heightAt(c.pos.x, c.pos.z);
    c.vel.set(Math.sin(c.yaw) * c.v, 0, Math.cos(c.yaw) * c.v);
    // fin de la route courbe : retour sur la grille, juste avant le carrefour d'arrivée
    const rem = cd > 0 ? Rd.len - c.cs : c.cs, d = CurveNet.defs[c.cr], n = cd > 0 ? d.b : d.a;
    const hI = World.interHalf(n.i, n.j);
    if (rem < hI + 1) {
      const ax = n.ax, line = ax === 0 ? n.i : n.j, s = (ax === 0 ? n.j : n.i) * B + n.dir * rem, inf = World.roadInfo(line, World.urb(n.i * B, n.j * B)), v = c.v, lat = c.latCur;
      this.placeLane(c, ax, line, -n.dir, 0, s); c.v = v; c.latCur = lat;
    }
  },
  updateDyn(c, dt) {
    const f = fwdOf(c.yaw), fx = f.x, fz = f.z, lx = fz, lz = -fx;
    let vx = c.vel.x * fx + c.vel.z * fz, vy = c.vel.x * lx + c.vel.z * lz;
    vx -= Math.sign(vx) * Math.min(Math.abs(vx), 5 * dt);
    vy -= Math.sign(vy) * Math.min(Math.abs(vy), 9 * dt);
    c.vel.x = fx * vx + lx * vy; c.vel.z = fz * vx + lz * vy;
    c.w *= Math.exp(-2.2 * dt); c.yaw += c.w * dt;
    c.pos.x += c.vel.x * dt; c.pos.z += c.vel.z * dt;
    c.pos.y = World.heightAt(c.pos.x, c.pos.z);
    collideStatic(c, null);
    c.crashT += dt; c.braking = true; c.v = 0;
    // reprise de la route si la voiture est alignée sur une voie
    this.angryDriver(c);
    if (c.driverOut) { const p = c.driverOut; if (!Peds.list.includes(p) || p.gone) { c.driverOut = null; c.crashT = 3.2; } else return; }
    if (!c.parked && !c.broken && c.speed < 0.3 && c.crashT > 3 && c.crashT < 15) {   // simple accrochage : la voiture repart
      const r = World.roadAt(c.pos.x, c.pos.z);
      if (r) {
        const ya = laneYaw(r.axis, 1);
        const cs = Math.cos(c.yaw - ya);
        if (Math.abs(cs) > 0.88) {
          const dir = cs > 0 ? 1 : -1;
          const lat = r.axis === 0 ? (r.line * B - c.pos.x) * dir : (c.pos.z - r.line * B) * dir;
          if (lat > 0.5) { this.placeLane(c, r.axis, r.line, dir, lat > 4.2 ? 1 : 0, r.axis === 0 ? c.pos.z : c.pos.x); c.latCur = lat; c.v = 0; c.w = 0; }
        }
      }
    }
  },
};

/* ------------------------- piétons ------------------------- */
const Peds = {
  list: [], target: 60, scene: null, crowd: null, t: 0, seats: new Set(), _P: { x: 0, y: 0, z: 0, yaw: 0, fall: 0, mode: 'walk', phase: 0, amp: 0, headYaw: 0, gesture: 0, t: 0, lean: 0, nod: 0, textWalk: false },
  init(scene) { this.scene = scene; this.crowd = new CrowdRenderer(60, true); this.crowdLo = new CrowdRenderer(240, true, true); scene.add(this.crowd.group, this.crowdLo.group); this.uid = 0; },
  nearR: 30,
  zoneW(z) { return { downtown: 1, city: 0.8, industrial: 0.22, suburb: 0.34, rich: 0.24, seafront: 0.95, c2center: 0.9, c2town: 0.6, c2resi: 0.3, nature: 0 }[z] || 0; },
  /* ---- géométrie du trottoir : rectangle de marche autour d'un îlot ---- */
  rectPos(p, out) {
    const [x0, z0, x1, z1] = p.rect, w = x1 - x0, h = z1 - z0, P = 2 * (w + h);
    let q = mod(p.p, P);
    if (q < w) { out.x = x0 + q; out.z = z0; out.yaw = Math.PI / 2; }
    else if ((q -= w) < h) { out.x = x1; out.z = z0 + q; out.yaw = 0; }
    else if ((q -= h) < w) { out.x = x1 - q; out.z = z1; out.yaw = -Math.PI / 2; }
    else { q -= w; out.x = x0; out.z = z1 - q; out.yaw = Math.PI; }
    if (p.dir < 0) out.yaw += Math.PI;
    return out;
  },
  rectParam(rect, x, z) {
    const [x0, z0, x1, z1] = rect, w = x1 - x0, h = z1 - z0;
    const d = [Math.abs(z - z0), Math.abs(x - x1), Math.abs(z - z1), Math.abs(x - x0)];
    const k = d.indexOf(Math.min(...d));
    if (k === 0) return clamp(x - x0, 0, w);
    if (k === 1) return w + clamp(z - z0, 0, h);
    if (k === 2) return w + h + clamp(x1 - x, 0, w);
    return 2 * w + h + clamp(z1 - z, 0, h);
  },
  setBlock(p, plan, lo) {
    const [a, b, c, d] = plan.slab;
    p.plan = plan; p.lo = lo; p.rect = [a + lo, b + lo, c - lo, d - lo];
    p.crossings = this.crossingsFor(plan, p.rect, lo);
  },
  stats: { entered: 0, exited: 0 },
  /* entrée de bâtiment la plus proche sur l'îlot de la personne (porte accessible ou vitrine de commerce) */
  entranceNear(p, r) {
    let best = null, bd = r;
    for (const b of p.plan.blds) {
      let x, z, f;
      if (b.acc) { x = b.acc.x; z = b.acc.z; f = b.acc.face; }
      else if (b.biz >= 0 && b.front !== undefined && b.style !== 3) { f = b.front; x = b.x + [1, -1, 0, 0][f] * b.w / 2; z = b.z + [0, 0, 1, -1][f] * b.d / 2; }
      else if ((b.style <= 2) && !b.parkade && b.w > 8 && b.d > 8) {
        // immeubles et tours : hall sur la façade la plus proche de la personne
        const dx = p.pos.x - b.x, dz = p.pos.z - b.z;
        if (Math.abs(dx) / b.w > Math.abs(dz) / b.d) { f = dx > 0 ? 0 : 1; x = b.x + (dx > 0 ? 1 : -1) * b.w / 2; z = clamp(p.pos.z, b.z - b.d / 2 + 2, b.z + b.d / 2 - 2); }
        else { f = dz > 0 ? 2 : 3; z = b.z + (dz > 0 ? 1 : -1) * b.d / 2; x = clamp(p.pos.x, b.x - b.w / 2 + 2, b.x + b.w / 2 - 2); }
      }
      else continue;
      const d = Math.hypot(x - p.pos.x, z - p.pos.z); if (d >= bd) continue;
      const nx = [1, -1, 0, 0][f], nz = [0, 0, 1, -1][f], ox = x + nx * 0.9, oz = z + nz * 0.9;
      // le trajet jusqu'à la porte ne doit traverser aucun bâtiment
      let blocked = false;
      for (let k = 1; k <= 12 && !blocked; k++) { const t = k / 12, sx = lerp(p.pos.x, ox, t), sz = lerp(p.pos.z, oz, t); for (const o of p.plan.blds) if (sx > o.x - o.w / 2 - 0.3 && sx < o.x + o.w / 2 + 0.3 && sz > o.z - o.d / 2 - 0.3 && sz < o.z + o.d / 2 + 0.3) { blocked = true; break; } }
      if (blocked) continue;
      bd = d; best = { x: x + nx * 0.06, z: z + nz * 0.06, ox, oz, nx, nz };   // disparaît sur le seuil (jamais dans le mur)
    }
    return best;
  },
  /* quelqu'un sort d'un bâtiment et rejoint le trottoir */
  spawnExit(R, x, z) {
    const plan = World.blockPlan(Math.floor(x / B), Math.floor(z / B)); if (!plan || plan.zone === 'nature') return null;
    const p = this.make(R, x, z); if (!p) return null;
    this.setBlock(p, plan, 1.15 + R() * 0.85);
    const e = this.entranceNear(p, 60); if (!e) { this.remove(this.list.length - 1); return null; }
    p.p = this.rectParam(p.rect, e.ox, e.oz); const o = this.rectPos(p, {});
    for (let k = 1; k <= 10; k++) { const t = k / 10, sx = lerp(e.ox, o.x, t), sz = lerp(e.oz, o.z, t); for (const b of plan.blds) if (sx > b.x - b.w / 2 - 0.2 && sx < b.x + b.w / 2 + 0.2 && sz > b.z - b.d / 2 - 0.2 && sz < b.z + b.d / 2 + 0.2) { this.remove(this.list.indexOf(p)); return null; } }
    p.pos.set(e.x, CURB, e.z); p.yaw = Math.atan2(e.nx, e.nz); p.state = 'goto'; p.wps = [{ x: e.ox, z: e.oz }, { x: o.x, z: o.z, end: plan }];
    this.stats.exited++;
    return p;
  },
  /* passages piétons accessibles depuis chaque côté de l'îlot */
  crossingsFor(plan, rect, lo) {
    const out = [], i = plan.i, j = plan.j, [x0, z0, x1, z1] = rect, w = x1 - x0, h = z1 - z0;
    const zebraOK = (I, J) => World.urb(I * B, J * B) < CITY_R || World.hasLight(I, J);
    const add = (q, x, z, nx, nz, axis, line, I, J, di, dj) => {
      if (q < 0.5 || (q > w - 0.5 && q < w + 0.5) || q > 2 * (w + h) - 0.5) return;
      if (!zebraOK(I, J)) return;
      const dest = World.blockPlan(i + di, j + dj); if (!dest) return;
      out.push({ q, x, z, nx, nz, axis, line, I, J, dest });
    };
    // bas (route horizontale j : trafic sur l'axe 1)
    if (World.segExists(j, i, 1)) for (const [x, I] of [[i * B + World.interHalf(i, j) + 1.8, i], [(i + 1) * B - World.interHalf(i + 1, j) - 1.8, i + 1]]) if (x > x0 && x < x1) add(x - x0, x, z0, 0, -1, 1, j, I, j, 0, -1);
    // droite (route verticale i+1 : trafic sur l'axe 0)
    if (World.segExists(i + 1, j, 0)) for (const [z, J] of [[j * B + World.interHalf(i + 1, j) + 1.8, j], [(j + 1) * B - World.interHalf(i + 1, j + 1) - 1.8, j + 1]]) if (z > z0 && z < z1) add(w + z - z0, x1, z, 1, 0, 0, i + 1, i + 1, J, 1, 0);
    // haut
    if (World.segExists(j + 1, i, 1)) for (const [x, I] of [[i * B + World.interHalf(i, j + 1) + 1.8, i], [(i + 1) * B - World.interHalf(i + 1, j + 1) - 1.8, i + 1]]) if (x > x0 && x < x1) add(w + h + x1 - x, x, z1, 0, 1, 1, j + 1, I, j + 1, 0, 1);
    // gauche
    if (World.segExists(i, j, 0)) for (const [z, J] of [[j * B + World.interHalf(i, j) + 1.8, j], [(j + 1) * B - World.interHalf(i, j + 1) - 1.8, j + 1]]) if (z > z0 && z < z1) add(2 * w + h + z1 - z, x0, z, -1, 0, 0, i, i, J, -1, 0);
    return out;
  },
  /* ---- création ---- */
  make(R, x, z) {
    const app = makeAppearance(Math.floor(R() * 4294967295));
    const slot = this.crowdLo.alloc(app); if (slot < 0) return null;
    const p = { app, slot, uid: this.uid++, near: false, pos: new THREE.Vector3(x, CURB, z), off: new THREE.Vector3(), yaw: R() * 6.28, state: 'walk', t: 0, phase: R() * 6.28, speed: app.walk, dir: R() < 0.5 ? 1 : -1, p: 0,
      fall: 0, vel: new THREE.Vector3(), av: new THREE.Vector3(), headYaw: 0, gesture: 0, gT: 2 + R() * 6, textWalk: app.phone && R() < 0.7, lastCross: -1, wps: null, amp: 0 };
    if (p.textWalk) p.speed *= 0.82;
    this.list.push(p); return p;
  },
  spawnWalker(R, x, z) {
    const plan = World.blockPlan(Math.floor(x / B), Math.floor(z / B)); if (!plan) return null;
    const p = this.make(R, x, z); if (!p) return null;
    this.setBlock(p, plan, 1.15 + R() * 0.85);
    p.p = this.rectParam(p.rect, x, z);
    const o = this.rectPos(p, {}); p.pos.set(o.x, CURB, o.z); p.yaw = o.yaw;
    if (R() < 0.08) { p.state = 'idle'; p.t = 3 + R() * 6; }
    return p;
  },
  spawnChat(R, x, z) {
    const plan = World.blockPlan(Math.floor(x / B), Math.floor(z / B)); if (!plan || plan.zone === 'nature') return;
    const tmp = { rect: null, p: 0, dir: 1 }; const [a, b, c, d] = plan.slab; const lo = 2.55 + R() * 0.3;
    tmp.rect = [a + lo, b + lo, c - lo, d - lo]; tmp.p = this.rectParam(tmp.rect, x, z);
    const o = this.rectPos(tmp, {}); const n = 2 + (R() < 0.4 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const ang = k / n * Math.PI * 2 + R() * 0.4, r = 0.55 + R() * 0.1;
      const px = o.x + Math.sin(ang) * r, pz = o.z + Math.cos(ang) * r;
      const p = this.make(R, px, pz); if (!p) return;
      this.setBlock(p, plan, 1.15 + R() * 0.85); p.p = this.rectParam(p.rect, px, pz);
      p.state = 'chat'; p.t = 25 + R() * 50; p.yaw = Math.atan2(o.x - px, o.z - pz); p.chatC = { x: o.x, z: o.z };
    }
  },
  spawnSitter(R, seat) {
    const p = this.make(R, seat.x, seat.z); if (!p) return;
    const plan = World.blockPlan(Math.floor(seat.x / B), Math.floor(seat.z / B));
    if (plan) { this.setBlock(p, plan, 1.15 + R() * 0.85); p.p = this.rectParam(p.rect, seat.x, seat.z); }
    p.state = 'sit'; p.seat = seat; seat.taken = true; p.t = 30 + R() * 80; p.yaw = seat.yaw;
    p.pos.set(seat.x - Math.sin(seat.yaw) * 0.05, CURB, seat.z - Math.cos(seat.yaw) * 0.05);
  },
  remove(i) { const p = this.list[i]; if (p.seat) p.seat.taken = false; (p.near ? this.crowd : this.crowdLo).release(p.slot); this.list.splice(i, 1); },
  trySpawn(ctx, R, prefill) {
    const { px, pz } = ctx;
    for (let t = 0; t < 5; t++) {
      const ang = R() * 6.283, dist = prefill ? 12 + R() * 125 : 40 + R() * 100;
      const x = px + Math.sin(ang) * dist, z = pz + Math.cos(ang) * dist;
      const zone = World.zoneOf(x, z);
      if (R() > this.zoneW(zone)) continue;
      if (!prefill && ctx.camFwd && dist < 85) { const cx = x - ctx.camPos.x, cz = z - ctx.camPos.z; if ((cx * ctx.camFwd.x + cz * ctx.camFwd.z) / Math.hypot(cx, cz) > 0.25) continue; }
      if (World.roadAt(x, z)) continue;
      const r = R();
      // v22 : plus de gens assis (bancs, terrasses) et de groupes qui discutent
      if (r < 0.16) { const seat = this.freeSeat(x, z, 60); if (seat) { this.spawnSitter(R, seat); return; } }
      if (r < 0.27) { this.spawnChat(R, x, z); return; }
      if (r < 0.5 && !prefill) { if (this.spawnExit(R, x, z)) return; }
      this.spawnWalker(R, x, z); return;
    }
  },
  freeSeat(x, z, r) {
    let best = null, bd = r;
    for (const [, ch] of Streamer.chunks) if (ch.seats) for (const s of ch.seats) { if (s.taken) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } }
    return best;
  },
  canCross(c, R) {
    const wR = World.roadInfo(c.line, World.urb(c.x, c.z)).w;
    if (World.hasLight(c.I, c.J)) {
      if (lightPhase(c.axis, Traffic.t) !== 'R') return false;
      const cyc = mod(Traffic.t, 24), a = c.axis === 0 ? cyc : mod(cyc - 12, 24), rem = 24 - a;
      if (rem < 6) return false;
      c.hurry = Math.min(2.6, wR / Math.max(1, rem - 1.5));   // vitesse minimale pour finir au rouge
      return true;
    }
    c.hurry = 0;
    for (const car of Traffic.cars) { const d = Math.hypot(car.pos.x - c.x, car.pos.z - c.z); if (d < 32 && car.speed > 1) return false; }
    const pl = Game.player; if (Math.hypot(pl.pos.x - c.x, pl.pos.z - c.z) < 40 && pl.speed > 3) return false;
    return true;
  },
  startCross(p, c) {
    const wR = World.roadInfo(c.line, World.urb(c.x, c.z)).w;
    const L0 = c.line * B;
    // point de trottoir côté départ, bordure d'arrivée, puis ligne de marche de l'îlot d'en face
    const curb = c.axis === 0 ? { x: L0 - c.nx * (wR / 2 + 0.35), z: c.z } : { x: c.x, z: L0 - c.nz * (wR / 2 + 0.35) };
    const far = c.axis === 0 ? { x: L0 + c.nx * (wR / 2 + 0.35), z: c.z } : { x: c.x, z: L0 + c.nz * (wR / 2 + 0.35) };
    const lo = p.lo;
    const join = c.axis === 0 ? { x: L0 + c.nx * (wR / 2 + lo), z: c.z } : { x: c.x, z: L0 + c.nz * (wR / 2 + lo) };
    p.wps = [{ x: c.x, z: c.z }, { ...curb, wait: c }, far, { ...join, end: c.dest }];
    p.state = 'goto';
  },
  panic(x, z, r) {
    for (const p of this.list) {
      if (p.state === 'down' || p.state === 'getup' || p.state === 'rag') continue;
      const d = Math.hypot(p.pos.x - x, p.pos.z - z); if (d > r) continue;
      if (p.seat) { p.seat.taken = false; p.seat = null; }
      if (p.state === 'goto' || p.state === 'wait') { if (p.state === 'wait') p.state = 'goto'; p.run = 5; continue; }
      const o = this.rectPos(p, {}); const fx = Math.sin(o.yaw), fz = Math.cos(o.yaw);
      if ((p.pos.x - x) * fx + (p.pos.z - z) * fz < 0) p.dir = -p.dir;
      // v34 : comme dans GTA V : sursaut, on regarde d'où vient le danger, puis on fuit (certains se recroquevillent d'abord)
      if (p.state === 'flee' || p.state === 'startle' || p.state === 'cower') { if (p.state === 'flee') p.t = Math.max(p.t, 4); continue; }
      p.state = 'startle'; p.t = (0.3 + Math.random() * 0.6) * (p.app.elder ? 1.5 : 1) * (p.textWalk ? 1.4 : 1); p.scare = { x, z }; p.cowerNext = Math.random() < (d < 14 ? 0.22 : 0.1);
    }
  },
  update(dt, ctx) {
    const { px, pz, dangers, R } = ctx;
    this.t += dt;
    for (let i = this.list.length - 1; i >= 0; i--) { const p = this.list[i]; if (p.gone || Math.hypot(p.pos.x - px, p.pos.z - pz) > 165) this.remove(i); }
    const zw = this.zoneW(World.zoneOf(px, pz));
    const target = Math.round(this.target * Math.max(0.25, zw) * (World.urb(px, pz) < S_EDGE ? 1 : 0));
    if (this.list.length < target) { const n = this.list.length < target * 0.5 ? 4 : 1; for (let k = 0; k < n; k++) this.trySpawn(ctx, R, false); }
    // grille spatiale pour l'évitement entre piétons
    const grid = new Map(), cell = (x, z) => Math.floor(x / 3) * 7919 + Math.floor(z / 3);
    for (const p of this.list) { const k = cell(p.pos.x, p.pos.z); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(p); }
    const o = {}, P = this._P, pl = ctx.player;
    const DT = dt, fr = this.frameK = (this.frameK || 0) + 1, cp = ctx.camPos;
    // v30 : passants derrière la caméra posés une image sur huit, au-delà de 30 m une image sur deux (le processeur respire)
    const cf = this._cf || (this._cf = new THREE.Vector3()); if (typeof Game !== 'undefined' && Game.camera) Game.camera.getWorldDirection(cf); else cf.set(0, 0, 0);
    const skipPose = (p) => { if (!cp || p.state === 'rag') return false; const dx = p.pos.x - cp.x, dz = p.pos.z - cp.z, d2 = dx * dx + dz * dz; if (d2 < 64) return false;
      if ((dx * cf.x + dz * cf.z) < -0.25 * Math.sqrt(d2)) return ((p.uid + fr) & 7) !== 0; return d2 > 900 && ((p.uid + fr) & 1) === 1; };
    for (const p of this.list) {
      // simulation allégée au loin : une image sur deux au-delà de 55 m (le temps écoulé est rattrapé)
      let dtL = DT + (p.accDt || 0);
      if (cp && !p.near && p.state !== 'down' && p.state !== 'rag') {
        const dx = p.pos.x - cp.x, dz = p.pos.z - cp.z;
        if (dx * dx + dz * dz > 3025 && ((p.uid + fr) & 1)) {
          p.accDt = (p.accDt || 0) + DT;
          // au-delà de 90 m, la pose n'est recalculée qu'une image sur deux (invisible à cette distance, économise le processeur)
          if (dx * dx + dz * dz > 8100) continue;
          // entre 55 et 90 m : animation continue à chaque image, position et foulée extrapolées (la logique rattrape l'image suivante)
          const ex = (p.vx || 0) * p.accDt, ez = (p.vz || 0) * p.accDt;
          P.x = p.pos.x + ex; P.y = p.pos.y; P.z = p.pos.z + ez; P.yaw = p.yaw; P.fall = p.fall; P.speed = p.amp;
          P.phase = p.phase + p.accDt * (p.amp > 0.03 ? gaitRate(p.amp, p.app.height, p.app.stride) : 0);
          P.t = this.t + p.uid * 1.7; P.headYaw = p.headYaw; P.gesture = p.gesture; P.lean = 0; P.nod = 0; P.textWalk = p.textWalk && p.state === 'walk'; P.rag = null; P.cower = p.cw || 0; P.film = p._film || 0; P.call = p._call || 0; P.fist = p._fist || 0; P.hands = p._hands || 0; P.point = 0;
          P.mode = p.state === 'sit' ? 'sit' : (p.state === 'down' || p.state === 'getup') ? 'idle' : (p.amp > 0.06) ? 'walk' : (p.state === 'chat' ? 'chat' : (p.app.phone && p.state !== 'wait' ? 'text' : 'idle'));
          if (!skipPose(p)) poseHuman(p.near ? this.crowd : this.crowdLo, p.slot, p.app, P);
          continue;
        }
      }
      p.accDt = 0;
      const dt = Math.min(dtL, 0.1);
      p.t -= dt;
      let moving = 0, sp = 0;
      const st = p.state;
      if (st === 'react' || st === 'handsup' || st === 'talk' || st === 'follow') {   // v42 : états des « esprits » (06c_minds)
        Minds.stateUpdate(p, st, dt, o); if (p.state === 'follow' && p._mv > 0.1) { moving = 1; sp = p._mv; }
      } else if (st === 'walk' || st === 'flee') {
        sp = st === 'flee' ? (p.app.elder ? 1.6 : 2.5 + ((p.uid * 0.618) % 1) * 1.1) : p.speed;   // v34 : fuite en course (2,5 à 3,6 m/s), personnes âgées pressées
        const before = mod(p.p, 2 * (p.rect[2] - p.rect[0] + p.rect[3] - p.rect[1]));
        p.p += p.dir * sp * dt;
        if (st === 'flee' && p.t <= 0) p.state = 'walk';
        if (st === 'walk' && R() < dt * 0.012) { p.state = 'idle'; p.t = 2 + R() * 5; }
        // entrer dans un commerce ou un immeuble de son îlot (la personne disparaît une fois la porte franchie)
        if (st === 'walk' && p.plan && !p.seat && R() < dt / 70) { const e = this.entranceNear(p, 16); if (e) { p.state = 'goto'; p.wps = [{ x: e.ox, z: e.oz }, { x: e.x, z: e.z, enter: true }]; p.run = 0; p.hurry = 0; } }
        // passages piétons
        if (st === 'walk' && p.crossings) {
          const Pm = 2 * (p.rect[2] - p.rect[0] + p.rect[3] - p.rect[1]), now = mod(p.p, Pm);
          for (let k = 0; k < p.crossings.length; k++) {
            const c = p.crossings[k];
            const passed = p.dir > 0 ? (before <= c.q && now > c.q && now - before < 5) : (before >= c.q && now < c.q && before - now < 5);
            if (passed && p.lastCross !== k) { p.lastCross = k; if (R() < 0.42) { this.startCross(p, c); break; } }
          }
        }
        this.rectPos(p, o);
        p.pos.set(o.x + p.off.x + p.av.x, CURB, o.z + p.off.z + p.av.z); p.yawT = o.yaw; moving = 1;
        p.off.multiplyScalar(Math.exp(-dt * 0.9)); p.av.multiplyScalar(Math.exp(-dt * 0.7));
      } else if (st === 'goto' || st === 'wait') {
        const w = p.wps[0];
        if (st === 'wait') {
          p.yawT = Math.atan2(p.wps[1].x - p.pos.x, p.wps[1].z - p.pos.z);
          if (this.canCross(w.wait, R) || (p.t < -40 && !World.hasLight(w.wait.I, w.wait.J))) { p.state = 'goto'; p.hurry = w.wait.hurry || 0; p.wps.shift(); }
        } else {
          const dx = w.x - p.pos.x, dz = w.z - p.pos.z, d = Math.hypot(dx, dz);
          sp = p.run > 0 ? 3.4 : Math.max(p.speed * (p.wps.length <= 3 ? 1.12 : 1), p.wps.length >= 2 ? (p.hurry || 0) : 0);
          if (p.run > 0) p.run -= dt;
          if (d < 0.15) {
            if (w.wait) { p.state = 'wait'; p.t = 0; }
            else if (w.enter) { p.gone = true; this.stats.entered++; }
            else if (w.end) {
              this.setBlock(p, w.end, p.lo); p.p = this.rectParam(p.rect, p.pos.x, p.pos.z); p.dir = R() < 0.5 ? 1 : -1; p.lastCross = -1;
              p.wps = null; p.state = 'walk';
              // ne pas retraverser immédiatement
              let bk = -1, bq = 1e9; p.crossings.forEach((c, k) => { const dq = Math.abs(c.q - p.p); if (dq < bq) { bq = dq; bk = k; } }); p.lastCross = bk;
            } else p.wps.shift();
          } else {
            const step = Math.min(d, sp * dt); p.pos.x += dx / d * step; p.pos.z += dz / d * step; p.yawT = Math.atan2(dx, dz); moving = 1; if (!w.enter) pedOutOfBld(p.pos);
          }
        }
        p.pos.y = World.heightAt(p.pos.x, p.pos.z);
      } else if (st === 'idle') { if (p.t <= 0) p.state = 'walk'; }
      else if (st === 'startle') {   // v34 : sursaut : on se tourne vers le danger
        if (p.scare) p.yawT = Math.atan2(p.scare.x - p.pos.x, p.scare.z - p.pos.z);
        if (p.t <= 0) { if (p.cowerNext) { p.state = 'cower'; p.t = 2.5 + Math.random() * 3.5; } else { p.state = 'flee'; p.t = 5 + Math.random() * 3; this.rectPos(p, o); p.off.set(p.pos.x - o.x, 0, p.pos.z - o.z); } }
      } else if (st === 'cower') {   // recroquevillé, mains sur la tête, puis fuite
        if (p.t <= 0) { p.state = 'flee'; p.t = 5 + Math.random() * 3; this.rectPos(p, o); p.off.set(p.pos.x - o.x, 0, p.pos.z - o.z); }
      }
      else if (st === 'chat') {
        if (p.t <= 0) { p.state = 'walk'; this.rectPos(p, o); p.off.set(p.pos.x - o.x, 0, p.pos.z - o.z); }
        p.yawT = Math.atan2(p.chatC.x - p.pos.x, p.chatC.z - p.pos.z);
      } else if (st === 'sit') {
        if (p.t <= 0) { p.seat.taken = false; p.seat = null; p.state = 'walk'; this.rectPos(p, o); p.off.set(p.pos.x - o.x, 0, p.pos.z - o.z); }
      } else if (st === 'dodge') {
        p.pos.x += p.dv.x * dt; p.pos.z += p.dv.z * dt; sp = 4.2; moving = 1; p.yawT = Math.atan2(p.dv.x, p.dv.z); pedOutOfBld(p.pos);
        if (p.t <= 0 && !Minds.afterDodge(p, o)) { this.rejoin(p, o); p.state = 'flee'; p.t = 4; }
        p.pos.y = World.heightAt(p.pos.x, p.pos.z);
      } else if (st === 'rag') {
        const ph = Rag.step(p, dt);
        if (ph === 'lie' && !p.rag.pan) { p.rag.pan = true; this.panic(p.pos.x, p.pos.z, 14); }   // les témoins proches du point de chute s'enfuient
        if (ph === 'done') { p.rag = null; p.fall = 0; this.rejoin(p, o); p.state = 'flee'; p.t = 6; }
      } else if (st === 'down') {
        p.fall = Math.min(1, p.fall + dt * 3.2);
        p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt; p.vel.multiplyScalar(Math.exp(-dt * 3.5));
        p.pos.y = World.heightAt(p.pos.x, p.pos.z);
        if (p.t <= 0) { p.state = 'getup'; p.t = 1.1; }
      } else if (st === 'getup') {
        p.fall = Math.max(0, p.fall - dt * 1.1);
        if (p.t <= 0) { p.fall = 0; this.rejoin(p, o); p.state = 'flee'; p.t = 6; }
      }
      if (p.state === 'walk' || p.state === 'flee') {
        // évitement : décalage latéral si quelqu'un est juste devant
        const fx = Math.sin(p.yawT || 0), fz = Math.cos(p.yawT || 0);
        for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) {
          const a = grid.get(Math.floor(p.pos.x / 3 + gx) * 7919 + Math.floor(p.pos.z / 3 + gz)); if (!a) continue;
          for (const q of a) {
            if (q === p) continue;
            const dx = q.pos.x - p.pos.x, dz = q.pos.z - p.pos.z, fw = dx * fx + dz * fz, lt = dx * fz - dz * fx;
            if (fw > 0 && fw < 1.8 && Math.abs(lt) < 0.62) { const s = lt > 0 ? -1 : 1; p.av.x += fz * s * 1.1 * dt; p.av.z += -fx * s * 1.1 * dt; }
          }
        }
        if (p.av.lengthSq() > 0.75 * 0.75) p.av.setLength(0.75);
      }
      // v44 : personne ne traverse personne : séparation des corps proches (moitié chacun)
      if (p.state !== 'rag' && p.state !== 'down' && p.state !== 'sit' && p.state !== 'getup') {
        const gx0 = Math.floor(p.pos.x / 3), gz0 = Math.floor(p.pos.z / 3);
        for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) {
          const a = grid.get((gx0 + gx) * 7919 + gz0 + gz); if (!a) continue;
          for (const q of a) {
            if (q === p || q.state === 'rag' || q.state === 'down') continue;
            const dx = p.pos.x - q.pos.x, dz = p.pos.z - q.pos.z, d2 = dx * dx + dz * dz;
            if (d2 >= 0.46 * 0.46 || d2 < 1e-6) continue;
            const d = Math.sqrt(d2), k = (0.46 - d) * 0.5 / d; this.shove(p, dx * k, dz * k);
          }
        }
      }
      // v44 : corps solides : contact avec la carrosserie (rectangle orienté de la voiture), réaction selon la vitesse d'impact
      if (p.state !== 'down' && p.state !== 'getup' && p.state !== 'rag') {
        // poussée hors des obstacles du trottoir (lampadaires, poubelles, bornes, voitures garées…), une image sur deux
        if (p.near && ((p.uid + this.frameK) & 1) === 0) {
          const L = Collide.query(p.pos.x, p.pos.z, 0.4, this._colTmp || (this._colTmp = []));
          for (const c of L) {
            if (c.type === 'bld' || c.type === 'wall' || c.y0 > p.pos.y + 1.4 || c.y1 < p.pos.y + 0.2) continue;
            const qx = clamp(p.pos.x, c.minX, c.maxX), qz = clamp(p.pos.z, c.minZ, c.maxZ), ex = p.pos.x - qx, ez = p.pos.z - qz, e2 = ex * ex + ez * ez, r0 = 0.28;
            if (e2 >= r0 * r0) continue;
            let px2 = 0, pz2 = 0;
            if (e2 < 1e-8) { const l = p.pos.x - c.minX, rr = c.maxX - p.pos.x, b = p.pos.z - c.minZ, t2 = c.maxZ - p.pos.z, m = Math.min(l, rr, b, t2); if (m === l) px2 = -(l + r0); else if (m === rr) px2 = rr + r0; else if (m === b) pz2 = -(b + r0); else pz2 = t2 + r0; }
            else { const e = Math.sqrt(e2); px2 = ex / e * (r0 - e); pz2 = ez / e * (r0 - e); }
            this.shove(p, px2, pz2);
          }
        }
        for (const d of dangers) {
          const vsp = Math.hypot(d.vel.x, d.vel.z);
          const rx = p.pos.x - d.pos.x, rz = p.pos.z - d.pos.z;
          if (Math.abs(rx) > 7 || Math.abs(rz) > 7 || Math.abs(p.pos.y - d.pos.y) > 1.5) continue;
          const sy = Math.sin(d.yaw), cy = Math.cos(d.yaw), lz = rx * sy + rz * cy, lx = -rx * cy + rz * sy;
          const hl = (d.L || d.len || (d.reach ? (d.reach - 0.5) * 2 : 4.5)) / 2 + 0.26, hw = (d.W || (d.rad ? d.rad * 2 : 1.9)) / 2 + 0.26;
          if (Math.abs(lz) >= hl || Math.abs(lx) >= hw) continue;
          // normale de sortie : face la plus proche ; vitesse d'impact = vitesse de la voiture le long de cette normale
          let nx, nz, pen; const pzl = hl - Math.abs(lz), pxl = hw - Math.abs(lx);
          if (pzl < pxl) { const sg = lz >= 0 ? 1 : -1; nx = sy * sg; nz = cy * sg; pen = pzl; } else { const sg = lx >= 0 ? 1 : -1; nx = -cy * sg; nz = sy * sg; pen = pxl; }
          const vimp = d.vel.x * nx + d.vel.z * nz + (d.w || 0) * 0;
          if (p.seat) { p.seat.taken = false; p.seat = null; }
          if (vimp > 4.5) {   // renversé ou fauché (projeté sur le capot au-delà de ~25 km/h)
            p.state = 'rag'; p.wps = null; Rag.hit(p, d.vel, vsp);
            if (ctx.onPedHit) ctx.onPedHit(p, d, vsp);
            this.panic(p.pos.x, p.pos.z, 18);
            if (d.mass) { const k = Math.min(0.08, 80 / d.mass); d.vel.x *= 1 - k; d.vel.z *= 1 - k; }
            break;
          }
          this.shove(p, nx * pen, nz * pen);
          if (vimp > 1.4) {   // bousculé : il tombe, glisse un peu et se relève
            p.state = 'down'; p.wps = null; p.fall = p.fall || 0; p.t = 1.3 + Math.random() * 1.2;
            p.vel = p.vel || new THREE.Vector3(); p.vel.set(nx * vimp * 0.9 + d.vel.x * 0.25, 0, nz * vimp * 0.9 + d.vel.z * 0.25);
            if (vimp > 2.5 && ctx.onPedHit) ctx.onPedHit(p, d, vimp);
            this.panic(p.pos.x, p.pos.z, 9);
            if (typeof Minds !== 'undefined') { Minds.remember(p, d === ctx.playerCar ? 'le joueur l\'a fait tomber avec sa voiture' : 'une voiture l\'a fait tomber'); Minds.sayPick(p, 'nearmiss'); }
            break;
          }
          if (vimp > 0.3 && typeof Minds !== 'undefined' && !(p._carBumpT > Peds.t)) { p._carBumpT = Peds.t + 3; Minds.sayPick(p, 'bump'); if (d === ctx.playerCar) Minds.mind(p).anger += 0.3; }
        }
      }
      if (p.state !== 'down' && p.state !== 'getup' && p.state !== 'rag') for (const d of dangers) {
        const vsp = Math.hypot(d.vel.x, d.vel.z);
        const rx = p.pos.x - d.pos.x, rz = p.pos.z - d.pos.z, dist = Math.hypot(rx, rz);
        if (vsp < 3 || dist > 18 || p.state === 'dodge' || p.state === 'sit') continue;
        const tc = (rx * d.vel.x + rz * d.vel.z) / (vsp * vsp);
        if (tc < 0 || tc > 1.5) continue;
        const cx = rx - d.vel.x * tc, cz = rz - d.vel.z * tc;
        if (Math.hypot(cx, cz) < 2.6) {
          // temps de réaction humain avant l'esquive
          if (p.react === undefined || p.react === null) p.react = (0.25 + Math.random() * 0.35) * (p.textWalk ? 2.2 : 1) * (p.app.elder ? 1.6 : 1);
          p.react -= dt; if (p.react > 0) continue; p.react = null;
          const nx = -d.vel.z / vsp, nz = d.vel.x / vsp, sg = (cx * nx + cz * nz) >= 0 ? 1 : -1;
          if (p.seat) { p.seat.taken = false; p.seat = null; }
          if (d === ctx.playerCar) Minds.nearMiss(p, d);   // v42 : frôlé par le joueur → colère ou frayeur
          p.state = 'dodge'; p.t = 0.75; p.dv = { x: nx * sg * 4.2, z: nz * sg * 4.2 }; p.wps = null;
          break;
        }
      }
      // klaxon : les passants proches sursautent
      if (ctx.horn && pl && !p.hornSeen && (p.state === 'walk' || p.state === 'idle' || p.state === 'chat')) {
        if (Math.hypot(pl.x - p.pos.x, pl.z - p.pos.z) < 14) { p.hornSeen = true; if (R() < 0.3) { if (p.state === 'chat') this.rectPos(p, o), p.off.set(p.pos.x - o.x, 0, p.pos.z - o.z); p.state = 'flee'; p.t = 2.5; } }
      }
      if (!ctx.horn) p.hornSeen = false;
      // regard : suit le joueur s'il est proche
      let hy = 0;
      if (pl && p.state !== 'down' && p.state !== 'getup' && p.state !== 'rag') {
        const dx = pl.x - p.pos.x, dz = pl.z - p.pos.z, d = Math.hypot(dx, dz);
        if (d < 11 && d > 0.5) hy = clamp(wrapAngle(Math.atan2(dx, dz) - p.yaw), -1.1, 1.1);
      }
      p.headYaw = lerp(p.headYaw, hy, damp(4, dt));
      if (p.yawT !== undefined && p.state !== 'down' && p.state !== 'getup' && p.state !== 'sit' && p.state !== 'rag') p.yaw = lerpAngle(p.yaw, p.yawT, damp(p.state === 'dodge' ? 14 : 7, dt));
      // gestes de conversation
      if (p.state === 'chat') { p.gT -= dt; if (p.gT < 0) { p.gT = 1.5 + Math.random() * 5; p.gOn = 1 + Math.random() * 1.5; } if (p.gOn > 0) p.gOn -= dt; p.gesture = lerp(p.gesture, p.gOn > 0 ? 1 : 0, damp(4, dt)); }
      else p.gesture = lerp(p.gesture, 0, damp(4, dt));
      // animation
      // vitesse d'animation lissée : on accélère en ~0,3 s, on s'arrête en ~0,4 s (pas de pose qui saute)
      { const tgt = moving ? sp : 0; p.amp = lerp(p.amp, tgt, damp(tgt > p.amp ? 6 : 5, dt)); if (p.amp < 0.02 && !moving) p.amp = 0; }
      if (p.amp > 0.03) p.phase += dt * gaitRate(p.amp, p.app.height, p.app.stride);
      p.vx = moving ? (p.pos.x - (p._lx === undefined ? p.pos.x : p._lx)) / Math.max(dt, 1e-3) : 0; p.vz = moving ? (p.pos.z - (p._lz === undefined ? p.pos.z : p._lz)) / Math.max(dt, 1e-3) : 0; p._lx = p.pos.x; p._lz = p.pos.z;
      P.x = p.pos.x; P.y = p.pos.y; P.z = p.pos.z; P.yaw = p.yaw; P.fall = p.fall; P.phase = p.phase; P.speed = p.amp;
      P.mode = p.state === 'sit' ? 'sit' : (p.state === 'down' || p.state === 'getup') ? 'idle' : (p.amp > 0.06) ? 'walk' : (p.state === 'chat' ? 'chat' : (p.app.phone && p.state !== 'wait' ? 'text' : 'idle'));
      P.headYaw = p.headYaw; P.gesture = p.gesture; P.t = this.t + p.uid * 1.7; P.lean = 0; P.nod = p.state === 'chat' ? Math.sin(this.t * 2.3 + p.uid) * 0.05 : 0;
      P.textWalk = p.textWalk && p.state === 'walk';
      p.cw = lerp(p.cw || 0, p.state === 'cower' ? 1 : 0, damp(p.state === 'cower' ? 7 : 4, dt)); P.cower = p.cw;
      if (p.state === 'startle' || p.state === 'cower') P.mode = 'idle';
      if (p.state === 'rag') { Rag.toPose(P, p); P.mode = 'idle'; P.speed = 0; } else P.rag = null;
      Minds.pose(p, P, dt);
      // niveau de détail : modèle complet près de la caméra, allégé au-delà
      if (ctx.camPos) {
        const dc = Math.hypot(p.pos.x - ctx.camPos.x, p.pos.z - ctx.camPos.z);
        const want = p.near ? dc < this.nearR + 5 : dc < this.nearR;
        if (want !== !!p.near) {
          const to = want ? this.crowd : this.crowdLo, ns = to.alloc(p.app);
          if (ns >= 0) { (p.near ? this.crowd : this.crowdLo).release(p.slot); p.slot = ns; p.near = want; }
        }
      }
      if (!skipPose(p)) poseHuman(p.near ? this.crowd : this.crowdLo, p.slot, p.app, P);
    }
    this.crowd.commit(); this.crowdLo.commit();
  },
  /* revient sur la ligne de marche après une esquive */
  /* v44 : change l'apparence d'un passant (conducteur qui descend de sa voiture) */
  reskin(p, app) { const cr = p.near ? this.crowd : this.crowdLo; cr.release(p.slot); const s2 = cr.alloc(app); if (s2 >= 0) { p.slot = s2; p.app = app; } else p.slot = cr.alloc(p.app); },
  /* v44 : déplace un passant (sur un trajet de trottoir, le décalage est gardé pour l'image suivante) */
  shove(p, x, z) {
    p.pos.x += x; p.pos.z += z;
    if ((p.state === 'walk' || p.state === 'flee') && p.off) { p.off.x += x; p.off.z += z; if (p.off.lengthSq() > 9) p.off.setLength(3); }
  },
  rejoin(p, o) {
    const plan = World.blockPlan(Math.floor(p.pos.x / B), Math.floor(p.pos.z / B));
    if (plan && plan !== p.plan) this.setBlock(p, plan, p.lo);
    p.p = this.rectParam(p.rect, p.pos.x, p.pos.z); this.rectPos(p, o);
    p.off.set(p.pos.x - o.x, 0, p.pos.z - o.z); if (p.off.length() > 3) p.off.setLength(3);
    p.wps = null;
  },
};

/* ------------------------- police & recherche ------------------------- */
const POLICE_SPEC = { mass: 1850, maxT: 600, I: 3300, L: 2.88, a: 1.42, b: 1.46, drag: 0.4, gears: [3.0, 2.2, 1.65, 1.3, 1.05, 0.86], upRpm: 6800, redline: 7200, downRpm: 3000, rad: 0.98, circles: [1.55, 0, -1.55], maxSteer: 0.62, wheelR: 0.355 };
/* v25 : niveau de recherche façon GTA — les étoiles dépendent de la GRAVITÉ du crime, pas d'un cumul de points.
   Un petit délit ne dépasse jamais 1 étoile ; tirer sur des passants : 2 ; s'en prendre à la police : 3 ;
   4 et 5 étoiles seulement si l'on continue à attaquer la police. Sans policier témoin, un passant appelle
   (quelques secondes plus tard) et la recherche est plafonnée à 2 étoiles. */
const CRIMES = {
  minor: { star: 0, heat: 6 },          // mobilier renversé, voiture garée heurtée, vitrine
  reckless: { star: 1, heat: 18, seenOnly: true },   // percuter une voiture devant la police
  bumpCop: { star: 1, heat: 15, seenOnly: true },    // accrocher une voiture de police
  theft: { star: 1, heat: 25 },         // voler une voiture garée
  carjack: { star: 1, heat: 35 },       // sortir un conducteur de sa voiture
  gunfire: { star: 1, heat: 12 },       // coups de feu en ville
  shootCar: { star: 1, heat: 20 },      // tirer sur une voiture
  pedHit: { star: 1, heat: 40 },        // renverser un passant
  hitRun: { star: 1, heat: 22 },        // v30 : délit de fuite après un gros accident (un témoin appelle)
  shootCiv: { star: 2, heat: 60 },      // tirer sur un passant
  ramCop: { star: 2, heat: 45, seenOnly: true },     // percuter violemment la police
  hitCop: { star: 2, heat: 60, seenOnly: true },     // renverser un policier
  shootCop: { star: 3, heat: 80, cop: 1 },           // tirer sur la police
  killCop: { star: 3, heat: 140, cop: 3 },           // neutraliser un policier
};
const Wanted = {
  stars: 0, heat: 0, lostT: 0, seenNow: false, lastSeen: null, recent: 0, reportT: 0, bustT: 0, pursuitT: 0, busted: false,
  levels: [0, 1, 110, 240, 420, 650],   // conservé pour les missions et les tests (plus utilisé pour monter)
  minorHeat: 0, pending: 0, pendingPos: null, copScore: 0, gunT: 0, log: [],
  zoneR() { return 90 + this.stars * 15; },   // v30 : zone de recherche (cercle sur la carte) autour du dernier point repéré
  lostTime(s) { return 7 + (Math.max(1, s) - 1) * 6; },   // hors de vue : 7 s à 1 étoile … 31 s à 5 étoiles
  /* v30 : champ de vision façon GTA V — devant soi (cône), ou tout près (on t'entend, on te sent) ; jamais à travers un mur */
  inView(sx, sz, yaw, px, pz, r, half) {
    const dx = px - sx, dz = pz - sz, d = Math.hypot(dx, dz);
    if (d > r) return false;
    if (d > 14 && (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / (d || 1) < Math.cos(half)) return false;
    return !Collide.blocked(sx, sz, px, pz, 3);
  },
  /* un policier (en voiture ou à pied) voit-il ce point ? (cônes de vision) */
  copsSee(pos, r = 70) {
    if (!pos) return false;
    if (this.cover && this._pp && Math.hypot(pos.x - this._pp.x, pos.z - this._pp.z) < 3) r = Math.min(r, 14);   // caché (tunnel, parking couvert)
    for (const u of Police.units) { if (u.mode === 'leave') continue; if (this.inView(u.veh.pos.x, u.veh.pos.z, u.veh.yaw, pos.x, pos.z, r, 1.0)) return true; }
    if (typeof Officers !== 'undefined') for (const o of Officers.list) { if (o.state === 'rag') continue; if (this.inView(o.pos.x, o.pos.z, o.yaw || 0, pos.x, pos.z, r * 0.8, 1.2)) return true; }
    for (const c of Traffic.cars) if (c.kind === 'patrol' && this.inView(c.pos.x, c.pos.z, c.yaw, pos.x, pos.z, r * 0.8, 0.95)) return true;
    return false;
  },
  /* témoins (passants, conducteurs) autour d'un point : sans témoin, personne n'appelle la police */
  witness(pos, r = 45) {
    if (typeof Peds !== 'undefined') for (const p of Peds.list) { if (p === this._victim || p.state === 'rag' || p.state === 'getup') continue; if (Math.abs(p.pos.x - pos.x) < r && Math.abs(p.pos.z - pos.z) < r && Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z) < r) return true; }
    for (const c of Traffic.cars) { if (c.parked || c.kind === 'patrol') continue; if (Math.hypot(c.pos.x - pos.x, c.pos.z - pos.z) < r * 0.8) return true; }
    return false;
  },
  /* crime commis : kind (voir CRIMES), seen (true/false, ou undefined → la police regarde-t-elle ?), pos */
  report(kind, seen, pos) {
    const C = CRIMES[kind]; if (!C) return;
    pos = pos || this._pp; if (seen === undefined) seen = this.copsSee(pos);
    this.heat += C.heat; this.recent += C.heat;
    if (typeof Minds !== 'undefined' && pos && kind !== 'minor' && kind !== 'reckless' && kind !== 'bumpCop') Minds.witness(pos.x, pos.z, kind === 'pedHit' || kind === 'hitCop' ? 'hit' : /gun|shoot/.test(kind) ? 'gunfire' : kind === 'hitRun' ? 'crash' : kind, kind === 'gunfire' ? 40 : 30);
    if (this.log.length > 30) this.log.shift(); this.log.push({ kind, seen, s0: this.stars });
    if (C.star === 0) { this.minorHeat += C.heat; if (seen && this.minorHeat > 24 && this.stars === 0) this.raise(1); return; }
    if (seen) {
      let target = Math.max(this.stars, C.star);
      if (C.cop && this.stars >= 3) {   // continuer à s'en prendre à la police : 4 puis 5 étoiles
        this.copScore += C.cop;
        if (this.copScore >= 18) target = 5; else if (this.copScore >= 6) target = Math.max(target, 4);
      } else if (C.cop) this.copScore += C.cop * 0.5;
      this.raise(target);
      if (this.stars > 0) this.lastSeen = { x: pos.x, z: pos.z, vx: 0, vz: 0 };
    } else if (!C.seenOnly) {
      // personne de la police n'a vu : un témoin appelle (en ville), au plus 2 étoiles
      if (World.urb(pos.x, pos.z) < S_EDGE + 120 && (kind === 'gunfire' || kind === 'shootCiv' || this.witness(pos))) {   // v30 : il faut un témoin (les coups de feu s'entendent de loin)
        const t = Math.min(2, C.star);
        if (t > this.stars && t > this.pending) { this.pending = t; this.pendingPos = { x: pos.x, z: pos.z }; if (this.reportT <= 0) this.reportT = 4 + Math.random() * 3; }
      }
    }
  },
  /* coups de feu : un signalement toutes les 3 s au plus (sinon chaque balle comptait) */
  gunfire(pos, seen) { if (this.gunT > 0) return; this.gunT = 3; this.report('gunfire', seen, pos); },
  /* compatibilité : ancien appel par montant */
  crime(amount, seenByPolice) { this.report(amount >= 100 ? 'killCop' : amount >= 60 ? 'shootCiv' : amount >= 25 ? 'theft' : amount >= 12 ? 'reckless' : 'minor', seenByPolice); },
  raise(min) {
    min = Math.min(5, min);
    if (this.stars < min) {
      if (this.stars === 0) { this.lostT = -12; this.lastSeen = this._pp ? { x: this._pp.x, z: this._pp.z } : null; } else this.lostT = Math.min(this.lostT, -4);
      const up = this.stars > 0; this.stars = min; this.pursuitT = 0;
      UIHooks.toast(min === 1 && !up ? 'La police te recherche' : 'Niveau de recherche : ' + min + (min >= 3 ? ' — la police ouvre le feu' : ''));
    } else this.lostT = Math.min(this.lostT, 0);
  },
  clear(msg) { this.lastSeen = null; this.stars = 0; this.heat = 0; this.recent = 0; this.lostT = 0; this.reportT = 0; this.pursuitT = 0; this.minorHeat = 0; this.pending = 0; this.copScore = 0; if (msg) UIHooks.toast(msg); },
  /* v30 : délit de fuite — après un gros choc avec une voiture, partir sans s'arrêter alors que quelqu'un a vu */
  crash(pos, impact) { if (impact < 8 || this.hitRun) return; this.hitRun = { x: pos.x, z: pos.z, t: 0 }; },
  /* v30 : changer de voiture hors de vue de la police : on perd ta trace plus vite */
  swapCar() { if (this.stars > 0 && !this.seenNow && this.lostT > 0) { this.lostT += this.lostTime(this.stars) * 0.4; UIHooks.toast('Nouvelle voiture : la police cherche l\'ancienne'); } },
  update(dt, ctx) {
    this._pp = ctx.ppos;
    this.gunT -= dt;
    this.cover = !!(ctx.hidden || ctx.cover);
    if (this.hitRun) {
      const h = this.hitRun; h.t += dt;
      const d = Math.hypot(ctx.ppos.x - h.x, ctx.ppos.z - h.z);
      if (d > 40 && h.t < 12) { this.hitRun = null; if (this.witness(h, 40)) this.report('hitRun', undefined, h); }
      else if (h.t > 12 || (ctx.pspeed < 1 && d < 15 && h.t > 3)) this.hitRun = null;   // on s'est arrêté : pas de délit de fuite
    }
    if (this.stars > 0 && (!this.lastSeen || this.lostT < 0)) this.lastSeen = { x: ctx.ppos.x, z: ctx.ppos.z, vx: ctx.pvel.x, vz: ctx.pvel.z };
    this.recent *= Math.exp(-dt / 25); this.minorHeat *= Math.exp(-dt / 40); this.copScore *= Math.exp(-dt / 120);
    // appel d'un témoin
    if (this.pending > 0) {
      this.reportT -= dt;
      if (this.reportT <= 0) {
        if (this.pending > this.stars) { const was = this.stars; this.raise(this.pending); if (this.pendingPos) this.lastSeen = { x: this.pendingPos.x, z: this.pendingPos.z, vx: 0, vz: 0 }; if (was === 0) UIHooks.toast('Un témoin a appelé la police'); }
        this.pending = 0; this.reportT = 0;
      }
    }
    if (this.stars === 0) { this.heat = Math.max(0, this.heat - dt * 2); return; }
    this.heat = Math.max(this.heat, this.levels[this.stars]);
    if (this.seenNow) {
      this.lostT = Math.min(this.lostT, -2.5); this.lastSeen = { x: ctx.ppos.x, z: ctx.ppos.z, vx: ctx.pvel.x, vz: ctx.pvel.z };
      this.pursuitT += dt;
      // fuir longtemps à 1 étoile (refus d'obtempérer) : 2 étoiles ; jamais plus par la seule poursuite
      if (this.pursuitT > 70 && this.stars === 1) { this.pursuitT = 0; this.raise(2); }
    } else {
      let near = false; for (const u of Police.units) if (u.mode !== 'leave' && u.veh.pos.distanceTo(ctx.ppos) < 45) near = true;
      // il faut s'éloigner du dernier point repéré (ou se cacher dans un bâtiment) pour semer la police
      const ls = this.lastSeen, away = !ls || this.cover || Math.hypot(ctx.ppos.x - ls.x, ctx.ppos.z - ls.z) > this.zoneR();
      if (!near || this.cover) this.lostT += dt * (this.cover ? 1.6 : away || this.lostT < 0 ? 1 : 0.15);   // v30 : caché (tunnel, parking couvert, bâtiment) : on te perd plus vite
      if (this.lostT > this.lostTime(this.stars)) this.clear('Tu as semé la police');
    }
    // l'arrestation n'est plus automatique : ce sont les agents à pied qui viennent t'interpeller (voir Arrest)
  },
};
const UIHooks = { toast() {}, busted() {} };

class PoliceUnit {
  constructor(x, z, yaw, mesh) {
    this.veh = new Vehicle(POLICE_SPEC); this.veh.setPose(x, z, yaw);
    this.veh.kind = 'police'; this.veh.len = 5.05; this.veh.W = 1.95; this.veh.reach = 2.8; this.veh.unit = this;
    this.mesh = mesh || makePoliceCar(true, Math.floor(Math.random() * 10)).group;
    setPoliceLights(this.mesh, true);
    this.mode = 'chase'; this.role = 'chase'; this.stuckT = 0; this.revT = 0; this.revSteer = 0; this.losT = Math.random() * 0.25; this.sees = false;
    this.wp = null; this.prev = null; this.leaveT = 0; this.searchPt = null; this.pitT = 0; this.pitCd = 4;
  }
  /* itinéraire A* sur le graphe des rues (nœuds = points de grille reliés par des segments de route) */
  plan(gx, gz) {
    const v = this.veh.pos, f = fwdOf(this.veh.yaw), fx = f.x, fz = f.z;
    const r = World.roadAt(v.x, v.z);
    let starts;
    if (r && r.axis === 0) { const zA = Math.floor(v.z / B), zB = zA + 1; starts = [[r.line, zA], [r.line, zB]]; }
    else if (r) { const xA = Math.floor(v.x / B), xB = xA + 1; starts = [[xA, r.line], [xB, r.line]]; }
    else starts = [[Math.round(v.x / B), Math.round(v.z / B)]];
    // ordonner : le nœud devant d'abord (demi-tour coûteux)
    const sc = (n) => { const dx = n[0] * B - v.x, dz = n[1] * B - v.z; return (dx * fx + dz * fz) > -2 ? 0 : 140; };
    const rg = World.roadAt(gx, gz);
    let goal = rg ? (rg.axis === 0 ? [rg.line, Math.round(gz / B)] : [Math.round(gx / B), rg.line]) : [Math.round(gx / B), Math.round(gz / B)];
    const ok = (i, j) => World.segExists(i, j, 0); // segment vertical (ligne x=i, de j à j+1)
    const okH = (i, j) => World.segExists(j, i, 1); // segment horizontal (ligne z=j, de i à i+1)
    const key = (i, j) => i * 100003 + j;
    const open = [], g = new Map(), from = new Map();
    for (const st of starts) { const c = sc(st) + Math.hypot(st[0] * B - v.x, st[1] * B - v.z); g.set(key(st[0], st[1]), c); open.push([c + (Math.abs(st[0] - goal[0]) + Math.abs(st[1] - goal[1])) * B, st[0], st[1]]); }
    let found = null, it = 0;
    while (open.length && it++ < 2500) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
      const [, i, j] = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      if (i === goal[0] && j === goal[1]) { found = [i, j]; break; }
      const gc = g.get(key(i, j));
      const nb = [];
      if (ok(i, j)) nb.push([i, j + 1]); if (ok(i, j - 1)) nb.push([i, j - 1]);
      if (okH(i, j)) nb.push([i + 1, j]); if (okH(i - 1, j)) nb.push([i - 1, j]);
      for (const [ni, nj] of nb) {
        if (Math.abs(ni - goal[0]) > 45 || Math.abs(nj - goal[1]) > 45) continue;
        const k2 = key(ni, nj), c2 = gc + B;
        if (g.has(k2) && g.get(k2) <= c2) continue;
        g.set(k2, c2); from.set(k2, [i, j]);
        open.push([c2 + (Math.abs(ni - goal[0]) + Math.abs(nj - goal[1])) * B, ni, nj]);
      }
    }
    const path = [];
    if (found) { let n = found; while (n) { path.push({ x: n[0] * B, z: n[1] * B }); n = from.get(key(n[0], n[1])); } path.reverse(); }
    else path.push({ x: goal[0] * B, z: goal[1] * B });
    path.push({ x: gx, z: gz, goal: true });
    this.path = path; this.planT = 1.2;
  }
  /* point visé : pure pursuit le long de l'itinéraire, décalé sur la voie de droite */
  nav(gx, gz, dt) {
    const v = this.veh.pos;
    this.planT = (this.planT || 0) - (dt || 0.016);
    if (!this.path || this.planT <= 0 || (this.goalPt && Math.hypot(this.goalPt.x - gx, this.goalPt.z - gz) > 40)) { this.plan(gx, gz); this.goalPt = { x: gx, z: gz }; }
    const P = this.path;
    P[P.length - 1].x = gx; P[P.length - 1].z = gz;
    while (P.length > 1 && Math.hypot(P[0].x - v.x, P[0].z - v.z) < 9) P.shift();
    // distance au prochain virage (vitesse d'approche)
    this.turnDist = 1e9;
    if (P.length > 2) {
      const d1x = P[1].x - P[0].x, d1z = P[1].z - P[0].z, d0x = P[0].x - v.x, d0z = P[0].z - v.z;
      const l1 = Math.hypot(d1x, d1z) || 1, l0 = Math.hypot(d0x, d0z) || 1;
      if ((d1x * d0x + d1z * d0z) / (l1 * l0) < 0.7) this.turnDist = l0;
    }
    const LA = 13 + this.veh.speed * 0.45;
    let px = v.x, pz = v.z, rem = LA, k = 0, tx = P[0].x, tz = P[0].z, dirx = 0, dirz = 1;
    while (k < P.length) {
      const dx = P[k].x - px, dz = P[k].z - pz, L = Math.hypot(dx, dz);
      if (L > 1e-3) { dirx = dx / L; dirz = dz / L; }
      if (L >= rem || P[k].goal) { const t = Math.min(rem, L); tx = px + dirx * t; tz = pz + dirz * t; break; }
      rem -= L; px = P[k].x; pz = P[k].z; tx = px; tz = pz; k++;
    }
    const lane = this.urgent ? 1.0 : (World.urb(tx, tz) > S_EDGE ? 2.0 : 2.6);
    if (!(P[k] && P[k].goal && Math.hypot(gx - v.x, gz - v.z) < 40)) { tx += -dirz * lane; tz += dirx * lane; }
    return { x: tx, z: tz };
  }
  update(dt, ctx) {
    const v = this.veh, P = ctx.ppos, PV = ctx.pvel;
    const dist = Math.hypot(P.x - v.pos.x, P.z - v.pos.z);
    this.losT -= dt;
    if (this.losT <= 0) {   // v30 : en pleine poursuite (vu il y a moins de 2,5 s) on te suit des yeux ; sinon il faut entrer dans leur champ de vision
      this.losT = 0.25;
      const tracking = Wanted.stars > 0 && Wanted.lostT < 0;
      if (Wanted.cover && dist > 14) this.sees = false;
      else this.sees = tracking ? dist < 150 && !Collide.blocked(v.pos.x, v.pos.z, P.x, P.z, 3) : Wanted.inView(v.pos.x, v.pos.z, v.yaw, P.x, P.z, 110, 1.0);
    }
    if (this.sees && this.mode !== 'leave') Wanted.seenNow = true;
    let tx, tz, vd;
    this.urgent = this.mode === 'chase' && Wanted.stars > 0;
    if (this.mode === 'block') {
      v.control(0, 1, 0, true, dt, false);
      return;
    }
    if (this.mode === 'parked') { v.control(0, 1, 0, true, dt, false); return; }
    if (this.mode === 'leave') {
      if (!this.leavePt) { const a = Math.random() * 6.28; this.leavePt = { x: v.pos.x + Math.sin(a) * 600, z: v.pos.z + Math.cos(a) * 600 }; }
      const t = this.nav(this.leavePt.x, this.leavePt.z, dt); tx = t.x; tz = t.z; vd = 14;
      this.leaveT += dt;
    } else if (this.sees || dist < 28) {
      /* poursuite à vue façon « vraie police » : on suit, on encadre, on tente de faire partir la voiture
         en tête-à-queue en poussant l'arrière (manœuvre PIT), on bloque à l'arrêt — jamais de choc de face volontaire */
      const psp = ctx.pspeed, pyaw = (ctx.onFoot || psp > 3) && psp > 0.5 ? Math.atan2(PV.x, PV.z) : (typeof Game !== 'undefined' ? Game.player.yaw : 0);
      const pfx = Math.sin(pyaw), pfz = Math.cos(pyaw), prx = -pfz, prz = pfx;
      const ox = v.pos.x - P.x, oz = v.pos.z - P.z, lon = ox * pfx + oz * pfz, lat = ox * prx + oz * prz;
      if (!this.side || dist > 40) this.side = lat >= 0 ? 1 : -1;
      const vf = fwdOf(v.yaw), facing = vf.x * pfx + vf.z * pfz, sd = this.side;
      this.pitCd = (this.pitCd || 0) - dt;
      const Px = P.x + PV.x * 0.4, Pz = P.z + PV.z * 0.4;   // position anticipée
      if (ctx.onFoot || psp < 2.5) {
        // arrêt en biais près du joueur pour le bloquer ; les agents descendent (voir Officers)
        tx = P.x - pfx * 5.5 + prx * sd * 3.2; tz = P.z - pfz * 5.5 + prz * sd * 3.2;
        vd = dist < 9 ? 0 : clamp((dist - 7) * 0.9, 0, 16);
      } else if (facing < -0.35 && lon > 0) {
        // en face du joueur : on serre à droite et on ralentit pour le laisser passer, puis on fait demi-tour
        tx = v.pos.x + vf.x * 14 - vf.z * 6; tz = v.pos.z + vf.z * 14 + vf.x * 6; vd = dist < 40 ? 6 : 12;
      } else if (lon > 7) {
        // devant, dans le même sens : on ralentit devant lui pour l'encadrer
        tx = Px + pfx * 18 + prx * sd * 1.2; tz = Pz + pfz * 18 + prz * sd * 1.2; vd = Math.max(0, psp - 2.5);
      } else if (this.pitT > 0) {
        // PIT : on pousse le coin arrière du joueur vers l'intérieur
        this.pitT -= dt; tx = Px - pfx * 1.6 - prx * sd * 0.4; tz = Pz - pfz * 1.6 - prz * sd * 0.4; vd = psp + 4;
      } else {
        // derrière ou à côté : on colle le coin arrière, en décalé (jamais pare-chocs contre pare-chocs)
        const close = this.role === 'chase' && Wanted.stars >= 2, back = close ? 4.2 : (this.role === 'chase' ? 10 : 16), offL = close ? 2.5 : 2.2;
        tx = Px - pfx * back + prx * sd * offL; tz = Pz - pfz * back + prz * sd * offL;
        const err = lon + back;   // > 0 : trop en avant
        vd = Math.max(0, psp - clamp(err * 0.7, -12, 9));
        if (close && this.pitCd <= 0 && psp > 7 && psp < 38 && lon > -5.5 && lon < -0.5 && Math.abs(lat) > 1.4 && Math.abs(lat) < 3.8) { this.pitT = 1.0; this.pitCd = 8 + Math.random() * 6; }
      }
      this.turnDist = 1e9;
      this.searchPt = null;
    } else if (Wanted.lastSeen && Wanted.lostT < 0) {
      const g = Wanted.lastSeen, lead = this.role === 'intercept' ? clamp(dist / 25, 1, 6) : clamp(dist / 60, 0, 2.5);
      let gx = g.x + (g.vx || 0) * lead, gz = g.z + (g.vz || 0) * lead;
      // prise en tenaille : les unités de flanc arrivent par les rues parallèles, puis convergent
      if ((this.role === 'flankL' || this.role === 'flankR') && dist > 90) { const sp = Math.hypot(g.vx || 0, g.vz || 0) || 1, hx = (g.vx || 0) / sp, hz = (g.vz || 0) / sp, sd = this.role === 'flankL' ? 1 : -1; gx += hz * 70 * sd; gz += -hx * 70 * sd; }
      const t = this.nav(gx, gz, dt); tx = t.x; tz = t.z; vd = 48; this.searchPt = null;
    } else if (Wanted.lastSeen && this.role !== 'chase' && !this.searchPt && Math.hypot(Wanted.lastSeen.x - v.pos.x, Wanted.lastSeen.z - v.pos.z) > 60) {
      // bouclage : chaque unité tient un carrefour différent autour du dernier point repéré
      const g = Wanted.lastSeen, k = ['intercept', 'flankL', 'flankR'].indexOf(this.role), a = Math.atan2(g.vx || 0, g.vz || 1) + [0, Math.PI / 2, -Math.PI / 2][Math.max(0, k)];
      const cx = Math.round((g.x + Math.sin(a) * 170) / B) * B, cz = Math.round((g.z + Math.cos(a) * 170) / B) * B;
      const t = this.nav(cx, cz, dt); tx = t.x; tz = t.z; vd = Math.hypot(cx - v.pos.x, cz - v.pos.z) < 15 ? 0 : 30;
    } else if (Wanted.lastSeen) {
      const g = Wanted.lastSeen;
      if (Math.hypot(g.x - v.pos.x, g.z - v.pos.z) < 25 || this.searchPt) {
        if (!this.searchPt || Math.hypot(this.searchPt.x - v.pos.x, this.searchPt.z - v.pos.z) < 20) {
          const a = Math.random() * 6.28, r = 60 + Math.random() * 140;
          this.searchPt = { x: g.x + Math.sin(a) * r, z: g.z + Math.cos(a) * r };
        }
        const t = this.nav(this.searchPt.x, this.searchPt.z, dt); tx = t.x; tz = t.z; vd = 18;
      } else { const t = this.nav(g.x, g.z, dt); tx = t.x; tz = t.z; vd = 44; }
    } else { const t = this.nav(P.x, P.z, dt); tx = t.x; tz = t.z; vd = 44; }
    // rattrapage hors champ (le joueur ne le voit pas)
    v.boost = (!ctx.visible(v.pos) && dist > 160) ? 1.5 : 1.0;
    // évitement : dépasser les véhicules lents avec un dégagement suffisant
    this.avoidV = 1e9;
    {
      const f0 = fwdOf(v.yaw), fx0 = f0.x, fz0 = f0.z, rx0 = -fz0, rz0 = fx0;
      let shift = 0, nearest = 70;
      for (const o of ctx.obstacles) {
        if (o === v) continue;
        const ox = o.pos.x - v.pos.x, oz = o.pos.z - v.pos.z;
        const fw0 = ox * fx0 + oz * fz0; if (fw0 <= 1 || fw0 > 70) continue;
        const lt = ox * rx0 + oz * rz0; const need = (o.W || 1.9) / 2 + 1.0 + 1.1;
        if (Math.abs(lt) > need) continue;
        // côté de passage : à gauche (vers l'axe) sauf si l'obstacle est déjà à gauche
        const side = lt > 0.4 ? -1 : (lt < -0.4 ? 1 : -1);
        if (fw0 < nearest) { nearest = fw0; shift = side < 0 ? lt - need : lt + need; }
        const ov = o.vel ? (o.vel.x * fx0 + o.vel.z * fz0) : 0;
        // en intervention (sirène) on double par la voie d'en face : on ne ralentit que pour un obstacle tout proche
        if (!this.urgent || fw0 < 14) this.avoidV = Math.min(this.avoidV, Math.sqrt(Math.pow(Math.max(4, ov + 5), 2) + 2 * 6 * Math.max(0, fw0 - (this.urgent ? 4 : 7))));
      }
      if (shift) { const k = clamp(1.6 - nearest / 40, 0.2, 1); tx += rx0 * shift * k; tz += rz0 * shift * k; }
    }
    const f = fwdOf(v.yaw), dx = tx - v.pos.x, dz = tz - v.pos.z;
    const fw = dx * f.x + dz * f.z, lf = dx * f.z - dz * f.x;
    const ang = Math.atan2(lf, fw);
    const steer = clamp(-ang * 1.9 + v.w * 0.32, -1, 1);
    if (this.revT > 0) {
      this.revT -= dt;
      v.control(0.75, 0, this.revSteer, false, dt, true);
      return;
    }
    let vt = vd * clamp(1.25 - Math.abs(ang) * 0.85, 0.28, 1);
    // sécurité : choc frontal imminent avec le joueur → freinage
    { const rx2 = P.x - v.pos.x, rz2 = P.z - v.pos.z, d2 = Math.hypot(rx2, rz2), cv = ((v.vel.x - PV.x) * rx2 + (v.vel.z - PV.z) * rz2) / (d2 || 1), fv = fwdOf(v.yaw);
      if (d2 < 22 && cv > 6 && (fv.x * PV.x + fv.z * PV.z) < -2 && this.pitT <= 0) vt = Math.min(vt, 2); }
    if (vd > 0 && this.turnDist < 200) vt = Math.min(vt, Math.sqrt(64 + 2 * 6.5 * Math.max(0, this.turnDist - 9)));
    if (vd > 0) vt = Math.min(vt, this.avoidV);
    let thr = 0, brk = 0;
    if (vd === 0) brk = 1; else if (v.speed < vt) thr = clamp((vt - v.speed) / 5 + 0.35, 0, 1); else if (v.speed > vt + 3) brk = clamp((v.speed - vt) / 8, 0, 1);
    if (fw < 0 && Math.hypot(dx, dz) < 25 && v.speed < 7) { this.revT = 1.2; this.revSteer = -steer; }
    if (thr > 0.5 && v.speed < 1.2) this.stuckT += dt; else this.stuckT = Math.max(0, this.stuckT - dt);
    if (this.stuckT > 1.2) { this.stuckT = 0; this.revT = 1.7; this.revSteer = -Math.sign(steer || 1); }
    v.control(thr, brk, steer, false, dt, false);
  }
}
const POLICE_UNITS = [0, 1, 2, 4, 6, 8];   // v25 : voitures de police mobiles par étoile (avant : 2, 4, 6, 8, 11)
const Police = {
  units: [], scene: null, spawnT: 0, blockT: 0, maxUnits: 9,
  init(scene) {
    this.scene = scene;
    this.flashR = new THREE.PointLight(0xff2010, 0, 28, 2); this.flashB = new THREE.PointLight(0x2050ff, 0, 28, 2); scene.add(this.flashR, this.flashB);
    // projecteurs d'hélicoptère créés une fois (nombre de lumières constant)
    this.heliSpots = [0, 1].map(() => { const sp = new THREE.SpotLight(0xfff2dc, 0, 320, 0.12, 0.5, 1.1); scene.add(sp, sp.target); return sp; });
    this.helis = []; this.heliT = 0; this.spawnLog = [];
  },
  /* ---------------- hélicoptères (4 étoiles et plus) ---------------- */
  maxBldgNear(x, z, r) {
    let m = 0;
    for (let i = Math.floor((x - r) / B); i <= Math.floor((x + r) / B); i++) for (let j = Math.floor((z - r) / B); j <= Math.floor((z + r) / B); j++) {
      const p = World.blockPlan(i, j); if (!p) continue;
      if (p._maxH === undefined) { p._maxH = 0; for (const b of p.blds) p._maxH = Math.max(p._maxH, b.h); }
      m = Math.max(m, p._maxH);
    }
    return m;
  },
  heliUpdate(dt, ctx) {
    const want = Wanted.stars >= 5 ? 2 : Wanted.stars >= 4 ? 1 : 0;   // v25 : hélicoptère à partir de 4 étoiles
    const active = this.helis.filter(h => h.mode !== 'leave').length;
    this.heliT -= dt;
    if (active < want && this.heliT <= 0 && this.helis.length < 2) {
      const a = Math.atan2(ctx.pvel.x, ctx.pvel.z) + Math.PI + (Math.random() - 0.5) * 1.5;
      const x = ctx.ppos.x + Math.sin(a) * 650, z = ctx.ppos.z + Math.cos(a) * 650;
      const h = { mesh: makeHelicopter(), pos: new THREE.Vector3(x, World.heightAt(x, z) + 140, z), vel: new THREE.Vector3(), yaw: a + Math.PI, pitch: 0, roll: 0,
        mode: 'chase', orbit: Math.random() * 6.28, rotA: 0, tailA: 0, sees: false, losT: 0, spot: this.heliSpots.find(sp => !this.helis.some(o => o.spot === sp)) };
      this.scene.add(h.mesh); this.helis.push(h); this.heliT = 12;
      UIHooks.toast("Un hélicoptère de police arrive");
    }
    const P = ctx.ppos, V = ctx.pvel, psp = Math.hypot(V.x, V.z);
    for (let i = this.helis.length - 1; i >= 0; i--) {
      const h = this.helis[i];
      if (h.mode === 'chase' && (Wanted.stars < 4 || active > want)) { h.mode = 'leave'; h.leaveA = Math.random() * 6.28; }
      // cible
      let tx, tz, ty;
      if (h.mode === 'chase') {
        const px = P.x + V.x * 1.5, pz = P.z + V.z * 1.5;
        if (psp > 14) { const n = Math.max(psp, 1); tx = px - V.x / n * 35; tz = pz - V.z / n * 35; }
        else { h.orbit += dt * 0.16; const R = 42; tx = px + Math.cos(h.orbit) * R; tz = pz + Math.sin(h.orbit) * R; }
        const ahx = h.pos.x + h.vel.x * 3, ahz = h.pos.z + h.vel.z * 3; // anticipation : immeubles sur la trajectoire
        const clear = Math.max(48, Math.max(this.maxBldgNear(tx, tz, 25), this.maxBldgNear(h.pos.x, h.pos.z, 25), this.maxBldgNear(ahx, ahz, 30)) + 22);
        ty = Math.max(World.heightAt(tx, tz), WATER) + clear;
      } else {
        tx = h.pos.x + Math.sin(h.leaveA) * 400; tz = h.pos.z + Math.cos(h.leaveA) * 400; ty = h.pos.y + 30;
      }
      // vol : vitesse désirée, accélérations bornées
      const dx = tx - h.pos.x, dz = tz - h.pos.z, dy = ty - h.pos.y;
      const vmax = dy > 12 ? lerp(46, 10, clamp((dy - 12) / 30, 0, 1)) : 46; // on prend de l'altitude avant d'avancer vers une tour
      let dvx = dx * 0.55, dvz = dz * 0.55; const dl = Math.hypot(dvx, dvz); if (dl > vmax) { dvx *= vmax / dl; dvz *= vmax / dl; }
      const dvy = clamp(dy * 0.6, -6, 14);
      let ax = dvx - h.vel.x, az = dvz - h.vel.z; const al = Math.hypot(ax, az), amax = 7 * dt; if (al > amax) { ax *= amax / al; az *= amax / al; }
      h.vel.x += ax; h.vel.z += az; h.vel.y += clamp(dvy - h.vel.y, -4 * dt, 7 * dt);
      h.pos.addScaledVector(h.vel, dt);
      const gnd = Math.max(World.heightAt(h.pos.x, h.pos.z), WATER) + 20; if (h.pos.y < gnd) { h.pos.y = gnd; h.vel.y = Math.max(0, h.vel.y); }
      // attitude : cap, tangage et roulis d'après l'accélération
      const hsp = Math.hypot(h.vel.x, h.vel.z);
      const wantYaw = hsp > 9 ? Math.atan2(h.vel.x, h.vel.z) : Math.atan2(P.x - h.pos.x, P.z - h.pos.z);
      h.yaw += clamp(wrapAngle(wantYaw - h.yaw), -0.9 * dt, 0.9 * dt);
      const f = fwdOf(h.yaw), fx = f.x, fz = f.z, rx = Math.cos(h.yaw), rz = -Math.sin(h.yaw);
      const aF = (ax * fx + az * fz) / dt, aL = (ax * rx + az * rz) / dt, vF = h.vel.x * fx + h.vel.z * fz;
      h.pitch = lerp(h.pitch, clamp(aF * 0.035 + vF * 0.005, -0.3, 0.32), damp(2.5, dt));
      h.roll = lerp(h.roll, clamp(-aL * 0.05, -0.4, 0.4), damp(2.5, dt));
      const g = h.mesh, u = g.userData;
      g.position.copy(h.pos); g.rotation.set(h.pitch, h.yaw, h.roll, 'YXZ');
      h.rotA += dt * 40; h.tailA += dt * 140; u.rotor.rotation.y = h.rotA; u.tail.rotation.x = h.tailA;
      g.updateMatrixWorld(true);
      // détection depuis le ciel
      const hd = Math.hypot(P.x - h.pos.x, P.z - h.pos.z);
      h.losT -= dt;
      if (h.losT <= 0) { h.losT = 0.3; h.sees = h.mode === 'chase' && hd < 280 && !ctx.hidden && !ctx.cover && !Collide.blocked(h.pos.x, h.pos.z, P.x, P.z, (h.pos.y - P.y) * 0.65 + P.y); }
      if (h.sees) Wanted.seenNow = true;
      // projecteur + cône lumineux
      const sp = h.spot, lp = new THREE.Vector3(); u.spot.getWorldPosition(lp);
      const lit = h.mode === 'chase' && hd < 300 && !ctx.hidden && !ctx.cover;
      if (sp) { sp.position.copy(lp); sp.target.position.set(P.x, P.y, P.z); sp.target.updateMatrixWorld(); sp.intensity = lit ? 2 + Env.night * 9 : 0; }
      const L = lp.distanceTo(P);
      u.cone.position.copy(lp); u.cone.lookAt(P.x, P.y, P.z); u.cone.scale.set(L * 0.12, L * 0.12, L);
      u.cone.material.opacity = lit ? 0.05 + Env.night * 0.1 + Game.weather.rain * 0.05 : 0;
      u.cone.visible = lit;
      if (h.mode === 'leave' && (hd > 750 || h.pos.distanceTo(P) > 800)) { if (sp) sp.intensity = 0; this.scene.remove(g); this.helis.splice(i, 1); }
    }
    // feux à éclats
    if (PMat.strobe) PMat.strobe.emissiveIntensity = mod(Env.time, 1.2) < 0.06 ? 6 : 0;
    if (PMat.navRed) PMat.navRed.emissiveIntensity = mod(Env.time, 1.0) < 0.5 ? 2.5 : 0.6;
  },
  add(u) { this.units.push(u); this.scene.add(u.mesh); return u; },
  remove(u) { this.scene.remove(u.mesh); if (!u._wreck && u.mesh.userData.dmg && typeof CarDmg !== 'undefined') CarDmg.reset(u.mesh); const i = this.units.indexOf(u); if (i >= 0) this.units.splice(i, 1); if (typeof Officers !== 'undefined') for (const o of Officers.list) if (o.unit === u) { o.unit = null; o.state = 'leave'; o.t = 0; } },
  fromPatrol(c) {
    c._keepMesh = true; Traffic.remove(c);
    const u = new PoliceUnit(c.pos.x, c.pos.z, c.yaw, c.mesh); u.fromPatrol = true;
    u.veh.vel.copy(c.vel);
    return this.add(u);
  },
  findSpawn(ctx, ahead) {
    // renfort depuis un commissariat proche et hors de vue
    if (!ahead && Math.random() < (Wanted.stars >= 3 ? 0.35 : 0.6)) {   // v26 : à 3 étoiles et plus, renforts surtout par la route (directions variées)
      let best = null, bd = 1e9;
      for (const [, ch] of Streamer.chunks) for (const q of ch.pois) {
        if (q.t !== 'station') continue;
        const d = Math.hypot(q.exit.x - ctx.ppos.x, q.exit.z - ctx.ppos.z);
        if (d > 140 && d < 650 && d < bd && !ctx.visible(q.exit)) { bd = d; best = q; }
      }
      if (best) {
        const e = best.exit, alongZ = Math.abs(Math.sin(e.yaw)) > 0.5;
        const yaw = alongZ ? (ctx.ppos.z > e.z ? 0 : Math.PI) : (ctx.ppos.x > e.x ? Math.PI / 2 : -Math.PI / 2);
        let clash = false; for (const u of this.units) if (Math.hypot(u.veh.pos.x - e.x, u.veh.pos.z - e.z) < 8) clash = true;
        if (!clash) return { x: e.x, z: e.z, yaw, station: true };
      }
    }
    const h = Math.atan2(ctx.pvel.x, ctx.pvel.z), moving = ctx.pspeed > 4;
    // secteur d'arrivée le moins couvert (derrière, devant, gauche, droite) : la réponse vient de plusieurs directions
    const sectorAng = [Math.PI, 0, Math.PI / 2, -Math.PI / 2];
    const cnt = [0, 0, 0, 0];
    for (const u of this.units) { if (u.mode === 'leave') continue; const a = Math.atan2(u.veh.pos.x - ctx.ppos.x, u.veh.pos.z - ctx.ppos.z) - h; let best = 0, bd = 9; sectorAng.forEach((s, k) => { const d = Math.abs(wrapAngle(a - s)); if (d < bd) { bd = d; best = k; } }); cnt[best]++; }
    // ordre d'essai : secteur le moins couvert d'abord, puis les autres (si un secteur est entièrement visible, on passe au suivant)
    const order = [0, 1, 2, 3].sort((a, b) => (cnt[a] - cnt[b]) || ((a === (ahead ? 1 : 0) ? -1 : 0) - (b === (ahead ? 1 : 0) ? -1 : 0)) || (((a - this.units.length) & 3) - ((b - this.units.length) & 3)));
    this.spawnTries = (this.spawnTries || 0) + 1;
    for (let oi = 0; oi < 4; oi++) {
      let sec = order[oi]; if (!moving && sec === 1) continue;
      for (let t = 0; t < 8; t++) {
        const ang = (moving ? h : Math.atan2(ctx.ppos.x, ctx.ppos.z)) + sectorAng[sec] + (Math.random() - 0.5) * (t < 5 ? 0.9 : 1.6);
        const dist = moving ? 230 + Math.random() * 150 : 165 + Math.random() * 90;   // joueur à l'arrêt : renforts plus proches (toujours hors de vue)
        const x = ctx.ppos.x + Math.sin(ang) * dist, z = ctx.ppos.z + Math.cos(ang) * dist;
        const sn = Traffic.snapRoad(x, z); if (!sn) continue;
        const p = sn.axis === 0 ? { x: sn.line * B, z: sn.s } : { x: sn.s, z: sn.line * B };
        if (ctx.visible(p)) continue; // jamais dans le champ de la caméra
        if (Math.hypot(p.x - ctx.ppos.x, p.z - ctx.ppos.z) < 150) continue;
        let yaw = laneYaw(sn.axis, 1);
        const toP = Math.atan2(ctx.ppos.x - p.x, ctx.ppos.z - p.z);
        if (Math.cos(yaw - toP) < 0) yaw += Math.PI;
        const off = 2.5;
        if (sn.axis === 0) p.x += (Math.cos(yaw) > 0 ? -off : off); else p.z += (Math.sin(yaw) > 0 ? off : -off);
        let clash = false; for (const u of this.units) if (Math.hypot(u.veh.pos.x - p.x, u.veh.pos.z - p.z) < 10) clash = true;
        if (clash) continue;
        this.lastSector = sec;
        return { x: p.x, z: p.z, yaw, sector: sec };
      }
    }
    this.spawnFails = (this.spawnFails || 0) + 1;
    return null;
  },
  update(dt, ctx) {
    Wanted.seenNow = false;
    const want = Wanted.stars ? Math.min(this.maxUnits, POLICE_UNITS[Wanted.stars]) : 0;   // v25 : effectifs façon GTA
    const active = this.units.filter(u => u.mode !== 'leave' && u.mode !== 'block').length; // les barrages s'ajoutent aux unités mobiles
    this.spawnT -= dt;
    if (active < want && this.spawnT <= 0) {
      const ahead = Wanted.stars >= 3 && Math.random() < 0.4;
      const s = this.findSpawn(ctx, ahead);
      if (s) { const u = this.add(new PoliceUnit(s.x, s.z, s.yaw)); u.role = s.station ? 'chase' : ['chase', 'intercept', 'flankL', 'flankR'][s.sector !== undefined ? s.sector : 0]; if (Wanted.stars < 2 && u.role !== 'chase') u.role = 'chase'; else if (Wanted.stars >= 2) { const rc = { chase: 0, intercept: 0, flankL: 0, flankR: 0 }; for (const o of this.units) if (o !== u && o.mode !== 'leave' && o.mode !== 'block' && rc[o.role] !== undefined) rc[o.role]++; if (rc[u.role] >= (u.role === 'chase' ? Math.max(1, Math.floor(POLICE_UNITS[Wanted.stars] / 2)) : 2)) {   /* v26 : avec moins de voitures, au plus la moitié en simple poursuite */ let best = u.role; for (const k of ['intercept', 'flankL', 'flankR']) if (rc[k] < rc[best]) best = k; u.role = best; } } /* répartition des comportements */ u.spawnInfo = { x: s.x, z: s.z, d: Math.hypot(s.x - ctx.ppos.x, s.z - ctx.ppos.z), vis: ctx.visible({ x: s.x, z: s.z }), role: u.role, a: wrapAngle(Math.atan2(s.x - ctx.ppos.x, s.z - ctx.ppos.z) - Math.atan2(ctx.pvel.x, ctx.pvel.z)), stars: Wanted.stars, station: !!s.station }; this.spawnLog.push(u.spawnInfo); if (this.spawnLog.length > 200) this.spawnLog.shift(); const v0 = s.station ? 4 : 15; u.veh.vel.set(Math.sin(s.yaw) * v0, 0, Math.cos(s.yaw) * v0); if (s.station) UIHooks.toast('Des renforts sortent du commissariat'); }
      this.spawnT = Wanted.stars >= 4 ? 1.8 : Wanted.stars >= 3 ? 2.4 : 3.2;   // v25 : renforts plus espacés
    }
    // barrage
    this.blockT -= dt;
    if (Wanted.stars >= 3 && this.blockT <= 0 && ctx.pspeed > 8) {
      this.blockT = Wanted.stars >= 5 ? 30 : Wanted.stars >= 4 ? 42 : 60;
      const h = Math.atan2(ctx.pvel.x, ctx.pvel.z);
      const x = ctx.ppos.x + Math.sin(h) * 260, z = ctx.ppos.z + Math.cos(h) * 260;
      const sn = Traffic.snapRoad(x, z);
      if (sn) {
        const p = sn.axis === 0 ? { x: sn.line * B, z: sn.s } : { x: sn.s, z: sn.line * B };
        const perp = laneYaw(sn.axis, 1) + Math.PI / 2;
        const blk = [];
        for (const o of [-2.6, 2.6]) {
          const q = sn.axis === 0 ? { x: p.x + o, z: p.z } : { x: p.x, z: p.z + o };
          const u = this.add(new PoliceUnit(q.x, q.z, perp + (o > 0 ? 0.3 : -0.3))); u.mode = 'block'; u.deployed = 2; blk.push(u);
        }
        if (typeof Officers !== 'undefined') Officers.roadblock(blk, Math.atan2(ctx.ppos.x - p.x, ctx.ppos.z - p.z));
        UIHooks.toast('Barrage de police signalé devant');
      }
    }
    // patrouilles du trafic témoins
    // (pas au-delà de l'effectif prévu pour le niveau de recherche)
    const actNow = this.units.filter(u => u.mode !== 'leave' && u.mode !== 'block').length, wantNow = POLICE_UNITS[Wanted.stars] || 0;
    // v30 : une patrouille ne se joint à la poursuite que si tu es déjà recherché et qu'elle te voit (champ de vision) ;
    // un simple accident devant elle passe par Wanted.report (« vu par la police »), plus jamais d'étoile automatique
    if (Wanted.stars > 0 && actNow < Math.min(this.maxUnits, wantNow) && !Wanted.cover) for (const c of Traffic.cars) {
      if (c.kind !== 'patrol' || c.mode === 'dyn') continue;
      if (Wanted.inView(c.pos.x, c.pos.z, c.yaw, ctx.ppos.x, ctx.ppos.z, 85, 0.95)) { this.fromPatrol(c); break; }
    }
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (Wanted.stars === 0 && u.mode !== 'leave') { u.mode = 'leave'; u.leaveT = 0; u.leavePt = null; }
      u.update(dt, ctx);
      const d = u.veh.pos.distanceTo(ctx.ppos);
      // v25 : voiture coincée (aucun progrès depuis 20 s, hors de vue, loin) : remplacée par une voiture mieux placée
      if (u.mode !== 'leave' && u.mode !== 'block' && u.mode !== 'parked' && !u.deployed) {
        if (u.bestD === undefined || d < u.bestD - 5) { u.bestD = d; u.noProgT = 0; } else u.noProgT = (u.noProgT || 0) + dt;
        if (u.noProgT > 16 && d > 70 && !ctx.visible(u.veh.pos)) { this.remove(u); this.spawnT = Math.min(this.spawnT, 0.5); continue; }
      }
      if ((u.mode === 'leave' && (d > 260 || (u.leaveT > 8 && !ctx.visible(u.veh.pos)))) || d > 720 || u.veh.inWater > 3) this.remove(u);
    }
    this.heliUpdate(dt, ctx);
    // gyrophares : double éclat alterné rouge / bleu + éclat blanc
    const on = this.units.length > 0 && Wanted.stars > 0;
    const c = mod(Env.time * 2.2, 1), fl = (a) => (c > a && c < a + 0.07) || (c > a + 0.12 && c < a + 0.19);
    const r = on && fl(0) ? 1 : 0, b = on && fl(0.5) ? 1 : 0, wv = on && (c > 0.3 && c < 0.34) ? 1 : 0;
    PMat.lbRedOn.emissiveIntensity = on ? 0.15 + r * 5 : 0; PMat.lbBlueOn.emissiveIntensity = on ? 0.15 + b * 5 : 0; PMat.lbWhiteOn.emissiveIntensity = wv * 4;
    if (M.polRed) { M.polRed.emissiveIntensity = r * 3; M.polBlue.emissiveIntensity = b * 3; }
    // deux lumières réelles (nombre constant : pas de recompilation des shaders) sur l'unité la plus proche
    if (this.flashR) {
      let best = null, bd = 1e9; for (const u of this.units) { const d = u.veh.pos.distanceTo(ctx.ppos); if (d < bd) { bd = d; best = u; } }
      const k = on && best && bd < 120 ? 1 : 0;
      if (best) { this.flashR.position.set(best.veh.pos.x + 0.5, best.veh.pos.y + 1.9, best.veh.pos.z); this.flashB.position.copy(this.flashR.position); }
      this.flashR.intensity = k * r * 6 * (0.3 + Env.night); this.flashB.intensity = k * b * 6 * (0.3 + Env.night);
    }
  },
  render() {
    for (const u of this.units) {
      const v = u.veh;
      u.mesh.position.set(v.pos.x, v.pos.y + v.bounce, v.pos.z);
      u.mesh.rotation.set(-v.pitch, v.yaw, v.roll, 'YXZ');
      const wh = u.mesh.userData.wheels;
      if (wh) for (const w of wh) { w.pivot.rotation.y = w.front ? v.delta : 0; w.spin.rotation.x = v.wheelRot; }
    }
  },
};

/* un piéton qui coupe un angle (traversée, écart pour éviter une voiture) ne doit jamais entrer dans un mur */
const _cqP = [];
function pedOutOfBld(P) {
  Collide.query(P.x, P.z, 0.5, _cqP);
  for (const c of _cqP) {
    if (c.type !== 'bld' || P.x <= c.minX || P.x >= c.maxX || P.z <= c.minZ || P.z >= c.maxZ) continue;
    const l = P.x - c.minX, r = c.maxX - P.x, b = P.z - c.minZ, t = c.maxZ - P.z, m = Math.min(l, r, b, t);
    if (m === l) P.x = c.minX - 0.25; else if (m === r) P.x = c.maxX + 0.25; else if (m === b) P.z = c.minZ - 0.25; else P.z = c.maxZ + 0.25;
  }
}
