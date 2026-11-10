/* =====================================================================
   Module 08 : carte plein écran (tuiles progressives), destination et GPS
   ===================================================================== */

/* ------------------------- itinéraire (A* sur le réseau routier) ------------------------- */
const Route = {
  dest: null, path: null, len: 0, recalcT: 0, beacon: null,
  nearestNode(x, z) {
    const r = World.roadAt(x, z);
    if (r) return r.axis === 0 ? [r.line, Math.round(z / B)] : [Math.round(x / B), r.line];
    // hors route : nœud de route le plus proche dans le voisinage
    let best = null, bd = 1e12;
    const nat = World.urb(x, z) > S_EDGE, st = nat ? 8 : 1;
    const i0 = Math.round(x / B / st) * st, j0 = Math.round(z / B / st) * st;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const i = i0 + a * st, j = j0 + b * st;
      const ok = World.segExists(i, j, 0) || World.segExists(i, j - 1, 0) || World.segExists(j, i, 1) || World.segExists(j, i - 1, 1);
      if (!ok) continue;
      const d = Math.hypot(i * B - x, j * B - z); if (d < bd) { bd = d; best = [i, j]; }
    }
    return best || [Math.round(x / B), Math.round(z / B)];
  },
  /* v31 : coût d'un tronçon (i,j)→(a,b) : longueur, avenues plus rapides, bouchons et police évités */
  segKey(i, j, a, b) { return a === i ? 'v' + i + ':' + Math.min(j, b) : 'h' + j + ':' + Math.min(i, a); },
  penalties() {
    const pen = this.pen = new Map(), add = (x, z, v) => { const r = World.roadAt(x, z); if (!r) return; const k = (r.axis === 0 ? 'v' + r.line + ':' + Math.floor(z / B) : 'h' + r.line + ':' + Math.floor(x / B)); pen.set(k, (pen.get(k) || 0) + v); };
    // bouchons : voitures arrêtées ou très lentes sur la chaussée
    for (const c of Traffic.cars) { if (c.parked || c.kind === 'patrol') continue; const sp = c.mode === 'dyn' ? (c.speed || 0) : (c.v || 0); if (sp < 2.5) add(c.pos.x, c.pos.z, sp < 1 ? 50 : 28); }
    // police (si tu es recherché) : barrages infranchissables, voitures de police contournées
    if (typeof Wanted !== 'undefined' && Wanted.stars > 0) for (const u of Police.units) { if (u.mode === 'leave') continue; add(u.veh.pos.x, u.veh.pos.z, u.mode === 'block' ? 4000 : 320); }
    return pen;
  },
  /* tas binaire minimal */
  search(s, g) {
    const key = (i, j) => i * 200003 + j, pen = this.pen || new Map();
    const heap = [], push = (f, i, j) => { heap.push([f, i, j]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    const gs = new Map(), from = new Map(), h = (i, j) => (Math.abs(i - g[0]) + Math.abs(j - g[1])) * B;
    gs.set(key(s[0], s[1]), 0); push(h(s[0], s[1]), s[0], s[1]);
    let it = 0;
    while (heap.length && it++ < 80000) {
      const [, i, j] = pop();
      if (i === g[0] && j === g[1]) { const out = []; let n = [i, j]; while (n) { const f = from.get(key(n[0], n[1])); out.push(f && f[2] ? [n[0], n[1], f[2]] : [n[0], n[1]]); n = f ? [f[0], f[1]] : null; } this.cost = gs.get(key(i, j)); return out.reverse(); }
      const gc = gs.get(key(i, j));
      const nb = [];
      if (World.segExists(i, j, 0)) nb.push([i, j + 1]); if (World.segExists(i, j - 1, 0)) nb.push([i, j - 1]);
      if (World.segExists(j, i, 1)) nb.push([i + 1, j]); if (World.segExists(j, i - 1, 1)) nb.push([i - 1, j]);
      for (const e of CurveNet.adj(i, j)) nb.push([e.to[0], e.to[1], e]);   // v40 : routes courbes
      for (const [a, b, e] of nb) {
        // les avenues et routes principales sont un peu favorisées (plus rapides)
        const fast = e ? !Scenic.roads[e.r].city : World.isMajor(a === i ? i : j) || mod(a === i ? i : j, 4) === 0;
        const c2 = gc + (e ? e.len : B) * (fast ? 0.85 : 1) + (e ? 0 : (pen.get(this.segKey(i, j, a, b)) || 0)), k2 = key(a, b);
        if (gs.has(k2) && gs.get(k2) <= c2) continue;
        gs.set(k2, c2); from.set(k2, e ? [i, j, e] : [i, j]); push(c2 + h(a, b) * 0.85, a, b);
      }
    }
    return null;
  },
  set(x, z) {
    const g = this.nearestNode(x, z);
    this.dest = { x, z, node: g };
    this.quiet = false;
    this.recompute(true);
    UIHooks.toast('Destination définie');
  },
  /* itinéraire d'une mission : pas d'annonce, pas d'effacement à l'arrivée (la mission gère ses marqueurs) */
  setQuiet(x, z) { this.dest = { x, z, node: this.nearestNode(x, z) }; this.quiet = true; this.recompute(true); },
  clear() { this.dest = null; this.path = null; this.quiet = false; this.nav = null; if (this.beacon) this.beacon.visible = false; },
  /* v31 : départ dans le sens de la marche (pas de demi-tour inutile) : nœud devant toi sur la rue où tu roules */
  startNode(p, back) {
    const r = World.roadAt(p.x, p.z);
    if (!r && Game.mode === 'car') { const sc = Scenic.at(p.x, p.z), d = sc && CurveNet.defs ? CurveNet.defs[sc.r] : null;   // v40 : sur une route courbe : le bout vers lequel on roule
      if (d && d.a && d.b) { const v = Game.player, sg = back ? -1 : 1, fw = (Math.sin(v.yaw) * sc.tx + Math.cos(v.yaw) * sc.tz) * sg; const n = fw >= 0 ? d.b : d.a; return [n.i, n.j]; } }
    if (r && Game.mode === 'car') {
      const v = Game.player, sg = back ? -1 : 1, fx = Math.sin(v.yaw) * sg, fz = Math.cos(v.yaw) * sg;
      if (r.axis === 0) { const j = Math.floor(p.z / B); return [r.line, fz >= 0 ? j + 1 : j]; }
      const i = Math.floor(p.x / B); return [fx >= 0 ? i + 1 : i, r.line];
    }
    return this.nearestNode(p.x, p.z);
  },
  plan(back) {
    const p = Game.focusPos(), s = this.startNode(p, back); this.penalties();
    const nodes = this.search(s, this.dest.node);
    let P;
    if (!nodes) P = [{ x: p.x, z: p.z }, { x: this.dest.x, z: this.dest.z }];
    else { P = [{ x: p.x, z: p.z }];
      for (const n of nodes) {
        // v40 : tronçon courbe : on insère son tracé (un point tous les 10 m), marqué « cv » (pas une manœuvre)
        if (n[2]) { const Rd = Scenic.roads[n[2].r], S = Scenic.S; if (n[2].fwd) { for (let q = Rd.i0 + 4; q < Rd.i1 - 2; q += 4) P.push({ x: S[q].x, z: S[q].z, cv: true }); } else { for (let q = Rd.i1 - 4; q > Rd.i0 + 2; q -= 4) P.push({ x: S[q].x, z: S[q].z, cv: true }); } }
        P.push({ x: n[0] * B, z: n[1] * B });
      }
      P.push({ x: this.dest.x, z: this.dest.z }); }
    // coût total : jusqu'au premier carrefour + réseau (+ le temps d'un demi-tour)
    const c0 = nodes ? this.cost + Math.hypot(s[0] * B - p.x, s[1] * B - p.z) + (back ? 45 : 0) : 1e9;
    return { P: this.simplifyP(P), cost: c0 };
  },
  /* v32 : itinéraire depuis la position actuelle ; en voiture, on compare « tout droit » et « demi-tour » :
     le demi-tour n'est proposé que s'il fait gagner au moins 15 % */
  recompute(force) {
    if (!this.dest) return;
    let r = this.plan(false); this.uturn = false;
    if (Game.mode === 'car' && Game.player.speed < 25) { const rb = this.plan(true); if (rb.cost < r.cost * 0.85) { r = rb; this.uturn = true; } }
    this.path = r.P; this.cost = r.cost; this.costLen = this.pathLen(r.P); this.len = this.costLen;
    this.offT = 0; this.awayT = 0; this.betterT = 12; this.uturnT = 0;
  },
  pathLen(P) { let L = 0; for (let k = 1; k < P.length; k++) L += Math.hypot(P[k].x - P[k - 1].x, P[k].z - P[k - 1].z); return L; },
  simplifyP(P) {
    if (!P || P.length < 3) return P;
    const out = [P[0]];
    for (let k = 1; k < P.length - 1; k++) { const a = out[out.length - 1], b = P[k], c = P[k + 1]; if (b.cv) { out.push(b); continue; } const ux = b.x - a.x, uz = b.z - a.z, wx = c.x - b.x, wz = c.z - b.z, cr = (ux * wz - uz * wx) / ((Math.hypot(ux, uz) * Math.hypot(wx, wz)) || 1); if (Math.abs(cr) > 0.25 || ux * wx + uz * wz < 0) out.push(b); }
    out.push(P[P.length - 1]); return out;
  },
  simplify() { this.path = this.simplifyP(this.path); this.len = this.pathLen(this.path || []); },
  /* v31 : prochaine manœuvre (façon Waze) — direction, distance, rue ; temps et distance restants, heure d'arrivée */
  maneuver(p) {
    const P0 = this.path; if (!P0 || P0.length < 2) return null;
    const P = P0.filter((q, k) => !q.cv || k === 0);   // v40 : on suit la route courbe sans annoncer ses virages
    if (P.length < 2) return null;
    const turnAt = (k) => {   // virage au point P[k] (entre P[k-1]→P[k] et P[k]→P[k+1])
      if (k >= P.length - 1) return { type: 'arrive' };
      const ax = P[k].x - P[k - 1].x, az = P[k].z - P[k - 1].z, bx = P[k + 1].x - P[k].x, bz = P[k + 1].z - P[k].z;
      const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1, dot = (ax * bx + az * bz) / (la * lb), cr = (ax * bz - az * bx) / (la * lb);
      if (dot < -0.7) return { type: 'uturn' };
      if (dot > 0.9) return { type: 'straight' };
      return { type: cr > 0 ? 'right' : 'left' };
    };
    if (this.uturn) { let t = 0; for (let k = 1; k < P.length; k++) t += Math.hypot(P[k].x - P[k - 1].x, P[k].z - P[k - 1].z) / 12.5; return { type: 'uturn', dist: 0, street: World.streetName(P[1].x, P[1].z), then: null, len: this.len, time: t + 6 }; }
    const t1 = turnAt(1), d1 = Math.hypot(P[1].x - p.x, P[1].z - p.z);
    const next = t1.type === 'arrive' ? null : turnAt(2);
    let street = t1.type === 'arrive' ? null : World.streetName(P[1].x + (P[2].x - P[1].x) * 0.5, P[1].z + (P[2].z - P[1].z) * 0.5);
    if (t1.type !== 'arrive') { const k1 = P0.indexOf(P[1]); if (k1 >= 0 && P0[k1 + 1] && P0[k1 + 1].cv) { const sc = Scenic.at(P0[k1 + 1].x, P0[k1 + 1].z); if (sc) street = sc.road.name; } }   // v40 : nom de la route courbe
    // temps restant : vitesse typique selon la route
    let t = 0; for (let k = 1; k < P.length; k++) { const mx = (P[k].x + P[k - 1].x) / 2, mz = (P[k].z + P[k - 1].z) / 2, L = Math.hypot(P[k].x - P[k - 1].x, P[k].z - P[k - 1].z);
      const u = World.urb(mx, mz), r = World.roadAt(mx, mz), v = u > S_EDGE ? (r && r.info && r.info.id === 'highway' ? 30 : 21) : (r && r.info && (r.info.id === 'avenue' || r.info.id === 'subave') ? 15 : 12.5); t += L / v; }
    return { type: t1.type, dist: d1, street, then: next && d1 < 120 && Math.hypot(P[2].x - P[1].x, P[2].z - P[1].z) < 80 ? next.type : null, len: this.len, time: t };
  },
  update(dt, scene) {
    if (!this.dest) return;
    const p = Game.focusPos();
    const dd = Math.hypot(p.x - this.dest.x, p.z - this.dest.z);
    if (dd < 25 && !this.quiet) { this.clear(); UIHooks.toast('Vous êtes arrivé à destination'); return; }
    // avance sur l'itinéraire : on remplace le premier point par la position actuelle
    const P = this.path;
    // v32 : le trait part toujours de la voiture et s'efface derrière elle au fur et à mesure
    if (P && P.length >= 2) {
      P[0] = { x: p.x, z: p.z };
      while (P.length > 2 && !this.uturn && (Math.hypot(P[1].x - p.x, P[1].z - p.z) < 14 || segDist(p.x, p.z, P[1].x, P[1].z, P[2].x, P[2].z) < 7)) P.splice(1, 1);
      if (this.uturn && P.length > 2 && segDist(p.x, p.z, P[1].x, P[1].z, P[2].x, P[2].z) < 7 && this.headingTo(P[2]) > 0.3) { P.splice(1, 1); this.uturn = false; }
    }
    // v32 : demi-tour proposé : fait (on roule vers la suite) → on reprend le guidage normal
    if (this.uturn) { this.uturnT += dt; if (this.headingTo(P[1]) > 0.5 || this.uturnT > 25) this.uturn = false; }
    // v32 : on roule à contresens de l'itinéraire (on s'éloigne du prochain point) depuis 1 s → nouvel itinéraire tout de suite
    const away = !this.uturn && Game.mode === 'car' && P && P.length >= 2 && Game.player.speed > 2.5 && this.headingTo(P[1]) < -0.25;
    this.awayT = away ? (this.awayT || 0) + dt : 0;
    if (this.awayT > 1.0) { this.recompute(); this.reroutes = (this.reroutes || 0) + 1; if (!this.quiet) UIHooks.toast(this.uturn ? 'Faites demi-tour' : 'Nouvel itinéraire'); this.flash = 2; return this.update(0, scene); }
    // v31 : sortie d'itinéraire détectée vite (écart de plus de 16 m pendant 0,8 s) → nouvel itinéraire, comme Waze
    let off = 1e9;
    if (P) for (let k = 1; k < Math.min(P.length, 3); k++) off = Math.min(off, segDist(p.x, p.z, P[k - 1].x, P[k - 1].z, P[k].x, P[k].z));
    const offLim = World.urb(p.x, p.z) > S_EDGE ? 30 : 16;
    if (!P || P.length <= 1) this.recompute();
    else if (P.length > 2 && segDist(p.x, p.z, P[1].x, P[1].z, P[2].x, P[2].z) > offLim && Math.hypot(P[1].x - p.x, P[1].z - p.z) > offLim && this.wrongWay(p, P)) { this.offT = (this.offT || 0) + dt; }
    else this.offT = 0;
    if (this.offT > 0.8) { this.recompute(); this.reroutes = (this.reroutes || 0) + 1; if (!this.quiet) UIHooks.toast(this.uturn ? 'Faites demi-tour' : 'Nouvel itinéraire'); this.flash = 2; }
    // toutes les 12 s : un itinéraire nettement plus rapide (bouchon, police) ? on bascule
    this.betterT = (this.betterT || 12) - dt;
    if (this.betterT <= 0) {
      this.betterT = 12;
      const cur = this.path, curLeft = this.pathLen(cur || []), r = this.plan(false), curCost = this.cost * curLeft / Math.max(1, this.costLen || curLeft);
      if (r.cost < curCost * 0.85 && this.pathLen(r.P) > 1) { this.path = r.P; this.cost = r.cost; this.costLen = this.pathLen(r.P); if (!this.quiet) UIHooks.toast('Itinéraire plus rapide trouvé'); }
    }
    if (this.flash) this.flash = Math.max(0, this.flash - dt);
    this.len = this.pathLen(this.path || []);
    this.nav = this.quiet ? null : this.maneuver(p);
    // balise lumineuse sur la destination
    if (!this.beacon) {
      const g = new THREE.CylinderGeometry(1.4, 1.4, 160, 20, 1, true); g.translate(0, 80, 0);
      this.beacon = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffa21a, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
      scene.add(this.beacon);
    }
    this.beacon.visible = dd > 30 && Game.mode !== 'interior' && !this.quiet;
    this.beacon.position.set(this.dest.x, World.heightAt(this.dest.x, this.dest.z), this.dest.z);
    this.beacon.material.opacity = 0.22 + 0.12 * Math.sin(Env.time * 3);
  },
  /* cosinus entre le sens de la voiture et la direction d'un point (1 : droit devant, -1 : derrière) */
  headingTo(q) {
    if (!q || Game.mode !== 'car') return 1;
    const v = Game.player, dx = q.x - v.pos.x, dz = q.z - v.pos.z, d = Math.hypot(dx, dz) || 1;
    const sg = v.vLong < -0.5 ? -1 : 1;   // en marche arrière, on regarde le sens du déplacement
    return (Math.sin(v.yaw) * dx + Math.cos(v.yaw) * dz) / d * sg;
  },
  /* on s'éloigne de la suite de l'itinéraire (mauvaise rue prise, demi-tour) */
  wrongWay(p, P) {
    const v = Game.mode === 'car' ? Game.player : null, d0 = Math.hypot(P[1].x - p.x, P[1].z - p.z);
    if (!v) return true;
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), tx = (P[1].x - p.x) / (d0 || 1), tz = (P[1].z - p.z) / (d0 || 1);
    return fx * tx + fz * tz < 0.5 || v.speed < 1;
  },
};
function segDist(px, pz, ax, az, bx2, bz) {
  const dx = bx2 - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1);
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
function fmtDist(m) { return m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',') + ' km'; }

