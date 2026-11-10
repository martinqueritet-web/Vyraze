/* =====================================================================
   Module 03d : voitures du monde — carrosseries paramétriques
   Chaque modèle est généré à partir de sections transversales (loft) :
   carrosserie (superellipses le long d'un profil latéral lissé),
   pavillon vitré séparé (montants, custode), passages de roues découpés,
   optiques projetées sur la carrosserie, roues complètes (pneu, jante,
   disque). Tout est fusionné dans UNE géométrie par modèle avec des
   attributs par sommet (couleur, rugosité, métal, émission, roue) :
   une voiture = un seul appel de dessin, les roues tournent et braquent
   dans le shader. Deux niveaux de détail (proche / lointain).
   ===================================================================== */

/* ---------------- interpolation monotone (pas de dépassement) ---------------- */
function pchip(pts) {
  const n = pts.length, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else { const h0 = xs[i] - xs[i - 1], h1 = xs[i + 1] - xs[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

/* ---------------- palette de matériaux par sommet ---------------- */
const _ccol = new THREE.Color();
function linRGB(hex) { _ccol.setHex(hex); return [_ccol.r, _ccol.g, _ccol.b]; }
let CMAT = null;
function carMatPalette() {
  if (CMAT) return CMAT;
  const mk = (hex, r, m, o = {}) => Object.assign({ c: linRGB(hex), r, m, p: 0, e: 0 }, o);
  CMAT = {
    paint: { c: [1, 1, 1], r: 0.3, m: 0.4, p: 1, e: 0 },
    black: mk(0x0d0d0e, 0.6, 0.0),
    gloss: mk(0x060607, 0.14, 0.25),
    seal: mk(0x080808, 0.5, 0.0),
    glass: mk(0x101820, 0.035, 0.55),
    glassD: mk(0x07090c, 0.04, 0.5),
    chrome: mk(0xd8dadc, 0.12, 1.0),
    satin: mk(0x8a8d90, 0.3, 0.9),
    rubber: mk(0x151515, 0.86, 0.0),
    rim: mk(0xc2c5c8, 0.24, 0.92),
    rimDark: mk(0x2a2c2f, 0.3, 0.85),
    steel: mk(0x6c6f72, 0.45, 0.7),
    disc: mk(0x55585b, 0.42, 0.85),
    under: mk(0x161616, 0.92, 0.0),
    head: mk(0xbfc5ca, 0.06, 0.75, { e: 1 }),
    drl: mk(0xf4f6ff, 0.2, 0.0, { e: 5 }),
    tail: mk(0x5a0606, 0.12, 0.25, { e: 2 }),
    tailDark: mk(0x2a0505, 0.1, 0.3, { e: 2 }),
    amber: mk(0x9a5408, 0.15, 0.3, { e: 3 }),
    plate: mk(0xe6e6de, 0.45, 0.05),
    plateY: mk(0xe9c43a, 0.45, 0.05),
    plateB: mk(0x1a3c9c, 0.45, 0.05),
    sign: mk(0xf4c21c, 0.4, 0.0, { e: 4 }),
    white: mk(0xe8e8e6, 0.35, 0.1),
    interior: mk(0x1c1c1e, 0.85, 0.0),
  };
  return CMAT;
}

/* ---------------- accumulateur de triangles ---------------- */
class CarAcc {
  constructor() { this.P = []; this.N = []; this.C = []; this.R = []; this.F = []; this.W = []; this.wh = [0, 0, 0, 0]; }
  vert(p, n, mt) {
    this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]);
    this.C.push(mt.c[0], mt.c[1], mt.c[2]); this.R.push(mt.r, mt.m); this.F.push(mt.p, mt.e);
    this.W.push(this.wh[0], this.wh[1], this.wh[2], this.wh[3]);
  }
  tri(a, b, c, na, nb, nc, mt) { this.vert(a, na, mt); this.vert(b, nb, mt); this.vert(c, nc, mt); }
  /* géométrie three (indexée ou non) avec un matériau unique ou une fonction par face */
  geo(g, mt, mirror = false) {
    const ng = g.index ? g.toNonIndexed() : g;
    if (!ng.attributes.normal) ng.computeVertexNormals();
    const p = ng.attributes.position.array, n = ng.attributes.normal.array, s = mirror ? -1 : 1;
    for (let t = 0; t < p.length / 9; t++) {
      const o = t * 9, m = typeof mt === 'function' ? mt(p[o] + p[o + 3] + p[o + 6], p[o + 1] + p[o + 4] + p[o + 7], p[o + 2] + p[o + 5] + p[o + 8]) : mt;
      const ord = mirror ? [0, 2, 1] : [0, 1, 2];
      for (const k of ord) { const q = o + k * 3; this.vert([s * p[q], p[q + 1], p[q + 2]], [s * n[q], n[q + 1], n[q + 2]], m); }
    }
  }
  /* grille de points P[r][c] → triangles, normales lissées sur la grille.
     wrap : la dernière colonne rejoint la première. hint(x,y,z) : direction extérieure (réorientation). */
  grid(P, mtFn, wrap = false, hint = null) {
    const R = P.length, C = P[0].length, Cq = wrap ? C : C - 1;
    const NV = []; for (let r = 0; r < R; r++) { NV.push([]); for (let c = 0; c < C; c++) NV[r].push([0, 0, 0]); }
    const fn = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
    const faces = [];
    for (let r = 0; r < R - 1; r++) for (let c = 0; c < Cq; c++) {
      const c1 = (c + 1) % C;
      const a = P[r][c], b = P[r][c1], d = P[r + 1][c], e = P[r + 1][c1];
      let n1 = fn(a, b, d), n2 = fn(b, e, d);
      let flip = false;
      if (hint) { const cx = (a[0] + e[0]) / 2, cy = (a[1] + e[1]) / 2, cz = (a[2] + e[2]) / 2, h = hint(cx, cy, cz); if ((n1[0] + n2[0]) * h[0] + (n1[1] + n2[1]) * h[1] + (n1[2] + n2[2]) * h[2] < 0) flip = true; }
      if (flip) { n1 = n1.map(v => -v); n2 = n2.map(v => -v); }
      for (const [rr, cc, nn] of [[r, c, n1], [r, c1, n1], [r + 1, c, n1], [r, c1, n2], [r + 1, c1, n2], [r + 1, c, n2]]) { const v = NV[rr][cc]; v[0] += nn[0]; v[1] += nn[1]; v[2] += nn[2]; }
      faces.push([r, c, c1, flip, n1, n2]);
    }
    const nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) NV[r][c] = nrm(NV[r][c]);
    for (const [r, c, c1, flip, n1, n2] of faces) {
      const a = P[r][c], b = P[r][c1], d = P[r + 1][c], e = P[r + 1][c1];
      const cx = (a[0] + b[0] + d[0] + e[0]) / 4, cy = (a[1] + b[1] + d[1] + e[1]) / 4, cz = (a[2] + b[2] + d[2] + e[2]) / 4;
      const fnn = nrm([n1[0] + n2[0], n1[1] + n2[1], n1[2] + n2[2]]);
      const mt = typeof mtFn === 'function' ? mtFn(r, c, cx, cy, cz, fnn) : mtFn;
      if (!mt) continue;
      const A = NV[r][c], Bn = NV[r][c1], D = NV[r + 1][c], E = NV[r + 1][c1];
      if (!flip) { this.tri(a, b, d, A, Bn, D, mt); this.tri(b, e, d, Bn, E, D, mt); }
      else { this.tri(a, d, b, A, D, Bn, mt); this.tri(b, d, e, Bn, D, E, mt); }
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aRM', new THREE.Float32BufferAttribute(this.R, 2));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(this.F, 2));
    g.setAttribute('aWh', new THREE.Float32BufferAttribute(this.W, 4));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

/* ---------------- matériau commun (shader) ---------------- */
const CAR_SHADER_KEY = 'carv6';
function makeCarMaterial(glassOf) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 1.2 });
  m.userData.u = {
    uPaint: { value: new THREE.Color(1, 1, 1) }, uSpin: { value: 0 }, uSteer: { value: 0 },
    uHead: { value: 0 }, uTail: { value: 0.15 }, uBrake: { value: 0 }, uAmb: { value: 0 }, uSign: { value: 0.3 }, uDrl: { value: 0.6 },
    // v19 : pneus crevés (AVG, AVD, ARG, ARD : 0 → 1) et vitres brisées (pare-brise, lunette, côté gauche, côté droit : 1 = vitre tombée)
    uFlat: { value: new THREE.Vector4(0, 0, 0, 0) }, uWR: { value: 0.33 }, uGlass: { value: new THREE.Vector4(0, 0, 0, 0) },
    uBlinkL: { value: 0 }, uBlinkR: { value: 0 }, uSee: { value: 0 },   // v44 : clignotants gauche/droite ; vitres transparentes (occupants visibles)
  };
  if (glassOf) { m.userData.u = glassOf.userData.u; m.userData.glass = true; m.transparent = true; m.opacity = 0.38; m.depthWrite = false; }
  m.onBeforeCompile = function (sh) {
    Object.assign(sh.uniforms, this.userData.u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec2 aRM; attribute vec2 aFx; attribute vec4 aWh;
varying vec2 vRM; varying float vEm; varying vec3 vOP; varying vec3 vON; varying float vGl; varying float vPaint;
uniform vec3 uPaint; uniform float uSpin; uniform float uSteer; uniform vec4 uFlat; uniform float uWR;
float flatOf(vec3 c) { return c.z > 0.0 ? (c.x > 0.0 ? uFlat.x : uFlat.y) : (c.x > 0.0 ? uFlat.z : uFlat.w); }
vec3 whRot(vec3 p) {
  if (aWh.w < 0.5) return p;
  float s = sin(uSpin), c = cos(uSpin);
  p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
  if (aWh.w > 1.5) { float s2 = sin(uSteer), c2 = cos(uSteer); p = vec3(c2 * p.x + s2 * p.z, p.y, -s2 * p.x + c2 * p.z); }
  return p;
}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = whRot(vec3(normal));')
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
  if (aWh.w > 0.5) {
    vec3 q = whRot(position - aWh.xyz);
    float fl = flatOf(aWh.xyz);
    if (fl > 0.001) {   // pneu crevé : le bas du pneu s'écrase sur la jante, le flanc s'élargit
      float lo = -(uWR - 0.085 * fl);
      float k = smoothstep(lo + 0.06, lo - 0.02, q.y);
      q.y = max(q.y, lo); q.x *= 1.0 + 0.16 * fl * k;
    }
    transformed = q + aWh.xyz;
  }
  vOP = position; vON = normal; vGl = (aRM.x < 0.05 && aFx.y < 0.5) ? 1.0 : 0.0;`)
      .replace('#include <color_vertex>', `vColor = color;
#ifdef USE_INSTANCING_COLOR
  vColor = mix(vColor, vColor * instanceColor, aFx.x);
#else
  vColor = mix(vColor, vColor * uPaint, aFx.x);
#endif
  vRM = aRM; vEm = aFx.y; vPaint = aFx.x;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec2 vRM; varying float vEm; varying vec3 vOP; varying vec3 vON; varying float vGl; varying float vPaint;
vec3 ccAdd = vec3(0.0); float ccF = 0.0;
uniform float uHead; uniform float uTail; uniform float uBrake; uniform float uAmb; uniform float uSign; uniform float uDrl; uniform vec4 uGlass; uniform float uBlinkL; uniform float uBlinkR; uniform float uSee;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  if (vGl > 0.5 && dot(uGlass, uGlass) > 0.0) {   // vitre tombée : on voit l'habitacle
    float g = vON.z > 0.35 && vOP.z > 0.0 ? uGlass.x : vON.z < -0.35 && vOP.z < 0.0 ? uGlass.y : vOP.x > 0.0 ? uGlass.z : uGlass.w;
    if (g > 0.5) discard;
  }
  ${this.userData.glass ? 'if (vGl < 0.5) discard;' : 'if (uSee > 0.5 && vGl > 0.5) discard;'}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * vRM.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vRM.y;')
      // v31 : vernis (clearcoat) sur la peinture : reflet net du ciel et des façades, renforcé en incidence rasante, éclat du soleil
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  if (vPaint > 0.5) { float ccNV = saturate(dot(geometry.normal, geometry.viewDir)); ccF = 0.04 + 0.96 * pow(1.0 - ccNV, 5.0); ccAdd = getLightProbeIndirectRadiance(geometry.viewDir, geometry.normal, 0.04, maxMipLevel) * ccF * 1.15; }
#endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  if (vPaint > 0.5) {
    reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * (1.0 - ccF) + ccAdd;
    reflectedLight.directDiffuse *= 1.0 - ccF;
#if NUM_DIR_LIGHTS > 0
    { vec3 Ld = directionalLights[0].direction; vec3 Hh = normalize(Ld + geometry.viewDir); float nh = saturate(dot(geometry.normal, Hh)), nl = saturate(dot(geometry.normal, Ld));
      reflectedLight.directSpecular += directionalLights[0].color * pow(nh, 900.0) * nl * 9.0 * (0.04 + 0.96 * pow(1.0 - saturate(dot(Hh, geometry.viewDir)), 5.0) + 0.04); }
#endif
  }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  if (vEm > 0.5) {
    vec3 em = vec3(0.0);
    if (vEm < 1.5) em = vec3(1.0, 0.94, 0.84) * uHead;
    else if (vEm < 2.5) em = vec3(1.0, 0.05, 0.02) * (uTail + uBrake);
    else if (vEm < 3.5) em = vec3(1.0, 0.42, 0.03) * (uAmb + (vOP.x > 0.0 ? uBlinkL : uBlinkR));
    else if (vEm < 4.5) em = vec3(1.0, 0.8, 0.22) * uSign;
    else em = vec3(0.92, 0.95, 1.0) * (uDrl + uHead * 0.6);
    totalEmissiveRadiance += em;
  }`);
  };
  m.customProgramCacheKey = () => CAR_SHADER_KEY + (m.userData.glass ? 'g' : '');
  return m;
}

/* ---------------- fiches des modèles (dimensions réelles, en mètres) ----------------
   top : profil supérieur de la caisse [z, y] de l'arrière (-L/2) vers l'avant (+L/2)
   gh  : pavillon (zA base du pare-brise, zB haut du pare-brise, zC fin du toit, zD base de la lunette)
   fl/tl : phare / feu [[x int, x ext], [y bas int, y bas ext], [y haut int, y haut ext]]
   drive : caractéristiques de conduite (utilisées quand le joueur prend le volant)            */
const CAR_TYPES = {
  city: {
    name: 'Citadine Pico', L: 3.70, W: 1.68, wb: 2.46, fo: 0.64, wR: 0.29, tw: 0.185, clr: 0.15, botF: 0.27, botR: 0.33,
    top: [[-1.85, 0.62], [-1.835, 0.86], [-1.77, 0.96], [-1.4, 0.99], [0.45, 0.95], [0.95, 0.88], [1.45, 0.79], [1.74, 0.7], [1.85, 0.52]],
    sh: 0.62, nT: 4.6, nB: 7, crown: 0.025, endF: 0.42, endR: 0.32, pF: 2.8, pR: 3.4, flare: 0.015,
    gh: { zA: 0.5, zB: -0.32, zC: -1.42, zD: -1.79, roof: 1.52, drop: 0.02, rc: 0.1, tumble: 0.22, ws: 1.35, rw: 1.15, pillars: [[-0.62, -0.53, 'gloss'], [-1.79, -1.5, 'paint']] },
    fl: [[0.36, 0.74], [0.66, 0.6], [0.76, 0.74]], tl: [[0.5, 0.79], [0.82, 0.8], [1.0, 1.06]], tlVert: true,
    gr: [0.34, 0.5, 0.64], intake: [0.5, 0.27, 0.38], plF: 0.4, plR: 0.6, doors: [0.42, -0.58], rimStyle: 'steel', exh: 1,
    drive: { mass: 1050, maxT: 125, gears: [3.6, 2.1, 1.4, 1.05, 0.84], final: 4.1, redline: 6400, upRpm: 5900, I: 1500, cgH: 0.52, grip: 0.92, cornerF: 8.6, cornerR: 9.6, brakeF: 11500, maxSteer: 0.62, steerRate: 2.8, drag: 0.36, track: 1.46, drive: 'fwd' },
  },
  hatch: {
    name: 'Compacte Alto', L: 4.25, W: 1.79, wb: 2.62, fo: 0.86, wR: 0.31, tw: 0.205, clr: 0.15, botF: 0.27, botR: 0.33,
    top: [[-2.125, 0.62], [-2.11, 0.86], [-2.03, 0.96], [-1.6, 0.98], [0.75, 0.93], [1.3, 0.85], [1.85, 0.76], [2.06, 0.67], [2.125, 0.5]],
    sh: 0.62, nT: 5, nB: 7, crown: 0.03, endF: 0.48, endR: 0.32, pF: 2.9, pR: 3.6, flare: 0.02,
    gh: { zA: 0.78, zB: -0.12, zC: -1.55, zD: -2.04, roof: 1.47, drop: 0.025, rc: 0.1, tumble: 0.25, ws: 1.45, rw: 1.25, pillars: [[-0.5, -0.41, 'gloss'], [-2.04, -1.66, 'paint']] },
    fl: [[0.4, 0.82], [0.63, 0.58], [0.71, 0.7]], tl: [[0.42, 0.84], [0.84, 0.82], [0.97, 1.02]],
    gr: [0.36, 0.5, 0.62], intake: [0.62, 0.26, 0.38], plF: 0.39, plR: 0.6, doors: [0.7, -0.45, -1.32], rimStyle: 'alloy5', exh: 1,
    drive: { mass: 1300, maxT: 205, gears: [3.4, 2.05, 1.45, 1.1, 0.88, 0.74], final: 3.9, redline: 6600, upRpm: 6100, I: 1950, cgH: 0.5, grip: 0.97, cornerF: 9.0, cornerR: 10.2, brakeF: 14000, maxSteer: 0.6, steerRate: 2.7, drag: 0.34, track: 1.54, drive: 'fwd' },
  },
  sedan: {
    name: 'Berline Vela', L: 4.78, W: 1.84, wb: 2.84, fo: 0.92, wR: 0.32, tw: 0.225, clr: 0.15, botF: 0.27, botR: 0.33,
    top: [[-2.39, 0.62], [-2.37, 0.85], [-2.22, 0.96], [-1.75, 0.995], [-1.0, 0.985], [0.95, 0.94], [1.55, 0.87], [2.12, 0.78], [2.33, 0.69], [2.39, 0.52]],
    sh: 0.63, nT: 5.2, nB: 7, crown: 0.03, endF: 0.5, endR: 0.38, pF: 3.0, pR: 3.4, flare: 0.02,
    gh: { zA: 0.98, zB: 0.08, zC: -0.95, zD: -1.68, roof: 1.45, drop: 0.03, rc: 0.1, tumble: 0.28, ws: 1.5, rw: 1.35, pillars: [[-0.46, -0.37, 'gloss'], [-1.68, -1.22, 'paint']] },
    fl: [[0.42, 0.85], [0.64, 0.62], [0.72, 0.73]], tl: [[0.36, 0.86], [0.83, 0.82], [0.93, 0.95]],
    gr: [0.38, 0.5, 0.65], intake: [0.66, 0.26, 0.37], plF: 0.39, plR: 0.58, doors: [0.92, -0.41, -1.24], trunk: -1.75, rimStyle: 'multi', exh: 2,
    drive: { mass: 1500, maxT: 290, gears: [3.5, 2.2, 1.55, 1.2, 0.98, 0.82, 0.7], final: 3.6, redline: 6500, upRpm: 6000, I: 2550, cgH: 0.5, grip: 1.0, cornerF: 9.3, cornerR: 10.6, brakeF: 16500, maxSteer: 0.58, steerRate: 2.6, drag: 0.31, track: 1.58, drive: 'rwd' },
  },
  wagon: {
    name: 'Break Arca', L: 4.82, W: 1.85, wb: 2.84, fo: 0.92, wR: 0.32, tw: 0.225, clr: 0.16, botF: 0.28, botR: 0.34,
    top: [[-2.41, 0.62], [-2.395, 0.86], [-2.33, 0.97], [-1.8, 0.99], [0.95, 0.95], [1.55, 0.88], [2.14, 0.79], [2.35, 0.7], [2.41, 0.53]],
    sh: 0.63, nT: 5.2, nB: 7, crown: 0.03, endF: 0.5, endR: 0.3, pF: 3.0, pR: 3.8, flare: 0.02,
    gh: { zA: 0.98, zB: 0.08, zC: -2.05, zD: -2.37, roof: 1.49, drop: 0.02, rc: 0.1, tumble: 0.26, ws: 1.5, rw: 1.1, rails: true, pillars: [[-0.46, -0.37, 'gloss'], [-1.38, -1.3, 'gloss'], [-2.37, -2.0, 'paint']] },
    fl: [[0.42, 0.85], [0.63, 0.6], [0.72, 0.71]], tl: [[0.48, 0.86], [0.84, 0.82], [1.05, 1.1]], tlVert: true,
    gr: [0.4, 0.49, 0.65], intake: [0.66, 0.26, 0.37], plF: 0.39, plR: 0.6, doors: [0.92, -0.41, -1.3], rimStyle: 'alloy5', exh: 1,
    drive: { mass: 1600, maxT: 330, gears: [3.5, 2.2, 1.55, 1.2, 0.98, 0.82, 0.7], final: 3.6, redline: 6300, upRpm: 5800, I: 2750, cgH: 0.52, grip: 0.99, cornerF: 9.2, cornerR: 10.4, brakeF: 16500, maxSteer: 0.58, steerRate: 2.55, drag: 0.32, track: 1.58, drive: 'awd' },
  },
  suv: {
    name: 'SUV Tundra', L: 4.68, W: 1.92, wb: 2.78, fo: 0.92, wR: 0.37, tw: 0.24, clr: 0.21, botF: 0.36, botR: 0.42,
    top: [[-2.34, 0.76], [-2.325, 1.04], [-2.25, 1.12], [-1.8, 1.14], [0.9, 1.1], [1.55, 1.05], [2.1, 0.98], [2.29, 0.88], [2.34, 0.7]],
    sh: 0.6, nT: 6, nB: 8, crown: 0.03, endF: 0.45, endR: 0.3, pF: 3.2, pR: 4.0, flare: 0.025, clad: true,
    gh: { zA: 0.95, zB: 0.12, zC: -1.85, zD: -2.3, roof: 1.70, drop: 0.02, rc: 0.11, tumble: 0.24, ws: 1.4, rw: 1.15, rails: true, pillars: [[-0.45, -0.36, 'gloss'], [-1.42, -1.33, 'gloss'], [-2.3, -1.98, 'paint']] },
    fl: [[0.44, 0.86], [0.83, 0.8], [0.92, 0.9]], tl: [[0.55, 0.9], [0.98, 0.95], [1.12, 1.12]], tlVert: true,
    gr: [0.44, 0.58, 0.82], intake: [0.7, 0.36, 0.5], plF: 0.5, plR: 0.7, doors: [0.9, -0.41, -1.36], rimStyle: 'sport', exh: 2,
    drive: { mass: 2050, maxT: 420, gears: [3.4, 2.2, 1.6, 1.25, 1.0, 0.84, 0.7], final: 3.7, redline: 6000, upRpm: 5600, I: 3700, cgH: 0.66, grip: 0.95, cornerF: 9.6, cornerR: 10.4, brakeF: 21000, maxSteer: 0.58, steerRate: 2.35, drag: 0.42, track: 1.64, drive: 'awd' },
  },
  coupe: {
    name: 'Coupé Riviera', L: 4.52, W: 1.90, wb: 2.70, fo: 0.95, wR: 0.34, tw: 0.255, clr: 0.12, botF: 0.21, botR: 0.3,
    top: [[-2.26, 0.6], [-2.24, 0.82], [-2.1, 0.9], [-1.55, 0.92], [-0.9, 0.9], [0.75, 0.83], [1.45, 0.76], [2.06, 0.66], [2.21, 0.58], [2.26, 0.44]],
    sh: 0.6, nT: 4.4, nB: 7, crown: 0.035, endF: 0.55, endR: 0.42, pF: 2.6, pR: 3.0, flare: 0.045, fender: 0.1,
    gh: { zA: 0.78, zB: -0.1, zC: -0.72, zD: -1.85, roof: 1.30, drop: 0.03, rc: 0.1, tumble: 0.34, ws: 1.6, rw: 1.8, pillars: [[-1.85, -0.98, 'paint']] },
    fl: [[0.46, 0.86], [0.58, 0.55], [0.63, 0.62]], tl: [[0.3, 0.86], [0.8, 0.78], [0.86, 0.86]],
    gr: [0.42, 0.33, 0.52], intake: [0.78, 0.2, 0.32], plF: 0.34, plR: 0.48, doors: [0.8, -0.62], trunk: -1.9, rimStyle: 'sport', rimDark: true, exh: 4, spoiler: 'lip', sideIntake: true,
    drive: { mass: 1480, maxT: 560, gears: [3.2, 2.25, 1.7, 1.35, 1.1, 0.92, 0.78], final: 3.55, redline: 7600, upRpm: 7200, I: 2350, cgH: 0.44, grip: 1.08, cornerF: 9.8, cornerR: 11.2, brakeF: 19500, maxSteer: 0.6, steerRate: 2.9, drag: 0.32, track: 1.62, drive: 'rwd', downforce: 0.6, wf: 0.5 },
  },
  sport: {
    name: 'Sportive Strale', L: 4.46, W: 1.96, wb: 2.64, fo: 1.02, wR: 0.345, tw: 0.27, clr: 0.11, botF: 0.19, botR: 0.28,
    top: [[-2.23, 0.6], [-2.21, 0.88], [-2.05, 0.95], [-1.3, 0.95], [-0.4, 0.88], [0.4, 0.81], [1.25, 0.72], [1.95, 0.6], [2.17, 0.5], [2.23, 0.4]],
    sh: 0.55, nT: 4.0, nB: 7, crown: 0.04, endF: 0.6, endR: 0.38, pF: 2.5, pR: 3.2, flare: 0.06, fender: 0.14,
    gh: { zA: 0.5, zB: -0.22, zC: -0.62, zD: -1.45, roof: 1.18, drop: 0.035, rc: 0.1, tumble: 0.38, ws: 1.7, rw: 1.5, pillars: [[-1.45, -0.98, 'paint']] },
    fl: [[0.5, 0.88], [0.5, 0.47], [0.55, 0.54]], tl: [[0.32, 0.88], [0.8, 0.78], [0.86, 0.86]],
    gr: [0.5, 0.24, 0.42], intake: [0.82, 0.19, 0.3], plF: 0.3, plR: 0.42, doors: [0.55, -0.9], rimStyle: 'sport', rimDark: true, exh: 2, spoiler: 'wing', sideIntake: true, engineDeck: true,
    drive: { mass: 1420, maxT: 640, gears: [3.1, 2.25, 1.75, 1.4, 1.15, 0.95, 0.8], final: 3.5, redline: 8200, upRpm: 7800, I: 2250, cgH: 0.42, grip: 1.14, cornerF: 10.2, cornerR: 11.8, brakeF: 21000, maxSteer: 0.6, steerRate: 3.0, drag: 0.33, track: 1.66, drive: 'rwd', downforce: 1.0, wf: 0.42 },
  },
  pickup: {
    name: 'Pick-up Bisonte', L: 5.36, W: 1.98, wb: 3.25, fo: 0.95, wR: 0.38, tw: 0.25, clr: 0.24, botF: 0.42, botR: 0.48,
    top: [[-2.68, 0.84], [-2.665, 1.12], [-2.6, 1.17], [-0.62, 1.18], [1.25, 1.17], [1.9, 1.13], [2.45, 1.06], [2.63, 0.96], [2.68, 0.76]],
    sh: 0.58, nT: 7, nB: 9, crown: 0.02, endF: 0.4, endR: 0.16, pF: 3.4, pR: 5.0, flare: 0.03, clad: true, bed: [-2.62, -0.66],
    gh: { zA: 1.25, zB: 0.48, zC: -0.32, zD: -0.6, roof: 1.84, drop: 0.015, rc: 0.1, tumble: 0.2, ws: 1.3, rw: 1.0, pillars: [[-0.18, -0.09, 'gloss'], [-0.6, -0.42, 'paint']] },
    fl: [[0.5, 0.88], [0.86, 0.86], [1.0, 0.98]], tl: [[0.72, 0.94], [0.72, 0.72], [1.1, 1.1]], tlVert: true,
    gr: [0.48, 0.62, 0.98], intake: [0.7, 0.42, 0.56], plF: 0.56, plR: 0.62, doors: [1.22, -0.12, -0.6], rimStyle: 'steel6', exh: 1,
    drive: { mass: 2250, maxT: 520, gears: [3.6, 2.3, 1.6, 1.2, 1.0, 0.8], final: 3.9, redline: 5600, upRpm: 5200, I: 4600, cgH: 0.74, grip: 0.9, cornerF: 9.4, cornerR: 9.8, brakeF: 22000, maxSteer: 0.6, steerRate: 2.2, drag: 0.48, track: 1.68, drive: 'awd' },
  },
  van: {
    name: 'Utilitaire Cargo', L: 5.08, W: 2.0, wb: 3.0, fo: 0.88, wR: 0.33, tw: 0.215, clr: 0.17, botF: 0.3, botR: 0.36,
    top: [[-2.54, 0.6], [-2.535, 2.08], [-2.49, 2.2], [-2.3, 2.24], [0.3, 2.24], [0.46, 1.12], [1.35, 1.1], [1.95, 1.04], [2.4, 0.93], [2.54, 0.6]],
    sh: 0.42, nT: 9, nB: 10, crown: 0.02, endF: 0.42, endR: 0.12, pF: 3.0, pR: 6.0, flare: 0.01,
    gh: { zA: 1.5, zB: 0.62, zC: 0.42, zD: 0.32, roof: 2.24, drop: 0.0, rc: 0.12, tumble: 0.12, ws: 1.25, rw: 1.0, pillars: [] },
    fl: [[0.5, 0.88], [0.8, 0.78], [0.93, 0.92]], tl: [[0.84, 0.97], [0.5, 0.5], [1.1, 1.1]], tlVert: true,
    gr: [0.46, 0.55, 0.85], intake: [0.7, 0.3, 0.46], plF: 0.5, plR: 0.5, doors: [1.42, 0.32, -0.6], vanSide: true, rimStyle: 'steel', exh: 1,
    drive: { mass: 2300, maxT: 300, gears: [3.9, 2.3, 1.5, 1.1, 0.88, 0.72], final: 4.0, redline: 5000, upRpm: 4600, I: 5000, cgH: 0.8, grip: 0.88, cornerF: 9.0, cornerR: 9.6, brakeF: 21000, maxSteer: 0.62, steerRate: 2.1, drag: 0.6, track: 1.72, drive: 'fwd' },
  },
  bus: {
    name: 'Bus urbain', L: 12.0, W: 2.55, wb: 5.95, fo: 2.65, wR: 0.5, tw: 0.3, clr: 0.3, botF: 0.36, botR: 0.4,
    top: [[-6.0, 2.6], [-5.98, 2.95], [-5.9, 3.05], [5.9, 3.05], [5.99, 2.95], [6.0, 2.7]],
    sh: 0.45, nT: 12, nB: 14, crown: 0.0, endF: 0.22, endR: 0.2, pF: 4, pR: 4, flare: 0, bus: true,
    fl: [[0.75, 1.1], [0.5, 0.5], [0.66, 0.66]], tl: [[0.95, 1.15], [0.7, 0.7], [1.2, 1.2]], tlVert: true,
    gr: [0.6, 0.45, 0.62], intake: [0, 0, 0], plF: 0.75, plR: 0.8, rimStyle: 'bus', exh: 0,
    drive: { mass: 11500, maxT: 1400, gears: [3.4, 2.0, 1.4, 1.0, 0.75], final: 5.4, redline: 2600, upRpm: 2300, downRpm: 1300, idle: 650, I: 125000, cgH: 1.1, grip: 0.82, cornerF: 8.2, cornerR: 8.8, brakeF: 90000, maxSteer: 0.6, steerRate: 1.7, drag: 2.2, track: 2.1, drive: 'rwd' },
  },
};
/* variantes : même base, détails et proportions différents */
CAR_TYPES.sedan2 = Object.assign({}, CAR_TYPES.sedan, {
  name: 'Berline Opale', L: 4.92, W: 1.86, wb: 2.95, fo: 0.95,
  top: [[-2.46, 0.64], [-2.44, 0.87], [-2.3, 0.98], [-1.8, 1.01], [-1.0, 1.0], [0.95, 0.95], [1.6, 0.88], [2.2, 0.8], [2.4, 0.71], [2.46, 0.54]],
  gh: Object.assign({}, CAR_TYPES.sedan.gh, { zA: 1.0, zB: 0.12, zC: -1.02, zD: -1.78, roof: 1.47, pillars: [[-0.45, -0.36, 'paint'], [-1.78, -1.3, 'paint']], trim: 'chrome' }),
  fl: [[0.4, 0.86], [0.66, 0.66], [0.73, 0.73]], tl: [[0.2, 0.88], [0.86, 0.84], [0.94, 0.95]], gr: [0.4, 0.46, 0.68], doors: [0.94, -0.4, -1.32], trunk: -1.85, rimStyle: 'alloy5',
  drive: Object.assign({}, CAR_TYPES.sedan.drive, { mass: 1650, maxT: 420, I: 2800 }),
});
CAR_TYPES.hatch2 = Object.assign({}, CAR_TYPES.hatch, {
  name: 'Compacte Brio', L: 4.12, W: 1.76, wb: 2.56, fo: 0.82, H: 1.5,
  top: [[-2.06, 0.64], [-2.045, 0.88], [-1.98, 0.97], [-1.5, 0.99], [0.7, 0.95], [1.25, 0.87], [1.8, 0.78], [2.0, 0.69], [2.06, 0.52]],
  gh: Object.assign({}, CAR_TYPES.hatch.gh, { zA: 0.72, zB: -0.18, zC: -1.6, zD: -1.99, roof: 1.5, roofCol: 'gloss', pillars: [[-0.52, -0.43, 'gloss'], [-1.99, -1.68, 'gloss']] }),
  fl: [[0.38, 0.8], [0.66, 0.62], [0.76, 0.74]], tl: [[0.55, 0.82], [0.84, 0.84], [1.05, 1.08]], tlVert: true, rimStyle: 'multi', rimDark: true,
});
CAR_TYPES.suv2 = Object.assign({}, CAR_TYPES.suv, {
  name: 'SUV Kodiaq', L: 4.9, W: 1.96, wb: 2.9, fo: 0.95, wR: 0.38, clr: 0.22,
  top: [[-2.45, 0.8], [-2.44, 1.08], [-2.38, 1.16], [-1.9, 1.18], [0.95, 1.15], [1.6, 1.11], [2.2, 1.04], [2.4, 0.94], [2.45, 0.74]],
  sh: 0.62, nT: 7, endF: 0.4, endR: 0.22, pR: 4.6,
  gh: Object.assign({}, CAR_TYPES.suv.gh, { zA: 1.0, zB: 0.2, zC: -2.05, zD: -2.42, roof: 1.78, tumble: 0.2, pillars: [[-0.42, -0.33, 'gloss'], [-1.45, -1.36, 'gloss'], [-2.42, -2.12, 'gloss']] }),
  fl: [[0.46, 0.88], [0.92, 0.9], [1.0, 0.98]], tl: [[0.62, 0.92], [1.0, 0.98], [1.15, 1.15]], gr: [0.46, 0.62, 0.92], intake: [0.72, 0.38, 0.52], rimStyle: 'alloy5',
  drive: Object.assign({}, CAR_TYPES.suv.drive, { mass: 2250, maxT: 480, I: 4200, cgH: 0.7 }),
});
CAR_TYPES.taxi = Object.assign({}, CAR_TYPES.sedan, { name: 'Taxi', taxi: true, rimStyle: 'steel', drive: Object.assign({}, CAR_TYPES.sedan.drive, { maxT: 300 }) });
/* v45 : nouveaux modèles. Les profils sont dérivés des carrosseries existantes (mise à l'échelle), puis retouchés. */
function carScaleProf(T, k, yS = 1, f = null) { return T.map(([z, y]) => { let ny = y * yS; if (f) ny = f(z * k, ny); return [+(z * k).toFixed(3), +ny.toFixed(3)]; }); }
function carScaleGh(g, k, o) { const r = Object.assign({}, g); for (const q of ['zA', 'zB', 'zC', 'zD']) r[q] = +(g[q] * k).toFixed(3); if (g.pillars) r.pillars = g.pillars.map(([a, b, m]) => [+(a * k).toFixed(3), +(b * k).toFixed(3), m]); return Object.assign(r, o || {}); }
// crossover compact : entre la compacte et le SUV
CAR_TYPES.cross = Object.assign({}, CAR_TYPES.suv, {
  name: 'Crossover Nova', L: 4.38, W: 1.82, wb: 2.64, fo: 0.86, wR: 0.35, tw: 0.225, clr: 0.19, botF: 0.33, botR: 0.39,
  top: carScaleProf(CAR_TYPES.suv.top, 4.38 / 4.68, 0.96),
  gh: carScaleGh(CAR_TYPES.suv.gh, 4.38 / 4.68, { roof: 1.6, rails: false, roofCol: 'gloss', zC: -1.62, zD: -2.05, tumble: 0.26 }),
  fl: [[0.44, 0.84], [0.8, 0.66], [0.9, 0.78]], tl: [[0.5, 0.86], [0.92, 0.92], [1.08, 1.08]], rimStyle: 'alloy5', exh: 1,
  drive: Object.assign({}, CAR_TYPES.suv.drive, { mass: 1550, maxT: 280, I: 2600, cgH: 0.6, grip: 0.96 }),
});
// monospace familial : pare-brise très incliné et long, toit haut
CAR_TYPES.mpv = Object.assign({}, CAR_TYPES.wagon, {
  name: 'Monospace Familia', L: 4.62, W: 1.86, wb: 2.86, fo: 0.9, wR: 0.33, clr: 0.16,
  top: carScaleProf(CAR_TYPES.wagon.top, 4.62 / 4.82, 1.02),
  gh: carScaleGh(CAR_TYPES.wagon.gh, 4.62 / 4.82, { zA: 1.42, zB: 0.32, zC: -1.98, zD: -2.27, roof: 1.74, ws: 1.15, rw: 1.0, tumble: 0.16, rails: true, pillars: [[0.32, 0.4, 'gloss'], [-0.62, -0.55, 'gloss'], [-1.5, -1.42, 'gloss'], [-2.27, -2.0, 'paint']] }),
  doors: [0.92, -0.45, -1.4], rimStyle: 'multi', exh: 1,
  drive: Object.assign({}, CAR_TYPES.wagon.drive, { mass: 1750, maxT: 320, I: 3100, cgH: 0.6, grip: 0.95 }),
});
// grande berline de luxe : longue, chromes
CAR_TYPES.lux = Object.assign({}, CAR_TYPES.sedan2, {
  name: 'Limousine Sovrana', L: 5.22, W: 1.93, wb: 3.16, fo: 0.98, wR: 0.34, clr: 0.14,
  top: carScaleProf(CAR_TYPES.sedan2.top, 5.22 / 4.92, 1.02),
  gh: carScaleGh(CAR_TYPES.sedan2.gh, 5.22 / 4.92, { roof: 1.49, trim: 'chrome' }),
  doors: [1.0, -0.45, -1.42], trunk: -1.98, rimStyle: 'multi', exh: 2,
  drive: Object.assign({}, CAR_TYPES.sedan2.drive, { mass: 2050, maxT: 620, I: 3900, grip: 1.02, brakeF: 21000 }),
});
// muscle car V8 : long capot, poupe courte
CAR_TYPES.muscle = Object.assign({}, CAR_TYPES.coupe, {
  name: 'Coupé Thunder V8', L: 4.84, W: 1.94, wb: 2.78, fo: 1.0, wR: 0.35, clr: 0.13,
  top: carScaleProf(CAR_TYPES.coupe.top, 4.84 / 4.52, 1.06),
  gh: carScaleGh(CAR_TYPES.coupe.gh, 4.84 / 4.52, { zA: 0.42, zB: -0.42, zC: -0.95, zD: -1.92, roof: 1.36, tumble: 0.3 }),
  rimStyle: 'sport', rimDark: false, exh: 2, spoiler: 'lip', sideIntake: false,
  drive: Object.assign({}, CAR_TYPES.coupe.drive, { mass: 1720, maxT: 680, redline: 6800, upRpm: 6400, I: 2900, grip: 1.02, drive: 'rwd' }),
});
// berline ancienne (années 70) : carrée, chromes, jantes tôle
CAR_TYPES.retro = Object.assign({}, CAR_TYPES.sedan, {
  name: 'Berline Aurore 1974', L: 4.66, W: 1.76, wb: 2.68, fo: 0.92, wR: 0.31, clr: 0.17,
  top: carScaleProf(CAR_TYPES.sedan.top, 4.66 / 4.78, 1.0, (z, y) => Math.max(y, 0.86 - Math.max(0, Math.abs(z) - 1.9) * 0.6)),
  gh: carScaleGh(CAR_TYPES.sedan.gh, 4.66 / 4.78, { roof: 1.42, tumble: 0.14, ws: 1.25, rw: 1.15, trim: 'chrome', pillars: [[-0.45, -0.38, 'paint'], [-1.62, -1.25, 'paint']] }),
  rimStyle: 'steel', exh: 1, crown: 0.012,
  drive: Object.assign({}, CAR_TYPES.sedan.drive, { mass: 1300, maxT: 190, redline: 5600, upRpm: 5000, grip: 0.88, brakeF: 12500 }),
});
// camion porteur (livraisons) : cabine du fourgon, caisse haute
CAR_TYPES.truck = Object.assign({}, CAR_TYPES.van, {
  name: 'Camion Porteur', L: 6.7, W: 2.2, wb: 3.9, fo: 1.0, wR: 0.42, tw: 0.24, clr: 0.24, botF: 0.4, botR: 0.46,
  top: carScaleProf(CAR_TYPES.van.top, 6.7 / 5.08, 1.0, (z, y) => (z < 0.55 && y > 1.5 ? 3.05 : y)),
  gh: carScaleGh(CAR_TYPES.van.gh, 6.7 / 5.08, { zA: 2.85, zB: 2.15, zC: 1.9, zD: 1.8, roof: 2.62 }),
  doors: [2.75, 1.85], rimStyle: 'steel6', exh: 1, seatsN: 2, seatH: 1.3,
  drive: Object.assign({}, CAR_TYPES.van.drive, { mass: 6500, maxT: 900, gears: [5.0, 3.2, 2.1, 1.4, 1.0, 0.8], final: 4.6, redline: 3200, upRpm: 2900, I: 26000, cgH: 1.1, grip: 0.85, brakeF: 55000, drag: 1.4, track: 1.9, drive: 'rwd' }),
});
// vrai modèle 3D (CarConcept, CC-BY 4.0) : sportive électrique rare
CAR_TYPES.concept = Object.assign({}, CAR_TYPES.sport, {
  name: 'Concept Volta', real: 'concept', L: 4.36, W: 2.2, wb: 2.8, fo: 0.93, wR: 0.384, tw: 0.27, clr: 0.12,
  gh: Object.assign({}, CAR_TYPES.sport.gh, { zA: 1.45, zB: -0.16, zC: -0.66, zD: -1.86, roof: 1.15 }),
  seatsN: 2, exh: 0,
  drive: Object.assign({}, CAR_TYPES.sport.drive, { mass: 1900, maxT: 760, I: 2900, grip: 1.16 }),
});
for (const k in CAR_TYPES) { const S = CAR_TYPES[k]; if (!S.H) S.H = S.bus ? S.top.reduce((a, p) => Math.max(a, p[1]), 0) : S.gh.roof; }

/* ---------------- construction d'un modèle ---------------- */
/* v45 : vrai modèle 3D (voir vendor/real_cars.js) : sommets quantifiés → même format que les voitures générées
   (couleur, rugosité/métal, peinture, émissif et roue par sommet), donc même shader, dégâts, vitres et clignotants */
function buildRealCarGeo(key, lod) {
  const D = typeof REAL_CARS !== 'undefined' && REAL_CARS[key]; if (!D) return null;
  const Lr = D.lods[Math.min(lod, D.lods.length - 1)];
  const dec = (b64) => { if (typeof atob === 'function') { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; } return new Uint8Array(Buffer.from(b64, 'base64')); };
  const pb = dec(Lr.p), qb = dec(Lr.q), mb = dec(Lr.m), xb = dec(Lr.x);
  const P = new Int16Array(pb.buffer, pb.byteOffset, Lr.n * 3), Q = new Int8Array(qb.buffer, qb.byteOffset, Lr.n * 3);
  const X = Lr.x32 ? new Uint32Array(xb.buffer, xb.byteOffset, xb.byteLength / 4) : new Uint16Array(xb.buffer, xb.byteOffset, xb.byteLength / 2);
  const mats = D.mats.map(m => ({ c: linRGB(m[1]), r: m[2], m: m[3], p: m[4], e: m[5] }));
  const acc = new CarAcc(), wh = D.dims.wheels;
  for (let t = 0; t < X.length; t++) {
    const v = X[t], mt = mats[mb[v * 2]], w = mb[v * 2 + 1];
    acc.wh = w ? [wh[w - 1].c[0], wh[w - 1].c[1], wh[w - 1].c[2], wh[w - 1].front ? 2 : 1] : [0, 0, 0, 0];
    acc.vert([P[v * 3] / 1000, P[v * 3 + 1] / 1000, P[v * 3 + 2] / 1000], [Q[v * 3] / 127, Q[v * 3 + 1] / 127, Q[v * 3 + 2] / 127], mt);
  }
  return acc.build();
}
function buildCarGeo(type, lod) {
  const hi = lod === 0, far = lod === 2;
  const S = CAR_TYPES[type], CM = carMatPalette(), acc = new CarAcc();
  if (S.real) { const g = buildRealCarGeo(S.real, lod); if (g) return g; }
  const L = S.L, zF = L / 2 - S.fo, zR = zF - S.wb, hw = S.W / 2 / (1 + (S.flare || 0));
  const top = pchip(S.top);
  const rA = S.wR + 0.075, cyA = S.wR + 0.025;
  const bot0 = (z) => Math.max(S.clr, S.clr + (S.botF - S.clr) * smooth(L / 2 - 0.6, L / 2, z), S.clr + (S.botR - S.clr) * smooth(-L / 2 + 0.6, -L / 2, z));
  const arch = (z) => { let y = -1; for (const zc of [zF, zR]) { const d = z - zc; if (Math.abs(d) < rA) y = Math.max(y, cyA + Math.sqrt(rA * rA - d * d)); } return y; };
  /* aile : bosse douce qui couvre toujours le passage de roue (+5,5 cm) */
  const flift = (z) => { let y = -1; const R2 = rA + 0.3; for (const zc of [zF, zR]) { const d = Math.abs(z - zc); if (d < R2) y = Math.max(y, cyA + (rA + 0.055) * Math.sqrt(1 - (d / R2) ** 2)); } return y; };
  const plan = (z) => {
    let f = 1;
    const dF = (L / 2 - z) / S.endF, dR = (z + L / 2) / S.endR;
    if (dF < 1) f *= Math.pow(Math.max(0, 1 - Math.pow(1 - Math.max(0, dF), S.pF)), 1 / S.pF);
    if (dR < 1) f *= Math.pow(Math.max(0, 1 - Math.pow(1 - Math.max(0, dR), S.pR)), 1 / S.pR);
    f *= 1 + (S.flare || 0) * (Math.exp(-((z - zF) ** 2) / 0.3) + Math.exp(-((z - zR) ** 2) / 0.3)) - 0.03 * smooth(zF - 0.4, L / 2, z);
    return f;
  };
  const xIn = hw * 0.985 - S.tw - 0.07; // bord intérieur des passages de roue
  const sect = (z) => { const yb = bot0(z), yt = top(z), yc = yb + (yt - yb) * S.sh; return { yb, yt, yc, hu: yt - yc, hl: yc - yb, w: hw * plan(z) }; };
  const TH = (hi ? [-90, -68, -42, -20, -7, 0, 6, 16, 29, 44, 60, 76, 90] : far ? [-90, -30, 0, 22, 55, 90] : [-90, -50, -12, 0, 14, 42, 70, 90]).map(d => d * Math.PI / 180);
  const ringPt = (z, th, s) => {
    const c = Math.cos(th), sn = Math.sin(th);
    const n = sn >= 0 ? S.nT : S.nB;
    const x = s.w * Math.pow(Math.max(0, c), 2 / n);
    let y = sn >= 0 ? s.yc + s.hu * Math.pow(sn, 2 / n) : s.yc - s.hl * Math.pow(-sn, 2 / n);
    if (sn > 0 && s.w > 0) {
      y -= S.crown * (x / s.w) ** 2 * sn;
      if (S.fender) y += S.fender * Math.exp(-(((z - zF) / 0.62) ** 2)) * (x / s.w) ** 2.5 * Math.pow(sn, 0.3);
    }
    if (sn >= 0) { const ya = flift(z); if (ya > 0) { const wx = smooth(xIn - 0.24, xIn - 0.02, x); y = Math.max(y, lerp(y, ya, wx)); } }
    return [x, y];
  };
  /* demi-largeur extérieure de la caisse à la hauteur y (profil réel : bombé, ailes) */
  const THF = []; for (let k = 0; k <= 40; k++) THF.push((-90 + 180 * k / 40) * Math.PI / 180);
  const _hwc = new Map();
  const hwAt = (z, y) => {
    const key = Math.round(z * 2000);
    let R = _hwc.get(key);
    if (!R) { const s = sect(z); R = THF.map(th => ringPt(z, th, s)); _hwc.set(key, R); }
    if (y <= R[0][1]) return 0;
    let best = 0;
    for (let k = 0; k < R.length - 1; k++) {
      const a = R[k], b = R[k + 1];
      if ((y - a[1]) * (y - b[1]) <= 0 && a[1] !== b[1]) { const t = (y - a[1]) / (b[1] - a[1]); best = Math.max(best, lerp(a[0], b[0], t)); }
    }
    return best;
  };
  /* ---- sections le long de la voiture ---- */
  const zs = [];
  const step = hi ? 0.2 : far ? 0.7 : 0.42;
  for (let z = -L / 2; z < L / 2; z += step) zs.push(z);
  zs.push(L / 2);
  const endK = hi ? [0.006, 0.02, 0.045, 0.085, 0.14, 0.22, 0.34, 0.52] : far ? [0.06, 0.3] : [0.03, 0.12, 0.35];
  for (const k of endK) { zs.push(L / 2 - k * S.endF); zs.push(-L / 2 + k * S.endR); }
  for (const zc of [zF, zR]) {
    const nA = hi ? 9 : far ? 2 : 4;
    for (let k = 0; k <= nA; k++) zs.push(zc - rA + (2 * rA) * k / nA);
    if (!far) zs.push(zc - rA - 0.004, zc + rA + 0.004);
  }
  if (S.bed) zs.push(S.bed[0], S.bed[1], S.bed[1] + 0.05);
  if (S.bus) for (let z = -L / 2 + 0.3; z < L / 2; z += 0.4) zs.push(z);
  zs.sort((a, b) => a - b);
  const Z = []; for (const z of zs) if (z >= -L / 2 && z <= L / 2 && (!Z.length || z - Z[Z.length - 1] > 0.003)) Z.push(z);
  const nH = TH.length;
  const P = Z.map(z => {
    const s = sect(z), ya = arch(z), right = TH.map(th => ringPt(z, th, s));
    const ring = [];
    for (let k = 0; k < nH; k++) ring.push(right[k]);
    for (let k = nH - 2; k >= 1; k--) ring.push([-right[k][0], right[k][1]]);
    return ring.map(([x, y]) => [x, ya > 0 && y < ya && Math.abs(x) > xIn ? ya : y, z]);
  });
  const archDist = (z, y) => { let d = 9; for (const zc of [zF, zR]) d = Math.min(d, Math.hypot(z - zc, y - cyA) - rA); return d; };
  const bodyMat = (r, c, x, y, z, n) => {
    if (n[1] < -0.55) return CM.under;
    if (!S.bus && n[1] < 0.25 && Math.abs(x) > xIn - 0.12 && archDist(z, y) < -0.01) return CM.under;
    const bt = bot0(z);
    if (S.bus) {
      if (z > L / 2 - 0.25 && n[2] > 0.35 && y > 1.0 && y < 2.75) return CM.glass;
      if (z > L / 2 - 0.25 && n[2] > 0.35 && y > 2.78) return CM.sign;
      if (Math.abs(n[0]) > 0.6 && y > 1.2 && y < 2.65 && z > -L / 2 + 0.5 && z < L / 2 - 0.4) {
        const pz = (z + L / 2) % 1.55;
        if (x < 0 && ((z > 3.3 && z < 4.5) || (z > -1.0 && z < 0.2))) return CM.glassD;
        return pz < 0.12 ? CM.black : CM.glass;
      }
      if (x < 0 && Math.abs(n[0]) > 0.6 && y < 1.2 && ((z > 3.3 && z < 4.5) || (z > -1.0 && z < 0.2))) return CM.glassD;
      if (z < -L / 2 + 0.25 && n[2] < -0.35 && y > 1.5 && y < 2.7) return CM.glass;
      if (y < bt + 0.12) return CM.black;
      return CM.paint;
    }
    if (S.bed && z > S.bed[0] && z < S.bed[1] && n[1] > 0.7 && Math.abs(x) < hw * 0.9) return CM.black;
    if (S.clad && y < bt + 0.13) return CM.black;
    if (z > L / 2 - 0.35 && n[2] > 0.35 && y < S.intake[2] && y > S.intake[1] - 0.02 && Math.abs(x) < S.intake[0]) return CM.gloss;
    if (z < -L / 2 + 0.35 && n[2] < -0.35 && y < S.botR + 0.1) return CM.black;
    return CM.paint;
  };
  acc.grid(P, bodyMat, true);

  /* ---- pavillon vitré ---- */
  const G = S.gh;
  if (G) {
    const zm = (G.zB + G.zC) / 2, hl = Math.max(0.01, (G.zB - G.zC) / 2);
    const roofAt = (z) => G.roof - G.drop * ((z - zm) / hl) ** 2;
    const ghTop = (z) => {
      if (z >= G.zB) { const u = clamp((G.zA - z) / (G.zA - G.zB), 0, 1); return lerp(top(G.zA), roofAt(G.zB), 1 - Math.pow(1 - u, G.ws)); }
      if (z <= G.zC) { const u = clamp((z - G.zD) / (G.zC - G.zD), 0, 1); return lerp(top(G.zD), roofAt(G.zC), 1 - Math.pow(1 - u, G.rw)); }
      return roofAt(z);
    };
    const gz = [];
    const gs = hi ? 0.16 : far ? 0.6 : 0.34;
    for (let z = G.zD; z < G.zA; z += gs) gz.push(z);
    gz.push(G.zA, G.zB, G.zC);
    if (!far) { gz.push(G.zB + 0.02, G.zC - 0.02); for (const pl of G.pillars) gz.push(pl[0], pl[1]); }
    const sail = G.zA - (hi ? 0.2 : 0.22); if (!far) gz.push(sail);
    if (hi) for (let k = 1; k < 4; k++) { gz.push(G.zA - (G.zA - G.zB) * k * k / 16); gz.push(G.zD + (G.zC - G.zD) * k * k / 16); }
    gz.sort((a, b) => a - b);
    const GZ = []; for (const z of gz) if (z >= G.zD - 1e-6 && z <= G.zA + 1e-6 && (!GZ.length || z - GZ[GZ.length - 1] > 0.004)) GZ.push(z);
    const nCorner = hi ? 3 : far ? 1 : 2, nTop = hi ? 2 : 1;
    const GP = GZ.map(z => {
      const yt = ghTop(z), base = top(z) - 0.07;
      const wB = Math.max(0.05, hwAt(z, top(z) - 0.035) * 0.985);
      const h = Math.max(0.001, yt - base);
      const wT = Math.max(0.08, wB - G.tumble * h);
      const rc = Math.max(0.004, Math.min(G.rc, h * 0.45, wT * 0.4));
      const pts = [];
      const sx0 = wB, sy0 = base, sx1 = wT, sy1 = yt - rc;
      const seal = Math.min(0.09, h * 0.4) / Math.max(0.001, sy1 - sy0);
      for (const f of (far ? [0, 1] : [0, seal, 0.55, 1])) pts.push([lerp(sx0, sx1, Math.min(1, f)), lerp(sy0, sy1, Math.min(1, f))]);
      for (let k = 1; k <= nCorner; k++) { const a = (k / nCorner) * Math.PI / 2; pts.push([wT - rc + rc * Math.cos(a), yt - rc + rc * Math.sin(a)]); }
      for (let k = 1; k <= nTop; k++) { const x = (wT - rc) * (1 - k / nTop); pts.push([x, yt + 0.012 * (1 - (x / wT) ** 2)]); }
      const ring = pts.slice();
      for (let k = pts.length - 2; k >= 0; k--) ring.push([-pts[k][0], pts[k][1]]);
      return ring.map(([x, y]) => [x, y, z]);
    });
    const nSide = far ? 1 : 3, nHalf = nSide + 1 + nCorner + nTop; // points par demi-anneau
    const pillarAt = (z) => { for (const pl of G.pillars) if (z > pl[0] - 1e-4 && z < pl[1] + 1e-4) return pl[2]; return null; };
    const ghMat = (r, c, x, y, z) => {
      const half = c < nHalf - 1 ? c : 2 * nHalf - 3 - c; // segment index miroir
      const zc = (GZ[r] + GZ[r + 1]) / 2;
      if (half === 0 && !far) return G.trim === 'chrome' ? CM.chrome : CM.seal;
      if (half < nSide) { // côté vitré
        const p = pillarAt(zc); if (p) return p === 'paint' ? CM.paint : CM.gloss;
        if (zc > sail) return CM.gloss;
        return CM.glass;
      }
      if (half < nSide + nCorner) { // arrondi : montants / gouttière
        return G.roofCol === 'gloss' && zc < G.zB && zc > G.zC ? CM.gloss : CM.paint;
      }
      // dessus : pare-brise, toit, lunette
      if (zc > G.zB) return CM.glass;
      if (zc < G.zC) return CM.glass;
      return G.roofCol === 'gloss' ? CM.gloss : CM.paint;
    };
    acc.grid(GP, ghMat, false);
    // rétroviseurs
    const mz = G.zA - 0.16, my = top(mz) + 0.06, mx = hwAt(mz, top(mz) - 0.04) + 0.02;
    if (!far) for (const s of [1, -1]) {
      const hs = sph(0.1, hi ? 10 : 6, hi ? 6 : 4, 0, 0, 0, 1.05, 0.6, 0.42); hs.translate(s * (mx + 0.115), my + 0.02, mz);
      acc.geo(hs, (x, y, z) => (z < (mz - 0.012) * 3 ? CM.glassD : CM.paint));
      acc.geo(bx(0.09, 0.035, 0.07, s * (mx + 0.02), my - 0.02, mz + 0.01), CM.black);
    }
    if (G.rails && !far) {
      const ry = G.roof + 0.03;
      for (const s of [1, -1]) {
        const wx = Math.max(0.1, hwAt(zm, top(zm) - 0.035) * 0.985 - G.tumble * (G.roof - top(zm) + 0.07)) * 0.82;
        acc.geo(bx(0.035, 0.035, G.zB - G.zC + 0.25, s * wx, ry + 0.035, zm), CM.satin);
        for (const zz of [G.zB - 0.05, G.zC + 0.05]) acc.geo(bx(0.04, 0.05, 0.08, s * wx, ry + 0.01, zz), CM.black);
      }
    }
    if (S.taxi) {
      acc.geo(bx(0.78, 0.04, 0.3, 0, G.roof + 0.04, zm - 0.1), CM.black);
      acc.geo(bx(0.72, 0.15, 0.24, 0, G.roof + 0.13, zm - 0.1), CM.sign);
    }
    if (hi) {
      // antenne aileron
      acc.geo(bx(0.05, 0.05, 0.14, 0, roofAt(G.zC + 0.1) + 0.035, G.zC + 0.1), CM.gloss);
      // v31 : essuie-glaces au pied du pare-brise, couchés sur la vitre
      const wz = G.zA - 0.07, wy = top(G.zA) + 0.03, ang = Math.atan2(ghTop(G.zA - 0.3) - ghTop(G.zA), 0.3);
      for (const [x0, len] of [[-0.62, 0.6], [0.02, 0.56]]) { const g = bx(len, 0.018, 0.022, 0, 0, 0); g.rotateZ(0.08); g.rotateX(-ang * 0.25); g.translate(x0 + len / 2, wy, wz); acc.geo(g, CM.black); }
      if (G.zD < -L / 2 + 0.3 && !S.trunk && !S.bed) { const g = bx(0.42, 0.016, 0.02, 0, 0, 0); g.translate(0, ghTop(G.zD + 0.08) + 0.02, G.zD + 0.08); acc.geo(g, CM.black); }   // essuie-glace arrière (hayon)
    }
  }

  /* ---- projection sur la face avant / arrière ---- */
  const projZ = (x, y, end) => {
    let lo = end > 0 ? L / 2 - 1.1 : -L / 2 + 1.1, hiZ = end > 0 ? L / 2 : -L / 2;
    if (hwAt(lo, y) < Math.abs(x)) return null;
    for (let k = 0; k < 18; k++) { const m = (lo + hiZ) / 2; if (hwAt(m, y) >= Math.abs(x)) lo = m; else hiZ = m; }
    return lo;
  };
  const patch = (mt, nu, nv, fn, end, off, sides = [1, -1]) => {
    for (const sd of sides) {
      const Pp = [];
      for (let i = 0; i <= nu; i++) {
        const row = [];
        for (let j = 0; j <= nv; j++) {
          let [x, y] = fn(i / nu, j / nv);
          let z = projZ(x, y, end);
          if (z === null) { x *= 0.9; z = projZ(x, y, end); if (z === null) z = end * (L / 2 - 0.4); }
          row.push([sd * x, y, z]);
        }
        Pp.push(row);
      }
      // décalage le long de la normale (approchée par le gradient local)
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        const p = Pp[i][j];
        const ex = 0.01, zx = projZ(Math.abs(p[0]) + ex, p[1], end), zy = projZ(Math.abs(p[0]), p[1] + ex, end);
        let nx = zx !== null ? -(zx - p[2]) / ex * Math.sign(p[0] || 1) : Math.sign(p[0]), ny = zy !== null ? -(zy - p[2]) / ex : 0, nz = 1;
        nx *= end; ny *= end; nz *= end;
        const l = Math.hypot(nx, ny, nz); p[0] += nx / l * off; p[1] += ny / l * off; p[2] += nz / l * off;
      }
      acc.grid(Pp, mt, false, (x, y, z) => [x * 0.3, 0, end]);
    }
  };
  const lampFn = (sp) => (u, v) => { const x = lerp(sp[0][0], sp[0][1], u), yl = lerp(sp[1][0], sp[1][1], u), yh = lerp(sp[2][0], sp[2][1], u); return [x, lerp(yl, yh, v)]; };
  const nu = hi ? 6 : far ? 1 : 2, nv = hi ? 3 : 1;
  // phares : verre + bande de jour + clignotant
  patch((r, c, x, y, z) => {
    const u = r / nu, v = c / nv;
    if (hi && u > 0.82) return CM.amber;
    if (hi && v > 0.62) return CM.drl;
    return CM.head;
  }, nu, nv, lampFn(S.fl), 1, 0.006);
  // calandre
  const gr = S.gr;
  if (!far) patch(hi ? (r, c) => (c % 2 === 0 ? CM.gloss : CM.black) : CM.gloss, hi ? 4 : 1, hi ? 4 : 1, (u, v) => [gr[0] * u, lerp(gr[1], gr[2], v)], 1, 0.005, [1, -1]);
  if (hi) patch(CM.chrome, 4, 1, (u, v) => [gr[0] * u * 1.02, lerp(gr[2], gr[2] + 0.02, v)], 1, 0.008);
  // plaques
  if (!far) {
    // v31 : plaques européennes — bandes bleues aux extrémités, caractères sombres (proche seulement)
    const plM = hi ? (r, c) => { const u = (r + 0.5) / 11; if (u > 0.88) return CM.plateB; if (c === 1 && u < 0.84 && u > 0.04 && r % 2 === 0 && r !== 4) return CM.black; return CM.plate; } : CM.plate;
    patch(plM, hi ? 11 : 1, hi ? 3 : 1, (u, v) => [0.26 * u, lerp(S.plF, S.plF + 0.11, hi ? [0, 0.22, 0.78, 1][Math.round(v * 3)] : v)], 1, 0.008);
    patch(plM, hi ? 11 : 1, hi ? 3 : 1, (u, v) => [0.26 * u, lerp(S.plR, S.plR + 0.11, hi ? [0, 0.22, 0.78, 1][Math.round(v * 3)] : v)], -1, 0.008);
  }
  // feux arrière
  patch((r, c) => (hi && (S.tlVert ? c === 0 : r === 0) ? CM.tailDark : (hi && (S.tlVert ? c === nv - 1 && r > nu / 2 : r === nu - 1)) ? CM.amber : CM.tail), nu, nv, lampFn(S.tl), -1, 0.006);
  if (S.bus) { patch(CM.sign, 2, 1, (u, v) => [1.0 * u, lerp(2.72, 2.95, v)], 1, 0.01); }
  // pot(s) d'échappement
  if (S.exh && !far) {
    const ey = S.botR + 0.04, ez = -L / 2 + 0.08;
    const xs = S.exh === 4 ? [0.55, 0.42, -0.42, -0.55] : S.exh === 2 ? [0.5, -0.5] : [0.45];
    for (const x of xs) acc.geo(cyl(0.042, 0.042, 0.22, hi ? 10 : 6, x, ey, ez, Math.PI / 2, 0, 0), CM.chrome);
  }
  // aileron
  if (S.spoiler === 'wing') {
    const sz = -L / 2 + 0.28, sy = top(sz) + 0.2;
    acc.geo(bx(1.56, 0.035, 0.26, 0, sy, sz, -0.08), CM.gloss);
    for (const s of [1, -1]) { acc.geo(bx(0.03, 0.2, 0.12, s * 0.5, sy - 0.1, sz + 0.02), CM.gloss); acc.geo(bx(0.02, 0.09, 0.3, s * 0.78, sy + 0.01, sz), CM.gloss); }
  } else if (S.spoiler === 'lip') {
    const sz = -L / 2 + 0.12; acc.geo(bx(1.2, 0.025, 0.1, 0, top(sz) + 0.02, sz, -0.25), CM.gloss);
  }
  if (S.engineDeck && hi) for (let k = 0; k < 5; k++) { const z = -1.55 - k * 0.11; acc.geo(bx(0.8, 0.012, 0.05, 0, top(z) + 0.005, z), CM.gloss); }

  /* ---- éléments projetés sur les flancs (prises d'air, répétiteurs) ---- */
  const sidePatch = (mt, nu2, nv2, fn, off) => {
    for (const sd of [1, -1]) {
      const Pp = [];
      for (let i = 0; i <= nu2; i++) { const row = []; for (let j = 0; j <= nv2; j++) { const [z, y] = fn(i / nu2, j / nv2); row.push([sd * (hwAt(z, y) + off), y, z]); } Pp.push(row); }
      acc.grid(Pp, mt, false, (x) => [Math.sign(x), 0, 0]);
    }
  };
  if (S.sideIntake && !far) {
    const z0 = zR + rA + 0.1, z1 = z0 + 0.55;
    sidePatch(CM.gloss, hi ? 4 : 1, hi ? 2 : 1, (u, v) => [lerp(z0 + 0.25 * (1 - v), z1, u), lerp(0.4, 0.58, v) - 0.04 * u], 0.003);
  }
  if (hi && G) { const z = zF + rA + 0.12; sidePatch(CM.amber, 1, 1, (u, v) => [z + 0.06 * u, top(z) - 0.16 + 0.03 * v], 0.004); }

  /* ---- détails latéraux : joints de portes, poignées, passages de roue ---- */
  const sideStrip = (z, mt, w = 0.009) => {
    for (const sd of [1, -1]) {
      const rows = [];
      for (const dz of [-w / 2, w / 2]) {
        const zz = z + dz, s = sect(zz), ya = Math.max(arch(zz), s.yb);
        const row = [];
        const y0 = ya + 0.05, y1 = (G ? top(zz) - 0.04 : s.yt - 0.3);
        const nS = hi ? 6 : 2;
        for (let k = 0; k <= nS; k++) { const y = lerp(y0, y1, k / nS), x = hwAt(zz, y) + 0.003; row.push([sd * x, y, zz]); }
        rows.push(row);
      }
      acc.grid(rows, mt, false, (x) => [Math.sign(x), 0, 0]);
    }
  };
  if (hi && S.doors) {
    for (const z of S.doors) sideStrip(z, CM.seal);
    if (S.vanSide) sideStrip(S.doors[1] - 1.05, CM.seal);
    // poignées
    for (let k = 0; k < S.doors.length - 1; k++) {
      const z = S.doors[k] - 0.2 - (k > 0 ? 0.05 : 0), y = top(z) - 0.11;
      for (const sd of [1, -1]) acc.geo(bx(0.03, 0.03, 0.17, sd * (hwAt(z, y) + 0.008), y, z - 0.08), S.vanSide || S.clad ? CM.black : CM.paint);
    }
  }
  if (hi && S.trunk) { // ligne de coffre
    const z = S.trunk, s = sect(z), rows = [];
    for (const dz of [-0.005, 0.005]) { const row = []; for (let k = 0; k <= 8; k++) { const th = (k / 8 - 0.5) * 2 * 1.2; const x = Math.sin(th) * s.w * 0.85, y = top(z + dz) + 0.003 - S.crown * (x / s.w) ** 2; row.push([x, y, z + dz]); } rows.push(row); }
    acc.grid(rows, CM.seal, false, () => [0, 1, 0]);
  }
  if (hi && G && !S.bus && S.gh.zA < L / 2 - 0.5) { // v31 : ligne de capot (joint avant)
    const z = Math.min(L / 2 - S.endF * 0.75, G.zA + (L / 2 - G.zA) * 0.75), s = sect(z), rows = [];
    for (const dz of [-0.005, 0.005]) { const row = []; for (let k = 0; k <= 8; k++) { const th = (k / 8 - 0.5) * 2 * 1.2; const x = Math.sin(th) * s.w * 0.8, y = top(z + dz) + 0.003 - S.crown * (x / s.w) ** 2; row.push([x, y, z + dz]); } rows.push(row); }
    acc.grid(rows, CM.seal, false, () => [0, 1, 0]);
  }
  // bord des passages de roue (jonc) : liseré sombre ou élargisseur noir (SUV, pick-up)
  if (!far) {
    const wd = S.clad ? 0.075 : 0.022, nA = hi ? 16 : 6;
    for (const zc of [zF, zR]) for (const sd of [1, -1]) {
      const rows = [];
      for (const rr of [rA - 0.004, rA + wd]) {
        const row = [];
        for (let k = 0; k <= nA; k++) {
          const a = Math.PI * k / nA, z = zc + Math.cos(a) * rr, y = cyA + Math.sin(a) * rr;
          const yy = Math.max(y, bot0(z) + 0.01), x = Math.max(hwAt(z, yy), hwAt(z, yy + 0.03), xIn + 0.1) + (S.clad ? 0.012 : 0.004);
          row.push([sd * x, yy, z]);
        }
        rows.push(row);
      }
      const am = S.clad ? CM.black : CM.seal;
      acc.grid(rows, (r, c, x, y, z, n) => (n[1] > 0.45 ? null : am), false, (x) => [Math.sign(x), 0, 0]);
    }
  }
  // parois intérieures des passages de roue (on ne voit pas à travers la voiture)
  for (const zc of [zF, zR]) for (const sd of [1, -1]) {
    const xw = hw * plan(zc) * 0.985 - S.tw - 0.06;
    acc.geo(bx(0.02, cyA + rA - 0.1, 2 * rA, sd * xw, 0.1 + (cyA + rA - 0.1) / 2, zc), CM.under);
  }
  if (S.bed && hi) { // ridelle et hayon
    acc.geo(bx(hw * 1.9, 0.04, 0.05, 0, top(S.bed[1]) + 0.005, S.bed[1] + 0.02), CM.black);
  }

  /* ---- roues ---- */
  const wheelParts = wheelGeoParts(S, lod);
  for (const zc of [zF, zR]) for (const sd of [1, -1]) {
    const xw = hw * plan(zc) * 0.985 - S.tw / 2 - 0.015;
    acc.wh = [sd * xw, S.wR, zc, zc === zF ? 2 : 1];
    for (const [g, mt] of wheelParts) { const gg = g.clone(); gg.translate(xw, S.wR, zc); acc.geo(gg, mt, sd < 0); }
    acc.wh = [0, 0, 0, 0];
  }
  return acc.build();
}
/* pneu + jante + disque, axe x, face extérieure vers +x, centrés en 0 */
function wheelGeoParts(S, lod) {
  const hi = lod === 0, far = lod === 2;
  const key = (S.rimStyle || 'alloy5') + S.wR + S.tw + 'L' + lod + (S.rimDark ? 'd' : '');
  if (!wheelGeoParts.cache) wheelGeoParts.cache = {};
  if (wheelGeoParts.cache[key]) return wheelGeoParts.cache[key];
  const CM = carMatPalette(), hwT = S.tw / 2, rr = S.wR * (S.rimStyle === 'bus' ? 0.58 : 0.66);
  const R = lod === 2 ? S.wR / Math.cos(Math.PI / 6) : S.wR; // polygone circonscrit : le pneu touche le sol même à 6 côtés
  const seg = hi ? 18 : far ? 6 : 8;
  const prof = hi ? [[rr, -hwT * 0.92], [R - 0.045, -hwT], [R - 0.012, -hwT + 0.02], [R, -hwT + 0.05], [R, hwT - 0.05], [R - 0.012, hwT - 0.02], [R - 0.045, hwT], [rr, hwT * 0.92]]
    : far ? [[rr, -hwT], [R, -hwT], [R, hwT], [rr, hwT]] : [[rr, -hwT], [R - 0.02, -hwT], [R, 0], [R - 0.02, hwT], [rr, hwT]];
  const tire = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), seg); tire.rotateZ(-Math.PI / 2);
  const parts = [[tire, CM.rubber]];
  const rimM = S.rimDark ? CM.rimDark : CM.rim;
  const face = hwT * 0.55;
  const disk = (r, x, sg, mt) => { const g = new THREE.CircleGeometry(r, sg); g.rotateY(Math.PI / 2); g.translate(x, 0, 0); parts.push([g, mt]); };
  const st = S.rimStyle;
  if (!hi) {
    disk(rr, face - 0.01, far ? 6 : 8, st === 'steel6' || st === 'bus' ? CM.steel : rimM);
  } else {
    disk(rr * 0.99, -hwT * 0.3, 12, CM.under);          // fond de jante sombre
    disk(rr * 0.8, face - 0.06, 14, CM.disc);            // disque de frein
    const lip = new THREE.TorusGeometry(rr * 0.97, 0.013, 3, seg); lip.rotateY(Math.PI / 2); lip.translate(face, 0, 0); parts.push([lip, rimM]);
    if (st === 'steel' || st === 'steel6' || st === 'bus') {
      disk(rr * 0.94, face - 0.015, 16, st === 'steel' ? CM.satin : CM.steel);
      const nH = st === 'steel6' ? 6 : st === 'bus' ? 10 : 8;
      for (let k = 0; k < nH; k++) { const a = k / nH * Math.PI * 2, g = new THREE.CircleGeometry(rr * 0.09, 6); g.rotateY(Math.PI / 2); g.translate(face - 0.01, Math.cos(a) * rr * 0.62, Math.sin(a) * rr * 0.62); parts.push([g, CM.under]); }
      parts.push([cyl(rr * 0.3, rr * 0.34, 0.04, 10, face, 0, 0, 0, 0, Math.PI / 2), st === 'bus' ? CM.steel : CM.satin]);
    } else {
      const n = st === 'multi' ? 10 : 5;
      for (let k = 0; k < n; k++) {
        const a = k / n * Math.PI * 2;
        const mk = (w, off) => { const g = bx(0.028, rr * 0.86, w, 0, 0, 0); g.translate(0, rr * 0.47, 0); g.rotateX(a + off); g.translate(face, 0, 0); return g; };
        if (st === 'sport') { parts.push([mk(0.028, 0.09), rimM]); parts.push([mk(0.028, -0.09), rimM]); }
        else parts.push([mk(st === 'multi' ? 0.03 : 0.07, 0), rimM]);
      }
      parts.push([cyl(rr * 0.24, rr * 0.26, 0.05, 10, face + 0.005, 0, 0, 0, 0, Math.PI / 2), rimM]);
      disk(rr * 0.09, face + 0.031, 8, CM.chrome);
    }
  }
  wheelGeoParts.cache[key] = parts;
  return parts;
}

/* ---------------- bibliothèque (construction paresseuse) ---------------- */
const CarLib = {
  geo: {}, stats: {},
  get(type, lod = 0) {
    if (lod === true) lod = 0; else if (lod === false) lod = 1;
    const k = type + ':' + lod;
    if (!this.geo[k]) { const t0 = performance.now(); this.geo[k] = buildCarGeo(type, lod); this.stats[k] = { ms: performance.now() - t0, tris: this.geo[k].attributes.position.count / 3 }; }
    return this.geo[k];
  },
};

/* ---------------- voiture individuelle (trafic, joueur) ---------------- */
/* v44 : un matériau de vitres par voiture (il partage les réglages de la carrosserie : vitres brisées, pneus…) */
const CarGlassMat = { get(mat) { const g = makeCarMaterial(mat); g.roughness = 0.5; return g; } };
function makeCarMesh(type, colorHex) {
  if (type === 'police') return makePoliceCar(false, Math.floor(Math.random() * 10));
  const mat = makeCarMaterial(); mat.userData.u.uPaint.value.setHex(colorHex);
  const mesh = new THREE.Mesh(CarLib.get(type, true), mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  const g = new THREE.Group(); g.add(mesh);
  // v44 : vitres transparentes (occupants visibles) : même géométrie, seules les vitres sont dessinées, en transparence
  //   créée à la demande et retirée de la scène quand personne n'est visible (aucun objet en plus dans la scène au loin)
  if (CAR_TYPES[type].taxi && M.taxiSign) {
    const S = CAR_TYPES.taxi, zm = (S.gh.zB + S.gh.zC) / 2 - 0.1;
    for (const s of [1, -1]) { const p = new THREE.Mesh(GeoLib.taxiPlane || (GeoLib.taxiPlane = new THREE.PlaneGeometry(0.6, 0.12)), M.taxiSign); p.position.set(0, S.gh.roof + 0.13, zm + s * 0.123); p.rotation.y = s > 0 ? 0 : Math.PI; g.add(p); }
  }
  return { group: g, mesh, mat, u: mat.userData.u, type, lod: 0 };
}
/* passage proche / lointain pour une voiture individuelle */
function carMeshLOD(mm, dist) {
  if (!mm.mesh || !mm.type) return;
  const lod = dist < Math.max(CarPool.hiDist * 1.2, mm.dgeo ? 75 : 0) ? 0 : dist < CarPool.loDist ? 1 : 2;   // v24 : une voiture abîmée garde ses bosses plus loin
  if (lod !== mm.lod) { mm.lod = lod; mm.mesh.geometry = lod === 0 && mm.dgeo ? mm.dgeo : CarLib.get(mm.type, lod); mm.mesh.castShadow = lod === 0 || CarPool.loShadow; }
  const see = !!mm.see && lod < 2 && !!mm.mat;
  if (see && !mm.glass) { mm.glass = new THREE.Mesh(mm.mesh.geometry, CarGlassMat.get(mm.mat)); mm.glass.renderOrder = 2; mm.glass.castShadow = false; }
  if (mm.glass) { mm.glass.geometry = mm.mesh.geometry; if (see && mm.glass.parent !== mm.mesh) mm.mesh.add(mm.glass); else if (!see && mm.glass.parent) mm.glass.parent.remove(mm.glass); }
  if (mm.u && mm.u.uSee) mm.u.uSee.value = see ? 1 : 0;
}
function carDims(type) {
  if (type === 'police') return { L: 5.05, W: 1.95, mass: 1850, I: 3300 };
  const S = CAR_TYPES[type] || CAR_TYPES.sedan;
  return { L: S.L, W: S.W, H: S.H, mass: S.drive.mass, I: S.drive.I, wR: S.wR };
}
/* types garés par quartier (pondérations) */
const PARK_MIX = {
  centre: [['city', 2], ['hatch', 3], ['hatch2', 2], ['sedan', 3], ['sedan2', 2], ['wagon', 1], ['suv', 1.5], ['suv2', 0.8], ['coupe', 0.8], ['sport', 0.3], ['taxi', 0.6], ['van', 0.6], ['cross', 1.6], ['mpv', 0.8], ['lux', 0.6], ['muscle', 0.25], ['retro', 0.25], ['truck', 0.35], ['concept', 0.08]],
  ville: [['city', 2], ['hatch', 3], ['hatch2', 2], ['sedan', 2.5], ['sedan2', 1.5], ['wagon', 1.5], ['suv', 2], ['suv2', 1], ['coupe', 0.5], ['sport', 0.15], ['van', 0.8], ['pickup', 0.4], ['cross', 1.8], ['mpv', 1.1], ['lux', 0.35], ['muscle', 0.3], ['retro', 0.3], ['truck', 0.4], ['concept', 0.05]],
  indus: [['van', 4], ['pickup', 2.5], ['hatch', 1.5], ['sedan', 1], ['suv', 1], ['wagon', 1], ['city', 0.6], ['truck', 2.5], ['cross', 0.6], ['retro', 0.3]],
  banlieue: [['hatch', 2], ['hatch2', 1.5], ['wagon', 2], ['suv', 2.5], ['suv2', 1.5], ['sedan', 1.5], ['city', 1], ['pickup', 1], ['van', 0.6], ['coupe', 0.3], ['cross', 2], ['mpv', 1.6], ['muscle', 0.3], ['retro', 0.25]],
  villas: [['suv2', 3], ['suv', 2], ['sedan2', 2.5], ['coupe', 2], ['sport', 1.2], ['wagon', 1], ['hatch2', 0.8]],
  campagne: [['pickup', 3], ['suv', 2], ['wagon', 2], ['hatch', 1.5], ['van', 1], ['city', 1], ['cross', 1.2], ['retro', 0.5], ['truck', 0.6]],
};
function pickCarType(R, district) {
  const L = PARK_MIX[district] || PARK_MIX.ville;
  let s = 0; for (const [, w] of L) s += w;
  let r = R() * s; for (const [t, w] of L) { r -= w; if (r <= 0) return t; }
  return L[0][0];
}
const CAR_PAINTS = {
  common: [0xd9d9d6, 0xe9e9e6, 0x1c1d20, 0x2b2b2b, 0x8b8f94, 0x5a5f66, 0xb4b8bc, 0x2a3f73, 0x16365a, 0x7a1d1d, 0x3d4a3a, 0x9b8a6a, 0x6a1f3a, 0xc9b27a, 0x2f5f8a, 0x4a4f55],
  bright: [0xc8231e, 0xf0b400, 0x1d5fd6, 0xff6a00, 0x16a05a, 0xe6e6e6, 0x111214, 0x7d2bb8],
};
function pickPaint(R, type) {
  if (type === 'taxi') return 0xf2c21b;
  if (type === 'truck' && R() < 0.7) return R() < 0.6 ? 0xeeeeec : 0xc9ccd0;
  if (type === 'lux' && R() < 0.75) return [0x111214, 0x1c2430, 0x2b2b2e, 0xd8d8d4][Math.floor(R() * 4)];
  if ((type === 'sport' || type === 'coupe' || type === 'muscle' || type === 'concept') && R() < 0.6) return CAR_PAINTS.bright[Math.floor(R() * CAR_PAINTS.bright.length)];
  if (type === 'van' && R() < 0.55) return R() < 0.7 ? 0xeeeeec : 0xd8d8d4;
  return CAR_PAINTS.common[Math.floor(R() * CAR_PAINTS.common.length)];
}

/* ---------------- voitures garées : instanciation globale avec LOD par instance ----------------
   Chaque secteur fournit sa liste ch.parked (type, x, y, z, yaw, couleur). Toutes les 0,25 s,
   on répartit les voitures visibles entre une instance détaillée (proches) et une instance
   légère (loin) par type : 2 appels de dessin par type, quel que soit le nombre de secteurs. */
const CarPool = {
  night: 0,
  scene: null, pools: {}, mat: null, t: 0, hiDist: 26, loDist: 140, maxDist: 360, hiCap: 24, loCap: 160, farCap: 700, loShadow: true, dirty: true, _cp: new THREE.Vector3(), _cf: new THREE.Vector3(),
  init(scene) { this.scene = scene; this.mat = makeCarMaterial(); },
  setQuality(q) {
    this.hiDist = q.carHi || 60; this.loDist = q.carLo || 140; this.maxDist = q.carFar || 360; this.loShadow = q.shadow >= 2048;
    for (const k in this.pools) { this.pools[k][1].castShadow = q.shadow > 0; this.pools[k][2].castShadow = false; }   // v30 : les lointaines (au-delà de la zone d'ombre) ne coûtent plus rien au calcul des ombres
    this.dirty = true;
  },
  pool(type) {
    let p = this.pools[type];
    if (!p) {
      const mk = (lod, cap, shadow) => {
        const m = new THREE.InstancedMesh(CarLib.get(type, lod), this.mat, cap);
        m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
        m.count = 0; m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true;
        this.scene.add(m); return m;
      };
      p = this.pools[type] = [mk(0, this.hiCap, true), mk(1, this.loCap, true), mk(2, this.farCap, false)];
    }
    return p;
  },
  update(dt, camera, chunks, night) {
    const u = this.mat.userData.u; u.uTail.value = 0.12 + night * 0.25; u.uHead.value = 0; u.uDrl.value = 0; u.uSign.value = 0.1 + night * 0.9;
    this.t -= dt;
    const cp = camera.position;
    if (!this.dirty && this.t > 0 && this._cp.distanceToSquared(cp) < 16) return;
    this.t = 0.25; this.dirty = false; this._cp.copy(cp);
    camera.getWorldDirection(this._cf);
    const fx = this._cf.x, fz = this._cf.z, fl = Math.hypot(fx, fz) || 1;
    const cnt = {};
    const d0 = this.hiDist * this.hiDist, d1 = this.loDist * this.loDist, far2 = this.maxDist * this.maxDist, caps = [this.hiCap, this.loCap, this.farCap];
    for (const [, ch] of chunks) {
      if (!ch.parked || !ch.parked.length) continue;
      const cxw = ch.cx * CHUNK + CHUNK / 2 - cp.x, czw = ch.cz * CHUNK + CHUNK / 2 - cp.z;
      if (cxw * cxw + czw * czw > (this.maxDist + 180) ** 2) continue;
      for (const c of ch.parked) {
        if (c.dead) continue;
        const dx = c.x - cp.x, dz = c.z - cp.z, d2 = dx * dx + dz * dz;
        if (d2 > far2) continue;
        if (d2 > 400 && (dx * fx + dz * fz) / fl < -Math.sqrt(d2) * 0.35) continue; // derrière la caméra
        const p = this.pool(c.type);
        const k = cnt[c.type] || (cnt[c.type] = [0, 0, 0]);
        let lod = d2 < d0 ? 0 : d2 < d1 ? 1 : 2;
        while (lod < 3 && k[lod] >= caps[lod]) lod++;
        if (lod > 2) continue;
        const m = p[lod], i = k[lod]++;
        _m4.makeRotationY(c.yaw); _m4.elements[12] = c.x; _m4.elements[13] = c.y; _m4.elements[14] = c.z;
        m.setMatrixAt(i, _m4);
        _ccol.setHex(c.color); m.instanceColor.setXYZ(i, _ccol.r, _ccol.g, _ccol.b);
      }
    }
    for (const t in this.pools) {
      const p = this.pools[t], n = cnt[t] || [0, 0, 0];
      for (let l = 0; l < 3; l++) { p[l].count = n[l]; p[l].visible = n[l] > 0; if (n[l]) { p[l].instanceMatrix.needsUpdate = true; p[l].instanceColor.needsUpdate = true; } }   // pas d'appel de dessin pour un groupe vide
    }
  },
};

/* ---------------- circulation lointaine en instances ----------------
   Au-delà de quelques dizaines de mètres, les voitures qui roulent ne sont plus dessinées une par une :
   elles passent dans des groupes instanciés par modèle (2 appels de dessin par modèle présent),
   ce qui permet une circulation bien plus dense sans multiplier les appels de dessin.
   Les voitures proches gardent leur maillage individuel (roues qui tournent, feux stop, enseigne de taxi). */
const TrafficPool = {
  pools: {}, mat: null, scene: null, near: 60, loCap: 140, farCap: 220, shadowLo: true, shadowFar: false, stats: { inst: 0, solo: 0 },
  init(scene) { this.scene = scene; this.mat = makeCarMaterial(); },
  setQuality(q) {
    this.near = Math.max(38, (q.carHi || 30) * 1.4);   // v22 : plus de voitures → les lointaines passent plus tôt en instances (aucune différence visible au-delà de 38 m)
    this.shadowLo = q.shadow > 0; this.shadowFar = false;   // v30   // v24 : cette ligne était avalée par le commentaire ci-dessus
    for (const k in this.pools) { this.pools[k][0].castShadow = this.shadowLo; this.pools[k][1].castShadow = this.shadowFar; }
  },
  pool(type) {
    let p = this.pools[type];
    if (!p) {
      const mk = (lod, cap, shadow) => {
        const m = new THREE.InstancedMesh(CarLib.get(type, lod), this.mat, cap);
        m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.count = 0; m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.visible = false;
        this.scene.add(m); return m;
      };
      p = this.pools[type] = [mk(1, this.loCap, this.shadowLo), mk(2, this.farCap, this.shadowFar)];
    }
    return p;
  },
  /* à appeler après la mise à jour du trafic (positions à jour) */
  update(cars, camera, night) {
    if (!this.mat) return;
    const u = this.mat.userData.u; u.uHead.value = night * 2.4; u.uTail.value = 0.15 + night * 0.9; u.uDrl.value = 0.5; u.uSign.value = 0.25 + night * 1.4; u.uBrake.value = 0;
    const cp = camera.position; camera.getWorldDirection(_tpF);
    const fx = _tpF.x, fz = _tpF.z, fl = Math.hypot(fx, fz) || 1, n2 = this.near * this.near, lo2 = CarPool.loDist * CarPool.loDist, caps = [this.loCap, this.farCap];
    const cnt = {}; let inst = 0, solo = 0;
    for (const c of cars) {
      const mm = c.mm;
      // voitures particulières : maillage individuel (proches, accidentées, laissées par le joueur, police)
      if (!mm || !mm.u || !mm.type || c.pveh || c.keep || c.mode === 'dyn' || !CAR_TYPES[mm.type]) { if (!c.mesh.visible) c.mesh.visible = true; solo++; continue; }
      const dx = c.pos.x - cp.x, dz = c.pos.z - cp.z, d2 = dx * dx + dz * dz;
      if (d2 < n2 || (mm.dgeo && d2 < 90 * 90)) { if (!c.mesh.visible) c.mesh.visible = true; solo++; continue; }   // v24 : voiture cabossée dessinée seule jusqu'à 90 m
      c.mesh.visible = false;
      if ((dx * fx + dz * fz) / fl < -Math.sqrt(d2) * 0.35) continue;   // derrière la caméra
      const k = cnt[mm.type] || (cnt[mm.type] = [0, 0]);
      let lod = d2 < lo2 ? 0 : 1; if (k[lod] >= caps[lod]) lod = 1 - lod; if (k[lod] >= caps[lod]) continue;
      const m = this.pool(mm.type)[lod], i = k[lod]++;
      const s = Math.sin(c.yaw), co = Math.cos(c.yaw), e = _m4.elements;
      e[0] = co; e[1] = 0; e[2] = -s; e[3] = 0; e[4] = 0; e[5] = 1; e[6] = 0; e[7] = 0; e[8] = s; e[9] = 0; e[10] = co; e[11] = 0; e[12] = c.pos.x; e[13] = c.pos.y; e[14] = c.pos.z; e[15] = 1;
      m.setMatrixAt(i, _m4);
      _ccol.setHex(c.color); m.instanceColor.setXYZ(i, _ccol.r, _ccol.g, _ccol.b);
      inst++;
    }
    for (const t in this.pools) {
      const p = this.pools[t], n = cnt[t] || [0, 0];
      for (let l = 0; l < 2; l++) { p[l].count = n[l]; p[l].visible = n[l] > 0; if (n[l]) { p[l].instanceMatrix.needsUpdate = true; p[l].instanceColor.needsUpdate = true; } }
    }
    this.stats.inst = inst; this.stats.solo = solo;
  },
};
const _tpF = new THREE.Vector3();
