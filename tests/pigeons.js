// Pigeons : bandes posées près des bancs, picorent, s'envolent quand on approche ou au bruit d'un tir
require('./harness')(`
Math.random=(function(){let s=3;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const G=Game; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
Input.poll=function(dt){ for(const k in this.pending) this.edges[k]=true; this.pending={}; this.steer=0; this.thr=0; this.brk=0; this.hb=true; this.mx=this.my=0; };
G.tod=12; G.exitCar(); Streamer.update(Foot.pos.x,Foot.pos.z,0,true);
// on cherche un banc ou un abribus, puis on se place à 40 m
let seat=null; for(let r=0;r<3000&&!seat;r+=200){ Streamer.update(477+r,60,0,true); for(const [,ch] of Streamer.chunks) if(ch.seats&&ch.seats.length){ seat=ch.seats[0]; break; } }
ok(seat, 'banc trouvé');
const put=(dx)=>{ Foot.pos.set(seat.x+dx,World.heightAt(seat.x+dx,seat.z),seat.z); Foot.vel=null; Streamer.update(Foot.pos.x,Foot.pos.z,0,true); };
put(45); for(let i=0;i<30*20&&!Pigeons.list.length;i++) G.tick(1/30);
for(let i=0;i<30*10;i++) G.tick(1/30);
const g0=Pigeons.list.filter(p=>p.st==='g'); ok(g0.length>=4, 'pigeons posés au sol : '+g0.length+' (bandes '+[...Pigeons.flocks.values()].filter(Boolean).length+')');
ok(g0.every(p=>!World.roadAt(p.x,p.z)), 'aucun pigeon sur la chaussée');
const near=g0[0]; const P0=g0.map(p=>[p.x,p.z]); let pecks=0; for(let i=0;i<30*4;i++){ G.tick(1/30); pecks+=g0.filter(p=>p.peck>0).length>0?1:0; }
const moved=g0.filter((p,k)=>Math.hypot(p.x-P0[k][0],p.z-P0[k][1])>0.1).length;
ok(moved>0&&pecks>0, 'ils marchent ('+moved+' ont bougé) et picorent');
// on marche vers eux
const fl=near.seat; Foot.pos.set(near.x+1.5,World.heightAt(near.x,near.z),near.z); for(let i=0;i<30*1.5;i++) G.tick(1/30);
const flying=Pigeons.list.filter(p=>p.seat===fl&&p.st==='f').length, still=Pigeons.list.filter(p=>p.seat===fl&&p.st==='g').length;
ok(flying>=3&&still===0, 'à l\\'approche, toute la bande s\\'envole : '+flying+' en vol, '+still+' au sol');
const hy=Math.max(...Pigeons.list.filter(p=>p.st==='f').map(p=>p.y-World.heightAt(p.x,p.z)));
ok(hy>2, 'ils prennent de la hauteur : '+hy.toFixed(1)+' m');
for(let i=0;i<30*9;i++) G.tick(1/30); ok(!Pigeons.list.some(p=>p.seat===fl), 'puis disparaissent au loin');
// coup de feu
Pigeons.flocks.clear(); put(45); let t=0; while(t++<30*40&&!Pigeons.list.some(p=>p.st==='g'&&p.seat!==fl)) G.tick(1/30);
const tgt=Pigeons.list.find(p=>p.st==='g'); if(tgt){ GunFx.shot(new THREE.Vector3(tgt.x+20,1.5,tgt.z), new THREE.Vector3(tgt.x+40,1.5,tgt.z)); for(let i=0;i<30;i++) G.tick(1/30); }
ok(tgt && tgt.st==='f', 'un coup de feu à 20 m fait fuir les pigeons');
ok(Pigeons.mG.count+Pigeons.mF.count===Pigeons.list.length, 'rendu instancié cohérent : '+Pigeons.mG.count+' au sol, '+Pigeons.mF.count+' en vol');
console.log(fails+' échec(s)');
`);
