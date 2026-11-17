/* =====================================================================
   Module 02 : textures, matériaux, géométrie, ciel
   ===================================================================== */
const U = { night: { value: 0 }, wet: { value: 0 }, time: { value: 0 }, kitR: { value: 0 } };   // v43 : kitR = rayon des façades réelles (0 : désactivées)
/* toutes les couleurs hexadécimales du projet sont exprimées en sRGB : conversion en linéaire
   (sortie sRGB du renderer), sinon les teintes apparaissent délavées */
(function () { const f = THREE.Color.prototype.setHex; THREE.Color.prototype.setHex = function (h) { f.call(this, h); return this.convertSRGBToLinear(); }; })();

function makeCanvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
function canvasTex(w, h, draw, srgb = true) {
  const c = makeCanvas(w, h); const g = c.getContext('2d'); draw(g, w, h, c);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.encoding = THREE.sRGBEncoding;
  // filtrage anisotrope selon l'appareil (coûteux en bande passante sur les GPU mobiles modestes)
  t.anisotropy = (typeof DeviceProfile !== 'undefined' && !HEADLESS) ? [2, 4, 8, 8][DeviceProfile.probe().score] : 8;
  return t;
}
function noiseFill(g, w, h, base, amp, seed, grain = 1) {
  const img = g.createImageData(w, h), d = img.data, R = rng(seed);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = (vnoise(x / 32, y / 32, seed) * 0.5 + vnoise(x / 8, y / 8, seed + 3) * 0.3) * amp + (R() - 0.5) * amp * grain;
    const k = (y * w + x) * 4;
    d[k] = clamp(base[0] + n, 0, 255); d[k + 1] = clamp(base[1] + n, 0, 255); d[k + 2] = clamp(base[2] + n, 0, 255); d[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}

const Tex = {};
function initTextures() {
  // enrobé : granulats fins, quelques reprises discrètes ; les grandes variations sont faites dans le shader
  // en coordonnées monde (aucune tache ne se répète d'une dalle de 9 m à l'autre)
  Tex.asphalt = canvasTex(512, 512, (g, w, h) => {
    noiseFill(g, w, h, [88, 88, 89], 10, 7, 1.1);
    const R = rng(11);
    for (let i = 0; i < 5200; i++) { const l = 120 + R() * 90 | 0; g.fillStyle = `rgba(${l},${l},${l - 4},${0.10 + R() * 0.2})`; g.fillRect(R() * w, R() * h, 1 + R(), 1 + R()); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(28,28,30,${0.12 + R() * 0.2})`; g.fillRect(R() * w, R() * h, 1, 1); }
    // fissures fines et courtes, peu contrastées
    g.strokeStyle = 'rgba(38,38,40,0.35)'; g.lineWidth = 0.8;
    for (let i = 0; i < 4; i++) { g.beginPath(); let x = R() * w, y = R() * h, a = R() * 6.28; g.moveTo(x, y); for (let k = 0; k < 6; k++) { a += (R() - 0.5) * 1.2; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); } g.stroke(); }
  });
  Tex.sidewalk = canvasTex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, [138, 136, 131], 12, 21, 1);
    const R = rng(22);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const t = (R() - 0.5) * 18 | 0; g.fillStyle = t > 0 ? `rgba(255,255,250,${t / 160})` : `rgba(40,40,38,${-t / 120})`; g.fillRect(i * 64, j * 64, 64, 64); }
    g.strokeStyle = 'rgba(80,80,78,0.6)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); }
  });
  Tex.grass = canvasTex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, [150, 150, 150], 50, 31, 1.2);
  });
  Tex.lawn = canvasTex(256, 256, (g, w, h) => {
    // v61 : pelouse de photo : vert olive peu saturé, brins clairs et foncés, quelques brins jaunis, plaques plus sèches
    noiseFill(g, w, h, [72, 92, 50], 30, 33, 1.3);
    const R = rng(34);
    for (let i = 0; i < 14; i++) { const x = R() * w, y = R() * h, r = 18 + R() * 40, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, R() < 0.5 ? 'rgba(120,118,66,0.20)' : 'rgba(40,62,30,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let i = 0; i < 2600; i++) { const y = R(); g.fillStyle = y < 0.12 ? `rgba(${140 + R() * 40 | 0},${132 + R() * 30 | 0},${70 + R() * 20 | 0},0.5)` : `rgba(${48 + R() * 50 | 0},${72 + R() * 52 | 0},${30 + R() * 26 | 0},0.6)`; g.fillRect(R() * w, R() * h, 1, 2 + R() * 4); }
  });
  Tex.dirt = canvasTex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, [122, 98, 70], 30, 41, 1.5);
    const R = rng(42); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${90 + R() * 70 | 0},${80 + R() * 50 | 0},${60 + R() * 40 | 0},0.7)`; g.fillRect(R() * w, R() * h, 2, 2); }
  });
  Tex.country = canvasTex(256, 512, (g, w, h) => {
    noiseFill(g, w, h, [84, 84, 86], 14, 51, 0.9);
    g.fillStyle = 'rgba(235,235,230,0.92)';
    g.fillRect(10, 0, 7, h); g.fillRect(w - 17, 0, 7, h);
    g.fillRect(w / 2 - 3, 0, 6, h * 0.45);
  });
  // autoroute : 2 × 2 voies, terre-plein central bétonné, lignes continues de rive, pointillés entre voies
  Tex.highway = canvasTex(512, 512, (g, w, h) => {
    noiseFill(g, w, h, [78, 78, 80], 14, 52, 0.9);
    const px = (m) => w / 2 + m * w / 22;
    g.fillStyle = '#9a9a96'; g.fillRect(px(-0.85), 0, px(0.85) - px(-0.85), h);
    g.fillStyle = 'rgba(240,240,236,0.95)';
    for (const sg of [-1, 1]) {
      const a = (m) => sg > 0 ? px(m) : px(-m) - 4;
      g.fillRect(a(1.05), 0, 4, h); g.fillRect(a(8.25), 0, 5, h);
      g.fillRect(a(4.45), 0, 3, h * 0.375);
    }
  });
  Tex.dash = canvasTex(32, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h * 0.42); });
  Tex.zebra = canvasTex(256, 32, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; for (let i = 0; i < 8; i++) g.fillRect(i * 32 + 4, 0, 20, h); });
  Tex.pool = canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,226,170,0.9)'); gr.addColorStop(0.3, 'rgba(255,205,140,0.42)'); gr.addColorStop(0.65, 'rgba(255,190,120,0.12)'); gr.addColorStop(1, 'rgba(255,180,110,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  Tex.waterN = canvasTex(256, 256, (g, w, h) => {
    const img = g.createImageData(w, h), d = img.data;
    const H = (x, y) => vnoise(x / 18, y / 18, 61) * 0.6 + vnoise(x / 6, y / 6, 62) * 0.4;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = H((x + 1) % w, y) - H((x - 1 + w) % w, y), dy = H(x, (y + 1) % h) - H(x, (y - 1 + h) % h);
      const k = (y * w + x) * 4; d[k] = 128 + dx * 300; d[k + 1] = 128 + dy * 300; d[k + 2] = 255; d[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, false);
  Tex.wood = canvasTex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, [150, 106, 70], 20, 71, 0.6);
    g.strokeStyle = 'rgba(70,45,25,0.6)'; g.lineWidth = 2;
    for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); }
    const R = rng(72); for (let i = 0; i < 8; i++) for (let k = 0; k < 2; k++) { const x = R() * w; g.beginPath(); g.moveTo(x, i * 32); g.lineTo(x, i * 32 + 32); g.stroke(); }
  });
  Tex.tiles = canvasTex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, [215, 212, 205], 8, 81, 0.6);
    g.strokeStyle = 'rgba(120,120,115,0.7)'; g.lineWidth = 2;
    for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); }
  });
  Tex.carpet = canvasTex(128, 128, (g, w, h) => noiseFill(g, w, h, [96, 96, 104], 14, 91, 1.5));
  Tex.police = canvasTex(256, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.font = 'bold 42px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POLICE', w / 2, h / 2 + 2);
  });
  Tex.policeSign = canvasTex(1024, 180, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1d3a8a'); gr.addColorStop(1, '#122660'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e8edf8'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#ffffff'; g.font = '900 104px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POLICE', w / 2 + 40, h / 2 + 6);
    g.save(); g.translate(150, h / 2); g.fillStyle = '#e8c45a'; g.beginPath(); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, r = k % 2 ? 26 : 56; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } g.closePath(); g.fill(); g.restore();
  });
  Tex.flag = canvasTex(256, 160, (g, w, h) => {
    g.fillStyle = '#1d3a8a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f2f0'; g.fillRect(0, h * 0.42, w, h * 0.16);
    g.fillStyle = '#e8c45a'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, r = k % 2 ? 14 : 34; g.lineTo(70 + Math.sin(a) * r, h / 2 - Math.cos(a) * r); } g.closePath(); g.fill();
  });
  Tex.manhole = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#2b2c2e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#4a4b4e'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.stroke();
    g.lineWidth = 3; for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(20, 64 + k * 10); g.lineTo(108, 64 + k * 10); g.stroke(); }
  });
  Tex.stop = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#c4161c';
    g.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; g.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58); } g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.font = '900 36px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', 64, 66);
  });
  Tex.busSign = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#1d5fb8'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(28, 34, 72, 50); g.fillStyle = '#1d5fb8'; g.fillRect(36, 42, 56, 18);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(44, 88, 9, 0, 7); g.arc(84, 88, 9, 0, 7); g.fill(); g.font = 'bold 18px Arial'; g.textAlign = 'center'; g.fillText('BUS', 64, 118);
  });
  const SHOPS = [['CAFÉ', '#3b2a1e', '#f2d7a0'], ['PHARMACIE', '#1d8a4a', '#ffffff'], ['BOULANGERIE', '#7a4a1e', '#ffe7b0'], ['TABAC', '#c4161c', '#ffffff'], ['PIZZERIA', '#1f4e3a', '#ffcf5a'], ['BAR', '#1b1c20', '#ff9a3a'], ['FLEURISTE', '#e8e2d4', '#7a2a5a'], ['LIBRAIRIE', '#24324f', '#e8d8b0']];
  Tex.shopSigns = canvasTex(512, 1024, (g, w, h) => {
    const rh = h / 8;
    SHOPS.forEach(([t, bg, fg], k) => { g.fillStyle = bg; g.fillRect(0, k * rh, w, rh); g.strokeStyle = fg; g.globalAlpha = 0.5; g.lineWidth = 6; g.strokeRect(10, k * rh + 10, w - 20, rh - 20); g.globalAlpha = 1;
      g.fillStyle = fg; g.font = '700 ' + (t.length > 8 ? 64 : 82) + 'px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, k * rh + rh / 2 + 4); });
  });
  Tex.billboards = canvasTex(512, 1024, (g, w, h) => {
    const rh = h / 4;
    const ad = (k, bg1, bg2, title, sub, fg) => { const gr = g.createLinearGradient(0, k * rh, w, (k + 1) * rh); gr.addColorStop(0, bg1); gr.addColorStop(1, bg2); g.fillStyle = gr; g.fillRect(0, k * rh, w, rh);
      g.fillStyle = fg; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = '900 64px "Arial Black", Arial, sans-serif'; g.fillText(title, 30, k * rh + 120); g.font = '600 28px Arial, sans-serif'; g.fillText(sub, 32, k * rh + 170); };
    ad(0, '#ff6a00', '#c41a1a', 'NOVA COLA', 'Fraîche comme jamais', '#fff');
    ad(1, '#0d2b55', '#2a6fd6', 'AIR LUNE', 'Paris · Tokyo · Montréal', '#fff');
    ad(2, '#f2efe8', '#d9d2c4', 'KAFÉ ÉTOILE', 'Le café du quartier depuis 1962', '#2b1d14');
    ad(3, '#141414', '#3a3a3a', 'VOLTA E5', 'La berline électrique', '#7ef0c8');
  });
  Tex.ads = canvasTex(128, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a6fd6'); gr.addColorStop(1, '#0d2b55'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.font = '900 26px Arial'; g.textAlign = 'center'; g.fillText('AIR', w / 2, 90); g.fillText('LUNE', w / 2, 122); g.font = '14px Arial'; g.fillText('Paris · Tokyo', w / 2, 160); });
  Tex.taxi = canvasTex(128, 32, (g, w, h) => { g.fillStyle = '#ffd21a'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TAXI', w / 2, h / 2 + 1); });
}

/* ------------------------- géométrie ------------------------- */
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();

function mergeGeos(list) {
  let n = 0;
  const parts = [];
  for (const g of list) { if (!g) continue; const ng = g.index ? g.toNonIndexed() : g; parts.push(ng); n += ng.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  const hasUV = parts.length && parts.every(p => p.attributes.uv);
  const hasCol = parts.length && parts.every(p => p.attributes.color);
  const uv = hasUV ? new Float32Array(n * 2) : null, col = hasCol ? new Float32Array(n * 3) : null;
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array, o * 3);
    if (p.attributes.normal) nor.set(p.attributes.normal.array, o * 3);
    if (uv) uv.set(p.attributes.uv.array, o * 2);
    if (col) col.set(p.attributes.color.array, o * 3);
    o += p.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}
function bx(w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx || ry || rz) g.applyMatrix4(_m4.makeRotationFromEuler(_e.set(rx, ry, rz, 'YXZ')));
  g.translate(x, y, z); return g;
}
function cyl(rt, rb, h, seg, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, open = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
  if (rx || ry || rz) g.applyMatrix4(_m4.makeRotationFromEuler(_e.set(rx, ry, rz, 'YXZ')));
  g.translate(x, y, z); return g;
}
function sph(r, ws, hs, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const g = new THREE.SphereGeometry(r, ws, hs); g.scale(sx, sy, sz); g.translate(x, y, z); return g;
}
function worldUV(g, scale) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ny = Math.abs(n.getY(i)), nx = Math.abs(n.getX(i));
    if (ny > 0.5) { uv[i * 2] = p.getX(i) / scale; uv[i * 2 + 1] = p.getZ(i) / scale; }
    else if (nx > 0.5) { uv[i * 2] = p.getZ(i) / scale; uv[i * 2 + 1] = p.getY(i) / scale; }
    else { uv[i * 2] = p.getX(i) / scale; uv[i * 2 + 1] = p.getY(i) / scale; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
/* normales lissées avec angle de pli, pour géométrie non indexée */
function smoothNormals(g, crease = 0.85) {
  const p = g.attributes.position.array, n = p.length / 9;
  const fn = new Float32Array(n * 3);
  for (let t = 0; t < n; t++) {
    const o = t * 9;
    _v1.set(p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2]);
    _v2.set(p[o + 6] - p[o], p[o + 7] - p[o + 1], p[o + 8] - p[o + 2]);
    _v1.cross(_v2);
    const L = _v1.length() || 1; fn[t * 3] = _v1.x / L; fn[t * 3 + 1] = _v1.y / L; fn[t * 3 + 2] = _v1.z / L;
  }
  const map = new Map();
  const key = (i) => Math.round(p[i * 3] * 1000) + ',' + Math.round(p[i * 3 + 1] * 1000) + ',' + Math.round(p[i * 3 + 2] * 1000);
  for (let v = 0; v < n * 3; v++) { const k = key(v); let a = map.get(k); if (!a) { a = []; map.set(k, a); } a.push(v); }
  const out = new Float32Array(n * 9);
  for (let v = 0; v < n * 3; v++) {
    const t = (v / 3) | 0, list = map.get(key(v));
    let x = 0, y = 0, z = 0;
    for (const u of list) {
      const tu = (u / 3) | 0;
      const dt = fn[t * 3] * fn[tu * 3] + fn[t * 3 + 1] * fn[tu * 3 + 1] + fn[t * 3 + 2] * fn[tu * 3 + 2];
      if (dt > crease) { x += fn[tu * 3]; y += fn[tu * 3 + 1]; z += fn[tu * 3 + 2]; }
    }
    const L = Math.hypot(x, y, z) || 1; out[v * 3] = x / L; out[v * 3 + 1] = y / L; out[v * 3 + 2] = z / L;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return g;
}
/* constructeur de quads horizontaux / rubans */
class QuadBuilder {
  constructor() { this.p = []; this.u = []; this.n = []; }
  quad(a, b, c, d, ua, ub, uc, ud) { // sommets [x,y,z], uv [u,v]  (a,b,c,d dans l'ordre CCW vu du dessus)
    const P = this.p, Uv = this.u, N = this.n;
    const pushV = (v, t) => { P.push(v[0], v[1], v[2]); Uv.push(t[0], t[1]); };
    _v1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); _v2.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); _v1.cross(_v2).normalize();
    if (_v1.y < 0) { _v1.negate(); [b, d] = [d, b]; [ub, ud] = [ud, ub]; }
    pushV(a, ua); pushV(b, ub); pushV(c, uc); pushV(a, ua); pushV(c, uc); pushV(d, ud);
    for (let i = 0; i < 6; i++) N.push(_v1.x, _v1.y, _v1.z);
  }
  rect(x0, z0, x1, z1, y, uScale, vScale, alongZ = true) {
    if (alongZ) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, z0 / vScale], [uScale, z0 / vScale], [uScale, z1 / vScale], [0, z1 / vScale]);
    else this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, x0 / vScale], [0, x1 / vScale], [uScale, x1 / vScale], [uScale, x0 / vScale]);
  }
  build() {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.computeBoundingSphere(); return g;
  }
}
/* InstancedMesh avec sphère englobante correcte (géométrie clonée) */
function makeInstanced(geo, mat, count, cx, cy, cz, radius) {
  const g = geo.clone(); g.userData.srcId = geo.uuid;   // v21 : modèle d'origine (regroupement des secteurs en un seul appel de dessin)
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), radius);
  const m = new THREE.InstancedMesh(g, mat, count);
  m._ownGeo = true;
  return m;
}
/* sphère englobante calculée sur les instances réelles (hauteur, relief compris) : un bâtiment ne disparaît
   jamais parce que la sphère prévue était trop petite (bâtiments en altitude, tours hautes) */
