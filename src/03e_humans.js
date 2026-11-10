/* =====================================================================
   Module 03e : personnages humains réalistes
   - corps humain complet MakeHuman (CC0) : visage, yeux, cils, mains à cinq
     doigts, pieds ; morphologie par personne (homme/femme, corpulence,
     musculature, âge) appliquée par morphes dans le shader
   - squelette du jeu (27 os, dont pouce et deux phalanges pour les doigts) ;
     poses calculées à chaque image (marche et course avec IK, attente,
     conversation, téléphone, assis, chute) puis envoyées au GPU dans une
     texture : TOUTE une foule se dessine en 3 appels (un par niveau de détail)
   - vêtements peints et épaissis selon la tenue : manches longues / courtes,
     pantalon / short, jupe, robe ou manteau (jupe adaptable du maillage),
     chaussures, cheveux courts, longs, chignon, frisés, barbe ; accessoires
   - trois niveaux de détail choisis à chaque image selon la distance
   Repli automatique sur les anciens personnages si le GPU ne lit pas les
   textures flottantes dans le vertex shader.
   ===================================================================== */
const HB = {};                    // index des os par nom
const H_TEXW = 128, H_BONES = 27; // largeur de la texture des poses (os × 4 texels + données)
const _hq = new THREE.Quaternion(), _hq2 = new THREE.Quaternion(), _hv = new THREE.Vector3(), _hv2 = new THREE.Vector3(), _hm = new THREE.Matrix4(), _hm2 = new THREE.Matrix4(), _he = new THREE.Euler(), _hs = new THREE.Vector3(1, 1, 1);
const _hDown = new THREE.Vector3(0, -1, 0);

