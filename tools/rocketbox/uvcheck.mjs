import fs from 'fs';
globalThis.self = globalThis; globalThis.window = globalThis;
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(v) {}, style: {} }), createElement: () => ({ getContext: () => null, style: {} }) };
console.warn = () => {};
const THREE = await import('../../node_modules/three/build/three.module.js');
const { FBXLoader } = await import('../../node_modules/three/examples/jsm/loaders/FBXLoader.js');
const name = process.argv[2];
const buf = fs.readFileSync(`cache/${name}/${name}.fbx`);
const root = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
let sk; root.traverse(o => { if (o.isSkinnedMesh) sk = o; });
const G = sk.geometry, UV = G.attributes.uv.array, mats = Array.isArray(sk.material) ? sk.material : [sk.material];
for (const gr of G.groups) { let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = gr.start; i < gr.start + gr.count; i++) { u0 = Math.min(u0, UV[i * 2]); u1 = Math.max(u1, UV[i * 2]); v0 = Math.min(v0, UV[i * 2 + 1]); v1 = Math.max(v1, UV[i * 2 + 1]); } console.log(mats[gr.materialIndex].name, gr.start, gr.count, 'u', u0.toFixed(3), u1.toFixed(3), 'v', v0.toFixed(3), v1.toFixed(3)); }
