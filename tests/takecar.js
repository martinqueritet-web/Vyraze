// Prendre le volant : voiture garée, voiture du trafic, reprise de la supercar ; conduite par modèle
require('./harness')(`
  Game.init(); Game.enterCar(true);
  const v0 = Game.player; let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  Streamer.update(v0.pos.x, v0.pos.z, 0, true);
  // 1) voiture garée la plus proche
  let rec = null, col = null, bd = 1e9;
  for (const [, ch] of Streamer.chunks) for (const c of ch.colliders) if (c.type === 'parked' && c.rec && CAR_TYPES[c.carType]) { const d = Math.hypot(c.x - v0.pos.x, c.z - v0.pos.z); if (d < bd) { bd = d; col = c; } }
  ok(!!col, 'voiture garée trouvée à ' + bd.toFixed(0) + ' m (' + (col && col.carType) + ')');
  Game.player.setPose(col.x + 30, col.z, 0); Game.exitCar();
  const s = Math.sin(col.yaw), c0 = Math.cos(col.yaw);
  Foot.pos.set(col.x + c0 * (col.rec.hw > col.rec.hd ? 0 : 1) * 0 + (col.maxX - col.minX) / 2 + 0.6 + 0, 0, col.z); Foot.pos.x = col.maxX + 0.6;
  let n = PlayerCars.nearest(Game);
  ok(n && n.kind === 'parked', 'candidat : ' + (n && n.kind) + ' — ' + PlayerCars.label(n));
  Game.enterCar();
  ok(Game.mode === 'car' && Game.player !== v0 && Game.car.type === col.carType, 'au volant de ' + Game.car.type);
  ok(col.rec.dead && col.dead, 'la voiture garée a quitté le décor instancié');
  ok(Traffic.cars.some(c => c.pveh === v0), 'la supercar reste dans le monde');
  // conduite : accélération 3 s
  const p = Game.player; const z0 = p.pos.clone();
  for (let i = 0; i < 180; i++) { p.control(1, 0, 0, false, 1/60, null); p.step(1/60); }
  ok(p.speed > 8, Game.car.type + ' : ' + (p.speed * 3.6).toFixed(0) + ' km/h après 3 s');
  for (let i = 0; i < 400 && p.speed > 0.3; i++) { p.control(0, 1, 0, false, 1/60, null); p.step(1/60); }
  // 2) reprendre la supercar
  Game.exitCar();
  const sc = Traffic.cars.find(c => c.pveh === v0);
  Foot.pos.set(sc.pos.x + 2.0, 0, sc.pos.z);
  n = PlayerCars.nearest(Game); ok(n && n.kind === 'left', 'reprise proposée : ' + PlayerCars.label(n));
  Game.enterCar(); ok(Game.player === v0 && !Game.car.mm, 'retour dans la supercar');
  ok(Traffic.cars.filter(c => c.pveh).length === 1, 'la voiture prise est restée garée');
  // 3) voiture du trafic
  for (let i = 0; i < 30; i++) Traffic.trySpawn(Game.player.pos.x, Game.player.pos.z, null, Math.random);
  const tc = Traffic.cars.find(c => !c.pveh && c.type !== 'police' && c.type !== 'bus');
  if (tc) {
    tc.makeDynamic(); tc.vel.set(0, 0, 0); tc.v = 0;
    Game.exitCar(); Foot.pos.set(tc.pos.x + Math.cos(tc.yaw) * (tc.W / 2 + 0.8), 0, tc.pos.z - Math.sin(tc.yaw) * (tc.W / 2 + 0.8));
    const nPeds = Peds.list.length;
    n = PlayerCars.nearest(Game); ok(n && n.kind === 'traffic', 'voiture du trafic : ' + PlayerCars.label(n));
    Game.enterCar(); ok(Game.car.type === tc.type && !Traffic.cars.includes(tc), 'au volant de la voiture du trafic (' + tc.type + ')');
    ok(Peds.list.length >= nPeds, 'le conducteur est descendu (' + (Peds.list.length - nPeds) + ' piéton)');
  }
  // 4) comportement par modèle : 0-100 et vitesse en virage
  const res = [];
  for (const t of ['city', 'hatch', 'sedan', 'suv', 'coupe', 'sport', 'pickup', 'van', 'bus']) {
    const veh = new Vehicle(vehicleSpec(t)); veh.setPose(START.x, START.z, START.yaw);
    let tt = 0; for (; tt < 40 && veh.speed < 27.78; tt += 1/60) { veh.control(1, 0, 0, false, 1/60, null); veh.step(1/60); }
    let vmax = 0; for (let i = 0; i < 60 * 25; i++) { veh.control(1, 0, 0, false, 1/60, null); veh.step(1/60); vmax = Math.max(vmax, veh.speed); }
    res.push(t + ' 0-100 ' + (tt >= 40 ? '>40' : tt.toFixed(1)) + ' s, ' + (vmax * 3.6).toFixed(0) + ' km/h en 25 s');
  }
  console.log(res.join('\\n'));
  console.log(fails + ' échec(s)');
`);
