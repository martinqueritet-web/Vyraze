const path=require('path'); global.THREE=require(path.join(__dirname,'..','node_modules','three'));
require(path.join(__dirname,'..','vendor','eztree.bundle.js'));
const {Tree,TreePreset}=globalThis.EZTree;
for(const name of Object.keys(TreePreset)){
  const t0=Date.now(); const t=new Tree(); t.loadPreset(name); t.generate();
  const bg=t.branchesMesh.geometry, lg=t.leavesMesh.geometry; bg.computeBoundingBox(); lg.computeBoundingBox();
  const bb=new THREE.Box3().setFromObject(t);
  console.log(name.padEnd(13), 'ms',String(Date.now()-t0).padStart(4),'branches tri',bg.index.count/3,'leaves tri',lg.index.count/3,'height',bb.max.y.toFixed(1),'width',(bb.max.x-bb.min.x).toFixed(1));
}

