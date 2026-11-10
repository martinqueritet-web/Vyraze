// Dégâts de carrosserie localisés (v24) : bosses au point de choc, côté touché, feux, pare-chocs, santé, pannes, police, réparation.
require('./harness')(`
Game.init(); Career.s.money += 1e6; for (let i = 0; i < 40; i++) CrashLib.idle(0.3); let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
for (let i=0;i<30;i++) Game.tick(1/30);
const G = Game, v = G.player; let sumSedan0 = 0; for (const x of CarLib.get('sedan', 0).attributes.position.array) sumSedan0 += x;
const maxOff = (D) => { let m = 0; if (!D || !D.cr || !D.cr.recs) return 0; for (const r of D.cr.recs) for (let i = 0; i < r.off.length; i += 3) m = Math.max(m, Math.hypot(r.off[i], r.off[i + 1], r.off[i + 2])); return m; };
const sum = (g) => Crash.summary(g.userData.dmg);
const fw = (yaw) => ({ x: Math.sin(yaw), z: Math.cos(yaw) }), lf = (yaw) => ({ x: Math.cos(yaw), z: -Math.sin(yaw) });
const car = (type, x, z, yaw) => { const c = new TrafficCar(type, 0x2a5fd6); c.pos.set(x, World.heightAt(x, z), z); c.yaw = yaw; c.mode = 'dyn'; c.parked = true; c.keep = true; Traffic.add(c); c.mesh.position.copy(c.pos); c.mesh.rotation.set(0, yaw, 0); return c; };
const settle = (n) => { for (let i = 0; i < n; i++) { Input.keys = {}; Game.tick(1/60); } };
// place libre : une ligne droite de route
const sn = Traffic.snapRoad(v.pos.x + 300, v.pos.z + 300); const yaw0 = laneYaw(sn.axis, 1);
const base = sn.axis === 0 ? { x: sn.line * B - 2.3, z: sn.s } : { x: sn.s, z: sn.line * B + 2.3 };
const clearRoad = () => { for (const c of Traffic.cars.slice()) Traffic.remove(c); for (const u of Police.units.slice()) Police.remove(u); Wanted.clear && Wanted.clear(''); };
const place = (yaw, sp) => { v.setPose(base.x, base.z, yaw); v.vel.set(Math.sin(yaw) * sp, 0, Math.cos(yaw) * sp); v.health = 100; };

// 1) choc avant à 58 km/h contre une berline arrêtée
clearRoad(); place(yaw0, 16);
const f = fw(yaw0), c1 = car('sedan', base.x + f.x * 9, base.z + f.z * 9, yaw0);
const t0 = performance.now(); settle(60); const ms = performance.now() - t0;
const sp = sum(G.car.root), sc = sum(c1.mesh);
console.log('ta voiture', JSON.stringify(sp), 'berline', JSON.stringify(sc), 'santé', v.health.toFixed(0));
ok(sp && sp.zone[0] + sp.zone[1] > 0.3 && sp.zone[0] + sp.zone[1] > 3 * (sp.zone[2] + sp.zone[3] + sp.zone[4] + sp.zone[5]), 'choc avant : seul l\\'avant de ta voiture est abîmé');
ok(sc && sc.zone[4] + sc.zone[5] > 0.3 && sc.zone[0] + sc.zone[1] < 0.05, 'la berline percutée est abîmée à l\\'arrière seulement');
const oP = maxOff(G.car.root.userData.dmg), oC = maxOff(c1.mesh.userData.dmg);
ok(oP > 0.05 && oP <= 0.41 && oC > 0.05, 'tôle enfoncée : ' + (oP * 100).toFixed(0) + ' cm (toi), ' + (oC * 100).toFixed(0) + ' cm (berline), plafond 40 cm');
ok(c1.mm.dgeo && c1.mm.mesh.geometry === c1.mm.dgeo && c1.mm.dgeo !== CarLib.get('sedan', 0), 'la berline a sa propre géométrie (les autres berlines restent intactes)');
ok(sc.lamps > 0, 'feux arrière de la berline cassés (' + sc.lamps + ')');
ok(v.health < 92, 'santé de ta voiture : ' + v.health.toFixed(0) + ' %');
// les sommets d'une autre berline (partagés) n'ont pas bougé
{ const g = CarLib.get('sedan', 0), D = c1.mesh.userData.dmg, r = D.cr.recs[0], T = CrashLib.map.get(g); let cs = 0; for (const x of g.attributes.position.array) cs += x; let ct = 0; for (const x of T.attributes.position.array) ct += x; let co = 0; for (const x of r.orig) co += x;
  ok(Math.abs(cs - sumSedan0) < 1e-3 && Math.abs(ct - co) < 1e-2 && r.geo !== T && r.base === g, 'géométries partagées intactes (modèle et version subdivisée)'); }
// position du choc : les sommets déplacés sont à l'avant de la supercar (z > 0)
{ const D = G.car.root.userData.dmg; let zs = 0, n = 0; for (const r of D.cr.recs) for (let i = 0; i < r.n; i++) { const o = i * 3; if (Math.hypot(r.off[o], r.off[o + 1], r.off[o + 2]) > 0.02) { zs += r.orig[o + 2]; n++; } } ok(n > 50 && zs / n > 1.2, 'bosse à l\\'endroit du choc : ' + n + ' sommets déplacés, z moyen ' + (zs / n).toFixed(2) + ' m (avant)'); }

// 2) choc sur le côté droit : une voiture arrive par la droite
clearRoad(); Tuning.repair(G); place(yaw0, 0);
const L = lf(yaw0), c2 = car('suv', base.x - L.x * 6, base.z - L.z * 6, Math.atan2(L.x, L.z));   // regarde vers ta voiture
c2.vel.set(L.x * 13, 0, L.z * 13);
settle(60);
const s2 = sum(G.car.root); console.log('côté droit', JSON.stringify(s2));
ok(s2 && s2.zone[3] > 0.25 && s2.zone[3] > 2 * Math.max(s2.zone[2], s2.zone[0], s2.zone[4]), 'choc par la droite : le flanc droit est enfoncé (MD ' + (s2 && s2.zone[3]) + ', MG ' + (s2 && s2.zone[2]) + ')');
{ const D = G.car.root.userData.dmg; let xs = 0, n = 0; for (const r of D.cr.recs) for (let i = 0; i < r.n; i++) { const o = i * 3; if (Math.hypot(r.off[o], r.off[o + 1], r.off[o + 2]) > 0.02) { xs += r.orig[o]; n++; } } ok(n > 30 && xs / n < -0.5, 'sommets déplacés côté droit (x moyen ' + (xs / n).toFixed(2) + ')'); }
const s2c = sum(c2.mesh); ok(s2c && s2c.zone[0] + s2c.zone[1] > 0.2, 'le SUV est abîmé à l\\'avant');

// 3) grosse vitesse, chocs répétés : pare-chocs qui tombe, circulation en panne
clearRoad(); Tuning.repair(G);
const c3 = car('hatch', base.x + f.x * 10, base.z + f.z * 10, yaw0 + Math.PI);
let fell = false;
for (let k = 0; k < 6 && !(c3.broken && fell); k++) { place(yaw0, 22); c3.pos.set(base.x + f.x * 10, c3.pos.y, base.z + f.z * 10); c3.vel.set(0, 0, 0); c3.w = 0; c3.yaw = yaw0 + Math.PI; settle(50); const s = sum(c3.mesh); fell = s && s.fell[0] === 1; }
const s3 = sum(c3.mesh); console.log('citadine', JSON.stringify(s3), 'débris', Crash.debris.list.length);
ok(fell, 'pare-chocs avant de la citadine arraché après des chocs répétés');
ok(c3.broken && s3.hp === 0, 'citadine en panne (santé 0, elle ne repart plus)');
ok(Crash.debris.list.length > 3, 'débris sur la route (' + Crash.debris.list.length + ')');

// 4) ta voiture en panne : plus d'accélération, la dépanneuse la relance
clearRoad(); place(yaw0, 0); v.health = 0; settle(5);
ok(v.eng === 0, 'moteur hors d\\'usage à 0 % (puissance ' + v.eng + ')');
for (let i = 0; i < 120; i++) { Input.keys = { KeyW: true }; Game.tick(1/60); } Input.keys = {};
ok(v.speed < 1, 'en panne, la voiture n\\'avance pas (' + (v.speed * 3.6).toFixed(1) + ' km/h)');
G.recover(); settle(3); ok(v.health > 0 && v.eng > 0, 'dépanneuse : moteur relancé (santé ' + v.health + ', puissance ' + v.eng.toFixed(2) + ')');
// moteur faible : accélère moins bien
{ const t = (hp) => { place(yaw0, 0); v.health = hp; Crash.live.add(G.car.root.userData.dmg); settle(2); for (let i = 0; i < 90; i++) { Input.keys = { KeyW: true }; Game.tick(1/60); } Input.keys = {}; return v.speed; }; const a = t(100), b = t(20); ok(b < a * 0.8, 'voiture très abîmée : accélère moins (1,5 s : ' + (a * 3.6).toFixed(0) + ' km/h neuve, ' + (b * 3.6).toFixed(0) + ' km/h à 20 %)'); }

// 5) réparation au garage : tout redevient neuf
const cost = Tuning.repairCost(v); Career.s.money += 100000;
Tuning.repair(G);
const D5 = G.car.root.userData.dmg; let back = true; { const SH = G.car.body.children[0].geometry.attributes.position.array; }
ok(!D5 && v.health === 100 && (v.eng === 1 || v.eng === undefined), 'réparation : carrosserie et moteur à neuf (coût ' + cost + ' €)');

// 6) police : une voiture de police détruite reste sur place
clearRoad(); place(yaw0, 18);
const u = Police.add(new PoliceUnit(base.x + f.x * 10, base.z + f.z * 10, yaw0 + Math.PI)); u.mode = 'parked'; u.veh.health = 6;
settle(60);
const wreck = Traffic.cars.find(c => c.kind === 'wreck');
ok(!Police.units.includes(u) && wreck && wreck.broken, 'voiture de police hors d\\'usage : retirée de la poursuite, épave sur la route');
ok(wreck && sum(wreck.mesh) && sum(wreck.mesh).dents > 0, 'l\\'épave de police est cabossée');

// 7) voiture garée percutée
clearRoad(); Tuning.repair(G);
{ const cand = []; for (const [, ch] of Streamer.chunks) if (ch.parked) for (const r of ch.parked) { if (!r.dead) cand.push([Math.hypot(r.x - base.x, r.z - base.z), r]); }
  cand.sort((a, b) => a[0] - b[0]); let pc = null, best = null;
  // v45 : on essaie les plus proches tant que l'approche est bouchée (horodateur, borne devant la voiture visée)
  for (let k = 0; k < 6 && !pc && k < cand.length; k++) { clearRoad(); Tuning.repair(G); best = cand[k][1]; if (best.dead) continue; const yaw = best.yaw, f7 = fw(yaw); v.setPose(best.x - f7.x * 9, best.z - f7.z * 9, yaw); v.vel.set(f7.x * 14, 0, f7.z * 14); settle(50);
    pc = Traffic.cars.find(c => c.parked && Math.hypot(c.pos.x - best.x, c.pos.z - best.z) < 10 && c.mesh.userData.dmg) || null; }
  ok(pc && sum(pc.mesh) && sum(pc.mesh).dents > 0, 'voiture garée percutée (' + (best ? best.type : '?') + ') : cabossée (' + (pc ? JSON.stringify(sum(pc.mesh).zone) : 'aucune') + ')'); }

// 8) prendre une voiture abîmée : elle reste abîmée, et ta voiture du monde se cabosse aussi
clearRoad(); place(yaw0, 0);
{ const c8 = car('sedan', base.x + f.x * 6, base.z + f.z * 6, yaw0); const D8 = Crash.stateOf(Crash.visOf(G, c8), c8); D8.cr.hp = 35; Game.mode = 'foot';
  PlayerCars.take(G, { kind: 'traffic', car: c8 });
  ok(G.player.health === 35, 'voiture prise : sa santé suit (' + G.player.health + ' %)');
  const sn2 = Traffic.snapRoad(G.player.pos.x, G.player.pos.z); const vv = G.player; vv.vel.set(f.x * 15, 0, f.z * 15); const c9 = car('van', vv.pos.x + f.x * 9, vv.pos.z + f.z * 9, yaw0); settle(50);
  const s8 = sum(G.car.mm.group); ok(s8 && s8.zone[0] + s8.zone[1] > 0.2 && G.car.mm.mesh.geometry === G.car.mm.dgeo, 'berline conduite : cabossée à l\\'avant'); }

// 9) coût d'une déformation (modèle courant, ~20 000 sommets)
{ const c10 = car('suv2', base.x + 40, base.z + 40, 0), D = Crash.stateOf(Crash.visOf(G, c10), c10); const t1 = performance.now(); for (let k = 0; k < 10; k++) Crash.dent(D, { x: 0.9, y: 0.5, z: 0.5, dx: -1, dz: 0, wdx: -1, wdz: 0, s: 0.6 }); const t = (performance.now() - t1) / 10; console.log('déformation', t.toFixed(2), 'ms'); ok(t < 12, 'une déformation : ' + t.toFixed(2) + ' ms (calculée une seule fois, au choc)'); }
console.log('1 s de jeu avec le choc : ' + ms.toFixed(0) + ' ms');
console.log(fails+' échec(s)');
`);
