// Chute physique : projection selon la vitesse, jamais sous le sol, au repos allongé, relevé ou resté à terre ; course réaliste
require('./harness')(`
Math.random=(function(){let s=3;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); Game.enterCar(true); Game.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
const v=Game.player; Streamer.update(v.pos.x,v.pos.z,0,true);
for (const kmh of [15, 30, 50, 80]) {
  const s=kmh/3.6, p={ pos: new THREE.Vector3(477, World.heightAt(477,300), 300), yaw: 0 };
  Rag.hit(p, { x: 0, z: s }, s);
  let maxH=0, minClear=1e9, t=0, ph='air', settled=null, phases=new Set(); const x0=p.pos.clone();
  while (t<12 && ph!=='done') { ph=Rag.step(p,1/60); t+=1/60; phases.add(ph); const r=p.rag; const g=World.heightAt(r.c.x,r.c.z); maxH=Math.max(maxH,r.c.y-g); if(ph==='lie'||ph==='slide') minClear=Math.min(minClear,r.c.y-g); if(ph==='lie'&&settled===null) settled=t; if(!isFinite(r.c.x+r.c.y+r.q.x)) { ph='nan'; break; } }
  const dist=Math.hypot(p.pos.x-x0.x,p.pos.z-x0.z);
  ok(ph!=='nan' && minClear>0.03, kmh+' km/h : bassin à '+maxH.toFixed(1)+' m au plus haut, projeté à '+dist.toFixed(1)+' m, au sol après '+(settled||0).toFixed(1)+' s, jamais sous le sol (min '+minClear.toFixed(2)+' m)');
  ok(kmh>=40 ? (ph==='lie') : (ph==='done'), kmh+' km/h : '+(kmh>=40?'reste à terre':'se relève')+' ('+ph+', phases '+[...phases].join('>')+')');
}
// pose : rendu sans erreur pendant la chute (tous les cas)
{ const p={ pos: new THREE.Vector3(477,0,300), yaw: 1 }; Rag.hit(p,{x:10,z:4},12); const app=makeAppearance(5); const cr=Peds.crowd; const sl=cr.alloc(app); const P={x:0,y:0,z:0,yaw:0,fall:0,mode:'idle',phase:0,speed:0,t:0,headYaw:0,gesture:0,lean:0,nod:0};
  let bad=0; for(let i=0;i<300;i++){ Rag.step(p,1/60); P.x=p.pos.x; P.y=p.pos.y; P.z=p.pos.z; P.yaw=p.yaw; Rag.toPose(P,p); poseHuman(cr,sl,app,P); if(!cr.isHumanCrowd) break; const sk=HumanLib.cpuSkin(cr,sl,40); const g=World.heightAt(p.pos.x,p.pos.z); for(let k=0;k<sk.length;k+=4) if(sk[k+1]<g-0.12) bad++; }
  ok(bad<5, 'aucune partie du corps sous le sol pendant la chute ('+bad+' sommets)'); cr.release(sl); }
// piétons : renversés par la voiture du joueur
{ Streamer.update(477,60,0,true); for(let i=0;i<200&&Peds.list.length<Peds.target;i++) Peds.trySpawn({px:477,pz:60},Math.random,true);
  const p=Peds.list.find(q=>q.state==='walk'); const vel=new THREE.Vector3(0,0,14); const car={pos:new THREE.Vector3(p.pos.x,p.pos.y,p.pos.z-0.6),vel,rad:1};
  Peds.update(1/60,{px:p.pos.x,pz:p.pos.z,dangers:[car],R:Math.random,camPos:new THREE.Vector3(p.pos.x,2,p.pos.z-10)});
  ok(p.state==='rag', 'piéton percuté à 50 km/h : état '+p.state); }
// course : cadence réaliste
for (const sp of [3, 4.4, 6]) { const r=gaitRate(sp,1.75)/(2*Math.PI)*2; ok(r>2.5&&r<3.2, 'course à '+(sp*3.6).toFixed(0)+' km/h : '+(r*60).toFixed(0)+' pas/min, foulée '+(sp/r).toFixed(2)+' m'); }
console.log(fails+' échec(s)');
`);
