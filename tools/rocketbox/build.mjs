// Avatars Microsoft Rocketbox (MIT) → maillages pour Asphalte
// 1. lecture du FBX (pose de liaison en T), 2. poids des 81 os Biped regroupés sur les 27 os du jeu,
// 3. maillage replié sur le squelette de repos du jeu (MakeHuman, pose en A) par une déformation linéaire os par os
//    (rotation de l'axe du membre + mise à l'échelle le long du membre), 4. soudure des sommets, 3 niveaux de détail
//    (meshoptimizer), 5. UV ramenés dans la case de l'avatar dans un atlas (fait par atlas.py).
// Sortie : cache/meshes.json (lu par pack.py)
import fs from 'fs';
globalThis.self = globalThis; globalThis.window = globalThis;
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(v) {}, style: {} }), createElement: () => ({ getContext: () => null, style: {} }) };
const warn = console.warn; console.warn = (...a) => { if (!String(a[0]).includes('TGA') && !String(a[0]).includes('Multiple')) warn(...a); };
const THREE = await import('../../node_modules/three/build/three.module.js');
const { FBXLoader } = await import('../../node_modules/three/examples/jsm/loaders/FBXLoader.js');
const { MeshoptSimplifier } = await import('../phprops/node_modules/meshoptimizer/index.js');
await MeshoptSimplifier.ready;

const HD = (() => { const s = fs.readFileSync('../../vendor/human_data.js', 'utf8'); const f = new Function(s.replace('const HUMAN_DATA', 'var HUMAN_DATA') + '; return HUMAN_DATA;'); return f(); })();
const MB = {}; HD.bones.forEach((b, i) => MB[b.name] = i);

// os Biped → os du jeu
const MAP = (n) => {
  n = n.replace('Bip01_', '');
  if (n === 'Pelvis' || n === 'Bip01' || n === '') return 'hips';
  if (n === 'Spine') return 'spine';
  if (n === 'Spine1' || n === 'Spine2') return 'chest';
  if (n === 'Neck') return 'neck';
  let m = n.match(/^([LR])_(.*)$/);
  if (m) {
    const s = m[1], p = m[2];
    if (p === 'Clavicle') return 'clavicle.' + s;
    if (p === 'UpperArm') return 'upperarm.' + s;
    if (p === 'Forearm') return 'forearm.' + s;
    if (p === 'Hand') return 'hand.' + s;
    if (/^Finger0/.test(p)) return 'thumb.' + s;
    if (/^Finger[1-4]$/.test(p)) return 'fingers1.' + s;
    if (/^Finger[1-4][12]$/.test(p)) return 'fingers2.' + s;
    if (p === 'Thigh') return 'thigh.' + s;
    if (p === 'Calf') return 'shin.' + s;
    if (p === 'Foot') return 'foot.' + s;
    if (p === 'Toe0') return 'toes.' + s;
  }
  return 'head';   // tête, yeux, mâchoire, visage
};
// os principal (articulation) de chaque os du jeu, et cible de l'axe (os enfant ou repère)
const PRIM = { hips: 'Pelvis', spine: 'Spine', chest: 'Spine1', neck: 'Neck', head: 'Head' };
for (const s of ['L', 'R']) Object.assign(PRIM, { ['clavicle.' + s]: s + '_Clavicle', ['upperarm.' + s]: s + '_UpperArm', ['forearm.' + s]: s + '_Forearm', ['hand.' + s]: s + '_Hand', ['thumb.' + s]: s + '_Finger0', ['fingers1.' + s]: s + '_Finger2', ['fingers2.' + s]: s + '_Finger21', ['thigh.' + s]: s + '_Thigh', ['shin.' + s]: s + '_Calf', ['foot.' + s]: s + '_Foot', ['toes.' + s]: s + '_Toe0' });
const AXIS = {};   // os → cible ; '@' : repère MakeHuman / point calculé côté Rocketbox
for (const s of ['L', 'R']) Object.assign(AXIS, { ['upperarm.' + s]: 'forearm.' + s, ['forearm.' + s]: 'hand.' + s, ['hand.' + s]: 'fingers1.' + s, ['fingers1.' + s]: 'fingers2.' + s, ['fingers2.' + s]: '@fingertip.' + s, ['thumb.' + s]: '@thumbtip.' + s, ['thigh.' + s]: 'shin.' + s, ['shin.' + s]: 'foot.' + s, ['foot.' + s]: 'toes.' + s, ['toes.' + s]: '@toetip.' + s, ['clavicle.' + s]: 'upperarm.' + s });
const LIMB = (b) => /^(upperarm|forearm|thigh|shin|hand|fingers1|fingers2|thumb|foot|toes|clavicle)/.test(b);   // étirement le long du membre

