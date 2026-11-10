const seed=+process.argv[2]||1;
require('./harness')(`
Math.random=(function(){let s=${seed};return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const v=Game.player; Game.started=true; Streamer.update(v.pos.x,v.pos.z,0,true);
for(let i=0;i<25;i++) Traffic.trySpawn(v.pos.x,v.pos.z,null,Math.random);
for(let i=0;i<60;i++) Game.tick(1/60);
Wanted.crime(260,true);
const ctl=()=>{ const f=fwdOf(v.yaw); const tx=477.7, tz=v.pos.z+20; const dx=tx-v.pos.x, dz=tz-v.pos.z; const ang=Math.atan2(dx*f.z-dz*f.x, dx*f.x+dz*f.z); return clamp(-ang*1.8+v.w*0.3,-1,1); };
Input.poll=function(dt){ for(const k in this.pending) this.edges[k]=true; this.pending={}; this.steer=ctl(); this.thr=v.speed<22?1:0; this.brk=0; this.hb=false; this.mx=this.my=0; };
let close=0, minD=1e9, hits=0; const oh=Game.onVehHit.bind(Game); Game.onVehHit=(A,B,i)=>{ if((A===v||B===v)&&(A.kind==='police'||B.kind==='police')&&i>1.5) hits++; oh(A,B,i); };
for(let i=0;i<60*40;i++){ Game.tick(1/60); let d=1e9; for(const u of Police.units) d=Math.min(d,u.veh.pos.distanceTo(v.pos)); minD=Math.min(minD,d); if(d<50) close+=1/60; if(false) console.log((i/60)+"s z",v.pos.z.toFixed(0),"kmh",(v.speed*3.6).toFixed(0),"st",Wanted.stars,"lost",Wanted.lostT.toFixed(1),Police.units.map(u=>u.veh.pos.distanceTo(v.pos).toFixed(0)+(u.sees?"S":"")+"/"+(u.veh.speed*3.6).toFixed(0)+(u.role[0])).join(" ")); }
console.log('seed ${seed}: joueur a parcouru',(v.pos.z-60).toFixed(0),'m  stars',Wanted.stars,'unités',Police.units.length,'dist min',minD.toFixed(0),'temps à <50 m',close.toFixed(1),'s','contacts police',hits);
`);
