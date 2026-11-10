/* =====================================================================
   Module 06b : policiers à pied (commissariats, barrages, interpellations,
   poursuite à pied)
   ===================================================================== */
const _oq = [];
/* déplacement d'un agent avec collisions statiques et véhicules */
function moveAgent(pos, dx, dz, r, vehicles) {
  pos.x += dx; pos.z += dz;
  Collide.query(pos.x, pos.z, r + 0.6, _oq);
  for (let it = 0; it < 2; it++) {
    for (const c of _oq) {
      if (c.dead || c.y1 < pos.y + 0.3 || c.y0 > pos.y + 1.7) continue;
      const px = clamp(pos.x, c.minX, c.maxX), pz = clamp(pos.z, c.minZ, c.maxZ);
      const ex = pos.x - px, ez = pos.z - pz, d2 = ex * ex + ez * ez;
      if (d2 >= r * r) continue;
      if (d2 < 1e-8) {
        const l = pos.x - c.minX, rr = c.maxX - pos.x, b = pos.z - c.minZ, t = c.maxZ - pos.z, m = Math.min(l, rr, b, t);
        if (m === l) pos.x = c.minX - r; else if (m === rr) pos.x = c.maxX + r; else if (m === b) pos.z = c.minZ - r; else pos.z = c.maxZ + r;
      } else { const d = Math.sqrt(d2); pos.x += ex / d * (r - d); pos.z += ez / d * (r - d); }
    }
    if (vehicles) for (const v of vehicles) {
      if (Math.abs(v.pos.x - pos.x) > 4 || Math.abs(v.pos.z - pos.z) > 4) continue;
      const f = fwdOf(v.yaw), fx = f.x, fz = f.z;
      for (const o of v.circles) {
        const cx = v.pos.x + fx * o, cz = v.pos.z + fz * o, ex = pos.x - cx, ez = pos.z - cz, d = Math.hypot(ex, ez), R = v.rad + r;
        if (d < R && d > 1e-4) { pos.x += ex / d * (R - d); pos.z += ez / d * (R - d); }
      }
    }
  }
  pos.y = World.heightAt(pos.x, pos.z);
}

