const seed=+process.argv[2]||1;
require('./harness')(`
Math.random=(function(){let s=${seed};return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const v=Game.player; Game.started=true; Streamer.update(v.pos.x,v.pos.z,0,true);
for(let i=0;i<25;i++) Traffic.trySpawn(v.pos.x,v.pos.z,null,Math.random);
for(let i=0;i<120;i++) Game.tick(1/60);
Wanted.crime(150,true);
let reached=-1, minD=1e9; const log=[];
for(let i=0;i<60*60;i++){ Game.tick(1/60); for(const u of Police.units) minD=Math.min(minD,u.veh.pos.distanceTo(v.pos)); if(reached<0&&minD<15) reached=i/60; if(Game.bustShow>0) break;
  if(i%600==0) log.push((i/60)+'s:'+Police.units.map(u=>u.veh.pos.distanceTo(v.pos).toFixed(0)+(u.sees?'S':'')+(u.revT>0?'R':'')+'/'+u.veh.speed.toFixed(0)).join(',')+' st'+Wanted.stars+' lost'+Wanted.lostT.toFixed(0)); }
console.log('seed ${seed} reached',reached.toFixed(1),'bust',Game.bustShow>0,'minD',minD.toFixed(0)); if(reached<0) console.log(log.join('\\n'));
`);
