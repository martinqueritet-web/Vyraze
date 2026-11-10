// Convertit les modèles CC0 (KayKit Furniture Bits, KayKit Restaurant Bits, Kenney Food Kit)
// en un format compact embarqué dans le jeu : une géométrie par modèle, couleurs par sommet
// (texture-palette KayKit échantillonnée aux UV, couleurs de matériau Kenney), positions quantifiées.
// Usage : node tools/props/build_props.mjs   →   vendor/props_data.js
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression, KHRMaterialsUnlit } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { PNG } from 'pngjs';
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const V = (p) => path.join(ROOT, 'vendor/props', p);
const io = new NodeIO().registerExtensions([KHRDracoMeshCompression, KHRMaterialsUnlit]).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });

// modèles retenus (nom dans le jeu → fichier)
const KF = 'armchair armchair_pillows bed_double_A bed_double_B bed_single_A book_set book_single cabinet_medium cabinet_medium_decorated cabinet_small cabinet_small_decorated cactus_medium_A cactus_medium_B cactus_small_A cactus_small_B chair_A chair_A_wood chair_B chair_B_wood chair_C chair_stool chair_stool_wood couch couch_pillows lamp_standing lamp_table pictureframe_large_A pictureframe_large_B pictureframe_medium pictureframe_small_A pictureframe_standing_A pictureframe_standing_B pillow_A pillow_B rug_oval_A rug_oval_B rug_rectangle_A rug_rectangle_B rug_rectangle_stripes_A shelf_A_big shelf_A_small shelf_B_large shelf_B_large_decorated shelf_B_small shelf_B_small_decorated table_low table_medium table_medium_long table_small'.split(' ');
const KR = 'bowl chair_A chair_B chair_stool crate crate_buns crate_carrots crate_cheese crate_ham crate_lettuce crate_onions crate_potatoes crate_steak crate_tomatoes cuttingboard dishrack_plates extractorhood food_burger food_dinner food_stew fridge_A fridge_A_decorated fridge_B jar_A_large jar_A_medium jar_A_small jar_B_large jar_B_medium jar_C_large jar_C_medium jar_D_large jar_D_medium ketchup kitchencabinet kitchencabinet_half kitchencounter_sink_backsplash kitchencounter_straight_A_backsplash kitchencounter_straight_A_decorated kitchencounter_straight_B_backsplash kitchencounter_straight_decorated kitchentable_A kitchentable_B menu mustard oven pan_A pot_A pot_B_stew papertowel plate plate_small shelf_papertowel_decorated stove_multi stove_multi_countertop stove_single_countertop table_round_A table_round_A_small table_round_A_small_decorated table_round_B towelrail'.split(' ');
const KN = fs.readdirSync(V('kenney-food')).filter(f => f.endsWith('.gltf') && !['cake-birthday', 'waffle', 'sub', 'pizza'].includes(f.replace('.gltf', ''))).map(f => f.replace('.gltf', ''));
const LIST = [...KF.map(n => ['kf_' + n, V('kaykit-furniture/' + n + '.gltf')]), ...KR.map(n => ['kr_' + n, V('kaykit-restaurant/' + n + '.gltf')]), ...KN.map(n => ['kn_' + n, V('kenney-food/' + n + '.gltf')])];

const lin2srgb = (c) => c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
const texCache = new Map();
function decodePNG(img) { const key = img.getURI() || img.getName(); if (texCache.has(key)) return texCache.get(key); const png = PNG.sync.read(Buffer.from(img.getImage())); texCache.set(key, png); return png; }
const b64 = (ta) => Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength).toString('base64');

