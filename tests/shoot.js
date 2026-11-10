// Tirs (v19) : pneus touchés un par un, vitres de voiture, trous collés, sol, vitrines, physique d'un pneu crevé.
require('./harness')(`
Game.init(); let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
for (let i=0;i<30;i++) Game.tick(1/30);
// une voiture du trafic devant le joueur, à l'arrêt
const P = Foot.pos; Game.mode='foot';
const c = new TrafficCar('sedan', 0x2244aa); c.pos.set(P.x+8, World.heightAt(P.x+8,P.z), P.z); c.yaw = 0; c.mode='dyn'; c.parked=true; Traffic.add(c);
c.mesh.position.copy(c.pos); c.mesh.rotation.set(0,c.yaw,0); Game.scene.updateMatrixWorld(true);
const info = Ballistics.carInfo('sedan'); console.log('roues', JSON.stringify(info.wheels.map(w=>[+w.x.toFixed(2),+w.y.toFixed(2),+w.z.toFixed(2)])));
// tir sur la roue avant gauche (x>0 local = gauche ; yaw 0 → monde +x)
const w = info.wheels[0]; const tgt = new THREE.Vector3(c.pos.x + w.x, c.pos.y + w.y, c.pos.z + w.z);
const o = new THREE.Vector3(P.x+8+5, c.pos.y + 0.4, c.pos.z + w.z); const d = tgt.clone().sub(o).normalize();
let h = Ballistics.cast(Game, o, d, 30); console.log('impact', h.kind, h.part, h.wi);
ok(h.kind==='car' && h.part==='tire' && h.wi===0, 'balle sur la roue avant gauche : pneu avant gauche touché');
Ballistics.apply(Game, h, d, 34, P);
const D = c.mesh.userData.dmg; ok(D && D.tflat.join(',')==='1,0,0,0', 'un seul pneu crevé : '+(D&&D.tflat.join(',')));
for (let i=0;i<40;i++) { Ballistics.update(1/30); }
ok(c.mm.u.uFlat.value.x > 0.99 && c.mm.u.uFlat.value.y === 0, 'pneu dégonflé dans le shader (AVG='+c.mm.u.uFlat.value.x.toFixed(2)+', AVD='+c.mm.u.uFlat.value.y+')');
// roue arrière droite depuis l'autre côté
const w3 = info.wheels[3]; const t3 = new THREE.Vector3(c.pos.x + w3.x, c.pos.y + w3.y, c.pos.z + w3.z), o3 = new THREE.Vector3(c.pos.x - 6, c.pos.y+0.4, t3.z), d3 = t3.clone().sub(o3).normalize();
Game.scene.updateMatrixWorld(true);
h = Ballistics.cast(Game, o3, d3, 30); console.log('impact', h.kind, h.part, h.wi); Ballistics.apply(Game, h, d3, 34, P);
ok(D.tflat.join(',')==='1,0,0,1', 'deuxième pneu (arrière droit) : '+D.tflat.join(','));
// vitre latérale gauche : 2 impacts → elle tombe
let hits = 0;
for (let k=0;k<3;k++) { Game.scene.updateMatrixWorld(true); const o2 = new THREE.Vector3(c.pos.x+6, c.pos.y+1.2, c.pos.z - 0.2 + k*0.15), d2 = new THREE.Vector3(-1,0,0); const hh = Ballistics.cast(Game, o2, d2, 30); console.log(' vitre', hh.kind, hh.part, hh.win); if (hh.part==='glass') { hits++; Ballistics.apply(Game, hh, d2, 34, P); } }
ok(D.glass[2]===1 && c.mm.u.uGlass.value.z===1, 'vitre gauche brisée après 2 impacts (glass='+D.glass.join(',')+')');
// carrosserie : décalque collé
Game.scene.updateMatrixWorld(true);
{ const o2 = new THREE.Vector3(c.pos.x+6, c.pos.y+0.7, c.pos.z + 0.3), d2 = new THREE.Vector3(-1,0,0); const hh = Ballistics.cast(Game, o2, d2, 30); console.log(' tôle', hh.kind, hh.part); Ballistics.apply(Game, hh, d2, 34, P); ok(hh.part==='body' && D.dec && D.dec.count>0 && D.dec.parent===c.mm.mesh, 'trou de balle collé à la carrosserie ('+(D.dec?D.dec.count:0)+' décalques)'); }
// mur / sol
{ const o2 = P.clone().add(new THREE.Vector3(0,1.5,0)), d2 = new THREE.Vector3(0.05,-1,0.02).normalize(); const hh = Ballistics.cast(Game, o2, d2, 30, {noPeople:true}); ok(hh.kind==='ground', 'tir vers le sol : impact au sol ('+hh.kind+')'); Ballistics.apply(Game, hh, d2, 34, P); ok(Decals.mesh.count>0, 'décalque au sol posé'); }
// physique : véhicule avec pneus à plat → tire du côté crevé
const v = new Vehicle(vehicleSpec('sedan')); v.setPose(P.x, P.z+50, 0); v.vel.set(0,0,20); v.flat=[1,0,1,0];
for (let i=0;i<120;i++) { v.control(0.3,0,0,false,1/60); v.step(1/60); }
const v2 = new Vehicle(vehicleSpec('sedan')); v2.setPose(P.x, P.z+50, 0); v2.vel.set(0,0,20);
for (let i=0;i<120;i++) { v2.control(0.3,0,0,false,1/60); v2.step(1/60); }
console.log('écart latéral (crevé à gauche)', (v.pos.x-P.x).toFixed(2), 'intact', (v2.pos.x-P.x).toFixed(2), 'vitesse', v.speed.toFixed(1), v2.speed.toFixed(1));
ok(v.pos.x - v2.pos.x > 0.5 && v.speed < v2.speed, 'pneus gauches crevés : la voiture tire à gauche et ralentit');
// vitrine : 2 fissures puis brisée au 3e impact sur le même pan, pas sur les autres
{ const P2 = Foot.pos; let best=null, bd=1e9; for (let r=60;r<900&&!best;r+=120) Streamer.forDoors(P2.x,P2.z,r,d=>{ const b=d.b; if(!b.acc||!SW_KINDS.has(b.acc.kind)||!swShopFlag(b)) return; const dd=Math.hypot(d.x-P2.x,d.z-P2.z); if(dd<bd){bd=dd;best=b;} });
  const b=best, F=swFace(b,b.acc.face); Streamer.update(F.cx, F.cz, 0, true);
  const cols = Math.max(1, Math.round(F.W / 2.6)), pw = (F.W - 0.02) / cols, a = b.acc, du = (a.x - F.cx) * F.tx + (a.z - F.cz) * F.tz; let pi = 0; for (; pi < cols; pi++) { const uc = -(F.W - 0.02) / 2 + (pi + 0.5) * pw; if (Math.abs(uc - du) > 2) break; }
  const uc = -(F.W - 0.02) / 2 + (pi + 0.5) * pw, tgt = new THREE.Vector3(F.cx + F.tx * uc, CURB + 1.5, F.cz + F.tz * uc), o = tgt.clone().add(new THREE.Vector3(F.nx * 6, 0.2, F.nz * 6)), d = tgt.clone().sub(o).normalize();
  const res = []; for (let k = 0; k < 3; k++) { const h = Ballistics.cast(Game, o, d, 30, { noPeople: true, noCars: true }); Ballistics.apply(Game, h, d, 34, o); res.push(h.kind); }
  const r = ShopWin.broken.get(ShopWin.key(b, b.acc.face)); ok(r && r.panes[pi] === 1 && r.panes.reduce((s, v) => s + v, 0) === 1, 'vitrine : brisée au 3e impact, pan '+pi+' seulement ('+(r && r.panes.slice(0, cols).join(''))+')');
  const h4 = Ballistics.cast(Game, o, d, 30, { noPeople: true, noCars: true }), g = h4.col && ShopWin.isGlass(h4.col.b, b.acc.face, h4.p.x, h4.p.y, h4.p.z); ok(g && g.broken, 'pan brisé reconnu (la balle passe dans le vide)'); }
console.log(fails+' échec(s)');
`);