const _fb = new THREE.Box3(), _fb2 = new THREE.Box3(), _fm = new THREE.Matrix4();
function fitInstanced(m) {
  const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox();
  _fb.makeEmpty();
  for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, _fm); _fb2.copy(g.boundingBox).applyMatrix4(_fm); _fb.union(_fb2); }
  if (_fb.isEmpty()) return;
  if (!g.boundingSphere) g.boundingSphere = new THREE.Sphere();
  _fb.getBoundingSphere(g.boundingSphere); g.boundingSphere.radius += 2;
}
function setInst(mesh, i, x, y, z, sx, sy, sz, ry = 0) {
  _q.setFromAxisAngle(_v3.set(0, 1, 0), ry);
  _m4.compose(_v1.set(x, y, z), _q, _v2.set(sx, sy, sz));
  mesh.setMatrixAt(i, _m4);
}
const _col = new THREE.Color();

/* ------------------------- matériaux ------------------------- */
const M = {};
function std(o) { return new THREE.MeshStandardMaterial(o); }
/* brume atmosphérique : exponentielle et dépendante de l'altitude du trajet (l'air s'éclaircit en hauteur),
   pour que les grandes montagnes restent visibles à 10–20 km tandis que le sol lointain s'efface.
   fogNear/fogFar gardent leur rôle de réglage (pluie, niveau de qualité). */
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying float fogDepth;\n\tvarying float fogH;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n\tfogDepth = length(mvPosition.xyz);\n\tfogH = dot(viewMatrix[1].xyz, mvPosition.xyz - viewMatrix[3].xyz);\n#endif';
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n\tuniform vec3 fogColor;\n\tvarying float fogDepth;\n\tvarying float fogH;\n\tuniform float fogNear;\n\tuniform float fogFar;\n#endif';
THREE.ShaderChunk.fog_fragment = '#ifdef USE_FOG\n\tfloat hAvg = max(0.0, 0.5 * (fogH + cameraPosition.y));\n\tfloat fogFactor = 1.0 - exp(-max(0.0, fogDepth - fogNear * 0.6) * exp(-hAvg / 380.0) / (fogFar * 2.1));\n\tgl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);\n#endif';
/* chaussée : teinte variée en coordonnées monde (pas de motif répété), flaques quand la route est mouillée */
function roadShader(m, key) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWet = U.wet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRdW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vRdW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRdW; uniform float uWet; float rdPud = 0.0;
      float rdH(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      float rdN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rdH(i), rdH(i + vec2(1.0, 0.0)), f.x), mix(rdH(i + vec2(0.0, 1.0)), rdH(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      {
        vec2 q = vRdW.xz;
        float big = rdN(q * 0.021), mid = rdN(q * 0.11 + 7.3), fine = rdN(q * 0.6 + 3.1);
        diffuseColor.rgb *= 0.88 + 0.16 * big + 0.07 * mid + 0.03 * fine;
        rdPud = smoothstep(0.62, 0.72, rdN(q * 0.075 + 11.0) * 0.8 + mid * 0.25) * smoothstep(0.25, 0.8, uWet);
        diffuseColor.rgb *= 1.0 - 0.38 * rdPud;
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.04, rdPud);');
    if (GndTex.enabled) gndDetail(sh, 'asphalte', 0.75, 'rdPud');   // v29 : granulats, fissures et reprises de l'enrobé
  };
  m.customProgramCacheKey = () => key + (GndTex.enabled ? 'g' : '');
  return m;
}
/* v29 : sol naturel texturé (tableau de textures GndTex, WebGL 2) :
   herbe (deux échelles mêlées par un bruit lent : pas de motif répété visible), terre aux endroits usés et dans les labours,
   roche en projection triplanaire sur les pentes fortes (falaises sans étirement), éboulis au pied des pentes,
   sable près de l'eau ; relief (normales), rugosité et occlusion venant des textures. Sans WebGL 2 : rendu précédent. */
