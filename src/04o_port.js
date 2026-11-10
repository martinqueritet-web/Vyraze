/* =====================================================================
   Module 04o (v39) : port — plan et ouvrages (créations originales)
   Bassin à quais verticaux (couronnement, défenses, bollards, échelles), terminal à conteneurs
   (portiques de quai, piles de conteneurs, portiques sur pneus, mâts d'éclairage, porte d'entrée),
   gare maritime (passerelle piétonne, rampe des rouliers, files d'embarquement), silos à grain,
   capitainerie, phare et feux d'entrée, marina (pontons, voiliers, vedettes), port de pêche,
   enrochements tout autour de la plate-forme.
   ===================================================================== */
HubB.plans.push(function port(A) {
  const M = this.M, G = this.G, Y = HUB_Y, R = rng(5101), B0 = PORT.basin, MA = PORT.marina, CH = PORT.chan;
  const landEdgeZ = Hub.land.z0 + 14;   // bord intérieur de l'enrochement (z ≈ -7 786)
  /* ---------------- quais (murs verticaux) ---------------- */
  const quay = (xa, za, xb, zb, side) => {   // side : direction de l'eau (+1/-1 sur l'axe perpendiculaire)
    const L = Math.hypot(xb - xa, zb - za), n = Math.max(1, Math.ceil(L / 60));
    for (let k = 0; k < n; k++) {
      const a = k / n, b2 = (k + 1) / n, p0 = [lerp(xa, xb, a), lerp(za, zb, a)], p1 = [lerp(xa, xb, b2), lerp(za, zb, b2)];
      A.obj((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (ctx) => hubQuayWall(ctx, p0[0], p0[1], p1[0], p1[1], side), true);
    }
  };
  quay(B0.x0, landEdgeZ, B0.x0, B0.z1, 1);   // quai ouest (conteneurs) : eau vers +x
  quay(B0.x1, landEdgeZ, B0.x1, B0.z1, -1);  // quai est (gare maritime) : eau vers -x
  quay(B0.x0, B0.z1, B0.x1, B0.z1, -1);      // quai nord : eau vers -z
  quay(MA.x0, MA.z0, MA.x0, MA.z1, 1); quay(MA.x1, MA.z0, MA.x1, MA.z1, -1); quay(MA.x0, MA.z1, MA.x1, MA.z1, -1);
  quay(MA.x0, MA.z0, CH.x0, MA.z0, 1); quay(CH.x1, MA.z0, MA.x1, MA.z0, 1);
  quay(CH.x0, landEdgeZ, CH.x0, MA.z0, 1); quay(CH.x1, landEdgeZ, CH.x1, MA.z0, -1);
  /* ---------------- enrochements sur le pourtour de la plate-forme ---------------- */
  {
    const Lb = Hub.land, step = 4.2, Rr = rng(77);
    const edge = (xa, za, xb, zb, nx, nz) => {
      const L = Math.hypot(xb - xa, zb - za), n = Math.floor(L / step);
      for (let k = 0; k < n; k++) {
        const t = k / n, x = lerp(xa, xb, t), z = lerp(za, zb, t);
        if (Hub.basinSD(x, z) < 14) continue;
        for (let r = 0; r < 3; r++) {
          const o = -6 + r * 6 + (Rr() - 0.5) * 3, px = x + nx * o + (Rr() - 0.5) * 2, pz = z + nz * o + (Rr() - 0.5) * 2;
          const sd = Hub.landSD(px, pz); if (sd < -16 || sd > 10) continue;
          const y = World.terrainRaw(px, pz), s = 1.4 + Rr() * 1.8;
          A.inst(px, pz, G.rock, 'rock', [s, s * 0.7, s * 1.1], Rr() * 6, y - s * 0.25, [0x8c8984, 0x7a7772, 0x9a968e, 0x6e6b66][Math.floor(Rr() * 4)], { rock: true, far: r === 0 });
        }
      }
    };
    edge(Lb.x0 + 90, Lb.z0, Lb.x1 - 90, Lb.z0, 0, -1);
    edge(Lb.x0, Lb.z0 + 90, Lb.x0, -5180, -1, 0);
    edge(Lb.x1, Lb.z0 + 90, Lb.x1, -5200, 1, 0);
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI / 2; for (const [cx, cz, sx, sz] of [[Lb.x0 + 90, Lb.z0 + 90, -1, -1], [Lb.x1 - 90, Lb.z0 + 90, 1, -1]]) { const x = cx + sx * Math.sin(a) * 90, z = cz + sz * Math.cos(a) * 90; for (let r = 0; r < 3; r++) { const o = -6 + r * 6, px = x + sx * Math.sin(a) * o, pz = z + sz * Math.cos(a) * o; const s = 1.5 + Rr() * 1.6; A.inst(px, pz, G.rock, 'rock', [s, s * 0.7, s * 1.1], Rr() * 6, World.terrainRaw(px, pz) - s * 0.25, 0x86837e, { rock: true }); } } }
  }
  /* ---------------- terminal à conteneurs ---------------- */
  const C = PORT.cont;
  A.surf(C.x0, C.z0, C.x1, C.z1, M.quay, Y + 0.03);
  // voies de roulement des portiques et ligne de bord de quai
  for (const rx of [B0.x0 - 4, B0.x0 - 34.5]) A.mark(rx - 0.3, landEdgeZ + 6, rx + 0.3, B0.z1 - 10, M.markB, Y + 0.06);
  A.mark(B0.x0 - 1.4, landEdgeZ + 4, B0.x0 - 1.0, B0.z1 - 2, M.markY);
  const cranes = [-7640, -7500, -7360, -7220, -7080];
  cranes.forEach((z, k) => A.obj(B0.x0 - 19, z, (ctx) => hubSTS(ctx, B0.x0, z, k), true));
  // piles de conteneurs : îlots de 8 travées × 6 rangées, allées pour les tracteurs
  const stacks = [];
  for (let c = 0; c < 13; c++) for (let r = 0; r < 6; r++) {
    const bx0 = -3330 + c * 37, bz0 = -7690 + r * 128;
    if (bx0 + 18 > B0.x0 - 60) continue;
    stacks.push([bx0, bz0]);
  }
  for (const [bx0, bz0] of stacks) A.obj(bx0 + 8, bz0 + 52, (ctx) => hubStack(ctx, bx0, bz0, rng(Math.round(bx0 * 7 + bz0))), true);
  for (let k = 0; k < stacks.length; k += 5) { const [bx0, bz0] = stacks[k]; A.obj(bx0 + 8, bz0 + 30, (ctx) => hubRTG(ctx, bx0 + 8, bz0 + 30 + (k % 3) * 18)); }
  // tracteurs de terminal et remorques dans les allées
  for (let k = 0; k < 18; k++) { const x = -3310 + (k % 6) * 74 + 26, z = -7620 + Math.floor(k / 6) * 230 + 40; A.obj(x, z, (ctx) => hubTruck(ctx, x, z, (k % 2 ? 0 : Math.PI), rng(k * 13 + 5))); }
  // mâts d'éclairage du terminal
  for (let x = -3620; x < B0.x0 - 40; x += 160) for (let z = -7660; z < -6900; z += 150) A.obj(x, z, (ctx) => hubMast(ctx, x, z));
  // entrée du terminal (péage, auvent, guérites), bâtiments d'exploitation, ateliers
  A.obj(-3400, -6900, (ctx) => hubGate(ctx, -3400, -6900), true);
  A.bld({ x: -3600, z: -6930, w: 70, d: 24, h: 16, style: 0, col: 0x87929a, id: 'portOps' });
  A.bld({ x: -3620, z: -7120, w: 120, d: 60, h: 14, style: 4, col: 0xb8bcc0, mat: 'bac_acier', dock: true, front: 1, id: 'portWork' });
  A.bld({ x: -3620, z: -7400, w: 140, d: 70, h: 12, style: 4, col: 0xc9ccce, mat: 'beton', dock: true, front: 1, id: 'portCFS' });
  // conteneurs vides empilés haut (zone des vides, à l'ouest)
  for (let k = 0; k < 4; k++) { const bx0 = -3720 + k * 22, bz0 = -7690; A.obj(bx0 + 8, bz0 + 40, (ctx) => hubStack(ctx, bx0, bz0, rng(9000 + k), 6, true)); }
  /* ---------------- gare maritime, rouliers ---------------- */
  const F = PORT.ferry;
  A.surf(F.x0, F.z0, F.x1, F.z1, M.quay, Y + 0.03);
  A.surf(-1460, -7690, -900, -7120, M.road, Y + 0.035);
  for (let k = 0; k < 9; k++) { const x = -1430 + k * 52; A.mark(x - 0.1, -7680, x + 0.1, -7130, M.markW); for (let z = -7660; z < -7140; z += 22) A.obj(x + 26, z, (ctx) => { const Rr = rng(Math.round(x * 3 + z)); if (Rr() < 0.55) { if (Rr() < 0.3) hubTruck(ctx, x + 26, z, Math.PI, Rr); else hubPark(ctx, pickCarType(Rr, 'ville'), x + 26, z, Math.PI, undefined, Rr); } }); }
  A.bld({ x: -1150, z: -7010, w: 150, d: 40, h: 15, style: 0, col: 0x9fb4c0, id: 'portFerryT', acc: { kind: 'ferry', face: 2, x: -1150, z: -6990, seed: 5151 } });
  A.obj(-1150, -6989, (ctx) => { const S = new SignWriter(); S.face(-1150, Y + 16.6, -6989.2, 70, 4.4, 0, [0, 0.125 + 0.002, 1, 0.25 - 0.002]); ctx.add(M.signs, S.build()); ctx.W.box(-1186, Y + 14.3, -6989.6, -1114, Y + 18.9, -6989.3, hubC(0xffffff)); }, true);
  A.obj(-1320, -7130, (ctx) => {   // passerelle piétonne vers le navire
    const W = ctx.W, gl = hubC(0x2b3c48); hubBeam(W, -1235, Y + 11, -7030, -1470, Y + 13.5, -7150, 3.4, 3.2, hubC(0xe6e8ea)); for (const sd of [-1, 1]) hubBeam(W, -1235, Y + 11.5, -7030 + sd * 1.72, -1470, Y + 14, -7150 + sd * 1.72, 0.05, 1.2, gl);
    for (const t of [0.25, 0.6, 0.9]) { const x = lerp(-1235, -1470, t), z = lerp(-7030, -7150, t), y = lerp(Y + 11, Y + 13.5, t); hbox(W, x, Y, z, 0.8, y - Y - 1.6, 0.8, 0, 0x8a8f94); ctx.col(x - 0.5, z - 0.5, x + 0.5, z + 0.5, Y, y, 'pole'); }
    hbox(W, -1478, Y + 10, -7154, 6, 6, 6, 0.5, 0xd6d9dc);
  }, true);
  A.obj(B0.x1 + 18, -7215, (ctx) => {   // rampe articulée des rouliers
    const W = ctx.WM; hubBeam(W, B0.x1 + 28, Y + 0.3, -7215, B0.x1 - 2, Y - 0.6, -7215, 18, 0.8, hubC(0x5c6166));
    for (const sd of [-1, 1]) { hbox(W, B0.x1 + 4, Y, -7215 + sd * 10, 1.2, 18, 1.2, 0, 0xf2c230); hubBeam(W, B0.x1 + 4, Y + 17, -7215 + sd * 10, B0.x1 - 4, Y + 1, -7215 + sd * 8, 0.12, 0.12, hubC(0x9a9a98)); }
    hbox(W, B0.x1 + 4, Y + 17, -7215, 1.2, 1.2, 21, 0, 0xf2c230);
  }, true);
  // silos à grain et tour d'élévation, galerie de convoyeur vers le quai nord
  A.obj(-1180, -6900, (ctx) => hubSilos(ctx, -1290, -6912), true);
  /* ---------------- quai nord : capitainerie, remorqueurs, pilotes ---------------- */
  A.surf(B0.x0 - 60, B0.z1, B0.x1 + 60, -6745, M.quay, Y + 0.03);
  A.bld({ x: -2100, z: -6880, w: 90, d: 26, h: 22, style: 0, col: 0x7a8c99, id: 'portHQ' });
  A.obj(-1720, -6900, (ctx) => { const W = ctx.W, x = -1720, z = -6900; hbox(W, x, Y, z, 10, 18, 10, 0, 0xeeeeea); ctx.add(ctx.M.glass, bx(12, 3.2, 12, x, Y + 19.6, z)); hbox(W, x, Y + 21.2, z, 13, 0.5, 13, 0, 0x2a3f73); hbox(ctx.WM, x, Y + 21.7, z, 0.2, 6, 0.2, 0, 0xd8d8d8); ctx.col(x - 5, z - 5, x + 5, z + 5, Y, Y + 22, 'bld'); }, true);
  /* ---------------- phare et feux d'entrée ---------------- */
  A.obj(PORT.light.x, PORT.light.z, (ctx) => hubLighthouse(ctx, PORT.light.x, PORT.light.z), true);
  A.obj(B0.x0 - 20, landEdgeZ + 10, (ctx) => hubBeacon(ctx, B0.x0 - 20, landEdgeZ + 10, 0x2e9a4a), true);
  A.obj(CH.x0 - 12, landEdgeZ + 8, (ctx) => hubBeacon(ctx, CH.x0 - 12, landEdgeZ + 8, 0xd02a24), true);
  A.obj(CH.x1 + 12, landEdgeZ + 8, (ctx) => hubBeacon(ctx, CH.x1 + 12, landEdgeZ + 8, 0x2e9a4a), true);
  /* ---------------- marina et port de pêche ---------------- */
  A.surf(MA.x0 - 140, MA.z1, MA.x1 + 200, -6745, M.quay, Y + 0.03);
  A.surf(MA.x1, MA.z0, MA.x1 + 200, MA.z1, M.quay, Y + 0.03);
  A.surf(MA.x0 - 140, MA.z0, MA.x0, MA.z1, M.quay, Y + 0.03);
  A.obj((MA.x0 + MA.x1) / 2, (MA.z0 + MA.z1) / 2, (ctx) => hubMarina(ctx), true);
  A.bld({ x: -880, z: -7100, w: 40, d: 22, h: 9, style: 2, col: 0xf0ebe3, mat: 'enduit', id: 'yachtClub' });
  A.bld({ x: -150, z: -7120, w: 60, d: 40, h: 11, style: 4, col: 0xd8d8d2, mat: 'bardage', dock: true, front: 0, id: 'boatYard' });
  A.obj(-170, -7260, (ctx) => { const Rr = rng(321); for (let k = 0; k < 6; k++) { const x = -230 + k * 14, z = -7250 - (k % 2) * 30; const t = k % 3 === 0 ? 'yacht' : 'sail'; const g = BoatLib.geo(t); for (const sd of [-1, 1]) hbox(ctx.W, x + sd * 1.0, Y, z, 0.4, 1.6, 4, 0, 0x2f5fa8); const ms = BoatLib.instanced(t, [[x, z, Math.PI / 2 * (Rr() < 0.5 ? 1 : -1), HUB_Y - WATER + g.T.T + 1.4]]); for (const m of ms) ctx.ch.group.add(m); ctx.col(x - g.T.B / 2, z - g.T.L / 2, x + g.T.B / 2, z + g.T.L / 2, Y, Y + 5, 'bld'); } }, true);
});

