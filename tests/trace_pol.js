const seed=+process.argv[2]||8;
require('./harness')(`
Math.random=(function(){let s=${seed};return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const v=Game.player; Game.started=true; Streamer.update(v.pos.x,v.pos.z,0,true);
for(let i=0;i<25;i++) Traffic.trySpawn(v.pos.x,v.pos.z,null,Math.random);
for(let i=0;i<120;i++) Game.tick(1/60);
Wanted.crime(150,true); Wanted.lostT=-999;
let u0=null;
for(let i=0;i<60*30;i++){ Game.tick(1/60); if(!u0) u0=Police.units[0]; if(u0&&i%30==0){ const r=World.roadAt(u0.veh.pos.x,u0.veh.pos.z); const cq=[]; Collide.query(u0.veh.pos.x,u0.veh.pos.z,3,cq); console.log((i/60).toFixed(1),'p',u0.veh.pos.x.toFixed(1),u0.veh.pos.z.toFixed(1),'yaw',u0.veh.yaw.toFixed(2),'spd',u0.veh.speed.toFixed(1),'path',u0.path?u0.path.slice(0,3).map(p=>(p.x|0)+','+(p.z|0)).join(' '):'-','td',(u0.turnDist||0).toFixed(0),'rev',u0.revT.toFixed(1),'stuck',u0.stuckT.toFixed(1),'road',r?r.axis+':'+r.line:'none','near',cq.filter(c=>!c.dead).map(c=>c.type).join('/'),'thr',u0.veh.throttle.toFixed(2),'brk',u0.veh.brake.toFixed(2),'st',u0.veh.steerIn.toFixed(2)); } }
`);
