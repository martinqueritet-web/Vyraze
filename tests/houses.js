// v31 : maisons réalistes (annexes, villas, immeubles anciens) et voitures (ombres de contact) — cohérence et collisions
require('./harness')(`
Game.init(); Game.started = true; let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
let gar = 0, wing = 0, ver = 0, dorm = 0, villaM = 0, villaC = 0, mans = 0, houses = 0, bad = 0, overl = 0;
for (let i = -40; i < 40; i++) for (let j = -40; j < 40; j++) {
  const p = World.blockPlan(i, j); if (!p) continue;
  for (const b of p.blds) {
    if (b.garage) gar++; if (b.wing) wing++; if (b.veranda) ver++; if (b.dormers) dorm++; if (b.modern && !b.upper) villaM++; if (b.villa && b.roof === 'hip') villaC++;
    if (b.style === 3 && !b.annex) houses++;
    if (b.style === 1 || b.style === 2) { const F = Arch.facade(b), T = Arch.tiers(b) || [{ y0: 0, h: b.h, ins: 0 }]; if (Arch.isMansard(b, F, T)) mans++; }
    // aucune annexe sur la chaussée ni hors de l'îlot
    if (b.annex) { const [x0, z0, x1, z1] = p.inner; if (b.x - b.w / 2 < x0 - 0.01 || b.x + b.w / 2 > x1 + 0.01 || b.z - b.d / 2 < z0 - 0.01 || b.z + b.d / 2 > z1 + 0.01) bad++; }
  }
  // garages et ailes : ne chevauchent pas une autre maison
  const H = p.blds.filter(b => b.style === 3);
  for (const a of H) for (const c of H) if (a !== c && a.annex && !a.upper && !c.annex && a.matOf !== c && Math.abs(a.x - c.x) < (a.w + c.w) / 2 - 0.05 && Math.abs(a.z - c.z) < (a.d + c.d) / 2 - 0.05) overl++;
}
console.log({ houses, gar, wing, ver, dorm, villaM, villaC, mans });
ok(gar > houses * 0.2 && wing > houses * 0.1 && ver > 10 && dorm > 20, 'maisons variées : garages ' + gar + ', ailes ' + wing + ', vérandas ' + ver + ', lucarnes ' + dorm + ' (' + houses + ' maisons)');
ok(villaM > 5 && villaC > 5, 'villas contemporaines ' + villaM + ' et classiques à croupe ' + villaC);
ok(mans > 50, 'immeubles anciens à toit mansardé : ' + mans);
ok(bad === 0 && overl === 0, 'annexes dans leur îlot (' + bad + ' hors îlot) et sans chevauchement (' + overl + ')');
// on construit un quartier pavillonnaire : garage = obstacle, véranda = obstacle, lucarnes et pignons générés
let hb = null; for (let i = -40; i < 40 && !hb; i++) for (let j = -40; j < 40 && !hb; j++) { const p = World.blockPlan(i, j); if (p && p.type === 'houses') hb = p.blds.find(b => b.garageB && b.veranda); }
ok(!!hb, 'une maison avec garage et véranda trouvée');
Game.player.setPose(hb.x, hb.z - 40, 0); for (let k = 0; k < 4; k++) Streamer.update(hb.x, hb.z, 0, true);
const g = hb.garageB, cs = []; for (const [, ch] of Streamer.chunks) for (const c of ch.colliders) cs.push(c);
const hit = (x, z, y) => cs.some(c => c.type === 'bld' && x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && y < c.y1 && y > c.y0);
ok(hit(g.x, g.z, 1), 'le garage est un obstacle');
ok(cs.some(c => c.type === 'bld' && Math.abs(c.y1 - (CURB + 2.6 + 0.2)) < 0.05), 'la véranda est un obstacle');
let tex = 0, mansI = 0; for (const [, ch] of Streamer.chunks) ch.group.traverse(o => { const a = o.geometry && o.geometry.attributes.aLay; if (a) for (let i = 0; i < a.count; i += 3) if (a.array[i] > 0.5) tex++; });
ok(tex > 20, 'pignons maçonnés texturés : ' + tex + ' triangles');
// voitures : ombre de contact (le module se charge sans erreur, rien en mode sans rendu)
ok(typeof ContactShadow === 'object' && ContactShadow.update && (ContactShadow.update(Game), true), 'ombres de contact sous les voitures : module actif');
console.log(fails + ' échec(s)');
`);
