// v33 : pistolet porté à la ceinture — dégainer/rengainer, tir à pied, depuis la voiture (toutes directions), à l'intérieur ; police
require('./harness')(`
Game.init(); Game.started = true; let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const T = (n) => { for (let i = 0; i < n; i++) Game.tick(1/30); };
ok(Career.s.gunOwn && Career.s.gunOwn.pistol && Weapons.owned().pistol === 60, 'pistolet à la ceinture dès le départ, 60 balles');
for (const c of [...Traffic.cars]) Traffic.remove(c); Traffic.target = 0;
// bouton « Arme » : dégaine (animation), puis range
Game.exitCar && Game.mode === 'car' && Game.exitCar(); T(5);
ok(Game.mode === 'foot' && !Weapons.cur && Foot.app.holster, 'à pied, arme dans l\\'étui');
Input.press('swap'); T(2); const mid = Weapons.drawK; T(20);
ok(Weapons.cur === 'pistol' && mid < 0.6 && Weapons.drawK > 0.99 && Foot.app.gunOut, 'dégainer : animation (' + mid.toFixed(2) + ' → 1), pistolet en main');
Input.press('swap'); T(20); ok(!Weapons.cur && !Foot.app.gunOut && Weapons.drawK === 0, 'rengainer');
// à pied : tir sur un ennemi devant
Input.press('swap'); T(20);
const F = Foot.pos, fy = Foot.yaw; const h = Hostiles.spawn(F.x + Math.sin(fy) * 9, F.z + Math.cos(fy) * 9, fy + Math.PI); h.alert = false;
Cam.footYaw = fy; Cam.footPitch = 0.25; T(2);
const a0 = Weapons.owned().pistol; let k = 0; while (h.hp > 0 && k < 150) { Cam.footYaw = Math.atan2(h.pos.x - Foot.pos.x, h.pos.z - Foot.pos.z); Input.keys.KeyG = true; Game.tick(1/30); k++; } Input.keys.KeyG = false;
ok(h.hp <= 0 && Weapons.owned().pistol < a0, 'à pied : ennemi touché (' + (a0 - Weapons.owned().pistol) + ' balles)');
Hostiles.clear(); Wanted.clear();
// en voiture : arme sortie, visée sur le côté et derrière
Input.press('swap'); T(20); Game.enterCar(true); T(5); ok(Game.mode === 'car', 'en voiture');
Input.press('swap'); T(20); ok(Weapons.cur === 'pistol' && Weapons.drawK > 0.99, 'arme sortie au volant');
const v = Game.player; v.vel.set(0, 0, 0); Career.s.guns.pistol = 600;
for (const [nm, ang] of [['à droite', -Math.PI / 2], ['derrière', Math.PI], ['à gauche', Math.PI / 2]]) {
  const yy = v.yaw + ang, hx = v.pos.x + Math.sin(yy) * 10, hz = v.pos.z + Math.cos(yy) * 10, e = Hostiles.spawn(hx, hz, 0); e.alert = false;
  Cam.orbit = ang; Cam.orbitP = 0.05; Cam.idleT = 0;
  for (let q = 0; q < 4; q++) { T(15); const cd = Game.camera.getWorldDirection(new THREE.Vector3()); const cp = Game.camera.position; Cam.orbit += wrapAngle(Math.atan2(hx - cp.x, hz - cp.z) - Math.atan2(cd.x, cd.z)); Cam.idleT = 0; }   // on vise au centre de l'écran
  T(10); { const cd = Game.camera.getWorldDirection(new THREE.Vector3()); console.log(nm, 'cam', Math.atan2(cd.x, cd.z).toFixed(2), 'cible', Math.atan2(hx - v.pos.x, hz - v.pos.z).toFixed(2), 'yaw', v.yaw.toFixed(2), 'orbit', Cam.orbit.toFixed(2), 'mode', Game.mode, Weapons.cur, Weapons.drawK.toFixed(2), Weapons.clip, Weapons.reloadT.toFixed(2)); }
  const kinds = {}; const ap = Ballistics.apply.bind(Ballistics); Ballistics.apply = (G2, h2, d2, dm, fr) => { const kk = h2 ? h2.kind + (h2.col ? ':' + h2.col.type : '') : 'null'; kinds[kk] = (kinds[kk] || 0) + 1; return ap(G2, h2, d2, dm, fr); };
  let n = 0; while (e.hp > 0 && n < 150) { const cd = Game.camera.getWorldDirection(new THREE.Vector3()), cp = Game.camera.position; Cam.orbit += wrapAngle(Math.atan2(e.pos.x - cp.x, e.pos.z - cp.z) - Math.atan2(cd.x, cd.z)) * 0.5; Cam.idleT = 0; Input.keys.KeyG = true; Game.tick(1/30); n++; } Input.keys.KeyG = false;
  Ballistics.apply = ap; console.log(nm, JSON.stringify(kinds), 'dist', Math.hypot(e.pos.x - v.pos.x, e.pos.z - v.pos.z).toFixed(1));
  ok(e.hp <= 0, 'depuis la voiture, cible ' + nm + ' touchée');
  Hostiles.clear();
}
Cam.orbit = 0; Wanted.clear();
// police : tirer sur un policier → 3 étoiles
const fx = v.pos.x + Math.sin(v.yaw) * 9, fz = v.pos.z + Math.cos(v.yaw) * 9; const o = Officers.spawn ? Officers.spawn(fx, fz, v.yaw + Math.PI) : null;
if (o) { const d = new THREE.Vector3(0, 0, 0); Weapons.damage(Game, o, 20, v.pos); ok(Wanted.stars >= 3, 'tirer sur la police : ' + Wanted.stars + ' étoiles'); }
Wanted.clear(); Input.press('swap'); T(20);
// à l'intérieur : vue à la première personne, l'occupant visé tombe, les autres lèvent les mains, la police est prévenue
const it = Interior.generate({ id: 'gunT', w: 18, d: 14, acc: { kind: 'shop', seed: 4242 } });
Game.exitCar(); T(3); Game.enterBuilding({ b: { id: 'gunT', acc: { kind: 'shop', seed: 4242 }, w: 18, d: 14 }, x: Foot.pos.x, z: Foot.pos.z }); Game.interior = it; T(3);
const npc = (it.npcs || []).find(q => q.mode !== 'sit');
ok(!!npc, 'occupants présents (' + (it.npcs || []).length + ')');
if (npc) {
  Foot.pos.set(npc.x, npc.y || 0, npc.z - 4); Cam.fpsYaw = Math.atan2(npc.x - Foot.pos.x, npc.z - Foot.pos.z) + Math.PI * 0; Cam.fpsPitch = -0.12; npc.path = null;
  Input.press('swap'); T(20); ok(Weapons.drawK > 0.99, 'arme sortie à l\\'intérieur');
  let n = 0; while (!npc.dead && n < 90) { Cam.fpsYaw = Math.atan2(npc.x - Foot.pos.x, npc.z - Foot.pos.z); const cam = Game.camera; Input.keys.KeyG = true; Game.tick(1/30); n++; } Input.keys.KeyG = false;
  const others = it.npcs.filter(q => q !== npc);
  console.log('cam', Game.camera.position.toArray().map(x=>x.toFixed(2)), Game.camera.getWorldDirection(new THREE.Vector3()).toArray().map(x=>x.toFixed(2)), 'npc', npc.x.toFixed(2), npc.z.toFixed(2), npc.y);
  ok(npc.dead, 'l\\'occupant visé tombe');
  ok(others.every(q => q.dead || q.scared > 0), 'les autres lèvent les mains');
  ok(Wanted.stars >= 1 || Wanted.heat > 0, 'la police est prévenue (' + Wanted.stars + ' étoile(s))');
}
console.log(fails + ' échec(s)');
`);
