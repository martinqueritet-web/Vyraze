/* =====================================================================
   Module 07k : vitrines transparentes (version 19)
   - Devant chaque commerce proche, la vitrine du rez-de-chaussée est remplacée par un panneau vitré :
     montants, soubassement, imposte, porte, reflet du ciel selon l'angle de vue.
   - Derrière la vitre des 1 ou 2 commerces les plus proches (qualité Moyenne et plus), on voit le VRAI
     intérieur (rayons, clients, comptoir) : il est rendu depuis le point de vue du joueur dans une
     texture (technique du « portail » : plan de coupe oblique sur la façade, aucune lumière ajoutée
     à la scène du monde, donc aucun shader recompilé).
   - Ailleurs, une fausse pièce en relief (« interior mapping ») : sol, plafond éclairé, fond, rayonnages
     avec produits, qui suivent la perspective.
   - Les vitres se fissurent sous les balles (impacts collés) et se brisent au 3e impact sur un même pan.
   ===================================================================== */
const SW_FH = [3.6, 3.5, 3.0];          // hauteur du rez-de-chaussée selon le style de façade (comme le shader des bâtiments)
const SW_KINDS = new Set(['shop', 'cafe', 'resto', 'boutique', 'bank', 'salon']);
const _swM = new THREE.Matrix4(), _swM2 = new THREE.Matrix4(), _swV = new THREE.Vector3(), _swV2 = new THREE.Vector3(), _swPl = new THREE.Plane(), _swQ = new THREE.Vector4(), _swC = new THREE.Vector4();

function swShopFlag(b) { return ((b.biz >= 0 && b.biz !== undefined && !b.bigSign && b.style !== 0) || (b.shop >= 0 && b.shop !== undefined)) && b.style <= 2 && !b.parkade && !b.club; }
/* géométrie d'une façade : centre, normale extérieure, axe le long, largeur */
function swFace(b, f) {
  const nx = [1, -1, 0, 0][f], nz = [0, 0, 1, -1][f];
  const cx = b.x + nx * b.w / 2, cz = b.z + nz * b.d / 2, W = f < 2 ? b.d : b.w;
  return { nx, nz, cx, cz, W, tx: nz, tz: -nx, fh: SW_FH[b.style] || 3.5 };
}