const Officers = {
  list: [], crowd: null, scene: null, t: 0, _P: { x: 0, y: 0, z: 0, yaw: 0, fall: 0, mode: 'idle', phase: 0, speed: 0, headYaw: 0, gesture: 0, t: 0, lean: 0, nod: 0, textWalk: false, aim: 0 },
  init(scene) { this.scene = scene; this.crowd = new CrowdRenderer(28, true); scene.add(this.crowd.group); },
  spawn(x, z, yaw, o = {}) {
    const app = makeOfficerAppearance(Math.floor(Math.random() * 4294967295));
    const slot = this.crowd.alloc(app); if (slot < 0) return null;
    const p = Object.assign({ app, slot, pos: new THREE.Vector3(x, World.heightAt(x, z), z), yaw, state: 'guard', t: 0, phase: Math.random() * 6, spd: 0, headYaw: 0, gesture: 0, fall: 0, vel: new THREE.Vector3(), tt: Math.random() * 10 }, o);
    this.list.push(p); return p;
  },
  remove(i) { this.crowd.release(this.list[i].slot); this.list.splice(i, 1); },
  removeWhere(fn) { for (let i = this.list.length - 1; i >= 0; i--) if (fn(this.list[i])) this.remove(i); },
  /* agents d'un barrage : debout derrière les voitures, face à la route */
  roadblock(units, faceYaw) {
    for (const u of units) {
      const f = fwdOf(u.veh.yaw), back = { x: -Math.sin(faceYaw), z: -Math.cos(faceYaw) };
      for (const side of [-1.6, 1.6]) {
        const x = u.veh.pos.x + back.x * 2.6 + f.x * side, z = u.veh.pos.z + back.z * 2.6 + f.z * side;
        this.spawn(x, z, faceYaw, { state: 'guard', unit: u, gesture: 0.6 });
      }
    }
  },
  /* point libre près de la voiture du joueur : portière gauche, droite, ou arrière (pas dans une voiture garée ni un mur) */
  doorPoint(G, cover) {
    const v = G.player, lx = Math.cos(v.yaw), lz = -Math.sin(v.yaw), f = fwdOf(v.yaw), fx = f.x, fz = f.z, half = (v.W || 2) / 2;
    const free = (x, z) => { Collide.query(x, z, 0.5, _oq); return !_oq.some(c => !c.dead && c.y1 > v.pos.y + 0.3 && x > c.minX - 0.35 && x < c.maxX + 0.35 && z > c.minZ - 0.35 && z < c.maxZ + 0.35); };
    const c = cover ? [[5, 2.5], [5, -2.5], [-5.5, 2], [-5.5, -2]] : [[0.2, half + 0.7], [0.2, -half - 0.7], [-(v.len || 4.6) / 2 - 0.8, 0], [(v.len || 4.6) / 2 + 0.8, 0]];
    for (const [a, b] of c) { const x = v.pos.x + fx * a + lx * b, z = v.pos.z + fz * a + lz * b; if (free(x, z)) return { x, z }; }
    return { x: v.pos.x + lx * (half + 0.7), z: v.pos.z + lz * (half + 0.7) };
  },
  /* sort des agents d'une voiture de police */
  deploy(u, n, state) {
    u.deployed = (u.deployed || 0) + n; u.mode = 'parked';
    const f = fwdOf(u.veh.yaw), lx = Math.cos(u.veh.yaw), lz = -Math.sin(u.veh.yaw);
    for (let k = 0; k < n; k++) {
      const side = k === 0 ? 1 : -1;
      this.spawn(u.veh.pos.x + lx * side * 1.5 + f.x * 0.3, u.veh.pos.z + lz * side * 1.5 + f.z * 0.3, u.veh.yaw + side * Math.PI / 2, { state, unit: u, run: true });
    }
  },
  update(dt, ctx) {
    this.t += dt;
    const G = ctx.game, pl = ctx.ppos, onFoot = G.mode === 'foot', inCar = G.mode === 'car';
    // agents postés devant les commissariats proches
    this.active = this.active || new Map();
    for (const [, ch] of Streamer.chunks) if (ch.lod === 0) for (const q of ch.pois) {
      if (q.t !== 'station' || this.active.has(q.id)) continue;
      if (Math.hypot(q.x - ctx.px, q.z - ctx.pz) > 170) continue;
      this.active.set(q.id, q);
      for (const g of q.guards) this.spawn(g.x, g.z, g.yaw, { state: 'guard', station: true, stationId: q.id, chat: Math.random() < 0.5 });
      const pt = this.spawn(q.path[0].x, q.path[0].z, 0, { state: 'patrol', station: true, stationId: q.id, path: q.path, wi: 1, pause: 0 });
    }
    for (const [id, q] of this.active) if (Math.hypot(q.x - ctx.px, q.z - ctx.pz) > 230) { this.removeWhere(o => o.stationId === id && (o.state === 'guard' || o.state === 'patrol')); this.active.delete(id); }
    const vehicles = [G.player, ...Police.units.map(u => u.veh)];
    // interpellations : déploiement depuis les voitures proches
    if (Wanted.stars > 0) for (const u of Police.units) {
      if (u.mode === 'leave' || u.mode === 'block' || u.deployed) continue;
      const d = u.veh.pos.distanceTo(pl);
      if (Wanted.stars >= 3) { if ((onFoot && d < 50 && u.veh.speed < 4) || (inCar && d < 30 && u.veh.speed < 2.5)) this.deploy(u, 2, 'shoot'); continue; }   // v25 : ils sortent pour faire feu
      if (onFoot && d < 45 && u.veh.speed < 4) this.deploy(u, 2, 'chase');
      else if (inCar && d < 22 && (G.stillT || 0) > 1.2 && u.veh.speed < 2) this.deploy(u, 2, 'arrest');
      else if (inCar && d < 60 && (G.stillT || 0) > 1.2 && u.veh.speed < 2 && (u.noProgT || 0) > 6) this.deploy(u, 2, 'arrest');   // v25 : voiture coincée, les agents finissent à pied
    }
    // retour au véhicule quand la situation change
    for (const o of this.list) {
      if (!o.unit || o.state === 'down' || o.state === 'getup' || o.state === 'rag' || o.state === 'cuff') continue;
      const lost = !Police.units.includes(o.unit);
      if (lost) { o.state = 'leave'; continue; }
      if (Wanted.stars >= 3 && (o.state === 'chase' || o.state === 'arrest')) { o.state = 'shoot'; continue; }   // v25 : à 3 étoiles, on ne cherche plus à interpeller
      if (o.state === 'shoot' && (Wanted.stars < 3 || o.pos.distanceTo(pl) > 95)) { o.state = Wanted.stars > 0 && onFoot && o.pos.distanceTo(pl) < 60 ? 'chase' : 'return'; continue; }
      if ((o.state === 'chase' && (!onFoot || Wanted.stars === 0)) || (o.state === 'arrest' && (!inCar || G.player.speed > 3 || Wanted.stars === 0))) o.state = 'return';
    }
    const P = this._P;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const o = this.list[i]; o.t += dt; o.tt += dt;
      let moving = false, sp = 0, tx = null, tz = null;
      if (o.state === 'chase' || o.state === 'arrest') {
        tx = pl.x; tz = pl.z;
        // à la portière du conducteur (premier agent) ; le second couvre devant la voiture
        const cover = o.state === 'arrest' && o.unit && this.list.some(q => q !== o && q.unit === o.unit && q.state === 'arrest' && this.list.indexOf(q) < this.list.indexOf(o));
        if (o.state === 'arrest') { const dp = this.doorPoint(G, cover); tx = dp.x; tz = dp.z; }
        sp = o.state === 'chase' ? 4.4 : (Math.hypot(tx - o.pos.x, tz - o.pos.z) > 6 ? 3.2 : 1.6);
        const d = Math.hypot(tx - o.pos.x, tz - o.pos.z);
        // v25 : agent collé à ta voiture sans pouvoir atteindre la portière (voiture, mur) : l'interpellation se fait quand même
        const glued = o.state === 'arrest' && (o.stuckT || 0) > 2 && Math.hypot(pl.x - o.pos.x, pl.z - o.pos.z) < (G.player.len || 4.6) / 2 + 1.4;
        if (d < (o.state === 'chase' ? 1.1 : 0.8) || glued) {
          sp = 0;
          if (Wanted.stars > 0 && !cover && !Arrest.on) { o.hold = (o.hold || 0) + dt; if (o.hold > (o.state === 'chase' ? 0.6 : 1.0)) Arrest.start(G, o, o.state === 'chase' ? 'foot' : 'car'); }
          if (cover) o.yaw = lerpAngle(o.yaw, Math.atan2(pl.x - o.pos.x, pl.z - o.pos.z), damp(6, dt));
        } else o.hold = 0;
        if (o.state === 'arrest' && !o.shout && Math.hypot(pl.x - o.pos.x, pl.z - o.pos.z) < 14) { o.shout = true; if (!cover) UIHooks.toast('« Police ! Coupe le moteur et sors du véhicule ! »'); }
        if (Math.hypot(pl.x - o.pos.x, pl.z - o.pos.z) < 70 && !Collide.blocked(o.pos.x, o.pos.z, pl.x, pl.z, 3)) Wanted.seenNow = true;
        o.gesture = lerp(o.gesture, d < 14 ? 1 : 0, damp(4, dt));
      } else if (o.state === 'shoot') {
        // v25 : garde ses distances (8 à 22 m), se décale, s'abrite derrière sa voiture, vise et tire (voir CopFire)
        if (Wanted.stars < 3 && !o.unit) { o.state = 'guard'; o.aim = 0; }   // agent de commissariat : reprend son poste
        const dx = pl.x - o.pos.x, dz = pl.z - o.pos.z, d = Math.hypot(dx, dz) || 1, los = d < 55 && !Collide.blocked(o.pos.x, o.pos.z, pl.x, pl.z, 3);
        if (!los || d > 22) { tx = pl.x; tz = pl.z; sp = 4.2; }
        else if (d < 8) { tx = o.pos.x - dx / d * 3; tz = o.pos.z - dz / d * 3; sp = 2.2; }
        else if (o.unit && !o.covered && o.unit.veh.pos.distanceTo(o.pos) < 9) {   // couverture : derrière la voiture, côté opposé au joueur
          const u = o.unit.veh, cx = u.pos.x - dx / d * 2.4, cz = u.pos.z - dz / d * 2.4; tx = cx; tz = cz; sp = 3;
          if (Math.hypot(cx - o.pos.x, cz - o.pos.z) < 0.8) o.covered = true;
        } else if (Math.sin(o.tt * 0.8 + o.slot) > 0.6 && !o.covered) { tx = o.pos.x - dz / d * 2; tz = o.pos.z + dx / d * 2; sp = 1.6; }
        if (o.covered && o.unit && o.unit.veh.pos.distanceTo(o.pos) > 4) o.covered = false;
        o.aim = lerp(o.aim || 0, los ? 1 : 0.4, damp(6, dt)); o.los = los; o.dpl = d;
        if (los) Wanted.seenNow = true;
        if (typeof CopFire !== 'undefined') CopFire.officer(G, o, dt);
        o.gesture = lerp(o.gesture, 0, damp(4, dt));
      } else if (o.state === 'return' || o.state === 'leave') {
        if (o.state === 'return' && o.unit) { const f = fwdOf(o.unit.veh.yaw); tx = o.unit.veh.pos.x + Math.cos(o.unit.veh.yaw) * 1.5; tz = o.unit.veh.pos.z - Math.sin(o.unit.veh.yaw) * 1.5; }
        sp = o.state === 'leave' ? 1.6 : 2.7;
        if (o.state === 'return' && Math.hypot(tx - o.pos.x, tz - o.pos.z) < 1.0) {
          const u = o.unit; this.remove(i); u.deployed = Math.max(0, (u.deployed || 1) - 1); if (!u.deployed && u.mode === 'parked') u.mode = Wanted.stars > 0 ? 'chase' : 'leave';
          continue;
        }
        if (o.state === 'leave' && o.t > 20) { this.remove(i); continue; }
        o.gesture = lerp(o.gesture, 0, damp(4, dt));
      } else if (o.state === 'patrol') {
        const w = o.path[o.wi]; tx = w.x; tz = w.z; sp = 1.3;
        if (Math.hypot(tx - o.pos.x, tz - o.pos.z) < 0.4) { o.wi = (o.wi + 1) % o.path.length; o.pause = 2 + Math.random() * 5; }
        if (o.pause > 0) { o.pause -= dt; sp = 0; }
      } else if (o.state === 'rag') {
        if (Rag.step(o, dt) === 'done') { o.rag = null; o.fall = 0; o.state = o.prev || 'guard'; o.t = 0; }
      } else if (o.state === 'down') {
        o.fall = Math.min(1, o.fall + dt * 3.2); o.pos.x += o.vel.x * dt; o.pos.z += o.vel.z * dt; o.vel.multiplyScalar(Math.exp(-dt * 3.5));
        if (o.t > 3.5) { o.state = 'getup'; o.t = 0; }
      } else if (o.state === 'getup') {
        o.fall = Math.max(0, o.fall - dt * 1.1); if (o.fall <= 0) { o.state = o.prev || 'guard'; o.t = 0; }
      } else if (o.state === 'guard') {
        o.gesture = lerp(o.gesture, Wanted.stars > 0 && Math.hypot(pl.x - o.pos.x, pl.z - o.pos.z) < 30 ? 1 : 0, damp(3, dt));
        if (Wanted.stars > 0 && !Wanted.cover && Wanted.inView(o.pos.x, o.pos.z, o.yaw || 0, pl.x, pl.z, 60, 1.2)) Wanted.seenNow = true;   // v30 : champ de vision
        if (Wanted.stars >= 3 && Math.hypot(pl.x - o.pos.x, pl.z - o.pos.z) < 45 && !Collide.blocked(o.pos.x, o.pos.z, pl.x, pl.z, 3)) { o.state = 'shoot'; if (o.station) o.unit = null; }   // v25
        else if (o.station && Wanted.stars > 0 && onFoot && Math.hypot(pl.x - o.pos.x, pl.z - o.pos.z) < 30) { o.state = 'chase'; o.unit = null; }
      }
      if (tx !== null && sp > 0) {
        let dx = tx - o.pos.x, dz = tz - o.pos.z; const d = Math.hypot(dx, dz);
        // v25 : bloqué (voiture, mur) depuis plus d'une seconde et demie → contourne par le côté pendant un moment
        if (d > 0.9) { if (o.lastD !== undefined && d > o.lastD - sp * dt * 0.25) o.stuckT = (o.stuckT || 0) + dt; else o.stuckT = Math.max(0, (o.stuckT || 0) - dt * 2); } else o.stuckT = 0;
        o.lastD = d;
        if ((o.stuckT || 0) > 1.5 && !(o.detT > 0)) { o.detT = 1.3; o.detS = Math.random() < 0.5 ? 1 : -1; }
        if (o.detT > 0) { o.detT -= dt; const px = -dz / (d || 1), pz = dx / (d || 1); dx = dx * 0.3 + px * o.detS * d; dz = dz * 0.3 + pz * o.detS * d; }
        const dl = Math.hypot(dx, dz);
        if (d > 0.05 && dl > 1e-4) { const st = Math.min(d, sp * dt); moveAgent(o.pos, dx / dl * st, dz / dl * st, 0.32, vehicles); o.yaw = lerpAngle(o.yaw, Math.atan2(dx, dz), damp(9, dt)); moving = true; }
      }
      // renversé par une voiture
      if (o.state !== 'down' && o.state !== 'getup' && o.state !== 'rag') for (const v of vehicles) {
        const vs = Math.hypot(v.vel.x, v.vel.z); if (vs < 3) continue;
        if (Math.hypot(v.pos.x - o.pos.x, v.pos.z - o.pos.z) < (v.rad || 1) + 0.5) {
          o.prev = o.state === 'chase' || o.state === 'arrest' ? 'return' : o.state; o.state = 'rag'; o.t = 0;
          Rag.hit(o, v.vel, vs);
          if (v === G.player) { Wanted.report('hitCop', true, o.pos); Sfx.crash(0.3); }   // v25
          break;
        }
      }
      if (o.state === 'down' || o.state === 'getup') o.pos.y = World.heightAt(o.pos.x, o.pos.z);
      // regard
      const hx = pl.x - o.pos.x, hz = pl.z - o.pos.z, hd = Math.hypot(hx, hz);
      o.headYaw = lerp(o.headYaw, hd < 25 ? clamp(wrapAngle(Math.atan2(hx, hz) - o.yaw), -1.1, 1.1) : 0, damp(4, dt));
      if (!moving && o.state === 'guard' && hd < 25 && Wanted.stars > 0) o.yaw = lerpAngle(o.yaw, Math.atan2(hx, hz), damp(2, dt));
      if (o.state === 'shoot') o.yaw = lerpAngle(o.yaw, Math.atan2(pl.x - o.pos.x, pl.z - o.pos.z), damp(10, dt));   // v25 : face au joueur même en reculant
      o.app.armed = o.state === 'shoot'; o.app.gunOut = o.state === 'shoot';
      o.spd = lerp(o.spd, moving ? sp : 0, damp(9, dt));
      if (moving) o.phase += dt * gaitRate(o.spd, o.app.height, o.app.stride);
      P.x = o.pos.x; P.y = o.pos.y; P.z = o.pos.z; P.yaw = o.yaw; P.fall = o.fall; P.phase = o.phase; P.speed = o.spd;
      P.mode = (moving && o.spd > 0.1) ? 'walk' : (o.chat ? 'chat' : 'idle'); P.headYaw = o.state === 'shoot' ? 0 : o.headYaw; P.gesture = o.gesture; P.t = o.tt; P.nod = 0; P.aim = o.state === 'shoot' ? (o.aim || 0) : 0;
      if (o.state === 'rag') { Rag.toPose(P, o); P.mode = 'idle'; P.speed = 0; } else P.rag = null;
      poseHuman(this.crowd, o.slot, o.app, P);
      if (Math.hypot(o.pos.x - ctx.px, o.pos.z - ctx.pz) > 260 && !o.unit && !o.stationId) this.remove(i);
    }
    this.crowd.commit();
  },
};

