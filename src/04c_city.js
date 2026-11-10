/* =====================================================================
   Module 04c : ville dense — commerces, enseignes, lieux identifiables,
   nouveaux types d'îlots et mobilier urbain supplémentaire.
   Toutes les marques et enseignes sont inventées.
   ===================================================================== */

/* catalogue des commerces : [nom, catégorie, fond, texte, pictogramme] */
const BIZ = [
  ['Marché Pom', 'superette', '#1f7a3a', '#ffffff', 'basket'],
  ['Proxi Lune', 'superette', '#e8e2d0', '#1d3f7a', 'basket'],
  ['Le Fournil', 'bakery', '#6e4320', '#ffe7b0', 'bread'],
  ['Pharmacie', 'pharmacy', '#1d8a4a', '#ffffff', 'cross'],
  ['Café du Port', 'cafe', '#3b2a1e', '#f2d7a0', 'cup'],
  ['Bistrot Lumière', 'restaurant', '#7a1d22', '#f6e7c8', 'fork'],
  ['Pizzeria Vesuvio', 'pizza', '#1f4e3a', '#ffcf5a', 'fork'],
  ['Sushi Kumo', 'sushi', '#151515', '#ff5a4a', 'fork'],
  ['Burger Bolt', 'burger', '#e0a315', '#3a1a08', 'bolt'],
  ['Banque Hélios', 'bank', '#14315a', '#e8d29a', 'columns'],
  ['Crédit Azur', 'bank', '#f2f2ee', '#1c5aa8', 'columns'],
  ['Coiffure Mèche', 'hair', '#2a2a2e', '#f2a7c3', 'scissors'],
  ['Fleurs & Co', 'florist', '#e8e2d4', '#7a2a5a', 'flower'],
  ['Librairie Plume', 'books', '#24324f', '#e8d8b0', 'book'],
  ['Optique Iris', 'optic', '#ffffff', '#1f6fb5', 'glasses'],
  ['Tabac Presse', 'tobacco', '#c4161c', '#ffffff', 'diamond'],
  ['Laverie Bulle', 'laundry', '#2f8fc9', '#ffffff', 'drop'],
  ['Sport Zénith', 'sport', '#101820', '#36d07a', 'bolt'],
  ['Atelier Mode', 'fashion', '#f4f0ea', '#151515', 'none'],
  ['Pas de Velours', 'shoes', '#5a2a3a', '#f4e1d0', 'none'],
  ['Immo Clé', 'realestate', '#f2f2ee', '#c06a1a', 'key'],
  ['Assurances Rempart', 'insurance', '#22476e', '#ffffff', 'shield'],
  ['Bijouterie Éclat', 'jewel', '#141414', '#e8c46a', 'diamond'],
  ['Moustache', 'pets', '#f2c94c', '#3a2a14', 'paw'],
  ['Électro Volt', 'electro', '#1a1a1a', '#ffd21a', 'bolt'],
  ['Onde Mobile', 'phone', '#5b2bb8', '#ffffff', 'wave'],
  ['Boucherie', 'butcher', '#8c1c1c', '#ffffff', 'none'],
  ['Fromagerie', 'cheese', '#f3e2a8', '#5a3a10', 'none'],
  ['Kebab Anatol', 'kebab', '#c43a12', '#ffe9b0', 'fork'],
  ['Thé Jade', 'tea', '#1e5a4a', '#e2f2d8', 'cup'],
  ['Glacier Polaire', 'icecream', '#d8f0fa', '#2a5aa8', 'cone'],
  ['Garage Mécanique', 'garage', '#20262e', '#ff8a1a', 'wrench'],
  ['Auto Prestige', 'dealer', '#0d0d0f', '#e0e4ea', 'car'],
  ['Volta Automobiles', 'dealer', '#e8eef2', '#0e5a8a', 'car'],
  ['Hôtel Astoria', 'hotel', '#1c1c24', '#e8cf8a', 'star'],
  ['Galerie Horizon', 'mall', '#ffffff', '#d2382a', 'bag'],
  ['Parking', 'parking', '#1d5fbf', '#ffffff', 'P'],
  ['Grand Panier', 'supermarket', '#d8262a', '#ffffff', 'basket'],
  ['Station Express', 'gas', '#0f5a3a', '#ffe14a', 'drop'],
  ['Carrosserie Duval', 'garage', '#e8e8e4', '#b5241c', 'wrench'],
  ['Brasserie Comète', 'restaurant', '#1c2a1c', '#f0c46a', 'fork'],
  ['Boulangerie Épi', 'bakery', '#f1e3c4', '#6e3a14', 'bread'],
  ['Hôpital Saint-Clair', 'hospital', '#ffffff', '#c8231e', 'cross'],
  ['Urgences', 'hospital', '#c8231e', '#ffffff', 'cross'],
  ['École des Tilleuls', 'school', '#f2e6c8', '#24324f', 'book'],
  ['Mairie', 'civic', '#24324f', '#f2e6c8', 'columns'],
  ['Médiathèque', 'civic', '#3a2a5a', '#f2e6c8', 'book'],
  ['Le Néon', 'club', '#0a0612', '#ff3ad0', 'star'],
  ['Club Orbite', 'club', '#060a18', '#3ad8ff', 'diamond'],
  ['Velours Noir', 'club', '#14060c', '#ff5a7a', 'star'],
  ['Armurerie Le Viseur', 'gun', '#16181b', '#e6b422', 'target'],   // v25 : armureries (enseignes originales)
  ['Calibre & Chasse', 'gun', '#2a2418', '#f0e2b0', 'target'],
];
const BIZ_CAT = {};
BIZ.forEach((b, i) => { (BIZ_CAT[b[1]] = BIZ_CAT[b[1]] || []).push(i); });
const BIZ_RETAIL = BIZ.map((b, i) => i).filter(i => !['garage', 'dealer', 'hotel', 'mall', 'parking', 'supermarket', 'gas', 'hospital', 'school', 'civic', 'club', 'gun'].includes(BIZ[i][1]));
const BIZ_FOOD = new Set(['cafe', 'restaurant', 'pizza', 'sushi', 'burger', 'kebab', 'tea', 'icecream', 'bakery']);
const bizOf = (cat, R) => { const L = BIZ_CAT[cat]; return L[Math.floor(R() * L.length)]; };
function gunBlock(cx, cz) { const h = Math.sin(cx * 12.9898 + cz * 78.233) * 43758.5453; return h - Math.floor(h) < 0.08; }
const BIZ_COLS = 4, BIZ_ROWS = 16;