const ShopWin = {
  slots: [], map: new Map(), broken: new Map(), t: 0, genT: 0, rts: [], portalN: 0,
  init(scene) {
    if (this.slots.length) return;
    this.scene = scene;
    const geo = new THREE.PlaneGeometry(1, 1);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tPortal: { value: null }, uPortal: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uSize: { value: new THREE.Vector2(10, 3) },
        uDoorU: { value: 0 }, uFh: { value: 3.5 }, uSeed: { value: 0 }, uNight: { value: 0 }, uSky: { value: new THREE.Color(0.6, 0.7, 0.8) },
        uCols: { value: 4 }, uEnv: { value: null }, uEnvOn: { value: 0 }, uBrk: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uFade: { value: 1 }, uKind: { value: 0 },
      },
      vertexShader: `varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying vec3 vT;
        void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0)); vT = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0)); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `precision highp float;
        uniform sampler2D tPortal; uniform float uPortal; uniform vec2 uRes; uniform vec2 uSize; uniform float uDoorU; uniform float uFh; uniform float uSeed;
        uniform float uNight; uniform vec3 uSky; uniform samplerCube uEnv; uniform float uEnvOn; uniform float uCols; uniform vec4 uBrk[4]; uniform float uFade; uniform float uKind;
        varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying vec3 vT;
        float h1(float n) { return fract(sin(n * 12.9898 + uSeed * 7.31) * 43758.5453); }
        float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed * 3.17) * 43758.5453); }
        float brk(float i) { int k = int(i / 4.0); float j = mod(i, 4.0); vec4 v = k == 0 ? uBrk[0] : k == 1 ? uBrk[1] : k == 2 ? uBrk[2] : uBrk[3]; return j < 0.5 ? v.x : j < 1.5 ? v.y : j < 2.5 ? v.z : v.w; }
        // rayonnage : tablettes tous les 45 cm, articles colorés de largeurs variées
        vec3 shelf(float s, float y, float seed) {
          float row = floor(y / 0.45), fy = fract(y / 0.45);
          if (y > 1.85 || y < 0.1) return vec3(0.55, 0.55, 0.54);
          // v29 : articles de largeurs variées, couleurs d'emballages réalistes (blancs, cartons, quelques couleurs vives), étiquette et ombre de la tablette
          float wid = 0.09 + 0.1 * h2(vec2(floor(s / 0.6) + seed, row + 3.0));
          float cell = floor(s / wid), f = fract(s / wid);
          float r = h2(vec2(cell + seed * 13.0, row)), r2 = fract(r * 7.31), r3 = fract(r * 13.7);
          vec3 pc = r2 < 0.3 ? vec3(0.86, 0.85, 0.82) : r2 < 0.5 ? vec3(0.62, 0.48, 0.32) : r2 < 0.62 ? vec3(0.16, 0.16, 0.17) : r2 < 0.74 ? vec3(0.72, 0.16, 0.12) : r2 < 0.84 ? vec3(0.14, 0.3, 0.55) : r2 < 0.92 ? vec3(0.9, 0.72, 0.16) : vec3(0.2, 0.48, 0.22);
          pc *= 0.85 + 0.25 * r3;
          float ih = 0.5 + 0.38 * fract(r * 5.7);
          float item = step(0.04, f) * step(f, 0.96) * step(0.05, fy) * step(fy, ih) * step(0.08, fract(r * 3.1));
          float lab = step(abs(fy - ih * 0.55), 0.06) * step(0.5, r3);
          pc = mix(pc, vec3(0.92, 0.9, 0.86), lab * 0.7);
          pc *= 0.75 + 0.25 * smoothstep(0.05, ih, fy);
          vec3 c = mix(vec3(0.42, 0.42, 0.41) * mix(0.55, 1.0, smoothstep(0.0, 0.5, fy)), pc, item);
          return mix(c, vec3(0.7, 0.71, 0.72), step(0.95, fy));
        }
        // fausse pièce : on suit le rayon de vue dans une boîte (sol, plafond, fond, rayons perpendiculaires à la vitrine)
        vec3 room(vec3 V, float u, float y) {
          vec3 d = vec3(dot(V, vT), V.y, max(dot(V, -vN), 0.05));
          float W = uSize.x, H = 3.1, Dp = 8.0;
          float tx = d.x > 0.0 ? (W * 0.5 + 0.5 - u) / max(d.x, 1e-4) : (u + W * 0.5 + 0.5) / max(-d.x, 1e-4);
          float ty = d.y > 0.0 ? (H - y) / max(d.y, 1e-4) : y / max(-d.y, 1e-4);
          float tz = Dp / d.z, tm = min(tx, min(ty, tz));
          vec3 col; vec3 hp = vec3(u, y, 0.0) + d * tm;
          if (tm == tz) col = uKind > 0.5 ? mix(vec3(0.62, 0.55, 0.48), vec3(0.42, 0.3, 0.22), step(1.0, hp.y) * step(hp.y, 2.0) * 0.5) : shelf(hp.x, hp.y, 1.0);
          else if (tm == ty) {
            if (d.y > 0.0) { vec2 g = fract(hp.xz / vec2(2.4, 2.0)) - 0.5; col = vec3(0.9, 0.89, 0.86) + vec3(1.0, 0.93, 0.8) * 1.5 * (1.0 - smoothstep(0.0, 0.12, length(g))); }
            else { vec2 g = floor(hp.xz / 0.6); col = mix(vec3(0.78, 0.77, 0.74), vec3(0.7, 0.69, 0.66), mod(g.x + g.y, 2.0)); if (uKind > 0.5) col = vec3(0.45, 0.32, 0.22) * (0.9 + 0.2 * h2(floor(hp.xz / vec2(0.25, 1.5)))); }
          } else col = vec3(0.8, 0.79, 0.76);
          // rayons (supérette, boutique) ou tables (café, restaurant) : premières faces rencontrées le long du rayon
          float best = tm;
          for (int i = 0; i < 4; i++) {
            float gx = (floor((u + W * 0.5) / 3.0) + (d.x > 0.0 ? float(i) : -float(i)) + 0.5) * 3.0 - W * 0.5;
            if (uKind < 0.5) {
              for (int s = 0; s < 2; s++) {
                float fx = gx + (s == 0 ? -0.5 : 0.5);
                float t = (fx - u) / (abs(d.x) > 1e-4 ? d.x : 1e-4);
                if (t > 0.0 && t < best) { vec3 p = vec3(u, y, 0.0) + d * t; if (p.y < 1.8 && p.z > 1.6 && p.z < Dp - 1.4) { best = t; col = shelf(p.z, p.y, gx); } }
              }
              float t2 = 1.6 / d.z; vec3 p2 = vec3(u, y, 0.0) + d * t2;
              if (t2 < best && abs(p2.x - gx) < 0.5 && p2.y < 1.8) { best = t2; col = shelf(p2.x * 2.0, p2.y, gx + 7.0) * 0.9; }
            } else {
              float t3 = (0.75 - y) / (abs(d.y) > 1e-4 ? d.y : -1e-4); vec3 p3 = vec3(u, y, 0.0) + d * t3;
              vec2 cc = fract(vec2(p3.x / 2.2, p3.z / 2.1)) - 0.5;
              if (t3 > 0.0 && t3 < best && length(cc * vec2(2.2, 2.1)) < 0.42 && p3.z > 1.0) { best = t3; col = vec3(0.5, 0.33, 0.2); }
            }
          }
          col *= 1.0 - 0.4 * clamp(best * d.z / Dp, 0.0, 1.0);
          return col * mix(0.82, 1.0, uNight);
        }
        void main() {
          float u = (vUv.x - 0.5) * uSize.x, y = vUv.y * uSize.y, fv = y / uFh;
          vec3 V = normalize(vW - cameraPosition);
          float paneW = uSize.x / uCols, pi = clamp(floor((u + uSize.x * 0.5) / paneW), 0.0, uCols - 1.0), pu = (u + uSize.x * 0.5) - pi * paneW;
          float g0 = 0.08 * uFh, g1 = 0.82 * uFh;
          float inDoor = step(abs(u - uDoorU), 1.25);
          float mull = max(step(pu, 0.045), step(paneW - 0.045, pu)) * (1.0 - inDoor);
          float edge = step(uSize.x * 0.5 - 0.09, abs(u));
          float frameD = inDoor * (step(abs(abs(u - uDoorU) - 1.2), 0.05) + step(abs(u - uDoorU), 0.025) * step(y, 2.35) + step(abs(y - 2.35), 0.04));
          float frame = clamp(mull + edge + frameD + step(abs(y - g0), 0.03) * (1.0 - inDoor) + step(abs(y - g1), 0.04), 0.0, 1.0);
          float kick = step(y, g0) * (1.0 - inDoor), transom = step(g1, y);
          vec3 alu = vec3(0.16, 0.17, 0.19);
          float broken = brk(pi) * (1.0 - inDoor);
          if (uFade < 0.999 && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > uFade) discard;   // fondu sans transparence (tramage)
          vec3 inside = room(V, u, y);
          if (uPortal > 0.5) { vec4 pt = texture2D(tPortal, gl_FragCoord.xy / uRes); inside = mix(inside, pt.rgb, pt.a); }
          // reflet : ciel et rue, plus fort en incidence rasante ; légère teinte verte du verre épais
          float cosI = clamp(dot(-V, vN), 0.0, 1.0), fres = 0.16 + 0.7 * pow(1.0 - cosI, 3.0);
          vec3 Rv = reflect(V, vN);
          vec3 refl = mix(uSky, vec3(0.25, 0.26, 0.27), smoothstep(0.0, -0.4, Rv.y)) * (1.0 - 0.75 * uNight);
          if (uEnvOn > 0.5) refl = mix(refl, pow(textureCube(uEnv, vec3(-Rv.x, Rv.y, Rv.z)).rgb, vec3(2.2)) * 1.1, 0.85);   // v29 : la rue et les immeubles se reflètent
          inside *= mix(0.62, 1.0, uNight);   // de jour, l'intérieur paraît plus sombre que la rue : surtout des reflets
          float streak = 0.03 * smoothstep(0.6, 1.0, fract((u + y * 0.6) * 0.37 + h1(pi)));
          vec3 glass = inside * vec3(0.86, 0.92, 0.9) + refl * (fres + streak);
          // pan brisé : il ne reste que des éclats le long du cadre
          if (broken > 0.5) {
            float de = min(min(pu, paneW - pu), min(y - g0, g1 - y));
            float ang = atan(y - (g0 + g1) * 0.5, pu - paneW * 0.5);
            float jag = 0.06 + 0.32 * h2(vec2(floor(ang * 5.0 + uSeed), pi)) * (0.6 + 0.4 * h2(floor(vec2(pu * 6.0, y * 6.0))));
            float rem = step(de, jag);
            float crk = step(0.93, fract((ang * 7.0 + de * 3.0) + h2(vec2(pi, floor(de * 9.0))))) + step(abs(de - jag * 0.55), 0.012);
            vec3 shard = mix(inside * 0.5, vec3(0.72, 0.84, 0.8), 0.45) + refl * 0.4 + vec3(0.95) * clamp(crk, 0.0, 1.0) * 0.7;
            glass = mix(inside, shard, rem);
            glass = mix(glass, vec3(0.12, 0.14, 0.14), step(abs(de - jag), 0.018));   // arête vive de la cassure
          }
          vec3 c = glass;
          if (kick > 0.5 || transom > 0.5) c = transom > 0.5 ? vec3(0.13, 0.13, 0.14) : vec3(0.1, 0.1, 0.11);
          c = mix(c, alu * (0.8 + 0.3 * cosI) + refl * 0.1, frame);
          if (inDoor > 0.5 && y > 2.35) c = vec3(0.12, 0.12, 0.13);
          gl_FragColor = vec4(c, 1.0);
        }`,
      transparent: false, depthWrite: true,
    });
    this.mat.toneMapped = false;
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(geo, this.mat.clone());
      m.material.uniforms.uBrk.value = [0, 1, 2, 3].map(() => new THREE.Vector4());   // clone() partage les vecteurs d'un tableau : un jeu par vitrine m.visible = false; m.frustumCulled = false; m.renderOrder = 1; m.userData.noRay = true;
      scene.add(m); this.slots.push({ m, key: '', b: null, f: 0, portal: false, lastSeen: 0 });
    }
    this.vcam = new THREE.PerspectiveCamera(); this.vcam.matrixAutoUpdate = false;
  },
  warm(add) { if (this.slots.length) { const m = new THREE.Mesh(this.slots[0].m.geometry, this.mat); m.frustumCulled = false; add(m, 140); } },
  key(b, f) { return b.id + ':' + f; },
  /* chaque 0,3 s : façades vitrées à moins de 60 m (portes de commerces + façades aux vitres brisées) */
  update(dt, G) {
    if (!this.slots.length || G.mode === 'interior') { for (const s of this.slots) s.m.visible = false; return; }
    const cam = G.camera.position;
    for (const s of this.slots) if (s.b) this.uniforms(s, G);
    this.t -= dt; this.genT -= dt;
    if (this.t > 0) return; this.t = 0.3;
    const cand = new Map();
    const fwd = G.camera.getWorldDirection(_swV2);
    Streamer.forDoors(cam.x, cam.z, 62, d => {
      const b = d.b; if (!b || !b.acc || !swShopFlag(b)) return;
      const F = swFace(b, b.acc.face), dx = F.cx - cam.x, dz = F.cz - cam.z, dist = Math.hypot(dx, dz);
      if (dist > 60 || (dx * F.nx + dz * F.nz) > 1) return;   // façade vue de face uniquement
      cand.set(this.key(b, b.acc.face), { b, f: b.acc.face, dist, door: true, front: (dx * fwd.x + dz * fwd.z) / (dist || 1) });
    });
    for (const [k, r] of this.broken) { if (cand.has(k)) continue; const F = swFace(r.b, r.f), dist = Math.hypot(F.cx - cam.x, F.cz - cam.z); if (dist < 70) cand.set(k, { b: r.b, f: r.f, dist, door: !!(r.b.acc && r.b.acc.face === r.f), front: 0 }); else if (dist > 400) this.broken.delete(k); }
    const list = [...cand.entries()].sort((a, b) => a[1].dist - b[1].dist).slice(0, this.slots.length);
    const keep = new Set(list.map(e => e[0]));
    for (const s of this.slots) if (s.key && !keep.has(s.key)) { s.key = ''; s.b = null; s.m.visible = false; s.portal = false; }
    for (const [k, c] of list) {
      let s = this.slots.find(q => q.key === k);
      if (!s) { s = this.slots.find(q => !q.key); if (!s) break; s.key = k; s.b = c.b; s.f = c.f; this.place(s); }
      s.dist = c.dist; s.door = c.door; s.front = c.front;
    }
    // portails : les commerces les plus proches, de face et devant la caméra
    const maxP = G.qKey === 'low' || G.fluid || !PostFX.on ? 0 : G.qKey === 'med' ? 1 : 2;   // Fluidité : fausse pièce seulement
    const pc = this.slots.filter(s => s.key && s.door && SW_KINDS.has(s.b.acc.kind) && s.dist < 28 && s.front > 0.1).sort((a, b) => a.dist - b.dist).slice(0, maxP);
    for (const s of this.slots) s.portal = pc.includes(s) && Interior.cache.has(s.b.id);
    // intérieur à préparer : au plus un toutes les 1,2 s (évite les à-coups)
    if (this.genT <= 0) { const need = pc.find(s => !Interior.cache.has(s.b.id)); if (need) { Interior.get(need.b); this.genT = 1.2; } }
  },
  place(s) {
    const b = s.b, F = swFace(b, s.f), H = 0.9 * F.fh;
    s.F = F; s.m.visible = true;
    s.m.position.set(F.cx + F.nx * 0.04, CURB + H / 2, F.cz + F.nz * 0.04);   // devant le fond sombre de la porte (3,6 cm), derrière les vantaux vitrés (5 cm)
    s.m.rotation.set(0, Math.atan2(F.nx, F.nz), 0); s.m.scale.set(F.W - 0.02, H, 1); s.m.updateMatrixWorld();
    const u = s.m.material.uniforms; u.uSize.value.set(F.W - 0.02, H); u.uFh.value = F.fh; u.uCols.value = Math.max(1, Math.round(F.W / 2.6)); u.uSeed.value = (hash2(b.x, b.z, 7) * 100) % 50;
    const a = b.acc; u.uDoorU.value = a && a.face === s.f ? (a.x - F.cx) * F.tx + (a.z - F.cz) * F.tz : 1e3;
    u.uKind.value = a && (a.kind === 'cafe' || a.kind === 'resto') ? 1 : 0;
    this.applyBroken(s);
  },
  applyBroken(s) {
    const r = this.broken.get(s.key), u = s.m.material.uniforms.uBrk.value;
    for (let i = 0; i < 16; i++) { const v = r && r.panes[i] ? 1 : 0; const q = u[i >> 2]; if ((i & 3) === 0) q.x = v; else if ((i & 3) === 1) q.y = v; else if ((i & 3) === 2) q.z = v; else q.w = v; }
  },
  uniforms(s, G) {
    const u = s.m.material.uniforms; u.uNight.value = Env.night; u.uEnv.value = G.scene.environment; u.uEnvOn.value = G.scene.environment && G.scene.environment.isCubeTexture ? 1 : 0;
    if (G.sky && G.sky.material.uniforms && G.sky.material.uniforms.uSun) { const day = clamp(G.sky.material.uniforms.uSun.value.y * 4 + 0.5, 0, 1); u.uSky.value.setRGB(lerp(0.08, 0.62, day), lerp(0.09, 0.72, day), lerp(0.13, 0.84, day)); }
    u.uFade.value = clamp((64 - (s.dist || 0)) / 12, 0, 1);
  },
  /* repère de l'intérieur posé derrière la façade : la porte de l'intérieur coïncide avec la porte de la rue */
  intMatrix(s, it, out) {
    const F = s.F, a = s.b.acc, th = Math.atan2(-F.nx, -F.nz);
    out.makeRotationY(th); out.setPosition(a.x, CURB, a.z);
    _swM2.makeTranslation(-it.exit.x, 0, it.D / 2); return out.multiply(_swM2);
  },
  /* rendu des intérieurs vus à travers les vitrines (avant l'image principale) */
  renderPortals(r, G) {
    if (!this.slots.length || G.mode === 'interior') return;
    let k = 0;
    for (const s of this.slots) {
      if (!s.portal || !s.m.visible) { s.m.material.uniforms.uPortal.value = 0; continue; }
      const it = Interior.cache.get(s.b.id); if (!it) { s.m.material.uniforms.uPortal.value = 0; s.portal = false; continue; }
      const rt = this.rt(r, k++);
      this.intMatrix(s, it, _swM);
      const inv = _swM2.copy(_swM).invert();
      const vc = this.vcam; vc.matrix.multiplyMatrices(inv, G.camera.matrixWorld); vc.updateMatrixWorld(true);
      // la caméra doit être devant la façade
      _swV.setFromMatrixPosition(vc.matrixWorld); if (_swV.z > -it.D / 2 + 0.05) { s.m.material.uniforms.uPortal.value = 0; continue; }
      vc.projectionMatrix.copy(G.camera.projectionMatrix); vc.projectionMatrixInverse.copy(G.camera.projectionMatrixInverse);
      // plan de coupe oblique : tout ce qui est devant le mur de façade (mur, porte) est retiré
      _swPl.normal.set(0, 0, 1); _swPl.constant = it.D / 2 - 0.09; _swPl.applyMatrix4(vc.matrixWorldInverse);
      const P = vc.projectionMatrix.elements; _swC.set(_swPl.normal.x, _swPl.normal.y, _swPl.normal.z, _swPl.constant);
      _swQ.x = (Math.sign(_swC.x) + P[8]) / P[0]; _swQ.y = (Math.sign(_swC.y) + P[9]) / P[5]; _swQ.z = -1; _swQ.w = (1 + P[10]) / P[14];
      _swC.multiplyScalar(2 / _swC.dot(_swQ)); P[2] = _swC.x; P[6] = _swC.y; P[10] = _swC.z + 1; P[14] = _swC.w;
      // occupants : animés, niveaux de détail calculés depuis la caméra virtuelle
      if (it.crowd) { it.crowd.camPos = _swV.clone(); it.crowd.camFwd = new THREE.Vector3(0, 0, -1).transformDirection(vc.matrixWorld); }
      Interior.updateNPCs(it, G.paused ? 0 : Math.min(0.05, G.dtLast || 0.016), { x: 1e4, y: -50, z: 1e4 });
      it.hemi.intensity = (0.26 + (1 - Env.night) * 0.28) * (it.hemiK || 1);
      const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = !it._shDone; it._shDone = true;
      // fond transparent : hors des murs de l'intérieur, la vitrine montre la fausse pièce
      const bg = it.scene.background; it.scene.background = null; r.getClearColor(this._cc || (this._cc = new THREE.Color())); const ca = r.getClearAlpha(); r.setClearColor(0x000000, 0);
      // de loin, les petits articles en rayon (instances) ne se distinguent plus à demi-résolution : on ne les dessine pas
      const far = (s.dist || 0) > (G.qKey === 'med' ? 7 : 13); if (far) { if (!it._props) { it._props = []; it.scene.traverse(o => { if (o.isInstancedMesh && o.userData.prop) it._props.push(o); }); } for (const o of it._props) o.visible = false; }
      r.setRenderTarget(rt); r.clear(); r.render(it.scene, vc); r.setRenderTarget(null);
      if (far) for (const o of it._props) o.visible = true;
      r.setClearColor(this._cc, ca); it.scene.background = bg;
      r.shadowMap.autoUpdate = au;
      const u = s.m.material.uniforms; u.tPortal.value = rt.texture; u.uPortal.value = 1; r.getDrawingBufferSize(u.uRes.value);
    }
    this.portalN = k;
  },
  rt(r, k) {
    const sz = r.getDrawingBufferSize(_swV2), w = Math.max(16, Math.floor(sz.x / 2)), h = Math.max(16, Math.floor(sz.y / 2));
    let t = this.rts[k];
    if (!t || t.width !== w || t.height !== h) { if (t) t.dispose(); t = this.rts[k] = new THREE.WebGLRenderTarget(w, h, { encoding: THREE.sRGBEncoding, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false }); }
    return t;
  },
  /* balle sur une vitrine : renvoie true si le point (façade f du bâtiment b, hauteur y) est du verre ; fissure ou brise le pan */
  isGlass(b, f, x, y, z) {
    if (!b || !swShopFlag(b)) return null;
    const F = swFace(b, f), yy = y - CURB;
    if (yy < 0.08 * F.fh + 0.03 || yy > 0.82 * F.fh - 0.04) return null;
    const u = (x - F.cx) * F.tx + (z - F.cz) * F.tz, W = F.W - 0.02, cols = Math.max(1, Math.round(F.W / 2.6)), paneW = W / cols;
    const pi = clamp(Math.floor((u + W / 2) / paneW), 0, cols - 1), pu = u + W / 2 - pi * paneW;
    if (pu < 0.05 || pu > paneW - 0.05) return null;
    const a = b.acc; if (a && a.face === f && Math.abs(u - ((a.x - F.cx) * F.tx + (a.z - F.cz) * F.tz)) < 1.25) return yy < 2.3 ? { door: true, F } : null;   // porte vitrée : elle se fissure mais tient (verre feuilleté)
    const k = this.key(b, f), r = this.broken.get(k);
    return { k, pi: Math.min(15, pi), F, broken: !!(r && r.panes[Math.min(15, pi)]) };
  },
  hitGlass(g, b, f) {
    let r = this.broken.get(g.k); if (!r) { r = { b, f, panes: new Array(16).fill(0), hits: new Array(16).fill(0) }; this.broken.set(g.k, r); }
    r.hits[g.pi]++;
    if (r.hits[g.pi] >= 3 && !r.panes[g.pi]) {
      r.panes[g.pi] = 1;
      for (const s of this.slots) if (s.key === g.k) this.applyBroken(s);
      this.t = 0;   // une façade aux vitres brisées obtient tout de suite son panneau
      return 'shatter';
    }
    return 'crack';
  },
};
