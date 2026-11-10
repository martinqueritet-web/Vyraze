/* =====================================================================
   Module 07h : armes arcade, ennemis armés, santé du joueur
   - armes fictives simples (pistolet, pistolet-mitrailleur), visée assistée façon console :
     la cible la plus proche dans le champ de vision est verrouillée (ennemis, puis policiers)
   - à pied ou depuis la voiture (tir par la fenêtre)
   - ennemis à pied (gardes, gangs rivaux) qui ripostent ; véhicules ennemis qui tirent en roulant
   - pas de sang : une personne touchée tombe (chute physique) et reste à terre
   - santé du joueur à pied ; à zéro → hôpital (frais), comme dans les jeux du genre
   ===================================================================== */
/* v25 : six armes. long : arme d'épaule (modèle tenu) ; pellets : plombs par tir ; zoom : champ de vision en visée */
const WEAPONS = {
  pistol: { name: 'Pistolet', dmg: 34, rate: 0.3, range: 42, aimRange: 75, mag: 12, reload: 1.3, spread: 0.006, kick: 0.012 },
  revolver: { name: 'Revolver', dmg: 62, rate: 0.62, range: 46, aimRange: 85, mag: 6, reload: 2.2, spread: 0.004, kick: 0.032 },
  smg: { name: 'Pistolet-mitrailleur', dmg: 17, rate: 0.085, range: 34, aimRange: 60, mag: 30, reload: 1.8, spread: 0.012, kick: 0.006, long: 0.62 },
  shotgun: { name: 'Fusil à pompe', dmg: 15, pellets: 8, rate: 0.95, range: 20, aimRange: 28, mag: 6, reload: 2.6, spread: 0.05, kick: 0.05, long: 1 },
  rifle: { name: 'Fusil d\'assaut', dmg: 27, rate: 0.11, range: 60, aimRange: 110, mag: 30, reload: 2.2, spread: 0.0065, kick: 0.009, long: 0.95 },
  sniper: { name: 'Fusil de précision', dmg: 125, rate: 1.3, range: 110, aimRange: 260, mag: 5, reload: 3.0, spread: 0.0008, hipSpread: 0.03, kick: 0.06, long: 1.2, zoom: 16 },
};
const _wv = new THREE.Vector3(), _wv2 = new THREE.Vector3(), _wv3 = new THREE.Vector3();

/* ------------------------- effets : traçantes, éclairs, impacts ------------------------- */
const GunFx = {
  tr: [], fl: [], group: null,
  init(scene) {
    if (this.group) return;
    this.group = new THREE.Group(); scene.add(this.group);
    const lm = new THREE.LineBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.9, depthWrite: false, fog: false });
    for (let i = 0; i < 16; i++) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 1], 3));
      const l = new THREE.LineSegments(g, lm.clone()); l.frustumCulled = false; l.visible = false; this.group.add(l); this.tr.push({ l, t: 1 });
    }
    const c = makeCanvas(64, 64), g = c.getContext ? c.getContext('2d') : null;
    if (g && g.createRadialGradient) { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.35, 'rgba(255,190,80,0.9)'); gr.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
    const sm = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    for (let i = 0; i < 10; i++) { const s = new THREE.Sprite(sm.clone()); s.visible = false; this.group.add(s); this.fl.push({ s, t: 1 }); }
  },
  warm(add) { if (!this.group) return; add(new THREE.LineSegments(this.tr[0].l.geometry, this.tr[0].l.material), 100); add(new THREE.Sprite(this.fl[0].s.material), 101); },
  shot(a, b, flash) {
    if (typeof Pigeons !== "undefined") Pigeons.startle(a.x, a.z, 35);   // les pigeons s'envolent au bruit
    if (!this.group) return;
    let e = this.tr.find(q => q.t >= 0.09) || this.tr[0]; e.t = 0;
    const p = e.l.geometry.attributes.position; p.setXYZ(0, a.x, a.y, a.z); p.setXYZ(1, b.x, b.y, b.z); p.needsUpdate = true; e.l.visible = true;
    if (flash !== false) { const f = this.fl.find(q => q.t >= 0.06) || this.fl[0]; f.t = 0; f.s.position.copy(a); f.s.scale.setScalar(0.55 + Math.random() * 0.25); f.s.visible = true; }
  },
  update(dt) {
    for (const e of this.tr) if (e.l.visible) { e.t += dt; e.l.material.opacity = Math.max(0, 0.9 - e.t * 10); if (e.t > 0.09) e.l.visible = false; }
    for (const f of this.fl) if (f.s.visible) { f.t += dt; if (f.t > 0.06) f.s.visible = false; }
  },
};

