/* =====================================================================
   Module 07o : sons de moteur (v32) — synthèse en direct, aucun fichier
   Chaque modèle a son moteur : citadine 3 cylindres, compactes et berlines
   4 cylindres (turbo pour certaines), V6, diesels (break, SUV, utilitaire),
   V8 du coupé, du pick-up et de la police, V10 de la sportive, V12 de ta
   supercar, gros 6 cylindres diesel du bus.
   - fréquence d'allumage = régime / 60 × cylindres / 2, timbre propre à
     chaque architecture (harmoniques, demi-ordre « glouglou » des V8,
     claquement des diesels), charge (accélérateur) → plus ouvert et rauque
   - détails : sifflement du turbo et soupape de décharge au lever de pied,
     pétarades à la décélération (sportives), coupure au passage de rapport,
     démarreur à la mise en route, ratés quand le moteur est abîmé
   - circulation et police : jusqu'à 5 voix placées dans l'espace (effet
     Doppler calculé), sirènes des voitures de police qui te poursuivent
   Les bruits ponctuels (démarreur, décharge, pétarades) sont générés une fois
   au lancement dans des tampons audio (synthèse, pas d'enregistrements).
   ===================================================================== */
const ENG_PROFILES = {
  //       cyl  harmoniques (exhaust)                          demi-ordre rugosité diesel turbo pétarades  filtre (repos, pleine charge)  volume
  i3:   { cyl: 3, h: [1, 0.62, 0.42, 0.5, 0.22, 0.18, 0.1, 0.07], sub: 0.32, rough: 0.32, diesel: 0, turbo: 0, crackle: 0, lp: [520, 3000], vol: 0.85, res: 220 },
  i4:   { cyl: 4, h: [1, 0.42, 0.48, 0.24, 0.2, 0.12, 0.08, 0.05], sub: 0.1, rough: 0.18, diesel: 0, turbo: 0, crackle: 0, lp: [560, 3400], vol: 0.85, res: 230 },
  i4t:  { cyl: 4, h: [1, 0.38, 0.42, 0.2, 0.16, 0.1, 0.06, 0.04], sub: 0.08, rough: 0.16, diesel: 0, turbo: 0.7, crackle: 0.15, lp: [520, 3200], vol: 0.85, res: 220 },
  v6:   { cyl: 6, h: [1, 0.5, 0.36, 0.3, 0.22, 0.16, 0.12, 0.08, 0.05], sub: 0.18, rough: 0.14, diesel: 0, turbo: 0.35, crackle: 0.15, lp: [600, 3800], vol: 0.9, res: 190 },
  d4:   { cyl: 4, h: [1, 0.7, 0.5, 0.42, 0.3, 0.25, 0.2, 0.16, 0.12], sub: 0.22, rough: 0.42, diesel: 1, turbo: 0.85, crackle: 0, lp: [420, 2200], vol: 0.95, res: 140 },
  d6:   { cyl: 6, h: [1, 0.8, 0.6, 0.5, 0.4, 0.3, 0.22, 0.16], sub: 0.35, rough: 0.5, diesel: 1.2, turbo: 0.9, crackle: 0, lp: [320, 1600], vol: 0.95, res: 110 },
  v8:   { cyl: 8, h: [1, 0.55, 0.5, 0.32, 0.25, 0.18, 0.12, 0.08], sub: 0.62, rough: 0.3, diesel: 0, turbo: 0, crackle: 0.5, lp: [480, 3000], vol: 0.85, res: 150 },
  v10:  { cyl: 10, h: [1, 0.48, 0.42, 0.28, 0.2, 0.13, 0.08, 0.05], sub: 0.3, rough: 0.18, diesel: 0, turbo: 0, crackle: 0.65, lp: [520, 3000], vol: 1.0, res: 260 },
  ev:   { cyl: 2, h: [0.25, 0.12, 0.08, 0.6, 0.1, 0.05, 0.04, 0.3], sub: 0, rough: 0.02, diesel: 0, turbo: 0, crackle: 0, lp: [900, 5200], vol: 0.45 },   // v45 : moteur électrique (sifflement, pas d'explosions)
  v12:  { cyl: 12, h: [1, 0.62, 0.38, 0.24, 0.15, 0.09, 0.05, 0.03], sub: 0.42, rough: 0.16, diesel: 0, turbo: 0, crackle: 0.75, lp: [430, 2300], vol: 1.05, res: 210, crank: 0.35 },   // v47 : V12 atmosphérique : grave au ralenti, plein dans les tours, moins strident
};
const ENG_OF_TYPE = { city: 'i3', hatch: 'i4', hatch2: 'i4t', sedan: 'i4t', sedan2: 'v6', taxi: 'i4', wagon: 'd4', suv: 'd4', suv2: 'v6', coupe: 'v8', sport: 'v10', pickup: 'v8', van: 'd4', bus: 'd6', police: 'v8', super: 'v12', cross: 'i4t', mpv: 'd4', lux: 'v8', muscle: 'v8', retro: 'i4', truck: 'd6', concept: 'ev' };
function engProfileOf(type) { return ENG_PROFILES[ENG_OF_TYPE[type] || 'i4']; }
/* régime estimé d'une voiture du trafic (boîte simulée d'après la vitesse) */
function trafficRpm(type, s) {
  const big = type === 'bus' || type === 'van' || type === 'wagon' || type === 'suv';
  const tops = type === 'bus' ? [3, 7, 12, 18, 99] : [5.5, 11, 17, 24, 32, 99], idle = type === 'bus' ? 620 : 800, hi = type === 'bus' ? 2000 : big ? 2800 : 3300, lo = type === 'bus' ? 1100 : 1500;
  let g = 0; while (s > tops[g]) g++;
  const a = g ? tops[g - 1] : 0, f = clamp((s - a) / (tops[g] - a), 0, 1);
  return { rpm: g === 0 ? lerp(idle, hi, f) : lerp(lo, hi, Math.min(1, f * (g > 4 ? 0.5 : 1))), gear: g, idle };
}