/* ------------------------- interpellation ------------------------- */
/* Séquence d'arrestation : l'agent te sort du véhicule (ou te rattrape à pied), mains en l'air,
   mains dans le dos pour les menottes, fondu au noir, puis tu ressors du commissariat le plus proche
   (amende). Tant que l'agent n'est pas sur toi, tu peux encore repartir. */
const Arrest = {
  on: false, t: 0, o: null, how: '',
  start(G, o, how) {
    if (this.on) return;
    this.on = true; this.t = 0; this.o = o; this.how = how; o.state = 'cuff'; o.gesture = 1;
    if (G.mode === 'car') { G.player.vel.set(0, 0, 0); G.exitCar(); }
    if (G.mode !== 'foot') { G.mode = 'foot'; G.scene.add(Foot.model); }
    Foot.hands = 0; UIHooks.toast(how === 'car' ? '« Sors de là ! Mains sur la tête ! »' : '« Stop ! Police ! À genoux, les mains en l\'air ! »');
    if (typeof Missions !== 'undefined' && Missions.active) Missions.fail(G, 'Interpellé par la police');
    if (typeof Heists !== 'undefined' && Heists.active) Heists.fail(G, 'Interpellé par la police');
    Sfx.chime && Sfx.chime(3);
  },
  /* renvoie vrai tant que la séquence bloque les commandes */
  update(dt, G) {
    if (!this.on) return false;
    this.t += dt; const t = this.t, o = this.o, F = Foot;
    // le joueur se tourne, lève les mains, puis les met dans le dos
    F.hands = t < 1.6 ? Math.min(1, t / 0.5) : 1 + Math.min(1, (t - 1.6) / 0.6);
    if (o) {
      const away = Math.atan2(F.pos.x - o.pos.x, F.pos.z - o.pos.z);
      F.yaw = lerpAngle(F.yaw, away, damp(3, dt));
      // l'agent se place derrière le joueur
      const bx = F.pos.x - Math.sin(F.yaw) * 0.65, bz = F.pos.z - Math.cos(F.yaw) * 0.65;
      o.pos.x = lerp(o.pos.x, bx, damp(t > 1.0 ? 4 : 1.5, dt)); o.pos.z = lerp(o.pos.z, bz, damp(t > 1.0 ? 4 : 1.5, dt));
      o.yaw = lerpAngle(o.yaw, Math.atan2(F.pos.x - o.pos.x, F.pos.z - o.pos.z), damp(6, dt)); o.gesture = 1;
    }
    const fade = document && document.getElementById ? document.getElementById('fade') : null;
    if (t > 3.2 && !this.faded) { this.faded = true; if (fade && fade.classList) { fade.innerHTML = '<div>Interpellé</div><p>Menotté et conduit au commissariat.</p>'; fade.classList.add('show'); } }
    if (t > 5.2) this.finish(G);
    return true;
  },
  finish(G) {
    const o = this.o;
    // commissariat le plus proche : on ressort sur le parvis
    let best = null, bd = 1e12; const px = Foot.pos.x, pz = Foot.pos.z, I = Math.round(px / B), J = Math.round(pz / B);
    for (let i = I - 30; i <= I + 30; i++) for (let j = J - 30; j <= J + 30; j++) if (World.isStation(i, j)) { const p = World.blockPlan(i, j); if (p && p.station) { const d = p.station.door, dd = Math.hypot(d.x - px, d.z - pz); if (dd < bd) { bd = dd; best = d; } } }
    if (best) {
      const p = World.blockPlan(Math.floor(best.x / B), Math.floor(best.z / B)); const cx = p ? (p.slab[0] + p.slab[2]) / 2 : best.x, cz = p ? (p.slab[1] + p.slab[3]) / 2 : best.z;
      const nx = best.x - cx, nz = best.z - cz, nl = Math.hypot(nx, nz) || 1, x = best.x + nx / nl * 3, z = best.z + nz / nl * 3;
      Foot.pos.set(x, World.heightAt(x, z), z); Foot.yaw = Math.atan2(nx, nz); Cam.footYaw = Foot.yaw; Streamer.update(x, z, 0, true);
    }
    Foot.hands = 0; Foot.vel = null;
    if (o) { const i = Officers.list.indexOf(o); if (i >= 0) Officers.remove(i); }
    Officers.removeWhere(q => q.state === 'arrest' || q.state === 'chase');
    for (const u of Police.units.slice()) Police.remove(u);
    Wanted.clear(); if (typeof Career !== 'undefined') Career.busted();
    G.mode = 'foot'; this.on = false; this.o = null; this.faded = false; G.bustShow = 0;
    if (typeof Career !== 'undefined' && Career.s) { Career.save(); if (typeof SaveSys !== 'undefined') SaveSys.queueCloud(true); }   // v47 : on reprendra au commissariat
    const fade = document && document.getElementById ? document.getElementById('fade') : null;
    if (fade && fade.classList) setTimeout(() => fade.classList.remove('show'), 900);
    UIHooks.toast('Tu ressors du commissariat' + (typeof Career !== 'undefined' && Career.lastFine ? ' · amende ' + fmtEur(Career.lastFine) : ''));
  },
};
