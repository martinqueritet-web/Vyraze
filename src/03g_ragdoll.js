/* =====================================================================
   Module 03g : chute physique des personnages (« ragdoll » procédural)
   Une personne percutée devient un corps balistique : le bassin suit une trajectoire
   (projection selon la vitesse du choc, gravité), le corps tourne sur lui-même,
   rebondit et glisse au sol, puis s'allonge sur le dos ou sur le ventre, bras et jambes
   relâchés. Après un choc léger elle se relève ; après un gros choc elle reste à terre.
   La pose (membres mous en l'air, position allongée variée) est calculée dans poseHuman2.
   ===================================================================== */
const _rgQ = new THREE.Quaternion(), _rgQ2 = new THREE.Quaternion(), _rgV = new THREE.Vector3(), _rgV2 = new THREE.Vector3(), _rgY = new THREE.Vector3(0, 1, 0), _rgZ = new THREE.Vector3(0, 0, 1);
const Rag = {
  STAY: 11,                      // vitesse de choc (m/s, ≈ 40 km/h) au-delà de laquelle la personne reste à terre
  /* p : personne (pos au sol, yaw) ; V : vitesse du véhicule ; s : vitesse de choc */
  hit(p, V, s, opts) {
    const r = p.rag || (p.rag = { c: new THREE.Vector3(), v: new THREE.Vector3(), w: new THREE.Vector3(), q: new THREE.Quaternion(), qL: new THREE.Quaternion(), q0: new THREE.Quaternion() });
    const R = Math.random, hs = Math.hypot(V.x, V.z) || 1, dx = V.x / hs, dz = V.z / hs;
    r.c.set(p.pos.x, (p.pos.y || 0) + 0.95, p.pos.z);
    r.q.setFromAxisAngle(_rgY, p.yaw || 0);
    if (s < 7) {   // renversé : poussé devant la voiture
      r.v.set(V.x * (1.0 + R() * 0.15), 0.6 + s * 0.12, V.z * (1.0 + R() * 0.15));
    } else {       // fauché : le corps passe par-dessus le capot et le toit
      r.v.set(V.x * (0.55 + R() * 0.1), clamp(0.5 * s, 3.5, 9), V.z * (0.55 + R() * 0.1));
    }
    r.v.x += (R() - 0.5) * 0.8; r.v.z += (R() - 0.5) * 0.8;
    // rotation : les jambes partent dans le sens du choc (le corps bascule vers la voiture), plus une vrille
    _rgV.set(dx, 0, dz).cross(_rgY).normalize();
    r.w.copy(_rgV).multiplyScalar(-(0.5 + R() * 0.25) * Math.min(s, 22) * (s < 7 ? 0.5 : 1));
    r.w.y = (R() - 0.5) * Math.min(s, 20) * 0.35;
    r.ph = 'air'; r.t = 0; r.s = s; r.stay = (opts && opts.stay !== undefined) ? opts.stay : s >= this.STAY; r.ground = 0; r.u = 0;
    r.seed = R() * 100; r.wait = 2.6 + R() * 1.8; r.marked = false;
    // pose allongée propre à chacun
    r.a1 = 0.5 + R() * 0.9; r.a2 = 0.5 + R() * 0.9; r.s1 = -0.7 + R() * 1.6; r.s2 = -0.7 + R() * 1.6; r.e1 = 0.2 + R() * 0.9; r.e2 = 0.2 + R() * 0.9;
    r.t1 = R() * 0.5; r.t2 = R() * 0.6; r.k1 = 0.1 + R() * 0.8; r.k2 = 0.1 + R() * 0.8; r.sp1 = R() * 0.3; r.sp2 = R() * 0.35; r.hy = (R() - 0.5) * 1.4;
    return r;
  },
  /* v45 : mort par balle : pas de projection. Le corps s'effondre là où il se tient : les genoux lâchent,
     puis il bascule comme une tige pivotant sur les pieds (θ'' = 3g/2L·sin θ), en arrière (poussé par l'impact),
     en avant (effondrement sur les genoux) ou de côté en pivotant. Membres relâchés, petit rebond à l'impact. */
  shot(p, D, opts) {
    const r = this.hit(p, { x: 0, z: 0 }, 0, Object.assign({ stay: true }, opts));
    const R = Math.random, yaw = p.yaw || 0, fx = Math.sin(yaw), fz = Math.cos(yaw);
    const dl = Math.hypot(D.x, D.z) || 1, dx = D.x / dl, dz = D.z / dl, front = dx * fx + dz * fz < 0;   // touché de face ?
    const u = R(); let style = u < 0.42 ? 'back' : u < 0.84 ? 'fwd' : 'side';
    if (!front && style === 'back') style = 'fwd';   // touché dans le dos : il tombe vers l'avant
    let F;
    if (style === 'back') F = { x: dx, z: dz };
    else if (style === 'fwd') F = { x: fx * 0.85 + dx * 0.15, z: fz * 0.85 + dz * 0.15 };
    else { const sd = R() < 0.5 ? 1 : -1; F = { x: fz * sd + dx * 0.3, z: -fx * sd + dz * 0.3 }; }
    const fl = Math.hypot(F.x, F.z) || 1; F.x /= fl; F.z /= fl;
    r.ph = 'fall'; r.style = style; r.F = F; r.th = 0.05 + R() * 0.05; r.om = style === 'back' ? 1.1 + R() * 0.7 : 0.35 + R() * 0.4;
    r.kb = 0; r.kbT = style === 'fwd' ? 0.28 + R() * 0.12 : style === 'side' ? 0.45 : 0.7; r.spin = style === 'side' ? (R() - 0.5) * 3 : (R() - 0.5) * 0.6;
    r.hip0 = 0.53 * ((p.app && p.app.height) || 1.75);   // hauteur du bassin selon la taille de la personne
    r.foot = new THREE.Vector3(p.pos.x, p.pos.y || 0, p.pos.z); r.yaw0 = yaw; r.v.set(0, 0, 0); r.w.set(0, 0, 0);
    // membres : debout relâché → position finale au sol (interpolés pendant la chute)
    r.Lf = { t1: r.t1, t2: r.t2, k1: r.k1, k2: r.k2, s1: r.s1, s2: r.s2, a1: r.a1, a2: r.a2, e1: r.e1, e2: r.e2 };
    r.t1 = r.t2 = 0.02; r.k1 = r.k2 = 0.05; r.s1 = r.s2 = 0.05; r.a1 = r.a2 = 0.12; r.e1 = r.e2 = 0.15; r.hy = 0;
    this.fallPose(r, 0);
    return r;
  },
  fallPose(r, dt) {
    const th = r.th, k = clamp(th / 1.45, 0, 1), kb = r.kb, L = r.Lf;
    // genoux qui lâchent (en avant : à genoux d'abord), bras qui pendent puis s'écartent à l'impact
    const kneeB = r.style === 'fwd' ? 1.5 * kb : r.style === 'side' ? 0.9 * kb : 0.35 * kb;
    r.t1 = lerp(0.05 + kneeB * 0.55, L.t1, k * k); r.t2 = lerp(0.05 + kneeB * 0.5, L.t2, k * k);
    r.k1 = lerp(kneeB, L.k1, k * k); r.k2 = lerp(kneeB * 0.92, L.k2, k * k);
    const lag = Math.sin(Math.min(1, k * 1.3) * Math.PI) * 0.6;   // les bras traînent derrière le corps qui tombe
    r.s1 = lerp(0.05 + (r.style === 'back' ? -lag : lag), L.s1, k); r.s2 = lerp(0.05 + (r.style === 'back' ? -lag * 0.8 : lag * 0.8), L.s2, k);
    r.a1 = lerp(0.12 + lag * 0.4, L.a1, k); r.a2 = lerp(0.12 + lag * 0.35, L.a2, k); r.e1 = lerp(0.2, L.e1, k); r.e2 = lerp(0.2, L.e2, k);
    // bassin : pivot aux pieds, hauteur réduite quand les genoux plient
    const hipH = r.hip0 * (1 - 0.42 * kb * (r.style === 'back' ? 0.4 : 1));
    _rgV.set(r.F.z, 0, -r.F.x);   // axe de bascule : haut × direction de chute
    r.q.setFromAxisAngle(_rgY, r.yaw0 + (r.spinA || 0)); _rgQ.setFromAxisAngle(_rgV, th); r.q.premultiply(_rgQ);
    // les pieds glissent un peu à l'opposé de la chute
    const slide = 0.25 * k * k;
    r.c.set(r.foot.x - r.F.x * slide + r.F.x * Math.sin(th) * hipH, r.foot.y + Math.cos(th) * hipH + 0.04, r.foot.z - r.F.z * slide + r.F.z * Math.sin(th) * hipH);
  },
  /* avance la simulation ; renvoie la phase ('air', 'slide', 'lie', 'getup', 'done') */
  step(p, dt) {
    const r = p.rag; if (!r) return 'done';
    r.t += dt;
    if (r.ph === 'fall') {
      r.kb = Math.min(1, r.kb + dt / r.kbT);
      const Leff = 1.7 * (1 - 0.35 * r.kb * (r.style === 'fwd' ? 1 : 0.5));
      r.om += (3 * 9.81 / (2 * Leff)) * Math.sin(r.th) * dt; r.th += r.om * dt;
      r.spinA = (r.spinA || 0) + r.spin * dt * (1 - clamp(r.th / 1.4, 0, 1));
      if (r.th >= 1.42) {   // le corps touche le sol : petit rebond, puis il s'allonge
        r.th = 1.42; if (!r.bounced) { r.bounced = true; r.om = -r.om * 0.12; Sfx.thud && Sfx.thud(0.4); } else r.om = Math.max(r.om, 0);
      }
      this.fallPose(r, dt);
      if (r.bounced && r.om >= 0 && r.th >= 1.42) { r.ph = 'lie'; r.t = 0; this.lieTarget(r); }
      if (typeof pedOutOfBld === 'function') pedOutOfBld(r.c);
      if (r.t > 4) { r.ph = 'lie'; r.t = 0; this.lieTarget(r); }
      p.pos.x = r.c.x; p.pos.z = r.c.z; p.pos.y = World.heightAt(p.pos.x, p.pos.z);
      return 'fall';
    }
    if (r.ph === 'lie' && r.Lf && r.t < 0.05) { const L = r.Lf; Object.assign(r, L); }
    if (r.ph === 'lie' && !r.back && !r.prone) {   // à plat ventre : jambes tendues vers l'arrière, bras écartés (rien ne s'enfonce dans le sol)
      r.prone = true; r.t1 = Math.min(r.t1, 0.06); r.t2 = Math.min(r.t2, 0.12); r.s1 = clamp(r.s1, -0.35, 0.3); r.s2 = clamp(r.s2, -0.35, 0.3); r.hy = clamp(r.hy, -0.5, 0.5) || 0.6;
    }
    if (r.ph === 'air' || r.ph === 'slide') {
      r.v.y -= 9.81 * dt;
      r.c.addScaledVector(r.v, dt);
      // orientation : intégration de la vitesse angulaire
      const wl = r.w.length();
      if (wl > 1e-4) { _rgQ.setFromAxisAngle(_rgV.copy(r.w).divideScalar(wl), wl * dt); r.q.premultiply(_rgQ).normalize(); }
      // contact avec le sol : point le plus bas du corps (pieds, bassin, tête)
      const g = World.heightAt(r.c.x, r.c.z);
      const U = _rgV2.copy(_rgY).applyQuaternion(r.q);
      const low = Math.min(r.c.y - 0.1, r.c.y - U.y * 0.92, r.c.y + U.y * 0.72);
      if (low < g + 0.04) {
        r.c.y += g + 0.04 - low;
        if (r.v.y < 0) r.v.y = -r.v.y * (r.v.y < -4 ? 0.28 : 0.1);
        const f = Math.exp(-(r.ground > 0 ? 5.5 : 2.5) * dt); r.v.x *= f; r.v.z *= f; r.w.multiplyScalar(Math.exp(-5 * dt));
        r.ground += dt; r.ph = 'slide';
        // le corps s'allonge : on oriente progressivement vers la position couchée la plus proche
        this.lieTarget(r); r.q.slerp(r.qL, 1 - Math.exp(-4 * dt));
        if (!r.marked && r.s >= 8) { r.marked = true; if (typeof Marks !== 'undefined') Marks.add(r.c.x, r.c.z, 0.35 + Math.min(0.3, r.s * 0.012)); }
      }
      if (typeof pedOutOfBld === 'function') pedOutOfBld(r.c);
      if (r.ph === 'slide' && r.ground > 0.35 && Math.hypot(r.v.x, r.v.z) < 0.5 && Math.abs(r.v.y) < 0.6) { r.ph = 'lie'; r.t = 0; this.lieTarget(r); }
      if (r.t > 6 && r.ph === 'air') { r.ph = 'lie'; r.t = 0; this.lieTarget(r); }   // sécurité
    } else if (r.ph === 'lie') {
      const g = World.heightAt(r.c.x, r.c.z);
      r.c.y = lerp(r.c.y, g + 0.13, 1 - Math.exp(-8 * dt));
      r.q.slerp(r.qL, 1 - Math.exp(-6 * dt));
      if (r.stay && !r.marked2 && r.t > 1) { r.marked2 = true; if (typeof Marks !== 'undefined') Marks.add(r.c.x + (Math.random() - 0.5) * 0.3, r.c.z + (Math.random() - 0.5) * 0.3, 0.5); }
      if (!r.stay && r.t > r.wait) { r.ph = 'getup'; r.t = 0; r.u = 0; r.q0.copy(r.q); r.q.copy(r.qL); p.yaw = r.yawUp; }
    } else if (r.ph === 'getup') {
      r.u = Math.min(1, r.t / 1.4);
      if (r.u >= 1) { r.ph = 'done'; }
    }
    // la personne « au sol » suit le bassin (distance, collisions, carte)
    if (r.ph !== 'getup') { p.pos.x = r.c.x; p.pos.z = r.c.z; } p.pos.y = World.heightAt(p.pos.x, p.pos.z);
    return r.ph;
  },
  /* position couchée la plus proche (sur le dos si le ventre regarde vers le haut) */
  lieTarget(r) {
    const U = _rgV.copy(_rgY).applyQuaternion(r.q), F = _rgV2.copy(_rgZ).applyQuaternion(r.q);
    const back = F.y >= 0;
    let hx = U.x, hz = U.z; if (Math.hypot(hx, hz) < 0.2) { hx = -F.x; hz = -F.z; }
    const psi = back ? Math.atan2(-hx, -hz) : Math.atan2(hx, hz);
    r.qL.setFromAxisAngle(_rgY, psi).multiply(_rgQ2.setFromAxisAngle(_rgV.set(1, 0, 0), back ? -Math.PI / 2 : Math.PI / 2));
    r.back = back; r.yawUp = psi;
  },
  /* champs de pose transmis à poseHuman ; fall pour l'ancien rendu */
  toPose(P, p) {
    const r = p.rag;
    if (!r || r.ph === 'done') { P.rag = null; return; }
    P.rag = r;
    P.fall = r.ph === 'getup' ? 1 - r.u : r.ph === 'air' ? 0.6 : 1;
  },
};

