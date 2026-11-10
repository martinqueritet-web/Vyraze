require('./harness')(`
Game.init(); const v=Game.player; Game.started=true; Streamer.update(v.pos.x,v.pos.z,0,true); for(let i=0;i<3;i++) Game.tick(1/60);
let t=0; Game.scene.traverse(o=>{ if(!o.isMesh||!o.visible) return; let p=o.parent, vis=true; while(p){ if(!p.visible) vis=false; p=p.parent; } if(!vis) return; const g=o.geometry; const n=(g.index?g.index.count:g.attributes.position.count)/3; t+=o.isInstancedMesh?n*o.count:n; });
console.log('triangles visibles (avant culling caméra)', (t/1e6).toFixed(2),'M');
`);
