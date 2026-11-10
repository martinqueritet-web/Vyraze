const seed=+process.argv[2]||1;
require('./harness')(`
Math.random=(function(){let s=${seed};return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const v=Game.player; Game.started=true;
v.setPose(4800-2.2,4400,0); Streamer.update(v.pos.x,v.pos.z,0,true); Input.keys.KeyW=true;
const ev=[]; const oh=Game.onVehHit.bind(Game); Game.onVehHit=(A,B,i)=>{ if((A===v||B===v)&&i>2) ev.push('veh '+i.toFixed(0)+'@'+v.pos.z.toFixed(0)); oh(A,B,i); };
const os=Game.onStaticHit.bind(Game); Game.onStaticHit=(c,i,b,nx,nz,isI)=>{ if(b===v&&isI&&i>2) ev.push(c.type+' '+i.toFixed(0)+'@'+v.pos.x.toFixed(1)+','+v.pos.z.toFixed(0)); return os(c,i,b,nx,nz,isI); };
let rec=0; const orr=Game.recover.bind(Game); Game.recover=()=>{ rec++; ev.push('recover@'+v.pos.z.toFixed(0)); orr(); };
for(let i=0;i<60*45;i++) Game.tick(1/60);
console.log('seed ${seed}', (v.pos.z-4400).toFixed(0)+' m', 'x',v.pos.x.toFixed(1), ev.slice(0,8).join(' | '));
`);
