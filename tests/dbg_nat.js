require('./harness')(`
Math.random=(function(){let s=11;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const v=Game.player; Game.started=true;
v.setPose(4800-2.2,4400,0); Streamer.update(v.pos.x,v.pos.z,0,true);
const os=Game.onStaticHit.bind(Game); Game.onStaticHit=(c,i,b,nx,nz,isI)=>{ if(b===v&&isI) console.log('STATIC',c.type,i.toFixed(1),'at',v.pos.x.toFixed(2),v.pos.z.toFixed(1),'y',v.pos.y.toFixed(2),'c.y',c.y0.toFixed(1),c.y1.toFixed(1)); return os(c,i,b,nx,nz,isI); };
const oh=Game.onVehHit.bind(Game); Game.onVehHit=(A,B,i)=>{ if(A===v||B===v) console.log('VEH',i.toFixed(1),v.pos.z.toFixed(0)); oh(A,B,i); };
Input.keys.KeyW=true;
for(let i=0;i<60*45;i++){ Game.tick(1/60); if(i%120==0) console.log('t',i/60,'x',v.pos.x.toFixed(1),'z',v.pos.z.toFixed(0),'y',v.pos.y.toFixed(2),'kmh',(v.speed*3.6).toFixed(0),'yaw',v.yaw.toFixed(2),'surf',v.surf); }
`);
