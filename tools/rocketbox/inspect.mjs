import fs from 'fs';
globalThis.self = globalThis;
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(v) {}, style: {} }), createElement: () => ({ getContext: () => null, style: {} }) };
globalThis.window = globalThis;
const THREE = await import('../../node_modules/three/build/three.module.js');
const { FBXLoader } = await import('../../node_modules/three/examples/jsm/loaders/FBXLoader.js');
const f = process.argv[2];
const buf = fs.readFileSync(f); const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const root = new FBXLoader().parse(ab, '');
root.updateMatrixWorld(true);
const bones = [], meshes = [];
root.traverse(o => { if (o.isBone) bones.push(o); if (o.isMesh) meshes.push(o); });
console.log('bones', bones.length, bones.map(b => b.name).join(','));
for (const m of meshes) { const g = m.geometry; console.log('mesh', m.name, m.isSkinnedMesh, 'v', g.attributes.position.count, 'tris', g.index ? g.index.count / 3 : g.attributes.position.count / 3, 'mat', (Array.isArray(m.material) ? m.material : [m.material]).map(x => x.name + ':' + (x.map ? x.map.name || 'map' : '')).join('|'), 'groups', g.groups.length, Object.keys(g.attributes).join(',')); }
const bb = new THREE.Box3().setFromObject(root); console.log('bbox', bb.min.toArray().map(v=>v.toFixed(2)), bb.max.toArray().map(v=>v.toFixed(2)));
for (const n of ['Bip01 Pelvis','Bip01 Head','Bip01 L UpperArm','Bip01 L Forearm','Bip01 L Hand','Bip01 L Thigh','Bip01 L Foot']) { const b = bones.find(x=>x.name===n); if (b) { const p=new THREE.Vector3().setFromMatrixPosition(b.matrixWorld); console.log(n, p.toArray().map(v=>v.toFixed(3))); } }
console.log('anims', root.animations.length);
