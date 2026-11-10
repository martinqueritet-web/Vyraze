import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
const r = doc.getRoot();
for (const n of r.listNodes()) { const m = n.getMesh(); if (!m) continue;
  const wm = n.getWorldMatrix(); let tris = 0; const mats = new Set();
  for (const p of m.listPrimitives()) { const idx = p.getIndices(); tris += (idx ? idx.getCount() : p.getAttribute('POSITION').getCount()) / 3; mats.add(p.getMaterial()?.getName()); }
  const pos = m.listPrimitives()[0].getAttribute('POSITION'); const mn = pos.getMinNormalized?.([]) || pos.getMin([]); const mx = pos.getMax([]);
  console.log(n.getName().padEnd(34), String(tris).padStart(7), [...mats].join(','), 't=', wm.slice(12,15).map(v=>v.toFixed(2)).join(','), 's=', wm[0].toFixed(3), 'min', mn.map(v=>v.toFixed(2)).join(','), 'max', mx.map(v=>v.toFixed(2)).join(','));
}
for (const m of r.listMaterials()) { const t = m.getBaseColorTexture(); console.log('MAT', m.getName(), m.getBaseColorFactor().map(v=>v.toFixed(2)).join(','), 'rough', m.getRoughnessFactor(), 'metal', m.getMetallicFactor(), t ? 'tex '+t.getName()+' '+t.getMimeType()+' '+t.getImage().byteLength : '', m.getAlphaMode(), m.listExtensions().map(e=>e.extensionName).join(' ')); }
console.log('variants', r.getExtras(), r.listTextures().length);
