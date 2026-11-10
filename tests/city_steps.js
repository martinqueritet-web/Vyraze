(()=>{ Game.paused=false; Game.tick(1/60); Game.paused=true; })()
//---
(()=>{ window.VIEW=(x,z,yaw,lx,lz,h)=>{ Game.paused=false; document.querySelectorAll('.hud,#b-menu').forEach(e=>e.style.display='none'); Game.player.setPose(x+30,z+30,0); Streamer.update(x,z,0,true); FarTerrain.update(x,z,true); for(let i=0;i<6;i++) Game.tick(1/60); Game.paused=true; const c=Game.camera; c.position.set(x, h||1.7, z); c.lookAt(lx, (h||1.7)*0.6+2, lz); c.fov=62; c.updateProjectionMatrix(); CarPool.dirty=true; CarPool.update(0.3,c,Streamer.chunks,0); Flora.t=0; Flora.lastCam.set(1e9,0,0); Flora.update(0.016,c,Streamer.chunks); }; VIEW(-1797,-1640,0,-1780,-1560); })()
//---
(()=>{ VIEW(-1676,-1750,0,-1720,-1690, 2.2); })()
//---
(()=>{ VIEW(-3537,-460,0,-3480,-400, 1.8); })()
//---
(()=>{ VIEW(-2463,-2380,0,-2400,-2320, 2.0); })()
//---
(()=>{ VIEW(-1797,1440,0,-1740,1500, 2.0); })()
//---
(()=>{ VIEW(-1797,-100,0,-1740,-40, 2.0); })()
//---
(()=>{ VIEW(-3777,-3220,0,-3720,-3160, 2.0); })()
//---
(()=>{ VIEW(-540,-540,0,-470,-480, 1.8); })()
