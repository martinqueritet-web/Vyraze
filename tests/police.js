// Réponse policière mesurable : unités par niveau, distance et visibilité des apparitions, directions, rôles
const seed=+process.argv[2]||1, tier=process.env.TIER||'ultra';
require('./harness')(`
Math.random=(function(){let s=${seed};return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); Arrest.start=()=>{}; Game.setQuality('${tier}',true); const v=Game.player; Game.started=true; Streamer.update(v.pos.x,v.pos.z,0,true);
for(let i=0;i<25;i++) Traffic.trySpawn(v.pos.x,v.pos.z,null,Math.random);
for(let i=0;i<60;i++) Game.tick(1/60);
const X0=v.pos.x, Z0=v.pos.z, Y0=v.yaw;
let dir=1;
const ctl=()=>{ const f=fwdOf(v.yaw); const tx=477.7, tz=v.pos.z+20*dir; const dx=tx-v.pos.x, dz=tz-v.pos.z; const ang=Math.atan2(dx*f.z-dz*f.x, dx*f.x+dz*f.z); return clamp(-ang*1.8+v.w*0.3,-1,1); };
Input.poll=function(dt){ for(const k in this.pending) this.edges[k]=true; this.pending={}; this.steer=ctl(); this.thr=v.speed<20?1:0; this.brk=0; this.hb=false; this.mx=this.my=0; };
const R=[]; const ok=(c,m)=>R.push((c?'PASS ':'FAIL ')+m);
const target=POLICE_UNITS, maxes=[];   // v25 : effectifs façon GTA (1, 2, 4, 6, 8)
for(let st=1; st<=5; st++){
  for(const u of Police.units.slice()) Police.remove(u);
  v.setPose(X0,Z0,Y0); v.vel.set(0,0,0);
  Streamer.update(v.pos.x,v.pos.z,0,true);
  Police.spawnLog.length=0; Police.spawnT=0; Police.blockT=8;
  Wanted.clear(); Wanted.raise(1); Wanted.stars=st; Wanted.heat=Wanted.levels[st]; 
  let maxA=0, tFirst=-1;
  for(let f=0; f<60*50; f++){
    Wanted.stars=st; Wanted.heat=Wanted.levels[st]; Wanted.lostT=Math.min(Wanted.lostT,-3); Wanted.bustT=0; v.health=100;
    Game.tick(1/60);
    const a=Police.units.filter(u=>u.mode!=='leave'&&u.mode!=='block').length; if(a>maxA) maxA=a; if(a>=Math.min(Police.maxUnits,target[st])&&tFirst<0) tFirst=f/60;
  }
  const L=Police.spawnLog.slice(), road=L.filter(s=>!s.station);
  const minD=L.length?Math.min(...L.map(s=>s.d)):0, vis=L.filter(s=>s.vis).length;
  const sect=new Set(road.map(s=>Math.round(((s.a+Math.PI*2.25)%(Math.PI*2))/(Math.PI/2))%4));
  const roles={}; for(const u of Police.units) roles[u.role]=(roles[u.role]||0)+1;
  const want=Math.min(Police.maxUnits,target[st]); maxes.push(maxA);
  console.log('[essais '+Police.spawnTries+' échecs '+(Police.spawnFails||0)+'] niveau '+st+' : unités max '+maxA+' / objectif '+want+' (atteint à '+(tFirst<0?'jamais':tFirst.toFixed(1)+' s')+'), apparitions '+L.length+' (commissariat '+(L.length-road.length)+'), dist min '+minD.toFixed(0)+' m, visibles '+vis+', directions '+sect.size+', rôles '+JSON.stringify(roles)+', barrages '+Police.units.filter(u=>u.mode==='block').length);
  ok(maxA>=want, 'niveau '+st+' : '+maxA+' unités (objectif '+want+')');
  ok(vis===0 && (L.length===0||minD>=120), 'niveau '+st+' : aucune apparition visible ni proche (min '+minD.toFixed(0)+' m, visibles '+vis+')');
  if(st>=3) ok(sect.size>=3, 'niveau '+st+' : arrivées depuis '+sect.size+' directions');
  if(st>=3) ok(Object.keys(roles).length>=3, 'niveau '+st+' : '+Object.keys(roles).length+' comportements différents');
}
let mono=true; for(let i=1;i<maxes.length;i++) if(maxes[i]<maxes[i-1]) mono=false;
ok(mono,'progression des unités avec les étoiles : '+maxes.join(' → '));
console.log(R.join('\\n'));
`);
