require('./harness')(`
Game.init(); const v=Game.player; Game.started=true; Traffic.target=0;
Streamer.update(v.pos.x,v.pos.z,0,true);
let lp=null; for(const [,c] of Streamer.chunks) if(c.lod===0) for(const cc of c.colliders) if(cc.type==='lamp'&&!cc.dead&&!lp) lp=cc;
const lx=(lp.minX+lp.maxX)/2, lz=(lp.minZ+lp.maxZ)/2; console.log('lamp',lx,lz, 'road at start', JSON.stringify(World.ground(lx,lz-10,{}).surf));
const os=Game.onStaticHit.bind(Game); Game.onStaticHit=(c,i,b,nx,nz,isI)=>{ if(b===v) console.log('HIT',c.type,i.toFixed(1),isI); return os(c,i,b,nx,nz,isI); };
v.pos.set(lx,0,lz-10); v.yaw=0; v.vel.set(0,0,14); v.w=0;
for(let i=0;i<60;i++){ Game.tick(1/60); if(i%10==0) console.log(v.pos.x.toFixed(2),v.pos.z.toFixed(2),v.speed.toFixed(1)); }
console.log('dead',lp.dead);
`);
