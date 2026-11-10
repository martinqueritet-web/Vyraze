// v45 : convertit un vrai modèle de voiture glTF (CarConcept, Khronos, CC-BY 4.0, Eric Chadwick / DGG)
// en géométrie du jeu : sommets, normales, matériau (palette voiture) et roue par sommet, 3 niveaux de détail.
// Les logos (plaque, emblème du volant) et les textures sont retirés : seules les couleurs de matériaux restent.
// usage : node convert.mjs cache/CarConcept.glb ../../vendor/real_cars.js
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';
import fs from 'fs';
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
const out = process.argv[3];

// matériaux du jeu : [nom, couleur sRGB, rugosité, métal, peinture, émissif]
const MATS = [
  ['paint', 0xffffff, 0.3, 0.4, 1, 0], ['gloss', 0x060607, 0.14, 0.25, 0, 0], ['black', 0x0d0d0e, 0.6, 0, 0, 0],
  ['glass', 0x101820, 0.035, 0.55, 0, 0], ['chrome', 0xd8dadc, 0.12, 1, 0, 0], ['satin', 0x8a8d90, 0.3, 0.9, 0, 0],
  ['rubber', 0x151515, 0.86, 0, 0, 0], ['rim', 0xc8cacc, 0.16, 1, 0, 0], ['rimDark', 0x2a2c2f, 0.3, 0.85, 0, 0],
  ['disc', 0x55585b, 0.42, 0.85, 0, 0], ['under', 0x161616, 0.92, 0, 0, 0], ['head', 0xbfc5ca, 0.06, 0.75, 0, 1],
  ['tail', 0x5a0606, 0.12, 0.25, 0, 2], ['amber', 0x9a5408, 0.15, 0.3, 0, 3], ['interior', 0x1c1c1e, 0.85, 0, 0, 0],
  ['leather', 0x4a1210, 0.55, 0, 0, 0], ['caliper', 0x9a1010, 0.3, 0.3, 0, 0], ['seal', 0x080808, 0.5, 0, 0, 0],
];
const MI = Object.fromEntries(MATS.map((m, i) => [m[0], i]));
const SKIP = /^(License Plate|InteriorSteeringEmblem|InteriorPedal|Engine$|Axles$)/;
function matOf(node, mat) {
  const n = mat ? mat.getName() : '', nn = node;
  if (/^Paint 1/.test(n)) return 'paint';
  if (/^Paint 2/.test(n)) return 'gloss';
  if (n === 'Glass') return 'glass';
  if (n === 'Mirror') return 'chrome';
  if (/^Interior 3/.test(n)) return 'leather';
  if (/^Interior|Floormat|Dashboard/.test(n)) return 'interior';
  if (n === 'Hardware') return 'satin';
  if (n === 'Signallight') return 'amber';
  if (n === 'Brakelight') return 'tail';
  if (n === 'Headlight') return 'head';
  if (n === 'Brake') return 'caliper';
  if (n === 'Disc') return 'disc';
  if (/^Tire/.test(n)) return 'rubber';
  if (n === 'Rim2') return 'rim';
  if (n === 'Rim1') return 'rimDark';
  if (n === 'Mechanical') return 'under';
  if (/Gasket/.test(nn)) return 'seal';
  if (/^Interior|HoodInterior/.test(nn)) return 'interior';
  if (/Handle01/.test(nn)) return 'satin';
  return 'black';
}
const root = doc.getRoot();
const wheelC = [];
for (const node of root.listNodes()) if (/^Wheel(Front|Rear)[LR]Rim$/.test(node.getName())) { const w = node.getWorldMatrix(); wheelC.push({ name: node.getName(), c: [w[12], w[13], w[14]], front: /Front/.test(node.getName()), yaw: Math.atan2(w[2], w[0]) }); }
const parts = [];   // { name, P:Float32Array, N, I:Uint32Array, mat, wheel }
function wheelOf(node, P) {
  let x = 0, y = 0, z = 0; const n = P.length / 3; for (let i = 0; i < n; i++) { x += P[i * 3]; y += P[i * 3 + 1]; z += P[i * 3 + 2]; }
  x /= n; y /= n; z /= n; let best = -1, bd = 0.6;
  for (let k = 0; k < wheelC.length; k++) { const c = wheelC[k].c; const d = Math.hypot(x - c[0], y - c[1], z - c[2]); if (d < bd) { bd = d; best = k; } }
  return best;
}
for (const node of root.listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue;
  let name = node.getName() || (node.getParentNode && node.getParentNode()?.getName()) || '';
  if (SKIP.test(name)) continue;
  const wm = node.getWorldMatrix();
  for (const prim of mesh.listPrimitives()) {
    const pa = prim.getAttribute('POSITION'), na = prim.getAttribute('NORMAL'); if (!pa) continue;
    const cnt = pa.getCount(), P = new Float32Array(cnt * 3), N = new Float32Array(cnt * 3), v = [0, 0, 0], q = [0, 0, 0];
    for (let i = 0; i < cnt; i++) {
      pa.getElement(i, v);
      P[i * 3] = wm[0] * v[0] + wm[4] * v[1] + wm[8] * v[2] + wm[12];
      P[i * 3 + 1] = wm[1] * v[0] + wm[5] * v[1] + wm[9] * v[2] + wm[13];
      P[i * 3 + 2] = wm[2] * v[0] + wm[6] * v[1] + wm[10] * v[2] + wm[14];
      if (na) { na.getElement(i, q); } else q[0] = q[1] = q[2] = 0;
      let nx = wm[0] * q[0] + wm[4] * q[1] + wm[8] * q[2], ny = wm[1] * q[0] + wm[5] * q[1] + wm[9] * q[2], nz = wm[2] * q[0] + wm[6] * q[1] + wm[10] * q[2];
      const l = Math.hypot(nx, ny, nz) || 1; N[i * 3] = nx / l; N[i * 3 + 1] = ny / l; N[i * 3 + 2] = nz / l;
    }
    const ia = prim.getIndices(); const I = ia ? Uint32Array.from(ia.getArray()) : Uint32Array.from({ length: cnt }, (_, i) => i);
    // miroir (déterminant négatif) : on retourne l'ordre des triangles
    const det = wm[0] * (wm[5] * wm[10] - wm[6] * wm[9]) - wm[4] * (wm[1] * wm[10] - wm[2] * wm[9]) + wm[8] * (wm[1] * wm[6] - wm[2] * wm[5]);
    if (det < 0) for (let t = 0; t < I.length; t += 3) { const a = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = a; }
    const mat = matOf(name, prim.getMaterial());
    const isWheel = /^Wheel/.test(name) && !/BrakePad/.test(name) || mat === 'rubber';
    parts.push({ name, P, N, I, mat, wheel: isWheel ? wheelOf(node, P) : -1 });
  }
}
// roues avant braquées dans le modèle : on les remet droites (même orientation que les roues arrière)
{ const ref = wheelC.find(w => !w.front).yaw;
  for (const p of parts) { if (p.wheel < 0 || !wheelC[p.wheel].front) continue; const w = wheelC[p.wheel], a = (w.yaw - ref), c = Math.cos(a), s2 = Math.sin(a);
    // le braquage tourne autour de l'axe vertical passant par le centre de la roue
    for (let i = 0; i < p.P.length; i += 3) { const x = p.P[i] - w.c[0], z = p.P[i + 2] - w.c[2]; p.P[i] = w.c[0] + c * x + s2 * z; p.P[i + 2] = w.c[2] - s2 * x + c * z; const nx = p.N[i], nz = p.N[i + 2]; p.N[i] = c * nx + s2 * nz; p.N[i + 2] = -s2 * nx + c * nz; }
  } }
