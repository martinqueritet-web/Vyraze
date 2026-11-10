require('./harness')(`
initTextures(); initMaterials(); initCarMaterials();
const T=g=>(g.index?g.index.count:g.attributes.position.count)/3;
const c=makePoliceCar(true,3); let n=0,m=0; c.group.traverse(o=>{ if(o.isMesh){ m++; n+=T(o.geometry);} }); console.log('voiture de police: objets',m,'triangles',n);
const box=new THREE.Box3().setFromObject(c.group); console.log('dims', box.min.toArray().map(v=>v.toFixed(2)), box.max.toArray().map(v=>v.toFixed(2)));
const h=makeHelicopter(); n=0;m=0; h.traverse(o=>{ if(o.isMesh){ m++; n+=T(o.geometry);} }); console.log('hélico: objets',m,'triangles',n);
const hb=new THREE.Box3().setFromObject(h.userData.body); console.log('dims', hb.min.toArray().map(v=>v.toFixed(2)), hb.max.toArray().map(v=>v.toFixed(2)));
`);
