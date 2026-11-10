require('./harness')(`
const t0=performance.now(); Game.init(); console.log('init (avec génération des arbres)', (performance.now()-t0|0),'ms');
for(const v of Flora.vars){ const T=g=>g.attributes.position.count/3; console.log(v.id.padEnd(7),'h',v.h,'crownR',v.crownR.toFixed(1),'trunkR',v.trunkR.toFixed(2),'LOD0',(T(v.bark0)+v.leaf0.index.count/3)|0,'LOD1',(T(v.bark1)+v.leaf1.index.count/3)|0); }
const v=Game.player; Streamer.update(v.pos.x,v.pos.z,0,true); let n=0, onRoad=0, inB=0, crownRoad=0; 
for(const [,ch] of Streamer.chunks) for(const t of (ch.flora||[])){ n++; const V=Flora.vars[t.v]; if(World.roadAt(t.x,t.z)) onRoad++; if(World.roadEdgeDist(t.x,t.z) + 1.3 < V.crownR*t.s) crownRoad++; }
console.log('arbres en ville (secteurs chargés)', n, '| tronc sur la route', onRoad, '| houppier qui déborde > 1.3 m sur la chaussée', crownRoad);
v.setPose(4800-2.2,5200,0); Streamer.update(v.pos.x,v.pos.z,0,true); n=0; onRoad=0; crownRoad=0; for(const [,ch] of Streamer.chunks) for(const t of (ch.flora||[])){ n++; const V=Flora.vars[t.v]; if(World.roadAt(t.x,t.z)) onRoad++; if(World.roadEdgeDist(t.x,t.z) + 0.8 < V.crownR*t.s) crownRoad++; }
console.log('arbres en nature', n, '| tronc sur la route', onRoad, '| houppier qui déborde > 0.8 m', crownRoad);
Game.camera.position.set(v.pos.x,2,v.pos.z); const tu=performance.now(); Flora.t=0; Flora.lastCam.set(1e9,0,0); Flora.update(0.016,Game.camera,Streamer.chunks); console.log('mise à jour LOD', (performance.now()-tu).toFixed(1),'ms');
let c0=0,c1=0; for(const V of Flora.vars){ c0+=V.n0; c1+=V.n1; } console.log('LOD0',c0,'LOD1',c1);
`);
