require('./harness')(`
Game.init(); const v=Game.player; Game.started=true; Streamer.update(v.pos.x,v.pos.z,0,true);
Game.setQuality('high');
for(let i=0;i<25;i++) Traffic.trySpawn(v.pos.x,v.pos.z,null,Math.random);
for(let i=0;i<400&&Peds.list.length<Peds.target;i++) Peds.trySpawn({px:v.pos.x,pz:v.pos.z},Math.random,true);
for(let i=0;i<120;i++) Game.tick(1/60);
let t=performance.now(); for(let i=0;i<300;i++) Game.tick(1/60); const tot=(performance.now()-t)/300;
let tp=performance.now(); const ctx={px:v.pos.x,pz:v.pos.z,dangers:[v],R:Math.random,camFwd:new THREE.Vector3(0,0,1),camPos:Game.camera.position,player:v.pos};
for(let i=0;i<300;i++) Peds.update(1/60,ctx); const pt=(performance.now()-tp)/300;
console.log('piétons', Peds.list.length, '| tick complet', tot.toFixed(2),'ms | foule seule', pt.toFixed(2),'ms');
`);
