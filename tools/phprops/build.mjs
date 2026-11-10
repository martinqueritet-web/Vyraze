// Poly Haven (CC0) → géométrie simplifiée (meshoptimizer), transformations appliquées, une liste de parties par texture.
import { NodeIO } from '@gltf-transform/core';
import { weld, simplify, dedup, flatten, join } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import fs from 'fs';
const TARGET = JSON.parse(fs.readFileSync('targets.json', 'utf8'));
await MeshoptSimplifier.ready;
const io = new NodeIO();
const out = {};
for (const [name, tgt] of Object.entries(TARGET)) {
  const doc = await io.read(`cache/${name}/${name}.gltf`);
  let tris = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3;
  const ratio = Math.min(1, tgt.tris / tris);
  await doc.transform(dedup(), flatten(), weld({ tolerance: 0.0001 }), simplify({ simplifier: MeshoptSimplifier, ratio, error: tgt.err || 0.004, lockBorder: false }));
  const parts = [];
  const scene = doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0];
  const visit = (node) => {
    const mesh = node.getMesh(), M = node.getWorldMatrix();
    if (mesh) for (const p of mesh.listPrimitives()) {
      const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), T = p.getAttribute('TEXCOORD_0'), I = p.getIndices();
      const mat = p.getMaterial(), tex = mat && mat.getBaseColorTexture() ? mat.getBaseColorTexture().getURI() : null, fac = mat ? mat.getBaseColorFactor() : [1, 1, 1, 1];
      if (tgt.skip && tex && tgt.skip.some(s => tex.includes(s))) continue;
      const pos = [], nrm = [], uv = [], idx = [];
      const v = [0, 0, 0], n = [0, 0, 0], t = [0, 0];
      for (let i = 0; i < P.getCount(); i++) {
        P.getElement(i, v); const x = M[0] * v[0] + M[4] * v[1] + M[8] * v[2] + M[12], y = M[1] * v[0] + M[5] * v[1] + M[9] * v[2] + M[13], z = M[2] * v[0] + M[6] * v[1] + M[10] * v[2] + M[14];
        pos.push(x, y, z);
        if (N) { N.getElement(i, n); let a = M[0] * n[0] + M[4] * n[1] + M[8] * n[2], b = M[1] * n[0] + M[5] * n[1] + M[9] * n[2], c = M[2] * n[0] + M[6] * n[1] + M[10] * n[2]; const l = Math.hypot(a, b, c) || 1; nrm.push(a / l, b / l, c / l); } else nrm.push(0, 1, 0);
        if (T) { T.getElement(i, t); uv.push(t[0], t[1]); } else uv.push(0.5, 0.5);
      }
      if (I) for (let i = 0; i < I.getCount(); i++) idx.push(I.getScalar(i)); else for (let i = 0; i < P.getCount(); i++) idx.push(i);
      let u0 = 1e9, u1 = -1e9, w0 = 1e9, w1 = -1e9; for (let i = 0; i < uv.length; i += 2) { u0 = Math.min(u0, uv[i]); u1 = Math.max(u1, uv[i]); w0 = Math.min(w0, uv[i + 1]); w1 = Math.max(w1, uv[i + 1]); }
      parts.push({ tex, fac, pos, nrm, uv, idx, uvr: [u0, w0, u1, w1] });
    }
    for (const c of node.listChildren()) visit(c);
  };
  for (const n of scene.listChildren()) visit(n);
  const t2 = parts.reduce((a, p) => a + p.idx.length / 3, 0);
  console.log(name, Math.round(tris), '->', t2, parts.map(p => (p.tex || 'col') .split('/').pop() + ' uv[' + p.uvr.map(v => v.toFixed(2)).join(',') + ']').join(' | '));
  out[name] = parts;
}
fs.writeFileSync('cache/parts.json', JSON.stringify(out));
