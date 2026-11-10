/* =====================================================================
   Module 04f : bord de mer (créations originales)
   - palmiers (tronc annelé courbé, palmes retombantes) instanciés
   - promenade du front de mer : dallage, balustrade blanche, palmiers,
     bancs, réverbères, accès à la plage
   - plage : parasols de couleur, serviettes, postes de secours, filets de
     beach-volley, cabines, passerelles en bois, douches
   - mer : ponton sur pilotis, bateaux au mouillage, bouées
   - côte naturelle hors de la ville : rochers et pins
   ===================================================================== */
const Coast = {
  ready: false,
  initGeo() {
    if (this.ready) return; this.ready = true;
    // palmier : 9 tronçons légèrement courbés + 11 palmes de 4 segments + noix de coco
    const W = new RuralWriter();
    let x = 0, y = 0;
    const bark = (k) => archCol(k & 1 ? 0x8a7458 : 0x9c8466, 1);
    for (let k = 0; k < 9; k++) { const nx = x + 0.05 + k * 0.012, ny = y + 0.92; W.beam(x, y, 0, nx, ny, 0, 0.36 - k * 0.018, bark(k)); x = nx; y = ny; }
    const top = [x, y, 0];
    for (let f = 0; f < 11; f++) {
      const a = f / 11 * Math.PI * 2 + (f & 1) * 0.2, len = 3.1 + (f % 3) * 0.35, droop = 0.55 + (f % 4) * 0.12;
      let px = top[0], py = top[1], pz = top[2];
      for (let s = 1; s <= 4; s++) {
        const t = s / 4, r = len * t, qx = top[0] + Math.cos(a) * r, qz = top[2] + Math.sin(a) * r, qy = top[1] + 0.5 * t - droop * t * t * 2.2;
        const g = archCol(s < 3 ? 0x3f6b2a : 0x557d33, 0.9 + (f % 3) * 0.06);
        // palme : ruban large (feuillage) porté par la nervure
        const wdt = 0.55 * (1 - t * 0.6), ex = -Math.sin(a) * wdt, ez = Math.cos(a) * wdt;
        W._q([px - ex, py, pz - ez], [qx - ex * 0.8, qy, qz - ez * 0.8], [qx + ex * 0.8, qy, qz + ez * 0.8], [px + ex, py, pz + ez], g);
        W._q([px + ex, py - 0.01, pz + ez], [qx + ex * 0.8, qy - 0.01, qz + ez * 0.8], [qx - ex * 0.8, qy - 0.01, qz - ez * 0.8], [px - ex, py - 0.01, pz - ez], g);
        px = qx; py = qy; pz = qz;
      }
    }
    for (let k = 0; k < 4; k++) { const a = k * 1.7; W.obox(top[0] + Math.cos(a) * 0.22, top[1] - 0.45, Math.sin(a) * 0.22, 0.2, 0.22, 0.2, a, archCol(0x5a4a2a, 1)); }
    GeoLib.palm = W.build();
    M.palm = std({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
    M.promenade = std({ map: Tex.sidewalk, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    M.boatHull = std({ vertexColors: true, roughness: 0.45, metalness: 0.1 });
  },
  /* le secteur touche-t-il la côte ? */
  near(x0, z0) { const c = World.coastZ(x0 + CHUNK / 2); return z0 + CHUNK > c - 200 && z0 < c + 700; },
  *build(ch, x0, z0, lod, R, trees, CB) {
    if (!this.ready) this.initGeo();
    if (!this.near(x0, z0)) return;
    const full = lod === 0, H = (x, z) => World.terrainFlat(x, z);
    const W = new RuralWriter(), PW = new PatchWriter(), palms = [], paras = [];
    const col = (h, k = 1) => archCol(h, k);
    const town = Math.abs(x0 + CHUNK / 2 - C2.x) < C2.hx + 900;   // plage aménagée devant la ville
    const roadW = (x) => World.roadInfo(COAST_Z / B, World.urb(x, COAST_Z)).w;
    // ---- promenade du front de mer (le long de la route côtière) ----
    if (town && COAST_Z >= z0 - 30 && COAST_Z < z0 + CHUNK + 30) {
      for (let x = Math.ceil(x0 / 6) * 6; x < x0 + CHUNK; x += 6) {
        const zr = COAST_Z + roadW(x) / 2 + 0.2, za = Math.ceil(zr / 6) * 6, zb = za + 6;
        if (zb > World.coastZ(x) - 20) continue;
        PW.grid(x, za, x + 6, zb, 6, H, 0.08, 4);
      }
      yield 'cp';
      if (full) for (let x = Math.ceil(x0 / 14) * 14; x < x0 + CHUNK; x += 14) {
        const zr = COAST_Z + roadW(x) / 2, zp = Math.ceil(zr / 6) * 6 + 6.6, y = H(x, zp - 2);
        if (zp > World.coastZ(x) - 18) continue;
        palms.push([x, H(x, zr + 2.5) - 0.05, zr + 2.5, 0.9 + R() * 0.25, 0.9 + R() * 0.25, 0.9 + R() * 0.25, R() * 6.28]);
        CB.col(ch, x - 0.25, zr + 2.25, x + 0.25, zr + 2.75, y, y + 8, 'tree');
        // balustrade blanche côté plage (poteaux + main courante), ouverte tous les 56 m pour descendre à la plage
        if (Math.round(x / 14) % 4 !== 0) {
          for (let k = 0; k < 7; k++) { const px = x + k * 2; W.box(px - 0.06, y, zp - 0.06, px + 0.06, y + 0.95, zp + 0.06, col(0xf2f0ea)); }
          W.box(x - 0.1, y + 0.9, zp - 0.09, x + 14, y + 1.0, zp + 0.09, col(0xf2f0ea)); W.box(x, y + 0.45, zp - 0.03, x + 14, y + 0.5, zp + 0.03, col(0xf2f0ea));
          CB.col(ch, x, zp - 0.15, x + 14, zp + 0.15, y - 0.5, y + 1.1, 'wall');
        } else {
          // escalier et passerelle en bois vers l'eau
          const wz = World.coastZ(x) - 4;
          for (let z = zp; z < wz; z += 1.2) { const h2 = H(x + 1, z); W.box(x - 0.2, h2 - 0.05, z, x + 2.2, h2 + 0.08, z + 1.1, col(0x9a7a52, 0.9 + ((z * 7) & 1) * 0.1)); }
        }
        if (Math.round(x / 14) % 2 === 0) { W.box(x + 6, y, zp - 1.6, x + 7.8, y + 0.45, zp - 1.1, col(0x6a4a2a)); W.box(x + 6, y + 0.45, zp - 1.15, x + 7.8, y + 0.9, zp - 1.05, col(0x6a4a2a)); }   // banc
        if (Math.round(x / 14) % 3 === 1) { W.box(x + 3 - 0.07, y, zr + 1.0 - 0.07, x + 3 + 0.07, y + 4.6, zr + 1.0 + 0.07, col(0x2a3a3a)); W.obox(x + 3, y + 4.6, zr + 1.0, 0.35, 0.4, 0.35, 0, col(0xf6e8c0)); CB.col(ch, x + 2.9, zr + 0.9, x + 3.1, zr + 1.1, y, y + 4.8, 'pole'); }
      }
    }
    yield 'cb';
    // ---- plage ----
    if (full) {
      const PCOL = [0xd2382a, 0x1d5fbf, 0xf2c94c, 0x2f8f6a, 0xf2f2ee, 0xe07a2a, 0x7a2a5a];
      for (let gx = Math.ceil(x0 / 7) * 7; gx < x0 + CHUNK; gx += 7) {
        const cz = World.coastZ(gx);
        for (let z = COAST_Z + 16; z < cz - 6; z += 8) {
          if (z < z0 || z >= z0 + CHUNK) continue;
          const r = hash2(gx, Math.round(z), 811);
          if (!town && r > 0.08) continue;
          const xx = gx + (hash2(gx, Math.round(z), 812) - 0.5) * 4, zz = z + (hash2(gx, Math.round(z), 813) - 0.5) * 3, y = H(xx, zz);
          if (r < 0.3) {   // parasol + serviette
            paras.push([xx, y - 0.05, zz, 1, 1, 1, r * 20, PCOL[Math.floor(r * 70) % PCOL.length]]);
            const tw = 0.8, tl = 1.8, c = col(PCOL[Math.floor(r * 113) % PCOL.length], 0.95);
            W.obox(xx + 0.9, y - 0.02, zz + 0.6, tw, 0.03, tl, r * 3, c);
            if (r < 0.2) W.obox(xx - 0.9, y - 0.02, zz + 0.4, tw, 0.03, tl, r * 5, col(PCOL[Math.floor(r * 211) % PCOL.length], 0.95));
          } else if (r < 0.34) {   // transat
            W.obox(xx, y, zz, 0.6, 0.35, 1.8, 0, col(0xf2f0ea)); W.obox(xx, y + 0.35, zz - 0.7, 0.6, 0.6, 0.1, 0, col(0xf2f0ea));
          }
        }
        // poste de secours tous les 300 m
        if (town && Math.abs(mod(gx, 300) - 150) < 3.5) {
          const zz = (COAST_Z + cz) / 2 + 5, y = H(gx, zz);
          if (zz > z0 && zz < z0 + CHUNK) {
            for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) W.box(gx + a * 1.1 - 0.08, y - 0.3, zz + b * 1.1 - 0.08, gx + a * 1.1 + 0.08, y + 2.2, zz + b * 1.1 + 0.08, col(0xf2f0ea));
            W.box(gx - 1.4, y + 2.2, zz - 1.4, gx + 1.4, y + 2.35, zz + 1.4, col(0xb08a5a)); W.box(gx - 1.2, y + 2.35, zz - 1.2, gx + 1.2, y + 4.2, zz + 1.2, col(0xd2382a)); W.pyramid(gx, y + 4.2, zz, 3.0, 0.9, col(0xf2f0ea));
            W.beam(gx + 1.4, y + 4.2, zz, gx + 1.4, y + 7.0, zz, 0.06, col(0xdddddd)); W.box(gx + 1.45, y + 6.2, zz - 0.02, gx + 2.4, y + 6.8, zz + 0.02, col(0xd2382a));
            CB.col(ch, gx - 1.5, zz - 1.5, gx + 1.5, zz + 1.5, y - 0.3, y + 4.5, 'wall');
          }
        }
        // filet de beach-volley
        if (town && Math.abs(mod(gx + 90, 420) - 210) < 3.5) {
          const zz = (COAST_Z + cz) / 2 - 8, y = H(gx, zz);
          if (zz > z0 && zz < z0 + CHUNK) { for (const s of [-4.5, 4.5]) W.box(gx - 0.05, y, zz + s - 0.05, gx + 0.05, y + 2.5, zz + s + 0.05, col(0xdddddd)); W.box(gx - 0.02, y + 1.6, zz - 4.5, gx + 0.02, y + 2.45, zz + 4.5, col(0x222222, 0.6)); }
        }
      }
      yield 'cs';
      // ---- ponton sur pilotis et bateaux ----
      if (town) {
        const px = C2.x + 160, zs = World.coastZ(px) - 10, ze = zs + 140;
        if (px >= x0 && px < x0 + CHUNK) {
          for (let z = Math.max(zs, z0); z < Math.min(ze, z0 + CHUNK); z += 1.0) W.box(px - 2, WATER + 1.6, z, px + 2, WATER + 1.75, z + 0.92, col(0x9a7a52, 0.9 + (Math.round(z) & 1) * 0.12));
          for (let z = Math.ceil(Math.max(zs, z0) / 6) * 6; z < Math.min(ze, z0 + CHUNK); z += 6) for (const s of [-1.9, 1.9]) { W.box(px + s - 0.15, WATER - 6, z - 0.15, px + s + 0.15, WATER + 1.65, z + 0.15, col(0x5a4a3a)); W.box(px + s - 0.05, WATER + 1.75, z - 0.05, px + s + 0.05, WATER + 2.75, z + 0.05, col(0xf2f0ea)); }
          for (const s of [-1.95, 1.95]) W.box(px + s - 0.04, WATER + 2.65, Math.max(zs, z0), px + s + 0.04, WATER + 2.75, Math.min(ze, z0 + CHUNK), col(0xf2f0ea));
          for (const s of [-1, 1]) CB.col(ch, px + s * 2 - 0.1, Math.max(zs, z0), px + s * 2 + 0.1, Math.min(ze, z0 + CHUNK), WATER, WATER + 2.8, 'wall');
        }
        for (let k = 0; k < 6; k++) {
          const bxp = x0 + hash2(ch.cx, ch.cz * 7 + k, 820) * CHUNK, bzp = World.coastZ(bxp) + 120 + hash2(ch.cx, ch.cz + k, 821) * 400;
          if (bzp < z0 || bzp >= z0 + CHUNK || hash2(ch.cx + k, ch.cz, 822) > 0.45) continue;
          const yaw = hash2(k, ch.cx, 823) * 6.28, L2 = 7 + hash2(k, ch.cz, 824) * 6, hc = pick(R, [0xf4f4f0, 0xf0f0ea, 0x1d3f6a, 0xd2382a]);
          W.obox(bxp, WATER - 0.6, bzp, 2.4, 1.3, L2, yaw, col(hc)); W.obox(bxp + Math.sin(yaw) * 0.4, WATER + 0.7, bzp + Math.cos(yaw) * 0.4, 1.8, 1.0, L2 * 0.38, yaw, col(0xf2f0ea));
          if (L2 > 10) W.beam(bxp, WATER + 0.7, bzp, bxp, WATER + 9, bzp, 0.1, col(0xdddddd));
        }
        // ligne de bouées délimitant la baignade
        for (let x = Math.ceil(x0 / 12) * 12; x < x0 + CHUNK; x += 12) { const z = World.coastZ(x) + 70; if (z > z0 && z < z0 + CHUNK) W.obox(x, WATER - 0.15, z, 0.45, 0.45, 0.45, 0, col(x % 24 ? 0xffd21a : 0xd2382a)); }
      } else {
        // côte sauvage : rochers sur le rivage, pins
        for (let k = 0; k < 18; k++) {
          const x = x0 + R() * CHUNK, cz = World.coastZ(x), z = cz - 30 + R() * 40;
          if (z < z0 || z >= z0 + CHUNK) continue;
          const s2 = 0.6 + R() * 2.2, y = H(x, z); W.obox(x, y - s2 * 0.4, z, s2 * 1.4, s2, s2 * 1.1, R() * 6, col(0x7a746c, 0.85 + R() * 0.3));
        }
      }
    }
    // ---- palmiers (aussi sur la côte naturelle, mêlés aux pins) ----
    if (full && !town) for (let k = 0; k < 6; k++) { const x = x0 + R() * CHUNK, cz = World.coastZ(x), z = cz - 70 - R() * 120; if (z < z0 || z >= z0 + CHUNK) continue; const y = H(x, z); if (y < WATER + 1) continue; palms.push([x, y - 0.05, z, 0.8 + R() * 0.4, 0.8 + R() * 0.4, 0.8 + R() * 0.4, R() * 6.28]); }
    yield 'cm';
    W.dezfight(); yield 'dzc';
    const g1 = W.build(); if (g1) CB._mesh(ch, g1, M.arch, true);
    const g2 = PW.build(); if (g2) CB._mesh(ch, g2, M.promenade, false, true);
    CB._inst(ch, GeoLib.palm, M.palm, palms, { shadow: true, cy: 6, r: 300 });
    CB._inst(ch, GeoLib.parasol, M.parasol, paras, { shadow: true, cy: 1, r: 300 });
    // pas d'arbres sur la plage ni dans la mer
    for (let q = trees.length - 1; q >= 0; q--) { const t = trees[q]; if (t.z > World.coastZ(t.x) - 95) trees.splice(q, 1); }
  },
};
