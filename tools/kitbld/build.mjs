// v43 : vrais modules de façade Poly Haven (CC0) → pièces prêtes à poser (mur + menuiseries réunis, bandeaux, escalier de secours, gouttières)
// Repère de sortie : la pièce va de x = 0 à x = w (vers la droite vue de face), de y = 0 vers le haut, face avant vers +z (le mur est en z = 0).
import { NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier } from 'meshoptimizer';
import fs from 'fs';
await MeshoptSimplifier.ready;
const io = new NodeIO();

const KITS = {
  apt: { file: 'modular_urban_apartments_facade', mods: {
    plain: { main: 'wall_standard_standard_01', tris: 12 },
    w_large: { main: 'window_centered_large_01', tris: 700 }, w_large2: { main: 'window_centered_large_02', tris: 700 },
    w_double: { main: 'window_centered_double_01', tris: 800 }, w_double2: { main: 'window_centered_double_02', tris: 800 },
    w_small: { main: 'window_centered_small_01', tris: 600 }, w_offset: { main: 'window_offset_small_01', tris: 600 },
    d_main: { main: 'door_centered_large_01', tris: 900 }, d_shop1: { main: 'door_window_small_03', tris: 900 }, d_shop2: { main: 'door_window_small_04', tris: 900 },
    d_shop3: { main: 'door_window_small_07', tris: 900 }, d_shop4: { main: 'door_window_small_08', tris: 900 },
    base: { main: 'base_standard_01', strip: true, tris: 40 }, dado: { main: 'dado_standard_standard_01', strip: true, tris: 30 },
    cornice: { main: 'cornice_standard_standard_01', strip: true, tris: 30 }, crown: { main: 'crown_standard_standard_01', strip: true, tris: 220 },
  } },
  fac: { file: 'modular_factory_facade', mods: {
    plain: { main: 'wall_standard_standard_01', tris: 12 },
    w_tall1: { main: 'window_tall_large_01', tris: 800 }, w_tall3: { main: 'window_tall_large_03', tris: 800 }, w_tall5: { main: 'window_tall_large_05', tris: 800 },
    w_large: { main: 'window_centered_large_01', tris: 700 }, w_double: { main: 'window_centered_double_01', tris: 700 }, w_medium: { main: 'window_centered_medium_01', tris: 600 },
    d_garage: { main: 'door_garage_door_01', tris: 1100 }, d_recess: { main: 'door_recessed_large_01', tris: 900 }, d_shop1: { main: 'door_window_small_01', tris: 900 }, d_main: { main: 'door_centered_large_01', tris: 800 },
    base: { main: 'base_standard_standard_01', strip: true, tris: 40 }, dado: { main: 'dado_standard_standard_01', strip: true, tris: 30 },
    cornice: { main: 'cornice01_standard_standard_01', strip: true, tris: 60 }, crown: { main: 'crown_standard_standard_01', strip: true, tris: 60 },
  } },
};
const layers = [];   // { file, mat }
const layerOf = (file, mat) => { const k = file + '|' + mat; let i = layers.findIndex(l => l.key === k); if (i < 0) { i = layers.length; layers.push({ key: k, file, mat }); } return i; };

