/* =====================================================================
   Module 07n : ombres de contact sous les véhicules (v31)
   Une tache sombre et douce sous chaque voiture proche (garée, en circulation,
   police, la tienne) : la voiture « pose » sur la chaussée même à l'ombre
   ou la nuit. Un seul maillage instancié, un seul appel de dessin.
   ===================================================================== */
const ContactShadow = {
  mesh: null, cap: 320, R: 120,
  init(scene) {
    if (HEADLESS || this.mesh) return;
    const c = makeCanvas(64, 128), g = c.getContext('2d'), img = g.createImageData(64, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) {
      // rectangle aux coins arrondis, bord très progressif, plus dense sous les roues (aux quatre coins)
      const u = Math.abs(x + 0.5 - 32) / 32, v = Math.abs(y + 0.5 - 64) / 64;
      const ss = (a, b, t) => { const q = Math.min(1, Math.max(0, (t - a) / (b - a))); return q * q * (3 - 2 * q); };
      let a = (1 - ss(0.52, 1.0, u)) * (1 - ss(0.68, 1.0, v));
      const wheel = Math.exp(-(((u - 0.55) / 0.16) ** 2) - (((v - 0.58) / 0.13) ** 2));
      a = Math.min(1, a * 0.9 + wheel * 0.3);
      const k = (y * 64 + x) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.round(a * 255); img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6, alphaMap: tex, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: true });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.cap);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 1; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.matrixAutoUpdate = false;
    scene.add(this.mesh);
  },
  _m: new THREE.Matrix4(),
  put(n, x, y, z, yaw, L, W) {
    const e = this._m.elements, s = Math.sin(yaw), c = Math.cos(yaw), sx = W + 1.0, sz = L + 1.1;
    e[0] = c * sx; e[1] = 0; e[2] = -s * sx; e[3] = 0; e[4] = 0; e[5] = 1; e[6] = 0; e[7] = 0; e[8] = s * sz; e[9] = 0; e[10] = c * sz; e[11] = 0; e[12] = x; e[13] = y + 0.03; e[14] = z; e[15] = 1;
    this.mesh.setMatrixAt(n, this._m);
  },
  update(G) {
    if (!this.mesh) return;
    const cp = G.camera.position, R2 = this.R * this.R, cap = this.cap;
    let n = 0;
    const near = (x, z) => { const dx = x - cp.x, dz = z - cp.z; return dx * dx + dz * dz < R2; };
    const dims = (o, type) => { if (o.L && o.W) return [o.L, o.W]; if (o.len && o.W) return [o.len, o.W]; const d = carDims(type || 'sedan'); return [d.L, d.W]; };
    const v = G.player;
    if (v && v.pos && G.mode !== 'interior' && near(v.pos.x, v.pos.z) && (!v.mesh || v.mesh.visible !== false)) { this.put(n++, v.pos.x, v.pos.y, v.pos.z, v.yaw, v.len || 4.6, v.W || 2); }
    for (const c of Traffic.cars) { if (n >= cap) break; if (!c.pos || !near(c.pos.x, c.pos.z) || (c.mesh && c.mesh.parent == null && !(c.mm && c.mm.type))) continue; const [L, W] = dims(c, c.mm && c.mm.type); this.put(n++, c.pos.x, c.pos.y, c.pos.z, c.yaw, L, W); }
    for (const u of Police.units) { if (n >= cap) break; const c = u.veh; if (!c || !c.pos || !near(c.pos.x, c.pos.z)) continue; const [L, W] = dims(c, 'police'); this.put(n++, c.pos.x, c.pos.y, c.pos.z, c.yaw, L, W); }
    for (const [, ch] of Streamer.chunks) {
      if (n >= cap) break;
      if (!ch.parked || !ch.parked.length) continue;
      const cx = ch.cx * CHUNK + CHUNK / 2 - cp.x, cz = ch.cz * CHUNK + CHUNK / 2 - cp.z; if (cx * cx + cz * cz > (this.R + 140) ** 2) continue;
      for (const c of ch.parked) { if (n >= cap) break; if (c.dead || !near(c.x, c.z)) continue; const d = carDims(c.type); this.put(n++, c.x, c.y, c.z, c.yaw, d.L, d.W); }
    }
    this.mesh.count = n; this.mesh.visible = n > 0;
    if (n) this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.material.opacity = 0.85 - 0.2 * (CarPool.night || 0);
  },
};
