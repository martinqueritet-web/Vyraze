// Circulation dense : nombre de voitures, densité près du joueur, accidents spontanés, voitures bloquées, rendu instancié
require('./harness')(`
Math.random=(function(){let s=5;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const G=Game; let v=G.player; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
Input.poll=function(dt){ for(const k in this.pending) this.edges[k]=true; this.pending={}; this.steer=0; this.thr=0; this.brk=0; this.hb=true; this.mx=this.my=0; };
const dens={};
for (const [Q,x,z,lab] of [['high',START.x,START.z,'centre-ville'],['high',2600,1500,'banlieue'],['med',START.x,START.z,'centre (Moyenne)']]) {
  G.setQuality(Q); for (const c of Traffic.cars.slice()) Traffic.remove(c);
  v.setPose(x,z,0); Streamer.update(x,z,0,true); G.exitCar(); v.setPose(Math.floor(x/B)*B+60, Math.floor(z/B)*B+60, 0);   // la voiture du joueur hors de la chaussée (ne bloque pas la mesure)
  const goal=Traffic.goalAt(x,z); for(let i=0;i<goal*4&&Traffic.cars.length<goal;i++) Traffic.trySpawn(x,z,null,Math.random,true);
  const slow=new Map(); let maxStuck=0, dynSpont=0, worst=null; let busStops=0;
  for(let i=0;i<60*30;i++){ G.tick(1/30); if(i%30===0) for(const c of Traffic.cars){ if(c.type==='bus'&&c.dwell>0&&!c._bs){ c._bs=1; busStops++; } if(c.type==='bus'&&!(c.dwell>0)) c._bs=0; if(c.mode==='dyn'&&!c._cd){ c._cd=1; dynSpont++; } const s=c.mode==='dyn'?c.speed:c.v; const t=s<0.3?(slow.get(c)||0)+1:0; slow.set(c,t); if(t>maxStuck){ maxStuck=t; worst=c; } } }
  let n200=0, off=0; for(const c of Traffic.cars){ const d=Math.hypot(c.pos.x-x,c.pos.z-z); if(d<200) n200++; if(c.mode!=='dyn'&&!World.roadAt(c.pos.x,c.pos.z)) off++; }
  ok(Traffic.cars.length>=Traffic.goalAt(x,z)*0.85, lab+' : '+Traffic.cars.length+' voitures (cible du quartier '+Traffic.goalAt(x,z)+' sur '+Traffic.target+'), '+n200+' à moins de 200 m'); dens[lab]=Traffic.goalAt(x,z);
  ok(off<=2, lab+' : voitures hors chaussée '+off);
  ok(dynSpont<=Math.max(2,Traffic.goalAt(x,z)*0.06), lab+' : accrochages entre voitures du trafic en 60 s : '+dynSpont);
  ok(maxStuck<30, lab+' : plus longue immobilisation '+maxStuck+' s (feux compris)'+(worst?' — à '+worst.pos.distanceTo(v.pos).toFixed(0)+' m du joueur, '+worst.mode+' plan '+(worst.plan&&worst.plan.type)+' pos '+worst.pos.x.toFixed(0)+','+worst.pos.z.toFixed(0)+' type '+worst.type:''));
  if(lab==='centre-ville') ok(busStops>0, lab+' : bus arrêtés aux abribus en 60 s : '+busStops+' (stations '+[...Streamer.chunks.values()].reduce((n,ch)=>n+(ch.stops?ch.stops.length:0),0)+', bus '+Traffic.cars.filter(c=>c.type==='bus').length+')');
  G.camera.position.set(x,20,z); TrafficPool.update(Traffic.cars,G.camera,0);
  ok(TrafficPool.stats.inst>0, lab+' : '+TrafficPool.stats.inst+' voitures lointaines instanciées, '+TrafficPool.stats.solo+' en maillage individuel');
}
ok(dens['centre-ville']>dens['banlieue']*1.8, 'v45 : centre-ville plus chargé que la banlieue ('+dens['centre-ville']+' contre '+dens['banlieue']+' voitures visées)');
{ const t0=Game.tod; Game.tod=3; const nuit=Traffic.goalAt(START.x,START.z); Game.tod=8.5; const pointe=Traffic.goalAt(START.x,START.z); Game.tod=t0; ok(nuit<pointe*0.4, 'v45 : la nuit, peu de voitures ('+nuit+' à 3 h contre '+pointe+' à 8 h 30)'); }
console.log(fails+' échec(s)');
`);
