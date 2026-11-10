// Conversion hors ligne du corps humain MakeHuman (CC0) en données compactes pour le jeu.
// Entrées : base.obj, default.mhskel, default_weights.mhw, cibles macro (CC0, voir vendor/makehuman/).
// Sortie : vendor/human_data.js (géométrie quantifiée, os du jeu, poids, morphes, LOD).
const fs = require('fs'), path = require('path');
const MH = '/tmp/mh/mh/makehuman/data';
const S = 0.1;   // décimètres → mètres

// ---------- maillage ----------
const lines = fs.readFileSync(MH + '/3dobjs/base.obj', 'utf8').split('\n');
const V = []; const groups = {}; let g = '';
for (const l of lines) {
  if (l.startsWith('v ')) { const p = l.split(/\s+/); V.push([+p[1] * S, +p[2] * S, +p[3] * S]); }
  else if (l.startsWith('g ')) g = l.slice(2).trim();
  else if (l.startsWith('f ')) { const f = l.slice(2).trim().split(/\s+/).map(t => +t.split('/')[0] - 1); (groups[g] = groups[g] || []).push(f); }
}
const KEEP = { 'body': 0, 'helper-hair': 1, 'helper-skirt': 2, 'helper-l-eye': 3, 'helper-r-eye': 3, 'helper-l-eyelashes-1': 4, 'helper-l-eyelashes-2': 4, 'helper-r-eyelashes-1': 4, 'helper-r-eyelashes-2': 4 };
const layerOf = new Int8Array(V.length).fill(-1);
const tris = { 0: [], 1: [], 2: [], 3: [], 4: [] };
for (const k in groups) {
  if (!(k in KEEP)) continue; const L = KEEP[k];
  for (const f of groups[k]) { f.forEach(i => layerOf[i] = L); if (f.length === 4) tris[L].push(f[0], f[1], f[2], f[0], f[2], f[3]); else tris[L].push(f[0], f[1], f[2]); }
}

