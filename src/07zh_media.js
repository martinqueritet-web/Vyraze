/* =====================================================================
   Module 07zh (v64) : clips vidéo et mode photo, à partager (TikTok, Instagram…)
   - Clip : la scène 3D est recopiée dans une image verticale 9:16 (720 × 1280) avec le filigrane VYRAZE,
     puis enregistrée (MediaRecorder). En continu (ordinateurs puissants, réglable) : le bouton garde les
     10 à 20 dernières secondes ; à la demande (iPad, téléphones) : le bouton filme les 12 secondes suivantes.
     L'interface du jeu (compteur, carte…) n'apparaît pas dans la vidéo.
   - Photo : jeu en pause, caméra libre autour de toi (glisser = tourner, molette / pincer = zoom,
     hauteur), filtres, format paysage ou vertical, filigrane ; la photo est partagée ou téléchargée.
   ===================================================================== */
const MediaOut = {
  /* partage (feuille de partage sur iPad / téléphone : TikTok, Photos…), sinon téléchargement */
  async give(blob, name) {
    if (HEADLESS) return 'none';
    try {
      const file = new File([blob], name, { type: blob.type });
      if (IS_TOUCH && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'VYRAZE' }); return 'share'; }
    } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
    try { if (window.claude && window.claude.use) { const dl = await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 3000))]); if (dl) { await dl.save({ filename: name, data: blob }); return 'save'; } } } catch (e) { if (e && /declin|cancel|abort/i.test(String(e.code || e.message || ''))) return 'cancel'; }
    try { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000); return 'download'; } catch (e) { }
    return 'none';
  },
  stamp() { const d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0') + String(d.getSeconds()).padStart(2, '0'); },
  /* filigrane : VYRAZE en bas, discret */
  watermark(g, W, H) {
    const s = Math.min(W, H) / 720;
    g.save(); g.textAlign = 'right'; g.textBaseline = 'alphabetic';
    g.font = '800 ' + Math.round(34 * s) + 'px "Chakra Petch", Inter, sans-serif';
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 10 * s; g.fillStyle = 'rgba(255,255,255,.92)';
    const x = W - 26 * s, y = H - 34 * s; g.fillText('VYRAZE', x, y);
    g.font = '600 ' + Math.round(15 * s) + 'px Inter, sans-serif'; g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText('La ville est à toi', x, y + 20 * s);
    g.font = '800 ' + Math.round(34 * s) + 'px "Chakra Petch", Inter, sans-serif'; const tw = g.measureText('VYRAZE').width;
    g.fillStyle = '#ff2e63'; g.shadowBlur = 0; g.fillRect(x - tw - 14 * s, y - 27 * s, 6 * s, 26 * s);
    g.restore();
  },
};

