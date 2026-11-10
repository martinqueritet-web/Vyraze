// Vérifications du monde : voitures garées (sol, bâtiments, chevauchements, chaussée), mobilier, lieux
require('./harness')(`
  Math.random=(function(){let s=7;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
  Game.init(); let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  const spots = [[477, 60], [-1740, -1620], [-3540, -420], [-2460, -2340], [-1740, 1500], [1020, -2820], [-1740, -60]];
  let nP = 0, floatP = 0, inBld = 0, overlap = 0, onRoad = 0, propRoad = 0, nProps = 0, places = 0;
  for (const [x, z] of spots) {
    Streamer.chunks.forEach(ch => Streamer.unload ? 0 : 0);
    Streamer.update(x, z, 0, true);
    for (const [, ch] of Streamer.chunks) {
      if (ch.lod) continue;
      const blds = ch.colliders.filter(c => c.type === 'bld' && c.b && !c.b.parkade);
      const P = ch.parked || [];
      for (let i = 0; i < P.length; i++) {
        const a = P[i]; nP++;
        const g = World.heightAt(a.x, a.z);
        if (a.y < 1 && Math.abs(a.y - g) > 0.05) floatP++;
        for (const b of blds) if (a.x + a.hw - 0.2 > b.minX && a.x - a.hw + 0.2 < b.maxX && a.z + a.hd - 0.2 > b.minZ && a.z - a.hd + 0.2 < b.maxZ) { inBld++; break; }
        for (let j = i + 1; j < P.length; j++) { const o = P[j]; if (Math.abs(o.y - a.y) < 1 && Math.abs(o.x - a.x) < a.hw + o.hw - 0.3 && Math.abs(o.z - a.z) < a.hd + o.hd - 0.3) overlap++; }
        // sur une voie de circulation (hors bande de stationnement) ?
        const r = World.roadAt(a.x, a.z);
        if (r && a.y < 1) { const info = World.roadInfo(r.line, World.cheb(a.x, a.z)); const lat = Math.abs(r.axis === 0 ? a.x - r.line * B : a.z - r.line * B); if (!(info.park > 0 && Math.abs(lat - info.park) < 1.2) && lat < info.w / 2 - 0.3) onRoad++; }
      }
      for (const c of ch.colliders) if (c.type === 'prop' || c.type === 'pole') { nProps++; const cx = (c.minX + c.maxX) / 2, cz = (c.minZ + c.maxZ) / 2; const r = World.roadAt(cx, cz); if (r) { const info = World.roadInfo(r.line, r.axis === 0 ? World.cheb(r.line * B, cz) : World.cheb(cx, r.line * B)); const lat = Math.abs(r.axis === 0 ? cx - r.line * B : cz - r.line * B); if (lat < info.w / 2 - 0.4) propRoad++; } }
      places += ch.pois.filter(p => p.t !== 'station').length;
    }
  }
  ok(floatP === 0, 'voitures garées posées au sol : ' + (nP - floatP) + '/' + nP);
  ok(inBld === 0, 'voitures garées dans un bâtiment : ' + inBld);
  ok(overlap === 0, 'voitures garées qui se chevauchent : ' + overlap);
  ok(onRoad === 0, 'voitures garées sur une voie de circulation : ' + onRoad);
  ok(propRoad === 0, 'mobilier/poteaux sur la chaussée : ' + propRoad + ' sur ' + nProps);
  ok(places > 5, 'lieux identifiés chargés (garages, concessions, commerces…) : ' + places);
  // modèles de voitures : roues au sol, aucune valeur invalide
  let bad = 0; for (const t in CAR_TYPES) for (const l of [0, 1, 2]) { const g = CarLib.get(t, l); g.computeBoundingBox(); if (g.boundingBox.min.y < -0.01 || g.boundingBox.min.y > 0.03) bad++; for (const v of g.attributes.position.array) if (!isFinite(v)) { bad++; break; } }
  ok(bad === 0, 'modèles de voitures (14 × 3 niveaux) : roues au sol, géométrie valide');
  console.log(fails + ' échec(s)');
`);
