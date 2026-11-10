// v47 : sauvegarde de carrière : plusieurs carrières, reprise exacte de la situation (commissariat, voiture abîmée, intérieur, vie, munitions)
const store = global.__store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
// ancienne sauvegarde unique (v46) : doit devenir « Ma carrière »
store['asphalte.save.v1'] = JSON.stringify({ v: 1, money: 23456, xp: 5000, cars: [{ id: 'saetta', type: 'super', color: 2, up: {} }], props: {}, guns: { pistol: 40, smg: 90 }, gunOwn: { pistol: true, smg: true } });
require('./harness')(`
const store=__store;
Math.random=(function(){let s=7;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const G=Game; let v=G.player; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
Streamer.update(v.pos.x,v.pos.z,0,true); for(let i=0;i<30;i++) G.tick(1/30);
ok(Career.s.money===23456 && Career.s.name==='Ma carrière' && SaveSys.index.length===1, 'ancienne sauvegarde reprise dans « Ma carrière » ('+fmtEur(Career.s.money)+')');
const firstId=Career.s.id;
// 1) au volant, voiture abîmée, puis on « quitte »
G.enterCar(true); v=G.player; v.setPose(START.x+40,START.z+120,1.2); Streamer.update(v.pos.x,v.pos.z,0,true);
for(let i=0;i<10;i++) G.tick(1/30);
const vis=Crash.visOf(G,v); Crash.hit(G,v,{px:v.pos.x+Math.sin(v.yaw)*2,pz:v.pos.z+Math.cos(v.yaw)*2,nx:-Math.sin(v.yaw),nz:-Math.cos(v.yaw),imp:18,vt:0,scrape:false});
const D=CarDmg.of(vis.grp); D.tflat[1]=1; D.flat[1]=1; D.glass[0]=1;
v.health=55; Weapons.hp=63; Career.save();
const W=JSON.parse(store['asphalte.career.'+firstId]).world;
ok(W && W.mode==='car' && Math.abs(W.car.x-v.pos.x)<0.1 && W.car.health===55 && W.car.log && W.car.log.length===1 && W.car.tflat[1]===1 && W.hp===63, 'situation enregistrée : au volant, santé voiture 55, 1 bosse, pneu crevé, vie 63');
// on simule une relance : tout bouge, puis on recharge
G.exitCar && G.mode==='car' && G.exitCar(); Foot.pos.set(START.x,0,START.z); v.setPose(START.x+5,START.z,0); v.health=100; Weapons.hp=100;
Career.init(); SaveSys.restoreWorld(G); v=G.player;
ok(G.mode==='car' && Math.hypot(v.pos.x-W.car.x,v.pos.z-W.car.z)<0.05 && Math.abs(v.yaw-W.car.yaw)<0.01, 'relance : de retour au volant, au même endroit');
const D2=CarDmg.of(Crash.visOf(G,v).grp);
ok(v.health===55 && D2.tflat[1]===1 && D2.glass[0]===1 && D2.cr && (D2.cr.hits.length+D2.cr.nDent)>=1 && Weapons.hp===63, 'dégâts rétablis (santé 55, pneu, vitre, bosse rejouée), vie 63');
for(let i=0;i<20;i++) G.tick(1/30);
// 2) arrêté : on ressort au commissariat, l'amende est payée, et c'est là qu'on reprend
G.exitCar(); for(let i=0;i<10;i++) G.tick(1/30);
const m0=Career.s.money; Arrest.on=true; Arrest.finish(G);
const at={x:Foot.pos.x,z:Foot.pos.z}; const W2=JSON.parse(store['asphalte.career.'+firstId]);
ok(W2.money<m0 && W2.world.mode==='foot' && Math.hypot(W2.world.foot.x-at.x,W2.world.foot.z-at.z)<0.1, 'arrêté : sauvegardé devant le commissariat avec l\\'amende ('+fmtEur(m0-W2.money)+')');
Foot.pos.set(START.x,0,START.z); Career.init(); SaveSys.restoreWorld(G);
ok(G.mode==='foot' && Math.hypot(Foot.pos.x-at.x,Foot.pos.z-at.z)<0.1 && Career.s.money===W2.money, 'relance : on réapparaît au commissariat avec l\\'argent en moins');
ok(!Wanted.stars, 'pas d\\'étoiles au retour');
// 3) dans un bâtiment
let door=null; Streamer.update(START.x,START.z,0,true); Streamer.forDoors(START.x,START.z,120,d=>{ if(!door && d.b && d.b.acc) door=d; });
if(door){ Foot.pos.set(door.x,0,door.z); G.enterBuilding(door); for(let i=0;i<10;i++) G.tick(1/30); const lx=Foot.pos.x+0.5, lz=Foot.pos.z+0.5; Foot.pos.x=lx; Foot.pos.z=lz; Career.save();
  G.exitBuilding(); Foot.pos.set(START.x,0,START.z); Career.init(); SaveSys.restoreWorld(G);
  ok(G.mode==='interior' && G.exitDoor && G.exitDoor.b.id===door.b.id && Math.hypot(Foot.pos.x-lx,Foot.pos.z-lz)<0.1, 'relance : de retour dans le même bâtiment ('+door.b.acc.kind+')');
  G.exitBuilding(); } else ok(false,'pas de porte trouvée');
// 4) plusieurs carrières
const s2=SaveSys.create('Inès'); ok(Career.s.name==='Inès' && Career.s.money===1500 && SaveSys.index.length===2, 'nouvelle carrière « Inès » : 1 500 €');
Career.s.money=777; Career.save();
ok(SaveSys.select(firstId) && Career.s.money===W2.money && Career.s.name==='Ma carrière', 'on revient à « Ma carrière » : son argent est intact');
ok(SaveSys.select(s2.id) && Career.s.money===777, 'et « Inès » a gardé ses 777 €');
ok(!SaveSys.remove(s2.id), 'impossible de supprimer la carrière en cours');
SaveSys.select(firstId); ok(SaveSys.remove(s2.id) && SaveSys.index.length===1 && !store['asphalte.career.'+s2.id], 'suppression d\\'une autre carrière');
// v49 : fichier de sauvegarde : tout effacé (nouvelle version du fichier, Safari vidé), puis on recharge le fichier
Career.s.money=4242; Career.save(); const B=SaveSys.bundle(); const txt=JSON.stringify(B);
ok(B.kind==='asphalte-sauvegarde' && B.careers.length===SaveSys.index.length && txt.length<300000, 'fichier de sauvegarde : '+B.careers.length+' carrière(s), '+Math.round(txt.length/1024)+' Ko');
for(const k of Object.keys(store)) delete store[k]; SaveSys.index=[]; SaveSys.activeId=null; Career.init();
ok(Career.s.money===1500, 'appareil vidé : la carrière repart de zéro');
const R=SaveSys.importText(txt); ok(R.ok && Career.s.money===4242 && Career.s.name==='Ma carrière', 'fichier rechargé : carrière retrouvée ('+R.msg+')');
ok(!SaveSys.importText('{"x":1}').ok && !SaveSys.importText('pas du json').ok, 'un mauvais fichier est refusé');
console.log(fails+' échec(s)');
`);