const CityLib = {
  init() {
    if (this.ready) return; this.ready = true;
    /* atlas des enseignes (256×64 par enseigne) */
    Tex.biz = canvasTex(1024, 1024, (g, w, h) => {
      const cw = w / BIZ_COLS, rh = h / BIZ_ROWS;
      BIZ.forEach(([name, cat, bg, fg, pic], k) => {
        const x = (k % BIZ_COLS) * cw, y = Math.floor(k / BIZ_COLS) * rh;
        g.fillStyle = bg; g.fillRect(x, y, cw, rh);
        g.strokeStyle = fg; g.globalAlpha = 0.45; g.lineWidth = 3; g.strokeRect(x + 5, y + 5, cw - 10, rh - 10); g.globalAlpha = 1;
        let tx = x + cw / 2;
        if (pic !== 'none') { this.picto(g, pic, x + 34, y + rh / 2, 20, fg, bg); tx = x + 34 + (cw - 34) / 2 + 6; }
        g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
        const serif = k % 3 === 0 || cat === 'restaurant' || cat === 'jewel' || cat === 'hotel' || cat === 'books';
        let fs = 30; g.font = '800 ' + fs + 'px ' + (serif ? 'Georgia, "Times New Roman", serif' : '"Arial Black", Arial, sans-serif');
        const maxW = pic !== 'none' ? cw - 84 : cw - 24;
        while (g.measureText(name).width > maxW && fs > 14) { fs -= 2; g.font = '800 ' + fs + 'px ' + (serif ? 'Georgia, serif' : '"Arial Black", Arial, sans-serif'); }
        g.fillText(name, tx, y + rh / 2 + 2);
      });
    });
    Tex.biz.wrapS = Tex.biz.wrapT = THREE.ClampToEdgeWrapping;
    M.bizSign = std({ map: Tex.biz, emissiveMap: Tex.biz, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.45 });
    M.bizSign.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSign;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>
  vUv = vec2((mod(aSign, ${BIZ_COLS}.0) + mix(0.012, 0.988, uv.x)) / ${BIZ_COLS}.0, (${BIZ_ROWS - 1}.0 - floor(aSign / ${BIZ_COLS}.0) + mix(0.03, 0.97, uv.y)) / ${BIZ_ROWS}.0);`);
    };
    M.bizSign.customProgramCacheKey = () => 'bizsign';
    M.signBox = std({ color: 0x1b1c1f, roughness: 0.5, metalness: 0.5 });
    M.planter = std({ color: 0x8d8a83, roughness: 0.9 });
    M.shrub = std({ color: 0x3f6a2c, roughness: 0.95 });
    if (typeof Foliage !== 'undefined' && Foliage.boxMat) Foliage.boxMat(M.shrub);   // v30 : texture de feuilles
    M.parasol = std({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide });
    M.cafeTable = std({ color: 0x2b2b2e, roughness: 0.5, metalness: 0.6 });
    M.tire = std({ color: 0x161616, roughness: 0.9 });
    M.barrier = std({ color: 0xffffff, roughness: 0.5 });
    M.deck = std({ color: 0xa7a49d, roughness: 0.92 });
    M.steelBlue = std({ color: 0x3a5a7a, roughness: 0.45, metalness: 0.6 });
    // géométries
    GeoLib.signPlane = new THREE.PlaneGeometry(1, 1);
    GeoLib.signBack = bx(1.04, 1.1, 0.12, 0, 0, -0.07);
    GeoLib.bollard = mergeGeos([cyl(0.09, 0.11, 0.9, 8, 0, 0.45, 0), cyl(0.1, 0.1, 0.06, 8, 0, 0.92, 0)]);
    GeoLib.planter = bx(1.6, 0.6, 0.8, 0, 0.3, 0);
    const sh = new THREE.IcosahedronGeometry(0.55, 1); sh.scale(1.35, 0.6, 0.62); sh.translate(0, 0.82, 0);
    const sp = sh.attributes.position; for (let i = 0; i < sp.count; i++) { const k = 1 + vnoise(sp.getX(i) * 4, sp.getZ(i) * 4 + sp.getY(i) * 2, 5) * 0.22; sp.setXYZ(i, sp.getX(i) * k, 0.6 + (sp.getY(i) - 0.6) * k, sp.getZ(i) * k); }
    sh.computeVertexNormals(); GeoLib.shrub = sh;
    // vélo (cadre + selle + guidon ; les roues sont un second maillage instancié), axe du vélo selon z
    { const tube = (x0, y0, z0, x1, y1, z1, r) => { const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), g = new THREE.CylinderGeometry(r, r, L, 5, 1); g.translate(0, L / 2, 0); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0).normalize()); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)); g.translate(x0, y0, z0); return g; };
      const rw = -0.52, fw = 0.52, hub = 0.34, bb = [0, 0.3, -0.02], st = [0, 0.82, -0.18], ht = [0, 0.86, 0.38];
      GeoLib.bike = mergeGeos([tube(0, hub, rw, ...bb, 0.016), tube(0, hub, rw, ...st, 0.014), tube(...bb, ...st, 0.018), tube(...bb, ...ht, 0.02), tube(...st, ...ht, 0.018), tube(0, hub, fw, ...ht, 0.016),
        tube(0, 0.86, 0.38, 0, 1.0, 0.34, 0.016), tube(-0.24, 1.0, 0.34, 0.24, 1.0, 0.34, 0.014), bx(0.1, 0.05, 0.24, 0, 0.88, -0.22)]);
      const wheel = (z) => new THREE.TorusGeometry(0.33, 0.022, 4, 16).rotateY(Math.PI / 2).translate(0, hub, z);
      GeoLib.bikeW = mergeGeos([wheel(rw), wheel(fw), cyl(0.04, 0.04, 0.1, 6, 0, hub, rw, 0, 0, Math.PI / 2), cyl(0.04, 0.04, 0.1, 6, 0, hub, fw, 0, 0, Math.PI / 2)]); }
    GeoLib.grate = mergeGeos([bx(1.3, 0.025, 0.1, 0, 0.0125, 0.6), bx(1.3, 0.025, 0.1, 0, 0.0125, -0.6), bx(0.1, 0.025, 1.1, 0.6, 0.0125, 0), bx(0.1, 0.025, 1.1, -0.6, 0.0125, 0), ...[-0.3, 0, 0.3].map(o => bx(0.04, 0.02, 1.1, o, 0.01, 0))]);
    // colonne d'affichage : fût, chapeau, affiche enroulée (4 variantes d'affiche)
    GeoLib.adColumn = mergeGeos([cyl(0.6, 0.62, 0.35, 16, 0, 0.175, 0), cyl(0.52, 0.52, 2.4, 16, 0, 1.55, 0), cyl(0.66, 0.6, 0.18, 16, 0, 2.84, 0), sph(0.45, 12, 6, 0, 2.93, 0, 1, 0.55, 1)]);
    GeoLib.adPoster = [0, 1, 2, 3].map(k => { const g = new THREE.CylinderGeometry(0.56, 0.56, 1.7, 20, 1, true); g.translate(0, 1.5, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, (3 - k) * 0.25 + uv.getY(i) * 0.25); return g; });
    M.adPoster = std({ map: Tex.billboards, roughness: 0.55, emissive: 0xffffff, emissiveMap: Tex.billboards, emissiveIntensity: 0 });
    GeoLib.rack = mergeGeos([0, 1, 2, 3].map(k => new THREE.TorusGeometry(0.38, 0.025, 4, 10, Math.PI).translate(k * 0.55 - 0.82, 0.02, 0)));
    GeoLib.table = mergeGeos([cyl(0.36, 0.36, 0.03, 12, 0, 0.74, 0), cyl(0.025, 0.025, 0.72, 6, 0, 0.37, 0), cyl(0.22, 0.22, 0.02, 10, 0, 0.01, 0),
      bx(0.42, 0.04, 0.42, 0.62, 0.45, 0), bx(0.42, 0.42, 0.04, 0.62, 0.66, 0.2), bx(0.42, 0.04, 0.42, -0.62, 0.45, 0), bx(0.42, 0.42, 0.04, -0.62, 0.66, -0.2)]);
    GeoLib.parasol = mergeGeos([cyl(0.03, 0.03, 2.3, 6, 0, 1.15, 0), cyl(0.02, 1.3, 0.35, 8, 0, 2.3, 0, 0, 0, 0, true)]);
    // v29 : mobilier supplémentaire — armoire technique, distributeurs de journaux, scooters, sacs-poubelle, cônes de chantier
    GeoLib.cabinet = mergeGeos([bx(0.92, 0.12, 0.42, 0, 0.06, 0), bx(0.86, 1.12, 0.36, 0, 0.68, 0), bx(0.94, 0.05, 0.42, 0, 1.265, 0), bx(0.02, 0.9, 0.01, 0, 0.66, 0.185), bx(0.06, 0.08, 0.02, 0.2, 0.75, 0.19)]);
    GeoLib.newsBox = mergeGeos([cyl(0.025, 0.025, 0.55, 6, -0.17, 0.27, 0), cyl(0.025, 0.025, 0.55, 6, 0.17, 0.27, 0), bx(0.46, 0.62, 0.4, 0, 0.86, 0), bx(0.48, 0.05, 0.42, 0, 1.19, 0), bx(0.36, 0.26, 0.01, 0, 0.92, 0.205)]);
    { const body = [bx(0.26, 0.08, 0.8, 0, 0.3, -0.05), bx(0.3, 0.3, 0.55, 0, 0.5, -0.32), bx(0.24, 0.1, 0.5, 0, 0.7, -0.32), bx(0.2, 0.42, 0.14, 0, 0.55, 0.33), cyl(0.025, 0.025, 0.42, 6, 0, 0.95, 0.36, 0.35, 0, 0), cyl(0.02, 0.02, 0.6, 6, 0, 1.12, 0.42, 0, 0, Math.PI / 2), bx(0.14, 0.1, 0.06, 0, 1.05, 0.47)];
      GeoLib.scooter = mergeGeos(body);
      const wheel = (z) => new THREE.TorusGeometry(0.17, 0.055, 5, 12).rotateY(Math.PI / 2).translate(0, 0.2, z);
      GeoLib.scooterW = mergeGeos([wheel(-0.52), wheel(0.48), cyl(0.012, 0.012, 0.55, 5, 0, 0.45, 0.47, 0.3, 0, 0)]); }
    { const bag = (x, z, s, k) => { const g = new THREE.IcosahedronGeometry(0.3 * s, 1); g.scale(1, 0.85, 0.9); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, y < 0 ? y * 0.45 : y); if (y > 0.18 * s) { p.setX(i, p.getX(i) * 0.5); p.setZ(i, p.getZ(i) * 0.5); } } g.computeVertexNormals(); g.rotateY(k); g.translate(x, 0.12 * s, z); return g; };
      GeoLib.bags = mergeGeos([bag(0, 0, 1, 0.3), bag(0.42, 0.12, 0.85, 1.1), bag(0.18, -0.38, 0.9, 2.0), bag(-0.36, -0.2, 0.8, 2.9)]); }
    GeoLib.cone = mergeGeos([bx(0.36, 0.035, 0.36, 0, 0.0175, 0), cyl(0.035, 0.14, 0.62, 10, 0, 0.345, 0)]);
    M.bags = std({ color: 0xffffff, roughness: 0.32, metalness: 0.0 });
    M.cone = std({ color: 0xff5a14, roughness: 0.55 });
    GeoLib.tires = mergeGeos([0, 1, 2, 3].map(k => new THREE.TorusGeometry(0.3, 0.11, 6, 12).rotateX(Math.PI / 2).translate(0, 0.11 + k * 0.22, 0)));
    GeoLib.cart = mergeGeos([bx(2.4, 0.9, 0.05, 0, 0.45, 0.45), bx(2.4, 0.9, 0.05, 0, 0.45, -0.45), bx(0.05, 0.9, 0.9, 1.2, 0.45, 0), bx(2.4, 0.06, 0.9, 0, 1.1, 0)]);
    GeoLib.barrier = mergeGeos([bx(0.35, 1.0, 0.35, 0, 0.5, 0), bx(3.6, 0.09, 0.07, 1.9, 0.95, 0)]);
    GeoLib.totem = mergeGeos([bx(0.35, 6, 0.35, -0.9, 3, 0), bx(0.35, 6, 0.35, 0.9, 3, 0), bx(2.6, 1.6, 0.4, 0, 6.4, 0)]);
    GeoLib.flagPole = cyl(0.05, 0.07, 7, 6, 0, 3.5, 0);
    GeoLib.pennant = new THREE.PlaneGeometry(0.8, 2.2, 8, 4).translate(0.4, 0, 0);
    GeoLib.column = cyl(0.32, 0.36, 1, 12, 0, 0.5, 0);
    GeoLib.rollDoor = bx(1, 1, 0.08, 0, 0.5, 0);
    M.pennant = std({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide });
    // oriflammes qui ondulent au vent (phase propre à chaque mât)
    M.pennant.onBeforeCompile = (sh) => { sh.uniforms.uTime = U.time; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = 0.0;
      #ifdef USE_INSTANCING
      ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.21;
      #endif
      float fw = clamp(position.x / 0.8, 0.0, 1.0);
      transformed.z += (sin(position.x * 5.0 - uTime * 5.0 + ph) * 0.12 + sin(position.y * 2.2 - uTime * 3.1 + ph) * 0.05) * fw;`); };
    M.pennant.customProgramCacheKey = () => 'pennant';
    M.rollDoor = std({ color: 0x8a9096, roughness: 0.55, metalness: 0.6 });
  },
  helipadTex() { return canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#3a3d40'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2f2ee'; g.lineWidth = 10; g.beginPath(); g.arc(w / 2, h / 2, w * 0.42, 0, 7); g.stroke(); g.fillStyle = '#f2f2ee'; g.font = '900 150px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', w / 2, h / 2 + 8); }); },
  /* pictogrammes simples dessinés au canvas */
  picto(g, pic, cx, cy, r, fg, bg) {
    g.save(); g.fillStyle = fg; g.strokeStyle = fg; g.lineWidth = 4; g.lineCap = 'round';
    const P = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(cx + x * r, cy + y * r) : g.moveTo(cx + x * r, cy + y * r)); };
    switch (pic) {
      // v40 : pictogrammes du pôle (avion, ancre, bateau, usine, tour de contrôle)
      case 'plane': P([[0, -1.05], [0.13, -0.8], [0.13, -0.25], [1, 0.25], [1, 0.45], [0.13, 0.15], [0.12, 0.65], [0.42, 0.9], [0.42, 1.02], [0, 0.92], [-0.42, 1.02], [-0.42, 0.9], [-0.12, 0.65], [-0.13, 0.15], [-1, 0.45], [-1, 0.25], [-0.13, -0.25], [-0.13, -0.8]]); g.closePath(); g.fill(); break;
      case 'anchor': g.lineWidth = Math.max(2, r * 0.2); P([[0, -0.6], [0, 0.95]]); g.stroke(); g.beginPath(); g.arc(cx, cy - r * 0.78, r * 0.2, 0, 7); g.stroke(); P([[-0.45, -0.3], [0.45, -0.3]]); g.stroke(); g.beginPath(); g.arc(cx, cy + r * 0.15, r * 0.8, 0.35, Math.PI - 0.35); g.stroke(); P([[-0.95, 0.25], [-0.75, 0.55], [-0.55, 0.3]]); g.fill(); P([[0.95, 0.25], [0.75, 0.55], [0.55, 0.3]]); g.fill(); break;
      case 'ship': P([[-1, 0.2], [1, 0.2], [0.7, 0.75], [-0.75, 0.75]]); g.closePath(); g.fill(); g.fillRect(cx - r * 0.55, cy - r * 0.35, r * 0.9, r * 0.5); g.fillRect(cx - r * 0.3, cy - r * 0.8, r * 0.3, r * 0.5); break;
      case 'sail': P([[0.05, -1], [0.05, 0.45], [0.85, 0.45]]); g.closePath(); g.fill(); P([[-0.1, -0.7], [-0.1, 0.45], [-0.75, 0.45]]); g.closePath(); g.fill(); P([[-0.95, 0.6], [0.95, 0.6], [0.65, 0.95], [-0.7, 0.95]]); g.closePath(); g.fill(); break;
      case 'factory': P([[-1, 0.95], [-1, -0.1], [-0.4, 0.25], [-0.4, -0.1], [0.2, 0.25], [0.2, -0.1], [0.55, 0.12], [0.55, -0.95], [0.85, -0.95], [0.85, 0.95]]); g.closePath(); g.fill(); break;
      case 'tower': g.fillRect(cx - r * 0.18, cy - r * 0.3, r * 0.36, r * 1.3); P([[-0.6, -0.35], [0.6, -0.35], [0.45, -0.85], [-0.45, -0.85]]); g.closePath(); g.fill(); g.fillRect(cx - r * 0.5, cy + r * 0.85, r, r * 0.15); break;
      case 'cross': g.fillRect(cx - r * 0.3, cy - r, r * 0.6, r * 2); g.fillRect(cx - r, cy - r * 0.3, r * 2, r * 0.6); break;
      case 'target': g.lineWidth = Math.max(2, r * 0.18); g.beginPath(); g.arc(cx, cy, r * 0.82, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, cy, r * 0.42, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, cy, r * 0.12, 0, 7); g.fill(); P([[0, -1.1], [0, -0.55]]); g.stroke(); P([[0, 1.1], [0, 0.55]]); g.stroke(); P([[-1.1, 0], [-0.55, 0]]); g.stroke(); P([[1.1, 0], [0.55, 0]]); g.stroke(); break;
      case 'cup': g.fillRect(cx - r * 0.7, cy - r * 0.4, r * 1.1, r * 1.1); g.beginPath(); g.arc(cx + r * 0.5, cy + r * 0.1, r * 0.35, -1.5, 1.5); g.stroke(); break;
      case 'fork': P([[-0.5, -0.9], [-0.5, 0.9]]); g.stroke(); P([[0.4, -0.9], [0.4, 0.9]]); g.stroke(); P([[-0.75, -0.9], [-0.75, -0.2], [-0.25, -0.2], [-0.25, -0.9]]); g.stroke(); break;
      case 'bolt': P([[0.2, -1], [-0.6, 0.15], [0, 0.15], [-0.2, 1], [0.6, -0.15], [0, -0.15]]); g.closePath(); g.fill(); break;
      case 'columns': g.fillRect(cx - r, cy + r * 0.7, r * 2, r * 0.3); P([[-1, -0.55], [0, -1], [1, -0.55]]); g.closePath(); g.fill(); for (const x of [-0.7, -0.1, 0.5]) g.fillRect(cx + x * r, cy - r * 0.45, r * 0.25, r * 1.1); break;
      case 'scissors': g.beginPath(); g.arc(cx - r * 0.45, cy + r * 0.55, r * 0.3, 0, 7); g.stroke(); g.beginPath(); g.arc(cx + r * 0.45, cy + r * 0.55, r * 0.3, 0, 7); g.stroke(); P([[-0.3, 0.3], [0.5, -1]]); g.stroke(); P([[0.3, 0.3], [-0.5, -1]]); g.stroke(); break;
      case 'flower': for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(cx + Math.cos(k * 1.257) * r * 0.5, cy + Math.sin(k * 1.257) * r * 0.5, r * 0.38, 0, 7); g.fill(); } g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, r * 0.25, 0, 7); g.fill(); break;
      case 'book': g.fillRect(cx - r * 0.9, cy - r * 0.7, r * 0.8, r * 1.4); g.fillRect(cx + r * 0.1, cy - r * 0.7, r * 0.8, r * 1.4); break;
      case 'glasses': g.beginPath(); g.arc(cx - r * 0.5, cy, r * 0.4, 0, 7); g.stroke(); g.beginPath(); g.arc(cx + r * 0.5, cy, r * 0.4, 0, 7); g.stroke(); break;
      case 'diamond': P([[0, -1], [0.8, 0], [0, 1], [-0.8, 0]]); g.closePath(); g.fill(); break;
      case 'drop': g.beginPath(); g.moveTo(cx, cy - r); g.quadraticCurveTo(cx + r * 0.9, cy + r * 0.2, cx, cy + r * 0.9); g.quadraticCurveTo(cx - r * 0.9, cy + r * 0.2, cx, cy - r); g.fill(); break;
      case 'key': g.beginPath(); g.arc(cx - r * 0.45, cy, r * 0.4, 0, 7); g.stroke(); P([[-0.05, 0], [0.9, 0], [0.9, 0.35]]); g.stroke(); break;
      case 'shield': P([[-0.8, -0.8], [0.8, -0.8], [0.7, 0.2], [0, 1], [-0.7, 0.2]]); g.closePath(); g.fill(); break;
      case 'paw': g.beginPath(); g.arc(cx, cy + r * 0.35, r * 0.45, 0, 7); g.fill(); for (const [x, y] of [[-0.6, -0.3], [-0.2, -0.7], [0.2, -0.7], [0.6, -0.3]]) { g.beginPath(); g.arc(cx + x * r, cy + y * r, r * 0.2, 0, 7); g.fill(); } break;
      case 'wave': for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(cx - r * 0.7, cy + r * 0.6, r * (0.5 + k * 0.45), -1.2, 0); g.stroke(); } break;
      case 'cone': P([[-0.5, -0.1], [0.5, -0.1], [0, 1]]); g.closePath(); g.fill(); g.beginPath(); g.arc(cx, cy - r * 0.35, r * 0.5, 0, 7); g.fill(); break;
      case 'wrench': g.lineWidth = 6; P([[-0.7, 0.7], [0.4, -0.4]]); g.stroke(); g.beginPath(); g.arc(cx + r * 0.5, cy - r * 0.5, r * 0.38, 0, 7); g.stroke(); break;
      case 'car': g.fillRect(cx - r, cy, r * 2, r * 0.5); P([[-0.6, 0], [-0.35, -0.5], [0.4, -0.5], [0.65, 0]]); g.closePath(); g.fill(); g.fillStyle = bg; g.beginPath(); g.arc(cx - r * 0.55, cy + r * 0.55, r * 0.22, 0, 7); g.arc(cx + r * 0.55, cy + r * 0.55, r * 0.22, 0, 7); g.fill(); break;
      case 'music': g.lineWidth = Math.max(2, r * 0.16); P([[-0.35, 0.55], [-0.35, -0.7], [0.55, -0.9], [0.55, 0.35]]); g.stroke(); g.beginPath(); g.ellipse(cx - r * 0.55, cy + r * 0.6, r * 0.26, r * 0.2, -0.4, 0, 7); g.fill(); g.beginPath(); g.ellipse(cx + r * 0.35, cy + r * 0.4, r * 0.26, r * 0.2, -0.4, 0, 7); g.fill(); break;
      case 'star': P([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 0.42 : 1; return [Math.cos(a) * rr, Math.sin(a) * rr]; })); g.closePath(); g.fill(); break;
      case 'bag': g.fillRect(cx - r * 0.7, cy - r * 0.3, r * 1.4, r * 1.2); g.beginPath(); g.arc(cx, cy - r * 0.3, r * 0.4, Math.PI, 0); g.stroke(); break;
      case 'basket': P([[-0.9, -0.3], [0.9, -0.3], [0.6, 0.8], [-0.6, 0.8]]); g.closePath(); g.fill(); g.beginPath(); g.arc(cx, cy - r * 0.3, r * 0.6, Math.PI, 0); g.stroke(); break;
      case 'bread': g.beginPath(); g.ellipse(cx, cy, r, r * 0.55, -0.3, 0, 7); g.fill(); g.strokeStyle = bg; g.lineWidth = 3; for (const o of [-0.4, 0, 0.4]) { P([[o - 0.15, -0.3], [o + 0.15, 0.3]]); g.stroke(); } break;
      case 'P': g.font = '900 ' + (r * 2) + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', cx, cy + 2); break;
    }
    g.restore();
  },
  /* enseignes instanciées : un seul appel de dessin par secteur */
  signs(B2, ch, list) {
    if (!list.length) return;
    const m = B2._inst(ch, GeoLib.signPlane, M.bizSign, list, { receive: false });
    const a = new Float32Array(list.length); list.forEach((t, k) => { a[k] = t[7]; });
    m.geometry.setAttribute('aSign', new THREE.InstancedBufferAttribute(a, 1));
    B2._inst(ch, GeoLib.signBack, M.signBox, list.map(t => t.slice(0, 7)), { receive: false });
  },
  /* enseigne au-dessus d'une vitrine (largeur w, ratio 4:1) */
  pushSign(list, x, y, z, ry, w, biz) {
    const ww = clamp(w, 1.6, 4.6), hh = ww / 4;
    list.push([x, y, z, ww, hh, 1, ry, biz]);
  },
};

