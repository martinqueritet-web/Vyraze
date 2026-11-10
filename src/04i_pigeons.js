/* ===================== Pigeons des places et des trottoirs =====================
   Petites bandes de pigeons posées près des bancs et des abribus, autour du joueur.
   Au sol : ils marchent à petits pas et picorent. Si le joueur (à pied ou en voiture),
   un passant pressé ou un coup de feu les dérange, ils s'envolent tous ensemble
   et disparaissent au loin. Deux maillages instanciés (au sol / en vol), matériau
   partagé avec le mobilier : aucun nouveau programme de shader. */
const Pigeons = {
  N: 56, list: [], flocks: new Map(), mG: null, mF: null, chk: 0, t: 0, scare: 0, _m: new THREE.Matrix4(), _q: new THREE.Quaternion(), _e: new THREE.Euler(), _p: new THREE.Vector3(), _s: new THREE.Vector3(),
  init(scene) {
    if (this.mG) return;
    // pigeon posé : corps ovale, poitrail, tête, bec, queue, pattes (axe avant = +z)
    const body = sph(0.1, 8, 6, 0, 0.15, 0, 1, 0.82, 1.55);
    const head = sph(0.045, 8, 6, 0, 0.27, 0.12);
    const beak = bx(0.014, 0.012, 0.035, 0, 0.265, 0.17);
    const tail = bx(0.07, 0.016, 0.12, 0, 0.15, -0.18);
    const legs = mergeGeos([bx(0.012, 0.08, 0.012, 0.03, 0.04, 0.01), bx(0.012, 0.08, 0.012, -0.03, 0.04, 0.01)]);
    this.geoG = mergeGeos([body, head, beak, tail, legs]);
    // pigeon en vol : ailes déployées en V (le battement est un étirement vertical des ailes)
    this.geoF = mergeGeos([sph(0.09, 8, 6, 0, 0, 0, 1, 0.8, 1.7), sph(0.04, 6, 4, 0, 0.03, 0.16), bx(0.08, 0.014, 0.12, 0, 0, -0.2)]);
    // ailes : deux voiles minces en V, faces des deux côtés ; un étirement vertical les fait battre
    { const P = [], N = [];
      for (const sg of [1, -1]) { const r0 = [sg * 0.04, 0, 0.07], r1 = [sg * 0.04, 0, -0.07], t0 = [sg * 0.36, 0.1, 0.02], t1 = [sg * 0.33, 0.1, -0.07];
        for (const tri of [[r0, t0, t1], [r0, t1, r1]]) for (const flip of [false, true]) { const T = flip ? [tri[0], tri[2], tri[1]] : tri; for (const v of T) { P.push(...v); N.push(0, flip ? -1 : 1, 0); } } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); this.geoW = g; }
    this.mG = new THREE.InstancedMesh(this.geoG, M.instColor, this.N);
    this.mF = new THREE.InstancedMesh(this.geoF, M.instColor, this.N);
    this.mW = new THREE.InstancedMesh(this.geoW, M.instColor, this.N);
    for (const m of [this.mG, this.mF, this.mW]) {
      m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.count = 0;
      for (let i = 0; i < this.N; i++) m.setColorAt(i, _col.setHex(0x7d8088));
      m.instanceColor.needsUpdate = true; scene.add(m);
    }
  },
  spawnFlock(seat, R) {
    const n = 4 + Math.floor(R() * 5), cols = [0x7a7e86, 0x8a8d94, 0x5f636b, 0x9a9690, 0x6d6a66, 0xc9c7c2];
    for (let k = 0; k < n && this.list.length < this.N; k++) {
      const a = R() * 6.28, r = 1.5 + R() * 4;
      const x = seat.x + Math.cos(a) * r, z = seat.z + Math.sin(a) * r;
      if (World.roadAt(x, z)) continue;
      const q = { x, z }; if (typeof pedOutOfBld === 'function') { pedOutOfBld(q); if (Math.hypot(q.x - x, q.z - z) > 0.01) continue; }
      this.list.push({ seat, x, z, y: World.heightAt(x, z), yaw: R() * 6.28, st: 'g', t: R() * 2, peck: 0, tx: x, tz: z, vx: 0, vy: 0, vz: 0, fl: R() * 6, col: pick(R, cols) });
    }
    this.flocks.set(seat, true);
  },
  /* dérangement : coup de feu, explosion… (appelé par les armes) */
  startle(x, z, r) { for (const p of this.list) if (p.st === 'g' && Math.hypot(p.x - x, p.z - z) < r) this.fly(p, x, z); },
  fly(p, sx, sz) {
    if (p.st !== 'g') return;
    const dx = p.x - sx, dz = p.z - sz, d = Math.hypot(dx, dz) || 1, a = Math.atan2(dx / d, dz / d) + (Math.random() - 0.5) * 1.4, v = 4 + Math.random() * 2.5;
    p.st = 'f'; p.t = 0; p.vx = Math.sin(a) * v; p.vz = Math.cos(a) * v; p.vy = 3.2 + Math.random() * 1.8; p.yaw = a;
    // le reste de la bande suit, avec un petit retard
    for (const o of this.list) if (o !== p && o.st === 'g' && o.seat === p.seat && !o.delay) o.delay = 0.08 + Math.random() * 0.35, o.dsx = sx, o.dsz = sz;
  },
  update(dt, G) {
    if (!this.mG) return;
    this.t += dt;
    const P = G.focusPos(), inside = G.mode === 'interior';
    this.mG.visible = this.mF.visible = this.mW.visible = !inside;
    if (inside) return;
    // nouvelles bandes près des bancs et abribus, ni trop près ni trop loin
    if ((this.chk -= dt) <= 0) {
      this.chk = 1.2;
      for (const [s] of this.flocks) if (Math.hypot(s.x - P.x, s.z - P.z) > 120) this.flocks.delete(s);
      if (this.list.length < this.N - 8 && !(Env.night > 0.6) && !(Env.wet > 0.6)) {
        let best = null;
        for (const [, ch] of Streamer.chunks) if (ch.seats) for (const s of ch.seats) {
          if (this.flocks.has(s)) continue; const d = Math.hypot(s.x - P.x, s.z - P.z);
          if (d > 28 && d < 75 && (!best || hash2(Math.round(s.x), Math.round(s.z), 61) > 0.45)) { best = s; if (Math.random() < 0.3) break; }
        }
        if (best && hash2(Math.round(best.x), Math.round(best.z), 61) > 0.35) this.spawnFlock(best, Math.random); else if (best) this.flocks.set(best, false);
      }
    }
    // menaces : joueur, voiture rapide, passants qui courent
    const car = G.mode === 'car', spd = car ? Math.hypot(G.player.vel.x, G.player.vel.z) : (typeof Foot !== 'undefined' && Foot.speed) || 0;
    const rT = car ? (spd > 2 ? 7 + spd * 0.4 : 3) : (spd > 3 ? 4.5 : 2.4);
    let iG = 0, iF = 0; const m = this._m, q = this._q, e = this._e, pp = this._p, sc = this._s;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      if (p.st === 'g') {
        if (p.delay > 0) { p.delay -= dt; if (p.delay <= 0) { p.delay = 0; this.fly(p, p.dsx, p.dsz); } }
        else if (Math.hypot(p.x - P.x, p.z - P.z) < rT) this.fly(p, P.x, P.z);
        else if (Peds && Peds.list) { for (const o of Peds.list) if ((o.state === 'flee' || o.run > 0) && Math.abs(o.pos.x - p.x) < 1.6 && Math.abs(o.pos.z - p.z) < 1.6) { this.fly(p, o.pos.x, o.pos.z); break; } }
      }
      if (p.st === 'g') {
        p.t -= dt;
        if (p.t <= 0) { // nouveau petit déplacement ou picorage
          if (Math.random() < 0.55) { p.peck = 0.5; p.t = 0.6 + Math.random() * 1.2; }
          else { const a = Math.random() * 6.28, r = 0.4 + Math.random() * 1.1; p.tx = p.x + Math.cos(a) * r; p.tz = p.z + Math.sin(a) * r; if (World.roadAt(p.tx, p.tz) || Math.hypot(p.tx - p.seat.x, p.tz - p.seat.z) > 7) { p.tx = p.x; p.tz = p.z; } p.t = 1 + Math.random() * 2; }
        }
        const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
        let bob = 0;
        if (d > 0.03) { const st = Math.min(d, 0.32 * dt); p.x += dx / d * st; p.z += dz / d * st; p.yaw = Math.atan2(dx, dz); bob = Math.abs(Math.sin(this.t * 14 + p.fl)) * 0.012; }
        if (p.peck > 0) p.peck -= dt;
        const pitch = p.peck > 0 ? Math.max(0, Math.sin((0.5 - p.peck) * 25)) * 0.6 : 0;
        p.y = World.heightAt(p.x, p.z);
        e.set(pitch, p.yaw, 0, 'YXZ'); q.setFromEuler(e); pp.set(p.x, p.y + bob, p.z); sc.set(1, 1, 1);
        m.compose(pp, q, sc); this.mG.setMatrixAt(iG, m); this.mG.setColorAt(iG, _col.setHex(p.col)); iG++;
      } else {
        p.t += dt; p.vy -= 1.2 * dt; if (p.t > 1.2) p.vy = Math.max(p.vy, 0.8);
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.t > 7 || Math.hypot(p.x - P.x, p.z - P.z) > 140) { this.list.splice(i, 1); continue; }
        const flap = Math.sin(this.t * 24 + p.fl) * (p.t < 2.5 ? 1 : 0.6);
        e.set(-0.25, p.yaw, 0, 'YXZ'); q.setFromEuler(e); pp.set(p.x, p.y, p.z); sc.set(1, 1, 1);
        m.compose(pp, q, sc); this.mF.setMatrixAt(iF, m); this.mF.setColorAt(iF, _col.setHex(p.col));
        sc.set(1, flap * 2.2, 1); m.compose(pp, q, sc); this.mW.setMatrixAt(iF, m); this.mW.setColorAt(iF, _col.setHex(p.col)); iF++;
      }
    }
    // bandes trop loin : retirées
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].st === 'g' && Math.hypot(this.list[i].x - P.x, this.list[i].z - P.z) > 110) this.list.splice(i, 1);
    this.mG.count = iG; this.mF.count = this.mW.count = iF;
    for (const mm of [this.mG, this.mF, this.mW]) { mm.instanceMatrix.needsUpdate = true; mm.instanceColor.needsUpdate = true; }
  },
};