const Clip = {
  W: 720, H: 1280, fps: 30, cv: null, g: null, stream: null, active: false, manual: null, busy: false, lastF: 0, mime: '',
  supported() { return !HEADLESS && typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream && !!this.pickMime(); },
  pickMime() {
    if (this.mime) return this.mime;
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
    for (const m of ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']) if (MediaRecorder.isTypeSupported(m)) return (this.mime = m);
    return '';
  },
  /* continu : ordinateurs assez puissants (réglage « Clips vidéo ») */
  auto() {
    const c = (typeof Settings !== 'undefined' && Settings.c && Settings.c.clip) || 'auto';
    if (c === 'on') return true; if (c === 'off') return false;
    return !IS_TOUCH && DeviceProfile.probe().score >= 2;
  },
  ensure() {
    if (this.cv) return true;
    this.cv = document.createElement('canvas'); this.cv.width = this.W; this.cv.height = this.H;
    this.g = this.cv.getContext('2d', { alpha: false });
    try { this.stream = this.cv.captureStream(this.fps); } catch (e) { this.stream = null; }
    return !!this.stream;
  },
  /* (re)démarrage après un changement de réglage ou au lancement */
  slots: [],
  reconfig() {
    if (!this.supported() || !Game.started) return;
    const want = this.auto();
    if (want && !this.slots.length) { if (!this.ensure()) return; this.active = true; this.slots = [{ r: this.mk() }, { r: null, at: performance.now() + 10000 }]; }
    if (!want && this.slots.length) { for (const sl of this.slots) if (sl.r) this.killRec(sl.r); this.slots = []; this.active = !!this.manual; }
  },
  /* un enregistreur par prise (ses propres morceaux) */
  newRec() {
    const r = { mr: null, chunks: [], t0: 0 };
    try { r.mr = new MediaRecorder(this.stream, { mimeType: this.pickMime(), videoBitsPerSecond: 5000000 }); } catch (e) { try { r.mr = new MediaRecorder(this.stream); } catch (e2) { return null; } }
    r.mr.ondataavailable = (e) => { if (e.data && e.data.size) r.chunks.push(e.data); };
    return r;
  },
  mk() { const r = this.newRec(); if (r) { r.t0 = performance.now(); try { r.mr.start(1000); } catch (e) { } } return r; },
  killRec(r) { try { r.mr.ondataavailable = null; if (r.mr.state !== 'inactive') r.mr.stop(); } catch (e) { } },
  finish(r) { return new Promise(res => { const type = this.pickMime().split(';')[0]; r.mr.onstop = () => res(new Blob(r.chunks, { type })); try { if (r.mr.state === 'inactive') res(new Blob(r.chunks, { type })); else r.mr.stop(); } catch (e) { res(null); } setTimeout(() => res(r.chunks.length ? new Blob(r.chunks, { type }) : null), 4000); }); },
  /* deux prises décalées de 10 s, relancées toutes les 20 s : l'une a toujours 10 à 20 s d'avance */
  roll(now) {
    for (const sl of this.slots) {
      if (!sl.r && sl.at && now >= sl.at) { sl.at = 0; sl.r = this.mk(); }
      else if (sl.r && now - sl.r.t0 > 20000) { this.killRec(sl.r); sl.r = this.mk(); }
    }
  },
  frame(src) {
    if (!this.active || !this.g) return;
    const now = performance.now(); if (now - this.lastF < 1000 / this.fps - 2) { this.roll(now); return; } this.lastF = now;
    // recadrage vertical (centre de l'image)
    const sw = src.width, sh = src.height, k = Math.max(this.W / sw, this.H / sh), w = sw * k, h = sh * k;
    try { this.g.drawImage(src, (this.W - w) / 2, (this.H - h) / 2, w, h); } catch (e) { return; }
    MediaOut.watermark(this.g, this.W, this.H);
    if (this.manual) { const left = Math.max(0, Math.ceil((this.manual.end - now) / 1000)); this.badge('● REC ' + left + ' s'); if (now >= this.manual.end) this.stopManual(); }
    this.roll(now);
  },
  badge(t) { if (HEADLESS) return; const b = document.getElementById('b-clip'); if (b && b._v !== t) { b._v = t; b.textContent = t; } },
  /* bouton « Clip » */
  async press() {
    if (!this.supported()) { UIHooks.toast('Ton navigateur ne sait pas enregistrer de vidéo ici. Essaie le mode photo (B).'); return; }
    if (this.busy) return;
    if (this.slots.length) {   // continu : les dernières secondes
      const sl = this.slots.filter(x => x.r).sort((a, b) => a.r.t0 - b.r.t0)[0];
      if (!sl || performance.now() - sl.r.t0 < 3000) { UIHooks.toast('Clip en préparation, réessaie dans un instant'); return; }
      this.busy = true; const r = sl.r; sl.r = this.mk(); const secs = Math.round((performance.now() - r.t0) / 1000);
      const blob = await this.finish(r);
      this.busy = false; if (blob && blob.size) this.deliver(blob, secs); else UIHooks.toast('Clip vide, réessaie');
      return;
    }
    if (this.manual) { this.stopManual(); return; }   // second appui : on arrête tout de suite
    if (!this.ensure()) { UIHooks.toast('Enregistrement vidéo indisponible'); return; }
    const r = this.newRec(); if (!r) { UIHooks.toast('Enregistrement vidéo indisponible'); return; }
    r.t0 = performance.now(); try { r.mr.start(1000); } catch (e) { } this.active = true; this.manual = { r, end: performance.now() + 12000 };
    UIHooks.toast('Enregistrement : 12 secondes (touche encore pour arrêter)');
    if (!HEADLESS) { const b = document.getElementById('b-clip'); if (b) b.classList.add('rec'); }
  },
  async stopManual() {
    const M = this.manual; if (!M) return; this.manual = null; this.active = this.slots.length > 0;
    const secs = Math.round((performance.now() - M.r.t0) / 1000);
    const blob = await this.finish(M.r);
    if (!HEADLESS) { const b = document.getElementById('b-clip'); if (b) { b.classList.remove('rec'); this.badge('● Clip'); } }
    if (blob && blob.size) this.deliver(blob, secs); else UIHooks.toast('Clip vide, réessaie');
  },
  async deliver(blob, secs) {
    const ext = /mp4/.test(blob.type) ? 'mp4' : 'webm';
    UIHooks.toast('Clip de ' + secs + ' s prêt');
    const how = await MediaOut.give(blob, 'vyraze-clip-' + MediaOut.stamp() + '.' + ext);
    if (how === 'download' || how === 'save') UIHooks.toast('Clip enregistré (' + ext.toUpperCase() + ')' + (ext === 'webm' ? ' : pour TikTok, ouvre-le dans Safari ou convertis-le en MP4' : ''));
  },
};

const PHOTO_FILTERS = [
  { id: 'nat', name: 'Naturel', css: '' },
  { id: 'cine', name: 'Cinéma', css: 'contrast(1.15) saturate(1.12) brightness(.97)' },
  { id: 'chaud', name: 'Chaud', css: 'sepia(.22) saturate(1.25) brightness(1.03)' },
  { id: 'nb', name: 'Noir et blanc', css: 'grayscale(1) contrast(1.18)' },
  { id: 'retro', name: 'Rétro', css: 'sepia(.55) contrast(1.08) saturate(.9)' },
];
const Photo = {
  on: false, yaw: 0, pitch: 0.25, dist: 7, h: 1.4, target: null, filter: 0, vertical: false, want: false, wasPaused: false,
  open(G) {
    G = G || Game;
    if (this.on || !G.started) return;
    if (typeof Cine !== 'undefined' && Cine.on) return;
    const P = G.focusPos(), c = G.camera.position;
    this.target = { x: P.x, y: (P.y || World.heightAt(P.x, P.z)) + this.h, z: P.z };
    this.yaw = Math.atan2(c.x - P.x, c.z - P.z); this.dist = clamp(Math.hypot(c.x - P.x, c.z - P.z), 3, 30);
    this.pitch = clamp(Math.atan2(c.y - this.target.y, this.dist), -0.3, 1.3);
    this.wasPaused = G.paused; G.paused = true; this.on = true;
    if (!HEADLESS) { document.body.classList.add('photo-on'); const el = document.getElementById('photo'); if (el) el.hidden = false; this.ui(); }
  },
  close() {
    if (!this.on) return; this.on = false; const mn = !HEADLESS && document.getElementById('menu'); Game.paused = !!(mn && mn.classList.contains('show'));
    if (!HEADLESS) { document.body.classList.remove('photo-on'); const el = document.getElementById('photo'); if (el) el.hidden = true; const c = document.getElementById('c'); if (c) c.style.filter = ''; }
  },
  apply(cam) {
    const T = this.target; if (!T) return;
    const cp = Math.cos(this.pitch), x = T.x + Math.sin(this.yaw) * cp * this.dist, z = T.z + Math.cos(this.yaw) * cp * this.dist;
    let y = T.y + Math.sin(this.pitch) * this.dist; y = Math.max(y, World.heightAt(x, z) + 0.4);
    cam.position.set(x, y, z); cam.lookAt(T.x, T.y, T.z); cam.updateMatrixWorld();
  },
  shoot() { this.want = true; },
  /* appelée juste après le rendu (le tampon WebGL est encore valide) */
  capture(src) {
    this.want = false;
    const sw = src.width, sh = src.height;
    let W = sw, H = sh, sx = 0, sy = 0;
    if (this.vertical) { W = Math.round(sh * 9 / 16); sx = Math.round((sw - W) / 2); }
    const k = Math.min(1, 2160 / Math.max(W, H)), cv = document.createElement('canvas'); cv.width = Math.round(W * k); cv.height = Math.round(H * k);
    const g = cv.getContext('2d'), F = PHOTO_FILTERS[this.filter];
    const useF = F.css && typeof g.filter === 'string'; if (useF) g.filter = F.css;
    g.drawImage(src, sx, sy, W, H, 0, 0, cv.width, cv.height); g.filter = 'none';
    if (F.css && !useF) this.pixelFilter(g, cv.width, cv.height, F.id);
    MediaOut.watermark(g, cv.width, cv.height);
    cv.toBlob(async (blob) => {
      if (!blob) { UIHooks.toast('Photo impossible'); return; }
      const how = await MediaOut.give(blob, 'vyraze-photo-' + MediaOut.stamp() + '.png');
      if (how === 'download' || how === 'save') UIHooks.toast('Photo enregistrée');
    }, 'image/png');
    if (!HEADLESS) { const fl = document.getElementById('flash'); if (fl) { fl.style.transition = 'none'; fl.style.opacity = '0.7'; requestAnimationFrame(() => { fl.style.transition = 'opacity .5s'; fl.style.opacity = '0'; }); } }
    if (typeof Sfx !== 'undefined' && Sfx.on) Sfx.chime(4);
  },
  /* navigateurs sans filtre de canvas (anciens Safari) */
  pixelFilter(g, W, H, id) {
    const im = g.getImageData(0, 0, W, H), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i], gr = d[i + 1], b = d[i + 2]; const L = 0.299 * r + 0.587 * gr + 0.114 * b;
      if (id === 'nb') { const v = (L - 128) * 1.18 + 128; r = gr = b = v; }
      else if (id === 'retro' || id === 'chaud') { const k = id === 'retro' ? 0.55 : 0.22; const sr = L * 1.07 + 20, sg = L * 0.95 + 8, sb = L * 0.75; r = r + (sr - r) * k; gr = gr + (sg - gr) * k; b = b + (sb - b) * k; }
      else if (id === 'cine') { r = (r - 128) * 1.15 + 128; gr = (gr - 128) * 1.15 + 128; b = (b - 128) * 1.15 + 132; }
      d[i] = r < 0 ? 0 : r > 255 ? 255 : r; d[i + 1] = gr < 0 ? 0 : gr > 255 ? 255 : gr; d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
    g.putImageData(im, 0, 0);
  },
  ui() {
    if (HEADLESS) return;
    const el = document.getElementById('photo-body'); if (!el) return;
    el.innerHTML = '<div class="ph-row">' + PHOTO_FILTERS.map((f, i) => '<button type="button" data-pf="' + i + '" class="' + (i === this.filter ? 'sel' : '') + '">' + f.name + '</button>').join('') + '</div>'
      + '<div class="ph-row"><button type="button" data-pv="0" class="' + (!this.vertical ? 'sel' : '') + '">Paysage</button><button type="button" data-pv="1" class="' + (this.vertical ? 'sel' : '') + '">Vertical 9:16</button>'
      + '<label class="ph-h">Hauteur <input type="range" min="0.3" max="12" step="0.1" value="' + this.h + '" data-ph="1"></label></div>'
      + '<div class="ph-row"><button type="button" class="ph-shot" data-pa="shot">Prendre la photo</button><button type="button" data-pa="close">Fermer</button></div>'
      + '<p class="ph-help">Glisse pour tourner autour · molette ou pincer pour zoomer · B ou Échap pour fermer</p>';
    el.querySelectorAll('[data-pf]').forEach(b => b.onclick = () => { this.filter = +b.dataset.pf; this.ui(); });
    el.querySelectorAll('[data-pv]').forEach(b => b.onclick = () => { this.vertical = b.dataset.pv === '1'; this.ui(); });
    const hr = el.querySelector('[data-ph]'); if (hr) hr.oninput = () => { const v = +hr.value; this.target.y += v - this.h; this.h = v; };
    el.querySelectorAll('[data-pa]').forEach(b => b.onclick = () => { if (b.dataset.pa === 'shot') this.shoot(); else this.close(); });
    const c = document.getElementById('c'); if (c) c.style.filter = PHOTO_FILTERS[this.filter].css;
    const fr = document.getElementById('photo-frame'); if (fr) fr.hidden = !this.vertical;
  },
  /* glisser / pincer / molette sur l'écran du jeu */
  initUI() {
    if (HEADLESS) return;
    const pad = document.getElementById('photo-pad'); if (!pad) return;
    const pts = new Map(); let pinch0 = 0, dist0 = 0;
    pad.addEventListener('pointerdown', (e) => { pad.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = this.dist; } });
    pad.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId); if (!p) return;
      if (pts.size === 1) { this.yaw -= (e.clientX - p.x) * 0.006; this.pitch = clamp(this.pitch + (e.clientY - p.y) * 0.005, -0.35, 1.45); }
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2 && pinch0) { const [a, b] = [...pts.values()]; this.dist = clamp(dist0 * pinch0 / Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), 1.5, 45); }
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; };
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    pad.addEventListener('wheel', (e) => { e.preventDefault(); this.dist = clamp(this.dist * Math.exp(e.deltaY * 0.0012), 1.5, 45); }, { passive: false });
    const bp = document.getElementById('b-photo'); if (bp) bp.onclick = () => this.open(Game);
    const bc = document.getElementById('b-clip'); if (bc) { bc.onclick = () => Clip.press(); if (!Clip.supported()) bc.style.display = 'none'; }
    window.addEventListener('keydown', (e) => {
      if (!Game.started || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return;
      if (e.code === 'KeyB') { e.preventDefault(); e.stopImmediatePropagation(); if (this.on) this.close(); else this.open(Game); }
      else if (this.on && e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.close(); }
      else if (this.on && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); e.stopImmediatePropagation(); this.shoot(); }
      else if (e.code === 'KeyJ' && !this.on) { e.preventDefault(); Clip.press(); }
    }, true);
  },
};
/* capture de la photo juste après le rendu */
{
  const fr0 = Clip.frame;
  Clip.frame = function (src) { if (Photo.want) Photo.capture(src); return fr0.call(this, src); };
}
