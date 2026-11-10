/* =====================================================================
   Module 04j : vie de la plage et des boîtes de nuit (version 17)
   - Plage de la ville côtière : baigneurs en maillot de bain allongés sur les
     serviettes (sur le dos ou sur le ventre), qui discutent debout, qui marchent
     au bord de l'eau, qui se baignent ou font la planche. Le jour, hors pluie.
     Ils s'écartent si une voiture arrive sur eux.
   - Boîtes de nuit : de 22 h à 6 h, un videur et une file d'attente devant la
     porte, cordons rouges ; la musique s'entend dans la rue en s'approchant.
   Un seul rendu de foule par module (personnages instanciés), créé une fois.
   ===================================================================== */
const _lifeP = { x: 0, y: 0, z: 0, yaw: 0, fall: 0, mode: 'idle', phase: 0, speed: 0, headYaw: 0, gesture: 0, t: 0, lean: 0, nod: 0, textWalk: false };
const Beach = {
  N: 72, crowd: null, people: new Map(), chk: 0, t: 0, stats: { lying: 0, standing: 0, water: 0, walking: 0 },
  init(scene) { if (this.crowd) return; this.crowd = new CrowdRenderer(this.N, true); scene.add(this.crowd.group); },
  open(G) { return G.tod > 7 && G.tod < 20.5 && G.weather.rain < 0.3; },
  town(x) { return Math.abs(x - C2.x) < C2.hx + 900; },
  /* emplacements déterministes autour d'un point : mêmes serviettes que celles posées par le module côte */
  slots(px, pz) {
    const out = [], H = (x, z) => World.terrainFlat(x, z);
    if (Math.abs(pz - COAST_Z) > 600) return out;
    for (let gx = Math.floor((px - 150) / 7) * 7; gx <= px + 150; gx += 7) {
      if (!this.town(gx)) continue;
      const cz = World.coastZ(gx);
      for (let z = COAST_Z + 16; z < cz - 6; z += 8) {
        const r = hash2(gx, Math.round(z), 811);
        const xx = gx + (hash2(gx, Math.round(z), 812) - 0.5) * 4, zz = z + (hash2(gx, Math.round(z), 813) - 0.5) * 3;
        if (r < 0.3) {
          const h1 = hash2(gx, Math.round(z), 901);
          if (h1 < 0.7) out.push({ key: gx + ':' + z + ':a', k: h1 < 0.18 ? 'prone' : 'lie', x: xx + 0.9, z: zz + 0.6, yaw: r * 3, y: H(xx + 0.9, zz + 0.6) + 0.01 });
          if (r < 0.2 && hash2(gx, Math.round(z), 902) < 0.75) out.push({ key: gx + ':' + z + ':b', k: 'lie', x: xx - 0.9, z: zz + 0.4, yaw: r * 5, y: H(xx - 0.9, zz + 0.4) + 0.01 });
          if (hash2(gx, Math.round(z), 903) < 0.22) out.push({ key: gx + ':' + z + ':c', k: 'stand', x: xx + 0.2, z: zz - 0.9, yaw: hash2(gx, z, 904) * 6.28, y: H(xx + 0.2, zz - 0.9) });
        } else if (r > 0.4 && r < 0.47) { // petit groupe qui discute debout
          for (let q = 0; q < 2; q++) { const a = q * Math.PI + r * 9; out.push({ key: gx + ':' + z + ':g' + q, k: 'chat', x: xx + Math.sin(a) * 0.55, z: zz + Math.cos(a) * 0.55, yaw: a + Math.PI, y: H(xx, zz) }); }
        }
      }
      // dans l'eau : debout jusqu'à la taille ou à la poitrine, ou faisant la planche
      const hw = hash2(gx, 0, 905);
      if (hw < 0.42) {
        for (let d = 30; d < 130; d += 1.5) { const z = cz + d, f = H(gx, z), depth = WATER - f; if (depth > 0.5 + hw * 1.6) { const x = gx + (hash2(gx, 1, 907) - 0.5) * 5;
          if (hw < 0.12) out.push({ key: gx + ':w', k: 'float', x, z: z + 4, yaw: hw * 50, y: WATER - 0.2 });
          else out.push({ key: gx + ':w', k: 'wade', x, z, yaw: Math.PI + (hw - 0.3) * 3, y: f }); break; } }
      }
      // promeneurs au bord de l'eau
      if (hash2(gx, 1, 906) < 0.07) { let zw = cz; for (let d = 0; d < 80; d += 1) if (H(gx, cz + d) > WATER + 0.05) zw = cz + d; out.push({ key: gx + ':m', k: 'walk', x: gx, z: zw - 1.5, yaw: hash2(gx, 2, 906) < 0.5 ? Math.PI / 2 : -Math.PI / 2, y: H(gx, zw - 1.5), x0: gx - 25, x1: gx + 25 }); }   // sable mouillé, au bord de l'eau
    }
    for (const s of out) s.d = Math.hypot(s.x - px, s.z - pz);
    // quotas : la plupart sur le sable, mais toujours quelques baigneurs dans l'eau et quelques promeneurs
    const lo = typeof Game !== 'undefined' && Game.qKey === 'low', near = out.filter(s => s.d < 160).sort((a, b) => a.d - b.d), Q = lo ? { sand: 22, water: 6, walk: 3 } : { sand: 50, water: 15, walk: 7 }, res = [];
    for (const s of near) { const c = s.k === 'wade' || s.k === 'float' ? 'water' : s.k === 'walk' ? 'walk' : 'sand'; if (Q[c] > 0) { Q[c]--; res.push(s); } }
    return res.slice(0, this.N);
  },
  update(dt, G) {
    if (!this.crowd) return;
    this.t += dt;
    const inside = G.mode === 'interior', P = G.focusPos();
    this.crowd.group.visible = !inside;
    if ((this.chk -= dt) <= 0) {
      this.chk = 1.0;
      const want = (!inside && this.open(G)) ? this.slots(P.x, P.z) : [], keep = new Set(want.map(s => s.key));
      for (const [k, p] of this.people) if (!keep.has(k) && !(p.flee > 0)) { this.crowd.release(p.slot); this.people.delete(k); }
      for (const s of want) if (!this.people.has(s.key)) {
        const app = makeSwimAppearance(Math.floor(hash2(s.x * 3.1, s.z * 1.7, 909) * 4294967295)), slot = this.crowd.alloc(app);
        if (slot < 0) break;
        this.people.set(s.key, Object.assign({ app, slot, t: hash2(s.x, s.z, 910) * 20, phase: 0, flee: 0, fx: 0, fz: 0 }, s));
      }
      const st = this.stats; st.lying = st.standing = st.water = st.walking = 0;
      for (const [, p] of this.people) { if (p.k === 'lie' || p.k === 'prone') st.lying++; else if (p.k === 'wade' || p.k === 'float') st.water++; else if (p.k === 'walk') st.walking++; else st.standing++; }
    }
    if (!this.people.size) { this.crowd.commit(); return; }
    // une voiture qui fonce sur eux : ils se lèvent et s'écartent
    const car = G.mode === 'car' ? G.player : null, cs = car ? Math.hypot(car.vel.x, car.vel.z) : 0;
    const Q = _lifeP;
    for (const [, p] of this.people) {
      p.t += dt;
      if (car && cs > 2 && !(p.flee > 0) && p.k !== 'float' && p.k !== 'wade') {
        const dx = p.x - car.pos.x, dz = p.z - car.pos.z, d = Math.hypot(dx, dz);
        if (d < 4 + cs * 0.6 && (dx * car.vel.x + dz * car.vel.z) > 0) { const s = Math.sign(dx * car.vel.z - dz * car.vel.x) || 1; p.flee = 3; p.fx = car.vel.z / cs * s; p.fz = -car.vel.x / cs * s; p.k = 'flee'; }
      }
      Q.x = p.x; Q.y = p.y; Q.z = p.z; Q.yaw = p.yaw; Q.fall = 0; Q.mode = 'idle'; Q.speed = 0; Q.headYaw = 0; Q.gesture = 0; Q.t = p.t; Q.nod = 0; Q.lean = 0;
      if (p.k === 'lie' || p.k === 'prone') {   // allongé sur la serviette, la tête vers le parasol
        const pr = p.k === 'prone', fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
        Q.fall = pr ? -1 : 1; Q.x = p.x + fx * (pr ? -0.85 : 0.85); Q.z = p.z + fz * (pr ? -0.85 : 0.85); Q.y = p.y + (pr ? 0.26 : 0);
      } else if (p.k === 'chat') { Q.mode = 'chat'; p.gT = (p.gT || 0) - dt; if (p.gT < 0) { p.gT = 2 + Math.random() * 5; p.gOn = 1 + Math.random(); } if (p.gOn > 0) p.gOn -= dt; p.gest = lerp(p.gest || 0, p.gOn > 0 ? 1 : 0, damp(4, dt)); Q.gesture = p.gest; Q.nod = Math.sin(p.t * 2.2) * 0.04; }
      else if (p.k === 'float') { Q.fall = 1; Q.y = WATER - 0.2 + Math.sin(p.t * 0.9) * 0.03; Q.yaw = p.yaw + Math.sin(p.t * 0.1) * 0.3; }
      else if (p.k === 'wade') { Q.y = p.y + Math.sin(p.t * 1.1) * 0.02; Q.yaw = p.yaw + Math.sin(p.t * 0.3) * 0.4; }
      else if (p.k === 'walk') {
        const sp = 1.05; p.x += Math.sin(p.yaw) * sp * dt; if (p.x > p.x1) p.yaw = -Math.PI / 2; if (p.x < p.x0) p.yaw = Math.PI / 2;
        p.phase += dt * gaitRate(sp, p.app.height, p.app.stride); Q.x = p.x; Q.y = World.terrainFlat(p.x, p.z); Q.mode = 'walk'; Q.speed = sp; Q.phase = p.phase;
      } else if (p.k === 'flee') {
        p.flee -= dt; const sp = 3.2; p.x += p.fx * sp * dt; p.z += p.fz * sp * dt; p.yaw = Math.atan2(p.fx, p.fz); p.phase += dt * gaitRate(sp, p.app.height, p.app.stride);
        Q.x = p.x; Q.z = p.z; Q.y = World.terrainFlat(p.x, p.z); Q.yaw = p.yaw; Q.mode = 'walk'; Q.speed = sp; Q.phase = p.phase;
        if (p.flee <= 0) { p.k = 'stand'; p.y = Q.y; }
      }
      poseHuman(this.crowd, p.slot, p.app, Q);
    }
    this.crowd.commit();
  },
};

