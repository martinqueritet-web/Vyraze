require('./harness')(`
Game.init(); const v=Game.player; Streamer.update(v.pos.x,v.pos.z,0,true); FarTerrain.update(v.pos.x,v.pos.z,true);
for(let i=0;i<30;i++) Traffic.trySpawn(v.pos.x,v.pos.z,null,Math.random);
const by={}; Game.scene.traverse(o=>{ if(!o.isMesh) return; const g=o.geometry; const n=(g.index?g.index.count:g.attributes.position.count)/3; const t=o.isInstancedMesh?n*o.count:n; const k=(o.material.name||'')+(o.material===M.leaf?'leaf':o.material===M.conifer?'conifer':o.material===M.trunk?'trunk':M.bld.includes(o.material)?'bld':o.material===M.far?'far':o.material===M.terrain?'terrain':o.material===M.instPaint||o.material===M.carGlass?'parked/traffic':o.material===M.metal?'metal':o.material===M.roofInst?'roofs':'other'); by[k]=(by[k]||0)+t; });
console.log(Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' '+(v/1e3|0)+'k').join('\\n'));
`);
