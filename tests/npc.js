require('./harness')(`
Game.init();
for(const kind of ['house','house2','shop','warehouse','lobby','station','cafe','resto','boutique','bank','salon','club']) for(const seed of [1,2,3]){
  const it=Interior.generate({id:'n'+kind+seed,w:kind==='club'?24:14,d:kind==='club'?17:12,acc:{kind,seed:seed*977}});
  const P={x:99,y:0,z:99}; for(let i=0;i<600;i++) Interior.updateNPCs(it,1/60,P);
  let inWall=0; for(const n of it.npcs){ if(!isFinite(n.x)) inWall+=100; for(const c of it.colliders){ if(n.mode==='sit') continue; if(n.x>c.minX+0.05&&n.x<c.maxX-0.05&&n.z>c.minZ+0.05&&n.z<c.maxZ-0.05&&c.y0<n.y+1&&c.y1>n.y+0.3) inWall++; } }
  const modes={}; for(const n of it.npcs) modes[n.mode]=(modes[n.mode]||0)+1;
  console.log(kind, seed, 'occupants', it.npcs.length, JSON.stringify(modes), 'dans un meuble/mur:', inWall);
}
`);