/* ------------------------- ennemis à pied ------------------------- */
const Hostiles = {
  list: [], crowd: null, _P: { x: 0, y: 0, z: 0, yaw: 0, fall: 0, mode: 'idle', phase: 0, speed: 0, headYaw: 0, gesture: 0, t: 0, lean: 0, nod: 0, aim: 0 },
  init(scene) { if (this.crowd) return; this.crowd = new CrowdRenderer(18, true); scene.add(this.crowd.group); },
  spawn(x, z, yaw, o = {}) {
    const app = Object.assign(makeAppearance(Math.floor(Math.random() * 4294967295)), { female: false, phone: false, bag: false, backpack: false, skirt: false, coat: false, elder: false });
    const outfits = [[0x1b1c20, 0x1b1c20], [0x2a2d33, 0x14161a], [0x3a2a1e, 0x1b1c20], [0x4a1414, 0x15161a], [0x1d2a3a, 0x121418]];
    const [top, bot] = outfits[Math.floor(Math.random() * outfits.length)]; Object.assign(app, { top, sleeve: top, bottom: bot, legLow: bot, armed: true, gunOut: true, hairStyle: Math.random() < 0.5 ? 'short' : 'none', hat: Math.random() < 0.4 ? 'beanie' : '', hatCol: 0x111214 });
    const slot = this.crowd.alloc(app); if (slot < 0) return null;
    const q = { x, z }; pedOutOfBld(q); x = q.x; z = q.z;   // jamais dans un mur
    const h = Object.assign({ app, slot, pos: new THREE.Vector3(x, World.heightAt(x, z), z), yaw, hp: 100, state: 'guard', t: 0, tt: Math.random() * 10, phase: 0, spd: 0, cd: 1 + Math.random(), aim: 0, alert: false, hostile: true, aimY: 1.3, headYaw: 0 }, o);
    this.list.push(h); return h;
  },
  clear() { for (const h of this.list) this.crowd.release(h.slot); this.list.length = 0; this.crowd.commit && this.crowd.commit(); },
  alive() { return this.list.filter(h => h.state !== 'rag' && h.state !== 'dead'); },
  alertAll(x, z, r) { for (const h of this.list) if (Math.hypot(h.pos.x - x, h.pos.z - z) < r) h.alert = true; },
  hit(h, dmg, from) {
    if (h.state === 'rag' || h.state === 'dead') return;
    h.hp -= dmg; h.alert = true;
    if (h.hp <= 0) { const dx = h.pos.x - from.x, dz = h.pos.z - from.z, d = Math.hypot(dx, dz) || 1; h.state = 'rag'; Rag.shot(h, { x: dx / d, z: dz / d }); h.dead = true; }
  },
  update(dt, G) {
    if (!this.crowd) return;
    const P = this._P, pl = G.mode === 'car' ? G.player.pos : Foot.pos, vehicles = [G.player, ...Traffic.cars.filter(c => c.mode === 'dyn' || (c.v || 0) > 3)];
    for (const h of this.list) {
      h.t += dt; h.tt += dt;
      let moving = false, sp = 0;
      if (h.state === 'rag') { Rag.step(h, dt); }
      else {
        const dx = pl.x - h.pos.x, dz = pl.z - h.pos.z, d = Math.hypot(dx, dz);
        const los = d < 45 && !Collide.blocked(h.pos.x, h.pos.z, pl.x, pl.z, 2.5);
        if (!h.alert && los && (d < (G.mode === 'car' ? 22 : 28))) h.alert = true;
        if (h.alert && G.mode !== 'interior') {
          h.yaw = lerpAngle(h.yaw, Math.atan2(dx, dz), damp(6, dt)); h.aim = lerp(h.aim, 1, damp(5, dt));
          // déplacement : se rapproche s'il est loin, se décale latéralement de temps en temps
          if (d > 24 || !los) { const st = Math.min(d - 20, 2.6 * dt); if (st > 0) { moveAgent(h.pos, dx / d * st, dz / d * st, 0.32, vehicles); moving = true; sp = 2.6; } }
          else if (Math.sin(h.tt * 0.7 + h.slot) > 0.6) { const sx = -dz / d, sz = dx / d, st = 1.4 * dt; moveAgent(h.pos, sx * st, sz * st, 0.32, vehicles); moving = true; sp = 1.4; }
          // tir
          h.cd -= dt;
          if (los && d < 40 && h.cd <= 0 && !Arrest.on && !Weapons.downT) {
            h.cd = 0.8 + Math.random() * 0.7;
            const psp = G.mode === 'car' ? G.player.speed : Foot.speed;
            const p = clamp(0.5 - d / 70 - psp * 0.015, 0.07, 0.5);
            const a = _wv.set(h.pos.x + Math.sin(h.yaw) * 0.45, h.pos.y + 1.35, h.pos.z + Math.cos(h.yaw) * 0.45);
            const hitIt = Math.random() < p;
            const b = _wv2.set(pl.x + (hitIt ? 0 : (Math.random() - 0.5) * 3), (pl.y || 0) + 1.0 + (hitIt ? 0 : Math.random() * 1.5), pl.z + (hitIt ? 0 : (Math.random() - 0.5) * 3));
            GunFx.shot(a, b); Sfx.gun && Sfx.gun(d);
            if (hitIt) Weapons.playerHit(G, 9, h.pos);
          }
        } else h.aim = lerp(h.aim, 0, damp(3, dt));
        // renversé par une voiture
        for (const v of vehicles) {
          const vs = Math.hypot(v.vel.x, v.vel.z); if (vs < 3) continue;
          if (Math.hypot(v.pos.x - h.pos.x, v.pos.z - h.pos.z) < (v.rad || 1) + 0.5) { h.state = 'rag'; h.dead = true; Rag.hit(h, v.vel, vs, { stay: true }); break; }
        }
      }
      h.spd = lerp(h.spd, moving ? sp : 0, damp(9, dt)); if (moving) h.phase += dt * gaitRate(h.spd, h.app.height, h.app.stride);
      P.x = h.pos.x; P.y = h.pos.y; P.z = h.pos.z; P.yaw = h.yaw; P.fall = 0; P.phase = h.phase; P.speed = h.spd; P.t = h.tt; P.headYaw = 0; P.gesture = 0; P.aim = h.state === 'rag' ? 0 : h.aim; P.hands = 0;
      P.mode = moving && h.spd > 0.1 ? 'walk' : 'idle';
      if (h.state === 'rag') { Rag.toPose(P, h); P.mode = 'idle'; P.speed = 0; } else P.rag = null;
      poseHuman(this.crowd, h.slot, h.app, P);
    }
    this.crowd.commit();
  },
};

/* ------------------------- v33 : arme vue à la première personne (intérieurs) ------------------------- */
const ViewGun = {
  g: null, k: 0, kickA: 0, _m: new THREE.Vector3(),
  build() {
    const dark = std({ color: 0x1c1d20, roughness: 0.42, metalness: 0.7 }), grip = std({ color: 0x2a2620, roughness: 0.8 }), skin = std({ color: Foot.app ? Foot.app.skin : 0xdcab84, roughness: 0.7 }), sleeve = std({ color: Foot.app ? Foot.app.sleeve : 0x2b3a55, roughness: 0.9 });
    const g = new THREE.Group(), add = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
    add(new THREE.BoxGeometry(0.032, 0.036, 0.19), dark, 0, 0.02, -0.06);                // culasse
    add(new THREE.BoxGeometry(0.028, 0.024, 0.17), dark, 0, -0.008, -0.05);               // carcasse
    add(new THREE.BoxGeometry(0.03, 0.1, 0.045), grip, 0, -0.06, 0.02, -0.25);            // crosse
    add(new THREE.BoxGeometry(0.006, 0.03, 0.05), dark, 0, -0.03, -0.035);                // pontet
    add(new THREE.BoxGeometry(0.006, 0.008, 0.008), dark, 0, 0.042, -0.145);              // guidon
    add(new THREE.BoxGeometry(0.07, 0.075, 0.09), skin, 0.012, -0.065, 0.045, -0.2);       // main
    add(new THREE.BoxGeometry(0.08, 0.08, 0.32), sleeve, 0.02, -0.09, 0.25, -0.1);         // avant-bras
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 5; } });
    this.g = g; g.visible = false;
  },
  kick(a) { this.kickA = Math.min(0.25, this.kickA + 0.08 + a * 2); },
  muzzle() { if (!this.g) return new THREE.Vector3(); return this._m.set(0, 0.02, -0.17).applyMatrix4(this.g.matrixWorld).clone(); },
  update(G, k, dt) {
    if (HEADLESS) return;
    if (!this.g) this.build();
    const on = G.mode === 'interior' && k > 0.01 && G.interior;
    if (!on) { if (this.g.visible) this.g.visible = false; return; }
    if (this.g.parent !== G.interior.scene) G.interior.scene.add(this.g);
    this.k = lerp(this.k, k, damp(14, dt)); this.kickA *= Math.exp(-dt * 12);
    const cam = G.camera; cam.updateMatrixWorld();
    const bob = Math.sin(Foot.phase || 0) * 0.008 * Math.min(1, Foot.speed || 0);
    this.g.position.set(0.2, -0.2 - (1 - this.k) * 0.3 + bob + this.kickA * 0.05, -0.5 + this.kickA * 0.06).applyMatrix4(cam.matrixWorld); this.g.scale.setScalar(0.85);
    this.g.quaternion.copy(cam.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.kickA * 1.2 + (1 - this.k) * 0.8, 0.04, 0)));
    this.g.visible = true; this.g.updateMatrixWorld(true);
  },
};

