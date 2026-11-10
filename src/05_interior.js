/* =====================================================================
   Module 05 : intérieurs + déplacement à pied
   ===================================================================== */
const IM = {};
function initInteriorMaterials() {
  const s = (o) => std(o);
  IM.wood = s({ map: Tex.wood, color: 0xd9cbbd, roughness: 0.55 });
  IM.tiles = s({ map: Tex.tiles, roughness: 0.35 });
  IM.carpet = s({ map: Tex.carpet, roughness: 0.95 });
  IM.ceiling = s({ color: 0xf2f0ec, roughness: 0.95 });
  IM.white = s({ color: 0xeeeeea, roughness: 0.5 });
  IM.stone = s({ color: 0x3a3a3c, roughness: 0.25, metalness: 0.1 });
  IM.stoneLight = s({ color: 0x9a948c, roughness: 0.35 });
  // sol d'entrepôt : béton lissé avec joints de dilatation (avant : pierre sombre qui virait au noir)
  Tex.concreteFloor = canvasTex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, [150, 148, 142], 16, 131, 0.5);
    const R = rng(132); for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(${70 + R() * 30 | 0},${68 + R() * 30 | 0},${64 + R() * 30 | 0},${0.06 + R() * 0.08})`; g.beginPath(); g.ellipse(R() * w, R() * h, 8 + R() * 30, 5 + R() * 18, R() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(70,70,68,0.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 0.5); g.lineTo(w, 0.5); g.moveTo(0.5, 0); g.lineTo(0.5, h); g.stroke();
  });
  IM.concrete = s({ map: Tex.concreteFloor, roughness: 0.6 });
  // enduit des murs : grain très léger (aplats moins « plastique »)
  Tex.plaster = canvasTex(128, 128, (g, w, h) => noiseFill(g, w, h, [236, 236, 236], 9, 141, 0.8));
  IM.dark = s({ color: 0x1d1e20, roughness: 0.5 });
  IM.rack = s({ color: 0x2f5fa8, roughness: 0.5, metalness: 0.3 });
  IM.rackBeam = s({ color: 0xe0761f, roughness: 0.5, metalness: 0.3 });
  IM.metal = s({ color: 0xb9bdc1, roughness: 0.3, metalness: 0.9 });
  IM.woodDark = s({ color: 0x5a3c26, roughness: 0.55 });
  IM.woodLight = s({ color: 0xb08a5e, roughness: 0.6 });
  IM.fabric = [0x5b6b7a, 0x7a5040, 0x3f5a48, 0x8a8172, 0x2e3440, 0x8c3f4a].map(c => s({ color: c, roughness: 0.95 }));
  IM.screen = s({ color: 0x050607, roughness: 0.1, metalness: 0.5, emissive: 0x1a2a3a, emissiveIntensity: 0.6 });
  IM.plant = s({ color: 0x3d6b2e, roughness: 0.9, flatShading: true });
  IM.pot = s({ color: 0x8a5a3c, roughness: 0.8 });
  IM.glass = s({ color: 0x9fb8c4, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.25, depthWrite: false });
  IM.window = new THREE.MeshBasicMaterial({ color: 0xbfd8ee });
  IM.lampOn = new THREE.MeshBasicMaterial({ color: 0xfff1d6 });
  IM.fridge = s({ color: 0xdfe8ee, emissive: 0xcfe6ff, emissiveIntensity: 0.6, roughness: 0.2 });
  IM.products = [0xd13b3b, 0x2f6fd1, 0xf0c33a, 0x3aa65a, 0xf08a2a, 0x8a4ad1, 0xeeeeee].map(c => s({ color: c, roughness: 0.6 }));
  IM.crate = s({ color: 0x9a7348, roughness: 0.85 });
  IM.walls = [0xe9e4da, 0xdfe6e8, 0xe8dccb, 0xd9e2d3, 0xf0ebe3, 0xe6d6d0].map(c => s({ map: Tex.plaster, color: c, roughness: 0.92 }));
  // reflets intérieurs : petite carte d'environnement « pièce claire » (sans elle, le métal et le carrelage paraissent noirs)
  IM.env = makeRoomCube();
  IM.marker = M.marker;
  IM.canvas = [0x2f5d8a, 0xc97b3a, 0x6a8a4a, 0xd8c08a, 0x8a3a4a, 0x3a3a5a, 0xe0d0b0].map(c => s({ color: c, roughness: 0.8 }));
  IM.frameGold = s({ color: 0xb8964a, roughness: 0.4, metalness: 0.6 });
  IM.ceramic = s({ color: 0xf4f1ea, roughness: 0.25 });
  IM.bottle = s({ color: 0x3a6a4a, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.8 });
  IM.flower = [0xd84a5a, 0xf0c040, 0xe8e0f0, 0xb050c0].map(c => s({ color: c, roughness: 0.8 }));
  IM.shade = s({ color: 0xf0e6cf, roughness: 0.9, emissive: 0xffe0b0, emissiveIntensity: 0.25 });
}

class Kit {
  constructor() { this.groups = new Map(); this.cols = []; }
  box(mat, w, h, d, x, y, z, ry = 0, collide = false) {
    let g = this.groups.get(mat); if (!g) { g = []; this.groups.set(mat, g); } g.push(bx(w, h, d, x, y, z, 0, ry));
    if (collide) {
      const rot = Math.abs(Math.sin(ry)) > 0.5; const hw = (rot ? d : w) / 2, hd = (rot ? w : d) / 2;
      this.cols.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd, y0: y - h / 2, y1: y + h / 2, type: 'wall' });
    }
  }
  geo(mat, g) { let a = this.groups.get(mat); if (!a) { a = []; this.groups.set(mat, a); } a.push(g); }
  /* objet orienté : origine (ox,oz), rotation ry ; coordonnées locales */
  obj(ox, oz, ry, y0 = 0) {
    const c = Math.cos(ry), s = Math.sin(ry);
    return (mat, w, h, d, lx, ly, lz, collide = false) => this.box(mat, w, h, d, ox + lx * c + lz * s, y0 + ly, oz - lx * s + lz * c, ry, collide);
  }
  /* petit objet répété (articles en rayon, vaisselle…) : rendu instancié, un appel de dessin par modèle */
  inst(name, x, y, z, ry, sx, sy, sz) {
    if (this.zone) name = name + '|' + this.zone;   // v39 : objets regroupés par zone (masqués quand le joueur est loin)
    let L = (this.insts || (this.insts = new Map())).get(name); if (!L) this.insts.set(name, L = []);
    L.push(x, y, z, ry, sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
  }
  build(scene) {
    if (this.insts) for (const [key, L] of this.insts) {
      const [name, zone] = key.split('|');
      const g = PropLib.geo(name); if (!g) continue;
      const n = L.length / 7, m = new THREE.InstancedMesh(g, PropLib.mat(name, IM.prop), n), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
      for (let k = 0; k < n; k++) { const o = k * 7; Q.setFromAxisAngle(Y, L[o + 3]); M4.compose(P.set(L[o], L[o + 1], L[o + 2]), Q, S.set(L[o + 4], L[o + 5], L[o + 6])); m.setMatrixAt(k, M4); }
      m.instanceMatrix.needsUpdate = true; m.userData.prop = true; m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; if (zone) { m.userData.zone = zone; (this.zoneMeshes || (this.zoneMeshes = [])).push(m); } scene.add(m);
    }
    for (const [mat, list] of this.groups) {
      let g = mergeGeos(list);
      if (mat === IM.wood || mat === IM.tiles || mat === IM.carpet || mat === IM.concrete) g = worldUV(g, mat === IM.concrete ? 4 : 2.2);
      else if (IM.walls.includes(mat)) g = worldUV(g, 1.6);
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = mat !== IM.ceiling && mat !== IM.window && mat !== IM.lampOn; scene.add(m);
    }
  }
}

const Interior = {
  cache: new Map(), cur: null,
  get(b) {
    let it = this.cache.get(b.id);
    if (!it) {
      it = this.generate(b);
      this.cache.set(b.id, it);
      if (this.cache.size > 6) { const k = this.cache.keys().next().value; if (k !== b.id) { this.dispose(this.cache.get(k)); this.cache.delete(k); } }
    }
    return it;
  },
  dispose(it) { it.scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh) o.geometry.dispose(); else if (o.userData.prop && o.dispose) o.dispose(); }); },   // géométries des objets CC0 partagées (cache PropLib) : seules les matrices d'instances sont libérées
  generate(b) {
    if (b.acc.kind === 'terminal' && typeof Terminal !== 'undefined') return Terminal.generate(b);   // v39 : aérogare
    if (b.acc.kind === 'ferry' && typeof Terminal !== 'undefined') return Terminal.ferry(b);        // v39 : gare maritime
    const R = rng(b.acc.seed || 1);
    const kind = b.acc.kind === 'apart' ? 'house' : b.acc.kind === 'office' ? 'lobby' : b.acc.kind;   // appartement : plan d'une maison de plain-pied
    const COM = INT_COMMERCE.has(kind);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0b0d); scene.environment = IM.env;
    const kit = new Kit();
    const it = { scene, kit, colliders: kit.cols, doors: [], lights: [], kind, b, anims: [], spots2: null, stairs: null, upper: null, H: 2.85, title: '', spots: { sit: [], stand: [], loops: [], chat: [] } };
    // v36 : maisons et appartements : un style (moderne, scandinave, industriel, classique), une palette, parfois le plan inversé
    const home = (kind === 'house' || kind === 'house2') && typeof HomeStyle !== 'undefined';
    const restore = home ? HomeStyle.apply(it.style = HomeStyle.pick((typeof Furni !== 'undefined' && Furni.seedFor(b)) || b.acc.seed)) : null;   // v56 : style choisi par le propriétaire
    if (home) it.mirror = it.style.R() < 0.5;
    const root = it.mirror ? new THREE.Group() : scene; if (it.mirror) { root.scale.x = -1; scene.add(root); }
    const wallMat = kind === 'club' ? IM.clubWall : home ? it.style.wall : pick(R, IM.walls);
    it.spots.dance = [];
    const fp = Math.min(b.w, b.d), lp = Math.max(b.w, b.d);
    let W, D;
    if (kind === 'house' || kind === 'house2') { W = clamp(Math.max(b.w, b.d), 9, 15); D = clamp(Math.min(b.w, b.d), 8, 12); }
    else if (kind === 'shop') { W = clamp(lp, 14, 26); D = clamp(fp, 10, 18); }
    else if (kind === 'warehouse') { W = clamp(lp, 22, 40); D = clamp(fp, 16, 28); }
    else if (kind === 'station') { W = clamp(lp, 21, 26); D = clamp(fp, 15, 18); }
    else if (kind === 'club') { W = clamp(lp, 20, 28); D = clamp(fp, 15, 20); }
    else if (kind === 'bank') { W = clamp(lp, 16, 22); D = clamp(fp, 12, 15); }
    else if (kind === 'resto') { W = clamp(lp, 14, 22); D = clamp(fp, 10, 14); }
    else if (kind === 'cafe' || kind === 'boutique') { W = clamp(lp, 12, 18); D = clamp(fp, 9, 12); }
    else if (kind === 'salon') { W = clamp(lp, 11, 15); D = clamp(fp, 8, 11); }
    else if (kind === 'gunshop') { W = clamp(lp, 14, 20); D = 19; }   // v47 : magasin devant, stand de tir de 9 m au fond
    else { W = clamp(lp, 16, 24); D = clamp(fp, 12, 16); }
    it.W = W; it.D = D;
    const H = kind === 'warehouse' ? 7 : kind === 'shop' ? 3.6 : kind === 'lobby' ? 3.6 : kind === 'station' ? 3.4 : kind === 'club' ? 4.6 : COM ? 3.3 : kind === 'house' && home ? it.style.H : 2.85;
    it.H = H;
    const exitX = kind === 'house' ? -W / 2 + W * 0.45 : kind === 'house2' ? -W / 2 + W * 0.3 : 0;
    it.exit = { x: exitX, z: -D / 2 + 0.9 };
    it.spawn = { x: exitX, z: -D / 2 + 1.6, yaw: 0 };
    const two = kind === 'house2' || kind === 'lobby';
    // sols et plafonds
    const floorMat = (kind === 'shop' || kind === 'lobby' || kind === 'station' || kind === 'bank' || kind === 'salon') ? IM.tiles : kind === 'warehouse' ? IM.concrete : kind === 'club' ? IM.clubFloor : IM.wood;
    kit.box(floorMat, W, 0.1, D, 0, -0.05, 0);
    if (!two) kit.box(kind === 'club' ? IM.dark : IM.ceiling, W, 0.1, D, 0, H + 0.05, 0);
    // fenêtres et murs extérieurs
    const winSet = (len, avoid) => { const o = []; const n = Math.max(1, Math.floor(len / 3.4)); for (let k = 0; k < n; k++) { const c = -len / 2 + (k + 0.5) * len / n; if (avoid === undefined || Math.abs(c - avoid) > 1.6) o.push({ c, w: 1.3, type: 'window' }); } return o; };
    const glassFront = kind === 'shop' || kind === 'lobby' || kind === 'station' || (COM && kind !== 'club');
    const frontOps = glassFront ? [{ c: exitX, w: 2.2, type: 'exit' }, { c: -W / 4 - 0.8, w: W / 2 - 3.6, type: 'window', sill: 0.3, top: H - 0.4 }, { c: W / 4 + 0.8, w: W / 2 - 3.6, type: 'window', sill: 0.3, top: H - 0.4 }]
      : [{ c: exitX, w: 1.1, type: 'exit' }, ...winSet(W, exitX)];
    this.wall(it, wallMat, 'x', -D / 2, -W / 2, W / 2, H, 0, frontOps);
    const blind = kind === 'warehouse' || COM;   // commerces : murs pleins (comptoirs et étagères contre les murs)
    if (kind === 'club') frontOps.length = 1;
    this.wall(it, wallMat, 'x', D / 2, -W / 2, W / 2, H, 0, blind ? [] : winSet(W));
    this.wall(it, wallMat, 'z', -W / 2, -D / 2, D / 2, H, 0, blind ? [] : winSet(D));
    this.wall(it, wallMat, 'z', W / 2, -D / 2, D / 2, H, 0, blind ? [] : winSet(D));
    // porte de sortie
    const ed = new THREE.Mesh(bx(glassFront ? 2.1 : 1.0, 2.1, 0.06, exitX, 1.05, -D / 2 + 0.05), glassFront ? IM.glass : IM.woodDark); root.add(ed);
    const ring = new THREE.Mesh(GeoLib.marker, IM.marker); ring.position.set(exitX, 0.02, -D / 2 + 0.9); ring.scale.setScalar(0.6); root.add(ring);
    // agencement selon le type
    if (kind === 'house') this.layHouse(it, R, wallMat);
    else if (kind === 'house2') this.layHouse2(it, R, wallMat);
    else if (kind === 'shop') this.layShop(it, R);
    else if (kind === 'warehouse') this.layWarehouse(it, R);
    else if (kind === 'station') this.layStation(it, R, wallMat);
    else if (kind === 'lobby') this.layLobby(it, R, wallMat);
    else this['lay' + kind[0].toUpperCase() + kind.slice(1)](it, R, wallMat);
    if (!home && this.decorPublic) this.decorPublic(it, R);   // v37 : affiches, sortie, extincteur, plafond technique, plantes
    if (b.acc.kind === 'apart') it.title = 'Appartement';
    it.bed = kit._bed ? { x: kit._bed.x, z: kit._bed.z } : null;
    if (typeof Home !== 'undefined' && Home.is(b)) it.title = 'Ton studio — le lit permet de dormir et de sauvegarder';
    if (b.acc.kind === 'office') it.title = 'Bureaux';
    kit.build(root);
    for (const d of it.doors) root.add(d.pivot);
    if (it.mirror) this.mirrorData(it);
    if (restore) restore();
    this.addNPCs(it, R);
    // éclairage : nombre fixe de lumières (évite les recompilations)
    while (it.lights.length < 6) it.lights.push({ x: 0, y: -50, z: 0, i: 0 });
    // la première vraie lampe projette des ombres (meubles, cloisons) ; toujours une seule, pour un seul programme de shader
    const shIdx = Math.max(0, it.lights.findIndex(L => L.i !== 0));
    it.lights.slice(0, 6).forEach((L, li) => {
      const p = new THREE.PointLight(L.c || 0xffe3c0, (L.i === undefined ? 1.0 : L.i) * 1.7, L.r || 10, 1.6); p.position.set(L.x, L.y, L.z); scene.add(p); L.obj = p;
      if (li === shIdx) { p.castShadow = true; p.shadow.mapSize.set(512, 512); p.shadow.bias = -0.002; p.shadow.radius = 2; p.shadow.camera.near = 0.1; p.shadow.camera.far = 12; }
      if (L.i !== 0 && !L.c) { const f = new THREE.Mesh(cyl(0.22, 0.22, 0.04, 16, L.x, L.y + 0.28, L.z), IM.lampOn); scene.add(f); }
    });
    it.hemi = new THREE.HemisphereLight(0xdfe8f0, 0xb0a28e, 0.42); scene.add(it.hemi);
    if (it.setup) it.setup(it);
    return it;
  },
  /* v36 : plan inversé gauche-droite : la géométrie est retournée par le groupe parent (échelle -1),
     les données de jeu (collisions, places, sortie, escalier, portes, lampes) sont retournées ici */
  mirrorData(it) {
    for (const c of it.colliders) { const a = -c.maxX; c.maxX = -c.minX; c.minX = a; }
    const fl = (o) => { if (!o) return; o.x = -o.x; if (o.yaw !== undefined) o.yaw = -o.yaw; };
    fl(it.exit); fl(it.spawn); fl(it.bed);
    for (const k in it.spots) for (const o of it.spots[k]) { if (Array.isArray(o)) o.forEach(fl); else fl(o); }
    for (const L of it.lights) L.x = -L.x;
    for (const d of it.doors) d.cx = -d.cx;
    if (it.stairs) { const a = -it.stairs.x1; it.stairs.x1 = -it.stairs.x0; it.stairs.x0 = a; }
    if (it.upper && it.upper.hole) { const h = it.upper.hole, a = -h.x1; h.x1 = -h.x0; h.x0 = a; }
  },
  /* mur aligné : ax 'x' -> selon x à z=fixed ; ax 'z' -> selon z à x=fixed */
  wall(it, mat, ax, fixed, a0, a1, H, y0, ops = []) {
    const kit = it.kit, T = 0.15;
    const homey = it.kind === 'house' || it.kind === 'house2' || it.kind === 'lobby' || it.kind === 'station';
    const side = fixed > 0.01 ? -1 : 1, R2 = rng(Math.round((fixed + 31) * 977 + a0 * 13 + y0 * 7));
    const seg = (s0, s1, yb, yt) => {
      if (s1 - s0 < 0.02 || yt - yb < 0.02) return;
      const c = (s0 + s1) / 2, L = s1 - s0, h = yt - yb;
      if (ax === 'x') kit.box(mat, L, h, T, c, y0 + yb + h / 2, fixed, 0, true);
      else kit.box(mat, T, h, L, fixed, y0 + yb + h / 2, c, 0, true);
      if (yb === 0 && it.kind !== 'warehouse') {
        const pm = homey ? IM.white : IM.dark, o2 = side * (T / 2 + 0.008);
        for (const sd of (Math.abs(fixed) < Math.max(it.W, it.D) / 2 - 0.2 ? [1, -1] : [side])) { const oo = sd * (T / 2 + 0.008);
          if (ax === 'x') kit.box(pm, L, 0.09, 0.016, c, y0 + 0.045, fixed + oo); else kit.box(pm, 0.016, 0.09, L, fixed + oo, y0 + 0.045, c); }
        if (homey && yt >= H - 0.01) { if (ax === 'x') kit.box(IM.ceiling, L, 0.07, 0.05, c, y0 + H - 0.035, fixed + side * (T / 2 + 0.025)); else kit.box(IM.ceiling, 0.05, 0.07, L, fixed + side * (T / 2 + 0.025), y0 + H - 0.035, c); }
      }
      // tableau encadré sur un pan de mur plein assez large
      if (homey && yb === 0 && yt >= H - 0.01 && L > 1.7 && R2() < 0.55) {
        const fw = Math.min(1.1, L * 0.45), fh = fw * (0.65 + R2() * 0.3), fy = y0 + 1.55, off = side * (T / 2 + 0.025);
        const fr = R2() < 0.5 ? IM.frameGold : IM.woodDark, cv = IM.canvas[Math.floor(R2() * IM.canvas.length)];
        if (ax === 'x') { kit.box(fr, fw + 0.08, fh + 0.08, 0.03, c, fy, fixed + off); kit.box(cv, fw, fh, 0.02, c, fy, fixed + off + side * 0.012); }
        else { kit.box(fr, 0.03, fh + 0.08, fw + 0.08, fixed + off, fy, c); kit.box(cv, 0.02, fh, fw, fixed + off + side * 0.012, fy, c); }
      }
    };
    const list = ops.slice().sort((p, q) => p.c - q.c);
    let cur = a0;
    for (const o of list) {
      const s0 = Math.max(a0, o.c - o.w / 2), s1 = Math.min(a1, o.c + o.w / 2);
      seg(cur, s0, 0, H);
      if (o.type === 'window') {
        const sill = o.sill === undefined ? 0.9 : o.sill, top = o.top === undefined ? 2.15 : o.top;
        seg(s0, s1, 0, sill); seg(s0, s1, top, H);
        const c = (s0 + s1) / 2, L = s1 - s0, hh = top - sill;
        if (ax === 'x') kit.geo(IM.window, bx(L, hh, 0.02, c, y0 + sill + hh / 2, fixed + (fixed < 0 ? -0.05 : 0.05)));
        else kit.geo(IM.window, bx(0.02, hh, L, fixed + (fixed < 0 ? -0.05 : 0.05), y0 + sill + hh / 2, c));
        if (ax === 'x') kit.box(IM.white, L + 0.1, 0.05, 0.25, c, y0 + sill, fixed); else kit.box(IM.white, 0.25, 0.05, L + 0.1, fixed, y0 + sill, c);
        // rideaux de part et d'autre, tringle
        if (homey && sill > 0.5) {
          const cm = IM.fabric[Math.floor(R2() * IM.fabric.length)], ch2 = top - sill + 0.55, cy = y0 + top + 0.12 - ch2 / 2, off = side * (T / 2 + 0.06);
          for (const e of [-1, 1]) { const cc = c + e * (L / 2 + 0.12); if (ax === 'x') kit.box(cm, 0.32, ch2, 0.04, cc, cy, fixed + off); else kit.box(cm, 0.04, ch2, 0.32, fixed + off, cy, cc); }
          if (ax === 'x') kit.box(IM.metal, L + 0.9, 0.025, 0.025, c, y0 + top + 0.16, fixed + off); else kit.box(IM.metal, 0.025, 0.025, L + 0.9, fixed + off, y0 + top + 0.16, c);
        }
      } else {
        const top = o.top === undefined ? 2.15 : o.top;
        seg(s0, s1, top, H);
        if (o.type === 'door') this.swingDoor(it, ax, fixed, s0, s1, y0, top);
      }
      cur = s1;
    }
    seg(cur, a1, 0, H);
  },
  swingDoor(it, ax, fixed, s0, s1, y0, top) {
    const pivot = new THREE.Group();
    const w = s1 - s0 - 0.04;
    const panel = new THREE.Mesh(bx(w, top - 0.04, 0.05, w / 2, (top - 0.04) / 2, 0), IM.woodLight);
    const knob = new THREE.Mesh(sph(0.035, 8, 6, w - 0.12, 1.0, 0.05), IM.metal);
    pivot.add(panel, knob);
    if (ax === 'x') { pivot.position.set(s0 + 0.02, y0, fixed); }
    else { pivot.position.set(fixed, y0, s0 + 0.02); pivot.rotation.y = -Math.PI / 2; }
    it.doors.push({ pivot, base: pivot.rotation.y, open: 0, cx: ax === 'x' ? (s0 + s1) / 2 : fixed, cz: ax === 'x' ? fixed : (s0 + s1) / 2, y: y0 });
  },
  light(it, x, y, z, i = 1.0) { it.lights.push({ x, y: y - 0.3, z, i }); },
  armchair(kit, x, z, ry, R) {
    if (this.prop(kit, 'kf_armchair_pillows', x, 0, z, ry, { dim: [0.85, 0.82, 0.8], col: true })) return;
    const p = kit.obj(x, z, ry), f = pick(R, IM.fabric);
    p(f, 0.85, 0.4, 0.8, 0, 0.2, 0, true); p(f, 0.85, 0.55, 0.18, 0, 0.62, -0.33); p(f, 0.16, 0.3, 0.8, 0.36, 0.52, 0); p(f, 0.16, 0.3, 0.8, -0.36, 0.52, 0); p(f, 0.55, 0.12, 0.6, 0, 0.45, 0.04);
  },
  bookcase(kit, x, z, ry, R, y0 = 0) {
    const p = kit.obj(x, z, ry, y0), w = 1.2, h = 1.9, d = 0.34;
    p(IM.woodDark, w, h, 0.03, 0, h / 2, -d / 2 + 0.015, true);
    for (const e of [-1, 1]) p(IM.woodDark, 0.03, h, d, e * (w / 2 - 0.015), h / 2, 0);
    for (let k = 0; k <= 4; k++) p(IM.woodDark, w, 0.025, d, 0, 0.05 + k * 0.45, 0);
    if (PropLib.has('kf_book_set')) { const c = Math.cos(ry), s = Math.sin(ry);
      for (let k = 0; k < 4; k++) { let u = -w / 2 + 0.04; while (u < w / 2 - 0.12) { const n = R() < 0.85 ? 'kf_book_set' : R() < 0.6 ? 'kf_book_single' : 'kf_pictureframe_standing_A', sz = PropLib.size(n), sc = 0.3 / sz[1], bw2 = sz[0] * sc; if (u + bw2 > w / 2 - 0.04) break;
        if (R() < 0.9) kit.inst(n, x + (u + bw2 / 2) * c + 0.01 * s, y0 + 0.0625 + k * 0.45, z - (u + bw2 / 2) * s + 0.01 * c, ry + (R() - 0.5) * 0.1, sc); u += bw2 + 0.01 + (R() < 0.15 ? 0.1 : 0); } }
      return; }
    for (let k = 0; k < 4; k++) { let u = -w / 2 + 0.05; while (u < w / 2 - 0.08) { const bw = 0.025 + R() * 0.035, bh = 0.24 + R() * 0.14; if (R() < 0.85) p(IM.fabric[Math.floor(R() * IM.fabric.length)], bw, bh, 0.22 + R() * 0.06, u + bw / 2, 0.065 + k * 0.45 + bh / 2, 0.02); u += bw + 0.004 + (R() < 0.08 ? 0.12 : 0); } }
  },
  floorLamp(kit, x, z, y0 = 0) {
    if (this.prop(kit, 'kf_lamp_standing', x, y0, z, 0, { dim: [0.42, 1.7, 0.42] })) return;
    const p = kit.obj(x, z, 0, y0);
    p(IM.dark, 0.3, 0.03, 0.3, 0, 0.015, 0); p(IM.metal, 0.025, 1.5, 0.025, 0, 0.78, 0); p(IM.shade, 0.38, 0.3, 0.38, 0, 1.62, 0);
  },
  vase(kit, x, y, z, R) {
    const p = kit.obj(x, z, 0, y);
    p(IM.ceramic, 0.12, 0.22, 0.12, 0, 0.11, 0);
    for (let k = 0; k < 5; k++) { const a = k * 1.26, r = 0.06; p(IM.plant, 0.012, 0.18, 0.012, Math.cos(a) * 0.02, 0.3, Math.sin(a) * 0.02); p(IM.flower[Math.floor(R() * IM.flower.length)], 0.06, 0.05, 0.06, Math.cos(a) * r, 0.4 + R() * 0.05, Math.sin(a) * r); }
  },
  tableware(kit, x, y, z, ry, w, d) {
    if (PropLib.has('kr_plate')) { const n = Math.max(1, Math.floor(w / 0.75)), c = Math.cos(ry), s = Math.sin(ry);
      for (let k = 0; k < n; k++) for (const sz of [-1, 1]) { const lx = -w / 2 + (k + 0.5) * w / n, lz = sz * (d / 2 - 0.18), gx = lx + 0.15, gz = sz * (d / 2 - 0.3);
        kit.inst('kr_plate', x + lx * c + lz * s, y, z - lx * s + lz * c, 0, 0.26 / PropLib.size('kr_plate')[0]); kit.inst('kn_glass-wine', x + gx * c + gz * s, y, z - gx * s + gz * c, 0, 0.17 / PropLib.size('kn_glass-wine')[1]); }
      return; }
    const p = kit.obj(x, z, ry, y);
    const n = Math.max(1, Math.floor(w / 0.75));
    for (let k = 0; k < n; k++) for (const sz of [-1, 1]) { const lx = -w / 2 + (k + 0.5) * w / n; p(IM.ceramic, 0.24, 0.015, 0.24, lx, 0.01, sz * (d / 2 - 0.18)); p(IM.glass, 0.06, 0.1, 0.06, lx + 0.15, 0.05, sz * (d / 2 - 0.3)); }
  },
  counterStuff(kit, x, z, ry, L, R) {
    if (PropLib.has('kr_cuttingboard')) { const c = Math.cos(ry), s = Math.sin(ry), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
      { const [a, b] = at(-L / 2 + 0.3, -0.12); this.prop(kit, 'kn_bottle-oil', a, 0.92, b, ry, { h: 0.24 }); }
      { const [a, b] = at(-L / 2 + 0.45, -0.15); this.prop(kit, 'kr_jar_B_medium', a, 0.92, b, ry, { h: 0.16 }); }
      { const [a, b] = at(L / 2 - 0.5, 0.0); this.prop(kit, 'kr_cuttingboard', a, 0.92, b, ry, { w: 0.42 }); this.prop(kit, 'kn_bread', a, 0.94, b, ry, { w: 0.26 }); }
      { const [a, b] = at(-L / 4, 0.03); this.prop(kit, 'kr_pot_A', a, 0.935, b, ry, { w: 0.3 }); }
      return; }
    const p = kit.obj(x, z, ry, 0.92);
    for (let k = 0; k < 3; k++) p(IM.bottle, 0.07, 0.26 + R() * 0.08, 0.07, -L / 2 + 0.25 + k * 0.1, 0.14, -0.15);
    p(IM.metal, 0.3, 0.12, 0.3, -L / 4, 0.07, 0.03); p(IM.woodLight, 0.4, 0.02, 0.28, L / 2 - 0.5, 0.01, 0.0);
    p(IM.ceramic, 0.12, 0.2, 0.12, 0.1, 0.1, -0.2);
  },
  clock(kit, ax, fixed, c, y) { const side = fixed > 0 ? -1 : 1; if (ax === 'x') { kit.box(IM.white, 0.34, 0.34, 0.04, c, y, fixed + side * 0.1); kit.box(IM.dark, 0.02, 0.12, 0.01, c, y + 0.04, fixed + side * 0.125); } else { kit.box(IM.white, 0.04, 0.34, 0.34, fixed + side * 0.1, y, c); kit.box(IM.dark, 0.01, 0.12, 0.02, fixed + side * 0.125, y + 0.04, c); } },
  /* plante en pot : pot rond, feuillage en touffes irrégulières */
  plant2(kit, x, z, y0 = 0) {
    kit.geo(IM.pot, cyl(0.2, 0.15, 0.42, 12, x, y0 + 0.21, z));
    kit.geo(IM.dark, cyl(0.18, 0.18, 0.02, 12, x, y0 + 0.41, z));
    const R = rng(Math.round(x * 131 + z * 71));
    for (let k = 0; k < 6; k++) {
      const g = new THREE.IcosahedronGeometry(0.17 + R() * 0.1, 1), a = R() * 6.28, rr = 0.05 + R() * 0.12;
      const pp = g.attributes.position; for (let i = 0; i < pp.count; i++) { const f = 1 + (Math.sin(pp.getX(i) * 31 + k) * Math.cos(pp.getZ(i) * 27 + k * 2)) * 0.25; pp.setXYZ(i, pp.getX(i) * f, pp.getY(i) * f * 1.15, pp.getZ(i) * f); }
      g.computeVertexNormals(); g.translate(x + Math.cos(a) * rr, y0 + 0.62 + k * 0.08 + R() * 0.1, z + Math.sin(a) * rr);
      kit.geo(IM.plant, g);
    }
  },
  plant(put, lx, lz) { put(IM.pot, 0.4, 0.4, 0.4, lx, 0.2, lz, true); put(IM.plant, 0.7, 0.9, 0.7, lx, 0.85, lz); },
  sofa(kit, x, z, ry, R, mat) {
    if (!mat && this.prop(kit, 'kf_couch_pillows', x, 0, z, ry, { dim: [2.1, 0.85, 0.9], col: true })) return;
    const p = kit.obj(x, z, ry), f = mat || pick(R, IM.fabric);
    p(f, 2.1, 0.42, 0.9, 0, 0.21, 0, true); p(f, 2.1, 0.5, 0.22, 0, 0.65, -0.34); p(f, 0.22, 0.62, 0.9, 0.94, 0.31, 0); p(f, 0.22, 0.62, 0.9, -0.94, 0.31, 0);
    p(f, 0.85, 0.14, 0.62, -0.47, 0.48, 0.06); p(f, 0.85, 0.14, 0.62, 0.47, 0.48, 0.06);
  },
  table(kit, x, z, ry, w, d, h, mat, chairs) {
    if (PropLib.has('kf_table_medium_long')) {
      const lowT = h < 0.6; this.prop(kit, lowT ? 'kf_table_low' : 'kf_table_medium_long', x, 0, z, ry, { dim: [w, h + 0.03, d] });
      this.colBox(kit, x, z, ry, 0, 0, w, d, h - 0.03, h + 0.03);
      if (chairs) { const n = Math.max(1, Math.floor(w / 0.75));
        for (let k = 0; k < n; k++) for (const sz of [-1, 1]) { const lx = -w / 2 + (k + 0.5) * w / n, cx = x + (lx * Math.cos(ry) + sz * (d / 2 + 0.35) * Math.sin(ry)), cz = z + (-lx * Math.sin(ry) + sz * (d / 2 + 0.35) * Math.cos(ry));
          this.chair(kit, cx, cz, ry + (sz > 0 ? Math.PI : 0), mat, 0, 'kf_chair_B_wood'); } }
      return;
    }
    const p = kit.obj(x, z, ry);
    p(mat, w, 0.05, d, 0, h, 0, true);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(mat, 0.06, h, 0.06, sx * (w / 2 - 0.08), h / 2, sz * (d / 2 - 0.08));
    if (chairs) {
      const n = Math.max(1, Math.floor(w / 0.75));
      for (let k = 0; k < n; k++) for (const sz of [-1, 1]) {
        const lx = -w / 2 + (k + 0.5) * w / n;
        const c = kit.obj(x + (lx * Math.cos(ry) + sz * (d / 2 + 0.35) * Math.sin(ry)), z + (-lx * Math.sin(ry) + sz * (d / 2 + 0.35) * Math.cos(ry)), ry + (sz > 0 ? Math.PI : 0));
        c(mat, 0.44, 0.05, 0.44, 0, 0.46, 0); c(mat, 0.44, 0.5, 0.05, 0, 0.72, -0.2);
        for (const a of [-1, 1]) for (const b2 of [-1, 1]) c(mat, 0.04, 0.46, 0.04, a * 0.19, 0.23, b2 * 0.19);
      }
    }
  },
  bed(kit, x, z, ry, R, double = true) {
    const w = double ? 1.6 : 1.0;
    if (!kit._bed) kit._bed = { x, z };   // v45 : premier lit (on peut y dormir chez soi)
    if (PropLib.has('kf_bed_double_A')) {
      this.colBox(kit, x, z, ry, 0, 0, w + 0.1, 2.1, 0, 0.5);
      this.prop(kit, double ? (R() < 0.5 ? 'kf_bed_double_A' : 'kf_bed_double_B') : 'kf_bed_single_A', x, 0, z, ry, { dim: [w + 0.15, 0.95, 2.15] });
      const c = Math.cos(ry), s = Math.sin(ry), lx = w / 2 + 0.4, lz = -0.8; this.prop(kit, 'kf_cabinet_small_decorated', x + lx * c + lz * s, 0, z - lx * s + lz * c, ry, { dim: [0.45, 0.55, 0.4] });
      this.colBox(kit, x, z, ry, lx, lz, 0.45, 0.4, 0, 0.55);
      return;
    }
    const p = kit.obj(x, z, ry);
    p(IM.woodDark, w + 0.1, 0.35, 2.1, 0, 0.17, 0, true);
    p(IM.white, w, 0.24, 2.0, 0, 0.46, 0);
    p(pick(R, IM.fabric), w + 0.04, 0.06, 1.3, 0, 0.6, 0.35);
    p(IM.white, w * 0.4, 0.12, 0.4, -w * 0.24, 0.63, -0.75); if (double) p(IM.white, w * 0.4, 0.12, 0.4, w * 0.24, 0.63, -0.75);
    p(IM.woodDark, w + 0.2, 1.0, 0.08, 0, 0.6, -1.05);
    p(IM.woodLight, 0.45, 0.5, 0.4, w / 2 + 0.4, 0.25, -0.8, true); p(IM.white, 0.18, 0.3, 0.18, w / 2 + 0.4, 0.65, -0.8);
  },
  tv(kit, x, z, ry) {
    const p = kit.obj(x, z, ry);
    p(IM.woodDark, 1.8, 0.5, 0.45, 0, 0.25, 0, true);
    p(IM.screen, 1.35, 0.78, 0.05, 0, 1.0, -0.05);
  },
  kitchen(kit, x, z, ry, L) {
    if (PropLib.has('kr_kitchencounter_straight_A_backsplash')) {   // modules de cuisine CC0 : plans de travail, évier, plaque, placards, frigo
      this.colBox(kit, x, z, ry, 0, 0, L, 0.62, 0, 0.92); this.colBox(kit, x, z, ry, L / 2 + 0.4, 0, 0.75, 0.64, 0, 1.95);
      const n = Math.max(2, Math.round(L / 0.75)), mw = L / n, c = Math.cos(ry), s = Math.sin(ry), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
      for (let k = 0; k < n; k++) { const lx = -L / 2 + (k + 0.5) * mw, [a, b] = at(lx, 0), m = k === 1 ? 'kr_kitchencounter_sink_backsplash' : k === n - 1 ? 'kr_stove_multi' : 'kr_kitchencounter_straight_A_backsplash', hh = m === 'kr_kitchencounter_sink_backsplash' ? 0.92 * 1.3 / 0.86 : 0.92;
        this.prop(kit, m, a, 0, b, ry, { dim: [mw + 0.004, hh, 0.66] });
        const [ua, ub] = at(lx, -0.13); this.prop(kit, k === n - 1 ? 'kr_extractorhood' : 'kr_kitchencabinet', ua, 1.5, ub, ry, { dim: [mw, 0.7, 0.36] }); }
      const [fa, fb] = at(L / 2 + 0.4, 0); this.prop(kit, 'kr_fridge_B', fa, 0, fb, ry, { dim: [0.76, 1.95, 0.66] });
      return;
    }
    const p = kit.obj(x, z, ry);
    p(IM.white, L, 0.88, 0.62, 0, 0.44, 0, true);
    p(IM.stone, L + 0.02, 0.04, 0.65, 0, 0.9, 0);
    p(IM.white, L, 0.7, 0.36, 0, 1.85, -0.13);
    p(IM.metal, 0.6, 0.02, 0.45, -L / 4, 0.925, 0.02);
    p(IM.dark, 0.6, 0.02, 0.55, L / 4, 0.925, 0.02);
    p(IM.metal, 0.75, 1.95, 0.64, L / 2 + 0.4, 0.975, 0.0, true);
  },
  bath(kit, x, z, ry) {
    const p = kit.obj(x, z, ry);
    p(IM.white, 1.7, 0.55, 0.75, 0, 0.275, 0, true);
    p(IM.tiles, 1.5, 0.02, 0.55, 0, 0.56, 0);
  },
  layHouse(it, R, wallMat) {
    const { W, D, H, kit } = it;
    const zc = -D / 2 + D * 0.55, xs = -W / 2 + W * 0.58, xb = W * 0.18;
    this.wall(it, wallMat, 'x', zc, -W / 2, W / 2, H, 0, [{ c: (-W / 2 + xb) / 2, w: 0.95, type: 'door' }, { c: (xb + W / 2) / 2, w: 0.85, type: 'door' }]);
    this.wall(it, wallMat, 'z', xs, -D / 2, zc, H, 0, [{ c: (-D / 2 + zc) / 2, w: 1.8, type: 'gap' }]);
    this.wall(it, wallMat, 'z', xb, zc, D / 2, H, 0, []);
    kit.box(IM.tiles, W / 2 - xs + 0.5, 0.012, zc + D / 2, (xs + W / 2) / 2, 0.006, (-D / 2 + zc) / 2);
    kit.box(IM.tiles, W / 2 - xb, 0.012, D / 2 - zc, (xb + W / 2) / 2, 0.006, (zc + D / 2) / 2);
    // salon
    this.tv(kit, -W / 2 + 0.35, (-D / 2 + zc) / 2, Math.PI / 2);
    this.sofa(kit, -W / 2 + 2.9, (-D / 2 + zc) / 2, -Math.PI / 2, R);
    it.spots.sit.push(...this.sofaSeats(-W / 2 + 2.9, (-D / 2 + zc) / 2, -Math.PI / 2, 0, 0.62));
    it.spots.stand.push({ x: W / 2 - 1.15, y: 0, z: (-D / 2 + zc) / 2 + 0.3, yaw: Math.PI / 2 });
    kit.box(pick(R, IM.fabric), 2.0, 0.01, 1.6, -W / 2 + 1.75, 0.01, (-D / 2 + zc) / 2);
    this.table(kit, -W / 2 + 1.75, (-D / 2 + zc) / 2, 0, 1.0, 0.55, 0.42, IM.woodLight, false);
    this.plant2(kit, xs - 0.5, zc - 0.5);
    this.bookcase(kit, xs - 1.4, zc - 0.25, Math.PI, R);
    this.floorLamp(kit, -W / 2 + 0.5, -D / 2 + 0.5);
    this.vase(kit, -W / 2 + 1.75, 0.45, (-D / 2 + zc) / 2, R);
    this.armchair(kit, -W / 2 + 1.6, -D / 2 + 0.75, 0, R);
    this.light(it, (-W / 2 + xs) / 2, H, (-D / 2 + zc) / 2);
    { // v17 : buffet contre la cloison, guéridon et lampe au bout du canapé, plantes, coussins
      const sx = -W / 2 + 1.35; kit.box(IM.woodDark, 1.4, 0.8, 0.42, sx, 0.4, zc - 0.29, 0, true); this.vase(kit, sx - 0.4, 0.8, zc - 0.29, R); kit.box(IM.ceramic, 0.25, 0.04, 0.25, sx + 0.35, 0.82, zc - 0.29);
      for (let q = 0; q < 3; q++) kit.box(IM.fabric[Math.floor(R() * IM.fabric.length)], 0.04, 0.26, 0.2 + R() * 0.06, sx + 0.1 + q * 0.07, 0.93, zc - 0.29);
      const sz = (-D / 2 + zc) / 2 - 1.4; kit.box(IM.woodLight, 0.45, 0.55, 0.45, -W / 2 + 2.9, 0.275, sz, 0, true); kit.box(IM.dark, 0.14, 0.04, 0.14, -W / 2 + 2.9, 0.57, sz); kit.box(IM.metal, 0.02, 0.32, 0.02, -W / 2 + 2.9, 0.75, sz); kit.box(IM.shade, 0.28, 0.2, 0.28, -W / 2 + 2.9, 0.98, sz);
      for (const o of [-0.5, 0.5]) kit.box(IM.fabric[Math.floor(R() * IM.fabric.length)], 0.12, 0.34, 0.42, -W / 2 + 3.2, 0.68, (-D / 2 + zc) / 2 + o);
      kit.box(IM.dark, 0.5, 0.04, 0.35, -W / 2 + 1.75, 0.47, (-D / 2 + zc) / 2 + 0.1); kit.box(IM.fabric[2], 0.22, 0.03, 0.3, -W / 2 + 1.6, 0.465, (-D / 2 + zc) / 2 - 0.1);
    }
    // cuisine
    this.kitchen(kit, W / 2 - 0.42, (-D / 2 + zc) / 2 + 0.2, -Math.PI / 2, Math.min(3.2, zc + D / 2 - 1.8));
    this.table(kit, (xs + W / 2) / 2 - 0.4, (-D / 2 + zc) / 2, Math.PI / 2, 1.4, 0.8, 0.75, IM.woodLight, true);
    this.tableware(kit, (xs + W / 2) / 2 - 0.4, 0.775, (-D / 2 + zc) / 2, Math.PI / 2, 1.4, 0.8);
    this.counterStuff(kit, W / 2 - 0.42, (-D / 2 + zc) / 2 + 0.2, -Math.PI / 2, Math.min(3.2, zc + D / 2 - 1.8), R);
    this.clock(kit, 'x', -D / 2, (xs + W / 2) / 2, 2.2);
    { const kx = W / 2 - 0.42, kz = (-D / 2 + zc) / 2 + 0.2, L = Math.min(3.2, zc + D / 2 - 1.8);   // v17 : casseroles, bouilloire, micro-ondes, corbeille de fruits, poubelle
      kit.geo(IM.metal, cyl(0.12, 0.12, 0.12, 12, kx + 0.02, 0.99, kz + L / 4)); kit.geo(IM.dark, cyl(0.1, 0.1, 0.1, 12, kx + 0.02, 0.98, kz + L / 4 - 0.28));
      kit.box(IM.white, 0.4, 0.26, 0.32, kx - 0.08, 1.06, kz - L / 2 + 0.35); kit.box(IM.screen, 0.02, 0.18, 0.2, kx - 0.29, 1.06, kz - L / 2 + 0.33);
      const tx = (xs + W / 2) / 2 - 0.4, tz = (-D / 2 + zc) / 2; kit.geo(IM.ceramic, cyl(0.15, 0.1, 0.07, 14, tx, 0.81, tz)); for (let q = 0; q < 4; q++) kit.geo(IM.flower[q % 4], sph(0.045, 8, 6, tx + Math.cos(q * 1.6) * 0.06, 0.86, tz + Math.sin(q * 1.6) * 0.06));
      kit.box(IM.metal, 0.3, 0.55, 0.3, xs + 0.4, 0.275, -D / 2 + 0.4, 0, true);
    }
    this.light(it, (xs + W / 2) / 2, H, (-D / 2 + zc) / 2);
    // chambre
    this.bed(kit, (-W / 2 + xb) / 2, D / 2 - 1.15, Math.PI, R);
    kit.box(IM.woodLight, 0.6, 2.1, 1.4, -W / 2 + 0.35, 1.05, zc + 1.2, 0, true);
    kit.box(IM.dark, 0.02, 1.9, 0.01, -W / 2 + 0.66, 1.05, zc + 1.2); kit.box(IM.metal, 0.03, 0.2, 0.03, -W / 2 + 0.67, 1.1, zc + 1.12); kit.box(IM.metal, 0.03, 0.2, 0.03, -W / 2 + 0.67, 1.1, zc + 1.28);
    kit.box(pick(R, IM.fabric), 1.8, 0.012, 1.2, (-W / 2 + xb) / 2, 0.012, D / 2 - 2.55);
    { // v17 : bureau avec ordinateur portable et chaise dans la chambre, commode
      const dx = xb - 0.38, dz = zc + 1.45; kit.box(IM.woodLight, 0.6, 0.04, 1.2, dx, 0.74, dz, 0, true); for (const a of [-1, 1]) for (const b2 of [-1, 1]) kit.box(IM.woodLight, 0.04, 0.72, 0.04, dx + a * 0.26, 0.36, dz + b2 * 0.56);
      kit.box(IM.dark, 0.26, 0.015, 0.36, dx - 0.05, 0.77, dz); kit.box(IM.screen, 0.22, 0.2, 0.015, dx + 0.07, 0.87, dz); kit.box(IM.fabric[Math.floor(R() * IM.fabric.length)], 0.15, 0.04, 0.2, dx - 0.1, 0.78, dz + 0.4);
      this.chair(kit, dx - 0.6, dz, Math.PI / 2, IM.woodDark);
      this.art(kit, 'z', xb, dz, 1.6, -1, R, 0.7, 0.5);
    }
    this.light(it, (-W / 2 + xb) / 2, H, (zc + D / 2) / 2);
    // salle de bain
    this.bath(kit, (xb + W / 2) / 2, D / 2 - 0.45, 0);
    const p = kit.obj(W / 2 - 0.35, zc + 0.9, -Math.PI / 2);
    p(IM.white, 0.6, 0.85, 0.45, 0, 0.42, 0, true); p(IM.window, 0.6, 0.8, 0.02, 0, 1.6, -0.2);
    kit.box(IM.white, 0.4, 0.42, 0.6, xb + 0.4, 0.21, zc + 0.6, 0, true);
    kit.box(IM.metal, 0.03, 0.03, 0.6, W / 2 - 0.12, 1.1, zc + 1.9); kit.box(pick(R, IM.fabric), 0.04, 0.55, 0.5, W / 2 - 0.15, 0.85, zc + 1.9);
    kit.box(IM.white, 0.45, 0.65, 0.04, xb + 0.4, 0.75, zc + 0.95); kit.box(IM.metal, 0.03, 0.2, 0.08, xb + 0.4, 0.95, zc + 0.85);
    this.light(it, (xb + W / 2) / 2, H, (zc + D / 2) / 2, 0.8);
    it.title = 'Maison';
  },
  layHouse2(it, R, wallMat) {
    const { W, D, kit } = it;
    const H = 2.85, F2 = 3.0, xm = -W / 2 + W * 0.5;
    // escalier le long du mur droit
    const sw = 1.1, run = 3.8, zs0 = D / 2 - 0.3 - run, sx = W / 2 - 0.08 - sw / 2;
    for (let k = 0; k < 13; k++) { const h = (k + 1) * F2 / 13; kit.box(IM.woodDark, sw, h, run / 13 + 0.01, sx, h / 2, zs0 + (k + 0.5) * run / 13); }
    it.stairs = { x0: sx - sw / 2, x1: sx + sw / 2, z0: zs0, z1: zs0 + run, h: F2 };
    const hole = { x0: sx - sw / 2 - 0.05, x1: W / 2, z0: zs0 - 0.1, z1: zs0 + run };
    it.upper = { y: F2, hole };
    // dalle de l'étage (autour de la trémie)
    kit.box(IM.wood, hole.x0 + W / 2, 0.2, D, (-W / 2 + hole.x0) / 2, F2 - 0.1, 0);
    kit.box(IM.wood, W / 2 - hole.x0, 0.2, hole.z0 + D / 2, (hole.x0 + W / 2) / 2, F2 - 0.1, (-D / 2 + hole.z0) / 2);
    if (D / 2 - hole.z1 > 0.05) kit.box(IM.wood, W / 2 - hole.x0, 0.2, D / 2 - hole.z1, (hole.x0 + W / 2) / 2, F2 - 0.1, (hole.z1 + D / 2) / 2);
    kit.box(IM.ceiling, W, 0.06, D, 0, F2 - 0.22, 0);
    kit.box(IM.ceiling, W, 0.1, D, 0, F2 + H + 0.05, 0);
    // garde-corps
    kit.box(IM.metal, 0.05, 1.0, run, hole.x0, F2 + 0.5, (hole.z0 + hole.z1) / 2, 0, true);
    kit.box(IM.metal, W / 2 - hole.x0, 1.0, 0.05, (hole.x0 + W / 2) / 2, F2 + 0.5, hole.z0, 0, true);
    // murs de l'étage
    const winSet = (len) => { const o = []; const n = Math.max(1, Math.floor(len / 3.4)); for (let k = 0; k < n; k++) o.push({ c: -len / 2 + (k + 0.5) * len / n, w: 1.2, type: 'window' }); return o; };
    this.wall(it, wallMat, 'x', -D / 2, -W / 2, W / 2, H, F2, winSet(W));
    this.wall(it, wallMat, 'x', D / 2, -W / 2, W / 2, H, F2, winSet(W));
    this.wall(it, wallMat, 'z', -W / 2, -D / 2, D / 2, H, F2, winSet(D));
    this.wall(it, wallMat, 'z', W / 2, -D / 2, D / 2, H, F2, winSet(D));
    this.wall(it, wallMat, 'z', xm, -D / 2, D / 2, H, F2, [{ c: D / 2 - 1.8, w: 0.95, type: 'door' }, { c: -D / 2 + 1.4, w: 0.9, type: 'door' }]);
    this.wall(it, wallMat, 'x', 0, xm, W / 2, H, F2, [{ c: (xm + hole.x0) / 2, w: 0.9, type: 'door' }]);
    // rez-de-chaussée : salon + cuisine
    this.wall(it, wallMat, 'z', xm, -D / 2, -D / 2 + D * 0.45, H, 0, []);
    this.tv(kit, -W / 2 + 0.35, D * 0.1, Math.PI / 2);
    this.sofa(kit, -W / 2 + 3.3, D * 0.1, -Math.PI / 2, R);
    it.spots.sit.push(...this.sofaSeats(-W / 2 + 3.3, D * 0.1, -Math.PI / 2, 0, 0.62));
    it.spots.stand.push({ x: (xm + W / 2) / 2 - 0.2, y: 0, z: -D / 2 + 1.15, yaw: Math.PI });
    kit.box(pick(R, IM.fabric), 2.2, 0.01, 1.6, -W / 2 + 2.0, 0.01, D * 0.1);
    this.table(kit, -W / 2 + 2.0, D * 0.1, 0, 1.0, 0.55, 0.42, IM.woodLight, false);
    this.kitchen(kit, (xm + W / 2) / 2 - 0.2, -D / 2 + 0.42, 0, Math.min(3.0, W / 2 - 1.6));
    this.table(kit, (xm + W / 2) / 2 - 0.6, -D / 2 + 2.6, 0, 1.4, 0.8, 0.75, IM.woodLight, true);
    this.plant2(kit, -W / 2 + 0.5, -D / 2 + 0.5);
    this.floorLamp(kit, -W / 2 + 0.5, D * 0.1 + 1.6);
    this.vase(kit, -W / 2 + 2.0, 0.45, D * 0.1, R);
    this.tableware(kit, (xm + W / 2) / 2 - 0.6, 0.775, -D / 2 + 2.6, 0, 1.4, 0.8);
    this.counterStuff(kit, (xm + W / 2) / 2 - 0.2, -D / 2 + 0.42, 0, Math.min(3.0, W / 2 - 1.6), R);
    this.bookcase(kit, (-W / 2 + xm) / 2, D / 2 - 0.35, Math.PI, R, F2);
    this.light(it, (-W / 2 + xm) / 2, H, 0); this.light(it, (xm + W / 2) / 2 - 0.8, H, -D / 4);
    // étage : chambres + salle de bain
    const up = { obj: (x, z, ry, y0 = 0) => kit.obj(x, z, ry, F2 + y0), box: kit.box.bind(kit), geo: kit.geo.bind(kit), inst: (n, x, y, z, ...r) => kit.inst(n, x, y + F2, z, ...r), cols: kit.cols, y0: F2 };
    this.bed(up, (-W / 2 + xm) / 2, -D / 2 + 1.15, 0, R);
    const p = kit.obj(-W / 2 + 0.35, D / 2 - 1.2, Math.PI / 2, F2);
    p(IM.woodLight, 1.4, 2.0, 0.6, 0, 1.0, 0, true);
    this.bed(up, (xm + hole.x0) / 2, -D / 2 + 1.15, 0, R, false);
    { // v17 : salle de bain à l'étage (pièce entre la cloison et l'escalier), coin bureau dans la petite chambre
      this.bath(up, (xm + hole.x0) / 2, D / 2 - 0.5, 0);
      const sk = up.obj(xm + 0.32, D / 2 - 1.9, Math.PI / 2); sk(IM.white, 0.6, 0.85, 0.45, 0, 0.42, 0, true); sk(IM.mirror, 0.55, 0.7, 0.02, 0, 1.55, -0.2);
      kit.box(IM.tiles, hole.x0 - xm - 0.1, 0.012, D / 2 - 0.1, (xm + hole.x0) / 2, F2 + 0.006, D / 4);
      const dz = -D / 2 + 2.6, dx = hole.x0 - 0.4; kit.box(IM.woodLight, 0.6, 0.04, 1.1, dx, F2 + 0.74, dz, 0, true); kit.box(IM.screen, 0.02, 0.3, 0.45, dx + 0.15, F2 + 0.95, dz); kit.box(IM.dark, 0.2, 0.02, 0.4, dx - 0.08, F2 + 0.77, dz);
      this.chair(kit, dx - 0.6, dz, Math.PI / 2, IM.woodDark, F2);
      this.floorLamp(kit, -W / 2 + 0.5, -D / 2 + 2.6, F2);
    }
    this.light(it, (-W / 2 + xm) / 2, F2 + H, 0); this.light(it, (xm + W / 2) / 2, F2 + H, -D / 4); this.light(it, (xm + W / 2) / 2 - 0.5, F2 + H, D / 4, 0.7);
    it.title = 'Maison à étage';
  },
  layShop(it, R) {
    const { W, D, H, kit } = it;
    // rayons
    const PR = typeof PROP_DATA !== 'undefined';
    // v18 : rayons répartis des deux côtés de l'allée d'entrée (avant, deux rayons sur trois tombaient dans l'allée et étaient supprimés)
    const xsR = []; for (let k = 0; k < 8; k++) for (const sg of [-1, 1]) { const x = it.exit.x + sg * (2.1 + k * 2.9); if (x > -W / 2 + 1.6 && x < W / 2 - 1.6) xsR.push(x); }
    xsR.sort((a, b) => a - b); const rows = xsR.length;
    // v18 : gondoles ouvertes (montant central + tablettes) garnies d'articles 3D CC0 ; densité bornée selon la qualité graphique
    const nR = rows;
    const budget = ({ low: 1000, med: 1800, high: 3000, ultra: 4200 })[typeof Game !== 'undefined' && Game.qKey] || 3000, spc = Math.max(1, nR * 8 * (D - 7) / 0.115 / budget);
    for (let k = 0; k < rows; k++) {
      const x = xsR[k], L = D - 7;
      if (PR) {
        kit.box(IM.white, 0.16, 1.9, L, x, 0.95, 1.2); kit.box(IM.white, 1.06, 0.12, L, x, 0.06, 1.2);
        this.colBox(kit, x, 1.2, 0, 0, 0, 1.1, L, 0, 1.9);
        const sets = ['grocery', 'grocery', 'grocery', 'jars'];
        for (let s = 0; s < 4; s++) { const y = 0.12 + s * 0.45;
          for (const sg of [-1, 1]) {
            if (s > 0) kit.box(IM.white, 0.46, 0.025, L, x + sg * 0.29, y - 0.0125, 1.2);
            kit.box(IM.products[(k + s + (sg > 0 ? 1 : 0)) % IM.products.length], 0.012, 0.045, L, x + sg * 0.528, y - 0.004, 1.2);
            this.propRow(kit, 'z', 1.2 - L / 2 + 0.04, 1.2 + L / 2 - 0.04, x + sg * 0.33, y, sg * Math.PI / 2, R, s === 0 && R() < 0.5 ? 'drinks' : sets[s], 0.36, 0.8, spc);
          } }
        continue;
      }
      kit.box(IM.white, 0.6, 1.8, L, x, 0.9, 1.2, 0, true);
      for (let s = 0; s < 4; s++) for (let q = 0; q < Math.floor(L / 0.5); q++) {
        if (R() < 0.15) continue;
        const pm = IM.products[Math.floor(R() * IM.products.length)];
        for (const sg of [-1, 1]) kit.box(pm, 0.18, 0.22 + R() * 0.12, 0.38, x + sg * 0.38, 0.3 + s * 0.45 + 0.13, 1.2 - L / 2 + 0.25 + q * 0.5);
      }
    }
    // panneaux de rayon suspendus et bandes de prix
    for (let k = 0; k < rows; k++) { const x = xsR[k];
      const sm = IM.products[k % IM.products.length]; kit.box(sm, 1.3, 0.38, 0.05, x, H - 0.75, -D / 2 + 3.6); kit.box(IM.white, 1.1, 0.12, 0.06, x, H - 0.75, -D / 2 + 3.57);
      for (const e of [-0.5, 0.5]) kit.box(IM.metal, 0.01, 0.55, 0.01, x + e, H - 0.3, -D / 2 + 3.6);
      if (!PR) for (let sh = 0; sh < 4; sh++) for (const sg of [-1, 1]) kit.box(IM.white, 0.02, 0.04, D - 7, x + sg * 0.6, 0.22 + sh * 0.45, 1.2); }
    for (let k = 0; k < 5; k++) kit.box(IM.products[0], 0.45, 0.06, 0.32, it.exit.x - 2.0, 0.03 + k * 0.07, -D / 2 + 1.2);
    kit.box(IM.dark, 2.0, 0.01, 1.4, it.exit.x, 0.006, -D / 2 + 1.0);
    { // v17 : étal de fruits et légumes près de l'entrée, présentoir à journaux près de la caisse
      const crates = ['kr_crate_tomatoes', 'kr_crate_carrots', 'kr_crate_lettuce', 'kr_crate_onions', 'kr_crate_potatoes'];
      if (PR) for (let x = -W / 2 + 1.0, n = 0; x < it.exit.x - 3.4; x += 1.1, n++) { kit.box(IM.crate, 1.0, 0.5, 0.6, x, 0.25, -D / 2 + 0.95, 0, true); this.prop(kit, crates[(n + Math.floor(R() * 2)) % crates.length], x, 0.5, -D / 2 + 0.95, R() < 0.5 ? 0 : Math.PI, { dim: [0.97, 0.32, 0.58] }); }
      else for (let x = -W / 2 + 1.0; x < it.exit.x - 3.4; x += 1.1) { kit.box(IM.crate, 1.0, 0.75, 0.6, x, 0.375, -D / 2 + 0.95, 0, true); const m = IM.products[Math.floor(R() * 4)]; for (let q = 0; q < 8; q++) kit.geo(m, sph(0.07, 8, 6, x - 0.38 + (q % 4) * 0.25, 0.8, -D / 2 + 0.85 + Math.floor(q / 4) * 0.2)); }
      const mx = Math.min(W / 2 - 0.6, it.exit.x + 5.4); kit.box(IM.metal, 0.9, 1.3, 0.35, mx, 0.65, -D / 2 + 0.45, 0, true); for (let q = 0; q < 6; q++) kit.box(IM.products[q % IM.products.length], 0.24, 0.32, 0.02, mx - 0.28 + (q % 3) * 0.28, 0.5 + Math.floor(q / 3) * 0.45, -D / 2 + 0.64);
    }
    // frigos au fond
    for (let x = -W / 2 + 1; x < W / 2 - 1; x += 1.1) {
      if (!PR) { kit.box(IM.fridge, 1.0, 2.0, 0.7, x, 1.0, D / 2 - 0.45, 0, true); continue; }
      // v18 : vitrine réfrigérée — fond lumineux, montants, clayettes garnies de boissons, porte vitrée
      const zb = D / 2 - 0.45; this.colBox(kit, x, zb, 0, 0, 0, 1.0, 0.7, 0, 2.0);
      kit.box(IM.fridge, 0.92, 1.9, 0.06, x, 1.0, zb + 0.29); kit.box(IM.metal, 1.0, 0.1, 0.7, x, 0.05, zb); kit.box(IM.metal, 1.0, 0.12, 0.7, x, 1.94, zb);
      for (const e of [-1, 1]) kit.box(IM.metal, 0.04, 1.78, 0.7, x + e * 0.48, 0.99, zb);
      for (let s = 0; s < 4; s++) { const y = 0.1 + s * 0.44; if (s) kit.box(IM.glass, 0.92, 0.015, 0.55, x, y - 0.0075, zb + 0.02); this.propRow(kit, 'x', x - 0.45, x + 0.45, zb + 0.02, y, Math.PI, R, 'drinks', 0.3, 0.5); }
      kit.box(IM.glass, 0.92, 1.76, 0.02, x, 0.99, zb - 0.34);
    }
    // comptoir
    it.spots.stand.push({ x: it.exit.x + 3.2, y: 0, z: -D / 2 + 3.2, yaw: Math.PI, staff: true });
    it.foodAt = { x: it.exit.x + 3.2, z: -D / 2 + 1.9 };   // v53 : caisse de la supérette
    {
      const xs = xsR.slice();
      const zf = -D / 2 + 3.95, zb = D / 2 - 1.55;
      for (let k = 0; k + 1 < xs.length; k++) { const a = (xs[k] + xs[k + 1]) / 2, a2 = k + 2 < xs.length ? (xs[k + 1] + xs[k + 2]) / 2 : a; it.spots.loops.push([{ x: a, z: zf }, { x: a, z: zb }, { x: a2, z: zb }, { x: a2, z: zf }]); }
      if (!it.spots.loops.length) it.spots.loops.push([{ x: -W / 4, z: zf }, { x: W / 4, z: zf }]);
    }
    const p = kit.obj(it.exit.x + 3.2, -D / 2 + 2.4, 0);
    p(IM.woodDark, 2.6, 1.0, 0.7, 0, 0.5, 0, true); p(IM.dark, 0.4, 0.3, 0.35, 0.6, 1.15, 0); p(IM.screen, 0.35, 0.25, 0.03, -0.4, 1.2, 0);
    if (PR) { this.propRow(kit, 'x', it.exit.x + 3.2 - 1.25, it.exit.x + 3.2 - 0.7, -D / 2 + 2.2, 1.0, Math.PI, R, 'candy', 0.07, 0.15); this.propRow(kit, 'x', it.exit.x + 3.2 - 1.25, it.exit.x + 3.2 - 0.7, -D / 2 + 2.05, 1.0, Math.PI, R, 'candy', 0.07, 0.15); }
    for (let k = 0; k < 3; k++) this.light(it, -W / 3 + k * W / 3, H, -D / 4);
    for (let k = 0; k < 3; k++) this.light(it, -W / 3 + k * W / 3, H, D / 4);
    it.title = 'Commerce';
  },
  layStation(it, R, wallMat) {
    const { W, D, H, kit } = it;
    // accueil : comptoir, cloison avec emblème
    const cxA = -W / 4;
    const p = kit.obj(cxA, -D / 2 + 4.2, 0);
    p(IM.woodDark, 5.2, 1.1, 0.8, 0, 0.55, 0, true); p(IM.stone, 5.3, 0.05, 0.9, 0, 1.12, 0); p(IM.screen, 0.5, 0.32, 0.03, -1.2, 1.32, 0.1); p(IM.screen, 0.5, 0.32, 0.03, 1.0, 1.32, 0.1);
    p(IM.glass, 5.2, 0.9, 0.04, 0, 1.6, -0.3);
    it.spots.stand.push({ x: cxA - 1.1, y: 0, z: -D / 2 + 5.05, yaw: Math.PI, staff: true, police: true });
    it.spots.stand.push({ x: cxA + 1.3, y: 0, z: -D / 2 + 5.15, yaw: Math.PI + 0.3, staff: true, police: true });
    this.wall(it, wallMat, 'x', -D / 2 + 6.4, -W / 2, -1.2, 2.7, 0, []);
    const emb = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.6), M.policeSign); emb.position.set(cxA, 2.2, -D / 2 + 6.31); emb.rotation.y = Math.PI; it.scene.add(emb);
    // salle d'attente et panneau d'avis
    this.sofa(kit, W / 2 - 0.6, -D / 2 + 3.4, -Math.PI / 2, R);
    it.spots.sit.push(...this.sofaSeats(W / 2 - 0.6, -D / 2 + 3.4, -Math.PI / 2, 0, 0.62));
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), IM.board || (IM.board = std({ map: interiorTex().board, roughness: 0.8 })));
    board.position.set(W / 2 - 0.09, 1.7, -D / 2 + 6.2); board.rotation.y = -Math.PI / 2; it.scene.add(board);
    this.plant2(kit, W / 2 - 0.6, -D / 2 + 0.6); this.plant2(kit, -W / 2 + 0.6, -D / 2 + 0.6);
    // bureaux des enquêteurs
    const z0 = -D / 2 + 8, z1 = D / 2 - 5;
    const xs = []; for (let x = -W / 2 + 2.4; x < W / 2 - 2; x += 3.6) xs.push(x);
    for (const x of xs) for (let z = z0; z <= z1; z += 2.9) {
      const q = kit.obj(x, z, 0);
      q(IM.woodLight, 1.6, 0.05, 0.8, 0, 0.75, 0, true); q(IM.dark, 0.05, 0.73, 0.7, -0.75, 0.37, 0); q(IM.dark, 0.05, 0.73, 0.7, 0.75, 0.37, 0);
      q(IM.screen, 0.55, 0.36, 0.03, 0, 1.0, -0.25); q(IM.dark, 0.08, 0.2, 0.08, 0, 0.85, -0.25); q(IM.white, 0.3, 0.02, 0.22, 0.45, 0.785, 0.05);
      const PRc = PropLib.has('kf_chair_C'); if (PRc) { this.chair(kit, x, z + 0.6, Math.PI, IM.leather); this.deskStuff(kit, x, 0.775, z, R); } else q(IM.fabric[4], 0.5, 0.45, 0.5, 0, 0.45, 0.66);
      if (R() < 0.6) it.spots.sit.push({ x, y: 0, z: z + (PRc ? 0.6 : 0.66), yaw: Math.PI, pel: PRc ? 0.54 : 0.78, police: true });
    }
    if (xs.length > 1) { const ax = (xs[0] + xs[1]) / 2, bx2 = (xs[xs.length - 2] + xs[xs.length - 1]) / 2; const L = [{ x: ax, z: z0 - 1.2 }, { x: ax, z: z1 + 1.2 }, { x: bx2, z: z1 + 1.2 }, { x: bx2, z: z0 - 1.2 }]; L.police = true; it.spots.loops.push(L); }
    // cellules de garde à vue
    const cz0 = D / 2 - 3.3, cellW = 3.0, xEnd = W / 2 - 0.1, xStart = xEnd - cellW * 3;
    for (let k = 0; k <= 3; k++) this.wall(it, wallMat, 'z', xStart + k * cellW, cz0, D / 2, H, 0, []);
    const bars = [];
    for (let k = 0; k < 3; k++) {
      const a = xStart + k * cellW + 0.1, b = xStart + (k + 1) * cellW - 0.1;
      for (let x = a; x <= b; x += 0.14) bars.push(cyl(0.018, 0.018, 2.5, 6, x, 1.25, cz0));
      bars.push(bx(b - a, 0.06, 0.06, (a + b) / 2, 2.5, cz0), bx(b - a, 0.06, 0.06, (a + b) / 2, 1.1, cz0));
      kit.cols.push({ minX: a, maxX: b, minZ: cz0 - 0.05, maxZ: cz0 + 0.05, y0: 0, y1: 2.5, type: 'wall' });
      kit.box(IM.metal, cellW - 0.6, 0.06, 0.6, (a + b) / 2, 0.45, D / 2 - 0.45, 0, true);
      if (k === 1 || R() < 0.4) it.spots.stand.push({ x: (a + b) / 2 + (R() - 0.5), y: 0, z: D / 2 - 1.3, yaw: Math.PI });
    }
    kit.geo(IM.metal, mergeGeos(bars));
    // armoires et fontaine à eau
    for (let k = 0; k < 4; k++) kit.box(IM.metal, 0.9, 1.8, 0.55, -W / 2 + 0.6 + k * 0.95, 0.9, D / 2 - 0.4, 0, true);
    kit.box(IM.white, 0.4, 1.1, 0.4, xStart - 0.8, 0.55, D / 2 - 0.4, 0, true); kit.box(IM.glass, 0.3, 0.4, 0.3, xStart - 0.8, 1.3, D / 2 - 0.4);
    for (let k = 0; k < 3; k++) this.light(it, -W / 3 + k * W / 3, H, -D / 4, 1.1);
    for (let k = 0; k < 3; k++) this.light(it, -W / 3 + k * W / 3, H, D / 4, 1.0);
    it.title = 'Commissariat';
  },
  layWarehouse(it, R) {
    const { W, D, H, kit } = it;
    for (let x = -W / 2 + 3; x < W / 2 - 3; x += 4.5) {
      if (Math.abs(x - it.exit.x) < 3) continue;
      kit.box(IM.rack, 0.12, 5, D - 8, x - 0.7, 2.5, 1, 0, true); kit.box(IM.rack, 0.12, 5, D - 8, x + 0.7, 2.5, 1);
      for (let s = 0; s < 3; s++) for (const e of [-0.7, 0.7]) kit.box(IM.rackBeam, 0.14, 0.1, D - 8.02, x + e, 0.3 + s * 1.7 - 0.02, 1);
      for (let s = 0; s < 3; s++) {
        kit.box(IM.woodLight, 1.5, 0.08, D - 8.04, x, 0.3 + s * 1.7, 1);
        for (let q = -D / 2 + 5; q < D / 2 - 4; q += 1.4) if (R() < 0.7) { const h = 0.9 + R() * 0.4; if (PropLib.has('kr_crate')) kit.inst('kr_crate', x, 0.34 + s * 1.7, q, Math.floor(R() * 4) * Math.PI / 2, 1.1 / 1.44, h / PropLib.size('kr_crate')[1], 1.1 / 1.44); else kit.box(IM.crate, 1.1, h, 1.1, x, 0.34 + s * 1.7 + h / 2, q); }
      }
    }
    for (let x = -W / 2 + 3; x < W / 2 - 3; x += 4.5) { if (Math.abs(x - it.exit.x) < 3) continue; for (const e of [-1.05, 1.05]) kit.box(IM.products[2], 0.1, 0.006, D - 8, x + e, 0.004, 1); }
    for (let k = 0; k < 4; k++) { const px = it.exit.x - 3.2, pz = -D / 2 + 2.2 + (k % 2) * 1.3; kit.box(IM.crate, 1.2, 0.14, 1.0, px, 0.07 + Math.floor(k / 2) * 0.15, pz, 0, k < 2); }
    kit.box(IM.metal, 4.0, 4.2, 0.08, 0, 2.1, D / 2 - 0.1); for (let k = 1; k < 8; k++) kit.box(IM.dark, 4.0, 0.02, 0.1, 0, k * 0.52, D / 2 - 0.12);
    it.spots.loops.push([{ x: it.exit.x, z: -D / 2 + 3 }, { x: it.exit.x, z: D / 2 - 3 }]);
    it.spots.stand.push({ x: it.exit.x + 2.3, y: 0, z: -D / 2 + 3.2, yaw: Math.PI / 2 + 0.4 });
    const p = kit.obj(it.exit.x + 4, -D / 2 + 4, 0.4);
    p(IM.products[2], 1.2, 1.2, 2.2, 0, 0.8, 0, true); p(IM.dark, 0.1, 2.2, 0.1, 0.4, 1.3, 1.1); p(IM.dark, 0.1, 2.2, 0.1, -0.4, 1.3, 1.1);
    p(IM.dark, 0.06, 2.2, 0.06, 0.55, 1.6, -0.2); p(IM.dark, 0.06, 2.2, 0.06, -0.55, 1.6, -0.2); p(IM.dark, 1.2, 0.06, 1.4, 0, 2.6, 0.3);
    p(IM.metal, 0.9, 0.04, 0.9, 0, 0.12, 1.75); p(IM.dark, 0.5, 0.42, 0.5, 0, 0.62, -0.4);
    for (const [wx, wz] of [[0.6, 0.7], [-0.6, 0.7], [0.6, -0.7], [-0.6, -0.7]]) p(IM.dark, 0.18, 0.4, 0.4, wx, 0.2, wz);
    { // v17 : bureau vitré dans l'angle, palettes filmées, fûts, extincteurs
      const ox0 = W / 2 - 4.6, ox1 = W / 2 - 0.2, oz0 = -D / 2 + 0.2, oz1 = -D / 2 + 3.2, gm = IM.glass;
      kit.box(IM.white, ox1 - ox0, 1.0, 0.08, (ox0 + ox1) / 2, 0.5, oz1, 0, true); kit.box(gm, ox1 - ox0, 1.6, 0.03, (ox0 + ox1) / 2, 1.8, oz1);
      kit.box(IM.white, 0.08, 1.0, oz1 - oz0 - 1.1, ox0, 0.5, oz0 + (oz1 - oz0 - 1.1) / 2, 0, true); kit.box(gm, 0.03, 1.6, oz1 - oz0 - 1.1, ox0, 1.8, oz0 + (oz1 - oz0 - 1.1) / 2);
      kit.box(IM.white, ox1 - ox0, 0.06, oz1 - oz0, (ox0 + ox1) / 2, 2.63, (oz0 + oz1) / 2);
      const q = kit.obj(ox1 - 1.3, oz0 + 1.2, Math.PI); q(IM.woodLight, 1.4, 0.04, 0.7, 0, 0.74, 0, true); q(IM.screen, 0.5, 0.32, 0.03, 0, 0.98, 0.2); q(IM.dark, 0.04, 0.72, 0.6, -0.65, 0.36, 0); q(IM.dark, 0.04, 0.72, 0.6, 0.65, 0.36, 0);
      this.chair(kit, ox1 - 1.3, oz0 + 0.55, 0, IM.leather); kit.box(IM.metal, 0.45, 1.3, 0.55, ox1 - 0.35, 0.65, oz1 - 0.5, 0, true);
      it.spots.sit.push({ x: ox1 - 1.3, y: 0, z: oz0 + 0.55, yaw: Math.PI, pel: 0.54 });
      for (let k = 0; k < 5; k++) { const px = -W / 2 + 1.0, pz = -D / 2 + 1.2 + k * 1.4; if (pz > D / 2 - 4.5) break; kit.box(IM.crate, 1.0, 0.14, 1.2, px, 0.07, pz, 0, true); kit.box(IM.glass, 0.95, 0.9 + R() * 0.5, 1.15, px, 0.6, pz); for (let q2 = 0; q2 < 4; q2++) kit.box(IM.crate, 0.45, 0.4, 0.55, px - 0.24 + (q2 % 2) * 0.48, 0.34, pz - 0.28 + Math.floor(q2 / 2) * 0.56); }
      for (let k = 0; k < 3; k++) kit.geo(k === 1 ? IM.products[0] : IM.products[1], cyl(0.29, 0.29, 0.88, 14, it.exit.x - 5.5 + k * 0.62, 0.44, -D / 2 + 0.6));
      kit.cols.push({ minX: it.exit.x - 5.85, maxX: it.exit.x - 4.0, minZ: -D / 2 + 0.3, maxZ: -D / 2 + 0.9, y0: 0, y1: 0.9, type: 'wall' });
      for (const z of [-D / 4, D / 4]) { kit.geo(IM.products[0], cyl(0.08, 0.08, 0.45, 10, -W / 2 + 0.2, 1.1, z)); kit.box(IM.dark, 0.06, 0.1, 0.06, -W / 2 + 0.2, 1.37, z); }
    }
    for (let k = 0; k < 6; k++) this.light(it, -W / 3 + (k % 3) * W / 3, H, k < 3 ? -D / 4 : D / 4, 1.2);
    it.title = 'Entrepôt';
  },
  layLobby(it, R, wallMat) {
    const { W, D, kit } = it;
    const H = it.H, F2 = H + 0.2;
    const sw = 1.3, run = 4.6, zs0 = D / 2 - 1.6 - run, sx = W / 2 - 0.08 - sw / 2;   // v36 : palier de 1,6 m en haut (avant : on restait bloqué contre le mur)
    for (let k = 0; k < 16; k++) { const h = (k + 1) * F2 / 16; kit.box(IM.stoneLight, sw, h, run / 16 + 0.01, sx, h / 2, zs0 + (k + 0.5) * run / 16); }
    it.stairs = { x0: sx - sw / 2, x1: sx + sw / 2, z0: zs0, z1: zs0 + run, h: F2 };
    const hole = { x0: sx - sw / 2 - 0.05, x1: W / 2, z0: zs0 - 0.1, z1: zs0 + run };
    it.upper = { y: F2, hole };
    kit.box(IM.carpet, hole.x0 + W / 2, 0.2, D, (-W / 2 + hole.x0) / 2, F2 - 0.1, 0);
    kit.box(IM.carpet, W / 2 - hole.x0, 0.2, hole.z0 + D / 2, (hole.x0 + W / 2) / 2, F2 - 0.1, (-D / 2 + hole.z0) / 2);
    if (D / 2 - hole.z1 > 0.05) kit.box(IM.carpet, W / 2 - hole.x0, 0.2, D / 2 - hole.z1, (hole.x0 + W / 2) / 2, F2 - 0.1, (hole.z1 + D / 2) / 2);
    kit.box(IM.ceiling, W, 0.06, D, 0, F2 - 0.22, 0);
    kit.box(IM.ceiling, W, 0.1, D, 0, F2 + 2.9 + 0.05, 0);
    kit.box(IM.glass, 0.04, 1.0, run, hole.x0, F2 + 0.5, (hole.z0 + hole.z1) / 2, 0, true);
    kit.box(IM.glass, W / 2 - hole.x0, 1.0, 0.04, (hole.x0 + W / 2) / 2, F2 + 0.5, hole.z0, 0, true);
    const winSet = (len) => { const o = []; const n = Math.max(1, Math.floor(len / 2.6)); for (let k = 0; k < n; k++) o.push({ c: -len / 2 + (k + 0.5) * len / n, w: 2.0, type: 'window', sill: 0.5, top: 2.6 }); return o; };
    this.wall(it, wallMat, 'x', -D / 2, -W / 2, W / 2, 2.9, F2, winSet(W));
    this.wall(it, wallMat, 'x', D / 2, -W / 2, W / 2, 2.9, F2, winSet(W));
    this.wall(it, wallMat, 'z', -W / 2, -D / 2, D / 2, 2.9, F2, winSet(D));
    this.wall(it, wallMat, 'z', W / 2, -D / 2, D / 2, 2.9, F2, winSet(D));
    // accueil
    const dx = Math.max(-W / 4 - 1, -W / 2 + 3.7);
    it.spots.stand.push({ x: dx, y: 0, z: -D / 2 + 5.0, yaw: Math.PI, staff: true });
    it.spots.chat.push({ x: W / 4, z: -D / 2 + 2.6 });
    it.spots.loops.push([{ x: it.exit.x + 3, z: -D / 2 + 2.8 }, { x: -1.5, z: D / 2 - 1.5 }]);
    const p = kit.obj(dx, -D / 2 + 4.2, 0);
    p(IM.woodDark, 4.0, 1.1, 0.8, 0, 0.55, 0, true); p(IM.stone, 4.1, 0.05, 0.9, 0, 1.12, 0); p(IM.screen, 0.5, 0.32, 0.03, -0.8, 1.32, 0.1);
    this.prop(kit, 'kf_lamp_table', dx + 1.4, 1.145, -D / 2 + 4.2, 0, { h: 0.4 }); this.prop(kit, 'kf_cactus_medium_A', dx + 0.6, 1.145, -D / 2 + 4.25, 0, { h: 0.32 });
    this.sofa(kit, -W / 2 + 1.0, -D / 2 + 3, Math.PI / 2, R);
    it.spots.sit.push(...this.sofaSeats(-W / 2 + 1.0, -D / 2 + 3, Math.PI / 2, 0, 0.62));
    this.sofa(kit, -W / 2 + 1.0, 0.5, Math.PI / 2, R);
    this.plant2(kit, -W / 2 + 0.6, -D / 2 + 0.6); this.plant2(kit, W / 2 - 0.6, -D / 2 + 0.6);
    // ascenseurs (décor)
    for (const x of [-2.2, 0, 2.2]) { kit.box(IM.metal, 1.4, 2.4, 0.06, x - 1.5, 1.2, D / 2 - 0.1); kit.box(IM.dark, 0.04, 2.4, 0.07, x - 1.5, 1.2, D / 2 - 0.1); }
    { // v17 : coin attente (fauteuils, table basse, magazines), fontaine à eau, écran d'accueil, grandes plantes
      for (const o of [-0.7, 0.7]) this.armchair(kit, W / 4 + 1 + o, -D / 2 + 4.6, Math.PI, R);
      if (this.prop(kit, 'kf_table_low', W / 4 + 1, 0, -D / 2 + 3.7, 0, { dim: [1.0, 0.4, 0.55] })) this.colBox(kit, W / 4 + 1, -D / 2 + 3.7, 0, 0, 0, 1.0, 0.55, 0, 0.4); else kit.box(IM.woodDark, 1.0, 0.4, 0.55, W / 4 + 1, 0.2, -D / 2 + 3.7, 0, true);
      this.prop(kit, 'kf_rug_oval_A', W / 4 + 1, 0, -D / 2 + 4.0, 0, { dim: [2.4, 0.012, 1.7] });
      for (let q = 0; q < 3; q++) kit.box(IM.products[q], 0.22, 0.01, 0.3, W / 4 + 0.7 + q * 0.28, 0.405 + q * 0.01, -D / 2 + 3.7);
      kit.box(IM.white, 0.35, 1.0, 0.35, W / 2 - 0.35, 0.5, 0.5, 0, true); kit.geo(IM.glass, cyl(0.14, 0.14, 0.4, 12, W / 2 - 0.35, 1.2, 0.5));
      kit.box(IM.screen, 0.04, 0.9, 1.6, -W / 2 + 0.1, 1.9, -D / 2 + 3); this.plant2(kit, W / 2 - 0.6, D / 2 - 0.6); this.plant2(kit, -W / 2 + 0.6, D / 2 - 0.6);
      it.spots.sit.push({ x: W / 4 + 0.3, y: 0, z: -D / 2 + 4.6, yaw: Math.PI, pel: 0.62 }, { x: W / 4 + 1.7, y: 0, z: -D / 2 + 4.6, yaw: Math.PI, pel: 0.62 });
    }
    this.light(it, -W / 4, H, -D / 4, 1.2); this.light(it, W / 4, H, -D / 4, 1.2); this.light(it, 0, H, D / 4, 1.0);
    // étage : open space
    const O = (x, z, ry) => kit.obj(x, z, ry, F2);
    for (let x = -W / 2 + 2.5; x < hole.x0 - 1.5; x += 3.2) for (let z = -D / 2 + 2.5; z < D / 2 - 2.5; z += 2.8) {
      const q = O(x, z, 0), PRc = PropLib.has('kf_chair_C');
      it.spots.sit.push({ x, y: F2, z: z + (PRc ? 0.6 : 0.66), yaw: Math.PI, pel: PRc ? 0.54 : 0.78, desk: true });
      q(IM.white, 1.6, 0.04, 0.8, 0, 0.74, 0, true); q(IM.dark, 0.05, 0.72, 0.7, -0.75, 0.37, 0); q(IM.dark, 0.05, 0.72, 0.7, 0.75, 0.37, 0);
      q(IM.screen, 0.6, 0.38, 0.03, 0, 1.0, -0.25); q(IM.dark, 0.08, 0.2, 0.08, 0, 0.84, -0.25);
      if (PRc) { this.chair(kit, x, z + 0.6, Math.PI, IM.leather, F2); this.deskStuff(kit, x, F2 + 0.76, z, R); } else q(pick(R, IM.fabric), 0.5, 0.5, 0.5, 0, 0.45, 0.7);
    }
    { // v17 : étage — armoires, imprimante, fontaine, plantes dans les angles
      for (let k = 0; k < 4; k++) kit.box(IM.metal, 0.9, 1.2, 0.45, -W / 2 + 1.0 + k * 0.95, F2 + 0.6, D / 2 - 0.35, 0, true);
      kit.box(IM.white, 0.7, 0.9, 0.55, hole.x0 - 0.6, F2 + 0.45, -D / 2 + 0.5, 0, true); kit.box(IM.dark, 0.5, 0.06, 0.35, hole.x0 - 0.6, F2 + 0.93, -D / 2 + 0.5);
      kit.box(IM.white, 0.35, 1.0, 0.35, hole.x0 - 1.5, F2 + 0.5, -D / 2 + 0.4, 0, true); kit.geo(IM.glass, cyl(0.14, 0.14, 0.4, 12, hole.x0 - 1.5, F2 + 1.2, -D / 2 + 0.4));
      this.plant2(kit, -W / 2 + 0.6, -D / 2 + 0.6, F2); this.plant2(kit, -W / 2 + 0.6, D / 2 - 1.1, F2);
    }
    this.light(it, -W / 4, F2 + 2.9, -D / 4, 1.0); this.light(it, -W / 4, F2 + 2.9, D / 4, 1.0); this.light(it, W / 4, F2 + 2.9, 0, 0.9);
    it.title = 'Immeuble de bureaux';
  },
  sofaSeats(ox, oz, ry, y0, pel) {
    const c = Math.cos(ry), sn = Math.sin(ry), out = [];
    for (const lx of [-0.47, 0.47]) { const lz = -0.12; out.push({ x: ox + lx * c + lz * sn, y: y0, z: oz - lx * sn + lz * c, yaw: ry, pel }); }
    return out;
  },
  /* occupants : personnel, clients, habitants */
  addNPCs(it, R) {
    const S = it.spots, cr = new CrowdRenderer(it.kind === 'club' ? 34 : INT_COMMERCE.has(it.kind) ? 22 : 10, false); it.crowd = cr; it.npcs = []; it.scene.add(cr.group);
    const add = (o) => { const sd = Math.floor(R() * 4294967295), app = o.police ? makeOfficerAppearance(sd) : (o.party || (it.kind === 'club' && !o.staff)) ? makePartyAppearance(sd) : o.staffLook ? makeStaffAppearance(sd, o.staffLook) : makeAppearance(sd); const slot = cr.alloc(app); if (slot < 0) return null;
      const n = Object.assign({ app, slot, y: 0, yaw: 0, mode: 'idle', phase: R() * 6, spd: 0, gesture: 0, gT: 2 + R() * 4, headYaw: 0, t: R() * 10 }, o); it.npcs.push(n); return n; };
    for (const st of S.stand) if (st.staff || R() < 0.75) add({ x: st.x, z: st.z, y: st.y || 0, yaw: st.yaw, mode: st.mode || (R() < 0.3 && !st.staff ? 'text' : 'idle'), talk: st.staff, police: st.police, staffLook: st.look, staff: st.staff });
    const seats = S.sit.slice().sort(() => R() - 0.5);
    const nSit = it.kind === 'lobby' || it.kind === 'station' ? Math.min(seats.length, 6) : INT_COMMERCE.has(it.kind) ? Math.min(seats.length, Math.round(seats.length * (it.kind === 'club' ? 0.6 : 0.45))) : Math.min(seats.length, R() < 0.6 ? 1 : 2);
    for (let k = 0; k < nSit; k++) { const s = seats[k]; add({ x: s.x, z: s.z, y: s.y + (s.pel || 0.62), yaw: s.yaw, mode: 'sit', seatPel: s.pel || 0.62, police: s.police }); }
    for (const d of S.dance) add({ x: d.x, z: d.z, yaw: d.yaw, mode: 'dance', party: true });
    for (const c of S.chat) for (let k = 0; k < 2; k++) { const a = k * Math.PI + R() * 0.3; add({ x: c.x + Math.sin(a) * 0.55, z: c.z + Math.cos(a) * 0.55, yaw: a + Math.PI, mode: 'chat' }); }
    for (const loop of S.loops) {
      const n = it.kind === 'lobby' ? 1 : 1 + (R() < 0.6 ? 1 : 0);
      for (let k = 0; k < n; k++) { const s0 = (k * 2) % loop.length, p0 = loop[s0]; add({ x: p0.x, z: p0.z, mode: 'walk', path: loop, wi: (s0 + 1) % loop.length, speed: 0.95 + R() * 0.35, pause: R() * 3, police: loop.police, staffLook: loop.look }); }
    }
  },
  updateNPCs(it, dt, pl) {
    if (!it.npcs) return;
    for (const f of it.anims) f(dt);
    const P = Interior._P || (Interior._P = { x: 0, y: 0, z: 0, yaw: 0, fall: 0, mode: 'idle', phase: 0, speed: 0, headYaw: 0, gesture: 0, t: 0, lean: 0, nod: 0, textWalk: false });
    for (const n of it.npcs) {
      n.t += dt; let moving = false;
      // v33 : coups de feu — touché : tombe ; les autres lèvent les mains un moment
      n.fallK = lerp(n.fallK || 0, n.dead ? 1 : 0, damp(5, dt)); if (n.scared > 0) n.scared -= dt;
      n.handsK = lerp(n.handsK || 0, n.scared > 0 && !n.dead ? 1 : 0, damp(6, dt));
      if (n.dead || n.scared > 0) n.path = null;
      if (n.path) {
        if (n.pause > 0) { n.pause -= dt; }
        else {
          const w = n.path[n.wi], dx = w.x - n.x, dz = w.z - n.z, d = Math.hypot(dx, dz);
          // s'arrête si le joueur barre le passage
          const fx = dx / (d || 1), fz = dz / (d || 1), px = pl.x - n.x, pz = pl.z - n.z, fw = px * fx + pz * fz;
          const blocked = Math.abs(pl.y - n.y) < 1.5 && fw > 0 && fw < 1.3 && Math.abs(px * fz - pz * fx) < 0.55;
          if (d < 0.2) { n.wi = (n.wi + 1) % n.path.length; if (Math.random() < 0.35) n.pause = 1.5 + Math.random() * 4; }
          else if (!blocked) { const st = Math.min(d, n.speed * dt); n.x += fx * st; n.z += fz * st; n.yaw = lerpAngle(n.yaw, Math.atan2(dx, dz), damp(8, dt)); moving = true; }
        }
      }
      n.spd = lerp(n.spd, moving ? n.speed : 0, damp(8, dt));
      if (moving) n.phase += dt * gaitRate(n.spd, n.app.height, n.app.stride);
      // gestes : conversation et personnel qui accueille
      if (n.mode === 'chat' || n.talk) { n.gT -= dt; if (n.gT < 0) { n.gT = 2 + Math.random() * 5; n.gOn = 1 + Math.random(); } if (n.gOn > 0) n.gOn -= dt; }
      n.gesture = lerp(n.gesture, n.gOn > 0 ? 1 : 0, damp(4, dt));
      // regard vers le joueur
      const dx = pl.x - n.x, dz = pl.z - n.z, d = Math.hypot(dx, dz);
      const hy = (d < 6 && Math.abs(pl.y - n.y) < 1.8) ? clamp(wrapAngle(Math.atan2(dx, dz) - n.yaw), -1.1, 1.1) : 0;
      n.headYaw = lerp(n.headYaw, hy, damp(3, dt));
      P.x = n.x; P.z = n.z; P.yaw = n.yaw; P.phase = n.phase; P.speed = n.spd; P.headYaw = n.headYaw; P.gesture = n.gesture; P.t = n.t; P.nod = n.mode === 'chat' ? Math.sin(n.t * 2.2) * 0.04 : 0;
      P.mode = n.mode === 'walk' ? (n.spd > 0.1 ? 'walk' : 'idle') : n.mode;
      P.fall = n.fallK || 0; P.hands = n.handsK || 0; if (n.dead || n.scared > 0) { if (P.mode === 'walk') P.mode = 'idle'; }
      P.y = n.mode === 'sit' ? n.y - 0.56 * (n.app.height / 1.75) : n.y;
      poseHuman(it.crowd, n.slot, n.app, P);
    }
    it.crowd.commit();
  },
  /* hauteur du sol à l'intérieur */
  floorAt(it, x, z, curY) {
    if (it.floorFn) return it.floorFn(x, z, curY);
    let best = 0;
    const s = it.stairs;
    if (s && x > s.x0 - 0.05 && x < s.x1 + 0.05 && z > s.z0 - 0.3 && z < s.z1 + 0.2) {
      const h = clamp((z - s.z0) / (s.z1 - s.z0), 0, 1) * s.h;
      if (h <= curY + 0.55) best = Math.max(best, h);
    }
    const u = it.upper;
    if (u && u.y <= curY + 0.55) {
      const inHole = x > u.hole.x0 && x < u.hole.x1 && z > u.hole.z0 && z < u.hole.z1;
      if (!inHole && Math.abs(x) < it.W / 2 && Math.abs(z) < it.D / 2) best = Math.max(best, u.y);
    }
    return best;
  },
};

/* ------------------------- piéton joueur ------------------------- */
const Foot = {
  pos: new THREE.Vector3(), yaw: 0, vy: 0, model: null, phase: 0, speed: 0, inside: null, onGround: true,
  init(scene) {
    this.crowd = new CrowdRenderer(1, true);
    this.app = Object.assign(makeAppearance(424242), { rb: -1, female: false, height: 1.8, build: 1.02, top: 0x2b3a55, sleeve: 0x2b3a55, bottom: 0x1b1c20, legLow: 0x1b1c20, skirt: false, hairStyle: 'short', beard: false, backpack: false, bag: false, phone: false, elder: false, shoes: 0xf0f0ee, skin: 0xdcab84, hair: 0x2b1d14 });
    this.crowd.alloc(this.app);
    this.model = this.crowd.group;
    this.P = { x: 0, y: 0, z: 0, yaw: 0, fall: 0, mode: 'idle', phase: 0, amp: 0, headYaw: 0, gesture: 0, t: 0, lean: 0, nod: 0, textWalk: false };
    this.pose(0);
  },
  pose(dt) {
    const P = this.P; P.t += dt; const prev = this.spd || 0; this.spd = this.speed; P.phase = this.phase; P.mode = this.spd > 0.06 ? 'walk' : 'idle'; P.speed = this.spd; P.hands = this.hands || 0; P.aim = this.aim || 0; P.draw = this.draw || 0; P.gesture = Math.max(typeof Life !== 'undefined' ? Life.gesture() : 0, typeof Cine !== 'undefined' ? Cine.gesture() : 0);
    if (this.swingT > 0) { this.swingT = Math.max(0, this.swingT - dt); P.swing = 1 - this.swingT / 0.42; P.swingK = this.swingK || 1; } else P.swing = 0;   // v47 : geste de frappe ou de lancer
    if (this.rag) { P.x = this.pos.x; P.y = this.pos.y; P.z = this.pos.z; P.yaw = this.yaw; Rag.toPose(P, this); } else { P.rag = null; P.x = P.y = P.z = 0; P.yaw = 0; P.fall = 0; }
    // réactions du corps : penché en avant à l'accélération, en arrière au freinage, incliné dans les virages
    if (dt > 0) { const acc = (this.spd - prev) / dt, yr = wrapAngle(this.yaw - (this._py === undefined ? this.yaw : this._py)) / dt; this._py = this.yaw;
      P.lean = lerp(P.lean || 0, clamp(acc * 0.035, -0.12, 0.16), damp(6, dt)); P.bank = lerp(P.bank || 0, clamp(-yr * this.spd * 0.03, -0.18, 0.18), damp(6, dt)); }
    poseHuman(this.crowd, 0, this.app, P); this.crowd.commit();
  },
  colTmp: [],
  stam: 100, exhausted: false,
  move(dt, mx, mz, run, camYaw, colliders, extraBodies) {
    const len = Math.hypot(mx, mz);
    // v47 : endurance : la course vide la jauge (≈ 8 s), la marche et l'arrêt la remplissent ; à bout de souffle, on marche
    const LF = typeof Life !== 'undefined' ? Life : null;
    if (run && len > 0.3 && !this.exhausted) { this.stam = Math.max(0, this.stam - dt * 12.5 * (LF ? LF.drainMul() : 1)); if (this.stam <= 0) { this.exhausted = true; if (typeof UIHooks !== 'undefined') UIHooks.toast('À bout de souffle'); } }
    else { this.stam = Math.min(100, this.stam + dt * (len > 0.3 ? 9 : 17) * (LF ? LF.regenMul() : 1)); if (this.exhausted && this.stam > 35) this.exhausted = false; }
    const canRun = run && !this.exhausted;
    const sp = this.aimSlow ? 1.5 : canRun ? lerp(3.3, 4.6, clamp(this.stam / 30, 0, 1)) * (LF ? LF.speedMul() : 1) : 1.9;   // course soutenue réaliste (≈ 16,5 km/h), qui faiblit en fin de jauge ; en visée : pas lents
    let tvx = 0, tvz = 0;
    if (len > 0.08) {
      const k = Math.min(1, len);
      const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
      const rx = -fz, rz = fx;
      tvx = (fx * mz + rx * mx) / len * sp * k; tvz = (fz * mz + rz * mx) / len * sp * k;
    }
    // inertie du corps : on prend de la vitesse en ~0,3 s et on s'arrête en ~0,25 s (les pieds ne glissent plus)
    const V = this.vel || (this.vel = { x: 0, z: 0 });
    const a = damp(len > 0.08 ? (Math.hypot(tvx, tvz) > Math.hypot(V.x, V.z) ? 7 : 9) : 10, dt);
    V.x = lerp(V.x, tvx, a); V.z = lerp(V.z, tvz, a);
    // demi-tour : on freine d'abord dans l'ancienne direction au lieu de glisser à reculons
    if (len > 0.08 && V.x * tvx + V.z * tvz < 0) { V.x *= 1 - damp(8, dt); V.z *= 1 - damp(8, dt); }
    const vx = V.x, vz = V.z;
    this.speed = Math.hypot(vx, vz);
    if (this.lockYaw !== null && this.lockYaw !== undefined) this.yaw = lerpAngle(this.yaw, this.lockYaw, damp(16, dt));   // arme en joue : le corps suit le viseur, on se déplace en pas chassés
    else if (this.speed > 0.15) this.yaw = lerpAngle(this.yaw, Math.atan2(vx, vz), damp(this.speed > 3 ? 8 : 11, dt));
    else if (len > 0.08) this.yaw = lerpAngle(this.yaw, Math.atan2(tvx, tvz), damp(8, dt));
    this.pos.x += vx * dt; this.pos.z += vz * dt;
    // collisions
    const r = 0.32;
    for (let it2 = 0; it2 < 2; it2++) {
      for (const c of colliders) {
        if (c.dead || c.y1 < this.pos.y + 0.35 || c.y0 > this.pos.y + 1.6) continue;
        const px = clamp(this.pos.x, c.minX, c.maxX), pz = clamp(this.pos.z, c.minZ, c.maxZ);
        let dx = this.pos.x - px, dz = this.pos.z - pz; const d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          if (d2 < 1e-8) {
            const l = this.pos.x - c.minX, rr = c.maxX - this.pos.x, b = this.pos.z - c.minZ, t = c.maxZ - this.pos.z, m = Math.min(l, rr, b, t);
            if (m === l) this.pos.x = c.minX - r; else if (m === rr) this.pos.x = c.maxX + r; else if (m === b) this.pos.z = c.minZ - r; else this.pos.z = c.maxZ + r;
          } else { const d = Math.sqrt(d2); this.pos.x += dx / d * (r - d); this.pos.z += dz / d * (r - d); }
        }
      }
      if (extraBodies) for (const bdy of extraBodies) {
        const f = fwdOf(bdy.yaw);
        for (const o of bdy.circles) {
          const cx = bdy.pos.x + f.x * o, cz = bdy.pos.z + f.z * o;
          const dx = this.pos.x - cx, dz = this.pos.z - cz, d = Math.hypot(dx, dz), R2 = bdy.rad + r;
          if (d < R2 && d > 1e-4) { this.pos.x += dx / d * (R2 - d); this.pos.z += dz / d * (R2 - d); }
        }
      }
    }
    // v44 : les passants sont solides : on les bouscule (ils reculent), en courant on peut les faire tomber
    if (typeof Peds !== 'undefined' && !this.inside && Game.mode === 'foot') {
      for (const p of Peds.list) {
        if (!p.near || p.state === 'rag' || p.state === 'down' || p.state === 'getup') continue;
        const dx = this.pos.x - p.pos.x, dz = this.pos.z - p.pos.z, d2 = dx * dx + dz * dz, R0 = 0.56;
        if (d2 >= R0 * R0 || Math.abs(this.pos.y - p.pos.y) > 1.2) continue;
        const d = Math.sqrt(d2) || 1e-3, nx = dx / d, nz = dz / d, pen = R0 - d;
        const vn = -((this.vel ? this.vel.x : 0) * nx + (this.vel ? this.vel.z : 0) * nz);   // vitesse vers le passant
        if (vn > 3.6 && p.state !== 'sit') {   // percuté en pleine course : il tombe
          p.state = 'down'; p.wps = null; p.t = 1.1 + Math.random() * 0.8; p.fall = p.fall || 0;
          p.vel = p.vel || new THREE.Vector3(); p.vel.set(-nx * vn * 0.7, 0, -nz * vn * 0.7);
          if (this.vel) { this.vel.x *= 0.45; this.vel.z *= 0.45; }
          if (typeof Minds !== 'undefined') { Minds.remember(p, 'le joueur l\'a fait tomber en courant'); Minds.mind(p).anger += 1; Minds.sayPick(p, 'bump'); }
          continue;
        }
        // poussée partagée : il recule plus que toi (assis : il ne bouge pas)
        const share = p.state === 'sit' ? 0 : 0.6;
        this.pos.x += nx * pen * (1 - share); this.pos.z += nz * pen * (1 - share);
        if (share) Peds.shove(p, -nx * pen * share, -nz * pen * share);
        if (this.vel && vn > 0) { this.vel.x += nx * vn * 0.6; this.vel.z += nz * vn * 0.6; }
      }
    }
    this.phase += dt * gaitRate(this.speed, this.app.height, this.app.stride);
    this.pose(dt);
  },
};
const _fw = { x: 0, z: 0 };
function fwdOf(yaw) { _fw.x = Math.sin(yaw); _fw.z = Math.cos(yaw); return _fw; }

/* textures d'intérieur (panneau d'avis de recherche) */
const _IT = {};
function interiorTex() {
  if (_IT.board || HEADLESS) return _IT;
  _IT.board = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#b8946a'; g.fillRect(0, 0, w, h); const R = rng(5);
    for (let k = 0; k < 6; k++) {
      const x = 16 + (k % 3) * 166, y = 14 + Math.floor(k / 3) * 120, ww = 140, hh = 108;
      g.save(); g.translate(x + ww / 2, y + hh / 2); g.rotate((R() - 0.5) * 0.08); g.fillStyle = '#f2ecdc'; g.fillRect(-ww / 2, -hh / 2, ww, hh);
      g.fillStyle = '#8a1d1d'; g.font = 'bold 15px Arial, sans-serif'; g.textAlign = 'center'; g.fillText(k < 4 ? 'AVIS DE RECHERCHE' : 'INFORMATION', 0, -hh / 2 + 18);
      g.fillStyle = '#5a5550'; g.beginPath(); g.arc(-30, 8, 18, 0, 7); g.fill(); g.fillRect(-52, 26, 44, 22);
      g.fillStyle = '#333'; for (let l = 0; l < 4; l++) g.fillRect(4, -8 + l * 12, 52, 3);
      g.restore();
    }
    g.fillStyle = '#c33'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(30 + (k % 3) * 166 + 56, 18 + Math.floor(k / 3) * 120, 4, 0, 7); g.fill(); }
  });
  return _IT;
}
