// v32 : sons de moteur — un moteur par modèle, régime du trafic, choix des voitures entendues
require('./harness')(`
Game.init(); Game.started = true; let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const types = Object.keys(CAR_TYPES).concat(['police', 'super']); const miss = types.filter(t => !ENG_PROFILES[ENG_OF_TYPE[t]]);
ok(miss.length === 0, 'chaque modèle a son moteur (' + types.length + ' modèles) ' + miss.join(','));
const kinds = new Set(types.map(t => ENG_OF_TYPE[t])); ok(kinds.size >= 8, 'architectures différentes : ' + [...kinds].join(', '));
ok(ENG_OF_TYPE.super === 'v12' && ENG_OF_TYPE.bus === 'd6' && ENG_OF_TYPE.city === 'i3' && ENG_OF_TYPE.coupe === 'v8' && ENG_OF_TYPE.van === 'd4', 'supercar V12, bus diesel, citadine 3 cylindres, coupé V8, utilitaire diesel');
// régime du trafic : reste dans la plage, change de rapport en accélérant
let okR = true, shifts = 0, last = 0; for (let s = 0; s < 40; s += 0.5) { const e = trafficRpm('sedan', s); if (e.rpm < 700 || e.rpm > 3600) okR = false; if (e.gear !== last) { shifts++; last = e.gear; } }
const b = trafficRpm('bus', 12).rpm; ok(okR && shifts >= 4 && b < 2100, 'régime simulé du trafic : ' + shifts + ' passages de rapport, bus à ' + Math.round(b) + ' tr/min');
// voitures entendues : les plus proches, police prioritaire
for (const c of [...Traffic.cars]) Traffic.remove(c);
const mk = (t, x, z) => { const c = new TrafficCar(t, 0x888888); c.pos.set(x, 0, z); c.vel.set(0, 0, 10); Traffic.add(c); return c; };
const P0 = Game.player.pos; const a = mk('bus', P0.x + 8, P0.z), b2 = mk('city', P0.x + 30, P0.z), c3 = mk('sport', P0.x + 200, P0.z);
const L = EngineAudio.pick(Game, P0, 5); ok(L.length === 2 && L[0].o === a && !L.some(e => e.o === c3), 'voitures entendues : les 2 proches, pas celle à 200 m');
console.log(fails + ' échec(s)');
`);