/* ------------------------- armes du joueur ------------------------- */
const Weapons = {
  cur: '', clip: 0, cd: 0, reloadT: 0, target: null, hp: 100, hurtT: 9, downT: 0, el: null, armK: 0, aimK: 0, bloom: 0, fireT: 0, hitT: 9, over: null,
  owned() { const o = (typeof Career !== 'undefined' && Career.s && Career.s.guns) || {}; return o; },
  give(k, ammo) {
    if (typeof Career === 'undefined') return;
    const g = Career.s.guns || (Career.s.guns = {}); g[k] = (g[k] || 0) + ammo; (Career.s.gunOwn || (Career.s.gunOwn = {}))[k] = true; Career.touch();
    if (!this.cur) this.equip(k);
  },
  /* v33 : dégainer / rengainer avec une vraie animation (main à la ceinture, arme qui sort de l'étui) */
  anim: null, drawK: 0, held: '',
  equip(k) {
    const g = this.owned(); if (k && !(g[k] > 0) && !(Career.s && Career.s.gunOwn && Career.s.gunOwn[k])) return;
    const prev = this.cur;
    this.cur = k || ''; this.clip = k ? Math.min(WEAPONS[k].mag, g[k] || 0) : 0; this.reloadT = 0;
    if (k) this.held = k;
    Foot.app.armed = true; Foot.app.holster = true;
    if (k && !prev) { this.anim = { dir: 1, t: 0, k }; this.drawK = 0; Foot.app.gunOut = false; }
    else if (!k && prev) { this.anim = { dir: -1, t: 0, k: prev }; }
    else { Foot.app.gunOut = !!k; this.drawK = k ? 1 : 0; }
    Foot.app.gunLong = (k || prev) ? (WEAPONS[k || prev].long || 0) : 0;   // v25 : arme d'épaule ou de poing
    UIHooks.toast(k ? WEAPONS[k].name + ' en main' : 'Arme rangée');
  },
  /* bouton « Arme » : sort l'arme portée (le pistolet par défaut) ou la range ; Maj/appui long : arme suivante */
  cycle() {
    const ks = (typeof WEAPON_ORDER !== 'undefined' ? WEAPON_ORDER : Object.keys(WEAPONS)).filter(k => this.owned()[k] > 0 || (Career.s && Career.s.gunOwn && Career.s.gunOwn[k]));
    if (!ks.length) { UIHooks.toast('Aucune arme'); return; }
    if (this.cur) { const i = ks.indexOf(this.cur); if (this.nextReq && i < ks.length - 1) { this.nextReq = false; this.equip(''); this.equip(ks[i + 1]); this.anim = null; this.drawK = 1; Foot.app.gunOut = true; return; } this.equip(''); return; }
    this.equip(this.held && ks.includes(this.held) ? this.held : ks[0]);
  },
  /* animation de dégainer : renvoie l'allonge vers la ceinture (0..1) pour la pose */
  stepAnim(dt) {
    const A = this.anim; if (!A) { this.drawK = this.cur ? 1 : 0; Foot.draw = 0; return; }
    A.t += dt; const D = A.dir > 0 ? 0.5 : 0.42, u = Math.min(1, A.t / D);
    if (A.dir > 0) { Foot.draw = u < 0.45 ? smooth(0, 0.45, u) : 1 - smooth(0.45, 1, u); Foot.app.gunOut = u > 0.42; this.drawK = u < 0.45 ? 0 : smooth(0.45, 1, u); }
    else { Foot.draw = u < 0.55 ? smooth(0, 0.55, u) : 1 - smooth(0.55, 1, u); Foot.app.gunOut = u < 0.5; this.drawK = 1 - smooth(0, 0.5, u); }
    if (u >= 1) { this.anim = null; Foot.draw = 0; Foot.app.gunOut = A.dir > 0; this.drawK = A.dir > 0 ? 1 : 0; }
  },
  /* candidats au verrouillage : ennemis d'abord, puis véhicules ennemis, puis policiers (si recherché) */
  pickTarget(G, origin, dir, range) {
    let best = null, bs = 1e9;
    const test = (obj, pos, aimY, prio) => {
      const dx = pos.x - origin.x, dz = pos.z - origin.z, d = Math.hypot(dx, dz); if (d > range || d < 0.5) return;
      const cs = (dx * dir.x + dz * dir.z) / d; if (cs < (G.mode === 'car' ? -0.2 : 0.6)) return;
      if (Collide.blocked(origin.x, origin.z, pos.x, pos.z, 2.2)) return;
      const sc = d * (1.6 - cs) + prio * 25; if (sc < bs) { bs = sc; best = { obj, pos, aimY }; }
    };
    for (const h of Hostiles.list) if (h.state !== 'rag') test(h, h.pos, 1.3, 0);
    if (typeof Heists !== 'undefined') for (const d of Heists.hostileCars()) test(d, d.veh.pos, 0.8, 0.3);
    for (const o of Officers.list) if (o.state !== 'rag' && Wanted.stars > 0) test(o, o.pos, 1.3, 1);
    return best;
  },
  /* chaque image : tir maintenu (fire), changement d'arme (swap) */
  update(dt, G, fire, swap, aim) {
    GunFx.update(dt);
    if (swap) this.cycle();
    { const o = this.owned(), own = Career.s && Career.s.gunOwn; this._own = Object.keys(WEAPONS).some(k => o[k] > 0 || (own && own[k])); Foot.app.armed = this._own; Foot.app.holster = this._own; if (!this.cur && !this.anim) Foot.app.gunLong = 0; }   // v33 : pistolet à la ceinture
    this.stepAnim(dt);
    Foot.app.melee = !!(this.cur && (WEAPONS[this.cur].melee || WEAPONS[this.cur].thrown));
    if (GunFx.group && G.mode === 'interior' && G.interior && GunFx.group.parent !== G.interior.scene) G.interior.scene.add(GunFx.group);   // v33 : traçantes aussi à l'intérieur
    else if (GunFx.group && G.mode !== 'interior' && GunFx.group.parent !== G.scene) G.scene.add(GunFx.group);
    this.hitT += dt; this.bloom = Math.max(0, this.bloom - dt * 2.2); this.fireT -= dt;
    const onFoot = G.mode === 'foot' && !!this.cur && !this.downT;
    this.armK = lerp(this.armK, onFoot ? 1 : 0, damp(7, dt)); this.aimK = lerp(this.aimK, onFoot && aim ? 1 : 0, damp(11, dt));
    Foot.lockYaw = onFoot && (aim || fire || this.fireT > 0) ? Cam.footYaw + (Cam.orbit || 0) : null;
    Foot.aimSlow = onFoot && aim;
    // santé à pied : régénération lente jusqu'à 60
    this.hurtT += dt; if (this.hurtT > 6 && this.hp < 60 && !this.downT) this.hp = Math.min(60, this.hp + dt * 4);
    if (G.mode === 'car' && Foot.stam < 100) Foot.stam = Math.min(100, Foot.stam + dt * 20);
    if (this.downT) { this.downT += dt; if (Foot.rag) { Rag.step(Foot, dt); } if (this.downT > 4) this.respawn(G); return; }
    const k = this.cur; if (!k) { this.target = null; Foot.aim = lerp(Foot.aim || 0, 0, damp(6, dt)); ViewGun.update(G, 0, dt); return; }
    const W = WEAPONS[k], g = this.owned();
    this.cd -= dt;
    if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) this.clip = Math.min(W.mag, g[k] || 0); }
    if (this.drawK < 0.95) { fire = false; Foot.aim = lerp(Foot.aim || 0, 0.35 * this.drawK, damp(10, dt)); }   // pendant qu'on dégaine : pas de tir
    const inCar = G.mode === 'car';
    if (G.mode === 'interior') return this.updateInterior(dt, G, fire, W, g, k);
    ViewGun.update(G, 0, dt);
    if (!inCar) return this.updateFoot(dt, G, fire, aim, W, g, k);
    return this.updateCar(dt, G, fire, W, g, k);
  },
  /* munitions : un tir consommé, ou rechargement / plus de balles ; renvoie false si on ne tire pas */
  useRound(W, g, k) {
    if (this.clip <= 0) { if ((g[k] || 0) > 0) { this.reloadT = W.reload; UIHooks.toast('Rechargement…'); } else UIHooks.toast('Plus de munitions — armurerie'); this.cd = 0.4; return false; }
    this.cd = W.rate; this.clip--; g[k] = Math.max(0, (g[k] || 0) - 1); if (typeof Career !== 'undefined') Career.touch(); return true;
  },
  /* v33 : depuis la voiture, visée libre au centre de l'écran, dans toutes les directions (par la vitre ou le pare-brise) */
  updateCar(dt, G, fire, W, g, k) {
    this.target = null; Foot.aim = 0;
    if ((W.melee || W.proj || W.long > 0.9) && fire && this.cd <= 0) { this.cd = 1.2; UIHooks.toast('Cette arme ne s\'utilise pas en voiture (Tab : changer d\'arme)'); return; }
    if (W.melee || W.proj) return;
    const cam = G.camera; cam.updateMatrixWorld(); const o = _wv.copy(cam.position), d = cam.getWorldDirection(_wv2).clone(), v = G.player;
    const t0 = Math.max(0.5, (v.pos.x - o.x) * d.x + (v.pos.y + 1 - o.y) * d.y + (v.pos.z - o.z) * d.z) + 2.6;   // le rayon part au-delà de ta voiture
    this._ovT = (this._ovT || 0) - dt;
    if (this._ovT <= 0) { this._ovT = 0.1; const h = Ballistics.cast(G, o.clone().addScaledVector(d, t0), d, W.aimRange); this.over = h && (h.kind === 'hostile' || h.kind === 'officer' || h.kind === 'ped' || h.kind === 'car') ? h.kind : null; }
    if (!fire || this.cd > 0 || this.reloadT > 0) return;
    if (!this.useRound(W, g, k)) return;
    this.fireT = 0.4;
    // aide à la visée légère (comme à pied)
    const dh = Math.atan2(d.x, d.z), dv = Math.asin(clamp(d.y, -1, 1)); let best = null, bs = 0.11;   // au volant : aide un peu plus large
    const test = (pos, y) => { const q = _wv3.set(pos.x - o.x, (pos.y || 0) + y - o.y, pos.z - o.z), L = q.length(); if (L > W.aimRange + 6) return; const ah = Math.abs(wrapAngle(Math.atan2(q.x, q.z) - dh)), av = Math.abs(Math.asin(clamp(q.y / L, -1, 1)) - dv); if (ah < bs && av < 0.35) { bs = ah; best = q.clone().normalize(); } };
    for (const h of Hostiles.list) if (h.state !== 'rag') test(h.pos, 1.25);
    if (Wanted.stars > 0) for (const of2 of Officers.list) if (of2.state !== 'rag') test(of2.pos, 1.25);
    if (best && (!Settings.c || Settings.c.assist)) d.lerp(best, 0.9).normalize();
    const sp = (W.hipSpread || W.spread * 2.4) * (1 + v.speed * 0.04) + this.bloom * 0.02; this.bloom = Math.min(1, this.bloom + W.kick * 14);
    // bouche du canon : fenêtre côté visé (conducteur à gauche, passager à droite), pare-brise devant
    const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw), fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), side = d.x * rx + d.z * rz, fwd = d.x * fx + d.z * fz;
    const mz = new THREE.Vector3(v.pos.x + rx * Math.sign(side || 1) * 1.0 + fx * (fwd > 0.6 ? 1.2 : 0.2), v.pos.y + 1.15, v.pos.z + rz * Math.sign(side || 1) * 1.0 + fz * (fwd > 0.6 ? 1.2 : 0.2));
    let hit = null; const n = W.pellets || 1;
    for (let pi = 0; pi < n; pi++) {
      const dd = d.clone(); dd.x += (Math.random() - 0.5) * 2 * sp; dd.y += (Math.random() - 0.5) * 2 * sp; dd.z += (Math.random() - 0.5) * 2 * sp; dd.normalize();
      const start = o.clone().addScaledVector(dd, t0), h = Ballistics.cast(G, start, dd, W.aimRange);
      const end = h && h.p ? h.p.clone() : start.clone().addScaledVector(dd, W.aimRange);
      if (pi < 4) GunFx.shot(mz, end, pi === 0);
      if (pi === 0 && typeof Online !== 'undefined') Online.shot(mz, end, k, false);
      if (Ballistics.apply(G, h, dd, W.dmg, v.pos)) this.hitT = 0;
      if (!hit || (h && h.kind !== 'none')) hit = h;
    }
    Sfx.gun && Sfx.gun(0); Cam.shake(0.04 + W.kick * 2);
    Peds.panic(v.pos.x, v.pos.z, 45); Hostiles.alertAll(v.pos.x, v.pos.z, 60);
    if (!(hit && hit.kind === 'hostile')) Wanted.gunfire(v.pos, Wanted.copsSee(v.pos, 90));
  },
  /* v33 : à l'intérieur (vue à la première personne) : arme visible en bas de l'écran, murs et meubles arrêtent les balles,
     les occupants touchés tombent, les autres lèvent les mains ; un témoin appelle la police */
  updateInterior(dt, G, fire, W, g, k) {
    this.target = null; const it = G.interior, cam = G.camera; ViewGun.update(G, W.melee ? 0 : this.drawK, dt);
    if (!it) return;
    if (W.melee || W.proj) { if (fire && this.cd <= 0) { this.cd = 1; UIHooks.toast(W.melee ? 'Range ton arme à l\'intérieur' : 'Pas d\'explosifs à l\'intérieur'); } return; }
    cam.updateMatrixWorld(); const o = cam.position.clone(), d = cam.getWorldDirection(new THREE.Vector3());
    this._ovT = (this._ovT || 0) - dt; if (this._ovT <= 0) { this._ovT = 0.1; const h = this.castInterior(it, o, d, 40); this.over = h.npc ? 'ped' : null; }
    if (!fire || this.cd > 0 || this.reloadT > 0) return;
    if (!this.useRound(W, g, k)) return;
    this.fireT = 0.4; ViewGun.kick(W.kick);
    const sp = W.spread * 2 + this.bloom * 0.015; this.bloom = Math.min(1, this.bloom + W.kick * 14);
    const n = W.pellets || 1; let victim = false;
    for (let pi = 0; pi < n; pi++) {
      const dd = d.clone(); dd.x += (Math.random() - 0.5) * 2 * sp; dd.y += (Math.random() - 0.5) * 2 * sp; dd.z += (Math.random() - 0.5) * 2 * sp; dd.normalize();
      const h = this.castInterior(it, o, dd, 40);
      if (it.targets && typeof Range !== 'undefined') { const tg = Range.hitTest(it, o, dd, h.t); if (tg) { h.t = tg.t; h.n = null; h.npc = null; Range.score(G, it, tg); } }   // v47 : cibles du stand de tir
      const end = o.clone().addScaledVector(dd, h.t);
      if (pi < 4) GunFx.shot(ViewGun.muzzle(), end, pi === 0);
      if (h.npc) { const q = h.npc; q.hp = (q.hp || 100) - W.dmg * 1.4; if (q.hp <= 0 && !q.dead) { q.dead = true; q.path = null; this.hitT = 0; victim = true; } }
      else if (typeof Decals !== 'undefined' && h.n && it.scene) { /* impacts : petits éclats de poussière */ Parts && Parts.dust && Parts.dust(end, h.n, 0.6, [0.6, 0.58, 0.55]); }
    }
    if (Sfx.shot) Sfx.shot(k, 0, Arsenal.quiet(k)); else Sfx.gun && Sfx.gun(0); Cam.shake(0.05);
    if (it.kind === 'gunshop' && it.rangeZ !== undefined && Foot.pos.z > it.rangeZ - 0.2 && !victim) return;   // v47 : au stand de tir, tirer est normal
    // panique : tout le monde lève les mains, la police est prévenue (témoin)
    if (it.npcs) for (const q of it.npcs) if (!q.dead) { q.scared = 8; q.path = null; }
    const door = G.exitDoor || G.focusPos();
    Wanted.report(victim ? 'shootCiv' : 'gunfire', true, { x: door.x, y: 0, z: door.z });
  },
  /* lancer de rayon dans une pièce : boîtes de collision (murs, comptoirs, meubles) et occupants (cylindres) */
  castInterior(it, o, d, len) {
    let best = { t: len, n: null, npc: null };
    for (const c of it.colliders || []) {
      let t0 = 0, t1 = best.t, ax = -1, sg = 0, ok = true;
      const sl = [[o.x, d.x, c.minX, c.maxX], [o.y, d.y, c.y0 === undefined ? -1 : c.y0, c.y1 === undefined ? 4 : c.y1], [o.z, d.z, c.minZ, c.maxZ]];
      for (let q = 0; q < 3; q++) { const [p, v, mn, mx] = sl[q]; if (Math.abs(v) < 1e-7) { if (p < mn || p > mx) { ok = false; break; } continue; } let ta = (mn - p) / v, tb = (mx - p) / v, s2 = -1; if (ta > tb) { const z = ta; ta = tb; tb = z; s2 = 1; } if (ta > t0) { t0 = ta; ax = q; sg = s2; } t1 = Math.min(t1, tb); if (t0 > t1) { ok = false; break; } }
      if (ok && ax >= 0 && t0 > 0.1 && t0 < best.t) best = { t: t0, n: new THREE.Vector3(ax === 0 ? sg : 0, ax === 1 ? sg : 0, ax === 2 ? sg : 0), npc: null };
    }
    // murs, sol, plafond de la pièce
    const W2 = it.W / 2, D2 = it.D / 2, H = (it.upper ? it.upper.y : 0) + (it.H || 2.85) + 0.2;
    for (const [p, v, lo, hi] of [[o.x, d.x, -W2, W2], [o.z, d.z, -D2, D2], [o.y, d.y, -0.01, H]]) { if (Math.abs(v) < 1e-7) continue; const t = v > 0 ? (hi - p) / v : (lo - p) / v; if (t > 0.1 && t < best.t) best = { t, n: null, npc: null }; }
    for (const q of it.npcs || []) {
      if (q.dead) continue; const dx = q.x - o.x, dz = q.z - o.z, hl = Math.hypot(d.x, d.z) || 1e-6, along = (dx * d.x + dz * d.z) / (hl * hl);
      if (along < 0.3 || along > best.t) continue; const px = o.x + d.x * along - q.x, pz = o.z + d.z * along - q.z; if (px * px + pz * pz > 0.1) continue;
      const y = o.y + d.y * along, by = q.y || 0; if (y < by - 0.1 || y > by + 1.85) continue;
      best = { t: along, n: null, npc: q };
    }
    return best;
  },
  /* à pied : la balle part vers le centre du viseur (aide à la visée légère), touche le premier obstacle réel */
  updateFoot(dt, G, fire, aim, W, g, k) {
    this.target = null;
    Foot.aim = W.melee || W.thrown ? lerp(Foot.aim || 0, 0, damp(8, dt)) : lerp(Foot.aim || 0, aim || fire || this.fireT > 0 ? 1 : 0.35, damp(8, dt));
    const cam = G.camera; cam.updateMatrixWorld(); const o = _wv.copy(cam.position), d = cam.getWorldDirection(_wv2).clone();
    // ce qui est sous le viseur (couleur du réticule)
    this._ovT = (this._ovT || 0) - dt;
    if (this._ovT <= 0) { this._ovT = 0.08; const t0 = Math.max(0.5, (Foot.pos.x - o.x) * d.x + (Foot.pos.y + 1.3 - o.y) * d.y + (Foot.pos.z - o.z) * d.z); const h = Ballistics.cast(G, o.clone().addScaledVector(d, t0), d, W.aimRange, { noCars: false }); this.over = h && (h.kind === 'hostile' || h.kind === 'officer' || h.kind === 'ped' || h.kind === 'car') ? h.kind : null; }
    if (!fire || this.cd > 0 || this.reloadT > 0) return;
    if (W.melee) { this.fireT = 0.5; Arsenal.melee(G, W, k); return; }   // v47 : couteau, batte
    if (this.clip <= 0) { if ((g[k] || 0) > 0) { this.reloadT = W.reload; UIHooks.toast('Rechargement…'); } else UIHooks.toast('Plus de munitions'); this.cd = 0.4; return; }
    this.cd = W.rate; this.clip--; g[k] = Math.max(0, (g[k] || 0) - 1); if (typeof Career !== 'undefined') Career.touch();
    this.fireT = 0.6;
    if (W.proj) {   // v47 : roquette, grenade : projectile réel (trajectoire, explosion à l'impact)
      if (W.thrown) { Foot.swingT = 0.5; Foot.swingK = 0.6; }
      const dd = d.clone(); if (W.thrown) dd.y = Math.max(dd.y, -0.1) + 0.12; dd.normalize();
      Arsenal.launch(G, W, k, o, dd, Arsenal.muzzle(G)); Cam.shake(0.06 + W.kick * 4); Cam.footPitch = clamp(Cam.footPitch - W.kick * 0.6, -0.55, 1.1); return;
    }
    // aide à la visée : une cible à moins de ~2° (6° au tactile) du centre est visée au torse
    const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches, cone = touch ? (aim ? 0.1 : 0.13) : (aim ? 0.045 : 0.08);
    let best = null, bs = cone;
    // écart horizontal dans le cône ; en hauteur, tolérance large (cible sur un quai, un escalier, une rampe)
    const dh = Math.atan2(d.x, d.z), dv = Math.asin(clamp(d.y, -1, 1));
    const test = (pos, y) => { const v = _wv3.set(pos.x - o.x, (pos.y || 0) + y - o.y, pos.z - o.z), L = v.length(); if (L > W.aimRange + 6) return;
      const ah = Math.abs(wrapAngle(Math.atan2(v.x, v.z) - dh)), av = Math.abs(Math.asin(clamp(v.y / L, -1, 1)) - dv);
      if (ah < bs && av < 0.35 && !Collide.blocked(Foot.pos.x, Foot.pos.z, pos.x, pos.z, 2.2)) { bs = ah; best = v.clone().normalize(); } };
    for (const h of Hostiles.list) if (h.state !== 'rag') test(h.pos, 1.25);
    if (Wanted.stars > 0) for (const of2 of Officers.list) if (of2.state !== 'rag') test(of2.pos, 1.25);
    if (best) d.lerp(best, 0.9).normalize();
    // dispersion : plus grande en mouvement, à la hanche et en rafale
    const sp = (aim ? W.spread : (W.hipSpread || W.spread * 2.2)) * (1 + Foot.speed * 0.35) + this.bloom * 0.02;
    this.bloom = Math.min(1, this.bloom + W.kick * 18);
    const fy = Foot.yaw, ml = W.long ? 0.75 : 0.55, mz = new THREE.Vector3(Foot.pos.x + Math.sin(fy) * ml - Math.cos(fy) * 0.12, Foot.pos.y + 1.36, Foot.pos.z + Math.cos(fy) * ml + Math.sin(fy) * 0.12);
    const d0 = d.clone(), n = W.pellets || 1; let hit = null, living = false;
    for (let pi = 0; pi < n; pi++) {   // fusil à pompe : plusieurs plombs, chacun avec son impact
      const dd = d0.clone(); dd.x += (Math.random() - 0.5) * 2 * sp; dd.y += (Math.random() - 0.5) * 2 * sp; dd.z += (Math.random() - 0.5) * 2 * sp; dd.normalize();
      const t0 = Math.max(0.5, (Foot.pos.x - o.x) * dd.x + (Foot.pos.y + 1.3 - o.y) * dd.y + (Foot.pos.z - o.z) * dd.z);
      const start = o.clone().addScaledVector(dd, t0);
      const h = Ballistics.cast(G, start, dd, W.aimRange);
      const end = h && h.p ? h.p.clone() : start.clone().addScaledVector(dd, W.aimRange);
      if (pi < 4) GunFx.shot(mz, end, pi === 0);
      if (pi === 0 && typeof Online !== 'undefined') Online.shot(mz, end, k, Arsenal.quiet(k));
      if (Ballistics.apply(G, h, dd, W.dmg, Foot.pos)) living = true;
      if (!hit || (h && h.kind !== 'none')) hit = h;
    }
    const quiet = Arsenal.quiet(k);
    if (Sfx.shot) Sfx.shot(k, 0, quiet); else Sfx.gun && Sfx.gun(0); Cam.shake(0.06 + W.kick * 4); Cam.footPitch = clamp(Cam.footPitch - W.kick * 0.6, -0.55, 1.1);
    if (living) this.hitT = 0;
    Peds.panic(o.x, o.z, quiet ? 9 : 45); Hostiles.alertAll(Foot.pos.x, Foot.pos.z, quiet ? 14 : 60);
    if (!(hit && hit.kind === 'hostile') && !(quiet && !Wanted.copsSee(Foot.pos, 25))) Wanted.gunfire(Foot.pos, Wanted.copsSee(Foot.pos, quiet ? 25 : 90));   // v25 : un signalement par rafale ; v47 : silencieux
  },
  damage(G, obj, dmg, from) {
    if (obj.hostile) { Hostiles.hit(obj, dmg, from); return; }
    if (obj.veh && obj.veh.mission) { obj.hp = (obj.hp || 100) - dmg * 0.45; if (obj.hp <= 0 && !obj.stopped) { obj.stopped = true; UIHooks.toast('Véhicule ennemi hors d\'usage'); } return; }
    if (obj.app && obj.app.police) {   // policier : neutralisé (tombe et reste à terre), la recherche monte fortement
      obj.hpp = (obj.hpp || 100) - dmg;
      const dead = obj.hpp <= 0 && obj.state !== 'rag';
      if (obj.hpp <= 0) { const dx = obj.pos.x - from.x, dz = obj.pos.z - from.z, d = Math.hypot(dx, dz) || 1; obj.prev = 'leave'; obj.state = 'rag'; Rag.shot(obj, { x: dx / d, z: dz / d }); obj.unit = null; obj.dead = true; }
      Wanted.report(dead ? 'killCop' : 'shootCop', true, obj.pos);   // v25
    }
  },
  /* le joueur est touché */
  playerHit(G, dmg, from) {
    if (G.mode === 'car') { G.player.health = Math.max(0, G.player.health - dmg * 0.35); Cam.shake(0.25); return; }
    if (G.mode !== 'foot' || this.downT) return;
    if (typeof Arsenal !== 'undefined') dmg = Arsenal.absorb(dmg);   // v47 : gilet pare-balles
    this.hp -= dmg; this.hurtT = 0; Cam.shake(0.3);
    const el = this.el && this.el.hurt; if (el) { el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
    if (this.hp <= 0) this.down(G, from);
  },
  down(G, from) {
    this.hp = 0; this.downT = 0.001;
    if (typeof Online !== 'undefined') Online.playerDown();
    const dx = Foot.pos.x - from.x, dz = Foot.pos.z - from.z, d = Math.hypot(dx, dz) || 1;
    Foot.pos.y = Foot.pos.y || 0; Rag.shot(Foot, { x: dx / d, z: dz / d });
    UIHooks.toast('Tu es à terre…');
    if (typeof Heists !== 'undefined' && Heists.active) Heists.fail(G, 'Tu as été mis hors de combat');
    if (typeof Missions !== 'undefined' && Missions.active) Missions.fail(G, 'Tu as été mis hors de combat');
    const fade = typeof document !== 'undefined' && document.getElementById ? document.getElementById('fade') : null;
    if (fade && fade.classList) setTimeout(() => { fade.innerHTML = '<div>Hors de combat</div><p>Transporté à l\'hôpital.</p>'; fade.classList.add('show'); }, 1500);
  },
  /* réveil à l'hôpital le plus proche (ou au centre-ville), frais médicaux */
  respawn(G) {
    let best = null, bd = 1e12; const px = Foot.pos.x, pz = Foot.pos.z;
    const L = Places.inRect(px - 3000, pz - 3000, px + 3000, pz + 3000, []);
    for (const q of L) if (q.t === 'hospital') { const d = Math.hypot(q.x - px, q.z - pz); if (d < bd) { bd = d; best = q; } }
    const x = best ? best.x : START.x + 6, z = best ? best.z - 2 : START.z;
    Foot.rag = null; Foot.pos.set(x, World.heightAt(x, z), z); Foot.vel = null; Streamer.update(x, z, 0, true);
    this.downT = 0; this.hp = 100; Hostiles.clear(); Wanted.clear();
    if (typeof Career !== 'undefined') { const f = Math.min(1500, Math.round(Career.s.money * 0.04)); if (f > 0) { Career.s.money -= f; Career.touch(); HUDc.pop(-f, 'Frais d\'hôpital'); } }
    if (G.mode !== 'foot') { G.mode = 'foot'; G.scene.add(Foot.model); }
    if (typeof Career !== 'undefined' && Career.s) { Career.save(); if (typeof SaveSys !== 'undefined') SaveSys.queueCloud(true); }   // v47 : on reprendra devant l'hôpital
    const fade = typeof document !== 'undefined' && document.getElementById ? document.getElementById('fade') : null;
    if (fade && fade.classList) setTimeout(() => fade.classList.remove('show'), 700);
    UIHooks.toast('Tu sors de l\'hôpital');
  },
  /* interface : arme, munitions, réticule, santé à pied */
  initUI() {
    if (HEADLESS) return;
    const $ = (id) => document.getElementById(id);
    this.el = { gun: $('gunhud'), ret: $('reticle'), fhp: $('fhp'), far: $('far'), fst: $('fst'), fhpw: $('fhpw'), hurt: $('hurt'), bfire: $('b-fire'), bfire2: $('b-fire2'), xh: $('xhair'), hm: $('hitm'), baim: $('b-aim') };
  },
  ui(G) {
    const E = this.el; if (!E || !E.gun) return;
    const k = this.cur, txt = k ? (WEAPONS[k].melee ? WEAPONS[k].name : WEAPONS[k].name + '  ' + (this.reloadT > 0 ? '…' : this.clip) + ' / ' + Math.max(0, (this.owned()[k] || 0) - this.clip)) : '';
    if (E.gun._v !== txt) { E.gun._v = txt; E.gun.textContent = txt; E.gun.style.display = k ? '' : 'none'; }
    const armed = !!k; if (E.bfire && E.bfire._a !== armed) { E.bfire._a = armed; E.bfire.style.display = armed ? '' : 'none'; if (E.bfire2) E.bfire2.style.display = armed ? '' : 'none'; if (E.baim) E.baim.style.display = armed ? '' : 'none'; if (!armed) { Input.aimTog = false; if (E.baim) E.baim.classList.remove('on'); } }
    // viseur au centre de l'écran (à pied) : s'écarte avec le mouvement et la rafale, rouge sur une cible
    if (E.xh) { const on = armed && !this.downT && ((G.mode === 'foot' && this.armK > 0.5) || ((G.mode === 'car' || G.mode === 'interior') && this.drawK > 0.9));
      const gap = (6 + (1 - this.aimK) * 6 + this.bloom * 14 + Foot.speed * 2.2).toFixed(1), cls = this.over ? 'xh t' : 'xh';
      if (E.xh._on !== on) { E.xh._on = on; E.xh.style.display = on ? 'block' : 'none'; }
      if (on && E.xh._g !== gap) { E.xh._g = gap; E.xh.style.setProperty('--g', gap + 'px'); }
      if (on && E.xh.className !== cls) E.xh.className = cls;
      if (E.hm) { const v = this.hitT < 0.18; if (E.hm._v !== v) { E.hm._v = v; E.hm.style.display = v ? 'block' : 'none'; } } }
    // réticule sur la cible verrouillée
    const t = this.target;
    if (t && G.mode === 'car') {
      _wv.set(t.pos.x, (t.pos.y || 0) + t.aimY + 0.2, t.pos.z).project(G.camera);
      if (_wv.z < 1) { E.ret.style.display = 'block'; E.ret.style.transform = 'translate(' + ((_wv.x + 1) / 2 * innerWidth - 14).toFixed(0) + 'px,' + ((1 - _wv.y) / 2 * innerHeight - 14).toFixed(0) + 'px)'; }
      else E.ret.style.display = 'none';
    } else E.ret.style.display = 'none';
    // v47 : vie, gilet et endurance toujours visibles à pied
    const showHp = G.mode === 'foot' || G.mode === 'interior';
    if (E.fhpw) {
      if (E.fhpw._on !== showHp) { E.fhpw._on = showHp; E.fhpw.classList.toggle('on', showHp); }
      if (showHp) {
        const hp = (this.hp / 100).toFixed(2), ar = typeof Arsenal !== 'undefined' ? Arsenal.armor() : 0, st = ((Foot.stam === undefined ? 100 : Foot.stam) / 100).toFixed(2);
        if (E.fhp._v !== hp) { E.fhp._v = hp; E.fhp.style.transform = 'scaleX(' + hp + ')'; E.fhp.parentNode.parentNode.classList.toggle('low', this.hp < 30); }
        if (E.far && E.far._v !== ar) { E.far._v = ar; E.far.style.transform = 'scaleX(' + (ar / 100).toFixed(2) + ')'; E.far.parentNode.parentNode.classList.toggle('none', ar <= 0); }
        if (E.fst && E.fst._v !== st) { E.fst._v = st; E.fst.style.transform = 'scaleX(' + st + ')'; E.fst.parentNode.parentNode.classList.toggle('out', !!Foot.exhausted); }
      }
    }
  },
};

