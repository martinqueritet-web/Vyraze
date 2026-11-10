import json
H = """
window.__R = () => { const cam = Game.camera; cam.updateMatrixWorld(); Riders.update(0, Game); for (const c of Traffic.cars) if (c.mm) carMeshLOD(c.mm, c.pos.distanceTo(cam.position)); InstMerge.update(cam); Game.render(); };
window.__go = (x, z, tod) => { Game.tod = tod; Game.updateEnv(0.016); if (Game.mode !== 'car') Game.enterCar(true); Game.player.setPose(x, z, 0); Game.player.vel.set(0,0,0); Streamer.update(x, z, 0, true); for (const c of [...Traffic.cars]) Traffic.remove(c); Traffic._aw = null;
  const g = Traffic.goalAt(x, z); for (let i = 0; i < g * 4 && Traffic.cars.length < g; i++) Traffic.trySpawn(x, z, null, Math.random, true); };
window.__pre = (i) => { Game.tick(1 / 24); if (window.__preHook) __preHook(i); };
const L = (a, b, t) => a + (b - a) * t, E = (t) => t * t * (3 - 2 * t);
"""
N = 108
clips = [
 dict(id='ville', setup=H + """
  __go(START.x, START.z - 120, 9.3); Game.player.setPose(START.x + 260, START.z + 260, 0);
  window.__frame = (i) => { Game.tick(1 / 24); const t = i / 107, a = L(-0.5, -0.2, E(t)), cx = START.x - 120, cz = START.z - 160, r = 430, cam = Game.camera;
    cam.position.set(cx + Math.sin(a) * r, World.heightAt(cx, cz) + L(185, 150, t), cz - Math.cos(a) * r); cam.lookAt(cx, 45, cz); __R(); }; return Traffic.cars.length;"""),
 dict(id='trafic', setup=H + """
  __go(START.x, START.z, 10.2); const v = Game.player; v.setPose(START.x + 40, START.z + 40, 0);
  let best = null; for (const c of Traffic.cars) if (c.mode === 'lane' && c.v > 4 && c.kind === 'traffic' && c.type !== 'bus' && Math.hypot(c.pos.x - START.x, c.pos.z - START.z) < 160) { best = c; break; }
  window.__c = best || Traffic.cars[0];
  window.__frame = (i) => { Game.tick(1 / 24); const c = __c, t = i / 107, f = { x: Math.sin(c.yaw), z: Math.cos(c.yaw) }, l = { x: Math.cos(c.yaw), z: -Math.sin(c.yaw) }, cam = Game.camera;
    const fo = L(2.6, 0.4, E(t)), so = L(3.8, 4.3, t); cam.position.set(c.pos.x + f.x * fo + l.x * so, c.pos.y + L(0.9, 1.5, t), c.pos.z + f.z * fo + l.z * so); cam.lookAt(c.pos.x + f.x * 1.5, c.pos.y + 0.8, c.pos.z + f.z * 1.5); __R(); }; return [Traffic.cars.length, __c.type];"""),
 dict(id='nature', setup=H + """
  const x0 = -1700, z0 = 4900; __go(x0 - 60, z0, 15.4);
  window.__frame = (i) => { Game.tick(1 / 24); const t = i / 107, cam = Game.camera, x = x0 + L(-60, 60, t), z = z0 + L(0, 70, t); Game.player.setPose(x, z - 6, 0); Game.player.vel.set(0, 0, 0);
    cam.position.set(x, World.heightAt(x, z) + L(16, 22, t), z); cam.lookAt(x + L(-80, 40, t), World.heightAt(x, z + 1200) * 0.7 + 30, z + 1200); __R(); }; return 1;"""),
 dict(id='cote', setup=H + """
  const x0 = C2.x - 300, z0 = COAST_Z + 30; __go(x0, z0 - 20, 17.7);
  window.__frame = (i) => { Game.tick(1 / 24); const t = i / 107, cam = Game.camera, x = x0 + L(0, -90, E(t));
    cam.position.set(x, World.heightAt(x, z0) + L(12, 16, t), z0 + 10); cam.lookAt(x - 400, 4, z0 + 260); __R(); }; return 1;"""),
 dict(id='nuit', setup=H + """
  __go(START.x, START.z, 22.4); Game.player.setPose(START.x + 30, START.z + 300, 0);
  window.__frame = (i) => { Game.tick(1 / 24); const t = i / 107, cam = Game.camera, z = START.z + L(-40, 60, t);
    cam.position.set(START.x + 9, L(14, 9, t), z); cam.lookAt(START.x - 2, 4, z + 120); __R(); }; return Traffic.cars.length;"""),
 dict(id='volta', setup=H + """
  __go(START.x, START.z, 16.6); Game.player.setPose(START.x + 60, START.z - 400, 0);
  const sn = Traffic.snapRoad(START.x, START.z + 60), info = World.roadInfo(sn.line, World.urb(START.x, START.z));
  const c = new TrafficCar('concept', 0xb01818); c.drv = DRV_PROFILES[2]; Traffic.placeLane(c, sn.axis, sn.line, 1, 0, sn.s); c.v = 13; c.keep = true; Traffic.add(c); window.__c = c;
  Traffic.target = 0; for (const o of [...Traffic.cars]) if (o !== c) Traffic.remove(o);
  window.__frame = (i) => { Game.tick(1 / 24); const t = i / 107, f = { x: Math.sin(c.yaw), z: Math.cos(c.yaw) }, l = { x: Math.cos(c.yaw), z: -Math.sin(c.yaw) }, cam = Game.camera, a = L(-0.9, 0.9, E(t));
    const r = 5.4; cam.position.set(c.pos.x + (f.x * Math.cos(a) + l.x * Math.sin(a)) * r, c.pos.y + L(1.0, 1.4, t), c.pos.z + (f.z * Math.cos(a) + l.z * Math.sin(a)) * r); cam.lookAt(c.pos.x, c.pos.y + 0.6, c.pos.z); __R(); }; return [c.type, c.pos.x.toFixed(0), c.pos.z.toFixed(0)];"""),
]
for c in clips: c['n'] = N; c['warm'] = 150; c['wait'] = 8000
json.dump(clips, open('/tmp/claude-0/-home-claude/4c297d7a-4042-5007-8b1c-9517aa52f69c/scratchpad/clips.json', 'w'))
