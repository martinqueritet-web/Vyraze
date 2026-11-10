// Personnages : variété mesurée, comportements (marche, attente, traversée, conversation, entrée/sortie de bâtiments), aucun dans les murs
require('./harness')(`
  Math.random=(function(){let s=11;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
  Game.init(); Game.enterCar(true); Game.started = true; const v = Game.player; let fails = 0;
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  Streamer.update(v.pos.x, v.pos.z, 0, true);
  for (let i = 0; i < 200 && Peds.list.length < Peds.target; i++) Peds.trySpawn({ px: v.pos.x, pz: v.pos.z }, Math.random, true);
  const seen = new Map(), states = {}; let inBld = 0, onRoad = 0, samples = 0;
  for (let f = 0; f < 60 * 120; f++) {
    Game.tick(1 / 60);
    if (f % 30) continue;
    for (const p of Peds.list) {
      const a = p.app; seen.set(p.uid, [a.top, a.bottom, a.hair, a.hairStyle, a.hat, a.skin, a.shoes, a.coat, a.skirt, a.glasses].join('|'));
      states[p.state] = (states[p.state] || 0) + 1; samples++;
      if (p.state === 'walk' && World.roadAt(p.pos.x, p.pos.z)) onRoad++;
      Collide.query(p.pos.x, p.pos.z, 0.5, _cq); if (_cq.some(c => c.type === 'bld' && p.pos.x > c.minX + 0.05 && p.pos.x < c.maxX - 0.05 && p.pos.z > c.minZ + 0.05 && p.pos.z < c.maxZ - 0.05)) inBld++;
    }
  }
  const sigs = [...seen.values()], uniq = new Set(sigs).size;
  ok(uniq / sigs.length > 0.97, 'tenues distinctes : ' + uniq + ' / ' + sigs.length + ' personnes vues (' + (100 * uniq / sigs.length).toFixed(1) + ' %)');
  const pc = (k) => (100 * (states[k] || 0) / samples).toFixed(1) + ' %';
  ok(Object.keys(states).length >= 5, 'comportements observés : ' + Object.keys(states).map(k => k + ' ' + pc(k)).join(', '));
  ok(Peds.stats.entered > 3 && Peds.stats.exited >= 3, 'entrées dans les bâtiments : ' + Peds.stats.entered + ', sorties : ' + Peds.stats.exited + ' en 2 min');
  ok(inBld === 0, 'personnes dans un bâtiment : ' + inBld);
  ok(onRoad === 0, 'personnes marchant sur la chaussée : ' + onRoad);
  const apps = Peds.list.map(p => p.app); const frac = (f) => (100 * apps.filter(f).length / apps.length).toFixed(0) + ' %';
  console.log('accessoires : bonnet/casquette ' + frac(a => a.hat) + ', lunettes ' + frac(a => a.glasses) + ', écharpe ' + frac(a => a.scarf) + ', capuche ' + frac(a => a.hood) + ', veste ouverte ' + frac(a => a.open) + ', manteau ' + frac(a => a.coat) + ', robe/jupe ' + frac(a => a.skirt) + ', sac/sac à dos ' + frac(a => a.bag || a.backpack));
  console.log('rendu : ' + Peds.list.filter(p => p.near).length + ' personnes en modèle complet, ' + Peds.list.filter(p => !p.near).length + ' en modèle allégé');
  console.log(fails + ' échec(s)');
`);
