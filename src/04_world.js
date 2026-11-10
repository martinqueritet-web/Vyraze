/* =====================================================================
   Module 04 : streaming du monde, secteurs, collisions statiques
   ===================================================================== */
const GeoLib = {};
function initGeoLib() {
  GeoLib.unitBox = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  GeoLib.plane = new THREE.PlaneGeometry(CHUNK, CHUNK).rotateX(-Math.PI / 2);
  // toit à deux pans (faîtage selon x)
  const v = [-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 1, 0, -0.5, 0, -0.5, 0.5, 1, 0, -0.5, 1, 0,
    0.5, 0, 0.5, -0.5, 0, 0.5, -0.5, 1, 0, 0.5, 0, 0.5, -0.5, 1, 0, 0.5, 1, 0,
    -0.5, 0, 0.5, -0.5, 0, -0.5, -0.5, 1, 0, 0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 1, 0];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  // assurer des normales extérieures
  const p = g.attributes.position, n = g.attributes.normal;
  for (let t = 0; t < p.count; t += 3) {
    const cx = (p.getX(t) + p.getX(t + 1) + p.getX(t + 2)) / 3, cy = (p.getY(t) + p.getY(t + 1) + p.getY(t + 2)) / 3 - 0.3, cz = (p.getZ(t) + p.getZ(t + 1) + p.getZ(t + 2)) / 3;
    if (cx * n.getX(t) + cy * n.getY(t) + cz * n.getZ(t) < 0) {
      for (let k = 0; k < 3; k++) n.setXYZ(t + k, -n.getX(t + k), -n.getY(t + k), -n.getZ(t + k));
      const x1 = p.getX(t + 1), y1 = p.getY(t + 1), z1 = p.getZ(t + 1);
      p.setXYZ(t + 1, p.getX(t + 2), p.getY(t + 2), p.getZ(t + 2)); p.setXYZ(t + 2, x1, y1, z1);
    }
  }
  GeoLib.gable = g;
  GeoLib.trunk = cyl(0.16, 0.24, 3.2, 6, 0, 1.6, 0);
  const ico = new THREE.IcosahedronGeometry(2.3, 1); ico.scale(1, 0.9, 1);
  const ip = ico.attributes.position; for (let i = 0; i < ip.count; i++) { const k = 1 + vnoise(ip.getX(i) * 1.7, ip.getZ(i) * 1.7 + ip.getY(i), 3) * 0.18; ip.setXYZ(i, ip.getX(i) * k, ip.getY(i) * k, ip.getZ(i) * k); }
  ico.translate(0, 4.4, 0); ico.computeVertexNormals();
  GeoLib.leaf = ico;
  GeoLib.leafLite = new THREE.IcosahedronGeometry(2.4, 0).translate(0, 4.4, 0);
  GeoLib.conifer = mergeGeos([cyl(0, 2.2, 4.2, 7, 0, 3.6, 0), cyl(0, 1.6, 3.4, 7, 0, 5.8, 0), cyl(0, 1.0, 2.4, 7, 0, 7.6, 0)]);
  GeoLib.coniferLite = cyl(0, 2.2, 8, 5, 0, 4.6, 0);
  GeoLib.lampPole = mergeGeos([cyl(0.07, 0.11, 8, 6, 0, 4, 0), bx(0.1, 0.1, 1.8, 0, 7.9, 0.85)]);
  GeoLib.lampHead = bx(0.36, 0.12, 0.6, 0, 7.82, 1.6);
  GeoLib.pool = new THREE.PlaneGeometry(19, 19).rotateX(-Math.PI / 2);
  GeoLib.tlPole = mergeGeos([cyl(0.08, 0.1, 4.4, 6, 0, 2.2, 0), bx(0.34, 1.0, 0.24, 0, 3.9, 0.05)]);
  GeoLib.bulb = cyl(0.1, 0.1, 0.05, 8, 0, 0, 0.18, Math.PI / 2);
  GeoLib.rock = new THREE.DodecahedronGeometry(1, 0);
  GeoLib.container = new THREE.BoxGeometry(2.45, 2.6, 6.1).translate(0, 1.3, 0);
  GeoLib.tank = cyl(4, 4, 10, 16, 0, 5, 0);
  GeoLib.ac = bx(2.2, 1.4, 1.6, 0, 0.7, 0);
  GeoLib.antenna = cyl(0.12, 0.25, 14, 5, 0, 7, 0);
  GeoLib.bench = mergeGeos([bx(1.8, 0.08, 0.5, 0, 0.45, 0), bx(1.8, 0.4, 0.06, 0, 0.75, -0.24), bx(0.08, 0.45, 0.5, 0.8, 0.22, 0), bx(0.08, 0.45, 0.5, -0.8, 0.22, 0)]);
  GeoLib.marker = new THREE.RingGeometry(0.7, 0.95, 32).rotateX(-Math.PI / 2);
  GeoLib.flag = new THREE.PlaneGeometry(2.4, 1.5, 16, 6).translate(1.2, -0.75, 0);
  // ---- mobilier urbain ----
  GeoLib.hydrant = mergeGeos([cyl(0.13, 0.15, 0.08, 8, 0, 0.04, 0), cyl(0.1, 0.1, 0.5, 8, 0, 0.32, 0), cyl(0.125, 0.125, 0.05, 8, 0, 0.56, 0), sph(0.1, 8, 4, 0, 0.6, 0, 1, 0.8, 1), cyl(0.04, 0.04, 0.32, 8, 0, 0.36, 0, 0, 0, Math.PI / 2), cyl(0.055, 0.055, 0.1, 8, 0, 0.36, 0.1, Math.PI / 2), cyl(0.02, 0.02, 0.05, 6, 0, 0.72, 0)]);
  GeoLib.bin = mergeGeos([cyl(0.27, 0.24, 0.85, 10, 0, 0.425, 0, 0, 0, 0, true), cyl(0.29, 0.29, 0.06, 10, 0, 0.88, 0), cyl(0.24, 0.24, 0.02, 10, 0, 0.02, 0), bx(0.03, 0.3, 0.03, 0, 0.4, -0.3), cyl(0.03, 0.03, 0.6, 6, 0, 0.3, -0.3)]);
  GeoLib.meter = mergeGeos([cyl(0.04, 0.05, 1.05, 8, 0, 0.52, 0), bx(0.22, 0.32, 0.14, 0, 1.2, 0), bx(0.16, 0.08, 0.02, 0, 1.25, 0.075)]);
  GeoLib.shelterFrame = mergeGeos([bx(0.08, 2.5, 0.08, -1.95, 1.25, -0.6), bx(0.08, 2.5, 0.08, 1.95, 1.25, -0.6), bx(0.08, 2.5, 0.08, -1.95, 1.25, 0.55), bx(0.08, 2.5, 0.08, 1.95, 1.25, 0.55),
    bx(4.1, 0.1, 1.6, 0, 2.55, 0), bx(3.0, 0.06, 0.38, 0, 0.48, -0.35), bx(3.0, 0.3, 0.05, 0, 0.75, -0.55)]);
  GeoLib.shelterGlass = mergeGeos([bx(3.85, 2.2, 0.02, 0, 1.25, -0.6), bx(0.02, 2.2, 1.1, -1.95, 1.25, -0.03)]);
  GeoLib.shelterAd = bx(0.06, 1.8, 1.05, 1.95, 1.2, -0.03);
  GeoLib.busSign = mergeGeos([bx(0.55, 0.55, 0.04, 0, 2.6, 0)]);
  GeoLib.signPole = cyl(0.035, 0.035, 2.85, 6, 0, 1.42, 0);
  GeoLib.nameSign = mergeGeos([bx(0.9, 0.2, 0.03, 0.45, 2.75, 0), bx(0.03, 0.2, 0.9, 0, 2.5, 0.45)]);
  GeoLib.stopSign = cyl(0.33, 0.33, 0.03, 8, 0, 2.2, 0.04, Math.PI / 2, 0, Math.PI / 8);
  GeoLib.manhole = cyl(0.36, 0.36, 0.012, 18);
  GeoLib.drain = bx(0.9, 0.012, 0.4, 0, 0, 0);
  const arrowShape = (left) => { const s2 = new THREE.Shape(); if (!left) { s2.moveTo(-0.12, -1.6); s2.lineTo(0.12, -1.6); s2.lineTo(0.12, 0.4); s2.lineTo(0.35, 0.4); s2.lineTo(0, 1.25); s2.lineTo(-0.35, 0.4); s2.lineTo(-0.12, 0.4); }
    else { s2.moveTo(-0.12, -1.6); s2.lineTo(0.12, -1.6); s2.lineTo(0.12, 0.35); s2.lineTo(-0.35, 0.35); s2.lineTo(-0.35, 0.6); s2.lineTo(-1.0, 0.23); s2.lineTo(-0.35, -0.14); s2.lineTo(-0.35, 0.11); s2.lineTo(-0.12, 0.11); }
    s2.closePath(); const g = new THREE.ShapeGeometry(s2); g.rotateX(-Math.PI / 2); g.scale(1, 1, -1); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g; };
  GeoLib.arrowS = arrowShape(false); GeoLib.arrowL = arrowShape(true);
  GeoLib.mastArm = cyl(0.07, 0.07, 1, 8, 0, 6.3, 0.5, Math.PI / 2);
  GeoLib.mastPole = cyl(0.13, 0.16, 6.5, 10, 0, 3.25, 0);
  GeoLib.signalHead = mergeGeos([bx(0.36, 1.0, 0.26, 0, 0, 0.0), bx(0.6, 1.2, 0.04, 0, 0, -0.14)]);
  GeoLib.awning = (() => { const g = mergeGeos([bx(1, 0.05, 1.25, 0, 0, 0, -0.32), bx(1, 0.28, 0.03, 0, -0.32, 0.6)]); return g; })();
  GeoLib.mailbox = mergeGeos([cyl(0.035, 0.035, 1.0, 6, 0, 0.5, 0), bx(0.22, 0.24, 0.42, 0, 1.12, 0), cyl(0.11, 0.11, 0.42, 10, 0, 1.24, 0, Math.PI / 2, 0, 0, false)]);
  GeoLib.bbFrame = mergeGeos([bx(0.18, 3.2, 0.18, -2.4, 1.6, -0.25), bx(0.18, 3.2, 0.18, 2.4, 1.6, -0.25), bx(6.2, 0.12, 0.12, 0, 3.2, -0.25), bx(6.4, 3.0, 0.15, 0, 4.1, -0.05), bx(6.4, 0.1, 0.6, 0, 2.55, 0.1)]);
  const planeUV = (w2, h2, row, rows) => { const g = new THREE.PlaneGeometry(w2, h2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, (rows - 1 - row + uv.getY(i)) / rows); return g; };
  GeoLib.shopSign = []; for (let k = 0; k < 8; k++) GeoLib.shopSign.push(planeUV(1, 0.7, k, 8));
  GeoLib.billboard = []; for (let k = 0; k < 4; k++) GeoLib.billboard.push(planeUV(6.1, 2.75, k, 4));
  M.hydrant = std({ color: 0xc8231c, roughness: 0.45, metalness: 0.3 });
  M.bin = std({ color: 0x2f4f3a, roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide });
  M.shelterGlass = std({ color: 0xbcd3e0, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false });
  M.shelterAd = std({ map: Tex.ads, emissiveMap: Tex.ads, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.3 });
  M.busSign = std({ map: Tex.busSign, roughness: 0.4 });
  M.nameSign = std({ color: 0x1f6b3a, roughness: 0.4 });
  M.stopSign = std({ map: Tex.stop, roughness: 0.4 });
  M.manhole = std({ map: Tex.manhole, roughness: 0.55, metalness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  M.awning = std({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  M.mailbox = std({ color: 0x3a4a5a, roughness: 0.5, metalness: 0.4 });
  M.shopSign = std({ map: Tex.shopSigns, emissiveMap: Tex.shopSigns, emissive: 0xffffff, emissiveIntensity: 0.15, roughness: 0.5 });
  M.billboard = std({ map: Tex.billboards, emissiveMap: Tex.billboards, emissive: 0xffffff, emissiveIntensity: 0.15, roughness: 0.6 });
  GeoLib.policeSign = mergeGeos([bx(7.5, 1.3, 0.28, 0, 0, 0.14)]);
  M.flag = std({ map: Tex.flag, side: THREE.DoubleSide, roughness: 0.8 });
  M.flag.onBeforeCompile = (sh) => { sh.uniforms.uTime = U.time; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fw = position.x / 2.4; transformed.z += sin(position.x * 2.6 - uTime * 6.0) * 0.18 * fw + sin(position.y * 3.0 - uTime * 4.0) * 0.05 * fw;'); };
  M.policeSign = std({ map: Tex.policeSign, emissiveMap: Tex.policeSign, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.4 });
  M.blueLamp = std({ color: 0x2050ff, emissive: 0x2a5cff, emissiveIntensity: 1.2, roughness: 0.2 });
  GeoLib.diamond = new THREE.OctahedronGeometry(0.28, 0);
  CityLib.init(); Arch.initGeo(); Rural.init(); Coast.initGeo();
}

const SRGB = (r, g, b, out, i) => { out[i] = r * r; out[i + 1] = g * g; out[i + 2] = b * b; };
function terrainColor(x, z, h, slope, out, i) {
  const n = vnoise(x / 90, z / 90, 71) * 0.5 + vnoise(x / 23, z / 23, 72) * 0.25;
  if (h > WATER + 1.5 && Hub.excl(x, z)) {   // v39 : zone sud — pelouses tondues de l'aéroport, terre-plein gravillonné du port et de l'industrie
    const zn = Hub.zone(x, z), st = (zn === 'airport' || zn === 'landside') ? (Math.floor(x / 9) % 2 ? 0.012 : -0.012) : 0;
    let r, g, b;
    if (zn === 'airport' || zn === 'landside') { r = 0.33 + n * 0.05 + st; g = 0.47 + n * 0.06 + st; b = 0.2 + n * 0.02; }
    else { r = 0.47 + n * 0.06; g = 0.46 + n * 0.06; b = 0.42 + n * 0.05; const gr = smooth(0.15, 0.4, vnoise(x / 60, z / 60, 75)); r = lerp(r, 0.36, gr * 0.6); g = lerp(g, 0.44, gr * 0.6); b = lerp(b, 0.24, gr * 0.6); }
    const L = Hub.landSD(x, z); if (L > -16) { const k = smooth(-16, -8, L); r = lerp(r, 0.42, k); g = lerp(g, 0.41, k); b = lerp(b, 0.38, k); }   // enrochement
    SRGB(r, g, b, out, i); return;
  }
  let r = 0.30 + n * 0.05, g = 0.43 + n * 0.07, b = 0.18 + n * 0.03;
  const F = fbm(x / 600, z / 600, 3, 51);
  if (F > 0.05) { const k = smooth(0.05, 0.3, F); r = lerp(r, 0.19, k); g = lerp(g, 0.29, k); b = lerp(b, 0.12, k); }
  else {
    const fv = vnoise(x / 170, z / 170, 77);
    if (fv > 0.25 && h < 70 && slope < 0.18 && Massif.mask(x, z) <= 0.5) {
      const ph = hash2(Math.floor(x / 140), Math.floor(z / 140), 78);
      const a = ph * 3.14;
      const st = Math.sin((x * Math.cos(a) + z * Math.sin(a)) / 2.2) * 0.04;
      if (ph < 0.35) { r = 0.74 + st; g = 0.62 + st; b = 0.33; }
      else if (ph < 0.65) { r = 0.38 + st; g = 0.56 + st; b = 0.2; }
      else { r = 0.46 + st; g = 0.36 + st; b = 0.25; }
      const e = smooth(0.25, 0.3, fv); r = lerp(0.3, r, e); g = lerp(0.43, g, e); b = lerp(0.18, b, e);
    }
  }
  // alpages au-dessus de la forêt, roche sur les pentes fortes et en altitude, neige sur les sommets
  const alp = smooth(420, 650, h); r = lerp(r, 0.4 + n * 0.05, alp * 0.6); g = lerp(g, 0.46 + n * 0.05, alp * 0.6); b = lerp(b, 0.26, alp * 0.6);
  const rock = Math.max(smooth(0.45, 0.8, slope), smooth(820, 1050, h));
  const rv = vnoise(x / 40, z / 40, 73) * 0.06;
  r = lerp(r, 0.4 + n * 0.05 + rv, rock); g = lerp(g, 0.38 + n * 0.05 + rv, rock); b = lerp(b, 0.34 + n * 0.04 + rv, rock);
  const snow = smooth(1080, 1220, h + vnoise(x / 120, z / 120, 74) * 60) * (1 - smooth(0.65, 1.0, slope));
  r = lerp(r, 0.93, snow); g = lerp(g, 0.94, snow); b = lerp(b, 0.96, snow);
  const sc = z - World.coastZ(x);
  const sand = Math.max(1 - smooth(WATER + 0.8, WATER + 2.2, h), sc < 60 ? smooth(-92, -80, sc) : 0);
  r = lerp(r, 0.68, sand); g = lerp(g, 0.62, sand); b = lerp(b, 0.47, sand);
  if (h < WATER - 0.5) { r = 0.32; g = 0.33; b = 0.27; }
  SRGB(r, g, b, out, i);
}

/* ------------------------- collisions statiques ------------------------- */
const Collide = {
  query(x, z, r, out) {
    out.length = 0;
    const m = r + 14, c0 = Math.floor((x - m) / CHUNK), c1 = Math.floor((x + m) / CHUNK), d0 = Math.floor((z - m) / CHUNK), d1 = Math.floor((z + m) / CHUNK);
    for (let cx = c0; cx <= c1; cx++) for (let cz = d0; cz <= d1; cz++) {
      const ch = Streamer.chunks.get(cx + ',' + cz);
      if (!ch || ch.lod !== 0) continue;
      for (const c of ch.colliders) {
        if (c.dead) continue;
        if (c.maxX < x - r || c.minX > x + r || c.maxZ < z - r || c.minZ > z + r) continue;
        out.push(c);
      }
    }
    // obstacles posés hors des secteurs (éoliennes)
    if (this.extra) for (const c of this.extra) { if (c.maxX < x - r || c.minX > x + r || c.maxZ < z - r || c.minZ > z + r) continue; out.push(c); }
    return out;
  },
  /* segment 2D vs bâtiments (ligne de vue) */
  blocked(ax, az, bx2, bz2, minH = 3) {
    const tmp = this._tmp || (this._tmp = []);
    const mx = (ax + bx2) / 2, mz = (az + bz2) / 2, r = Math.hypot(bx2 - ax, bz2 - az) / 2 + 2;
    this.query(mx, mz, r, tmp);
    const dx = bx2 - ax, dz = bz2 - az;
    for (const c of tmp) {
      if (c.type !== 'bld' || c.y1 < minH) continue;
      let t0 = 0, t1 = 1;
      if (Math.abs(dx) < 1e-6) { if (ax < c.minX || ax > c.maxX) continue; }
      else { let ta = (c.minX - ax) / dx, tb = (c.maxX - ax) / dx; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); }
      if (Math.abs(dz) < 1e-6) { if (az < c.minZ || az > c.maxZ) continue; }
      else { let ta = (c.minZ - az) / dz, tb = (c.maxZ - az) / dz; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); }
      if (t0 <= t1) return true;
    }
    return false;
  },
  /* rayon 3D (caméra) : renvoie t ∈ [0,1] du premier impact */
  ray(o, d, len) {
    const tmp = this._tmp2 || (this._tmp2 = []);
    const ex = o.x + d.x * len, ez = o.z + d.z * len;
    this.query((o.x + ex) / 2, (o.z + ez) / 2, len / 2 + 2, tmp);
    let best = 1;
    for (const c of tmp) {
      if (c.type !== 'bld' && c.type !== 'wall') continue;
      let t0 = 0, t1 = len;
      const ax = [[o.x, d.x, c.minX - 0.3, c.maxX + 0.3], [o.y, d.y, c.y0, c.y1 + 0.3], [o.z, d.z, c.minZ - 0.3, c.maxZ + 0.3]];
      let ok = true;
      for (const [p, v, mn, mx] of ax) {
        if (Math.abs(v) < 1e-6) { if (p < mn || p > mx) { ok = false; break; } }
        else { let ta = (mn - p) / v, tb = (mx - p) / v; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) { ok = false; break; } }
      }
      if (ok) best = Math.min(best, t0 / len);
    }
    return best;
  },
};

/* ------------------------- regroupement des objets instanciés des secteurs (v21) -------------------------
   Chaque secteur a son propre maillage instancié par type d'objet (lampadaires, bornes, poubelles, panneaux…) :
   avec 9 à 25 secteurs chargés, cela faisait jusqu'à 300 appels de dessin, le premier coût du rendu sur tablette.
   Ici, tous les secteurs partagent un maillage par type : les maillages des secteurs restent des réservoirs de données
   (calque 1, jamais dessinés) et leurs instances visibles sont recopiées dans le maillage commun quand l'ensemble change
   (secteur chargé, déchargé, hors du champ, mobilier éloigné, lampadaire renversé). */
const InstMerge = {
  pools: new Map(), on: true, _fr: new THREE.Frustum(), _m: new THREE.Matrix4(), _s: new THREE.Sphere(), scene: null,
  ok(o) {
    if (!o.isInstancedMesh || o.userData.spin || o.userData.noMerge || !o.geometry.userData.srcId || Array.isArray(o.material)) return false;
    return true;   // v30 : les attributs par instance (façades : aShop, aVar) sont recopiés aussi → bâtiments regroupés
  },
  add(ch) {
    if (!this.on || !this.scene) return;
    for (const o of ch.group.children) {
      if (!this.ok(o)) continue;
      const ia = []; for (const k in o.geometry.attributes) if (o.geometry.attributes[k].isInstancedBufferAttribute) ia.push(k);
      const key = o.geometry.userData.srcId + '|' + o.material.uuid + '|' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + '|' + (o.instanceColor ? 'c' : '') + ia.join(',');
      let P = this.pools.get(key);
      if (!P) { P = { key, members: [], mesh: null, cap: 0, sig: -1, geo: o.geometry, mat: o.material, cs: o.castShadow, rs: o.receiveShadow, ia, col: !!o.instanceColor }; this.pools.set(key, P); }
      P.members.push(o); o.userData.pool = P; o.layers.set(1); P.sig = -1;
    }
  },
  remove(o) { const P = o.userData.pool; if (!P) return; const i = P.members.indexOf(o); if (i >= 0) P.members.splice(i, 1); o.userData.pool = null; P.sig = -1; },
  /* chaque image : seuls les secteurs visibles et dans le champ entrent dans le maillage commun ; recopie si l'ensemble a changé */
  update(camera) {
    if (!this.on || !this.pools.size) return;
    camera.updateMatrixWorld(); this._fr.setFromProjectionMatrix(this._m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const [key, P] of this.pools) {
      if (!P.members.length) { if (P.mesh) { this.scene.remove(P.mesh); P.mesh.geometry.dispose(); P.mesh.dispose && P.mesh.dispose(); P.mesh = null; } this.pools.delete(key); continue; }
      let sig = 0, n = 0;
      for (let i = 0; i < P.members.length; i++) {
        const o = P.members[i]; let v = o.visible && o.count > 0; if (v) { let p = o.parent; while (p) { if (!p.visible) { v = false; break; } p = p.parent; } }
        if (v && o.geometry.boundingSphere) { this._s.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); v = this._fr.intersectsSphere(this._s); }
        o.userData.inPool = v; if (v) { n += o.count; sig += (i + 1) * 7919 + o.instanceMatrix.version * 31 + o.count * 3 + (o.instanceColor ? o.instanceColor.version || 0 : 0) * 17; }
      }
      sig += n * 131 + P.members.length;
      if (sig === P.sig) continue; P.sig = sig;
      if (!P.mesh || n > P.cap) {
        if (P.mesh) { this.scene.remove(P.mesh); P.mesh.geometry.dispose(); P.mesh.dispose && P.mesh.dispose(); }
        P.cap = Math.max(16, Math.ceil(n * 1.4));
        const g = P.geo.clone(); g.userData.srcId = P.geo.userData.srcId; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
        for (const k of P.ia) { const a = P.geo.attributes[k]; g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(P.cap * a.itemSize), a.itemSize)); }
        P.mesh = new THREE.InstancedMesh(g, P.mat, P.cap); if (P.col) P.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(P.cap * 3), 3);
        P.mesh.frustumCulled = false; P.mesh.castShadow = P.cs; P.mesh.receiveShadow = P.rs; P.mesh.matrixAutoUpdate = false; P.mesh.userData.merged = true;
        this.scene.add(P.mesh);
      }
      const M = P.mesh.instanceMatrix.array, C = P.col ? P.mesh.instanceColor.array : null, GA = P.mesh.geometry.attributes; let off = 0;
      for (const o of P.members) if (o.userData.inPool) {
        M.set(o.instanceMatrix.array.subarray(0, o.count * 16), off * 16);
        if (C && o.instanceColor) C.set(o.instanceColor.array.subarray(0, o.count * 3), off * 3);
        for (const k of P.ia) { const a = o.geometry.attributes[k]; if (a) GA[k].array.set(a.array.subarray(0, o.count * a.itemSize), off * a.itemSize); }
        off += o.count;
      }
      P.mesh.count = off; P.mesh.visible = off > 0; P.mesh.instanceMatrix.needsUpdate = true; if (C) P.mesh.instanceColor.needsUpdate = true;
      for (const k of P.ia) GA[k].needsUpdate = true;
    }
  },
};

