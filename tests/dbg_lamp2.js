require('./harness')(`
Game.init(); const v=Game.player; Game.started=true; Traffic.target=0; Streamer.update(v.pos.x,v.pos.z,0,true);
let lp=null; for(const [,c] of Streamer.chunks) if(c.lod===0) for(const cc of c.colliders) if(cc.type==='lamp'&&!cc.dead&&!lp){ const lx=(cc.minX+cc.maxX)/2, lz=(cc.minZ+cc.maxZ)/2; const dz=Math.abs(lz-Math.round(lz/B)*B); if(dz>30 && Math.abs(lx-Math.round(lx/B)*B)<14) lp=cc; }
const lx=(lp.minX+lp.maxX)/2, lz=(lp.minZ+lp.maxZ)/2; const near=[]; Collide.query(lx,lz-5,6,near); console.log('près du lampadaire:', near.map(c=>c.type+'@'+((c.minX+c.maxX)/2).toFixed(1)+','+((c.minZ+c.maxZ)/2).toFixed(1)).join(' '));
`);
