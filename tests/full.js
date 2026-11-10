require('./harness')(`
Math.random=(function(){let s=+(process.env.SEED||1);return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
const R=[]; const ok=(c,m)=>{ R.push((c?'PASS ':'FAIL ')+m); };
const chk=(o,n)=>{ if(!isFinite(o.pos.x)||!isFinite(o.pos.y)||!isFinite(o.pos.z)) throw new Error('NaN '+n); };
const t0=performance.now();
Game.init(); const v=Game.player; Game.started=true;
Streamer.update(v.pos.x,v.pos.z,0,true); FarTerrain.update(v.pos.x,v.pos.z,true);
ok(Streamer.chunks.size>=25, 'streaming: '+Streamer.chunks.size+' secteurs, '+Streamer.regions.size+' régions en '+(performance.now()-t0|0)+' ms');
let cols=0,doors=0; for(const [,c] of Streamer.chunks){cols+=c.colliders.length; doors+=c.doors.length;}
ok(doors>10,'portes accessibles près du départ: '+doors);
// variété des bâtiments
const hs=new Set(); let nb=0; for(let i=-15;i<15;i++) for(let j=-15;j<15;j++){ const p=World.blockPlan(i,j); if(!p) continue; for(const b of p.blds){ nb++; hs.add(b.style+'_'+Math.round(b.h)+'_'+Math.round(b.w)+'_'+b.col); } }
ok(hs.size/nb>0.5,'variété: '+nb+' bâtiments dans 3.6 km², '+hs.size+' combinaisons distinctes');
let tall=0; for(let i=-6;i<6;i++) for(let j=-6;j<6;j++){ const p=World.blockPlan(i,j); if(p) for(const b of p.blds) if(b.h>100) tall++; } ok(tall>15,'gratte-ciel >100 m au centre: '+tall);
// chevauchement des bâtiments
let over=0; for(let i=-20;i<20;i++) for(let j=-20;j<20;j++){ const p=World.blockPlan(i,j); if(!p) continue; const L=p.blds; for(let a=0;a<L.length;a++) for(let c=a+1;c<L.length;c++){ const A=L[a],C=L[c]; if(A.matOf===C||C.matOf===A||A.annexOf===C||C.annexOf===A) continue; /* v31 : aile et étage de villa accolés à leur maison */ if(Math.abs(A.x-C.x)<(A.w+C.w)/2-0.05 && Math.abs(A.z-C.z)<(A.d+C.d)/2-0.05){ const nested = (Math.abs(A.x-C.x)+C.w/2<=A.w/2+0.01 && Math.abs(A.z-C.z)+C.d/2<=A.d/2+0.01) || (Math.abs(A.x-C.x)+A.w/2<=C.w/2+0.01 && Math.abs(A.z-C.z)+A.d/2<=C.d/2+0.01); if(!nested) over++; } } }
ok(over===0,'bâtiments qui se traversent: '+over);
// bâtiments sur la route
let onRoad=0; for(let i=-20;i<20;i++) for(let j=-20;j<20;j++){ const p=World.blockPlan(i,j); if(!p) continue; for(const b of p.blds){ for(const [dx,dz] of [[-1,-1],[1,-1],[1,1],[-1,1]]) if(World.roadAt(b.x+dx*(b.w/2-0.1),b.z+dz*(b.d/2-0.1))) { onRoad++; break; } } }
ok(onRoad===0,'bâtiments empiétant sur la route: '+onRoad);
// routes sans cul-de-sac dans la ville
let dead=0; for(let i=-32;i<=32;i++) for(let j=-32;j<=32;j++){ const n=(World.segExists(i,j)?1:0)+(World.segExists(i,j-1)?1:0)+(World.segExists(j,i)?1:0)+(World.segExists(j,i-1)?1:0); if(n===1) dead++; }
ok(dead===0,'routes en impasse dans la ville: '+dead);
for(let i=0;i<30;i++) Traffic.trySpawn(v.pos.x,v.pos.z,null,Math.random);
// accélération
Input.keys.KeyW=true; let t100=0; for(let i=0;i<600;i++){ Game.tick(1/60); chk(v,'player'); if(!t100&&v.speed*3.6>=100) t100=i/60; }
ok(t100>2.3&&t100<4.5,'0-100 km/h: '+t100.toFixed(2)+' s (vitesse après 10 s: '+(v.speed*3.6).toFixed(0)+' km/h)');
Input.keys.KeyW=false;
// freinage depuis 100
for(const c of [...Traffic.cars]) if(Math.abs(c.pos.x-START.x)<6 && c.pos.z>START.z && c.pos.z<START.z+80) Traffic.remove(c); v.setPose(START.x,START.z,0); v.eng=1; v.pull=0; v.health=100; v.vel.set(0,0,100/3.6); Input.keys.KeyS=true;   /* v31 : un accrochage pendant le 0-100 (trafic aléatoire) peut avoir mis le moteur en panne */ let d0=v.pos.z, tb=0; for(let i=0;i<600;i++){ Game.tick(1/60); if(v.speed<0.3){tb=i/60;break;} }
ok(v.pos.z-d0>25 && v.pos.z-d0<55,'freinage 100→0: '+(v.pos.z-d0).toFixed(1)+' m en '+tb.toFixed(2)+' s');
for(let i=0;i<90;i++) Game.tick(1/60); ok(v.reverse && v.vLong<-1,'marche arrière auto en maintenant le frein (vLong '+v.vLong.toFixed(1)+')');
Input.keys.KeyS=false;
// virage
v.setPose(START.x,START.z,0); v.vel.set(0,0,15); Input.keys.KeyW=true; Input.keys.KeyD=true; const y0=v.yaw; for(let i=0;i<60;i++) Game.tick(1/60); ok(v.yaw<y0-0.3,'D tourne à droite (dyaw '+(v.yaw-y0).toFixed(2)+')'); Input.keys.KeyD=false; Input.keys.KeyW=false;
// surfaces
const surfTest=(s)=>{ const g=World.ground; World.ground=(x,z,o)=>{ g.call(World,x,z,o); o.surf=s; return o; }; const t=new Vehicle(); t.setPose(START.x,START.z,0); for(let i=0;i<360;i++){ t.control(1,0,0,false,1/120,null); t.step(1/120);} World.ground=g; return t.speed*3.6; };
const sa=surfTest('asphalt'), sg=surfTest('grass'), sd=surfTest('dirt');
ok(sa>sd && sd>sg,'adhérence/roulement par surface (3 s): asphalte '+sa.toFixed(0)+', terre '+sd.toFixed(0)+', herbe '+sg.toFixed(0)+' km/h');
// mur
let bld=null; for(const [,c] of Streamer.chunks) for(const cc of c.colliders) if(cc.type==='bld'&&cc.y1>10&&cc.maxX-cc.minX>12&&!bld) bld=cc;
v.setPose((bld.minX+bld.maxX)/2,bld.minZ-25,0); Input.keys.KeyW=true; let inside=0; for(let i=0;i<300;i++){ Game.tick(1/60); if(v.pos.x>bld.minX&&v.pos.x<bld.maxX&&v.pos.z>bld.minZ+0.4&&v.pos.z<bld.maxZ) inside++; } Input.keys.KeyW=false;
ok(inside===0,'collision mur: 0 frame dans le bâtiment (arrêt à '+(bld.minZ-v.pos.z).toFixed(1)+' m)');
// voiture garée percutée
let pk=null; for(const [,c] of Streamer.chunks) if(c.lod===0) for(const cc of c.colliders) if(cc.type==='parked'&&!cc.dead&&!pk) pk=cc;
if(pk){ const n0=Traffic.cars.length; const yaw=pk.yaw; const back=6; v.setPose(pk.x-Math.sin(yaw)*back*0+0, pk.z, 0); v.pos.set(pk.x, 0, pk.z-9); v.yaw=0; v.vel.set(0,0,12); v.pos.x=pk.x; for(let i=0;i<90;i++) Game.tick(1/60); const moved=Traffic.cars.find(c=>c.parked); ok(pk.dead && moved && Math.hypot(moved.pos.x-pk.x,moved.pos.z-pk.z)>0.3,'voiture garée poussée par l\\'impact ('+(moved?Math.hypot(moved.pos.x-pk.x,moved.pos.z-pk.z).toFixed(1):'-')+' m)'); }
// lampadaire
let lp=null; for(const [,c] of Streamer.chunks) if(c.lod===0) for(const cc of c.colliders) if(cc.type==='lamp'&&!cc.dead&&!lp){ const lx=(cc.minX+cc.maxX)/2, lz=(cc.minZ+cc.maxZ)/2; const dz=Math.abs(lz-Math.round(lz/B)*B); if(dz>30 && Math.abs(lx-Math.round(lx/B)*B)<14) lp=cc; }
if(lp){ const lx=(lp.minX+lp.maxX)/2, lz=(lp.minZ+lp.maxZ)/2; v.pos.set(lx,0,lz-10); v.yaw=0; v.vel.set(0,0,14); v.w=0; for(let i=0;i<60;i++) Game.tick(1/60); ok(lp.dead,'lampadaire renversé à 50 km/h'); }
// circulation
v.setPose(START.x,START.z,0); v.vel.set(0,0,0);
for(let i=0;i<1200;i++) Game.tick(1/60);
let lane=0,turned=0,stoppedRed=0; for(const c of Traffic.cars){ chk(c,'traffic'); if(c.mode==='lane') lane++; }
ok(Traffic.cars.length>=20,'circulation active: '+Traffic.cars.length+' véhicules, '+lane+' sur voie');
// vérifier qu'aucune voiture IA ne roule dans un bâtiment
let inB=0; for(const c of Traffic.cars){ if(c.mode==='dyn') continue; Collide.query(c.pos.x,c.pos.z,0.5,_cq); for(const cc of _cq) if(cc.type==='bld'&&c.pos.x>cc.minX&&c.pos.x<cc.maxX&&c.pos.z>cc.minZ&&c.pos.z<cc.maxZ) inB++; }
ok(inB===0,'voitures IA dans un bâtiment: '+inB);
// feux : une voiture arrêtée au rouge
let redStop=false; for(let i=0;i<1800&&!redStop;i++){ Game.tick(1/60); for(const c of Traffic.cars){ if(c.mode!=='lane'||c.v>0.2) continue; const k=c.dir>0?Math.floor(c.s/B)+1:Math.ceil(c.s/B)-1; const Ii=c.axis===0?c.line:k, Ij=c.axis===0?k:c.line; if(World.hasLight(Ii,Ij) && lightPhase(c.axis,Traffic.t)==='R' && Math.abs(k*B-c.s)<World.interHalf(Ii,Ij)+16) redStop=true; } }
ok(redStop,'une voiture IA attend au feu rouge');
let turns=0; const orig=Traffic.placeLane.bind(Traffic); Traffic.placeLane=(c,...a)=>{ if(c.mode==='turn') turns++; return orig(c,...a); };
for(let i=0;i<1800;i++) Game.tick(1/60); Traffic.placeLane=orig;
ok(turns>3,'voitures IA qui tournent aux carrefours en 30 s: '+turns);
// piétons
ok(Peds.list.length>5,'piétons: '+Peds.list.length);
let pedRoad=0; for(const p of Peds.list) if(p.state==='walk'&&World.roadAt(p.pos.x,p.pos.z)) pedRoad++; ok(pedRoad===0,'piétons marchant sur la chaussée: '+pedRoad);
// police
Game.bustShow=0; Wanted.clear(); Game.enterCar(true); for(const u of [...Police.units]) Police.remove(u); v.setPose(START.x,START.z,0); for(let i=0;i<60;i++) Game.tick(1/60);
Wanted.report('carjack',true); ok(Wanted.stars>=1,'crime vu par la police → étoiles: '+Wanted.stars);
let maxU=0, minD=1e9, spawnNear=0, arrested=false; const seenIds=new Set();
for(let i=0;i<60*100;i++){ Game.tick(1/60); for(const u of Police.units){ if(!seenIds.has(u)){ seenIds.add(u); if(!u.fromPatrol && u.veh.pos.distanceTo(v.pos)<120) spawnNear++; } minD=Math.min(minD,u.veh.pos.distanceTo(v.pos)); chk(u.veh,'police'); } maxU=Math.max(maxU,Police.units.length); if(Arrest.on){ arrested=true; break; } }
ok(spawnNear===0,'aucune voiture de police n\\'apparaît à moins de 120 m ('+seenIds.size+' apparitions)');
ok(minD<45||arrested,'la police rejoint le joueur, ses agents finissent à pied (distance min des voitures '+minD.toFixed(0)+' m, max '+maxU+' unités'+(arrested?', interpellé':'')+')');
ok(arrested,'arrestation par un agent à pied si le joueur reste à l\\'arrêt'); for(let i=0;i<60*8&&Arrest.on;i++) Game.tick(1/60); ok(!Arrest.on&&Wanted.stars===0,'après l\\'interpellation : commissariat, plus d\\'étoiles'); Game.enterCar(true); v.setPose(START.x,START.z,0);
// évasion
Game.bustShow=0; v.setPose(START.x,START.z,0); for(let i=0;i<120;i++) Game.tick(1/60);
Wanted.report('carjack',true); for(let i=0;i<300;i++) Game.tick(1/60);
v.setPose(START.x+2400,START.z+1200,0); v.vel.set(0,0,0); let cleared=-1; let dbg=[]; for(let i=0;i<60*60;i++){ if(i===60*15) v.setPose(START.x+2400-2.3+120*3, START.z+1200+600, 0); if(i===60*22) v.setPose(START.x+2400-2.3+120*3, START.z+1200+600+180, 0); /* le joueur s'éloigne du dernier point repéré (règle du jeu) */ Game.tick(1/60); if(i%600==0) dbg.push((i/60)+'s st'+Wanted.stars+' lost'+Wanted.lostT.toFixed(0)+' seen'+Wanted.seenNow+' u'+Police.units.length+' h'+Police.helis.length+' o'+Officers.list.length); if(Wanted.stars===0){cleared=i/60;break;} } if(cleared<0) console.log(dbg.join(' | '));
ok(cleared>0,'police semée hors de vue après '+cleared.toFixed(0)+' s');
// à pied / intérieurs
v.setPose(START.x,START.z,0); for(let i=0;i<30;i++) Game.tick(1/60);
Input.press('exit'); Game.tick(1/60); ok(Game.mode==='foot','sortir de la voiture');
let door=null; for(const [,c] of Streamer.chunks) for(const d of c.doors) if(!door&&d.b.acc.kind==='house2') door=d; if(!door) for(const [,c] of Streamer.chunks) for(const d of c.doors) if(!door) door=d;
Foot.pos.set(door.x,CURB,door.z); Input.press('act'); for(let i=0;i<100&&Game.mode!=='interior';i++) Game.tick(1/60); ok(Game.mode==='interior','entrer dans un bâtiment ('+(Game.interior&&Game.interior.title)+')');
Input.keys.KeyW=true; for(let i=0;i<240;i++) Game.tick(1/60); Input.keys.KeyW=false;
const it=Game.interior; ok(Math.abs(Foot.pos.x)<it.W/2 && Math.abs(Foot.pos.z)<it.D/2,'reste dans les murs en marchant');
Foot.pos.set(it.exit.x,0,it.exit.z); Input.press('act'); Game.tick(1/60); ok(Game.mode==='foot','ressortir');
for(const kind of ['house','house2','shop','warehouse','lobby']){ const b={id:'t'+kind,w:12,d:10,acc:{kind,seed:42}}; const I=Interior.generate(b);
  let up='—'; if(I.stairs){ const s=I.stairs; let y=0; for(let z=s.z0-0.5;z<=s.z1+0.3;z+=0.05) y=Interior.floorAt(I,(s.x0+s.x1)/2,z,y); up=y.toFixed(2); }
  const nd=I.doors.length; ok(I.colliders.length>20,'intérieur '+kind+': '+I.colliders.length+' collisions, '+nd+' portes, étage atteint par l\\'escalier: '+up); }
Foot.pos.copy(v.pos); Foot.pos.x+=2; Input.press('exit'); Game.tick(1/60); ok(Game.mode==='car','remonter en voiture');
// nature : long trajet sur route de campagne avec pont
for(const c of [...Traffic.cars]) Traffic.remove(c); Traffic.target=0; { const vis=Crash.visOf(Game,v); if(vis&&vis.grp) CarDmg.reset(vis.grp); } v.pull=0; v.eng=1; v.health=100; v.setPose(-4800-2.2,-3000,0);   // v37 : route de campagne à l'ouest de l'île   // voiture remise en état : les chocs des essais précédents la faisaient tirer d'un côté (sortie de route aléatoire)
 Streamer.update(v.pos.x,v.pos.z,0,true); Input.keys.KeyW=true;
let below=0, bridge=0, fell=false; for(let i=0;i<60*45;i++){ Game.tick(1/60); chk(v,'nature'); const gh=World.heightAt(v.pos.x,v.pos.z); if(v.pos.y<gh-0.25) below++; if(World.terrainFlat(v.pos.x,v.pos.z)<WATER&&v.pos.y>WATER) bridge++; if(v.pos.y<WATER-1) {fell=true; console.log('CHUTE', v.pos.x.toFixed(1), v.pos.z.toFixed(1), 'vitesse', v.speed.toFixed(1), 'lacet', v.yaw.toFixed(2), 'tirage', JSON.stringify(v.dmgPull||v.pull||null), 'santé', (v.health||0).toFixed(0)); break;} }
Input.keys.KeyW=false;
ok(!fell&&below===0,'trajet nature 45 s: '+(v.pos.z+3000).toFixed(0)+' m parcourus, '+bridge+' frames sur pont, sous le sol: '+below);
let tris=0, meshes=0; Game.scene.traverse(o=>{ if(o.isMesh){ meshes++; const g=o.geometry; const n=(g.index?g.index.count:g.attributes.position.count)/3; tris+=o.isInstancedMesh?n*o.count:n; } });
ok(meshes<1560,'scène (v45 : 7 modèles de plus, 2 maillages instanciés chacun) : '+meshes+' objets, '+(tris/1e6).toFixed(2)+' M triangles');
console.log(R.join('\\n')); console.log(R.filter(r=>r.startsWith('FAIL')).length+' échec(s) / '+R.length);
`);