const SEL = fs.readFileSync('avatars.txt', 'utf8').split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('#'));
const only = process.argv[2];
const out = [];
for (const path of SEL) {
  const name = path.split('/').pop(); if (only && name !== only) continue;
  const female = /Female|_F/.test(name) && !/Male_/.test(name.replace('Female', ''));
  const old = 0;
  const g = female ? 0.06 : 0.93;
  const k = { dF: 1 - g, dM: g, dW: 0, dMu: 0, dOld: old };
  const mp = (p, d) => { const o = [p[0], p[1], p[2]]; for (const m in k) { const v = d && d[m]; if (v) { o[0] += v[0] * k[m]; o[1] += v[1] * k[m]; o[2] += v[2] * k[m]; } } return new THREE.Vector3(o[0], o[1], o[2]); };
  const J = {}; HD.bones.forEach(b => J[b.name] = mp(b.head, b.dhead));
  const EX = {}; for (const e in HD.extras) EX[e] = mp(HD.extras[e].p, HD.extras[e].d);

  const buf = fs.readFileSync(`cache/${name}/${name}.fbx`);
  const root = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
  root.updateMatrixWorld(true);
  let sk = null; root.traverse(o => { if (o.isSkinnedMesh && (!sk || o.geometry.attributes.position.count > sk.geometry.attributes.position.count)) sk = o; });
  const G = sk.geometry, bones = sk.skeleton.bones, nb = bones.length;
  // positions de liaison (monde, mètres)
  const bindW = sk.bindMatrix.clone();
  const BW = sk.skeleton.boneInverses.map(m => m.clone().invert());
  const RJ = {}; bones.forEach((b, i) => { RJ[b.name.replace('Bip01_', '')] = new THREE.Vector3().setFromMatrixPosition(BW[i]).multiplyScalar(0.01); });
  const nv = G.attributes.position.count, P = G.attributes.position.array, N = G.attributes.normal.array, UV = G.attributes.uv.array, SI = G.attributes.skinIndex.array, SW = G.attributes.skinWeight.array;
  const V = new THREE.Vector3(), Nn = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(bindW);
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) { V.fromArray(P, i * 3).applyMatrix4(bindW).multiplyScalar(0.01); V.toArray(pos, i * 3); Nn.fromArray(N, i * 3).applyMatrix3(nm).normalize(); Nn.toArray(nrm, i * 3); }
  // orientation : le jeu regarde vers +z ; les orteils de Rocketbox doivent être devant les talons
  const front = RJ['L_Toe0'].z - RJ['L_Foot'].z;
  const flip = front < 0;   // demi-tour autour de y si besoin
  if (flip) { for (let i = 0; i < nv; i++) { pos[i * 3] *= -1; pos[i * 3 + 2] *= -1; nrm[i * 3] *= -1; nrm[i * 3 + 2] *= -1; } for (const n in RJ) { RJ[n].x *= -1; RJ[n].z *= -1; } }
  // côté gauche du jeu = +x ; Biped « L » doit tomber en +x
  const mirror = RJ['L_UpperArm'].x < 0;
  if (mirror) console.log(name, 'attention : gauche/droite inversés (miroir appliqué)');
  // poids regroupés sur les os du jeu
  const bmap = bones.map(b => MB[MAP(b.name)]);
  const wts = new Float32Array(nv * 27);
  for (let i = 0; i < nv; i++) for (let j = 0; j < 4; j++) { const w = SW[i * 4 + j]; if (w > 0) wts[i * 27 + bmap[SI[i * 4 + j]]] += w; }
  // repères Rocketbox calculés : bouts des doigts, du pouce, des orteils, sommet du crâne
  const far = (bn, from) => { let best = null, bd = -1; const b = MB[bn]; for (let i = 0; i < nv; i++) { if (wts[i * 27 + b] < 0.5) continue; V.fromArray(pos, i * 3); const d = V.distanceTo(from); if (d > bd) { bd = d; best = V.clone(); } } return best; };
  const RX = {};
  for (const s of ['L', 'R']) {
    RX['fingertip.' + s] = far('fingers2.' + s, RJ[s + '_Finger2']);
    RX['thumbtip.' + s] = far('thumb.' + s, RJ[s + '_Finger0']);
    RX['toetip.' + s] = far('toes.' + s, RJ[s + '_Foot']);
  }
  { let top = -1e9, tp = null; for (let i = 0; i < nv; i++) if (pos[i * 3 + 1] > top) { top = pos[i * 3 + 1]; tp = new THREE.Vector3().fromArray(pos, i * 3); } RX.headtop = tp; }
  const rj = (b) => RJ[PRIM[b]], tgtR = (b) => { const t = AXIS[b]; return t ? (t[0] === '@' ? RX[t.slice(1)] : rj(t)) : null; }, tgtM = (b) => { const t = AXIS[b]; return t ? (t[0] === '@' ? EX[t.slice(1)] : J[t]) : null; };
  // échelle globale : hauteur
  const hR = RX.headtop.y - Math.min(RJ['L_Toe0'].y, RJ['R_Toe0'].y) + 0.02, hM = EX.headtop.y - (EX['toetip.L'].y - 0.02);
  const S0 = hM / hR;
  // tronc (bassin, colonne, cou, tête, clavicules) : une seule similitude ajustée au mieux sur les articulations
  // (le visage et le cou gardent leurs proportions réelles ; bras et jambes sont accrochés aux articulations du jeu)
  const TR = ['hips', 'spine', 'chest', 'neck', 'head'];
  const LM = [['L_UpperArm', 'upperarm.L'], ['R_UpperArm', 'upperarm.R'], ['L_Thigh', 'thigh.L'], ['R_Thigh', 'thigh.R'], ['Neck', 'neck']];   // repères anatomiques stables
  const rm = new THREE.Vector3(), mm = new THREE.Vector3(); LM.forEach(([r, m]) => { rm.add(RJ[r]); mm.add(J[m]); }); rm.divideScalar(LM.length); mm.divideScalar(LM.length);
  let num = 0, den = 0; LM.forEach(([r, m]) => { const a = RJ[r].clone().sub(rm), c = J[m].clone().sub(mm); num += a.dot(c); den += a.lengthSq(); });
  const sT = THREE.MathUtils.clamp(num / den, 0.8, 1.25), tT = mm.clone().sub(rm.clone().multiplyScalar(sT));
  const trunk = (x) => x.clone().multiplyScalar(sT).add(tT);
  // transformation de chaque os du jeu : x' = J + R·K·(x − RJ)
  const T = HD.bones.map(b => {
    const n = b.name, A = rj(n), At = tgtR(n), Mt = tgtM(n), M = J[n];
    const R = new THREE.Quaternion(); let ax = new THREE.Vector3(0, 1, 0), a = S0;
    if (At && Mt) {
      const d1 = At.clone().sub(A), d2 = Mt.clone().sub(M);
      R.setFromUnitVectors(d1.clone().normalize(), d2.clone().normalize());
      ax = d1.clone().normalize();
      a = LIMB(n) ? THREE.MathUtils.clamp(d2.length() / d1.length(), 0.6, 1.6) : S0;
    }
    if (TR.includes(n) || /^clavicle/.test(n)) return { A, M: trunk(A), R: new THREE.Quaternion(), ax, a: sT, pp: sT };
    let pp = S0;
    if (/^(foot|toes)/.test(n)) { const fb = MB['foot.' + n.slice(-1)]; let sole = 1e9; for (let i = 0; i < nv; i++) if (wts[i * 27 + fb] + wts[i * 27 + MB['toes.' + n.slice(-1)]] > 0.5) sole = Math.min(sole, pos[i * 3 + 1]); const fr = RJ[n.slice(-1) + '_Foot'], ankM = 0.072; pp = THREE.MathUtils.clamp(ankM / Math.max(0.03, fr.y - sole), 0.6, 1.6); }
    return { A, M, R, ax, a, pp };
  });
  const out_p = new Float32Array(nv * 3), out_n = new Float32Array(nv * 3), tmp = new THREE.Vector3(), acc = new THREE.Vector3(), accN = new THREE.Vector3();
  for (let i = 0; i < nv; i++) {
    acc.set(0, 0, 0); accN.set(0, 0, 0); let ws = 0;
    V.fromArray(pos, i * 3); Nn.fromArray(nrm, i * 3);
    for (let b = 0; b < 27; b++) {
      const w = wts[i * 27 + b]; if (w <= 0) continue; ws += w;
      const t = T[b];
      tmp.copy(V).sub(t.A);
      const along = tmp.dot(t.ax);
      tmp.addScaledVector(t.ax, along * (t.a / t.pp - 1)).multiplyScalar(t.pp);   // étirement le long du membre, échelle globale (pied : hauteur de cheville) ailleurs
      tmp.applyQuaternion(t.R).add(t.M);
      acc.addScaledVector(tmp, w);
      accN.addScaledVector(tmp.copy(Nn).applyQuaternion(t.R), w);
    }
    if (ws > 0) acc.multiplyScalar(1 / ws); else acc.copy(V).multiplyScalar(S0);
    acc.toArray(out_p, i * 3); accN.normalize().toArray(out_n, i * 3);
  }
  // matériaux → case de texture (0 corps, 1 tête, 2 opacité)
  const mats = Array.isArray(sk.material) ? sk.material : [sk.material];
  const extra = [];   // textures supplémentaires (casquette, casque, lunettes, étui…) : 4 petites cases
  const slotOf = (m) => { const n = (m.name || '').toLowerCase(); if (n.includes('opacity')) return 2; if (n.includes('head')) return 1; if (n.includes('body') || !n.includes('_')) return 0; let e = extra.indexOf(m.name); if (e < 0) { extra.push(m.name); e = extra.length - 1; } return 3 + Math.min(e, 3); };
  const matNames = mats.map(m => m.name);
  const vslot = new Uint8Array(nv);
  if (G.groups.length) for (const gr of G.groups) for (let i = gr.start; i < gr.start + gr.count; i++) vslot[i] = slotOf(mats[gr.materialIndex]);
  // soudure (sommets identiques : position, normale, uv, case)
  const key = new Map(), remap = new Int32Array(nv), W = [];
  for (let i = 0; i < nv; i++) {
    const kk = [0, 1, 2].map(c => Math.round(out_p[i * 3 + c] * 1e4)).join(',') + '|' + [0, 1, 2].map(c => Math.round(out_n[i * 3 + c] * 100)).join(',') + '|' + Math.round(UV[i * 2] * 4096) + ',' + Math.round(UV[i * 2 + 1] * 4096) + '|' + vslot[i];
    let id = key.get(kk); if (id === undefined) { id = W.length; key.set(kk, id); W.push(i); } remap[i] = id;
  }
  const nw = W.length;
  const fp = new Float32Array(nw * 3), fn = new Float32Array(nw * 3), fuv = new Float32Array(nw * 2), fs_ = new Uint8Array(nw), si = new Uint8Array(nw * 4), sw = new Uint8Array(nw * 4);
  W.forEach((i, o) => {
    for (let c = 0; c < 3; c++) { fp[o * 3 + c] = out_p[i * 3 + c]; fn[o * 3 + c] = out_n[i * 3 + c]; }
    let u = UV[i * 2], v = UV[i * 2 + 1]; u = u - Math.floor(u); v = v - Math.floor(v); if (UV[i * 2] === 1) u = 1; if (UV[i * 2 + 1] === 1) v = 1;
    fuv[o * 2] = u; fuv[o * 2 + 1] = v; fs_[o] = vslot[i];
    const L = []; for (let b = 0; b < 27; b++) { const w = wts[i * 27 + b]; if (w > 0) L.push([w, b]); } L.sort((x, y) => y[0] - x[0]); L.length = Math.min(4, L.length);
    const s = L.reduce((t, x) => t + x[0], 0) || 1; let r = 255;
    L.forEach(([w, b], j) => { si[o * 4 + j] = b; const q = j === L.length - 1 ? r : Math.round(w / s * 255); sw[o * 4 + j] = q; r -= q; });
  });
  const idx = new Uint32Array(nv); for (let i = 0; i < nv; i++) idx[i] = remap[i];
  // niveaux de détail
  const lods = [idx];
  for (const [ratio, err] of [[0.38, 0.02], [0.13, 0.06]]) {
    const [r] = MeshoptSimplifier.simplify(idx, fp, 3, Math.floor(idx.length * ratio / 3) * 3, err, ['LockBorder']);
    lods.push(r);
  }
  { const e = TR.map(b => trunk(rj(b)).distanceTo(J[b]) * 100); const sh = ['L', 'R'].flatMap(sd => [trunk(RJ[sd + '_UpperArm']).distanceTo(J['upperarm.' + sd]) * 100, trunk(RJ[sd + '_Thigh']).distanceTo(J['thigh.' + sd]) * 100]); if (!only) {} else console.log('écart tronc (cm)', e.map(v => v.toFixed(1)).join(' '), 'épaules', sh.map(v => v.toFixed(1)).join(' '), 's', sT.toFixed(3)); }
  // contrôle : pieds au sol du squelette du jeu, hauteur
  let minY = 1e9, maxY = -1e9; for (let i = 0; i < nw; i++) { minY = Math.min(minY, fp[i * 3 + 1]); maxY = Math.max(maxY, fp[i * 3 + 1]); }
  console.log(name.padEnd(22), (female ? 'F' : 'H'), 'sommets', nv, '→', nw, 'triangles', lods.map(l => l.length / 3).join('/'), 'Y', minY.toFixed(3), maxY.toFixed(3), 'cible', (EX['toetip.L'].y).toFixed(3), EX.headtop.y.toFixed(3), flip ? 'retourné' : '', 'mats', matNames.join(','));
  out.push({ name, path, female, g, mats: matNames, pos: Array.from(fp, v => +v.toFixed(5)), nrm: Array.from(fn, v => +v.toFixed(3)), uv: Array.from(fuv, v => +v.toFixed(5)), slot: Array.from(fs_), si: Array.from(si), sw: Array.from(sw), lods: lods.map(l => Array.from(l)) });
}
fs.writeFileSync(only ? `cache/mesh_${only}.json` : 'cache/meshes.json', JSON.stringify(out));