// repère : sol à y=0 (bas des pneus), centre en x/z
let mnY = 1e9, mnZ = 1e9, mxZ = -1e9, mxX = 0, mxY = -1e9;
for (const p of parts) for (let i = 0; i < p.P.length; i += 3) {
  if (p.mat === 'rubber') mnY = Math.min(mnY, p.P[i + 1]);
  if (/^Body/.test(p.name) && !/Mirror/.test(p.name)) { mnZ = Math.min(mnZ, p.P[i + 2]); mxZ = Math.max(mxZ, p.P[i + 2]); mxX = Math.max(mxX, Math.abs(p.P[i])); mxY = Math.max(mxY, p.P[i + 1]); }
}
const cz = (mnZ + mxZ) / 2;
for (const p of parts) for (let i = 0; i < p.P.length; i += 3) { p.P[i + 1] -= mnY; p.P[i + 2] -= cz; }
for (const w of wheelC) { w.c[1] -= mnY; w.c[2] -= cz; }
// rayon de roue
const wr = wheelC.map((w, k) => { let r = 0; for (const p of parts) if (p.wheel === k && p.mat === 'rubber') for (let i = 0; i < p.P.length; i += 3) r = Math.max(r, Math.hypot(p.P[i + 1] - w.c[1], p.P[i + 2] - w.c[2])); return r; });
const dims = { L: mxZ - mnZ, W: mxX * 2, H: mxY - mnY, wheels: wheelC.map((w, k) => ({ c: w.c.map(v => +v.toFixed(3)), r: +wr[k].toFixed(3), front: w.front })) };
console.log(JSON.stringify(dims));

