/* =====================================================================
   Module 07g : missions libres et répétables
   - points de mission répartis dans toute la ville (cercles lumineux colorés,
     visibles sur la mini-carte et la carte) ; on s'y arrête en voiture et on appuie sur E
   - Courses de rue (pilotes adverses), Livraisons chronométrées (normale, fragile, urgente),
     Taxi (trois clients à la suite, note et pourboire), Semer la police, Poursuite d'un fuyard
     (l'immobiliser en le percutant — arcade, sans arme)
   - médailles bronze / argent / or, série de réussites (bonus), meilleure médaille gardée par mission
   - les adversaires sont de vraies voitures physiques (mêmes lois que la tienne) pilotées le long
     d'un itinéraire, qui ralentissent avant les virages et évitent le trafic
   ===================================================================== */
const MS_CELL = 5;   // une mission possible tous les 5 îlots (600 m)
const MTYPE = {
  delivery: { name: 'Livraison', col: 0x2fd27a, css: '#2fd27a', letter: 'L', need: 1 },
  taxi: { name: 'Taxi', col: 0xffc21a, css: '#ffc21a', letter: 'T', need: 1 },
  race: { name: 'Course de rue', col: 0xb44cff, css: '#b44cff', letter: 'C', need: 2 },
  evade: { name: 'Semer la police', col: 0x3d7bff, css: '#3d7bff', letter: 'S', need: 3 },
  chase: { name: 'Poursuite', col: 0xff3b30, css: '#ff3b30', letter: 'P', need: 4 },
};
const MNAMES = {
  race: ['Circuit des Docks', 'Sprint des Avenues', 'Boucle de Minuit', 'Grand Prix du Centre', 'Ligne Rouge', 'Course du Phare', 'Défi des Boulevards', 'Rallye des Quartiers'],
  delivery: { normal: ['Colis express', 'Pièces détachées', 'Livraison de pizzas', 'Courrier recommandé'], fragile: ['Livraison fragile', 'Caisse de verrerie', 'Gâteau de mariage'], urgent: ['Course contre la montre', 'Médicaments urgents', 'Dossier confidentiel'] },
  taxi: ['Taxi de jour', 'Chauffeur privé', 'Service de nuit', 'Navette du centre'],
  evade: ['Semer la police', 'Fuite éclair', 'Disparaître'],
  chase: ['Rattraper le fuyard', 'Voiture volée', 'Course-poursuite'],
};
const MEDAL = ['—', 'Bronze', 'Argent', 'Or'], MEDAL_CSS = ['#777', '#c98a4b', '#c8ccd2', '#ffcf3a'], MEDAL_K = [0, 1, 1.3, 1.7];
function fmtClock(t) { t = Math.max(0, t); const m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + (s < 10 ? '0' : '') + s; }

/* ------------------------- pilote d'une voiture de mission ------------------------- */
class MissionDriver {
  constructor(G, type, color, pts, o) {
    const sp = vehicleSpec(type); this.cgZ = sp.cgZ; this.type = type; this.name = o.name || CAR_TYPES[type].name;
    const v = this.veh = new Vehicle(sp); v.kind = 'mission'; v.mission = this; v.boostSet = true;
    this.mm = makeCarMesh(type, color); G.scene.add(this.mm.group); carMeshLOD(this.mm, 0);
    this.lane = o.lane === undefined ? 2.4 : o.lane; this.vmax = o.vmax || 32; this.skill = o.skill || 0.85;
    this.hold = true; this.stopped = false; this.hp = 100; this.finishT = 0; this.stuckT = 0; this.revT = 0; this.longStuck = 0;
    this.setPath(pts); v.setPose(o.x, o.z, o.yaw);
  }
  setPath(pts) { this.P = pts; this.cum = [0]; for (let k = 1; k < pts.length; k++) this.cum.push(this.cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z)); this.k = 1; this.atEnd = false; }
  get prog() { const P = this.P, k = Math.min(this.k, P.length - 1), p = this.veh.pos; return this.cum[k] - Math.hypot(P[k].x - p.x, P[k].z - p.z); }
  get total() { return this.cum[this.cum.length - 1]; }
  drive(dt, obstacles, visible) {
    const v = this.veh, p = v.pos, P = this.P;
    if (this.hold || this.stopped) { v.control(0, 1, 0, true, dt, false); return; }
    while (this.k < P.length - 1) {
      const a = P[this.k - 1], b = P[this.k], sx = b.x - a.x, sz = b.z - a.z;
      if (Math.hypot(b.x - p.x, b.z - p.z) < 12 || (p.x - b.x) * sx + (p.z - b.z) * sz > 0) this.k++; else break;
    }
    const end = P[P.length - 1];
    if (this.k >= P.length - 1 && Math.hypot(end.x - p.x, end.z - p.z) < 16) this.atEnd = true;
    // point visé (poursuite pure le long de l'itinéraire), décalé sur la voie de droite
    const LA = 9 + v.speed * 0.42;
    let px = p.x, pz = p.z, rem = LA, kk = this.k, tx = P[kk].x, tz = P[kk].z, dirx = 0, dirz = 1;
    while (kk < P.length) {
      const dx = P[kk].x - px, dz = P[kk].z - pz, L = Math.hypot(dx, dz);
      if (L > 1e-3) { dirx = dx / L; dirz = dz / L; }
      if (L >= rem) { tx = px + dirx * rem; tz = pz + dirz * rem; break; }
      rem -= L; px = P[kk].x; pz = P[kk].z; tx = px; tz = pz; kk++;
    }
    tx += -dirz * this.lane; tz += dirx * this.lane;
    // vitesse : on freine avant les virages (vitesse de passage selon l'angle et la pluie)
    let vt = this.vmax, dist = Math.hypot(P[this.k].x - p.x, P[this.k].z - p.z);
    const wet = lerp(1, 0.84, Env.wet);
    for (let j = this.k; j < P.length - 1 && dist < 230; j++) {
      const a = P[j - 1], b = P[j], c = P[j + 1];
      const ux = b.x - a.x, uz = b.z - a.z, wx = c.x - b.x, wz = c.z - b.z, lu = Math.hypot(ux, uz) || 1, lw = Math.hypot(wx, wz) || 1;
      const ang = Math.acos(clamp((ux * wx + uz * wz) / (lu * lw), -1, 1));
      if (ang > 0.35) { const vc = lerp(26, 9.5, clamp(ang / (Math.PI / 2), 0, 1.3)) * (0.82 + 0.25 * this.skill) * wet; vt = Math.min(vt, Math.sqrt(vc * vc + 2 * 7.5 * Math.max(0, dist - 8))); }
      dist += lw;
    }
    if (this.atEnd) vt = 0;
    // évitement : on contourne les véhicules lents devant
    let avoidV = 1e9;
    { const f0 = fwdOf(v.yaw), fx0 = f0.x, fz0 = f0.z, rx0 = -fz0, rz0 = fx0; let shift = 0, nearest = 60;
      for (const o of obstacles) {
        if (o === v) continue;
        const ox = o.pos.x - p.x, oz = o.pos.z - p.z, fw0 = ox * fx0 + oz * fz0; if (fw0 <= 1 || fw0 > 60) continue;
        const lt = ox * rx0 + oz * rz0, need = (o.W || 1.9) / 2 + 2.0; if (Math.abs(lt) > need) continue;
        const side = lt > 0.4 ? -1 : (lt < -0.4 ? 1 : -1);
        if (fw0 < nearest) { nearest = fw0; shift = side < 0 ? lt - need : lt + need; }
        const ov = o.vel ? (o.vel.x * fx0 + o.vel.z * fz0) : 0;
        avoidV = Math.min(avoidV, Math.sqrt(Math.pow(Math.max(5, ov + 6), 2) + 2 * 7 * Math.max(0, fw0 - 6)));
      }
      if (shift) { const k = clamp(1.6 - nearest / 35, 0.2, 1); shift = clamp(shift, -3.6, 3.6); tx += rx0 * shift * k; tz += rz0 * shift * k; } }
    const f = fwdOf(v.yaw), dx = tx - p.x, dz = tz - p.z, fw = dx * f.x + dz * f.z, lf = dx * f.z - dz * f.x;
    const ang = Math.atan2(lf, fw), steer = clamp(-ang * 1.9 + v.w * 0.32, -1, 1);
    if (this.revT > 0) { this.revT -= dt; v.control(0.75, 0, this.revSteer, false, dt, true); return; }
    vt = Math.min(vt * clamp(1.25 - Math.abs(ang) * 0.85, 0.3, 1), avoidV);
    let thr = 0, brk = 0;
    if (vt < 0.5) brk = 1; else if (v.speed < vt) thr = clamp((vt - v.speed) / 4 + 0.45, 0, 1); else if (v.speed > vt + 2) brk = clamp((v.speed - vt) / 7, 0, 1);
    if (thr > 0.5 && v.speed < 1.2) this.stuckT += dt; else this.stuckT = Math.max(0, this.stuckT - dt);
    if (this.stuckT > 1.3) { this.stuckT = 0; this.revT = 1.5; this.revSteer = -Math.sign(steer || 1); this.longStuck++; }
    if (v.speed > 6) this.longStuck = 0;
    // bloqué pour de bon et hors de vue : remis sur l'itinéraire un peu plus loin
    if (this.longStuck >= 3 && !visible(p)) {
      const k = Math.min(this.k + 1, P.length - 1), a = P[k - 1], b = P[k], yaw = Math.atan2(b.x - a.x, b.z - a.z);
      v.setPose(a.x + Math.sin(yaw) * 10 - Math.cos(yaw) * this.lane, a.z + Math.cos(yaw) * 10 + Math.sin(yaw) * this.lane, yaw); this.k = k; this.longStuck = 0; this.revT = 0;
    }
    v.control(thr, brk, steer, false, dt, false);
  }
  render(cam) {
    const v = this.veh, f = fwdOf(v.yaw), mm = this.mm, cg = this.cgZ;
    mm.group.position.set(v.pos.x - f.x * cg, v.pos.y, v.pos.z - f.z * cg); mm.group.rotation.set(0, v.yaw, 0);
    mm.mesh.position.y = v.bounce; mm.mesh.rotation.set(-v.pitch * 0.85, 0, v.roll * 0.85, 'YXZ');
    const u = mm.u;
    if (u) { u.uSpin.value = v.wheelRot % (Math.PI * 2); u.uSteer.value = v.delta; u.uBrake.value = v.brake > 0.1 ? 1.8 : 0; u.uHead.value = CarPool.night * 2.4; u.uTail.value = 0.15 + CarPool.night * 0.9; if (u.uDrl) u.uDrl.value = 0.6; }
    carMeshLOD(mm, cam ? cam.position.distanceTo(v.pos) : 0);
  }
  dispose(G) { G.scene.remove(this.mm.group); }
}