// ---------- squelette ----------
const skel = JSON.parse(fs.readFileSync(MH + '/rigs/default.mhskel', 'utf8'));
const jointPos = (name, P = V) => { const ids = skel.joints[name]; const m = [0, 0, 0]; for (const i of ids) for (let a = 0; a < 3; a++) m[a] += P[i][a]; return m.map(v => v / ids.length); };
// os du jeu (27) : nom, parent, os MakeHuman regroupés, articulation de tête
const GB = [];
const add = (name, parent, mh, head) => { GB.push({ name, parent, mh, head }); return GB.length - 1; };
const FACE = Object.keys(skel.bones).filter(b => /^(head|jaw|eye|levator|oculi|orbicularis|oris|risorius|special|temporalis|tongue)/.test(b));
add('hips', -1, ['root', 'pelvis.L', 'pelvis.R'], 'root____head');
add('spine', 0, ['spine05', 'spine04'], 'spine05____head');
add('chest', 1, ['spine03', 'spine02', 'spine01', 'breast.L', 'breast.R'], 'spine03____head');
add('neck', 2, ['neck01', 'neck02', 'neck03'], 'neck01____head');
add('head', 3, FACE, 'head____head');
for (const s of ['L', 'R']) {
  const cl = add('clavicle.' + s, 2, ['clavicle.' + s, 'shoulder01.' + s], 'clavicle.' + s + '____head');
  const ua = add('upperarm.' + s, cl, ['upperarm01.' + s, 'upperarm02.' + s], 'upperarm01.' + s + '____head');
  const fa = add('forearm.' + s, ua, ['lowerarm01.' + s, 'lowerarm02.' + s], 'lowerarm01.' + s + '____head');
  const ha = add('hand.' + s, fa, ['wrist.' + s, 'metacarpal1.' + s, 'metacarpal2.' + s, 'metacarpal3.' + s, 'metacarpal4.' + s], 'wrist.' + s + '____head');
  add('thumb.' + s, ha, ['finger1-1.' + s, 'finger1-2.' + s, 'finger1-3.' + s], 'finger1-1.' + s + '____head');
  const f1 = add('fingers1.' + s, ha, [2, 3, 4, 5].map(k => 'finger' + k + '-1.' + s), [2, 3, 4, 5].map(k => 'finger' + k + '-1.' + s + '____head'));
  add('fingers2.' + s, f1, [2, 3, 4, 5].flatMap(k => ['finger' + k + '-2.' + s, 'finger' + k + '-3.' + s]), [2, 3, 4, 5].map(k => 'finger' + k + '-2.' + s + '____head'));
  const th = add('thigh.' + s, 0, ['upperleg01.' + s, 'upperleg02.' + s], 'upperleg01.' + s + '____head');
  const sh = add('shin.' + s, th, ['lowerleg01.' + s, 'lowerleg02.' + s], 'lowerleg01.' + s + '____head');
  const ft = add('foot.' + s, sh, ['foot.' + s], 'foot.' + s + '____head');
  add('toes.' + s, ft, Object.keys(skel.bones).filter(b => b.startsWith('toe') && b.endsWith('.' + s)), [1, 2, 3, 4, 5].map(k => 'toe' + k + '-1.' + s + '____head'));
}
const mh2g = {}; GB.forEach((b, i) => b.mh.forEach(n => mh2g[n] = i));
const headOf = (b, P) => { const hs = Array.isArray(b.head) ? b.head : [b.head]; const m = [0, 0, 0]; for (const h of hs) { const p = jointPos(h, P); for (let a = 0; a < 3; a++) m[a] += p[a] / hs.length; } return m; };
// repères supplémentaires (extrémités) utiles pour l'orientation de repos et les longueurs
const EXTRA = {};
for (const s of ['L', 'R']) {
  EXTRA['wrist.' + s] = 'wrist.' + s + '____head';
  EXTRA['fingertip.' + s] = 'finger3-3.' + s + '____tail';
  EXTRA['thumbtip.' + s] = 'finger1-3.' + s + '____tail';
  EXTRA['toetip.' + s] = 'toe3-3.' + s + '____tail';
  EXTRA['heel.' + s] = 'foot.' + s + '____tail';
}
EXTRA['headtop'] = 'head____tail'; EXTRA['eye.L'] = 'eye.L____head'; EXTRA['eye.R'] = 'eye.R____head'; EXTRA['jaw'] = 'jaw____head';

// ---------- poids ----------
const W = JSON.parse(fs.readFileSync(MH + '/rigs/default_weights.mhw', 'utf8')).weights;
const acc = Array.from({ length: V.length }, () => new Map());
for (const b in W) { const gi = mh2g[b]; if (gi === undefined) { continue; } for (const [vi, w] of W[b]) acc[vi].set(gi, (acc[vi].get(gi) || 0) + w); }

// ---------- morphes ----------
function target(file) {
  const d = new Map();
  for (const l of fs.readFileSync(MH + '/targets/macrodetails/' + file, 'utf8').split('\n')) { if (!l || l[0] === '#') continue; const p = l.trim().split(/\s+/); if (p.length < 4) continue; d.set(+p[0], [+p[1] * S, +p[2] * S, +p[3] * S]); }
  return d;
}
const zero = () => Array.from({ length: V.length }, () => [0, 0, 0]);
function avg(files, sign = 1, into = zero()) { for (const f of files) { const t = target(f); for (const [i, v] of t) for (let a = 0; a < 3; a++) into[i][a] += sign * v[a] / files.length; } return into; }
const ETH = ['african', 'asian', 'caucasian'];
const dF = avg(ETH.map(e => e + '-female-young.target'));
const dM = avg(ETH.map(e => e + '-male-young.target'));
// corpulence et musculature : différence max − min (moyenne homme/femme), demi-amplitude
const dW = zero(), dMu = zero(), dOld = zero();
avg(['universal-female-young-averagemuscle-maxweight.target', 'universal-male-young-averagemuscle-maxweight.target'], 0.5, dW);
avg(['universal-female-young-averagemuscle-minweight.target', 'universal-male-young-averagemuscle-minweight.target'], -0.5, dW);
avg(['universal-female-young-maxmuscle-averageweight.target', 'universal-male-young-maxmuscle-averageweight.target'], 0.5, dMu);
avg(['universal-female-young-minmuscle-averageweight.target', 'universal-male-young-minmuscle-averageweight.target'], -0.5, dMu);
avg(ETH.flatMap(e => [e + '-female-old.target', e + '-male-old.target']), 1, dOld);
avg(ETH.flatMap(e => [e + '-female-young.target', e + '-male-young.target']), -1, dOld);
const MORPHS = { dF, dM, dW, dMu, dOld };
// articulations : position de repos et déplacement par morphe
const morphOf = (D) => V.map((p, i) => [p[0] + D[i][0], p[1] + D[i][1], p[2] + D[i][2]]);
const bones = GB.map(b => ({ name: b.name, parent: b.parent, head: headOf(b, V), dhead: {} }));
const extras = {}; for (const k in EXTRA) extras[k] = { p: jointPos(EXTRA[k], V), d: {} };
for (const m in MORPHS) { const P = morphOf(MORPHS[m]); GB.forEach((b, i) => { const h = headOf(b, P); bones[i].dhead[m] = h.map((v, a) => v - bones[i].head[a]); }); for (const k in EXTRA) { const p = jointPos(EXTRA[k], P); extras[k].d[m] = p.map((v, a) => v - extras[k].p[a]); } }

