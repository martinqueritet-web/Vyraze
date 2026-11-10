(()=>{ window.TP=(px,pz,cx,cz,dy,lx,lz,ly)=>{ Game.paused=false; Game.player.setPose(px,pz,0); Streamer.update(px,pz,0,true); FarTerrain.update(px,pz,true); Cam._first=true; for(let i=0;i<8;i++) Game.tick(1/60); Game.paused=true; const H=(x,z)=>World.terrainFlat(x,z); const c=Game.camera; c.position.set(cx,H(cx,cz)+dy,cz); c.lookAt(lx,H(lx,lz)+(ly||1.5),lz); c.fov=60; c.updateProjectionMatrix(); Flora.t=0; Flora.lastCam.set(1e9,0,0); Flora.update(0.016,c,Streamer.chunks); CarPool.dirty=true; CarPool.update(0.3,c,Streamer.chunks,0); }; Game.paused=false; Game.tick(1/60); Game.paused=true; })()
//---
TP(-7676,1380,-7668,1385,2.5,-7680,1440,4)
//---
TP(-7676,1380,-7640,1370,22,-7685,1440,0)
//---
TP(-7684,2380,-7688,2392,3,-7657,2424,3)
//---
TP(-7200,-962,-7205,-968,4,-7168,-945,1)
//---
TP(-7210,-5762,-7215,-5752,2.5,-7186,-5774,3)
//---
TP(5280,2500,5283,2470,2.2,5280,2560,1.5)
//---
TP(4797,4690,4760,4600,45,4840,4800,0)
//---
TP(4797,4690,4800,4650,2.2,4900,4760,2)