/* ------------------------- missions ------------------------- */
const Missions = {
  sites: new Map(), active: null, drivers: [], bodies: [], leftovers: [], markers: [], hold: false, t: 0, listT: 0, near: [], uiT: 0, result: null,
  /* ---- génération déterministe des points de mission ---- */
  site(I, J) {
    const key = I + ',' + J; if (this.sites.has(key)) return this.sites.get(key);
    let s = null;
    if (hash2(I, J, 8101) < 0.62) {
      const i = I * MS_CELL + 1 + Math.floor(hash2(I, J, 8102) * 3), j = J * MS_CELL + 1 + Math.floor(hash2(I, J, 8103) * 3);
      if (World.urb(i * B, j * B) < S_EDGE - 200) {
        const order = hash2(I, J, 8104) < 0.5 ? [0, 1] : [1, 0];
        for (const ax of order) {
          if (ax === 0 && World.segExists(i, j, 0)) { const off = World.roadInfo(i, World.urb(i * B, (j + 0.5) * B)).offs[0]; s = { x: i * B - off, z: (j + 0.5) * B, yaw: 0, node0: [i, j + 1], back: [i, j] }; break; }
          if (ax === 1 && World.segExists(j, i, 1)) { const off = World.roadInfo(j, World.urb((i + 0.5) * B, j * B)).offs[0]; s = { x: (i + 0.5) * B, z: j * B + off, yaw: Math.PI / 2, node0: [i + 1, j], back: [i, j] }; break; }
        }
        if (s) {
          const r = hash2(I, J, 8105);
          s.type = r < 0.3 ? 'delivery' : r < 0.55 ? 'taxi' : r < 0.8 ? 'race' : (hash2(I, J, 8106) < 0.5 ? 'evade' : 'chase');
          s.variant = s.type === 'delivery' ? ['normal', 'fragile', 'urgent'][Math.floor(hash2(I, J, 8107) * 3)] : s.type === 'evade' ? (hash2(I, J, 8108) < 0.5 ? 2 : 3) : 0;
          const L = s.type === 'delivery' ? MNAMES.delivery[s.variant] : MNAMES[s.type];
          s.name = L[Math.floor(hash2(I, J, 8109) * L.length)]; s.id = 'm' + I + '_' + J; s.I = I; s.J = J;
        }
      }
    }
    this.sites.set(key, s); if (this.sites.size > 4000) this.sites.delete(this.sites.keys().next().value);
    return s;
  },
  forSites(x0, z0, x1, z1, cb) {
    const C = MS_CELL * B, i0 = Math.floor(x0 / C), i1 = Math.floor(x1 / C), j0 = Math.floor(z0 / C), j1 = Math.floor(z1 / C);
    if ((i1 - i0 + 1) * (j1 - j0 + 1) > 900) return;
    for (let I = i0; I <= i1; I++) for (let J = j0; J <= j1; J++) { const s = this.site(I, J); if (s && s.x >= x0 && s.x <= x1 && s.z >= z0 && s.z <= z1) cb(s); }
    const T = this.findTrial ? this.findTrial() : null; if (T && T.x >= x0 && T.x <= x1 && T.z >= z0 && T.z <= z1) cb(T);   // v64 : circuit Vyraze
  },
  unlocked(s) { return Career.level >= MTYPE[s.type].need; },
  medalOf(s) { return Career.s.medals[s.id] || 0; },
  /* ---- points de route utiles ---- */
  curbAt(x, z, R) {
    const n = Route.nearestNode(x, z), [i, j] = n, c = [];
    if (World.segExists(i, j, 0)) c.push([0, i, j]); if (World.segExists(i, j - 1, 0)) c.push([0, i, j - 1]);
    if (World.segExists(j, i, 1)) c.push([1, j, i]); if (World.segExists(j, i - 1, 1)) c.push([1, j, i - 1]);
    if (!c.length) return null;
    const [ax, line, k] = c[Math.floor(R() * c.length)], dir = R() < 0.5 ? 1 : -1, mid = (k + 0.5) * B;
    const inf = World.roadInfo(line, ax === 0 ? World.urb(line * B, mid) : World.urb(mid, line * B)), off = inf.offs[0], sw = inf.w / 2 + 1.5;
    if (ax === 0) return { x: line * B - dir * off, z: mid, sx: line * B - dir * sw, sz: mid, yaw: laneYaw(0, dir), node: [line, dir > 0 ? k + 1 : k] };
    return { x: mid, z: line * B + dir * off, sx: mid, sz: line * B + dir * sw, yaw: laneYaw(1, dir), node: [dir > 0 ? k + 1 : k, line] };
  },
  pathLen(pts) { let L = 0; for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z); return L; },
  /* destination en ville à une distance de route comprise entre dmin et dmax */
  pickDest(fx, fz, dmin, dmax, R, dirYaw, startNode) {
    const s0 = startNode || Route.nearestNode(fx, fz); let best = null;
    for (let t = 0; t < 40; t++) {
      const a = dirYaw !== undefined ? dirYaw + (R() - 0.5) * 2.0 : R() * 6.283, r = dmin * 0.75 + R() * (dmax - dmin) * 0.75;
      const x = fx + Math.sin(a) * r, z = fz + Math.cos(a) * r;
      if (World.urb(x, z) > S_EDGE - 150) continue;
      const c = this.curbAt(x, z, R); if (!c) continue;
      const nodes = Route.search(s0, Route.nearestNode(c.x, c.z)); if (!nodes) continue;
      const pts = nodes.map(n => ({ x: n[0] * B, z: n[1] * B })), len = this.pathLen(pts) + Math.hypot(pts[0].x - fx, pts[0].z - fz);
      if (len >= dmin && len <= dmax * 1.5) { best = { c, pts, len }; break; }
      if (!best || Math.abs(len - (dmin + dmax) / 2) < Math.abs(best.len - (dmin + dmax) / 2)) best = { c, pts, len };
    }
    return best;
  },
  /* ---- marqueurs (cercle au sol + colonne de lumière), pool réutilisé ---- */
  init(scene) {
    if (this.group) return;
    this.group = new THREE.Group(); scene.add(this.group);
    const colG = new THREE.CylinderGeometry(2.6, 2.6, 1, 28, 1, true); colG.translate(0, 0.5, 0);
    const ringG = new THREE.RingGeometry(2.3, 3.0, 40); ringG.rotateX(-Math.PI / 2);
    const mk = (o) => new THREE.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }, o));   // mélange normal : la couleur reste lisible sur le ciel
    for (let k = 0; k < 12; k++) {
      const mc = mk({ color: 0xffffff, opacity: 0.28 }), mr = mk({ color: 0xffffff, opacity: 0.85 });
      const g = new THREE.Group(), col = new THREE.Mesh(colG, mc), ring = new THREE.Mesh(ringG, mr); col.renderOrder = 3; ring.renderOrder = 3;
      g.add(col, ring); g.visible = false; this.group.add(g); this.markers.push({ g, col, ring, mc, mr });
    }
  },
  warm(add) { if (!this.markers.length) return; const m = this.markers[0]; const g = new THREE.Group(); g.add(new THREE.Mesh(m.col.geometry, m.mc), new THREE.Mesh(m.ring.geometry, m.mr)); add(g, 80); },
  setMarker(k, x, z, color, h, r, pulse) {
    const m = this.markers[k]; if (!m) return;
    m.g.visible = true; m.g.position.set(x, World.heightAt(x, z) + 0.06, z);
    m.mc.color.setHex(color); m.mr.color.setHex(color);
    const s = r * (1 + (pulse ? 0.06 * Math.sin(this.t * 5) : 0)); m.ring.scale.set(s, 1, s); m.col.scale.set(r, h, r);
    m.mc.opacity = h > 20 ? 0.4 : 0.32; m.mr.opacity = 0.85 + 0.15 * Math.sin(this.t * 4);
  },
  /* ---- interaction ---- */
  nearSite(G) {
    if (this.active || G.mode === 'interior' || (typeof Heists !== 'undefined' && Heists.active)) return null;
    const P = G.mode === 'car' ? G.player.pos : Foot.pos; let best = null, bd = G.mode === 'car' ? 8 : 6;
    for (const s of this.near) { const d = Math.hypot(s.x - P.x, s.z - P.z); if (d < bd) { bd = d; best = s; } }
    return best;
  },
  label(G, s) {
    const T = MTYPE[s.type], m = this.medalOf(s);
    if (!this.unlocked(s)) return T.name + ' « ' + s.name + ' » — niveau ' + T.need + ' requis';
    if (G.mode !== 'car') return T.name + ' « ' + s.name + ' » — monte dans une voiture';
    if (G.player.speed > 6) return T.name + ' : arrête-toi dans le cercle';
    return 'Mission ' + T.name.toLowerCase() + ' « ' + s.name + ' »' + (m ? ' (meilleure : ' + MEDAL[m] + ')' : '');
  },
  tryStart(G) {
    const s = this.nearSite(G); if (!s) return false;
    if (!this.unlocked(s)) { UIHooks.toast('Niveau ' + MTYPE[s.type].need + ' requis'); return true; }
    if (G.mode !== 'car') { UIHooks.toast('Il te faut une voiture pour cette mission'); return true; }
    if (G.player.speed > 6) return true;
    if (s.type === 'taxi' && Wanted.stars > 0) { UIHooks.toast('Aucun client ne monte avec la police aux trousses'); return true; }
    this.start(G, s); return true;
  },
  start(G, s) {
    const R = Math.random, m = { site: s, type: s.type, t: 0, offT: 0, title: s.name, obj: '', timer: null, marks: [], h0: G.player.health, hits: 0, stage: 'go', hitCd: 0 };
    this.active = m; this.result = null;
    if (Career.s.hint) { Career.s.hint = false; Career.touch(); }
    if (s.type === 'race') this.startRace(G, m, R);
    else if (s.type === 'delivery') this.startDelivery(G, m, R);
    else if (s.type === 'taxi') this.startTaxi(G, m, R);
    else if (s.type === 'trial') this.startTrial(G, m, R);
    else if (s.type === 'evade') this.startEvade(G, m, R);
    else this.startChase(G, m, R);
    if (!this.active) return;
    Sfx.chime(5); this.showIntro(m);
  },
  /* ================= course de rue ================= */
  startRace(G, m, R) {
    const s = m.site, v = G.player;
    // itinéraire : départ → deux points de passage → arrivée, environ 2 km
    let nodes = [s.node0], cur = s.node0, x = cur[0] * B, z = cur[1] * B, yaw = s.yaw;
    for (let leg = 0, tries = 0; leg < 3 && tries < 9; tries++) {
      const d = this.pickDest(x, z, 520, 820, R, yaw); if (!d) continue;
      const ns = Route.search(cur, Route.nearestNode(d.c.x, d.c.z)); if (!ns || ns.length < 3) continue;
      // pas de demi-tour sur le tronçon déjà parcouru, pas de passage deux fois au même carrefour
      const back = nodes.length > 1 ? nodes[nodes.length - 2] : s.back;
      if (ns[1][0] === back[0] && ns[1][1] === back[1]) continue;
      const seen = new Set(nodes.map(n => n[0] + ',' + n[1])); if (ns.slice(1).some(n => seen.has(n[0] + ',' + n[1]))) continue;
      leg++;
      nodes = nodes.concat(ns.slice(1)); cur = nodes[nodes.length - 1]; x = cur[0] * B; z = cur[1] * B;
      const a = nodes[nodes.length - 2]; yaw = Math.atan2(cur[0] - a[0], cur[1] - a[1]);
    }
    if (nodes.length < 4) { this.abort(G, 'Itinéraire introuvable ici'); return; }
    const pts = [{ x: s.x, z: s.z }, ...nodes.map(n => ({ x: n[0] * B, z: n[1] * B }))];
    // l'arrivée au milieu du dernier tronçon (pas dans un carrefour)
    const a = pts[pts.length - 2], b = pts[pts.length - 1]; pts[pts.length - 1] = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    m.len = this.pathLen(pts); m.pts = pts;
    // points de passage : virages + un toutes les ~260 m
    const cps = []; let acc = 0;
    for (let k = 1; k < pts.length - 1; k++) {
      const p0 = pts[k - 1], p1 = pts[k], p2 = pts[k + 1]; acc += Math.hypot(p1.x - p0.x, p1.z - p0.z);
      const turn = Math.abs((p1.x - p0.x) * (p2.z - p1.z) - (p1.z - p0.z) * (p2.x - p1.x)) > 1;
      if ((turn || acc > 250) && Math.hypot(p1.x - s.x, p1.z - s.z) > 50) { cps.push({ x: p1.x, z: p1.z }); acc = 0; }
    }
    cps.push(pts[pts.length - 1]); m.cps = cps; m.ci = 0;
    m.cpCum = cps.map(c => { let best = 0, bd = 1e9, L = 0; for (let k = 1; k < pts.length; k++) { L += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z); const d = Math.hypot(pts[k].x - c.x, pts[k].z - c.z); if (d < bd) { bd = d; best = L; } } return best; });
    // grille de départ : toi en arrière à droite, trois adversaires
    const L = Career.level, f = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) }, l = { x: Math.cos(s.yaw), z: -Math.sin(s.yaw) };
    v.setPose(s.x - f.x * 4, s.z - f.z * 4, s.yaw); v.health = Math.max(v.health, 60);
    const pool = L >= 6 ? ['sport', 'coupe', 'sport'] : L >= 4 ? ['coupe', 'sedan2', 'sport'] : ['hatch2', 'sedan2', 'coupe'];
    const cols = [0xf0b400, 0x1d5fd6, 0x16a05a], names = ['Vipère', 'Le Marquis', 'Nina Rapido'];
    const grid = [[-4, 3.3], [6, 0], [6, 3.3]];
    m.rivals = [];
    for (let k = 0; k < 3; k++) {
      const [fo, lo] = grid[k], x0 = s.x + f.x * fo + l.x * lo, z0 = s.z + f.z * fo + l.z * lo;
      const d = new MissionDriver(G, pool[k], cols[k], pts, { x: x0, z: z0, yaw: s.yaw, lane: [1.2, 2.6, 1.8][k], vmax: 31 + L * 0.8 + k * 1.2, skill: 0.78 + k * 0.06, name: names[k] });
      m.rivals.push(d); this.drivers.push(d);
    }
    m.stage = 'count'; m.count = 3.6; this.hold = true;
    m.obj = 'Prépare-toi…'; m.timer = 'up';
    this.gps(cps[0]);
  },
  updateRace(G, m, dt) {
    const v = G.player;
    if (m.stage === 'count') {
      m.marks = [{ x: m.cps[0].x, z: m.cps[0].z, col: 0xffd21a, h: 34, r: 1.9 }];
      const c0 = Math.ceil(m.count); m.count -= dt; const c1 = Math.ceil(m.count);
      if (c1 !== c0 && c1 > 0) { this.countShow(String(c1)); Sfx.chime(4); }
      if (m.count <= 0) { m.stage = 'run'; m.t = 0; this.hold = false; for (const r of m.rivals) r.hold = false; this.countShow('Partez !'); Sfx.chime(5); }
      return;
    }
    // points de passage du joueur
    const cp = m.cps[m.ci];
    if (G.mode === 'car' && Math.hypot(v.pos.x - cp.x, v.pos.z - cp.z) < 15) {
      m.ci++; Sfx.chime(0);
      if (m.ci >= m.cps.length) { const pos = 1 + m.rivals.filter(r => r.finishT > 0).length; this.finishRace(G, m, pos); return; }
      this.gps(m.cps[m.ci]);
    }
    // classement en direct
    const myProg = m.ci < m.cps.length ? m.cpCum[m.ci] - Math.hypot(v.pos.x - m.cps[m.ci].x, v.pos.z - m.cps[m.ci].z) : 1e9;
    let pos = 1;
    for (const r of m.rivals) {
      if (r.atEnd && !r.finishT) { r.finishT = m.t; r.stopped = true; UIHooks.toast(r.name + ' a franchi l\'arrivée'); }
      if (r.finishT || r.prog > myProg) pos++;
      // les adversaires restent dans la course (un peu plus vite derrière, un peu moins devant)
      const diff = myProg - r.prog; r.veh.boost = clamp(1 + diff / 520, 0.84, 1.32);
    }
    m.pos = pos;
    m.obj = 'Position ' + pos + '/4  ·  point ' + Math.min(m.ci + 1, m.cps.length) + '/' + m.cps.length;
    m.marks = [{ x: cp.x, z: cp.z, col: m.ci === m.cps.length - 1 ? 0xffffff : 0xffd21a, h: 34, r: 1.9 }];
    if (m.cps[m.ci + 1]) m.marks.push({ x: m.cps[m.ci + 1].x, z: m.cps[m.ci + 1].z, col: 0xffd21a, h: 8, r: 1.2 });
    const firstDone = m.rivals.filter(r => r.finishT).map(r => r.finishT);
    if (firstDone.length === 3) { this.finishRace(G, m, 4); return; }
    if (firstDone.length && m.t - Math.min(...firstDone) > 120) this.finishRace(G, m, 4);
  },
  finishRace(G, m, pos) {
    const medal = pos === 1 ? 3 : pos === 2 ? 2 : pos === 3 ? 1 : 0;
    if (!medal) { this.fail(G, 'Hors du podium (' + pos + 'e)'); return; }
    this.success(G, medal, 400 + m.len * 0.25, 'Arrivée ' + (pos === 1 ? '1re' : pos + 'e') + ' en ' + fmtClock(m.t), 180);
  },
  /* ================= livraison ================= */
  startDelivery(G, m, R) {
    const s = m.site, v = G.player, urgent = s.variant === 'urgent';
    const d = this.pickDest(v.pos.x, v.pos.z, urgent ? 700 : 900, urgent ? 1300 : 1800, R);
    if (!d) { this.abort(G, 'Pas de destination trouvée'); return; }
    m.dest = d.c; m.len = d.len; m.limit = Math.round(d.len / (urgent ? 12.5 : 10.5) + 18); m.timer = 'down';
    m.fragile = s.variant === 'fragile'; m.obj = 'Livre le colis au point vert';
    this.gps(m.dest);
  },
  updateDelivery(G, m, dt) {
    const v = G.player, d = m.dest, dd = Math.hypot(v.pos.x - d.x, v.pos.z - d.z);
    m.marks = [{ x: d.x, z: d.z, col: 0x2fd27a, h: dd > 60 ? 40 : 7, r: 1.4 }];
    const dmg = Math.max(0, m.h0 - v.health);
    m.obj = (m.fragile ? 'Colis fragile : ' + Math.max(0, Math.round(100 - dmg / 30 * 100)) + ' %  ·  ' : '') + fmtDist(dd) + (dd < 25 ? ' — arrête-toi sur le point' : '');
    if (m.fragile && dmg > 30) { this.fail(G, 'Colis détruit'); return; }
    if (m.t > m.limit) { this.fail(G, 'Trop tard'); return; }
    if (dd < 9 && v.speed < 4 && G.mode === 'car') {
      const r = (m.limit - m.t) / m.limit;
      let medal = r >= 0.3 ? 3 : r >= 0.15 ? 2 : 1;
      if (m.fragile) medal = Math.min(medal, dmg < 8 ? 3 : dmg < 18 ? 2 : 1);
      const base = (160 + m.len * 0.2) * (m.site.variant === 'urgent' ? 1.4 : m.fragile ? 1.3 : 1);
      this.success(G, medal, base, 'Livré avec ' + fmtClock(m.limit - m.t) + ' d\'avance' + (m.fragile ? ' · colis intact à ' + Math.round(100 - dmg / 30 * 100) + ' %' : ''), 120);
    }
  },
  /* ================= taxi ================= */
  startTaxi(G, m, R) { m.fare = 0; m.nFares = 3; m.ratings = []; m.earned = 0; m.timer = 'up'; this.nextFare(G, m, R); },
  nextFare(G, m, R) {
    const v = G.player; let c = null;
    for (let t = 0; t < 20 && !c; t++) { const a = R() * 6.283, r = 220 + R() * 330, x = v.pos.x + Math.sin(a) * r, z = v.pos.z + Math.cos(a) * r; if (World.urb(x, z) < S_EDGE - 150) c = this.curbAt(x, z, R); }
    if (!c) { this.abort(G, 'Aucun client dans le coin'); return; }
    m.pick = c; m.stage = 'pickup'; m.ped = null; m.st = 0; m.rating = 5; m.obj = 'Va chercher le client (' + (m.fare + 1) + '/' + m.nFares + ')';
    this.gps(c);
  },
  pedAlive(p) { return p && !p.gone && Peds.list.includes(p); },
  updateTaxi(G, m, dt, R) {
    const v = G.player; m.st += dt;
    if (m.stage === 'pickup') {
      const c = m.pick, dd = Math.hypot(v.pos.x - c.x, v.pos.z - c.z);
      if (dd < 150 && !this.pedAlive(m.ped)) { const p = Peds.spawnWalker(Math.random, c.sx, c.sz); if (p) { p.pos.set(c.sx, CURB, c.sz); p.state = 'idle'; p.t = 1e9; p.yaw = Math.atan2(c.x - c.sx, c.z - c.sz); p.mission = true; } m.ped = p; }
      const pp = this.pedAlive(m.ped) ? m.ped.pos : { x: c.sx, z: c.sz };
      m.marks = [{ x: c.x, z: c.z, col: 0xffc21a, h: dd > 60 ? 40 : 6, r: 1.3 }];
      m.obj = 'Client ' + (m.fare + 1) + '/' + m.nFares + ' : ' + fmtDist(dd) + (dd < 30 ? ' — arrête-toi près de lui' : '');
      if (m.st > 150) { this.fail(G, 'Le client a pris un autre taxi'); return; }
      if (G.mode === 'car' && v.speed < 2.5 && Math.hypot(v.pos.x - pp.x, v.pos.z - pp.z) < 11) {
        m.stage = 'board'; m.st = 0;
        if (this.pedAlive(m.ped)) { const f = fwdOf(v.yaw), l = { x: Math.cos(v.yaw), z: -Math.sin(v.yaw) }, side = (pp.x - v.pos.x) * l.x + (pp.z - v.pos.z) * l.z > 0 ? 1 : -1; m.ped.state = 'goto'; m.ped.wps = [{ x: v.pos.x + l.x * side * 1.3 - f.x * 0.3, z: v.pos.z + l.z * side * 1.3 - f.z * 0.3, enter: true }]; m.ped.run = 0; m.ped.hurry = 1.7; }
      }
      return;
    }
    if (m.stage === 'board') {
      m.obj = 'Le client monte…'; m.marks = [];
      if (v.speed > 3) { m.stage = 'pickup'; m.st = 0; if (this.pedAlive(m.ped)) { m.ped.state = 'idle'; m.ped.t = 1e9; m.ped.wps = null; } return; }
      if (!this.pedAlive(m.ped) || m.st > 5) {
        if (this.pedAlive(m.ped)) { const i = Peds.list.indexOf(m.ped); if (i >= 0) Peds.remove(i); }
        const d = this.pickDest(v.pos.x, v.pos.z, 600, 1500, R); if (!d) { this.abort(G, 'Destination introuvable'); return; }
        m.drop = d.c; m.flen = d.len; m.expect = d.len / 10 + 15; m.stage = 'ride'; m.st = 0; m.rating = 5; m.ped = null;
        UIHooks.toast(['« Bonjour, vite s\'il vous plaît ! »', '« Je suis un peu pressé… »', '« Pas de détour, hein ! »', '« Bonsoir ! Je vous indique l\'adresse. »'][Math.floor(R() * 4)]);
        this.gps(m.drop);
      }
      return;
    }
    // course en cours
    const d = m.drop, dd = Math.hypot(v.pos.x - d.x, v.pos.z - d.z);
    m.marks = [{ x: d.x, z: d.z, col: 0xffc21a, h: dd > 60 ? 40 : 6, r: 1.3 }];
    m.obj = 'Client ' + (m.fare + 1) + '/' + m.nFares + ' : ' + '★'.repeat(Math.max(0, Math.round(m.rating))) + '☆'.repeat(5 - Math.max(0, Math.round(m.rating))) + '  ·  ' + fmtDist(dd) + '  ·  ' + fmtClock(Math.max(0, m.expect - m.st));
    if (m.st > m.expect * 2.2) { this.fail(G, 'Le client est descendu, furieux'); return; }
    if (G.mode === 'car' && dd < 11 && v.speed < 2.5) {
      const fare = 70 + m.flen * 0.15, fast = m.st < m.expect, tip = m.rating >= 4 ? fare * (fast ? 0.35 : 0.12) * (m.rating - 3) / 2 : 0;
      m.ratings.push(m.rating); m.earned += fare + tip;
      Career.earn(fare + tip, 30, 'Course ' + (m.fare + 1) + (tip > 0 ? ' (pourboire ' + fmtEur(tip) + ')' : ''));
      const l = { x: Math.cos(v.yaw), z: -Math.sin(v.yaw) }, p = Peds.spawnWalker(Math.random, v.pos.x - l.x * 3.5, v.pos.z - l.z * 3.5);
      UIHooks.toast(m.rating >= 4.5 ? '« Parfait, merci ! »' : m.rating >= 3 ? '« Merci. »' : '« Plus jamais avec vous ! »');
      Sfx.chime(0);
      m.fare++;
      if (m.fare >= m.nFares) {
        const avg = m.ratings.reduce((a, b) => a + b, 0) / m.ratings.length, medal = avg >= 4.6 ? 3 : avg >= 3.6 ? 2 : 1;
        this.success(G, medal, 200, 'Trois clients déposés · note moyenne ' + avg.toFixed(1).replace('.', ',') + '/5 · courses ' + fmtEur(m.earned), 100);
      } else this.nextFare(G, m, R);
    }
  },
  /* ================= semer la police ================= */
  startEvade(G, m, R) {
    const n = m.site.variant || 2, v = G.player;
    Wanted.raise(n); Wanted.lastSeen = { x: v.pos.x, z: v.pos.z, vx: 0, vz: 0 }; Wanted.lostT = -12; Wanted.heat = Math.max(Wanted.heat || 0, 60 * n);
    m.stars = n; m.limit = 180; m.timer = 'down'; m.obj = 'Sème la police (' + n + ' étoiles)';
    Route.clear();
  },
  updateEvade(G, m, dt) {
    m.marks = [];
    m.obj = Wanted.stars > 0 ? (Wanted.seenNow ? 'La police te voit : fuis !' : 'Hors de vue : reste caché') : '';
    if (m.t > 2 && Wanted.stars === 0) { const medal = m.t < 70 ? 3 : m.t < 120 ? 2 : 1; this.success(G, medal, 450 + 250 * m.stars, 'Police semée en ' + fmtClock(m.t), 160); return; }
    if (m.t > m.limit) this.fail(G, 'La police ne t\'a pas lâché');
  },
  /* ================= poursuite ================= */
  startChase(G, m, R) {
    const v = G.player;
    let c = null;
    for (let t = 0; t < 20 && !c; t++) { const a = v.yaw + (R() - 0.5) * 1.6, r = 130 + R() * 90, x = v.pos.x + Math.sin(a) * r, z = v.pos.z + Math.cos(a) * r; if (World.urb(x, z) < S_EDGE - 150) c = this.curbAt(x, z, R); }
    const far = c && this.pickDest(c.x, c.z, 2500, 3400, R, c.yaw, c.node);
    if (!c || !far) { this.abort(G, 'Le fuyard a disparu'); return; }
    const pts = [{ x: c.x, z: c.z }, ...far.pts];
    const L = Career.level, type = L >= 6 ? 'sport' : L >= 5 ? 'coupe' : 'sedan2';
    const d = new MissionDriver(G, type, 0x111214, pts, { x: c.x, z: c.z, yaw: c.yaw, lane: 2.2, vmax: 30 + L, skill: 0.92, name: 'le fuyard' });
    d.hold = true; m.target = d; this.drivers.push(d);
    m.limit = 150; m.timer = 'down'; m.lostT = 0; m.obj = 'Rattrape la voiture noire et percute-la';
  },
  updateChase(G, m, dt, R) {
    const v = G.player, d = m.target, tp = d.veh.pos, dd = Math.hypot(v.pos.x - tp.x, v.pos.z - tp.z);
    if (d.hold && (dd < 90 || m.t > 2.5)) { d.hold = false; UIHooks.toast('Il t\'a repéré et démarre en trombe !'); }
    // trajet suivant quand il arrive au bout
    if (d.atEnd && !d.stopped) { const e = d.P[d.P.length - 1], nx = this.pickDest(tp.x, tp.z, 1500, 2500, R, d.veh.yaw, Route.nearestNode(e.x + Math.sin(d.veh.yaw) * 60, e.z + Math.cos(d.veh.yaw) * 60)); if (nx) d.setPath([{ x: tp.x, z: tp.z }, ...nx.pts]); }
    d.veh.boost = d.stopped ? 1 : dd > 220 ? 0.8 : dd < 35 ? 1.18 : 1;
    m.gpsT = (m.gpsT || 0) - dt; if (m.gpsT <= 0) { m.gpsT = 1.5; this.gps({ x: tp.x, z: tp.z }); }
    m.marks = [{ x: tp.x, z: tp.z, col: 0xff3b30, h: dd > 50 ? 30 : 4, r: 0.9 }];
    m.obj = 'Fuyard : ' + Math.max(0, Math.round(d.hp)) + ' %  ·  ' + fmtDist(dd);
    if (dd > 380) { m.lostT += dt; m.obj = 'Tu le perds ! ' + Math.ceil(8 - m.lostT) + ' s'; if (m.lostT > 8) { this.fail(G, 'Le fuyard s\'est échappé'); return; } } else m.lostT = 0;
    if (d.hp <= 0 && !d.stopped) { d.stopped = true; const medal = m.t < 50 ? 3 : m.t < 90 ? 2 : 1; this.success(G, medal, 850, 'Fuyard immobilisé en ' + fmtClock(m.t), 200); return; }
    if (m.t > m.limit) this.fail(G, 'Il t\'a filé entre les doigts');
  },
  /* chocs du joueur (appelé par le jeu) */
  onHit(o, impact) {
    const m = this.active; if (!m) return;
    if (m.type === 'chase' && o === m.target.veh && impact > 1.2 && !m.target.hold) {
      m.target.hp -= impact * 6.5; Sfx.crash(Math.min(1, impact / 10));
      if (m.target.hp > 0) UIHooks.toast('Touché ! Fuyard à ' + Math.max(0, Math.round(m.target.hp)) + ' %');
    }
  },
  onPlayerImpact(impact) {
    const m = this.active; if (!m || m.type !== 'taxi' || m.stage !== 'ride' || impact < 3.5 || m.hitCd > 0) return;
    m.hitCd = 1.5; m.rating = Math.max(1, m.rating - (impact > 8 ? 1.5 : 1));
    UIHooks.toast(['« Hé ! Doucement ! »', '« Vous voulez nous tuer ? »', '« Ma nuque… »', '« Attention ! »'][Math.floor(Math.random() * 4)]);
  },
  /* ---- fin de mission ---- */
  success(G, medal, base, line, xpBase) {
    const m = this.active, s = m.site, prev = this.medalOf(s);
    Career.s.streak++; const streak = Career.s.streak, sb = Math.min(5, streak - 1) * 0.1;
    let money = base * MEDAL_K[medal] * (1 + sb), xp = xpBase * MEDAL_K[medal] * (1 + sb);
    const first = medal > prev; let bonus = 0;
    if (first) { bonus = (medal - prev) * 150; Career.s.medals[s.id] = medal; }
    Career.s.stats.done++; Career.s.best = Math.max(Career.s.best || 0, streak);
    const lvUp = Career.earn(money + bonus, xp, MTYPE[s.type].name + ' — ' + MEDAL[medal]);
    if (typeof Online !== 'undefined') Online.missionDone(MTYPE[s.type].name, money + bonus, xp);   // v48 : mission en équipe
    this.result = { ok: true, medal, title: s.name, lines: [line, 'Récompense : ' + fmtEur(money) + (sb > 0 ? ' (série ×' + streak + ' : +' + Math.round(sb * 100) + ' %)' : ''), first ? (prev ? 'Nouveau record : ' + MEDAL[medal] + ' (+' + fmtEur(bonus) + ')' : 'Première médaille : +' + fmtEur(bonus)) : 'Meilleure médaille : ' + MEDAL[prev], '+' + Math.round(xp) + ' XP'] };
    Sfx.chime(1); this.end(G); this.showResult(lvUp);
  },
  fail(G, why) {
    const m = this.active; if (!m) return;
    Career.s.streak = 0; Career.s.stats.failed++; Career.touch();
    this.result = { ok: false, medal: 0, title: m.site.name, lines: [why, 'Tu peux recommencer quand tu veux : la mission reste disponible.'] };
    Sfx.chime(3); this.end(G); this.showResult(false);
  },
  abort(G, why) { if (!this.active) return; this.result = null; UIHooks.toast(why || 'Mission abandonnée'); this.end(G); },
  end(G) {
    const m = this.active; this.active = null; this.hold = false;
    if (m) {
      if (m.ped && this.pedAlive(m.ped) && m.ped.mission) { m.ped.state = 'walk'; m.ped.t = 2; m.ped.wps = null; }
      if (m.type === 'evade' && Wanted.stars > 0 && !this.result) Wanted.clear();
    }
    for (const d of this.drivers) { d.stopped = true; d.hold = false; this.leftovers.push({ d, t: 0 }); }
    this.drivers.length = 0;
    Route.clear(); this.countShow('');
    // suggestion : la mission la plus proche (indiquée au GPS)
    if (G && this.result) {
      const P = G.focusPos(); let best = null, bd = 1e9;
      this.forSites(P.x - 1300, P.z - 1300, P.x + 1300, P.z + 1300, s => { if (s === (m && m.site) || !this.unlocked(s)) return; const d = Math.hypot(s.x - P.x, s.z - P.z) * (this.medalOf(s) === 3 ? 2.5 : 1); if (d < bd) { bd = d; best = s; } });
      if (best) { this.result.next = best; this.gps(best); this.suggest = best; }
    }
  },
  gps(p) { Route.setQuiet(p.x, p.z); },
  /* ---- boucle ---- */
  drive(dt, G) {
    const HD = typeof Heists !== 'undefined' ? Heists.drivers : [];
    if (!this.drivers.length && !this.leftovers.length && !HD.length) { this.bodies.length = 0; return; }
    const cam = G.camera, camF = G._camF;
    const visible = (p) => { const dx = p.x - cam.position.x, dz = p.z - cam.position.z, dd = Math.hypot(dx, dz); if (dd > 260) return false; if (camF && (dx * camF.x + dz * camF.z) / (dd || 1) < 0.3) return false; return true; };
    const obst = this._obst || (this._obst = []); obst.length = 0;
    for (const c of Traffic.cars) obst.push(c); for (const u of Police.units) obst.push(u.veh); if (G.mode === 'car') obst.push(G.player);
    for (const d of this.drivers) obst.push(d.veh); for (const d of HD) obst.push(d.veh);
    for (const d of this.drivers) d.drive(dt, obst, visible);
    for (const d of HD) d.drive(dt, obst, visible);
    // voitures d'une mission terminée : elles s'arrêtent puis disparaissent hors de vue
    for (let i = this.leftovers.length - 1; i >= 0; i--) {
      const L = this.leftovers[i]; L.t += dt; L.d.drive(dt, obst, visible);
      const far = L.d.veh.pos.distanceTo(cam.position);
      if ((far > 140 && !visible(L.d.veh.pos)) || far > 400 || L.t > 90) { L.d.dispose(G); this.leftovers.splice(i, 1); }
    }
    this.bodies.length = 0; for (const d of this.drivers) this.bodies.push(d.veh); for (const L of this.leftovers) this.bodies.push(L.d.veh); for (const d of HD) this.bodies.push(d.veh);
  },
  update(dt, G) {
    this.t += dt;
    const P = G.focusPos();
    // liste des points de mission proches (2 fois par seconde)
    this.listT -= dt;
    if (this.listT <= 0) { this.listT = 0.5; this.near.length = 0; this.forSites(P.x - 420, P.z - 420, P.x + 420, P.z + 420, s => this.near.push(s)); this.near.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)); }
    if (this.suggest && !this.active && Math.hypot(this.suggest.x - P.x, this.suggest.z - P.z) < 15) { this.suggest = null; if (Route.quiet) Route.clear(); }
    const m = this.active;
    if (m) {
      m.t += dt; m.hitCd -= dt;
      const R = Math.random;
      if (G.mode !== 'car' && m.stage !== 'count') { m.offT += dt; if (m.offT > 20) { this.fail(G, 'Tu as abandonné le véhicule'); } }
      else m.offT = 0;
      if (this.active && G.mode === 'car' && G.player.health <= 0) this.fail(G, 'Véhicule hors d\'usage');
      if (this.active) {
        if (m.type === 'race') this.updateRace(G, m, dt);
        else if (m.type === 'delivery') this.updateDelivery(G, m, dt);
        else if (m.type === 'taxi') this.updateTaxi(G, m, dt, R);
        else if (m.type === 'trial') this.updateTrial(G, m, dt);
        else if (m.type === 'evade') this.updateEvade(G, m, dt);
        else this.updateChase(G, m, dt, R);
      }
    }
    // marqueurs
    if (!this.group) return;
    this.group.visible = G.mode !== 'interior';
    let k = typeof Heists !== 'undefined' && !this.active ? Heists.marker(0) : 0;
    if (typeof Heists !== 'undefined' && Heists.active) { /* objectifs de la mission de Varenne seulement */ }
    else if (this.active) { for (const mk of this.active.marks) this.setMarker(k++, mk.x, mk.z, mk.col, mk.h, mk.r, true); }
    else for (const s of this.near) { if (k >= 8) break; if (Math.hypot(s.x - P.x, s.z - P.z) > 380) break; const T = MTYPE[s.type]; this.setMarker(k++, s.x, s.z, this.unlocked(s) ? T.col : 0x6a6f78, s === this.suggest ? 26 : 5, 1, false); }
    for (; k < this.markers.length; k++) this.markers[k].g.visible = false;
    for (const d of this.drivers) d.render(G.camera); for (const L of this.leftovers) L.d.render(G.camera);
    if (typeof Heists !== 'undefined') for (const d of Heists.drivers) d.render(G.camera);
    this.updateUI(dt, G);
  },
  /* ================= interface ================= */
  el: null,
  initUI() {
    if (HEADLESS) return;
    const $ = (id) => document.getElementById(id);
    this.el = { hud: $('mhud'), title: $('mh-title'), time: $('mh-time'), obj: $('mh-obj'), count: $('mcount'), res: $('mres') };
    $('m-abort').onclick = () => { if (this.active) { this.fail(Game, 'Mission abandonnée'); } if (typeof Heists !== 'undefined' && Heists.active) Heists.abort(Game); UI.toggleMenu(); };
  },
  updateUI(dt, G) {
    const E = this.el; if (!E || !E.hud) return;
    this.uiT -= dt; if (this.uiT > 0) return; this.uiT = 0.15;
    const m = this.active;
    if (!m && typeof Heists !== 'undefined' && Heists.active) { Heists.ui(G); return; }
    E.hud.classList.toggle('show', !!m); document.body.classList.toggle('inmission', !!m);
    if (!m) return;
    const T = MTYPE[m.type];
    const tt = m.title; if (E.title._v !== tt) { E.title._v = tt; E.title.textContent = tt; E.hud.style.setProperty('--mc', T.css); }
    let time = '';
    if (m.stage !== 'count') { if (m.timer === 'down') time = fmtClock(m.limit - m.t); else if (m.timer === 'up') time = fmtClock(m.t); }
    if (E.time._v !== time) { E.time._v = time; E.time.textContent = time; }
    E.time.classList.toggle('low', m.timer === 'down' && m.limit - m.t < 15);
    const ob = m.offT > 0 ? 'Remonte en voiture : ' + Math.ceil(20 - m.offT) + ' s' : m.obj;
    if (E.obj._v !== ob) { E.obj._v = ob; E.obj.textContent = ob; }
  },
  countShow(txt) {
    const c = this.el && this.el.count; if (!c) return;
    c.textContent = txt; c.classList.remove('show'); if (txt) { void c.offsetWidth; c.classList.add('show'); }
  },
  showIntro(m) {
    const desc = { trial: 'Contre-la-montre en solo sur le circuit Vyraze : passe par tous les points cyan le plus vite possible. Ton meilleur temps va au classement.', race: 'Course contre trois pilotes. Passe par tous les points jaunes. 1er = or, 2e = argent, 3e = bronze.', delivery: m.fragile ? 'Livre le colis sans l\'abîmer : chaque choc l\'endommage.' : 'Livre le colis avant la fin du temps imparti. Plus tu as d\'avance, meilleure est la médaille.', taxi: 'Trois clients à transporter. Conduis vite mais en douceur : les chocs font baisser la note et le pourboire.', evade: 'La police te recherche (' + (m.stars || 2) + ' étoiles). Sors de son champ de vision et sème-la avant la fin du temps.', chase: 'Une voiture volée s\'enfuit. Rattrape-la et percute-la jusqu\'à l\'immobiliser. Ne la perds pas de vue.' }[m.type];
    this.card('<div class="mr-k" style="color:' + MTYPE[m.type].css + '">' + MTYPE[m.type].name + '</div><h3>' + m.title + '</h3><p>' + desc + '</p>', 4200);
  },
  showResult(lvUp) {
    const r = this.result; if (!r) return;
    if (HEADLESS) return;
    const med = r.ok ? '<div class="medal" style="--md:' + MEDAL_CSS[r.medal] + '">' + MEDAL[r.medal] + '</div>' : '<div class="medal fail">Échec</div>';
    const next = r.next ? '<p class="mr-next">Mission la plus proche : ' + MTYPE[r.next.type].name.toLowerCase() + ' « ' + r.next.name + ' » (au GPS)</p>' : '';
    this.card(med + '<h3>' + r.title + '</h3>' + r.lines.map(l => '<p>' + l + '</p>').join('') + next, r.ok ? 6500 : 4500);
  },
  card(html, ms) {
    const el = this.el && this.el.res; if (!el) return;
    el.innerHTML = html; el.classList.add('show'); clearTimeout(this._ct); this._ct = setTimeout(() => el.classList.remove('show'), ms);
  },
  /* mini-carte et carte : points de mission, panneaux à vendre, objectifs */
  drawMini(g, T, dpr, P, Rw) {
    const r = 7 * dpr;
    if (!this.active) for (const s of this.near) {
      if (Math.abs(s.x - P.x) > Rw || Math.abs(s.z - P.z) > Rw) continue;
      const [a, b] = T(s.x, s.z); this.blip(g, a, b, r, this.unlocked(s) ? MTYPE[s.type].css : '#6a6f78', MTYPE[s.type].letter, this.medalOf(s));
    }
    if (typeof Heists !== 'undefined') Heists.drawMini(g, T, dpr, P, Rw);
    Streamer.forDoors(P.x, P.z, Rw, d => { const own = Career.ownsProp(d.b); if (!own && !Career.forSale(d.b)) return; const [a, b] = T(d.x, d.z); this.blip(g, a, b, 6 * dpr, own ? '#1d5fbf' : '#1f8a4c', own ? '⌂' : '€', 0); });
    const m = this.active || (typeof Heists !== 'undefined' ? Heists.active : null); if (!m) return;
    for (const mk of m.marks) { const [a, b] = T(mk.x, mk.z); g.fillStyle = '#' + mk.col.toString(16).padStart(6, '0'); g.strokeStyle = '#111'; g.lineWidth = 2 * dpr; g.beginPath(); g.arc(a, b, (mk.h > 10 ? 6 : 4) * dpr, 0, 6.283); g.fill(); g.stroke(); }
    if (m.rivals) for (const rv of m.rivals) { const [a, b] = T(rv.veh.pos.x, rv.veh.pos.z); g.fillStyle = '#' + rv.mm.u.uPaint.value.getHexString(); g.beginPath(); g.arc(a, b, 3.5 * dpr, 0, 6.283); g.fill(); }
  },
  blip(g, a, b, r, col, letter, medal) {
    g.fillStyle = col; g.strokeStyle = medal ? MEDAL_CSS[medal] : '#fff'; g.lineWidth = r * (medal ? 0.38 : 0.25);
    g.beginPath(); g.arc(a, b, r, 0, 6.283); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.font = '700 ' + Math.round(r * 1.25) + 'px "Chakra Petch", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letter, a, b + r * 0.08);
  },
  drawBig(g, sx, sy, x0, z0, x1, z1, dpr, mpp) {
    if (mpp > 22) return;
    const r = (mpp < 6 ? 10 : 7) * dpr;
    this.forSites(x0, z0, x1, z1, s => this.blip(g, sx(s.x), sy(s.z), r, this.unlocked(s) ? MTYPE[s.type].css : '#6a6f78', MTYPE[s.type].letter, this.medalOf(s)));
    for (const id in Career.s.props) { const p = Career.s.props[id]; this.blip(g, sx(p.x), sy(p.z), 8 * dpr, '#1d5fbf', '⌂', 0); }
    if (Career.s.home) this.blip(g, sx(Career.s.home.x), sy(Career.s.home.z), 9 * dpr, '#1d5fbf', '⌂', 0);
    if (typeof Heists !== 'undefined') { Heists.drawBig(g, sx, sy, dpr); if (Heists.active) for (const mk of Heists.active.marks) { g.fillStyle = '#' + mk.col.toString(16).padStart(6, '0'); g.beginPath(); g.arc(sx(mk.x), sy(mk.z), 8 * dpr, 0, 6.283); g.fill(); } }
    if (this.active) for (const mk of this.active.marks) { g.fillStyle = '#' + mk.col.toString(16).padStart(6, '0'); g.strokeStyle = '#111'; g.lineWidth = 2 * dpr; g.beginPath(); g.arc(sx(mk.x), sy(mk.z), 8 * dpr, 0, 6.283); g.fill(); g.stroke(); }
  },
};