class EngVoice {
  constructor(EA, positional) {
    const C = EA.ctx; this.EA = EA; this.C = C; this.prof = null; this.key = '';
    this.out = C.createGain(); this.out.gain.value = 0;
    if (positional) {
      const pn = this.pan = C.createPanner(); pn.panningModel = 'equalpower'; pn.distanceModel = 'inverse'; pn.refDistance = 7; pn.rolloffFactor = 1.3; pn.maxDistance = 400;
      this.out.connect(pn); pn.connect(EA.bus);
    } else this.out.connect(EA.bus);
    this.lp = C.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 1.6;
    this.sh = C.createWaveShaper(); this.sh.curve = EA.curve; this.sh.oversample = 'none';
    this.mix = C.createGain(); this.mix.gain.value = 1;
    this.res = C.createBiquadFilter(); this.res.type = 'peaking'; this.res.Q.value = 1.1; this.res.gain.value = 0; this.res.frequency.value = 200;   // v47 : résonance d'échappement
    this.lp.connect(this.sh); this.sh.connect(this.mix); this.mix.connect(this.res); this.res.connect(this.out);
    this.crank = C.createOscillator(); this.crank.type = 'sine'; this.crankG = C.createGain(); this.crankG.gain.value = 0; this.crank.connect(this.crankG); this.crankG.connect(this.out); this.crank.frequency.value = 20; this.crank.start();   // v47 : ordre du vilebrequin (corps grave)
    this.osc = C.createOscillator(); this.oscG = C.createGain(); this.osc.connect(this.oscG); this.oscG.connect(this.lp);
    this.sub = C.createOscillator(); this.sub.type = 'triangle'; this.subG = C.createGain(); this.subG.gain.value = 0; this.sub.connect(this.subG); this.subG.connect(this.lp);
    this.sub2 = C.createOscillator(); this.sub2.type = 'sine'; this.sub2.connect(this.subG);
    // bruit de combustion : bruit filtré, modulé à la fréquence d'allumage
    this.nz = C.createBufferSource(); this.nz.buffer = EA.noise; this.nz.loop = true;
    this.nzF = C.createBiquadFilter(); this.nzF.type = 'bandpass'; this.nzF.Q.value = 0.9;
    this.nzG = C.createGain(); this.nzG.gain.value = 0; this.nzAM = C.createOscillator(); this.nzAM.type = 'square'; this.nzAMg = C.createGain(); this.nzAMg.gain.value = 0;
    this.nzAM.connect(this.nzAMg); this.nzAMg.connect(this.nzG.gain);
    this.nz.connect(this.nzF); this.nzF.connect(this.nzG); this.nzG.connect(this.lp);
    // claquement du diesel (aigu, à chaque injection)
    this.dz = C.createBufferSource(); this.dz.buffer = EA.noise; this.dz.loop = true;
    this.dzF = C.createBiquadFilter(); this.dzF.type = 'highpass'; this.dzF.frequency.value = 2400;
    this.dzG = C.createGain(); this.dzG.gain.value = 0; this.dzAM = C.createOscillator(); this.dzAM.type = 'sawtooth'; this.dzAMg = C.createGain(); this.dzAMg.gain.value = 0;
    this.dzAM.connect(this.dzAMg); this.dzAMg.connect(this.dzG.gain); this.dz.connect(this.dzF); this.dzF.connect(this.dzG); this.dzG.connect(this.out);
    for (const o of [this.osc, this.sub, this.sub2, this.nzAM, this.dzAM]) { o.frequency.value = 30; o.start(); }
    this.nz.start(0, Math.random() * 1.5); this.dz.start(0, Math.random() * 1.5);
  }
  setProfile(key) {
    if (this.key === key) return; this.key = key; const P = this.prof = ENG_PROFILES[key];
    this.osc.setPeriodicWave(this.EA.wave(key));
    this.res.frequency.value = P.res || 200; this.res.gain.value = P.res ? 7 : 0;
  }
  /* rpm, charge (0..1), gain, facteur Doppler */
  set(rpm, load, vol, dop, t) {
    const P = this.prof; if (!P || !isFinite(rpm) || !isFinite(load) || !isFinite(dop)) return;
    const f = Math.max(8, rpm / 60 * P.cyl / 2) * dop, T = 0.04;
    this.osc.frequency.setTargetAtTime(f, t, T);
    this.sub.frequency.setTargetAtTime(f * 0.5, t, T); this.sub2.frequency.setTargetAtTime(f * 0.5 * 1.013, t, T);
    this.nzAM.frequency.setTargetAtTime(f, t, T); this.dzAM.frequency.setTargetAtTime(f, t, T);
    this.nzF.frequency.setTargetAtTime(Math.min(6000, 450 + f * 4), t, T);
    this.nz.playbackRate.setTargetAtTime(dop, t, 0.1); this.dz.playbackRate.setTargetAtTime(dop, t, 0.1);
    const L = clamp(load, 0, 1);
    this.lp.frequency.setTargetAtTime(lerp(P.lp[0] * 1.3, P.lp[1], Math.pow(L, 0.8)) * (0.78 + rpm / 15000), t, 0.05);
    this.crank.frequency.setTargetAtTime(Math.max(8, rpm / 60) * dop, t, T); this.crankG.gain.setTargetAtTime((P.crank || 0.12) * (0.3 + 0.7 * L) * 0.35, t, T);
    this.oscG.gain.setTargetAtTime(0.5, t, T);
    this.subG.gain.setTargetAtTime(P.sub * (0.5 + 0.5 * (1 - L * 0.4)) * 0.6, t, T);
    const r = P.rough * (0.35 + 0.65 * L);
    this.nzG.gain.setTargetAtTime(r * 0.25, t, T); this.nzAMg.gain.setTargetAtTime(r * 0.25, t, T);
    const dz = P.diesel * (0.5 + 0.5 * (1 - L)) * clamp(1.6 - rpm / 3000, 0.2, 1);
    this.dzG.gain.setTargetAtTime(dz * 0.03, t, T); this.dzAMg.gain.setTargetAtTime(dz * 0.03, t, T);
    this.mix.gain.setTargetAtTime(0.75 + L * 0.5, t, 0.06);
    this.out.gain.setTargetAtTime(vol * P.vol, t, 0.08);
  }
  place(x, y, z, t) { const p = this.pan; if (!p || !isFinite(x + y + z)) return; if (p.positionX) { p.positionX.setTargetAtTime(x, t, 0.03); p.positionY.setTargetAtTime(y, t, 0.03); p.positionZ.setTargetAtTime(z, t, 0.03); } else p.setPosition(x, y, z); }
  mute(t) { this.out.gain.setTargetAtTime(0, t, 0.12); }
}