/* rassemble les sommets des nœuds (repère monde), par couche de matériau ; verre à part */
function gather(file, nodes, xf) {
  const per = new Map(), glass = { P: [], N: [], I: [] };
  for (const nd of nodes) {
    const walk = (n) => {
      const W = n.getWorldMatrix(), mesh = n.getMesh();
      if (mesh) for (const p of mesh.listPrimitives()) {
        const mat = p.getMaterial(), mname = mat.getName(), isGlass = mat.getAlphaMode() === 'BLEND' || /glass/.test(mname);
        const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), T = p.getAttribute('TEXCOORD_0'), I = p.getIndices();
        const tex = mat.getBaseColorTexture(); const lay = isGlass ? -1 : layerOf(file, tex ? tex.getURI() : mname);
        let G = isGlass ? glass : per.get(lay); if (!G) { G = { P: [], N: [], U: [], I: [] }; per.set(lay, G); }
        const base = G.P.length / 3, v = [0, 0, 0], nn = [0, 0, 0], t = [0, 0];
        for (let i = 0; i < P.getCount(); i++) {
          P.getElement(i, v); let x = W[0] * v[0] + W[4] * v[1] + W[8] * v[2] + W[12], y = W[1] * v[0] + W[5] * v[1] + W[9] * v[2] + W[13], z = W[2] * v[0] + W[6] * v[1] + W[10] * v[2] + W[14];
          N.getElement(i, nn); let a = W[0] * nn[0] + W[4] * nn[1] + W[8] * nn[2], b = W[1] * nn[0] + W[5] * nn[1] + W[9] * nn[2], c = W[2] * nn[0] + W[6] * nn[1] + W[10] * nn[2];
          [x, y, z, a, b, c] = xf(x, y, z, a, b, c); const l = Math.hypot(a, b, c) || 1;
          G.P.push(x, y, z); G.N.push(a / l, b / l, c / l);
          if (!isGlass) { if (T) T.getElement(i, t); else t[0] = t[1] = 0; G.U.push(t[0], t[1]); }
        }
        const cnt = I ? I.getCount() : P.getCount();
        for (let i = 0; i < cnt; i++) G.I.push(base + (I ? I.getScalar(i) : i));
      }
      for (const c of n.listChildren()) walk(c);
    };
    walk(nd);
  }
  return { per, glass };
}
/* soudure + simplification (garde les bords et les coutures de texture) */
function simplify(G, target, err, loose) {
  const n = G.P.length / 3, key = new Map(), remap = new Uint32Array(n), P = [], N = [], U = [];
  for (let i = 0; i < n; i++) {
    const k = [G.P[i * 3], G.P[i * 3 + 1], G.P[i * 3 + 2]].map(v => Math.round(v * 2000)).join(',') + '|' + (G.U && loose !== 2 ? [G.U[i * 2], G.U[i * 2 + 1]].map(v => Math.round(v * 4000)).join(',') : '') + '|' + (loose ? '' : [G.N[i * 3], G.N[i * 3 + 1], G.N[i * 3 + 2]].map(v => Math.round(v * 20)).join(','));
    let j = key.get(k); if (j === undefined) { j = P.length / 3; key.set(k, j); P.push(G.P[i * 3], G.P[i * 3 + 1], G.P[i * 3 + 2]); N.push(G.N[i * 3], G.N[i * 3 + 1], G.N[i * 3 + 2]); if (G.U) U.push(G.U[i * 2], G.U[i * 2 + 1]); }
    remap[i] = j;
  }
  let I = new Uint32Array(G.I.map(i => remap[i]));
  const tc = Math.max(3, Math.floor(target) * 3);
  if (I.length > tc) { const [out] = MeshoptSimplifier.simplify(I, new Float32Array(P), 3, tc, err, loose === 2 ? ['LockBorder'] : []); if (out.length >= 3) I = out; }   // loin : bords verrouillés (les jours entre petits bois restent ouverts)
  // compactage
  const used = new Map(), P2 = [], N2 = [], U2 = [], I2 = [];
  for (const i of I) { let j = used.get(i); if (j === undefined) { j = P2.length / 3; used.set(i, j); P2.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); N2.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); if (G.U) U2.push(U[i * 2], U[i * 2 + 1]); } I2.push(j); }
  return { P: P2, N: N2, U: G.U ? U2 : null, I: I2 };
}
const out = { mods: {}, layers: null };
/* mur plan percé d'une baie : ajustement linéaire des coordonnées de texture sur la face avant, ouverture repérée par les
   cases non couvertes (pas de 5 cm), tableaux (embrasures) si le mur d'origine en a */
