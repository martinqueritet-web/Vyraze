require('./harness')(`
initTextures(); initMaterials(); initCarMaterials();
const T=g=>g?(g.index?g.index.count:g.attributes.position.count)/3:0;
for(const t of ['sedan','hatch','suv','van','bus']){ const G=carGeos(t); console.log(t, Object.entries(G).map(([k,g])=>k+':'+T(g)).join(' ')); }
const sc=buildSupercar(0xff5a00); let n=0; sc.root.traverse(o=>{ if(o.isMesh) n+=T(o.geometry); }); console.log('supercar',n);
initGeoLib(); let parked=0; Streamer.init(new THREE.Scene()); Streamer.setQuality(QUALITY.med); Streamer.update(477,60,0,true); for(const [,c] of Streamer.chunks) if(c.parkedMeshes) for(const k in c.parkedMeshes) parked+=c.parkedMeshes[k].paint.count; console.log('parked instances',parked);
`);