function weld(p) {   // soude les sommets identiques (position + normale) pour la simplification
  const map = new Map(), P = [], N = [], remap = new Uint32Array(p.P.length / 3);
  for (let i = 0; i < p.P.length / 3; i++) {
    const k = [0, 1, 2].map(j => Math.round(p.P[i * 3 + j] * 2000)).join(',') + '|' + [0, 1, 2].map(j => Math.round(p.N[i * 3 + j] * 20)).join(',');
    let id = map.get(k); if (id === undefined) { id = P.length / 3; map.set(k, id); P.push(p.P[i * 3], p.P[i * 3 + 1], p.P[i * 3 + 2]); N.push(p.N[i * 3], p.N[i * 3 + 1], p.N[i * 3 + 2]); }
    remap[i] = id;
  }
  return { P: new Float32Array(P), N: new Float32Array(N), I: Uint32Array.from(p.I, i => remap[i]) };
}
const welded = parts.map(p => Object.assign({}, p, weld(p)));
function lod(ratio, err, minTris, skipSmall) {
  const P = [], N = [], M = [], W = [], X = []; let tris = 0;
  for (const p of welded) {
    if (skipSmall && (p.mat === 'interior' || p.mat === 'leather' || p.mat === 'satin' || /Wiper|Steering|Handle|Gasket|Brake|Disc/.test(p.name)) && !/Seats/.test(p.name)) continue;
    let I = p.I;
    const target = Math.max(minTris * 3, Math.floor(I.length * ratio / 3) * 3);
    if (target < I.length) {
      const [r] = MeshoptSimplifier.simplify(I, p.P, 3, target, err, ['LockBorder']);
      I = r.length >= 3 ? r : I;
      if (I.length > target * 1.6) { const [r2] = MeshoptSimplifier.simplifySloppy ? MeshoptSimplifier.simplifySloppy(I, p.P, 3, null, target, err * 3) : [I]; if (r2.length >= 3) I = r2; }
    }
    const loc = new Map(), base = P.length / 3;
    for (let t = 0; t < I.length; t++) { const v = I[t]; let id = loc.get(v); if (id === undefined) { id = base + loc.size; loc.set(v, id); P.push(p.P[v * 3], p.P[v * 3 + 1], p.P[v * 3 + 2]); N.push(p.N[v * 3], p.N[v * 3 + 1], p.N[v * 3 + 2]); M.push(MI[p.mat]); W.push(p.wheel + 1); } X.push(id); }
    tris += I.length / 3;
  }
  return { P, N, M, W, X, tris };
}
// quantification : positions en mm (Int16), normales Int8, matériau + roue Uint8
function pack(L) {
  const n = L.P.length / 3, p = new Int16Array(n * 3), q = new Int8Array(n * 3), m = new Uint8Array(n * 2);
  for (let i = 0; i < n * 3; i++) { p[i] = Math.round(L.P[i] * 1000); q[i] = Math.round(L.N[i] * 127); }
  for (let i = 0; i < n; i++) { m[i * 2] = L.M[i]; m[i * 2 + 1] = L.W[i]; }
  const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
  const x = n < 65536 ? Uint16Array.from(L.X) : Uint32Array.from(L.X);
  return { n, p: b64(p), q: b64(q), m: b64(m), x: b64(x), x32: n >= 65536 ? 1 : 0, tris: L.tris };
}
const L0 = lod(0.13, 0.004, 4, false), L1 = lod(0.05, 0.02, 2, true), L2 = lod(0.012, 0.06, 1, true);
console.log('tris', L0.tris, L1.tris, L2.tris);
const data = { concept: { credit: 'Car Concept — Eric Chadwick / Darmstadt Graphics Group, CC-BY 4.0 (Khronos glTF-Sample-Assets)', mats: MATS, dims, lods: [pack(L0), pack(L1), pack(L2)] } };
fs.writeFileSync(out, '/* v45 : vrais modèles de voitures (voir LISEZMOI, crédits) */\nvar REAL_CARS=' + JSON.stringify(data) + ';\n');
console.log('écrit', out, (fs.statSync(out).size / 1024).toFixed(0), 'Ko');
