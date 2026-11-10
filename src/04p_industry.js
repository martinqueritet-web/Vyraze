/* =====================================================================
   Module 04p (v39) : zone industrielle (au nord du port) — plan et ouvrages (créations originales)
   Raffinerie (réservoirs à toit flottant, colonnes de distillation, sphères de gaz, racks de tuyauteries,
   torchère), plateforme logistique (entrepôts à quais, semi-remorques), cimenterie (tour de préchauffage,
   four rotatif incliné, silos, galeries de convoyeurs, dômes de stockage, cheminée), centrale électrique
   (salle des turbines, chaudières, cheminées, poste de transformation), usine à toits en sheds,
   relais routier ; éclairage public le long des routes, clôtures, arbres.
   ===================================================================== */
HubB.plans.push(function industry(A) {
  const M = this.M, Y = HUB_Y;
  // éclairage public le long des routes de la zone (boulevard z = -6 720, rue z = -5 760, rues nord-sud)
  const lamps = (xa, za, xb, zb, off) => { const L = Math.hypot(xb - xa, zb - za), n = Math.floor(L / 36), ux = (xb - xa) / L, uz = (zb - za) / L; for (let k = 0; k <= n; k++) for (const sd of [-1, 1]) { const x = xa + ux * k * 36 - uz * sd * off, z = za + uz * k * 36 + ux * sd * off; if (Math.abs(x - 2880) < 20 && z > -6700) continue; if (Scenic.edgeDist(x, z) < 3) continue; A.obj(x, z, (ctx) => hubLamp(ctx, x, z, Math.atan2(uz * sd, -ux * sd) * 0 + (Math.abs(ux) > 0.5 ? (sd > 0 ? Math.PI : 0) : (sd > 0 ? Math.PI / 2 : -Math.PI / 2)))); } };
  lamps(-3800, -6720, 3460, -6720, 13.5); lamps(-3800, -5760, 2860, -5760, 6.5);
  for (const x of [-1920, 0]) lamps(x, -6700, x, -4820, 6.5);
  lamps(2880, -6700, 2880, -4820, 13.5);
  /* ---------------- raffinerie (îlot sud-ouest) ---------------- */
  A.surf(-3820, -6700, -1940, -5780, M.park, Y + 0.025);
  const tanks = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) tanks.push([-3700 + c * 115, -6620 + r * 120, 22 + ((r * 4 + c) % 3) * 8]);
  for (const [x, z, rad] of tanks) A.obj(x, z, (ctx) => hubTank(ctx, x, z, rad, 16), true);
  A.obj(-2600, -6300, (ctx) => hubProcess(ctx, -2650, -6420), true);
  for (let k = 0; k < 3; k++) A.obj(-2150 + k * 26, -6620, (ctx) => hubSphere(ctx, -2150 + k * 26, -6620, 10), true);
  A.obj(-2010, -5870, (ctx) => hubFlare(ctx, -2010, -5870), true);
  A.bld({ x: -2300, z: -5830, w: 70, d: 24, h: 12, style: 0, col: 0x87929a, id: 'rafAdmin' });
  A.obj(-2880, -5800, (ctx) => { for (let k = 0; k < 12; k++) hubTruck(ctx, -3000 + k * 20, -5800, 0, rng(k * 31 + 9)); }, true);
  const fenceRect = (x0, z0, x1, z1) => { for (const [a, b2, c, d] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x0, z1, x1, z1], [x0, z0, x0, z1]]) { const L = Math.hypot(c - a, d - b2), n = Math.ceil(L / 60); for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, p0 = [lerp(a, c, t0), lerp(b2, d, t0)], p1 = [lerp(a, c, t1), lerp(b2, d, t1)]; if (Math.abs(p0[1] - p1[1]) < 1 && Math.abs(p0[1] - z1) < 1 && ((p0[0] + p1[0]) / 2 > -2900 && (p0[0] + p1[0]) / 2 < -2780)) continue; A.obj((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (ctx) => hubFence(ctx, p0[0], p0[1], p1[0], p1[1])); } } };
  fenceRect(-3830, -6705, -1935, -5775);
  /* ---------------- plateforme logistique (îlot sud-est) ---------------- */
  A.surf(-1900, -6700, -20, -5780, M.park, Y + 0.025);
  A.bld({ x: -1440, z: -6420, w: 340, d: 130, h: 14, style: 4, col: 0xd8d8d2, mat: 'bac_acier', dock: true, front: 2, id: 'logi1' });
  A.bld({ x: -560, z: -6420, w: 300, d: 130, h: 15, style: 4, col: 0xc9ccce, mat: 'bac_acier', dock: true, front: 2, id: 'logi2' });
  A.bld({ x: -980, z: -6000, w: 260, d: 90, h: 12, style: 4, col: 0xb8bcc0, mat: 'beton', dock: true, front: 3, id: 'logi3' });
  for (let k = 0; k < 22; k++) { const x = -1580 + k * 30, z = -6300; A.obj(x, z, (ctx) => { const Rr = rng(k * 7 + 1); if (Rr() < 0.75) hubTruck(ctx, x, z + 2, 0, Rr); }); }
  for (let k = 0; k < 14; k++) { const x = -1880 + k * 17, z = -6110; A.obj(x, z, (ctx) => hubTrailer(ctx, x, z, Math.PI, rng(k + 333))); }
  A.obj(-200, -5900, (ctx) => { const Rr = rng(808); for (let r = 0; r < 3; r++) for (let k = 0; k < 20; k++) if (Rr() < 0.7) hubPark(ctx, pickCarType(Rr, 'indus'), -330 + k * 2.6 * 2.4, -5950 + r * 16, r % 2 ? 0 : Math.PI, undefined, Rr); }, true);
  /* ---------------- cimenterie (îlot nord-ouest) ---------------- */
  A.surf(-3820, -5740, -1940, -4880, M.park, Y + 0.025);
  A.obj(-2900, -5300, (ctx) => hubCement(ctx, -2900, -5300), true);
  /* ---------------- centrale électrique et usine (îlot nord-est) ---------------- */
  A.surf(-1900, -5740, -20, -4880, M.park, Y + 0.025);
  A.obj(-1500, -5450, (ctx) => hubPower(ctx, -1500, -5450), true);
  A.obj(-560, -5300, (ctx) => hubSheds(ctx, -720, -5440, 9, 14, 30), true);
  A.bld({ x: -560, z: -5110, w: 120, d: 28, h: 16, style: 1, col: 0xc9c2b4, mat: 'brique_cl', id: 'factOff' });
  A.obj(-260, -5560, (ctx) => hubChimney(ctx, -260, -5560, 2.4, 70, 0xb33b2e), true);
  /* ---------------- relais routier et petites unités (bande x 0..600) ---------------- */
  A.surf(40, -6690, 560, -6400, M.park, Y + 0.025);
  A.obj(300, -6600, (ctx) => { hubCanopy(ctx, 300, -6600, 60, 26); const Rr = rng(4242); for (let k = 0; k < 10; k++) hubTruck(ctx, 90 + k * 22, -6450, 0, Rr); }, true);
  A.bld({ x: 450, z: -6640, w: 40, d: 20, h: 6, style: 4, col: 0xf1f1ee, mat: 'crepi', id: 'truckStop' });
  for (let k = 0; k < 6; k++) A.bld({ x: 140 + (k % 2) * 260, z: -6250 + Math.floor(k / 2) * 330, w: 160 + (k % 3) * 30, d: 70, h: 10 + (k % 2) * 3, style: 4, col: [0xc9ccce, 0xd8d8d2, 0x9fa6ad, 0xb8bcc0][k % 4], mat: ['bac_acier', 'beton', 'bardage'][k % 3], dock: true, front: k % 2 ? 2 : 3, id: 'unit' + k });
  for (let k = 0; k < 6; k++) A.obj(140 + (k % 2) * 260, -6250 + Math.floor(k / 2) * 330 + (k % 2 ? 50 : -50), (ctx) => { const Rr = rng(k * 99 + 3); for (let q = 0; q < 5; q++) if (Rr() < 0.7) hubPark(ctx, pickCarType(Rr, 'indus'), 80 + (k % 2) * 260 + q * 22, -6250 + Math.floor(k / 2) * 330 + (k % 2 ? 50 : -50), k % 2 ? 0 : Math.PI, undefined, Rr); });
  // arbres d'alignement et haies vives aux limites des îlots
  for (let x = -3800; x < 560; x += 28) for (const z of [-6745, -5740, -5785]) A.obj(x, z, (ctx) => { if (World.roadAt(x, z) || Math.abs(x + 1920) < 14 || Math.abs(x) < 14) return; ctx.trees.push({ x, z, y: Y - 0.1, s: 0.75 + ((Math.abs(x) * 7) % 5) / 12, kind: 'dec', use: 'nature', over: 0.4 }); });
});