/* ---------------- nouveaux types d'îlots ----------------
   o : { plan, R, add, setDoor, lots, placeInLot, bx0, bx1, bz0, bz1, cx, cz, d, zone } */
const CityPlans = {
  /* rangées de boutiques étroites : chaque façade a sa vitrine et son enseigne */
  commercial(o, old) {
    const { R, add, setDoor, lots, plan } = o;
    const L0 = lots(old ? 10 + R() * 5 : 11 + R() * 7, old ? 17 + R() * 5 : 18 + R() * 6).sort((a, b) => a.face - b.face || a.x0 - b.x0 || a.z0 - b.z0);
    // parcelles de largeurs inégales : certaines voisines fusionnent, d'autres se décalent
    const L = [];
    for (let k = 0; k < L0.length; k++) {
      const a = L0[k], n = L0[k + 1];
      if (n && n.face === a.face && R() < 0.28) { L.push({ x0: Math.min(a.x0, n.x0), x1: Math.max(a.x1, n.x1), z0: Math.min(a.z0, n.z0), z1: Math.max(a.z1, n.z1), face: a.face }); k++; continue; }
      L.push(a);
    }
    for (let k = 0; k < L.length - 1; k++) {
      const a = L[k], n = L[k + 1]; if (n.face !== a.face) continue;
      const sh = (R() - 0.5) * 3;
      if (a.face >= 2 && Math.abs(a.x1 - n.x0) < 0.01) { a.x1 += sh; n.x0 += sh; }
      else if (a.face < 2 && Math.abs(a.z1 - n.z0) < 0.01) { a.z1 += sh; n.z0 += sh; }
    }
    // cour intérieure : parking des clients (rue commerçante) ou jardin (vieux quartier)
    const dep = Math.max(...L0.map(l => (l.face >= 2 ? l.z1 - l.z0 : l.x1 - l.x0)));
    if (o.bx1 - o.bx0 - 2 * dep > 22 && o.bz1 - o.bz0 - 2 * dep > 22) plan.extras.push({ t: old ? 'court' : 'lot', r: [o.bx0 + dep + 3, o.bz0 + dep + 3, o.bx1 - dep - 3, o.bz1 - dep - 3] });
    L.forEach((Lt, k) => {
      const floors = old ? 3 + Math.floor(R() * 4) : (R() < 0.35 ? 1 : 2 + Math.floor(R() * 3));
      const h = (floors === 1 ? 4.6 + R() * 0.8 : floors * (old ? 3.3 : 3.2) + 1.2) + R() * 1.4;
      const style = old ? 2 : (R() < 0.55 ? 2 : 1);
      const pal = old ? PAL.old : style === 1 ? PAL.office : PAL.resi;
      const inset = 0.25 + R() * 0.35;
      const b = add(Lt.x0 + inset, Lt.z0 + inset, Lt.x1 - inset, Lt.z1 - inset, h, style, pick(R, pal));
      b.front = Lt.face; b.awn = R();
      const corner = k < 2 || (k % 7 === 3);
      b.biz = corner && R() < 0.35 ? bizOf('bank', R) : BIZ_RETAIL[Math.floor(R() * BIZ_RETAIL.length)];
      // v25 : armurerie (environ un îlot commerçant sur douze, choisi par la position : la ville ne change pas ailleurs)
      if (k === 2 && !old && !plan.place && gunBlock(o.cx, o.cz)) {
        const L = BIZ_CAT.gun; b.biz = L[Math.floor(Math.abs(Math.sin(o.cx * 0.13 + o.cz * 0.07)) * 997) % L.length];
        const nx = [1, -1, 0, 0][Lt.face], nz = [0, 0, 1, -1][Lt.face];
        plan.place = { t: 'gunshop', x: b.x + nx * (b.w / 2 + 2.2), z: b.z + nz * (b.d / 2 + 2.2), biz: b.biz };
        b.gunAcc = { kind: 'gunshop', face: Lt.face, x: b.x + nx * (b.w / 2), z: b.z + nz * (b.d / 2), seed: Math.floor(Math.abs(Math.sin(o.cx * 1.7 + o.cz * 0.9)) * 1e9) };   // v47 : on entre dans toutes les armureries (graine sans tirage : la ville ne change pas)
      }
      b.shop = b.biz;
      if (BIZ[b.biz][1] === 'bank') b.cols = true;
      if (R() < 0.16) setDoor(b, Lt.face, BIZ_FOOD.has(BIZ[b.biz][1]) ? 'shop' : (BIZ[b.biz][1] === 'bank' ? 'lobby' : 'shop'));
      if (b.gunAcc) b.acc = b.gunAcc;
    });
  },
  /* concession automobile : hall vitré, voitures exposées, drapeaux */
  dealer(o) {
    const { R, add, setDoor, plan, bx0, bx1, bz0, bz1 } = o;
    const W = bx1 - bx0, D = bz1 - bz0;
    const b = add(bx0 + W * 0.18, bz0 + D * 0.42, bx1 - W * 0.18, bz0 + D * 0.42 + Math.min(24, D * 0.32), 7.5 + R() * 2, 0, pick(R, PAL.glass));
    b.front = 3; b.biz = bizOf('dealer', R); b.shop = -1; setDoor(b, 3, 'shop'); b.acc.place = 'dealer';
    plan.place = { t: 'dealer', x: b.x, z: bz0 + D * 0.2, biz: b.biz };
    const types = ['coupe', 'sport', 'suv2', 'sedan2', 'suv', 'coupe', 'wagon', 'hatch2'];
    for (let r = 0; r < 2; r++) for (let k = 0; k < 7; k++) {
      if (k === 3) continue; // allée centrale : sortie des voitures livrées
      const x = bx0 + 9 + k * ((W - 18) / 6), z = bz0 + 6 + r * 9;
      plan.extras.push({ t: 'pcar', x, z, yaw: Math.PI + (R() - 0.5) * 0.3, type: types[(k + r * 3) % types.length], color: pick(R, CAR_PAINTS.bright.concat([0xe9e9e6, 0x111214, 0x8b8f94])), sale: true });
    }
    plan.extras.push({ t: 'flags', x0: bx0 + 8, x1: bx1 - 3, z: bz0 + 1.2, n: 8 });
    const bb = add(bx0 + 5, bz1 - 20, bx1 - 5, bz1 - 5, 9 + R() * 5, 1, pick(R, PAL.office)); bb.front = 2;
    plan.extras.push({ t: 'totem', x: bx0 + 3, z: bz0 + 2.5, biz: b.biz, ry: 0 });
    plan.extras.push({ t: 'pave', r: [bx0 + 2, bz0 + 1, bx1 - 2, b.z - b.d / 2] });
  },
  /* garage / carrosserie : atelier à portes sectionnelles, voitures en attente */
  garage(o) {
    const { R, add, setDoor, plan, bx0, bx1, bz0, bz1 } = o;
    const W = bx1 - bx0, D = bz1 - bz0;
    const gw = Math.min(30, W * 0.42), gd = 16;
    const b = add(bx0 + 6, bz0 + 14, bx0 + 6 + gw, bz0 + 14 + gd, 7 + R(), 4, pick(R, PAL.indus));
    b.front = 3; b.biz = bizOf('garage', R); b.shop = b.biz; b.rollDoors = 3;
    plan.place = { t: 'garage', x: b.x, z: bz0 + 7, biz: b.biz, r: 6 };
    for (let k = 0; k < 4; k++) if (R() < 0.75) plan.extras.push({ t: 'pcar', x: bx0 + 10 + gw + 4 + k * 3, z: bz0 + 8, yaw: 0 });
    plan.extras.push({ t: 'tires', x: bx0 + 3.2, z: bz0 + 15, n: 3 + Math.floor(R() * 4) });
    plan.extras.push({ t: 'pave', r: [bx0 + 2, bz0 + 1, bx0 + 8 + gw + 16, bz0 + 14] });
    plan.extras.push({ t: 'totem', x: bx0 + 3, z: bz0 + 2.5, biz: b.biz, ry: 0 });
    // le reste de l'îlot : petits ateliers et un parking
    const b2 = add(bx0 + gw + 22, bz0 + 22, bx1 - 4, bz1 - 6, 6 + R() * 4, 4, pick(R, PAL.indus));
    if (b2.w < 8 || b2.d < 8) plan.blds.pop();
    plan.extras.push({ t: 'lot', r: [bx0 + 4, bz0 + 36, bx0 + gw + 10, bz1 - 4] });
  },
  /* centre commercial : grande boîte, entrée vitrée, immense parking */
  mall(o) {
    const { R, add, setDoor, plan, bx0, bx1, bz0, bz1 } = o;
    const W = bx1 - bx0, D = bz1 - bz0;
    const b = add(bx0 + 5, bz1 - D * 0.46, bx1 - 5, bz1 - 5, 14 + R() * 4, 1, pick(R, [0xe8e4dc, 0xd8d2c6, 0xc9c4ba]));
    b.front = 3; b.biz = bizOf('mall', R); b.shop = -1; b.bigSign = true; setDoor(b, 3, 'shop');
    plan.place = { t: 'mall', x: b.x, z: b.z - b.d / 2 - 3, biz: b.biz };
    plan.extras.push({ t: 'canopy', x: b.x, z: b.z - b.d / 2 - 3.5, w: 16, d: 7, h: 5 });
    plan.extras.push({ t: 'lot', r: [bx0 + 4, bz0 + 3, bx1 - 4, b.z - b.d / 2 - 8] });
    plan.extras.push({ t: 'totem', x: bx0 + 3, z: bz0 + 1.8, biz: b.biz, ry: 0 });
    plan.extras.push({ t: 'carts', x: bx0 + W * 0.3, z: b.z - b.d / 2 - 9 });
    plan.extras.push({ t: 'carts', x: bx1 - W * 0.3, z: b.z - b.d / 2 - 9 });
  },
  /* parking à étages : dalles ouvertes, voitures garées à chaque niveau */
  parkade(o) {
    const { R, add, plan, bx0, bx1, bz0, bz1 } = o;
    const W = bx1 - bx0, D = bz1 - bz0;
    const lv = 3 + Math.floor(R() * 3), pw = Math.min(W - 10, 64), pd = Math.min(D - 10, 46);
    const x0 = bx0 + (W - pw) / 2, z0 = bz0 + (D - pd) / 2;
    const b = add(x0, z0, x0 + pw, z0 + pd, lv * 3.1 + 1.1, 9, 0xa7a49d, { parkade: lv });
    b.front = 3; b.biz = bizOf('parking', R); b.shop = b.biz;
    plan.place = { t: 'parking', x: b.x, z: z0 - 3, biz: b.biz };
    plan.extras.push({ t: 'parkade', x0, z0, x1: x0 + pw, z1: z0 + pd, lv, seed: Math.floor(R() * 1e9) });
    plan.extras.push({ t: 'pave', r: [bx0 + 1, bz0 + 1, bx1 - 1, bz1 - 1] });
    plan.extras.push({ t: 'rim', r: [bx0 + 2.5, bz0 + 2.5, bx1 - 2.5, bz1 - 2.5], avoid: [x0 - 3, z0 - 3, x0 + pw + 3, z0 + pd + 3] });
  },
  /* hôpital : deux ailes, entrée des urgences couverte, héliport sur le toit, ambulances */
  hospital(o) {
    const { R, add, setDoor, plan, bx0, bx1, bz0, bz1 } = o;
    const W = bx1 - bx0, D = bz1 - bz0;
    const a = add(bx0 + 6, bz0 + 22, bx1 - 6, bz0 + 22 + Math.min(26, D * 0.3), 22 + Math.floor(R() * 3) * 3.5, 1, pick(R, [0xeeeeea, 0xe4e6e8, 0xdcd8cf]));
    a.front = 3; a.biz = bizOf('hospital', R); a.bigSign = true; a.shop = -1; setDoor(a, 3, 'lobby');
    const w2 = add(bx0 + 6, a.z + a.d / 2 + 4, bx0 + 6 + Math.min(30, W * 0.38), bz1 - 6, 14, 1, a.col); w2.front = 1;
    plan.place = { t: 'hospital', x: a.x, z: a.z - a.d / 2 - 4, biz: a.biz };
    plan.extras.push({ t: 'canopy', x: a.x + a.w * 0.3, z: a.z - a.d / 2 - 3.5, w: 12, d: 7, h: 4.2 });
    plan.extras.push({ t: 'helipad', x: a.x - a.w * 0.2, z: a.z, y: a.h + CURB + 0.96 });
    plan.extras.push({ t: 'pave', r: [bx0 + 2, bz0 + 2, bx1 - 2, a.z - a.d / 2] });
    for (let k = 0; k < 3; k++) plan.extras.push({ t: 'pcar', x: a.x + a.w * 0.3 - 4 + k * 3.2, z: bz0 + 8, yaw: 0, type: 'van', color: 0xf4f4f2 });
    plan.extras.push({ t: 'totem', x: bx0 + 3, z: bz0 + 2.5, biz: bizOf('hospital', R) === a.biz ? a.biz : a.biz, ry: 0 });
    plan.extras.push({ t: 'court', r: [w2.x + w2.w / 2 + 4, a.z + a.d / 2 + 4, bx1 - 6, bz1 - 6] });
  },
  /* école : bâtiment en U, cour fermée avec terrain de sport */
  school(o) {
    const { R, add, setDoor, plan, bx0, bx1, bz0, bz1 } = o;
    const W = bx1 - bx0, D = bz1 - bz0, h = 10.5 + Math.floor(R() * 2) * 3, col = pick(R, [0xe3cfa8, 0xd8b48a, 0xcfd6d9, 0xe6dcc8]);
    const main = add(bx0 + 6, bz1 - 22, bx1 - 6, bz1 - 6, h, 2, col); main.front = 3; main.biz = bizOf('school', R); main.bigSign = true; main.shop = -1; setDoor(main, 3, 'lobby');
    const wl = add(bx0 + 6, bz0 + 26, bx0 + 20, bz1 - 24, h, 2, col); wl.front = 0;
    const wr = add(bx1 - 20, bz0 + 26, bx1 - 6, bz1 - 24, h, 2, col); wr.front = 1;
    plan.place = { t: 'school', x: main.x, z: main.z - main.d / 2 - 3, biz: main.biz };
    plan.extras.push({ t: 'pave', r: [bx0 + 22, bz0 + 4, bx1 - 22, bz1 - 24] });
    plan.extras.push({ t: 'court_sport', r: [bx0 + 26, bz0 + 8, bx1 - 26, bz1 - 30] });
    plan.extras.push({ t: 'fence', parts: [[bx0 + 1.5, bz0 + 1.4, bx1 - 1.5, bz0 + 1.6]] });
    plan.extras.push({ t: 'rim', r: [bx0 + 3, bz0 + 4, bx1 - 3, bz0 + 22], avoid: [bx0 + 21, bz0 + 3, bx1 - 21, bz1] });
  },
  /* mairie / médiathèque : façade classique à colonnes, perron, drapeaux, petite place */
  civic(o) {
    const { R, add, setDoor, plan, bx0, bx1, bz0, bz1 } = o;
    const W = bx1 - bx0, D = bz1 - bz0;
    const b = add(bx0 + W * 0.2, bz0 + D * 0.36, bx1 - W * 0.2, bz0 + D * 0.36 + 26, 15 + R() * 3, 2, pick(R, [0xe8dcc0, 0xd9c8a4, 0xe2d6bc]));
    b._fv = 0; b._fs = 0.3; b.front = 3; b.biz = bizOf('civic', R); b.bigSign = true; b.cols = true; b.shop = -1; b.steps = true; setDoor(b, 3, 'lobby');
    plan.place = { t: 'civic', x: b.x, z: b.z - b.d / 2 - 4, biz: b.biz };
    plan.extras.push({ t: 'rim', r: [bx0 + 3, bz0 + 3, bx1 - 3, bz1 - 3], avoid: [b.x - b.w / 2 - 4, bz0 + 2, b.x + b.w / 2 + 4, b.z + b.d / 2 + 3] });
    plan.extras.push({ t: 'court', r: [bx0 + 4, b.z + b.d / 2 + 6, bx1 - 4, bz1 - 4] });
    for (const s of [-1, 0, 1]) plan.extras.push({ t: 'flag', x: b.x + s * 6, z: b.z - b.d / 2 - 2, yaw: 0 });
  },
  /* restauration rapide avec voie de service au volant */
  fastfood(o) {
    const { R, add, setDoor, plan, bx0, bx1, bz0, bz1 } = o;
    const W = bx1 - bx0, D = bz1 - bz0;
    const b = add(bx0 + W * 0.35, bz0 + D * 0.35, bx0 + W * 0.35 + 18, bz0 + D * 0.35 + 13, 5.2, 1, pick(R, [0xf2e9d8, 0xe8d8c0, 0xd9332a]));
    b.front = 3; b.biz = bizOf(R() < 0.6 ? 'burger' : (R() < 0.5 ? 'pizza' : 'kebab'), R); b.shop = b.biz; setDoor(b, 3, 'shop');
    plan.place = { t: 'food', x: b.x, z: b.z - b.d / 2 - 2, biz: b.biz };
    plan.extras.push({ t: 'lot', r: [bx0 + 4, bz0 + 3, bx1 - 4, b.z - b.d / 2 - 6] });
    plan.extras.push({ t: 'totem', x: bx1 - 3, z: bz0 + 1.8, biz: b.biz, ry: 0 });
    plan.extras.push({ t: 'terrace', x: b.x + b.w / 2 + 2.5, z: b.z, n: 4, face: 0 });
    // le reste : maisons de ville
    const b2 = add(bx0 + 5, bz1 - 22, bx0 + W * 0.3, bz1 - 6, 8 + R() * 4, 2, pick(R, PAL.resi));
    const b3 = add(bx1 - W * 0.3, bz1 - 22, bx1 - 5, bz1 - 6, 8 + R() * 4, 2, pick(R, PAL.resi));
    b2.front = 2; b3.front = 2;
  },
  /* ---------- ville côtière ---------- */
  /* îlot méditerranéen : immeubles de 3 à 7 étages en enduits clairs, balcons et volets, commerces au rez-de-chaussée, cour plantée de palmiers */
  med(o) {
    const { R, add, setDoor, lots, plan, d } = o;
    const dep = 15 + R() * 5;
    const L = lots(13 + R() * 7, dep);
    if (o.bx1 - o.bx0 - 2 * dep > 16 && o.bz1 - o.bz0 - 2 * dep > 16) plan.extras.push({ t: 'court', r: [o.bx0 + dep + 2, o.bz0 + dep + 2, o.bx1 - dep - 2, o.bz1 - dep - 2], palms: true });
    const tall = d < DOWNTOWN_R * 2.4 ? 1 : 0.6;
    L.forEach((Lt) => {
      const floors = 3 + Math.floor(R() * (3 + 2 * tall));
      const inset = 0.2 + R() * 0.4;
      const b = add(Lt.x0 + inset, Lt.z0 + inset, Lt.x1 - inset, Lt.z1 - inset, floors * 3.1 + 1.2 + R() * 0.8, 2, pick(R, PAL.med));
      b.front = Lt.face; b.awn = R(); b._fv = R() < 0.65 ? 1 : (R() < 0.5 ? 0 : 3); b._fs = R() * 0.999;
      if (R() < 0.6) { b.biz = BIZ_RETAIL[Math.floor(R() * BIZ_RETAIL.length)]; b.shop = b.biz; }
      if (R() < 0.1) setDoor(b, Lt.face, b.shop >= 0 && b.shop !== undefined ? 'shop' : 'lobby');
    });
  },
  /* front de mer : hôtels et résidences tournés vers la plage, cafés et restaurants avec terrasses sur le trottoir */
  seaside(o) {
    const { R, add, setDoor, lots, plan } = o;
    const dep = 18 + R() * 6;
    const L = lots(16 + R() * 10, dep);
    L.forEach((Lt) => {
      const sea = Lt.face === 2;
      const floors = sea ? 5 + Math.floor(R() * 7) : 3 + Math.floor(R() * 4);
      const inset = 0.3 + R() * 0.4;
      const col = sea ? pick(R, [0xf6f3ec, 0xf4efe4, 0xf2e3c6, 0xe9e4da, 0xf1ebe0]) : pick(R, PAL.med);
      const b = add(Lt.x0 + inset, Lt.z0 + inset, Lt.x1 - inset, Lt.z1 - inset, floors * 3.1 + 1.6, 2, col);
      b.front = Lt.face; b.awn = R(); b._fv = sea ? 1 : (R() < 0.6 ? 1 : 0); b._fs = R() * 0.999;
      if (sea && R() < 0.22) { b.biz = bizOf('hotel', R); b.bigSign = true; setDoor(b, 2, 'lobby'); }
      else if (R() < 0.75) {
        const food = ['cafe', 'restaurant', 'pizza', 'icecream', 'sushi', 'tea'];
        b.biz = sea && R() < 0.8 ? bizOf(food[Math.floor(R() * food.length)], R) : BIZ_RETAIL[Math.floor(R() * BIZ_RETAIL.length)]; b.shop = b.biz;
        if (sea && BIZ_FOOD.has(BIZ[b.biz][1])) plan.extras.push({ t: 'terrace', x: b.x - 1.1, z: b.z + b.d / 2 + 5.2, n: 4, face: 2 });
        if (R() < 0.12) setDoor(b, Lt.face, 'shop');
      }
    });
  },
  /* place : dallage, fontaine, palmiers, cafés autour */
  plaza(o) {
    const { R, add, plan, bx0, bx1, bz0, bz1 } = o;
    const m = 18;
    plan.extras.push({ t: 'court', r: [bx0 + m, bz0 + m, bx1 - m, bz1 - m], palms: true, paved: true });
    plan.extras.push({ t: 'fountain', x: (bx0 + bx1) / 2, z: (bz0 + bz1) / 2 });
    for (const [x0, z0, f] of [[bx0, bz0, 3], [bx1 - 16, bz0, 3], [bx0, bz1 - 14, 2], [bx1 - 16, bz1 - 14, 2]]) {
      const b = add(x0 + 0.5, z0 + 0.5, x0 + 15.5, z0 + 13.5, 9 + R() * 7, 2, pick(R, PAL.med));
      b.front = f; b._fv = 1; b._fs = R() * 0.999; b.biz = bizOf(pick(R, ['cafe', 'restaurant', 'icecream', 'bakery']), R); b.shop = b.biz;
      plan.extras.push({ t: 'terrace', x: b.x - 1.1, z: f === 3 ? b.z + b.d / 2 + 4 : b.z - b.d / 2 - 1.5, n: 4, face: f });
    }
  },
};