class SirenVoice {
  constructor(EA) {
    const C = EA.ctx; this.C = C;
    this.out = C.createGain(); this.out.gain.value = 0;
    const pn = this.pan = C.createPanner(); pn.panningModel = 'equalpower'; pn.distanceModel = 'inverse'; pn.refDistance = 12; pn.rolloffFactor = 1; pn.maxDistance = 600;
    this.out.connect(pn); pn.connect(EA.bus);
    this.f = C.createBiquadFilter(); this.f.type = 'bandpass'; this.f.frequency.value = 1100; this.f.Q.value = 0.8; this.f.connect(this.out);
    this.o1 = C.createOscillator(); this.o1.type = 'square'; this.o2 = C.createOscillator(); this.o2.type = 'triangle';
    const g1 = C.createGain(); g1.gain.value = 0.25; this.o1.connect(g1); g1.connect(this.f); this.o2.connect(this.f);
    this.o1.start(); this.o2.start(); this.ph = Math.random() * 10;
  }
  set(t, now, dist, dop, vol) {
    if (!isFinite(dop) || !isFinite(dist)) return;
    const yelp = dist < 70, tt = now + this.ph;
    const s = yelp ? 0.5 + 0.5 * Math.sin(tt * Math.PI * 2 / 0.32) : 0.5 + 0.5 * Math.sin(tt * Math.PI * 2 / 3.6);
    const fr = lerp(640, 1480, s) * dop;
    this.o1.frequency.setTargetAtTime(fr, t, 0.015); this.o2.frequency.setTargetAtTime(fr, t, 0.015); this.f.frequency.setTargetAtTime(fr * 1.2, t, 0.05);
    this.out.gain.setTargetAtTime(vol, t, 0.1);
  }
  place(x, y, z, t) { const p = this.pan; if (!isFinite(x + y + z)) return; if (p.positionX) { p.positionX.setTargetAtTime(x, t, 0.03); p.positionY.setTargetAtTime(y, t, 0.03); p.positionZ.setTargetAtTime(z, t, 0.03); } else p.setPosition(x, y, z); }
}

