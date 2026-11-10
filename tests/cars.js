// Construction de tous les modèles : triangles, temps, cohérence (roues au sol, dimensions)
require('./harness')(`
  initMaterials && 0;
  const out = [];
  for (const t in CAR_TYPES) {
    for (const hi of [0, 1, 2]) {
      const g = CarLib.get(t, hi), st = CarLib.stats[t + ':' + hi];
      const bb = g.boundingBox, S = CAR_TYPES[t];
      const p = g.attributes.position.array; let nan = 0; for (const v of p) if (!isFinite(v)) nan++;
      out.push(t.padEnd(7) + (' L' + hi) + ' tris ' + String(st.tris).padStart(6) + ' ' + st.ms.toFixed(0).padStart(4) + 'ms  L ' + (bb.max.z - bb.min.z).toFixed(2) + '/' + S.L + ' W ' + (bb.max.x - bb.min.x).toFixed(2) + '/' + S.W + ' H ' + bb.max.y.toFixed(2) + ' ymin ' + bb.min.y.toFixed(3) + (nan ? ' NaN ' + nan : ''));
    }
  }
  console.log(out.join('\\n'));
`);