const HumanLib = {
  ready: false, geos: [], mat: null, depthMat: null, supportedCache: null,
  /* le GPU sait-il lire des textures flottantes dans le vertex shader ? */
  supported() {
    if (this.supportedCache !== null) return this.supportedCache;
    if (HEADLESS || typeof HUMAN_DATA === 'undefined') return (this.supportedCache = typeof HUMAN_DATA !== 'undefined');
    let ok = false;
    try {
      const r = typeof Game !== 'undefined' && Game.renderer;
      if (r) ok = r.capabilities.floatVertexTextures && r.capabilities.maxVertexTextures > 0;
      else { const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl'); ok = !!gl && gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) > 0 && (!!c.getContext('webgl2') || !!gl.getExtension('OES_texture_float')); }
    } catch (e) { ok = false; }
    return (this.supportedCache = ok);
  },
  dec(b64, T) { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new T(u.buffer); },
  init() {
    if (this.ready) return; this.ready = true;
    const D = HUMAN_DATA, nv = D.nv;
    D.bones.forEach((b, i) => HB[b.name] = i);
    const pq = this.dec(D.pos, Int16Array), pos = new Float32Array(nv * 3);
    for (let i = 0; i < nv * 3; i++) pos[i] = pq[i] / 32767 * D.ext;
    this.pos = pos;
    const A = {
      position: new THREE.BufferAttribute(pos, 3),
      normal: new THREE.BufferAttribute(this.dec(D.nrm, Int8Array), 3, true),
      skinIndex: new THREE.BufferAttribute(this.dec(D.skin, Uint8Array), 4),
      skinWeight: new THREE.BufferAttribute(this.dec(D.wgt, Uint8Array), 4, true),
      aInfo: new THREE.BufferAttribute(this.dec(D.info, Uint8Array), 4),
    };
    for (const m of ['dF', 'dM', 'dW', 'dMu', 'dOld']) A[m] = new THREE.BufferAttribute(this.dec(D.morph[m], Int8Array), 3, true);
    this.info = A.aInfo.array;
    this.geos = D.lods.map((l) => {
      const g = new THREE.InstancedBufferGeometry();
      for (const k in A) g.setAttribute(k, A[k]);
      g.setIndex(new THREE.BufferAttribute(this.dec(l, Uint16Array), 1));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
      return g;
    });
    this.ms0 = new THREE.Vector4(D.mScale.dF, D.mScale.dM, D.mScale.dW, D.mScale.dMu);
    this.ms1 = new THREE.Vector4(D.mScale.dOld, 0, 0, 0);
    this.accInit();
  },
  /* code commun aux matériaux (couleur et ombre) : morphes, vêtements, peau, squelette */
  vertexPatch(sh, tex, color) {
    sh.uniforms.uBones = { value: tex }; sh.uniforms.uTexH = { value: tex.image.height };
    sh.uniforms.uMS0 = { value: this.ms0 }; sh.uniforms.uMS1 = { value: this.ms1 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 skinIndex; attribute vec4 skinWeight;
        attribute vec4 aInfo; attribute vec3 dF; attribute vec3 dM; attribute vec3 dW; attribute vec3 dMu; attribute vec3 dOld; attribute float aSlot;
        uniform sampler2D uBones; uniform float uTexH; uniform vec4 uMS0; uniform vec4 uMS1;
        varying vec4 vInfo; varying vec3 vRest; varying float vSlot;
        vec4 hTex(float x) { return texture2D(uBones, vec2((x + 0.5) / ${H_TEXW}.0, (aSlot + 0.5) / uTexH)); }
        mat4 hBone(float b) { float x = b * 4.0; return mat4(hTex(x), hTex(x + 1.0), hTex(x + 2.0), hTex(x + 3.0)); }
        float hScalp(vec3 p, float ey) { return step(ey + mix(-0.04, 0.052, smoothstep(-0.07, 0.07, p.z)), p.y); }`)
      .replace('#include <skinbase_vertex>', `
        vec4 hM = hTex(108.0);   // femme→homme, corpulence, musculature, âge
        vec4 hC = hTex(109.0);   // manches, jambes du pantalon, cheveux longs, longueur de jupe / manteau
        vec4 hS = hTex(110.0);   // coiffure, barbe, épaisseur du haut, chaussures
        mat4 hSk = hBone(skinIndex.x) * skinWeight.x + hBone(skinIndex.y) * skinWeight.y + hBone(skinIndex.z) * skinWeight.z + hBone(skinIndex.w) * skinWeight.w;
        vec3 hPos = position + dF * (uMS0.x * (1.0 - hM.x)) + dM * (uMS0.y * hM.x) + dW * (uMS0.z * hM.y) + dMu * (uMS0.w * hM.z) + dOld * (uMS1.x * hM.w);
        float hPart = aInfo.x, hT = (aInfo.y - 50.0) / 100.0, hLayer = aInfo.w;
        float hIn = 0.0, hHide = 0.0;
        if (hLayer > 0.5 && hLayer < 1.5) { if (hC.z < 0.5) hHide = 1.0; }
        else if (hLayer > 1.5 && hLayer < 2.5) { if (hC.w < 0.01) hHide = 1.0; else { float hem = 0.13 - hC.w * 0.85; if (hPos.y < hem) { hPos.y = hem; } hIn = 0.02; } }
        else if (hLayer < 0.5) {
          if (hPart > 0.5 && hPart < 1.5) hIn = hS.z;
          else if (hPart > 1.5 && hPart < 3.5) hIn = hT < hC.x ? hS.z * 0.8 : 0.0;
          else if (hPart > 4.5 && hPart < 6.5) { hIn = hT < hC.y ? 0.006 : 0.0; if (hC.w > 0.01 && hT < hC.w * 1.05) hIn = -0.012; }
          else if (hPart > 6.5 && hPart < 7.5) hIn = hS.w > 0.5 ? 0.011 : 0.002;
          else if (hPart < 0.5 && hPos.y < 0.612) hIn = hS.z;
          else if (hPart < 0.5) { float sc = hScalp(hPos, hTex(111.0).x); hIn = sc * (hS.x > 3.5 ? 0.0 : hS.x > 2.5 ? 0.028 : 0.009); { float ey = hTex(111.0).x; if (hS.y > 0.5 && hPos.y < ey - 0.05 && hPos.y > ey - 0.125 + (0.12 - hPos.z) * 0.25 && hPos.z > 0.05 && abs(hPos.x) < 0.075) hIn = max(hIn, 0.003); } }
        }
        vec3 hNrm = normal;
        hPos += hNrm * hIn;
        ${color ? 'vInfo = aInfo; vRest = hPos; vSlot = aSlot;' : ''}`)
      .replace('#include <skinnormal_vertex>', 'objectNormal = (hSk * vec4(objectNormal, 0.0)).xyz;')
      .replace('#include <begin_vertex>', 'vec3 transformed = (hSk * vec4(hPos, 1.0)).xyz;')
      .replace('#include <skinning_vertex>', '')
      .replace('#include <project_vertex>', '#include <project_vertex>\n        if (hHide > 0.5) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);   // partie absente : hors du champ');
  },
  makeMaterials(tex) {
    const self = this;
    const m = std({ color: 0xffffff, roughness: 0.6, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      self.vertexPatch(sh, tex, true);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform sampler2D uBones; uniform float uTexH;
          varying vec4 vInfo; varying vec3 vRest; varying float vSlot;
          vec4 hTexF(float x) { return texture2D(uBones, vec2((x + 0.5) / ${H_TEXW}.0, (floor(vSlot + 0.5) + 0.5) / uTexH)); }
          float hh3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
          float hn3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(mix(hh3(i), hh3(i + vec3(1,0,0)), f.x), mix(hh3(i + vec3(0,1,0)), hh3(i + vec3(1,1,0)), f.x), f.y),
                       mix(mix(hh3(i + vec3(0,0,1)), hh3(i + vec3(1,0,1)), f.x), mix(hh3(i + vec3(0,1,1)), hh3(i + vec3(1,1,1)), f.x), f.y), f.z); }
          float hScalpF(vec3 p, float ey) { float h = ey + mix(-0.04, 0.052, smoothstep(-0.07, 0.07, p.z)) + 0.012 * sin(p.x * 60.0) * step(0.05, p.z); return smoothstep(h - 0.004, h + 0.004, p.y); }
          float hCls = 0.0;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          {
            float part = floor(vInfo.x + 0.5), tt = (vInfo.y - 50.0) / 100.0, zone = floor(vInfo.z + 0.5), layer = floor(vInfo.w + 0.5);
            vec4 hC = hTexF(109.0), hS = hTexF(110.0); float ey = hTexF(111.0).x;
            vec4 cSkin = hTexF(112.0), cHair = hTexF(113.0), cTop = hTexF(114.0), cBot = hTexF(115.0), cShoe = hTexF(116.0), cEye = hTexF(117.0), cSkirt = hTexF(118.0), cIn = hTexF(119.0);
            vec3 P = vRest;
            float skinN = hn3(P * 180.0) * 0.06 + hn3(P * 23.0) * 0.06;
            vec3 col = cSkin.rgb * (0.95 + skinN);
            // joues et lèvres légèrement plus rosées, paumes plus claires
            if (part < 0.5) col = mix(col, col * vec3(1.06, 0.9, 0.88), smoothstep(0.03, 0.0, abs(P.y - 0.715)) * smoothstep(0.06, 0.1, P.z) * smoothstep(0.02, 0.05, abs(P.x)));
            if (layer > 0.5 && layer < 1.5) { col = cHair.rgb * (0.8 + 0.4 * hn3(vec3(P.x * 300.0, P.y * 25.0, P.z * 300.0))); hCls = 2.0; }
            else if (layer > 1.5 && layer < 2.5) { col = cSkirt.rgb * (0.94 + 0.08 * hn3(P * 90.0)); hCls = 1.0; }
            else if (layer > 2.5 && layer < 3.5) { col = zone > 2.5 ? vec3(0.015) : zone > 1.5 ? cEye.rgb * (0.7 + 0.5 * hn3(P * 900.0)) : vec3(0.9, 0.88, 0.84); hCls = 4.0; }
            else if (layer > 3.5) { col = cHair.rgb * 0.25; hCls = 2.0; }
            else if (part < 0.5 && P.y < 0.612) { hCls = 1.0; col = cTop.rgb; if (hC.x < 0.5 && P.y > 0.585 && P.z > 0.02 && abs(P.x) < 0.075) { col = cSkin.rgb; hCls = 0.0; } }
            else if (part < 0.5) {
              if (zone > 0.5 && zone < 1.5 && P.y > ey - 0.068 && P.y < ey - 0.035 && P.z > 0.115 && abs(P.x) < 0.03) col = mix(col, cEye.a > 0.5 ? vec3(0.5, 0.12, 0.16) : col * vec3(0.82, 0.58, 0.58), 0.8);
              { float ax = abs(P.x), by = ey + 0.013 + 0.005 * (1.0 - pow((ax - 0.034) / 0.024, 2.0)) - max(0.0, ax - 0.05) * 0.4;
                float brow = step(abs(P.y - by), 0.0036) * step(0.011, ax) * step(ax, 0.06) * step(0.085, P.z);
                col = mix(col, cHair.rgb * 0.55, brow * (0.75 + 0.2 * hn3(P * 600.0))); }
              float scalp = hScalpF(P, ey) * step(hS.x, 3.5);
              col = mix(col, cHair.rgb * (0.82 + 0.3 * hn3(vec3(P.x * 260.0, P.y * 60.0, P.z * 260.0))), scalp);
              if (scalp > 0.5) hCls = 2.0;
              float mouth = step(pow(P.x / 0.032, 2.0) + pow((P.y - ey + 0.056) / 0.017, 2.0), 1.0) * step(0.1, P.z);
              float beard = (1.0 - mouth) * hS.y * step(P.y, ey - 0.058) * step(ey - 0.125 + (0.12 - P.z) * 0.25, P.y) * step(0.05, P.z) * (1.0 - step(0.5, zone) * step(zone, 1.5)) * step(abs(P.x), 0.075);
              col = mix(col, cHair.rgb * 0.75, min(1.0, beard) * (0.6 + 0.4 * hn3(P * 400.0)));
              // écharpe autour du cou
              if (hS.w > 1.5 && P.y < 0.66) { col = cIn.rgb; hCls = 1.0; }
            }
            else if (part < 1.5) {
              hCls = 1.0;
              float hem = 0.1 - hC.w * 0.0;
              col = P.y > hem || hC.w > 0.3 && cSkirt.rgb == cTop.rgb ? cTop.rgb : cBot.rgb;
              if (cIn.a > 0.5 && tt > 0.1 && P.z > 0.0 && abs(P.x) < 0.05) col = cIn.rgb;          // veste ouverte
              if (P.y > 0.585 && P.z > 0.02 && abs(P.x) < 0.075 && hC.x < 0.5) { col = cSkin.rgb; hCls = 0.0; }       // encolure
              if (abs(P.y - hem) < 0.006 && !(hC.w > 0.3 && cSkirt.rgb == cTop.rgb)) col *= 0.55;   // ceinture
            }
            else if (part < 3.5) { if (tt < hC.x) { col = cTop.rgb; hCls = 1.0; if (abs(tt - hC.x) < 0.012) col *= 0.82; } }
            else if (part < 4.5) { col *= mix(1.0, 1.08, smoothstep(0.3, 0.9, tt)); }
            else if (part < 6.5) {
              bool coatOn = hC.w > 0.3 && cSkirt.rgb == cTop.rgb;
              if (P.y > 0.1 && part < 5.5) { col = cTop.rgb; hCls = 1.0; }                     // haut qui descend sur les hanches
              else if (abs(P.y - 0.1) < 0.006 && part < 5.5 && hC.y > 0.0 && !coatOn) { col = cBot.rgb * 0.55; hCls = 1.0; }
              else if (tt < hC.y) { col = cBot.rgb; hCls = 1.0; if (abs(tt - hC.y) < 0.008) col *= 0.8; }
            }
            else if (part < 7.5) { if (hS.w > 0.5) { col = cShoe.rgb; hCls = 3.0; if (P.y < -0.8) col *= 0.3; } }
            // maillots de bain : peau nue, sauf le maillot (short, deux-pièces ou une-pièce)
            float sw = hTexF(111.0).z;
            if (sw > 0.5 && layer < 0.5 && part > 0.5 && part < 6.5 && part != 4.0) {
              vec3 sk = cSkin.rgb * (0.95 + skinN);
              if (part < 1.5) {
                col = sk; hCls = 0.0;
                if (sw < 1.5) { if (P.y < 0.035) { col = cBot.rgb; hCls = 1.0; if (abs(P.y - 0.035) < 0.008) col *= 0.7; } }
                else if (sw < 2.5) {
                  if (P.y < -0.025 + max(0.0, -P.z) * 0.15) { col = cBot.rgb; hCls = 1.0; }
                  if ((P.y > 0.285 && P.y < 0.39 && P.z > 0.035) || (P.y > 0.335 && P.y < 0.362)) { col = cTop.rgb; hCls = 1.0; }
                } else if (P.y < 0.395 && (P.z > 0.03 || P.y < 0.29)) { col = cTop.rgb; hCls = 1.0; }
              }
              else if (part < 3.5) { col = sk; hCls = 0.0; }
              else if (part > 4.5) { col = sk; hCls = 0.0; if (part < 5.5 && P.y > (sw < 1.5 ? -0.19 : -0.055 - 0.03 * smoothstep(0.0, -0.06, P.z))) { col = sw > 2.5 ? cTop.rgb : cBot.rgb; hCls = 1.0; } }
            }
            if (hCls > 0.5 && hCls < 1.5) col *= 0.92 + 0.1 * hn3(P * 260.0) + 0.04 * sin(P.y * 900.0);   // trame du tissu
            diffuseColor.rgb *= col;
          }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = hCls < 0.5 ? 0.48 : hCls < 1.5 ? 0.88 : hCls < 2.5 ? 0.42 : hCls < 3.5 ? 0.35 : 0.08;`);
    };
    m.customProgramCacheKey = () => 'human2';
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    d.onBeforeCompile = (sh) => self.vertexPatch(sh, tex, false);
    d.customProgramCacheKey = () => 'human2d';
    return { m, d };
  },
  /* accessoires (géométries simples, instanciées) */
  accInit() {
    const G = this.acc = {};
    G.phone = bx(0.07, 0.14, 0.01, 0, 0, 0);
    G.bag = mergeGeos([bx(0.3, 0.22, 0.1, 0, -0.2, 0), bx(0.02, 0.12, 0.02, -0.1, -0.06, 0), bx(0.02, 0.12, 0.02, 0.1, -0.06, 0)]);
    G.backpack = mergeGeos([bx(0.28, 0.38, 0.12, 0, 0, 0), bx(0.22, 0.15, 0.05, 0, -0.08, -0.08), bx(0.04, 0.3, 0.02, 0.09, 0.02, 0.07), bx(0.04, 0.3, 0.02, -0.09, 0.02, 0.07)]);
    G.glasses = mergeGeos([bx(0.05, 0.03, 0.006, 0.033, 0, 0), bx(0.05, 0.03, 0.006, -0.033, 0, 0), bx(0.02, 0.005, 0.005, 0, 0.008, 0), bx(0.004, 0.006, 0.1, 0.07, 0.005, -0.05), bx(0.004, 0.006, 0.1, -0.07, 0.005, -0.05)]);
    G.bun = sph(0.055, 10, 8, 0, 0, 0, 1, 0.85, 1);
    G.beanie = sph(0.105, 14, 8, 0, 0, 0, 1, 0.82, 1.08);
    G.sunCap = mergeGeos([sph(0.1, 14, 6, 0, 0, 0, 1, 0.6, 1.1), cyl(0.1, 0.1, 0.008, 12, 0, -0.01, 0.1, 0, 0, 0)]);
    G.copCap = mergeGeos([cyl(0.11, 0.105, 0.06, 14, 0, 0.02, 0), cyl(0.06, 0.06, 0.008, 12, 0, -0.01, 0.1)]);
    G.badge = bx(0.05, 0.06, 0.008, 0, 0, 0);
    G.radio = bx(0.05, 0.08, 0.03, 0, 0, 0);
    G.belt = cyl(0.17, 0.17, 0.045, 18, 0, 0, 0, 0, 0, 0, true);
    G.holster = bx(0.05, 0.16, 0.08, 0, 0, 0);
    G.gun = mergeGeos([bx(0.026, 0.085, 0.032, 0, -0.035, 0), bx(0.03, 0.034, 0.17, 0, 0.012, 0.05), bx(0.012, 0.03, 0.012, 0, -0.01, 0.0)]);   // pistolet : crosse, culasse, détente
    // v25 : arme d'épaule (fusil, pistolet-mitrailleur, pompe) : poignée dans la main, canon vers l'avant, crosse vers l'épaule
    G.long = mergeGeos([bx(0.028, 0.08, 0.034, 0, -0.035, 0), bx(0.042, 0.06, 0.4, 0, 0.022, 0.08), cyl(0.011, 0.011, 0.34, 8, 0, 0.034, 0.44, Math.PI / 2), bx(0.03, 0.1, 0.045, 0, -0.04, 0.12), bx(0.036, 0.075, 0.22, 0, 0.0, -0.2), bx(0.022, 0.03, 0.1, 0, 0.068, 0.06)]);
  },
};

