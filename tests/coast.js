// Ville côtière et autoroute : foule, trafic, bâtiments trop fins, personnes dans les murs, police
require('./harness')(`
Math.random=(function(){let s=11;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); Game.started=true; const v=Game.player;
const R=[]; const ok=(c,m)=>R.push((c?'PASS ':'FAIL ')+m);
// 1) centre de la ville côtière
const px=C2.x+60, pz=C2.z-300; v.setPose(px,pz,0); Streamer.update(px,pz,0,true);
for(let i=0;i<25;i++) Traffic.trySpawn(px,pz,null,Math.random);
for(let i=0;i<300&&Peds.list.length<Peds.target;i++) Peds.trySpawn({px,pz},Math.random,true);
ok(Peds.list.length>=Peds.target*0.8,'foule en ville côtière : '+Peds.list.length+' / '+Peds.target);
ok(Traffic.cars.length>=10,'trafic en ville côtière : '+Traffic.cars.length);
let thin=0, nb=0; for(const ch of Streamer.chunks.values()) for(const c of ch.colliders) if(c.type==='bld'){ nb++; if(c.maxX-c.minX<=2||c.maxZ-c.minZ<=2) thin++; }
ok(thin===0,'bâtiments de moins de 2 m : '+thin+' sur '+nb);
let inBld=0, nan=0, err=0;
try{ for(let f=0;f<60*30;f++){ Game.tick(1/60); if(f%30===0) for(const p of Peds.list){ if(!isFinite(p.pos.x)) nan++; Collide.query(p.pos.x,p.pos.z,0.3,_cq); for(const c of _cq) if(c.type==='bld'&&p.pos.x>c.minX+0.05&&p.pos.x<c.maxX-0.05&&p.pos.z>c.minZ+0.05&&p.pos.z<c.maxZ-0.05) inBld++; } } }catch(e){ err++; console.log(e.stack); }
ok(err===0&&nan===0,'30 s de simulation sans erreur');
ok(inBld===0,'personnes dans un bâtiment : '+inBld);
// plage : sable et mer
const cz=World.coastZ(C2.x); ok(World.seaAt(C2.x,cz+200)&&!World.seaAt(C2.x,cz-200),'côte : mer au large, terre en ville ('+Math.round(cz)+')');
// 2) autoroute entre les deux villes
const hx=HWY_LINE*B, hz=7000; v.setPose(hx+3,hz,0); Streamer.update(hx,hz,0,true);
const ri=World.roadAt(hx+3,hz); ok(!!ri,'autoroute présente à mi-chemin ('+(ri&&ri.kind||ri&&ri.type||'?')+')');
let spawned=0; for(let i=0;i<40;i++) if(Traffic.trySpawn(hx,hz,null,Math.random)) spawned++;
let off=0; for(let f=0;f<60*20;f++){ Game.tick(1/60); if(f%60===0) for(const c of Traffic.cars) if(!World.roadAt(c.pos.x,c.pos.z)) off++; }
ok(Traffic.cars.length>=3,'trafic sur l autoroute : '+Traffic.cars.length);
ok(off<=Traffic.cars.length,'voitures hors chaussée (échantillons) : '+off);
// 3) police en ville côtière
v.setPose(px,pz,0); Streamer.update(px,pz,0,true); Wanted.raise(2);
let perr=0, mu=0; try{ for(let f=0;f<60*20;f++){ Wanted.raise(2); Game.tick(1/60); mu=Math.max(mu,Police.units.length); } }catch(e){ perr++; console.log(e.stack); }
ok(mu>=2,'unités de police en ville côtière : '+mu);
ok(perr===0,'poursuite en ville côtière sans erreur');
console.log(R.join('\\n'));
`);
