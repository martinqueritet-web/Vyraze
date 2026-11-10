// v34 : passants à l'allure réaliste (GTA V), réactions progressives ; gratte-ciel (formes, couronnements, feux, pied de tour)
require('./harness')(`
Game.init(); Game.started = true; let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// allures
const W = []; for (let s = 1; s < 400; s++) { const a = makeAppearance(s * 7919); W.push(a.walk); }
const mn = Math.min(...W), mx = Math.max(...W), avg = W.reduce((a, b) => a + b) / W.length;
ok(mn >= 0.7 && mx <= 1.41 && avg > 1.0 && avg < 1.3, 'allure des passants : ' + mn.toFixed(2) + ' à ' + mx.toFixed(2) + ' m/s (moyenne ' + avg.toFixed(2) + ')');
const cad = (v) => 2 * v / (gaitParams(v, 1.75).L / gaitParams(v, 1.75).stance) * 60;
ok(cad(1.2) > 95 && cad(1.2) < 115, 'cadence à 1,2 m/s : ' + cad(1.2).toFixed(0) + ' pas/min (passant réel : 100-115)');
// panique : sursaut → regard vers le danger → fuite (ou recroquevillé)
for (let i = 0; i < 40; i++) Game.tick(1/30);
const P0 = Game.focusPos(); for (let i = 0; i < 80; i++) Peds.trySpawn({ px: P0.x, pz: P0.z }, Math.random, true); for (let i = 0; i < 10; i++) Game.tick(1/30); const near = Peds.list.filter(p => p.state === 'walk' && Math.hypot(p.pos.x - P0.x, p.pos.z - P0.z) < 60);
ok(near.length >= 3, 'passants autour : ' + near.length);
Peds.panic(P0.x, P0.z, 70); const st0 = near.map(p => p.state);
ok(st0.every(s => s === 'startle'), 'coup de feu : tout le monde sursaute d\\'abord');
for (let i = 0; i < 45; i++) Game.tick(1/30);
const st1 = near.filter(p => Peds.list.includes(p)).map(p => p.state);
ok(st1.some(s => s === 'flee') && st1.every(s => s === 'flee' || s === 'cower' || s === 'goto' || s === 'rag' || s === 'walk' || s === 'dodge'), 'puis fuite (' + st1.filter(s => s === 'flee').length + ') ou recroquevillés (' + st1.filter(s => s === 'cower').length + ') ' + st1.join(','));
// gratte-ciel
const kinds = [0, 0, 0, 0]; let cross = 0, n = 0, lights = 0; const L = [];
for (let i = -6; i < 6; i++) for (let j = -6; j < 6; j++) { const p = World.blockPlan(i, j); if (!p) continue; for (const b of p.blds) { const C = Arch.crown(b); if (!C) continue; n++; kinds[C.type]++; const T = Arch.tiers(b); if (T && T.some(t => t.sub)) cross++; Arch.avLights(b, L); } }
ok(n > 40 && kinds.every(k => k > 3), 'couronnements variés sur ' + n + ' tours : lanterne ' + kinds[0] + ', flèche ' + kinds[1] + ', héliport ' + kinds[2] + ', local technique ' + kinds[3]);
ok(cross > n * 0.15, 'tours à angles rentrants : ' + cross);
ok(L.length >= n * 4, 'feux d\\'obstacle : ' + L.length);
// pied de tour : poteaux de l'arcade = obstacles
let tb = null; for (let i = -3; i < 3 && !tb; i++) for (let j = -3; j < 3 && !tb; j++) { const p = World.blockPlan(i, j); if (p) tb = p.blds.find(b => Arch.crown(b)); }
Game.player.setPose(tb.x, tb.z - 80, 0); for (let k = 0; k < 4; k++) Streamer.update(tb.x, tb.z, 0, true);
let cols = 0; for (const [, ch] of Streamer.chunks) for (const c of ch.colliders) if (c.type === 'bld' && Math.abs(c.y1 - (CURB + 7.2)) < 0.05) cols++;
ok(cols >= 3, 'arcades au pied des tours : ' + cols + ' poteaux');
console.log(fails + ' échec(s)');
`);