/* ------------------------- rendu d'une foule (instancié, skinning GPU) ------------------------- */
const H_ACC = [['phone', 'dark'], ['bag', 'shoe'], ['backpack', 'cloth'], ['glasses', 'dark'], ['bun', 'hair'], ['beanie', 'cloth'], ['sunCap', 'cloth'], ['copCap', 'cloth'], ['badge', 'shoe'], ['radio', 'dark'], ['belt', 'shoe'], ['holster', 'dark'], ['gun', 'dark'], ['long', 'dark']];
class HumanCrowd {
  constructor(capacity, shadows, lo = false) {
    HumanLib.init(); humanMats();
    this.isHumanCrowd = true; this.cap = capacity; this.lo = lo; this.group = new THREE.Group();
    this.data = new Float32Array(H_TEXW * capacity * 4);
    this.tex = new THREE.DataTexture(this.data, H_TEXW, capacity, THREE.RGBAFormat, THREE.FloatType);
    this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true;
    const mats = HumanLib.makeMaterials(this.tex); this.mat = mats.m; this.depth = mats.d;
    this.meshes = HumanLib.geos.map((g0, k) => {
      const g = new THREE.InstancedBufferGeometry(); for (const n in g0.attributes) g.setAttribute(n, g0.attributes[n]); g.setIndex(g0.index); g.boundingSphere = g0.boundingSphere;
      const sl = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1); sl.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aSlot', sl);
      g.instanceCount = 0;
      const m = new THREE.Mesh(g, this.mat); m.customDepthMaterial = this.depth; m.frustumCulled = false; m.castShadow = shadows && k < 2; m.receiveShadow = true;
      this.group.add(m); return m;
    });
    this.accM = {};
    for (const [n, mat] of H_ACC) { const m = new THREE.InstancedMesh(HumanLib.acc[n], HumanMat[mat], capacity); m.count = 0; m.frustumCulled = false; m.castShadow = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (mat !== 'dark') m.setColorAt(0, _col.setRGB(1, 1, 1)); for (let i = 0; i < capacity; i++) m.setMatrixAt(i, _Z); this.accM[n] = m; this.group.add(m); }
    this.accOn = {}; for (const [n] of H_ACC) this.accOn[n] = new Uint8Array(capacity);
    this.free = []; for (let i = capacity - 1; i >= 0; i--) this.free.push(i);
    this.isFree = new Uint8Array(capacity).fill(1); this.used = 0;
    this.people = new Array(capacity).fill(null);
    this.pos = new Float32Array(capacity * 3);
  }
  setShadows(on) { this.meshes.forEach((m, k) => m.castShadow = on && k < 2); }
  alloc(app) {
    if (!this.free.length) return -1;
    const s = this.free.pop(); this.isFree[s] = 0; if (s + 1 > this.used) this.used = s + 1;
    this.people[s] = humanRig(app);
    this.writeLook(s, app);
    return s;
  }
  release(s) {
    if (s < 0) return;
    this.people[s] = null; this.free.push(s); this.isFree[s] = 1;
    for (const n in this.accM) { this.accM[n].setMatrixAt(s, _Z); this.accOn[n][s] = 0; }
    while (this.used > 0 && this.isFree[this.used - 1]) this.used--;
    this.free.sort((a, b) => b - a);
  }
  /* apparence : couleurs et paramètres de tenue dans la ligne de la texture */
  writeLook(s, app) {
    const rig = this.people[s], d = this.data, o = s * H_TEXW * 4;
    const put = (k, a, b, c, e) => { d[o + k * 4] = a; d[o + k * 4 + 1] = b; d[o + k * 4 + 2] = c; d[o + k * 4 + 3] = e; };
    const putC = (k, hex, a = 1) => { _col.setHex(hex); put(k, _col.r, _col.g, _col.b, a); };
    put(108, rig.g, rig.w, rig.mu, rig.old);
    put(111, rig.eyeY, rig.topY, app.swim || 0, 0);   // z : maillot de bain (1 short, 2 deux-pièces, 3 une-pièce)
    const sleeve = app.swim ? -1 : app.coat ? 1.02 : app.sleeve === app.top ? 1.02 : 0.36;
    const pants = app.swim ? (app.swim === 1 ? 0.27 : 0.035) : app.skirt ? -1 : app.legLow === app.skin ? 0.45 : 1.02;
    const skirtLen = app.swim ? 0 : app.skirt ? (app.top === app.skirtCol ? 0.5 : 0.36) + rig.r1 * 0.12 : app.coat ? 0.42 + rig.r1 * 0.22 : 0;
    put(109, sleeve, pants, app.hairStyle === 'long' && !app.police ? 1 : 0, skirtLen);
    const hs = { short: 0, long: 1, bun: 2, curly: 3, none: 4 }[app.hairStyle] || 0;
    put(110, app.hat === 'beanie' || app.police ? Math.min(hs, 1) : hs, app.beard ? 0.3 + rig.r2 * 0.55 : 0, app.swim ? 0.0 : app.coat ? 0.012 : 0.005, app.barefoot ? 0 : app.scarf ? 2 : 1);
    putC(112, app.skin); putC(113, app.hair); putC(114, app.top); putC(115, app.skirt ? app.skirtCol : app.bottom); putC(116, app.shoes);
    putC(117, app.iris, app.female && rig.r2 < 0.45 ? 1 : 0);
    putC(118, app.skirt ? app.skirtCol : app.top); putC(119, app.scarf ? app.scarfCol : (app.inner || 0xeeeeee), app.open ? 1 : 0);
    for (const n of ['bag', 'backpack']) { const m = this.accM[n]; if (m.instanceColor) { m.setColorAt(s, _col.setHex(app.bagCol || 0x333333)); m.instanceColor.needsUpdate = true; } }
    for (const n of ['beanie', 'sunCap']) { const m = this.accM[n]; if (m.instanceColor) { m.setColorAt(s, _col.setHex(app.hatCol || 0x333333)); m.instanceColor.needsUpdate = true; } }
    { const m = this.accM.bun; if (m.instanceColor) { m.setColorAt(s, _col.setHex(app.hair)); m.instanceColor.needsUpdate = true; } }
    { const m = this.accM.copCap; if (m.instanceColor) { m.setColorAt(s, _col.setHex(0x151b2b)); m.instanceColor.needsUpdate = true; } }
    for (const n of ['badge', 'belt']) { const m = this.accM[n]; if (m.instanceColor) { m.setColorAt(s, _col.setHex(n === 'badge' ? 0xd9b44a : 0x0e0e10)); m.instanceColor.needsUpdate = true; } }
    this.tex.needsUpdate = true;
  }
  /* répartition des personnes entre les niveaux de détail selon la distance à la caméra */
  commit() {
    const cam = this.camPos || (typeof Game !== 'undefined' && Game.camera ? Game.camera.position : null);   // camPos : intérieur vu à travers une vitrine (caméra virtuelle)
    const n0 = [0, 0, 0], A = this.meshes.map(m => m.geometry.attributes.aSlot.array);
    let fx = 0, fz = 0; if (cam && this.cap > 1) { if (this.camFwd) _hv2.copy(this.camFwd); else Game.camera.getWorldDirection(_hv2); const l = Math.hypot(_hv2.x, _hv2.z) || 1; fx = _hv2.x / l; fz = _hv2.z / l; }
    const d0 = this.lo ? -1 : 11 * 11, d1 = 28 * 28;   // v22 : plus de monde → modèle intermédiaire jusqu'à 28 m (34 avant), modèle léger au-delà
    for (let s = 0; s < this.used; s++) {
      if (this.isFree[s] || !this.people[s] || !this.people[s].posed) continue;
      let k = this.lo ? 1 : 0;
      if (cam) { const gp = this.group.position, dx = this.pos[s * 3] + gp.x - cam.x, dz = this.pos[s * 3 + 2] + gp.z - cam.z, d2 = dx * dx + dz * dz; k = d2 < d0 ? 0 : d2 < d1 ? 1 : 2; if (d2 > 25 && dx * fx + dz * fz < -Math.sqrt(d2) * 0.3) continue; }   // derrière la caméra : pas dessiné
      A[k][n0[k]++] = s;
    }
    this.meshes.forEach((m, k) => { m.geometry.instanceCount = n0[k]; m.geometry.attributes.aSlot.needsUpdate = true; m.visible = n0[k] > 0; });
    for (const n in this.accM) { const m = this.accM[n], on = this.accOn[n]; let any = false; for (let i = 0; i < this.used && !any; i++) if (on[i]) any = true; m.visible = any; if (any) { m.count = this.used; m.instanceMatrix.needsUpdate = true; } }
    this.tex.needsUpdate = true;
  }
}

