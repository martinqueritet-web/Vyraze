require('./harness')(`
Game.init(); const v=Game.player; v.setPose(4800-2.2,5200,0); Streamer.update(v.pos.x,v.pos.z,0,true);
let near=0, minD=1e9; for(const [,ch] of Streamer.chunks) for(const t of (ch.flora||[])){ const d=Math.hypot(t.x-v.pos.x,t.z-v.pos.z); minD=Math.min(minD,d); if(d<38) near++; }
console.log('near',near,'minD',minD.toFixed(1), 'q',JSON.stringify(Flora.q));
Game.camera.position.set(v.pos.x,2,v.pos.z); Game.camera.updateMatrixWorld(); Flora.t=0; Flora.lastCam.set(1e9,0,0); Flora.update(0.016,Game.camera,Streamer.chunks);
let c0=0; for(const V of Flora.vars) c0+=V.n0; console.log('c0',c0);
for(const V of Flora.vars){ const T=g=>g.attributes.position.count/3; console.log(V.id,'bark0',T(V.bark0),'leaf0',V.leaf0.index.count/3,'bark1',T(V.bark1),'leaf1',V.leaf1.index.count/3); }
`);
