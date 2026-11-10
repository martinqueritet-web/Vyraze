import { NodeIO } from '@gltf-transform/core';
const io = new NodeIO();
const kit = process.argv[2], names = process.argv.slice(3);
const doc = await io.read(`cache/${kit}/${kit}.gltf`);
const scene = doc.getRoot().listScenes()[0];
for (const n of scene.listChildren()) {
  if (names.length && !names.some(s => n.getName().includes(s))) continue;
  const M = n.getWorldMatrix(); let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; let nsum = [0, 0, 0], tris = 0; const mats = new Set();
  const walk = (nd) => { const W = nd.getWorldMatrix(); const mesh = nd.getMesh(); if (mesh) for (const p of mesh.listPrimitives()) { mats.add(p.getMaterial().getName().replace(kit + '_', '')); const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'); const v = [0, 0, 0], nn = [0, 0, 0]; for (let i = 0; i < P.getCount(); i++) { P.getElement(i, v); const x = W[0] * v[0] + W[4] * v[1] + W[8] * v[2] + W[12], y = W[1] * v[0] + W[5] * v[1] + W[9] * v[2] + W[13], z = W[2] * v[0] + W[6] * v[1] + W[10] * v[2] + W[14]; mn = [Math.min(mn[0], x), Math.min(mn[1], y), Math.min(mn[2], z)]; mx = [Math.max(mx[0], x), Math.max(mx[1], y), Math.max(mx[2], z)]; if (N) { N.getElement(i, nn); nsum[0] += W[0] * nn[0] + W[4] * nn[1] + W[8] * nn[2]; nsum[1] += W[1] * nn[0] + W[5] * nn[1] + W[9] * nn[2]; nsum[2] += W[2] * nn[0] + W[6] * nn[1] + W[10] * nn[2]; } } tris += (p.getIndices() ? p.getIndices().getCount() : P.getCount()) / 3; } for (const c of nd.listChildren()) walk(c); };
  walk(n);
  const f = (a) => a.map(x => x.toFixed(2)).join(',');
  console.log(n.getName(), 'min', f(mn), 'max', f(mx), 'nsum', f(nsum.map(x => x / 1)), 'tris', tris, [...mats].join('|'), 'T', f(n.getTranslation()), 'R', f(n.getRotation()));
}