/* ------------------------- squelette d'une personne ------------------------- */
/* os : position de repos (morphée), repère de repos (axe −Y le long du membre), décalage dans le repère du parent */
const H_DIR = { // os → point visé par l'axe du membre (os enfant ou repère)
  'upperarm.L': 'forearm.L', 'forearm.L': 'hand.L', 'hand.L': 'fingers1.L', 'fingers1.L': 'fingers2.L', 'fingers2.L': '@fingertip.L', 'thumb.L': '@thumbtip.L', 'thigh.L': 'shin.L', 'shin.L': 'foot.L',
  'upperarm.R': 'forearm.R', 'forearm.R': 'hand.R', 'hand.R': 'fingers1.R', 'fingers1.R': 'fingers2.R', 'fingers2.R': '@fingertip.R', 'thumb.R': '@thumbtip.R', 'thigh.R': 'shin.R', 'shin.R': 'foot.R',
};
function humanRig(app) {
  const D = HUMAN_DATA, R = rng(((app.height * 1000) | 0) ^ ((app.skin * 7) >>> 0) ^ ((app.top * 13) >>> 0));
  const rig = { r1: R(), r2: R(), posed: false };
  rig.g = app.female ? 0.02 + R() * 0.12 : 0.86 + R() * 0.14;
  rig.w = clamp((app.build - 1.05) * 5 + (R() - 0.5) * 0.4, -0.6, 0.75);
  rig.mu = clamp((R() - 0.4) * 1.2 + (app.police ? 0.4 : 0), -0.8, 0.9);
  rig.old = app.elder ? 0.55 + R() * 0.35 : Math.max(0, (R() - 0.8) * 0.8);
  if (app.rb >= 0 && typeof RB_PEOPLE !== 'undefined' && RB_PEOPLE.av[app.rb]) { rig.g = RB_PEOPLE.av[app.rb].g; rig.w = 0; rig.mu = 0; rig.old = 0; }   // v41 : squelette exact sur lequel l'avatar a été replié
  const k = { dF: 1 - rig.g, dM: rig.g, dW: rig.w, dMu: rig.mu, dOld: rig.old };
  const mp = (p, d) => { const o = [p[0], p[1], p[2]]; for (const m in k) { const v = d[m]; if (v) { o[0] += v[0] * k[m]; o[1] += v[1] * k[m]; o[2] += v[2] * k[m]; } } return o; };
  const n = D.bones.length;
  rig.h = D.bones.map(b => mp(b.head, b.dhead));
  const ex = {}; for (const e in D.extras) ex[e] = mp(D.extras[e].p, D.extras[e].d);
  rig.rr = []; rig.bindInv = []; rig.off = []; rig.par = D.bones.map(b => b.parent);
  for (let i = 0; i < n; i++) {
    const name = D.bones[i].name, t = H_DIR[name];
    const q = new THREE.Quaternion();
    if (t) { const tp = t[0] === '@' ? ex[t.slice(1)] : rig.h[HB[t]]; _hv.set(tp[0] - rig.h[i][0], tp[1] - rig.h[i][1], tp[2] - rig.h[i][2]).normalize(); q.setFromUnitVectors(_hDown, _hv); }
    rig.rr.push(q);
    const B = new THREE.Matrix4().compose(_hv.set(rig.h[i][0], rig.h[i][1], rig.h[i][2]), q, _hs.set(1, 1, 1));
    rig.bindInv.push(B.invert());
  }
  for (let i = 0; i < n; i++) {
    const p = rig.par[i]; const o = new THREE.Vector3();
    if (p >= 0) { o.set(rig.h[i][0] - rig.h[p][0], rig.h[i][1] - rig.h[p][1], rig.h[i][2] - rig.h[p][2]); o.applyQuaternion(_hq.copy(rig.rr[p]).invert()); }
    rig.off.push(o);
  }
  // rotations relatives de repos (main/avant-bras, doigts/main, pouce/main) : la main garde sa forme naturelle
  rig.rel = rig.rr.map((q, i) => { const p = rig.par[i]; return p >= 0 ? rig.rr[p].clone().invert().multiply(q) : new THREE.Quaternion(); });
  // axe de flexion des doigts (ligne des articulations), exprimé dans le repère de chaque doigt
  rig.curl = {};
  for (const s of ['L', 'R']) {
    const h = rig.h, k2 = h[HB['fingers1.' + s]], wr = ex['wrist.' + s], tip = ex['fingertip.' + s], tt = ex['thumbtip.' + s];
    const hd = _hv.set(tip[0] - wr[0], tip[1] - wr[1], tip[2] - wr[2]).normalize().clone();
    const across = new THREE.Vector3(s === 'L' ? 1 : -1, 0, 0).sub(hd.clone().multiplyScalar(s === 'L' ? hd.x : -hd.x)).normalize();
    const toThumb = new THREE.Vector3(tt[0] - k2[0], tt[1] - k2[1], tt[2] - k2[2]);
    const palm = new THREE.Vector3().crossVectors(across, hd).normalize(); if (palm.dot(toThumb) < 0) palm.negate();
    let u = across.clone(); if (_hv2.crossVectors(u, hd).dot(palm) < 0) u.negate();
    for (const b of ['fingers1.', 'fingers2.', 'thumb.']) { const i = HB[b + s]; rig.curl[b + s] = u.clone().applyQuaternion(_hq.copy(rig.rr[i]).invert()); }
  }
  // dimensions utiles à la marche
  const H = rig.h, hp = H[HB['thigh.L']], kn = H[HB['shin.L']], an = H[HB['foot.L']];
  rig.ground = -(an[1] - 0.072);                         // la plante des pieds au niveau du sol
  rig.L1 = Math.hypot(kn[0] - hp[0], kn[1] - hp[1], kn[2] - hp[2]);
  rig.L2 = Math.hypot(an[0] - kn[0], an[1] - kn[1], an[2] - kn[2]);
  rig.ankle = 0.072;
  rig.hipDY = H[HB.hips][1] - hp[1]; rig.hipDZ = H[HB.hips][2] - hp[2];
  rig.stature = ex.headtop[1] + rig.ground;
  rig.eyeY = (ex['eye.L'][1] + ex['eye.R'][1]) / 2; rig.topY = ex.headtop[1];
  rig.scale = app.height / (rig.stature - 0.011);
  rig.O = Array.from({ length: n }, () => new THREE.Quaternion());
  rig.P = Array.from({ length: n }, () => new THREE.Vector3());
  rig.W = Array.from({ length: n }, () => new THREE.Matrix4());
  return rig;
}

