// v59 : chaîne de déblocage et nouveaux objectifs (ramassage, poursuite, escorte, défense, chrono, police). Base : v57 groupes (invitation, acceptation, chef, départ), mission coopérative validée par le chef, récompenses, cinématiques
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

/* ===== chef + Inès ===== */
join(true); fx=Foot.pos.x+5; fz=Foot.pos.z; push(); Party.invite('amipeer'); send({k:'pacc',to:'mepeer',pid:Party.p.partyId});
ok(COOP_MISSIONS.length===13, '13 missions à plusieurs');
Career.s.coopDone={};
ok(Party.unlocked('tournee') && !Party.unlocked('convoi') && !Party.unlocked('final'), 'au départ seule la première est ouverte');
const rl=Party.start('colis'); ok(!rl.ok && /verrouillée/.test(rl.why), 'mission verrouillée refusée : '+rl.why);
Career.s.coopDone={tournee:1}; ok(Party.unlocked('convoi') && !Party.unlocked('casse'), 'réussir la 1re débloque la 2e, pas la 3e');
COOP_MISSIONS.forEach(x=>Career.s.coopDone[x.id]=Career.s.coopDone[x.id]||0); for(const x of COOP_MISSIONS.slice(0,12)) Career.s.coopDone[x.id]=1; Career.s.coopDone.final=0;
ok(Party.unlocked('final'), 'toute la chaîne réussie : le coup final est ouvert');
const done=(id)=>(Career.s.coopDone[id]||0);
const skip=()=>Cine.skip();
// ---- ramassage (colis) ----
let r=Party.start('colis'); skip(); ok(r.ok, 'Colis égarés lancée');
let m=Party.mission, S=m.x.items[0]; ok(S.length===4, '4 colis placés ('+S.map(c=>c.join(',')).join(' ')+')');
ok(mine.ev.find(e=>e.k==='pstart' && e.mid==='colis').x.items[0].length===4, 'les colis sont envoyés aux membres');
moveMe(S[0][0],S[0][1]); Party.update(0.1); ok(m.got===1, 'je ramasse un colis');
fx=S[1][0]; fz=S[1][1]; push(); Party.update(0.1); ok(m.got===3, 'le chef voit Inès sur un colis');
send({k:'pget',n:2,s:0}); ok(m.got===7, 'signalement de ramassage d\\'Inès accepté');
send({k:'pget',n:3,s:5}); ok(m.got===7, 'signalement pour une autre étape ignoré');
ok(mine.party.ms.got===7, 'la progression est publiée');
moveMe(S[3][0],S[3][1]); Party.update(0.1); ok(m.step===1, 'tous les colis : étape suivante');
Party.abort();
// ---- chrono raté ----
r=Party.start('chrono'); skip(); m=Party.mission; moveMe(m.pts[0].x+500,m.pts[0].z+500); fx=fz=-9e3; push(); const money=Career.s.money;
for(let i=0;i<150;i++) Party.update(0.5); ok(!Party.mission && mine.ev.some(e=>e.k==='pdone' && e.mid==='chrono' && e.ok===0 && /Temps/.test(e.why)), 'livraison trop lente : mission échouée (temps écoulé)');
ok(Career.s.money===money, 'pas de récompense en cas d\\'échec');
// ---- poursuite (filature) ----
r=Party.start('filature'); skip(); m=Party.mission; const path=m.x.paths[0];
ok(path.length>=8, 'trajet de la berline sur la grille ('+path.length+' carrefours)');
let segOk=true; for(let k=0;k<path.length-1;k++){ const a=path[k], b=path[k+1]; if(Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])!==B) segOk=false; } ok(segOk, 'la berline va de carrefour en carrefour voisin');
Party.update(4); const c1=Party.chasePos(m); Party.update(2); const c2=Party.chasePos(m); ok(Math.hypot(c2.x-c1.x,c2.z-c1.z)>15, 'la berline roule ('+Math.round(Math.hypot(c2.x-c1.x,c2.z-c1.z))+' m en 2 s)');
for(let i=0;i<40;i++){ const c=Party.chasePos(m); moveMe(c.x+6,c.z); Party.update(0.5); if(m.step===1) break; }
ok(Party.mission && m.step===1, 'rester près de la berline 15 s : étape validée');
Party.abort();
r=Party.start('filature'); skip(); m=Party.mission; moveMe(m.pts[0].x+3000,m.pts[0].z); fx=fz=-9e3; push();
for(let i=0;i<800 && Party.mission;i++) Party.update(0.5); ok(!Party.mission && mine.ev.some(e=>e.k==='pdone' && e.mid==='filature' && e.ok===0), 'berline jamais rattrapée : elle s\\'échappe, mission échouée');
// ---- escorte ----
r=Party.start('escorte'); skip(); m=Party.mission; const mo=Career.s.money, de=done('escorte'); ok(m.x.paths[0].length>=6, 'trajet du fourgon ('+m.x.paths[0].length+' carrefours)');
for(let i=0;i<800 && Party.mission;i++){ const c=Party.chasePos(m); if(c){ moveMe(c.x+8,c.z); fx=c.x-8; fz=c.z; push(); } Party.update(0.5); }
ok(!Party.mission && done('escorte')===de+1 && Career.s.money-mo===COOP_BY_ID.escorte.rewards.money, 'escorte jusqu\\'au bout : réussie et payée');
skip();
r=Party.start('escorte'); skip(); m=Party.mission; moveMe(m.pts[0].x+3000,m.pts[0].z); fx=fz=-9e3; push();
for(let i=0;i<60 && Party.mission;i++) Party.update(0.5); ok(!Party.mission && mine.ev.some(e=>e.k==='pdone' && e.mid==='escorte' && e.ok===0 && /perdu/.test(e.why)), 'tout le monde loin du fourgon 10 s : perdu');
// ---- police et défense ----
Wanted.clear(); r=Party.start('evasion'); skip(); m=Party.mission; moveMe(m.pts[0].x,m.pts[0].z); fx=m.pts[0].x+2; fz=m.pts[0].z; push(); Party.update(0.1);
ok(m.step===1 && Wanted.stars>=3, 'fuite : la police est lancée (3 étoiles)'); Party.abort(); Wanted.clear();
r=Party.start('siege'); skip(); m=Party.mission; moveMe(m.pts[0].x,m.pts[0].z); Party.update(0.1); ok(m.step===1, 'arrivée au garage');
const h0=Hostiles.list.length; for(let i=0;i<12;i++) Party.update(0.5);
ok(Hostiles.list.length>h0 && Party.ours.length>0, 'défense : des ennemis arrivent ('+Party.ours.length+')');
Party.abort(); ok(Party.ours.length===0 && Hostiles.list.length===h0, 'fin de mission : les ennemis de la mission sont retirés');
// ---- côté membre : ramassage signalé au chef ----
Online.leave(true); evs=[]; seq=0; party=null; join(false); fx=Foot.pos.x+5; fz=Foot.pos.z; push();
send({k:'pinv',to:'mepeer',pid:'pZ'}); Party.accept(0); party={id:'pZ',l:'amipeer',m:['amipeer','mepeer'],st:'idle',ms:null}; push();
const P0=Game.focusPos(), items=[[Math.round(P0.x+30),Math.round(P0.z)],[Math.round(P0.x-30),Math.round(P0.z)]];
send({k:'pstart',mid:'colis',pts:[[P0.x,P0.z],[P0.x+500,P0.z]],ax:Math.round(P0.x),az:Math.round(P0.z),ayaw:0,x:{items:{0:items.concat([['x',1]])}}}); skip();
ok(Party.mission && Party.mission.x.items[0].length===2, 'colis reçus du chef (donnée invalide écartée)');
moveMe(items[0][0],items[0][1]); Party.update(0.1); ok(Online.evs.some(e=>e.k==='pget' && e.n===0 && e.s===0), 'membre sur un colis : signalé au chef');
ok(Party.mission.got===0, 'le membre ne valide pas seul');
party=Object.assign({},party,{ms:{id:'colis',step:0,got:1}}); push(); Party.update(0.1); ok(Party.mission.got===1, 'progression recopiée depuis le chef');
send({k:'pdone',mid:'colis',ok:0,why:'Temps écoulé'}); ok(!Party.mission, 'échec reçu du chef');
Online.leave(true);
console.log(fails+' échec(s)');
`);
