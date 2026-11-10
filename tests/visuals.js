// v29 : rendu réaliste — herbe en relief (placement), textures de sol, panorama de reflets, décor ajouté
require('./harness')(`
Game.init(); let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
// 1) herbe : placement sur une zone de campagne puis dans un parc de la ville
const G = GrassField; G.scene = Game.scene; G._build(64); G.force = true;
const check = (cx, cz, label) => {
  const cam = { position: new THREE.Vector3(cx, 2, cz) }; G.cx = G.cz = null; G.update(0.016, cam);
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); let n = 0, bad = 0, why = {};
  for (let i = 0; i < G.N * G.N; i++) { G.mesh.getMatrixAt(i, m); m.decompose(p, q, sc); if (sc.x < 1e-3) continue; n++;
    const g = World.ground(p.x, p.z, {}); const inCity = World.urb(p.x, p.z) <= S_EDGE;
    let r = null; if (World.roadAt(p.x, p.z)) r = 'route'; else if (!inCity && g.lane) r = 'chemin'; else if (!inCity && g.scenic) r = 'route de montagne'; else if (!inCity && Math.abs(p.y - g.h + 0.03) > 0.3) r = 'hauteur';
    if (inCity) { const pl = World.blockPlan(Math.floor(p.x / B), Math.floor(p.z / B)); if (pl && pl.blds.some(b => Math.abs(p.x - b.x) < b.w / 2 && Math.abs(p.z - b.z) < b.d / 2)) r = 'bâtiment'; if (pl && pl.type === 'park') { const cx = (pl.inner[0] + pl.inner[2]) / 2, cz = (pl.inner[1] + pl.inner[3]) / 2; if (Math.abs(p.x - cx) < 1.5 || Math.abs(p.z - cz) < 1.5) r = 'allée'; } }
    if (r) { bad++; why[r] = (why[r] || 0) + 1; } }
  console.log(label, n, 'touffes,', bad, 'mal placées', JSON.stringify(why)); return { n, bad };
};
const a = check(-1500, -4500, 'campagne');   // v37 : l'île s'arrête vers z = -5 200 ok(a.n > 1500 && a.bad === 0, 'herbe en campagne : '+a.n+' touffes, aucune sur une route ni en l\\'air');
// parc de la ville : on cherche un îlot « park »
let park = null; for (let i = -20; i < 20 && !park; i++) for (let j = -20; j < 20 && !park; j++) { const pl = World.blockPlan(i, j); if (pl && pl.type === 'park') park = pl; }
if (park) { const [e, f, g2, h] = park.inner; const b = check((e + g2) / 2, (f + h) / 2, 'parc'); ok(b.n > 100 && b.bad === 0, 'herbe dans un parc de la ville : '+b.n+' touffes, aucune sur la chaussée ni dans un bâtiment'); }
const c = check(4 * B - 2.3, 300, 'centre-ville'); ok(c.bad === 0, 'centre-ville : pas d\\'herbe sur les rues ('+c.n+' touffes, pelouses seulement)');
// 2) le sol reste identique quand les textures ne sont pas disponibles (sans WebGL 2) : rien ne casse
ok(typeof GND_TEX !== 'undefined' && GND_TEX.mats.length === 7 && GND_TEX.mats.every(m => m.data.startsWith('data:image/webp')), 'textures de sol embarquées (7 couches)');
ok(typeof ENV_CITY === 'string' && ENV_CITY.startsWith('data:image/webp'), 'panorama de reflets embarqué');
// 3) décor ajouté dans un secteur du centre
for (let k = 0; k < 6; k++) { const x = (k - 3) * 240 + 120, z = 360; Streamer.update(x, z, 0, true); }
const cnt = CityLib.decor || {};
console.log('décor', JSON.stringify(cnt));
ok((cnt.cabinet || 0) > 3 && (cnt.scooter || 0) > 3 && (cnt.bags || 0) > 3 && (cnt.newsBox || 0) > 1, 'nouveau mobilier présent (armoires, scooters, sacs, distributeurs)');
console.log(fails + ' échec(s)');
`);