/* ------------------------- streaming ------------------------- */
const Streamer = {
  scene: null, chunks: new Map(), regions: new Map(), queue: [], regionQueue: [],
  near: 2, lite: 4, regionR: 2, px: 0, pz: 0,
  init(scene) { this.scene = scene; InstMerge.scene = scene; },
  setQuality(q) { this.near = q.near; this.lite = q.lite; this.regionR = q.regionR; this.propR = q.propR || 200; this.detailR = q.detailR || 260; },
  update(px, pz, budgetMs, force = false) {
    this.px = px; this.pz = pz;
    const pcx = Math.floor(px / CHUNK), pcz = Math.floor(pz / CHUNK);
    const want = new Map();
    for (let dx = -this.lite; dx <= this.lite; dx++) for (let dz = -this.lite; dz <= this.lite; dz++) {
      const d = Math.max(Math.abs(dx), Math.abs(dz));
      want.set((pcx + dx) + ',' + (pcz + dz), { cx: pcx + dx, cz: pcz + dz, lod: d <= this.near ? 0 : 1, d });
    }
    for (const [k, ch] of this.chunks) {
      const w = want.get(k);
      const dd = Math.max(Math.abs(ch.cx - pcx), Math.abs(ch.cz - pcz));
      if (!w) { if (dd > this.lite + 1) this.unload(ch); }
      ch.group.visible = dd <= this.lite;   // v21 : gardé en mémoire (marge anti-va-et-vient) mais plus dessiné hors de l'anneau voulu
    }
    this.queue.length = 0;
    for (const [k, w] of want) {
      const ch = this.chunks.get(k);
      if (!ch || ch.lod !== w.lod) this.queue.push(w);
    }
    this.queue.sort((a, b) => (a.lod - b.lod) || (a.d - b.d));
    const t0 = performance.now();
    if (force) {
      if (this.job) { while (!this.job.it.next().done) { } this.finish(this.job.ch); this.job = null; }
      while (this.queue.length) { const w = this.queue.shift(); if (w.lod === 1 && w.d > this.near + 1) break; this.build(w.cx, w.cz, w.lod); }
    } else {
      // le travail en cours n'est abandonné que s'il ne sert plus (hors de la zone voulue)
      if (this.job) { const w = want.get(this.job.key); if (!w || w.lod !== this.job.lod) this.job = null; }
      while (performance.now() - t0 < budgetMs) {
        if (!this.job) {
          let w = null; while (this.queue.length && !w) { const c = this.queue.shift(); const ex = this.chunks.get(c.cx + ',' + c.cz); if (!ex || ex.lod !== c.lod) w = c; }
          if (!w) break;
          this.job = this.startJob(w.cx, w.cz, w.lod);
        }
        let done = false; const ts = performance.now();
        while (performance.now() - t0 < budgetMs) {
          const t1 = performance.now(), r = this.job.it.next(), dtS = performance.now() - t1;
          const lab = (this.job.lab || 'start') + (this.job.ch.lod ? 'L' : '');
          if (!this.stats.step[lab] || this.stats.step[lab] < dtS) this.stats.step[lab] = dtS;
          this.job.lab = r.value;
          if (r.done) { done = true; break; }
        }
        this.stats.sliceMax = Math.max(this.stats.sliceMax, performance.now() - ts);
        if (done) { this.finish(this.job.ch); this.job = null; } else break;
      }
    }
    // régions (silhouette des bâtiments)
    const rx = Math.floor(px / REGION), rz = Math.floor(pz / REGION);
    for (const [k, r] of this.regions) { const dd = Math.max(Math.abs(r.rx - rx), Math.abs(r.rz - rz)); if (dd > this.regionR + 1) { this.disposeGroup(r.group); this.regions.delete(k); } else r.group.visible = dd <= this.regionR; }
    let built = 0;
    // la région du joueur et ses voisines sont construites tout de suite (après un saut, jamais de ville sans bâtiments) ; les autres une par image
    for (let d = 0; d <= this.regionR; d++) for (let dx = -d; dx <= d; dx++) for (let dz = -d; dz <= d; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== d || (d > 1 && built >= (force ? 99 : 1))) continue;
      const k = (rx + dx) + ',' + (rz + dz);
      if (!this.regions.has(k)) { this.buildRegion(rx + dx, rz + dz); built++; }
    }
  },
  propR: 200, detailR: 260,
  pending() { return this.queue.filter(w => w.lod === 0).length + (this.job && this.job.lod === 0 ? 1 : 0); },
  stats: { built: 0, sliceMax: 0, step: {} },
  disposeGroup(g) {
    g.traverse(o => { if (o.isMesh && (o._ownGeo || o.userData.ownGeo)) o.geometry.dispose(); if (o.userData.pool) InstMerge.remove(o); });
    this.scene.remove(g);
  },
  unload(ch) { this.disposeGroup(ch.group); this.chunks.delete(ch.cx + ',' + ch.cz); },
  build(cx, cz, lod) {
    const old = this.chunks.get(cx + ',' + cz);
    const ch = { cx, cz, lod, group: new THREE.Group(), colliders: [], doors: [], pois: [], lampRefs: [], parkedRefs: [] };
    const x0 = cx * CHUNK, z0 = cz * CHUNK;
    const inside = World.urb(x0 + CHUNK / 2, z0 + CHUNK / 2) < S_EDGE;
    const it = inside ? ChunkBuilder.city(ch, x0, z0, lod) : ChunkBuilder.nature(ch, x0, z0, lod);
    while (!it.next().done) { }
    return this.finish(ch);
  },
  /* construction découpée : le secteur se construit sur plusieurs images, il n'est ajouté à la scène qu'une fois complet */
  startJob(cx, cz, lod) {
    const ch = { cx, cz, lod, group: new THREE.Group(), colliders: [], doors: [], pois: [], lampRefs: [], parkedRefs: [] };
    const x0 = cx * CHUNK, z0 = cz * CHUNK;
    const inside = World.urb(x0 + CHUNK / 2, z0 + CHUNK / 2) < S_EDGE;
    return { ch, it: inside ? ChunkBuilder.city(ch, x0, z0, lod) : ChunkBuilder.nature(ch, x0, z0, lod), key: cx + ',' + cz, lod };
  },
  finish(ch) {
    const old = this.chunks.get(ch.cx + ',' + ch.cz);
    if (old) this.disposeGroup(old.group);
    // v21 : objets fixes → matrices calculées une fois (le moteur ne les recalcule plus à chaque image) ;
    // petit mobilier instancié (bornes, poubelles, panneaux…) repéré pour n'être dessiné qu'à courte distance
    ch.propCull = [];
    for (const o of ch.group.children) {
      if (!(o.isMesh || o.isPoints) || o.children.length || o.userData.spin) continue;
      o.updateMatrix(); o.matrixAutoUpdate = false;
      if (o.isInstancedMesh && o.geometry.boundingBox) { const b = o.geometry.boundingBox; if (Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) < 3.2) ch.propCull.push(o), o.userData.propC = true; }
      else if (!o.isInstancedMesh && (o.material === M.markWhite || o.material === M.markYellow || o.material === M.markDash || o.material === M.zebra || o.material === M.marker)) ch.propCull.push(o), o.userData.propC = true;   // v30 : marquages au sol seulement de près
    }
    this.chunks.set(ch.cx + ',' + ch.cz, ch);
    this.scene.add(ch.group); InstMerge.add(ch);
    if (typeof CarPool !== 'undefined') CarPool.dirty = true;
    this.stats.built++;
    return ch;
  },
  buildRegion(rx, rz) {
    const g = new THREE.Group();
    const lists = [[], [], [], [], []];
    for (let i = rx * 8; i < rx * 8 + 8; i++) for (let j = rz * 8; j < rz * 8 + 8; j++) {
      const p = World.blockPlan(i, j); if (!p) continue;
      for (const b of p.blds) if (!b.parkade) lists[b.style].push(b);
    }
    const cx = rx * REGION + REGION / 2, cz = rz * REGION + REGION / 2;
    for (let s = 0; s < 5; s++) {
      const L = lists[s]; if (!L.length) continue;
      // tours à gradins : plusieurs boîtes empilées par bâtiment
      const inst = [];
      for (const b of L) {
        const T = Arch.tiers(b);
        const shop = b.blind ? 3 : (b.biz >= 0 && b.biz !== undefined && !b.bigSign && b.style !== 0) || (b.shop >= 0 && b.shop !== undefined) ? 1 : (b.h > 30 || s === 0 || b.bigSign || (b.acc && (b.acc.kind === 'lobby' || b.acc.kind === 'office'))) ? 2 : (s === 1 ? 2 : 0);
        if (!T) { inst.push([b, b.x, -0.5, b.z, b.w, b.h + 0.65, b.d, shop]); continue; }
        T.forEach((t, k) => inst.push([b, b.x, t.y0 - 0.5, b.z, b.w - 2 * (t.ix !== undefined ? t.ix : t.ins), t.h + 0.65, b.d - 2 * (t.iz !== undefined ? t.iz : t.ins), t.y0 > 0 ? 0 : shop]));
      }
      const mm = makeInstanced(GeoLib.unitBox, M.bld[s], inst.length, cx, 120, cz, 900);
      const fl = new Float32Array(inst.length), va = new Float32Array(inst.length * 2);
      inst.forEach((e, k) => { const b = e[0], F = Arch.facade(b); setInst(mm, k, e[1], e[2], e[3], e[4], e[5], e[6]); mm.setColorAt(k, _col.setHex(b.col)); fl[k] = e[7]; va[k * 2] = F.pack + (b.kit ? 128 : 0); va[k * 2 + 1] = F.seed; });   // v43 : 128 = immeuble à façade réelle (module 04r : posée devant quand la caméra est proche)
      // rez-de-chaussée : 0 fenêtres simples, 1 boutique, 2 hall d'entrée ; variante de façade et graine
      mm.geometry.setAttribute('aShop', new THREE.InstancedBufferAttribute(fl, 1));
      mm.geometry.setAttribute('aVar', new THREE.InstancedBufferAttribute(va, 2));
      const m2 = mm;
      m2.instanceMatrix.needsUpdate = true; if (m2.instanceColor) m2.instanceColor.needsUpdate = true; fitInstanced(m2);
      m2.castShadow = true; m2.receiveShadow = true;
      g.add(m2);
    }
    { // v34 : feux d'obstacle rouges au sommet des tours (visibles de loin, clignotent la nuit)
      const L = []; for (let i = rx * 8; i < rx * 8 + 8; i++) for (let j = rz * 8; j < rz * 8 + 8; j++) { const p = World.blockPlan(i, j); if (p) for (const b of p.blds) if (b.h >= 60) Arch.avLights(b, L); }
      if (L.length) { const m = makeInstanced(GeoLib.avBulb, M.avLight, L.length, cx, 150, cz, 900); L.forEach((e, k) => setInst(m, k, e[0], e[1], e[2], e[3], e[4], e[5])); m.instanceMatrix.needsUpdate = true; fitInstanced(m); m.userData.noMerge = true; g.add(m); }
    }
    g.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; });   // silhouettes fixes
    this.regions.set(rx + ',' + rz, { rx, rz, group: g });
    this.scene.add(g); g.updateMatrixWorld(true); InstMerge.add({ group: g });   // v30 : bâtiments de toutes les régions en 5 appels de dessin
  },
  forDoors(px, pz, r, cb) {
    const c0 = Math.floor((px - r) / CHUNK), c1 = Math.floor((px + r) / CHUNK), d0 = Math.floor((pz - r) / CHUNK), d1 = Math.floor((pz + r) / CHUNK);
    for (let cx = c0; cx <= c1; cx++) for (let cz = d0; cz <= d1; cz++) {
      const ch = this.chunks.get(cx + ',' + cz); if (!ch || ch.lod) continue;
      for (const d of ch.doors) if (Math.abs(d.x - px) < r && Math.abs(d.z - pz) < r) cb(d);
    }
  },
};