const EngineAudio = {
  ctx: null, on: false, voices: [], sirens: [], player: null, waves: {}, nVoices: 5,
  _cp: null, _cv: null, _lastT: 0,
  init(S) {
    if (this.on || !S || !S.ctx) return;
    try {
      const C = this.ctx = S.ctx;
      this.noise = S.noiseBuf;
      this.bus = C.createGain(); this.bus.gain.value = 0.5;
      // v47 : égalisation du moteur (plus de corps dans le grave, aigus adoucis)
      const lo = C.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 170; lo.gain.value = 5;
      const mid = C.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 2600; mid.Q.value = 0.9; mid.gain.value = -5;
      const hi = C.createBiquadFilter(); hi.type = 'highshelf'; hi.frequency.value = 3800; hi.gain.value = -10;
      this.bus.connect(lo); lo.connect(mid); mid.connect(hi); hi.connect(S.master); this.eq = [lo, mid, hi];
      const n = 256, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; cv[i] = Math.tanh(x * 1.8) / Math.tanh(1.8); }
      this.curve = cv;
      this.player = new EngVoice(this, false);
      for (let k = 0; k < this.nVoices; k++) this.voices.push({ v: new EngVoice(this, true), car: null, prevS: 0, load: 0.3 });
      for (let k = 0; k < 2; k++) this.sirens.push({ v: new SirenVoice(this), unit: null });
      // turbo : sifflement (sinus aigu) ; tampons des bruits ponctuels
      this.tb = C.createOscillator(); this.tb.type = 'sine'; this.tbG = C.createGain(); this.tbG.gain.value = 0; this.tb.connect(this.tbG); this.tbG.connect(this.bus); this.tb.start();
      this.buf = { starter: this.mkStarter(), blow: this.mkBlow(), pop: this.mkPop(), shift: this.mkShift() };
      this.on = true;
      this._cp = new THREE.Vector3(); this._cv = new THREE.Vector3(); this._cpPrev = null;
      this.boost = 0; this.prevThr = 0; this.prevGear = 1; this.crackT = 0; this.flare = 0; this.wasIn = false; this.mis = 0; this.startT = 0;
    } catch (e) { this.on = false; }
  },
  /* forme d'onde d'un moteur (harmoniques de l'échappement) */
  wave(key) {
    if (this.waves[key]) return this.waves[key];
    const H0 = ENG_PROFILES[key].h, H = H0.slice(); let a = H0[H0.length - 1]; while (H.length < 18) { a *= 0.6; H.push(a * (0.7 + 0.6 * ((H.length * 7) % 5) / 5)); }   // v47 : traîne aiguë raccourcie (son moins strident)   // traîne d'harmoniques aiguës (bruit mécanique audible sur petits haut-parleurs)
    const re = new Float32Array(H.length + 1), im = new Float32Array(H.length + 1);
    for (let k = 0; k < H.length; k++) { const ph = (k * 1.7) % 6.283; re[k + 1] = H[k] * Math.cos(ph); im[k + 1] = H[k] * Math.sin(ph); }
    return (this.waves[key] = this.ctx.createPeriodicWave(re, im));
  },
  /* ---- bruits ponctuels générés (synthèse) ---- */
  _buf(sec, fn) { const C = this.ctx, n = Math.floor(C.sampleRate * sec), b = C.createBuffer(1, n, C.sampleRate), d = b.getChannelData(0); fn(d, C.sampleRate); return b; },
  mkStarter() {   // démarreur : moteur électrique qui siffle, compressions irrégulières du moteur entraîné
    return this._buf(0.75, (d, sr) => { let ph = 0, lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, comp = 0.5 + 0.5 * Math.sin(2 * Math.PI * (9 + t * 4) * t); ph += 2 * Math.PI * (150 + 40 * comp) / sr; const n = Math.random() * 2 - 1; lp += (n - lp) * 0.08; d[i] = (0.25 * Math.sin(ph) * (0.6 + 0.4 * comp) + 0.5 * lp * comp * comp) * Math.min(1, t * 20) * Math.min(1, (0.75 - t) * 12); } });
  },
  mkBlow() {      // soupape de décharge du turbo : souffle aigu qui retombe
    return this._buf(0.45, (d, sr) => { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, n = Math.random() * 2 - 1, k = 0.25 - t * 0.35; a += (n - a) * Math.max(0.04, k); b += (a - b) * 0.5; d[i] = (a - b) * 1.6 * Math.exp(-t * 6) * Math.min(1, t * 60); } });
  },
  mkPop() {       // pétarade : claquement grave et bref dans l'échappement
    return this._buf(0.12, (d, sr) => { let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, n = Math.random() * 2 - 1; lp += (n - lp) * 0.22; d[i] = (lp * 1.4 + 0.5 * Math.sin(2 * Math.PI * 85 * t)) * Math.exp(-t * 38); } });
  },
  mkShift() {     // passage de rapport : petit claquement mécanique
    return this._buf(0.08, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 90) * 0.5 + Math.sin(2 * Math.PI * 140 * t) * Math.exp(-t * 60) * 0.3; } });
  },
  play(name, vol, rate = 1, at) {
    const C = this.ctx, s = C.createBufferSource(); s.buffer = this.buf[name]; s.playbackRate.value = rate;
    const g = C.createGain(); g.gain.value = vol; s.connect(g); g.connect(this.bus); s.start(at || C.currentTime);
  },
  /* ---- choix des voitures entendues (sans audio : testable) ---- */
  pick(G, cp, n) {
    const out = [], R2 = 75 * 75;
    const add = (o, type, rpm, load, x, y, z, vx, vz, d2) => out.push({ o, type, rpm, load, x, y, z, vx, vz, d2 });
    for (const c of Traffic.cars) {
      if (!c.pos || (c.mesh && c.mesh.visible === false && c.mode !== 'dyn' && !c.mm)) continue;
      const dx = c.pos.x - cp.x, dz = c.pos.z - cp.z, d2 = dx * dx + dz * dz; if (d2 > R2) continue;
      const type = (c.mm && c.mm.type) || c.type || 'sedan', s = c.speed;
      const e = trafficRpm(type, s);
      add(c, type, e.rpm, 0.3, c.pos.x, c.pos.y + 0.6, c.pos.z, c.vel.x, c.vel.z, d2);
    }
    for (const u of Police.units) {
      const c = u.veh; if (!c || !c.pos) continue; const dx = c.pos.x - cp.x, dz = c.pos.z - cp.z, d2 = dx * dx + dz * dz; if (d2 > R2 * 1.6) continue;
      add(c, 'police', c.rpm || 900, c.throttle || 0.3, c.pos.x, c.pos.y + 0.6, c.pos.z, c.vel.x, c.vel.z, d2 * 0.7);   // la police compte un peu plus
    }
    out.sort((a, b) => a.d2 - b.d2);
    return out.slice(0, n);
  },
  update(G, dt) {
    if (!this.on) return;
    const C = this.ctx, t = C.currentTime, cam = G.camera, indoor = G.mode === 'interior';
    // auditeur : la caméra (position, orientation, vitesse pour l'effet Doppler)
    const cp = this._cp.copy(cam.position);
    if (this._cpPrev && dt > 0) this._cv.copy(cp).sub(this._cpPrev).divideScalar(Math.max(dt, 1e-3)); else this._cv.set(0, 0, 0);
    if (this._cv.length() > 120) this._cv.set(0, 0, 0);   // téléportation
    this._cpPrev = (this._cpPrev || new THREE.Vector3()).copy(cp);
    const L = C.listener, fw = cam.getWorldDirection(this._fw || (this._fw = new THREE.Vector3()));
    if (L.positionX) { L.positionX.setTargetAtTime(cp.x, t, 0.02); L.positionY.setTargetAtTime(cp.y, t, 0.02); L.positionZ.setTargetAtTime(cp.z, t, 0.02); L.forwardX.setTargetAtTime(fw.x, t, 0.02); L.forwardY.setTargetAtTime(fw.y, t, 0.02); L.forwardZ.setTargetAtTime(fw.z, t, 0.02); L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    else { L.setPosition(cp.x, cp.y, cp.z); L.setOrientation(fw.x, fw.y, fw.z, 0, 1, 0); }
    const dopOf = (x, y, z, vx, vz) => {
      const dx = cp.x - x, dy = cp.y - y, dz = cp.z - z, d = Math.hypot(dx, dy, dz) || 1, ux = dx / d, uz = dz / d;
      const vs = vx * ux + vz * uz, vl = this._cv.x * ux + this._cv.z * uz;
      return clamp((343 + vl) / (343 - vs), 0.75, 1.3);
    };
    { const ev = typeof Settings !== 'undefined' ? Settings.vol('engine') : 1; this.bus.gain.setTargetAtTime((indoor ? 0.07 : 0.5) * ev, t, 0.2); }   // v47 : volume réglable (le grave renforcé compense)
    // ---- ta voiture ----
    const v = G.player, inCar = G.mode === 'car';
    const type = v.carType || 'super', key = ENG_OF_TYPE[type] || 'i4', P = ENG_PROFILES[key];
    this.player.setProfile(key);
    if (inCar && !this.wasIn) { this.play('starter', 0.5); this.flare = 1; this.startT = 0.55; }   // mise en route
    this.wasIn = inCar;
    if (this.startT > 0) this.startT -= dt;
    this.flare = Math.max(0, this.flare - dt * 0.9);
    const idle = v.idle || 850, red = v.redline || 7000;
    let rpm = v.rpm + (this.startT > 0 ? -idle * 0.6 : this.flare * idle * 0.9 * Math.min(1, -this.startT * 6 + 1));
    const thr = clamp(v.throttle || 0, 0, 1), load = v.reverse ? thr * 0.7 : thr;
    // ratés si le moteur est abîmé
    if (v.eng !== undefined && v.eng < 0.6 && inCar) { this.mis -= dt; if (this.mis < 0) { this.mis = 0.05 + Math.random() * (0.2 + v.eng); rpm *= 0.82; this.player.out.gain.setValueAtTime(0.25, t); } }
    const pv = inCar && this.startT <= 0.1 && (v.eng === undefined || v.eng > 0.02) ? 0.34 : 0;
    this.player.set(rpm, load, pv, 1, t);
    // turbo : pression qui monte avec la charge et le régime ; décharge au lever de pied
    const tgt = P.turbo ? clamp(thr * (rpm - idle) / (red * 0.55), 0, 1) : 0;
    this.boost += (tgt - this.boost) * Math.min(1, dt * (tgt > this.boost ? 2.2 : 6));
    this.tb.frequency.setTargetAtTime(1600 + this.boost * 3800 + rpm * 0.3, t, 0.05);
    this.tbG.gain.setTargetAtTime(inCar ? this.boost * this.boost * 0.016 * P.turbo : 0, t, 0.05);
    if (inCar && P.turbo && this.prevThr > 0.6 && thr < 0.15 && this.boost > 0.45) this.play('blow', 0.22 * P.turbo * this.boost, 0.9 + Math.random() * 0.2);
    // passage de rapport : coupure brève, claquement ; pétarade sur les sportives
    if (inCar && v.gear !== this.prevGear && !v.reverse) {
      if (v.gear > this.prevGear && thr > 0.5) { this.player.out.gain.setValueAtTime(0.12, t); this.play('shift', 0.25); if (P.crackle > 0.4) this.play('pop', 0.35 * P.crackle, 0.9 + Math.random() * 0.3, t + 0.02); }
      this.prevGear = v.gear;
    }
    // pétarades à la décélération (pied levé à haut régime)
    if (inCar && P.crackle && thr < 0.05 && rpm > red * 0.45 && v.speed > 6) { this.crackT -= dt; if (this.crackT < 0) { this.crackT = 0.04 + Math.random() * 0.16; if (Math.random() < P.crackle * 0.8) this.play('pop', (0.12 + Math.random() * 0.28) * P.crackle, 0.7 + Math.random() * 0.6); } }
    else if (thr > 0.05) this.crackT = 0.1;
    this.prevThr = thr;
    // ---- circulation et police : voix placées dans l'espace ----
    this._t = (this._t || 0) - dt;
    if (this._t <= 0) {
      this._t = 0.25;
      const list = this.pick(G, cp, this.nVoices);
      const free = this.voices.filter(s => !list.some(e => e.o === s.car));
      for (const s of this.voices) if (s.car && !list.some(e => e.o === s.car)) { s.car = null; s.v.mute(t); }
      for (const e of list) { let s = this.voices.find(q => q.car === e.o); if (!s) { s = free.shift(); if (!s) continue; s.car = e.o; s.prevS = Math.hypot(e.vx, e.vz); s.v.setProfile(ENG_OF_TYPE[e.type] || 'i4'); } s.type = e.type; }
    }
    for (const s of this.voices) {
      const c = s.car; if (!c) continue;
      if (c === v) { s.car = null; s.v.mute(t); continue; }
      const sp = Math.hypot(c.vel.x, c.vel.z), acc = (sp - s.prevS) / Math.max(dt, 1e-3); s.prevS = sp;
      s.load += ((acc > 0.4 ? 0.85 : acc < -0.8 ? 0.02 : 0.32) - s.load) * Math.min(1, dt * 4);
      const isPol = c.kind === 'police', rpm2 = isPol ? (c.rpm || 900) : trafficRpm(s.type, sp).rpm, load2 = isPol ? (c.throttle || 0.3) : s.load;
      s.v.place(c.pos.x, c.pos.y + 0.6, c.pos.z, t);
      s.v.set(rpm2, load2, 0.55, dopOf(c.pos.x, c.pos.y, c.pos.z, c.vel.x, c.vel.z), t);
    }
    // ---- sirènes : les deux voitures de police les plus proches qui te poursuivent ----
    const chasing = Wanted.stars > 0 ? Police.units.filter(u => u.veh && u.mode !== 'leave').map(u => ({ u, d: u.veh.pos.distanceTo(cp) })).filter(e => e.d < 450).sort((a, b) => a.d - b.d).slice(0, 2) : [];
    this.sirens.forEach((s, k) => {
      const e = chasing[k];
      if (!e) { s.v.out.gain.setTargetAtTime(0, t, 0.3); return; }
      const c = e.u.veh; s.v.place(c.pos.x, c.pos.y + 1.4, c.pos.z, t);
      s.v.set(t, Env.time + k * 0.9, e.d, dopOf(c.pos.x, c.pos.y, c.pos.z, c.vel.x, c.vel.z), indoor ? 0.05 : 0.2);
    });
  },
};
