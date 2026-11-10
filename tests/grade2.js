require('./harness')(`
for(const L of [4800,5760,-4800,7680]){ let mx=0,at=0; for(let z=4000;z<20000;z+=4){ const a=World.roadHeight(L,z), b=World.roadHeight(L,z+4); const g=Math.abs(b-a)/4; if(g>mx){mx=g;at=z;} }
 console.log('L',L,'max',(mx*100).toFixed(1),'% at z',at, 'h', World.roadHeight(L,at).toFixed(2), World.roadHeight(L,at+4).toFixed(2), 'raw', World.terrainRaw(L,at).toFixed(1), World.terrainRaw(L,at+4).toFixed(1), 'cheb', World.cheb(L,at)); }
`);