/* ---------- ouvrages industriels ---------- */
function hubLamp(ctx, x, z, ry) {
  if (!ctx.full) return;
  const G = ctx.G; ctx.inst.push({ geo: G.lampPole, mat: ctx.M.metal, list: [[x, HUB_Y, z, 1, 1, 1, 0, 0x6a6e72]], opts: { shadow: true } });
  ctx.inst.push({ geo: mergeGeos([G.lampArm, G.lampHead]), mat: ctx.M.flood, list: [[x, HUB_Y, z, 1, 1, 1, ry, 0xffffff]], opts: { shadow: false } });
  ctx.col(x - 0.15, z - 0.15, x + 0.15, z + 0.15, HUB_Y, HUB_Y + 10, 'pole');
}
function hubTrailer(ctx, x, z, ry, Rr) {
  const W = ctx.W, co = Math.cos(ry), si = Math.sin(ry);
  hbox(W, x, HUB_Y + 1.25, z, 2.55, 2.75, 13.4, ry, Rr() < 0.5 ? 0xe6e6e2 : CONT_COLS[Math.floor(Rr() * CONT_COLS.length)]);
  for (const s of [-4.2, -5.5]) for (const sd of [-1, 1]) W.cylX(x + si * s + co * sd * 1.05, HUB_Y + 0.5, z + co * s - si * sd * 1.05, 0.5, 0.35, ry, 8, hubC(0x1b1b1b));
  hbox(W, x + si * 4.5, HUB_Y, z + co * 4.5, 0.2, 1.2, 0.2, ry, 0x2a2c30);
  ctx.col(x - (Math.abs(si) * 6.8 + Math.abs(co) * 1.3), z - (Math.abs(co) * 6.8 + Math.abs(si) * 1.3), x + (Math.abs(si) * 6.8 + Math.abs(co) * 1.3), z + (Math.abs(co) * 6.8 + Math.abs(si) * 1.3), HUB_Y, HUB_Y + 4, 'bld');
}
/* réservoir à toit flottant : robe peinte, anneaux de raidissage, escalier hélicoïdal, cuvette de rétention */
function hubTank(ctx, x, z, rad, h) {
  const Y = HUB_Y, W = ctx.W, WM = ctx.WM;
  ctx.add(ctx.M.tank, cyl(rad, rad, h, 36, x, Y + h / 2, z));
  for (const y of [h * 0.5, h - 0.3]) hubCylY(WM, x, Y + y, z, rad + 0.25, 0.3, 36, hubC(0xc9c9c4), null);
  hubCylY(W, x, Y + h - 1.6, z, rad - 0.3, 0.2, 36, hubC(0x6a6e72), hubC(0x6a6e72));   // toit flottant (en contrebas du bord)
  for (let k = 0; k < Math.floor(h / 0.8); k++) { const a = k / Math.floor(h / 0.8) * 1.6 + x * 0.01, y = Y + k * 0.8; WM.obox(x + Math.sin(a) * (rad + 0.7), y, z + Math.cos(a) * (rad + 0.7), 1.0, 0.1, 0.35, a, hubC(0x6a6e72)); }
  W.ring(x - rad - 14, z - rad - 14, x + rad + 14, z + rad + 14, Y, Y + 1.6, 0, 0.5, hubC(0xa8a49c));
  ctx.col(x - rad, z - rad, x + rad, z + rad, Y, Y + h, 'bld');
}
function hubSphere(ctx, x, z, r) {
  const Y = HUB_Y;
  ctx.add(ctx.M.tank, sph(r, 24, 16, x, Y + r + 4, z));
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; hbox(ctx.WM, x + Math.sin(a) * r * 0.75, Y, z + Math.cos(a) * r * 0.75, 0.6, r + 4, 0.6, 0, 0xc8c8c4); }
  hubCylY(ctx.WM, x, Y + 2 * r + 4, z, 1.4, 0.6, 10, hubC(0x6a6e72));
  ctx.col(x - r, z - r, x + r, z + r, Y, Y + 2 * r + 4, 'bld');
}
/* unité de traitement : colonnes de distillation à plateformes, fours à cheminées, racks de tuyauteries */
function hubProcess(ctx, x0, z0) {
  const Y = HUB_Y, W = ctx.W, WM = ctx.WM, R = rng(4141);
  const col = (x, z, r, h) => { ctx.add(ctx.M.tank, cyl(r, r, h, 20, x, Y + h / 2, z)); hubCylY(WM, x, Y + h, z, r, 1.5, 20, hubC(0xc8c8c4), hubC(0xbebeb8), r * 0.4); for (let y = 8; y < h; y += 7) { hubCylY(WM, x, Y + y, z, r + 1.3, 0.2, 20, hubC(0xb5a03a), hubC(0x9a8a3a)); } WM.box(x + r - 0.2, Y, z - 0.4, x + r + 0.5, Y + h, z + 0.4, hubC(0x8a8f94)); ctx.col(x - r, z - r, x + r, z + r, Y, Y + h, 'bld'); };
  col(x0, z0, 4.5, 62); col(x0 + 24, z0 + 6, 3.2, 48); col(x0 + 46, z0 - 4, 3.8, 55); col(x0 + 70, z0 + 4, 2.6, 40); col(x0 + 150, z0 + 40, 4.2, 58); col(x0 + 176, z0 + 46, 3.0, 44);
  // fours (boîtes) et cheminées
  for (let k = 0; k < 3; k++) { const x = x0 + 220 + k * 34, z = z0 + 120; W.box(x - 12, Y, z - 8, x + 12, Y + 22, z + 8, hubC(0x9a8f86)); hubChimney(ctx, x, z, 1.8, 52, 0x8a8a86); ctx.col(x - 12, z - 8, x + 12, z + 8, Y, Y + 22, 'bld'); }
  // racks de tuyauteries : portiques tous les 8 m, nappes de tubes de couleurs
  const rack = (xa, za, xb, zb) => {
    const L = Math.hypot(xb - xa, zb - za), n = Math.floor(L / 8), ux = (xb - xa) / L, uz = (zb - za) / L;
    for (let k = 0; k <= n; k++) { const x = xa + ux * k * 8, z = za + uz * k * 8; for (const s of [-3, 3]) WM.box(x - uz * s - 0.25, Y, z + ux * s - 0.25, x - uz * s + 0.25, Y + 9, z + ux * s + 0.25, hubC(0x6a6e72)); hubBeam(WM, x - uz * 3.2, Y + 6, z + ux * 3.2, x + uz * 3.2, Y + 6, z - ux * 3.2, 0.35, 0.35, hubC(0x6a6e72)); hubBeam(WM, x - uz * 3.2, Y + 8.8, z + ux * 3.2, x + uz * 3.2, Y + 8.8, z - ux * 3.2, 0.35, 0.35, hubC(0x6a6e72)); }
    const cols2 = [0xc8c8c4, 0xb5a03a, 0x9a3a2a, 0x3a6a9a, 0xd8d8d4, 0x7a7f84];
    for (let p = 0; p < 6; p++) for (const lv of [6.5, 9.3]) { const o = -2.6 + p * 1.05; hubBeam(WM, xa - uz * o, Y + lv, za + ux * o, xb - uz * o, Y + lv, zb + ux * o, 0.42, 0.42, hubC(cols2[(p + (lv > 7 ? 2 : 0)) % 6])); }
  };
  rack(x0 - 60, z0 + 80, x0 + 330, z0 + 80); rack(x0 + 100, z0 - 30, x0 + 100, z0 + 260); rack(x0 + 300, z0 - 20, x0 + 300, z0 + 300);
  // bacs aéroréfrigérants (rangée de ventilateurs sur pilotis)
  W.box(x0 + 30, Y + 10, z0 + 180, x0 + 130, Y + 13, z0 + 200, hubC(0xb8bcc0)); for (let k = 0; k < 8; k++) hubCylY(WM, x0 + 36 + k * 12.5, Y + 13, z0 + 190, 4.5, 1.6, 14, hubC(0x8a8f94), hubC(0x2a2c30));
  for (let k = 0; k <= 5; k++) hbox(W, x0 + 30 + k * 20, Y, z0 + 190, 0.8, 10, 18, 0, 0x8a8f94);
  ctx.col(x0 + 30, z0 + 180, x0 + 130, z0 + 200, Y, Y + 14, 'bld');
}
/* torchère : fût haubané, flamme animée (deux couches additives) */
function hubFlare(ctx, x, z) {
  const Y = HUB_Y, H = 92;
  hubCylY(ctx.WM, x, Y, z, 1.4, H, 12, hubC(0xc8c8c4), null, 0.9); hubCylY(ctx.WM, x, Y + H, z, 1.2, 2.5, 12, hubC(0x3a3a3a));
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; hubBeam(ctx.WM, x, Y + H * 0.7, z, x + Math.sin(a) * 40, Y, z + Math.cos(a) * 40, 0.08, 0.08, hubC(0x666666)); }
  ctx.col(x - 1.5, z - 1.5, x + 1.5, z + 1.5, Y, Y + H, 'pole');
  if (!ctx.full && false) return;
  const fm = HubB._flameM || (HubB._flameM = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  const g = new THREE.Group(); g.position.set(x, Y + H + 2.5, z);
  const f1 = new THREE.Mesh(new THREE.ConeGeometry(2.4, 11, 10, 1, true), fm); f1.position.y = 5.5; g.add(f1);
  const f2 = new THREE.Mesh(new THREE.ConeGeometry(1.3, 7, 8, 1, true), HubB._flameM2 || (HubB._flameM2 = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }))); f2.position.y = 3.6; g.add(f2);
  g.userData.spin = true; g.userData.hubFlame = true; ctx.ch.group.add(g); (ctx.ch.hubSpin || (ctx.ch.hubSpin = [])).push(g);
}
function hubChimney(ctx, x, z, r, h, hex) {
  const Y = HUB_Y, W = ctx.W;
  hubCylY(W, x, Y, z, r * 1.25, h, 16, hubC(hex), null, r);
  if (hex === 0xb33b2e) for (let k = 0; k < 4; k++) hubCylY(W, x, Y + h - 6 - k * 14, z, lerp(r * 1.25, r, (h - 6 - k * 14) / h) + 0.02, 5, 16, hubC(0xf2f2ee), null, lerp(r * 1.25, r, (h - 1 - k * 14) / h) + 0.02);
  hubCylY(W, x, Y + h, z, r + 0.1, 0.6, 16, hubC(0x2a2a2a), hubC(0x111111));
  ctx.add(ctx.M.litO, cyl(0.3, 0.3, 0.4, 6, x, Y + h + 0.8, z));
  ctx.col(x - r * 1.25, z - r * 1.25, x + r * 1.25, z + r * 1.25, Y, Y + h, 'bld');
}
/* cimenterie */
function hubCement(ctx, cx, cz) {
  const Y = HUB_Y, W = ctx.W, WM = ctx.WM, M = ctx.M;
  // tour de préchauffage (ossature, cyclones)
  const tx = cx - 420, tz = cz - 120;
  ctx.add(M.concW, bx(22, 96, 22, tx, Y + 48, tz));
  for (let y = 12; y < 96; y += 12) WM.box(tx - 13, Y + y, tz - 13, tx + 13, Y + y + 0.4, tz + 13, hubC(0x8a8f94));
  for (let k = 0; k < 4; k++) { const y = Y + 22 + k * 18; hubCylY(WM, tx + 14, y, tz + 6, 3.4, 10, 14, hubC(0xb8b4ac), hubC(0x9a968e), 1.2); hubCylY(WM, tx + 14, y, tz - 6, 3.4, 10, 14, hubC(0xb8b4ac), hubC(0x9a968e), 1.2); }
  ctx.col(tx - 13, tz - 13, tx + 18, tz + 13, Y, Y + 96, 'bld');
  // four rotatif incliné sur ses appuis
  const kx0 = tx + 14, kx1 = tx + 110, ky0 = Y + 16, ky1 = Y + 8;
  { const L = kx1 - kx0, ang = Math.atan2(ky0 - ky1, L); W.frameBox([(kx0 + kx1) / 2, (ky0 + ky1) / 2, tz], [0, 0, -1], [Math.sin(ang), Math.cos(ang), 0], [Math.cos(ang), -Math.sin(ang), 0], 2.4, 2.4, L / 2, hubC(0x7a6a5a), true); }
  for (const t of [0.2, 0.5, 0.8]) { const x = lerp(kx0, kx1, t), y = lerp(ky0, ky1, t); W.box(x - 2, Y, tz - 3.5, x + 2, y - 2.2, tz + 3.5, hubC(0xa8a49c)); ctx.col(x - 2, tz - 3.5, x + 2, tz + 3.5, Y, y, 'bld'); }
  // silos à clinker et à ciment
  for (let k = 0; k < 3; k++) { const x = cx - 220 + k * 30, z = cz - 120; ctx.add(M.concW, cyl(11, 11, 48, 24, x, Y + 24, z)); hubCylY(W, x, Y + 48, z, 11.2, 2.5, 24, hubC(0xb8b4ac), hubC(0x9a968e), 3); ctx.col(x - 11, z - 11, x + 11, z + 11, Y, Y + 50, 'bld'); }
  for (let k = 0; k < 6; k++) { const x = cx - 230 + k * 15, z = cz + 40; ctx.add(M.concW, cyl(6, 6, 34, 18, x, Y + 17, z)); ctx.col(x - 6, z - 6, x + 6, z + 6, Y, Y + 34, 'bld'); }
  W.box(cx - 240, Y + 34, cz + 32, cx - 140, Y + 40, cz + 48, hubC(0xd8d4cc));
  // dômes de stockage (matières premières)
  for (let k = 0; k < 2; k++) { const x = cx + 80 + k * 110, z = cz - 140; ctx.add(M.concW, new THREE.SphereGeometry(45, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, Y - 6, z)); ctx.col(x - 32, z - 32, x + 32, z + 32, Y, Y + 38, 'bld'); }
  // galeries de convoyeurs
  hubBeam(WM, cx + 80, Y + 30, cz - 140, tx + 13, Y + 70, tz, 3, 3.4, hubC(0xc9ccce));
  hubBeam(WM, cx - 220, Y + 48, cz - 120, kx1, Y + 20, tz, 3, 3.4, hubC(0xc9ccce));
  hubBeam(WM, cx + 190, Y + 30, cz - 140, cx + 120, Y + 24, cz - 140, 3, 3.4, hubC(0xc9ccce));
  // cheminée principale rouge et blanche, filtre à manches
  hubChimney(ctx, tx - 30, tz + 30, 3, 110, 0xb33b2e);
  W.box(tx - 60, Y, tz + 10, tx - 36, Y + 26, tz + 50, hubC(0x9fa6ad)); ctx.col(tx - 60, tz + 10, tx - 36, tz + 50, Y, Y + 26, 'bld');
  // engins : chargeuse, camions toupies
  for (let k = 0; k < 6; k++) { const x = cx - 100 + k * 24, z = cz + 140; hubMixer(ctx, x, z, Math.PI / 2); }
}
function hubMixer(ctx, x, z, ry) {
  const W = ctx.W, co = Math.cos(ry), si = Math.sin(ry);
  hbox(W, x + si * 3.5, HUB_Y + 0.9, z + co * 3.5, 2.5, 2.6, 2.2, ry, 0xf2f2ef); hbox(W, x, HUB_Y + 0.5, z, 2.2, 0.7, 9, ry, 0x2a2c30);
  W.cylX(x - si * 1.0, HUB_Y + 2.6, z - co * 1.0, 1.25, 5, ry + Math.PI / 2, 12, hubC(0xe36b1c), hubC(0xc8561a));
  for (const s of [3.4, -1.5, -3.0]) for (const sd of [-1, 1]) W.cylX(x + si * s + co * sd * 1.05, HUB_Y + 0.5, z + co * s - si * sd * 1.05, 0.5, 0.35, ry, 8, hubC(0x1b1b1b));
  ctx.col(x - 2.5, z - 5, x + 2.5, z + 5, HUB_Y, HUB_Y + 4, 'bld');
}
/* centrale électrique à cycle combiné */
function hubPower(ctx, cx, cz) {
  const Y = HUB_Y, W = ctx.W, WM = ctx.WM, M = ctx.M;
  ctx.add(M.steelW, bx(130, 32, 54, cx, Y + 16, cz)); W.box(cx - 66, Y + 32, cz - 28, cx + 66, Y + 33, cz + 28, hubC(0x8f969c)); ctx.col(cx - 65, cz - 27, cx + 65, cz + 27, Y, Y + 33, 'bld');
  for (let k = 0; k < 2; k++) {
    const x = cx - 30 + k * 60, z = cz + 70;
    ctx.add(M.steelW, bx(26, 38, 18, x, Y + 19, z)); ctx.col(x - 13, z - 9, x + 13, z + 9, Y, Y + 38, 'bld');
    hubChimney(ctx, x, z + 18, 3.6, 72, 0x9a9a96);
    hubBeam(WM, x, Y + 8, z - 9, x, Y + 8, cz + 27, 4.5, 4.5, hubC(0xb5a03a));
  }
  // poste de transformation : transformateurs, portiques, pylônes
  for (let k = 0; k < 4; k++) { const x = cx - 50 + k * 30, z = cz - 70; W.box(x - 5, Y, z - 4, x + 5, Y + 6, z + 4, hubC(0x5a6a5a)); for (let q = 0; q < 3; q++) WM.box(x - 4 + q * 3.5, Y + 6, z - 0.3, x - 3.4 + q * 3.5, Y + 9, z + 0.3, hubC(0xc8b8a0)); ctx.col(x - 5, z - 4, x + 5, z + 4, Y, Y + 9, 'bld'); }
  for (let k = 0; k < 3; k++) { const x = cx - 60 + k * 60, z = cz - 110; for (const sd of [-1, 1]) hubBeam(WM, x + sd * 5, Y, z, x + sd * 2, Y + 30, z, 0.5, 0.5, hubC(0x9a9da0)); hubBeam(WM, x - 9, Y + 26, z, x + 9, Y + 26, z, 0.6, 0.6, hubC(0x9a9da0)); ctx.col(x - 5, z - 1, x + 5, z + 1, Y, Y + 30, 'pole'); }
}
/* usine à toits en sheds (vitrages orientés au nord) */
function hubSheds(ctx, x0, z0, nx, nz, sz) {
  const Y = HUB_Y, W = ctx.W, M = ctx.M, h = 9, w = nx * 18, d = nz * 12;
  ctx.add(M.steelW, bx(w, h, 0.4, x0 + w / 2, Y + h / 2, z0)); ctx.add(M.steelW, bx(w, h, 0.4, x0 + w / 2, Y + h / 2, z0 + d));
  ctx.add(M.concW, bx(0.4, h, d, x0, Y + h / 2, z0 + d / 2)); ctx.add(M.concW, bx(0.4, h, d, x0 + w, Y + h / 2, z0 + d / 2));
  for (let k = 0; k < nz; k++) {
    const za = z0 + k * 12, zb = za + 12;
    W._q([x0, Y + h, za], [x0 + w, Y + h, za], [x0 + w, Y + h + 4, zb - 1.2], [x0, Y + h + 4, zb - 1.2], hubC(0x8f969c));
    ctx.add(M.glassBlue, bx(w, 4, 0.1, x0 + w / 2, Y + h + 2, zb - 0.6));
    W._t([x0, Y + h, za], [x0, Y + h + 4, zb - 1.2], [x0, Y + h, zb], hubC(0xc9ccce)); W._t([x0 + w, Y + h, za], [x0 + w, Y + h, zb], [x0 + w, Y + h + 4, zb - 1.2], hubC(0xc9ccce));
  }
  ctx.col(x0, z0, x0 + w, z0 + d, Y, Y + h + 4, 'bld');
  for (let k = 0; k < 4; k++) { W.box(x0 + 20 + k * 40, Y, z0 - 0.5, x0 + 26 + k * 40, Y + 5.5, z0 - 0.3, hubC(0x5a6066)); }
}
function hubCanopy(ctx, cx, cz, w, d) {
  const Y = HUB_Y, W = ctx.W;
  W.box(cx - w / 2, Y + 6, cz - d / 2, cx + w / 2, Y + 7.2, cz + d / 2, hubC(0xf1f1ee)); W.box(cx - w / 2, Y + 6.6, cz - d / 2 - 0.05, cx + w / 2, Y + 7.2, cz + d / 2 + 0.05, hubC(0x1f5fae));
  for (let k = 0; k < 4; k++) { const x = cx - w / 2 + 8 + k * (w - 16) / 3; hbox(W, x, Y, cz, 0.6, 6, 0.6, 0, 0xd8d8d8); hbox(W, x, Y, cz + 4, 1.2, 1.9, 0.8, 0, 0xe6e6e2); ctx.col(x - 0.6, cz - 0.4, x + 0.6, cz + 4.5, Y, Y + 6, 'pole'); }
  ctx.add(ctx.M.flood, bx(w - 2, 0.1, d - 2, cx, Y + 5.95, cz));
}