function procWall(res, w, holeIn) {
  let best = null; for (const [lay, G] of res.per) if (!best || G.I.length > best.G.I.length) best = { lay, G };
  const { lay, G } = best, H = 3;
  // moindres carrés u, v = a x + b y + c sur les sommets de la face avant
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], bu = [0, 0, 0], bv = [0, 0, 0];
  let zd = 0;
  for (let i = 0; i < G.P.length / 3; i++) {
    const x = G.P[i * 3], y = G.P[i * 3 + 1], z = G.P[i * 3 + 2]; zd = Math.min(zd, z);
    if (Math.abs(z) > 0.01 || G.N[i * 3 + 2] < 0.9) continue;
    const r = [x, y, 1]; for (let a = 0; a < 3; a++) { for (let b = 0; b < 3; b++) A[a][b] += r[a] * r[b]; bu[a] += r[a] * G.U[i * 2]; bv[a] += r[a] * G.U[i * 2 + 1]; }
  }
  const solve = (M, v) => { const m = M.map((r, i) => [...r, v[i]]); for (let c = 0; c < 3; c++) { let p = c; for (let r = c + 1; r < 3; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r; [m[c], m[p]] = [m[p], m[c]]; for (let r = 0; r < 3; r++) if (r !== c) { const f = m[r][c] / m[c][c]; for (let k = c; k < 4; k++) m[r][k] -= f * m[c][k]; } } return m.map((r, i) => r[3] / r[i]); };
  const cu = solve(A, bu), cv = solve(A, bv);
  // couverture de la face avant
  const S = 0.05, nx = Math.round(w / S), ny = Math.round(H / S), cov = new Uint8Array(nx * ny);
  for (let t = 0; t < G.I.length; t += 3) {
    const ia = G.I[t], ib = G.I[t + 1], ic = G.I[t + 2];
    if (Math.abs(G.P[ia * 3 + 2]) > 0.01 || Math.abs(G.P[ib * 3 + 2]) > 0.01 || Math.abs(G.P[ic * 3 + 2]) > 0.01) continue;
    const ax = G.P[ia * 3], ay = G.P[ia * 3 + 1], bx = G.P[ib * 3], by = G.P[ib * 3 + 1], cx = G.P[ic * 3], cy = G.P[ic * 3 + 1];
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) / S)), x1 = Math.min(nx - 1, Math.ceil(Math.max(ax, bx, cx) / S)), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) / S)), y1 = Math.min(ny - 1, Math.ceil(Math.max(ay, by, cy) / S));
    const ar = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(ar) < 1e-9) continue;
    for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) {
      const px = (gx + 0.5) * S, py = (gy + 0.5) * S;
      const w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / ar, w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / ar, w2 = 1 - w0 - w1;
      if (w0 >= -0.02 && w1 >= -0.02 && w2 >= -0.02) cov[gy * nx + gx] = 1;
    }
  }
  let hx0 = 1e9, hx1 = -1e9, hy0 = 1e9, hy1 = -1e9;
  if (holeIn) [hx0, hy0, hx1, hy1] = holeIn;
  const P = [], N = [], U = [], I = [];
  const uvOf = (x, y) => [cu[0] * x + cu[1] * y + cu[2], cv[0] * x + cv[1] * y + cv[2]];
  const quad = (p, n, uv) => { const b = P.length / 3; for (let k = 0; k < 4; k++) { P.push(...p[k]); N.push(...n); U.push(...uv[k]); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const rect = (x0, y0, x1, y1) => { if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3) return; quad([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], [0, 0, 1], [uvOf(x0, y0), uvOf(x1, y0), uvOf(x1, y1), uvOf(x0, y1)]); };
  if (hx1 < 0) { rect(0, 0, w, H); return { lay, P, N, U, I }; }
  hy0 = hy0 < 0.06 ? 0 : hy0;
  rect(0, 0, w, hy0); rect(0, hy1, w, H); rect(0, hy0, hx0, hy1); rect(hx1, hy0, w, hy1);
  if (zd < -0.03) {   // embrasures
    const su = Math.hypot(cu[0], cv[0]), z = zd;
    const uvz = (a, b) => [a * su, b * su];
    quad([[hx0, hy0, 0], [hx0, hy0, z], [hx0, hy1, z], [hx0, hy1, 0]], [1, 0, 0], [uvz(0, hy0), uvz(-z, hy0), uvz(-z, hy1), uvz(0, hy1)]);
    quad([[hx1, hy0, z], [hx1, hy0, 0], [hx1, hy1, 0], [hx1, hy1, z]], [-1, 0, 0], [uvz(-z, hy0), uvz(0, hy0), uvz(0, hy1), uvz(-z, hy1)]);
    if (hy0 > 0) quad([[hx0, hy0, z], [hx1, hy0, z], [hx1, hy0, 0], [hx0, hy0, 0]], [0, 1, 0], [uvz(hx0, -z), uvz(hx1, -z), uvz(hx1, 0), uvz(hx0, 0)]);
    quad([[hx0, hy1, 0], [hx1, hy1, 0], [hx1, hy1, z], [hx0, hy1, z]], [0, -1, 0], [uvz(hx0, 0), uvz(hx1, 0), uvz(hx1, -z), uvz(hx0, -z)]);
  }
  return { lay, P, N, U, I, hole: [hx0, hy0, hx1, hy1, zd] };
}
function emit(name, res, meta, target, err = 0.008, extra = null) {
  let tot = 0; for (const G of res.per.values()) tot += G.I.length / 3;
  // deux niveaux de détail : complet (de près) et allégé (au-delà d'une cinquantaine de mètres)
  const lod = (k, e, loose) => { const parts = []; for (const [lay, G] of res.per) { const s = simplify(G, Math.max(4, k * target * (G.I.length / 3) / Math.max(1, tot)), e, loose); parts.push({ lay, ...s }); } return parts; };
  const parts = lod(1, err), parts1 = lod(0.1, Math.max(err * 6, 0.05), 2);
  if (extra) { parts.push(extra); parts1.push(extra); }   // loin : soudure sur la position seule (coutures de texture sacrifiées, invisibles à cette distance)
  let glass = null; if (res.glass.I.length) glass = simplify(res.glass, 60, 0.002);
  const r3 = (a) => a.map(v => Math.round(v * 1000) / 1000), r4 = (a) => a.map(v => Math.round(v * 10000) / 10000);
  const pk = (L) => L.map(p => ({ lay: p.lay, P: r3(p.P), N: r3(p.N), U: r4(p.U), I: p.I }));
  out.mods[name] = { ...meta, parts: pk(parts), lo: pk(parts1), glass: glass ? { P: r3(glass.P), N: r3(glass.N), I: glass.I } : null };
  const tr = (L) => L.reduce((s, p) => s + p.I.length / 3, 0); console.log(name, 'tris', tr(parts), 'loin', tr(parts1), glass ? 'verre ' + glass.I.length / 3 : '', JSON.stringify(meta));
}

