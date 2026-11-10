require('./harness')(`
const x=-642.3,z=700; const p=World.blockPlan(Math.floor(x/B),Math.floor(z/B)); console.log('block',p.type,p.zone,'slab',p.slab.map(v=>v.toFixed(0)).join(','),'road',JSON.stringify(World.roadAt(x,z)&&World.roadAt(x,z).info.id));
for(const b of p.blds) if(Math.abs(b.x-x)<b.w/2&&Math.abs(b.z-z)<b.d/2) console.log('INSIDE building h',b.h.toFixed(0),'style',b.style);
Game.init(); const v=Game.player; v.setPose(x,z,Math.PI); Streamer.update(x,z,0,true); Game.started=true; Cam._first=true; for(let i=0;i<5;i++) Game.tick(1/60);
console.log('player',v.pos.toArray().map(a=>a.toFixed(2)),'cam',Game.camera.position.toArray().map(a=>a.toFixed(2)), 'mode',Game.mode);
`);
