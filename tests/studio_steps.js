(()=>{ Game.paused=false; Game.tick(1/60); Game.paused=true; })()
//---
(()=>{ Game.paused=false; document.querySelectorAll('.hud,#b-menu').forEach(e=>e.style.display='none'); Game.player.setPose(4797.8,5280,0); Streamer.update(4797,5280,0,true); FarTerrain.update(4797,5280,true); Cam._first=true; for(let i=0;i<10;i++) Game.tick(1/60); Game.paused=true; Flora.t=0; Flora.lastCam.set(1e9,0,0); Flora.update(0.016,Game.camera,Streamer.chunks); })()
//---
(()=>{ const c=Game.camera; const p=Game.player.pos; c.position.set(p.x+4, p.y+1.6, p.z-6); c.lookAt(p.x+20, p.y+5, p.z+30); c.fov=60; c.updateProjectionMatrix(); Flora.t=0; Flora.lastCam.set(1e9,0,0); Flora.update(0.016,c,Streamer.chunks); })()
//---
(()=>{ const c=Game.camera; const p=Game.player.pos; c.position.set(p.x, p.y+55, p.z-60); c.lookAt(p.x, p.y, p.z+150); c.updateProjectionMatrix(); Flora.t=0; Flora.lastCam.set(1e9,0,0); Flora.update(0.016,c,Streamer.chunks); })()
//---
(()=>{ Game.paused=false; Game.player.setPose(-597.7,700,Math.PI); Streamer.update(-597,700,0,true); Cam._first=true; for(let i=0;i<10;i++) Game.tick(1/60); Game.paused=true; const c=Game.camera; c.position.set(-588, 1.7, 690); c.lookAt(-610, 4, 740); c.updateProjectionMatrix(); Flora.t=0; Flora.lastCam.set(1e9,0,0); Flora.update(0.016,c,Streamer.chunks); })()
