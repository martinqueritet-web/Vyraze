require('./harness')(`
Game.init(); const v=Game.player; Streamer.update(v.pos.x,v.pos.z,0,true);
const names=new Map(); for(const k in GeoLib) { const g=GeoLib[k]; if(Array.isArray(g)) g.forEach((x,i)=>names.set(x,k+i)); else names.set(g,k); }
const by={}; Game.scene.traverse(o=>{ if(!o.isMesh) return; const g=o.geometry; const n=(g.index?g.index.count:g.attributes.position.count)/3; const t=o.isInstancedMesh?n*o.count:n; let k='?'; for(const [gg,nm] of names) if(o.isInstancedMesh && gg.attributes.position.count===g.attributes.position.count && gg.attributes.position.array[0]===g.attributes.position.array[0]) { k=nm; break; } if(k==='?') k=o.isInstancedMesh?'inst?':'mesh'; by[k]=(by[k]||0)+t; });
console.log(Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,14).map(([k,v])=>k+' '+(v/1e3|0)+'k').join('\\n'));
`);