for (const [kk, K] of Object.entries(KITS)) {
  const doc = await io.read(`cache/${K.file}/${K.file}.gltf`);
  const nodes = doc.getRoot().listScenes()[0].listChildren(), byName = new Map(nodes.map(n => [n.getName(), n]));
  for (const [mk, M] of Object.entries(K.mods)) {
    const main = byName.get(M.main); if (!main) { console.log('ABSENT', kk, M.main); continue; }
    const T = main.getTranslation();
    let group = [main];
    if (!M.strip) group = [main, byName.get('wall_' + M.main)].filter(Boolean);   // les variantes empilées au même endroit sont exclues
    // largeur : celle du mur associé (pas des menuiseries)
    let wmin = 1e9, wmax = -1e9, ymax = -1e9, zmin = 1e9, zmax = -1e9;
    const res0 = gather(K.file, group, (x, y, z, a, b, c) => [x, y, z, a, b, c]);
    for (const G of [...res0.per.values()]) for (let i = 0; i < G.P.length; i += 3) { wmin = Math.min(wmin, G.P[i]); wmax = Math.max(wmax, G.P[i]); ymax = Math.max(ymax, G.P[i + 1]); zmin = Math.min(zmin, G.P[i + 2]); zmax = Math.max(zmax, G.P[i + 2]); }
    const x0 = T[0] - Math.round(wmax - wmin), w = Math.round((T[0] - x0) * 100) / 100;
    const xf = (x, y, z, a, b, c) => [x - x0, y - T[1], z - T[2], a, b, c];
    const meta = { w, h: Math.round((ymax - T[1]) * 100) / 100, zmin: +(zmin - T[2]).toFixed(2), zmax: +(zmax - T[2]).toFixed(2) };
    const wallN = byName.get('wall_' + M.main) || (M.main.startsWith('wall_') ? main : null);
    if (M.strip || !wallN) { emit(kk + ':' + mk, gather(K.file, group, xf), meta, M.tris); continue; }
    // mur percé refait en quelques triangles (même texture, mêmes coordonnées), menuiseries réelles simplifiées à part
    const fr = wallN === main ? { per: new Map(), glass: { P: [], N: [], I: [] } } : gather(K.file, [main], xf);
    // ouverture = emprise des menuiseries (côté façade), un peu réduite : le cadre recouvre le bord du mur
    let fb = null; for (const G of fr.per.values()) for (let i = 0; i < G.P.length; i += 3) { if (G.P[i + 2] < -0.12) continue; const x = G.P[i], y = G.P[i + 1]; fb = fb ? [Math.min(fb[0], x), Math.min(fb[1], y), Math.max(fb[2], x), Math.max(fb[3], y)] : [x, y, x, y]; }
    const wallP = procWall(gather(K.file, [wallN], xf), w, fb ? [Math.max(0.02, fb[0] + 0.06), Math.max(0, fb[1] + 0.06), Math.min(w - 0.02, fb[2] - 0.06), Math.min(2.98, fb[3] - 0.06)] : null);
    if (wallP.hole) console.log('  ouverture', mk, wallP.hole.map(v => v.toFixed(2)).join(' '));
    emit(kk + ':' + mk, fr, meta, M.tris, 0.008, wallP);
  }
}
/* escalier de secours : une travée par étage (plateforme + garde-corps + escalier), échelle en bas ; mur du côté z mini */
{
  const f = 'modular_fire_escape', doc = await io.read(`cache/${f}/${f}.gltf`);
  const nodes = doc.getRoot().listScenes()[0].listChildren(), by = (s) => nodes.filter(n => n.getName() === 'modular_fire_escape_' + s);
  const one = (name, list, tris, dy) => { const res = gather(f, list, (x, y, z, a, b, c) => [x + 2.4, y + dy, z + 0.77, a, b, c]); emit('fe:' + name, res, { w: 4.8 }, tris, 0.004); };
  one('platform', by('platform_middle'), 500, -3.35);           // dalle à y = 0..0,77
  one('railing', by('railing_middle'), 450, -3.35);
  one('stairs', by('stairs'), 700, 0.9);                         // de y = 0 à y = 4
  one('ladder', by('ladder_bottom'), 160, 2.14);
}
/* gouttières : descente (1 m), dauphin, coude, chéneau (1,5 m) ; tournées pour que la face avant soit vers +z, mur en z = 0 */
{
  const f = 'modular_metal_gutter', doc = await io.read(`cache/${f}/${f}.gltf`);
  const nodes = doc.getRoot().listScenes()[0].listChildren(), by = (s) => nodes.filter(n => n.getName() === s);
  const one = (name, node, tris) => { const t = node[0].getTranslation(); const res = gather(f, node, (x, y, z, a, b, c) => [-(x - t[0]), y - t[1], -z, -a, b, -c]); emit('gt:' + name, res, {}, tris, 0.003); };
  one('pipe', by('modular_metal_gutter_section'), 60);
  one('outlet', by('modular_metal_gutter_outlet'), 120);
  one('bend', by('modular_metal_gutter_bend'), 120);
  one('gutter', by('modular_metal_gutter'), 120);
  one('bracket', by('modular_metal_gutter_bracing'), 40);
}
/* rideau métallique de boutique (1,08 m de large, 2,4 m de haut) */
{
  const f = 'rollershutter_door', doc = await io.read(`cache/${f}/${f}.gltf`);
  const nodes = doc.getRoot().listScenes()[0].listChildren();
  for (const [nm, k] of [['rollershutter_door', 'shutter'], ['rollershutter_door_graffiti', 'shutterG']]) { const n = nodes.filter(x => x.getName() === nm), t = n[0].getTranslation(); emit('rs:' + k, gather(f, n, (x, y, z, a, b, c) => [x - t[0] + 0.54, y, z, a, b, c]), { w: 1.08 }, 140, 0.003); }
}
out.layers = layers.map(l => ({ file: l.file, mat: l.mat }));
fs.writeFileSync('cache/kit.json', JSON.stringify(out));
console.log('couches', out.layers.length, out.layers.map(l => l.mat.replace(/^textures\//, '')).join(' '));