/* ------------------------- v25 : armureries ------------------------- */
/* prix, niveau requis, munitions fournies à l'achat, boîte de munitions (quantité, prix) */
const ARMORY = [
  { k: 'pistol', price: 900, lvl: 1, start: 36, box: 24, boxPrice: 60, desc: 'Fiable et précis' },
  { k: 'revolver', price: 1700, lvl: 2, start: 18, box: 12, boxPrice: 80, desc: 'Gros calibre, 6 coups' },
  { k: 'smg', price: 3200, lvl: 2, start: 90, box: 60, boxPrice: 150, desc: 'Tir rapide, peu précis' },
  { k: 'shotgun', price: 2800, lvl: 3, start: 18, box: 12, boxPrice: 110, desc: 'Dévastateur de près' },
  { k: 'rifle', price: 6500, lvl: 4, start: 90, box: 60, boxPrice: 240, desc: 'Précis à longue portée' },
  { k: 'sniper', price: 9500, lvl: 5, start: 15, box: 10, boxPrice: 220, desc: 'Lunette, un tir à 250 m' },
];
const Armory = {
  owns(k) { const s = Career.s; return !!((s.gunOwn && s.gunOwn[k]) || (s.guns && s.guns[k] > 0)); },
  buy(G, it) {
    if (Career.level < it.lvl) { UIHooks.toast('Niveau ' + it.lvl + ' requis'); return false; }
    if (!Career.spend(it.price, WEAPONS[it.k].name)) return false;
    Weapons.give(it.k, it.start); if (!Weapons.cur || G.mode === 'foot') Weapons.equip(it.k);
    UIHooks.toast(WEAPONS[it.k].name + ' achetée — sors-la avec Q (ou le bouton arme)'); return true;
  },
  ammo(G, it) {
    if (!this.owns(it.k)) return false;
    if (!Career.spend(it.boxPrice, 'Munitions')) return false;
    Weapons.give(it.k, it.box); if (Weapons.cur === it.k && Weapons.clip === 0) Weapons.reloadT = 0.01; return true;
  },
  stat(W) { return 'Dégâts ' + Math.round(W.dmg * (W.pellets || 1)) + ' · Chargeur ' + W.mag + ' · Portée ' + Math.round(W.aimRange) + ' m'; },
  open(G, p) {
    if (HEADLESS) { const it = ARMORY.find(a => !this.owns(a.k) && Career.level >= a.lvl && Career.money >= a.price); if (it) this.buy(G, it); return; }
    Shop.open(p && p.name ? p.name : 'Armurerie', (body) => {
      const g = Weapons.owned();
      const h = document.createElement('div'); h.className = 'row'; h.textContent = 'Armes'; body.appendChild(h);
      for (const it of ARMORY) {
        const W = WEAPONS[it.k], own = this.owns(it.k), locked = Career.level < it.lvl;
        Shop.item(body, W.name, (locked ? 'Niveau ' + it.lvl + ' requis · ' : '') + it.desc + ' · ' + this.stat(W), own ? it.price : (locked ? null : it.price), () => { if (!own) this.buy(G, it); else Weapons.equip(it.k); }, own ? 'owned' : locked ? 'locked' : '');
      }
      const h2 = document.createElement('div'); h2.className = 'row'; h2.textContent = 'Munitions'; body.appendChild(h2);
      for (const it of ARMORY) if (this.owns(it.k)) Shop.item(body, WEAPONS[it.k].name + ' : ' + it.box + ' munitions', 'En réserve : ' + (g[it.k] || 0), it.boxPrice, () => this.ammo(G, it), '');
    });
  },
};
