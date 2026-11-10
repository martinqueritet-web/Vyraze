/* =====================================================================
   Module 04na (v39) : aéroport — plan et ouvrages (créations originales)
   Piste 09/27 de 3 000 m (marquages OACI : seuils en touches de piano, numéros, zones de toucher,
   axe, bords), voie A et bretelles (axe jaune, bords, points d'attente), aire de trafic en dalles,
   balisage lumineux (bords, axe, seuils, rampe d'approche, PAPI, voies bleues),
   aérogare vitrée à toiture ondulée, passerelles télescopiques, tour de contrôle, hangars,
   caserne de pompiers, dépôt de carburant, radar, manches à air, antennes ILS, clôture,
   véhicules de piste ; côté ville : parvis, dépose-minute, parkings, hôtels, loueurs, champ solaire.
   ===================================================================== */
const hubC = (hex, k = 1) => archCol(hex, k);
/* boîte orientée entre deux points (passerelles, convoyeurs, poutres) */
function hubBeam(W, x0, y0, z0, x1, y1, z1, w, h, col) {
  let dx = x1 - x0, dy = y1 - y0, dz = z1 - z0; const L = Math.hypot(dx, dy, dz) || 1e-3; dx /= L; dy /= L; dz /= L;
  let ex = [dz, 0, -dx]; const le = Math.hypot(ex[0], ex[2]); if (le < 1e-4) ex = [1, 0, 0]; else { ex[0] /= le; ex[2] /= le; }
  const ey = [dy * ex[2] - dz * ex[1], dz * ex[0] - dx * ex[2], dx * ex[1] - dy * ex[0]];
  W.frameBox([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], ex, ey, [dx, dy, dz], w / 2, h / 2, L / 2, col, true);
}
/* cylindre vertical à couleurs de sommets */
function hubCylY(W, cx, y0, cz, r, h, seg, col, capCol, rTop) {
  const rt = rTop === undefined ? r : rTop;
  for (let k = 0; k < seg; k++) {
    const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2;
    const p = (a, rr, y) => [cx + Math.sin(a) * rr, y, cz + Math.cos(a) * rr];
    W._q(p(a0, r, y0), p(a1, r, y0), p(a1, rt, y0 + h), p(a0, rt, y0 + h), col);
    if (capCol !== null) W._t([cx, y0 + h, cz], p(a0, rt, y0 + h), p(a1, rt, y0 + h), capCol || col);
  }
}
/* voiture garée (même enregistrement que celles de la ville : rendue par le parc instancié, peut être prise) */
function hubPark(ctx, type, x, z, yaw, color, R) {
  if (!ctx.full || !CAR_TYPES[type]) return;
  const ch = ctx.ch; if (!ch.parked) ch.parked = [];
  const dm = carDims(type), along = Math.abs(Math.sin(yaw)) > 0.5, hw = along ? dm.L / 2 : dm.W / 2, hd = along ? dm.W / 2 : dm.L / 2;
  for (const o of ch.parked) if (Math.abs(o.x - x) < hw + o.hw - 0.2 && Math.abs(o.z - z) < hd + o.hd - 0.2) return;
  const col = color !== undefined && color !== null ? color : pickPaint(R || Math.random, type);
  const rec = { type, x, y: HUB_Y, z, yaw, color: col, hw, hd, dead: false };
  ch.parked.push(rec);
  ctx.CB.col(ch, x - hw, z - hd, x + hw, z + hd, HUB_Y, HUB_Y + (dm.H || 1.5), 'parked', { carType: type, color: col, x, z, yaw, rec, ch });
}
/* ---------- véhicules de piste (boîtes peintes) ---------- */
const GSE = {
  wheels(W, x, z, ry, L, Wd, r = 0.4) { const co = Math.cos(ry), si = Math.sin(ry); for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const lx = u * (Wd / 2 - 0.15), lz = v * (L / 2 - 0.6); W.cylX(x + lx * co + lz * si, HUB_Y + r, z - lx * si + lz * co, r, 0.3, ry, 8, hubC(0x1b1b1b), hubC(0x6a6a6a)); } },
  tug(W, x, z, ry, col = 0xf2c230) { this.wheels(W, x, z, ry, 2.6, 1.5, 0.32); hbox(W, x, HUB_Y + 0.35, z, 1.5, 0.7, 2.6, ry, col); const co = Math.cos(ry), si = Math.sin(ry); hbox(W, x - 0.4 * si * 0 + 0.0, HUB_Y + 1.05, z, 1.3, 0.9, 1.0, ry, 0x2a2c30); hbox(W, x + si * 0.6, HUB_Y + 1.95, z + co * 0.6, 1.4, 0.06, 1.3, ry, col); void co; },
  cart(W, x, z, ry, uld) { this.wheels(W, x, z, ry, 3.0, 1.6, 0.22); hbox(W, x, HUB_Y + 0.45, z, 1.6, 0.12, 3.0, ry, 0x55595e); if (uld) { hbox(W, x, HUB_Y + 0.51, z, 1.5, 1.55, 2.9, ry, 0xb9bcc0); } else for (let k = 0; k < 4; k++) hbox(W, x + Math.sin(ry) * (k - 1.5) * 0.7, HUB_Y + 0.51, z + Math.cos(ry) * (k - 1.5) * 0.7, 0.6 + (k % 2) * 0.2, 0.45 + (k % 3) * 0.1, 0.5, ry + k, [0x2a3f73, 0x7a1d1d, 0x1c1d20, 0x5a5f66][k]); },
  belt(W, x, z, ry) { this.wheels(W, x, z, ry, 6, 2.0, 0.35); hbox(W, x, HUB_Y + 0.4, z, 2.0, 0.8, 6, ry, 0xe7e7e2); const co = Math.cos(ry), si = Math.sin(ry); hubBeam(W, x - si * 3.5, HUB_Y + 1.2, z - co * 3.5, x + si * 4.5, HUB_Y + 3.8, z + co * 4.5, 0.9, 0.25, hubC(0x2a2a2c)); hbox(W, x - si * 2.0, HUB_Y + 1.2, z - co * 2.0, 1.4, 1.2, 1.2, ry, 0x2a2c30); },
  catering(W, x, z, ry) { this.wheels(W, x, z, ry, 7, 2.4, 0.45); const co = Math.cos(ry), si = Math.sin(ry); hbox(W, x + si * 2.6, HUB_Y + 0.5, z + co * 2.6, 2.4, 1.9, 1.8, ry, 0xf1f1ee); hbox(W, x - si * 0.8, HUB_Y + 1.6, z - co * 0.8, 2.5, 2.6, 4.8, ry, 0xf6f6f4); hbox(W, x - si * 0.8, HUB_Y + 4.25, z - co * 0.8, 2.52, 0.4, 4.82, ry, 0x1f5fae); hbox(W, x - si * 0.8, HUB_Y + 0.55, z - co * 0.8, 1.6, 1.05, 3.5, ry, 0x3a3d42); },
  fuel(W, x, z, ry) { this.wheels(W, x, z, ry, 9, 2.5, 0.5); const co = Math.cos(ry), si = Math.sin(ry); hbox(W, x + si * 3.4, HUB_Y + 0.6, z + co * 3.4, 2.4, 2.2, 2.0, ry, 0xf1f1ee); W.cylX(x - si * 1.0, HUB_Y + 2.0, z - co * 1.0, 1.15, 6.2, ry + Math.PI / 2, 14, hubC(0xe8e8e4), hubC(0xc9c9c4)); hbox(W, x - si * 1.0, HUB_Y + 0.55, z - co * 1.0, 2.0, 0.45, 6.4, ry, 0x2a2c30); },
  stairs(W, x, z, ry) { this.wheels(W, x, z, ry, 6.5, 2.3, 0.4); const co = Math.cos(ry), si = Math.sin(ry); hbox(W, x, HUB_Y + 0.4, z, 2.3, 0.7, 6.5, ry, 0xf0f0ec); hubBeam(W, x - si * 3.0, HUB_Y + 1.1, z - co * 3.0, x + si * 2.6, HUB_Y + 3.6, z + co * 2.6, 1.4, 0.3, hubC(0xdedede)); hbox(W, x + si * 3.0, HUB_Y + 3.5, z + co * 3.0, 1.6, 0.15, 1.4, ry, 0xc8c8c4); for (const s2 of [-0.75, 0.75]) hubBeam(W, x - si * 3.0 + co * s2, HUB_Y + 2.1, z - co * 3.0 - si * s2, x + si * 3.0 + co * s2, HUB_Y + 4.6, z + co * 3.0 - si * s2, 0.06, 0.06, hubC(0xd0d0cc)); },
  push(W, x, z, ry) { this.wheels(W, x, z, ry, 5.6, 2.8, 0.5); hbox(W, x, HUB_Y + 0.4, z, 2.8, 1.0, 5.6, ry, 0xf2c230); const co = Math.cos(ry), si = Math.sin(ry); hbox(W, x + si * 1.6, HUB_Y + 1.4, z + co * 1.6, 1.4, 1.0, 1.4, ry, 0x1f2124); },
  gpu(W, x, z, ry) { this.wheels(W, x, z, ry, 2.6, 1.4, 0.25); hbox(W, x, HUB_Y + 0.35, z, 1.4, 1.2, 2.4, ry, 0xe36b1c); },
  cone(A, x, z) { A.inst(x, z, HubB.G.cone, HubB.M.paint, [1, 1, 1], 0, HUB_Y, 0xff5a12); },
};