const Clubs = {
  crowd: null, door: null, people: [], props: null, chk: 0, t: 0,
  isOpen() { const t = typeof Game !== 'undefined' ? Game.tod : 12; return t >= 22 || t < 6; },
  init(scene) {
    if (this.crowd) return;
    this.crowd = new CrowdRenderer(10, true); scene.add(this.crowd.group);
    // cordons : poteaux chromés et corde rouge (un seul maillage déplacé d'un club à l'autre)
    const parts = []; for (let k = 0; k < 4; k++) parts.push(cyl(0.035, 0.035, 0.95, 8, 0, 0.475, -k * 1.1), cyl(0.13, 0.14, 0.03, 12, 0, 0.015, -k * 1.1), sph(0.05, 8, 6, 0, 0.97, -k * 1.1));
    this.props = new THREE.Group();
    this.props.add(new THREE.Mesh(mergeGeos(parts), M.metalLight));
    const rope = []; for (let k = 0; k < 3; k++) rope.push(bx(0.04, 0.04, 1.1, 0, 0.82, -k * 1.1 - 0.55));
    this.props.add(new THREE.Mesh(mergeGeos(rope), IM.rope || std({ color: 0x9a1a2a, roughness: 0.7 })));
    this.props.visible = false; scene.add(this.props);
  },
  clear() { for (const p of this.people) this.crowd.release(p.slot); this.people = []; this.door = null; this.props.visible = false; },
  nearestDoor(x, z, r) { let best = null, bd = r; Streamer.forDoors(x, z, r, d => { if (!d.b.club) return; const dd = Math.hypot(d.x - x, d.z - z); if (dd < bd) { bd = dd; best = d; } }); return best; },
  update(dt, G) {
    if (!this.crowd) return;
    this.t += dt;
    const inside = G.mode === 'interior', P = G.focusPos();
    this.crowd.group.visible = !inside;
    if ((this.chk -= dt) <= 0) {
      this.chk = 1.0;
      const d = !inside && this.isOpen() ? this.nearestDoor(P.x, P.z, 110) : null;
      if (d !== this.door) { this.clear(); if (d) this.spawn(d); }
    }
    const Q = _lifeP;
    for (const p of this.people) {
      p.t += dt; Q.x = p.x; Q.y = p.y; Q.z = p.z; Q.yaw = p.yaw + (p.bouncer ? 0 : Math.sin(p.t * 0.4) * 0.15); Q.fall = 0; Q.mode = p.mode; Q.speed = 0; Q.headYaw = p.bouncer ? Math.sin(p.t * 0.3) * 0.5 : 0; Q.t = p.t; Q.lean = 0;
      Q.nod = p.mode === 'chat' ? Math.sin(p.t * 2.2) * 0.04 : 0;
      if (p.mode === 'chat') { p.gT -= dt; if (p.gT < 0) { p.gT = 2 + Math.random() * 5; p.gOn = 1 + Math.random(); } if (p.gOn > 0) p.gOn -= dt; p.gest = lerp(p.gest, p.gOn > 0 ? 1 : 0, damp(4, dt)); Q.gesture = p.gest; } else Q.gesture = 0;
      poseHuman(this.crowd, p.slot, p.app, Q);
    }
    this.crowd.commit();
  },
  spawn(d) {
    const a = d.b.acc, f = a.face, nx = [1, -1, 0, 0][f], nz = [0, 0, 1, -1][f], tx = -nz, tz = nx, y = d.y;
    this.door = d;
    const R = rng(Math.floor(hash2(a.x, a.z, 931) * 4294967295) + Math.floor(Game.tod));
    const add = (app, x, z, yaw, mode, bouncer) => { const slot = this.crowd.alloc(app); if (slot < 0) return; this.people.push({ app, slot, x, z, y, yaw, mode, bouncer, t: R() * 9, gT: R() * 3, gOn: 0, gest: 0 }); };
    // videur à côté de la porte, face à la rue
    add(makeStaffAppearance(Math.floor(R() * 4294967295), 'bouncer'), a.x + nx * 0.9 + tx * 1.3, a.z + nz * 0.9 + tz * 1.3, Math.atan2(nx, nz), 'idle', true);
    // file d'attente le long de la façade, derrière les cordons
    const n = 4 + Math.floor(R() * 5);
    for (let k = 0; k < n; k++) { const s = -1.9 - k * 0.72, off = 1.25 + (R() - 0.5) * 0.15; add(makePartyAppearance(Math.floor(R() * 4294967295)), a.x + nx * off + tx * s, a.z + nz * off + tz * s, Math.atan2(tx, tz) + (R() - 0.5) * 0.6 + (k % 3 === 1 ? Math.PI * 0.8 : 0), k % 3 === 1 || k % 3 === 2 ? 'chat' : R() < 0.4 ? 'text' : 'idle', false); }
    // cordons entre la file et le trottoir
    this.props.position.set(a.x + nx * 1.85 + tx * -1.5, y, a.z + nz * 1.85 + tz * -1.5); this.props.rotation.y = Math.atan2(tx, tz); this.props.visible = true;
  },
};