// ---------- normales ----------
const N = V.map(() => [0, 0, 0]);
for (const L in tris) { const T = tris[L]; for (let i = 0; i < T.length; i += 3) { const a = V[T[i]], b = V[T[i + 1]], c = V[T[i + 2]]; const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const k of [T[i], T[i + 1], T[i + 2]]) for (let a2 = 0; a2 < 3; a2++) N[k][a2] += n[a2]; } }
for (const n of N) { const l = Math.hypot(n[0], n[1], n[2]) || 1; n[0] /= l; n[1] /= l; n[2] /= l; }

// ---------- informations par sommet : partie du corps, coordonnée le long du membre, zone du visage ----------
const J = (n) => jointPos(n, V);
const PART = { head: 0, torso: 1, upper: 2, fore: 3, hand: 4, thigh: 5, shin: 6, foot: 7, hair: 8, skirt: 9, eye: 10, lash: 11 };
const segT = (p, a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2]; return ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / l2; };
const info = V.map(() => [0, 0, 0]);   // partie, t, zone
const domBone = V.map((_, i) => { let best = -1, bw = 0; for (const [b, w] of acc[i]) if (w > bw) { bw = w; best = b; } return best; });
const bi = (n) => GB.findIndex(b => b.name === n);
const hipY = J('upperleg01.L____head')[1], neckY = J('neck01____head')[1];

