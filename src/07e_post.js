/* ===================== Post-traitement de l'image =====================
   L'image est d'abord rendue hors écran, puis recopiée à l'écran par un shader qui ajoute :
   - un anticrénelage FXAA quand le matériel n'a pas d'anticrénelage natif (téléphones) ;
   - un étalonnage léger (contraste doux, couleurs un peu plus riches, ombres légèrement bleutées) ;
   - un vignettage discret ;
   - v29 : une occultation ambiante (SSAO) à demi-résolution : coins, pieds de murs, dessous des voitures.
   Sur ordinateur, le rendu hors écran garde l'anticrénelage matériel (MSAA ×4, WebGL 2).
   Désactivé en qualité Basse et sans WebGL 2 : le rendu direct d'origine est alors utilisé. */
const PostFX = {
  on: false, aoOn: true, aoK: 0.85, rt: null, msaa: false, fxaa: true, scene: null, cam: null, mat: null, _sz: new THREE.Vector2(),
  init(r) {
    if (HEADLESS || !r || !r.capabilities.isWebGL2) return;
    if (/[?&]post=0/.test(location.search)) return;
    this.msaa = r.getContextAttributes && r.getContextAttributes().antialias;
    this.fxaa = !this.msaa;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null }, tBloom: { value: null }, uBloom: { value: 0 }, tAO: { value: null }, uAO: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uFxaa: { value: this.fxaa ? 1 : 0 }, uGrade: { value: 1 },
        // v50 : rendu réaliste (flou de mouvement, reflets au sol, rayons de soleil, netteté, aberration d'objectif)
        tDepth: { value: null }, uTan: { value: new THREE.Vector2(1, 1) }, uNear: { value: 0.3 }, uFar: { value: 1000 }, uCamWorld: { value: new THREE.Matrix4() }, uPrevVP: { value: new THREE.Matrix4() },
        uMB: { value: 0 }, uSSR: { value: 0 }, uWet: { value: 0 }, uRays: { value: 0 }, uSunUV: { value: new THREE.Vector2(0.5, 0.5) }, uSunCol: { value: new THREE.Color(1, 0.9, 0.7) }, uSharp: { value: 0 }, uCA: { value: 0 }, uReal: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        precision highp float;
        uniform sampler2D tSrc; uniform sampler2D tBloom; uniform float uBloom; uniform sampler2D tAO; uniform float uAO; uniform vec2 uRes; uniform float uFxaa; uniform float uGrade; varying vec2 vUv;
        uniform sampler2D tDepth; uniform vec2 uTan; uniform float uNear; uniform float uFar; uniform mat4 uCamWorld; uniform mat4 uPrevVP;
        uniform float uMB; uniform float uSSR; uniform float uWet; uniform float uRays; uniform vec2 uSunUV; uniform vec3 uSunCol; uniform float uSharp; uniform float uCA; uniform float uReal;
        float rawD(vec2 uv) { return texture2D(tDepth, uv).r; }
        float lzD(float d) { return uNear * uFar / ((uFar - uNear) * d - uFar); }
        vec3 vpos(vec2 uv) { float z = lzD(rawD(uv)); return vec3((uv * 2.0 - 1.0) * uTan * (-z), z); }
        vec2 toUv(vec3 q) { return (q.xy / (-q.z)) / uTan * 0.5 + 0.5; }
        vec3 baseCol(vec2 uv) {
          if (uCA > 0.001) { vec2 o = (uv - 0.5) * dot(uv - 0.5, uv - 0.5) * uCA; return vec3(texture2D(tSrc, uv + o).r, texture2D(tSrc, uv).g, texture2D(tSrc, uv - o).b); }
          return texture2D(tSrc, uv).rgb;
        }
        float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
        vec3 fxaa(vec2 uv) {
          vec2 px = 1.0 / uRes;
          vec3 cM = texture2D(tSrc, uv).rgb;
          vec3 cNW = texture2D(tSrc, uv + vec2(-1.0, -1.0) * px).rgb, cNE = texture2D(tSrc, uv + vec2(1.0, -1.0) * px).rgb;
          vec3 cSW = texture2D(tSrc, uv + vec2(-1.0, 1.0) * px).rgb, cSE = texture2D(tSrc, uv + vec2(1.0, 1.0) * px).rgb;
          float lM = lum(cM), lNW = lum(cNW), lNE = lum(cNE), lSW = lum(cSW), lSE = lum(cSE);
          float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
          if (lMax - lMin < max(0.0312, lMax * 0.125)) return cM;
          vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
          float red = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0);
          float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
          dir = clamp(dir * rcp, vec2(-8.0), vec2(8.0)) * px;
          vec3 a = 0.5 * (texture2D(tSrc, uv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tSrc, uv + dir * (2.0 / 3.0 - 0.5)).rgb);
          vec3 b = a * 0.5 + 0.25 * (texture2D(tSrc, uv + dir * -0.5).rgb + texture2D(tSrc, uv + dir * 0.5).rgb);
          float lB = lum(b);
          return (lB < lMin || lB > lMax) ? a : b;
        }
        void main() {
          vec3 c = uFxaa > 0.5 ? fxaa(vUv) : baseCol(vUv);
          float d0 = (uMB + uSSR + uRays > 0.001) ? rawD(vUv) : 1.0;
          bool sky = d0 >= 0.999999;
          vec3 P = vpos(vUv);
          // netteté adaptative (style CAS) : rend le grain des textures sans halo
          if (uSharp > 0.001 && uFxaa < 0.5) {
            vec2 px = 1.0 / uRes;
            vec3 a = texture2D(tSrc, vUv + vec2(px.x, 0.0)).rgb, b = texture2D(tSrc, vUv - vec2(px.x, 0.0)).rgb, e = texture2D(tSrc, vUv + vec2(0.0, px.y)).rgb, f = texture2D(tSrc, vUv - vec2(0.0, px.y)).rgb;
            vec3 mn = min(c, min(min(a, b), min(e, f))), mx = max(c, max(max(a, b), max(e, f)));
            vec3 amp = sqrt(clamp(min(mn, 1.0 - mx) / max(mx, 1e-3), 0.0, 1.0));
            vec3 w = -amp * uSharp * 0.2;
            c = clamp((c + (a + b + e + f) * w) / (1.0 + 4.0 * w), 0.0, 1.0);
          }
          // flou de mouvement de caméra : chaque pixel est reprojeté dans l'image précédente ; ce qui est tout près
          // de la caméra (ta voiture, ton personnage) reste net
          if (uMB > 0.001 && -P.z > 7.0) {
            vec4 wp = uCamWorld * vec4(sky ? P * (900.0 / max(1.0, -P.z)) : P, 1.0);
            vec4 pv = uPrevVP * wp; vec2 puv = pv.xy / pv.w * 0.5 + 0.5;
            vec2 vel = (vUv - puv) * uMB; float vl = length(vel);
            if (vl > 0.0015) {
              vel *= min(1.0, 0.045 / vl);
              vec3 acc = c; float wsum = 1.0;
              for (int i = 1; i <= 8; i++) {
                float t = float(i) / 8.0 - 0.5; vec2 uv = vUv + vel * t;
                if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) continue;
                if (-lzD(rawD(uv)) < 7.0) continue;
                acc += texture2D(tSrc, uv).rgb; wsum += 1.0;
              }
              c = acc / wsum;
            }
          }
          // reflets au sol (chaussée mouillée surtout) : rayon réfléchi suivi dans l'image
          if (uSSR > 0.001 && !sky && -P.z < 160.0) {
            vec2 px = 1.0 / uRes;
            vec3 pr = vpos(vUv + vec2(px.x, 0.0)), pl = vpos(vUv - vec2(px.x, 0.0)), pu = vpos(vUv + vec2(0.0, px.y)), pd = vpos(vUv - vec2(0.0, px.y));
            vec3 dx = abs(pr.z - P.z) < abs(pl.z - P.z) ? pr - P : P - pl, dy = abs(pu.z - P.z) < abs(pd.z - P.z) ? pu - P : P - pd;
            vec3 n = normalize(cross(dx, dy));
            vec3 nw = normalize(mat3(uCamWorld) * n);
            if (nw.y > 0.9) {
              vec3 v = normalize(P); vec3 r = reflect(v, n);
              float fres = pow(1.0 - max(0.0, dot(-v, n)), 5.0);
              float k = uSSR * (uWet * (0.18 + 0.72 * fres) + (1.0 - uWet) * 0.05 * fres);   // v61 : à sec, le bitume et l'herbe ne font presque plus miroir
              if (k > 0.01) {
                float t = 0.4; vec3 hit = vec3(-1.0); vec3 q;
                for (int i = 0; i < 28; i++) {
                  q = P + r * t; if (q.z > -uNear) break;
                  vec2 uv = toUv(q); if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) break;
                  float sz = lzD(rawD(uv));
                  if (q.z < sz && sz - q.z < 0.6 + t * 0.12) {
                    float a = t * 0.8, b2 = t;   // affinage
                    for (int j = 0; j < 4; j++) { float m = 0.5 * (a + b2); vec3 qm = P + r * m; vec2 um = toUv(qm); if (qm.z < lzD(rawD(um))) b2 = m; else a = m; }
                    hit = vec3(toUv(P + r * b2), t); break;
                  }
                  t *= 1.22;
                }
                if (hit.x >= 0.0) {
                  vec2 e = smoothstep(0.0, 0.08, hit.xy) * (1.0 - smoothstep(0.92, 1.0, hit.xy));
                  float fade = e.x * e.y * (1.0 - smoothstep(30.0, 70.0, hit.z));
                  vec3 rc = texture2D(tSrc, hit.xy).rgb;
                  c = mix(c, rc, clamp(k * fade, 0.0, 0.85));
                }
              }
            }
          }
          // rayons de soleil à travers les bâtiments et les arbres
          if (uRays > 0.001) {
            vec2 dv = (uSunUV - vUv) / 22.0; vec2 uv = vUv; float s = 0.0, dec = 1.0;
            for (int i = 0; i < 22; i++) { uv += dv; if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) break; s += (rawD(uv) >= 0.999999 ? 1.0 : 0.0) * dec; dec *= 0.94; }
            s /= 22.0;
            float fall = 1.0 - smoothstep(0.0, 0.75, length((vUv - uSunUV) * vec2(uRes.x / uRes.y, 1.0)));
            c += uSunCol * s * fall * uRays * (sky ? 0.35 : 1.0);
          }
          if (uAO > 0.001) { float ao = texture2D(tAO, vUv).r; c *= mix(1.0, ao, uAO); }   // v29 : occultation ambiante (coins, pieds de murs, dessous de voitures)
          if (uBloom > 0.001) { vec3 bl = texture2D(tBloom, vUv).rgb; c = 1.0 - (1.0 - c) * (1.0 - bl * uBloom); }   // halo des lumières (mélange « écran »)
          if (uGrade > 0.5) {
            // v38 : rendu « photo » : saturation naturelle (les verts et les bleus purs sont calmés), noirs légèrement relevés,
            // hautes lumières adoucies, très léger grain : l'image ressemble moins à un jeu et plus à une photo de rue
            float l = lum(c);
            float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
            c = mix(vec3(l), c, 0.90 - 0.16 * smoothstep(0.22, 0.65, sat) - 0.05 * uReal);   // v61 : couleurs de photo, les teintes vives sont calmées
            if (uReal > 0.001) {   // v50 : étalonnage « caméra » : courbe filmique douce, ombres froides, lumières chaudes
              c = mix(c, c * c * (3.0 - 2.0 * c), 0.18 * uReal);
              c += uReal * (vec3(0.012, 0.006, -0.01) * smoothstep(0.45, 1.0, l) + vec3(-0.008, 0.002, 0.012) * (1.0 - smoothstep(0.0, 0.4, l)));
            }
            c = c + (c - c * c) * 0.06 * (c - 0.5) * 2.0;
            c = c * 0.975 + 0.012;
            c = mix(c, vec3(1.0) - (vec3(1.0) - c) * (vec3(1.0) - c) * 1.15, smoothstep(0.75, 1.0, l) * 0.35);
            c += vec3(0.006, 0.002, -0.006) * smoothstep(0.4, 0.9, l) + vec3(-0.004, 0.0, 0.006) * (1.0 - smoothstep(0.0, 0.35, l));
            float gr = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5; c += gr * 0.012;
            vec2 q = vUv - 0.5; c *= 1.0 - 0.18 * pow(dot(q, q) * 1.6, 1.3);
          }
          gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
        }`,
      depthTest: false, depthWrite: false,
    });
    // halo lumineux (bloom) : extraction des zones très claires à 1/4 de la résolution, flou séparable, ajout final
    const quad = (frag, uni) => new THREE.ShaderMaterial({ uniforms: uni, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: frag, depthTest: false, depthWrite: false });
    this.bright = quad(`precision highp float; uniform sampler2D tSrc; uniform vec2 uPx; varying vec2 vUv;
      void main(){ vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i - (i / 2) * 2) - 0.5, float(i / 2) - 0.5) * uPx; c += texture2D(tSrc, vUv + o).rgb; } c *= 0.25;
        float l = dot(c, vec3(0.299, 0.587, 0.114)); gl_FragColor = vec4(c * smoothstep(0.66, 0.96, l), 1.0); }`, { tSrc: { value: null }, uPx: { value: new THREE.Vector2() } });
    this.blur = quad(`precision highp float; uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tSrc, vUv).rgb * 0.227; c += (texture2D(tSrc, vUv + uDir * 1.385).rgb + texture2D(tSrc, vUv - uDir * 1.385).rgb) * 0.316; c += (texture2D(tSrc, vUv + uDir * 3.23).rgb + texture2D(tSrc, vUv - uDir * 3.23).rgb) * 0.07; gl_FragColor = vec4(c, 1.0); }`, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    // v29 : occultation ambiante en espace écran (SSAO), à demi-résolution, depuis le tampon de profondeur
    this.ao = quad(`precision highp float; uniform sampler2D tDepth; uniform vec2 uTan; uniform float uNear; uniform float uFar; uniform vec2 uRes; varying vec2 vUv;
      float lz(vec2 uv) { float d = texture2D(tDepth, uv).r; return uNear * uFar / ((uFar - uNear) * d - uFar); }
      vec3 vp(vec2 uv) { float z = lz(uv); return vec3((uv * 2.0 - 1.0) * uTan * (-z), z); }
      void main() {
        float d0 = texture2D(tDepth, vUv).r; if (d0 >= 0.99999) { gl_FragColor = vec4(1.0); return; }
        vec2 px = 1.0 / uRes; vec3 p = vp(vUv);
        vec3 pr = vp(vUv + vec2(px.x, 0.0)), pl = vp(vUv - vec2(px.x, 0.0)), pu = vp(vUv + vec2(0.0, px.y)), pd = vp(vUv - vec2(0.0, px.y));
        vec3 dx = abs(pr.z - p.z) < abs(pl.z - p.z) ? pr - p : p - pl, dy = abs(pu.z - p.z) < abs(pd.z - p.z) ? pu - p : p - pd;
        vec3 n = normalize(cross(dx, dy));
        float dist = -p.z, R = 1.1 + dist * 0.015;
        float rpx = min(R / (dist * uTan.y) * 0.5 * uRes.y, 40.0);
        if (rpx < 1.5 || dist > 260.0) { gl_FragColor = vec4(1.0); return; }
        float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float ao = 0.0, Rf = min(R, 0.85);   // v35 : portée limitée (les ailettes des tours, espacées de 1,6 m, ne s'assombrissent plus entre elles)
        for (int i = 0; i < 10; i++) {
          float fi = float(i), a = (fi + ign) * 2.39996, r = sqrt((fi + ign) / 10.0) * rpx;
          vec3 v = vp(vUv + vec2(cos(a), sin(a)) * r * px) - p; float l = length(v);
          ao += max(0.0, dot(n, v) / (l + 1e-3) - 0.12) * smoothstep(0.12, 0.3, l) * (1.0 - smoothstep(Rf * 0.7, Rf * 1.8, l));
        }
        ao = clamp(1.0 - ao * 0.38, 0.0, 1.0); ao = ao * ao;
        ao = mix(1.0, ao, 1.0 - smoothstep(140.0, 250.0, dist));
        ao = mix(1.0, ao, smoothstep(0.12, 0.38, abs(dot(n, normalize(-p)))));   // v35 : surfaces vues très en biais (ailettes, façades rasantes) : plus de taches sombres « fumée »
        gl_FragColor = vec4(ao, ao, ao, 1.0); }`, { tDepth: { value: null }, uTan: { value: new THREE.Vector2(1, 1) }, uNear: { value: 0.3 }, uFar: { value: 1000 }, uRes: { value: new THREE.Vector2(1, 1) } });
    this.qScene = new THREE.Scene(); this.qMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bright); this.qMesh.frustumCulled = false; this.qScene.add(this.qMesh);
    this.scene = new THREE.Scene();
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); q.frustumCulled = false; this.scene.add(q);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.ready = true;
  },
  setEnabled(v) { this.on = !!(v && this.ready); },
  _pvp: new THREE.Matrix4(), _pcp: new THREE.Vector3(), _hasPrev: false, _sv: new THREE.Vector3(),
  /* v50 : réglage des effets réalistes selon l'appareil, la qualité et les préférences */
  fx() {
    const S = (typeof Settings !== 'undefined' && Settings.c) || {}, G = typeof Game !== 'undefined' ? Game : null;
    const k = G ? G.qKey : 'med', strong = !IS_TOUCH && (k === 'high' || k === 'ultra') && !(G && G.fluid);
    const real = S.look !== 'classic';
    return { real, mb: real && strong && S.mblur !== false, ssr: real && strong && S.ssr !== false, rays: real && S.rays !== false && k !== 'low', sharp: real ? (IS_TOUCH ? 0.35 : 0.6) : 0, ca: 0 };   // v61 : plus de franges colorées sur les bords (un vrai objectif n'en montre presque pas)
  },
  realFX(cam) {
    const u = this.mat.uniforms, F = this.fx();
    u.uReal.value = F.real ? 1 : 0; u.uSharp.value = F.sharp; u.uCA.value = F.ca;
    const need = F.mb || F.ssr || F.rays;
    if (!need || !cam.isPerspectiveCamera) { u.uMB.value = 0; u.uSSR.value = 0; u.uRays.value = 0; return; }
    const ty = Math.tan(cam.fov * Math.PI / 360);
    u.tDepth.value = this.depthTex; u.uTan.value.set(ty * cam.aspect, ty); u.uNear.value = cam.near; u.uFar.value = cam.far; u.uCamWorld.value.copy(cam.matrixWorld);
    // flou de mouvement : pas au premier rendu ni après un saut de caméra (téléportation, changement de vue)
    const jump = !this._hasPrev || cam.position.distanceTo(this._pcp) > 12;
    u.uPrevVP.value.copy(this._pvp); u.uMB.value = F.mb && !jump ? 0.5 : 0;
    u.uSSR.value = F.ssr ? 1 : 0; u.uWet.value = typeof Env !== 'undefined' ? Env.wet : 0;
    // soleil à l'écran ?
    u.uRays.value = 0;
    if (F.rays && typeof Game !== 'undefined' && Game.sky && Game.mode !== 'interior' && !(typeof Showroom !== 'undefined' && Showroom.on)) {
      const sd = Game.sky.material.uniforms.uSun.value, W = Game.weather || { cloud: 0, rain: 0 };
      if (sd.y > 0.0) {
        const v = this._sv.copy(cam.position).addScaledVector(sd, 5000).project(cam);
        if (v.z < 1 && Math.abs(v.x) < 1.6 && Math.abs(v.y) < 1.6) {
          u.uSunUV.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
          const low = 1 - smooth(0.05, 0.6, sd.y);
          u.uSunCol.value.setRGB(1, lerp(0.88, 0.62, low), lerp(0.7, 0.4, low));
          u.uRays.value = 0.55 * smooth(0.0, 0.12, sd.y) * (1 - W.cloud * 0.85) * (1 - W.rain);
        }
      }
    }
  },
  _ensure(r) {
    r.getDrawingBufferSize(this._sz);
    const w = Math.max(1, this._sz.x | 0), h = Math.max(1, this._sz.y | 0);
    if (this.rt && this.rt.width === w && this.rt.height === h) return;
    if (this.rt) this.rt.dispose();
    if (this.bA) { this.bA.dispose(); this.bB.dispose(); }
    if (this.aoA) { this.aoA.dispose(); this.aoB.dispose(); }
    if (this.depthTex) this.depthTex.dispose();
    const bw = Math.max(8, w >> 2), bh = Math.max(8, h >> 2), bo = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false };
    this.bA = new THREE.WebGLRenderTarget(bw, bh, bo); this.bB = new THREE.WebGLRenderTarget(bw, bh, bo);
    const aoSh = (typeof IS_TOUCH !== 'undefined' && IS_TOUCH) ? 2 : 1;   // v30 : quart de résolution sur tablette et téléphone (flouté ensuite : même rendu)
    this.aoA = new THREE.WebGLRenderTarget(Math.max(8, w >> aoSh), Math.max(8, h >> aoSh), bo); this.aoB = new THREE.WebGLRenderTarget(this.aoA.width, this.aoA.height, bo);
    // profondeur 24 bits + gabarit, lisible par l'occultation ambiante
    const dtx = this.depthTex = new THREE.DepthTexture(w, h); dtx.format = THREE.DepthStencilFormat; dtx.type = THREE.UnsignedInt248Type;
    const opt = { encoding: THREE.sRGBEncoding, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: true, depthTexture: dtx };   // v28 : profondeur 24 bits (sans gabarit, three r128 ne réserve que 16 bits : relief lointain qui scintille en bandes)
    this.rt = this.msaa && THREE.WebGLMultisampleRenderTarget ? new THREE.WebGLMultisampleRenderTarget(w, h, opt) : new THREE.WebGLRenderTarget(w, h, opt);
    if (this.rt.samples !== undefined && this.msaa) this.rt.samples = 4;
    this.mat.uniforms.uRes.value.set(w, h);
  },
  render(r, scene, cam) {
    if (!this.on) { r.render(scene, cam); return; }
    this._ensure(r);
    r.setRenderTarget(this.rt); r.render(scene, cam);
    if (this.aoOn && this.aoK > 0.001 && cam.isPerspectiveCamera) {
      const u = this.ao.uniforms, ty = Math.tan(cam.fov * Math.PI / 360);
      u.tDepth.value = this.depthTex; u.uTan.value.set(ty * cam.aspect, ty); u.uNear.value = cam.near; u.uFar.value = cam.far; u.uRes.value.set(this.aoA.width, this.aoA.height);
      this.qMesh.material = this.ao; r.setRenderTarget(this.aoA); r.render(this.qScene, this.cam);
      this.qMesh.material = this.blur;
      this.blur.uniforms.tSrc.value = this.aoA.texture; this.blur.uniforms.uDir.value.set(1 / this.aoA.width, 0); r.setRenderTarget(this.aoB); r.render(this.qScene, this.cam);
      this.blur.uniforms.tSrc.value = this.aoB.texture; this.blur.uniforms.uDir.value.set(0, 1 / this.aoA.height); r.setRenderTarget(this.aoA); r.render(this.qScene, this.cam);
      this.mat.uniforms.tAO.value = this.aoA.texture; this.mat.uniforms.uAO.value = this.aoK * (1 - 0.4 * (typeof Env !== 'undefined' ? Env.night : 0));
    } else this.mat.uniforms.uAO.value = 0;
    // halo : plus fort la nuit (phares, vitrines, lampadaires) ; léger de jour (reflets du soleil)
    const night = typeof Env !== 'undefined' ? Env.night : 0, bs = 0.22 + 0.75 * night;
    if (this.bloomOn !== false) {
      const w = this.bA.width, h = this.bA.height;
      this.qMesh.material = this.bright; this.bright.uniforms.tSrc.value = this.rt.texture; this.bright.uniforms.uPx.value.set(1 / this.rt.width, 1 / this.rt.height);
      r.setRenderTarget(this.bA); r.render(this.qScene, this.cam);
      this.qMesh.material = this.blur;
      for (let k = 0; k < 2; k++) {
        this.blur.uniforms.tSrc.value = this.bA.texture; this.blur.uniforms.uDir.value.set((1 + k) / w, 0); r.setRenderTarget(this.bB); r.render(this.qScene, this.cam);
        this.blur.uniforms.tSrc.value = this.bB.texture; this.blur.uniforms.uDir.value.set(0, (1 + k) / h); r.setRenderTarget(this.bA); r.render(this.qScene, this.cam);
      }
      this.mat.uniforms.tBloom.value = this.bA.texture; this.mat.uniforms.uBloom.value = bs;
    } else this.mat.uniforms.uBloom.value = 0;
    this.realFX(cam);
    r.setRenderTarget(null);
    this.mat.uniforms.tSrc.value = this.rt.texture;
    r.render(this.scene, this.cam);
    this._pvp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this._pcp.copy(cam.position); this._hasPrev = true;
  },
};
