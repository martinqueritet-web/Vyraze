// v51 : mes voitures (garées, enregistrées, remises en place), inventaire d'armes, passager en ligne
const store = global.__store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
require('./harness')(`
const store=__store;
Math.random=(function(){let s=5;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const G=Game; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
Streamer.update(G.player.pos.x,G.player.pos.z,0,true); for(let i=0;i<20;i++) G.tick(1/30);
MyCars.sync(G);
// j'achète une voiture : la Saetta reste garée où elle était
Career.s.money=500000; Career.s.xp=400000;
const sx=G.player.pos.x, sz=G.player.pos.z;
const p={x:sx+80,z:sz+40}; Streamer.update(p.x,p.z,0,true);
ok(Places.buy(G,p,'sport',0x1d5fd6), 'achat d\\'une sportive');
for(let i=0;i<10;i++) G.tick(1/30);
let W=MyCars.where(G); const sa=W.find(e=>e.main), sp=W.find(e=>e.rec.type==='sport');
ok(sa && sa.state==='parked' && Math.hypot(sa.x-sx,sa.z-sz)<6, 'la Saetta est repérée, garée là où je l\\'ai laissée');
ok(sp && sp.state==='drive', 'la sportive : au volant');
G.exitCar(); for(let i=0;i<5;i++) G.tick(1/30);
Career.save(); const saved=JSON.parse(store['asphalte.career.'+Career.s.id]);
ok(saved.cars.find(c=>c.id==='saetta').at && saved.cars.find(c=>c.type==='sport').at, 'positions des deux voitures enregistrées');
// on « relance » : les voitures du monde disparaissent, puis la carrière est rechargée
for(const c of Traffic.cars.slice()) if(c.pveh && c.pveh.ownId) Traffic.remove(c);
MyCars.synced=false; Career.init(); SaveSys.restoreWorld(G); MyCars.sync(G);
W=MyCars.where(G); const sa2=W.find(e=>e.main);
ok(sa2 && sa2.state==='parked' && Math.hypot(sa2.x-saved.cars.find(c=>c.id==='saetta').at.x, sa2.z-saved.cars.find(c=>c.id==='saetta').at.z)<0.5, 'après relance, la Saetta est revenue à sa place');
ok(Traffic.cars.filter(c=>c.pveh && c.pveh.ownId==='saetta').length===1, 'pas de doublon');
// on peut remonter dedans
Foot.pos.set(sa2.x+1.5, World.heightAt(sa2.x+1.5,sa2.z), sa2.z); for(let i=0;i<3;i++) G.tick(1/30);
const n=PlayerCars.nearest(G); ok(n && PlayerCars.take(G,n) && G.player.ownId==='saetta', 'on remonte dans la Saetta garée');
// inventaire
Weapons.give('pistol',40); Weapons.give('carbine',90); Weapons.give('knife',1);
ok(Inventory.list().join(',').includes('knife') && Inventory.list().includes('carbine'), 'inventaire : '+Inventory.list().join(', '));
// passager
G.exitCar(); for(let i=0;i<3;i++) G.tick(1/30);
let mine=null; Online.room={ presence(p){ mine=p; return Promise.resolve(); }, peers(){return [];}, onPeers(){return ()=>{};}, leave(){return Promise.resolve();} }; Online.on=true; Online.code='ABC234'; Online.placed=true; Online.joinedAt=-1e9;
const cx=Foot.pos.x+2.5, cz=Foot.pos.z; const st=(x,z,sp)=>[1,x,0,z,0.3,sp,'cross',0x2266cc,'',0,100,0];
const mk=(x,z,sp)=>({peer:'d1',sameTab:false,presence:{v:1,n:'Karim',lv:5,host:true,s:st(x,z,sp),ev:[],ap:[0]}});
Online.onPeers({peers:[{peer:'me',sameTab:true,presence:{}},mk(cx,cz,0)],joined:[],left:[],updated:[]}); for(let i=0;i<3;i++) G.tick(1/30);
ok(/passager/.test(Online.rideLabel(G)), 'invite : '+Online.rideLabel(G));
ok(Online.actRide(G) && Online.riding, 'je monte en passager');
Online.onPeers({peers:[{peer:'me',sameTab:true,presence:{}},mk(cx+50,cz+10,15)],joined:[],left:[],updated:[]}); for(let i=0;i<60;i++) G.tick(1/30);
ok(Math.hypot(Foot.pos.x-(cx+50),Foot.pos.z-(cz+10))<1.5 && mine.s[0]===4 && mine.ride==='d1', 'je suis transporté avec la voiture ('+Math.hypot(Foot.pos.x-(cx+50),Foot.pos.z-(cz+10)).toFixed(1)+' m)');
const q={peer:'d1',sameTab:false,presence:Object.assign(mk(cx+50,cz+10,0).presence,{s:[0,cx+52,0,cz+10,0,0,'cross',0,'',0,100,0]})};
Online.onPeers({peers:[{peer:'me',sameTab:true,presence:{}},q],joined:[],left:[],updated:[q]}); for(let i=0;i<3;i++) G.tick(1/30);
ok(!Online.riding, 'le conducteur sort : je descends aussi');
console.log(fails+' échec(s)');
`);
