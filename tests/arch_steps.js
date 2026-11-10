(()=>{ Game.paused=false; Game.tick(1/60); Game.paused=true; })()
//---
(()=>{ window.VIEW=(x,z,yaw,lx,lz,h)=>{ Game.paused=false; document.querySelectorAll('.hud,#b-menu').forEach(e=>e.style.display='none'); Game.player.setPose(x+30,z+30,0); Streamer.update(x,z,0,true); FarTerrain.update(x,z,true); for(let i=0;i<6;i++) Game.tick(1/60); Game.paused=true; const c=Game.camera; c.position.set(x, h||1.7, z); c.lookAt(lx, (h||1.7)*0.6+2, lz); c.fov=62; c.updateProjectionMatrix(); CarPool.dirty=true; CarPool.update(0.3,c,Streamer.chunks,0); Flora.t=0; Flora.lastCam.set(1e9,0,0); Flora.update(0.016,c,Streamer.chunks); }; VIEW(-1797,-1640,0,-1780,-1560); })()
//---
(()=>{ VIEW(-1797,975,0,-1750,1010, 2.0); })()
//---
(()=>{ VIEW(-1437,-1185,0,-1390,-1150, 2.0); })()
//---
(()=>{ VIEW(-1197,615,0,-1150,650, 2.0); })()
//---
(()=>{ VIEW(-600,-600,0,-540,-540, 3.0); })()
//---
(()=>{ VIEW(963,-2865,0,1010,-2830, 2.0); })()
//---
(()=>{ VIEW(-1925,2380,0,-1890,2420, 1.8); })()