/* ------------------------- poses ------------------------- */
const _hRoot = new THREE.Matrix4();
function hSet(rig, i, parentQ, rx, ry, rz, extraQ) {
  const O = rig.O[i]; O.copy(parentQ);
  if (extraQ) O.multiply(extraQ);
  if (rx || ry || rz) O.multiply(_hq2.setFromEuler(_he.set(rx, ry, rz, 'YXZ')));
  const p = rig.par[i];
  if (p >= 0) rig.P[i].copy(rig.off[i]).applyQuaternion(rig.O[p]).add(rig.P[p]);
}
function hCurl(rig, i, parentQ, name, a) {
  rig.O[i].copy(parentQ).multiply(rig.rel[i]).multiply(_hq2.setFromAxisAngle(rig.curl[name], a));
  const p = rig.par[i]; rig.P[i].copy(rig.off[i]).applyQuaternion(rig.O[p]).add(rig.P[p]);
}
function legIK2(rig, dz, dy) {
  const L1 = rig.L1, L2 = rig.L2;
  let D = Math.hypot(dz, dy); D = clamp(D, 0.2, L1 + L2 - 0.0015);
  const knee = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1));
  const alpha = Math.atan2(dz, dy), beta = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1));
  _ik[0] = alpha + beta; _ik[1] = knee; return _ik;
}
const _hP = {};
const _rgPa = new THREE.Vector3(), _rgPb = new THREE.Vector3();
function poseHuman2(cr, slot, app, P) {
  if (slot < 0) return;
  const rig = cr.people[slot]; if (!rig) return;
  const s = rig.scale, fem = app.female;
  const walking = P.mode === 'walk' && (P.speed || 0) > 0.05;
  const g = walking ? gaitParams(P.speed, app.height, app.stride) : null;
  const rf = walking ? g.rf : 0, run = rf > 0.5, sitting = P.mode === 'sit', ph = P.phase;
  // poids du mouvement (0 à l'arrêt → 1 en marche franche) : démarrages et arrêts sans à-coup
  const wv = walking ? smooth(0.05, 0.55, P.speed) : 0;
  // repos : appui qui passe d'une jambe à l'autre, respiration, petits mouvements propres à chacun
  const seed = app.seed || ((app.height || 1.7) * 37.13 % 1), tt = P.t + seed * 7.1;
  const shiftW = sitting ? 0 : Math.sin(tt * 0.21) * 0.6 + Math.sin(tt * 0.53 + 1.3) * 0.4;
  const iw = 1 - wv, shI = shiftW * iw;   // part « repos » encore présente (disparaît progressivement au démarrage)
  const L1 = rig.L1, L2 = rig.L2, AN = rig.ankle;
  // racine (position, cap, chute, taille)
  _hq.setFromAxisAngle(_hv.set(0, 1, 0), P.yaw).multiply(_hq2.setFromAxisAngle(_hv2.set(1, 0, 0), -Math.PI / 2 * P.fall));
  _hRoot.compose(_hv.set(P.x, P.y + 0.13 * P.fall, P.z), _hq, _hs.set(s, s, s));
  // bassin : hauteur pour que les jambes atteignent le sol
  const gl = g ? { L: g.L / s, stance: g.stance, lift: g.lift / s, front: g.front, hs: g.hs, rf: g.rf } : null;
  const fL = walking ? footPath(ph, gl) : null, fR = walking ? footPath(ph + Math.PI, gl) : null;
  let hipY, sway = 0, twist = 0;
  if (sitting) hipY = 0.5;
  else if (walking) {
    const reach = L1 + L2 - 0.012;
    const need = (f) => AN + f.y + Math.sqrt(Math.max(0, reach * reach - f.z * f.z));
    // appui progressif : un pied qui quitte le sol cesse de porter le bassin en douceur (plus de chute brutale du corps)
    const supp = (f) => need(f) + 0.3 * (f.stance ? 0 : smooth(0, 0.22, f.t) * (1 - smooth(0.7, 1, f.t)));
    const hipW = Math.min(supp(fL), supp(fR), Math.max(need(fL), need(fR))) - lerp(0.004, 0.035, rf) + 0.04 * rf * Math.max(0, Math.sin(2 * ph - 0.6));
    const hipI = L1 + L2 + AN - 0.008 - (app.elder ? 0.012 : 0) + Math.sin(P.t * 1.3) * 0.003 - Math.abs(shiftW) * 0.012;
    hipY = lerp(Math.min(hipI, hipW + 0.01), hipW, wv);
    sway = lerp(Math.sin(P.t * 0.5) * 0.01 + shiftW * 0.03, 0.035 * Math.sin(ph) * lerp(1, 0.4, rf), wv);
    twist = lerp(0.1, 0.16, rf) * Math.sin(ph) * Math.min(1, P.speed);
  } else {
    hipY = L1 + L2 + AN - 0.008 - (app.elder ? 0.012 : 0) + Math.sin(P.t * 1.3) * 0.003 - Math.abs(shiftW) * 0.012;
    sway = (P.mode === 'chat' ? Math.sin(P.t * 0.6) * 0.025 : Math.sin(P.t * 0.5) * 0.01) + shiftW * 0.03;
  }
  const cw = !walking && !sitting ? (P.cower || 0) : 0;   // v34 : recroquevillé (accroupi, mains sur la tête)
  if (cw > 0) hipY -= 0.42 * cw;
  // danse : rebond des genoux sur le temps (124 bpm), bassin qui balance, buste qui tourne ; style propre à chacun
  const dance = P.mode === 'dance' && !walking && !sitting, dSt = Math.floor(seed * 997) % 4, beat = (P.t + seed * 3.3) * 124 / 60 * Math.PI * 2;
  if (dance) {
    hipY -= 0.03 + 0.035 * Math.abs(Math.sin(beat / 2));
    sway = Math.sin(beat / 2) * (dSt === 1 ? 0.09 : 0.06);
    twist = Math.sin(beat / 4 + seed * 5) * (dSt === 2 ? 0.35 : 0.18);
  }
  // chute physique : la racine est placée pour que le bassin suive le corps projeté (orientation libre)
  const RG = P.rag, ru = RG ? (RG.ph === 'getup' ? smooth(0, 1, RG.u) : 0) : 1, rk = 1 - ru, rAir = RG && RG.ph === 'air' ? 1 : 0;
  if (RG) {
    _rgPa.set(0, hipY + rig.hipDY, rig.hipDZ).multiplyScalar(s);
    _hq2.setFromAxisAngle(_hv2.set(0, 1, 0), P.yaw);
    if (RG.ph === 'getup') { _hq.copy(RG.qL).slerp(_hq2, ru); _rgPb.copy(_rgPa).applyQuaternion(_hq2).add(_hv.set(P.x, P.y, P.z)).sub(RG.c).multiplyScalar(ru).add(RG.c); }
    else { _hq.copy(RG.q); _rgPb.copy(RG.c); }
    _rgPb.sub(_rgPa.applyQuaternion(_hq));
    _hRoot.compose(_rgPb, _hq, _hs.set(s, s, s));
    sway = 0; twist = 0;
  }
  const iH = HB.hips;
  const obl = walking && !RG ? (app.hipK || 1) * 0.05 * Math.sin(ph) * wv * (1 - rf * 0.6) : 0;   // v33 : bassin qui bascule (la hanche côté jambe libre descend)
  rig.O[iH].setFromEuler(_he.set(0.08 * rf, twist * (0.85 + 0.3 * (app.hipK || 1) - 0.3), sway * 0.5 + obl + (P.bank || 0) * 0.5 + shI * 0.05, 'YXZ'));
  rig.P[iH].set(sway * 0.4, hipY + rig.hipDY, rig.hipDZ);
  // buste, cou, tête
  const lean = cw * 0.55 + (walking ? lerp(0.035 * wv, 0.16, rf) : 0) + (app.posture || 0) + (P.lean || 0) + (app.elder ? 0.09 : 0) + (sitting ? -0.06 : 0) + (P.mode === 'text' ? 0.06 : 0);
  const breathe = Math.sin(P.t * 1.6) * 0.012;
  hSet(rig, HB.spine, rig.O[iH], lean * 0.4 - 0.04 * rf, -twist * 0.7, -sway * 0.3 + (P.bank || 0) * 0.3 - shI * 0.04);
  hSet(rig, HB.chest, rig.O[HB.spine], lean * 0.6 - 0.04 * rf - breathe, -twist * 0.9, -sway * 0.3 - obl * 1.2);
  hSet(rig, HB.neck, rig.O[HB.chest], -lean * 0.3, twist * 0.4, 0);
  const look = P.mode === 'text' ? 0.45 : (app.elder ? 0.06 : 0);
  const glance = iw * (Math.sin(tt * 0.31) > 0.75 ? 0.35 * Math.sin(tt * 0.17 + 2.0) : 0) * (P.mode === 'idle' ? 1 : 0.3);
  hSet(rig, HB.head, rig.O[HB.neck], look - lean * 0.4 + (P.nod || 0) + (dance ? 0.07 * Math.sin(beat) : 0) + (RG ? rAir * 0.2 * Math.sin(RG.t * 3) + (RG.ph === 'fall' ? (RG.style === 'back' ? -0.35 : 0.3) * clamp(RG.th / 1.4, 0, 1) : 0) : 0), (P.headYaw || 0) + twist * 0.5 + glance + (RG ? RG.hy * rk : 0), shI * -0.03);
  // jambes (IK dans le plan sagittal)
  for (let k = 0; k < 2; k++) {
    const sg = k === 0 ? 1 : -1, sd = k === 0 ? 'L' : 'R';
    let thigh, knee, roll = 0;
    if (sitting) { thigh = 1.5; knee = 1.45; }
    else if (walking) {
      const f = k === 0 ? fL : fR, hz = -sg * Math.sin(twist) * 0.1;
      legIK2(rig, f.z - hz, hipY - (AN + f.y)); thigh = _ik[0]; knee = _ik[1]; roll = f.roll;
      if (iw > 0.001) {   // mélange avec la pose de repos pendant le démarrage / l'arrêt
        const relax = Math.max(0, shiftW * sg) * 0.035;
        legIK2(rig, (k === 0 ? 0.02 : -0.03) + relax * 0.8, hipY - AN - relax);
        thigh = lerp(_ik[0], thigh, wv); knee = lerp(_ik[1], knee, wv); roll *= wv;
      }
    } else {
      const shift = P.mode === 'chat' ? Math.sin(P.t * 0.6) * 0.04 : 0;
      const relax = Math.max(0, shiftW * sg) * 0.035;   // jambe déchargée : genou légèrement plié, pied un peu en avant
      const step = dance ? sg * 0.08 * Math.sin(beat / 2) * (dSt === 3 ? 1.6 : 1) : 0;
      legIK2(rig, (k === 0 ? 0.02 : -0.03) + shift * sg + relax * 0.8 + step, hipY - AN - relax - (dance ? Math.max(0, sg * Math.sin(beat / 2)) * 0.04 : 0)); thigh = _ik[0]; knee = _ik[1];
    }
    let splay = 0;
    if (RG) {   // jambes molles : battent en l'air, relâchées au sol
      const tA = 0.4 + 0.3 * Math.sin(RG.t * 3.6 + RG.seed + k * 2.1), kA = 0.6 + 0.3 * Math.sin(RG.t * 3.1 + RG.seed * 1.3 + k);   // v45 : membres lourds, pas de moulinet
      const tR = rAir ? tA : (k === 0 ? RG.t1 : RG.t2), kR = rAir ? kA : (k === 0 ? RG.k1 : RG.k2);
      thigh = lerp(tR, thigh, ru); knee = lerp(kR, knee, ru); splay = (k === 0 ? RG.sp1 : RG.sp2) * rk + 0.1 * rAir;
    }
    hSet(rig, HB['thigh.' + sd], rig.O[iH], -thigh, sg * 0.04, sg * ((sitting ? 0.07 : 0.025) + splay));
    hSet(rig, HB['shin.' + sd], rig.O[HB['thigh.' + sd]], knee, 0, 0);
    hSet(rig, HB['foot.' + sd], rig.O[HB['shin.' + sd]], (thigh - knee) + roll * 0.9, 0, -sg * 0.025);
    hSet(rig, HB['toes.' + sd], rig.O[HB['foot.' + sd]], walking && (k === 0 ? fL : fR).stance && roll > 0.2 ? -roll * 0.6 : 0, 0, 0);
  }
  // bras, mains, doigts
  const texting = P.mode === 'text' || (app.phone && P.textWalk && walking && !run);
  for (let k = 0; k < 2; k++) {
    const sg = k === 0 ? 1 : -1, sd = k === 0 ? 'L' : 'R';
    let sh, el, ab = 0.16, tw = 0, curl = 0.35, wrist = 0.06, pro = 0;
    if (walking) {
      const opp = k === 0 ? fR : fL, sw = opp.z / (gl.L / 2);
      // v33 : marche — bras relâchés qui balancent depuis l'épaule, coude qui se plie en avant ; course — coudes à 90°, mains à hauteur de poitrine, retour plus ample vers l'arrière
      const swW = 0.36 * (app.swing || 1) * wv * Math.min(1.25, 0.75 + P.speed * 0.2), swR = sw > 0 ? 0.42 : 0.66;
      sh = lerp(swW * sw * (sw > 0 ? 1 : 0.85), swR * sw, rf) + lerp(0.03, 0.05, rf);
      el = lerp(0.2 + 0.42 * Math.max(0, sw) * wv + 0.06 * wv, 1.42 + 0.14 * sw, rf);
      ab = lerp(0.16, 0.13, rf); tw = lerp(0, -0.18, rf); curl = lerp(0.45, 1.2, rf);
    } else if (sitting) { sh = 0.5; el = 0.95; ab = 0.22; tw = -0.2; curl = 0.4; }
    else { sh = 0.03 + Math.sin(tt * 0.9 + k) * 0.015; el = 0.16 + (P.mode === 'chat' ? 0.1 : 0) + Math.max(0, -shiftW * sg) * 0.06; ab = 0.15 + Math.max(0, shiftW * sg) * 0.03; curl = 0.38 + Math.sin(tt * 0.7 + k * 2) * 0.06; }
    if (dance) {   // bras : levés qui ondulent, coudes pliés qui pompent, ou balancés
      const ph2 = beat + k * Math.PI;
      if (dSt === 0) { sh = 2.5 + 0.25 * Math.sin(ph2 / 2); ab = 0.35 + 0.1 * Math.sin(beat / 2); el = 0.45 + 0.3 * Math.sin(ph2); curl = 0.3; }
      else if (dSt === 1) { sh = 0.7 + 0.45 * Math.sin(ph2); el = 1.7; ab = 0.3; curl = 1.0; }
      else if (dSt === 2) { sh = 0.35 + 0.35 * Math.sin(ph2 / 2); el = 0.9 + 0.3 * Math.sin(ph2); ab = 0.45 + 0.15 * Math.sin(beat / 2); curl = 0.6; }
      else { sh = k === 1 ? 2.6 + 0.2 * Math.sin(beat) : 0.6 + 0.3 * Math.sin(ph2); el = k === 1 ? 0.3 : 1.4; ab = 0.3; curl = k === 1 ? 1.1 : 0.6; }
    }
    if (RG) {   // bras qui battent pendant la projection, écartés au sol
      const shR = rAir ? Math.sin(RG.t * 3.8 + RG.seed + k * 1.7) * 0.8 : (k === 0 ? RG.s1 : RG.s2), abR = rAir ? 0.95 + 0.3 * Math.sin(RG.t * 3.2 + k) : (k === 0 ? RG.a1 : RG.a2), elR = rAir ? 0.45 + 0.25 * Math.sin(RG.t * 3.5 + k * 2) : (k === 0 ? RG.e1 : RG.e2);
      sh = lerp(shR, sh, ru); ab = lerp(abR, ab, ru); el = lerp(elR, el, ru); curl = lerp(0.3, curl, ru);
    }
    if (P.aim > 0) {   // visée : bras droit tendu vers l'avant, main gauche en soutien
      const a = P.aim;
      if (k === 1) { sh = lerp(sh, 1.5, a); ab = lerp(ab, 0.0, a); el = lerp(el, 0.1, a); tw = lerp(tw, -0.38, a); curl = lerp(curl, 1.1, a); pro = -1.5 * a; }   // paume tournée vers l'intérieur, doigts sur la crosse
      else { sh = lerp(sh, 1.3, a); ab = lerp(ab, 0.0, a); el = lerp(el, 0.1, a); tw = lerp(tw, -0.45, a); curl = lerp(curl, 1.0, a); pro = -1.2 * a; }   // main gauche sous la droite
    }
    if (cw > 0) { sh = lerp(sh, 2.35, cw); ab = lerp(ab, 0.6, cw); el = lerp(el, 2.25, cw); tw = lerp(tw, -0.5, cw); curl = lerp(curl, 0.5, cw); }
    if (k === 1 && P.draw > 0) {   // v33 : dégainer / rengainer : la main droite va chercher l'arme à la ceinture
      const r = P.draw; sh = lerp(sh, -0.28, r); ab = lerp(ab, 0.34, r); el = lerp(el, 1.05, r); tw = lerp(tw, 0.55, r); curl = lerp(curl, 1.15, r); pro = lerp(pro, 0.2, r);
    }
    if (P.hands > 0) {   // interpellation : mains en l'air (1), puis dans le dos (2)
      const h1 = Math.min(1, P.hands), h2 = clamp(P.hands - 1, 0, 1);
      sh = lerp(lerp(sh, 2.75, h1), -0.3, h2); ab = lerp(lerp(ab, 0.55, h1), 0.14, h2); el = lerp(lerp(el, 0.45, h1), 1.5, h2); tw = lerp(lerp(tw, 0, h1), -1.9, h2); curl = lerp(curl, 0.15, h1);
    }
    if (texting && k === 1) { sh = 0.42; el = 1.72; ab = 0.28; tw = -0.5; curl = 0.75; wrist = -0.35; }
    if (texting && k === 0 && P.mode === 'text') { sh = 0.38; el = 1.6; ab = 0.32; tw = -0.4; curl = 0.4; }
    // v44 : au volant : mains sur le volant (10 h 10), qui suivent un peu le braquage
    if (P.drive > 0) { const f = P.drive, sw = (k === 0 ? 1 : -1) * (P.steer || 0); sh = lerp(sh, 1.05 + sw * 0.22, f); el = lerp(el, 1.2 - sw * 0.1, f); ab = lerp(ab, 0.14, f); tw = lerp(tw, -0.25, f); curl = lerp(curl, 1.35, f); }
    // v42 : réactions — filmer avec le téléphone (bras levés), téléphoner (main à l'oreille), poing levé (colère), montrer du doigt
    if (P.film > 0) { const f = P.film; if (k === 1) { sh = lerp(sh, 1.3, f); el = lerp(el, 1.2, f); ab = lerp(ab, 0.1, f); tw = lerp(tw, -0.35, f); curl = lerp(curl, 0.85, f); wrist = lerp(wrist, -0.2, f); } else { sh = lerp(sh, 1.15, f); el = lerp(el, 1.35, f); ab = lerp(ab, 0.05, f); tw = lerp(tw, -0.3, f); curl = lerp(curl, 0.5, f); } }
    if (P.call > 0 && k === 1) { const f = P.call; sh = lerp(sh, 0.55, f); el = lerp(el, 2.45, f); ab = lerp(ab, 0.42, f); tw = lerp(tw, -0.75, f); curl = lerp(curl, 0.9, f); }
    if (P.fist > 0 && k === 1) { const f = P.fist; sh = lerp(sh, 2.25 + 0.22 * Math.sin(P.t * 13), f); el = lerp(el, 1.05 + 0.25 * Math.sin(P.t * 13 + 1), f); ab = lerp(ab, 0.3, f); curl = lerp(curl, 1.45, f); }
    if (P.point > 0 && k === 1) { const f = P.point; sh = lerp(sh, 1.45, f); el = lerp(el, 0.12, f); ab = lerp(ab, 0.35, f); tw = lerp(tw, 0, f); curl = lerp(curl, 0.9, f); }
    if (k === 1 && P.swing > 0) {   // v47 : armé au-dessus de l'épaule, puis frappe (ou lancer) vers l'avant
      const u = P.swing, up = u < 0.4 ? smooth(0, 0.4, u) : 1 - smooth(0.4, 0.75, u), hit = smooth(0.38, 0.6, u) * (1 - smooth(0.75, 1, u));
      sh = lerp(lerp(sh, 2.6, up), 1.35, hit); el = lerp(lerp(el, 1.7, up), 0.25, hit); ab = lerp(ab, 0.45, up * (1 - hit)); tw = lerp(tw, -0.6, up); curl = lerp(curl, 1.3, Math.max(up, hit));
    }
    if (k === 1 && P.gesture > 0) { sh = lerp(sh, 0.75, P.gesture); el = lerp(el, 1.45, P.gesture); ab = lerp(ab, 0.35, P.gesture); tw = lerp(tw, -0.7, P.gesture); curl = lerp(curl, 0.12, P.gesture); }
    if (app.bag && k === 0 && !sitting && !texting) { el = Math.min(el, 0.14); ab = 0.2; sh *= 0.35; curl = 1.1; }
    hSet(rig, HB['clavicle.' + sd], rig.O[HB.chest], 0, 0, sg * (breathe * 0.5 + 0.03 * rf) + (walking ? -0.035 * Math.sin(ph) * wv : 0));
    hSet(rig, HB['upperarm.' + sd], rig.O[HB.chest], -sh, sg * tw, sg * ab);
    hSet(rig, HB['forearm.' + sd], rig.O[HB['upperarm.' + sd]], -el, sg * (0.25 + pro), 0);
    const iHand = HB['hand.' + sd];
    hSet(rig, iHand, rig.O[HB['forearm.' + sd]], wrist, 0, 0, rig.rel[iHand]);
    hCurl(rig, HB['thumb.' + sd], rig.O[iHand], 'thumb.' + sd, curl * 0.45);
    hCurl(rig, HB['fingers1.' + sd], rig.O[iHand], 'fingers1.' + sd, curl);
    hCurl(rig, HB['fingers2.' + sd], rig.O[HB['fingers1.' + sd]], 'fingers2.' + sd, curl * 1.15);
  }
  // matrices de peau : monde × inverse du repère de repos, écrites dans la texture
  const d = cr.data, o = slot * H_TEXW * 4, n = rig.O.length;
  for (let i = 0; i < n; i++) {
    _hm.compose(rig.P[i], rig.O[i], _hs.set(1, 1, 1)).premultiply(_hRoot);
    rig.W[i].copy(_hm);
    _hm.multiply(rig.bindInv[i]);
    d.set(_hm.elements, o + i * 16);
  }
  cr.pos[slot * 3] = P.x; cr.pos[slot * 3 + 1] = P.y; cr.pos[slot * 3 + 2] = P.z;
  rig.posed = true;
  // accessoires
  const A = cr.accM, put = (name, on, bone, x, y, z, rx = 0, ry = 0, rz = 0, sc = 1) => {
    if (!A[name]) return;
    cr.accOn[name][slot] = on ? 1 : 0;
    if (!on) { A[name].setMatrixAt(slot, _Z); return; }
    _hm.copy(rig.W[bone]);
    _hm2.compose(_hv.set(x, y, z), _hq.setFromEuler(_he.set(rx, ry, rz, 'YXZ')), _hs.set(1, 1, sc));
    A[name].setMatrixAt(slot, _hm.multiply(_hm2));
  };
  const cop = !!app.police && !(app.rb >= 0), hd = HB.head;   // v41 : l'uniforme numérisé a déjà sa tenue
  put('glasses', app.glasses, hd, 0, 0.032, 0.142);
  put('bun', app.hairStyle === 'bun' && !cop, hd, 0, 0.1, -0.085);
  put('beanie', app.hat === 'beanie' && !cop, hd, 0, 0.098, 0.0);
  put('sunCap', app.hat === 'cap' && !cop, hd, 0, 0.105, 0.0);
  put('copCap', cop, hd, 0, 0.12, 0.0);
  put('backpack', app.backpack, HB.chest, 0, 0.2, -0.15);
  put('badge', cop, HB.chest, 0.08, 0.25, 0.125);
  put('radio', cop, HB.chest, -0.1, 0.27, 0.115);
  put('belt', cop, iH, 0, 0.04, 0.076);
  const sR = Math.sign(rig.P[HB['upperarm.R']].x - rig.P[iH].x) || -1;   // côté droit du corps
  put('holster', cop || (app.holster && !app.gunLong), iH, cop ? 0.17 : 0.165 * sR, 0.0, cop ? 0.08 : 0.03);
  // sac tenu à la main gauche, téléphone dans la main droite
  { const on = app.bag && !sitting && !texting; cr.accOn.bag[slot] = on ? 1 : 0; if (on) { const hw = rig.W[HB['hand.L']]; _hv.setFromMatrixPosition(hw); _hm.compose(_hv, _hq.setFromAxisAngle(_hv2.set(0, 1, 0), P.yaw), _hs.set(s, s, s)); A.bag.setMatrixAt(slot, _hm); } else A.bag.setMatrixAt(slot, _Z); }
  put('phone', texting || P.film > 0.5 || P.call > 0.5, HB['hand.R'], 0, -0.07, 0.025, 0, 0, 0);
  const gunShown = app.armed && !app.melee && (P.aim > 0.3 || app.gunOut);
  if (gunShown && !app.gunLong) put('gun', true, HB['hand.R'], 0, -0.07, 0.03, 1.139, -2.56, -1.304);   // canon vers l'avant, crosse dans la paume (en visée)
  else put('gun', !!(app.holster && app.armed && !app.gunLong && !cop), iH, 0.18 * sR, 0.02, 0.03, Math.PI / 2, 0, 0);   // v33 : pistolet dans son étui, canon vers le bas
  put('long', gunShown && !!app.gunLong, HB['hand.R'], 0, -0.07, 0.03, 1.139, -2.56, -1.304, app.gunLong || 1);   // v25 : arme d'épaule (longueur selon l'arme)
}