/* traces discrètes au sol (assombrissement irrégulier, s'efface en 2 min) */
const Marks = {
  list: [], pool: [], mat: null, geo: null, group: null,
  init(scene) {
    if (this.group) return;
    const c = makeCanvas(64, 64), g = c.getContext ? c.getContext('2d') : null;
    if (g && g.createRadialGradient) {
      for (let k = 0; k < 7; k++) {
        const x = 32 + (Math.random() - 0.5) * 22, y = 32 + (Math.random() - 0.5) * 22, rr = 8 + Math.random() * 12;
        const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill();
      }
    }
    const t = new THREE.CanvasTexture(c);
    this.mat = new THREE.MeshBasicMaterial({ color: 0x3a1010, alphaMap: t, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.geo = new THREE.PlaneGeometry(1, 1); this.geo.rotateX(-Math.PI / 2);
    this.group = new THREE.Group(); scene.add(this.group);
    for (let k = 0; k < 24; k++) { const m = new THREE.Mesh(this.geo, this.mat.clone()); m.visible = false; m.renderOrder = 1; this.group.add(m); this.pool.push({ m, t: 1e9 }); }
  },
  warm(add) { if (this.mat) add(new THREE.Mesh(this.geo, this.mat), 95); },
  add(x, z, r) {
    if (!this.pool.length) return;
    let best = this.pool[0]; for (const e of this.pool) if (e.t > best.t) best = e;   // la plus ancienne est réutilisée
    best.t = 0; const m = best.m; m.visible = true; m.position.set(x, World.heightAt(x, z) + 0.02, z); m.rotation.y = Math.random() * 6.28; m.scale.set(r * 2, 1, r * 2); m.material.opacity = 0.5;
  },
  update(dt) {
    for (const e of this.pool) { if (!e.m.visible) continue; e.t += dt; if (e.t > 120) e.m.visible = false; else if (e.t > 90) e.m.material.opacity = 0.5 * (120 - e.t) / 30; }
  },
};