const OUT = {}; let total = 0;
for (const [name, file] of LIST) {
  if (!fs.existsSync(file)) { console.warn('absent', file); continue; }
  const doc = await io.read(file);
  const P = [], N = [], C = [], I = [];
  const scene = doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0];
  scene.traverse((node) => {
    const mesh = node.getMesh(); if (!mesh) return;
    const M = node.getWorldMatrix();
    const nm = [M[0], M[1], M[2], M[4], M[5], M[6], M[8], M[9], M[10]];
    for (const prim of mesh.listPrimitives()) {
      if (prim.getMode() !== 4) continue;
      const pos = prim.getAttribute('POSITION'), nor = prim.getAttribute('NORMAL'), uv = prim.getAttribute('TEXCOORD_0'), col = prim.getAttribute('COLOR_0');
      const mat = prim.getMaterial(), f = mat ? mat.getBaseColorFactor() : [1, 1, 1, 1], tex = mat && mat.getBaseColorTexture(), png = tex ? decodePNG(tex) : null;
      const base = P.length / 3, n = pos.getCount(), a = [0, 0, 0], b = [0, 0, 0], t = [0, 0];
      for (let i = 0; i < n; i++) {
        pos.getElement(i, a); P.push(M[0] * a[0] + M[4] * a[1] + M[8] * a[2] + M[12], M[1] * a[0] + M[5] * a[1] + M[9] * a[2] + M[13], M[2] * a[0] + M[6] * a[1] + M[10] * a[2] + M[14]);
        if (nor) { nor.getElement(i, b); const x = nm[0] * b[0] + nm[3] * b[1] + nm[6] * b[2], y = nm[1] * b[0] + nm[4] * b[1] + nm[7] * b[2], z = nm[2] * b[0] + nm[5] * b[1] + nm[8] * b[2], l = Math.hypot(x, y, z) || 1; N.push(x / l, y / l, z / l); } else N.push(0, 1, 0);
        let r = lin2srgb(f[0]), g = lin2srgb(f[1]), bb = lin2srgb(f[2]);
        if (png && uv) { uv.getElement(i, t); const u = ((t[0] % 1) + 1) % 1, v = ((t[1] % 1) + 1) % 1, px = Math.min(png.width - 1, Math.floor(u * png.width)), py = Math.min(png.height - 1, Math.floor(v * png.height)), o = (py * png.width + px) * 4; r *= png.data[o] / 255; g *= png.data[o + 1] / 255; bb *= png.data[o + 2] / 255; }
        if (col) { col.getElement(i, b); r *= lin2srgb(b[0]); g *= lin2srgb(b[1]); bb *= lin2srgb(b[2]); }
        C.push(Math.round(r * 255), Math.round(g * 255), Math.round(bb * 255));
      }
      const idx = prim.getIndices();
      if (idx) for (let i = 0; i < idx.getCount(); i++) I.push(base + idx.getScalar(i)); else for (let i = 0; i < n; i++) I.push(base + i);
    }
  });
  if (!P.length) { console.warn('vide', name); continue; }
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i + k]); mx[k] = Math.max(mx[k], P[i + k]); }
  let q = new Int16Array(P.length); for (let i = 0; i < P.length; i++) { const k = i % 3, s = mx[k] - mn[k] || 1; q[i] = Math.round(((P[i] - mn[k]) / s) * 65534 - 32767); }
  // soudure des sommets identiques (position quantifiée + couleur) : le jeu rend ces objets en facettes (flatShading)
  { const map = new Map(), Q = [], CC = [], remap = new Int32Array(P.length / 3);
    for (let v = 0; v < P.length / 3; v++) { const key = q[v * 3] + ',' + q[v * 3 + 1] + ',' + q[v * 3 + 2] + ',' + C[v * 3] + ',' + C[v * 3 + 1] + ',' + C[v * 3 + 2]; let k = map.get(key); if (k === undefined) { k = Q.length / 3; map.set(key, k); Q.push(q[v * 3], q[v * 3 + 1], q[v * 3 + 2]); CC.push(C[v * 3], C[v * 3 + 1], C[v * 3 + 2]); } remap[v] = k; }
    const I2 = []; for (let t = 0; t < I.length; t += 3) { const a2 = remap[I[t]], b2 = remap[I[t + 1]], c2 = remap[I[t + 2]]; if (a2 !== b2 && b2 !== c2 && a2 !== c2) I2.push(a2, b2, c2); }
    q = Int16Array.from(Q); C.length = 0; C.push(...CC); I.length = 0; I.push(...I2); P.length = Q.length; }
  const nq = null;
  const cq = new Uint8Array(C);
  const iq = (P.length / 3) > 65535 ? new Uint32Array(I) : new Uint16Array(I);
  OUT[name] = { mn: mn.map(v => +v.toFixed(5)), mx: mx.map(v => +v.toFixed(5)), p: b64(q), c: b64(cq), i: b64(iq), w: iq instanceof Uint32Array ? 4 : 2 };   // normales recalculées au chargement
  total += I.length / 3;
}
const js = '/* Modèles 3D CC0 (domaine public) : KayKit Furniture Bits & Restaurant Bits (Kay Lousberg, kaylousberg.com),\n   Kenney Food Kit (kenney.nl). Convertis par tools/props/build_props.mjs : géométrie + couleurs par sommet. */\nconst PROP_DATA = ' + JSON.stringify(OUT) + ';\n';
fs.writeFileSync(path.join(ROOT, 'vendor/props_data.js'), js);
console.log(Object.keys(OUT).length, 'modèles,', Math.round(total), 'triangles,', Math.round(js.length / 1024), 'Ko');