function terrainShader(m) {
  m.onBeforeCompile = (sh) => {
    if (!GndTex.enabled) return;
    sh.uniforms.uGndA = GndTex.U.uGndA; sh.uniforms.uGndN = GndTex.U.uGndN; sh.uniforms.uGndP = GndTex.U.uGndP;
    const G = (n) => (GND_MAT[n] !== undefined ? GND_MAT[n] : 0) + '.0';
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGW; varying vec3 vGN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vGW = (modelMatrix * vec4(transformed, 1.0)).xyz; vGN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGW; varying vec3 vGN;${GndTex.glsl()}
        float gh(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float gn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1.0, 0.0)), f.x), mix(gh(i + vec2(0.0, 1.0)), gh(i + vec2(1.0, 1.0)), f.x), f.y); }
        vec3 gTN = vec3(0.0, 0.0, 1.0); float gRough = 0.95; float gAO = 1.0; float gK = 0.0;
        // une couche, deux échelles mêlées (anti-répétition) ; renvoie l'albédo, écrit normale/rugosité/occlusion
        vec4 gLay(float L, vec2 p, float mixK, out vec4 nrm) {
          vec4 P = uGndP[int(L + 0.5)];
          vec2 u1 = p / P.x, u2 = p / (P.x * 3.3) + vec2(0.37, 0.71);
          vec4 a = mix(texture(uGndA, vec3(u1, L)), texture(uGndA, vec3(u2, L)), mixK);
          nrm = mix(texture(uGndN, vec3(u1, L)), texture(uGndN, vec3(u2, L)), mixK);
          a.rgb *= a.rgb;   // sRGB → linéaire (approché)
          return a;
        }`)
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `
        #ifdef GND_TEX
        {
          vec3 wn = normalize(vGN); float slope = 1.0 - wn.y;
          float dist = length(vGW - cameraPosition);
          float mn = gn2(vGW.xz * 0.011) * 0.55 + gn2(vGW.xz * 0.053 + 3.7) * 0.45;
          float mk = clamp(0.3 + 0.45 * mn, 0.0, 1.0);
          vec3 vc = vColor;
          float vl = dot(vc, vec3(0.3, 0.59, 0.11));
          // couches : poids
          float wSand = smoothstep(0.012, 0.03, vc.r - vc.g) * smoothstep(0.25, 0.4, vl) * (1.0 - smoothstep(0.15, 0.3, slope)) * (1.0 - smoothstep(4.0, 9.0, vGW.y - (${WATER.toFixed(1)})));
          float wRock = smoothstep(0.34, 0.56, slope + (mn - 0.5) * 0.18);
          float wSoil = clamp(smoothstep(0.012, 0.04, vc.r - vc.g * 0.92) * (1.0 - smoothstep(0.2, 0.26, vl)) * (1.0 - wSand) + smoothstep(0.7, 0.86, mn) * 0.45, 0.0, 1.0) * (1.0 - wRock);
          float wScree = smoothstep(0.22, 0.36, slope) * (1.0 - wRock) * smoothstep(0.4, 0.7, mn);
          vec4 nG; vec4 aG = gLay(${G('herbe')}, vGW.xz, mk, nG);
          vec4 PG = uGndP[int(${G('herbe')} + 0.5)];
          float mG = max(PG.z * PG.z, 0.01), lumG = dot(aG.rgb, vec3(0.3, 0.59, 0.11)) / mG;
          vec3 col = mix(aG.rgb, vc * mix(vec3(lumG), aG.rgb / mG * 0.55, 0.3), PG.y);
          vec4 nrm = nG;
          if (wSoil > 0.01) { vec4 nS; vec4 aS = gLay(${G('terre')}, vGW.xz, mk, nS); vec4 PS = uGndP[int(${G('terre')} + 0.5)];
            vec3 cS = mix(aS.rgb, vc * dot(aS.rgb, vec3(0.3, 0.59, 0.11)) / max(PS.z * PS.z, 0.01), PS.y * 0.6); col = mix(col, cS, wSoil); nrm = mix(nrm, nS, wSoil); }
          if (wSand > 0.01) { vec4 nD; vec4 aD = gLay(${G('sable')}, vGW.xz, mk, nD); col = mix(col, aD.rgb, wSand); nrm = mix(nrm, nD, wSand); }
          if (wScree > 0.01) { vec4 nE; vec4 aE = gLay(${G('eboulis')}, vGW.xz, mk, nE); col = mix(col, aE.rgb * 0.95, wScree); nrm = mix(nrm, nE, wScree); }
          if (wRock > 0.01) {   // projection triplanaire (falaises)
            float L = ${G('roche')}; vec4 PR = uGndP[int(L + 0.5)];
            vec3 bw = pow(abs(wn), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
            vec2 px = vGW.zy / PR.x, py = vGW.xz / PR.x, pz = vGW.xy / PR.x;
            vec4 ra = texture(uGndA, vec3(px, L)) * bw.x + texture(uGndA, vec3(py, L)) * bw.y + texture(uGndA, vec3(pz, L)) * bw.z;
            ra.rgb *= ra.rgb;
            vec4 rn = texture(uGndN, vec3(px, L)) * bw.x + texture(uGndN, vec3(py, L)) * bw.y + texture(uGndN, vec3(pz, L)) * bw.z;
            vec3 cR = mix(ra.rgb, vc * dot(ra.rgb, vec3(0.3, 0.59, 0.11)) / max(PR.z * PR.z, 0.01), PR.y);
            col = mix(col, cR * (0.9 + 0.2 * mn), wRock); nrm = mix(nrm, rn, wRock);
          }
          float fade = 1.0 - smoothstep(350.0, 900.0, dist);
          vec3 fc = mix(vc, col, fade); fc = mix(vec3(dot(fc, vec3(0.3, 0.59, 0.11))), fc, 0.86);
          diffuseColor.rgb *= fc * 0.55;   // même luminosité moyenne que le relief lointain (M.far)
          vec2 nxy = nrm.rg * 2.0 - 1.0;
          gTN = vec3(nxy, sqrt(max(0.0, 1.0 - dot(nxy, nxy)))); gRough = nrm.b; gAO = mix(1.0, nrm.a, 0.8); gK = fade;
          diffuseColor.rgb *= mix(1.0, gAO, gK);
        }
        #else
        #include <map_fragment>
        #include <color_fragment>
        #endif`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  #ifdef GND_TEX\n  roughnessFactor = mix(roughnessFactor, gRough, gK);\n  #endif')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef GND_TEX
        if (gK > 0.001) { vec3 wn2 = normalize(vGN); vec3 T = normalize(vec3(1.0, 0.0, 0.0) - wn2 * wn2.x); vec3 Bt = cross(wn2, T);
          vec3 Nw = normalize(T * gTN.x * 1.2 - Bt * gTN.y * 1.2 + wn2 * gTN.z); normal = normalize(mix(normal, (viewMatrix * vec4(Nw, 0.0)).xyz, gK)); }
        #endif`);
  };
  m.customProgramCacheKey = () => 'terrain' + (GndTex.enabled ? 'g' : '');
  return m;
}
/* v29 : détail d'une couche de sol (GndTex) en coordonnées monde, ajouté à un matériau existant :
   albédo relatif (le matériau garde sa teinte), relief, rugosité, occlusion ; faces verticales en projection latérale.
   k = force ; wetVar = variable « flaque » du shader (le relief s'efface sous l'eau) */
