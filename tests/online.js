// v48 : mode en ligne : un autre joueur simulé (présence), apparition à côté de l'hôte, tirs entre joueurs, explosions, discussion, mission en équipe
require('./harness')(`
Math.random=(function(){let s=11;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const G=Game; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
Streamer.update(G.player.pos.x,G.player.pos.z,0,true); for(let i=0;i<20;i++) G.tick(1/30);
G.startOnFoot && G.startOnFoot(); if(G.mode==='car') G.exitCar(); for(let i=0;i<10;i++) G.tick(1/30); console.log('mode',G.mode);
// salle simulée
let mine=null; const room={ presence(p){ mine=JSON.parse(JSON.stringify(p)); return Promise.resolve(); }, peers(){ return []; }, onPeers(){ return ()=>{}; }, leave(){ return Promise.resolve(); } };
Online.room=room; Online.on=true; Online.code='ABC234'; Online.host=false; Online.placed=false; Online.joinedAt=-1e9; Online.state='on';
ok(Online.clean('ab-c 23 4x')==='ABC234' && Online.newCode().length===6, 'codes de 6 caractères');
const hx=Foot.pos.x+60, hz=Foot.pos.z+10;
const st=(x,z,extra)=>Object.assign([0,x,0,z,0,0,'super',0xff0000,'',0,100,0],extra||{});
let evs=[]; const host=()=>({ peer:'hostpeer', sameTab:false, presence:{ v:1, n:'Karim', lv:12, host:true, s:st(hx,hz), ev:evs.slice(), ap:[0,0x8d5524,0x111111,0x223344,0x111111,0x223344,0x111111,0x222222,'short',1.82], obj:{t:'Livraison',x:hx+200,z:hz} } });
const meP={ peer:'mepeer', sameTab:true, presence:{} };
let p=host(); Online.onPeers({ peers:[meP,p], joined:[meP,p], left:[], updated:[] });
ok(Online.me==='mepeer' && Online.remotes.size===1, 'l\\'autre joueur est connu');
ok(Math.hypot(Foot.pos.x-hx,Foot.pos.z-hz)<5, 'en arrivant, on apparaît à côté de l\\'hôte ('+Math.hypot(Foot.pos.x-hx,Foot.pos.z-hz).toFixed(1)+' m)');
ok(Online.objective && Online.objective.t==='Livraison', 'objectif de mission de l\\'hôte reçu');
for(let i=0;i<10;i++) G.tick(1/30);
const r=Online.remotes.get('hostpeer');
ok(r && Math.hypot(r.pos.x-hx,r.pos.z-hz)<0.5, 'position de l\\'autre joueur suivie');
G.tick(1/30); ok(mine && mine.v===1 && Array.isArray(mine.s) && mine.s.length===12 && JSON.stringify(mine).length<4096, 'ma présence est envoyée ('+JSON.stringify(mine).length+' octets)');
// il me tire dessus
const hp0=Weapons.hp; evs.push({i:1,k:'hit',to:'mepeer',d:25,t:Date.now()}); p=host(); Online.onPeers({ peers:[meP,p], joined:[], left:[], updated:[p] });
ok(Weapons.hp<hp0, 'touché par un autre joueur : vie '+hp0+' → '+Math.round(Weapons.hp));
// la même balle n'est pas comptée deux fois
const hp1=Weapons.hp; p=Object.assign({},host()); p.presence=Object.assign({},p.presence,{s:st(hx+1,hz)}); Online.onPeers({ peers:[meP,p], joined:[], left:[], updated:[p] });
ok(Weapons.hp===hp1, 'un événement n\\'est appliqué qu\\'une fois');
// discussion
evs.push({i:2,k:'chat',m:'On se retrouve au port ?',t:Date.now()}); p=host(); Online.onPeers({ peers:[meP,p], joined:[], left:[], updated:[p] });
ok(Online.chat.some(c=>c.who==='Karim' && c.txt.includes('port')), 'message reçu dans la discussion');
Online.say('Ok, j\\'arrive'); ok(mine.ev.some(e=>e.k==='chat' && e.m==='Ok, j\\'arrive'), 'mon message part dans ma présence');
// je lui tire dessus : rayon vers lui
Online.remotes.get('hostpeer').pos.set(Foot.pos.x+8, World.heightAt(Foot.pos.x+8,Foot.pos.z), Foot.pos.z); Online.remotes.get('hostpeer').st=st(Foot.pos.x+8,Foot.pos.z);
const o=new THREE.Vector3(Foot.pos.x,Foot.pos.y+1.4,Foot.pos.z), d=new THREE.Vector3(1,0,0);
const h=Ballistics.cast(G,o,d,40); ok(h.kind==='remote', 'les balles touchent les autres joueurs (touché : '+h.kind+')');
Ballistics.apply(G,h,d,30,Foot.pos); ok(mine.ev.some(e=>e.k==='hit' && e.to==='hostpeer' && e.d===30), 'le coup est signalé à la victime');
// explosion d'un autre joueur juste à côté
const hp2=Weapons.hp; evs.push({i:3,k:'boom',p:[Foot.pos.x+2,1,Foot.pos.z],r:7,d:60,t:Date.now()}); p=host(); Online.onPeers({ peers:[meP,p], joined:[], left:[], updated:[p] });
ok(Weapons.hp<hp2 && !Wanted.stars, 'explosion d\\'un autre joueur : dégâts reçus, pas d\\'étoiles pour moi');
// mission en équipe
const m0=Career.s.money; evs.push({i:4,k:'mdone',t:'Livraison',m:2000,x:150,t2:0,t:Date.now()}); p=host(); Online.onPeers({ peers:[meP,p], joined:[], left:[], updated:[p] });
ok(Career.s.money-m0===1000, 'mission réussie par l\\'hôte : la moitié de la récompense ('+fmtEur(Career.s.money-m0)+')');
// il part
Online.onPeers({ peers:[meP], joined:[], left:[p], updated:[] }); ok(Online.remotes.size===0, 'joueur parti : retiré');
Online.leave(true); ok(!Online.on, 'quitter la partie');
console.log(fails+' échec(s)');
`);
