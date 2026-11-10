require('./harness')(`
Math.random=(function(){let s=7;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const v=Game.player; Game.started=true; Streamer.update(v.pos.x,v.pos.z,0,true);
for(let i=0;i<25;i++) Traffic.trySpawn(v.pos.x,v.pos.z,null,Math.random);
for(let i=0;i<120;i++) Game.tick(1/60);
Wanted.crime(150,true); Wanted.lostT=-999;
const oc=collideBodies; let u0=null;
const ovh=Game.onVehHit.bind(Game); Game.onVehHit=(A,B,i)=>{ if(u0&&(A===u0.veh||B===u0.veh)) console.log('   HIT body',i.toFixed(1),(A===u0.veh?B:A).kind); ovh(A,B,i); };
for(let i=0;i<60*50;i++){ Game.tick(1/60); if(!u0) u0=Police.units[0]; if(u0&&i%30==0){ const vv=u0.veh; console.log((i/60).toFixed(1),'p',vv.pos.x.toFixed(1),vv.pos.z.toFixed(1),'yaw',vv.yaw.toFixed(2),'w',vv.w.toFixed(2),'spd',vv.speed.toFixed(1),'st',vv.steerIn.toFixed(2),'hb',vv.hb,'sees',u0.sees,'slip',vv.slip.toFixed(2),'vLat',vv.vLat.toFixed(1)); } }
`);