function gndDetail(sh, layer, k, wetVar) {
  const L = (GND_MAT[layer] !== undefined ? GND_MAT[layer] : 0) + '.0';
  sh.uniforms.uGndA = GndTex.U.uGndA; sh.uniforms.uGndN = GndTex.U.uGndN; sh.uniforms.uGndP = GndTex.U.uGndP;
  if (!/varying vec3 vGdW;/.test(sh.vertexShader)) sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vGdW; varying vec3 vGdN;')
    .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  { vec4 gw = vec4(transformed, 1.0); vec3 gnn = objectNormal;\n  #ifdef USE_INSTANCING\n  gw = instanceMatrix * gw; gnn = mat3(instanceMatrix) * gnn;\n  #endif\n  vGdW = (modelMatrix * gw).xyz; vGdN = normalize(mat3(modelMatrix) * gnn); }');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec3 vGdW; varying vec3 vGdN;${GndTex.glsl()}
      vec3 gdTN = vec3(0.0, 0.0, 1.0); float gdR = 0.9; float gdK = 0.0;`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      #ifdef GND_TEX
      {
        vec3 wn = normalize(vGdN); float L = ${L}; vec4 P = uGndP[int(L + 0.5)];
        vec2 uv = abs(wn.y) > 0.5 ? vGdW.xz : (abs(wn.x) > abs(wn.z) ? vGdW.zy : vGdW.xy);
        vec4 a = texture(uGndA, vec3(uv / P.x, L)), nr = texture(uGndN, vec3(uv / P.x, L));
        vec4 a2 = texture(uGndA, vec3(uv / (P.x * 3.1) + 0.31, L));
        a = mix(a, a2, 0.3); a.rgb *= a.rgb;
        float dist = length(vGdW - cameraPosition);
        gdK = ${k.toFixed(2)} * (1.0 - smoothstep(120.0, 400.0, dist))${wetVar ? ' * (1.0 - ' + wetVar + ')' : ''};
        vec3 rel = a.rgb / max(P.z * P.z, 0.01);
        diffuseColor.rgb *= mix(vec3(1.0), rel * mix(1.0, nr.a, 0.7), gdK);
        vec2 nxy = nr.rg * 2.0 - 1.0; gdTN = vec3(nxy, sqrt(max(0.0, 1.0 - dot(nxy, nxy)))); gdR = nr.b;
      }
      #endif`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  #ifdef GND_TEX\n  roughnessFactor = mix(roughnessFactor, gdR, gdK * 0.8);\n  #endif')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      #ifdef GND_TEX
      if (gdK > 0.001) { vec3 wn2 = normalize(vGdN); vec3 T = abs(wn2.y) > 0.5 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), wn2)); vec3 Bt = cross(wn2, T);
        vec3 Nw = normalize(T * gdTN.x - Bt * gdTN.y + wn2 * gdTN.z); normal = normalize(mix(normal, (viewMatrix * vec4(Nw, 0.0)).xyz, gdK)); }
      #endif`);
}
/* v29 : trottoirs en dalles de béton (texture de sol), le motif d'origine sert de repli */
function sidewalkShader(m) {
  m.onBeforeCompile = (sh) => { if (GndTex.enabled) { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#ifndef GND_TEX\n#include <map_fragment>\n#else\n  diffuseColor.rgb *= vec3(0.232, 0.230, 0.224);\n#endif'); gndDetail(sh, 'dalles', 1.0, null); } };
  m.customProgramCacheKey = () => 'sidewalk61' + (GndTex.enabled ? 'g' : '');
  return m;
}
function initMaterials() {
  const rep = (t, r) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(r, r); return c; };
  M.asphalt = roadShader(std({ map: rep(Tex.asphalt, CHUNK / 9), roughness: 0.92, metalness: 0 }), 'road');
  M.sidewalk = sidewalkShader(std({ map: Tex.sidewalk, roughness: 0.88 }));
  M.lawn = std({ map: Tex.lawn, roughness: 0.95 });
  M.dirtRoad = std({ map: Tex.dirt, roughness: 0.97 });
  M.countryRoad = std({ map: Tex.country, roughness: 0.9 });
  M.highway = std({ map: Tex.highway, roughness: 0.88 });
  M.markWhite = std({ color: 0xe9e9e4, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  M.markYellow = std({ color: 0xe0b52a, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  M.markDash = std({ map: Tex.dash, transparent: true, alphaTest: 0.4, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  M.zebra = std({ map: Tex.zebra, transparent: true, alphaTest: 0.4, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  M.terrain = terrainShader(std({ map: rep(Tex.grass, 24), vertexColors: true, roughness: 0.96 }));   // v29 : herbe, terre, roche, éboulis, sable texturés
  M.far = std({ color: 0xffffff, vertexColors: true, roughness: 1 }); M.far.color.setScalar(0.55);   // v29 : accordé au sol texturé proche
  M.water = std({ color: 0x1d3f4f, roughness: 0.1, metalness: 0.0, normalMap: Tex.waterN, transparent: true, opacity: 0.92, envMapIntensity: 0.55 });   // v38 : moins de reflet (on voit la couleur de l'eau)
  M.water.normalMap.repeat.set(220, 220);
  M.water.normalScale = new THREE.Vector2(0.5, 0.5);
  M.trunk = std({ color: 0x5a4330, roughness: 0.95 });
  M.leaf = std({ color: 0xffffff, roughness: 0.85, flatShading: true });
  M.conifer = std({ color: 0xffffff, roughness: 0.9, flatShading: true });
  M.hedge = std({ color: 0x3f6a32, roughness: 0.95, flatShading: true });
  M.metal = std({ color: 0x5c6166, roughness: 0.45, metalness: 0.8 });
  M.metalLight = std({ color: 0xb8bcc0, roughness: 0.35, metalness: 0.9 });
  M.concrete = std({ color: 0xb4b1aa, roughness: 0.9 });
  M.darkPlastic = std({ color: 0x1b1c1e, roughness: 0.6 });
  M.lampHead = std({ color: 0xdedede, emissive: 0xffd8a0, emissiveIntensity: 0, roughness: 0.4 });
  M.lightPool = new THREE.MeshBasicMaterial({ map: Tex.pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  M.roofInst = texRoof(std({ color: 0xffffff, roughness: 0.8 }));
  M.instPaint = std({ color: 0xffffff, roughness: 0.35, metalness: 0.5 });
  M.instColor = std({ color: 0xffffff, roughness: 0.8 });
  M.poolWater = std({ color: 0x3fb7d9, roughness: 0.05, metalness: 0.1, emissive: 0x0a3a4a, emissiveIntensity: 0.4 });
  M.marker = new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.85, depthWrite: false });
  M.door = std({ color: 0x3b2a1e, roughness: 0.6 });
  M.glassDoor = std({ color: 0x223038, roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.42, depthWrite: false });   // v19 : on voit à travers les portes vitrées des commerces
  M.sign = std({ color: 0x1a1a1a, emissive: 0xffb020, emissiveIntensity: 0.5, roughness: 0.5 });
  M.canopy = std({ color: 0xf2f0ea, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0 });
  M.rail = std({ color: 0xa9adb1, roughness: 0.4, metalness: 0.85 });
  M.rock = std({ color: 0x8a8782, roughness: 0.95, flatShading: true });
  M.rock.onBeforeCompile = (sh) => { if (GndTex.enabled) gndDetail(sh, 'roche', 1.0, null); }; M.rock.customProgramCacheKey = () => 'rock' + (GndTex.enabled ? 'g' : '');   // v29 : grain de roche
  M.bench = std({ color: 0x6b4a32, roughness: 0.8 });
  // feux tricolores : [axe][couleur]
  M.tl = [0, 1].map(() => ['R', 'Y', 'G'].map(c => std({ color: 0x222222, emissive: c === 'R' ? 0xff2a1a : c === 'Y' ? 0xffb000 : 0x2aff6a, emissiveIntensity: 0, roughness: 0.3 })));
  M.bld = [0, 1, 2, 3, 4].map(s => makeBuildingMaterial(s));
}

/* matériau de façade procédural : fenêtres, vitrines, éclairage nocturne */
/* version « sûre » du shader de façade : quelques opérations simples, sans dérivées ni bruit.
   Utilisée automatiquement si le GPU refuse de compiler la version complète (bâtiments invisibles sinon). */
function bldSafeBody(P) {
  return `#include <color_fragment>
        {
          vec3 n = vONormal;
          float side = 1.0 - step(0.5, abs(n.y));
          float ux = step(0.5, abs(n.x));
          float wallW = mix(vSize.x, vSize.z, ux);
          float u = mix(vWPos.x - (vCenter.x - vSize.x*0.5), vWPos.z - (vCenter.z - vSize.z*0.5), ux);
          float yb = vWPos.y - (vCenter.y + 0.65);
          float cw = wallW / max(1.0, floor(wallW / ${P[0].toFixed(2)}));
          float fu = fract(u / cw), fv = fract(yb / ${P[1].toFixed(2)});
          float win = step(${P[2].toFixed(2)}, fu) * step(fu, ${(1 - P[2]).toFixed(2)}) * step(${P[3].toFixed(2)}, fv) * step(fv, ${(1 - P[4]).toFixed(2)}) * side * step(0.0, yb) * step(yb, vSize.y - 1.75);
          bWin = win;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.32, 0.33), step(0.5, n.y) * 0.85);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.12, 0.15), win);
          float hl = fract(sin(dot(floor(vec2(u / cw, yb / ${P[1].toFixed(2)})), vec2(12.9898, 78.233))) * 43758.5);
          bLit = vec3(1.0, 0.8, 0.5) * win * step(hl, 0.35) * uNight;
        }`;
}
function makeBuildingMaterial(style, safe) {
  const m = std({ color: 0xffffff, roughness: 0.85, metalness: 0.0 });
  const P = [
    // cellW, floorH, mx, my0, my1, glassFrac(lit), storefront
    [1.6, 3.6, 0.06, 0.08, 0.08, 1],
    [3.2, 3.5, 0.18, 0.22, 0.12, 1],
    [3.0, 3.0, 0.24, 0.30, 0.16, 1],
    [3.4, 3.0, 0.30, 0.30, 0.22, 0],
    [7.0, 6.0, 0.30, 0.68, 0.10, 0],
  ][style];
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = U.night; sh.uniforms.uWet = U.wet; sh.uniforms.uKitR = U.kitR;
    const TX = !safe && BldTex.enabled;
    if (TX) { sh.uniforms.uBldA = BldTex.U.uBldA; sh.uniforms.uBldN = BldTex.U.uBldN; sh.uniforms.uMatP = BldTex.U.uMatP; }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vCenter; varying vec3 vSize; varying vec3 vONormal; varying float vShop; varying vec2 vVar;\n#ifdef USE_INSTANCING\nattribute float aShop; attribute vec2 aVar;\n#endif')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 bwp = vec4(transformed, 1.0);
        vCenter = vec3(0.0); vSize = vec3(1.0); vShop = 1.0; vVar = vec2(0.0, 0.5);
        #ifdef USE_INSTANCING
          vShop = aShop; vVar = aVar;
          bwp = instanceMatrix * bwp;
          vCenter = (modelMatrix * instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;
          vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        #endif
        vWPos = (modelMatrix * bwp).xyz; vONormal = objectNormal;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos; varying vec3 vCenter; varying vec3 vSize; varying vec3 vONormal; varying float vShop; varying vec2 vVar;
        uniform float uNight; uniform float uWet; uniform float uKitR;${TX ? BldTex.glsl() : ''}
        float bRough = 0.85; float bTexK = 0.0; float side0 = 1.0; vec3 bTN = vec3(0.0, 0.0, 1.0); vec3 bT = vec3(1.0, 0.0, 0.0); vec3 bB = vec3(0.0, 1.0, 0.0); vec3 bNw = vec3(0.0, 0.0, 1.0);${(!safe && typeof window !== 'undefined' && window.__breakBld) ? '\n#error panne simulee\n' : ''}
        float bh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float bWin = 0.0; float bShop = 0.0; float hFrame = 0.0; vec3 bLit = vec3(0.0); vec2 bPane = vec2(0.0); float bDirt = 0.0; float bMech = 0.0;
        float roofN(vec3 n) { return step(0.5, abs(n.y)); }
        float vn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(bh(i), bh(i + vec2(1.0, 0.0)), f.x), mix(bh(i + vec2(0.0, 1.0)), bh(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <color_fragment>', safe ? bldSafeBody(P) : `#include <color_fragment>
        {
          vec3 n = vONormal;
          float side = 1.0 - step(0.5, abs(n.y)); side0 = side;
          float ux = step(0.5, abs(n.x));
          float wallW = mix(vSize.x, vSize.z, ux);
          float u = mix(vWPos.x - (vCenter.x - vSize.x*0.5), vWPos.z - (vCenter.z - vSize.z*0.5), ux);
          float yb = vWPos.y - (vCenter.y + 0.65);
          vec2 cq = floor(vCenter.xz + 0.5); // centre quantifié : le hachage ne scintille pas d'un pixel à l'autre
          float bseed = vVar.y; // variante et graine calculées côté JS (les détails 3D s'alignent sur la grille des fenêtres)
          float cellW = ${P[0].toFixed(2)} * (0.85 + 0.35*bseed);
          float floorH = ${P[1].toFixed(2)};
          float ncol = max(1.0, floor(wallW / cellW));
          float cw = wallW / ncol;
          float fu = fract(u / cw), col = floor(u / cw);
          bPane = vec2(col, floor(yb / ${P[1].toFixed(2)})) + cq;
          float fv = fract(yb / floorH), row = floor(yb / floorH);
          float mx = ${P[2].toFixed(2)}, my0 = ${P[3].toFixed(2)}, my1 = ${P[4].toFixed(2)};
          ${style === 3 ? 'mx = mix(0.26,0.36,bseed);' : ''}
          ${style === 4 ? 'if (mod(col, 2.0) > 0.5) mx = 0.6;' : ''}
          // variantes de façade (même matériau, aucun appel de dessin en plus)
          float fvx0 = floor(vVar.x + 0.5); float kitF = step(127.5, fvx0); float fvx = fvx0 - 128.0 * kitF;
          // v43 : la façade réelle n'est posée que près de la caméra (même règle que KitBld.update, rayon un peu plus court)
          vec2 kd = max(abs(cameraPosition.xz - vCenter.xz) - vSize.xz * 0.5, vec2(0.0));
          float kitN = kitF * step(0.5, uKitR) * step(length(vec3(kd, max(0.0, cameraPosition.y - vCenter.y - vSize.y - 20.0))), uKitR);   /* v62 : façades réelles coupées (iPad) : jamais de boîte noire */ float fvar = mod(fvx, 8.0);   // v43 : 128 = façade réelle devant (04r)
          float bmat = floor(fvx / 8.0 + 0.01);
          vec3 wallCol = diffuseColor.rgb;
          float bal = 0.0, brick = 0.0, fin = 0.0, cornice = 0.0, panel = 0.0;
          ${style === 2 ? `
          if (fvar < 0.5) { cornice = step(0.94, fv); }
          else if (fvar < 1.5) { mx = 0.3; my0 = 0.1; my1 = 0.07; bal = step(mod(row, 2.0), 0.5) * step(0.06, fv) * step(fv, 0.17) * step(0.22, fu) * step(fu, 0.78); cornice = step(0.95, fv); }
          else if (fvar < 2.5) { mx = 0.3; my0 = 0.3; my1 = 0.2; brick = 1.0; }
          else { mx = 0.02; my0 = 0.36; my1 = 0.14; panel = 1.0; }` : ''}
          ${style === 1 ? `
          if (fvar < 0.5) { }
          else if (fvar < 1.5) { mx = 0.0; my0 = 0.34; my1 = 0.12; cornice = step(0.93, fv) * 0.6; }
          else if (fvar < 2.5) { mx = 0.08; my0 = 0.04; my1 = 0.04; fin = 1.0 - step(0.06, fu) * step(fu, 0.94); }
          else { mx = 0.26; my0 = 0.24; my1 = 0.16; cornice = step(0.9, fv); }` : ''}
          float aw = max(fwidth(u / cw), 1e-4), ah = max(fwidth(yb / floorH), 1e-4);
          float win = smoothstep(mx - aw, mx + aw, fu) * (1.0 - smoothstep(1.0 - mx - aw, 1.0 - mx + aw, fu))
                    * smoothstep(my0 - ah, my0 + ah, fv) * (1.0 - smoothstep(1.0 - my1 - ah, 1.0 - my1 + ah, fv));
          float storefront = ${P[5]}.0 * step(row, 0.5) * step(vSize.y, 400.0) * step(0.5, vShop);
          float blindW = step(2.5, vShop); float lobby = step(1.5, vShop) * (1.0 - blindW);   // v31 : 3 = mur aveugle (garage)
          win *= 1.0 - blindW;
          if (storefront > 0.5) { win = step(0.04, fu) * step(fu, 0.96) * step(0.08, fv) * step(fv, 0.82); bal = 0.0; fin = 0.0; cornice = step(0.9, fv); }
          float topCut = step(vSize.y - 1.1 - 0.65, yb);
          win *= side * (1.0 - topCut) * step(0.0, yb);
          // v43 : façade réelle posée 30 cm devant : la surface de la boîte devient la vitre (pièces intérieures), sur la grille des modules de 3 m
          if (kitN > 0.5) {
            float L2 = wallW + 0.6; float nck = max(1.0, floor(L2 / 3.0 + 0.5)); cw = L2 / nck;
            float u2 = u + 0.3; fu = fract(u2 / cw); col = floor(u2 / cw);
            float ybk = vWPos.y - ${CURB.toFixed(3)}; floorH = 3.0; fv = fract(ybk / 3.0); row = floor(ybk / 3.0);
            mx = 0.0; my0 = 0.0; my1 = 0.0; storefront = 0.0; bal = 0.0; fin = 0.0; cornice = 0.0; panel = 0.0; brick = 0.0;
            win = side * step(0.0, ybk); bPane = vec2(col, row) + cq;
          }
          float dist = length(vWPos - cameraPosition);
          float detail = (1.0 - smoothstep(0.25, 0.6, max(aw, ah))) * (1.0 - smoothstep(600.0, 1400.0, dist));
          float avgF = (1.0 - 2.0*mx) * (1.0 - my0 - my1) * (1.0 - blindW);
          bWin = mix(avgF * side * 0.85, win, detail);
          ${style <= 1 ? `// v35 : tours moins répétitives : étages techniques (grilles de ventilation) tous les 10 à 18 étages,
          // couronnement technique sous l'acrotère ; vitres plus ou moins sales (coulures de pluie, dépôt en bas de vitre)
          if (vSize.y > 40.0 && side > 0.5 && storefront < 0.5) {
            float per = 10.0 + floor(fract(bseed * 3.37) * 9.0);
            bMech = step(per - 0.5, mod(row + 2.0 + floor(bseed * 5.0), per)) * step(3.0, row) * (1.0 - topCut) * step(0.0, yb);
            bMech = max(bMech, step(vSize.y - 0.65 - 1.1 - floorH, yb) * (1.0 - topCut) * step(0.5, fract(bseed * 7.1)));
            bWin *= 1.0 - bMech; win *= 1.0 - bMech;
            float streak = smoothstep(0.5, 0.95, vn2(vec2(u * 3.3 + cq.x, yb * 0.045 + cq.y)));
            float low = 1.0 - smoothstep(my0, my0 + 0.3, fv);
            bDirt = clamp(streak * 0.7 + low * 0.45 * vn2(vec2(u * 1.7, row)) + 0.15 * bh(bPane + 2.7), 0.0, 1.0) * mix(0.5, 1.0, fract(bseed * 4.3));
          }` : ''}
          #ifdef BLD_TEX
          {
            float roofF = step(0.5, n.y);
            float lay = roofF > 0.5 ? ${style === 4 ? 'float(' + "BLDM_BAC" + ')' : 'float(BLDM_GRAV)'} : bmat;
            vec4 mp = uMatP[int(lay + 0.5)];
            vec2 tuv = roofF > 0.5 ? vWPos.xz / mp.x : vec2(u + bseed * 37.0, -yb) / mp.x;
            vec4 ta = texture(uBldA, vec3(tuv, lay));
            vec4 tn = texture(uBldN, vec3(tuv, lay));
            vec3 roofC = vec3(0.30, 0.30, 0.31) * (0.78 + 0.4 * bh(cq + 3.7)) * mix(vec3(1.0), vec3(1.06, 1.0, 0.92), step(0.6, bh(cq + 1.3)));   // toits : gravier plus sombre, varié d'un immeuble à l'autre
            roofC *= 1.0 + 0.9 * kitN;   // v43 : toits des immeubles à façade réelle (pas de dalle posée par-dessus)
            vec3 tintC = roofF > 0.5 ? roofC : wallCol;
            vec3 texC = mix(ta.rgb, tintC * ta.rgb / max(mp.z, 0.05), mp.y);
            texC *= mix(1.0, tn.a, 0.85);
            ${style === 1 || style === 3 ? `
            // chaînes d'angle en pierre et encadrements de fenêtres clairs sur les façades enduites
            if (roofF < 0.5 && bmat < 1.5 && detail > 0.02) {
              float qOn = step(0.62, fract(bseed * 5.7));
              float qd = min(u, wallW - u), crs = floor(yb / 0.33), qlen = mod(crs, 2.0) < 0.5 ? 0.6 : 0.36;
              float quoin = qOn * step(qd, qlen) * step(0.0, yb) * (1.0 - topCut);
              if (quoin > 0.5) {
                vec2 suv = vec2(u * 1.3 + crs * 0.37, -yb) / uMatP[BLDM_PIERRE].x;
                ta = texture(uBldA, vec3(suv, float(BLDM_PIERRE))); tn = texture(uBldN, vec3(suv, float(BLDM_PIERRE)));
                float jnt = 1.0 - step(0.025, fract(yb / 0.33)) + step(qlen - 0.02, qd);
                texC = ta.rgb * vec3(0.98, 0.95, 0.9) * mix(1.0, 0.72, clamp(jnt, 0.0, 1.0)) * mix(1.0, tn.a, 0.85);
              }
              float fOn = step(0.55, fract(bseed * 11.3));
              float pu2 = fu * cw, pv2 = fv * floorH, wx0 = mx * cw, wx1 = (1.0 - mx) * cw, wy0 = my0 * floorH, wy1 = (1.0 - my1) * floorH;
              float band = fOn * step(wx0 - 0.15, pu2) * step(pu2, wx1 + 0.15) * step(wy0 - 0.15, pv2) * step(pv2, wy1 + 0.15) * (1.0 - win) * step(0.0, yb) * (1.0 - topCut) * (1.0 - storefront) * (1.0 - blindW);
              texC = mix(texC, min(texC * 1.16 + 0.03, vec3(1.0)), band);
            }` : ''}
            // arêtes adoucies : liseré clair sur les angles (arête usée qui accroche la lumière), pied de mur plus sombre
            if (roofF < 0.5) { float qd2 = min(u, wallW - u); texC *= 1.0 + 0.12 * (1.0 - smoothstep(0.0, 0.08, qd2)) * clamp(detail * 1.5, 0.0, 1.0); texC *= 1.0 - 0.12 * (1.0 - smoothstep(0.0, 0.5, yb + 0.65)); }
            float kk = 1.0 - bWin;
            diffuseColor.rgb = mix(diffuseColor.rgb, texC, kk);
            bRough = tn.b;
            vec2 nxy = tn.rg * 2.0 - 1.0;
            bTN = vec3(nxy, sqrt(max(0.0, 1.0 - dot(nxy, nxy))));
            bNw = roofF > 0.5 ? vec3(0.0, 1.0, 0.0) : (ux > 0.5 ? vec3(sign(n.x), 0.0, 0.0) : vec3(0.0, 0.0, sign(n.z)));
            bT = roofF > 0.5 ? vec3(1.0, 0.0, 0.0) : (ux > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0));
            bB = roofF > 0.5 ? vec3(0.0, 0.0, -1.0) : vec3(0.0, 1.0, 0.0);
            bTexK = kk * clamp(detail * 1.4, 0.0, 1.0);
            // appuis, linteaux et tableaux de fenêtres (maisons, immeubles, commerces)
            ${style === 1 || style === 2 || style === 3 ? `
            if (side > 0.5 && detail > 0.02 && storefront < 0.5 && kitN < 0.5) {
              float wx0 = mx * cw, wx1 = (1.0 - mx) * cw, wy0 = my0 * floorH, wy1 = (1.0 - my1) * floorH;
              float pu = fu * cw, pv = fv * floorH;
              float okR = step(0.0, yb) * (1.0 - topCut) * (1.0 - blindW);
              float inC = step(wx0 - 0.07, pu) * step(pu, wx1 + 0.07);
              float sill = inC * step(wy0 - 0.075, pv) * step(pv, wy0) * okR;
              float sillSh = step(wx0 - 0.05, pu) * step(pu, wx1 + 0.05) * step(wy0 - 0.3, pv) * step(pv, wy0 - 0.075) * okR * (1.0 - (wy0 - 0.075 - pv) / 0.225);
              float masonry = step(abs(bmat - float(BLDM_BRIQUE)), 0.5) + step(abs(bmat - float(BLDM_BRIQUECL)), 0.5) + step(abs(bmat - float(BLDM_MOEL)), 0.5);
              float lint = step(wx0 - 0.12, pu) * step(pu, wx1 + 0.12) * step(wy1, pv) * step(pv, wy1 + 0.18) * okR * (1.0 - win);
              vec3 stoneC = vec3(0.80, 0.77, 0.71) * (0.93 + 0.1 * bh(vec2(col, row) + cq));
              diffuseColor.rgb = mix(diffuseColor.rgb, stoneC, sill * detail);
              diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * 1.06, stoneC, masonry), lint * detail * mix(0.5, 1.0, masonry));
              diffuseColor.rgb *= 1.0 - 0.32 * sillSh * detail;
              bTN = mix(bTN, normalize(vec3(0.0, 0.85, 0.53)), sill);
              bRough = mix(bRough, 0.7, sill + lint);
            }` : ''}
          }
          #endif
          // bandeau sombre par étage (style verre)
          ${style === 0 ? 'float band = step(0.9, fv) * side; diffuseColor.rgb *= 1.0 - band*0.25*detail;' : ''}
          // brique, panneaux colorés, bandeaux, balcons, ailettes
          #ifndef BLD_TEX
          if (brick > 0.5) { float by = yb / 0.075, bxb = u / 0.21 + step(1.0, mod(by, 2.0)) * 0.5; float mortar = max(step(0.86, fract(by)), step(0.93, fract(bxb))); diffuseColor.rgb *= mix(vec3(1.08, 0.72, 0.6), vec3(1.25, 1.15, 1.05), mortar * detail) * (0.92 + 0.16 * bh(floor(vec2(bxb, by))) * detail); }
          #endif
          ${style === 3 ? `{ float shL = step(mx - 0.13, fu) * step(fu, mx - 0.01), shR = step(1.0 - mx + 0.01, fu) * step(fu, 1.0 - mx + 0.13);
            float inRow = step(my0, fv) * step(fv, 1.0 - my1) * side * (1.0 - topCut) * step(0.0, yb) * (1.0 - blindW);
            vec3 shc = bseed < 0.25 ? vec3(0.16, 0.3, 0.2) : bseed < 0.5 ? vec3(0.2, 0.28, 0.42) : bseed < 0.75 ? vec3(0.42, 0.28, 0.18) : vec3(0.75, 0.75, 0.72);
            float slat = 0.85 + 0.15 * step(0.5, fract(fv * 18.0));
            diffuseColor.rgb = mix(diffuseColor.rgb, shc * slat, (shL + shR) * inRow * detail * step(0.35, fract(bseed * 7.3)));
            float frame = win * (1.0 - step(mx + 0.025, fu) * step(fu, 1.0 - mx - 0.025) * step(my0 + 0.03, fv) * step(fv, 1.0 - my1 - 0.03));
            hFrame = frame * detail; }` : ''}
          ${style === 4 ? 'diffuseColor.rgb *= 0.9 + 0.12 * smoothstep(0.35, 0.65, abs(fract(u / 0.55) - 0.5) * 2.0) * detail * side;' : ''}
          if (panel > 0.5) diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.75, 0.82, 0.9), vec3(1.05, 0.95, 0.8), bh(vec2(col, bseed))), 0.6 * detail);
          diffuseColor.rgb *= 1.0 - cornice * side * 0.18 * detail;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.08, 0.09), (bal + fin * 0.85) * side * detail * (1.0 - roofN(n)));
          // enduit irrégulier et salissures (pied de façade, coulures sous l'acrotère) : la façade n'est plus uniforme
          { vec2 wp = vec2(u, yb); float nz = vn2(wp * 0.33 + cq * 0.01) * 0.6 + vn2(wp * 1.9) * 0.4;
            #ifndef BLD_TEX
            diffuseColor.rgb *= mix(1.0, 0.9 + 0.15 * nz, side * detail * (1.0 - bWin));
            #else
            diffuseColor.rgb *= mix(1.0, 0.94 + 0.1 * vn2(wp * 0.21 + cq * 0.013), side * (1.0 - bWin));
            #endif
            float grime = (1.0 - smoothstep(0.0, 1.4, yb)) * 0.16 + smoothstep(vSize.y - 4.0, vSize.y - 1.0, yb) * 0.12 * vn2(vec2(u * 0.9, 3.0));
            diffuseColor.rgb *= 1.0 - grime * side * detail; }
          ${style === 1 || style === 2 || style === 3 ? `// v29 : coulures sous les appuis de fenêtres (pluie), plus marquées au milieu
          { float pu3 = fu * cw, pv3 = fv * floorH, wx0 = mx * cw, wx1 = (1.0 - mx) * cw, wy0 = my0 * floorH;
            float under = step(wx0 + 0.04, pu3) * step(pu3, wx1 - 0.04) * step(pv3, wy0) * step(wy0 - 1.4, pv3) * (1.0 - blindW);
            float stk = under * (1.0 - (wy0 - pv3) / 1.4) * (0.35 + 0.65 * vn2(vec2(u * 6.0, row * 3.1 + cq.x))) * step(0.0, yb) * (1.0 - topCut);
            diffuseColor.rgb *= 1.0 - 0.15 * stk * side * detail * (1.0 - bWin) * (1.0 - storefront); }` : ''}
          ${style === 3 ? `// v35 : maisons : remontées d'humidité au pied du mur (lisière irrégulière), traînées verdâtres sous l'égout
          { float wallK = side * detail * (1.0 - bWin) * (1.0 - storefront);
            float dl = 0.35 + 0.55 * vn2(vec2(u * 0.9, 1.7 + cq.x));
            float damp = 1.0 - smoothstep(dl, dl + 0.25, yb + 0.65);
            diffuseColor.rgb *= mix(vec3(1.0), vec3(0.8, 0.82, 0.76), damp * wallK);
            float eav = smoothstep(vSize.y - 2.6, vSize.y - 0.8, yb + 0.65) * (1.0 - topCut * 0.0);
            float alg = eav * smoothstep(0.45, 0.85, vn2(vec2(u * 2.2 + cq.y, yb * 0.22))) * (0.4 + 0.6 * bh(cq + 9.1));
            diffuseColor.rgb *= mix(vec3(1.0), vec3(0.84, 0.87, 0.8), alg * wallK); }` : ''}
          // toit
          float roof = step(0.5, n.y);
          #ifndef BLD_TEX
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.26,0.26,0.27) * (0.8 + 0.4 * bh(floor(vCenter.xz + 0.5))), roof*0.85);
          #endif
          ${style <= 1 ? `if (bMech > 0.5) { float sl = step(0.45, fract(fv * 16.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.51, 0.52) * (0.6 + 0.4 * sl), detail * 0.9 + 0.1); }` : ''}
          vec3 glassC = mix(vec3(0.07,0.09,0.11), vec3(0.18,0.22,0.27), bh(vec2(col,row)+cq));
          ${style === 0 ? `glassC = mix(glassC, diffuseColor.rgb*0.45, 0.55);
          { float gt = fract(bseed * 9.17); vec3 tint = gt < 0.3 ? vec3(0.09, 0.15, 0.16) : gt < 0.5 ? vec3(0.16, 0.12, 0.08) : gt < 0.75 ? vec3(0.10, 0.12, 0.15) : vec3(0.2, 0.24, 0.28);
            glassC = mix(glassC, tint, 0.5) * (0.9 + 0.2 * bh(bPane * 1.31)); }   // v35 : teinte de verre propre à chaque tour (vert d'eau, bronze, gris, argent), vitres légèrement différentes` : ''}
          ${style <= 1 ? 'glassC = mix(glassC, glassC * 0.85 + vec3(0.05, 0.048, 0.042), bDirt * 0.6);' : ''}
          vec3 wallPre = diffuseColor.rgb;
          diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - uWet*0.25), glassC, bWin);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92), hFrame); bWin *= 1.0 - hFrame;
          // (embrasures : voir plus bas, après l'éclairage intérieur)
          // éclairage nocturne
          float hl = bh(vec2(col*1.7 + row*13.1, row) + cq*0.37);
          ${style <= 1 ? `if (vSize.y > 40.0) { float hz = bh(vec2(floor(col / 4.0) * 3.1 + row * 7.7, row) + cq * 0.53), flr = bh(vec2(row * 1.3, 5.0) + cq); hl = ((flr < 0.25 ? 0.97 : hz) * 0.88 + hl * 0.12) * 0.62; }   // v34 : bureaux allumés par plateaux entiers, étages éteints` : ''}
          float litThr = mix(0.1, 0.42, bseed) + storefront*0.5;   // v29 : moins de fenêtres allumées (plus crédible la nuit)
          float lit = step(hl, litThr) * win;
          float wt = bh(vec2(row,col)+3.1); vec3 warm = wt < 0.55 ? vec3(1.0,0.72,0.42) : wt < 0.8 ? vec3(1.0,0.86,0.66) : wt < 0.95 ? vec3(0.72,0.84,1.0) : vec3(0.45,0.6,1.0);
          bLit = warm * lit * mix(0.25, 1.05, bh(vec2(col,row)*0.71)) * uNight * detail
               + warm * avgF * side * litThr * 0.32 * uNight * (1.0 - detail);
          // pièces derrière les fenêtres (« interior mapping ») : vraie profondeur selon l'angle de vue,
          // murs, sol, plafond, meubles, rideaux et stores ; reflet du ciel plus fort en incidence rasante
          ${style !== 4 ? `
          if (detail > 0.02 && win > 0.01 && storefront < 0.5 && side > 0.5) {
            vec3 V = normalize(vWPos - cameraPosition);
            vec3 tt = ux > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
            vec3 nn = ux > 0.5 ? vec3(sign(n.x), 0.0, 0.0) : vec3(0.0, 0.0, sign(n.z));
            vec3 d = vec3(dot(V, tt), V.y, max(dot(V, -nn), 0.05));
            float rw = cw, rh = floorH, rd = cw * ${style === 0 ? '1.7' : '1.15'};
            float px = fu * rw, py = fv * rh;
            float tx = d.x > 0.0 ? (rw - px) / max(d.x, 1e-4) : px / max(-d.x, 1e-4);
            float ty = d.y > 0.0 ? (rh - py) / max(d.y, 1e-4) : py / max(-d.y, 1e-4);
            float tz = rd / d.z;
            float tm = min(tx, min(ty, tz));
            vec3 hp = vec3(px, py, 0.0) + d * tm;
            float rnd = bh(vec2(col * 3.1 + row, row * 7.7) + cq);
            vec3 wallC = mix(vec3(0.78, 0.72, 0.62), vec3(0.6, 0.66, 0.72), step(0.5, rnd)) * (0.75 + 0.3 * fract(rnd * 13.7));
            vec3 ic = wallC * 0.8;
            if (tm == tz) {
              ic = wallC;
              float furn = step(0.12, hp.x / rw) * step(hp.x / rw, 0.5 + 0.35 * fract(rnd * 5.1)) * step(hp.y, rh * (0.28 + 0.25 * fract(rnd * 3.3)));
              float frameP = step(0.6, fract(rnd * 7.3)) * step(0.55, hp.x / rw) * step(hp.x / rw, 0.8) * step(rh * 0.45, hp.y) * step(hp.y, rh * 0.7);
              ic = mix(ic, vec3(0.26, 0.18, 0.12) * (0.8 + 0.4 * fract(rnd * 9.0)), furn);
              ic = mix(ic, vec3(0.2, 0.32, 0.45) * (0.6 + 0.8 * fract(rnd * 17.0)), frameP);
            } else if (tm == ty) {
              ic = d.y > 0.0 ? vec3(0.88, 0.87, 0.84) : mix(vec3(0.36, 0.25, 0.16), vec3(0.46, 0.45, 0.43), step(0.6, fract(rnd * 2.3)));
            }
            ic *= 1.0 - 0.45 * clamp(hp.z / rd, 0.0, 1.0);
            float cur = fract(rnd * 31.7);
            float curtain = cur < 0.35 ? 1.0 - step(0.16 + 0.12 * cur, fu) * step(fu, 0.84 - 0.12 * cur) : 0.0;
            float blind = cur > 0.8 ? step(1.0 - my1 - (cur - 0.8) * 3.0, fv) * (0.8 + 0.2 * step(0.5, fract(fv * 36.0))) : 0.0;
            ic = mix(ic, mix(vec3(0.86, 0.83, 0.75), vec3(0.52, 0.4, 0.32), step(0.2, cur)), max(curtain, blind));
            float lampK = 0.45 + 0.75 * (1.0 - smoothstep(0.0, 0.75, length(vec2(hp.x / rw - 0.5, hp.z / rd - 0.45) * vec2(1.0, 1.3))));   // v29 : plafonnier, pénombre dans les coins
            lampK *= mix(0.7, 1.15, clamp(hp.y / rh, 0.0, 1.0));
            vec3 roomL = ic * ((1.0 - uNight) * 0.085 + lit * uNight * 0.9 * warm * lampK);
            float fres = 0.3 + 0.7 * pow(1.0 - d.z, 3.0);
            float k = win * detail * (1.0 - fres * 0.65) * (1.0 - smoothstep(160.0, 380.0, dist));
            bLit = mix(bLit, roomL, k);
            diffuseColor.rgb *= 1.0 - 0.35 * k;
          }` : ''}
          // fenêtres en retrait (parallaxe) : la vitre est 16 à 22 cm derrière la façade ; selon l'angle de vue,
          // on voit le tableau latéral, la voussure ombrée ou l'appui à la place d'une partie de la vitre
          ${style === 1 || style === 2 || style === 3 ? `
          if (side > 0.5 && detail > 0.02 && storefront < 0.5 && win > 0.5 && kitN < 0.5) {
            vec3 Vr = normalize(vWPos - cameraPosition);
            vec3 tr = ux > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
            vec3 nr = ux > 0.5 ? vec3(sign(n.x), 0.0, 0.0) : vec3(0.0, 0.0, sign(n.z));
            float dzr = max(dot(Vr, -nr), 0.08);
            float depR = ${style === 3 ? '0.16' : '0.22'};
            vec2 offR = vec2(dot(Vr, tr), Vr.y) / dzr * depR;
            float pu = fu * cw + offR.x, pv = fv * floorH + offR.y;
            float wx0 = mx * cw, wx1 = (1.0 - mx) * cw, wy0 = my0 * floorH, wy1 = (1.0 - my1) * floorH;
            float insideR = step(wx0, pu) * step(pu, wx1) * step(wy0, pv) * step(pv, wy1);
            if (insideR < 0.5) {
              float topS = step(wy1, pv), botS = step(pv, wy0);
              float shR = topS > 0.5 ? 0.42 : (botS > 0.5 ? 0.92 : 0.66);
              float kR = clamp(detail * 1.5, 0.0, 1.0);
              diffuseColor.rgb = mix(diffuseColor.rgb, wallPre * shR, kR);
              bWin *= 1.0 - kR; bLit *= 1.0 - kR; hFrame = 0.0;
            } else {
              // ombre portée de la voussure sur le haut de la vitre
              diffuseColor.rgb *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.25, wy1 - pv)) * detail;
            }
          }` : ''}
          // vitrines : intérieur éclairé (rayonnages, produits) visible de jour comme de nuit
          if (storefront > 0.5) {
            bShop = win * detail;
            // intérieur de boutique : présentoir bas, rayonnages, plafond avec spots
            float sx = fu * 9.0, sy = fv;
            float prod = bh(vec2(floor(sx), floor(sy * 4.0)) + cq), p2 = fract(prod * 7.31);
            // v29 : emballages aux couleurs réalistes (blancs, cartons, noirs, quelques couleurs vives) plutôt qu'un arc-en-ciel
            vec3 pc = p2 < 0.3 ? vec3(0.8, 0.79, 0.76) : p2 < 0.5 ? vec3(0.55, 0.42, 0.28) : p2 < 0.62 ? vec3(0.12, 0.12, 0.13) : p2 < 0.74 ? vec3(0.62, 0.14, 0.1) : p2 < 0.84 ? vec3(0.12, 0.26, 0.48) : p2 < 0.92 ? vec3(0.78, 0.62, 0.14) : vec3(0.18, 0.42, 0.2);
            pc *= 0.5 + 0.3 * fract(prod * 13.7);
            float iw = 0.12 + 0.25 * fract(prod * 5.3), ih = 0.25 + 0.5 * fract(prod * 7.9);
            float shelfLine = step(0.92, fract(sy * 4.0));
            float item = step(iw, fract(sx)) * step(fract(sx), 1.0 - iw) * step(0.12, fract(sy * 4.0)) * step(fract(sy * 4.0), 0.12 + ih) * step(sy, 0.72);
            float spot = (1.0 - smoothstep(0.0, 0.08, length(vec2(fract(fu * 3.0) - 0.5, (sy - 0.78) * 3.0)))) * step(0.7, sy);
            item *= 1.0 - lobby; pc = mix(pc, vec3(0.5, 0.45, 0.4), lobby);
            vec3 back = mix(vec3(0.13, 0.12, 0.11), vec3(0.3, 0.27, 0.23), lobby) * (0.6 + 0.4 * smoothstep(0.0, 0.7, sy));   // fond de boutique / hall éclairé
            vec3 inter = mix(back, pc, item) * (1.0 - shelfLine * 0.5) + vec3(1.0, 0.92, 0.75) * spot * 0.9;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.035, 0.04), win * detail);
            bLit = mix(bLit, inter * win * (0.18 + 0.75 * uNight), detail);
          }
        }`)
      .replace('#include <roughnessmap_fragment>', `${(!safe && typeof window !== 'undefined' && window.__invisBld) ? 'discard;\n' : ''}#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, bRough, bTexK > 0.0 ? 1.0 : 0.0);
        roughnessFactor = mix(mix(roughnessFactor * (1.0 - uWet*0.45), 0.08 + 0.1 * bDirt * (1.0 - uWet * 0.6), bWin), 0.06, bShop);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(mix(metalnessFactor, ${style === 0 ? '0.85' : '0.55'}, bWin), 0.3, bShop);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += bLit * 0.8;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        ${style <= 1 && !safe ? `// v35 : les vitres reflètent aussi les immeubles d'en face (silhouettes et fenêtres, éclairées la nuit),
        // plus seulement le ciel ; d'autant moins qu'on monte dans la tour (on voit alors par-dessus les voisins)
        if (bWin > 0.3 && side0 > 0.5) {
          vec3 Rw = inverseTransformDirection(reflect(-geometry.viewDir, geometry.normal), viewMatrix);
          float az = (atan(Rw.z, Rw.x) * 3.1831 + 10.0) * 1.6, sec = floor(az), fa = fract(az);
          float hh = bh(vec2(sec, 3.7) + floor(vCenter.xz / 40.0));
          float hz = (hh < 0.2 ? -1.0 : mix(0.07, 0.6, hh)) * (1.0 - smoothstep(25.0, 230.0, vWPos.y));
          float inB = step(0.0, Rw.y) * (1.0 - smoothstep(hz - 0.012, hz + 0.012, Rw.y)) * step(0.03, fa) * step(fa, 0.97);
          float kN = inB * bWin * (1.0 - smoothstep(450.0, 900.0, length(vWPos - cameraPosition)));
          if (kN > 0.001) {
            float wc = floor(fa * 7.0), wr = floor(Rw.y * 42.0);
            float wg = step(0.28, fract(fa * 7.0)) * step(0.32, fract(Rw.y * 42.0));
            wg = mix(0.48, wg, 1.0 - smoothstep(0.12, 0.4, max(fwidth(fa * 7.0), fwidth(Rw.y * 42.0))));
            vec3 fc = mix(vec3(0.40, 0.42, 0.45), vec3(0.56, 0.51, 0.44), bh(vec2(sec, 1.0)));
            float lumS = dot(reflectedLight.indirectSpecular, vec3(0.3, 0.59, 0.11));
            reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, fc * (1.0 - 0.5 * wg) * lumS * 0.7, kN);
            float litN = wg * step(0.62, bh(vec2(wc + sec * 7.0, wr)));
            totalEmissiveRadiance += vec3(1.0, 0.78, 0.5) * litN * uNight * kN * 0.22;
          }
        }` : ''}
        #ifdef BLD_TEX
        { float kq = (1.0 - bWin) * step(0.001, bTexK + (1.0 - side0)); reflectedLight.indirectSpecular *= 1.0 - 0.7 * kq; reflectedLight.directSpecular *= 1.0 - 0.6 * kq; }
        #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${style <= 1 && !safe ? 'if (bWin > 0.3) { float facing = abs(dot(normal, normalize(vViewPosition))); normal = normalize(normal + vec3(bh(bPane) - 0.5, bh(bPane + 7.13) - 0.5, 0.0) * ' + (style === 0 ? '0.07' : '0.04') + ' * bWin * smoothstep(0.2, 0.6, facing)); }   // v34 : chaque vitre reflète un peu différemment (verre jamais parfaitement plan)' : ''}
        #ifdef BLD_TEX
        if (bTexK > 0.001) { vec3 Nw = normalize(bT * bTN.x + bB * bTN.y + bNw * bTN.z); vec3 Nv = normalize((viewMatrix * vec4(Nw, 0.0)).xyz); normal = normalize(mix(normal, Nv, bTexK)); }
        #endif`);
    if (TX) sh.fragmentShader = sh.fragmentShader.replace(/BLDM_GRAV/g, BLD_MAT.gravier).replace(/BLDM_BAC/g, BLD_MAT.bac_acier).replace(/BLDM_BRIQUECL/g, BLD_MAT.brique_cl).replace(/BLDM_BRIQUE/g, BLD_MAT.brique).replace(/BLDM_MOEL/g, BLD_MAT.moellons).replace(/BLDM_PIERRE/g, BLD_MAT.pierre);
  };
  m.extensions = { derivatives: true };
  m.customProgramCacheKey = () => (safe ? 'bldS' : 'bld') + style + (!safe && BldTex.enabled ? 't' : '');
  m.userData.bldStyle = style; m.userData.bldSafe = !!safe;
  return m;
}

