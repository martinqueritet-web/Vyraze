// v44 : passants solides (voitures lentes ou rapides, joueur à pied, entre eux) ; conduite naturelle du trafic ; occupants
require('./harness')(`
Math.random=(function(){let s=13;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); Game.enterCar(true); Game.started = true; const v = Game.player; let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
Streamer.update(v.pos.x, v.pos.z, 0, true);
for (let i = 0; i < 300 && Peds.list.length < Peds.target; i++) Peds.trySpawn({ px: v.pos.x, pz: v.pos.z }, Math.random, true);
for (let i = 0; i < 20; i++) Game.tick(1 / 30);
// 1) une voiture avance sur un passant immobile à différentes vitesses
const cam = Game.camera.position;
function ram(speed) {
  const p = Peds.list.find(q => q.state === 'walk' && Math.hypot(q.pos.x - cam.x, q.pos.z - cam.z) < 60) || Peds.list[0];
  p.state = 'idle'; p.t = 99; p.near = true;
  const car = { pos: new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z - 6), vel: new THREE.Vector3(0, 0, speed), yaw: 0, L: 4.5, W: 1.85, mass: 1400 };
  let inside = 0, worst = 0, hits = 0;
  for (let f = 0; f < 150; f++) {
    car.pos.z += speed / 30;
    Peds.update(1 / 30, { px: cam.x, pz: cam.z, dangers: [car], R: Math.random, camFwd: new THREE.Vector3(0, 0, 1), camPos: cam, player: null, horn: false, onPedHit: () => hits++ });
    if (p.state === 'rag') break;
    const lz = p.pos.z - car.pos.z, lx = p.pos.x - car.pos.x;
    if (Math.abs(lz) < 2.25 && Math.abs(lx) < 0.92) { inside++; worst = Math.max(worst, Math.min(2.25 - Math.abs(lz), 0.92 - Math.abs(lx))); }
  }
  return { st: p.state, inside, worst, hits };
}
const r1 = ram(0.8), r2 = ram(3), r3 = ram(9);
ok(r1.inside === 0 && r1.st !== 'rag' && r1.st !== 'down', 'voiture au pas (3 km/h) : le passant est poussé, jamais traversé (' + r1.st + ', ' + r1.inside + ' images dedans)');
ok(r2.inside === 0 && (r2.st === 'down' || r2.st === 'getup' || r2.st === 'flee'), 'à 11 km/h : il tombe et se relève (' + r2.st + ')');
ok(r3.st === 'rag', 'à 32 km/h : renversé et projeté (' + r3.st + ')');
// 2) à pied : on ne traverse plus les passants
Game.exitCar(); for (let i = 0; i < 10; i++) Game.tick(1 / 30);
const q = Peds.list.find(o => o.near && o.state !== 'rag' && o.state !== 'down') || Peds.list[0]; q.state = 'idle'; q.t = 99;
Foot.pos.set(q.pos.x, q.pos.y, q.pos.z - 3);
let minD = 9; for (let f = 0; f < 90; f++) { Foot.move(1 / 30, 0, 1, false, 0, [], []); Peds.update(1 / 30, { px: cam.x, pz: cam.z, dangers: [], R: Math.random, camFwd: new THREE.Vector3(0, 0, 1), camPos: cam, player: Foot.pos, horn: false }); minD = Math.min(minD, Math.hypot(Foot.pos.x - q.pos.x, Foot.pos.z - q.pos.z)); }
ok(minD > 0.4, 'à pied : distance minimale au passant ' + minD.toFixed(2) + ' m (plus de traversée)');
// 3) entre passants
for (let i = 0; i < 300; i++) Game.tick(1 / 30);
let over = 0, pairs = 0; const L = Peds.list.filter(p => p.near && !/rag|down|sit|getup/.test(p.state));
for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { pairs++; if (Math.hypot(L[i].pos.x - L[j].pos.x, L[i].pos.z - L[j].pos.z) < 0.3) over++; }
ok(over <= 1, 'passants qui se chevauchent : ' + over + ' (paires proches examinées ' + pairs + ')');
// 4) trafic : caractères, douceur, changements de voie, clignotants, virages, occupants
Game.enterCar(true); Traffic.target = 160; let lc = 0, lcNoBlink = 0, jerkMax = 0, turnV = [], prof = {}; const prevLane = new Map(), prevAcc = new Map();
for (let f = 0; f < 60 * 30; f++) {
  Game.tick(1 / 30);
  for (const c of Traffic.cars) {
    if (c.mode === 'lane') { const pl = prevLane.get(c); if (pl !== undefined && pl !== c.lane && !(c.blockT < 0)) { lc++; if (!c.blink && !(c.lcHold > 0)) lcNoBlink++; } prevLane.set(c, c.lane); }
    if (c.mode === 'turn') turnV.push(c.v);
    const pa = prevAcc.get(c); if (pa !== undefined && c.acc > -4.4 && pa > -4.4 && c.mode !== 'dyn' && c.v > 0.3 && Math.hypot(c.pos.x - Game.player.pos.x, c.pos.z - Game.player.pos.z) < 175) jerkMax = Math.max(jerkMax, (c.acc - pa) * 30); prevAcc.set(c, c.acc);
  }
}
for (const c of Traffic.cars) prof[c.drv.id] = (prof[c.drv.id] || 0) + 1;
ok(Object.keys(prof).length >= 3, 'caractères de conducteurs : ' + JSON.stringify(prof));
ok(lc > 5 && lcNoBlink === 0, 'changements de voie en 60 s : ' + lc + ', sans clignotant : ' + lcNoBlink);
ok(jerkMax < 7, 'accélérations progressives : à-coup maximal ' + jerkMax.toFixed(2) + ' m/s³ (hors freinage d\\'urgence)');
const tv = turnV.reduce((a, b) => a + b, 0) / Math.max(1, turnV.length);
ok(turnV.length > 50 && tv < 6.2 && tv > 2.5, 'vitesse moyenne dans les virages : ' + (tv * 3.6).toFixed(0) + ' km/h');
Riders.update(1 / 30, Game);
let occ = 0, seatOut = 0; for (const c of Riders.shown) for (const o of c.occ) { occ++; const [lx, , lz] = o.seat; if (Math.abs(lx) > c.W / 2 - 0.15 || Math.abs(lz) > c.L / 2 - 0.4) { seatOut++; console.log('siège', c.type, o.seat, c.W, c.L); } }
ok(Riders.shown.size > 0 && occ >= Riders.shown.size && seatOut === 0, 'occupants visibles : ' + occ + ' dans ' + Riders.shown.size + ' voitures proches, sièges hors habitacle : ' + seatOut);
let drivers = 0, all = 0; for (const c of Traffic.cars) { const o = Riders.occupants(c); if (!o) continue; all++; if (o[0] && o[0].drive) drivers++; }
ok(drivers === all && all > 20, 'chaque voiture a un conducteur : ' + drivers + ' / ' + all);
console.log(fails + ' échec(s)');
`);