// poids faciaux précalculés (lèvres, paupières, sourcils)
const facial = { lips: new Float32Array(V.length), lids: new Float32Array(V.length), brow: new Float32Array(V.length) };
for (const b in W) { const k = /^oris/.test(b) ? 'lips' : /^orbicularis/.test(b) ? 'lids' : /^(oculi|levator0[45])/.test(b) ? 'brow' : null; if (!k) continue; for (const [vi, w] of W[b]) facial[k][vi] += w; }
for (let i = 0; i < V.length; i++) {
  const L = layerOf[i]; if (L < 0) continue; const p = V[i];
  if (L === 1) { info[i] = [PART.hair, 0, 0]; continue; }
  if (L === 2) { info[i] = [PART.skirt, Math.max(0, Math.min(1, (hipY + 0.08 - p[1]) / 0.85)), 0]; continue; }
  if (L === 3) { // œil : sclère / iris / pupille selon l'angle avec l'axe du regard
    const s = p[0] > 0 ? 'L' : 'R', c = J('eye.' + s + '____head'), tip = J('eye.' + s + '____tail');
    const ax = [tip[0] - c[0], tip[1] - c[1], tip[2] - c[2]], la = Math.hypot(...ax); const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], ld = Math.hypot(...d) || 1;
    const cs = (ax[0] * d[0] + ax[1] * d[1] + ax[2] * d[2]) / (la * ld);
    info[i] = [PART.eye, 0, cs > 0.965 ? 3 : cs > 0.86 ? 2 : 1]; continue;
  }
  if (L === 4) { info[i] = [PART.lash, 0, 0]; continue; }
  const db = GB[domBone[i]] ? GB[domBone[i]].name : 'hips';
  const s = p[0] >= 0 ? 'L' : 'R';
  let part = PART.torso, t = 0, zone = 0;
  if (/^(head|neck)/.test(db)) {
    part = PART.head; t = Math.max(0, Math.min(1, (p[1] - neckY) / (J('head____tail')[1] - neckY)));
    const lips = facial.lips[i], lids = facial.lids[i], brow = facial.brow[i];
    if (lips > 0.35) zone = 1; else if (brow > 0.3 && lids < 0.3) zone = 2; else if (lids > 0.5) zone = 4;
  } else if (/^(upperarm|clavicle)/.test(db)) { part = db.startsWith('clav') ? PART.torso : PART.upper; t = segT(p, J('upperarm01.' + s + '____head'), J('wrist.' + s + '____head')); if (part === PART.torso) t = (p[1] - hipY) / (neckY - hipY); }
  else if (db.startsWith('forearm')) { part = PART.fore; t = segT(p, J('upperarm01.' + s + '____head'), J('wrist.' + s + '____head')); }
  else if (/^(hand|thumb|fingers)/.test(db)) { part = PART.hand; t = segT(p, J('wrist.' + s + '____head'), J('finger3-3.' + s + '____tail')); }
  else if (db.startsWith('thigh')) { part = PART.thigh; t = segT(p, J('upperleg01.' + s + '____head'), J('foot.' + s + '____head')); }
  else if (db.startsWith('shin')) { part = PART.shin; t = segT(p, J('upperleg01.' + s + '____head'), J('foot.' + s + '____head')); }
  else if (/^(foot|toes)/.test(db)) { part = PART.foot; t = (p[1] - J('foot.' + s + '____head')[1]); }
  else { part = PART.torso; t = (p[1] - hipY) / (neckY - hipY); }
  info[i] = [part, t, zone];
}