/* ------------------------- ciel ------------------------- */
const SKY_GLSL = `
  varying vec3 vDir;
  uniform vec3 uSun; uniform float uCloud; uniform float uTime; uniform float uRain; uniform float uHQ;
  float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
  float h2(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
  float fb(vec2 p){ float a=0.0, m=0.5; for(int i=0;i<5;i++){ a+=n2(p)*m; p=p*2.07+vec2(1.7,9.2); m*=0.5; } return a; }
  float fb3(vec2 p){ float a=0.0, m=0.5; for(int i=0;i<3;i++){ a+=n2(p)*m; p=p*2.11+vec2(5.1,1.3); m*=0.5; } return a; }
  void main(){
    vec3 d = normalize(vDir);
    float sunH = uSun.y;
    float day = smoothstep(-0.18, 0.22, sunH);
    float night = 1.0 - smoothstep(-0.2, 0.05, sunH);
    // dégradé atmosphérique : zénith profond, voile blanc près de l'horizon
    vec3 zen = mix(vec3(0.010,0.016,0.042), vec3(0.19,0.38,0.70), day);   // v61 : bleu de ciel de photo (moins saturé, plus clair)
    vec3 hor = mix(vec3(0.045,0.055,0.09), vec3(0.74,0.82,0.90), day);
    float setF = exp(-abs(sunH)*6.0) * smoothstep(-0.3, 0.02, sunH);
    vec2 sd2 = normalize(uSun.xz + 1e-4);
    float tow = pow(max(dot(normalize(d.xz + 1e-4), sd2), 0.0), 3.0);
    hor = mix(hor, vec3(1.0,0.50,0.24), setF*(0.35+0.65*tow));
    zen = mix(zen, vec3(0.22,0.20,0.36), setF*0.4);
    float el = max(d.y, 0.0);
    vec3 c = mix(hor, zen, pow(el, 0.45));
    c = mix(c, hor * 1.08 + vec3(0.03) * day, exp(-el * 14.0) * 0.6);                 // voile de brume au ras de l'horizon
    c += vec3(1.0,0.55,0.28) * exp(-el * 7.0) * night * (0.10 + 0.12 * uCloud);   // halo orangé de la ville la nuit (renvoyé par les nuages)   // halo orangé de la ville la nuit
    float sd = max(dot(d, uSun), 0.0);
    float sunVis = smoothstep(-0.05, 0.05, sunH);
    c += vec3(1.0,0.93,0.78) * smoothstep(0.99955, 0.9997, sd) * 18.0 * sunVis * (1.0 - uCloud*0.9);   // disque solaire net
    c += vec3(1.0,0.78,0.52) * (pow(sd, 12.0) * 0.32 + pow(sd, 120.0) * 0.6) * day * (1.0 - uCloud*0.6);   // halo (diffusion de Mie)
    c += vec3(1.0,0.5,0.25) * pow(sd, 4.0) * setF * 0.35;
    // étoiles (scintillement léger)
    vec3 sp = floor(d * 380.0);
    float st = step(0.9972, h3(sp)) * night * smoothstep(0.0, 0.25, d.y) * (1.0 - uCloud);
    c += vec3(st) * (0.5 + h3(sp+1.0)) * (0.75 + 0.25 * sin(uTime * 3.0 + h3(sp) * 40.0));
    // lune et son halo
    vec3 moon = normalize(-uSun + vec3(0.0,0.25,0.0));
    float md = dot(d, moon);
    c += vec3(0.85,0.88,1.0) * smoothstep(0.9993, 0.9996, md) * night * (0.85 + 0.15 * n2(d.xz * 900.0));
    c += vec3(0.25,0.3,0.45) * pow(max(md, 0.0), 60.0) * night * 0.35;
    // nuages : cumulus éclairés par le soleil (fond gris, bords lumineux) + voile de cirrus en altitude
    if (d.y > 0.0) {
      vec2 uv = d.xz / (d.y + 0.12) * 1.3 + vec2(uTime*0.004, uTime*0.0015);
      vec2 wp = uv + 0.35 * vec2(n2(uv * 0.7), n2(uv * 0.7 + 4.0));
      float cl = fb(wp);
      float cov = mix(0.60, 0.28, uCloud);
      float m = smoothstep(cov, cov + 0.22, cl) * smoothstep(0.0, 0.12, d.y);
      float toward = uHQ > 0.5 ? fb3(wp + sd2 * 0.09) : cl - 0.05;   // (qualité Basse : éclairage simplifié)                       // densité vers le soleil : épaisseur traversée
      float lit = clamp(0.62 + (cl - toward) * 3.2, 0.25, 1.15);
      vec3 sunC = mix(vec3(1.0,0.97,0.92), vec3(1.0,0.62,0.38), setF);
      vec3 base = mix(vec3(0.04,0.05,0.07), mix(vec3(0.50,0.54,0.62), vec3(0.42,0.36,0.42), setF), day);
      vec3 cc = mix(base, sunC * mix(0.06, 1.0, day), lit * 0.85);
      cc += sunC * pow(sd, 8.0) * (1.0 - m) * 1.2 * day;          // liseré argenté côté soleil
      cc *= mix(1.0, 0.62, uCloud) * mix(1.0, 0.78, smoothstep(0.55, 0.95, cl));
      c = mix(c, cc, m * 0.95);
      if (uHQ > 0.5) {
      vec2 cu = d.xz / (d.y + 0.35) * vec2(0.9, 2.0) + vec2(uTime * 0.002, 0.0);
      float ci = smoothstep(0.55, 0.85, fb3(cu)) * smoothstep(0.05, 0.3, d.y) * (1.0 - m) * (1.0 - uCloud * 0.7);
      c = mix(c, mix(vec3(0.05,0.06,0.08), mix(vec3(0.95,0.96,1.0), vec3(1.0,0.7,0.5), setF), day), ci * 0.22);
      }
    }
    c = mix(c, c*0.55 + vec3(0.06)*day, uRain*0.6);
    if (d.y < 0.0) c = mix(hor, hor*0.5, min(-d.y*3.0, 1.0));
    gl_FragColor = vec4(c, 1.0);
  }`;
