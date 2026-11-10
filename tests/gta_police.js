// v30 : recherche façon GTA V — accidents, témoins, délit de fuite, champs de vision, zone de recherche, cachettes
require('./harness')(`
Math.random=(function(){let s=5;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); Arrest.start=()=>{}; Game.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
for (let i=0;i<30;i++) Game.tick(1/30);
const G=Game, v=G.player;
const reset=()=>{ for(const u of Police.units.slice()) Police.remove(u); Officers.removeWhere(o=>!o.station); Wanted.clear(); Wanted.hitRun=null; };
const clearPeds=()=>{ while (Peds.list.length) Peds.remove(Peds.list.length-1); };
const noTraffic=()=>{ for (const c of Traffic.cars.slice()) if (!c.parked) Traffic.cars.splice(Traffic.cars.indexOf(c),1); };
const ctx=(x,z,sp)=>({ ppos:new THREE.Vector3(x,0,z), pvel:new THREE.Vector3(0,0,0), pspeed:sp||0, px:x, pz:z, hidden:false, cover:false });
const step=(sec,c)=>{ for(let i=0;i<sec*30;i++) Wanted.update(1/30,c); };
const X=v.pos.x, Z=v.pos.z;
// 1) accident sans police : aucune étoile
reset(); clearPeds(); noTraffic(); Wanted.report('reckless', undefined, {x:X,z:Z}); step(10, ctx(X,Z)); ok(Wanted.stars===0, 'accrochage sans police : aucune étoile');
// 2) gros choc puis on s'arrête : rien ; gros choc puis fuite avec témoin : un appel, 1 étoile
reset(); Peds.trySpawn && 0; Wanted.crash({x:X,z:Z}, 14); step(5, ctx(X+3,Z,0)); ok(!Wanted.hitRun && Wanted.stars===0, 'gros choc, on s\\'arrête : pas de délit de fuite');
reset(); const p0 = Peds.spawnWalker(Math.random, X+8, Z+6); Wanted.crash({x:X,z:Z}, 14); let t=0; const c2=ctx(X+60,Z,20); step(12, c2);
ok(Wanted.stars===1, 'gros choc puis fuite devant un témoin : un témoin appelle, 1 étoile ('+Wanted.stars+')');
reset(); clearPeds(); noTraffic(); Wanted.crash({x:X,z:Z}, 14); step(12, ctx(X+60,Z,20)); ok(Wanted.stars===0, 'gros choc puis fuite sans témoin : aucune étoile');
// 3) passant renversé : témoin → 1 étoile ; personne autour → rien
reset(); clearPeds(); noTraffic(); Wanted.report('pedHit', undefined, {x:X,z:Z}); step(10, ctx(X,Z)); ok(Wanted.stars===0, 'passant renversé sans aucun témoin : aucune étoile');
reset(); Peds.spawnWalker(Math.random, X+10, Z+4); Wanted.report('pedHit', undefined, {x:X,z:Z}); step(10, ctx(X,Z)); ok(Wanted.stars===1, 'passant renversé devant un témoin : 1 étoile');
// 4) champ de vision : voiture de police tournée vers toi / dos à toi
reset(); clearPeds();
{ const u = Police.add(new PoliceUnit(X, Z-40, 0)); u.mode='parked';
  ok(Wanted.copsSee({x:X,z:Z}, 70), 'police tournée vers toi à 40 m : elle te voit');
  u.veh.yaw = Math.PI; ok(!Wanted.copsSee({x:X,z:Z}, 70), 'police dos à toi à 40 m : elle ne te voit pas');
  u.veh.setPose(X, Z-10, Math.PI); ok(Wanted.copsSee({x:X,z:Z}, 70), 'police dos à toi mais à 10 m : elle te repère');
  Police.remove(u); }
// 5) accident devant la police (champ de vision) : 1 étoile ; toucher une voiture de police : 1 étoile
reset(); { const u = Police.add(new PoliceUnit(X, Z-40, 0)); u.mode='parked'; Wanted.report('reckless', undefined, {x:X,z:Z}); ok(Wanted.stars===1, 'accrochage sous les yeux de la police : 1 étoile'); Police.remove(u); }
reset(); { const o={ kind:'police', speed:0, pos:new THREE.Vector3(X+3,0,Z) }; v.vel.set(0,0,6); v.speed=6; G.onVehHit(v, o, 3); ok(Wanted.stars===1, 'toucher une voiture de police : 1 étoile'); v.vel.set(0,0,0); v.speed=0; }
// 6) zone de recherche, cachette (tunnel) et changement de voiture hors de vue
reset(); Wanted.raise(2); Wanted.lostT=0.5; Wanted.lastSeen={x:X,z:Z};
ok(Wanted.zoneR() > 100, 'zone de recherche à 2 étoiles : rayon '+Wanted.zoneR()+' m');
{ Scenic.near(0,0,1,[]); const T = Scenic.S.find(q=>q.tag==='tun' && q.s > Scenic.tunSpan[0]+100); ok(G.inCover({x:T.x,z:T.z}) && !G.inCover({x:X,z:Z}), 'dans le tunnel : à l\\'abri des regards'); }
{ let a=0; reset(); Wanted.raise(2); Wanted.lastSeen={x:X,z:Z}; Wanted.lostT=0.5; const c=ctx(X+20,Z); c.cover=true; let t1=0; while(Wanted.stars>0 && t1<60){ Wanted.update(1/30,c); t1+=1/30; }
  reset(); Wanted.raise(2); Wanted.lastSeen={x:X,z:Z}; Wanted.lostT=0.5; const c2b=ctx(X+300,Z); let t2=0; while(Wanted.stars>0 && t2<60){ Wanted.update(1/30,c2b); t2+=1/30; }
  ok(t1 < t2, 'caché, on sème la police plus vite ('+t1.toFixed(1)+' s contre '+t2.toFixed(1)+' s à découvert)'); }
reset(); Wanted.raise(2); Wanted.lostT=1; Wanted.seenNow=false; const l0=Wanted.lostT; Wanted.swapCar(); ok(Wanted.lostT > l0 + 5, 'changer de voiture hors de vue : la police perd ta trace plus vite');
console.log(fails+' échec(s)');
`);