/* ------------------------- carte plein écran ------------------------- */
const BigMap = {
  open: false, cx: 0, cz: 0, mpp: 3, tiles: new Map(), queue: [], canvas: null, g: null, dpr: 1, stations: null,
  TS: 256,
  init() {
    this.canvas = document.getElementById('bigmap-c'); this.g = this.canvas.getContext('2d');
    const el = document.getElementById('bigmap');
    const ptrs = new Map(); let moved = 0, pinch0 = null;
    const toWorld = (sx, sy) => { const r = this.canvas.getBoundingClientRect(); return { x: this.cx - (sx - r.left - r.width / 2) * this.mpp, z: this.cz - (sy - r.top - r.height / 2) * this.mpp }; };
    this.canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; try { this.canvas.setPointerCapture(e.pointerId); } catch (er) {} if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), mpp: this.mpp }; } });
    this.canvas.addEventListener('pointermove', (e) => {
      const p = ptrs.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (ptrs.size === 1) { this.cx += dx * this.mpp; this.cz += dy * this.mpp; moved += Math.abs(dx) + Math.abs(dy); }
      else if (ptrs.size === 2 && pinch0) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); this.mpp = clamp(pinch0.mpp * pinch0.d / Math.max(10, d), 0.4, 70); moved += 20; }
    });
    const up = (e) => {
      if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = null;
      if (moved < 8 && ptrs.size === 0) {
        const w = toWorld(e.clientX, e.clientY);
        if (Route.dest) { const r = this.canvas.getBoundingClientRect(); const sx = r.left + r.width / 2 - (Route.dest.x - this.cx) / this.mpp, sy = r.top + r.height / 2 - (Route.dest.z - this.cz) / this.mpp; if (Math.hypot(sx - e.clientX, sy - e.clientY) < 24) { Route.clear(); UIHooks.toast('Destination effacée'); return; } }
        Route.set(w.x, w.z);
      }
    };
    this.canvas.addEventListener('pointerup', up); this.canvas.addEventListener('pointercancel', up);
    this.canvas.addEventListener('wheel', (e) => { e.preventDefault(); const w = toWorld(e.clientX, e.clientY); const k = Math.exp(e.deltaY * 0.0015); const m2 = clamp(this.mpp * k, 0.4, 70); this.cx = w.x + (this.cx - w.x) * m2 / this.mpp; this.cz = w.z + (this.cz - w.z) * m2 / this.mpp; this.mpp = m2; }, { passive: false });
    document.getElementById('bm-plus').onclick = () => this.mpp = clamp(this.mpp / 1.6, 0.4, 70);
    document.getElementById('bm-minus').onclick = () => this.mpp = clamp(this.mpp * 1.6, 0.4, 70);
    document.getElementById('bm-center').onclick = () => { const p = Game.focusPos(); this.cx = p.x; this.cz = p.z; };
    document.getElementById('bm-clear').onclick = () => { Route.clear(); UIHooks.toast('Destination effacée'); };
    document.getElementById('bm-close').onclick = () => this.toggle(false);
    document.getElementById('minimap').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.toggle(true); });
  },
  toggle(v) {
    this.open = v === undefined ? !this.open : v;
    document.getElementById('bigmap').classList.toggle('show', this.open);
    Game.paused = this.open || document.getElementById('menu').classList.contains('show');
    if (this.open) { const p = Game.focusPos(); this.cx = p.x; this.cz = p.z; this.resize(); if (!this.stations) this.findStations(); }
  },
  findStations() { this.stations = []; for (let i = -34; i < 34; i++) for (let j = -34; j < 34; j++) if (World.isStation(i, j)) { const p = World.blockPlan(i, j); if (p && p.station) this.stations.push(p.station.door); } },
  resize() { const r = this.canvas.getBoundingClientRect(); this.dpr = Math.min(2, window.devicePixelRatio || 1); this.canvas.width = r.width * this.dpr; this.canvas.height = r.height * this.dpr; },
  level() { return clamp(Math.round(Math.log2(this.mpp / 0.5)), 0, 7); },
  /* ---- rendu d'une tuile ---- */
  tileColor(x, z, mpp) {
    const d = World.urb(x, z);
    if (d <= S_EDGE + 2) {
      const zone = World.zoneOf(Math.floor(x / B) * B + B / 2, Math.floor(z / B) * B + B / 2);
      return { downtown: '#dcd8e2', city: '#e9e5dd', industrial: '#e6dfd3', suburb: '#ecefe3', rich: '#e6efdf' }[zone] || '#e8e4dc';
    }
    const h = World.terrainFlat(x, z);
    if (h < WATER - 0.2) return '#9cc8e6';
    if (h < WATER + 1.4) return '#e9e2c8';
    const F = fbm(x / 600, z / 600, 3, 51);
    if (h < WATER - 0.5) return '#a8c8e0';
    if (h > 1100) return '#f4f6f8';
    if (h > 800) return '#c9c6bd';
    if (F > 0.08) return '#a6c992';
    const fv = vnoise(x / 170, z / 170, 77);
    if (fv > 0.25 && h < 70) { const ph = hash2(Math.floor(x / 140), Math.floor(z / 140), 78); return ph < 0.35 ? '#ece0a8' : ph < 0.65 ? '#cfe3a8' : '#dccfb2'; }
    return h > 70 ? '#c3d5a6' : '#d3e5b9';
  },
  renderTile(L, tx, ty) {
    const TS = this.TS, mpp = 0.5 * Math.pow(2, L), c = document.createElement('canvas'); c.width = c.height = TS; const g = c.getContext('2d');
    const u0 = tx * TS * mpp, z1 = -ty * TS * mpp;                // coin haut-gauche ; u = -x (ouest à gauche)
    const span = TS * mpp;
    const allCity = Math.max(Math.abs(-u0), Math.abs(-(u0 + span))) < S_EDGE - 1 && Math.max(Math.abs(z1), Math.abs(z1 - span)) < S_EDGE - 1;
    const cell = allCity ? 32 : L <= 2 ? 4 : 8;
    for (let py = 0; py < TS; py += cell) for (let px = 0; px < TS; px += cell) {
      const x = -(u0 + (px + cell / 2) * mpp), z = z1 - (py + cell / 2) * mpp;
      g.fillStyle = this.tileColor(x, z, mpp); g.fillRect(px, py, cell, cell);
    }
    const toPx = (x, z) => [(-x - u0) / mpp, (z1 - z) / mpp];
    const rectW = (x0, z0, x1, z1b, col) => { const [a, b] = toPx(x1, z1b), [c2, d] = toPx(x0, z0); g.fillStyle = col; g.fillRect(a, b, Math.max(0.6, c2 - a), Math.max(0.6, d - b)); };
    const i0 = Math.floor(-(u0 + span) / B) - 1, i1 = Math.ceil(-u0 / B) + 1, j0 = Math.floor((z1 - span) / B) - 1, j1 = Math.ceil(z1 / B) + 1;
    // îlots : trottoirs, parcs, jardins, parkings, bâtiments (vectoriel)
    if (mpp <= 8) for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const p = World.blockPlan(i, j); if (!p) continue;
      const [a, b2, c2, d2] = p.slab; rectW(a, b2, c2, d2, '#f1eee8');
      const [e, f, g2, h] = p.inner;
      if (p.type === 'park') rectW(e, f, g2, h, '#b9dca0');
      else if (p.type === 'houses' || p.type === 'villas') rectW(e, f, g2, h, '#dbeacb');
      for (const ex of p.extras) { if (ex.t === 'lot' || ex.t === 'policeLot') rectW(ex.r[0], ex.r[1], ex.r[2], ex.r[3], '#d9d9d9'); if (ex.t === 'pool') rectW(ex.x - ex.w / 2, ex.z - ex.d / 2, ex.x + ex.w / 2, ex.z + ex.d / 2, '#6ccbe8'); }
      if (p.type === 'gas') rectW(e, f, g2, h, '#dadada');
      for (const bd of p.blds) {
        const col = bd.station ? '#8ea7dd' : bd.h > 100 ? '#aaa4bb' : bd.h > 40 ? '#bdb7c9' : bd.roof === 'gable' ? '#d9b9a4' : bd.style === 4 ? '#cbbfa9' : '#d2ccc2';
        rectW(bd.x - bd.w / 2, bd.z - bd.d / 2, bd.x + bd.w / 2, bd.z + bd.d / 2, col);
        if (mpp < 2) { const [a3, b3] = toPx(bd.x + bd.w / 2, bd.z + bd.d / 2), [c3, d3] = toPx(bd.x - bd.w / 2, bd.z - bd.d / 2); g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1; g.strokeRect(a3 + 0.5, b3 + 0.5, c3 - a3 - 1, d3 - b3 - 1); }
      }
    }
    // routes : contours d'abord, puis remplissage (tracé continu)
    if (i1 - i0 < 400) {
      const segs = [];
      const step = mpp > 20 ? 8 : 1;
      const addSeg = (axis, line, k) => {
        const mid = (k + 0.5) * B, d = axis === 0 ? World.urb(line * B, mid) : World.urb(mid, line * B), info = World.roadInfo(line, d);
        const minor = info.id === 'street' || info.id === 'subst' || info.id === 'dirt';
        if (mpp > 8 && minor && info.id !== 'dirt') return;
        if (mpp > 20 && info.id === 'dirt') return;
        const A = axis === 0 ? toPx(line * B, k * B) : toPx(k * B, line * B), Bp = axis === 0 ? toPx(line * B, (k + 1) * B) : toPx((k + 1) * B, line * B);
        segs.push({ A, B: Bp, w: Math.max(info.w / mpp, minor ? 1.4 : 2.4), id: info.id });
      };
      for (let i = Math.floor(i0 / step) * step; i <= i1; i += step) for (let k = j0; k <= j1; k++) if (World.segExists(i, k, 0)) addSeg(0, i, k);
      for (let j = Math.floor(j0 / step) * step; j <= j1; j += step) for (let k = i0; k <= i1; k++) if (World.segExists(j, k, 1)) addSeg(1, j, k);
      g.lineCap = 'round';
      const major = (id) => id === 'avenue' || id === 'subave' || id === 'country';
      for (const pass of [0, 1]) for (const sg of segs) {
        g.lineWidth = sg.w + (pass ? 0 : 1.6);
        g.strokeStyle = pass === 0 ? (sg.id === 'dirt' ? '#b39a76' : '#b4ada0') : (major(sg.id) ? '#f7db86' : sg.id === 'dirt' ? '#e6d4ae' : '#ffffff');
        g.beginPath(); g.moveTo(sg.A[0], sg.A[1]); g.lineTo(sg.B[0], sg.B[1]); g.stroke();
      }
    }
    // v28 : route de montagne (lacets, corniche, tunnel en pointillés, viaduc)
    if (!Scenic.ready) Scenic.near(0, 0, 1, []);
    if (Scenic.ready) { const B0 = Scenic.box, xa = -(u0 + span), xb = -u0, za = z1 - span, zb = z1;
      if (B0[2] > xa && B0[0] < xb && B0[3] > za && B0[1] < zb) {
        const SS = Scenic.S, st = mpp > 20 ? 8 : mpp > 4 ? 3 : 1, w = Math.max(2 * Scenic.hw / mpp, 2.4);
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (const pass of [0, 1]) {
          let cur = null;
          const flush = () => { if (cur) { g.stroke(); cur = null; } };
          for (let i = 0; i < SS.length; i += st) {
            const q = SS[i], t = (q.tag === 'tun' ? 't' : q.tag === 'via' ? 'v' : 'r') + q.r;   // v40 : un trait par route
            if (i && SS[Math.max(0, i - st)].r !== q.r) { flush(); }
            if (t !== cur) { const last = cur ? toPx(SS[Math.max(0, i - st)].x, SS[Math.max(0, i - st)].z) : null; flush(); cur = t;
              g.lineWidth = w + (pass ? 0 : 1.6); g.setLineDash(t === 't' && pass ? [w * 1.2, w * 1.2] : []);
              const t0 = t[0], cityR = Scenic.roads[q.r].city; g.lineWidth = Math.max(2 * Scenic.roads[q.r].hw / mpp, cityR ? 1.4 : 2.4) + (pass ? 0 : 1.6); g.setLineDash(t0 === 't' && pass ? [w * 1.2, w * 1.2] : []);
              g.strokeStyle = pass === 0 ? (t0 === 'v' ? '#6f6a62' : '#b4ada0') : (t0 === 't' ? '#d8d2c6' : cityR ? '#ffffff' : '#f7db86');
              g.beginPath(); if (last) g.moveTo(last[0], last[1]); else { const p0 = toPx(q.x, q.z); g.moveTo(p0[0], p0[1]); } }
            const p1 = toPx(q.x, q.z); g.lineTo(p1[0], p1[1]);
          }
          flush(); g.setLineDash([]);
        }
      } }
    return c;
  },
  pump(budgetMs) {
    const t0 = performance.now();
    while (this.queue.length && performance.now() - t0 < budgetMs) {
      const k = this.queue.shift(); if (this.tiles.has(k)) continue;
      const [L, tx, ty] = k.split('/').map(Number);
      this.tiles.set(k, this.renderTile(L, tx, ty));
      if (this.tiles.size > 260) { const first = this.tiles.keys().next().value; this.tiles.delete(first); }
    }
  },
  draw() {
    if (!this.open) return;
    const g = this.g, W = this.canvas.width, H = this.canvas.height, dpr = this.dpr;
    if (!W) this.resize();
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#dfe6dc'; g.fillRect(0, 0, W, H);
    const L = this.level(), tmpp = 0.5 * Math.pow(2, L), TS = this.TS, scale = tmpp / this.mpp * dpr;
    const tileWorld = TS * tmpp;
    const cu = -this.cx;
    const vu0 = cu - W / dpr / 2 * this.mpp, vu1 = cu + W / dpr / 2 * this.mpp, vz0 = this.cz - H / dpr / 2 * this.mpp, vz1 = this.cz + H / dpr / 2 * this.mpp;
    const tx0 = Math.floor(vu0 / tileWorld), tx1 = Math.floor(vu1 / tileWorld), ty0 = Math.floor(-vz1 / tileWorld), ty1 = Math.floor(-vz0 / tileWorld);
    const sx = (x) => (W / 2) + (-x - cu) / this.mpp * dpr, sy = (z) => (H / 2) - (z - this.cz) / this.mpp * dpr, su = (u) => (W / 2) + (u - cu) / this.mpp * dpr;
    const want = [];
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const k = L + '/' + tx + '/' + ty, img = this.tiles.get(k);
      const px = su(tx * tileWorld), py = sy(-ty * tileWorld), sz = TS * scale;
      if (img) g.drawImage(img, px, py, sz + 0.5, sz + 0.5);
      else {
        want.push(k);
        // repli : tuile plus grossière déjà calculée
        for (let L2 = L + 1; L2 <= 7; L2++) {
          const tw2 = TS * 0.5 * Math.pow(2, L2), tx2 = Math.floor(tx * tileWorld / tw2), ty2 = Math.floor(ty * tileWorld / tw2), img2 = this.tiles.get(L2 + '/' + tx2 + '/' + ty2);
          if (img2) { const f = TS / (tw2 / tileWorld), ox = (tx * tileWorld - tx2 * tw2) / tw2 * TS, oy = (ty * tileWorld - ty2 * tw2) / tw2 * TS; g.drawImage(img2, ox, oy, f, f, px, py, sz + 0.5, sz + 0.5); break; }
        }
      }
    }
    // file de calcul : tuiles visibles proches du centre d'abord
    const cxT = cu / tileWorld, cyT = -this.cz / tileWorld;
    want.sort((a, b) => { const A = a.split('/'), Bq = b.split('/'); return Math.hypot(A[1] - cxT, A[2] - cyT) - Math.hypot(Bq[1] - cxT, Bq[2] - cyT); });
    this.queue = want;
    this.pump(this.tiles.size < 20 ? 40 : 16);
    // itinéraire
    if (Route.path) {
      g.lineJoin = 'round'; g.lineCap = 'round';
      g.strokeStyle = 'rgba(20,24,30,0.55)'; g.lineWidth = 9 * dpr; g.beginPath(); Route.path.forEach((p, k) => k ? g.lineTo(sx(p.x), sy(p.z)) : g.moveTo(sx(p.x), sy(p.z))); g.stroke();
      g.strokeStyle = '#ff8a1a'; g.lineWidth = 5.5 * dpr; g.stroke();
    }
    // v30 : zone de recherche de la police (dernier point où l'on t'a vu)
    if (Wanted.stars > 0 && !Wanted.seenNow && Wanted.lastSeen) { const bl = Math.floor(Env.time * 3) % 2; g.beginPath(); g.arc(sx(Wanted.lastSeen.x), sy(Wanted.lastSeen.z), Wanted.zoneR() / this.mpp * dpr, 0, 6.283); g.fillStyle = bl ? 'rgba(255,60,60,0.18)' : 'rgba(70,120,255,0.18)'; g.fill(); g.lineWidth = 2 * dpr; g.strokeStyle = bl ? 'rgba(220,40,40,0.7)' : 'rgba(50,100,230,0.7)'; g.stroke(); }
    // commissariats, stations-service, portes accessibles
    if (this.stations && PlacesUI.show('police')) for (const s of this.stations) { const a = sx(s.x), b = sy(s.z); if (a > -20 && a < W + 20 && b > -20 && b < H + 20) drawShield(g, a, b, 9 * dpr); }
    for (const [, ch] of Streamer.chunks) {
      if (this.mpp < 3) for (const d of ch.doors) { const a = sx(d.x), b = sy(d.z); g.fillStyle = '#ffb020'; g.beginPath(); g.moveTo(a, b - 6 * dpr); g.lineTo(a + 5 * dpr, b); g.lineTo(a, b + 6 * dpr); g.lineTo(a - 5 * dpr, b); g.fill(); }
    }
    // lieux (garages, concessions, restaurants, centres commerciaux, hôtels, parkings, stations-service)
    {
      const x0 = -vu1, x1 = -vu0, z0 = vz0, z1 = vz1;
      const key = Math.round(x0 / 60) + '/' + Math.round(z0 / 60) + '/' + Math.round(x1 / 60) + '/' + Math.round(z1 / 60);
      if (key !== this._plKey) { this._plKey = key; this._pl = Places.inRect(x0, z0, x1, z1, []); }
      const s = (this.mpp < 4 ? 28 : 20) * dpr;   // v26 : icônes plus grandes, catégories masquables, noms quand on zoome
      // vue éloignée : restaurants, hôtels, parkings masqués (carte lisible)
      for (const p of this._pl) { const ct = PLACE_CAT_OF[p.t] || 'other'; if (!PlacesUI.show(ct) || (ct === 'other' && this.mpp > 3)) continue; const a = sx(p.x), b = sy(p.z); if (a > -20 && a < W + 20 && b > -20 && b < H + 20) Places.drawIcon(g, p.t, a, b, s); }
      PlacesUI.drawNames(g, this._pl, sx, sy, W, H, dpr, this.mpp);
    }
    HubPlaces.drawBig(g, sx, sy, W, H, dpr, this.mpp);   // v40 : pôle aéroport / port / industrie
    if (typeof Missions !== 'undefined' && PlacesUI.show('missions')) Missions.drawBig(g, sx, sy, -vu1, vz0, -vu0, vz1, dpr, this.mpp);
    for (const u of Police.units) { const a = sx(u.veh.pos.x), b = sy(u.veh.pos.z); g.fillStyle = (Math.floor(Env.time * 6) % 2) ? '#ff3b30' : '#3d7bff'; g.beginPath(); g.arc(a, b, 6 * dpr, 0, 7); g.fill(); }
    for (const h of Police.helis) drawHeliIcon(g, sx(h.pos.x), sy(h.pos.z), 10 * dpr, h.yaw);
    // destination
    if (Route.dest) { const a = sx(Route.dest.x), b = sy(Route.dest.z); g.fillStyle = '#ff8a1a'; g.strokeStyle = '#fff'; g.lineWidth = 2.5 * dpr; g.beginPath(); g.arc(a, b - 16 * dpr, 10 * dpr, Math.PI * 0.85, Math.PI * 0.15); g.lineTo(a, b); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(a, b - 16 * dpr, 4 * dpr, 0, 7); g.fill(); }
    Districts.drawBig(g, sx, sy, dpr, this.mpp);   // v58 : quartiers et monuments
    MyCars.drawBig(g, sx, sy, dpr);   // v51 : mes voitures
    Online.drawBig(g, sx, sy, dpr); if (typeof Party !== 'undefined') Party.drawBig(g, sx, sy, dpr);   // v48 : autres joueurs et objectif de l'hôte
    // joueur
    const P = Game.focusPos(), head = Game.mode === 'car' ? Game.player.yaw : Game.mode === 'foot' ? Foot.yaw : 0;
    g.save(); g.translate(sx(P.x), sy(P.z)); g.rotate(-head); g.fillStyle = '#ffffff'; g.strokeStyle = '#0d47a1'; g.lineWidth = 3 * dpr;
    g.beginPath(); g.moveTo(0, -13 * dpr); g.lineTo(9 * dpr, 10 * dpr); g.lineTo(0, 5 * dpr); g.lineTo(-9 * dpr, 10 * dpr); g.closePath(); g.fill(); g.stroke(); g.restore();
    // échelle
    const target = 120 * this.mpp, pw = Math.pow(10, Math.floor(Math.log10(target))), nice = [1, 2, 5, 10].map(k => k * pw).filter(v => v <= target).pop() || pw;
    const bw = nice / this.mpp * dpr, bx0 = 20 * dpr, by0 = H - 26 * dpr;
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(bx0 - 6 * dpr, by0 - 18 * dpr, bw + 12 * dpr, 28 * dpr);
    g.fillStyle = '#222'; g.fillRect(bx0, by0, bw, 3 * dpr); g.fillRect(bx0, by0 - 5 * dpr, 2 * dpr, 8 * dpr); g.fillRect(bx0 + bw - 2 * dpr, by0 - 5 * dpr, 2 * dpr, 8 * dpr);
    g.font = `600 ${12 * dpr}px "Chakra Petch", sans-serif`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(fmtDist(nice), bx0, by0 - 6 * dpr);
    const info = document.getElementById('bm-info');
    if (PlacesUI.panelOpen && !this.open) PlacesUI.togglePanel(false);
    info.textContent = Route.dest && Route.quiet ? 'Objectif de mission : ' + fmtDist(Route.len) + ' par la route' : Route.dest ? 'Destination : ' + fmtDist(Route.len) + ' par la route' : 'Touchez la carte pour choisir une destination';
  },
};
/* tracé de l'itinéraire sur la minicarte (appelé par HUD.drawMap) */
function drawRouteMini(g, T, dpr) {
  if (!Route.path) return;
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = 'rgba(20,24,30,0.6)'; g.lineWidth = 6 * dpr; g.beginPath(); Route.path.forEach((p, k) => { const [a, b] = T(p.x, p.z); k ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke();
  g.strokeStyle = '#ff8a1a'; g.lineWidth = 3.5 * dpr; g.stroke();
  const [a, b] = T(Route.dest.x, Route.dest.z); g.fillStyle = '#ff8a1a'; g.strokeStyle = '#fff'; g.lineWidth = 2 * dpr; g.beginPath(); g.arc(a, b, 5 * dpr, 0, 7); g.fill(); g.stroke();
}