/* ------------------------- façade commune (ancien ou nouveau rendu) ------------------------- */
class CrowdRenderer {
  constructor(capacity, shadows, lo = false) {
    return HumanLib.supported() ? new HumanCrowd(capacity, shadows, lo) : new CrowdRendererLegacy(capacity, shadows, lo);
  }
}
function poseHuman(cr, slot, app, P) { return cr.isHumanCrowd ? poseHuman2(cr, slot, app, P) : poseHumanLegacy(cr, slot, app, P); }

/* skinning sur CPU (tests : pieds au sol, rien sous le sol, proportions) — même calcul que le shader, sans les vêtements */
HumanLib.cpuSkin = function (cr, slot, stride = 1) {
  const D = HUMAN_DATA, rig = cr.people[slot], nv = D.nv, out = [];
  const sk = HumanLib.geos[0].attributes.skinIndex.array, sw = HumanLib.geos[0].attributes.skinWeight.array, P = HumanLib.pos;
  const mr = {}; for (const m of ['dF', 'dM', 'dW', 'dMu', 'dOld']) mr[m] = HumanLib.geos[0].attributes[m].array;
  const k = { dF: (1 - rig.g) * D.mScale.dF, dM: rig.g * D.mScale.dM, dW: rig.w * D.mScale.dW, dMu: rig.mu * D.mScale.dMu, dOld: rig.old * D.mScale.dOld };
  const M = []; const d = cr.data, o = slot * H_TEXW * 4; for (let b = 0; b < H_BONES; b++) M.push(d.subarray(o + b * 16, o + b * 16 + 16));
  const info = HumanLib.info;
  for (let v = 0; v < nv; v += stride) {
    if (info[v * 4 + 3] !== 0) continue;
    let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    for (const m in k) { x += mr[m][v * 3] / 127 * k[m]; y += mr[m][v * 3 + 1] / 127 * k[m]; z += mr[m][v * 3 + 2] / 127 * k[m]; }
    let X = 0, Y = 0, Z = 0;
    for (let j = 0; j < 4; j++) { const w = sw[v * 4 + j] / 255; if (!w) continue; const e = M[sk[v * 4 + j]]; X += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); Y += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); Z += w * (e[2] * x + e[6] * y + e[10] * z + e[14]); }
    out.push(X, Y, Z, info[v * 4]);
  }
  return out;
};
