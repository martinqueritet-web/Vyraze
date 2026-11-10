// v25 : recherche façon GTA (étoiles selon la gravité, témoins), police qui tire à 3 étoiles, armes et armureries.
require('./harness')(`
Math.random=(function(){let s=7;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); Arrest.start=()=>{}; Game.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
for (let i=0;i<30;i++) Game.tick(1/30);
const G=Game, v=G.player, P0={x:v.pos.x,z:v.pos.z};
const reset=()=>{ for(const u of Police.units.slice()) Police.remove(u); Officers.removeWhere(o=>!o.station); Wanted.clear(); Weapons.hp=100; Weapons.downT=0; };
const run=(sec,fn)=>{ for(let i=0;i<sec*60;i++){ fn&&fn(i); Game.tick(1/60); } };

// 1) petits délits : jamais plus d'une étoile
reset(); for(let k=0;k<6;k++) Wanted.report('theft', true, v.pos); ok(Wanted.stars===1, 'six vols vus par la police : 1 étoile ('+Wanted.stars+')');
reset(); for(let k=0;k<10;k++) Wanted.report('minor', false, v.pos); run(8); ok(Wanted.stars===0, 'mobilier renversé sans témoin policier : aucune étoile');
reset(); for(let k=0;k<8;k++) Wanted.report('minor', true, v.pos); ok(Wanted.stars===1, 'dégâts répétés sous les yeux de la police : 1 étoile ('+Wanted.stars+')');
// 2) coups de feu sans policier : un témoin appelle, 1 étoile, quelques secondes plus tard
reset(); for(let k=0;k<30;k++) Wanted.gunfire(v.pos, false); const s0=Wanted.stars; let tCall=-1; run(10,(i)=>{ if(tCall<0&&Wanted.stars>0) tCall=i/60; });
ok(s0===0 && Wanted.stars===1 && tCall>2, '30 coups de feu sans police : témoin au bout de '+tCall.toFixed(1)+' s, 1 étoile (pas 2)');
// 3) tirer sur un passant sans police : 2 étoiles au plus
reset(); Wanted.report('shootCiv', false, v.pos); run(9); ok(Wanted.stars===2, 'passant touché, signalé par un témoin : 2 étoiles ('+Wanted.stars+')');
// 4) police : 3, puis 4 et 5 étoiles si l'on continue
reset(); Wanted.report('shootCop', true, v.pos); ok(Wanted.stars===3, 'tir sur la police : 3 étoiles');
Wanted.report('killCop', true, v.pos); Wanted.report('killCop', true, v.pos); ok(Wanted.stars===4, 'deux policiers neutralisés de plus : 4 étoiles ('+Wanted.stars+')');
for(let k=0;k<4;k++) Wanted.report('killCop', true, v.pos); ok(Wanted.stars===5, 'massacre de policiers : 5 étoiles ('+Wanted.stars+')');
// 5) effectifs par étoile
const units=(st)=>{ reset(); v.setPose(P0.x,P0.z,0); Wanted.raise(st); let mx=0; run(20,()=>{ Wanted.stars=st; Wanted.lostT=Math.min(Wanted.lostT,-3); Weapons.hp=100; Weapons.downT=0; v.health=100; mx=Math.max(mx,Police.units.filter(u=>u.mode!=='leave'&&u.mode!=='block').length); }); return mx; };
const u1=units(1), u2=units(2), u3=units(3);
ok(u1<=1 && u2<=2 && u3<=4 && u3>=2, 'voitures de police : '+u1+' à 1 étoile, '+u2+' à 2, '+u3+' à 3 (avant : 2, 4, 6)');
// 6) à pied à 3 étoiles : les policiers tirent ; à 2 étoiles, non
const fireTest=(st)=>{ reset(); G.exitCar && G.mode==='car' && G.exitCar(); if(G.mode!=='foot'){ G.mode='foot'; G.scene.add(Foot.model); } Foot.pos.set(P0.x+3, World.heightAt(P0.x+3,P0.z), P0.z); Wanted.raise(st); CopFire.shots=0; CopFire.hits=0; let minHp=100;
  run(35,()=>{ Wanted.stars=st; Wanted.lostT=Math.min(Wanted.lostT,-3); minHp=Math.min(minHp,Weapons.hp); if(Weapons.downT){ Weapons.downT=0; Weapons.hp=100; } });
  return { shots: CopFire.shots, hits: CopFire.hits, minHp, shooters: Officers.list.filter(o=>o.state==='shoot').length }; };
const f2=fireTest(2), f3=fireTest(3);
console.log('2 étoiles', JSON.stringify(f2), '· 3 étoiles', JSON.stringify(f3));
ok(f2.shots===0, 'à 2 étoiles, la police ne tire pas');
ok(f3.shots>5 && f3.hits>0 && f3.hits<f3.shots && f3.minHp<100, 'à 3 étoiles, la police tire : '+f3.shots+' tirs, '+f3.hits+' touchés, santé mini '+f3.minHp.toFixed(0));
// 7) en voiture à 3 étoiles : tirs depuis les voitures, impacts sur ta voiture (modèle courant)
reset(); G.mode='foot'; G.scene.add(Foot.model);
{ const c=new TrafficCar('sedan',0x335577); c.pos.set(P0.x+20,World.heightAt(P0.x+20,P0.z+40),P0.z+40); c.yaw=0; c.mode='dyn'; c.parked=true; Traffic.add(c); Foot.pos.set(c.pos.x+2,c.pos.y,c.pos.z); PlayerCars.take(G,{kind:'traffic',car:c}); }
Wanted.raise(3); CopFire.shots=0; CopFire.hits=0; const h0=G.player.health;
run(40,(i)=>{ Wanted.stars=3; Wanted.lostT=Math.min(Wanted.lostT,-3); Input.keys={}; });
const D=G.car.mm.group.userData.dmg; console.log('en voiture', CopFire.shots, 'tirs,', CopFire.hits, 'touchés, santé', h0.toFixed(0), '→', G.player.health.toFixed(0), 'décalques', D&&D.dec?D.dec.count:0, 'vitres', D?D.glass.join(''):'');
ok(CopFire.shots>3 && G.player.health<h0, 'en voiture, la police tire et ta voiture perd de la santé');
ok(D && ((D.dec&&D.dec.count>0) || D.glass.some(g=>g) || D.ghits.some(g=>g)), 'impacts de balles visibles sur ta voiture');
reset();
// 8) armes : six armes, plombs du fusil à pompe, lunette
ok(Object.keys(WEAPONS).length===21 && WEAPONS.shotgun.pellets===8 && WEAPONS.sniper.zoom, '21 armes (pompe à 8 plombs, lunette sur le fusil de précision)');
Career.s.money+=1e6; Career.s.xp+=1e6;
G.mode='foot'; G.scene.add(Foot.model);
for (const it of ARMORY) Armory.buy(G, it);
ok(ARMORY.every(it=>Weapons.owned()[it.k]>0 && Armory.owns(it.k)), 'toutes les armes achetées avec leurs munitions');
{ const before=Weapons.owned().shotgun; Armory.ammo(G, ARMORY.find(a=>a.k==='shotgun')); ok(Weapons.owned().shotgun===before+12, 'boîte de munitions du fusil à pompe : +12'); }
// tir au fusil à pompe : 8 plombs, un seul signalement
{ Weapons.equip('shotgun'); Weapons.cd=0; Weapons.reloadT=0; Weapons.clip=6; const n0=Decals.mesh?Decals.mesh.count:0, s0=Wanted.log.length; Wanted.gunT=0;
  Cam.footPitch=0.9; for(let i=0;i<3;i++) Game.tick(1/60); Weapons.updateFoot(1/60, G, true, true, WEAPONS.shotgun, Weapons.owned(), 'shotgun');
  const n1=Decals.mesh?Decals.mesh.count:0; ok(n1-n0>=3, 'fusil à pompe : '+(n1-n0)+' impacts pour un tir'); ok(Wanted.log.length-s0<=1, 'un tir = un seul signalement'); }
// lunette
{ Weapons.equip('sniper'); Weapons.aimK=1; for(let i=0;i<90;i++) Cam.update(1/60, G); ok(G.camera.fov<25, 'fusil de précision : zoom en visée (champ '+G.camera.fov.toFixed(0)+'°)'); Weapons.aimK=0; Weapons.equip(''); }
// 9) armureries dans la ville
{ const L=Places.inRect(P0.x-2500,P0.z-2500,P0.x+2500,P0.z+2500,[]); const gs=L.filter(p=>p.t==='gunshop'); const d=gs.length?Math.min(...gs.map(p=>Math.hypot(p.x-P0.x,p.z-P0.z))):-1;
  ok(gs.length>=3, gs.length+' armureries dans un rayon de 2,5 km (la plus proche à '+Math.round(d)+' m)'); }
// 10) semer la police à 1 étoile : rapide
reset(); v.setPose(P0.x,P0.z,0); if(G.mode!=='car'){ Game.enterCar && Game.enterCar(true); } Wanted.raise(1); Wanted.lostT=0; Wanted.lastSeen={x:P0.x-500,z:P0.z};
for(const u of Police.units.slice()) Police.remove(u); let t=0; while(Wanted.stars>0 && t<40){ Police.spawnT=99; Wanted.update(1/60,{ppos:v.pos,pvel:v.vel,px:v.pos.x,pz:v.pos.z,hidden:false}); t+=1/60; }
ok(t>5 && t<10, 'hors de vue à 1 étoile : semée en '+t.toFixed(1)+' s');
console.log(fails+' échec(s)');
`);
