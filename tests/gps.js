// v31 : GPS façon Waze — itinéraire, prochaine manœuvre, recalcul hors itinéraire, bouchons et police évités
require('./harness')(`
Game.init(); Game.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
for (const c of [...Traffic.cars]) Traffic.remove(c); Traffic.target = 0;
const v=Game.player; v.setPose(4*B-2.3, 60, 0); for (let i=0;i<10;i++) Game.tick(1/30);
// 1) destination à l'est puis au nord : itinéraire, manœuvre annoncée, nom de rue, temps restant
Route.set(10*B, 6*B); Game.tick(1/30);
const N = Route.nav; console.log(JSON.stringify(N));
ok(Route.path && Route.path.length >= 3 && N && ['left','right','straight'].includes(N.type) && N.dist > 0 && N.time > 10, 'itinéraire calculé, première manœuvre : '+(N&&N.type)+' dans '+(N&&Math.round(N.dist))+' m, '+(N&&Math.round(N.time))+' s restants');
ok(N && typeof N.street === 'string' && N.street.length > 4, 'nom de la rue à prendre : '+(N&&N.street));
// 2) départ dans le sens de la marche : pas de demi-tour annoncé au départ
ok(N.type !== 'uturn', 'pas de demi-tour inutile au départ');
// 3) on se trompe : on continue tout droit au-delà du virage → nouvel itinéraire en moins de 3 s
let ti = 1; while (ti < Route.path.length - 2 && Route.nav && false) ti++; const turn = Route.path[1]; console.log('virage', Math.round(turn.x), Math.round(turn.z), Route.path.map(p=>Math.round(p.x)+','+Math.round(p.z)).join(' ')); const r0 = Route.reroutes || 0;
v.setPose(turn.x + (turn.x > 4*B ? -2.3 : 2.3), turn.z + 60, 0); v.vel.set(0,0,12);
let t=0; while ((Route.reroutes||0) === r0 && t < 6) { Input.keys.KeyW = true; Game.tick(1/30); t += 1/30; } Input.keys.KeyW=false;
ok((Route.reroutes||0) > r0 && t < 3, 'mauvaise route : nouvel itinéraire au bout de '+t.toFixed(1)+' s');
// 4) bouchon : des voitures arrêtées sur le tronçon prévu → l'itinéraire les contourne
v.setPose(4*B-2.3, 60, 0); v.vel.set(0,0,0); Route.set(4*B, 8*B); Game.tick(1/30);
const straight = Route.path.length <= 3; console.log('trajet direct :', straight, Route.path.map(p=>Math.round(p.x)+','+Math.round(p.z)).join(' '));
const jam = []; for (let k = 0; k < 6; k++) { const c = new TrafficCar('sedan', 0x777777); c.pos.set(4*B - 2.3, 0, 4*B + 20 + k*8); c.yaw = 0; c.v = 0; c.mode = 'lane'; Traffic.cars.push(c); jam.push(c); }
Route.penalties(); const r = Route.plan(); const avoid = !r.P.some((p, k) => k > 0 && Math.abs(p.x - 4*B) < 1 && p.z > 4*B && p.z < 5*B) || r.P.length > 3;
console.log('avec bouchon :', r.P.map(p=>Math.round(p.x)+','+Math.round(p.z)).join(' '));
ok(r.P.length > 3, 'bouchon sur la route directe : l\\'itinéraire passe par une rue parallèle');
for (const c of jam) Traffic.cars.splice(Traffic.cars.indexOf(c), 1);
// 5) police : un barrage sur le trajet est évité quand on est recherché
Wanted.raise(2); const u = Police.add(new PoliceUnit(4*B - 2.3, 4*B + 40, 0)); u.mode = 'block';
Route.penalties(); const r2 = Route.plan(); console.log('avec barrage :', r2.P.map(p=>Math.round(p.x)+','+Math.round(p.z)).join(' '));
ok(r2.P.length > 3, 'barrage de police sur la route directe : contourné');
Police.remove(u); Wanted.clear(); Route.clear();
// 6) v32 : on fait demi-tour SUR l'itinéraire (même rue, sens inverse) → nouvel itinéraire en ~1 s, le trait part de la voiture
v.setPose(4*B-2.3, 60, 0); v.vel.set(0,0,0); Route.set(4*B, 8*B); Game.tick(1/30);
v.setPose(4*B+2.3, 200, Math.PI); v.vel.set(0,0,-12); const r1 = Route.reroutes || 0; let t2 = 0;
while ((Route.reroutes||0) === r1 && t2 < 4) { Input.keys.KeyW = true; Game.tick(1/30); t2 += 1/30; } Input.keys.KeyW = false;
ok((Route.reroutes||0) > r1 && t2 < 1.6, 'à contresens sur la bonne rue : nouvel itinéraire en ' + t2.toFixed(1) + ' s');
Game.tick(1/30); const P0 = Route.path[0]; ok(Math.hypot(P0.x - v.pos.x, P0.z - v.pos.z) < 0.5, 'le trait du GPS part de la voiture');
// 7) demi-tour proposé quand il est nettement plus court : destination juste derrière soi
Route.clear(); v.setPose(4*B-2.3, 4*B + 20, 0); v.vel.set(0,0,0); Game.tick(1/30); Route.set(4*B, 2*B); Game.tick(1/30);
console.log('uturn', Route.uturn, JSON.stringify(Route.nav));
ok(Route.uturn && Route.nav && Route.nav.type === 'uturn', 'destination derrière : « Faites demi-tour » proposé');
// on tourne → guidage normal
v.setPose(4*B+2.3, 4*B + 20, Math.PI); for (let k = 0; k < 5; k++) Game.tick(1/30);
ok(!Route.uturn && Route.nav && Route.nav.type !== 'uturn', 'après le demi-tour : guidage normal (' + (Route.nav && Route.nav.type) + ')');
// 8) destination devant : pas de demi-tour proposé
Route.clear(); v.setPose(4*B-2.3, 60, 0); Game.tick(1/30); Route.set(4*B, 9*B); Game.tick(1/30);
ok(!Route.uturn, 'destination devant : pas de demi-tour');
Route.clear();
console.log(fails+' échec(s)');
`);
