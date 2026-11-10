// v57 : groupes (invitation, acceptation, chef, départ), mission coopérative validée par le chef, récompenses, cinématiques
require('./harness')(`
Math.random=(function(){let s=7;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const G=Game; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
Streamer.update(G.player.pos.x,G.player.pos.z,0,true); for(let i=0;i<20;i++) G.tick(1/30);
if(G.mode==='car') G.exitCar(); for(let i=0;i<10;i++) G.tick(1/30);
let mine=null; const room={ presence(p){ mine=JSON.parse(JSON.stringify(p)); return Promise.resolve(); }, leave(){ return Promise.resolve(); } };
const join=(host)=>{ Online.room=room; Online.on=true; Online.code='ABC234'; Online.host=host; Online.placed=true; Online.joinedAt=-1e9; Online.state='on'; Online.remotes.clear(); Online.evs=[]; Online.seq=0; };
const st=(x,z)=>[0,x,0,z,0,0,'super',0xff0000,'',0,100,0];
const meP={ peer:'mepeer', sameTab:true, presence:{} };
let evs=[], fx=0, fz=0, party=null, seq=0;
const ami=()=>({ peer:'amipeer', presence:{ v:1, n:'Inès', lv:5, host:false, s:st(fx,fz), ev:evs.slice(), ap:[1,0x8d5524,0x111111,0x223344,0x111111,0x223344,0x111111,0x222222,'long',1.68], party } });
const push=()=>{ const p=ami(); Online.onPeers({ peers:[meP,p], joined:[], left:[], updated:[p] }); };
const send=(e)=>{ e.i=++seq; e.t=Date.now(); evs.push(e); push(); };
const moveMe=(x,z)=>{ Foot.pos.set(x,World.heightAt(x,z),z); };

/* ===== côté chef ===== */
join(true); fx=Foot.pos.x+5; fz=Foot.pos.z; push();
ok(Online.remotes.has('amipeer'), 'l\\'autre joueur est dans la partie');
ok(Party.invite('amipeer') && Party.isLeader() && mine.ev.some(e=>e.k==='pinv' && e.to==='amipeer'), 'invitation envoyée, je deviens chef du groupe');
send({k:'pacc',to:'mepeer',pid:Party.p.partyId});
ok(Party.p.members.length===2 && Party.p.members.includes('amipeer'), 'acceptation reçue : 2 membres');
ok(mine.party && mine.party.m.length===2 && mine.party.l==='mepeer', 'l\\'état du groupe est publié par le chef');
const r0=Party.start('tournee'); ok(r0.ok && Party.mission && Party.mission.pts.length===3, 'mission « Tournée express » lancée ('+(r0.why||'ok')+')');
ok(mine.ev.some(e=>e.k==='pstart' && e.mid==='tournee' && e.pts.length===3), 'le départ est envoyé aux membres avec les points');
ok(Cine.on && Cine.seq.id==='coop_intro', 'cinématique d\\'intro lancée');
const c1=Cine.camAt(0), c2=Cine.camAt(2.2), c3=Cine.camAt(8.9);
ok(Math.hypot(c1.pos[0]-c2.pos[0],c1.pos[2]-c2.pos[2])>1 && Math.hypot(c3.pos[0]-Cine.anchor.x,c3.pos[2]-Cine.anchor.z)<8, 'la caméra suit ses pistes autour du point d\\'ancrage');
ok(Cine.fill('{title}.')==='Tournée express.', 'dialogue rempli avec le titre de la mission');
Cine.skip(); ok(!Cine.on, 'cinématique passée');
const money0=Career.s.money, xp0=Career.s.xp||0;
// étape 1 : un membre l'atteint (objectif « rejoindre » : il suffit d'un joueur)
const q0=Party.mission.pts[0]; fx=q0.x; fz=q0.z; push(); for(let i=0;i<5;i++) G.tick(1/30);
ok(Party.mission && Party.mission.step===1, 'étape 1 validée par le chef grâce à la position de l\\'autre membre');
ok(mine.party && mine.party.ms && mine.party.ms.step===1, 'la nouvelle étape est publiée');
const q1=Party.mission.pts[1]; moveMe(q1.x,q1.z); for(let i=0;i<5;i++) G.tick(1/30);
ok(Party.mission && Party.mission.step===2, 'étape 2 validée (moi sur place)');
const q2=Party.mission.pts[2]; moveMe(q2.x,q2.z); for(let i=0;i<5;i++) G.tick(1/30);
ok(!Party.mission, 'mission terminée');
ok(Career.s.money-money0===COOP_BY_ID.tournee.rewards.money && (Career.s.coopDone||{}).tournee===1, 'récompense et progression gardées ('+fmtEur(Career.s.money-money0)+')');
ok(mine.ev.some(e=>e.k==='pdone' && e.mid==='tournee' && e.ok===1), 'réussite envoyée aux membres');
ok(Cine.on && Cine.seq.id==='coop_outro', 'cinématique de fin'); Cine.skip();
// mission « tenir la position » : il faut que tout le monde soit sur place
Party.start('convoi'); Cine.skip(); const m=Party.mission; moveMe(m.pts[0].x+3,m.pts[0].z); fx=m.pts[0].x-3; fz=m.pts[0].z; push(); G.tick(1/30);
ok(Party.mission.step===1, 'rassemblement : validé quand tous sont près du chef');
moveMe(m.pts[1].x,m.pts[1].z); for(let i=0;i<5;i++) G.tick(1/30); ok(Party.mission.step===2, 'dépôt atteint');
fx=m.pts[2].x+200; push(); for(let i=0;i<60;i++) Party.update(0.5); ok(Party.mission.step===2, 'tenir la position : refusé tant qu\\'un membre est absent');
fx=m.pts[2].x+4; fz=m.pts[2].z; push(); for(let i=0;i<70;i++) Party.update(0.5); ok(!Party.mission && Career.s.coopDone.convoi===1, 'tenir la position 30 s ensemble : mission réussie');
Cine.skip();
ok(Party.promote('amipeer') && !Party.isLeader() && mine.party && mine.party.member, 'passer le rôle de chef');
Party.leave(); ok(!Party.p && mine.ev.some(e=>e.k==='pleave'), 'quitter le groupe');
Online.leave(true);

/* ===== côté membre ===== */
evs=[]; seq=0; party=null; join(false); fx=Foot.pos.x+5; fz=Foot.pos.z; push();
send({k:'pinv',to:'mepeer',pid:'pX'}); ok(Party.invites.length===1 && Party.invites[0].name==='Inès', 'invitation reçue');
Party.accept(0); ok(mine.ev.some(e=>e.k==='pacc' && e.to==='amipeer' && e.pid==='pX'), 'acceptation envoyée au chef');
party={id:'pX',l:'amipeer',m:['amipeer','mepeer'],st:'idle',ms:null}; push();
ok(Party.p && Party.p.leaderId==='amipeer' && Party.p.members.length===2 && !Party.isLeader(), 'je suis membre du groupe d\\'Inès');
ok(!Party.start('tournee').ok, 'un membre ne peut pas lancer de mission');
const pts=[[fx+300,fz],[fx+600,fz],[fx+900,fz]];
send({k:'pstart',mid:'tournee',pts,ax:Math.round(fx),az:Math.round(fz),ayaw:0}); ok(Party.mission && Cine.on, 'départ reçu : mission et cinématique chez moi aussi'); Cine.skip();
moveMe(pts[0][0],pts[0][1]); for(let i=0;i<4;i++) Party.update(0.5); ok(Party.mission.step===0, 'un membre ne valide pas lui-même les étapes');
party=Object.assign({},party,{st:'mission',ms:{id:'tournee',step:2}}); push(); Party.update(0.1); ok(Party.mission.step===2, 'étape recopiée depuis le chef');
const mm=Career.s.money; send({k:'pdone',mid:'tournee',ok:1}); ok(!Party.mission && Career.s.money-mm===4000, 'réussite reçue : récompense pour moi'); Cine.skip();
// le chef quitte la partie : je prends la tête
Online.onPeers({ peers:[meP], joined:[], left:[{peer:'amipeer'}], updated:[] }); ok(!Party.p || Party.isLeader(), 'chef parti : le groupe est repris ou dissous');
Online.leave(true); ok(!Party.p && !Party.mission, 'quitter la partie vide le groupe');
console.log(fails+' échec(s)');
`);