/* modèle de voiture de police fusionné par matériau (pour les parkings de commissariat, instancié) */
let _policeLotGeo = null;
function policeLotGeo() {
  if (_policeLotGeo) return _policeLotGeo;
  const pc = makePoliceCar(false, 0); pc.group.updateMatrixWorld(true);
  const byMat = new Map(); let unit = null; const units = new Set(PMat.units);
  pc.group.traverse(o => { if (!o.isMesh || !o.visible) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (units.has(o.material)) { unit = unit ? mergeGeos([unit, g]) : g; return; }
    let e = byMat.get(o.material); if (!e) byMat.set(o.material, e = { list: [], shadow: o.castShadow }); e.list.push(g); });
  const parts = [];
  for (const [mat, e] of byMat) { const allUV = e.list.every(g => g.attributes.uv); if (!allUV) e.list.forEach(g => g.deleteAttribute('uv')); parts.push({ geo: mergeGeos(e.list), mat, shadow: e.shadow }); }
  return (_policeLotGeo = { parts, unit });
}

/* ------------------------- construction des secteurs ------------------------- */
const ChunkBuilder = {
  _inst(ch, geo, mat, list, opts = {}) {
    if (!list.length) return null;
    if (ch.gp) for (const t of list) if (t[1] < 3 && Scenic.edgeDist(t[0], t[2]) < 1.2) t[1] = -300;   // v40 : mobilier posé sur l'allée d'un grand parc : retiré (indices conservés)
    const x0 = ch.cx * CHUNK + CHUNK / 2, z0 = ch.cz * CHUNK + CHUNK / 2;
    const m = makeInstanced(geo, mat, list.length, x0, opts.cy || 10, z0, opts.r || 200);
    // couleur par instance toujours présente : un programme de shader partagé avec un maillage coloré l'exige (sinon erreur de rendu)
    list.forEach((t, k) => { setInst(m, k, t[0], t[1], t[2], t[3], t[4], t[5], t[6] || 0); m.setColorAt(k, _col.setHex(t[7] !== undefined && t[7] !== null ? t[7] : 0xffffff)); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; fitInstanced(m);
    m.castShadow = !!opts.shadow; m.receiveShadow = opts.receive !== false;
    ch.group.add(m);
    return m;
  },
  _mesh(ch, geo, mat, shadow = false, receive = true) {
    if (!geo) return null;
    const m = new THREE.Mesh(geo, mat); m.userData.ownGeo = true; m.castShadow = shadow; m.receiveShadow = receive; ch.group.add(m); return m;
  },
  col(ch, minX, minZ, maxX, maxZ, y0, y1, type, extra) {
    const c = { minX, minZ, maxX, maxZ, y0, y1, type };
    if (extra) Object.assign(c, extra);
    if (ch.gp && type !== 'bld' && type !== 'wall' && Scenic.edgeDist((minX + maxX) / 2, (minZ + maxZ) / 2) < 0.8) return c;   // v40 : rien de solide sur l'allée
    ch.colliders.push(c); return c;
  },

  /* ================= VILLE ================= */
  *city(ch, x0, z0, lod) {
    const base = new THREE.Mesh(GeoLib.plane, M.asphalt);
    base.position.set(x0 + CHUNK / 2, 0, z0 + CHUNK / 2); base.receiveShadow = true;
    ch.group.add(base);
    const side = [], lawn = [], lotA = [], lotLines = [];
    const plans = [];
    for (let i = ch.cx * 2; i < ch.cx * 2 + 2; i++) for (let j = ch.cz * 2; j < ch.cz * 2 + 2; j++) {
      yield 'plan';
      const p = World.blockPlan(i, j); if (!p) continue; plans.push(p);
      const [a, b, c, d] = p.slab;
      if (p.gp) {   // v40 : grand parc : pelouse au ras de la chaussée, trottoir seulement le long des rues conservées
        ch.gp = true; const [e, f, g2, h] = p.inner;
        lawn.push(bx(c - a, 0.012, d - b, (a + c) / 2, GP_LAWN / 2, (b + d) / 2));
        if (e > a + 0.1) side.push(bx(e - a, CURB, d - b, (a + e) / 2, CURB / 2, (b + d) / 2));
        if (g2 < c - 0.1) side.push(bx(c - g2, CURB, d - b, (g2 + c) / 2, CURB / 2, (b + d) / 2));
        if (f > b + 0.1) side.push(bx(c - a, CURB, f - b, (a + c) / 2, CURB / 2, (b + f) / 2));
        if (h < d - 0.1) side.push(bx(c - a, CURB, d - h, (a + c) / 2, CURB / 2, (h + d) / 2));
        continue;
      }
      side.push(bx(c - a, CURB, d - b, (a + c) / 2, CURB / 2, (b + d) / 2));
      const T = p.type;
      for (const ex of p.extras) if (ex.t === 'court' && !ex.paved) { const [e, f, g2, h] = ex.r; lawn.push(bx(g2 - e, 0.02, h - f, (e + g2) / 2, CURB + 0.01, (f + h) / 2)); }
      if (T === 'houses' || T === 'villas' || T === 'park') {
        const [e, f, g2, h] = p.inner;
        lawn.push(bx(g2 - e + (T === 'park' ? 0 : 0), 0.02, h - f, (e + g2) / 2, CURB + 0.01, (f + h) / 2));
      }
      for (const ex of p.extras) if (ex.t === 'lot' || ex.t === 'policeLot' || ex.t === 'pave') {
        const [e, f, g2, h] = ex.r; lotA.push(bx(g2 - e, 0.02, h - f, (e + g2) / 2, CURB + 0.012, (f + h) / 2));
      }
      if (T === 'gas') { const [e, f, g2, h] = p.inner; lotA.push(bx(g2 - e, 0.02, h - f, (e + g2) / 2, CURB + 0.012, (f + h) / 2)); }
    }
    if (side.length) this._mesh(ch, worldUV(mergeGeos(side), 4), M.sidewalk);
    if (lawn.length) this._mesh(ch, worldUV(mergeGeos(lawn), 6), M.lawn);
    if (lotA.length) { if (!M.asphaltW) M.asphaltW = roadShader(std({ map: Tex.asphalt, roughness: 0.92 }), 'road'); this._mesh(ch, worldUV(mergeGeos(lotA), 9), M.asphaltW); }
    if (lod) return;
    yield 'y1';

    const R = rng(Math.floor(hash2(ch.cx, ch.cz, 314) * 4294967295));
    const qW = new QuadBuilder(), qY = new QuadBuilder(), qD = new QuadBuilder(), qZ = new QuadBuilder();
    const lamps = [], trees = [], tlPoles = [], bulbs = [[[], [], []], [[], [], []]], parked = [];
    const ZMIX = { downtown: 'centre', city: 'ville', industrial: 'indus', suburb: 'banlieue', rich: 'villas', nature: 'campagne' };
    const dist0 = ZMIX[World.zoneOf(x0 + CHUNK / 2, z0 + CHUNK / 2)] || 'ville';
    const carT = () => pickCarType(R, dist0);
    const pools = [];
    const F = { hydrant: [], bin: [], meter: [], shelter: [], busSign: [], nameSign: [], stopSign: [], manhole: [], drain: [], arrowS: [], arrowL: [], mast: [], awning: [], mailbox: [], bbFrame: [], seat: [] };
    const bills = [[], [], [], []], C = CityLib.lists(), AW = new RuralWriter(), balc = []; AW.tex = new TexWriter();
    const doorNear = (plan, x, z, r) => plan && plan.blds.some(b => b.acc && Math.hypot(b.acc.x - x, b.acc.z - z) < r);
    const pgrid = new Map();
    // v35 : keep = part des places occupées qu'on garde (parkings à moitié vidés, rues un peu moins chargées) ;
    // tirage par position (pas par le générateur R) : le reste de la ville est généré à l'identique
    const addParked = (type, x, z, yaw, color, yOv, keep) => {
      if (color === undefined || color === null) color = pickPaint(R, type);
      if (keep !== undefined && keep < 1) { const h = Math.sin(x * 12.9898 + z * 78.233 + (yOv || 0) * 3.71) * 43758.5453; if (h - Math.floor(h) > keep) return null; }
      const dm = carDims(type), L = dm.L, W = dm.W;
      const along = Math.abs(Math.sin(yaw)) > 0.5;
      const hw = along ? L / 2 : W / 2, hd = along ? W / 2 : L / 2;
      // pas de voiture garée qui en chevauche une autre
      const gx = Math.floor(x / 8), gz = Math.floor(z / 8);
      for (let a = gx - 1; a <= gx + 1; a++) for (let c = gz - 1; c <= gz + 1; c++) { const L = pgrid.get(a * 100003 + c); if (L) for (const o of L) if (Math.abs(o.x - x) < (hw + o.hw) - 0.15 && Math.abs(o.z - z) < (hd + o.hd) - 0.15 && Math.abs((o.y || 0) - (yOv || 0)) < 1) return null; }
      const y = yOv !== undefined ? yOv : World.heightAt(x, z);
      const rec = { type, x, y, z, yaw, color, hw, hd, dead: false };
      parked.push(rec); { const k = gx * 100003 + gz; let L = pgrid.get(k); if (!L) pgrid.set(k, L = []); L.push(rec); }
      this.col(ch, x - hw, z - hd, x + hw, z + hd, y, y + (dm.H || 1.5), 'parked', { carType: type, color, x, z, yaw, rec, ch });
      return rec;
    };
    // ---- marquages, lampadaires, voitures garées, arbres d'avenue ----
    const Y = 0.012;
    for (let ax = 0; ax < 2; ax++) {
      const lines = ax === 0 ? [ch.cx * 2, ch.cx * 2 + 1] : [ch.cz * 2, ch.cz * 2 + 1];
      const segs = ax === 0 ? [ch.cz * 2, ch.cz * 2 + 1] : [ch.cx * 2, ch.cx * 2 + 1];
      for (const line of lines) for (const k of segs) {
        yield 'y2';
        if (!World.segExists(line, k, ax)) continue;
        const L0 = line * B;
        const mid = (k + 0.5) * B;
        const d = ax === 0 ? World.urb(L0, mid) : World.urb(mid, L0);
        if (d > S_EDGE) continue;
        const info = World.roadInfo(line, d);
        const hA = ax === 0 ? World.interHalf(line, k) : World.interHalf(k, line);
        const hB = ax === 0 ? World.interHalf(line, k + 1) : World.interHalf(k + 1, line);
        const city = d < CITY_R;
        const cw = city ? 3.4 : 0;
        const sA = k * B + hA + cw + 0.3, sB = (k + 1) * B - hB - cw - 0.3;
        const R2 = (lat0, lat1, s0, s1, q, uS, vS) => {
          if (ax === 0) q.rect(L0 + lat0, s0, L0 + lat1, s1, Y, uS, vS, true);
          else q.rect(s0, L0 + lat0, s1, L0 + lat1, Y, uS, vS, false);
        };
        const w = info.w; const occ = [];   // mobilier imposant posé sur ce tronçon (les arbres l'évitent)
        if (info.mark === 'avenue') {
          R2(-0.22, -0.1, sA, sB, qY, 1, 9); R2(0.1, 0.22, sA, sB, qY, 1, 9);
          const lm = (info.offs[0] + info.offs[1]) / 2;
          R2(-lm - 0.07, -lm + 0.07, sA, sB, qD, 1, 9); R2(lm - 0.07, lm + 0.07, sA, sB, qD, 1, 9);
          R2(-w / 2 + 0.3, -w / 2 + 0.45, sA, sB, qW, 1, 9); R2(w / 2 - 0.45, w / 2 - 0.3, sA, sB, qW, 1, 9);
        } else if (info.mark === 'street') {
          R2(-0.07, 0.07, sA, sB, qD, 1, 9);
        }
        if (city || World.hasLight(ax === 0 ? line : k, ax === 0 ? k : line)) {
          R2(-w / 2 + 0.3, w / 2 - 0.3, k * B + hA + 0.3, k * B + hA + 3.3, qZ, w / 8, 100);
          R2(-w / 2 + 0.3, w / 2 - 0.3, (k + 1) * B - hB - 3.3, (k + 1) * B - hB - 0.3, qZ, w / 8, 100);
          // lignes d'arrêt (voies entrantes)
          if (ax === 0) { R2(0, w / 2 - 0.3, k * B + hA + 3.6, k * B + hA + 4.0, qW, 1, 9); R2(-w / 2 + 0.3, 0, (k + 1) * B - hB - 4.0, (k + 1) * B - hB - 3.6, qW, 1, 9); }
          else { R2(-w / 2 + 0.3, 0, k * B + hA + 3.6, k * B + hA + 4.0, qW, 1, 9); R2(0, w / 2 - 0.3, (k + 1) * B - hB - 4.0, (k + 1) * B - hB - 3.6, qW, 1, 9); }
        }
        // lampadaires des deux côtés
        const lampOff = w / 2 + 0.8;
        const n = Math.max(1, Math.floor((sB - sA) / 30));
        const step = (sB - sA) / n;
        for (let q = 0; q <= n; q++) {
          const s = sA + q * step;
          for (const sg of [-1, 1]) {
            if ((q + (sg > 0 ? 1 : 0)) % 2 && !city) continue;
            const lx = ax === 0 ? L0 + sg * lampOff : s, lz = ax === 0 ? s : L0 + sg * lampOff;
            const ry = ax === 0 ? (sg > 0 ? -Math.PI / 2 : Math.PI / 2) : (sg > 0 ? Math.PI : 0);
            const px = ax === 0 ? L0 + sg * (lampOff - 1.6) : s, pz = ax === 0 ? s : L0 + sg * (lampOff - 1.6);
            const idx = lamps.length;
            lamps.push({ x: lx, z: lz, ry, px, pz });
            this.col(ch, lx - 0.18, lz - 0.18, lx + 0.18, lz + 0.18, 0, 8, 'lamp', { idx, ch });
          }
        }
        // stationnement
        if (info.park > 0) {
          for (const sg of [-1, 1]) {
            for (let s = sA + 7; s < sB - 6; s += 6.6) {
              if (R() > 0.3) continue;
              const t = carT();
              const px = ax === 0 ? L0 + sg * info.park : s, pz = ax === 0 ? s : L0 + sg * info.park;
              const yaw = ax === 0 ? (sg < 0 ? 0 : Math.PI) : (sg > 0 ? Math.PI / 2 : -Math.PI / 2);
              addParked(t, px, pz, yaw, undefined, undefined, 0.8);
            }
          }
        }
        // ---- mobilier de trottoir ----
        if (d < S_EDGE - 2) {
          const isAve = info.mark === 'avenue';
          const yawTo = (sg) => ax === 0 ? (sg > 0 ? -Math.PI / 2 : Math.PI / 2) : (sg > 0 ? Math.PI : 0);   // face vers la chaussée
          const P2 = (sg, lat, s0) => ax === 0 ? [L0 + sg * (w / 2 + lat), s0] : [s0, L0 + sg * (w / 2 + lat)];
          const freeOfLamps = (s0) => { for (let q = 0; q <= n; q++) if (Math.abs(sA + q * step - s0) < 2.2) return false; return true; };
          const blockOn = (sg) => ax === 0 ? World.blockPlan(sg > 0 ? line : line - 1, k) : World.blockPlan(k, sg > 0 ? line : line - 1);
          for (const sg of [-1, 1]) {
            const plan = blockOn(sg); if (!plan) continue;
            const urban = plan.zone !== 'suburb' && plan.zone !== 'rich';
            // bouche d'incendie (une par côté et par tronçon)
            if (R() < 0.8) { const s0 = lerp(sA, sB, 0.25 + R() * 0.5); if (freeOfLamps(s0)) { const [x, z] = P2(sg, 0.55, s0); const idx = F.hydrant.length; F.hydrant.push([x, CURB, z, 1, 1, 1, yawTo(sg)]); this.col(ch, x - 0.22, z - 0.22, x + 0.22, z + 0.22, 0, 0.8, 'hydrant', { idx, ch, x, z }); } }
            // poubelles près des passages piétons
            if (urban) {   // v29 : armoire technique, scooters garés, sacs-poubelle au pied des immeubles, petit chantier
              if (R() < 0.3) { const s0 = lerp(sA, sB, 0.15 + R() * 0.7); if (freeOfLamps(s0)) { const [x, z] = P2(sg, 0.62, s0); C.cabinet.push([x, CURB, z, 1, 1, 1, yawTo(sg) + Math.PI, pick(R, [0x8a8f88, 0x6f7a6c, 0xb9b4a6, 0x5d6a72])]); this.col(ch, x - 0.5, z - 0.5, x + 0.5, z + 0.5, 0, 1.3, 'prop'); } }
              if (R() < 0.38) { const s0 = lerp(sA, sB, 0.2 + R() * 0.6), ns = 1 + Math.floor(R() * 3); if (freeOfLamps(s0)) for (let q4 = 0; q4 < ns; q4++) { const [x, z] = P2(sg, 0.55, s0 + q4 * 0.85), yy = yawTo(sg) + Math.PI / 2 + (R() - 0.5) * 0.5 + (R() < 0.5 ? Math.PI : 0); C.scooter.push([x, CURB, z, 1, 1, 1, yy, pick(R, [0xd8d6d0, 0x1c1d20, 0xa8231e, 0x2a5aa8, 0x8a9a6a, 0xe0b81e])]); C.scooterW.push([x, CURB, z, 1, 1, 1, yy]); } }
              if (R() < 0.3) { const s0 = lerp(sA, sB, 0.15 + R() * 0.7), [x, z] = P2(sg, SIDEWALK - 0.55, s0); if (!doorNear(plan, x, z, 3)) C.bags.push([x, CURB, z, 0.8 + R() * 0.4, 0.8 + R() * 0.4, 0.8 + R() * 0.4, R() * 6.28, pick(R, [0x141516, 0x1a1c22, 0x23262b, 0x3a4048])]); }
              if (R() < 0.05) { const s0 = lerp(sA, sB, 0.3 + R() * 0.4); for (let q5 = 0; q5 < 4; q5++) { const [x, z] = P2(sg, 0.35, s0 + q5 * 1.6); C.cone.push([x, CURB, z, 1, 1, 1, R() * 6.28]); } }
            }
            if (urban) for (const s0 of [sA + 2.2, sB - 2.2]) if (R() < 0.55) { const [x, z] = P2(sg, 0.62, s0); const idx = F.bin.length; F.bin.push([x, CURB, z, 1, 1, 1, yawTo(sg)]); this.col(ch, x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0, 1.0, 'bin', { idx, ch, x, z }); }
            // potelets aux coins, jardinières et arceaux vélos dans les rues commerçantes
            const shopping = plan.zone === 'downtown' || plan.old || plan.type === 'commercial' || plan.type === 'mall';
            if (shopping) {
              for (const s0 of [sA + 2.2, sA + 3.5, sB - 2.2, sB - 3.5]) { const [x, z] = P2(sg, 0.32, s0); C.bollard.push([x, CURB, z, 1, 1, 1, 0]); this.col(ch, x - 0.12, z - 0.12, x + 0.12, z + 0.12, 0, 0.95, 'pole'); }
              for (let s0 = sA + 13; s0 < sB - 10; s0 += 26) if (freeOfLamps(s0) && R() < 0.75) { const [x, z] = P2(sg, 0.75, s0), ry = yawTo(sg) + Math.PI / 2; C.planter.push([x, CURB, z, 1, 1, 1, ry]); { const sy = 0.9 + R() * 0.4; C.shrub.push([x, CURB, z, 1, sy, 1, ry + R() * 0.3]); Foliage.add(ch, x, CURB + 0.58, z, 1.35, 0.55 * sy, 0.6, ry, archCol(0x3f6a2c, 1.1)); } const hw2 = ax === 0 ? 0.45 : 0.85, hd2 = ax === 0 ? 0.85 : 0.45; this.col(ch, x - hw2, z - hd2, x + hw2, z + hd2, 0, 1.2, 'prop'); }
              if (R() < 0.45) { const s0 = lerp(sA, sB, 0.3 + R() * 0.4); if (freeOfLamps(s0)) { const [x, z] = P2(sg, 0.7, s0), rr = yawTo(sg) + Math.PI / 2; C.rack.push([x, CURB, z, 1, 1, 1, rr]);
                // vélos garés dans les arceaux
                for (let kb = 0; kb < 4; kb++) if (R() < 0.5) { const lx = kb * 0.55 - 0.82, bx2 = x + Math.cos(rr) * lx, bz2 = z - Math.sin(rr) * lx, by = rr + (R() - 0.5) * 0.12; C.bike.push([bx2, CURB, bz2, 1, 1, 1, by, pick(R, [0x1d1f22, 0xb8231e, 0x1f5fa8, 0xe8e6e0, 0x2f6a3a, 0xd9a21a])]); C.bikeW.push([bx2, CURB, bz2, 1, 1, 1, by]); } } }
              // kiosque à journaux et colonne d'affichage (trottoirs larges du centre)
              if (city && R() < 0.16) { const s0 = lerp(sA, sB, 0.2 + R() * 0.6), [x, z] = P2(sg, 1.75, s0); if (freeOfLamps(s0) && Math.abs(s0 - lerp(sA, sB, 0.5)) > 6 && !doorNear(plan, x, z, 7)) { CityLib.kiosk(AW, x, z, ax, sg, R); occ.push([x, z]); const hw = ax === 0 ? 0.85 : 1.3, hd = ax === 0 ? 1.3 : 0.85; this.col(ch, x - hw, z - hd, x + hw, z + hd, 0, 2.9, 'wall'); } }
              // v29 : distributeurs de journaux (deux ou trois, côte à côte)
              if (R() < 0.22) { const s0 = lerp(sA, sB, 0.2 + R() * 0.6); if (freeOfLamps(s0)) { const n3 = 2 + (R() < 0.4 ? 1 : 0); for (let q3 = 0; q3 < n3; q3++) { const [x, z] = P2(sg, 0.6, s0 + (q3 - (n3 - 1) / 2) * 0.55); C.newsBox.push([x, CURB, z, 1, 1, 1, yawTo(sg), pick(R, [0x1f4f9a, 0xc22a22, 0xe8e2d0, 0x2e7d4f, 0xd8a420])]); } const [x, z] = P2(sg, 0.6, s0); this.col(ch, x - 0.9, z - 0.9, x + 0.9, z + 0.9, 0, 1.2, 'prop'); } }
              if (city && R() < 0.2) { const s0 = lerp(sA, sB, 0.15 + R() * 0.7), [x, z] = P2(sg, 1.0, s0); if (freeOfLamps(s0) && !doorNear(plan, x, z, 4)) { C['adc' + Math.floor(R() * 4)].push([x, CURB, z, 1, 1, 1, R() * 6.28, 0x24402f]); occ.push([x, z]); this.col(ch, x - 0.62, z - 0.62, x + 0.62, z + 0.62, 0, 3.2, 'pole'); } }
            }
            // grille d'évacuation au bord du trottoir
            for (let s0 = sA + 9; s0 < sB - 6; s0 += 34) { const [x, z] = P2(sg, -0.35, s0); F.drain.push([x, 0.012, z, 1, 1, 1, yawTo(sg)]); }
            // horodateurs le long du stationnement
            if (info.park > 0 && urban) for (let s0 = sA + 10; s0 < sB - 8; s0 += 19.8) if (freeOfLamps(s0)) { const [x, z] = P2(sg, 0.45, s0); const idx = F.meter.length; F.meter.push([x, CURB, z, 1, 1, 1, yawTo(sg)]); this.col(ch, x - 0.1, z - 0.1, x + 0.1, z + 0.1, 0, 1.3, 'meter', { idx, ch, x, z }); }
            // abribus sur les avenues
            if (isAve && city && R() < 0.4) {
              const s0 = lerp(sA, sB, 0.5) + (R() - 0.5) * 8, [x, z] = P2(sg, 2.75, s0);
              if (!doorNear(plan, x, z, 8)) {
                F.shelter.push([x, CURB, z, 1, 1, 1, yawTo(sg)]);
                (ch.stops || (ch.stops = [])).push({ x, z }); occ.push([x, z, 4]);
                const along = ax === 0, hw = along ? 0.7 : 2.0, hd = along ? 2.0 : 0.7; this.col(ch, x - hw, z - hd, x + hw, z + hd, 0, 2.6, 'wall');
                if (!ch.seats) ch.seats = [];
                const [sx2, sz2] = P2(sg, 3.05, s0), ry = yawTo(sg);
                for (const o of [-0.5, 0.5]) ch.seats.push({ x: sx2 + Math.cos(ry) * o, z: sz2 - Math.sin(ry) * o, yaw: ry, taken: false });
                const [bx3, bz3] = P2(sg, 0.55, s0 + 3.2); F.busSign.push([bx3, CURB, bz3, 1, 1, 1, yawTo(sg) + Math.PI / 2]); this.col(ch, bx3 - 0.1, bz3 - 0.1, bx3 + 0.1, bz3 + 0.1, 0, 3, 'pole');
              }
            }
          }
          // plaques d'égout sur les voies
          for (let s0 = sA + 12 + R() * 20; s0 < sB - 5; s0 += 35 + R() * 20) { const lane = info.offs[Math.floor(R() * info.offs.length)], sg = R() < 0.5 ? 1 : -1; const [x, z] = ax === 0 ? [L0 + sg * lane, s0] : [s0, L0 + sg * lane]; F.manhole.push([x, 0.006, z, 1, 1, 1, R() * 6]); }
          // flèches au sol avant les carrefours à feux (avenues)
          if (isAve && city) for (const end of [0, 1]) {
            const dirIn = end === 1 ? 1 : -1;                                     // sens de circulation qui arrive à ce bout
            const sStop = end === 1 ? (k + 1) * B - hB - 9 : k * B + hA + 9;
            const yawA = laneYaw(ax, dirIn);
            info.offs.forEach((off, li) => { const p = new THREE.Vector2(); lanePos(ax, line, dirIn, off, sStop, p); (li === 0 ? F.arrowL : F.arrowS).push([p.x, 0.014, p.y, 1, 1, 1, yawA]); });
          }
        }
        // arbres d'alignement sur les avenues
        if (info.mark === 'avenue' && city) {
          for (let s = sA + 15; s < sB - 8; s += 30) for (const sg of [-1, 1]) {
            const tx = ax === 0 ? L0 + sg * (w / 2 + 2.3) : s, tz = ax === 0 ? s : L0 + sg * (w / 2 + 2.3);
            if (World.inCity2(tx, tz)) C.palm.push([tx, CURB, tz, 0.9 + R() * 0.25, 0.9 + R() * 0.3, 0.9 + R() * 0.25, R() * 6.28]);   // palmiers dans la ville côtière
            else trees.push({ x: tx, z: tz, y: CURB, s: 0.85 + R() * 0.3, use: 'street', kind: 'dec', wantH: 8 + R() * 4, over: 1.2 });
          }
        }
        // arbres en fosse avec grille sur les rues ordinaires de la ville (entre deux lampadaires)
        if (info.mark === 'street' && city && d < S_EDGE - 2 && !World.inCity2(ax === 0 ? L0 : (k + 0.5) * B, ax === 0 ? (k + 0.5) * B : L0)) {
          for (let q = 0; q < n; q++) for (const sg of [-1, 1]) {
            if (R() > 0.7) continue;
            const s0 = sA + (q + 0.5) * step, tx = ax === 0 ? L0 + sg * (w / 2 + 1.9) : s0, tz = ax === 0 ? s0 : L0 + sg * (w / 2 + 1.9);
            const plan = ax === 0 ? World.blockPlan(sg > 0 ? line : line - 1, k) : World.blockPlan(k, sg > 0 ? line : line - 1);
            if (!plan || plan.zone === 'industrial' || doorNear(plan, tx, tz, 3.5) || occ.some(o => Math.hypot(o[0] - tx, o[1] - tz) < (o[2] || 2.6))) continue;
            trees.push({ x: tx, z: tz, y: CURB, s: 0.75 + R() * 0.25, use: 'street', kind: 'dec', wantH: 6.5 + R() * 3, over: 0.8 });
            C.grate.push([tx, CURB, tz, 1, 1, 1, 0]);
          }
        }
        // arbres d'alignement des rues résidentielles
        if (!city && d < S_EDGE - 5 && (info.id === 'subst' || info.id === 'street') && World.zoneOf(ax === 0 ? L0 + 20 : (k + 0.5) * B, ax === 0 ? (k + 0.5) * B : L0 + 20) !== 'industrial') {
          for (let s0 = sA + 9; s0 < sB - 6; s0 += 17 + R() * 4) for (const sg of [-1, 1]) {
            if (R() > 0.62) continue;
            const tx = ax === 0 ? L0 + sg * (w / 2 + 2.65) : s0, tz = ax === 0 ? s0 : L0 + sg * (w / 2 + 2.65);
            if (World.inCity2(tx, tz) && R() < 0.55) C.palm.push([tx, CURB, tz, 0.8 + R() * 0.25, 0.8 + R() * 0.3, 0.8 + R() * 0.25, R() * 6.28]);
            else trees.push({ x: tx, z: tz, y: CURB, s: 0.85 + R() * 0.25, use: 'street', kind: 'dec', wantH: 7.5 + R() * 4, over: 1.0 });
          }
        }
      }
    }
    // ---- plaques de rue et panneaux stop ----
    for (let i = ch.cx * 2; i < ch.cx * 2 + 2; i++) for (let j = ch.cz * 2; j < ch.cz * 2 + 2; j++) {
      const X = i * B, Z = j * B, d = World.urb(X, Z);
      if (d > S_EDGE - 2 || !World.interExists(i, j)) continue;
      const wX = Math.max(World.roadInfo(i, d).w, World.roadInfo(i, d - 15).w), wZ = Math.max(World.roadInfo(j, d).w, World.roadInfo(j, d - 15).w); // au bord d'une zone, la voie la plus large
      const light = World.hasLight(i, j);
      // plaque de rue sur le coin nord-est (ou sur le poteau du feu)
      const nx2 = X + wX / 2 + 1.3, nz2 = Z + wZ / 2 + 1.3;
      if (World.blockPlan(i, j)) { F.nameSign.push([nx2, CURB, nz2, 1, 1, 1, 0]); if (!light) this.col(ch, nx2 - 0.1, nz2 - 0.1, nx2 + 0.1, nz2 + 0.1, 0, 3, 'pole'); }
      if (!light) {
        // stop sur la voie la moins importante, à droite de chaque entrée
        const minorAx = wX < wZ ? 0 : wZ < wX ? 1 : (mod(i, 2) === 0 ? 1 : 0);
        for (const dir of [1, -1]) {
          const segOk = minorAx === 0 ? World.segExists(i, dir > 0 ? j - 1 : j, 0) : World.segExists(j, dir > 0 ? i - 1 : i, 1);
          if (!segOk) continue;
          const wm = minorAx === 0 ? wX : wZ, wo = minorAx === 0 ? wZ : wX;
          const along = minorAx === 0 ? Z - dir * (wo / 2 + 1.0) : X - dir * (wo / 2 + 1.0);
          const lat = -dir * (wm / 2 + 0.7);
          const sx3 = minorAx === 0 ? X + lat : along, sz3 = minorAx === 0 ? along : Z - lat;
          const yaw = laneYaw(minorAx, dir) + Math.PI;
          F.stopSign.push([sx3, CURB, sz3, 1, 1, 1, yaw]); this.col(ch, sx3 - 0.1, sz3 - 0.1, sx3 + 0.1, sz3 + 0.1, 0, 2.6, 'pole');
        }
      }
    }
    // ---- feux tricolores ----
    for (let i = ch.cx * 2; i < ch.cx * 2 + 2; i++) for (let j = ch.cz * 2; j < ch.cz * 2 + 2; j++) {
      if (!World.hasLight(i, j)) continue;
      const X = i * B, Z = j * B, d = World.urb(X, Z);
      const wX = Math.max(World.roadInfo(i, d).w, World.roadInfo(i, d - 15).w), wZ = Math.max(World.roadInfo(j, d).w, World.roadInfo(j, d - 15).w); // au bord d'une zone, la voie la plus large
      const ox = wX / 2 + 1.0, oz = wZ / 2 + 1.0;
      const corners = [[X - ox, Z - oz, Math.PI, 0], [X + ox, Z - oz, Math.PI / 2, 1], [X + ox, Z + oz, 0, 0], [X - ox, Z + oz, -Math.PI / 2, 1]];
      for (const [x, z, ry, axis] of corners) {
        tlPoles.push([x, CURB, z, 1, 1, 1, ry]);
        this.col(ch, x - 0.15, z - 0.15, x + 0.15, z + 0.15, 0, 4.4, 'pole');
        const fx = Math.sin(ry), fz = Math.cos(ry);
        for (let c = 0; c < 3; c++) bulbs[axis][c].push([x + fx * 0.0, CURB + 4.2 - c * 0.3, z + fz * 0.0, 1, 1, 1, ry]);
        // potence au-dessus des avenues : feu suspendu au-dessus des voies
        const wIn = axis === 0 ? wX : wZ;
        if (wIn >= 16) {
          const toX = axis === 0 ? Math.sign(X - x) : 0, toZ = axis === 1 ? Math.sign(Z - z) : 0;
          const armL = wIn / 2 - 0.6, armYaw = Math.atan2(toX, toZ);
          F.mast.push([x, CURB, z, 1, 1, armL, armYaw]);
          for (const t of [0.45, 0.85]) {
            const hx = x + toX * armL * t, hz = z + toZ * armL * t;
            for (let c = 0; c < 3; c++) bulbs[axis][c].push([hx, CURB + 6.15 - c * 0.3, hz, 1, 1, 1, ry]);
            F.mast.push([hx, CURB + 5.85, hz, 0, 0, 0, ry]);   // marqueur : boîtier (traité plus bas)
          }
        }
      }
    }
    // ---- bâtiments : détails, toits, portes, collisions ----
    const roofs = [], roofsO = [], hipsC = [], mansC = [], acs = [], ants = [], hedges = [], benches = [], containers = [], tanks = [], sills = [];
    for (const p of plans) {
      yield 'y3';
      for (const b of p.blds) {
        this.col(ch, b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2, b.yLift ? b.yLift + CURB - 0.3 : -1, b.h + CURB, 'bld', { b });
        b._xroofs = null; b._xhips = null; b._xmans = null; b._xcols = null;
        Arch.building(AW, balc, b, typeof Game !== 'undefined' ? Game.q : null, sills);
        if (b._xroofs) for (const r of b._xroofs) roofs.push(r);   // v31 : lucarnes, fronton, mansardes
        if (b._xhips) for (const r of b._xhips) hipsC.push(r);
        if (b._xmans) for (const r of b._xmans) mansC.push(r);
        if (b._xcols) for (const c of b._xcols) this.col(ch, c[0], c[1], c[2], c[3], -1, c[4], 'bld', {});
        if (b.roof === 'hip') {
          const rh = Math.min(b.w, b.d) * 0.36;
          if (b.w >= b.d) hipsC.push([b.x, b.h + CURB, b.z, b.w + 0.9, rh * 1.15, b.d + 0.9, 0, b.roofCol]);
          else hipsC.push([b.x, b.h + CURB, b.z, b.d + 0.9, rh * 1.15, b.w + 0.9, Math.PI / 2, b.roofCol]);
        } else if (b.roof === 'gable') {
          const rh = Math.min(b.w, b.d) * 0.36, RL = b.style === 3 ? roofsO : roofs;   // v31 : maisons → pignons maçonnés (toit ouvert aux extrémités)
          if (b.w >= b.d) RL.push([b.x, b.h + CURB, b.z, b.w + 0.8, rh, b.d + 0.8, 0, b.roofCol]);
          else RL.push([b.x, b.h + CURB, b.z, b.d + 0.8, rh, b.w + 0.8, Math.PI / 2, b.roofCol]);
        } else if (b.h > 7 && b.style !== 4 && !b._mans) {
          const n = Math.min(9, 1 + Math.floor(R() * 3) + Math.floor(b.w * b.d / 350));   // grands toits : plus d'équipements (climatisation, ventilation)
          const TT = Arch.tiers(b), ins = TT ? Math.max(...TT.filter(t => !t.sub).map(t => t.ins), ...TT.map(t => Math.max(t.ix || 0, t.iz || 0))) : 0;   // tours à gradins : sur le dernier gradin seulement
          for (let k = 0; k < n; k++) acs.push([b.x + (R() - 0.5) * (b.w - 2 * ins) * 0.6, b.h + CURB, b.z + (R() - 0.5) * (b.d - 2 * ins) * 0.6, 0.8 + R() * 0.8, 0.8 + R() * 0.8, 0.8 + R() * 0.8, R() < 0.5 ? 0 : Math.PI / 2]);
          if (b.h > 110 && R() < 0.6) ants.push([b.x, b.h + CURB, b.z, 1, 0.6 + R() * 1.4, 1, 0]);
        }
        if (b.acc) this.addDoor(ch, b, CURB);
        if (b.front !== undefined && (b.style === 1 || b.style === 2) && b.shop >= 0 && p.zone !== 'industrial') {
          const f = b.front, nx = [1, -1, 0, 0][f], nz = [0, 0, 1, -1][f], wf = (f < 2 ? b.d : b.w) * 0.84, ry = Math.atan2(nx, nz);
          const fx0 = b.x + nx * b.w / 2, fz0 = b.z + nz * b.d / 2;
          if (b.awn < 0.75 && !(b.acc && (b.acc.kind === 'lobby' || b.acc.kind === 'office')) && !b.cols) F.awning.push([fx0 + nx * 0.62, CURB + 3.05, fz0 + nz * 0.62, wf, 1, 1, ry, AWN_COLS[Math.floor(b.awn * 97) % AWN_COLS.length]]);
        }
        CityLib.building(this, ch, p, b, C, R);
        if (b.front !== undefined && b.style === 1 && b.h > 14 && b.h < 48 && p.zone !== 'downtown' && (b.awn * 7.3) % 1 < 0.14) {
          const f = b.front, nx = [1, -1, 0, 0][f], nz = [0, 0, 1, -1][f], ry = Math.atan2(nx, nz);
          const bx4 = b.x + nx * (b.w / 2 - 2.2), bz4 = b.z + nz * (b.d / 2 - 2.2);
          F.bbFrame.push([bx4, b.h + CURB, bz4, 1, 1, 1, ry]); bills[Math.floor(b.awn * 31) % 4].push([bx4 + nx * 0.12, b.h + CURB + 4.1, bz4 + nz * 0.12, 1, 1, 1, ry]);
        }
        if (b.mailbox && b.front !== undefined) {
          const f = b.front, nx = [1, -1, 0, 0][f], nz = [0, 0, 1, -1][f];
          const L2 = p.lots ? null : null;
          // boîte aux lettres au bord du terrain, à côté de l'allée
          const sb = f < 2 ? b.x + nx * (b.w / 2 + 5.4) : b.x + b.w * 0.42, sz5 = f < 2 ? b.z + b.d * 0.42 : b.z + nz * (b.d / 2 + 5.4);
          if (!World.roadAt(sb, sz5)) F.mailbox.push([sb, CURB, sz5, 1, 1, 1, Math.atan2(nx, nz)]);
        }
      }
      if (p.place) ch.pois.push(Object.assign({}, p.place, { name: BIZ[p.place.biz] ? BIZ[p.place.biz][0] : '' }));
      if (p.station) ch.pois.push(Object.assign({ t: 'station', id: p.i + '_' + p.j }, p.station, { x: p.station.door.x, z: p.station.door.z }));
      const T = p.type, [e, f, g2, h] = p.inner;
      yield 'blds:' + p.type;
      for (const ex of p.extras) {
        yield 'ex:' + ex.t;
        if (CityLib.extra(this, ch, ex, p, R, C, { addParked, lotA, lotLines, trees })) continue;
        if (ex.t === 'canopy') this.addCanopy(ch, ex, R);
        else if (ex.t === 'pcar') addParked(ex.type || carT(), ex.x, ex.z, ex.yaw, ex.color);
        else if (ex.t === 'lot') {
          const [a, b2, c, d2] = ex.r;
          const qL = (x0b, z0b, x1b, z1b) => lotLines.push(bx(x1b - x0b, 0.01, z1b - z0b, (x0b + x1b) / 2, CURB + 0.025, (z0b + z1b) / 2));
          for (let z = b2 + 3; z + 5 < d2; z += 13) {
            yield 'lotrow';
            for (let x = a + 2; x + 2.6 < c; x += 2.8) {
              qL(x, z, x + 0.1, z + 5);
              if (R() < 0.32 && x + 2.8 < c) { const t = carT(); if (carDims(t).L < 5.2) addParked(t, x + 1.4, z + 2.5, R() < 0.5 ? 0 : Math.PI, undefined, undefined, 0.5); }
            }
          }
        }
        else if (ex.t === 'policeLot') {
          const [a, b2, c, d2] = ex.r;
          // voitures de patrouille garées : un maillage instancié par matériau (modèle fusionné une seule fois)
          const LG = policeLotGeo(), byUnit = new Map();
          ex.cars.forEach((car, k) => {
            const along = Math.abs(Math.sin(car.yaw)) > 0.5, hw = along ? 2.55 : 1.0, hd = along ? 1.0 : 2.55;
            this.col(ch, car.x - hw, car.z - hd, car.x + hw, car.z + hd, CURB, CURB + 1.5, 'wall');
            const u = car.unit % PMat.units.length; if (!byUnit.has(u)) byUnit.set(u, []); byUnit.get(u).push(car);
          });
          const T = ex.cars.map(c => [c.x, CURB, c.z, 1, 1, 1, c.yaw]);
          for (const e of LG.parts) this._inst(ch, e.geo, e.mat, T, { shadow: e.shadow });
          for (const [u, L] of byUnit) this._inst(ch, LG.unit, PMat.units[u], L.map(c => [c.x, CURB, c.z, 1, 1, 1, c.yaw]));
          for (const [x0, z0, x1, z1] of ex.lines) lotLines.push(bx(x1 - x0, 0.01, z1 - z0, (x0 + x1) / 2, CURB + 0.025, (z0 + z1) / 2));
        }
        else if (ex.t === 'fence') {
          // barreaux instanciés (un seul appel de dessin, construction quasi instantanée)
          const parts = [], posts = [];
          if (!GeoLib.fenceBar) GeoLib.fenceBar = bx(0.025, 1.7, 0.025, 0, 1.05, 0);
          for (const [x0, z0, x1, z1] of ex.parts) {
            parts.push(bx(Math.max(0.06, x1 - x0), 0.05, Math.max(0.06, z1 - z0), (x0 + x1) / 2, CURB + 1.9, (z0 + z1) / 2), bx(Math.max(0.06, x1 - x0), 0.05, Math.max(0.06, z1 - z0), (x0 + x1) / 2, CURB + 0.25, (z0 + z1) / 2));
            const L = Math.max(x1 - x0, z1 - z0), n = Math.ceil(L / 0.16);
            for (let k = 0; k <= n; k++) { const t = k / n; posts.push([lerp(x0, x1, t), CURB, lerp(z0, z1, t), 1, 1, 1, 0]); }
            this.col(ch, x0 - 0.05, z0 - 0.05, x1 + 0.05, z1 + 0.05, 0, 2, 'wall');
          }
          this._mesh(ch, mergeGeos(parts), M.rail, false);
          this._inst(ch, GeoLib.fenceBar, M.rail, posts);
        }
        else if (ex.t === 'flag') {
          this._mesh(ch, cyl(0.06, 0.08, 10, 8, ex.x, CURB + 5, ex.z), M.metalLight, true);
          this._mesh(ch, sph(0.1, 8, 6, ex.x, CURB + 10.05, ex.z), M.metalLight);
          const fl = new THREE.Mesh(GeoLib.flag, M.flag); fl.position.set(ex.x, CURB + 9.85, ex.z); fl.rotation.y = ex.yaw + Math.PI / 2; ch.group.add(fl);
          this.col(ch, ex.x - 0.12, ex.z - 0.12, ex.x + 0.12, ex.z + 0.12, 0, 10, 'pole');
        }
        else if (ex.t === 'policeSign') {
          const s2 = new THREE.Mesh(GeoLib.policeSign, M.policeSign); s2.position.set(ex.x, CURB + 5.4, ex.z); s2.rotation.y = ex.yaw; ch.group.add(s2);
          const fx2 = Math.sin(ex.yaw), fz2 = Math.cos(ex.yaw);
          for (const sd of [-4.2, 4.2]) { const lx = ex.x + Math.cos(ex.yaw) * sd + fx2 * 0.35, lz = ex.z - Math.sin(ex.yaw) * sd + fz2 * 0.35; this._mesh(ch, mergeGeos([cyl(0.03, 0.03, 0.4, 6, lx, CURB + 3.3, lz), sph(0.2, 12, 10, lx, CURB + 3.0, lz)]), M.blueLamp); }
          this._mesh(ch, bx(Math.abs(fx2) > 0.5 ? 2.2 : 9, 0.25, Math.abs(fx2) > 0.5 ? 9 : 2.2, ex.x + fx2 * 1.0, CURB + 3.2, ex.z + fz2 * 1.0), M.concrete, true);
        }
        else if (ex.t === 'drive') {   // v31 : allée pavée jusqu'au garage
          const [a, b2, c, d2] = ex.r, R3 = rng(Math.round(a * 7 + b2 * 13)), pc = pick(R3, [0x9a948a, 0xb5ada0, 0x8a8478, 0xc2b8a6]);
          AW.box(a, CURB - 0.03, b2, c, CURB + 0.035, d2, archCol(pc, 1));
          const al = (c - a) > (d2 - b2);   // bordures
          if (al) { AW.box(a, CURB - 0.03, b2 - 0.1, c, CURB + 0.06, b2, archCol(0xc8c2b6, 1)); AW.box(a, CURB - 0.03, d2, c, CURB + 0.06, d2 + 0.1, archCol(0xc8c2b6, 1)); }
          else { AW.box(a - 0.1, CURB - 0.03, b2, a, CURB + 0.06, d2, archCol(0xc8c2b6, 1)); AW.box(c, CURB - 0.03, b2, c + 0.1, CURB + 0.06, d2, archCol(0xc8c2b6, 1)); }
        }
        else if (ex.t === 'pool') {
          pools.push(bx(ex.w, 0.04, ex.d, ex.x, CURB + 0.05, ex.z));
          this._mesh(ch, mergeGeos([bx(ex.w + 0.8, 0.12, 0.4, ex.x, CURB + 0.06, ex.z - ex.d / 2 - 0.2), bx(ex.w + 0.8, 0.12, 0.4, ex.x, CURB + 0.06, ex.z + ex.d / 2 + 0.2), bx(0.4, 0.12, ex.d, ex.x - ex.w / 2 - 0.2, CURB + 0.06, ex.z), bx(0.4, 0.12, ex.d, ex.x + ex.w / 2 + 0.2, CURB + 0.06, ex.z)]), M.concrete);
        }
        else if (ex.t === 'hedge') {
          const [a, b2, c, d2] = ex.r, f2 = ex.face;
          if (f2 === 3 || f2 === 2) { hedges.push([a + 0.4, CURB, (b2 + d2) / 2, 0.7, 1.3, d2 - b2 - 1, 0]); Foliage.add(ch, a + 0.4, CURB, (b2 + d2) / 2, 0.7, 1.3, d2 - b2 - 1, 0, archCol(0x3f6a32, 1.1)); }
          else { hedges.push([(a + c) / 2, CURB, b2 + 0.4, c - a - 1, 1.3, 0.7, 0]); Foliage.add(ch, (a + c) / 2, CURB, b2 + 0.4, c - a - 1, 1.3, 0.7, 0, archCol(0x3f6a32, 1.1)); }
          for (let q2 = 0; q2 < 3; q2++) { const r2 = R(); if (r2 > (q2 === 0 ? 0.85 : 0.5)) continue; trees.push({ x: lerp(a, c, 0.15 + R() * 0.7), z: lerp(b2, d2, 0.15 + R() * 0.7), y: CURB, s: 0.8 + R() * 0.4, use: 'garden', kind: q2 === 2 ? 'bush' : (R() < 0.2 ? 'con' : 'dec'), over: 0 }); }
          { const hb = p.blds.find(bb => bb.style === 3 && bb.x > a && bb.x < c && bb.z > b2 && bb.z < d2 && bb.front !== undefined);
            if (hb) {
              const inR = (x, z) => x > a && x < c && z > b2 && z < d2;
              const opts = { doorU: Arch.doorU(hb), cols: [], drives: p.extras.filter(e => e.t === 'drive' && inR((e.r[0] + e.r[2]) / 2, (e.r[1] + e.r[3]) / 2)).map(e => e.r), cars: p.extras.filter(e => e.t === 'pcar' && inR(e.x, e.z)) };
              Garden.yard(AW, trees, hb, CURB, hb.front, ex.r, null, typeof Game !== 'undefined' ? Game.q : null, false, opts);
              for (const k of opts.cols) this.col(ch, k[0], k[1], k[2], k[3], 0, k[4], 'wall');   // v35 : clôtures et portillons solides
            } }
        }
        else if (ex.t === 'gpark') {   // v40 : grand parc : arbres et bosquets loin de l'allée, bancs et lampadaires le long, bassin si la place le permet
          const fr = (x, z, m) => Scenic.edgeDist(x, z) > m;
          for (let k = 0; k < 46; k++) {
            const tx = lerp(e + 4, g2 - 4, R()), tz = lerp(f + 4, h - 4, R());
            if (!fr(tx, tz, 6.5)) continue;
            trees.push({ x: tx, z: tz, y: GP_LAWN, s: 0.85 + R() * 0.4, use: 'park', kind: R() < 0.2 ? 'con' : (R() < 0.22 ? 'bush' : 'dec'), over: 0.3 });
          }
          const cxp = (e + g2) / 2, czp = (f + h) / 2;
          if (fr(cxp, czp, 22)) {
            this._mesh(ch, worldUV(mergeGeos([cyl(5, 5, 0.5, 20, cxp, GP_LAWN + 0.25, czp)]), 4), M.sidewalk);
            this._mesh(ch, cyl(4.3, 4.3, 0.05, 20, cxp, GP_LAWN + 0.48, czp), M.poolWater);
            this.col(ch, cxp - 5, czp - 5, cxp + 5, czp + 5, 0, 0.6, 'prop');
          }
          // le long de l'allée : bancs (côté pelouse) et lampadaires de parc
          const S = Scenic.S, Rd = Scenic.roads.find(r => r.city && r.box[0] < g2 && r.box[2] > e && r.box[1] < h && r.box[3] > f);
          if (Rd) for (let q = Rd.i0 + 8; q < Rd.i1 - 8; q += 14) {
            const pt = S[q]; if (pt.x < e || pt.x > g2 || pt.z < f || pt.z > h) continue;
            const sg = (q / 14) % 2 ? 1 : -1, nx = -pt.tz * sg, nz = pt.tx * sg, o = Rd.hw + 1.6;
            const bxp = pt.x + nx * o, bzp = pt.z + nz * o, ry = Math.atan2(-nx, -nz);
            if (q % 28 === 8 % 28 || R() < 0.5) {
              benches.push([bxp, GP_LAWN, bzp, 1, 1, 1, ry]);
              if (!ch.seats) ch.seats = [];
              for (const oo of [-0.45, 0.45]) ch.seats.push({ x: bxp + Math.cos(ry) * oo, z: bzp - Math.sin(ry) * oo, yaw: ry, taken: false });
              this.col(ch, bxp - 0.9, bzp - 0.9, bxp + 0.9, bzp + 0.9, 0, 0.9, 'prop');
            }
          }
        }
        else if (ex.t === 'park') {
          for (let k = 0; k < 34; k++) {
            const tx = lerp(e + 3, g2 - 3, R()), tz = lerp(f + 3, h - 3, R());
            if (Math.abs(tx - (e + g2) / 2) < 4 || Math.abs(tz - (f + h) / 2) < 4 || Math.hypot(tx - (e + g2) / 2, tz - (f + h) / 2) < 9) continue;
            trees.push({ x: tx, z: tz, y: CURB, s: 0.85 + R() * 0.35, use: 'park', kind: R() < 0.22 ? 'con' : (R() < 0.18 ? 'bush' : 'dec'), over: 0.3 });
          }
          this._mesh(ch, worldUV(mergeGeos([bx(g2 - e, 0.03, 3, (e + g2) / 2, CURB + 0.025, (f + h) / 2), bx(3, 0.03, h - f, (e + g2) / 2, CURB + 0.025, (f + h) / 2), cyl(5, 5, 0.5, 20, (e + g2) / 2, CURB + 0.25, (f + h) / 2)]), 4), M.sidewalk);
          this._mesh(ch, cyl(4.3, 4.3, 0.05, 20, (e + g2) / 2, CURB + 0.48, (f + h) / 2), M.poolWater);
          this.col(ch, (e + g2) / 2 - 5, (f + h) / 2 - 5, (e + g2) / 2 + 5, (f + h) / 2 + 5, 0, 0.6, 'prop');
          for (let k = 0; k < 6; k++) {
            const bxp = (e + g2) / 2 + (k < 3 ? 7 : -7), bzp = (f + h) / 2 + (k % 3 - 1) * 9, ry = k < 3 ? -Math.PI / 2 : Math.PI / 2;
            benches.push([bxp, CURB, bzp, 1, 1, 1, ry]);
            if (!ch.seats) ch.seats = [];
            for (const o of [-0.45, 0.45]) ch.seats.push({ x: bxp + Math.cos(ry) * o, z: bzp - Math.sin(ry) * o, yaw: ry, taken: false });
            this.col(ch, bxp - 0.9, bzp - 0.9, bxp + 0.9, bzp + 0.9, 0, 0.9, 'prop');
          }
        }
        else if (ex.t === 'yard') {
          for (let k = 0; k < 10; k++) {
            const x = lerp(e + 6, g2 - 6, R()), z = lerp(f + 6, h - 6, R());
            let clash = false; for (const b of p.blds) if (Math.abs(x - b.x) < b.w / 2 + 5 && Math.abs(z - b.z) < b.d / 2 + 5) clash = true;
            if (clash) continue;
            if (R() < 0.75) {
              const ry = R() < 0.5 ? 0 : Math.PI / 2, st = R() < 0.4 ? 2 : 1;
              for (let s = 0; s < st; s++) containers.push([x, CURB + s * 2.6, z, 1, 1, 1, ry, pick(R, [0x9c3b2a, 0x2c5a8a, 0x3f7a3a, 0xc9a23a, 0x7a7d80, 0xd2d2cf])]);
              const hw = ry ? 3.1 : 1.25, hd = ry ? 1.25 : 3.1;
              this.col(ch, x - hw, z - hd, x + hw, z + hd, 0, 2.6 * st, 'bld', {});
            } else {
              tanks.push([x, CURB, z, 1, 0.8 + R() * 0.6, 1, 0]);
              this.col(ch, x - 4, z - 4, x + 4, z + 4, 0, 12, 'bld', {});
            }
          }
        }
      }
    }
    yield 'y4';
    // ---- assemblage ----
    for (const [q, m] of [[qW, M.markWhite], [qY, M.markYellow], [qD, M.markDash], [qZ, M.zebra]]) { const g = q.build(); if (g) this._mesh(ch, g, m); }
    if (lotLines.length) this._mesh(ch, mergeGeos(lotLines), M.markWhite);
    if (pools.length) this._mesh(ch, mergeGeos(pools), M.poolWater);
    yield 'asm1';
    const lp = lamps.map(l => [l.x, CURB, l.z, 1, 1, 1, l.ry]);
    ch.lampMeshes = {
      pole: this._inst(ch, GeoLib.lampPole, M.metal, lp, { shadow: true }),
      head: this._inst(ch, GeoLib.lampHead, M.lampHead, lp),
      pool: this._inst(ch, GeoLib.pool, M.lightPool, lamps.map(l => [l.px, 0.03, l.pz, 1, 1, 1, 0]), { receive: false }),
    };
    this._inst(ch, GeoLib.tlPole, M.darkPlastic, tlPoles, { shadow: true });
    for (let a = 0; a < 2; a++) for (let c = 0; c < 3; c++) this._inst(ch, GeoLib.bulb, M.tl[a][c], bulbs[a][c], { receive: false });
    ch.parked = parked; CarPool.dirty = true;
    yield 'y5';
    if (ch.gp) for (let q = trees.length - 1; q >= 0; q--) if (Scenic.edgeDist(trees[q].x, trees[q].z) < 4.5) trees.splice(q, 1);   // v40 : rien sur l'allée du parc
    this.addTrees(ch, trees, true, plans.flatMap(p => p.blds));
    yield 'y6';
    yield 'asm2';
    this.flushDoors(ch);
    this._inst(ch, GeoLib.gable, M.roofInst, roofs, { shadow: true, cy: 10 });
    if (roofsO.length) this._inst(ch, GeoLib.gableOpen, M.roofInst, roofsO, { shadow: true, cy: 10 });
    if (hipsC.length) this._inst(ch, GeoLib.hip, M.roofInst, hipsC, { shadow: true, cy: 10 });
    if (mansC.length) this._inst(ch, GeoLib.mansard, M.roofInst, mansC, { shadow: true, cy: 10 });
    this._inst(ch, GeoLib.ac, M.metalLight, acs, { cy: 100, r: 320 });
    this._inst(ch, GeoLib.antenna, M.metal, ants, { cy: 200, r: 400 });
    this._inst(ch, GeoLib.unitBox, M.hedge, hedges);
    Foliage.flush(ch, this, lod);   // v30 : touffes de feuilles sur les haies et les massifs
    this._inst(ch, GeoLib.bench, M.bench, benches);
    ch.furn = {
      hydrant: this._inst(ch, GeoLib.hydrant, M.hydrant, F.hydrant, { shadow: true }),
      bin: this._inst(ch, GeoLib.bin, M.bin, F.bin, { shadow: true }),
    };
    ch.furn.meter = this._inst(ch, GeoLib.meter, M.metalLight, F.meter);
    yield 'asm3';
    const n0 = ch.group.children.length;
    this._inst(ch, GeoLib.shelterFrame, M.metal, F.shelter, { shadow: true });
    this._inst(ch, GeoLib.shelterGlass, M.shelterGlass, F.shelter, { receive: false });
    this._inst(ch, GeoLib.shelterAd, M.shelterAd, F.shelter, { receive: false });
    this._inst(ch, GeoLib.busSign, M.busSign, F.busSign);
    this._inst(ch, GeoLib.nameSign, M.nameSign, F.nameSign);
    this._inst(ch, GeoLib.stopSign, M.stopSign, F.stopSign);
    this._inst(ch, GeoLib.signPole, M.metalLight, [...F.stopSign, ...F.busSign, ...F.nameSign]);
    this._inst(ch, GeoLib.manhole, M.manhole, F.manhole, { receive: true });
    this._inst(ch, GeoLib.drain, M.manhole, F.drain, { receive: true });
    this._inst(ch, GeoLib.arrowS, M.markWhite, F.arrowS);
    this._inst(ch, GeoLib.arrowL, M.markWhite, F.arrowL);
    this._inst(ch, GeoLib.mastArm, M.darkPlastic, F.mast.filter(m => m[3] !== 0), { shadow: true });
    this._inst(ch, GeoLib.mastPole, M.darkPlastic, F.mast.filter(m => m[3] !== 0).map(m => [m[0], m[1], m[2], 1, 1, 1, 0]), { shadow: true });
    this._inst(ch, GeoLib.signalHead, M.darkPlastic, F.mast.filter(m => m[3] === 0).map(m => [m[0], m[1], m[2], 1, 1, 1, m[6]]));
    yield 'asm4';
    CityLib.flush(this, ch, C);
    yield 'fl';
    AW.dezfight(); yield 'dzA';
    { const ag = AW.build(); if (ag) this._mesh(ch, ag, M.arch, true); }
    yield 'asm5';
    { const bLo = this._inst(ch, GeoLib.balcony, M.arch, balc, { shadow: true });
      if (bLo) {   // balcons détaillés : mêmes instances (matrices et couleurs partagées), affichés seulement tout près
        const bHi = new THREE.InstancedMesh(GeoLib.balconyHi, M.arch, bLo.count); bHi.instanceMatrix = bLo.instanceMatrix; bHi.instanceColor = bLo.instanceColor;
        bHi.geometry = GeoLib.balconyHi.clone(); bHi.geometry.boundingSphere = bLo.geometry.boundingSphere.clone(); bHi._ownGeo = true; bHi.castShadow = true; bHi.receiveShadow = true; bHi.visible = false; ch.group.add(bHi); ch.balc = [bHi, bLo]; }
      this._inst(ch, GeoLib.unitBox, M.instColor, sills, { shadow: false, cy: 15 }); }
    ch.detail = [ch.furn.hydrant, ch.furn.bin, ch.furn.meter, ...ch.group.children.slice(n0)].filter(m => m && !(ch.balc && ch.balc.includes(m)));
    this._inst(ch, GeoLib.awning, M.awning, F.awning, { shadow: true });
    this._inst(ch, GeoLib.mailbox, M.mailbox, F.mailbox);
    this._inst(ch, GeoLib.bbFrame, M.metal, F.bbFrame, { shadow: true, cy: 50, r: 300 });
    for (let k = 0; k < 4; k++) this._inst(ch, GeoLib.billboard[k], M.billboard, bills[k], { receive: false, cy: 50, r: 300 });
    this._inst(ch, GeoLib.container, M.instColor, containers, { shadow: true });
    this._inst(ch, GeoLib.tank, M.metalLight, tanks, { shadow: true });
  },
  /* même chose, par tranches (campagne : plusieurs centaines d'arbres par secteur) */
  *addTreesGen(ch, trees, full, blds) {
    if (Scenic.ready) { const bb = Scenic.box, x0 = ch.cx * CHUNK, z0 = ch.cz * CHUNK; if (x0 + CHUNK > bb[0] && x0 < bb[2] && z0 + CHUNK > bb[1] && z0 < bb[3]) for (let q = trees.length - 1; q >= 0; q--) if (Scenic.edgeDist(trees[q].x, trees[q].z) < 4.5) trees.splice(q, 1); }   // v40
    if (!trees.length) ch.flora = [];
    for (let a = 0; a < trees.length; a += 45) { this._treePart(ch, trees.slice(a, a + 45), full, blds, a === 0); yield 'trees'; }
    ch._seen = null;
  },
  _treePart(ch, trees, full, blds, first) {
    if (first) { ch.flora = []; ch._seen = []; }
    if (!Flora.ready) return;
    const seen = ch._seen;
    for (const t of trees) {
      const kind = t.kind || (t.c ? 'con' : 'dec');
      const v = Flora.vars[Flora.pick(kind, t.use || 'nature', t.x, t.z, t.wantH).idx];
      const f = Flora.fit(v, t.x, t.z, t.y, t.s, { overhang: t.over !== undefined ? t.over : 0.6, blds });
      if (!f) continue;
      let clash = false; for (const o of seen) if (Math.abs(o.x - f.x) < 1.6 && Math.abs(o.z - f.z) < 1.6) { clash = true; break; }
      if (clash) continue; seen.push(f);
      ch.flora.push(Flora.bake(f));
      if (full && v.kind !== 'bush') { const r = Math.max(0.2, v.trunkR * f.s); this.col(ch, f.x - r, f.z - r, f.x + r, f.z + r, f.y - 1, f.y + 4, 'tree'); }
    }
  },
  addTrees(ch, trees, full, blds) {
    ch.flora = [];
    if (!Flora.ready) return;
    const seen = [];
    for (const t of trees) {
      const kind = t.kind || (t.c ? 'con' : 'dec');
      const v = Flora.vars[Flora.pick(kind, t.use || 'nature', t.x, t.z, t.wantH).idx];
      const f = Flora.fit(v, t.x, t.z, t.y, t.s, { overhang: t.over !== undefined ? t.over : 0.6, blds });
      if (!f) continue;
      // pas deux troncs trop proches
      let clash = false; for (const o of seen) if (Math.abs(o.x - f.x) < 1.6 && Math.abs(o.z - f.z) < 1.6) { clash = true; break; }
      if (clash) continue; seen.push(f);
      ch.flora.push(Flora.bake(f));
      if (full && v.kind !== 'bush') { const r = Math.max(0.2, v.trunkR * f.s); this.col(ch, f.x - r, f.z - r, f.x + r, f.z + r, f.y - 1, f.y + 4, 'tree'); }
    }
  },
  addDoor(ch, b, baseY) {
    const a = b.acc, f = a.face;
    const nx = [1, -1, 0, 0][f], nz = [0, 0, 1, -1][f];
    const along = (f === 2 || f === 3);
    const glass = a.kind === 'shop' || a.kind === 'lobby' || a.kind === 'office' || a.kind === 'station' || a.kind === 'terminal' || a.kind === 'ferry' || (INT_COMMERCE.has(a.kind) && a.kind !== 'club');
    const dw = glass ? 2.4 : 1.2;
    // parties fixes regroupées par secteur (un appel de dessin par matériau)
    const DG = ch._doorGeo || (ch._doorGeo = { frame: [], ring: [] });
    // ouverture sombre (vestibule) devant le mur, puis vantaux animés : battant en bois ou portes vitrées coulissantes
    DG.frame.push(bx(along ? dw + 0.5 : 0.2, 0.25, along ? 0.2 : dw + 0.5, a.x + nx * 0.08, baseY + 2.45, a.z + nz * 0.08));
    DG.frame.push(bx(along ? dw + 0.12 : 0.03, 2.35, along ? 0.03 : dw + 0.12, a.x + nx * 0.021, baseY + 1.175, a.z + nz * 0.021));   // entre le cadre et le panneau de la porte dessinée (6 mm de chaque côté) la porte dessinée sur la façade (pas de scintillement)
    const ry = [Math.PI / 2, -Math.PI / 2, 0, Math.PI][f], door = new THREE.Group();
    door.position.set(a.x + nx * 0.05, baseY, a.z + nz * 0.05); door.rotation.y = ry;
    const leaves = [];
    if (glass) {
      for (const sgn of [-1, 1]) { const m = new THREE.Mesh(GeoLib.doorGlass || (GeoLib.doorGlass = bx(1.18, 2.3, 0.05, 0, 1.15, 0)), M.glassDoor); m.position.x = sgn * 0.6; door.add(m); leaves.push({ m, sgn, x0: sgn * 0.6 }); }
    } else {
      const hinge = new THREE.Group(); hinge.position.x = -dw / 2 + 0.03; door.add(hinge);
      const m = new THREE.Mesh(GeoLib.doorLeaf || (GeoLib.doorLeaf = mergeGeos([bx(1.12, 2.28, 0.06, 0.56, 1.14, 0), bx(0.04, 0.04, 0.12, 0.98, 1.0, 0.05)])), M.door); hinge.add(m); leaves.push({ hinge });
    }
    ch.group.add(door);
    const mx = a.x + nx * 1.9, mz = a.z + nz * 1.9;
    DG.ring.push(GeoLib.marker.clone().translate(mx, baseY + 0.04, mz));
    const dia = new THREE.Mesh(GeoLib.diamond, M.marker); dia.position.set(mx, baseY + 1.5, mz); dia.userData.spin = true; ch.group.add(dia);
    ch.doors.push({ x: mx, z: mz, y: baseY, b, face: f, dia, grp: door, ax: a.x + nx * 0.6, az: a.z + nz * 0.6, leaves, glass, open: 0 });
  },
  flushDoors(ch) {
    const DG = ch._doorGeo; if (!DG) return; ch._doorGeo = null;
    if (DG.frame.length) this._mesh(ch, mergeGeos(DG.frame), M.darkPlastic);
    if (DG.ring.length) this._mesh(ch, mergeGeos(DG.ring), M.marker, false, false);
  },
  addCanopy(ch, ex, R) {
    const y = CURB, hw = ex.w / 2, hd = ex.d / 2;
    const parts = [bx(ex.w, 0.6, ex.d, ex.x, y + ex.h + 0.3, ex.z)];
    const pil = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = ex.x + sx * (hw - 1), pz = ex.z + sz * (hd - 1);
      pil.push(bx(0.5, ex.h, 0.5, px, y + ex.h / 2, pz));
      this.col(ch, px - 0.3, pz - 0.3, px + 0.3, pz + 0.3, 0, ex.h, 'pole');
    }
    this._mesh(ch, mergeGeos(parts), M.canopy, true);
    this._mesh(ch, mergeGeos(pil), M.concrete, true);
    if (ex.gas) {
      const pumps = [];
      for (let k = -1; k <= 1; k += 2) for (let q = -1; q <= 1; q += 2) {
        const px = ex.x + k * hw * 0.45, pz = ex.z + q * hd * 0.3;
        pumps.push(bx(0.8, 1.7, 0.6, px, y + 0.85, pz));
        this.col(ch, px - 0.5, pz - 0.4, px + 0.5, pz + 0.4, 0, 1.7, 'pole');
      }
      this._mesh(ch, mergeGeos(pumps), M.metalLight, true);
      this._mesh(ch, mergeGeos([bx(ex.w + 0.1, 0.25, ex.d + 0.1, ex.x, y + ex.h + 0.15, ex.z)]), M.sign);
      const sx = ex.x + hw + 3, sz = ex.z - hd;
      this._mesh(ch, mergeGeos([bx(0.4, 7, 0.4, sx, y + 3.5, sz)]), M.metal, true);
      this._mesh(ch, mergeGeos([bx(2.6, 2.2, 0.4, sx, y + 7.5, sz)]), M.sign);
      this.col(ch, sx - 0.3, sz - 0.3, sx + 0.3, sz + 0.3, 0, 8, 'pole');
    }
  },

  /* ================= NATURE ================= */
  *nature(ch, x0, z0, lod) {
    const seg = lod ? 12 : 40, step = CHUNK / seg;
    const N = seg + 1;
    const hs = new Float32Array(N * N);
    for (let r = 0; r < N; r++) { for (let c = 0; c < N; c++) hs[r * N + c] = Scenic.meshClamp(x0 + c * step, z0 + r * step, World.terrainFlat(x0 + c * step, z0 + r * step), step); if ((r & 3) === 3) yield 't'; }
    const pos = new Float32Array(N * N * 3), col = new Float32Array(N * N * 3), uv = new Float32Array(N * N * 2);
    for (let r = 0; r < N; r++) { if ((r & 3) === 3) yield 'tc'; for (let c = 0; c < N; c++) {
      const i = r * N + c, h = hs[i];
      const hl = hs[r * N + Math.max(0, c - 1)], hr = hs[r * N + Math.min(seg, c + 1)], hu = hs[Math.max(0, r - 1) * N + c], hd = hs[Math.min(seg, r + 1) * N + c];
      const slope = Math.hypot(hr - hl, hd - hu) / (2 * step);
      const x = x0 + c * step, z = z0 + r * step;
      pos[i * 3] = x; pos[i * 3 + 1] = h; pos[i * 3 + 2] = z;
      uv[i * 2] = x / 10; uv[i * 2 + 1] = z / 10;
      terrainColor(x, z, h, slope, col, i * 3);
    } }
    const idx = [];
    const T = Scenic.tunBox, hole = T && x0 < T[2] && x0 + CHUNK > T[0] && z0 < T[3] && z0 + CHUNK > T[1];   // v28 : bouches du tunnel
    for (let r = 0; r < seg; r++) for (let c = 0; c < seg; c++) {
      const a = r * N + c, b = a + 1, d = a + N, e = d + 1;
      if (hole) {
        const cx = x0 + (c + 0.5) * step, cz = z0 + (r + 0.5) * step, o = step / 6;
        if (!Scenic.tunnelHole(cx - o, cz - o)) idx.push(a, d, b);
        if (!Scenic.tunnelHole(cx + o, cz + o)) idx.push(b, d, e);
        continue;
      }
      idx.push(a, d, b, b, d, e);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
    this._mesh(ch, g, M.terrain, false, true);
    yield 'y7';
    // routes
    const qA = new QuadBuilder(), qDt = new QuadBuilder(), qI = new QuadBuilder(), qH = new QuadBuilder();
    const rails = [], deck = [], posts = [];
    const sStep = lod ? 20 : 6;
    for (let ax = 0; ax < 2; ax++) {
      const lines = ax === 0 ? [ch.cx * 2, ch.cx * 2 + 1] : [ch.cz * 2, ch.cz * 2 + 1];
      const segs = ax === 0 ? [ch.cz * 2, ch.cz * 2 + 1] : [ch.cx * 2, ch.cx * 2 + 1];
      for (const line of lines) {
        if (!World.isMajor(line)) continue;
        const L0 = line * B;
        for (const k of segs) {
          yield 'y8';
          if (!World.segExists(line, k, ax)) continue;
          const mid = (k + 0.5) * B;
          const d = ax === 0 ? World.urb(L0, mid) : World.urb(mid, L0);
          const info = World.roadInfo(line, d);
          const w = info.w;
          const cutA = World.isMajor(k) ? World.interHalf(ax === 0 ? line : k, ax === 0 ? k : line) : 0;
          const cutB = World.isMajor(k + 1) ? World.interHalf(ax === 0 ? line : k + 1, ax === 0 ? k + 1 : line) : 0;
          const sA = k * B + cutA, sB = (k + 1) * B - cutB;
          const q = info.id === 'highway' ? qH : info.surf === 'dirt' ? qDt : qA;
          const uS = info.surf === 'dirt' ? w / 4 : 1;
          const n = Math.max(1, Math.ceil((sB - sA) / sStep));
          let prev = null;
          for (let t = 0; t <= n; t++) {
            const s = sA + (sB - sA) * t / n;
            const wx = ax === 0 ? L0 : s, wz = ax === 0 ? s : L0;
            const h = World.roadHeight(wx, wz) + 0.06;
            const gnd = World.terrainFlat(wx, wz);
            const cur = { s, h, bridge: h - gnd > 1.2, gnd };
            if (prev) {
              const onBridge = prev.bridge || cur.bridge;
              const qq = onBridge && q !== qH ? qA : q, uu = onBridge ? 1 : uS;
              const vs = info.surf === 'dirt' && !onBridge ? 6 : 16;
              if (ax === 0) qq.quad([L0 - w / 2, prev.h, prev.s], [L0 + w / 2, prev.h, prev.s], [L0 + w / 2, cur.h, cur.s], [L0 - w / 2, cur.h, cur.s], [0, prev.s / vs], [uu, prev.s / vs], [uu, cur.s / vs], [0, cur.s / vs]);
              else qq.quad([prev.s, prev.h, L0 + w / 2], [prev.s, prev.h, L0 - w / 2], [cur.s, cur.h, L0 - w / 2], [cur.s, cur.h, L0 + w / 2], [0, prev.s / vs], [uu, prev.s / vs], [uu, cur.s / vs], [0, cur.s / vs]);
              if ((prev.bridge || cur.bridge) && !lod) {
                const len = cur.s - prev.s, hm = (prev.h + cur.h) / 2, sm = (prev.s + cur.s) / 2;
                const slope = Math.atan2(cur.h - prev.h, len);
                for (const sg of [-1, 1]) {
                  const lat = L0 + sg * (w / 2 + 0.15);
                  if (ax === 0) {
                    rails.push(bx(0.08, 0.3, len + 0.05, lat, hm + 0.85, sm, -slope));
                    this.col(ch, lat - 0.2, prev.s, lat + 0.2, cur.s, Math.min(prev.h, cur.h) - 0.5, Math.max(prev.h, cur.h) + 1.2, 'wall');
                  } else {
                    rails.push(bx(len + 0.05, 0.3, 0.08, sm, hm + 0.85, lat, 0, 0, slope));
                    this.col(ch, prev.s, lat - 0.2, cur.s, lat + 0.2, Math.min(prev.h, cur.h) - 0.5, Math.max(prev.h, cur.h) + 1.2, 'wall');
                  }
                  posts.push(ax === 0 ? bx(0.1, 1, 0.1, lat, prev.h + 0.5, prev.s) : bx(0.1, 1, 0.1, prev.s, prev.h + 0.5, lat));
                }
                deck.push(ax === 0 ? bx(w + 0.6, 0.9, len + 0.05, L0, hm - 0.5, sm, -slope) : bx(len + 0.05, 0.9, w + 0.6, sm, hm - 0.5, L0, 0, 0, slope));
                const ps = Math.round(sm / 24) * 24;
                if (ps >= prev.s && ps < cur.s && hm - cur.gnd > 2.5) {
                  const ph = hm - Math.min(prev.gnd, cur.gnd) + 2;
                  deck.push(ax === 0 ? bx(1.4, ph, 1.4, L0, hm - ph / 2 - 0.8, ps) : bx(1.4, ph, 1.4, ps, hm - ph / 2 - 0.8, L0));
                }
              }
            }
            prev = cur;
          }
          // intersection (deux grands axes)
          if (ax === 0 && World.isMajor(k)) {
            const Z = k * B, hI = World.interHalf(line, k);
            if (Z >= z0 && Z < z0 + CHUNK) {
              const hh = World.roadHeight(L0, Z) + 0.07;
              qI.rect(L0 - hI, Z - hI, L0 + hI, Z + hI, hh, hI * 2 / 9, 9, true);
            }
          }
        }
      }
    }
    for (const [q, m] of [[qA, M.countryRoad], [qDt, M.dirtRoad], [qH, M.highway]]) { const gg = q.build(); if (gg) this._mesh(ch, gg, m, false, true); }
    const gi = qI.build(); if (gi) { if (!M.asphaltW) M.asphaltW = roadShader(std({ map: Tex.asphalt, roughness: 0.92 }), 'road'); this._mesh(ch, gi, M.asphaltW); }
    yield 'y8b';
    if (rails.length) this._mesh(ch, mergeGeos([...rails, ...posts]), M.rail, true);
    if (deck.length) this._mesh(ch, mergeGeos(deck), M.concrete, true);
    yield 'y9';
    // arbres
    const trees = [];
    const ts = 12.5 / Math.sqrt(Flora.q ? Flora.q.density : 1);
    const R = rng(Math.floor(hash2(ch.cx, ch.cz, 4242) * 4294967295));
    for (let x = x0 + ts / 2; x < x0 + CHUNK; x += ts) for (let z = z0 + ts / 2; z < z0 + CHUNK; z += ts) {
      const tx = x + (R() - 0.5) * ts * 0.9, tz = z + (R() - 0.5) * ts * 0.9;
      const F = fbm(tx / 600, tz / 600, 3, 51);
      const p = smooth(-0.02, 0.22, F) * 0.92 + 0.025;
      if (R() > p) continue;
      const X = Math.round(tx / REGION) * REGION, Z = Math.round(tz / REGION) * REGION;
      if (Math.abs(tx - X) < 9 || Math.abs(tz - Z) < 9) continue;
      if (World.urb(tx, tz) < S_EDGE + 25 || Hub.excl(tx, tz, 25) || Scenic.edgeDist(tx, tz) < 6) continue;   // v40 : routes courbes
      const h = World.terrainFlat(tx, tz);
      if (h < WATER + 1.2 || h > 980) continue;
      const conifer = h > 60 || vnoise(tx / 400, tz / 400, 88) > 0.25;
      if (h > 600 && R() > 1 - smooth(980, 600, h)) continue;   // forêt plus clairsemée vers la limite des arbres
      trees.push({ x: tx, z: tz, y: h - 0.15, s: 0.75 + R() * 0.5, kind: R() < 0.07 ? 'bush' : (conifer ? 'con' : 'dec'), use: 'nature', over: 0.5 });
    }
    yield 'y10';
    yield* Rural.warm(x0, z0, x0 + CHUNK, z0 + CHUNK);   // sites de carrefour, un par tranche
    Rural.items(x0, z0, x0 + CHUNK, z0 + CHUNK);   // préparé ici (tranche séparée)
    yield 'y11';
    // fermes
    for (let i = ch.cx * 2; i < ch.cx * 2 + 2; i++) for (let j = ch.cz * 2; j < ch.cz * 2 + 2; j++) {
      const farm = World.farmAt(i, j); if (!farm) continue;
      const roofs = [];
      const m = makeInstanced(GeoLib.unitBox, M.bld[3], 1, farm[0].x, 20, farm[0].z, 80);
      const m2 = makeInstanced(GeoLib.unitBox, M.bld[4], 1, farm[1].x, 20, farm[1].z, 80);
      farm.forEach((b, k) => {
        const mm = k === 0 ? m : m2;
        setInst(mm, 0, b.x, b.base - 0.5, b.z, b.w, b.h + 0.65, b.d); mm.setColorAt(0, _col.setHex(b.col));
        const rh = Math.min(b.w, b.d) * 0.36;
        if (b.w >= b.d) roofs.push([b.x, b.base + b.h + 0.15, b.z, b.w + 0.8, rh, b.d + 0.8, 0, b.roofCol]);
        else roofs.push([b.x, b.base + b.h + 0.15, b.z, b.d + 0.8, rh, b.w + 0.8, Math.PI / 2, b.roofCol]);
        this.col(ch, b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2, b.base - 2, b.base + b.h, 'bld', { b });
        for (let q = trees.length - 1; q >= 0; q--) if (Math.abs(trees[q].x - b.x) < b.w / 2 + 4 && Math.abs(trees[q].z - b.z) < b.d / 2 + 4) trees.splice(q, 1);
      });
      farm.forEach((b, k) => { const mm = k === 0 ? m : m2; const F = Arch.facade(b); mm.geometry.setAttribute('aShop', new THREE.InstancedBufferAttribute(new Float32Array([0]), 1)); mm.geometry.setAttribute('aVar', new THREE.InstancedBufferAttribute(new Float32Array([F.pack, F.seed]), 2)); });
      for (const mm of [m, m2]) { mm.instanceMatrix.needsUpdate = true; mm.instanceColor.needsUpdate = true; fitInstanced(mm); mm.castShadow = true; mm.receiveShadow = true; ch.group.add(mm); }
      this._inst(ch, GeoLib.gable, M.roofInst, roofs, { shadow: true });
      if (!lod) { this.addDoor(ch, farm[0], farm[0].base); this.flushDoors(ch); const FW = new RuralWriter(); for (const fb of farm) Arch.building(FW, null, fb, null); const fg = FW.build(); if (fg) this._mesh(ch, fg, M.arch, true); }
      ch.pois.push({ x: farm[0].x, z: farm[0].z, t: 'farm' });
    }
    // campagne détaillée : petites routes, champs, clôtures, haies, animaux, lignes électriques, maisons, hameaux, commerces
    yield* Rural.build(ch, x0, z0, lod, R, trees, this);
    yield* Coast.build(ch, x0, z0, lod, R, trees, this);
    yield* HubB.build(ch, x0, z0, lod, this, trees);   // v39 : aéroport, port, zone industrielle
    yield* this.addTreesGen(ch, trees, !lod, null);
    if (!lod) {
      const rocks = [];
      const mk = Massif.mask(x0 + CHUNK / 2, z0 + CHUNK / 2), nRock = 14 + Math.round(30 * mk);   // v29 : plus de rochers dans le massif
      for (let k = 0; k < nRock; k++) {
        const x = x0 + R() * CHUNK, z = z0 + R() * CHUNK;
        const h = World.terrainFlat(x, z);
        if (h < (mk > 0.3 ? 30 : 70) || h > (mk > 0.3 ? 700 : 200)) continue;
        if (Scenic.edgeDist(x, z) < 6) continue;
        if (Hub.excl(x, z, 20)) continue;
        const X = Math.round(x / REGION) * REGION, Z = Math.round(z / REGION) * REGION;
        if (Math.abs(x - X) < 10 || Math.abs(z - Z) < 10) continue;
        const s = 1 + R() * 2.5;
        rocks.push([x, h - s * 0.3, z, s, s * 0.7, s * 1.2, R() * 6]);
        this.col(ch, x - s * 0.8, z - s * 0.8, x + s * 0.8, z + s * 0.8, h - 2, h + s * 0.5, 'tree');
      }
      this._inst(ch, GeoLib.rock, M.rock, rocks, { shadow: true, cy: 100, r: 300 });
    }
  },
};

/* ------------------------- terrain lointain + eau ------------------------- */
const FarTerrain = {
  meshes: [], cur: 0, cx: null, cz: null, size: 9600, seg: 150, job: null, stats: { sliceMax: 0, swaps: 0 },
  init(scene) {
    const N = this.seg + 1;
    const idx = [];
    for (let r = 0; r < this.seg; r++) for (let c = 0; c < this.seg; c++) { const a = r * N + c, b = a + 1, d = a + N, e = d + 1; idx.push(a, d, b, b, d, e); }
    const index = new THREE.BufferAttribute(new Uint32Array(idx), 1);
    for (let k = 0; k < 2; k++) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * N * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * N * 3), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * N * 3), 3));
      g.setIndex(index);
      const m = new THREE.Mesh(g, M.far); m.frustumCulled = false; m.receiveShadow = false; m.visible = false;
      scene.add(m); this.meshes.push(m);
    }
    this.hs = new Float32Array(N * N);
  },
  get mesh() { return this.meshes[this.cur]; },
  /* le relief lointain est recalculé en arrière-plan (quelques lignes par image) dans le second tampon, puis échangé */
  update(px, pz, force) {
    const cx = Math.round(px / REGION) * REGION, cz = Math.round(pz / REGION) * REGION;
    if ((cx !== this.cx || cz !== this.cz) && (!this.job || this.job.cx !== cx || this.job.cz !== cz)) this.job = { cx, cz, row: 0, pass: 0 };
    if (!this.job) return;
    const t0 = performance.now(), budget = force ? 1e9 : 1.5;
    const N = this.seg + 1, st = this.size / this.seg, h0 = -this.size / 2, J = this.job, hs = this.hs;
    const back = this.meshes[1 - this.cur].geometry, p = back.attributes.position.array, n = back.attributes.normal.array, c = back.attributes.color.array;
    while (performance.now() - t0 < budget) {
      const r = J.row;
      if (J.pass === 0) {
        for (let q = 0; q < N; q++) { const x = J.cx + h0 + q * st, z = J.cz + h0 + r * st; hs[r * N + q] = Scenic.meshClamp(x, z, World.terrainFlat(x, z), st); }
      } else {
        for (let q = 0; q < N; q++) {
          const i = r * N + q, x = J.cx + h0 + q * st, z = J.cz + h0 + r * st, h = hs[i];
          const d = World.urb(x, z), inside = d < S_EDGE;
          const hl = hs[r * N + Math.max(0, q - 1)], hr = hs[r * N + Math.min(this.seg, q + 1)], hu = hs[Math.max(0, r - 1) * N + q], hd = hs[Math.min(this.seg, r + 1) * N + q];
          p[i * 3] = x; p[i * 3 + 2] = z;   // v28 : plus enfoncé sur les pentes (sinon il perce le relief détaillé)
          p[i * 3 + 1] = h - (inside ? 0.4 : 3.2 + h * 0.01 + 0.3 * Math.max(Math.abs(hl - h), Math.abs(hr - h), Math.abs(hu - h), Math.abs(hd - h)));
          let nx = hl - hr, ny = 2 * st, nz = hu - hd; const L = Math.hypot(nx, ny, nz); n[i * 3] = nx / L; n[i * 3 + 1] = ny / L; n[i * 3 + 2] = nz / L;
          if (inside) { const k = d < CITY_R ? 0.36 : 0.33; c[i * 3] = k * k; c[i * 3 + 1] = (k + (d < CITY_R ? 0 : 0.05)) ** 2; c[i * 3 + 2] = (k - (d < CITY_R ? 0 : 0.04)) ** 2; }
          else terrainColor(x, z, h, Math.hypot(hr - h, hd - h) / st, c, i * 3);
        }
      }
      J.row++;
      if (J.row >= N) { J.row = 0; J.pass++; }
      if (J.pass >= 2) {
        back.attributes.position.needsUpdate = true; back.attributes.normal.needsUpdate = true; back.attributes.color.needsUpdate = true;
        this.meshes[1 - this.cur].visible = true; this.meshes[this.cur].visible = false; this.cur = 1 - this.cur;
        this.cx = J.cx; this.cz = J.cz; this.job = null; this.stats.swaps++;
        break;
      }
    }
    this.stats.sliceMax = Math.max(this.stats.sliceMax, performance.now() - t0);
  },
};
const Water = {
  mesh: null,
  init(scene) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), M.water);
    this.mesh.position.y = WATER; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    scene.add(this.mesh);
    this.shoreTex();
  },
  /* v38 : carte de la distance au rivage (384 × 384 sur 18 km, calculée une fois) : couleur selon la profondeur
     (turquoise sur les hauts-fonds, bleu profond au large), eau plus transparente au bord, écume et rouleaux sur la plage,
     lacs de l'intérieur plus sombres et sans écume */
  shoreTex() {
    const N = 448, X0 = -8500, Z0 = -9500, S = 21000, d = new Uint8Array(N * N);   // v39 : étendu au sud (zone portuaire et aéroportuaire)
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + (i + 0.5) * S / N, z = Z0 + (j + 0.5) * S / N; let sv = World.shoreS(x, z); if (Hub.near(x, z) && Hub.basinSD(x, z) < 40 && Hub.landSD(x, z) < 0) sv = Math.max(sv, 170);   /* bassins : eau calme, sans écume contre les quais */ const v = (sv + 60) / 520; d[j * N + i] = Math.max(0, Math.min(255, Math.round(v * 255))); }
    const T = new THREE.DataTexture(d, N, N, THREE.LuminanceFormat, THREE.UnsignedByteType); T.magFilter = T.minFilter = THREE.LinearFilter; T.needsUpdate = true;
    const m = M.water, U2 = { uShore: { value: T }, uShoreB: { value: new THREE.Vector3(X0, Z0, S) }, uTime: U.time };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U2);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWw;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWw; uniform sampler2D uShore; uniform vec3 uShoreB; uniform float uTime; float wFoam = 0.0;
        float wh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1.0, 0.0)), f.x), mix(wh(i + vec2(0.0, 1.0)), wh(i + vec2(1.0, 1.0)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float sh = texture2D(uShore, (vWw.xz - uShoreB.xy) / uShoreB.z).r, s = sh * 520.0 - 60.0;
          float lake = 1.0 - smoothstep(-40.0, -12.0, s);
          vec3 sea = mix(vec3(0.07, 0.27, 0.27), vec3(0.016, 0.095, 0.13), smoothstep(5.0, 140.0, s));
          sea = mix(sea, vec3(0.006, 0.032, 0.065), smoothstep(140.0, 450.0, s));
          diffuseColor.rgb = mix(sea, vec3(0.035, 0.075, 0.07), lake);
          vec2 w = vWw.xz;
          float ns = wn(w * 0.02 + vec2(uTime * 0.02, 0.0));
          float lines = smoothstep(0.82, 0.97, sin(s * 0.11 - uTime * 0.9 + ns * 5.0)) * (1.0 - smoothstep(10.0, 75.0, s));
          float shore = (1.0 - smoothstep(4.0, 22.0, s)) * (0.55 + 0.45 * wn(w * 0.18 + uTime * 0.25));
          wFoam = clamp(max(shore, lines * 0.75) * (0.55 + 0.45 * wn(w * 0.7 - uTime * 0.1)), 0.0, 1.0) * (1.0 - lake);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.93), wFoam);
          diffuseColor.a = max(mix(diffuseColor.a, 0.6, (1.0 - smoothstep(6.0, 60.0, s)) * (1.0 - lake)), wFoam);
        }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.7, wFoam);')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= mix(vec3(0.2, 0.28, 0.4), vec3(1.0), wFoam);');   // reflet du ciel atténué : la mer garde sa couleur bleue jusqu\'à l\'horizon
    };
    m.customProgramCacheKey = () => 'sea38';
  },
  update(px, pz, t) {
    const snap = 9000 / 220;
    this.mesh.position.x = Math.round(px / snap) * snap; this.mesh.position.z = Math.round(pz / snap) * snap;
    M.water.normalMap.offset.set(t * 0.004, t * 0.0025);
  },
};

const AWN_COLS = [0x8a2f35, 0x1f4e3a, 0x24324f, 0xb5543a, 0x2b2b2b, 0x6b5a3a, 0x3c6e8a, 0x7a2a5a];
