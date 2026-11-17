// v43 : immeubles en vraies pièces de façade : repérage déterministe, hauteurs calées, composition finie et sans trou
require('./harness')(`
Game.init(); let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const L = [], PL = []; for (let i = -12; i < 30; i++) for (let j = -40; j < 30; j++) { const p = World.blockPlan(i, j); if (p) for (const b of p.blds) if (b.kit) { L.push(b); PL.push(p); } }
const fac = L.filter(b => b.kit === 'fac').length, apt = L.filter(b => b.kit === 'apt').length;
ok(fac > 40 && apt > 20, 'immeubles à façade réelle : ' + fac + ' en briques, ' + apt + ' enduits');
ok(L.every(b => Math.abs((b.h - (b.kit === 'apt' ? 0.6 : 0.25)) / 3 - b.kitN) < 1e-6 && b.style === 2 && b.kitN >= 2), 'hauteurs calées sur des étages de 3 m');
ok(L.every(b => !(b.biz >= 0 && b.biz !== undefined) && !b.club), 'aucun commerce ni boîte de nuit converti');
ok(L.every(b => typeof b._fs === 'number' && isFinite(Arch.facade(b).seed)), 'v62 : graine de façade définie (plus de boîte noire)');
ok(PL.every(p => !(p.zone === 'city' && p.cx < -200 && p.cz < -200)), 'v62 : partout sauf le Vieux Quartier');
ok(L.some(b => b.x < 0 && World.zoneOf(b.x, b.z) === 'city'), 'v62 : aussi à l ouest de la ville');
// composition
let n = 0, bad = 0, fe = 0, keys = new Set(), maxPer = 0;
for (const b of L.slice(0, 120)) { b._kitP = null; const P = KitBld.place(b); maxPer = Math.max(maxPer, P.length); for (const [k, m] of P) { n++; keys.add(k); if (!m.every(Number.isFinite)) bad++; if (k === 'fe:platform') fe++; } }
ok(n > 1000 && bad === 0, 'pièces posées : ' + n + ', matrices invalides : ' + bad);
ok([...keys].every(k => !!KIT_BLD.mods[k]), 'toutes les pièces existent (' + keys.size + ' sortes)');
ok(fe > 0, 'escaliers de secours présents (' + fe + ' paliers)');
ok(maxPer < 2500, 'pièces par immeuble au plus : ' + maxPer);
// chaque travée de chaque étage a exactement un module de mur (pas de trou, pas de doublon)
{ const b = L.find(x => x.kit === 'fac' && x.kitN >= 4); b._kitP = null; const P = KitBld.place(b); const cells = new Map();
  for (const [k, m] of P) { if (!/:(plain|w_|d_)/.test(k)) continue; const key = Math.round(m[12] * 10) + ',' + Math.round(m[13] * 10) + ',' + Math.round(m[14] * 10); cells.set(key, (cells.get(key) || 0) + 1); }
  const per = 2 * (Math.round((b.w + 0.6) / 3) + Math.round((b.d + 0.6) / 3));
  let garage = 0; for (const [k] of P) if (k.endsWith('d_garage')) garage++;
  ok([...cells.values()].every(v => v === 1) && cells.size === per * b.kitN - garage, 'murs : ' + cells.size + ' modules pour ' + per + ' travées × ' + b.kitN + ' étages (garages : ' + garage + ')'); }
// gouttières des maisons
{ let h = null; for (let i = -30; i < 0 && !h; i++) for (let j = -30; j < 0 && !h; j++) { const p = World.blockPlan(i, j); if (p) h = p.blds.find(b => b.style === 3 && b.roof === 'gable' && !b.modern) || null; }
  const G = KitBld.gutters(h); ok(G.length >= 4 && G.every(([k, m]) => m.every(Number.isFinite)), 'gouttières et descentes sur une maison : ' + G.length + ' pièces'); }
// maisons américaines
{ let am = 0, fr = 0; for (let i = -20; i < 25; i++) for (let j = -20; j < 25; j++) { const p = World.blockPlan(i, j); if (p) for (const b of p.blds) if (b.style === 3 && !b.annex) { if (b.am) am++; else fr++; } }
  ok(am > 50 && fr > 50, 'maisons américaines : ' + am + ', françaises : ' + fr); }
console.log(fails + ' échec(s)');
`);