// ---------- LOD (meshoptimizer, hors ligne) ----------
(async () => {
  const { MeshoptSimplifier } = require('meshoptimizer');
  await MeshoptSimplifier.ready;
  const posF = new Float32Array(V.length * 3); V.forEach((p, i) => posF.set(p, i * 3));
  function simplify(T, ratio, err) {
    if (ratio >= 1) return Uint32Array.from(T);
    const idx = Uint32Array.from(T);
    const [res] = MeshoptSimplifier.simplify(idx, posF, 3, Math.floor(idx.length * ratio / 3) * 3, err, ['LockBorder']);
    return res;
  }
  const LODS = [
    { head: 1, body: 0.36, hair: 1, skirt: 1, eyes: true, lash: true },
    { head: 0.35, body: 0.13, hair: 0.5, skirt: 0.5, eyes: true, lash: false },
    { head: 0.08, body: 0.04, hair: 0.25, skirt: 0.25, eyes: false, lash: false },
  ];
  // la tête (visage, oreilles) garde tous ses polygones au niveau 0 ; le reste du corps est simplifié
  const isHead = (v) => { const n = GB[domBone[v]] ? GB[domBone[v]].name : ''; return (n === 'head' || n === 'neck') && V[v][1] > 0.6; };
  const headT = [], restT = [];
  for (let i = 0; i < tris[0].length; i += 3) { const t = [tris[0][i], tris[0][i + 1], tris[0][i + 2]]; (t.every(isHead) ? headT : restT).push(...t); }
  const lodIdx = LODS.map(o => {
    const parts = [simplify(headT, o.head, 0.02), simplify(restT, o.body, 0.05), simplify(tris[1], o.hair, 0.05), simplify(tris[2], o.skirt, 0.05)];
    if (o.eyes) parts.push(Uint32Array.from(tris[3])); if (o.lash) parts.push(Uint32Array.from(tris[4]));
    const n = parts.reduce((s, a) => s + a.length, 0), out = new Uint32Array(n); let off = 0; for (const a of parts) { out.set(a, off); off += a.length; } return out;
  });
  // sommets utilisés (union) et réindexation commune
  const used = new Int32Array(V.length).fill(-1); const order = [];
  for (const I of lodIdx) for (const v of I) if (used[v] < 0) { used[v] = order.length; order.push(v); }
  const nv = order.length;
  // quantification
  let ext = 0; for (const v of order) for (let a = 0; a < 3; a++) ext = Math.max(ext, Math.abs(V[v][a]));
  const pq = new Int16Array(nv * 3), nq = new Int8Array(nv * 3), sk = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), inf = new Uint8Array(nv * 4);
  const mScale = {}, mq = {};
  for (const m in MORPHS) { let mx = 1e-6; for (const v of order) for (let a = 0; a < 3; a++) mx = Math.max(mx, Math.abs(MORPHS[m][v][a])); mScale[m] = mx; mq[m] = new Int8Array(nv * 3); }
  order.forEach((v, k) => {
    for (let a = 0; a < 3; a++) { pq[k * 3 + a] = Math.round(V[v][a] / ext * 32767); nq[k * 3 + a] = Math.round(N[v][a] * 127); for (const m in MORPHS) mq[m][k * 3 + a] = Math.round(MORPHS[m][v][a] / mScale[m] * 127); }
    let ws = [...acc[v].entries()].sort((a, b) => b[1] - a[1]).slice(0, 4); if (!ws.length) ws = [[0, 1]];
    ws = ws.filter((e, j) => j === 0 || e[1] > 0.01);
    const tot = ws.reduce((s, e) => s + e[1], 0);
    const q = ws.map(e => Math.round(e[1] / tot * 255)); let sum = q.reduce((a, b) => a + b, 0); q[0] += 255 - sum;   // somme exacte : 255
    ws.forEach((e, j) => { sk[k * 4 + j] = e[0]; sw[k * 4 + j] = Math.max(0, q[j]); });
    const I = info[v]; inf[k * 4] = I[0]; inf[k * 4 + 1] = Math.round(Math.max(-0.5, Math.min(1.5, I[1])) * 100 + 50); inf[k * 4 + 2] = I[2]; inf[k * 4 + 3] = layerOf[v];
  });
  const lods = lodIdx.map(I => { const o = new Uint16Array(I.length); for (let i = 0; i < I.length; i++) o[i] = used[I[i]]; return o; });
  const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
  const r6 = (a) => a.map(v => Math.round(v * 1e5) / 1e5);
  const data = {
    license: 'Corps humain MakeHuman (base mesh hm08, squelette, poids, cibles macro) — CC0 1.0, Data Collection AB / Joel Palmius / Jonas Hauquier / Manuel Bastioni. Converti pour Asphalte (os regroupés, LOD, quantification).',
    nv, ext, mScale,
    pos: b64(pq), nrm: b64(nq), skin: b64(sk), wgt: b64(sw), info: b64(inf),
    morph: Object.fromEntries(Object.keys(MORPHS).map(m => [m, b64(mq[m])])),
    lods: lods.map(b64), lodTris: lods.map(l => l.length / 3),
    bones: bones.map(b => ({ name: b.name, parent: b.parent, head: r6(b.head), dhead: Object.fromEntries(Object.entries(b.dhead).map(([k, v]) => [k, r6(v)])) })),
    extras: Object.fromEntries(Object.entries(extras).map(([k, v]) => [k, { p: r6(v.p), d: Object.fromEntries(Object.entries(v.d).map(([m, d]) => [m, r6(d)])) }])),
  };
  const js = '/* Données du corps humain : MakeHuman (CC0 1.0) — voir vendor/makehuman/LICENSE-CC0.md */\nconst HUMAN_DATA = ' + JSON.stringify(data) + ';\n';
  fs.writeFileSync(path.join(__dirname, '../../vendor/human_data.js'), js);
  console.log('sommets', nv, 'triangles LOD', data.lodTris, 'taille', (js.length / 1024).toFixed(0), 'Ko', 'os', bones.length);
  const zc = {}; for (let k = 0; k < nv; k++) { const key = inf[k * 4] + ':' + inf[k * 4 + 2]; zc[key] = (zc[key] || 0) + 1; } console.log('parties:zones', JSON.stringify(zc));
})();