HubB.plans.push(function airport(A) {
  const AP = AIRP, M = this.M, Y = HUB_Y, R = rng(3901);
  const rz = AP.rz, hw = AP.rw / 2;
  /* ---------------- revêtements ---------------- */
  A.surf(AP.rx0 - 60, rz - hw - 7.5, AP.rx1 + 60, rz + hw + 7.5, M.shoulder, Y + 0.025);
  A.surf(AP.rx0, rz - hw, AP.rx1, rz + hw, M.rwy, Y + 0.035);
  const tz = AP.tz, thw = AP.tw / 2;
  A.surf(AP.tx0 - thw - 5, tz - thw - 5, AP.tx1 + thw + 5, tz + thw + 5, M.shoulder, Y + 0.022);
  A.surf(AP.tx0 - thw, tz - thw, AP.tx1 + thw, tz + thw, M.rwy, Y + 0.032);
  for (const lx of AP.links) { A.surf(lx - thw - 4, rz + hw, lx + thw + 4, tz - thw, M.shoulder, Y + 0.022); A.surf(lx - thw, rz + hw, lx + thw, tz - thw, M.rwy, Y + 0.032); }
  const ap = AP.apron; A.surf(ap.x0, tz + thw, ap.x1, ap.z1, M.apron, Y + 0.03);
  for (const r of [AP.ga, AP.mro]) A.surf(r.x0, tz + thw, r.x1, r.z1, M.apron, Y + 0.03);
  A.surf(AP.fuel.x0, AP.fuel.z0, AP.fuel.x1, AP.fuel.z1, M.park, Y + 0.028);
  /* ---------------- marquages de piste ---------------- */
  const W_ = M.markW, Yl = M.markY;
  A.mark(AP.rx0 + 3, rz - hw + 0.6, AP.rx1 - 3, rz - hw + 1.5, W_); A.mark(AP.rx0 + 3, rz + hw - 1.5, AP.rx1 - 3, rz + hw - 0.6, W_);   // bords
  for (const [xe, dir] of [[AP.rx0, 1], [AP.rx1, -1]]) {
    // seuil : touches de piano (8 de chaque côté de l'axe)
    for (let k = 0; k < 8; k++) for (const sd of [-1, 1]) { const zc = rz + sd * (3.0 + k * 2.4 + 0.9); const xa = xe + dir * 6, xb = xe + dir * 36; A.mark(Math.min(xa, xb), zc - 0.9, Math.max(xa, xb), zc + 0.9, W_); }
    // ligne de seuil
    { const xa = xe + dir * 3, xb = xe + dir * 4.8; A.mark(Math.min(xa, xb), rz - hw + 1.5, Math.max(xa, xb), rz + hw - 1.5, W_); }
    // numéros (lus par le pilote qui atterrit dans le sens dir)
    const num = dir > 0 ? '09' : '27', ry = dir > 0 ? Math.PI / 2 : -Math.PI / 2, xc = xe + dir * 66;
    for (let k = 0; k < 2; k++) { const left = dir > 0 ? -1 : 1, zc = rz + left * (k === 0 ? 5 : -5); A.quad(xc, zc, 8, 18, ry, M.atlas, M.atlasUV(+num[k], false)); }
    // zones de toucher et points de visée
    for (const [d, n] of [[150, 3], [300, 3], [400, -1], [600, 2], [750, 2], [900, 1]]) {
      const xs = xe + dir * d;
      if (n < 0) { for (const sd of [-1, 1]) { const xa = xs, xb = xs + dir * 45; A.mark(Math.min(xa, xb), rz + sd * 9 - (sd > 0 ? 0 : 10), Math.max(xa, xb), rz + sd * 9 + (sd > 0 ? 10 : 0), W_); } continue; }
      for (let k = 0; k < n; k++) for (const sd of [-1, 1]) { const zc = rz + sd * (4.5 + k * 3.3), xa = xs, xb = xs + dir * 22.5; A.mark(Math.min(xa, xb), zc - 0.9, Math.max(xa, xb), zc + 0.9, W_); }
    }
    // aire de souffle avant le seuil : chevrons jaunes
    for (let k = 0; k < 4; k++) { const xs = xe - dir * (12 + k * 12); A.quad(xs, rz - 9, 1.2, 20, dir > 0 ? Math.PI / 2 - 0.9 : -Math.PI / 2 + 0.9, Yl); A.quad(xs, rz + 9, 1.2, 20, dir > 0 ? Math.PI / 2 + 0.9 : -Math.PI / 2 - 0.9, Yl); }
  }
  for (let x = AP.rx0 + 110; x < AP.rx1 - 140; x += 50) A.mark(x, rz - 0.45, x + 30, rz + 0.45, W_);   // axe
  /* ---------------- voies de circulation ---------------- */
  A.mark(AP.tx0, tz - 0.08, AP.tx1, tz + 0.08, Yl);
  for (const sd of [-1, 1]) { A.mark(AP.tx0 - thw + 2, tz + sd * (thw - 0.3) - 0.08, AP.tx1 + thw - 2, tz + sd * (thw - 0.3) + 0.08, Yl); A.mark(AP.tx0 - thw + 2, tz + sd * (thw - 0.62) - 0.08, AP.tx1 + thw - 2, tz + sd * (thw - 0.62) + 0.08, Yl); }
  for (const lx of AP.links) {
    A.mark(lx - 0.08, rz + 1, lx + 0.08, tz, Yl);
    // point d'attente (2 traits pleins côté voie, 2 tiretés côté piste)
    const zh = rz + 75;
    for (const [o, dash] of [[0, 0], [0.45, 0], [1.05, 1], [1.5, 1]]) { if (!dash) A.mark(lx - thw + 1, zh + 1.6 - o - 0.08, lx + thw - 1, zh + 1.6 - o + 0.08, Yl); else for (let x = lx - thw + 1; x < lx + thw - 1; x += 1.8) A.mark(x, zh + 1.6 - o - 0.08, x + 0.9, zh + 1.6 - o + 0.08, Yl); }
    for (const sd of [-1, 1]) A.mark(lx + sd * (thw - 0.3) - 0.08, rz + hw + 4, lx + sd * (thw - 0.3) + 0.08, tz - thw - 2, Yl);
    // feux bleus de bord de bretelle et panneau d'attente
    for (let z = rz + hw + 10; z < tz - thw; z += 25) for (const sd of [-1, 1]) A.light(lx + sd * (thw + 1.5), z, 'B');
    A.obj(lx + thw + 6, zh, (ctx) => hubSign(ctx, lx + thw + 6, zh, Math.PI, 6), false);
  }
  /* ---------------- balisage lumineux ---------------- */
  for (let x = AP.rx0; x <= AP.rx1 + 0.1; x += 60) for (const sd of [-1, 1]) A.light(x, rz + sd * (hw + 1.6), x > AP.rx1 - 600 || x < AP.rx0 + 600 ? 'Y' : 'W');
  for (let x = AP.rx0 + 30; x < AP.rx1; x += 30) A.light(x, rz, x > AP.rx1 - 900 || x < AP.rx0 + 300 ? 'R' : 'W', Y - 0.12);
  for (let z = rz - hw; z <= rz + hw + 0.1; z += 3) { A.light(AP.rx1 + 2, z, 'G'); A.light(AP.rx1 - 1, z, 'R'); A.light(AP.rx0 - 2, z, 'G'); A.light(AP.rx0 + 1, z, 'R'); }
  for (let x = AP.tx0; x <= AP.tx1; x += 30) for (const sd of [-1, 1]) A.light(x, tz + sd * (thw + 1.8), 'B');
  // rampe d'approche (piste 27, à l'est) : barrettes tous les 30 m, barre transversale à 300 m, mâts dans la mer au-delà
  for (let d = 60; d <= 900; d += 30) {
    const x = AP.rx1 + d, onLand = Hub.landSD(x, rz) < -14, h = onLand ? 0.6 + d * 0.004 : (HUB_Y - WATER) + 1.2 + d * 0.004;
    const y0 = onLand ? Y : WATER;
    for (let k = -2; k <= 2; k++) A.light(x, rz + k * 1.4, 'W', y0 + h);
    if (d === 300) for (let k = -10; k <= 10; k++) if (Math.abs(k) > 2) A.light(x, rz + k * 1.5, 'W', y0 + h);
    A.inst(x, rz, HubB.G.post, M.metal, [2.2, h / 2.6, 2.2], 0, y0, 0x8a8f94, { far: true });
    if (d % 90 === 0) A.inst(x, rz, HubB.G.post, M.metal, [16, 0.04, 1], Math.PI / 2, y0 + h - 0.1, 0x6a6f74);
  }
  // PAPI (à gauche de l'avion qui atterrit vers l'ouest : côté nord)
  A.obj(AP.rx1 - 320, rz + hw + 18, (ctx) => { for (let k = 0; k < 4; k++) { const z = rz + hw + 16 + k * 9; hbox(ctx.W, AP.rx1 - 320, Y, z, 1.2, 0.8, 1.6, 0, 0x2a2c30); ctx.add(k < 2 ? M.litW : M.litR, bx(0.9, 0.35, 0.05, AP.rx1 - 320 - 0.82, Y + 0.5, z, 0, Math.PI / 2)); } });
  /* ---------------- aire de trafic : voie de desserte, postes ---------------- */
  const tl = AIRP.tl;   // ligne de circulation de l'aire (derrière les postes)
  A.mark(ap.x0, tl - 0.08, ap.x1, tl + 0.08, Yl);
  A.mark(ap.x0, AP.term.z0 - 22, ap.x1, AP.term.z0 - 21.85, M.markR);   // limite de stationnement du matériel
  for (let x = ap.x0; x < ap.x1; x += 6) A.mark(x, AP.term.z0 - 14.1, x + 3, AP.term.z0 - 13.95, W_);   // voie de service (tiretée)
  A.mark(ap.x0, AP.term.z0 - 7.1, ap.x1, AP.term.z0 - 6.95, W_);
  const stand = (S, remote) => {
    const T = PLANE_TYPES[S.wide ? 'wide' : 'jet'], nz = AP.term.z0 - (remote ? 10 : AP.noseGap), cz = nz - T.L / 2;
    S.nz = nz; S.cz = cz;
    // ligne d'entrée (courbe depuis la ligne de circulation) puis axe du poste
    const r0 = 26; let px = S.x - r0, pz = tl;
    for (let k = 1; k <= 8; k++) { const a = k / 8 * Math.PI / 2, x = S.x - r0 + Math.sin(a) * r0, z = tl + (1 - Math.cos(a)) * r0; A.line(px, pz, x, z, 0.15, Yl); px = x; pz = z; }
    A.line(S.x, tl + r0, S.x, nz - 1, 0.15, Yl);
    A.mark(S.x - 2.5, nz - 1.5, S.x + 2.5, nz - 1.2, Yl);   // barre d'arrêt
    // numéro du poste
    const n = String(S.n); for (let k = 0; k < n.length; k++) A.quad(S.x + (n.length - 1) * 1.6 - k * 3.2, nz - 9, 2.8, 5, 0, M.atlas, M.atlasUV(+n[k], true));
    // zone de sécurité du poste (rouge) de chaque côté
    for (const sd of [-1, 1]) A.mark(S.x + sd * (T.span / 2 + 3) - 0.08, cz - T.L / 2 - 4, S.x + sd * (T.span / 2 + 3) + 0.08, nz, M.markR);
  };
  AP.gates.forEach(g => stand(g, false)); AP.remote.forEach(g => stand(g, true));
  A.mark(2200 - 0.08, tz + thw, 2200 + 0.08, tl, Yl); A.mark(3490 - 0.08, tz + thw, 3490 + 0.08, tl, Yl);   // liaisons aire ↔ voie A
  /* ---------------- aérogare, passerelles, tour ---------------- */
  A.obj((AP.term.x0 + AP.term.x1) / 2, (AP.term.z0 + AP.term.z1) / 2, (ctx) => hubTerminal(ctx), true);
  for (const g of AP.gates) A.obj(g.x, AP.term.z0 - 8, (ctx) => hubJetBridge(ctx, g), true);
  A.obj(AP.tower.x, AP.tower.z, (ctx) => hubTower(ctx), true);
  // matériel de piste aux postes au contact et éloignés
  for (const g of AP.gates) A.obj(g.x + 12, AP.term.z0 - 17, (ctx) => {
    const W = ctx.W, x = g.x, Rr = rng(g.n * 77);
    GSE.cart(W, x - 14, AP.term.z0 - 17, Math.PI / 2, Rr() < 0.5); GSE.cart(W, x - 18, AP.term.z0 - 17, Math.PI / 2, true); GSE.tug(W, x - 22, AP.term.z0 - 17, Math.PI / 2);
    GSE.gpu(W, x + 9, AP.term.z0 - 19, 0); if (Rr() < 0.6) GSE.push(W, x + 14, AP.term.z0 - 18.5, 0);
  });
  for (const S of AP.remote) A.obj(S.x, S.nz - 30, (ctx) => { GSE.stairs(ctx.W, S.x + 9, S.nz - 14, Math.PI); GSE.belt(ctx.W, S.x + 6, S.cz - 6, 0.3); GSE.fuel(ctx.W, S.x - 14, S.cz + 2, Math.PI / 2); });
  /* ---------------- aviation légère, maintenance, fret ---------------- */
  for (let k = 0; k < 3; k++) { const x = AP.ga.x0 + 60 + k * 48; A.obj(x, AP.ga.z1 - 16, (ctx) => hubHangar(ctx, x, AP.ga.z1 - 16, 36, 26, 10, 0.55 + k * 0.15), true); }
  A.obj(1620, -6960, (ctx) => hubHangar(ctx, 1620, -6960, 96, 66, 25, 0.62, true), true);
  A.bld({ x: 1930, z: -6925, w: 300, d: 42, h: 13, style: 4, col: 0xc9ccce, mat: 'bac_acier', dock: true, front: 3, id: 'hubCargo' });
  A.bld({ x: 2010, z: -6872, w: 60, d: 14, h: 9, style: 0, col: 0x8fa3b5, id: 'hubCargoOff' });
  // caserne des pompiers d'aéroport (côté piste, au centre)
  A.obj(2215, -6920, (ctx) => hubFireStation(ctx, 2215, -6920), true);
  // dépôt de carburant
  A.obj((AP.fuel.x0 + AP.fuel.x1) / 2, (AP.fuel.z0 + AP.fuel.z1) / 2, (ctx) => hubFuelFarm(ctx), true);
  // radar de surveillance, manches à air, antennes ILS
  A.obj(1330, -6905, (ctx) => hubRadar(ctx, 1330, -6905), true);
  for (const [x, z] of [[AP.rx0 + 300, rz + hw + 60], [AP.rx1 - 300, rz - hw - 60]]) A.obj(x, z, (ctx) => hubWindsock(ctx, x, z));
  A.obj(AP.rx0 - 40, rz, (ctx) => { for (let k = -6; k <= 6; k++) { hbox(ctx.WM, AP.rx0 - 40, Y, rz + k * 3.2, 0.15, 3.5, 0.15, 0, 0xc8c8c8); hbox(ctx.WM, AP.rx0 - 40, Y + 2.6, rz + k * 3.2, 0.25, 0.5, 1.6, 0, 0xb02a24); } hbox(ctx.W, AP.rx0 - 40, Y + 0.8, rz, 0.4, 0.4, 40, 0, 0x8a8f94); });
  A.obj(AP.rx1 - 320, rz - hw - 120, (ctx) => { const x = AP.rx1 - 320, z = rz - hw - 120; hbox(ctx.WM, x, Y, z, 0.6, 16, 0.6, 0, 0xd8d8d8); for (let k = 0; k < 3; k++) hbox(ctx.WM, x, Y + 6 + k * 4, z - 0.6, 1.4, 1.0, 0.3, 0, 0xb02a24); hbox(ctx.W, x + 4, Y, z, 3, 2.6, 2.4, 0, 0xd9d4c7); ctx.col(x - 0.4, z - 0.4, x + 0.4, z + 0.4, Y, Y + 16, 'pole'); });
  /* ---------------- clôture d'enceinte ---------------- */
  const F = AP.fence;
  const fenceRun = (xa, za, xb, zb) => { const L = Math.hypot(xb - xa, zb - za), n = Math.ceil(L / 60); for (let k = 0; k < n; k++) { const a = k / n, b2 = (k + 1) / n; const p0 = [lerp(xa, xb, a), lerp(za, zb, a)], p1 = [lerp(xa, xb, b2), lerp(za, zb, b2)]; A.obj((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (ctx) => hubFence(ctx, p0[0], p0[1], p1[0], p1[1])); } };
  fenceRun(F.x0, F.z1, AP.term.x0 - 2, F.z1); fenceRun(AP.term.x1 + 2, F.z1, F.x1, F.z1); fenceRun(F.x0, F.z0, F.x1, F.z0); fenceRun(F.x0, F.z0, F.x0, F.z1); fenceRun(F.x1, F.z0, F.x1, F.z1);
  /* ---------------- côté ville : parvis, dépose-minute, parkings, hôtels ---------------- */
  const T = AP.term, cz1 = T.z1;
  A.surf(T.x0 - 10, cz1, T.x1 + 10, cz1 + 12, M.apron, Y + 0.18);   // trottoir du parvis (surélevé)
  A.surf(T.x0 - 30, cz1 + 12, T.x1 + 30, -6731, M.road, Y + 0.03);   // voies de dépose et de reprise
  for (let x = T.x0 - 20; x < T.x1 + 20; x += 9) A.mark(x, cz1 + 23.9, x + 4.5, cz1 + 24.1, W_);
  A.mark(T.x0 - 28, cz1 + 13.6, T.x1 + 28, cz1 + 13.8, W_);
  for (let x = T.x0; x < T.x1; x += 2.8) A.mark(x, cz1 + 26.5, x + 0.6, cz1 + 33.5, W_);   // passage piéton (zébra)
  A.obj(T.x0 + 40, cz1 + 18, (ctx) => {   // taxis en file, navettes, voitures qui déposent
    const Rr = rng(4411);
    for (let k = 0; k < 9; k++) hubPark(ctx, 'taxi', T.x0 + 30 + k * 6.2, cz1 + 16.5, Math.PI / 2, undefined, Rr);
    hubPark(ctx, 'bus', T.x1 - 40, cz1 + 16.8, -Math.PI / 2, 0xf2f2ef, Rr); hubPark(ctx, 'bus', T.x1 - 58, cz1 + 16.8, -Math.PI / 2, 0x1f5fae, Rr);
    for (let k = 0; k < 7; k++) if (Rr() < 0.75) hubPark(ctx, pickCarType(Rr, 'ville'), T.x0 + 140 + k * 14 + Rr() * 4, cz1 + 21, Math.PI / 2 * (Rr() < 0.5 ? 1 : -1), undefined, Rr);
  });
  // parking P1 au nord du boulevard (places tracées, voitures)
  const P1 = { x0: 2380, x1: 2900, z0: -6700, z1: -6505 };
  A.surf(P1.x0, P1.z0, P1.x1, P1.z1, M.park, Y + 0.03);
  for (let r = 0; r < 6; r++) {
    const zr = P1.z0 + 14 + r * 32;
    for (let x = P1.x0 + 10; x < P1.x1 - 10; x += 2.6) { A.mark(x, zr - 5.2, x + 0.12, zr - 0.2, W_); A.mark(x, zr + 0.2, x + 0.12, zr + 5.2, W_); }
    A.obj((P1.x0 + P1.x1) / 2, zr, (ctx) => { const Rr = rng(r * 131 + 7); for (let x = P1.x0 + 11.3; x < P1.x1 - 11; x += 2.6) for (const sd of [-1, 1]) if (Rr() < 0.62) hubPark(ctx, pickCarType(Rr, 'ville'), x, zr + sd * 2.7, sd > 0 ? 0 : Math.PI, undefined, Rr); });
  }
  A.obj(P1.x0 - 6, P1.z0 + 20, (ctx) => { hbox(ctx.W, P1.x0 - 6, Y, P1.z0 + 20, 3, 2.8, 4, 0, 0xd9dcdf); hbox(ctx.W, P1.x0 - 6, Y + 2.8, P1.z0 + 20, 3.6, 0.25, 4.6, 0, 0x16314f); ctx.col(P1.x0 - 7.5, P1.z0 + 18, P1.x0 - 4.5, P1.z0 + 22, Y, Y + 3, 'bld'); });
  for (let x = P1.x0; x <= P1.x1; x += 40) for (const z of [P1.z0 - 6, P1.z1 + 6]) A.obj(x, z, (ctx) => ctx.trees.push({ x, z, y: Y - 0.1, s: 0.8 + ((x * 7) % 5) / 12, kind: 'dec', use: 'nature', over: 0.4 }));
  // loueurs de voitures
  A.surf(2960, -6700, 3120, -6580, M.park, Y + 0.03);
  A.obj(3040, -6640, (ctx) => { const Rr = rng(919); for (let r = 0; r < 4; r++) for (let k = 0; k < 24; k++) if (Rr() < 0.8) hubPark(ctx, ['hatch', 'city', 'sedan', 'suv', 'wagon'][(k + r) % 5], 2968 + k * 6, -6690 + r * 30, 0, [0xe9e9e6, 0x1c1d20, 0x8b8f94, 0xb4b8bc][(k * 3 + r) % 4], Rr); hbox(ctx.W, 3060, Y, -6575, 24, 4, 8, 0, 0xf1f1ee); hbox(ctx.W, 3060, Y + 4, -6575, 25, 0.5, 9, 0, 0xe36b1c); ctx.col(3048, -6579, 3072, -6571, Y, Y + 4.5, 'bld'); });
  // hôtels et bureaux de la zone aéroportuaire (rendu des villes)
  A.bld({ x: 3220, z: -6620, w: 64, d: 22, h: 38, style: 1, col: 0xd8d3c8, mat: 'beton', id: 'hubHotel1', bigSign: true });
  A.bld({ x: 3330, z: -6640, w: 36, d: 36, h: 26, style: 0, col: 0x7a8c99, id: 'hubHotel2' });
  A.bld({ x: 3440, z: -6620, w: 70, d: 26, h: 18, style: 0, col: 0x87929a, id: 'hubOffice1' });
  A.obj(3220, -6608, (ctx) => { const S = new SignWriter(); S.face(3220, Y + 39.6, -6608.9, 46, 2.9, 0, [0, 0, 1, 1 / 8]); ctx.add(M.signs, S.build()); hbox(ctx.WM, 3220, Y + 38, -6609.2, 46, 0.3, 0.3, 0, 0x55595e); });
  for (let k = 0; k < 8; k++) A.obj(3180 + k * 40, -6660, (ctx) => hubPark(ctx, pickCarType(rng(k * 5 + 3), 'centre'), 3180 + k * 40, -6662, Math.PI / 2, undefined, rng(k * 9 + 1)));
  // zone logistique de l'aéroport (entrepôts, camions)
  for (let k = 0; k < 4; k++) A.bld({ x: 820 + k * 170, z: -6560, w: 140, d: 60, h: 12, style: 4, col: [0xc9ccce, 0xb8bcc0, 0xd8d8d2, 0x9fa6ad][k], mat: k % 2 ? 'bac_acier' : 'beton', dock: true, front: 3, id: 'hubLog' + k });
  A.surf(740, -6640, 1500, -6596, M.park, Y + 0.03);
  for (let k = 0; k < 4; k++) A.obj(820 + k * 170, -6612, (ctx) => { const Rr = rng(k * 51 + 2); for (let q = 0; q < 6; q++) if (Rr() < 0.7) hubTruck(ctx, 768 + k * 170 + q * 17, -6608, 0, Rr); });
  // champ de panneaux solaires (fréquent près des aéroports)
  for (let r = 0; r < 26; r++) for (let c = 0; c < 6; c++) { const x0 = 3420 + c * 120, z = -6320 + r * 9; A.obj(x0 + 50, z, (ctx) => { if (Hub.landSD(x0 + 50, z) > -30) return; ctx.W.frameBox([x0 + 50, Y + 1.3, z], [1, 0, 0], [0, Math.cos(0.45), Math.sin(0.45)], [0, -Math.sin(0.45), Math.cos(0.45)], 50, 0.04, 2.1, hubC(0x1d2a3c), false, hubC(0x22324a)); for (let x = x0 + 4; x < x0 + 100; x += 8) hbox(ctx.WM, x, Y, z, 0.1, 1.2, 0.1, 0, 0x9a9da0); }); }
});

/* ---------------- ouvrages ---------------- */
function hubSign(ctx, x, z, ry, idx) {
  const S = new SignWriter(), u0 = (idx % 8) / 8, v1 = 1 - Math.floor(idx / 8) * 64 / 512, v0 = v1 - 64 / 512;
  S.face(x, HUB_Y + 0.9, z, 2.0, 0.9, ry, [u0, v0, u0 + 1 / 8, v1]); S.face(x, HUB_Y + 0.9, z, 2.0, 0.9, ry + Math.PI, [u0, v0, u0 + 1 / 8, v1]);
  ctx.add(HubB.M.signs, S.build()); hbox(ctx.W, x, HUB_Y, z, 2.1, 1.4, 0.2, ry, 0x2a2c30); ctx.col(x - 1, z - 1, x + 1, z + 1, HUB_Y, HUB_Y + 1.4, 'pole');
}
function hubTruck(ctx, x, z, ry, Rr) {
  const W = ctx.W, co = Math.cos(ry), si = Math.sin(ry), cab = [0xf2f2ef, 0xb82a24, 0x1f5fae, 0x2e6b3a, 0x1c1d20][Math.floor(Rr() * 5)];
  hbox(W, x + si * 7.4, HUB_Y + 0.9, z + co * 7.4, 2.5, 2.9, 2.3, ry, cab); hbox(W, x + si * 7.4, HUB_Y + 2.6, z + co * 8.45, 2.3, 0.9, 0.08, ry, 0x1a2a36);
  hbox(W, x - si * 1.3, HUB_Y + 1.25, z - co * 1.3, 2.55, 2.75, 13.4, ry, Rr() < 0.5 ? 0xe6e6e2 : CONT_COLS[Math.floor(Rr() * CONT_COLS.length)]);
  hbox(W, x, HUB_Y + 0.5, z, 2.2, 0.7, 16, ry, 0x2a2c30);
  for (const s of [7.0, 2.0, -4.5, -5.8, -7.1]) for (const sd of [-1, 1]) W.cylX(x + si * s + co * sd * 1.05, HUB_Y + 0.5, z + co * s - si * sd * 1.05, 0.5, 0.35, ry, 8, hubC(0x1b1b1b), hubC(0x707070));
  ctx.col(x - (Math.abs(si) * 8 + Math.abs(co) * 1.3), z - (Math.abs(co) * 8 + Math.abs(si) * 1.3), x + (Math.abs(si) * 8 + Math.abs(co) * 1.3), z + (Math.abs(co) * 8 + Math.abs(si) * 1.3), HUB_Y, HUB_Y + 4, 'bld');
}
function hubFence(ctx, xa, za, xb, zb) {
  if (!ctx.full) return;
  const L = Math.hypot(xb - xa, zb - za), n = Math.max(1, Math.round(L / 3)), ry = Math.atan2(xb - xa, zb - za), Y = HUB_Y;
  const list = []; for (let k = 0; k <= n; k++) { const t = k / n; list.push([lerp(xa, xb, t), Y, lerp(za, zb, t), 1, 1, 1, 0, 0x8a8f94]); }
  ctx.inst.push({ geo: HubB.G.post, mat: HubB.M.metal, list, opts: { shadow: false, cy: Y + 1.3, r: L } });
  const g = new THREE.PlaneGeometry(L, 2.4); g.rotateY(ry + Math.PI / 2); g.translate((xa + xb) / 2, Y + 1.25, (za + zb) / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / 0.6, uv.getY(i) * 2.4 / 0.6);
  ctx.add(HubB.M.chain, g);
  for (const h of [2.55, 2.75]) hubBeam(ctx.WM, xa, Y + h, za, xb, Y + h, zb, 0.03, 0.03, hubC(0x7a7f84));
  // collision (mur fin)
  const mnx = Math.min(xa, xb) - 0.15, mxx = Math.max(xa, xb) + 0.15, mnz = Math.min(za, zb) - 0.15, mxz = Math.max(za, zb) + 0.15;
  ctx.col(mnx, mnz, mxx, mxz, Y, Y + 2.6, 'wall');
}
/* aérogare : socle, façades vitrées à montants, toiture ondulée débordante (sous-face bois), poteaux, enseignes, entrée */
function hubTerminal(ctx) {
  const T = AIRP.term, Y = HUB_Y, M = ctx.M, W = ctx.W, x0 = T.x0, x1 = T.x1, z0 = T.z0, z1 = T.z1;
  const H1 = 16;   // hauteur des façades
  W.box(x0 - 0.5, Y, z0 - 0.5, x1 + 0.5, Y + 0.6, z1 + 0.5, hubC(0x9a968e));
  // vitrages
  ctx.add(M.glass, bx(x1 - x0, H1 - 0.6, 0.25, (x0 + x1) / 2, Y + 0.6 + (H1 - 0.6) / 2, z0));
  ctx.add(M.glass, bx(x1 - x0, H1 - 0.6, 0.25, (x0 + x1) / 2, Y + 0.6 + (H1 - 0.6) / 2, z1));
  ctx.add(M.glass, bx(0.25, H1 - 0.6, z1 - z0, x0, Y + 0.6 + (H1 - 0.6) / 2, (z0 + z1) / 2));
  ctx.add(M.glass, bx(0.25, H1 - 0.6, z1 - z0, x1, Y + 0.6 + (H1 - 0.6) / 2, (z0 + z1) / 2));
  // montants et traverses (aluminium)
  const mul = [];
  for (let x = x0; x <= x1 + 0.01; x += 3) for (const z of [z0, z1]) mul.push(bx(0.16, H1 - 0.6, 0.42, x, Y + 0.6 + (H1 - 0.6) / 2, z));
  for (let z = z0; z <= z1 + 0.01; z += 3) for (const x of [x0, x1]) mul.push(bx(0.42, H1 - 0.6, 0.16, x, Y + 0.6 + (H1 - 0.6) / 2, z));
  for (const h of [3.6, 8.2, 12.2, H1]) { for (const z of [z0, z1]) mul.push(bx(x1 - x0, 0.22, 0.44, (x0 + x1) / 2, Y + h, z)); for (const x of [x0, x1]) mul.push(bx(0.44, 0.22, z1 - z0, x, Y + h, (z0 + z1) / 2)); }
  // dalle de l'étage des départs (visible à travers le vitrage)
  mul.push(bx(x1 - x0 - 1, 0.5, 0.5, (x0 + x1) / 2, Y + 8.0, z0 + 0.4)); mul.push(bx(x1 - x0 - 1, 0.5, 0.5, (x0 + x1) / 2, Y + 8.0, z1 - 0.4));
  ctx.add(M.alu, mergeGeos(mul));
  // toiture ondulée : du débord côté piste (z0 - 7) à l'auvent côté ville (z1 + 16)
  const za = z0 - 7, zb = z1 + 16, N = 22, top = [], soff = [];
  const yR = (t) => Y + H1 + 1.2 + Math.sin(t * Math.PI) * 7.5 - t * 1.8;
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N, za0 = lerp(za, zb, t0), zb0 = lerp(za, zb, t1), y0 = yR(t0), y1 = yR(t1);
    // dessus (bac acier)
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([x0 - 6, y0, za0, x1 + 6, y1, zb0, x1 + 6, y0, za0, x0 - 6, y0, za0, x0 - 6, y1, zb0, x1 + 6, y1, zb0], 3)); g.computeVertexNormals(); top.push(g);
    // sous-face (lames de bois chaud)
    W._q([x0 - 6, y0 - 1.0, za0], [x1 + 6, y0 - 1.0, za0], [x1 + 6, y1 - 1.0, zb0], [x0 - 6, y1 - 1.0, zb0], hubC(0xb88a58, 0.95));
  }
  ctx.add(M.roofM, mergeGeos(top));
  // rives (bandeaux) avant / arrière et pignons
  W.box(x0 - 6, yR(0) - 1.05, za - 0.3, x1 + 6, yR(0) + 0.05, za, hubC(0xd9dcde));
  W.box(x0 - 6, yR(1) - 1.05, zb, x1 + 6, yR(1) + 0.05, zb + 0.3, hubC(0xd9dcde));
  for (const xe of [x0 - 6, x1 + 6]) for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N; const a = [xe, yR(t0) - 1.05, lerp(za, zb, t0)], b2 = [xe, yR(t1) - 1.05, lerp(za, zb, t1)], c = [xe, yR(t1) + 0.05, lerp(za, zb, t1)], d = [xe, yR(t0) + 0.05, lerp(za, zb, t0)]; W._q(xe < x0 ? b2 : a, xe < x0 ? a : b2, xe < x0 ? d : c, xe < x0 ? c : d, hubC(0xd9dcde)); }
  // poteaux arborescents de l'auvent (côté ville) et du débord (côté piste)
  const cols = [];
  for (let x = x0 + 12; x < x1; x += 24) { cols.push(cyl(0.45, 0.6, yR(0.93) - Y - 1.0, 12, x, Y + (yR(0.93) - Y - 1.0) / 2, z1 + 11)); for (const sd of [-1, 1]) cols.push(cyl(0.18, 0.22, 5, 8, x + sd * 1.6, yR(0.93) - 3.4, z1 + 11, 0, 0, sd * 0.45)); ctx.col(x - 0.7, z1 + 10.3, x + 0.7, z1 + 11.7, Y, Y + 18, 'pole'); }
  ctx.add(M.alu, mergeGeos(cols));
  // enseignes : nom de l'aéroport sur la rive côté ville, départs / arrivées au-dessus des entrées
  const S = new SignWriter();
  S.face((x0 + x1) / 2, yR(1) - 0.5 + 2.2, zb + 0.35, 92, 5.6, 0, [0, 0.375 + 0.002, 1, 0.5 - 0.002]);
  S.face(2700, Y + 6.4, z1 + 0.3, 16, 2.0, 0, [0, 0.25 + 0.002, 0.5, 0.375 - 0.002]);
  S.face(2800, Y + 6.4, z1 + 0.3, 16, 2.0, 0, [0.5, 0.25 + 0.002, 1, 0.375 - 0.002]);
  ctx.add(M.signs, S.build());
  W.box((x0 + x1) / 2 - 47, yR(1) + 0.05, zb + 0.1, (x0 + x1) / 2 + 47, yR(1) + 4.4, zb + 0.3, hubC(0x16314f));
  // collisions et entrée (porte vers l'intérieur de l'aérogare)
  ctx.col(x0, z0, x1, z1, Y - 1, Y + 24, 'bld', { hubTerminal: true });
  if (ctx.full) {
    const b = HubB.termB || (HubB.termB = { id: 'hubTerminal', x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h: 24, acc: { kind: 'terminal', face: 2, x: 2750, z: z1, seed: 3939 } });
    ctx.CB.addDoor(ctx.ch, b, Y); ctx.CB.flushDoors(ctx.ch);
  }
}
/* passerelle télescopique : liaison fixe, rotonde sur pilier, tunnel (deux éléments), cabine au droit de la porte avant gauche */
function hubJetBridge(ctx, g) {
  const T = PLANE_TYPES[g.wide ? 'wide' : 'jet'], Y = HUB_Y, W = ctx.W, z0 = AIRP.term.z0;
  const nz = z0 - AIRP.noseGap, cz = nz - T.L / 2, R = T.D / 2;
  const doorZ = cz + T.L / 2 - T.nose - 1.2, doorX = g.x + R + 1.4, doorY = Y + T.gearH + R - 0.55;
  const rx = g.x + (g.wide ? 18 : 14), rzz = z0 - 9, ry = Y + 4.6;
  const grey = hubC(0xd3d6d9), dark = hubC(0x3a3d42), glassC = hubC(0x2b3c48);
  // liaison fixe depuis la façade
  hubBeam(W, rx, ry, z0, rx, ry, rzz + 2.2, 3.2, 3.2, grey);
  // rotonde sur pilier
  hubCylY(W, rx, Y, rzz, 0.55, ry - Y - 1.4, 10, dark);
  hubCylY(W, rx, ry - 1.6, rzz, 2.4, 3.4, 16, grey, hubC(0xb0b4b8));
  // tunnel télescopique (deux tronçons emboîtés) jusqu'à la cabine
  const ex = doorX + 1.6, ez = doorZ;
  const mx = lerp(rx, ex, 0.52), mz = lerp(rzz, ez, 0.52), my = lerp(ry, doorY + 1.2, 0.52);
  hubBeam(W, rx, ry, rzz, mx, my, mz, 2.9, 3.0, grey);
  hubBeam(W, mx, my, mz, ex, doorY + 1.2, ez, 2.6, 2.75, hubC(0xc8cbce));
  for (const [a, b2] of [[[rx, ry, rzz], [mx, my, mz]], [[mx, my, mz], [ex, doorY + 1.2, ez]]]) for (const sd of [-1, 1]) {   // bandeaux vitrés latéraux
    const dx = b2[0] - a[0], dz = b2[2] - a[2], L = Math.hypot(dx, dz), nx = dz / L, nzz = -dx / L;
    hubBeam(W, a[0] + nx * sd * 1.5, a[1] + 0.4, a[2] + nzz * sd * 1.5, b2[0] + nx * sd * 1.42, b2[1] + 0.4, b2[2] + nzz * sd * 1.42, 0.05, 0.9, glassC);
  }
  // cabine et soufflet, train roulant (pilier télescopique + bogie)
  W.obox(ex, doorY, ez, 3.4, 2.7, 3.4, 0, grey); W.obox(ex - 1.75, doorY + 0.1, ez, 0.4, 2.5, 2.8, 0, hubC(0x2a2a2c));
  const lx = lerp(rx, ex, 0.78), lz = lerp(rzz, ez, 0.78), ly = lerp(ry, doorY + 1.2, 0.78);
  W.obox(lx, Y + 0.4, lz, 0.5, ly - Y - 1.8, 0.5, 0, dark); W.obox(lx, Y, lz, 3.2, 0.9, 1.4, 0, hubC(0xf2c230));
  W.cylX(lx - 1.2, Y + 0.45, lz, 0.45, 0.4, Math.PI / 2, 8, hubC(0x1b1b1b)); W.cylX(lx + 1.2, Y + 0.45, lz, 0.45, 0.4, Math.PI / 2, 8, hubC(0x1b1b1b));
  ctx.col(lx - 1.6, lz - 0.7, lx + 1.6, lz + 0.7, Y, Y + 2, 'pole'); ctx.col(rx - 2.4, rzz - 2.4, rx + 2.4, rzz + 2.4, Y, ry + 2, 'pole');
  // panneau de guidage au poste (au-dessus du nez)
  W.obox(g.x, Y + 6.5, z0 - 0.4, 2.4, 1.6, 0.4, 0, hubC(0x111111)); ctx.add(ctx.M.litY, bx(2.0, 0.25, 0.05, g.x, Y + 7.2, z0 - 0.62));
}
/* tour de contrôle : socle, fût en béton, col évasé, vigie vitrée inclinée, toit, antennes, feu d'obstacle */
function hubTower(ctx) {
  const { x, z } = AIRP.tower, Y = HUB_Y, M = ctx.M, W = ctx.W;
  W.box(x - 16, Y, z - 10, x + 16, Y + 9, z + 10, hubC(0xd6d2ca));
  for (let k = 0; k < 2; k++) ctx.add(M.glass, bx(31.8, 2.2, 0.3, x, Y + 2.2 + k * 4, z - 10.05));
  ctx.add(M.concW, cyl(4.2, 4.8, 48, 20, x, Y + 9 + 24, z + 2));
  for (let y = 16; y < 56; y += 6) ctx.add(M.glass, bx(0.6, 1.4, 0.2, x, Y + y, z + 2 - 4.5));
  ctx.add(M.concW, cyl(8.2, 4.2, 5, 24, x, Y + 57 + 2.5 - 2.5, z + 2));
  W.box(x - 8.6, Y + 57.1, z + 2 - 8.6, x + 8.6, Y + 57.6, z + 2 + 8.6, hubC(0x4a4d52));
  ctx.add(M.glass, cyl(8.6, 7.8, 5.2, 10, x, Y + 57.6 + 2.6, z + 2));
  const mull = []; for (let k = 0; k < 10; k++) { const a = (k + 0.5) / 10 * Math.PI * 2; mull.push(bx(0.18, 5.3, 0.18, x + Math.sin(a) * 8.25, Y + 60.2, z + 2 + Math.cos(a) * 8.25, -0.08, a, 0)); }
  ctx.add(M.alu, mergeGeos(mull));
  ctx.add(M.alu, cyl(9.4, 9.0, 0.9, 20, x, Y + 63.2, z + 2));
  hubCylY(ctx.WM, x, Y + 63.6, z + 2, 0.18, 9, 6, hubC(0xd8d8d8)); hubCylY(ctx.WM, x + 3, Y + 63.6, z + 2, 0.5, 2.0, 8, hubC(0xf0f0f0));
  ctx.add(M.litO, cyl(0.35, 0.35, 0.5, 8, x, Y + 72.8, z + 2));
  ctx.col(x - 16, z - 10, x + 16, z + 10, Y - 1, Y + 9, 'bld'); ctx.col(x - 4.6, z - 2.6, x + 4.6, z + 6.6, Y, Y + 64, 'bld');
}
/* hangar : bardage acier, toit à deux pans, grande porte coulissante entrouverte, intérieur sombre */
function hubHangar(ctx, cx, cz, w, d, h, open, big) {
  const Y = HUB_Y, M = ctx.M, W = ctx.W, x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;   // porte côté sud (z0)
  ctx.add(M.steelW, bx(w, h, 0.4, cx, Y + h / 2, z1));
  ctx.add(M.steelW, bx(0.4, h, d, x0, Y + h / 2, cz)); ctx.add(M.steelW, bx(0.4, h, d, x1, Y + h / 2, cz));
  // toit à deux pans (faible pente)
  const rh = big ? 5 : 3.2;
  W.frameBox([cx, Y + h + rh / 2, cz - d / 4], [1, 0, 0], [0, Math.cos(Math.atan2(rh, d / 2)), -Math.sin(Math.atan2(rh, d / 2))], [0, Math.sin(Math.atan2(rh, d / 2)), Math.cos(Math.atan2(rh, d / 2))], w / 2 + 0.5, 0.15, Math.hypot(d / 2, rh) / 2, hubC(0x8f969c));
  W.frameBox([cx, Y + h + rh / 2, cz + d / 4], [1, 0, 0], [0, Math.cos(Math.atan2(rh, d / 2)), Math.sin(Math.atan2(rh, d / 2))], [0, -Math.sin(Math.atan2(rh, d / 2)), Math.cos(Math.atan2(rh, d / 2))], w / 2 + 0.5, 0.15, Math.hypot(d / 2, rh) / 2, hubC(0x8f969c));
  for (const xe of [x0, x1]) { W._t([xe, Y + h, z0], [xe, Y + h, z1], [xe, Y + h + rh, cz], hubC(0xc9ccce)); W._t([xe, Y + h, z1], [xe, Y + h, z0], [xe, Y + h + rh, cz], hubC(0xc9ccce)); }
  // fronton au-dessus de la porte, porte à vantaux coulissants
  const dh = h - (big ? 4 : 2.2);
  W.box(x0, Y + dh, z0 - 0.2, x1, Y + h, z0 + 0.2, hubC(0xc3c7ca));
  W.box(x0 + 0.5, Y, z0 + 0.6, x1 - 0.5, Y + dh, z0 + 0.8, hubC(0x1a1c1f));   // pénombre intérieure
  const panels = big ? 8 : 4, pw = (w - 1) / panels, shut = Math.floor(panels * (1 - open));
  for (let k = 0; k < panels; k++) { const side = k < panels / 2 ? -1 : 1, idx = side < 0 ? k : panels - 1 - k; if (idx >= shut / 2 + (side > 0 ? 0 : 0.5)) continue; const px = side < 0 ? x0 + 0.5 + pw * (k + 0.5) : x1 - 0.5 - pw * (panels - k - 0.5); W.box(px - pw / 2 + 0.05, Y, z0 - 0.55 - (k % 2) * 0.35, px + pw / 2 - 0.05, Y + dh, z0 - 0.25 - (k % 2) * 0.35, hubC(0xb3b8bd)); }
  // panneaux repliés empilés aux extrémités
  for (const sd of [-1, 1]) W.box(cx + sd * (w / 2 - 2) - 1.4, Y, z0 - 1.6, cx + sd * (w / 2 - 2) + 1.4, Y + dh, z0 - 0.3, hubC(0xa7acb1));
  for (const xe of [x0, x1]) ctx.col(xe - 0.4, z0, xe + 0.4, z1, Y, Y + h, 'bld');
  ctx.col(x0, z1 - 0.4, x1, z1 + 0.4, Y, Y + h, 'bld'); ctx.col(x0, z0 - 0.4, x1, z0 + 0.4, Y + dh, Y + h, 'bld');
  if (big) { const P = PlaneLib.make('jet', 1); P.group.position.set(cx - 4, Y, cz + 4); P.group.rotation.y = Math.PI; P.engines = 0; ctx.ch.group.add(P.group); }
  // éclairage intérieur (bande) et néons
  ctx.add(ctx.M.flood, bx(w - 4, 0.15, 0.6, cx, Y + h - 1.2, cz));
}
function hubFireStation(ctx, x, z) {
  const Y = HUB_Y, W = ctx.W, M = ctx.M;
  ctx.add(M.concW, bx(52, 9, 22, x, Y + 4.5, z + 4)); W.box(x - 26.5, Y + 9, z - 7.5, x + 26.5, Y + 9.6, z + 15.5, hubC(0x6a6e72));
  for (let k = 0; k < 4; k++) { const dx = x - 19.5 + k * 13; W.box(dx - 5, Y, z - 7.2, dx + 5, Y + 6.5, z - 6.9, k === 1 ? hubC(0x1c1d20) : hubC(0xc3262a)); for (let s = 1; s < 10; s++) W.box(dx - 5, Y + s * 0.65, z - 7.3, dx + 5, Y + s * 0.65 + 0.05, z - 7.2, hubC(0x8e1a1d)); }
  // un engin sorti devant la porte ouverte
  const ex = x - 6.5, ez = z - 18; GSE.wheels(W, ex, ez, 0, 11, 2.9, 0.65); hbox(W, ex, Y + 0.9, ez, 2.9, 2.6, 11, 0, 0xd9251d); hbox(W, ex, Y + 3.5, ez + 3.8, 2.6, 0.9, 2.6, 0, 0xd9251d); hbox(W, ex, Y + 2.5, ez + 5.55, 2.5, 1.1, 0.08, 0, 0x1a2a36); hbox(W, ex, Y + 3.5, ez - 1, 0.5, 0.5, 3, 0, 0xc0c0c0);
  ctx.add(M.litB, bx(1.6, 0.2, 0.25, ex, Y + 4.05, ez + 4.6));
  hbox(W, x + 24, Y, z + 4, 4, 18, 4, 0, 0xd6d2ca); ctx.col(x - 26, z - 7, x + 26, z + 15, Y, Y + 10, 'bld'); ctx.col(ex - 1.5, ez - 5.5, ex + 1.5, ez + 5.5, Y, Y + 4, 'bld');
}
function hubFuelFarm(ctx) {
  const F = AIRP.fuel, Y = HUB_Y, W = ctx.W, M = ctx.M;
  W.ring(F.x0 + 10, F.z0 + 10, F.x1 - 10, F.z1 - 10, Y, Y + 1.4, 0, 0.6, hubC(0xa8a49c));
  const pipes = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    const x = F.x0 + 60 + c * 90, z = F.z0 + 80 + r * 120, rad = 18;
    ctx.add(M.tank, cyl(rad, rad, 15, 32, x, Y + 7.5, z));
    hubCylY(W, x, Y + 15, z, rad + 0.2, 1.8, 32, hubC(0xd9d9d4), hubC(0xc9c9c3), rad * 0.35);   // toit conique bas
    for (let k = 0; k < 18; k++) { const a = k / 18 * 1.3, y = Y + k * 0.85; ctx.WM.obox(x + Math.sin(a) * (rad + 0.6), y, z + Math.cos(a) * (rad + 0.6), 0.9, 0.12, 0.35, a, hubC(0x707478)); }
    hbox(ctx.WM, x, Y + 16.6, z, 2, 1.1, 2, 0, 0xc8c8c4);
    pipes.push([x, z]);
    ctx.col(x - rad, z - rad, x + rad, z + rad, Y, Y + 17, 'bld');
  }
  for (const [x, z] of pipes) { hubBeam(ctx.WM, x, Y + 1.2, z + 18, x, Y + 1.2, F.z1 - 30, 0.5, 0.5, hubC(0xc8b03a)); }
  hubBeam(ctx.WM, F.x0 + 40, Y + 1.2, F.z1 - 30, F.x1 - 40, Y + 1.2, F.z1 - 30, 0.6, 0.6, hubC(0xc8b03a));
  // poste de chargement des camions-citernes
  W.box(F.x1 - 70, Y + 6, F.z1 - 24, F.x1 - 20, Y + 6.6, F.z1 - 8, hubC(0xe6e6e2)); for (const px of [F.x1 - 68, F.x1 - 22]) for (const pz of [F.z1 - 22, F.z1 - 10]) hbox(W, px, Y, pz, 0.5, 6, 0.5, 0, 0x8a8f94);
  GSE.fuel(W, F.x1 - 52, F.z1 - 16, Math.PI / 2); GSE.fuel(W, F.x1 - 36, F.z1 - 16, Math.PI / 2);
}
function hubRadar(ctx, x, z) {
  const Y = HUB_Y, W = ctx.WM;
  for (const [sx, sz] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) hubBeam(W, x + sx * 1.6, Y, z + sz * 1.6, x + sx * 0.7, Y + 18, z + sz * 0.7, 0.25, 0.25, hubC(0xc9ccce));
  for (let y = 4; y < 18; y += 4.5) { const s = lerp(1.6, 0.7, y / 18) * 2; W.box(x - s, Y + y, z - s, x + s, Y + y + 0.2, z + s, hubC(0xb5b9bc)); }
  W.box(x - 1.8, Y + 18, z - 1.8, x + 1.8, Y + 19.2, z + 1.8, hubC(0xe4e4e0));
  if (!ctx.full) return;
  const ant = new THREE.Mesh(mergeGeos([bx(9, 2.6, 0.4, 0, 1.6, 0.6, -0.25, 0, 0), bx(0.6, 0.8, 1.2, 0, 0.4, 0)]), ctx.M.alu); ant.position.set(x, Y + 19.2, z); ant.castShadow = true; ant.userData.spin = true; ant.userData.hubSpin = 1.2;
  ctx.ch.group.add(ant); (ctx.ch.hubSpin || (ctx.ch.hubSpin = [])).push(ant);
  ctx.col(x - 3, z - 3, x + 3, z + 3, Y, Y + 20, 'pole');
}
function hubWindsock(ctx, x, z) {
  const Y = HUB_Y, W = ctx.W;
  hubCylY(ctx.WM, x, Y, z, 0.08, 7, 6, hubC(0xd8d8d8));
  for (let k = 0; k < 5; k++) W.cylX(x - 0.5 - k * 0.72, Y + 6.8 - k * 0.08, z, 0.48 - k * 0.07, 0.72, 0, 10, hubC(k % 2 ? 0xf2f2ee : 0xff5a12));
  ctx.add(ctx.M.litO, cyl(0.12, 0.12, 0.2, 6, x, Y + 7.15, z));
  ctx.col(x - 0.2, z - 0.2, x + 0.2, z + 0.2, Y, Y + 7, 'pole');
}