/* ---------- silhouettes lointaines de la zone sud (au-delà des secteurs chargés) ----------
   Grues, tour de contrôle, aérogare, silos, réservoirs, cheminées : visibles depuis la ville et les hauteurs.
   Un petit maillage par repère, affiché seulement quand le joueur en est à plus de 1,1 km. */
const HubFar = {
  list: [], ready: false,
  init(scene) {
    if (this.ready) return; this.ready = true;
    const Y = HUB_Y, mat = std({ vertexColors: true, roughness: 0.8, metalness: 0.1 });
    const mk = (x, z, f) => { const W = new RuralWriter(); f(W); const g = W.build(); if (!g) return; const m = new THREE.Mesh(g, mat); m.castShadow = false; m.receiveShadow = false; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); this.list.push({ m, x, z }); };
    const T = AIRP.term;
    mk((T.x0 + T.x1) / 2, (T.z0 + T.z1) / 2, W => { W.box(T.x0, Y, T.z0, T.x1, Y + 16, T.z1, hubC(0x3a4a58)); W.box(T.x0 - 6, Y + 16, T.z0 - 7, T.x1 + 6, Y + 22, T.z1 + 16, hubC(0xa9adb0)); });
    mk(AIRP.tower.x, AIRP.tower.z, W => { const x = AIRP.tower.x, z = AIRP.tower.z + 2; hubCylY(W, x, Y, z, 4.5, 57, 10, hubC(0x9a968e)); hubCylY(W, x, Y + 57, z, 8.6, 6, 10, hubC(0x2a3a48), hubC(0x9a9ea2)); });
    for (let k = 0; k < 3; k++) { const x = AIRP.ga.x0 + 60 + k * 48; mk(x, AIRP.ga.z1 - 16, W => W.box(x - 18, Y, AIRP.ga.z1 - 29, x + 18, Y + 13, AIRP.ga.z1 - 3, hubC(0x9fa6ad))); }
    mk(1620, -6960, W => W.box(1572, Y, -6993, 1668, Y + 30, -6927, hubC(0x9fa6ad)));
    mk(3760, -7000, W => { for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) hubCylY(W, AIRP.fuel.x0 + 60 + c * 90, Y, AIRP.fuel.z0 + 80 + r * 120, 18, 16, 14, hubC(0xd9d9d4)); });
    mk(3300, -6630, W => { W.box(3188, Y, -6631, 3252, Y + 38, -6609, hubC(0xb5ada0)); W.box(3312, Y, -6658, 3348, Y + 26, -6622, hubC(0x5d7385)); });
    const B0 = PORT.basin;
    [-7640, -7500, -7360, -7220, -7080].forEach(z => mk(B0.x0 - 19, z, W => { const st = hubC(0xc8c4ba), bl = hubC(0x2f6fa8); for (const x of [B0.x0 - 4, B0.x0 - 34.5]) for (const s of [-1, 1]) W.box(x - 0.9, Y, z + s * 9 - 0.9, x + 0.9, Y + 44, z + s * 9 + 0.9, st); W.box(B0.x0 - 52, Y + 45, z - 4, B0.x0 + 52, Y + 48, z + 4, bl); hubBeam(W, B0.x0 - 34, Y + 48, z, B0.x0 - 28, Y + 78, z, 1.4, 1.4, st); hubBeam(W, B0.x0 - 28, Y + 78, z, B0.x0 + 46, Y + 48, z, 0.5, 0.5, st); }));
    mk(-3050, -7300, W => { const cols = [0x1d4f91, 0x9b2320, 0x6b6f75, 0x2e6b3a, 0xc4561f]; for (let c = 0; c < 13; c++) for (let r = 0; r < 6; r++) { const x0 = -3330 + c * 37, z0 = -7690 + r * 128; if (x0 + 18 > B0.x0 - 60) continue; W.box(x0, Y, z0, x0 + 16.2, Y + 7.8, z0 + 103, hubC(cols[(c + r) % 5])); } });
    mk(-1290, -6912, W => { for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) hubCylY(W, -1290 + c * 10.4, Y, -6912 + r * 10.4, 5, 43, 8, hubC(0xb5b1a9)); W.box(-1230, Y, -6913, -1218, Y + 56, -6901, hubC(0xb5b1a9)); });
    mk(PORT.light.x, PORT.light.z, W => { hubCylY(W, PORT.light.x, Y, PORT.light.z, 2.6, 21, 8, hubC(0xf4f4f0)); hubCylY(W, PORT.light.x, Y + 21, PORT.light.z, 2.1, 7, 8, hubC(0xc8262a)); });
    mk(-3300, -6380, W => { for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) hubCylY(W, -3700 + c * 115, Y, -6620 + r * 120, 22 + ((r * 4 + c) % 3) * 8, 16, 16, hubC(0xe2e2dd)); });
    mk(-2550, -6300, W => { for (const [x, z, r, h] of [[-2650, -6420, 4.5, 62], [-2626, -6414, 3.2, 48], [-2604, -6424, 3.8, 55], [-2500, -6380, 4.2, 58]]) hubCylY(W, x, Y, z, r, h, 8, hubC(0xd0d0cc)); hubCylY(W, -2010, Y, -5870, 1.4, 92, 6, hubC(0xc8c8c4)); for (let k = 0; k < 3; k++) hubCylY(W, -2430 + k * 34, Y, -6300, 1.8, 52, 6, hubC(0x8a8a86)); });
    mk(-3320, -5420, W => { W.box(-3331, Y, -5431, -3309, Y + 96, -5409, hubC(0xb8b4ac)); hubCylY(W, -3350, Y, -5390, 3, 110, 8, hubC(0xb33b2e)); for (let k = 0; k < 3; k++) hubCylY(W, -3120 + k * 30, Y, -5420, 11, 50, 10, hubC(0xb5b1a9)); });
    mk(-1500, -5450, W => { W.box(-1565, Y, -5477, -1435, Y + 33, -5423, hubC(0xa9acad)); for (let k = 0; k < 2; k++) hubCylY(W, -1530 + k * 60, Y, -5362, 3.6, 72, 8, hubC(0x9a9a96)); hubCylY(W, -260, Y, -5560, 2.4, 70, 8, hubC(0xb33b2e)); });
    mk(-1000, -6300, W => { W.box(-1610, Y, -6485, -1270, Y + 14, -6355, hubC(0xc8c8c2)); W.box(-710, Y, -6485, -410, Y + 15, -6355, hubC(0xb9bcbe)); W.box(-1110, Y, -6045, -850, Y + 12, -5955, hubC(0xa8acae)); });
  },
  update(cam) {
    if (!this.ready) return;
    for (const L of this.list) { const d = Math.hypot(L.x - cam.x, L.z - cam.z); L.m.visible = d > 1150 && d < 14000; }
  },
};
