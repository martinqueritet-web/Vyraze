// v26 : lieux mieux référencés — inventaire progressif, plus proche de chaque catégorie, itinéraire GPS, coût par image.
require('./harness')(`
Game.init(); let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
for (let i=0;i<20;i++) Game.tick(1/30);
const pos=Game.focusPos();
// inventaire par petites tranches (1,2 ms par image) : combien d'images pour couvrir 3,2 km ?
let frames=0, worst=0; while(!PlaceIndex.done && frames<2000){ const t=performance.now(); PlaceIndex.update(pos, 1.2); worst=Math.max(worst, performance.now()-t); frames++; }
const byCat={}; for(const e of PlaceIndex.list) byCat[e.cat]=(byCat[e.cat]||0)+1;
console.log('inventaire', frames, 'images, pire', worst.toFixed(1), 'ms,', JSON.stringify(byCat));
ok(PlaceIndex.done && frames < 600, 'inventaire complet en '+frames+' images ('+(frames/60).toFixed(1)+' s à 60 im/s)');
ok(worst < 10, 'coût maximal par image : '+worst.toFixed(1)+' ms (un seul îlot dense à générer, une fois)');
const need=['gun','garage','dealer','health','police','shops','missions'];
const near={}; for(const c of need){ const e=PlaceIndex.nearest(c,pos); near[c]=e?Math.round(e.d)+' m · '+e.name:null; }
console.log(JSON.stringify(near,null,1));
ok(need.every(c=>near[c]), 'un lieu le plus proche pour chaque catégorie importante');
// les plus proches sont triés
{ const L=PlaceIndex.ofCat('garage',pos,5); ok(L.length>=3 && L.every((e,i)=>!i||e.d>=L[i-1].d), 'garages triés du plus proche au plus loin ('+L.map(e=>Math.round(e.d)).join(', ')+' m)'); }
// missions : verrouillées en dernier, type indiqué
{ const L=PlaceIndex.ofCat('missions',pos,8); ok(L.length>0 && L.every(e=>e.sub), 'missions avec leur type ('+L.slice(0,3).map(e=>e.sub).join(' | ')+')');
  const firstLocked=L.findIndex(e=>e.locked); ok(firstLocked<0 || L.slice(firstLocked).every(e=>e.locked), 'missions verrouillées après les autres'); }
// « Y aller » : itinéraire GPS vers l'armurerie la plus proche
{ const e=PlaceIndex.nearest('gun',pos); PlacesUI.goTo(e); ok(Route.dest && Math.hypot(Route.dest.x-e.x,Route.dest.z-e.z)<1 && Route.path && Route.path.length>1, 'Y aller : itinéraire vers '+e.name+' ('+fmtDist(Route.len)+' par la route)'); Route.clear(); }
// la position de chaque armurerie est bien devant la boutique (sur le trottoir ou la route, pas dans un bâtiment)
{ let bad=0; for(const e of PlaceIndex.list.filter(x=>x.cat==='gun')){ Collide.query(e.x,e.z,0.5,_cq); if(_cq.some(c=>c.type==='bld'&&e.x>c.minX&&e.x<c.maxX&&e.z>c.minZ&&e.z<c.maxZ)) bad++; } ok(bad===0, 'aucune armurerie repérée à l\\'intérieur d\\'un mur ('+bad+')'); }
// déplacement de 2 km : nouvel inventaire, les lointains oubliés
{ const p2={x:pos.x+2000,z:pos.z}; let f=0; while((!PlaceIndex.done||f===0)&&f<2000){ PlaceIndex.update(p2,1.2); f++; } ok(PlaceIndex.done && PlaceIndex.list.every(e=>Math.hypot(e.x-p2.x,e.z-p2.z)<PlaceIndex.R*1.8+200), 'après 2 km : inventaire refait ('+f+' images), lieux trop lointains oubliés'); }
console.log(fails+' échec(s)');
`);
