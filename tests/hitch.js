// Profil des à-coups : trajet rapide ville → campagne, temps par frame et par sous-système (côté JS)
require('./harness')(`
  Math.random=(function(){let s=3;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
  const T = {}, wrap = (obj, name, key) => { const f = obj[name]; obj[name] = function(...a) { const t0 = performance.now(); const r = f.apply(this, a); const dt = performance.now() - t0; const e = T[key] || (T[key] = { n: 0, sum: 0, max: 0 }); e.n++; e.sum += dt; e.max = Math.max(e.max, dt); return r; }; };
  wrap(Streamer, 'build', 'chunk.build'); wrap(Streamer, 'buildRegion', 'region.build'); wrap(CarLib, 'get', 'carlib.get');
  wrap(Flora, 'update', 'flora.update'); wrap(CarPool, 'update', 'carpool.update'); wrap(Traffic, 'update', 'traffic.update'); wrap(Peds, 'update', 'peds.update');
  wrap(Police, 'update', 'police.update'); wrap(Police, 'findSpawn', 'police.findSpawn'); wrap(Police, 'add', 'police.add'); wrap(Police, 'heliUpdate', 'police.heli'); wrap(Police, 'render', 'police.render'); if (typeof navPath === 'function') 0; wrap(FarTerrain, 'update', 'farterrain.update'); wrap(Streamer, 'update', 'streamer.update');
  if (typeof World._makePlan === 'function') wrap(World, '_makePlan', 'plan.make');
  Game.init(); Game.enterCar(true); Game.started = true; if (process.env.STREAM) Game.q.stream = +process.env.STREAM;
  if (!process.env.NOPRE) { for (const t in CAR_TYPES) for (const l of [0, 1, 2]) CarLib.get(t, l); for (const t in CAR_TYPES) if (t !== 'bus') CarPool.pool(t); policeLotGeo(); }
  const v = Game.player; Streamer.update(v.pos.x, v.pos.z, 0, true); FarTerrain.update(v.pos.x, v.pos.z, true);
  for (const k in T) T[k] = { n: 0, sum: 0, max: 0 };
  // trajet : avenue vers le nord à vitesse constante (téléportation progressive le long de la route)
  const x = 4 * B - 2.3; let z = 60; const miss = {}; const frames = []; const speed = +(process.env.SPEED || 55);
  const N = +(process.env.FRAMES || 60 * 70);
  for (let i = 0; i < N; i++) {
    z += speed / 60; v.setPose(x, z, 0); v.vel.set(0, 0, speed);
    const t0 = performance.now(); Game.tick(1 / 60); frames.push(performance.now() - t0);
    if (i > 120) { for (const [ahead, lodWant, key] of [[150, 0, 'detail150'], [400, 1, 'any400']]) { const zz = z + ahead, ch = Streamer.chunks.get(Math.floor(x / CHUNK) + ',' + Math.floor(zz / CHUNK)); if (!ch || ch.lod > lodWant) miss[key] = (miss[key] || 0) + 1; } }
  }
  console.log('secteurs manquants devant le joueur (images) :', JSON.stringify(miss), '; construits :', Streamer.stats.built, '; tranche max', Streamer.stats.sliceMax.toFixed(1), 'ms');
  frames.sort((a, b) => a - b);
  const p = (q) => frames[Math.floor(frames.length * q)].toFixed(1);
  console.log('frames', N, 'parcours', ((N / 60) * speed / 1000).toFixed(1), 'km', 'tick ms : médiane', p(0.5), 'p95', p(0.95), 'p99', p(0.99), 'max', frames[frames.length - 1].toFixed(1), '; > 16 ms :', frames.filter(f => f > 16).length, '; > 33 ms :', frames.filter(f => f > 33).length);
  console.log('étapes de secteur (max ms)', JSON.stringify(Object.fromEntries(Object.entries(Streamer.stats.step).map(([k, v]) => [k, +v.toFixed(1)]))));
  for (const k of Object.keys(T).sort((a, b) => T[b].max - T[a].max)) console.log(k.padEnd(18), 'n', String(T[k].n).padStart(5), 'moy', (T[k].sum / Math.max(1, T[k].n)).toFixed(2).padStart(6), 'max', T[k].max.toFixed(1).padStart(6));
`);