/* ---------------- construction côté secteur ---------------- */
Object.assign(CityLib, {
  /* kiosque à journaux : caisson vert sombre, toit débordant, présentoirs colorés côté rue ; aligné sur la rue (ax), ouvert vers sg */
  kiosk(W, x, z, ax, sg, R) {
    const dk = archCol(0x24402f, 1), rf = archCol(0x1b2d22, 1), gl = archCol(0xcfd8d0, 1), mags = [0xc8343c, 0xf0c040, 0x2f6fd1, 0xe8e6e0, 0x3aa65a, 0xe85a8a].map(c => archCol(c, 1));
    const B = (a0, a1, l0, l1, y0, y1, c) => { if (ax === 0) W.box(x + Math.min(l0, l1) * 1, CURB + y0, z + a0, x + Math.max(l0, l1), CURB + y1, z + a1, c); else W.box(x + a0, CURB + y0, z + Math.min(l0, l1), x + a1, CURB + y1, z + Math.max(l0, l1), c); };
    const o = -sg;  // l'avant (côté chaussée) est à -sg dans l'axe latéral
    B(-1.25, 1.25, -0.8, 0.8, 0, 2.3, dk);
    B(-1.45, 1.45, -1.05, 1.0, 2.3, 2.5, rf);
    B(-1.0, 1.0, o * 0.81, o * 0.83, 1.1, 2.0, gl);
    for (let k = 0; k < 5; k++) { const a = -0.95 + k * 0.4; B(a, a + 0.34, o * 0.83, o * 0.9, 0.55 + (k % 2) * 0.05, 1.0, mags[Math.floor(R() * mags.length)]); }
    B(-1.0, 1.0, o * 0.83, o * 1.05, 0.5, 0.55, rf);
  },
  lists() { return { cabinet: [], newsBox: [], scooter: [], scooterW: [], bags: [], cone: [], grate: [], bike: [], bikeW: [], adc0: [], adc1: [], adc2: [], adc3: [], palm: [], signs: [], bollard: [], planter: [], shrub: [], rack: [], table: [], parasol: [], tires: [], cart: [], barrier: [], totem: [], flagPole: [], pennant: [], column: [], rollDoor: [], deck: [] }; },
  /* détails d'un bâtiment : enseigne, colonnes de banque, portes d'atelier, terrasse */
  building(B2, ch, p, b, C, R) {
    if (b.biz === undefined || b.biz < 0 || b.front === undefined) return;
    const f = b.front, nx = [1, -1, 0, 0][f], nz = [0, 0, 1, -1][f], ry = Math.atan2(nx, nz);
    const wf = f < 2 ? b.d : b.w, fx0 = b.x + nx * b.w / 2, fz0 = b.z + nz * b.d / 2;
    const tx = -nz, tz = nx; // tangente à la façade
    const cat = BIZ[b.biz][1];
    if (b.bigSign) {
      const w = Math.min(wf * 0.55, 14), y = Math.min(b.h - 1.2, 9.5);
      this.pushSign(C.signs, fx0 + nx * 0.1, CURB + y, fz0 + nz * 0.1, ry, w, b.biz); C.signs[C.signs.length - 1][3] = w; C.signs[C.signs.length - 1][4] = w / 4;
    } else if (b.style !== 0 || cat === 'parking') {
      const w = Math.min(wf * 0.62, 4.6);
      this.pushSign(C.signs, fx0 + nx * 0.1, CURB + (b.style === 4 ? Math.min(b.h - 1.0, 6.2) : 3.85), fz0 + nz * 0.1, ry, w, b.biz);
    } else {
      const w = Math.min(wf * 0.5, 9);
      this.pushSign(C.signs, fx0 + nx * 0.1, CURB + b.h - 1.0, fz0 + nz * 0.1, ry, w, b.biz); C.signs[C.signs.length - 1][3] = w; C.signs[C.signs.length - 1][4] = w / 4;
    }
    if (b.cols) for (const o of [-0.3, -0.1, 0.1, 0.3]) { const x = fx0 + nx * 0.55 + tx * o * wf, z = fz0 + nz * 0.55 + tz * o * wf; C.column.push([x, CURB, z, 1, 3.4, 1, 0]); B2.col(ch, x - 0.36, z - 0.36, x + 0.36, z + 0.36, 0, 3.4, 'pole'); }
    if (b.rollDoors) for (let k = 0; k < b.rollDoors; k++) { const o = (k + 0.5) / b.rollDoors - 0.5; C.rollDoor.push([fx0 + nx * 0.05 + tx * o * wf * 0.9, CURB, fz0 + nz * 0.05 + tz * o * wf * 0.9, Math.min(4, wf / b.rollDoors - 1.2), 4.2, 1, ry]); }
    if (BIZ_FOOD.has(cat) && !b.bigSign && b.style !== 4 && R() < 0.65 && !(b.acc && Math.abs(b.acc.x - fx0) + Math.abs(b.acc.z - fz0) < 3)) {
      const n = Math.min(4, Math.floor(wf * 0.8 / 2.3));
      for (let k = 0; k < n; k++) {
        const o = (k + 0.5) / n - 0.5, x = fx0 + nx * 0.85 + tx * o * wf * 0.8, z = fz0 + nz * 0.85 + tz * o * wf * 0.8;
        C.table.push([x, CURB, z, 1, 1, 1, ry]);
        if (k % 2 === 0) C.parasol.push([x, CURB, z, 1, 1, 1, 0, pick(R, [0xf2f2ee, 0x8a2f35, 0x1f4e3a, 0xd9a23a, 0x24324f])]);
        B2.col(ch, x - 0.45, z - 0.45, x + 0.45, z + 0.45, 0, 1, 'prop');
      }
    }
  },
  /* éléments supplémentaires d'îlot ; renvoie true si traité */
  extra(B2, ch, ex, p, R, C, ctx) {
    switch (ex.t) {
      case 'flags': {
        for (let k = 0; k < ex.n; k++) { const x = lerp(ex.x0, ex.x1, k / (ex.n - 1)); C.flagPole.push([x, CURB, ex.z, 1, 1, 1, 0]); C.pennant.push([x, CURB + 5.6, ex.z, 1, 1, 1, R() * 0.3, pick(R, [0xd2382a, 0x1d5fbf, 0xf2f2ee, 0x111214])]); B2.col(ch, x - 0.1, ex.z - 0.1, x + 0.1, ex.z + 0.1, 0, 7, 'pole'); }
        return true;
      }
      case 'totem': {
        C.totem.push([ex.x, CURB, ex.z, 1, 1, 1, ex.ry]);
        const fx = Math.sin(ex.ry), fz = Math.cos(ex.ry);
        for (const s of [1, -1]) C.signs.push([ex.x + fx * 0.205 * s, CURB + 6.4, ex.z + fz * 0.205 * s, 2.4, 0.6 * 2.4 / 2.4 * 1.0, 1, ex.ry + (s < 0 ? Math.PI : 0), ex.biz]);
        B2.col(ch, ex.x - 1.3, ex.z - 0.3, ex.x + 1.3, ex.z + 0.3, 0, 7.2, 'pole');
        return true;
      }
      case 'pave': return true; // surface posée avec les parkings
      case 'monument': return Monuments.build(B2, ch, ex);   // v58
      case 'fountain': { // bassin rond, vasque et jet d'eau
        const W = new RuralWriter(), st = archCol(0xd8d0c0, 1), wt = archCol(0x4a8aa8, 1);
        for (let k = 0; k < 16; k++) { const a0 = k / 16 * 6.283, a1 = (k + 1) / 16 * 6.283; W.beam(ex.x + Math.cos(a0) * 4, CURB + 0.3, ex.z + Math.sin(a0) * 4, ex.x + Math.cos(a1) * 4, CURB + 0.3, ex.z + Math.sin(a1) * 4, 0.45, st); }
        W.box(ex.x - 3.6, CURB, ex.z - 3.6, ex.x + 3.6, CURB + 0.38, ex.z + 3.6, wt);
        W.box(ex.x - 0.35, CURB, ex.z - 0.35, ex.x + 0.35, CURB + 1.6, ex.z + 0.35, st); W.box(ex.x - 1.1, CURB + 1.6, ex.z - 1.1, ex.x + 1.1, CURB + 1.8, ex.z + 1.1, st);
        B2._mesh(ch, W.build(), M.arch, true); B2.col(ch, ex.x - 4.2, ex.z - 4.2, ex.x + 4.2, ex.z + 4.2, 0, 0.6, 'wall');
        return true;
      }
      case 'tires': for (let k = 0; k < ex.n; k++) { const x = ex.x, z = ex.z + k * 0.75; C.tires.push([x, CURB, z, 1, 0.75 + R() * 0.5, 1, 0]); } B2.col(ch, ex.x - 0.4, ex.z - 0.4, ex.x + 0.4, ex.z + ex.n * 0.75, 0, 1, 'prop'); return true;
      case 'carts': C.cart.push([ex.x, CURB, ex.z, 1, 1, 1, 0]); B2.col(ch, ex.x - 1.3, ex.z - 0.5, ex.x + 1.3, ex.z + 0.5, 0, 1.1, 'prop'); return true;
      case 'terrace': {
        for (let k = 0; k < ex.n; k++) { const x = ex.x + (k % 2) * 2.2, z = ex.z - 3 + Math.floor(k / 2) * 2.6; C.table.push([x, CURB, z, 1, 1, 1, Math.PI / 2]); C.parasol.push([x, CURB, z, 1, 1, 1, 0, 0xd2382a]); B2.col(ch, x - 0.45, z - 0.45, x + 0.45, z + 0.45, 0, 1, 'prop'); }
        return true;
      }
      case 'parkade': { this.parkade(B2, ch, ex, R, C, ctx); return true; }
      case 'helipad': { if (!M.helipad) M.helipad = std({ map: CityLib.helipadTex(), roughness: 0.8 }); const m = new THREE.Mesh(new THREE.CircleGeometry(7, 32).rotateX(-Math.PI / 2), M.helipad); m.position.set(ex.x, ex.y, ex.z); ch.group.add(m); return true; }
      case 'court_sport': { const [a, b, c, d] = ex.r, cx = (a + c) / 2, cz = (b + d) / 2, w = Math.min(28, c - a), h = Math.min(15, d - b); const L = []; const ln = (x0, z0, x1, z1) => L.push(bx(Math.max(0.08, x1 - x0), 0.01, Math.max(0.08, z1 - z0), (x0 + x1) / 2, CURB + 0.03, (z0 + z1) / 2)); ln(cx - w / 2, cz - h / 2, cx + w / 2, cz - h / 2 + 0.08); ln(cx - w / 2, cz + h / 2 - 0.08, cx + w / 2, cz + h / 2); ln(cx - w / 2, cz - h / 2, cx - w / 2 + 0.08, cz + h / 2); ln(cx + w / 2 - 0.08, cz - h / 2, cx + w / 2, cz + h / 2); ln(cx - 0.04, cz - h / 2, cx + 0.04, cz + h / 2); ctx.lotLines.push(...L);
        for (const s of [-1, 1]) { C.flagPole.push([cx + s * (w / 2 - 1.2), CURB, cz, 1, 0.45, 1, 0]); } return true; }
      case 'court': { // cœur d'îlot : pelouse (posée avec les surfaces), arbres, bancs
        const [a, b, c, d] = ex.r;
        if (ex.avoid) {   // v58 : place d'un monument : rien sur le monument lui-même
          const av = ex.avoid, out = (x, z) => x < av[0] || x > av[2] || z < av[1] || z > av[3];
          for (let k = 0; k < 14; k++) { const x = lerp(a + 2, c - 2, R()), z = lerp(b + 2, d - 2, R()), s = 0.85 + R() * 0.35; if (!out(x, z)) continue; if (ex.palms) C.palm.push([x, CURB, z, s, s, s, R() * 6.28]); else ctx.trees.push({ x, z, y: CURB, s: 0.7, use: 'park', kind: 'dec', over: 0.2 }); }
          return true;
        }
        if (ex.palms) { for (let k = 0; k < 8; k++) C.palm.push([lerp(a + 2, c - 2, R()), CURB, lerp(b + 2, d - 2, R()), 0.85 + R() * 0.35, 0.85 + R() * 0.35, 0.85 + R() * 0.35, R() * 6.28]); for (let k = 0; k < 4; k++) ctx.trees.push({ x: lerp(a + 2, c - 2, R()), z: lerp(b + 2, d - 2, R()), y: CURB, s: 0.6 + R() * 0.3, use: 'park', kind: 'bush', over: 0.2 }); return true; }
        for (let k = 0; k < 10; k++) ctx.trees.push({ x: lerp(a + 2, c - 2, R()), z: lerp(b + 2, d - 2, R()), y: CURB, s: 0.75 + R() * 0.35, use: 'park', kind: R() < 0.25 ? 'bush' : (R() < 0.2 ? 'con' : 'dec'), over: 0.2 });
        return true;
      }
      case 'rim': { // arbres le long du bord de l'îlot
        const [a, b, c, d] = ex.r, av = ex.avoid;
        for (let k = 0; k < 26; k++) {
          const t = R(), side = Math.floor(R() * 4);
          const x = side === 0 ? a : side === 1 ? c : lerp(a, c, t), z = side === 2 ? b : side === 3 ? d : lerp(b, d, t);
          if (av && x > av[0] && x < av[2] && z > av[1] && z < av[3]) continue;
          ctx.trees.push({ x, z, y: CURB, s: 0.8 + R() * 0.3, use: 'street', kind: R() < 0.2 ? 'bush' : 'dec', over: 0.5, wantH: 7 + R() * 4 });
        }
        return true;
      }
    }
    return false;
  },
  /* parking à étages : dalles, poteaux, garde-corps, rampe, voitures à chaque niveau */
  parkade(B2, ch, ex, R, C, ctx) {
    const { x0, z0, x1, z1, lv } = ex, H = 3.1, parts = [], rails = [], cols = [];
    for (let l = 1; l <= lv; l++) {
      const y = CURB + l * H;
      parts.push(bx(x1 - x0, 0.32, z1 - z0, (x0 + x1) / 2, y - 0.16, (z0 + z1) / 2));
      for (const [a, b, c, d] of [[x0, z0, x1, z0 + 0.25], [x0, z1 - 0.25, x1, z1], [x0, z0, x0 + 0.25, z1], [x1 - 0.25, z0, x1, z1]]) rails.push(bx(c - a, 1.05, d - b, (a + c) / 2, y + 0.52, (b + d) / 2));
    }
    for (let x = x0 + 0.5; x <= x1 - 0.4; x += 8) for (let z = z0 + 0.5; z <= z1 - 0.4; z += 8) cols.push(bx(0.5, lv * H, 0.5, x, CURB + lv * H / 2, z));
    // rampe sur le côté et cage d'escalier
    parts.push(bx(4, lv * H + 1.2, 5, x1 - 2.5, CURB + (lv * H + 1.2) / 2, z1 - 3));
    B2._mesh(ch, mergeGeos(parts), M.deck, true);
    B2._mesh(ch, mergeGeos(rails.concat(cols)), M.concrete, true);
    // marquages et voitures sur chaque niveau (pas de voiture au rez-de-chaussée sur l'allée d'entrée)
    const Rr = rng(ex.seed);
    for (let l = 0; l <= lv; l++) {
      const y = CURB + l * H + (l ? 0 : 0);
      for (const row of [z0 + 3.2, z1 - 3.2]) for (let x = x0 + 2.5; x < x1 - 6; x += 2.8) {
        if (Rr() < (l === lv ? 0.5 : 0.3)) continue;
        if (l === 0 && x > (x0 + x1) / 2 - 4 && x < (x0 + x1) / 2 + 4) continue;
        ctx.addParked(pickCarType(Rr, 'ville'), x, row, row < (z0 + z1) / 2 ? 0 : Math.PI, null, y, 0.5);
      }
    }
    C.barrier.push([(x0 + x1) / 2 - 1.8, CURB, z0 - 0.6, 1, 1, 1, 0]);
  },
  flush(B2, ch, C) {
    this.signs(B2, ch, C.signs);
    const I = (geo, mat, L, o) => { if (L.length) B2._inst(ch, geo, mat, L, o || {}); };
    I(GeoLib.bollard, M.metal, C.bollard, { shadow: true });
    I(GeoLib.planter, M.planter, C.planter, { shadow: true });
    I(GeoLib.shrub, M.shrub, C.shrub, { shadow: true });
    I(GeoLib.rack, M.metalLight, C.rack);
    I(GeoLib.grate, M.cafeTable, C.grate, { r: 160 });
    if (C.bike.length) { I(GeoLib.bike, M.instPaint, C.bike, { shadow: true, r: 120 }); I(GeoLib.bikeW, M.tire, C.bikeW, { r: 120 }); }
    for (let k = 0; k < 4; k++) if (C['adc' + k].length) { I(GeoLib.adColumn, M.instColor, C['adc' + k], { shadow: true }); I(GeoLib.adPoster[k], M.adPoster, C['adc' + k], { r: 220 }); }
    I(GeoLib.table, M.cafeTable, C.table, { shadow: true });
    I(GeoLib.parasol, M.parasol, C.parasol, { shadow: true });
    I(GeoLib.tires, M.tire, C.tires, { shadow: true });
    I(GeoLib.cart, M.metalLight, C.cart);
    I(GeoLib.barrier, M.barrier, C.barrier);
    I(GeoLib.totem, M.signBox, C.totem, { shadow: true });
    I(GeoLib.flagPole, M.metalLight, C.flagPole);
    I(GeoLib.pennant, M.pennant, C.pennant);
    I(GeoLib.column, M.concrete, C.column, { shadow: true });
    I(GeoLib.rollDoor, M.rollDoor, C.rollDoor);
    I(GeoLib.palm, M.palm, C.palm, { shadow: true, cy: 6, r: 300 });
    { const st = this.decor || (this.decor = {}); for (const k of ['cabinet', 'newsBox', 'scooter', 'bags', 'cone']) st[k] = (st[k] || 0) + C[k].length; }   // compteurs (tests)
    I(GeoLib.cabinet, M.instPaint, C.cabinet, { shadow: true, r: 180 });
    I(GeoLib.newsBox, M.instPaint, C.newsBox, { shadow: true, r: 150 });
    if (C.scooter.length) { I(GeoLib.scooter, M.instPaint, C.scooter, { shadow: true, r: 130 }); I(GeoLib.scooterW, M.tire, C.scooterW, { r: 130 }); }
    I(GeoLib.bags, M.bags, C.bags, { shadow: true, r: 120 });
    I(GeoLib.cone, M.cone, C.cone, { r: 140 });
  },
});