/* ---------- ouvrages du port ---------- */
function hubQuayWall(ctx, xa, za, xb, zb, side) {
  const Y = HUB_Y, W = ctx.W, M = ctx.M, along = Math.abs(xb - xa) > Math.abs(zb - za);
  const L = Math.hypot(xb - xa, zb - za), cx = (xa + xb) / 2, cz = (za + zb) / 2;
  // mur (béton) et couronnement
  if (along) { ctx.add(M.concW, bx(L, Y + 15, 1.2, cx, (Y - 15) / 2 + 0.0, cz + side * 0.6)); W.box(Math.min(xa, xb), Y, cz - 0.9 + side * 0.3, Math.max(xa, xb), Y + 0.35, cz + 0.9 + side * 0.3, hubC(0xa9a59d)); }
  else { ctx.add(M.concW, bx(1.2, Y + 15, L, cx + side * 0.6, (Y - 15) / 2, cz)); W.box(cx - 0.9 + side * 0.3, Y, Math.min(za, zb), cx + 0.9 + side * 0.3, Y + 0.35, Math.max(za, zb), hubC(0xa9a59d)); }
  if (!ctx.full) return;
  // défenses en caoutchouc, bollards, échelles, liseré jaune
  const n = Math.max(1, Math.floor(L / 18));
  const fend = [], boll = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n, x = lerp(xa, xb, t), z = lerp(za, zb, t);
    const fx = along ? x : x + side * 1.75, fz = along ? z + side * 1.75 : z;
    fend.push([fx, Y - 1.4, fz, 1, 1, 1, 0, 0x151515]);
    if (k % 2 === 0) { const bx2 = along ? x : x - side * 0.6, bz = along ? z - side * 0.6 : z; boll.push([bx2, Y + 0.35, bz, 1, 1, 1, 0, 0x2a2c30]); ctx.col(bx2 - 0.3, bz - 0.3, bx2 + 0.3, bz + 0.3, Y, Y + 1, 'pole'); }
    if (k % 4 === 1) { const lx = along ? x : x + side * 1.25, lz = along ? z + side * 1.25 : z; W.box(lx - (along ? 0.35 : 0.06), WATER - 1, lz - (along ? 0.06 : 0.35), lx + (along ? 0.35 : 0.06), Y + 0.9, lz + (along ? 0.06 : 0.35), hubC(0xe0b12a)); }
  }
  // v39 : bouées de sauvetage (Poly Haven, CC0) sur poteaux, tous les ~70 m en retrait du bord
  if (typeof PH_PROPS !== 'undefined') { const lb = []; for (let k = 2; k < n; k += 4) { const t = k / n, x = lerp(xa, xb, t), z = lerp(za, zb, t), px = along ? x : x - side * 2.4, pz = along ? z - side * 2.4 : z; W.box(px - 0.06, Y + 0.35, pz - 0.06, px + 0.06, Y + 1.9, pz + 0.06, hubC(0xd8dadc)); lb.push([along ? px : px + side * 0.08, Y + 0.85, along ? pz + side * 0.08 : pz, 1, 1, 1, along ? 0 : Math.PI / 2, 0xffffff]); }
    if (lb.length) ctx.inst.push({ geo: PropLib.geo('ph_lifebuoy'), mat: PropLib.phMat('ph_lifebuoy'), list: lb, opts: { shadow: true, cy: Y, r: L } }); }
  ctx.inst.push({ geo: ctx.G.fender, mat: ctx.M.paint, list: fend, opts: { shadow: false, cy: Y, r: L } });
  ctx.inst.push({ geo: ctx.G.bollard, mat: ctx.M.metal, list: boll, opts: { shadow: true, cy: Y, r: L } });
  // garde-corps de bord : pas de garde-corps sur un quai de commerce (réaliste) — liseré peint
  if (along) W.box(Math.min(xa, xb), Y + 0.351, cz + side * 0.95 - 0.15, Math.max(xa, xb), Y + 0.36, cz + side * 0.95 + 0.15, hubC(0xe0b12a));
  else W.box(cx + side * 0.95 - 0.15, Y + 0.351, Math.min(za, zb), cx + side * 0.95 + 0.15, Y + 0.36, Math.max(za, zb), hubC(0xe0b12a));
}
/* portique de quai (STS) : jambes sur rails, poutre de portique, flèche au-dessus de l'eau, chevalet en A, haubans, cabine-chariot */
function hubSTS(ctx, qx, z, k) {
  const Y = HUB_Y, W = ctx.WM, st = hubC(0xdedad0), bl = hubC(0x2f6fa8), dk = hubC(0x2a2c30);
  const xw = qx - 4, xl = qx - 34.5, hz = 9, Hp = 44;
  for (const x of [xw, xl]) for (const s of [-1, 1]) { W.box(x - 0.9, Y + 1.2, z + s * hz - 0.9, x + 0.9, Y + Hp, z + s * hz + 0.9, st); W.box(x - 1.4, Y, z + s * hz - 3, x + 1.4, Y + 1.2, z + s * hz + 3, dk); ctx.col(x - 1.4, z + s * hz - 3, x + 1.4, z + s * hz + 3, Y, Y + Hp, 'pole'); }
  for (const x of [xw, xl]) W.box(x - 1, Y + 12, z - hz, x + 1, Y + 13.8, z + hz, st);   // traverses basses
  for (const s of [-1, 1]) W.box(xl, Y + Hp - 2, z + s * hz - 1, xw, Y + Hp, z + s * hz + 1, st);
  for (const s of [-1, 1]) hubBeam(W, xl, Y + 14, z + s * hz, xw, Y + Hp - 2, z + s * hz, 0.7, 0.7, st);   // contreventement
  // flèche (deux poutres caissons) : de l'arrière (contre-flèche) au bout côté eau
  const xb0 = xl - 18, xb1 = qx + 52, yb = Y + Hp + 1.5;
  for (const s of [-1, 1]) W.box(xb0, yb, z + s * 3.2 - 1.1, xb1, yb + 3.2, z + s * 3.2 + 1.1, bl);
  for (let x = xb0 + 6; x < xb1; x += 9) W.box(x - 0.3, yb + 2.6, z - 3.2, x + 0.3, yb + 3.2, z + 3.2, bl);
  // chevalet en A et haubans
  const ax = xl + 6, ay = Y + 78;
  for (const s of [-1, 1]) { hubBeam(W, xl, yb + 3, z + s * 6, ax, ay, z + s * 2, 1.2, 1.2, st); hubBeam(W, xw, yb + 3, z + s * 6, ax, ay, z + s * 2, 1.2, 1.2, st); hubBeam(W, ax, ay, z + s * 2, xb1 - 6, yb + 3.2, z + s * 3.2, 0.35, 0.35, hubC(0x6a6e72)); hubBeam(W, ax, ay, z + s * 2, xb0 + 2, yb + 3.2, z + s * 3.2, 0.35, 0.35, hubC(0x6a6e72)); }
  // salle des machines sur la contre-flèche, chariot et cabine au-dessus de l'eau, palonnier
  W.box(xb0 + 1, yb + 3.2, z - 5, xb0 + 15, yb + 9.5, z + 5, bl);
  const tx = qx + 12 + (k % 3) * 11;
  W.box(tx - 3, yb - 2.2, z - 3.6, tx + 3, yb, z + 3.6, st); W.box(tx - 1.6, yb - 5.2, z - 1.4, tx + 1.6, yb - 2.2, z + 1.4, hubC(0xe0e0dc));
  ctx.add(ctx.M.glass, bx(3.25, 1.6, 2.9, tx, yb - 3.9, z));
  const sy = Y + 8 + (k % 2) * 14;
  for (const s of [-1, 1]) hubBeam(W, tx + s * 1.5, yb - 2.2, z, tx + s * 1.5, sy + 0.6, z, 0.06, 0.06, hubC(0x333333));
  W.box(tx - 1.3, sy, z - 6.1, tx + 1.3, sy + 0.6, z + 6.1, hubC(0xf2c230));
  if (k % 2 === 0) ctx.inst.push({ geo: BoatLib._cGeo || (BoatLib._cGeo = bx(2.44, 2.59, 12.19)), mat: BoatLib.mats().cont, list: [[tx, sy - 1.3, z, 1, 1, 1, 0, CONT_COLS[(k * 5) % CONT_COLS.length]]], opts: { shadow: true } });
  ctx.add(ctx.M.flood, bx(1.2, 0.3, 1.2, qx + 20, yb - 0.2, z)); ctx.add(ctx.M.flood, bx(1.2, 0.3, 1.2, qx + 40, yb - 0.2, z));
  ctx.add(ctx.M.litO, cyl(0.3, 0.3, 0.4, 6, ax, ay + 0.6, z));
}
/* îlot de conteneurs : 8 travées × 6 rangées, hauteur 1 à 5 ; conteneurs frigorifiques blancs sur un îlot sur cinq */
function hubStack(ctx, x0, z0, Rr, maxT = 5, empties = false) {
  if (!ctx.full && Rr() < 0.0) return;
  const list = [], reef = !empties && Rr() < 0.2; let hmax = 0;
  for (let b = 0; b < 8; b++) for (let r = 0; r < 6; r++) {
    if (Rr() < 0.06) continue;
    const t = empties ? 4 + Math.floor(Rr() * (maxT - 3)) : Math.max(0, Math.min(maxT, Math.floor(Rr() * 5.4) + (Rr() < 0.3 ? 1 : 0)));
    for (let k = 0; k < t; k++) list.push([x0 + r * 2.7 + 1.3, HUB_Y + 1.3 + k * 2.6, z0 + b * 12.9 + 6.1, 1, 1, 1, 0, reef ? 0xeeeeea : CONT_COLS[Math.floor(Rr() * CONT_COLS.length)]]);
    hmax = Math.max(hmax, t);
  }
  ctx.inst.push({ geo: BoatLib._cGeo || (BoatLib._cGeo = bx(2.44, 2.59, 12.19)), mat: BoatLib.mats().cont, list, opts: { shadow: true, cy: HUB_Y + 6, r: 70 } });
  if (hmax) ctx.col(x0, z0, x0 + 16.2, z0 + 103, HUB_Y, HUB_Y + hmax * 2.6, 'bld');
  if (reef && ctx.full) for (let b = 0; b < 8; b += 2) hbox(ctx.WM, x0 - 1.2, HUB_Y, z0 + b * 12.9 + 6, 0.6, 13, 0.6, 0, 0x8a8f94);
}
/* portique sur pneus (RTG) au-dessus d'un îlot */
function hubRTG(ctx, cx, cz) {
  const Y = HUB_Y, W = ctx.WM, c = hubC(0xf2c230), w = 26, h = 20;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { W.box(cx + sx * w / 2 - 0.6, Y + 1.2, cz + sz * 6 - 0.6, cx + sx * w / 2 + 0.6, Y + h, cz + sz * 6 + 0.6, c); W.cylX(cx + sx * w / 2, Y + 0.6, cz + sz * 6, 0.6, 0.6, Math.PI / 2, 10, hubC(0x1b1b1b)); ctx.col(cx + sx * w / 2 - 0.8, cz + sz * 6 - 0.8, cx + sx * w / 2 + 0.8, cz + sz * 6 + 0.8, Y, Y + h, 'pole'); }
  for (const sz of [-1, 1]) W.box(cx - w / 2 - 0.6, Y + h, cz + sz * 6 - 0.8, cx + w / 2 + 0.6, Y + h + 2, cz + sz * 6 + 0.8, c);
  for (const sx of [-1, 1]) W.box(cx + sx * w / 2 - 0.6, Y + 1.4, cz - 6, cx + sx * w / 2 + 0.6, Y + 2.6, cz + 6, c);
  W.box(cx - 3, Y + h - 1.5, cz - 6, cx + 3, Y + h + 2.4, cz + 6, hubC(0xe0dcd2)); W.box(cx - w / 2 - 2.5, Y + h - 3, cz - 2, cx - w / 2 - 0.6, Y + h, cz + 2, hubC(0xdedede));
}
function hubMast(ctx, x, z) {
  ctx.inst.push({ geo: ctx.G.mastPole, mat: ctx.M.metal, list: [[x, HUB_Y, z, 1, 1, 1, 0, 0x9a9da0]], opts: { shadow: true, cy: HUB_Y + 16, r: 40 } });
  ctx.inst.push({ geo: ctx.G.mastHead, mat: ctx.M.flood, list: [[x, HUB_Y, z, 1, 1, 1, (x * 13) % 6, 0xffffff]], opts: { shadow: false, cy: HUB_Y + 32, r: 40 } });
  ctx.col(x - 0.4, z - 0.4, x + 0.4, z + 0.4, HUB_Y, HUB_Y + 32, 'pole');
}
function hubGate(ctx, cx, cz) {
  const Y = HUB_Y, W = ctx.W;
  W.box(cx - 40, Y + 7, cz - 12, cx + 40, Y + 7.8, cz + 12, hubC(0xe6e6e2)); W.box(cx - 40, Y + 7.8, cz - 12, cx + 40, Y + 8.6, cz - 11.5, hubC(0x0f4b6e));
  for (let k = 0; k < 7; k++) { const x = cx - 36 + k * 12; hbox(W, x, Y, cz, 2.4, 7, 2.4, 0, 0xc9ccce); if (k < 6) { hbox(W, x + 6, Y, cz + 6, 1.6, 2.6, 2.4, 0, 0xf1f1ee); ctx.add(ctx.M.glass, bx(1.62, 1.0, 2.0, x + 6, Y + 1.9, cz + 6)); hbox(W, x + 7.2, Y + 0.9, cz + 9, 3.2, 0.12, 0.12, 0, 0xd02a24); } ctx.col(x - 1.2, cz - 1.2, x + 1.2, cz + 1.2, Y, Y + 7, 'pole'); }
  for (let k = 0; k < 5; k++) hubTruck(ctx, cx - 30 + k * 12, cz + 30 + (k % 2) * 8, 0, rng(k + 71));
}
function hubSilos(ctx, x0, z0) {
  const Y = HUB_Y, M = ctx.M;
  for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) { const x = x0 + c * 10.4, z = z0 + r * 10.4; ctx.add(M.concW, cyl(5, 5, 38, 24, x, Y + 19, z)); hubCylY(ctx.W, x, Y + 38, z, 5.05, 0.8, 24, hubC(0xb5b1a9), hubC(0x9a968e), 4.6); }
  ctx.col(x0 - 5, z0 - 5, x0 + 57, z0 + 15.4, Y, Y + 39, 'bld');
  ctx.W.box(x0 - 5, Y + 38.8, z0 - 5, x0 + 57, Y + 43, z0 + 15.4, hubC(0xd8d4cc));
  ctx.add(M.concW, bx(12, 56, 12, x0 + 66, Y + 28, z0 + 5)); ctx.col(x0 + 60, z0 - 1, x0 + 72, z0 + 11, Y, Y + 56, 'bld');
  ctx.add(M.glass, bx(12.1, 1.4, 12.1, x0 + 66, Y + 50, z0 + 5));
  hubBeam(ctx.W, x0 + 66, Y + 46, z0 - 1, x0 + 120, Y + 22, -6945, 3.2, 3.6, hubC(0xc9ccce));   // galerie vers le quai
  hbox(ctx.WM, x0 + 122, Y, -6946, 2, 24, 2, 0, 0x9a9da0); ctx.col(x0 + 121, -6947, x0 + 123, -6945, Y, Y + 24, 'pole');
}
function hubLighthouse(ctx, x, z) {
  const Y = HUB_Y, W = ctx.W;
  W.box(x - 6, Y, z - 6, x + 6, Y + 1, z + 6, hubC(0xa8a49c));
  hubCylY(W, x, Y + 1, z, 2.6, 20, 18, hubC(0xf4f4f0), null, 2.0);
  hubCylY(W, x, Y + 21, z, 2.05, 3, 18, hubC(0xc8262a), null, 2.0);
  W.box(x - 2.8, Y + 24, z - 2.8, x + 2.8, Y + 24.4, z + 2.8, hubC(0x2a2c30));
  ctx.add(ctx.M.glassBlue, cyl(1.5, 1.5, 2.4, 12, x, Y + 25.6, z));
  ctx.add(ctx.M.litW, cyl(0.6, 0.6, 1.2, 10, x, Y + 25.6, z));
  hubCylY(W, x, Y + 26.8, z, 1.7, 1.2, 12, hubC(0xc8262a), hubC(0xc8262a), 0.3);
  ctx.col(x - 2.6, z - 2.6, x + 2.6, z + 2.6, Y, Y + 28, 'bld');
}
function hubBeacon(ctx, x, z, hex) {
  const Y = HUB_Y;
  hubCylY(ctx.W, x, Y, z, 1.4, 9, 12, hubC(hex), null, 1.0); ctx.W.box(x - 1.3, Y + 9, z - 1.3, x + 1.3, Y + 9.3, z + 1.3, hubC(0x2a2c30));
  ctx.add(hex === 0x2e9a4a ? ctx.M.litG : ctx.M.litR, cyl(0.4, 0.4, 0.8, 8, x, Y + 9.8, z));
  ctx.col(x - 1.4, z - 1.4, x + 1.4, z + 1.4, Y, Y + 10, 'pole');
}
/* marina : pontons flottants à catways, voiliers et vedettes amarrés, bateaux de pêche au quai est */
function hubMarina(ctx) {
  const MA = PORT.marina, Y = HUB_Y, W = ctx.W, yp = WATER + 0.55, Rr = rng(6262);
  const sails = [], yachts = [], trawl = [];
  for (let p = 0; p < 4; p++) {
    const x = MA.x0 + 50 + p * 92, z0 = MA.z1 - 2, z1 = MA.z0 + 60;
    W.box(x - 1.3, yp - 0.4, z1, x + 1.3, yp, z0, hubC(0x9a8a72));   // ponton principal
    hubBeam(W, x, Y + 0.2, MA.z1 + 1, x, yp + 0.1, MA.z1 - 14, 1.4, 0.2, hubC(0x8a8f94));   // passerelle articulée
    for (let z = z0 - 18; z > z1 + 6; z -= 5.2) for (const sd of [-1, 1]) {
      W.box(x + sd * 1.3, yp - 0.35, z - 0.45, x + sd * 9.5, yp - 0.05, z + 0.45, hubC(0xa8977d));
      ctx.inst.push({ geo: ctx.G.bollard, mat: ctx.M.metal, list: [[x + sd * 9.3, yp, z, 0.3, 0.6, 0.3, 0, 0x8a8f94]], opts: { shadow: false } });
      if (Rr() < 0.82) { const t = Rr() < 0.72 ? sails : yachts; t.push([x + sd * (t === sails ? 7.2 : 11.5), z - 2.6, sd > 0 ? -Math.PI / 2 : Math.PI / 2]); }
    }
  }
  for (let k = 0; k < 5; k++) trawl.push([MA.x1 - 5, MA.z1 - 20 - k * 26, Math.PI]);
  for (const [t, L] of [['sail', sails], ['yacht', yachts], ['trawler', trawl]]) if (L.length) for (const m of BoatLib.instanced(t, L)) ctx.ch.group.add(m);
  // filets, caisses et casiers sur le quai de pêche
  for (let k = 0; k < 12; k++) hbox(W, MA.x1 + 6 + (k % 4) * 2.2, Y, MA.z1 - 30 - Math.floor(k / 4) * 3, 1.6, 0.8, 1.0, 0, [0x2a6db0, 0xd03a2a, 0xf0c030][k % 3]);
  if (typeof PH_PROPS !== 'undefined') {   // v39 : caisses en bois et fûts (Poly Haven, CC0) sur le quai de pêche
    const cr = [], br = [], Rr = rng(5150);
    for (let k = 0; k < 10; k++) cr.push([MA.x1 + 16 + (k % 2) * 0.9, Y + Math.floor(k / 4) * 0.34, MA.z1 - 28 - (k % 4 > 1 ? 0.45 : 0) - Math.floor(k / 8) * 2, 1, 1, 1, Math.PI / 2 + (Rr() - 0.5) * 0.1, 0xffffff]);
    for (let k = 0; k < 7; k++) br.push([MA.x1 + 18.5 + (k % 3) * 0.62, Y, MA.z1 - 34 - Math.floor(k / 3) * 0.62, 1, 1, 1, Rr() * 6, 0xffffff]);
    ctx.inst.push({ geo: PropLib.geo('ph_crate'), mat: PropLib.phMat('ph_crate'), list: cr, opts: { shadow: true } }, { geo: PropLib.geo('ph_barrel'), mat: PropLib.phMat('ph_barrel'), list: br, opts: { shadow: true } });
  }
  // capitainerie de la marina
  hbox(W, MA.x0 - 60, Y, MA.z1 + 30, 16, 6, 10, 0, 0xf0ebe3); ctx.add(ctx.M.glass, bx(16.1, 1.6, 10.1, MA.x0 - 60, Y + 3.5, MA.z1 + 30)); ctx.col(MA.x0 - 68, MA.z1 + 25, MA.x0 - 52, MA.z1 + 35, Y, Y + 6, 'bld');
}
