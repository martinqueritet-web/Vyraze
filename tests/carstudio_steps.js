(()=>{ Game.paused=true;
  const sc = new THREE.Scene(); sc.environment = Game.scene.environment; sc.background = new THREE.Color(0x9fb4c8);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(200,200), new THREE.MeshStandardMaterial({color:0x6a6a68, roughness:0.9})); g.rotation.x=-Math.PI/2; g.receiveShadow=true; sc.add(g);
  const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(12,20,9); sun.castShadow=true; sun.shadow.bias=-0.0004; sun.shadow.normalBias=0.04; sun.shadow.mapSize.set(2048,2048); const sc2=sun.shadow.camera; sc2.left=-20;sc2.right=20;sc2.top=20;sc2.bottom=-20; sc.add(sun); sc.add(new THREE.HemisphereLight(0xcfe0ff,0x5a5040,0.7));
  window.CS = { sc, cars: [] };
  const types = window.CTYPES || ['city','hatch','hatch2','sedan','sedan2','wagon','suv','suv2','coupe','sport','pickup','van','taxi'];
  const cols = [0xc8231e,0x2a3f73,0xe9e9e6,0x8b8f94,0x1c1d20,0x16365a,0x3d4a3a,0x9b8a6a,0xf0b400,0x1d5fd6,0x7a1d1d,0xeeeeec,0xf2c21b];
  types.forEach((t,i)=>{ const mm = makeCarMesh(t, cols[i%cols.length]); const col=i%5, row=Math.floor(i/5); mm.group.position.set((col-2)*3.4, 0, -row*7); mm.group.rotation.y = -0.6; sc.add(mm.group); CS.cars.push(mm); });
  Game.render = ()=>{ if (window.CSCam) CSR(CSCam); }; window.CSR = (cam)=>{ Game.renderer.setRenderTarget(null); Game.renderer.render(CS.sc, cam); };
  const cam = new THREE.PerspectiveCamera(30, 16/9, 0.1, 500); cam.position.set(14, 6, 16); cam.lookAt(0, 0.6, -5); CSR(cam); window.CSCam=cam;
})()
//---
(()=>{ const R=Game.renderer, sz=R.getSize(new THREE.Vector2()), W=sz.x, H=sz.y; window.GRIDV = window.GRIDV || 0;
  Game.render = ()=>{ const v = window.GRIDV; R.setRenderTarget(null); R.setScissorTest(true); const n=CS.cars.length, cols=Math.min(4,n), rows=Math.ceil(n/cols); const cw=W/cols, chh=H/rows; R.setClearColor(0x9fb4c8); R.clear();
    CS.cars.forEach((c,i)=>{ CS.cars.forEach((o,j)=>o.group.visible = j===i); const p=c.group.position; const cam=CSCam; const L=(CAR_TYPES[c.type]||{L:4.5}).L; const d=Math.max(5.2, L*1.25);
      const a = v===0 ? 0.75 : v===1 ? 2.45 : 1.5708; const ry=c.group.rotation.y; cam.fov=30; cam.aspect=cw/chh;
      cam.position.set(p.x+Math.sin(a+ry)*d, (v===2?1.0:1.7), p.z+Math.cos(a+ry)*d); cam.lookAt(p.x, 0.65, p.z); cam.updateProjectionMatrix();
      const col=i%cols, row=Math.floor(i/cols); R.setViewport(col*cw, H-(row+1)*chh, cw, chh); R.setScissor(col*cw, H-(row+1)*chh, cw, chh); R.render(CS.sc, cam); });
    R.setScissorTest(false); R.setViewport(0,0,W,H); };
})()
//---
(()=>{ window.GRIDV=1; })()
//---
(()=>{ window.GRIDV=2; })()