function makeSky(radius) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: new THREE.Vector3(0, 1, 0) }, uCloud: { value: 0.2 }, uTime: U.time, uRain: { value: 0 }, uHQ: { value: 1 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = vec4(p.xy, p.w*0.99995, p.w); }`,
    fragmentShader: SKY_GLSL, side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return mesh;
}
/* couleur d'horizon calculée côté CPU (brouillard) */
function skyHorizonColor(sunH, cloud, rain, out) {
  const day = smooth(-0.18, 0.22, sunH);
  let r = lerp(0.085, 0.70, day), g = lerp(0.075, 0.80, day), b = lerp(0.1, 0.90, day);
  const setF = Math.exp(-Math.abs(sunH) * 7) * smooth(-0.3, 0.02, sunH) * 0.45;
  r = lerp(r, 1.0, setF); g = lerp(g, 0.52, setF); b = lerp(b, 0.26, setF);
  const k = lerp(1, 0.62, cloud * 0.6 + rain * 0.4);
  const grey = (r + g + b) / 3;
  r = lerp(r, grey, rain * 0.6) * k; g = lerp(g, grey, rain * 0.6) * k; b = lerp(b, grey, rain * 0.6) * k;
  out.setRGB(r, g, b);
  return out;
}

/* environnement d'une pièce éclairée (intérieurs) : plafond clair, murs crème, sol plus sombre */
function makeRoomCube() {
  const N = 16, faces = [];
  const dirs = [(u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]];
  for (let f = 0; f < 6; f++) {
    const c = makeCanvas(N, N), g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const [dx, dy, dz] = dirs[f](2 * (x + 0.5) / N - 1, 2 * (y + 0.5) / N - 1), L = Math.hypot(dx, dy, dz), ny = dy / L;
      const k = ny > 0 ? lerp(0.62, 0.95, ny) : lerp(0.55, 0.28, -ny), o = (y * N + x) * 4;
      d[o] = 255 * k; d[o + 1] = 245 * k; d[o + 2] = 228 * k; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0); faces.push(c);
  }
  const t = new THREE.CubeTexture(faces); t.encoding = THREE.sRGBEncoding; t.needsUpdate = true; return t;
}
/* cubemap d'environnement calculée sur CPU (reflets PBR compatibles avec tous les GPU) */
/* v29 : panorama de ville réel (HDRI CC0) pour les reflets : immeubles autour de l'horizon, ciel du jeu au-dessus */
const EnvPano = {
  data: null, w: 0, h: 0, lin: null,
  init() {
    if (HEADLESS || typeof ENV_CITY === 'undefined' || typeof Image === 'undefined') return;
    this.lin = new Float32Array(256); for (let i = 0; i < 256; i++) this.lin[i] = Math.pow(i / 255, 2.2);
    const im = new Image();
    im.onload = () => { try { const c = makeCanvas(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0); this.data = g.getImageData(0, 0, im.width, im.height).data; this.w = im.width; this.h = im.height; if (typeof Game !== 'undefined') Game.envKey = null; } catch (e) { this.data = null; } };
    im.src = ENV_CITY;
  },
  /* couleur linéaire et opacité (0 = ciel) dans la direction (dx, dy, dz) */
  sample(dx, dy, dz, out) {
    const w = this.w, h = this.h, u = (Math.atan2(dx, dz) / (2 * Math.PI) + 0.5 + 0.13) % 1, v = 0.5 - Math.asin(Math.max(-1, Math.min(1, dy))) / Math.PI;
    const x = Math.min(w - 1, Math.max(0, Math.floor(u * w))), y = Math.min(h - 1, Math.max(0, Math.floor(v * h))), o = (y * w + x) * 4, d = this.data, L = this.lin;
    out[0] = L[d[o]]; out[1] = L[d[o + 1]]; out[2] = L[d[o + 2]]; out[3] = d[o + 3] / 255; out[4] = (x * 7 + y * 13) % 29;
    return out;
  },
};
const _envS = [0, 0, 0, 0, 0];
function makeSkyCube(sun, cloud, rain) {
  const N = EnvPano.data ? 96 : 64, faces = [];
  const day = smooth(-0.18, 0.22, sun.y);
  const setF = Math.exp(-Math.abs(sun.y) * 7) * smooth(-0.3, 0.02, sun.y);
  const zen = [lerp(0.004, 0.16, day), lerp(0.008, 0.36, day), lerp(0.022, 0.74, day)];
  const hor = [lerp(0.025, 0.70, day), lerp(0.04, 0.80, day), lerp(0.075, 0.90, day)];
  const gnd = [lerp(0.012, 0.16, day), lerp(0.012, 0.15, day), lerp(0.014, 0.14, day)];
  const grey = (c, k) => { const m = (c[0] + c[1] + c[2]) / 3; return [lerp(c[0], m, k), lerp(c[1], m, k), lerp(c[2], m, k)]; };
  const cz = grey(zen, cloud * 0.7), ch = grey(hor, cloud * 0.5);
  const dirs = [(u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]];
  for (let f = 0; f < 6; f++) {
    const c = makeCanvas(N, N), g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = 2 * (x + 0.5) / N - 1, v = 2 * (y + 0.5) / N - 1;
      let [dx, dy, dz] = dirs[f](u, v); const L = Math.hypot(dx, dy, dz); dx /= L; dy /= L; dz /= L;
      let r, gg, b;
      if (dy >= 0) {
        const t = Math.pow(dy, 0.5);
        r = lerp(ch[0], cz[0], t); gg = lerp(ch[1], cz[1], t); b = lerp(ch[2], cz[2], t);
        const hl = Math.hypot(dx, dz) || 1, sl = Math.hypot(sun.x, sun.z) || 1;
        const tow = Math.pow(Math.max(0, (dx * sun.x + dz * sun.z) / (hl * sl)), 3) * (1 - t);
        r = lerp(r, 1.0, setF * 0.5 * tow); gg = lerp(gg, 0.52, setF * 0.5 * tow); b = lerp(b, 0.26, setF * 0.5 * tow);
        const sd = Math.max(0, dx * sun.x + dy * sun.y + dz * sun.z);
        const glow = (Math.pow(sd, 48) * 3 + Math.pow(sd, 6) * 0.25) * day * (1 - cloud * 0.8);
        r += glow; gg += glow * 0.9; b += glow * 0.75;
      } else {
        const t = smooth(0, 0.25, -dy);
        r = lerp(ch[0] * 0.6, gnd[0], t); gg = lerp(ch[1] * 0.6, gnd[1], t); b = lerp(ch[2] * 0.6, gnd[2], t);
      }
      if (EnvPano.data && dy > -0.2) {   // immeubles réels autour de l'horizon (éclairés comme le reste de la scène)
        const e = EnvPano.sample(dx, dy, dz, _envS), wgt = e[3] * (dy > -0.03 ? 1 : smooth(-0.2, -0.03, dy));
        if (wgt > 0.002) {
          const lk = lerp(0.03, 1.05, day) * (1 - cloud * 0.25), hm = (ch[0] + ch[1] + ch[2]) / 3 || 1;
          const tr = lerp(1, ch[0] / hm, 0.45), tg = lerp(1, ch[1] / hm, 0.45), tb = lerp(1, ch[2] / hm, 0.45);
          let br = e[0] * lk * tr, bg = e[1] * lk * tg, bb = e[2] * lk * tb;
          if (day < 0.6 && e[4] < 2 && dy > -0.02) { const nl = (0.6 - day) * 1.6; br += 0.9 * nl; bg += 0.62 * nl; bb += 0.34 * nl; }   // fenêtres allumées la nuit
          r = lerp(r, br, wgt); gg = lerp(gg, bg, wgt); b = lerp(b, bb, wgt);
        }
      }
      const k = 1 - rain * 0.3;
      const o = (y * N + x) * 4;
      d[o] = Math.min(255, Math.pow(Math.max(0, r * k), 1 / 2.2) * 255); d[o + 1] = Math.min(255, Math.pow(Math.max(0, gg * k), 1 / 2.2) * 255); d[o + 2] = Math.min(255, Math.pow(Math.max(0, b * k), 1 / 2.2) * 255); d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0); faces.push(c);
  }
  const t = new THREE.CubeTexture(faces);
  t.encoding = THREE.sRGBEncoding; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
  return t;
}
